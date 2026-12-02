import * as THREE from 'three';

const metal = new THREE.MeshStandardMaterial({color:0x45535a,metalness:.82,roughness:.38});
const dark = new THREE.MeshStandardMaterial({color:0x151d21,metalness:.65,roughness:.48});
const rubber = new THREE.MeshStandardMaterial({color:0x171b1c,roughness:.92});
const chrome = new THREE.MeshStandardMaterial({color:0xb4c3c6,metalness:.95,roughness:.2});
const yellow = new THREE.MeshStandardMaterial({color:0xcad65b,metalness:.5,roughness:.38});
const red = new THREE.MeshStandardMaterial({color:0x9c3324,metalness:.55,roughness:.4});
const cloth = new THREE.MeshStandardMaterial({color:0x337886,metalness:.08,roughness:.83,side:THREE.DoubleSide});
const glow = new THREE.MeshStandardMaterial({color:0xa4ffff,emissive:0x75ffff,emissiveIntensity:2.5,roughness:.15});
function mesh(g,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const box=(p,s,m,x=0,y=0,z=0)=>mesh(new THREE.BoxGeometry(...s),m,p,x,y,z);
const cyl=(p,r,h,m,x=0,y=0,z=0)=>mesh(new THREE.CylinderGeometry(r,r,h,24),m,p,x,y,z);
function tube(p,a,b,r,m=chrome){const d=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const o=mesh(new THREE.CylinderGeometry(r,r,d.length(),10),m,p);o.position.copy(new THREE.Vector3(...a).addScaledVector(d,.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;}
function label(text,bg='#c4d060',fg='#172226'){
 const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,256,128);x.fillStyle=fg;x.font='900 54px Arial';x.textAlign='center';x.fillText(text,128,83);for(let i=0;i<90;i++){x.fillStyle='rgba(0,0,0,.10)';x.fillRect((i*37)%256,(i*13)%128,3,1);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.7,metalness:.25});
}
const serial=label('JB—01');

export function makePart(type){
 const g=new THREE.Group();g.userData.type=type;
 if(type==='fan'){
  const pole=cyl(g,.045,.65,chrome,0,.28,0);box(g,[.44,.07,.34],metal,0,-.04,0);
  const cage=new THREE.Group();cage.position.y=.65;g.add(cage);
  const rim=mesh(new THREE.TorusGeometry(.38,.034,8,40),metal,cage);rim.rotation.y=Math.PI;
  for(let k=0;k<12;k++){let a=k*Math.PI/6;tube(cage,[0,0,-.09],[Math.cos(a)*.37,Math.sin(a)*.37,-.02],.009,chrome);}
  for(const r of [.15,.25,.34])mesh(new THREE.TorusGeometry(r,.007,5,32),chrome,cage,0,0,-.03);
  const rotor=new THREE.Group();cage.add(rotor);g.userData.rotor=rotor;
  for(let k=0;k<3;k++){let a=k*2*Math.PI/3;const b=mesh(new THREE.SphereGeometry(.19,12,8),yellow,rotor,Math.cos(a)*.18,Math.sin(a)*.18,.02);b.scale.set(1,.36,.09);b.rotation.z=a+.4;}
  const hub=cyl(cage,.09,.13,metal);hub.rotation.x=Math.PI/2;hub.position.z=.02;
  box(g,[.2,.2,.17],dark,0,.65,.17);tube(g,[0,.3,.15],[.17,0,.2],.015,dark);
 }else if(type==='extinguisher'){
  cyl(g,.16,.65,red,0,.34,0);mesh(new THREE.SphereGeometry(.16,20,12),red,g,0,.67,0).scale.y=.45;
  cyl(g,.09,.08,chrome,0,.76,0);box(g,[.27,.045,.08],dark,.07,.83,0);tube(g,[.06,.75,0],[.28,.63,0],.03,dark);tube(g,[.28,.63,0],[.3,.27,.02],.025,dark);
  box(g,[.23,.23,.016],label('CO₂','#e3d7bd','#262b2c'),0,.37,-.16);
  const nozzle=cyl(g,.045,.15,dark,.3,.2,.02);nozzle.rotation.z=.4;
  const gauge=cyl(g,.055,.025,chrome,-.09,.77,-.04);gauge.rotation.x=Math.PI/2;
 }else if(type==='umbrella'){
  tube(g,[0,0,0],[0,1.2,0],.025,chrome);
  const canopy=new THREE.Group();canopy.position.y=1.1;g.add(canopy);g.userData.canopy=canopy;
  const vertices=[],normals=[];for(let k=0;k<10;k++){const a=k*Math.PI/5,b=(k+1)*Math.PI/5;vertices.push(0,.3,0,Math.cos(a)*.85,0,Math.sin(a)*.85,Math.cos(b)*.85,0,Math.sin(b)*.85);tube(canopy,[0,.28,0],[Math.cos(a)*.85,0,Math.sin(a)*.85],.012,chrome);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();mesh(geo,cloth,canopy);
  cyl(canopy,.025,.18,chrome,0,.37,0);
 }else if(type==='fridge'){
  box(g,[.68,1.18,.62],new THREE.MeshStandardMaterial({color:0xb1b7a9,metalness:.55,roughness:.5}),0,.55,0);
  box(g,[.64,.32,.05],metal,0,.95,-.33);box(g,[.64,.69,.05],metal,0,.39,-.33);
  tube(g,[.2,.48,-.38],[.2,.74,-.38],.025,chrome);tube(g,[.2,.9,-.38],[.2,1.03,-.38],.02,chrome);
  for(let i=0;i<6;i++)box(g,[.46,.018,.015],dark,0,.12+i*.035,.32);
  box(g,[.22,.11,.008],label('ICE','#b6c6c5'),-.13,.87,-.36);
 }
 return g;
}

export function createVehicle(scene){
 const root=new THREE.Group();scene.add(root);const rig=new THREE.Group();root.add(rig);
 const wheel=mesh(new THREE.TorusGeometry(.49,.17,14,48),rubber,rig,0,0,0);wheel.rotation.y=Math.PI/2;
 const axle=new THREE.Group();rig.add(axle);
 for(const x of [-.18,.18]){const hub=cyl(axle,.31,.09,metal,x,0,0);hub.rotation.z=Math.PI/2;const cap=cyl(axle,.12,.11,yellow,x*1.4,0,0);cap.rotation.z=Math.PI/2;for(let i=0;i<8;i++){const a=i*Math.PI/4;const bolt=cyl(axle,.018,.12,chrome,x,Math.sin(a)*.23,Math.cos(a)*.23);bolt.rotation.z=Math.PI/2;}}
 for(let i=0;i<36;i++){const a=i*Math.PI/18;const tread=box(wheel,[.09,.12,.31],dark,Math.sin(a)*.51,Math.cos(a)*.51,0);tread.rotation.z=-a;}
 box(rig,[.72,.28,.7],metal,0,.46,0);box(rig,[.75,.04,.73],yellow,0,.62,0);box(rig,[.48,.15,.05],serial,0,.46,.37);
 for(const x of [-.33,.33]){tube(rig,[x,.25,-.2],[x,.6,.2],.035,chrome);for(let i=0;i<4;i++)cyl(rig,.058,.025,dark,x,.3+i*.05,0);}
 const head=new THREE.Group();head.position.set(0,.91,-.13);rig.add(head);box(head,[.61,.3,.35],yellow);box(head,[.52,.19,.035],dark,0,0,-.19);
 for(const x of [-.16,.16]){const eye=mesh(new THREE.SphereGeometry(.066,16,10),glow,head,x,.01,-.22);eye.scale.z=.3;}
 tube(rig,[.24,.62,.14],[.3,1.17,.21],.014,chrome);mesh(new THREE.SphereGeometry(.038,8,8),red,rig,.3,1.19,.21);
 const slots=new THREE.Group();rig.add(slots);const attached=new Map();let wheelSpin=0;
 function update(state,dt){
  root.position.set(state.position.x,state.position.y,state.position.z);root.rotation.y=state.yaw;
  const speed=Math.hypot(state.velocity.x,state.velocity.z);wheelSpin-=speed*dt/.49;wheel.rotation.z=wheelSpin;
  rig.rotation.z=THREE.MathUtils.damp(rig.rotation.z,state.roll||0,8,dt);rig.rotation.x=THREE.MathUtils.damp(rig.rotation.x,state.pitch||0,8,dt);rig.position.y=Math.sin(state.time*15)*Math.min(.025,speed*.003);
  head.rotation.y=Math.sin(state.time*1.7)*.07;head.rotation.z=-(state.roll||0)*.3;
  const ids=new Set(state.attached.map(a=>a.id));for(const [id,obj]of attached){if(!ids.has(id)){slots.remove(obj);attached.delete(id);}}
  state.attached.forEach((part,i)=>{let obj=attached.get(part.id);if(!obj){obj=makePart(part.type);slots.add(obj);attached.set(part.id,obj);const side=part.side==='left'?-1:part.side==='right'?1:(Number(part.side)||((i%2)*2-1));obj.position.set(side*.66,.42,(Math.floor(i/2)-.5)*.64);obj.rotation.z=-side*.12;tube(obj,[0,0,0],[-side*.36,-.12,0],.038,metal);}
   if(obj.userData.rotor)obj.userData.rotor.rotation.z+=dt*(state.phase==='playing'?24:5);
   if(obj.userData.canopy){let t=state.velocity.y<-.2?1:.6;obj.userData.canopy.scale.setScalar(THREE.MathUtils.damp(obj.userData.canopy.scale.x,t,5,dt));}
  });
 }
 return {root,update};
}
