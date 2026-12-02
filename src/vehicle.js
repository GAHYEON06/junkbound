import * as THREE from 'three';

// Original JUNKBOUND model kit. Geometry, labels and PBR artwork are shared;
// attaching a previously used part never allocates a new texture or material.
const geometries = new Map(), labels = new Map();
const scratch = new THREE.Object3D(), up = new THREE.Vector3(0,1,0);
let seed=59017;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const clamp=THREE.MathUtils.clamp;
function geometry(key,build){if(!geometries.has(key))geometries.set(key,build());return geometries.get(key);}
function artwork(kind){
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
  x.fillStyle=kind==='paint'?'#b6bc94':kind==='cloth'?'#9ca7a0':'#929b98';x.fillRect(0,0,512,512);
  for(let i=0;i<8000;i++){let v=80+Math.floor(random()*135);x.fillStyle=`rgba(${v},${v},${v},${kind==='cloth'?.12:.08})`;x.fillRect(random()*512,random()*512,1+random()*3,1+random()*2);}
  if(kind==='cloth'){for(let i=0;i<512;i+=4){x.strokeStyle='#213b3b25';x.lineWidth=.7;x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.moveTo(0,i);x.lineTo(512,i);x.stroke();}}
  else{
    for(let i=0;i<270;i++){let a=random()*512,b=random()*512;x.strokeStyle=i%3===0?'rgba(31,45,43,.38)':'rgba(232,230,191,.24)';x.lineWidth=.4+random()*1.4;x.beginPath();x.moveTo(a,b);x.lineTo(a+3+random()*40,b+(random()-.5)*8);x.stroke();}
    if(kind==='paint')for(let i=0;i<240;i++){let a=random()*512,b=random()*512;x.fillStyle=i%3?'#323d3299':'#79573799';x.fillRect(a,b,1+random()*6,1+random()*3);}
    for(let i=0;i<13;i++){let a=random()*512,b=random()*512,r=15+random()*42;let grad=x.createRadialGradient(a,b,0,a,b,r);grad.addColorStop(0,'#28362e45');grad.addColorStop(1,'#28362e00');x.fillStyle=grad;x.fillRect(a-r,b-r,r*2,r*2);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}
const metalMap=artwork('metal'),paintMap=artwork('paint'),clothMap=artwork('cloth');
const metal=new THREE.MeshStandardMaterial({color:0x778b8b,map:metalMap,bumpMap:metalMap,bumpScale:.006,metalness:.82,roughness:.48});
const dark=new THREE.MeshStandardMaterial({color:0x222e31,map:metalMap,metalness:.7,roughness:.56});
const rubber=new THREE.MeshStandardMaterial({color:0x20292a,map:clothMap,bumpMap:clothMap,bumpScale:.014,roughness:.98});
const chrome=new THREE.MeshStandardMaterial({color:0xc6d3cd,map:metalMap,metalness:.94,roughness:.28});
const yellow=new THREE.MeshStandardMaterial({color:0xd5df68,map:paintMap,bumpMap:paintMap,bumpScale:.006,metalness:.36,roughness:.59});
const red=new THREE.MeshStandardMaterial({color:0xc64b33,map:paintMap,bumpMap:paintMap,bumpScale:.004,metalness:.42,roughness:.6});
const fridgePaint=new THREE.MeshStandardMaterial({color:0xc6ccba,map:paintMap,bumpMap:paintMap,bumpScale:.005,metalness:.32,roughness:.65});
const wire=new THREE.MeshStandardMaterial({color:0x283e3b,map:clothMap,roughness:.88});
const copper=new THREE.MeshStandardMaterial({color:0xa4824e,map:metalMap,metalness:.8,roughness:.55});
const cloth=new THREE.MeshStandardMaterial({color:0xffffff,map:clothMap,bumpMap:clothMap,bumpScale:.008,roughness:.9,side:THREE.DoubleSide,vertexColors:true});
const eyeLight=new THREE.MeshStandardMaterial({color:0xd5f5d0,emissive:0x8fbf9c,emissiveIntensity:1.15,roughness:.35});
const pupilMat=new THREE.MeshStandardMaterial({color:0x122e2b,roughness:.45});
const lightAmber=new THREE.MeshStandardMaterial({color:0xf0bb61,emissive:0xb47b24,emissiveIntensity:.7,roughness:.6});
const jetMat=new THREE.MeshBasicMaterial({color:0xc6f1ed,transparent:true,opacity:.52,depthWrite:false,side:THREE.DoubleSide});
const jetCore=new THREE.MeshBasicMaterial({color:0xf4ffed,transparent:true,opacity:.8,depthWrite:false});
function mesh(g,m,p,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
const box=(p,s,m,x=0,y=0,z=0)=>mesh(geometry('box:'+s.join(','),()=>new THREE.BoxGeometry(...s)),m,p,x,y,z);
function cyl(p,r,h,m,x=0,y=0,z=0,n=20,r2=r){return mesh(geometry(`cyl:${r}:${r2}:${h}:${n}`,()=>new THREE.CylinderGeometry(r,r2,h,n)),m,p,x,y,z);}
function sphere(p,r,m,x=0,y=0,z=0,segments=16){return mesh(geometry(`sphere:${r}:${segments}`,()=>new THREE.SphereGeometry(r,segments,10)),m,p,x,y,z);}
function torus(p,r,t,m,x=0,y=0,z=0,n=32){return mesh(geometry(`torus:${r}:${t}:${n}`,()=>new THREE.TorusGeometry(r,t,6,n)),m,p,x,y,z);}
function tube(p,a,b,r,m=chrome){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),length=Number(d.length().toFixed(6));const o=cyl(p,r,length,m,0,0,0,10);o.position.copy(av.add(bv).multiplyScalar(.5));o.quaternion.setFromUnitVectors(up,d.normalize());return o;}
function instances(p,g,m,transforms){const o=new THREE.InstancedMesh(g,m,transforms.length);transforms.forEach((v,i)=>{scratch.position.set(...(v.p||[0,0,0]));scratch.rotation.set(...(v.r||[0,0,0]));scratch.scale.set(...(v.s||[1,1,1]));scratch.updateMatrix();o.setMatrixAt(i,scratch.matrix);});o.castShadow=true;o.receiveShadow=true;o.instanceMatrix.needsUpdate=true;p.add(o);return o;}
function label(text,bg='#c8d674',fg='#23332d',small=false){const key=text+bg+fg+small;if(labels.has(key))return labels.get(key);const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,512,256);x.strokeStyle=fg;x.lineWidth=4;x.strokeRect(12,12,488,232);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font=`900 ${small?48:104}px Arial`;x.fillText(text,256,134);for(let i=0;i<230;i++){x.fillStyle=i%2?'#102a2b18':'#d9e6bd1a';x.fillRect(random()*512,random()*256,random()*12,random()*3);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshStandardMaterial({map:t,metalness:.15,roughness:.77});labels.set(key,m);return m;}
const serial=label('JB–01'),co2=label('CO₂','#e6dfbd','#30413a'),ice=label('COLD / 03','#c3d7cc','#334e48',true),warning=label('DO NOT SHAKE','#c6d36d','#263a30',true);
function boltBatch(parent,positions,r=.014){return instances(parent,geometry(`bolts:${r}`,()=>new THREE.CylinderGeometry(r,r,.012,6)),chrome,positions.map(p=>({p,r:[Math.PI/2,0,0]})));}

export function makePart(type){
  const g=new THREE.Group();g.name='JUNKBOUND / '+type;g.userData.type=type;
  if(type==='fan'){
    box(g,[.46,.055,.35],dark,0,-.02,0);box(g,[.35,.015,.29],metal,0,.015,0);
    cyl(g,.038,.57,chrome,0,.31,.035);cyl(g,.054,.08,dark,0,.12,.035);
    const cage=new THREE.Group();cage.position.set(0,.67,0);g.add(cage);
    torus(cage,.365,.025,metal,0,0,-.045,40);torus(cage,.325,.008,chrome,0,0,-.09,36);torus(cage,.235,.006,chrome,0,0,-.105,32);torus(cage,.14,.006,chrome,0,0,-.11,28);
    const spokes=[];for(let k=0;k<14;k++){const a=k*Math.PI/7;spokes.push({p:[Math.cos(a)*.185,Math.sin(a)*.185,-.1],r:[0,0,a-Math.PI/2]});}instances(cage,geometry('fan-spoke',()=>new THREE.CylinderGeometry(.005,.005,.36,6)),chrome,spokes);
    const rotor=new THREE.Group();rotor.position.z=-.025;cage.add(rotor);g.userData.rotor=rotor;
    const blades=[];for(let k=0;k<4;k++){const a=k*Math.PI/2;blades.push({p:[Math.cos(a)*.18,Math.sin(a)*.18,0],r:[0,0,a+.55],s:[1,.4,.09]});}instances(rotor,geometry('fan-blade',()=>new THREE.SphereGeometry(.175,12,8)),yellow,blades);
    const hub=cyl(cage,.066,.1,dark,0,0,-.095);hub.rotation.x=Math.PI/2;
    sphere(cage,.047,chrome,0,0,-.153).scale.z=.35;
    const motor=cyl(cage,.112,.17,dark,0,0,.12);motor.rotation.x=Math.PI/2;
    const vents=[];for(let k=0;k<6;k++)vents.push({p:[-.075+k*.03,0,.21],s:[1,1,1]});instances(cage,geometry('fan-motor-vent',()=>new THREE.BoxGeometry(.008,.105,.012)),metal,vents);
    tube(g,[.02,.53,.2],[.15,.25,.17],.012,wire);tube(g,[.15,.25,.17],[.1,.025,.13],.012,wire);
    box(g,[.13,.047,.095],red,.1,.034,.1);boltBatch(g,[[-.16,.018,-.12],[.16,.018,-.12]]);
    g.userData.animate=(state,dt)=>{rotor.rotation.z+=dt*(state.phase==='menu'?7:Math.max(9,Math.hypot(state.velocity?.x||0,state.velocity?.z||0)*2.4+12));cage.rotation.y=Math.sin((state.time||0)*1.2)*.035;};
  }else if(type==='extinguisher'){
    cyl(g,.145,.56,red,0,.33,0,24);sphere(g,.145,red,0,.61,0).scale.y=.5;sphere(g,.145,dark,0,.055,0).scale.y=.25;
    for(const y of [.17,.49]){const band=cyl(g,.15,.027,metal,0,y,0);box(g,[.045,.04,.025],chrome,.137,y,-.04);}
    box(g,[.2,.24,.012],co2,0,.35,-.148);cyl(g,.055,.1,copper,0,.71,0);
    const lever=new THREE.Group();lever.position.set(-.07,.76,0);g.add(lever);box(lever,[.25,.025,.065],dark,.1,.025,0);box(g,[.23,.025,.065],metal,.045,.735,0);g.userData.trigger=lever;
    const gauge=cyl(g,.047,.024,chrome,-.068,.72,-.065);gauge.rotation.x=Math.PI/2;
    const dial=cyl(g,.037,.026,fridgePaint,-.068,.72,-.068);dial.rotation.x=Math.PI/2;
    const needle=new THREE.Group();needle.position.set(-.068,.72,-.084);g.add(needle);box(needle,[.004,.032,.003],red,0,.012,0);
    tube(g,[.035,.71,.02],[.22,.59,.04],.019,wire);tube(g,[.22,.59,.04],[.24,.3,.12],.019,wire);
    const nozzle=new THREE.Group();nozzle.position.set(.24,.29,.12);g.add(nozzle);const bell=cyl(nozzle,.024,.19,dark,0,0,.075,16,.048);bell.rotation.x=Math.PI/2;const rim=cyl(nozzle,.05,.025,metal,0,0,.18);rim.rotation.x=Math.PI/2;
    const jet=new THREE.Group();jet.position.z=.2;nozzle.add(jet);const plume=mesh(geometry('pressure-jet',()=>new THREE.ConeGeometry(.1,.7,10,1,true)),jetMat,jet,0,0,.35);plume.rotation.x=-Math.PI/2;const core=mesh(geometry('pressure-core',()=>new THREE.ConeGeometry(.04,.45,8)),jetCore,jet,0,0,.2);core.rotation.x=-Math.PI/2;jet.visible=false;jet.children.forEach(o=>{o.castShadow=false;});
    box(g,[.018,.19,.07],metal,-.151,.33,.04);
    g.userData.nozzle=nozzle;g.userData.jet=jet;g.userData.animate=(state,dt)=>{const active=!!state.boosting;lever.rotation.z=THREE.MathUtils.damp(lever.rotation.z,active?-.22:0,12,dt);needle.rotation.z=THREE.MathUtils.damp(needle.rotation.z,(1-(state.energy??100)/100)*1.8-.7,6,dt);jet.visible=active;jet.scale.set(1+Math.sin((state.time||0)*70)*.12,1+Math.cos((state.time||0)*63)*.1,1+Math.sin((state.time||0)*87)*.2);};
  }else if(type==='umbrella'){
    tube(g,[0,-.04,0],[0,1.47,0],.018,chrome);cyl(g,.033,.18,dark,0,.08,0);
    const handle=torus(g,.055,.018,dark,.035,.02,0,18);handle.rotation.y=Math.PI/2;
    const canopy=new THREE.Group();canopy.position.y=1.12;g.add(canopy);g.userData.canopy=canopy;
    const canopyGeo=geometry('umbrella-panels',()=>{const vertices=[],colors=[],palette=[new THREE.Color('#548c92'),new THREE.Color('#315a69')];const count=12,rings=[0,.3,.6,.87];function point(r,a){return [Math.cos(a)*r,.36*(1-Math.pow(r/.87,1.55)),Math.sin(a)*r];}for(let k=0;k<count;k++){const a=k*Math.PI*2/count,b=(k+1)*Math.PI*2/count,col=palette[k%2];for(let n=0;n<rings.length-1;n++){let p0=point(rings[n],a),p1=point(rings[n+1],a),p2=point(rings[n+1],b),p3=point(rings[n],b);const tri=n===0?[...p0,...p1,...p2]:[...p0,...p1,...p2,...p0,...p2,...p3];vertices.push(...tri);for(let v=0;v<tri.length/3;v++)colors.push(col.r,col.g,col.b);}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const uvs=[];for(let i=0;i<vertices.length;i+=3)uvs.push(vertices[i]/1.74+.5,vertices[i+2]/1.74+.5);geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.computeVertexNormals();return geo;});mesh(canopyGeo,cloth,canopy);
    const ribs=[];for(let k=0;k<12;k++){const a=k*Math.PI/6;const d=new THREE.Vector3(Math.cos(a)*.87,-.36,Math.sin(a)*.87);const o=new THREE.Object3D();o.position.set(Math.cos(a)*.435,.18,Math.sin(a)*.435);o.quaternion.setFromUnitVectors(up,d.normalize());o.updateMatrix();ribs.push(o.matrix.clone());}const ribsMesh=new THREE.InstancedMesh(geometry('umbrella-rib',()=>new THREE.CylinderGeometry(.006,.006,.941,6)),chrome,12);ribs.forEach((m,i)=>ribsMesh.setMatrixAt(i,m));ribsMesh.castShadow=true;canopy.add(ribsMesh);
    cyl(canopy,.025,.12,metal,0,.4,0);const runner=cyl(g,.037,.08,metal,0,.91,0);
    box(g,[.042,.14,.03],wire,.032,.37,0);
    g.userData.openAmount=1;g.userData.animate=(state,dt)=>{const target=state.phase==='menu'||state.gliding||state.canopyOpen?1:0;const open=THREE.MathUtils.damp(g.userData.openAmount,target,7,dt);g.userData.openAmount=open;canopy.scale.set(.1+open*.9,2.1-open*1.1,.1+open*.9);canopy.position.y=.68+open*.44;canopy.rotation.z=state.gliding?Math.sin((state.time||0)*8)*.025:0;runner.position.y=.5+open*.41;};
  }else if(type==='fridge'){
    box(g,[.68,1.14,.61],fridgePaint,0,.55,.015);box(g,[.7,.055,.63],dark,0,-.028,.015);
    const seamPlate=box(g,[.638,1.067,.025],wire,0,.55,-.3);
    const door=new THREE.Group();door.position.set(-.326,.55,-.329);g.add(door);g.userData.door=door;
    box(door,[.648,1.064,.055],fridgePaint,.324,0,0);box(door,[.645,.012,.058],dark,.324,.19,-.006);
    tube(door,[.535,-.03,-.046],[.535,.12,-.046],.014,chrome);tube(door,[.535,.3,-.046],[.535,.4,-.046],.012,chrome);
    box(door,[.29,.115,.008],ice,.24,.38,-.032);box(door,[.27,.085,.008],warning,.2,-.28,-.033);
    const hinges=[{p:[-.346,.19,-.27]},{p:[-.346,.88,-.27]}];instances(g,geometry('fridge-hinge',()=>new THREE.BoxGeometry(.036,.07,.075)),metal,hinges);
    const vents=[];for(let i=0;i<7;i++)vents.push({p:[0,.08+i*.036,.325]});instances(g,geometry('fridge-back-vent',()=>new THREE.BoxGeometry(.43,.015,.013)),dark,vents);
    const coilPoints=[];for(let k=0;k<7;k++){coilPoints.push(new THREE.Vector3(k%2?-.24:.24,.37+k*.09,.337));coilPoints.push(new THREE.Vector3(k%2?.24:-.24,.37+k*.09,.337));}const coilGeo=geometry('fridge-cooling-coil',()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPoints),60,.009,5,false));mesh(coilGeo,dark,g);
    for(const x of [-.25,.25])box(g,[.08,.07,.09],rubber,x,-.075,.17);
    boltBatch(g,[[-.27,.99,.327],[.27,.99,.327],[-.27,.32,.327],[.27,.32,.327]],.012);
    g.userData.animate=(state,dt)=>{const speed=Math.hypot(state.velocity?.x||0,state.velocity?.z||0),bump=state.grounded===false?.05:Math.min(.035,speed*.004);const target=Math.sin((state.time||0)*18)*bump+Math.abs(state.roll||0)*.055;door.rotation.y=THREE.MathUtils.damp(door.rotation.y,target,17,dt);};
  }
  g.userData.reset=()=>{g.rotation.set(0,0,0);g.position.set(0,0,0);g.scale.set(1,1,1);};
  return g;
}

export function createVehicle(scene){
  const root=new THREE.Group();root.name='JUNKBOUND / Original one-wheel salvager';scene.add(root);const rig=new THREE.Group();root.add(rig);
  const wheel=new THREE.Group();rig.add(wheel);const tire=torus(wheel,.49,.166,rubber,0,0,0,48);tire.rotation.y=Math.PI/2;
  const treadMatrices=[];for(let i=0;i<32;i++){let a=i*Math.PI/16;treadMatrices.push({p:[0,Math.cos(a)*.553,Math.sin(a)*.553],r:[a,0,0]});}instances(wheel,geometry('wheel-tread',()=>new THREE.BoxGeometry(.31,.101,.09)),dark,treadMatrices);
  const wheelBolts=[];for(const x of [-.183,.183]){const hub=cyl(wheel,.315,.055,metal,x,0,0,28);hub.rotation.z=Math.PI/2;const rim=torus(wheel,.266,.019,chrome,x*1.19,0,0,32);rim.rotation.y=Math.PI/2;const cap=cyl(wheel,.117,.078,yellow,x*1.32,0,0,18);cap.rotation.z=Math.PI/2;for(let i=0;i<8;i++){const a=i*Math.PI/4;wheelBolts.push({p:[x*1.27,Math.sin(a)*.219,Math.cos(a)*.219],r:[0,0,Math.PI/2]});}}instances(wheel,geometry('wheel-bolts',()=>new THREE.CylinderGeometry(.016,.016,.018,6)),chrome,wheelBolts);
  box(rig,[.72,.22,.66],dark,0,.445,0);box(rig,[.76,.048,.71],yellow,0,.58,0);
  box(rig,[.66,.17,.035],metal,0,.447,-.345);box(rig,[.42,.12,.009],serial,0,.45,-.367);
  const panelScrews=[];for(const x of [-.29,.29])for(const y of [.4,.5])panelScrews.push([x,y,-.371]);boltBatch(rig,panelScrews,.012);
  const ventSlots=[];for(let i=0;i<6;i++)ventSlots.push({p:[-.2+i*.08,.467,.343]});instances(rig,geometry('chassis-vents',()=>new THREE.BoxGeometry(.039,.075,.008)),metal,ventSlots);
  const bumper=new THREE.Group();rig.add(bumper);tube(bumper,[-.34,.36,-.38],[.34,.36,-.38],.028,chrome);tube(bumper,[-.34,.36,-.38],[-.34,.47,-.32],.024,chrome);tube(bumper,[.34,.36,-.38],[.34,.47,-.32],.024,chrome);
  const suspension=new THREE.Group();rig.add(suspension);for(const x of [-.32,.32]){tube(suspension,[x,.17,-.1],[x,.56,.12],.026,chrome);const coils=[];for(let i=0;i<6;i++)coils.push({p:[x,.275+i*.038,.02],r:[Math.PI/2,0,0]});instances(suspension,geometry('suspension-coil',()=>new THREE.TorusGeometry(.048,.009,5,12)),metal,coils);box(rig,[.09,.07,.14],dark,x,.56,.09);}
  tube(rig,[-.25,.62,.12],[-.29,.79,.17],.013,wire);tube(rig,[-.29,.79,.17],[.12,.72,.17],.013,wire);
  const head=new THREE.Group();head.position.set(0,.9,-.1);rig.add(head);box(head,[.59,.29,.34],yellow);box(head,[.49,.181,.022],dark,0,-.005,-.18);
  const headScrews=[[-.254,.102,-.181],[.254,.102,-.181],[-.254,-.102,-.181],[.254,-.102,-.181]];boltBatch(head,headScrews,.009);
  const eyes=[],pupils=[];for(const x of [-.138,.138]){const eye=new THREE.Group();eye.position.set(x,.018,-.202);head.add(eye);const sclera=sphere(eye,.064,eyeLight,0,0,0);sclera.scale.set(1,.83,.25);const pupil=sphere(eye,.028,pupilMat,0,0,-.017);pupil.scale.set(.68,1,.18);eyes.push(eye);pupils.push(pupil);const brow=box(head,[.108,.018,.026],dark,x,.095,-.202);brow.rotation.z=x<0?-.08:.08;}
  box(head,[.12,.008,.008],eyeLight,0,-.09,-.196);const ear=cyl(head,.055,.028,metal,.311,0,0);ear.rotation.z=Math.PI/2;
  const antenna=new THREE.Group();antenna.position.set(.22,.6,.16);rig.add(antenna);tube(antenna,[0,0,0],[.05,.56,.035],.011,chrome);sphere(antenna,.036,red,.05,.58,.035,10);
  const tailLight=box(rig,[.09,.04,.026],lightAmber,0,.47,.366);
  const slots=new THREE.Group();rig.add(slots);const attached=new Map(),pool=new Map();let wheelSpin=0,lastYaw=0,lastVertical=0,impact=0;
  function acquire(type){const list=pool.get(type);return list?.pop()||makePart(type);}
  function release(obj){slots.remove(obj);const type=obj.userData.type,list=pool.get(type)||[];if(list.length<8){list.push(obj);pool.set(type,list);}/* Shared GPU resources deliberately remain alive; excess object graphs are collectible. */}
  function update(state,dt){
    dt=clamp(Number.isFinite(dt)?dt:0,0,.1);if(state.phase&&state.phase!=='playing'&&state.phase!=='menu')dt=0;const position=state.position||{x:0,y:0,z:0},velocity=state.velocity||{x:0,y:0,z:0},time=Number(state.time)||0,speed=Math.hypot(velocity.x||0,velocity.z||0),yaw=Number(state.yaw)||0;
    root.position.set(position.x||0,position.y||0,position.z||0);root.rotation.y=yaw;
    wheelSpin-=speed*dt/.49;wheel.rotation.x=wheelSpin;
    const landing=state.grounded&&lastVertical<-.5;impact=THREE.MathUtils.damp(impact,landing?Math.min(.09,-lastVertical*.009):0,landing?30:9,dt);lastVertical=Number(velocity.y)||0;
    rig.rotation.z=THREE.MathUtils.damp(rig.rotation.z,state.roll||0,8,dt);rig.rotation.x=THREE.MathUtils.damp(rig.rotation.x,(state.pitch||0)+(state.boosting?-.025:0),8,dt);
    rig.position.y=Math.sin(time*16)*Math.min(.017,speed*.002)-impact;suspension.scale.y=1-impact*2.1;
    let deltaYaw=THREE.MathUtils.euclideanModulo(yaw-lastYaw+Math.PI,Math.PI*2)-Math.PI;const steering=dt>.001?clamp(deltaYaw/dt,-2,2):0;lastYaw=yaw;
    head.rotation.y=THREE.MathUtils.damp(head.rotation.y,steering*.12+Math.sin(time*1.4)*.035,8,dt);head.rotation.z=-(state.roll||0)*.28;head.rotation.x=THREE.MathUtils.damp(head.rotation.x,(state.boosting?-.07:0)+Math.sin(time*1.8)*.018,7,dt);
    const blinkPhase=THREE.MathUtils.euclideanModulo(time+1.3,4.4),blink=blinkPhase<.12?Math.max(.07,Math.abs(blinkPhase-.06)/.06):1;
    eyes.forEach((eye,i)=>{eye.scale.y=blink;pupils[i].position.x=THREE.MathUtils.damp(pupils[i].position.x,steering*.009+Math.sin(time*.8)*.004,6,dt);});antenna.rotation.z=Math.sin(time*12)*Math.min(.04,speed*.006)-steering*.025;
    tailLight.material=state.boosting?red:lightAmber;
    const parts=state.attached||[],ids=new Set(parts.map(a=>a.id));for(const [id,obj] of attached){if(!ids.has(id)){release(obj);attached.delete(id);}}
    parts.forEach((part,i)=>{let obj=attached.get(part.id);if(!obj){obj=acquire(part.type);obj.userData.reset?.();slots.add(obj);attached.set(part.id,obj);const side=part.side==='left'?-1:part.side==='right'?1:(Number(part.side)||((i%2)*2-1));obj.position.set(side*.66,.42,(Math.floor(i/2)-.5)*.64);obj.rotation.z=-side*.12;if(!obj.userData.mount){const mount=new THREE.Group();tube(mount,[0,0,0],[-side*.36,-.12,0],.031,metal);box(mount,[.075,.08,.12],dark,0,0,0);obj.add(mount);obj.userData.mount=mount;obj.userData.mountSide=side;}else obj.userData.mount.scale.x=side/(obj.userData.mountSide||side);}
      obj.userData.animate?.(state,dt);
    });
  }
  return {root,update};
}
