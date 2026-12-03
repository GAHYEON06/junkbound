import test from 'node:test';import assert from 'node:assert/strict';
import {createMountainSimulation,mountainRigWallSamples} from '../src/mountain-simulation.js';
import {MOUNTAIN,roadAt,mountainHeight,mountainGround,mountainLayout,mountainFlankHeight,mountainWallAt,mountainWallInfo,mountainWallBoundary,MOUNTAIN_FLANK_DISTANCES} from '../src/mountain-course.js';
import {mountedWorldPose,pickupPose,rigSupportHeight,PART_BOUNDS,transformDirection} from '../src/attachments.js';
const advance=(sim,n,input={})=>{for(let i=0;i<n;i++)sim.update(1/120,input);};
const fixture=(type,x=0,y=.4,z=0)=>({id:'fixture-'+type,type,position:{x,y,z},rotation:{x:0,y:0,z:0},contact:{parentId:'chassis',point:{x,y,z},normal:{x:1,y:0,z:0}}});
const fresh=()=>{const s=createMountainSimulation({seed:14});s.start();return s;};
const setRoad=(sim,z)=>{const r=roadAt(z);sim.state.position={x:r.x,y:r.height+sim.state.clearance,z};sim.state.velocity={x:0,y:0,z:0};sim.state.yaw=0;sim.state.grounded=true;};

test('starter extinguisher weld requires real contact and detaches at the exact mounted pose',()=>{
 const sim=fresh(),s=sim.state,p=s.pickups.find(p=>p.type==='extinguisher'&&p.z>10);assert.ok(p);const distant=sim.attachNearest();assert.equal(distant.ok,false);
 // Unit fixture brings two physical shapes together, without inventing a weld.
 s.position.x=.3;s.position.z=11.4;const candidate=sim.attachmentCandidate();assert.ok(candidate);const result=sim.attachNearest();assert.equal(result.ok,true);assert.equal(result.part.type,'extinguisher');assert.equal(result.part.contact.parentId,'chassis');assert.equal(s.mass,16);const mounted=mountedWorldPose(s,result.part),dropped=sim.detachLast();assert.equal(dropped.ok,true);const pose=pickupPose(dropped.pickup);assert.deepEqual(pose.position,mounted.position);assert.deepEqual(pose.rotation,mounted.rotation);assert.equal(s.mass,12);
});

test('heavy cargo climbs more slowly and has a lower jump than a light rig',()=>{
 const light=fresh(),heavy=fresh();for(const sim of [light,heavy])setRoad(sim,-45);heavy.state.attached=[fixture('fridge',0,.5,0)];advance(light,240,{forward:1});advance(heavy,240,{forward:1});assert.ok(light.state.position.z<heavy.state.position.z-.4);assert.equal(heavy.state.mass,27);
 const a=fresh(),b=fresh();b.state.attached=[fixture('fridge')];a.update(1/120,{jump:true});b.update(1/120,{jump:true});assert.ok(a.state.velocity.y>b.state.velocity.y+.5);
});

test('high off-center center of mass loses balance relative to a centered low load',()=>{
 const low=fresh(),high=fresh();low.state.attached=[fixture('fridge',0,.1,0)];high.state.attached=[fixture('fridge',1.6,2.5,0)];advance(low,1,{brake:true});advance(high,1,{brake:true});assert.ok(high.state.centerOfMass.x>low.state.centerOfMass.x);assert.ok(high.state.centerOfMass.y>low.state.centerOfMass.y+1);assert.ok(high.state.balance<low.state.balance-.2);
});

test('long low cargo is supported above ramp terrain without penetrating the floor',()=>{
 const sim=fresh();setRoad(sim,-45);sim.state.attached=[fixture('fridge',0,-.8,-1.5)];let supported=0;for(let i=0;i<400;i++){sim.update(1/120,i<120?{brake:true}:{forward:.8,boost:false});if(sim.state.grounded){supported++;assert.ok(sim.state.position.y+1e-7>=rigSupportHeight(sim.state,mountainGround));}}assert.ok(supported>100);
});

test('eight-fridge synthetic cargo stays above camp and steep-ramp surfaces',()=>{
 for(const z of [-40,-47.5,-122]){const sim=fresh();setRoad(sim,z);sim.state.attached=Array.from({length:8},(_,i)=>({...fixture('fridge',(i%2?1:-1)*.65,-.6+Math.floor(i/2)*.65,i%4<2?-.9:.9),id:'stack-fridge-'+i}));let supportSamples=0;for(let i=0;i<240;i++){sim.update(1/120,{brake:true});if(sim.state.grounded){supportSamples++;assert.ok(sim.state.position.y+1e-7>=rigSupportHeight(sim.state,mountainGround),'all cargo lower supports stay above actual terrain');}}assert.equal(sim.state.mass,132);assert.ok(supportSamples>200);assert.equal(sim.state.falls,0);}
});

test('leaving an exposed edge returns to the real last camp and costs integrity',()=>{
 const sim=fresh(),s=sim.state;s.checkpointIndex=1;s.checkpointZ=-40;s.checkpointName=MOUNTAIN.camps[1].name;s.position={x:roadAt(-45).x+10,y:mountainHeight(0,-45)+.664,z:-45};s.velocity={x:0,y:0,z:0};for(let i=0;i<240&&s.falls===0;i++)sim.update(1/120,{});assert.equal(s.falls,1);assert.equal(s.position.z,-40);assert.equal(s.health,82);assert.ok(sim.drainEvents().some(e=>e.type==='damage'));
});

test('rolling below the far gap ledge cannot magnetically land on its top',()=>{const sim=fresh(),gap=MOUNTAIN.gaps[0];setRoad(sim,gap.near+.25);sim.state.velocity.z=-8;advance(sim,120,{forward:0});assert.ok(sim.state.position.z>gap.far-.1||sim.state.falls>0);assert.ok(!sim.state.grounded||sim.state.position.z>gap.far);});

test('the summit rejects an underweight delivery and accepts the required salvage manifest',()=>{const sim=fresh(),s=sim.state;setRoad(sim,-188.1);s.attached=[fixture('extinguisher')];advance(sim,1,{brake:true});assert.equal(s.salvageMass,4);assert.equal(s.phase,'playing');assert.equal(s.objective.title,'RECOVER MORE SALVAGE');s.attached.push(fixture('fridge',0,.4,.8));advance(sim,1,{brake:true});assert.equal(s.salvageMass,19);assert.ok(s.salvageMass>=s.targetCargoMass);assert.equal(s.phase,'won');});

test('pause freezes the entire physics state and next level is locked until a real win',()=>{
 const sim=fresh();assert.deepEqual(sim.nextLevel(),{ok:false});advance(sim,30,{forward:1});sim.pause();const frozen=JSON.stringify(sim.state);advance(sim,120,{forward:1,jump:true,boost:true});assert.equal(JSON.stringify(sim.state),frozen);sim.resume();advance(sim,1,{});assert.ok(sim.state.time>0);
});

// This route controller only reads gameplay state and uses normal controls.
// No teleporting, fabricated cargo, clocks, checkpoints, health or velocity writes.
function climbNormally(seed=14,{jumpGaps=true}={}){
 const sim=createMountainSimulation({seed});sim.start();const s=sim.state,events=[];let previousYaw=s.yaw,jumps=0,attached=false,maxFloorError=0,charging=false;const trace=[];
 for(let i=0;i<120*240&&s.phase==='playing';i++){
  let input;
  if(!attached){const needed=s.attached.some(p=>p.type==='extinguisher')?'fridge':'extinguisher';const p=s.pickups.find(p=>p.type===needed&&p.z>8&&!p.collected);const dx=p.x-s.position.x,dz=p.z-s.position.z,desired=Math.atan2(dx,-dz),error=Math.atan2(Math.sin(desired-s.yaw),Math.cos(desired-s.yaw));input={forward:Math.abs(error)>.55?0:.35,turn:Math.max(-1,Math.min(1,error*3)),brake:Math.abs(error)>.55};if(sim.attachmentCandidate()?.pickup.id===p.id){assert.equal(sim.attachNearest().ok,true);attached=s.attached.some(p=>p.type==='fridge')&&s.attached.some(p=>p.type==='extinguisher');events.push(...sim.drainEvents());}}
  else{const speed=Math.hypot(s.velocity.x,s.velocity.z),look=roadAt(s.position.z-(3+Math.min(3,speed*.25)));if(s.position.z>2)look.x=1;const desired=Math.atan2(look.x-s.position.x,(3+Math.min(3,speed*.25))),error=Math.atan2(Math.sin(desired-s.yaw),Math.cos(desired-s.yaw)),yawRate=Math.atan2(Math.sin(s.yaw-previousYaw),Math.cos(s.yaw-previousYaw))*120;previousYaw=s.yaw;const slope=s.slope||0,gapAhead=MOUNTAIN.gaps.find(g=>s.position.z>g.near&&s.position.z-g.near<14),targetSpeed=gapAhead?9:roadAt(s.position.z).halfWidth<2.7?5:7,forward=Math.max(0,Math.min(1,(targetSpeed-speed)*.6+Math.max(0,slope)*.9));const gap=MOUNTAIN.gaps.find(g=>s.position.z>g.near&&s.position.z-g.near<.36);const jump=!!(jumpGaps&&gap&&s.grounded);if(jump){jumps++;trace.push({type:'jump',x:s.position.x,y:s.position.y,z:s.position.z,speed,energy:s.energy,grounded:s.grounded});}input={forward,turn:Math.max(-1,Math.min(1,error*3-yawRate*.35)),boost:!!gapAhead||slope>.32&&speed<7.2,jump,brake:Math.abs(error)>.7};if(s.energy<15&&s.grounded)charging=true;if(charging){if(s.energy>=85)charging=false;else input={brake:true,turn:input.turn}};}
  sim.update(1/120,input);{const ev=sim.drainEvents();events.push(...ev);for(const e of ev)if(e.type==='damage')trace.push({type:e.type,message:e.message,time:s.time,z:s.position.z});}if(s.grounded)maxFloorError=Math.max(maxFloorError,rigSupportHeight(s,mountainGround)-s.position.y);
 }
 return {sim,jumps,events,maxFloorError,trace};
}

test('normal input contact-welded wheeled rigs clear seeds 14, 71 and 2026 and unlock the next course',()=>{
 for(const seed of [14,71,2026]){const {sim,jumps,events,maxFloorError,trace}=climbNormally(seed),s=sim.state;assert.equal(s.phase,'won',JSON.stringify({z:s.position.z,x:s.position.x,y:s.position.y,time:s.time,falls:s.falls,health:s.health,trace}));assert.ok(s.salvageMass>=s.targetCargoMass);assert.ok(s.attached.some(p=>p.type==='fridge'));assert.ok(s.stats.boostTime>0);assert.equal(s.checkpointIndex,MOUNTAIN.camps.length-1);assert.ok(s.attached.length>0);assert.equal(s.attached[0].type,'extinguisher');assert.ok(s.attached[0].contact.parentId);assert.ok(jumps>=2);assert.ok(s.stats.distance>195);assert.ok(maxFloorError<1e-6);assert.ok(events.some(e=>e.type==='checkpoint'));const evidence={seed:s.seed,level:s.level,time:Number(s.time.toFixed(3)),health:s.health,falls:s.falls,cargoKg:s.salvageMass,targetKg:s.targetCargoMass,distance:Number(s.stats.distance.toFixed(3)),parts:s.attached.map(p=>p.type),jumps,maxFloorError,trace};const oldSeed=s.seed,score=s.totalScore;assert.equal(sim.nextLevel().ok,true);assert.equal(s.level,2);assert.notEqual(s.seed,oldSeed);assert.equal(s.totalScore,score);assert.equal(s.phase,'playing');console.log('MOUNTAIN_INPUT_ONLY_EVIDENCE '+JSON.stringify({...evidence,score}));}
});


test('ordinary uphill survey nodes keep a continuous nonzero grade instead of flattening',()=>{
 const epsilon=.001;
 for(let i=1;i<MOUNTAIN.points.length-1;i++){const previous=MOUNTAIN.points[i-1],point=MOUNTAIN.points[i],next=MOUNTAIN.points[i+1],z=point[0];
  const uphillBefore=(roadAt(z).height-roadAt(z+epsilon).height)/epsilon,uphillAfter=(roadAt(z-epsilon).height-roadAt(z).height)/epsilon;
  assert.ok(Math.abs(uphillBefore-uphillAfter)<.001,'grade discontinuity at '+z);
  if(previous[1]<point[1]&&point[1]<next[1])assert.ok(Math.min(uphillBefore,uphillAfter)>.08,'artificial flat landing at '+z);
 }
});
test('the natural road channels preserve control bounds with continuous bends and widths',()=>{
 for(let i=0;i<MOUNTAIN.points.length-1;i++){const a=MOUNTAIN.points[i],b=MOUNTAIN.points[i+1];for(let n=0;n<=30;n++){const z=a[0]+(b[0]-a[0])*n/30,r=roadAt(z);for(const [key,column]of [['height',1],['x',2],['halfWidth',3]])assert.ok(r[key]>=Math.min(a[column],b[column])-1e-8&&r[key]<=Math.max(a[column],b[column])+1e-8,key+' overshoot at '+z);}}
 let last=roadAt(16).height;for(let z=15.9;z>=-198;z-=.1){const h=roadAt(z).height;assert.ok(h>=last-1e-8);last=h;}
 const epsilon=.001;for(const point of MOUNTAIN.points.slice(1,-1))for(const key of ['x','halfWidth']){const z=point[0],before=(roadAt(z)[key]-roadAt(z+epsilon)[key])/epsilon,after=(roadAt(z-epsilon)[key]-roadAt(z)[key])/epsilon;assert.ok(Math.abs(before-after)<.002,key+' bend has a join at '+z);}
});
test('the narrower base and preserved shelters still support real starter and camp part footprints',()=>{
 assert.equal(roadAt(12).halfWidth,3.6);assert.equal(roadAt(-69).halfWidth,1.9);
 for(const camp of MOUNTAIN.camps.slice(1))assert.ok(roadAt(camp.z).halfWidth>=4.2-1e-8);
 for(let seed=0;seed<100;seed++)for(const p of mountainLayout(1,seed).pickups){const bounds=PART_BOUNDS[p.type];for(const x of [bounds.min.x,bounds.max.x])for(const z of [bounds.min.z,bounds.max.z]){const offset=transformDirection({y:p.rotationY},{x,y:0,z}),wx=p.x+offset.x,wz=p.z+offset.z,r=roadAt(wz);assert.ok(Math.abs(wx-r.x)<r.halfWidth,'pickup overhangs the supported trail: '+p.id);}}
});
test('bank joins are smooth and both authored jump voids remain unchanged',()=>{
 const epsilon=.001;for(const z of [-49,-76,-128,-151]){assert.ok(Math.abs(roadAt(z).bank)<1e-9);assert.ok(Math.abs((roadAt(z-epsilon).bank-roadAt(z+epsilon).bank)/(2*epsilon))<1e-4);}
 assert.deepEqual(MOUNTAIN.gaps,[{near:-99,far:-103.2},{near:-157,far:-160}]);
 for(const gap of MOUNTAIN.gaps){const z=(gap.near+gap.far)/2,r=roadAt(z);assert.equal(r.gap,true);assert.equal(mountainGround(r.x,z),-120);assert.equal(roadAt(gap.near).gap,false);assert.equal(roadAt(gap.far).gap,false);const rise=roadAt(gap.far).height-roadAt(gap.near).height;assert.ok(rise>0&&rise<.8,'landing lip became an unreachable uphill wall');}
});


test('shared shelf profile rises west, drops east and never fills road gaps',()=>{
 for(const z of [12,-40,-69,-101,-122,-158,-188]){
  const r=roadAt(z),left=r.x-r.halfWidth;
  assert.equal(mountainFlankHeight(-1,z,0),mountainHeight(left,z));
  for(let i=1;i<MOUNTAIN_FLANK_DISTANCES.length;i++){
   const a=MOUNTAIN_FLANK_DISTANCES[i-1],b=MOUNTAIN_FLANK_DISTANCES[i],m=(a+b)/2;
   assert.ok(mountainFlankHeight(-1,z,b)>mountainFlankHeight(-1,z,a));
   assert.ok(mountainFlankHeight(1,z,b)<mountainFlankHeight(1,z,a));
   assert.ok(Math.abs(mountainFlankHeight(-1,z,m)-(mountainFlankHeight(-1,z,a)+mountainFlankHeight(-1,z,b))/2)<1e-9);
  }
  const x=left-.7,y=mountainFlankHeight(-1,z,.7);
  assert.ok(mountainWallAt(x,y-.01,z));assert.ok(!mountainWallAt(x,y+.01,z));
  assert.ok(Math.abs(mountainWallBoundary(y,z).x-x)<1e-6);
  assert.ok(!mountainWallAt(r.x,r.height,z));
  if(r.gap)assert.equal(mountainGround(r.x,z),-120);
 }
});

test('left wall stops chassis and extended rotated cargo under coarse caller timesteps',()=>{
 for(const cargo of [false,true]){
  const sim=fresh(),s=sim.state;setRoad(sim,-40);s.pickups=[];
  if(cargo)s.attached=[{...fixture('fridge',-1.4,.55,.2),rotation:{x:0,y:.6,z:0}}];
  // Begin outside contact, then drive toward the physical uphill flank.
  s.yaw=-Math.PI/2;
  for(let i=0;i<60;i++)sim.update(.1,{forward:1,boost:true});
  assert.equal(s.falls,0);assert.ok(s.stats.collisions>0);
  for(const p of mountainRigWallSamples(s)){
   const w=mountainWallInfo(p.x,p.z);
   assert.ok(!w.active||p.y>=w.height-.035,'fitted cargo point penetrated shared cliff');
  }
  assert.ok(s.position.x>roadAt(s.position.z).x-roadAt(s.position.z).halfWidth);
 }
});

test('open downhill flank has no invisible collision wall',()=>{
 const sim=fresh(),s=sim.state;setRoad(sim,-40);s.pickups=[];
 s.position.x=roadAt(-40).x+roadAt(-40).halfWidth-.5;s.yaw=Math.PI/2;
 advance(sim,90,{forward:1});assert.ok(s.position.x>roadAt(s.position.z).x+roadAt(s.position.z).halfWidth);assert.equal(s.stats.collisions,0);
});
