// A single route definition drives terrain, scenery, cargo placement and support.
import {createRng,normalizeSeed} from './levels.js?v=0.7.2';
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

