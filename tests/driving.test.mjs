import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,hazardPose,WORLD} from '../src/simulation.js';

// This integration controller only reads state and supplies ordinary inputs.
// It never changes position, velocity, pickups, health, checkpoints or time.
// Attachments are acquired exclusively through the same proximity API as E.
test('input-only driving escapes all three sectors with real collected parts',()=>{
  const sim=createSimulation();sim.start();
  const events=[],trace=[];let canopyOpened=false,frames=0;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const tick=input=>{sim.update(1/60,input);events.push(...sim.drainEvents());canopyOpened ||= sim.state.canopyOpen;frames++;assert(frames<180*60,'the normal-input route exceeded the course timer');};
  function brake(seconds=.6){for(let i=0;i<Math.round(seconds*60)&&sim.state.phase==='playing';i++)tick({brake:true});}
  function drive(x,z,{radius=1.7,boost=false,jump=false,limit=40}={}){
    let previousYaw=sim.state.yaw;
    for(let frame=0;frame<limit*60&&sim.state.phase==='playing';frame++){
      const s=sim.state,dx=x-s.position.x,dz=z-s.position.z;
      if(Math.hypot(dx,dz)<radius){trace.push({x,z,time:Number(s.time.toFixed(3))});brake();return;}
      const desired=Math.atan2(dx,-dz),error=Math.atan2(Math.sin(desired-s.yaw),Math.cos(desired-s.yaw));
      const yawRate=Math.atan2(Math.sin(s.yaw-previousYaw),Math.cos(s.yaw-previousYaw))*60;previousYaw=s.yaw;
      const turn=clamp(error*2.8-yawRate*.4,-1,1),brakeTurn=Math.abs(error)>.65;
      tick({forward:brakeTurn?0:Math.abs(error)>.35?.65:1,turn,brake:brakeTurn,boost:boost&&Math.abs(error)<.4,jump});
    }
    assert.equal(sim.state.phase,'won',`could not reach ${x}, ${z} using normal steering`);
  }
  const fan=sim.attachNearest();assert.equal(fan.ok,true);assert.equal(fan.part.type,'fan');
  assert.match(sim.state.objective.description,/loaded/i,'ready objectives must acknowledge the loaded plate');
  drive(2,9,{radius:2});const extinguisher=sim.attachNearest();assert.equal(extinguisher.ok,true);assert.equal(extinguisher.part.type,'extinguisher');
  drive(0,-5.5);assert.equal(sim.state.checkpointIndex,1);
  drive(-2,-8,{radius:2});const umbrella=sim.attachNearest();assert.equal(umbrella.ok,true);assert.equal(umbrella.part.type,'umbrella');
  drive(0,-30,{boost:true});assert.equal(sim.state.checkpointIndex,2);
  // Choose the side opposite the crusher's projected sweep, then steer through
  // the real gap. The controller does not disable, move or teleport the hazard.
  const future=hazardPose(WORLD.hazards[0],sim.state.time+3),lane=future.x>0?-6:6;
  drive(lane,-30.2,{radius:1});drive(lane,-38,{radius:1});
  drive(0,-43,{radius:1.5});drive(0,-55,{jump:true});assert.equal(sim.state.checkpointIndex,3);
  drive(0,-67,{jump:true});
  const s=sim.state;
  assert.equal(s.phase,'won');assert(s.time<180);assert.equal(s.stats.gatesPassed,3);
  assert.deepEqual(s.attached.map(p=>p.type),['fan','extinguisher','umbrella']);
  assert.equal(s.stats.collisions,0);assert.equal(s.stats.hazardHits,0);assert.equal(s.health,100);
  assert(s.stats.boostTime>1);assert(s.stats.airTime>1);assert(canopyOpened,'the umbrella must actually deploy while airborne');
  assert.equal(events.filter(e=>e.type==='checkpoint').length,3);assert.equal(events.filter(e=>e.type==='won').length,1);
  assert(s.stats.distance>85,'the controller must physically traverse the yard');
  console.log('FULL_COURSE_INPUT_ONLY_EVIDENCE '+JSON.stringify({runTime:Number(s.time.toFixed(3)),integrity:s.health,collisions:s.stats.collisions,hazardHits:s.stats.hazardHits,distance:Number(s.stats.distance.toFixed(3)),boostTime:Number(s.stats.boostTime.toFixed(3)),airTime:Number(s.stats.airTime.toFixed(3)),canopyOpened,parts:s.attached.map(p=>p.type),gateTimes:events.filter(e=>e.type==='checkpoint').map(e=>Number(e.time.toFixed(3))),waypoints:trace}));
});
