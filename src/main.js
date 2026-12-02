import * as THREE from 'three';
import {createSimulation,PARTS,WORLD,terrainHeight} from './simulation.js?v=0.5.1';
import {createEnvironment} from './environment.js?v=0.5.1';
import {createVehicle,makePart} from './vehicle.js?v=0.5.1';
import {getAttachmentCandidate} from './attachments.js?v=0.5.1';
import {getGuidance} from './guidance.js?v=0.5.1';
import {createAudio} from './audio.js?v=0.5.1';
import {createEffects,createPostProcessing} from './effects.js?v=0.5.1';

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
const keys=new Set(),pickups=new Map();let currentCandidate=null,lastWeld=-10,roundKey='';let last=performance.now(),elapsed=0,toastUntil=0,orbit=0,drag=false,lastPointer=0,frame=0,renderMs=0,attachmentSignature=null,wasPhase='menu',guidance=null;
let highestUnlocked=1;try{highestUnlocked=Math.max(1,Math.min(1000000,Number(localStorage.getItem('junkbound.level')||1)|0));}catch{}
const sharedSeed=new URLSearchParams(location.search).get('seed');
const freshSeed=()=>{if(sharedSeed!==null&&Number.isFinite(Number(sharedSeed)))return Number(sharedSeed)>>>0;try{return crypto.getRandomValues(new Uint32Array(1))[0];}catch{return (Date.now()^Math.floor(Math.random()*4294967296))>>>0;}};
const cameraPos=new THREE.Vector3(),lookAt=new THREE.Vector3(),desired=new THREE.Vector3();
const contactCanvas=document.createElement('canvas');contactCanvas.width=contactCanvas.height=128;const contactBrush=contactCanvas.getContext('2d'),contactGradient=contactBrush.createRadialGradient(64,64,5,64,64,64);contactGradient.addColorStop(0,'rgba(32,42,34,.6)');contactGradient.addColorStop(.5,'rgba(32,42,34,.22)');contactGradient.addColorStop(1,'rgba(32,42,34,0)');contactBrush.fillStyle=contactGradient;contactBrush.fillRect(0,0,128,128);
const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,opacity:.6}));contactShadow.rotation.x=-Math.PI/2;scene.add(contactShadow);
const previewParts=[{id:'preview-fan',type:'fan',side:'left'},{id:'preview-boost',type:'extinguisher',side:'right'},{id:'preview-glide',type:'umbrella',side:'left'}];
const pickupRingGeometry=new THREE.RingGeometry(.58,.63,32),pickupRingMaterial=new THREE.MeshBasicMaterial({color:0xd8843d,transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false});
const contactMarker=new THREE.Mesh(new THREE.SphereGeometry(.065,12,8),new THREE.MeshBasicMaterial({color:0xf4a355}));contactMarker.visible=false;scene.add(contactMarker);
function pickupVisual(p){
 const g=new THREE.Group(),model=makePart(p.type);if(p.type==='umbrella'){model.userData.openAmount=p.open?1:0;model.userData.animate?.({phase:'playing',canopyOpen:!!p.open,time:0,velocity:{x:0,y:0,z:0}},0);}g.add(model);const ring=new THREE.Mesh(pickupRingGeometry,pickupRingMaterial);ring.rotation.x=-Math.PI/2;ring.position.y=.015;scene.add(g,ring);return {g,model,ring};
}
function prepareRound(){keys.clear();orbit=0;lastWeld=-10;currentCandidate=null;audio.init();}
function beginLevel(level){prepareRound();sim.start({level,seed:freshSeed()});}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;toastUntil=elapsed+3.6;}
function onEvent(e){audio.event(e);if(e.message)toast(e.message);const contact=e.worldPoint||e.contact?.worldPoint;const p=contact?new THREE.Vector3(contact.x,contact.y,contact.z):vehicle.root.position.clone();if(e.type==='attach')effects.burst(p,'weld');if(e.type==='checkpoint')effects.burst(p,'checkpoint');if(e.type==='damage'||e.type==='land')effects.burst(p,e.type);if(e.type==='repair')effects.burst(p,'checkpoint');}
function start(){beginLevel(highestUnlocked);}
function restart(){prepareRound();sim.restart();}
function advance(){prepareRound();if(sim.state.phase==='won')sim.nextLevel();else sim.restart();}
$('start').addEventListener('click',start);$('new-run').addEventListener('click',()=>beginLevel(1));$('resume').addEventListener('click',()=>{keys.clear();sim.resume();});$('restart').addEventListener('click',restart);$('play-again').addEventListener('click',advance);
$('help-btn')?.addEventListener('click',()=>{$('help').hidden=!$('help').hidden;});$('help-close')?.addEventListener('click',()=>{$('help').hidden=true;});
$('sound-btn')?.addEventListener('click',()=>{$('sound-btn').textContent=audio.toggle()?'SOUND OFF':'SOUND ON';});
function quality(){const q=$('quality').value;renderer.setPixelRatio(Math.min(devicePixelRatio,q==='high'?1.6:q==='low'?.8:1.15));renderer.shadowMap.enabled=q!=='low';sun.shadow.mapSize.set(q==='high'?2048:1024,q==='high'?2048:1024);sun.shadow.map?.dispose();sun.shadow.map=null;resize();}
$('quality').addEventListener('change',quality);
const controlCodes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE','KeyQ'];
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;if(controlCodes.includes(e.code))e.preventDefault();if(e.code==='Enter'&&!e.repeat&&e.target===document.body&&['won','lost'].includes(sim.state.phase)){e.preventDefault();advance();return;}if(e.code==='Escape'||e.code==='KeyP'){if(e.repeat)return;keys.clear();if(sim.state.phase==='playing')sim.pause();else if(sim.state.phase==='paused')sim.resume();return;}if(e.code==='Enter'&&!e.repeat&&sim.state.phase==='menu'&&e.target===document.body){start();return;}if(sim.state.phase!=='playing')return;if(!e.repeat){if(e.code==='KeyE'){const candidate=getAttachmentCandidate(sim.state);if(candidate){sim.attachNearest();lastWeld=elapsed;}else toast('Touch a loose part with your rig, then hold E to weld.');}if(e.code==='KeyQ')sim.detachLast();}keys.add(e.code);});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(sim.state.phase==='playing')sim.pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(sim.state.phase==='playing')sim.pause();}});
canvas.addEventListener('pointerdown',e=>{drag=true;lastPointer=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag){orbit-=(e.clientX-lastPointer)*.006;lastPointer=e.clientX;}});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointercancel',()=>drag=false);
function resize(){const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);quality();
function hud(s){
 $('start').textContent=highestUnlocked>1?`CONTINUE · LEVEL ${highestUnlocked}`:'START RUN';$('new-run').hidden=highestUnlocked<=1;$('run-note').textContent='Random salvage · New combinations every round';$('level').textContent=`LEVEL ${s.level||1}`;
 $('menu').hidden=s.phase!=='menu';$('hud').hidden=s.phase==='menu';$('pause').hidden=s.phase!=='paused';$('result').hidden=!['won','lost'].includes(s.phase);
 const remaining=Math.max(0,Math.ceil(s.timeRemaining??((s.levelTimeLimit||180)-s.time)));$('timer').textContent=`${Math.floor(remaining/60).toString().padStart(2,'0')}:${(remaining%60).toString().padStart(2,'0')}`;const speed=Math.hypot(s.velocity.x,s.velocity.z);$('speed').textContent=Math.round(speed*3.6).toString().padStart(2,'0');$('integrity').style.width=`${s.health}%`;$('fuel').style.width=`${s.energy}%`;$('integrity').setAttribute('aria-valuenow',Math.round(s.health));$('fuel').setAttribute('aria-valuenow',Math.round(s.energy));
 const gate=s.checkpoint??s.checkpointIndex??0;
 guidance=getGuidance(s,currentCandidate);
 $('gate-status').textContent=gate>=3?'EXIT OPEN':guidance.ready?'READY':'NEEDS PARTS / INPUT';$('gate-status').dataset.ready=String(guidance.ready);$('gate-distance').textContent=`${guidance.distance} m`;
 $('route-fill').style.width=`${Math.max(0,Math.min(100,(20-s.position.z)/85*100))}%`;
 for(const [i,step]of [...$('route-stops').children].entries()){step.dataset.state=i<gate?'passed':i===gate?'current':'locked';step.setAttribute('aria-current',i===gate?'step':'false');}
 $('coach').hidden=!guidance.visible;$('coach-key').textContent=guidance.key;$('coach-title').textContent=guidance.title;$('coach-detail').textContent=guidance.detail;
 $('objective').textContent=s.objective?.title||(gate>=3?'REACH THE EXTRACTION GATE':gate===0?'WELD A FAN. REACH THE FIRST GATE.':gate===1?'BUILD YOUR RIG. CROSS THE RAMP.':'KEEP IT TOGETHER. REACH THE LAST GATE.');
 $('objective-detail').textContent=s.objective?.description||'Build your own escape. Three sectors. One way out.';$('sector').textContent=`SECTOR ${Math.min(3,gate+1)} / 3`;$('objective').closest('.objective-block').dataset.stage=String(Math.min(3,gate+1));$('timer').style.color=remaining<30?'#ff9a79':'';
 const sig=s.attached.map(p=>p.id+':'+(p.contact?.parentId||'chassis')).join(',');if(sig!==attachmentSignature){attachmentSignature=sig;$('parts-list').replaceChildren(...s.attached.map(p=>{const li=document.createElement('li');const parent=s.attached.find(a=>a.id===p.contact?.parentId);li.textContent=(PARTS[p.type]?.name||p.type)+' · '+(parent?PARTS[parent.type].name:'Chassis');return li;}));if(!s.attached.length){const li=document.createElement('li');li.textContent='No parts attached';$('parts-list').append(li);}}
 const targetId=currentCandidate?.pickupId||currentCandidate?.pickup?.id||currentCandidate?.id;const target=s.pickups.find(p=>p.id===targetId);
 $('interaction').hidden=!(s.phase==='playing'&&target);if(target)$('interaction').textContent=s.attached.length>=8?'RIG FULL · Q to drop a part':`E · ${PARTS[target.type]?.name||target.type}`;
 if(elapsed>toastUntil)$('toast').hidden=true;
 if(s.phase!==wasPhase&&['won','lost'].includes(s.phase)){
  let best=0;const score=s.totalScore??s.campaignScore??s.stats.score;if(s.phase==='won')highestUnlocked=Math.max(highestUnlocked,(s.level||1)+1);try{best=Number(localStorage.getItem('junkbound.best')||0);if(s.phase==='won'){localStorage.setItem('junkbound.level',String(highestUnlocked));if(score>best){best=score;localStorage.setItem('junkbound.best',String(best));}}}catch{}
  $('result-title').textContent=s.phase==='won'?`LEVEL ${s.level||1} CLEARED`:`LEVEL ${s.level||1} ENDED`;$('result-copy').textContent=s.phase==='won'?`Level ${(s.level||1)+1} is ready. New salvage, faster machinery and a tighter time limit.`:'Retry this level with a fresh salvage layout.';$('play-again').textContent=s.phase==='won'?`NEXT LEVEL · ${(s.level||1)+1}`:`RETRY LEVEL ${s.level||1}`;
  $('result-stats').replaceChildren(...[['RUN TIME',Math.round(s.time)+'s'],['CAMPAIGN SCORE',score],['PARTS SAVED',s.attached.length],['PERSONAL BEST',best]].map(([name,value])=>{const div=document.createElement('div'),label=document.createElement('span'),number=document.createElement('strong');label.textContent=name;number.textContent=value;div.append(label,number);return div;}));
 }
 wasPhase=s.phase;
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;const s=sim.state;
 if(s.phase==='playing')sim.update(dt,{forward:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),turn:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),boost:keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:keys.has('Space'),brake:keys.has('KeyS')&&keys.has('KeyW')});
 currentCandidate=s.phase==='playing'?getAttachmentCandidate(s):null;
 if(keys.has('KeyE')&&s.attached.length<8&&currentCandidate&&elapsed-lastWeld>.28){sim.attachNearest();lastWeld=elapsed;currentCandidate=getAttachmentCandidate(s);}
 for(const e of sim.drainEvents())onEvent(e);
 const activeIds=new Set(s.pickups.map(p=>p.id));for(const [id,visual]of pickups)if(!activeIds.has(id)){scene.remove(visual.g,visual.ring);pickups.delete(id);}
 const nextRoundKey=`${s.level}:${s.seed}`;if(nextRoundKey!==roundKey){roundKey=nextRoundKey;attachmentSignature=null;if(s.phase==='playing')toast(`Level ${s.level||1} · New salvage. New possibilities.`);}
 const markerPoint=currentCandidate?.worldPoint||currentCandidate?.contact?.worldPoint;contactMarker.visible=!!markerPoint;if(markerPoint)contactMarker.position.set(markerPoint.x,markerPoint.y,markerPoint.z);
 for(const p of s.pickups){let v=pickups.get(p.id);if(!v){v=pickupVisual(p);pickups.set(p.id,v);}const pos=p.position||{x:p.x,y:(p.y||.55)-.55,z:p.z};v.g.visible=!p.collected&&Math.hypot(pos.x-s.position.x,pos.z-s.position.z)<35;v.g.position.set(pos.x,pos.y,pos.z);const rotation=p.rotation||{x:0,y:p.rotationY||0,z:0};v.g.rotation.set(rotation.x||0,rotation.y||0,rotation.z||0);if(v.g.visible)v.model.userData.animate?.({phase:'playing',time:elapsed,velocity:{x:0,y:0,z:0},canopyOpen:!!p.open},dt);v.ring.position.set(pos.x,terrainHeight(pos.x,pos.z)+.02,pos.z);v.ring.visible=v.g.visible&&(p.id===guidance?.focusId);}

 vehicle.update(s.phase==='menu'?{...s,time:elapsed,attached:previewParts}:s,dt);vehicle.root.scale.setScalar(s.phase==='menu'?1.35:1);if(s.phase==='menu')vehicle.root.position.y=.9;contactShadow.position.set(s.position.x,terrainHeight(s.position.x,s.position.z)+.027,s.position.z);contactShadow.material.opacity=.6/(1+Math.max(0,s.position.y-terrainHeight(s.position.x,s.position.z)-(s.clearance||.65)));world.update?.(dt,s.phase==='menu'?elapsed:s.time,s);audio.update(s);effects.update(dt,s);
 if(s.phase==='menu'){const t=elapsed*.09;desired.set(5.2+Math.sin(t)*.35,3.35,25.3);lookAt.set(-2.2,1.2,20);vehicle.root.rotation.y=-2.5+Math.sin(t)*.1;}
 else{const heading=s.yaw+orbit,extent=Math.min(4,Math.max(0,(s.hullRadius||.92)-.92)),distance=6.6+extent*1.25,back=new THREE.Vector3(-Math.sin(heading)*distance+Math.cos(heading)*.7,3.55+extent*.35,Math.cos(heading)*distance+Math.sin(heading)*.7);desired.set(s.position.x+back.x,s.position.y+back.y,s.position.z+back.z);lookAt.set(s.position.x+Math.sin(heading)*.9,s.position.y+.68,s.position.z-Math.cos(heading)*.9);if(!drag&&Math.hypot(s.velocity.x,s.velocity.z)>1)orbit=THREE.MathUtils.damp(orbit,0,.5,dt);}
 if(frame===0)cameraPos.copy(desired);else cameraPos.lerp(desired,1-Math.exp(-dt*4));camera.position.copy(cameraPos).add(effects.offset);camera.lookAt(lookAt);camera.fov=THREE.MathUtils.damp(camera.fov,44+Math.min(7,Math.hypot(s.velocity.x,s.velocity.z)*.45)+(s.boosting?5:0),4,dt);camera.updateProjectionMatrix();
 sun.position.set(s.position.x-18,25,s.position.z+12);sun.target.position.set(s.position.x,0,s.position.z-7);
 hud(s);const t=performance.now();renderer.info.reset();if($('quality').value==='low')renderer.render(scene,camera);else post.render(scene,camera,elapsed,s.boosting);renderMs=performance.now()-t;frame++;if(frame%10===0)canvas.dataset.telemetry=JSON.stringify({level:s.level,seed:s.seed,phase:s.phase,position:s.position,hull:s.hull,lane:WORLD.laneBounds,parts:s.attached.map(p=>({type:p.type,position:p.position,parent:p.contact?.parentId})),candidate:currentCandidate?{type:currentCandidate.type,gap:currentCandidate.gap,parent:currentCandidate.contact?.parentId}:null,version:'0.5.1',calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs:Math.round(renderMs*10)/10,frame});if(frame%4===0)renderer.shadowMap.needsUpdate=true;
}
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;requestAnimationFrame(animate);
renderer.info.autoReset=false;
// Read-only telemetry for reproducible development checks; never changes gameplay.
window.junkbound={snapshot:()=>JSON.parse(JSON.stringify(sim.state)),renderInfo:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs,frame}),version:'0.5.1'};
