import * as THREE from 'three';
import {createMountainSimulation,PARTS} from './mountain-simulation.js?v=0.7.3';
import {roadAt,mountainHeight,MOUNTAIN} from './mountain-course.js?v=0.7.3';
import {createMountainEnvironment} from './mountain-environment.js?v=0.7.3';
import {createVehicle,makePart} from './vehicle.js?v=0.7.3';
import {createAudio} from './audio.js?v=0.7.3';
import {createEffects} from './effects.js?v=0.7.3';

// Summit of Scrap: one authoritative simulation, one exact pose for each prop.
// Menus retain a sharp rendered frame rather than running a second animation.
const VERSION='0.7.3',$=id=>document.getElementById(id),canvas=$('game');
const clamp=THREE.MathUtils.clamp,pad=n=>String(Math.max(0,Math.floor(Number(n)||0))).padStart(2,'0');
const text=(id,value)=>{const e=$(id),s=String(value);if(e.textContent!==s)e.textContent=s;};
const storageKey='junkbound.mountain.settings.v1';
let storageOK=true,stored={};
try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{storageOK=false;}
const settings={quality:['low','medium','high'].includes(stored.quality)?stored.quality:'medium',muted:!!stored.muted,calm:typeof stored.calm==='boolean'?stored.calm:matchMedia('(prefers-reduced-motion: reduce)').matches,unlocked:clamp(Math.floor(Number(stored.unlocked)||1),1,1000000)};
function saveSettings(){try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{storageOK=false;}}
const requestedSeed=new URLSearchParams(location.search).get('seed');
function freshSeed(){if(requestedSeed!==null&&Number.isFinite(Number(requestedSeed)))return Number(requestedSeed)>>>0;const a=new Uint32Array(1);try{crypto.getRandomValues(a);return a[0];}catch{return Date.now()>>>0;}}
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch(error){$('boot-error-copy').textContent='WebGL could not start. Enable hardware acceleration or try a current desktop browser.';throw error;}
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1,.12,720);
const hemi=new THREE.HemisphereLight('#fff1d3','#607b7b',1.05);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff0cf',3.0);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:110});
sun.shadow.bias=-.00018;sun.shadow.normalBias=.045;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight('#b7d7df',.45);fill.position.set(20,16,-30);scene.add(fill);
// Local, generated reflection environment. No image or network asset is needed.
const reflectionScene=new THREE.Scene();reflectionScene.background=new THREE.Color('#c8d8d5');
const reflectionGeometry=new THREE.BoxGeometry(12,.4,9),reflectionMaterial=new THREE.MeshBasicMaterial({color:'#fff0d5'});
const reflectionCard=new THREE.Mesh(reflectionGeometry,reflectionMaterial);reflectionCard.position.set(-2,6,0);reflectionScene.add(reflectionCard);
const pmrem=new THREE.PMREMGenerator(renderer),reflectionTarget=pmrem.fromScene(reflectionScene,.035);
scene.environment=reflectionTarget.texture;pmrem.dispose();reflectionGeometry.dispose();reflectionMaterial.dispose();
const environment=createMountainEnvironment(scene),sim=createMountainSimulation({seed:freshSeed()}),vehicle=createVehicle(scene),audio=createAudio(),effects=createEffects(scene);
if(settings.muted)audio.toggle();
const keys=new Set(),pickupViews=new Map(),focusScreens=['menu','pause','help','result'];
const desiredCamera=new THREE.Vector3(),cameraTarget=new THREE.Vector3(),desiredTarget=new THREE.Vector3(),worldPoint=new THREE.Vector3();
const ringGeometry=new THREE.RingGeometry(.42,.46,28),ringMaterial=new THREE.MeshBasicMaterial({color:'#de9765',transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false});
const contactMarker=new THREE.Mesh(new THREE.SphereGeometry(.045,10,7),new THREE.MeshBasicMaterial({color:'#f5ce8b'}));
contactMarker.visible=false;scene.add(contactMarker);
let lastWall=performance.now(),wallTime=0,frame=0,renderMs=0,ready=false,dirty=true,previousPhase=null,helpVisible=false,helpReturn='menu',lastFocusScreen='',lastCandidateTime=-1,candidate=null,toastUntil=0,hintUntil=0,hintDismissed=false,roundIdentity='',attachmentIdentity=null,lastUI=-1,restartArmedUntil=0,bootFrame=true;
const previewParts=[{id:'display-fan',type:'fan',position:{x:-.825,y:0,z:0},rotation:{x:0,y:0,z:0},contact:{point:{x:-.45,y:.55,z:0},normal:{x:-1,y:0,z:0}}},{id:'display-pressure',type:'extinguisher',position:{x:.61,y:0,z:-.03},rotation:{x:0,y:0,z:0},contact:{point:{x:.45,y:.5,z:0},normal:{x:1,y:0,z:0}}},{id:'display-canopy',type:'umbrella',position:{x:0,y:.65,z:.32},rotation:{x:0,y:0,z:0},contact:{point:{x:0,y:.64,z:.32},normal:{x:0,y:1,z:0}}}];
const zeroVelocity={x:0,y:0,z:0};
$('quality').value=settings.quality;$('calm').checked=settings.calm;
function soundLabel(){text('sound-btn',settings.muted?'Sound off':'Sound on');$('sound-btn').setAttribute('aria-pressed',String(!settings.muted));}
soundLabel();
function toast(message,type=''){if(!message)return;text('toast',message);$('toast').className='toast '+type;$('toast').hidden=false;toastUntil=wallTime+4;dirty=true;}
function menuLabel(){text('start',settings.unlocked>1?'Continue ascent '+settings.unlocked:'Start climb');text('menu-level',pad(settings.unlocked));$('new-run').hidden=settings.unlocked<=1;const quota=Math.min(26,18+Math.max(0,settings.unlocked-1)*2);$('menu-objective').innerHTML='Haul '+quota+' kg of salvage to the summit.<br>Every part changes your balance.';}
function applyQuality(){renderer.setPixelRatio(Math.min(devicePixelRatio||1,settings.quality==='high'?1.65:settings.quality==='low'?.85:1.2));renderer.shadowMap.enabled=settings.quality!=='low';const size=settings.quality==='high'?2048:1024;sun.shadow.mapSize.set(size,size);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}resize();dirty=true;}
function resize(){const width=innerWidth,height=innerHeight;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();dirty=true;}
addEventListener('resize',resize);
$('quality').addEventListener('change',()=>{settings.quality=$('quality').value;saveSettings();applyQuality();audio.tone(360,.06,'sine',.025);});
$('calm').addEventListener('change',()=>{settings.calm=$('calm').checked;saveSettings();dirty=true;});
$('sound-btn').addEventListener('click',()=>{audio.init();settings.muted=audio.toggle();saveSettings();soundLabel();});
function clearPickups(){for(const view of pickupViews.values()){scene.remove(view.root,view.ring);}pickupViews.clear();roundIdentity='';attachmentIdentity=null;}
function prepareRun(){keys.clear();candidate=null;lastCandidateTime=-1;cameraTarget.set(0,0,0);clearPickups();audio.init();hintUntil=wallTime+17;hintDismissed=false;restartArmedUntil=0;dirty=true;}
function begin(level=settings.unlocked){prepareRun();sim.start({level,seed:freshSeed()});helpVisible=false;syncScreens();if(!storageOK)toast('Browser storage is unavailable. Settings and unlocked ascents will not be saved.','warning');}
function restart(){prepareRun();sim.restart();helpVisible=false;syncScreens();}
function next(){prepareRun();if(sim.state.phase==='won')sim.nextLevel();else sim.restart();helpVisible=false;syncScreens();}
function pause(){if(sim.state.phase!=='playing')return;keys.clear();sim.pause();audio.update(sim.state);dirty=true;syncScreens();}
function resume(){keys.clear();helpVisible=false;sim.resume();dirty=true;syncScreens();}
function openHelp(){helpReturn=sim.state.phase;if(helpReturn==='playing'){pause();helpReturn='paused';}helpVisible=true;keys.clear();syncScreens();}
function closeHelp(){helpVisible=false;syncScreens();}
$('start').addEventListener('click',()=>begin());$('new-run').addEventListener('click',()=>begin(1));
$('resume').addEventListener('click',resume);$('pause-btn').addEventListener('click',pause);
$('restart').addEventListener('click',()=>{if(wallTime<restartArmedUntil){restart();}else{restartArmedUntil=wallTime+3;text('restart','Confirm restart');audio.tone(210,.06,'sine',.025);}});
$('play-again').addEventListener('click',next);$('result-retry').addEventListener('click',restart);
$('help-btn').addEventListener('click',openHelp);$('pause-help').addEventListener('click',openHelp);$('help-close').addEventListener('click',closeHelp);
$('dismiss-hint').addEventListener('click',()=>{hintDismissed=true;$('first-run').hidden=true;});
function activeScreen(){if(helpVisible)return 'help';return sim.state.phase==='menu'?'menu':sim.state.phase==='paused'?'pause':['won','lost'].includes(sim.state.phase)?'result':'';}
function focusables(){const screen=$(activeScreen());return screen?[...screen.querySelectorAll('button:not(:disabled),select,input')].filter(e=>!e.hidden&&!e.closest('[hidden]')):[];}
function syncScreens(){const phase=sim.state.phase,active=activeScreen();
  $('menu').hidden=phase!=='menu';$('hud').hidden=phase==='menu';$('pause').hidden=phase!=='paused'||helpVisible;$('help').hidden=!helpVisible;$('result').hidden=!['won','lost'].includes(phase)||helpVisible;
  for(const id of focusScreens){$(id).inert=!!active&&id!==active;}
  $('hud').inert=phase!=='playing';
  const settingsHost=phase==='paused'?$('pause-settings'):$('menu-settings');if($('settings-box').parentElement!==settingsHost)settingsHost.append($('settings-box'));
  if(active!==lastFocusScreen){lastFocusScreen=active;requestAnimationFrame(()=>{const buttons=focusables();if(buttons.length)buttons[0].focus({preventScroll:true});else document.activeElement?.blur();});}
}
// Exactly one keyboard path owns gameplay presses and menu navigation.
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']);
addEventListener('keydown',event=>{
  if(event.code==='Escape'||event.code==='KeyP'){event.preventDefault();if(event.repeat)return;if(helpVisible)closeHelp();else if(sim.state.phase==='playing')pause();else if(sim.state.phase==='paused')resume();return;}
  const active=activeScreen();
  if(active){
    const options=focusables(),index=options.indexOf(document.activeElement);
    if(event.code==='Tab'&&options.length){event.preventDefault();options[(index+(event.shiftKey?-1:1)+options.length)%options.length].focus();return;}
    if(['ArrowUp','ArrowDown'].includes(event.code)&&document.activeElement?.tagName!=='SELECT'&&options.length){event.preventDefault();options[(index+(event.code==='ArrowUp'?-1:1)+options.length)%options.length].focus();return;}
    if(event.code==='Enter'&&ready&&(document.activeElement===document.body||document.activeElement===canvas)){event.preventDefault();if(active==='menu')begin();else if(active==='pause')resume();else if(active==='result')next();return;}
    return;
  }
  if(sim.state.phase!=='playing')return;
  if(movement.has(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.repeat)return;
  if(event.code==='KeyE'){event.preventDefault();audio.init();sim.attachNearest();hintDismissed=true;lastCandidateTime=-1;}
  if(event.code==='KeyQ'){event.preventDefault();sim.detachLast();lastCandidateTime=-1;}
});
addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',()=>{keys.clear();pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();pause();}});
addEventListener('pointerup',()=>{});canvas.addEventListener('pointercancel',()=>keys.clear());
document.addEventListener('focusin',event=>{if(event.target.matches('button,select,input'))audio.tone(440,.045,'sine',.012);});
document.addEventListener('pointerover',event=>{if(event.target.closest('button'))audio.tone(440,.04,'sine',.009);});
function makePickup(p){const root=new THREE.Group(),model=makePart(p.type);if(p.type==='umbrella'){model.userData.openAmount=p.open?1:0;model.userData.animate?.({phase:'pickup',canopyOpen:!!p.open,gliding:false,time:0,velocity:zeroVelocity},0);}root.add(model);const ring=new THREE.Mesh(ringGeometry,ringMaterial);ring.rotation.x=-Math.PI/2;scene.add(root,ring);return {root,model,ring};}
function pickupUpdates(state,dt){const ids=new Set();
  for(const p of state.pickups||[]){ids.add(p.id);let view=pickupViews.get(p.id);if(!view){view=makePickup(p);pickupViews.set(p.id,view);}const position=p.position||p,rotation=p.rotation||{y:p.rotationY||0};view.root.position.set(Number(position.x)||0,Number(position.y)||0,Number(position.z)||0);view.root.rotation.set(Number(rotation.x)||0,Number(rotation.y)||0,Number(rotation.z)||0);view.root.visible=!p.collected&&Math.hypot(position.x-state.position.x,position.z-state.position.z)<85;view.ring.visible=view.root.visible&&Math.hypot(position.x-state.position.x,position.z-state.position.z)<5;view.ring.position.set(position.x,mountainHeight(position.x,position.z)+.026,position.z);if(view.root.visible)view.model.userData.animate?.({phase:'pickup',time:state.time,velocity:zeroVelocity,canopyOpen:!!p.open,gliding:false,grounded:true,boosting:false,energy:100},dt);}
  for(const [id,view]of pickupViews)if(!ids.has(id)){scene.remove(view.root,view.ring);pickupViews.delete(id);}
}
function onEvent(event){audio.event(event);if(event.message)toast(event.message,event.type==='damage'||event.type==='fall'?'warning':event.type==='checkpoint'||event.type==='won'?'success':'');
  const point=event.worldPoint||event.contact?.worldPoint;if(point)worldPoint.set(point.x,point.y,point.z);else worldPoint.copy(vehicle.root.position);
  if(event.type==='attach')effects.burst(worldPoint,'weld');
  if(['checkpoint','won','repair'].includes(event.type))effects.burst(worldPoint,'checkpoint');
  if(event.type==='damage'||event.type==='land')effects.burst(worldPoint,event.type);
  if(['recover','fall','checkpoint'].includes(event.type))lastCandidateTime=-1;
}
function mountedList(state){const signature=(state.attached||[]).map(p=>p.id+':'+p.type).join('|');if(signature===attachmentIdentity)return;attachmentIdentity=signature;const list=$('parts-list');list.replaceChildren();if(!state.attached.length){const li=document.createElement('li');li.className='empty';li.textContent='No cargo attached';list.append(li);}for(const part of state.attached){const li=document.createElement('li');li.textContent=PARTS[part.type]?.name||part.type;const mass=document.createElement('small');mass.textContent=(PARTS[part.type]?.mass||0)+' kg';li.append(mass);list.append(li);}}
function result(state){const won=state.phase==='won';$('result').querySelector('.result-panel').classList.toggle('failed',!won);text('result-title',won?'Summit reached!':'The rig needs repairs.');text('result-copy',won?'Delivered '+Math.round(state.salvageMass||0)+' kg of salvage. The next ascent brings stronger winds and a new cargo layout.':'Rebuild your load and try the mountain again.');text('play-again',won?'Next ascent':'Retry ascent');$('result-retry').hidden=!won;const stats=[['CLIMB TIME',pad(state.time/60)+':'+pad(state.time%60)],['SALVAGE',Math.round(state.salvageMass||0)+' kg'],['RECOVERIES',state.falls??state.recoveries??0],['RIG INTEGRITY',Math.round(state.health)+'%']];$('result-stats').replaceChildren(...stats.map(([name,value])=>{const d=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b');label.textContent=name;number.textContent=value;d.append(label,number);return d;}));if(won){settings.unlocked=Math.max(settings.unlocked,(state.level||1)+1);saveSettings();menuLabel();}}
function hud(state){const phase=state.phase;if(phase!==previousPhase){if(['won','lost'].includes(phase))result(state);previousPhase=phase;syncScreens();dirty=true;}if(wallTime>restartArmedUntil&&$('restart').textContent!=='Restart ascent')text('restart','Restart ascent');
  if(wallTime>toastUntil)$('toast').hidden=true;
  if(phase==='menu')return;
  const altitude=Math.max(0,(state.position.y-(state.clearance||.65))-roadAt(MOUNTAIN.startZ).height),progress=clamp(Number(state.summitProgress)||0,0,1),health=clamp(Number(state.health)||0,0,100),energy=clamp(Number(state.energy)||0,0,100),balance=clamp(Number(state.balance??1),0,1),mass=Number(state.mass)||12,cargo=Number(state.salvageMass??mass-12),quota=Number(state.targetCargoMass)||18;
  text('level','ASCENT '+pad(state.level||1));text('camp',state.checkpointName||MOUNTAIN.camps[state.checkpointIndex||0]?.name||'BASE CAMP');text('objective',state.objective?.title||roadAt(state.position.z).zone);text('objective-detail',energy<12&&state.attached.some(p=>p.type==='extinguisher')?'Release SHIFT. Hold W + S to brake and recover pressure.':state.objective?.description||'Climb to the next shelter.');
  text('salvage',cargo.toFixed(1)+' / '+quota+' kg');$('salvage').parentElement.classList.toggle('complete',cargo>=quota-.001);
  text('altitude',Math.round(altitude)+' m');text('timer',pad(state.time/60)+':'+pad(state.time%60));text('progress',Math.round(progress*100)+'%');$('progress-fill').style.width=(progress*100)+'%';
  [...$('camp-pips').children].forEach((pip,index)=>pip.classList.toggle('passed',index<=(state.checkpointIndex||0)));
  text('part-count',state.attached.length+' / 8');mountedList(state);
  $('integrity').style.width=health+'%';$('fuel').style.width=energy+'%';text('integrity-value',Math.round(health));text('fuel-value',Math.round(energy));
  text('mass',mass.toFixed(1)+' kg');text('com-height',Math.max(0,Number(state.centerOfMass?.y)||0).toFixed(2)+' m');
  $('balance').style.width=balance*100+'%';text('balance-label',balance>.68?'Stable':balance>.35?'Leaning':'Unsteady');$('balance').closest('.handling-panel').classList.toggle('unstable',balance<.45);
  text('speed',pad(Math.hypot(state.velocity.x,state.velocity.z)*3.6));text('slope',Math.round(Math.atan(Math.abs(Number(state.slope)||0))*180/Math.PI)+'° slope');
  text('pause-camp','Last secured: '+(state.checkpointName||MOUNTAIN.camps[state.checkpointIndex||0]?.name||'Base Camp'));
  $('first-run').hidden=phase!=='playing'||hintDismissed||wallTime>hintUntil;
  if(phase==='playing'&&(wallTime-lastCandidateTime>.09||lastCandidateTime<0)){candidate=sim.attachmentCandidate();lastCandidateTime=wallTime;}
  $('interaction').hidden=phase!=='playing'||!candidate;
  if(candidate)text('interaction','E  Weld '+(PARTS[candidate.type]?.name||candidate.type)+' at contact');
  contactMarker.visible=phase==='playing'&&!!candidate;if(candidate?.worldPoint)contactMarker.position.set(candidate.worldPoint.x,candidate.worldPoint.y,candidate.worldPoint.z);
}
function cameraUpdate(state,dt,snap=false){const p=state.position,menu=state.phase==='menu',radius=Math.min(3.1,Number(state.hullRadius)||.85);
  if(menu){desiredCamera.set(p.x+5.8,p.y+4.1,p.z+7.5);desiredTarget.set(p.x-1.8,p.y+.8,p.z-2.4);}
  else{const distance=8.6+radius*.85,speed=Math.hypot(state.velocity.x,state.velocity.z),aheadX=p.x+Math.sin(state.yaw)*4.5,aheadZ=p.z-Math.cos(state.yaw)*4.5,aheadHeight=mountainHeight(aheadX,aheadZ);desiredCamera.set(p.x-Math.sin(state.yaw)*distance,p.y+5.8+radius*.4,p.z+Math.cos(state.yaw)*distance);desiredCamera.y=Math.max(desiredCamera.y,mountainHeight(desiredCamera.x,desiredCamera.z)+3.5);desiredTarget.set(aheadX,THREE.MathUtils.lerp(p.y+.8,Math.max(p.y+.8,aheadHeight+.9),.55),aheadZ);if(!settings.calm)desiredCamera.y+=Math.min(.45,speed*.03);}
  if(snap){camera.position.copy(desiredCamera);cameraTarget.copy(desiredTarget);}else{const a=1-Math.exp(-dt*(menu?4:settings.calm?7:5));camera.position.lerp(desiredCamera,a);cameraTarget.lerp(desiredTarget,a);}
  camera.lookAt(cameraTarget);const fov=menu?47:48+(settings.calm?0:state.boosting?3:0);if(Math.abs(camera.fov-fov)>.01){camera.fov=THREE.MathUtils.damp(camera.fov,fov,5,dt||1);camera.updateProjectionMatrix();}
}
function sunUpdate(state){const x=Math.round(state.position.x*16)/16,y=Math.round(state.position.y*16)/16,z=Math.round(state.position.z*16)/16;sun.position.set(x-22,y+37,z+16);sun.target.position.set(x,y,z-4);}
// Route illustration and camp markers come from the same course as the wheels.
const profile=[];for(let i=0;i<=60;i++){const z=MOUNTAIN.startZ+(MOUNTAIN.endZ-MOUNTAIN.startZ)*i/60;profile.push((i*5).toFixed(1)+','+(39-roadAt(z).height/Math.max(1,MOUNTAIN.height||70)*35).toFixed(1));} $('route-line').setAttribute('points',profile.join(' '));
MOUNTAIN.camps.forEach(camp=>{const pip=document.createElement('i');pip.style.left=(MOUNTAIN.startZ-camp.z)/(MOUNTAIN.startZ-MOUNTAIN.endZ)*100+'%';pip.title=camp.name;$('camp-pips').append(pip);});
menuLabel();$('menu-settings').append($('settings-box'));$('settings-box').hidden=false;applyQuality();syncScreens();
let menuFrameDrawn=false;
function frameLoop(now){requestAnimationFrame(frameLoop);const wallDt=Math.max(0,(now-lastWall)/1000);lastWall=now;wallTime=now/1000;const dt=Math.min(.045,wallDt),state=sim.state;
  if(document.hidden){audio.update(state);return;}
  if(state.phase==='playing')sim.update(dt,{forward:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),turn:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),brake:keys.has('KeyW')&&keys.has('KeyS'),jump:keys.has('Space'),boost:keys.has('ShiftLeft')||keys.has('ShiftRight')});
  for(const event of sim.drainEvents())onEvent(event);
  const identity=String(state.level)+':'+String(state.seed);if(identity!==roundIdentity){clearPickups();roundIdentity=identity;dirty=true;menuFrameDrawn=false;}
  const active=state.phase==='playing',renderWorld=active||dirty||!menuFrameDrawn;
  if(renderWorld){
    pickupUpdates(state,active?dt:0);
    if(state.phase==='menu'){vehicle.update({...state,yaw:Math.PI-.35,time:1,attached:previewParts},0);vehicle.root.scale.setScalar(1.5);vehicle.root.position.y=mountainHeight(state.position.x,state.position.z)+.654*1.5;}else{vehicle.update(state,active?dt:0);vehicle.root.scale.setScalar(1);}
    environment.update?.(active?dt:0,state);effects.update(active?dt:0,state);audio.update(state);
    cameraUpdate(state,dt,bootFrame||!menuFrameDrawn||dirty&&!active);sunUpdate(state);
    const start=performance.now();renderer.render(scene,camera);renderMs=performance.now()-start;frame++;bootFrame=false;dirty=false;menuFrameDrawn=true;
    if(!ready){ready=true;$('start').disabled=false;menuLabel();text('loading-note','');requestAnimationFrame(()=>$('start').focus({preventScroll:true}));}
    if(frame%25===0||frame===1||state.phase!==previousPhase)canvas.dataset.telemetry=JSON.stringify({version:VERSION,forest:environment.root?.userData.forest,phase:state.phase,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs:Math.round(renderMs*10)/10,frame,position:{...state.position},yaw:state.yaw,mass:state.mass,salvageMass:state.salvageMass,targetCargoMass:state.targetCargoMass,balance:state.balance,energy:state.energy,health:state.health,centerOfMass:state.centerOfMass,checkpointIndex:state.checkpointIndex,summitProgress:state.summitProgress,falls:state.falls,parts:state.attached.map(part=>({id:part.id,type:part.type,position:part.position,rotation:part.rotation,parent:part.contact?.parentId||null})),candidate:candidate?{id:candidate.pickupId||candidate.id,type:candidate.type}:null});
  }else audio.update(state);
  if(wallTime-lastUI>.07||state.phase!==previousPhase){lastUI=wallTime;hud(state);}
}
requestAnimationFrame(frameLoop);
// Read-only diagnostics inspect the running game; they do not alter physics.
window.junkbound={version:VERSION,get state(){return structuredClone(sim.state);},get rendererInfo(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderMs};},projectPickups(){return (sim.state.pickups||[]).filter(p=>!p.collected).map(p=>{const a=p.position||p;const q=new THREE.Vector3(a.x,a.y+.35,a.z).project(camera);return {id:p.id,type:p.type,x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2,visible:q.z<1&&Math.abs(q.x)<1&&Math.abs(q.y)<1};});}};
