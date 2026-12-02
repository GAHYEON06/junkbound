import * as THREE from 'three';

// Original model kit: large authored forms, a restrained material palette and
// graphic safety details. Geometry/material caches are shared by every pickup.
const cache=new Map(),scratch=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
const clamp=THREE.MathUtils.clamp,damp=THREE.MathUtils.damp;
function geo(key,build){if(!cache.has(key))cache.set(key,build());return cache.get(key);}
const material=(color,roughness=.76,metalness=.06,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const teal=material('#386f77'),tealShade=material('#28545e'),cream=material('#e7dfc8'),orange=material('#d57c43'),red=material('#b95040'),dark=material('#26353d'),rubber=material('#252e32',.98,.01),steel=material('#94a4a3',.54,.48),black=material('#17252b',.83),brass=material('#b99a63',.66,.25);
const amber=material('#ffd083',.35,.12,{emissive:'#dc8b32',emissiveIntensity:.48});
const status=material('#a7c9bc',.5,.04,{emissive:'#70a58e',emissiveIntensity:.3});
const glass=material('#e2b66d',.24,.22,{emissive:'#bd782c',emissiveIntensity:.3});
const canopyMaterial=material('#ffffff',.88,.02,{side:THREE.DoubleSide,vertexColors:true});
const jetMaterial=new THREE.MeshBasicMaterial({color:'#d1dfcb',transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide});
const jetCoreMaterial=new THREE.MeshBasicMaterial({color:'#f1edda',transparent:true,opacity:.7,depthWrite:false});

function roundedGeometry(w,h,d,r=.065){
  const key=`rounded:${w}:${h}:${d}:${r}`;
  return geo(key,()=>{
    const bevel=Math.min(.035,d*.2,r*.45),ww=w-bevel*2,hh=h-bevel*2,rr=Math.max(.004,Math.min(r-bevel,ww*.28,hh*.28));
    const x=-ww/2,y=-hh/2,s=new THREE.Shape();
    s.moveTo(x+rr,y);s.lineTo(x+ww-rr,y);s.quadraticCurveTo(x+ww,y,x+ww,y+rr);s.lineTo(x+ww,y+hh-rr);s.quadraticCurveTo(x+ww,y+hh,x+ww-rr,y+hh);s.lineTo(x+rr,y+hh);s.quadraticCurveTo(x,y+hh,x,y+hh-rr);s.lineTo(x,y+rr);s.quadraticCurveTo(x,y,x+rr,y);
    const g=new THREE.ExtrudeGeometry(s,{depth:d-bevel*2,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:5});g.translate(0,0,-(d-bevel*2)/2);const uv=g.attributes.uv,position=g.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);g.computeVertexNormals();return g;
  });
}
function mesh(g,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
const rounded=(p,s,m,x=0,y=0,z=0,r=.065)=>mesh(roundedGeometry(...s,r),m,p,x,y,z);
const box=(p,s,m,x=0,y=0,z=0)=>mesh(geo('box:'+s.join(','),()=>new THREE.BoxGeometry(...s)),m,p,x,y,z);
function cylinder(p,r,h,m,x=0,y=0,z=0,n=24,r2=r){return mesh(geo(`cylinder:${r}:${r2}:${h}:${n}`,()=>new THREE.CylinderGeometry(r,r2,h,n)),m,p,x,y,z);}
function sphere(p,r,m,x=0,y=0,z=0){return mesh(geo('sphere:'+r,()=>new THREE.SphereGeometry(r,20,12)),m,p,x,y,z);}
function torus(p,r,t,m,x=0,y=0,z=0,n=32,arc=Math.PI*2){return mesh(geo(`torus:${r}:${t}:${n}:${arc}`,()=>new THREE.TorusGeometry(r,t,7,n,arc)),m,p,x,y,z);}
function tube(p,a,b,r,m=steel){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),direction=bv.clone().sub(av),length=Number(direction.length().toFixed(5));const o=cylinder(p,r,length,m,0,0,0,10);o.position.copy(av.add(bv).multiplyScalar(.5));o.quaternion.setFromUnitVectors(up,direction.normalize());return o;}
function instances(parent,g,m,poses){const o=new THREE.InstancedMesh(g,m,poses.length);poses.forEach((p,i)=>{scratch.position.set(...(p.p||[0,0,0]));scratch.rotation.set(...(p.r||[0,0,0]));scratch.scale.set(...(p.s||[1,1,1]));scratch.updateMatrix();o.setMatrixAt(i,scratch.matrix);});o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
function iconPlate(text,bg='#d57c43',fg='#f6ecd6'){
  return geo('plate:'+text+bg+fg,()=>{const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,256,128);x.fillStyle=fg;x.font='900 74px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(text,128,68);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;return material('#ffffff',.82,.03,{map});});
}
const serialPlate=iconPlate('01'),pressurePlate=iconPlate('02','#eee5d0','#b95040');

export function makePart(type){
  const g=new THREE.Group();g.name='JUNKBOUND / '+type;g.userData.type=type;
  if(type==='fan'){
    rounded(g,[.48,.105,.36],cream,0,.025,0,.055);rounded(g,[.22,.04,.2],teal,0,.094,.015,.025);
    const neck=rounded(g,[.09,.43,.12],teal,0,.31,.04,.04);neck.rotation.z=-.07;
    const cage=new THREE.Group();cage.position.set(0,.66,0);g.add(cage);
    const motor=cylinder(cage,.15,.24,teal,0,0,.14);motor.rotation.x=Math.PI/2;
    const rear=cylinder(cage,.125,.035,cream,0,0,.28);rear.rotation.x=Math.PI/2;
    torus(cage,.35,.034,cream,0,0,-.04,40);torus(cage,.305,.014,teal,0,0,.055,36);
    const spokes=[];for(let i=0;i<6;i++){const a=i*Math.PI/3;spokes.push({p:[Math.cos(a)*.167,Math.sin(a)*.167,-.09],r:[0,0,a-Math.PI/2]});}
    instances(cage,geo('fan-guards',()=>new THREE.CylinderGeometry(.008,.008,.31,7)),cream,spokes);
    const rotor=new THREE.Group();rotor.position.z=.015;cage.add(rotor);g.userData.rotor=rotor;
    const blade=geo('three-broad-fan-blade',()=>{const s=new THREE.Shape();s.moveTo(.035,-.025);s.bezierCurveTo(.09,-.04,.22,-.19,.29,-.1);s.bezierCurveTo(.39,.045,.24,.17,.13,.13);s.bezierCurveTo(.08,.1,.06,.04,.035,.025);s.closePath();const o=new THREE.ExtrudeGeometry(s,{depth:.018,bevelEnabled:true,bevelThickness:.005,bevelSize:.005,bevelSegments:1,steps:1,curveSegments:8});o.translate(0,0,-.009);return o;});
    instances(rotor,blade,orange,Array.from({length:3},(_,i)=>({r:[0,0,i*Math.PI*2/3]})));
    const hub=cylinder(cage,.075,.075,cream,0,0,-.105);hub.rotation.x=Math.PI/2;sphere(cage,.038,teal,0,0,-.157).scale.z=.4;
    rounded(g,[.11,.025,.075],orange,.12,.092,-.075,.016);
    g.userData.animate=(s,dt)=>{rotor.rotation.z+=dt*(s.phase==='menu'?6.5:12+Math.hypot(s.velocity?.x||0,s.velocity?.z||0)*2);cage.rotation.y=Math.sin((s.time||0)*1.4)*.035;};
  }else if(type==='extinguisher'){
    cylinder(g,.155,.56,red,0,.34,0,28);sphere(g,.155,red,0,.61,0).scale.y=.48;
    rounded(g,[.24,.08,.24],dark,0,.04,0,.045);const label=rounded(g,[.2,.225,.012],pressurePlate,0,.35,-.156,.025);
    cylinder(g,.047,.09,brass,0,.72,0,16);rounded(g,[.23,.026,.072],dark,.045,.77,0,.014);
    const lever=new THREE.Group();lever.position.set(-.065,.78,0);g.add(lever);rounded(lever,[.25,.024,.075],cream,.09,.045,0,.014);g.userData.trigger=lever;
    const gauge=cylinder(g,.052,.035,cream,-.07,.72,-.065,20);gauge.rotation.x=Math.PI/2;
    const dial=cylinder(g,.038,.038,dark,-.07,.72,-.069,20);dial.rotation.x=Math.PI/2;
    const needle=new THREE.Group();needle.position.set(-.07,.72,-.09);g.add(needle);box(needle,[.006,.032,.004],orange,0,.011,0);
    const hose=geo('extinguisher-shaped-hose',()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.035,.71,.02),new THREE.Vector3(.22,.65,.04),new THREE.Vector3(.25,.42,.12),new THREE.Vector3(.2,.27,.14)]),18,.019,8,false));mesh(hose,dark,g);
    const nozzle=new THREE.Group();nozzle.position.set(.2,.27,.14);g.add(nozzle);const bell=cylinder(nozzle,.025,.18,dark,0,0,.075,18,.055);bell.rotation.x=Math.PI/2;
    const jet=new THREE.Group();jet.position.z=.18;nozzle.add(jet);const plume=mesh(geo('soft-pressure-plume',()=>new THREE.ConeGeometry(.115,.7,10,1,true)),jetMaterial,jet,0,0,.35);plume.rotation.x=-Math.PI/2;const core=mesh(geo('pressure-plume-core',()=>new THREE.ConeGeometry(.035,.4,8)),jetCoreMaterial,jet,0,0,.2);core.rotation.x=-Math.PI/2;jet.visible=false;jet.children.forEach(o=>o.castShadow=false);
    g.userData.jet=jet;g.userData.nozzle=nozzle;g.userData.animate=(s,dt)=>{lever.rotation.z=damp(lever.rotation.z,s.boosting?-.22:0,14,dt);needle.rotation.z=damp(needle.rotation.z,(1-(s.energy??100)/100)*1.8-.7,7,dt);jet.visible=!!s.boosting;jet.scale.set(1+Math.sin((s.time||0)*67)*.1,1,1+Math.sin((s.time||0)*83)*.16);};
  }else if(type==='umbrella'){
    cylinder(g,.018,1.49,steel,0,.69,0,12);const handle=torus(g,.058,.019,dark,.038,.015,0,20,Math.PI*1.5);handle.rotation.y=Math.PI/2;
    const canopy=new THREE.Group();canopy.position.y=1.12;g.add(canopy);g.userData.canopy=canopy;
    const canopyGeo=geo('smooth-orange-cream-canopy',()=>{const p=[],n=[],colors=[],uv=[],r=.9,height=.36,palette=[new THREE.Color('#d98146'),new THREE.Color('#e8dfc4')];
      function vertex(radius,a,color){const x=Math.cos(a)*radius,z=Math.sin(a)*radius,y=height*(1-(radius/r)**2),normal=new THREE.Vector3(2*height*x/(r*r),1,2*height*z/(r*r)).normalize();p.push(x,y,z);n.push(normal.x,normal.y,normal.z);colors.push(color.r,color.g,color.b);uv.push(x/(r*2)+.5,z/(r*2)+.5);}
      for(let panel=0;panel<8;panel++)for(let angular=0;angular<8;angular++)for(let ring=0;ring<5;ring++){const a=(panel+angular/8)*Math.PI/4,b=(panel+(angular+1)/8)*Math.PI/4,r0=ring/5*r,r1=(ring+1)/5*r,col=palette[panel%2];vertex(r0,a,col);vertex(r1,a,col);vertex(r1,b,col);if(ring>0){vertex(r0,a,col);vertex(r1,b,col);vertex(r0,b,col);}}
      const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(p,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));out.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));out.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return out;});mesh(canopyGeo,canopyMaterial,canopy);
    const hem=torus(canopy,.9,.012,cream,0,0,0,64);hem.rotation.x=Math.PI/2;
    const ribs=[];for(let i=0;i<8;i++){const a=i*Math.PI/4,d=new THREE.Vector3(Math.cos(a)*.86,-.34,Math.sin(a)*.86),o=new THREE.Object3D();o.position.set(Math.cos(a)*.43,.17,Math.sin(a)*.43);o.quaternion.setFromUnitVectors(up,d.normalize());o.updateMatrix();ribs.push(o.matrix.clone());}const ribMesh=new THREE.InstancedMesh(geo('canopy-rib',()=>new THREE.CylinderGeometry(.006,.006,.925,6)),steel,8);ribs.forEach((m,i)=>ribMesh.setMatrixAt(i,m));canopy.add(ribMesh);
    sphere(canopy,.031,teal,0,.38,0);const runner=cylinder(g,.036,.085,teal,0,.9,0,12);
    g.userData.openAmount=1;g.userData.animate=(s,dt)=>{const target=s.phase==='menu'||s.gliding||s.canopyOpen?1:0,open=damp(g.userData.openAmount,target,7,dt);g.userData.openAmount=open;canopy.scale.set(.1+open*.9,2.15-open*1.15,.1+open*.9);canopy.position.y=.68+open*.44;canopy.rotation.z=s.gliding?Math.sin((s.time||0)*8)*.022:0;runner.position.y=.52+open*.38;};
  }else if(type==='fridge'){
    rounded(g,[.7,1.17,.64],cream,0,.55,.01,.09);rounded(g,[.64,1.06,.025],dark,0,.55,-.318,.065);
    const door=new THREE.Group();door.position.set(-.325,.55,-.347);g.add(door);g.userData.door=door;
    rounded(door,[.65,1.065,.065],cream,.325,0,0,.07);box(door,[.6,.014,.012],tealShade,.325,.2,-.037);
    instances(door,roundedGeometry(.038,.19,.046,.017),teal,[{p:[.55,.35,-.065]},{p:[.55,.005,-.065]}]);
    rounded(door,[.15,.075,.012],orange,.19,.35,-.039,.018);
    const vents=[];for(let i=0;i<6;i++)vents.push({p:[0,.12+i*.04,.338]});instances(g,geo('fridge-six-vents',()=>new THREE.BoxGeometry(.43,.018,.014)),dark,vents);
    instances(g,roundedGeometry(.09,.08,.12,.02),dark,[{p:[-.25,-.065,.18]},{p:[.25,-.065,.18]}]);
    g.userData.animate=(s,dt)=>{const speed=Math.hypot(s.velocity?.x||0,s.velocity?.z||0),amplitude=s.grounded===false?.05:Math.min(.023,speed*.003);door.rotation.y=damp(door.rotation.y,Math.sin((s.time||0)*17)*amplitude+Math.abs(s.roll||0)*.04,16,dt);};
  }
  g.userData.reset=()=>{g.rotation.set(0,0,0);g.position.set(0,0,0);g.scale.set(1,1,1);};return g;
}

export function createVehicle(scene){
  const root=new THREE.Group();root.name='JUNKBOUND / Original wheeled welding companion';scene.add(root);const rig=new THREE.Group();root.add(rig);
  const wheel=new THREE.Group();wheel.name='DriveWheel';root.add(wheel);const tire=torus(wheel,.49,.164,rubber,0,0,0,48);tire.rotation.y=Math.PI/2;
  const tread=[];for(let i=0;i<26;i++){const a=i*Math.PI/13;tread.push({p:[0,Math.cos(a)*.575,Math.sin(a)*.575],r:[a,0,i%2?.13:-.13]});}instances(wheel,roundedGeometry(.34,.105,.105,.025),dark,tread);
  const hubGeometry=geo('wheel-hubs',()=>new THREE.CylinderGeometry(.32,.32,.065,28));instances(wheel,hubGeometry,cream,[{p:[-.185,0,0],r:[0,0,Math.PI/2]},{p:[.185,0,0],r:[0,0,Math.PI/2]}]);
  const hubs=[];for(const side of [-1,1])for(let i=0;i<3;i++){const a=i*Math.PI*2/3;hubs.push({p:[side*.226,Math.sin(a)*.19,Math.cos(a)*.19],r:[0,0,Math.PI/2]});}instances(wheel,geo('three-purposeful-hub-bolts',()=>new THREE.CylinderGeometry(.025,.025,.018,6)),tealShade,hubs);
  instances(wheel,geo('wheel-axle-caps',()=>new THREE.CylinderGeometry(.115,.115,.075,24)),orange,[{p:[-.235,0,0],r:[0,0,Math.PI/2]},{p:[.235,0,0],r:[0,0,Math.PI/2]}]);
  rounded(rig,[.9,.28,.77],cream,0,.45,0,.09);rounded(rig,[.84,.26,.73],teal,0,.485,-.006,.08);rounded(rig,[.7,.085,.61],tealShade,0,.64,0,.04);
  rounded(rig,[.5,.16,.022],orange,0,.48,-.39,.035);box(rig,[.23,.095,.004],serialPlate,0,.48,-.405);
  // Four broad pale edge marks suggest deliberate wear; no all-over noise.
  instances(rig,roundedGeometry(.075,.028,.014,.008),cream,[{p:[-.32,.54,-.379],r:[0,0,-.08]},{p:[.32,.54,-.379],r:[0,0,.08]},{p:[-.38,.54,.16],r:[0,Math.PI/2,0]},{p:[.38,.54,-.13],r:[0,Math.PI/2,0]}]);
  const rearVents=[];for(let i=0;i<4;i++)rearVents.push({p:[-.15+i*.1,.48,.375]});instances(rig,roundedGeometry(.055,.09,.016,.016),dark,rearVents);
  const bumper=tube(rig,[-.36,.34,-.42],[.36,.34,-.42],.033,dark);const tail=rounded(rig,[.13,.055,.03],amber,0,.43,.397,.018);
  const suspension=new THREE.Group();rig.add(suspension);const struts=[];for(const side of [-1,1]){struts.push({p:[side*.32,.355,.03],r:[-.22,0,0]});rounded(rig,[.12,.075,.18],dark,side*.32,.565,.06,.025);}instances(suspension,geo('suspension-silver-struts',()=>new THREE.CylinderGeometry(.03,.03,.4,12)),steel,struts);
  const collars=[];for(const side of [-1,1])for(let i=0;i<3;i++)collars.push({p:[side*.32,.28+i*.055,.03],r:[Math.PI/2,0,0]});instances(suspension,geo('suspension-soft-collars',()=>new THREE.TorusGeometry(.047,.011,6,14)),orange,collars);
  cylinder(rig,.105,.16,dark,0,.735,-.06,20);
  const head=new THREE.Group();head.name='WeldingHelmet';head.position.set(0,.98,-.065);rig.add(head);
  rounded(head,[.74,.46,.48],cream,0,0,0,.12);rounded(head,[.66,.385,.13],teal,0,-.015,-.215,.095);rounded(head,[.54,.265,.07],dark,-.02,-.005,-.296,.075);
  const lens=new THREE.Group();lens.position.set(-.105,.015,-.35);head.add(lens);
  const collar=cylinder(lens,.124,.055,cream);collar.rotation.x=Math.PI/2;const optic=cylinder(lens,.101,.062,glass,0,0,-.018);optic.rotation.x=Math.PI/2;
  const pupil=cylinder(lens,.042,.065,amber,0,0,-.027,20);pupil.rotation.x=Math.PI/2;
  const glint=sphere(lens,.018,cream,-.032,.04,-.064);glint.scale.z=.22;
  const statusOptic=cylinder(head,.043,.03,dark,.185,-.025,-.35,18);statusOptic.rotation.x=Math.PI/2;const statusEye=cylinder(head,.027,.034,status,.185,-.025,-.355,16);statusEye.rotation.x=Math.PI/2;
  const brow=rounded(head,[.3,.047,.09],cream,-.11,.14,-.335,.025);brow.rotation.z=-.065;
  const lid=rounded(head,[.225,.22,.025],teal,-.105,.015,-.397,.04);lid.visible=false;
  const ear=cylinder(head,.065,.035,tealShade,.381,-.015,.025,20);ear.rotation.z=Math.PI/2;
  const antenna=new THREE.Group();antenna.position.set(.25,.64,.18);rig.add(antenna);tube(antenna,[0,0,0],[.055,.45,.035],.013,dark);sphere(antenna,.037,orange,.055,.48,.035);
  const mounts=new THREE.Group();mounts.name='Contact-mounted parts';root.add(mounts);
  const welds=new THREE.Group();welds.name='Contact weld seams';root.add(welds);
  const attached=new Map(),pool=new Map(),contactNormal=new THREE.Vector3();let wheelSpin=0,lastYaw=0,lastVertical=0,impact=0,previousSpeed=0;
  function acquire(type){return pool.get(type)?.pop()||makePart(type);}
  function release(object){mounts.remove(object);if(object.userData.weldPatch)welds.remove(object.userData.weldPatch);const type=object.userData.type,list=pool.get(type)||[];if(list.length<8){list.push(object);pool.set(type,list);}}
  function weldPatch(){const patch=new THREE.Group();patch.name='Short weld at actual contact';rounded(patch,[.105,.012,.064],dark,0,0,0,.012);instances(patch,geo('contact-weld-bead',()=>new THREE.SphereGeometry(.011,8,6)),brass,Array.from({length:5},(_,i)=>({p:[-.04+i*.02,.01,Math.sin(i*2)*.003],s:[1,.68,1.15]})));return patch;}
  function hasPose(part){return part.position&&Number.isFinite(part.position.x)&&Number.isFinite(part.position.y)&&Number.isFinite(part.position.z);}
  function orient(object,part){const q=part.quaternion,r=part.rotation;if(q&&[q.x,q.y,q.z,q.w].every(Number.isFinite)){object.quaternion.set(q.x,q.y,q.z,q.w).normalize();}else if(Array.isArray(r)){object.rotation.set(Number(r[0])||0,Number(r[1])||0,Number(r[2])||0);}else if(typeof r==='number'){object.rotation.set(0,r,0);}else{object.rotation.set(Number(r?.x)||0,Number(r?.y)||0,Number(r?.z)||0,r?.order||'XYZ');}}
  function update(s,dt){
    dt=clamp(Number.isFinite(dt)?dt:0,0,.1);if(s.phase&&s.phase!=='playing'&&s.phase!=='menu')dt=0;const pos=s.position||{x:0,y:0,z:0},v=s.velocity||{x:0,y:0,z:0},time=Number(s.time)||0,speed=Math.hypot(v.x||0,v.z||0),yaw=Number(s.yaw)||0;
    root.position.set(pos.x||0,pos.y||0,pos.z||0);root.rotation.y=-yaw;
    const signedSpeed=(v.x||0)*Math.sin(yaw)-(v.z||0)*Math.cos(yaw);wheelSpin-=signedSpeed*dt/.49;wheel.rotation.x=wheelSpin;
    const landing=s.grounded&&lastVertical<-.5;impact=damp(impact,landing?Math.min(.1,-lastVertical*.01):0,landing?30:9,dt);lastVertical=Number(v.y)||0;
    const acceleration=dt>.001?clamp((speed-previousSpeed)/dt,-9,9):0;previousSpeed=speed;
    rig.rotation.z=damp(rig.rotation.z,s.roll||0,9,dt);rig.rotation.x=damp(rig.rotation.x,(s.pitch||0)-acceleration*.004+(s.boosting?-.035:0),8,dt);rig.position.y=Math.sin(time*15)*Math.min(.012,speed*.0017)-impact;suspension.scale.y=1-impact*2;
    const change=THREE.MathUtils.euclideanModulo(yaw-lastYaw+Math.PI,Math.PI*2)-Math.PI,steering=dt>.001?clamp(change/dt,-2,2):0;lastYaw=yaw;
    const headTarget=s.phase==='menu'?.13+Math.sin(time*.8)*.07:-steering*.15+Math.sin(time*1.4)*.018;
    head.rotation.y=damp(head.rotation.y,headTarget,6,dt);head.rotation.z=-(s.roll||0)*.3;head.rotation.x=damp(head.rotation.x,(s.boosting?-.075:0)-acceleration*.005+Math.sin(time*1.8)*.012,8,dt);
    const blink=THREE.MathUtils.euclideanModulo(time+1.15,4.7);lid.visible=blink<.115;lid.position.y=.015+(blink<.115?Math.abs(blink-.0575)/.0575*.075:0);pupil.position.x=damp(pupil.position.x,steering*.012,7,dt);
    antenna.rotation.z=-steering*.035+Math.sin(time*11)*Math.min(.045,speed*.006);tail.material=s.boosting?red:amber;
    const parts=s.attached||[],ids=new Set(parts.map(p=>p.id));for(const [id,o]of attached)if(!ids.has(id)){release(o);attached.delete(id);}
    parts.forEach((part,i)=>{
      // Gameplay poses belong to the simulation. Missing poses never fall back
      // to side slots. Only the separate title-screen preview uses old poses.
      const posed=hasPose(part),preview=s.phase==='menu'&&!posed;
      if(!posed&&!preview){const stale=attached.get(part.id);if(stale)stale.visible=false;return;}
      let object=attached.get(part.id);
      if(!object){object=acquire(part.type);object.userData.reset?.();mounts.add(object);attached.set(part.id,object);object.userData.weldAge=0;if(part.type==='umbrella')object.userData.openAmount=(s.phase==='menu'||(part.canopyLocked?part.lockedCanopyOpen:s.gliding||s.canopyOpen||part.open))?1:0;}
      object.visible=true;object.name='Mounted part / '+part.id;object.userData.attachmentId=part.id;
      if(posed){object.position.set(part.position.x,part.position.y,part.position.z);orient(object,part);}
      else{const side=part.side==='left'?-1:part.side==='right'?1:(Number(part.side)||((i%2)*2-1));object.position.set(side*.69,.42,(Math.floor(i/2)-.5)*.67);object.rotation.set(0,0,-side*.1);}
      const contact=part.contact,point=contact?.point,normal=contact?.normal;
      if(posed&&point&&normal&&[point.x,point.y,point.z,normal.x,normal.y,normal.z].every(Number.isFinite)){
        const patch=object.userData.weldPatch||(object.userData.weldPatch=weldPatch());if(patch.parent!==welds)welds.add(patch);patch.visible=true;patch.position.set(point.x,point.y,point.z);contactNormal.set(normal.x,normal.y,normal.z);if(contactNormal.lengthSq()<1e-9)contactNormal.set(0,1,0);contactNormal.normalize();patch.quaternion.setFromUnitVectors(up,contactNormal);object.userData.weldAge+=dt;patch.scale.setScalar(1+Math.max(0,1-object.userData.weldAge/.35)*.08);
      }else if(object.userData.weldPatch)object.userData.weldPatch.visible=false;
      // Supporting canopies keep the exact pose in which their child was welded.
      const animationState=part.type==='umbrella'&&part.canopyLocked?{...s,canopyOpen:!!part.lockedCanopyOpen,gliding:!!part.lockedCanopyOpen&&s.gliding}:s;
      object.userData.animate?.(animationState,dt);
    });
  }
  return {root,update};
}


