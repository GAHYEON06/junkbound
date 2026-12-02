import * as THREE from 'three';
const rockZ=(x,y)=>-.8+Math.sin(x*.62+y*.17)*.65+Math.cos(y*.42)*.3;
const material=(color,roughness=.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
export function createClimbView(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#b7cbd0');scene.fog=new THREE.Fog('#b7cbd0',30,110);const camera=new THREE.PerspectiveCamera(49,1,.1,180);
 scene.add(new THREE.HemisphereLight('#e7eff0','#454344',2.1));const sun=new THREE.DirectionalLight('#fff0ce',3.3);sun.position.set(-20,30,24);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:80});sun.shadow.normalBias=.06;scene.add(sun,sun.target);
 const stone=material('#5d686b'),warmStone=material('#8e8a7a'),dark=material('#243d45'),red=material('#cc623a'),cream=material('#e6dfc7'),ropeMat=new THREE.LineBasicMaterial({color:'#da8c45'}),metal=material('#7a9c9d',.4,.55),chalk=material('#dce3d7');
 function mesh(geo,mat,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 const rockCanvas=document.createElement('canvas');rockCanvas.width=rockCanvas.height=256;const ctx=rockCanvas.getContext('2d');ctx.fillStyle='#c4c4b9';ctx.fillRect(0,0,256,256);let texSeed=25;const tr=()=>{texSeed=(Math.imul(texSeed,1664525)+1013904223)>>>0;return texSeed/4294967296;};for(let i=0;i<14000;i++){ctx.fillStyle=tr()>.5?'rgba(42,51,48,.09)':'rgba(245,243,222,.12)';ctx.fillRect(tr()*256,tr()*256,1+tr()*2,1+tr()*2);}for(let i=0;i<25;i++){ctx.beginPath();const y=tr()*256;ctx.moveTo(0,y);ctx.lineTo(80,y-5+tr()*8);ctx.lineTo(180,y+tr()*8);ctx.lineTo(256,y-5);ctx.strokeStyle='rgba(51,58,55,.12)';ctx.lineWidth=.5+tr();ctx.stroke();}const rockTexture=new THREE.CanvasTexture(rockCanvas);rockTexture.wrapS=rockTexture.wrapT=THREE.RepeatWrapping;rockTexture.colorSpace=THREE.SRGBColorSpace;rockTexture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 const sharedMaterials=new Set([stone,warmStone,dark,red,cream,metal,chalk]);
 const world=new THREE.Group();scene.add(world);let courseKey='',holds=new Map(),camps=new Map();
 function rebuild(course){
  for(const o of [...world.children]){world.remove(o);o.traverse(n=>{n.geometry?.dispose();if(n.material&&!sharedMaterials.has(n.material))n.material.dispose();});}holds.clear();camps.clear();
  const pos=[],colors=[];const nx=20,ny=180;let rand=course.seed>>>0;const random=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296;};
  const vertices=[];for(let iy=0;iy<=ny;iy++)for(let ix=0;ix<=nx;ix++){const x=-10+ix,y=-100+iy;vertices.push(new THREE.Vector3(x,y,rockZ(x,y)-.35+(random()-.5)*.7));}
  const color=new THREE.Color();for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
   const a=iy*(nx+1)+ix,b=a+1,c=a+nx+1,d=c+1;
   for(const tri of [[a,b,d],[a,d,c]]){const shade=.94+random()*.08;color.setHSL(.1+random()*.035,.065+random()*.06,.27+shade*.12);for(const i of tri){pos.push(...vertices[i].toArray());colors.push(color.r,color.g,color.b);}}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  // Average shared rock vertices so the cliff reads as stone, not a triangle grid.
  const normal=geo.attributes.normal,average=new Map();for(let i=0;i<pos.length/3;i++){const key=pos.slice(i*3,i*3+3).join(',');let sum=average.get(key);if(!sum){sum=new THREE.Vector3();average.set(key,sum);}sum.x+=normal.getX(i);sum.y+=normal.getY(i);sum.z+=normal.getZ(i);}for(const sum of average.values())sum.normalize();for(let i=0;i<pos.length/3;i++){const sum=average.get(pos.slice(i*3,i*3+3).join(','));normal.setXYZ(i,sum.x,sum.y,sum.z);}const uv=[];for(let i=0;i<pos.length;i+=3)uv.push(pos[i]*.19,pos[i+1]*.19);geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,map:rockTexture,roughness:.96}),0,0,0,world);
  for(let i=0;i<125;i++){const x=(random()-.5)*31,y=random()*76-4,z=rockZ(x,y)-.8;if(course.holds.some(h=>Math.hypot(h.x-x,h.y-y)<1.65)||course.ledges.some(l=>Math.abs(l.y-y)<1.2&&Math.abs(l.x-x)<l.width/2+1))continue;const o=mesh(new THREE.DodecahedronGeometry(.7+random()*1.7,0),i%3?stone:warmStone,x,y,z,world);o.scale.set(.7+random(),.25+random()*.6,.5+random()*.6);o.rotation.set(random(),random(),random());}
  for(const hold of course.holds){
   const group=new THREE.Group();group.position.set(hold.x,hold.y,rockZ(hold.x,hold.y)+.45);world.add(group);
   const r=mesh(new THREE.DodecahedronGeometry(hold.bonus?.22:.29,0),hold.fragile?warmStone:stone,0,0,0,group);r.scale.set(1.15,.55,1);r.rotation.z=hold.x;
   const patch=mesh(new THREE.PlaneGeometry(.3,.09),chalk,0,.12,.24,group);patch.rotation.z=hold.fragile?.3:-.1;
   const ring=mesh(new THREE.RingGeometry(.37,.405,28),new THREE.MeshBasicMaterial({color:hold.fragile?'#e1a269':'#e8eee1',transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false}),0,0,.36,group);ring.castShadow=false;
   holds.set(hold.id,{group,ring,rock:r});
  }
  for(const camp of course.ledges){const z=rockZ(camp.x,camp.y)+1.0;const shelf=mesh(new THREE.BoxGeometry(camp.width,.38,1.25),stone,camp.x,camp.y-.19,z-.45,world);shelf.rotation.z=.012;
   const lip=mesh(new THREE.BoxGeometry(camp.width,.075,.11),warmStone,camp.x,camp.y+.01,z+.18,world);
   if(camp.id!=='base'){
    mesh(new THREE.CylinderGeometry(.025,.025,1.7,8),metal,camp.x-camp.width/2+.35,camp.y+.85,z+.25,world);
    const flag=mesh(new THREE.PlaneGeometry(.7,.38),new THREE.MeshStandardMaterial({color:camp.id==='summit'?'#ece4c6':'#cc623a',side:THREE.DoubleSide}),camp.x-camp.width/2+.7,camp.y+1.44,z+.25,world);camps.set(camp.id,flag);
    if(camp.checkpoint){mesh(new THREE.BoxGeometry(.65,.42,.42),red,camp.x+camp.width/2-.65,camp.y+.22,z+.1,world);}
   }
  }
  // Broken ridgelines and distant spires establish the depth of the drop.
  for(let i=0;i<32;i++){const x=(i%2?-1:1)*(18+random()*24),y=-25+random()*25,z=-10-random()*36;const o=mesh(new THREE.ConeGeometry(5+random()*8,25+random()*45,5),material(i%2?'#849899':'#718788'),x,y,z,world);o.rotation.z=(random()-.5)*.3;}
 }
 const actor=new THREE.Group();scene.add(actor);
 const body=mesh(new THREE.CapsuleGeometry(.27,.42,5,10),red,0,.03,0,actor);const pack=mesh(new THREE.BoxGeometry(.48,.52,.27),dark,0,.04,-.22,actor);
 const head=mesh(new THREE.SphereGeometry(.27,18,12),cream,0,.6,0,actor);head.scale.y=.88;mesh(new THREE.SphereGeometry(.275,16,10),red,0,.69,-.015,actor).scale.set(1,.48,1);
 const visor=mesh(new THREE.BoxGeometry(.34,.115,.09),dark,0,.6,.24,actor);
 const limbMat=material('#d1d4c5'),bootMat=material('#263a40');
 const limbs=Array.from({length:8},()=>mesh(new THREE.CylinderGeometry(.065,.08,1,10),limbMat,0,0,0,actor));
 const boots=[mesh(new THREE.BoxGeometry(.18,.14,.3),bootMat,-.18,-.68,.08,actor),mesh(new THREE.BoxGeometry(.18,.14,.3),bootMat,.18,-.68,.08,actor)];
 const hands=[mesh(new THREE.SphereGeometry(.09,10,8),dark,0,0,0,actor),mesh(new THREE.SphereGeometry(.09,10,8),dark,0,0,0,actor)];
 const lineGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);const rope=new THREE.Line(lineGeo,ropeMat);rope.frustumCulled=false;scene.add(rope);
 const rockMeshes=Array.from({length:8},()=>mesh(new THREE.DodecahedronGeometry(.22,0),stone));
 const warning=mesh(new THREE.ConeGeometry(.2,.36,3),new THREE.MeshBasicMaterial({color:'#ed9a52'}));warning.rotation.z=Math.PI;
 const snowCount=120,snowPos=new Float32Array(snowCount*3);for(let i=0;i<snowCount;i++){snowPos[i*3]=(Math.random()-.5)*28;snowPos[i*3+1]=(Math.random()-.5)*20;snowPos[i*3+2]=Math.random()*10+2;}
 const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPos,3));const snow=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:'#eff0dd',size:.035,transparent:true,opacity:.55,depthWrite:false}));scene.add(snow);
 function segment(index,a,b){const o=limbs[index],from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),d=to.clone().sub(from);o.position.copy(from).add(to).multiplyScalar(.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());}
 let camY=2,camX=0;function update(s,dt){
  const key=s.course.seed+':'+s.level;if(key!==courseKey){courseKey=key;rebuild(s.course);}
  const active=s.phase==='playing',climb=!!s.grip;actor.position.set(s.position.x,s.position.y+.72,rockZ(s.position.x,s.position.y)+1.13);actor.rotation.y=Math.sin(s.time*.8)*.025;
  for(let side=0;side<2;side++){
   const sign=side?1:-1;const grip=s.grip&&((Math.floor(s.time*2)%2)===side);const hand=grip?[s.grip.x-actor.position.x,s.grip.y-actor.position.y,rockZ(s.grip.x,s.grip.y)+.72-actor.position.z]:[sign*.42,.22+(climb?Math.sin(s.time*5+side)*.16:0),-.14];
   const shoulder=[sign*.23,.3,0],elbow=[(shoulder[0]+hand[0])*.5+sign*.1,(shoulder[1]+hand[1])*.5-.12,-.05];segment(side*2,shoulder,elbow);segment(side*2+1,elbow,hand);hands[side].position.set(...hand);
   const foot=[sign*.2,-.65+(climb?.14+Math.sin(s.time*3+side*2)*.07:0),climb?-.13:.02],knee=[sign*.23,-.31,.09];segment(4+side*2,[sign*.14,-.16,0],knee);segment(5+side*2,knee,foot);boots[side].position.set(...foot);
  }
  for(const h of s.course.holds){const v=holds.get(h.id);v.group.visible=!h.broken;const distance=Math.hypot(h.x-s.position.x,h.y-s.position.y-.8);v.ring.visible=distance<3.4;v.ring.material.opacity=s.grip?.id===h.id ? .95 : distance<1.65 ? .75 : .28;v.ring.scale.setScalar(s.grip?.id===h.id?1.08:1);}
  const camp=s.course.ledges.find(l=>l.id===s.checkpointId)||s.course.ledges[0];const ropePoints=[new THREE.Vector3(actor.position.x,actor.position.y-.1,actor.position.z+.12),new THREE.Vector3(camp.x,camp.y+.22,rockZ(camp.x,camp.y)+1.2)];lineGeo.setFromPoints(ropePoints);rope.visible=s.position.y-s.checkpoint<14;
  for(let i=0;i<rockMeshes.length;i++){const r=s.rocks[i],o=rockMeshes[i];o.visible=!!r;if(r){o.position.set(r.x,r.y,rockZ(r.x,r.y)+1.2);o.rotation.x+=dt*3;o.rotation.z+=dt;}}
  warning.visible=!!s.warning;if(s.warning)warning.position.set(s.warning.x,s.position.y+4.5,rockZ(s.warning.x,s.position.y)+2.1);
  camY+=(s.position.y+3.1-camY)*(1-Math.exp(-dt*3));camX+=(s.position.x*.5-camX)*(1-Math.exp(-dt*2));const menu=s.phase==='menu';camera.position.set(camX+(menu?6:3.3),camY+(menu?2:0),menu?23:19);camera.lookAt(camX*.6,camY-.4,0);sun.position.set(s.position.x-15,s.position.y+22,20);sun.target.position.set(s.position.x,s.position.y+2,-1);
  snow.position.y=camY;for(let i=0;i<snowCount;i++){snowPos[i*3]+=dt*(s.wind*.4-.4);snowPos[i*3+1]-=dt*.6;if(snowPos[i*3]<-15)snowPos[i*3]=15;if(snowPos[i*3+1]<-10)snowPos[i*3+1]=10;}snowGeo.attributes.position.needsUpdate=true;
  renderer.render(scene,camera);
 }
 function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();return {update,renderer};
}
