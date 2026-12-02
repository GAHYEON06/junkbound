import {createClimbSimulation} from './climb-simulation.js?v=0.6.0';
import {createClimbView} from './climb-view.js?v=0.6.0';
import {createAudio} from './audio.js?v=0.6.0';
const $=id=>document.getElementById(id),canvas=$('game');
let view;try{view=createClimbView(canvas);}catch(error){$('menu').innerHTML='<h1>WebGL unavailable</h1><p>Enable hardware acceleration in a current desktop browser to climb.</p>';throw error;}
const seedParam=new URLSearchParams(location.search).get('seed');const seed=seedParam!==null&&Number.isFinite(Number(seedParam))?Number(seedParam)>>>0:crypto.getRandomValues(new Uint32Array(1))[0];
const sim=createClimbSimulation({seed}),keys=new Set(),audio=createAudio();let last=performance.now(),toastUntil=0,wallTime=0,frame=0;let muted=false;
function prepare(){keys.clear();audio.init();}
$('start').onclick=()=>{prepare();sim.start();};$('resume').onclick=()=>{keys.clear();sim.resume();};$('restart').onclick=()=>{prepare();sim.restart();};$('next').onclick=()=>{prepare();sim.nextLevel();};
$('sound').onclick=()=>{audio.init();muted=audio.toggle();$('sound').textContent=muted?'SOUND OFF':'SOUND ON';};
addEventListener('keydown',e=>{if(e.target instanceof HTMLButtonElement&&e.code==='Enter')return;if(['KeyW','KeyA','KeyS','KeyD','KeyE','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat){keys.clear();sim.state.phase==='playing'?sim.pause():sim.resume();}return;}if(e.code==='Enter'&&!e.repeat){if(sim.state.phase==='menu'){$('start').click();return;}if(sim.state.phase==='won'){$('next').click();return;}}keys.add(e.code);});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();sim.pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();sim.pause();}});
function notice(message){if(!message)return;$('toast').textContent=message;toastUntil=wallTime+3.5;}
function hud(s){
 $('menu').hidden=s.phase!=='menu';$('hud').hidden=s.phase==='menu';$('pause').hidden=s.phase!=='paused';$('result').hidden=s.phase!=='won';
 $('height').textContent=Math.max(0,Math.floor(s.position.y));$('level').textContent=String(s.level).padStart(2,'0');$('chapter').textContent=s.position.y<22?'01 / THE LOWER WALL':s.position.y<43?'02 / THE KNIFE EDGE':'03 / THE STORM CROWN';
 $('camp').textContent=(s.checkpoint?'HIGH CAMP':'BASE CAMP')+' · '+Math.round(s.checkpoint)+' m';$('time').textContent=String(Math.floor(s.time/60)).padStart(2,'0')+':'+String(Math.floor(s.time%60)).padStart(2,'0');$('falls').textContent=s.falls+' FALL'+(s.falls===1?'':'S');
 $('grip-value').textContent=Math.ceil(s.stamina)+'%';$('grip-fill').style.width=s.stamina+'%';$('grip-fill').style.background=s.stamina<25?'#e68c65':'#e6c49d';$('grip-fill').setAttribute('aria-valuenow',Math.round(s.stamina));$('grip-state').textContent=s.grounded?'RESTING · RECOVERING':s.grip?s.grip.fragile?'LOOSE ROCK · KEEP MOVING':'HOLDING THE WALL':'IN THE AIR · HOLD E TO CATCH';$('ascent-fill').style.height=Math.min(100,s.bestHeight/64*100)+'%';
 const nearCamp=s.course.ledges.find(l=>l.checkpoint&&l.y>0&&Math.abs(l.x-s.position.x)<l.width/2&&s.position.y>=l.y&&s.position.y-l.y<1.4);
 let title='HOLD E + WASD TO CLIMB',copy='Follow the chalk marks. Use A / D to choose another line.';
 if(s.position.y>60){title='LEAP ONTO THE SUMMIT';copy='Hold W and press SPACE. Release E to land on the top ledge.';}
 else if(nearCamp&&!s.grounded){title='RELEASE E TO REST';copy='Drop onto this ledge to secure a camp and refill your grip.';}
 else if(s.grounded&&s.checkpoint>0){title='CAMP SECURED';copy='Catch your breath. Hold E + W when you are ready to climb.';}
 else if(s.grip&&[13,29].some(i=>s.grip.id==='hold-'+i)){title='THE ROUTE BREAKS HERE';copy='Hold W + SPACE to leap. Keep E held to catch the next hold.';}
 else if(s.grip?.fragile){title='THIS HOLD IS CRUMBLING';copy='Keep moving. Amber marks cannot hold your weight for long.';}
 else if(s.stamina<30){title='FIND A REST LEDGE';copy='Your hands are tiring. A marked camp restores your grip.';}
 else if(!s.grip&&!s.grounded){title='HOLD E TO CATCH';copy='Steer with A / D. Catch a chalk-marked hold within reach.';}
 else if(s.grounded){title='HOLD E TO GRIP';copy='Keep E held and use W to climb. Release E over a ledge to rest.';}
 $('advice-title').textContent=title;$('advice-copy').textContent=copy;
 $('danger').hidden=!s.warning&&Math.abs(s.wind)<.55;if(s.warning)$('danger').textContent='ROCKFALL ABOVE · MOVE SIDEWAYS';else $('danger').textContent=s.wind>0?'CROSSWIND →':'← CROSSWIND';$('toast').hidden=wallTime>toastUntil;
 if(s.phase==='won'){$('result-copy').textContent='Expedition '+s.level+' complete. A new route awaits.';$('result-stats').replaceChildren(...[['TIME',Math.round(s.time)+'s'],['FALLS',s.falls],['SCORE',s.score]].map(([label,value])=>{const d=document.createElement('div'),v=document.createElement('strong'),l=document.createElement('span');v.textContent=value;l.textContent=label;d.append(v,l);return d;}));}
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.05,(now-last)/1000);last=now;wallTime=now/1000;const s=sim.state;
 sim.update(dt,{x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),grip:keys.has('KeyE'),jump:keys.has('Space')});
 for(const e of sim.drainEvents()){notice(e.message);if(e.type==='grip')audio.tone(180+Math.random()*30,.045,'triangle',.025);if(e.type==='jump')audio.tone(260,.12,'sine',.04);if(e.type==='camp'||e.type==='won')audio.tone(580,.35,'sine',.055);if(e.type==='hit'||e.type==='fall'||e.type==='break')audio.tone(75,.16,'triangle',.06);}
 view.update(s,dt);hud(s);if(++frame%10===0)canvas.dataset.telemetry=JSON.stringify({version:'0.6.0',phase:s.phase,position:s.position,stamina:s.stamina,grip:s.grip?.id,checkpoint:s.checkpoint,falls:s.falls,frame});
}
requestAnimationFrame(animate);
