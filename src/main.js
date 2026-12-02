import * as THREE from 'three';
import {createSimulation,PARTS,WORLD,terrainHeight} from './simulation.js?v=0.3.2';
import {createEnvironment} from './environment.js?v=0.3.2';
import {createVehicle,makePart} from './vehicle.js?v=0.3.2';
import {createAudio} from './audio.js?v=0.3.2';
import {createEffects,createPostProcessing} from './effects.js?v=0.3.2';

const $=id=>document.getElementById(id),canvas=$('game');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(error){$('menu').innerHTML='<div class="fallback"><h1>WebGL unavailable</h1><p>Please enable hardware acceleration and use a current desktop browser.</p></div>';throw error;}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1,.15,220);scene.background=new THREE.Color(0x182a34);scene.fog=new THREE.FogExp2(0x24343c,.014);
const hemi=new THREE.HemisphereLight(0xfff4df,0xa39882,1.05);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffefd4,2.5);sun.position.set(-18,25,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-26,right:26,top:28,bottom:-28,near:1,far:80});sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
const rim=new THREE.DirectionalLight(0xb8dcf2,1.0);rim.position.set(15,8,-20);scene.add(rim);
// A studio reflection rig adds readable metal highlights without external assets.
const envScene=new THREE.Scene();envScene.background=new THREE.Color(0xb6c6cc);
for(const [x,y,z,sx,sy,sz,color]of [[-5,4,0,1,7,8,0xe4eff3],[4,3,-3,2,5,3,0xffe9cf],[0,7,0,8,.2,8,0xf0f5f6]]){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshBasicMaterial({color}));m.position.set(x,y,z);envScene.add(m);}
const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(envScene,.035).texture;pmrem.dispose();envScene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
const world=createEnvironment(scene),sim=createSimulation(),vehicle=createVehicle(scene),audio=createAudio(),effects=createEffects(scene),post=createPostProcessing(renderer);
const keys=new Set(),pickups=new Map();let last=performance.now(),elapsed=0,toastUntil=0,orbit=0,drag=false,lastPointer=0,frame=0,renderMs=0,attachmentSignature='',wasPhase='menu';
const cameraPos=new THREE.Vector3(),lookAt=new THREE.Vector3(),desired=new THREE.Vector3();
const contactCanvas=document.createElement('canvas');contactCanvas.width=contactCanvas.height=128;const contactBrush=contactCanvas.getContext('2d'),contactGradient=contactBrush.createRadialGradient(64,64,5,64,64,64);contactGradient.addColorStop(0,'rgba(32,42,34,.6)');contactGradient.addColorStop(.5,'rgba(32,42,34,.22)');contactGradient.addColorStop(1,'rgba(32,42,34,0)');contactBrush.fillStyle=contactGradient;contactBrush.fillRect(0,0,128,128);
const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,opacity:.6}));contactShadow.rotation.x=-Math.PI/2;scene.add(contactShadow);
const previewParts=[{id:'preview-fan',type:'fan',side:'left'},{id:'preview-boost',type:'extinguisher',side:'right'},{id:'preview-glide',type:'umbrella',side:'left'}];
function pickupVisual(p){
 const g=new THREE.Group(),model=makePart(p.type);g.add(model);model.position.y=.11;model.rotation.y=.32;
 const base=new THREE.Mesh(new THREE.BoxGeometry(.88,.1,.72),new THREE.MeshStandardMaterial({color:0xa78d68,roughness:.95}));base.position.y=.04;base.receiveShadow=true;g.add(base);
 const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d');x.fillStyle='#f2e7cf';x.fillRect(0,0,256,96);x.fillStyle='#263c40';x.font='bold 32px Arial';x.textAlign='center';x.fillText(p.type==='extinguisher'?'BOOST':p.type.toUpperCase(),128,61);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const tag=new THREE.Mesh(new THREE.PlaneGeometry(.68,.255),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));tag.position.set(0,.25,.4);g.add(tag);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.7,.77,36),new THREE.MeshBasicMaterial({color:0xd8843d,transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.012;g.add(ring);scene.add(g);return {g,model,ring};
}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;toastUntil=elapsed+3.6;}
function onEvent(e){audio.event(e);if(e.message)toast(e.message);const p=vehicle.root.position.clone();if(e.type==='attach')effects.burst(p.add(new THREE.Vector3(0,.7,0)),'weld');if(e.type==='checkpoint')effects.burst(p,'checkpoint');if(e.type==='damage'||e.type==='land')effects.burst(p,e.type);if(e.type==='repair')effects.burst(p,'checkpoint');}
function start(){keys.clear();orbit=0;sim.start();audio.init();toast('A fan is waiting ahead. Drive close and press E to weld.');}
function restart(){keys.clear();orbit=0;sim.restart();audio.init();}
$('start').addEventListener('click',start);$('resume').addEventListener('click',()=>{keys.clear();sim.resume();});$('restart').addEventListener('click',restart);$('play-again').addEventListener('click',restart);
$('help-btn')?.addEventListener('click',()=>{$('help').hidden=!$('help').hidden;});$('help-close')?.addEventListener('click',()=>{$('help').hidden=true;});
$('sound-btn')?.addEventListener('click',()=>{$('sound-btn').textContent=audio.toggle()?'SOUND OFF':'SOUND ON';});
function quality(){const q=$('quality').value;renderer.setPixelRatio(Math.min(devicePixelRatio,q==='high'?1.6:q==='low'?.8:1.15));renderer.shadowMap.enabled=q!=='low';sun.shadow.mapSize.set(q==='high'?2048:1024,q==='high'?2048:1024);sun.shadow.map?.dispose();sun.shadow.map=null;resize();}
$('quality').addEventListener('change',quality);
const controlCodes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE','KeyQ'];
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;if(controlCodes.includes(e.code))e.preventDefault();if(e.code==='Escape'){keys.clear();if(sim.state.phase==='playing')sim.pause();else if(sim.state.phase==='paused')sim.resume();return;}if(sim.state.phase!=='playing')return;if(!e.repeat){if(e.code==='KeyE')sim.attachNearest();if(e.code==='KeyQ')sim.detachLast();}keys.add(e.code);});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(sim.state.phase==='playing')sim.pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(sim.state.phase==='playing')sim.pause();}});
canvas.addEventListener('pointerdown',e=>{drag=true;lastPointer=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag){orbit-=(e.clientX-lastPointer)*.006;lastPointer=e.clientX;}});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointercancel',()=>drag=false);
function resize(){const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);quality();
function hud(s){
 $('menu').hidden=s.phase!=='menu';$('hud').hidden=s.phase==='menu';$('pause').hidden=s.phase!=='paused';$('result').hidden=!['won','lost'].includes(s.phase);
 const remaining=Math.max(0,Math.ceil(s.timeRemaining??(180-s.time)));$('timer').textContent=`${Math.floor(remaining/60).toString().padStart(2,'0')}:${(remaining%60).toString().padStart(2,'0')}`;const speed=Math.hypot(s.velocity.x,s.velocity.z);$('speed').textContent=Math.round(speed*3.6).toString().padStart(2,'0');$('integrity').style.width=`${s.health}%`;$('fuel').style.width=`${s.energy}%`;$('integrity').setAttribute('aria-valuenow',Math.round(s.health));$('fuel').setAttribute('aria-valuenow',Math.round(s.energy));
 const gate=s.checkpoint??s.checkpointIndex??0;
 $('objective').textContent=s.objective?.title||(gate>=3?'REACH THE EXTRACTION GATE':gate===0?'WELD A FAN. REACH THE FIRST GATE.':gate===1?'BUILD YOUR RIG. CROSS THE RAMP.':'KEEP IT TOGETHER. REACH THE LAST GATE.');
 $('objective-detail').textContent=s.objective?.description||'Build your own escape. Three sectors. One way out.';$('sector').textContent=`SECTOR ${Math.min(3,gate+1)} / 3`;$('objective').closest('.objective-block').dataset.stage=String(Math.min(3,gate+1));$('timer').style.color=remaining<30?'#ff9a79':'';
 const sig=s.attached.map(p=>p.id).join(',');if(sig!==attachmentSignature){attachmentSignature=sig;$('parts-list').replaceChildren(...s.attached.map(p=>{const li=document.createElement('li');li.textContent=(PARTS[p.type]?.name||p.type.toUpperCase())+' / '+String(p.side||'mount').toUpperCase();return li;}));if(!s.attached.length){const li=document.createElement('li');li.textContent='BARE WHEEL / ZERO UPGRADES';$('parts-list').append(li);}}
 let nearest=null,dist=Infinity;for(const p of s.pickups){if(p.collected)continue;const d=Math.hypot(p.x-s.position.x,p.z-s.position.z);if(d<dist){nearest=p;dist=d;}}
 $('interaction').hidden=!(s.phase==='playing'&&dist<3);if(nearest&&dist<3)$('interaction').textContent=`E · Attach ${PARTS[nearest.type]?.name||nearest.type}`;
 if(elapsed>toastUntil)$('toast').hidden=true;
 if(s.phase!==wasPhase&&['won','lost'].includes(s.phase)){
  let best=0;try{best=Number(localStorage.getItem('junkbound.best')||0);if(s.phase==='won'&&s.stats.score>best){best=s.stats.score;localStorage.setItem('junkbound.best',String(best));}}catch{}
  $('result-title').textContent=s.phase==='won'?'RUN COMPLETE':'RUN ENDED';$('result-copy').textContent=s.phase==='won'?`Salvage medal: ${s.health>=85&&s.time<90?'GOLD':s.health>=60?'SILVER':'BRONZE'}. Try a new build, beat your time, or bring more junk home.`:'Recover the parts you need and try the route again.';
  $('result-stats').replaceChildren(...[['RUN TIME',Math.round(s.time)+'s'],['SALVAGE SCORE',s.stats.score],['PARTS SAVED',s.attached.length],['PERSONAL BEST',best]].map(([name,value])=>{const div=document.createElement('div'),label=document.createElement('span'),number=document.createElement('strong');label.textContent=name;number.textContent=value;div.append(label,number);return div;}));
 }
 wasPhase=s.phase;
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;const s=sim.state;
 if(s.phase==='playing')sim.update(dt,{forward:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),turn:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),boost:keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:keys.has('Space'),brake:keys.has('KeyS')&&keys.has('KeyW')});
 for(const e of sim.drainEvents())onEvent(e);
 for(const p of s.pickups){let v=pickups.get(p.id);if(!v){v=pickupVisual(p);pickups.set(p.id,v);}v.g.visible=!p.collected&&Math.hypot(p.x-s.position.x,p.z-s.position.z)<35;v.g.position.set(p.x,(p.y||.55)-.55,p.z);v.model.position.y=.11;if(v.g.visible)v.model.userData.animate?.({phase:'menu',time:elapsed,velocity:{x:0,y:0,z:0}},dt);v.ring.visible=Math.hypot(p.x-s.position.x,p.z-s.position.z)<3;}
 vehicle.update(s.phase==='menu'?{...s,time:elapsed,attached:previewParts}:s,dt);vehicle.root.scale.setScalar(s.phase==='menu'?1.35:1);if(s.phase==='menu')vehicle.root.position.y=.9;contactShadow.position.set(s.position.x,terrainHeight(s.position.x,s.position.z)+.027,s.position.z);contactShadow.material.opacity=.6/(1+Math.max(0,s.position.y-terrainHeight(s.position.x,s.position.z)-.65));world.update?.(dt,s.phase==='menu'?elapsed:s.time,s);audio.update(s);effects.update(dt,s);
 if(s.phase==='menu'){const t=elapsed*.09;desired.set(5.2+Math.sin(t)*.35,3.35,25.3);lookAt.set(-2.2,1.2,20);vehicle.root.rotation.y=-2.5+Math.sin(t)*.1;}
 else{const heading=s.yaw+orbit,back=new THREE.Vector3(-Math.sin(heading)*6.6+Math.cos(heading)*.7,3.55,Math.cos(heading)*6.6+Math.sin(heading)*.7);desired.set(s.position.x+back.x,s.position.y+back.y,s.position.z+back.z);lookAt.set(s.position.x+Math.sin(heading)*.9,s.position.y+.68,s.position.z-Math.cos(heading)*.9);if(!drag)orbit=THREE.MathUtils.damp(orbit,0,.5,dt);}
 if(frame===0)cameraPos.copy(desired);else cameraPos.lerp(desired,1-Math.exp(-dt*4));camera.position.copy(cameraPos).add(effects.offset);camera.lookAt(lookAt);camera.fov=THREE.MathUtils.damp(camera.fov,44+Math.min(7,Math.hypot(s.velocity.x,s.velocity.z)*.45)+(s.boosting?5:0),4,dt);camera.updateProjectionMatrix();
 sun.position.set(s.position.x-18,25,s.position.z+12);sun.target.position.set(s.position.x,0,s.position.z-7);
 hud(s);const t=performance.now();renderer.info.reset();if($('quality').value==='low')renderer.render(scene,camera);else post.render(scene,camera,elapsed,s.boosting);renderMs=performance.now()-t;frame++;if(frame%30===0)canvas.dataset.telemetry=JSON.stringify({version:'0.3.2',calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs:Math.round(renderMs*10)/10,frame});if(frame%4===0)renderer.shadowMap.needsUpdate=true;
}
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;requestAnimationFrame(animate);
renderer.info.autoReset=false;
// Read-only telemetry for reproducible development checks; never changes gameplay.
window.junkbound={snapshot:()=>JSON.parse(JSON.stringify(sim.state)),renderInfo:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs,frame}),version:'0.3.2'};
