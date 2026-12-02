import * as THREE from 'three';
import {createSimulation,PARTS,WORLD} from './simulation.js';
import {createEnvironment} from './environment.js';
import {createVehicle,makePart} from './vehicle.js';
import {createAudio} from './audio.js';
import {createEffects,createPostProcessing} from './effects.js';

const $=id=>document.getElementById(id),canvas=$('game');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(error){$('menu').innerHTML='<div class="fallback"><h1>WebGL unavailable</h1><p>Please enable hardware acceleration and use a current desktop browser.</p></div>';throw error;}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1,.15,220);scene.background=new THREE.Color(0x182a34);scene.fog=new THREE.FogExp2(0x24343c,.014);
const hemi=new THREE.HemisphereLight(0xaed7ec,0x28201a,2.1);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffd1a1,3.6);sun.position.set(-18,25,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-26,right:26,top:28,bottom:-28,near:1,far:80});sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
const rim=new THREE.DirectionalLight(0x72c8fa,2);rim.position.set(15,8,-20);scene.add(rim);
// A studio reflection rig adds readable metal highlights without external assets.
const envScene=new THREE.Scene();envScene.background=new THREE.Color(0x63727b);
for(const [x,y,z,sx,sy,sz,color]of [[-5,4,0,1,7,8,0xc5ecff],[4,3,-3,2,5,3,0xffdcb2],[0,7,0,8,.2,8,0xf0f5f6]]){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshBasicMaterial({color}));m.position.set(x,y,z);envScene.add(m);}
const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(envScene,.035).texture;pmrem.dispose();envScene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
const world=createEnvironment(scene),sim=createSimulation(),vehicle=createVehicle(scene),audio=createAudio(),effects=createEffects(scene),post=createPostProcessing(renderer);
const keys=new Set(),pickups=new Map();let last=performance.now(),elapsed=0,toastUntil=0,orbit=0,drag=false,lastPointer=0,frame=0,renderMs=0,attachmentSignature='',wasPhase='menu';
const cameraPos=new THREE.Vector3(),lookAt=new THREE.Vector3(),desired=new THREE.Vector3();
const rayColor=0xc9ee69;
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'rgba(215,255,153,.8)');g.addColorStop(.25,'rgba(176,246,139,.2)');g.addColorStop(1,'rgba(130,240,180,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
const softGlow=glowTexture();
const previewParts=[{id:'preview-fan',type:'fan',side:'left'},{id:'preview-boost',type:'extinguisher',side:'right'},{id:'preview-glide',type:'umbrella',side:'left'}];
function pickupVisual(p){const g=new THREE.Group(),model=makePart(p.type);g.add(model);model.position.y=.08;model.rotation.y=.35;const pad=new THREE.Mesh(new THREE.CylinderGeometry(.62,.68,.08,36),new THREE.MeshStandardMaterial({color:0x27363b,metalness:.8,roughness:.4}));g.add(pad);const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.018,6,48),new THREE.MeshBasicMaterial({color:rayColor}));ring.rotation.x=Math.PI/2;ring.position.y=.06;g.add(ring);const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:softGlow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.scale.set(2.6,2.6,1);halo.position.y=.5;g.add(halo);g.position.set(p.x,p.y||0,p.z);scene.add(g);return {g,model,ring};}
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
 $('objective-detail').textContent=s.objective?.description||'Build your own escape. Three sectors. One way out.';$('sector').textContent=`SECTOR ${Math.min(3,gate+1)} / 3`;$('timer').style.color=remaining<30?'#ff9a79':'';
 const sig=s.attached.map(p=>p.id).join(',');if(sig!==attachmentSignature){attachmentSignature=sig;$('parts-list').replaceChildren(...s.attached.map(p=>{const li=document.createElement('li');li.textContent=(PARTS[p.type]?.name||p.type.toUpperCase())+' / '+String(p.side||'mount').toUpperCase();return li;}));if(!s.attached.length){const li=document.createElement('li');li.textContent='BARE WHEEL / ZERO UPGRADES';$('parts-list').append(li);}}
 let nearest=null,dist=Infinity;for(const p of s.pickups){if(p.collected)continue;const d=Math.hypot(p.x-s.position.x,p.z-s.position.z);if(d<dist){nearest=p;dist=d;}}
 $('interaction').hidden=!(s.phase==='playing'&&dist<3);if(nearest&&dist<3)$('interaction').textContent=`E  WELD ${PARTS[nearest.type]?.name?.toUpperCase()||nearest.type.toUpperCase()}`;
 if(elapsed>toastUntil)$('toast').hidden=true;
 if(s.phase!==wasPhase&&['won','lost'].includes(s.phase)){
  let best=0;try{best=Number(localStorage.getItem('junkbound.best')||0);if(s.phase==='won'&&s.stats.score>best){best=s.stats.score;localStorage.setItem('junkbound.best',String(best));}}catch{}
  $('result-title').textContent=s.phase==='won'?'MADE OF SCRAP.\nBUILT TO ESCAPE.':'BACK TO THE\nSCRAP HEAP.';$('result-copy').textContent=s.phase==='won'?`Salvage rating: ${s.health>=85&&s.time<90?'MASTERPIECE':s.health>=60?'ROADWORTHY':'BARELY LEGAL'}. Try a new build, beat your time, or bring more junk home.`:'Every bad idea deserves another attempt. Match your parts to the next gate.';
  $('result-stats').replaceChildren(...[['RUN TIME',Math.round(s.time)+'s'],['SALVAGE SCORE',s.stats.score],['PARTS SAVED',s.attached.length],['PERSONAL BEST',best]].map(([name,value])=>{const div=document.createElement('div'),label=document.createElement('span'),number=document.createElement('strong');label.textContent=name;number.textContent=value;div.append(label,number);return div;}));
 }
 wasPhase=s.phase;
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;const s=sim.state;
 if(s.phase==='playing')sim.update(dt,{forward:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),turn:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),boost:keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:keys.has('Space'),brake:keys.has('KeyS')&&keys.has('KeyW')});
 for(const e of sim.drainEvents())onEvent(e);
 for(const p of s.pickups){let v=pickups.get(p.id);if(!v){v=pickupVisual(p);pickups.set(p.id,v);}v.g.visible=!p.collected;v.g.position.set(p.x,p.y||0,p.z);v.model.position.y=.16+Math.sin(elapsed*2.2+p.x)*.055;if(!p.collected)v.model.userData.animate?.({phase:'menu',time:elapsed,velocity:{x:0,y:0,z:0}},dt);v.ring.material.color.setHex(Math.hypot(p.x-s.position.x,p.z-s.position.z)<3?0xf5ffb8:rayColor);}
 vehicle.update(s.phase==='menu'?{...s,time:elapsed,attached:previewParts}:s,dt);vehicle.root.scale.setScalar(s.phase==='menu'?1.35:1);world.update?.(dt,s.phase==='menu'?elapsed:s.time,s);audio.update(s);effects.update(dt,s);
 if(s.phase==='menu'){const t=elapsed*.09;desired.set(5.5+Math.sin(t)*.6,3.8,26);lookAt.set(-3,1.1,20);vehicle.root.rotation.y=-2.5+Math.sin(t)*.1;}
 else{const heading=s.yaw+orbit,back=new THREE.Vector3(Math.sin(heading)*-7.5,4.6,Math.cos(heading)*7.5);desired.set(s.position.x+back.x,s.position.y+back.y,s.position.z+back.z);lookAt.set(s.position.x,s.position.y+.65,s.position.z-1.2);if(!drag)orbit=THREE.MathUtils.damp(orbit,0,.5,dt);}
 if(frame===0)cameraPos.copy(desired);else cameraPos.lerp(desired,1-Math.exp(-dt*4));camera.position.copy(cameraPos).add(effects.offset);camera.lookAt(lookAt);camera.fov=THREE.MathUtils.damp(camera.fov,48+Math.min(9,Math.hypot(s.velocity.x,s.velocity.z)*.55)+(s.boosting?5:0),4,dt);camera.updateProjectionMatrix();
 sun.position.set(s.position.x-18,25,s.position.z+12);sun.target.position.set(s.position.x,0,s.position.z-7);
 hud(s);const t=performance.now();renderer.info.reset();if($('quality').value==='low')renderer.render(scene,camera);else post.render(scene,camera,elapsed,s.boosting);renderMs=performance.now()-t;frame++;if(frame%30===0)canvas.dataset.telemetry=JSON.stringify({version:'0.2.0',calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs:Math.round(renderMs*10)/10,frame});if(frame%4===0)renderer.shadowMap.needsUpdate=true;
}
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;requestAnimationFrame(animate);
renderer.info.autoReset=false;
// Read-only telemetry for reproducible development checks; never changes gameplay.
window.junkbound={snapshot:()=>JSON.parse(JSON.stringify(sim.state)),renderInfo:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs,frame}),version:'0.2.0'};
