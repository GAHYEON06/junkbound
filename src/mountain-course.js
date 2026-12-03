// A single route definition drives terrain, scenery, cargo placement and support.
import {createRng,normalizeSeed} from './levels.js?v=0.7.3';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const POINTS=[
 [16,0,0,3.6],[0,0,-1.2,3.6],[-22,5,-3.5,3.8],[-40,10,-7,4.2],[-54,18,-.5,2.5],[-69,24,6.5,1.9],[-82,26,4.6,4.2],[-96,32,-2,3.2],[-104,33,-2.3,3.3],[-122,41,-7,4.2],[-140,53,-2,2.6],[-152,57,5,3.1],[-161,59,.8,3.1],[-172,64,-4,4.3],[-188,70,0,4.3],[-198,70,0,4.3]
];
export const MOUNTAIN=Object.freeze({startZ:12,endZ:-188,height:70,
 camps:Object.freeze([{z:12,name:'BASE CAMP'},{z:-40,name:'PINE SHELTER'},{z:-82,name:'KNIFE EDGE CAMP'},{z:-122,name:'HIGH PASS'},{z:-172,name:'SUMMIT SHELTER'}]),
 gaps:Object.freeze([{near:-99,far:-103.2},{near:-157,far:-160}]),points:POINTS});
// Monotone cubic Hermite interpolation preserves the survey points without the
// artificial zero-grade landing introduced by smoothstep at every single node.
// The weighted harmonic slopes also keep widths and bends inside their bounds.
function channelSlopes(column){
 const count=POINTS.length,h=[],delta=[],slopes=new Array(count).fill(0);
 for(let i=0;i<count-1;i++){h[i]=POINTS[i][0]-POINTS[i+1][0];delta[i]=(POINTS[i+1][column]-POINTS[i][column])/h[i];}
 for(let i=1;i<count-1;i++)if(delta[i-1]*delta[i]>0){const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];slopes[i]=(w1+w2)/(w1/delta[i-1]+w2/delta[i]);}
 function endpoint(h0,h1,d0,d1){let slope=((2*h0+h1)*d0-h0*d1)/(h0+h1);if(slope*d0<=0)return 0;if(d0*d1<0&&Math.abs(slope)>3*Math.abs(d0))slope=3*d0;return slope;}
 slopes[0]=endpoint(h[0],h[1],delta[0],delta[1]);slopes[count-1]=endpoint(h[count-2],h[count-3],delta[count-2],delta[count-3]);return slopes;
}
const CHANNEL_SLOPES=[null,channelSlopes(1),channelSlopes(2),channelSlopes(3)];
function sampleChannel(column,index,t){const a=POINTS[index],b=POINTS[index+1],h=a[0]-b[0],m0=CHANNEL_SLOPES[column][index],m1=CHANNEL_SLOPES[column][index+1],t2=t*t,t3=t2*t;return {value:(2*t3-3*t2+1)*a[column]+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*b[column]+(t3-t2)*h*m1,derivative:((6*t2-6*t)*a[column]+(3*t2-4*t+1)*h*m0+(-6*t2+6*t)*b[column]+(3*t2-2*t)*h*m1)/h};}
export function roadAt(z){
 if(!Number.isFinite(z))z=MOUNTAIN.startZ;
 let i=0;while(i<POINTS.length-2&&z<POINTS[i+1][0])i++;
 const a=POINTS[i],b=POINTS[i+1],t=clamp((a[0]-z)/(a[0]-b[0]),0,1),height=sampleChannel(1,i,t),center=sampleChannel(2,i,t),width=sampleChannel(3,i,t);
 const zone=z>-40?'FOOTHILL TRAIL':z>-82?'THE KNIFE EDGE':z>-122?'BROKEN SPAN':z>-172?'STORM PASS':'SUMMIT APPROACH';
 const bank=z<-49&&z>-76?-.085*Math.sin((-z-49)/27*Math.PI)**2:z<-128&&z>-151?.065*Math.sin((-z-128)/23*Math.PI)**2:0;
 return {x:center.value,height:height.value,halfWidth:width.value,grade:height.derivative,heading:Math.atan2(center.derivative,1),bank,zone,gap:MOUNTAIN.gaps.some(g=>z<g.near&&z>g.far)};
}
export function onMountainRoad(x,z,margin=0){const r=roadAt(z);return z<=18&&z>=-198&&!r.gap&&Math.abs(x-r.x)<=r.halfWidth-margin;}
export function mountainHeight(x,z){const r=roadAt(z);return r.height+(x-r.x)*Math.tan(r.bank);}
export function mountainGround(x,z){return onMountainRoad(x,z)?mountainHeight(x,z):-120;}
export function mountainSlope(x,z){return (mountainHeight(x,z-.35)-mountainHeight(x,z+.35))/.7;}
export function mountainLayout(level,seed){
 const rng=createRng(normalizeSeed(seed)^Math.imul(level,0x9e3779b1)),pickups=[];
 const add=(type,x,z,yaw=0)=>pickups.push({id:'mountain-'+seed+'-'+pickups.length,type,x,y:mountainHeight(x,z),z,rotationY:yaw});
 add('extinguisher',.82,10.8,0);add('fridge',-.85,8.9,0);add(['fan','umbrella'][Math.floor(rng()*2)],-2.7,5.8,(rng()-.5)*.5);
 const types=['fan','extinguisher','umbrella','fridge'];
 for(const camp of MOUNTAIN.camps.slice(1)){for(let i=0;i<4;i++){const z=camp.z-2-rng()*4,r=roadAt(z);add(i===0?'extinguisher':i===1?'umbrella':i===2?'fridge':types[Math.floor(rng()*types.length)],r.x+(i%2?1:-1)*(2.5+rng()*.3),z,(rng()-.5)*.8);}}
 return {pickups,difficulty:clamp((level-1)/10,0,1),seed};
}


// These exact cross-section knots are shared with the cliff mesh. The west face
// rises immediately outside the tire support; the east flank falls into a valley.
export const MOUNTAIN_FLANK_DISTANCES=Object.freeze([0,.15,.4,.9,1.8,3.5,7,14,25,45,65]);
const WEST_RISE=[0,.32,1.05,2.8,5.8,10.5,17,25,34,43,49];
const EAST_DROP=[0,-.3,-.9,-1.9,-3.6,-6.2,-10,-16,-24,-35,-44];
function flankOffset(side,z,distance){
 const d=Math.max(0,distance),values=side<0?WEST_RISE:EAST_DROP;
 const scale=side<0?1+.10*Math.sin(z*.055):1+.08*Math.sin(z*.041+1);
 let i=0;while(i<MOUNTAIN_FLANK_DISTANCES.length-2&&d>MOUNTAIN_FLANK_DISTANCES[i+1])i++;
 const a=MOUNTAIN_FLANK_DISTANCES[i],b=MOUNTAIN_FLANK_DISTANCES[i+1],t=clamp((d-a)/(b-a),0,1);
 return (values[i]+(values[i+1]-values[i])*t)*scale;
}
export function mountainFlankHeight(side,z,distance){const r=roadAt(z),edge=r.x+(side<0?-1:1)*r.halfWidth;return mountainHeight(edge,z)+flankOffset(side,z,distance);}
export function mountainWallInfo(x,z){
 const r=roadAt(z),edgeX=r.x-r.halfWidth,distance=edgeX-x,edgeHeight=mountainHeight(edgeX,z),active=z<=18&&z>=-198&&distance>=0;
 const height=mountainFlankHeight(-1,z,Math.max(0,distance));
 const e=.001,dx=(mountainFlankHeight(-1,z,Math.max(0,distance+e))-height)/e;
 return {active,edgeX,edgeHeight,height,distance,normal:{x:dx/Math.hypot(dx,1),y:1/Math.hypot(dx,1),z:0}};
}
export function mountainWallAt(x,y,z){const w=mountainWallInfo(x,z);return w.active&&y<w.height;}
export function mountainWallBoundary(y,z){
 const r=roadAt(z),edgeX=r.x-r.halfWidth,edgeHeight=mountainHeight(edgeX,z);
 if(z>18||z< -198||y>mountainFlankHeight(-1,z,65))return {active:false,x:edgeX,normal:{x:1,y:0,z:0}};
 const boundaryAt=zz=>{const rr=roadAt(zz),ee=rr.x-rr.halfWidth,base=mountainHeight(ee,zz),scale=1+.10*Math.sin(zz*.055),rise=(y-base)/scale;
 if(rise<=0)return ee;
 let i=0;while(i<WEST_RISE.length-2&&rise>WEST_RISE[i+1])i++;
 return ee-MOUNTAIN_FLANK_DISTANCES[i]-(MOUNTAIN_FLANK_DISTANCES[i+1]-MOUNTAIN_FLANK_DISTANCES[i])*clamp((rise-WEST_RISE[i])/(WEST_RISE[i+1]-WEST_RISE[i]),0,1);
 };
 const x=boundaryAt(z);
 const derivative=(boundaryAt(z+.02)-boundaryAt(z-.02))/.04,n=Math.hypot(1,derivative);
 return {active:true,x,normal:{x:1/n,y:0,z:-derivative/n}};
}
