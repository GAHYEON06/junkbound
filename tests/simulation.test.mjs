import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,terrainHeight,WORLD,hazardPose,gateRequirement} from '../src/simulation.js';
import {mountedWorldPose,pickupFloorOffset,setPickupPose,getAttachmentCandidate,PART_BOUNDS,transformDirection} from '../src/attachments.js';
const step=(sim,seconds,input={})=>{for(let i=0;i<Math.round(seconds*120)&&sim.state.phase==='playing';i++)sim.update(1/120,input);};
const clean=(seed=44)=>{const sim=createSimulation({seed});sim.start();sim.state.pickups=[];sim.update(1/120,{brake:true});return sim;};
let fixtureId=0;
function weld(sim,type,x,z,rotation={x:0,y:0,z:0}){const pose=mountedWorldPose(sim.state,{position:{x,y:0,z},rotation}),p={id:'fixture-'+(++fixtureId),type,rotation:pose.rotation,collected:false,open:false};setPickupPose(p,pose);p.position.y=terrainHeight(p.x,p.z)+pickupFloorOffset(p);setPickupPose(p,{position:p.position,rotation:p.rotation});sim.state.pickups.push(p);assert(getAttachmentCandidate(sim.state),'fixture must actually touch a compound hull');const result=sim.attachNearest();assert.equal(result.ok,true);assert.equal(result.part.type,type);return result.part;}

test('menu and pause freeze time; restart resets the run and seeded layouts reroll reproducibly',()=>{const s=createSimulation({seed:44});step(s,1,{forward:1});assert.equal(s.state.time,0);s.start();const layout=JSON.stringify(s.state.pickups);const seed=s.state.seed;step(s,1,{forward:1});s.pause();const t=s.state.time,z=s.state.position.z;step(s,1,{forward:1});assert.equal(s.state.time,t);assert.equal(s.state.position.z,z);s.resume();step(s,.1);assert(s.state.time>t);s.restart({preserveSeed:true});assert.equal(s.state.seed,seed);assert.equal(JSON.stringify(s.state.pickups),layout);s.restart();assert.notEqual(s.state.seed,seed);assert.equal(s.state.level,1);assert.equal(s.state.position.z,WORLD.start.z);const second=createSimulation({seed:44});second.start();second.restart({preserveSeed:true});second.restart();assert.equal(second.state.seed,s.state.seed);});
test('fan torque uses its actual welded lever arm and fridge mass slows acceleration',()=>{const a=clean(),b=clean();weld(a,'fan',-.85,0);weld(b,'fan',-.85,0);weld(b,'fridge',.9,0);step(a,1,{forward:1});step(b,1,{forward:1});assert(a.state.yaw>0);assert(a.state.yaw>b.state.yaw);assert(Math.hypot(a.state.velocity.x,a.state.velocity.z)>Math.hypot(b.state.velocity.x,b.state.velocity.z));assert(b.state.mass>a.state.mass);assert(b.state.centerOfMass.x>a.state.centerOfMass.x);});
test('fan orientation changes thrust instead of always pushing chassis-forward',()=>{const s=clean();weld(s,'fan',0,-.95,{x:0,y:Math.PI/2,z:0});step(s,.6);assert(s.state.velocity.x<-.05,'sideways-facing fan must produce sideways thrust');});
test('extinguisher pressure is finite and only recharges after releasing boost',()=>{const s=clean();weld(s,'extinguisher',0,-.9);step(s,1,{forward:1,boost:true});assert(s.state.energy<80);const pressure=s.state.energy;step(s,1,{brake:true});assert(s.state.energy>pressure);assert(s.state.energy<=100);});
test('jump fires once per key press and a real umbrella slows airborne descent',()=>{const a=clean(),b=clean();weld(b,'umbrella',.6,0);for(const s of [a,b]){s.state.position={x:0,y:8,z:15};s.state.velocity.y=-3;s.state.grounded=false;}step(a,.5,{jump:true});step(b,.5,{jump:true});assert(b.state.position.y>a.state.position.y);assert(b.state.gliding&&b.state.canopyOpen);const c=clean();step(c,3,{jump:true});assert.equal(c.drainEvents().filter(e=>e.type==='jump').length,1);});
test('an empty drive stops at the first physical mechanism; loaded copy acknowledges readiness',()=>{const s=clean();step(s,15,{forward:1});assert.equal(s.state.checkpointIndex,0);assert(s.state.position.z>=WORLD.gates[0].z-s.state.hull.minZ+.05);assert(s.state.gateStates[0].blocked);const t=clean();weld(t,'fridge',.9,0);assert(gateRequirement(t.state,0).ready);assert.match(t.state.objective.description,/loaded/i);});
test('fixed stepping is deterministic for the same explicit seed at 30 and 120 Hz',()=>{const a=createSimulation({seed:71}),b=createSimulation({seed:71});a.start();b.start();for(let i=0;i<300;i++)a.update(1/30,{forward:1,turn:.1});for(let i=0;i<1200;i++)b.update(1/120,{forward:1,turn:.1});for(const k of ['x','y','z'])assert(Math.abs(a.state.position[k]-b.state.position[k])<1e-8);assert(Math.abs(a.state.yaw-b.state.yaw)<1e-8);assert.equal(a.state.seed,b.state.seed);});
test('dashed lane boundaries contain the chassis and cancel outward speed without bounce damage',()=>{for(const sign of [-1,1]){const s=clean();s.state.yaw=sign*Math.PI/2;s.state.velocity.x=sign*11;const health=s.state.health;step(s,4,{forward:1,boost:true});assert(s.state.position.x+s.state.hull.minX>=WORLD.laneBounds.minX-1e-7);assert(s.state.position.x+s.state.hull.maxX<=WORLD.laneBounds.maxX+1e-7);assert.equal(s.state.health,health);assert(Math.abs(s.state.velocity.x)<1e-6);}});
test('rotating cargo and airborne boosts keep the full assembly inside both lane edges',()=>{const s=clean();weld(s,'fridge',.9,0);s.state.position.x=4.9;s.state.position.y=5;s.state.grounded=false;s.state.velocity.x=9;for(let i=0;i<480;i++){s.update(1/120,{forward:1,turn:.8,boost:true,jump:true});assert(s.state.position.x+s.state.hull.minX>=WORLD.laneBounds.minX-1e-7);assert(s.state.position.x+s.state.hull.maxX<=WORLD.laneBounds.maxX+1e-7);}assert(s.state.hull.maxX-s.state.hull.minX>1);});

test('the per-round moving crusher damages once per cooldown and repairs collect once',()=>{const s=clean();s.state.checkpointIndex=s.state.checkpoint=2;s.state.checkpoints[0].passed=s.state.checkpoints[1].passed=true;const h=s.state.hazards[0],pose=hazardPose(h,s.state.time),sign=Math.sign(pose.vx)||1;s.state.position={x:pose.x+sign*(h.w/2+.63),y:s.state.clearance,z:h.z};step(s,.025);assert.equal(s.state.stats.hazardHits,1);assert.equal(s.state.health,100-h.damage);const health=s.state.health;step(s,.1);assert.equal(s.state.health,health);const t=clean();weld(t,'fridge',.9,0);t.state.checkpoints[0].passed=true;t.state.checkpointIndex=t.state.checkpoint=1;const kit=t.state.repairs[0];t.state.position={x:kit.x,y:terrainHeight(kit.x,kit.z)+t.state.clearance,z:kit.z};t.state.health=50;step(t,.025);assert(kit.collected);assert.equal(t.state.health,72);step(t,.1);assert.equal(t.state.stats.repairsCollected,1);});
test('progression only advances a won round, changes seed, carries score and restarts current level',()=>{const s=createSimulation({seed:'campaign'});s.start({level:3,seed:14});const before=s.state.seed;assert.equal(s.nextLevel().ok,false);assert.equal(s.state.level,3);s.state.phase='won';s.state.stats.score=700;s.state.totalScore=s.state.campaignScore=700;s.nextLevel();assert.equal(s.state.level,4);assert.notEqual(s.state.seed,before);assert.equal(s.state.totalScore,700);assert.equal(s.state.campaignScore,700);assert(s.state.levelTimeLimit<180);const nextSeed=s.state.seed;s.restart();assert.equal(s.state.level,4);assert.notEqual(s.state.seed,nextSeed);assert.equal(s.state.totalScore,700);});
test('terrain stays finite and a stalled round resolves at its own time limit',()=>{assert.equal(terrainHeight(0,-21),1.8);assert.equal(terrainHeight(0,-46),3);assert.equal(terrainHeight(0,-46.01),0);const s=clean();step(s,s.state.levelTimeLimit+1);assert.equal(s.state.phase,'lost');assert.equal(s.state.timeRemaining,0);});

test('long heavy cargo rests above the ramp under its outer end after constraints',()=>{
 const sim=clean(),s=sim.state;s.position={x:0,y:.67,z:-14.8};
 s.attached=[{id:'long-fridge',type:'fridge',position:{x:0,y:0,z:-1.3},rotation:{x:-Math.PI/2,y:0,z:0}}];
 sim.update(1/120,{brake:true});
 // This fridge extends up the ascending ramp while the wheel is still on flat ground.
 const end={x:0,y:s.position.y-.435,z:s.position.z-2.435};
 assert(end.y>=terrainHeight(end.x,end.z)-.001,'the fridge underside must clear the higher ramp under its far end');
 assert(Number.isFinite(s.position.y));
});

test('eight-fridge stress load clears sampled terrain at 30 and 120 Hz after steering and lane clamps',()=>{
 for(const hz of [30,120])for(const z of [18,-14.8,-20.8,-28.8,-42.5,-46.05]){
  const sim=clean(),s=sim.state;s.position={x:5.9,y:terrainHeight(5.9,z)+.66,z};s.yaw=.35;
  s.attached=Array.from({length:8},(_,i)=>({id:'stress-fridge-'+i,type:'fridge',position:{x:(i%2?1:-1)*.9,y:-.15+Math.floor(i/2)*.45,z:-.9+(i%3)*.6},rotation:{x:(i%2?1:-1)*Math.PI/2,y:i*.15,z:0}}));
  for(let frame=0;frame<hz/2;frame++){
   sim.update(1/hz,{forward:1,turn:.6,brake:frame>hz/4});
   for(const part of s.attached){const pose=mountedWorldPose(s,part),b=PART_BOUNDS.fridge;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const pz of [b.min.z,b.max.z]){
     const d=transformDirection(pose.rotation,{x,y,z:pz}),p={x:pose.position.x+d.x,y:pose.position.y+d.y,z:pose.position.z+d.z};
     assert(p.y>=terrainHeight(p.x,p.z)-1e-6,'rendered cargo corner cannot penetrate local terrain');
    }
   }
  }
  assert.equal(s.mass,132);assert(s.position.x+s.hull.maxX<=WORLD.laneBounds.maxX+1e-6);
 }
});
