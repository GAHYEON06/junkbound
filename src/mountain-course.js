// A single route definition drives terrain, scenery, cargo placement and support.
import {createRng,normalizeSeed} from './levels.js?v=0.7.1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const POINTS=[
 [16,0,0,5],[0,0,0,5],[-22,5,-2,3.8],[-40,10,-4,4.2],[-54,18,0,2.5],[-69,24,4,1.9],[-82,26,2,4.2],[-96,32,-2,3.2],[-104,33.4,-2.3,3.3],[-122,41,-3,4.2],[-140,53,2,2.6],[-152,57,2.8,3.1],[-161,59,1,3.1],[-172,64,-2,4.3],[-188,70,0,4.3],[-198,70,0,4.3]
];
export const MOUNTAIN=Object.freeze({startZ:12,endZ:-188,height:70,
 camps:Object.freeze([{z:12,name:'BASE CAMP'},{z:-40,name:'PINE SHELTER'},{z:-82,name:'KNIFE EDGE CAMP'},{z:-122,name:'HIGH PASS'},{z:-172,name:'SUMMIT SHELTER'}]),
 gaps:Object.freeze([{near:-99,far:-103.2},{near:-157,far:-160}]),points:POINTS});
export function roadAt(z){
 let i=0;while(i<POINTS.length-2&&z<POINTS[i+1][0])i++;
 const a=POINTS[i],b=POINTS[i+1],t=clamp((a[0]-z)/(a[0]-b[0]),0,1),u=t*t*(3-2*t),lerp=k=>a[k]+(b[k]-a[k])*u;
 const zone=z>-40?'FOOTHILL TRAIL':z>-82?'THE KNIFE EDGE':z>-122?'BROKEN SPAN':z>-172?'STORM PASS':'SUMMIT APPROACH';
 const bank=z<-49&&z>-76?Math.sin((z+49)/27*Math.PI)*.085:z<-128&&z>-151?Math.sin((z+128)/23*Math.PI)*-.065:0;
 return {x:lerp(2),height:lerp(1),halfWidth:lerp(3),bank,zone,gap:MOUNTAIN.gaps.some(g=>z<g.near&&z>g.far)};
}
export function onMountainRoad(x,z,margin=0){const r=roadAt(z);return z<=18&&z>=-198&&!r.gap&&Math.abs(x-r.x)<=r.halfWidth-margin;}
export function mountainHeight(x,z){const r=roadAt(z);return r.height+(x-r.x)*Math.tan(r.bank);}
export function mountainGround(x,z){return onMountainRoad(x,z)?mountainHeight(x,z):-120;}
export function mountainSlope(x,z){return (mountainHeight(x,z-.35)-mountainHeight(x,z+.35))/.7;}
export function mountainLayout(level,seed){
 const rng=createRng(normalizeSeed(seed)^Math.imul(level,0x9e3779b1)),pickups=[];
 const add=(type,x,z,yaw=0)=>pickups.push({id:'mountain-'+seed+'-'+pickups.length,type,x,y:mountainHeight(x,z),z,rotationY:yaw});
 add('extinguisher',.82,10.8,0);add('fridge',-.85,8.9,0);add(['fan','umbrella'][Math.floor(rng()*2)],-3.2,5.8,(rng()-.5)*.5);
 const types=['fan','extinguisher','umbrella','fridge'];
 for(const camp of MOUNTAIN.camps.slice(1)){for(let i=0;i<4;i++){const z=camp.z-2-rng()*4,r=roadAt(z);add(i===0?'extinguisher':i===1?'umbrella':i===2?'fridge':types[Math.floor(rng()*types.length)],r.x+(i%2?1:-1)*(2.5+rng()*.3),z,(rng()-.5)*.8);}}
 return {pickups,difficulty:clamp((level-1)/10,0,1),seed};
}
