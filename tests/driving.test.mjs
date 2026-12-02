import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,hazardPose,getAttachmentCandidate,WORLD} from '../src/simulation.js';

// The controller reads the actual seeded layout and supplies ordinary driving,
// braking, boosting and jump inputs. Welding uses the same contact API as E.
// No state positions, velocities, cargo, health, clocks or gates are written.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function controller(sim){
 const events=[],trace=[];let frames=0,weldCooldown=0,maxLaneViolation=0;
 function tick(input={}){if(sim.state.time>=weldCooldown&&getAttachmentCandidate(sim.state)&&sim.state.attached.length<8)sim.attachNearest();sim.update(1/60,input);events.push(...sim.drainEvents());const body=sim.state.hull,lane=WORLD.laneBounds,x=sim.state.position.x;maxLaneViolation=Math.max(maxLaneViolation,lane.minX-(x+body.minX),(x+body.maxX)-lane.maxX);assert.ok(maxLaneViolation<1e-7,'the full current rig must stay inside the dashed lane edges');frames++;assert.ok(frames<sim.state.levelTimeLimit*60+120,'input-only route exceeded course timer');}
 function brake(seconds=.35){for(let i=0;i<Math.round(seconds*60)&&sim.state.phase==='playing';i++)tick({brake:true});}
 function steer(x,z,options={},previousYaw=sim.state.yaw){
  const s=sim.state,dx=x-s.position.x,dz=z-s.position.z,distance=Math.hypot(dx,dz),desired=Math.atan2(dx,-dz),error=Math.atan2(Math.sin(desired-s.yaw),Math.cos(desired-s.yaw)),yawRate=Math.atan2(Math.sin(s.yaw-previousYaw),Math.cos(s.yaw-previousYaw))*60;
  const turn=clamp(error*2.8-yawRate*.4,-1,1),brakeTurn=Math.abs(error)>.65;
  return {forward:brakeTurn?0:Math.min(1,Math.max(.2,distance/(options.collect?2.2:3))),turn,brake:brakeTurn,boost:!!options.boost&&Math.abs(error)<.4&&!brakeTurn&&(s.checkpointIndex!==1||s.position.z<-24.5),jump:!!options.jump};
 }
 function drive(x,z,{radius=1.25,boost=false,jump=false,limit=30}={}){
  let previousYaw=sim.state.yaw,lastProgress={x:sim.state.position.x,z:sim.state.position.z};
  for(let frame=0;frame<limit*60&&sim.state.phase==='playing';frame++){
   const s=sim.state;if(frame>0&&frame%120===0){if(Math.hypot(s.position.x-lastProgress.x,s.position.z-lastProgress.z)<.2&&s.attached.length>3){sim.detachLast();events.push(...sim.drainEvents());weldCooldown=s.time+3;}lastProgress={x:s.position.x,z:s.position.z};}if(Math.hypot(x-s.position.x,z-s.position.z)<radius){trace.push({x,z,time:Number(s.time.toFixed(3))});brake();return;}
   const yaw=s.yaw,input=steer(x,z,{boost,jump},previousYaw);previousYaw=yaw;tick(input);
  }
  assert.equal(sim.state.phase,'won',`could not reach ${x},${z}; ${JSON.stringify({position:sim.state.position,phase:sim.state.phase,time:sim.state.time,parts:sim.state.attached.map(p=>p.type),gate:sim.state.checkpointIndex,yaw:sim.state.yaw,velocity:sim.state.velocity,lastEvents:events.slice(-5).map(e=>({type:e.type,message:e.message}))})}`);
 }
 function collect(target){
  assert.ok(target,'a required random pickup exists');let previousYaw=sim.state.yaw;
  for(let i=0;i<30*60&&sim.state.phase==='playing'&&!target.collected;i++){
   const candidate=getAttachmentCandidate(sim.state);
   if(candidate?.pickup.id===target.id){const result=sim.attachNearest();events.push(...sim.drainEvents());if(result.ok){assert.equal(result.part.id,target.id);assert.ok(result.part.contact.parentId,'weld records a real parent body');assert.ok(result.part.contact.point&&result.part.contact.normal);break;}}
   const yaw=sim.state.yaw,input=steer(target.position?.x??target.x,target.position?.z??target.z,{collect:true},previousYaw);previousYaw=yaw;tick(input);
  }
  assert.ok(target.collected,`normal driving could not touch and weld ${target.type}: ${JSON.stringify({target,position:sim.state.position,yaw:sim.state.yaw,time:sim.state.time})}`);brake();
 }
 const available=(type,before=-100)=>sim.state.pickups.filter(p=>!p.collected&&(!type||p.type===type)&&(p.position?.z??p.z)>before).sort((a,b)=>Math.hypot((a.position?.x??a.x)-sim.state.position.x,(a.position?.z??a.z)-sim.state.position.z)-Math.hypot((b.position?.x??b.x)-sim.state.position.x,(b.position?.z??b.z)-sim.state.position.z))[0];
 function run(){
  collect(available(null,10));
  if(!sim.state.attached.some(p=>p.type==='extinguisher')&&sim.state.attached.filter(p=>p.type==='fan').length<2){
   const extinguisher=available('extinguisher',-25);if(extinguisher)collect(extinguisher);else{while(sim.state.attached.filter(p=>p.type==='fan').length<2)collect(available('fan',-25));}
  }
  // Collect resources before crossing their sequential gate. A seeded layout
  // may place the power part past gate one, so approach the first mechanism.
  if(sim.state.checkpointIndex===0)drive(0,-5.6);
  drive(0,-30,{boost:true,radius:.8});assert.equal(sim.state.checkpointIndex,2);
  const hazard=sim.state.hazards[0],future=hazardPose(hazard,sim.state.time+3),hull=sim.state.hull,bounds=WORLD.laneBounds;
  const left=Math.max(-4,bounds.minX-hull.minX+.3),right=Math.min(4,bounds.maxX-hull.maxX-.3),lane=future.x>0?left:right;
  drive(lane,-30.1,{radius:.8});drive(lane,-38.2,{radius:.8});
  if(!sim.state.attached.some(p=>p.type==='fridge')){const fridge=available('fridge',-45);if(fridge)collect(fridge);else if(!sim.state.attached.some(p=>p.type==='umbrella'))collect(available('umbrella',-45));}
  drive(0,-43,{radius:1.2});drive(0,-55,{jump:true});assert.equal(sim.state.checkpointIndex,3);drive(0,-67,{jump:true});
  const s=sim.state;assert.equal(s.phase,'won');assert.equal(s.stats.gatesPassed,3);assert.ok(s.time<s.levelTimeLimit);assert.ok(s.stats.distance>85);assert.equal(events.filter(e=>e.type==='checkpoint').length,3);assert.equal(events.filter(e=>e.type==='won').length,1);
  for(const part of s.attached)assert.ok(part.contact?.parentId&&part.position&&part.rotation,'every attachment is a genuine contact weld');
  return {level:s.level,seed:s.seed,time:Number(s.time.toFixed(3)),timeLimit:s.levelTimeLimit,health:s.health,detaches:s.stats.detaches,maxLaneViolation,collisions:s.stats.collisions,hazardHits:s.stats.hazardHits,distance:Number(s.stats.distance.toFixed(3)),parts:s.attached.map(p=>p.type),welds:events.filter(e=>e.type==='attach').map(e=>({id:e.part.id,parent:e.part.contact.parentId,point:e.part.contact.point})),gateTimes:events.filter(e=>e.type==='checkpoint').map(e=>Number(e.time.toFixed(3))),score:s.totalScore,trace};
 }
 return {run};
}

test('input-only contact welding clears seeded rounds and advances to a fresh harder level',()=>{
 const sim=createSimulation({seed:14});sim.start();const firstLayout=JSON.stringify(sim.state.pickups.map(p=>[p.type,p.x,p.z,p.rotationY]));
 const first=controller(sim).run();assert.equal(first.level,1);assert.ok(typeof sim.nextLevel==='function');const previousScore=sim.state.totalScore;sim.nextLevel();assert.equal(sim.state.level,2);assert.equal(sim.state.phase,'playing');assert.notEqual(sim.state.seed,first.seed);assert.ok(sim.state.levelTimeLimit<first.timeLimit);assert.ok(sim.state.totalScore>=previousScore);assert.notEqual(JSON.stringify(sim.state.pickups.map(p=>[p.type,p.x,p.z,p.rotationY])),firstLayout);
 const second=controller(sim).run();assert.equal(second.level,2);assert.ok(second.score>first.score);console.log('SEEDED_INPUT_ONLY_EVIDENCE '+JSON.stringify({first,second}));
});
