// Cargo mountain controller: fixed stepping, true contact poses and real drop-offs.
import {PARTS} from './parts.js?v=0.7.3';
export {PARTS} from './parts.js?v=0.7.3';
import {MOUNTAIN,roadAt,mountainHeight,mountainGround,mountainSlope,onMountainRoad,mountainLayout,mountainWallBoundary} from './mountain-course.js?v=0.7.3';
import {getAttachmentCandidate,pickupPose,setPickupPose,pickupFloorOffset,mountedWorldPose,rigFootprint,rigVerticalBounds,resolveLooseContacts,transformDirection,partMassCenter,rigSupportHeight,rigColliders,localToWorld,PART_BOUNDS} from './attachments.js?v=0.7.3';
function looseSupport(p,position=p.position){
 const b=PART_BOUNDS[p.type];let floor=-120;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const d=transformDirection(p.rotation,{x,y,z}),wx=position.x+d.x,wz=position.z+d.z;if(onMountainRoad(wx,wz))floor=Math.max(floor,mountainHeight(wx,wz)-d.y+.025);}return floor;
}

// Sample fitted solids, not the empty space inside a large cargo bounding sphere.
// Box face grids and 16-sided curved solids share their authored contact poses.
export function mountainRigWallSamples(state){
 const points=[];
 for(const c of rigColliders(state)){
  const add=p=>{const m=c.matrix;points.push(localToWorld(state,{x:c.center.x+m[0]*p.x+m[1]*p.y+m[2]*p.z,y:c.center.y+m[3]*p.x+m[4]*p.y+m[5]*p.z,z:c.center.z+m[6]*p.x+m[7]*p.y+m[8]*p.z}));};
  if(c.kind==='box'){for(const x of [-c.half.x,0,c.half.x])for(const y of [-c.half.y,0,c.half.y])for(const z of [-c.half.z,0,c.half.z])add({x,y,z});}
  else if(c.kind==='cylinder'){const axes=['x','y','z'].filter(a=>a!==(c.axis||'y'));for(const h of [-c.halfHeight,0,c.halfHeight])for(let i=0;i<16;i++){const p={x:0,y:0,z:0};p[c.axis||'y']=h;p[axes[0]]=Math.cos(i*Math.PI/8)*c.radius;p[axes[1]]=Math.sin(i*Math.PI/8)*c.radius;add(p);}}
  else {for(let j=0;j<=4;j++)for(let i=0;i<16;i++){const t=j*Math.PI/4,a=i*Math.PI/8;add(c.kind==='dome'?{x:Math.cos(a)*c.radius*j/4,y:c.height*(1-(j/4)**2),z:Math.sin(a)*c.radius*j/4}:{x:Math.sin(t)*Math.cos(a)*c.radius,y:Math.cos(t)*c.radius,z:Math.sin(t)*Math.sin(a)*c.radius});}}
 }
 return points;
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),BASE_MASS=12,STEP=1/120;
export function createMountainSimulation(options={}){
 let seed=(options.seed??17)>>>0,round=0,events=[],accumulator=0,jumpHeld=false,lastWarning=-100,rockClock=0,hitCooldown=0,tipClock=0;
 const state={};const emit=(type,message,detail={})=>{events.push({type,message,...detail});if(events.length>100)events.shift();};
 function mass(){state.mass=BASE_MASS;const center={x:0,y:BASE_MASS*.3,z:0};for(const p of state.attached){const m=PARTS[p.type].mass,c=partMassCenter(p);state.mass+=m;for(const a of ['x','y','z'])center[a]+=c[a]*m;}for(const a of ['x','y','z'])center[a]/=state.mass;state.centerOfMass=center;state.salvageMass=state.mass-BASE_MASS;state.hull=rigFootprint(state);state.hullRadius=state.hull.radius;state.clearance=Math.max(.664,-rigVerticalBounds(state).minY+.012);}
 function floor(){return Math.max(mountainHeight(state.position.x,state.position.z)+state.clearance,rigSupportHeight(state,mountainGround));}
 function settle(){if(onMountainRoad(state.position.x,state.position.z,.12)){const f=floor();if(state.position.y<f){state.position.y=f;state.velocity.y=Math.max(0,state.velocity.y);state.grounded=state.velocity.y<.15;}}}
 function constrainWall(){
  const hull=state.hull,pos=state.position;let near=false;
  // Most driving is well inside the lane: avoid rebuilding collider samples.
  for(const dz of [hull.minZ,(hull.minZ+hull.maxZ)/2,hull.maxZ]){const r=roadAt(pos.z+dz);if(pos.x+hull.minX<r.x-r.halfWidth+.12){near=true;break;}}
  if(!near)return false;
  let penetration=0,normal={x:1,y:0,z:0};
  for(const point of mountainRigWallSamples(state)){
   // The inexpensive edge test avoids inverse-profile work for the open lane.
   const r=roadAt(point.z);if(point.x>=r.x-r.halfWidth)continue;
   const wall=mountainWallBoundary(point.y,point.z);
   if(wall.active&&wall.x-point.x>penetration){penetration=wall.x-point.x;normal=wall.normal;}
  }
  if(penetration<=0)return false;
  // At 120 Hz the maximum legal motion is <9 cm. Cap recovery of externally
  // embedded fixtures as well, rather than teleporting the rig across the road.
  state.position.x+=Math.min(penetration+.002,.20);
  const inward=state.velocity.x*normal.x+state.velocity.z*normal.z;
  if(inward<0){state.velocity.x-=inward*normal.x;state.velocity.z-=inward*normal.z;}
  if(hitCooldown<=0){state.stats.collisions++;hitCooldown=.6;emit('notice','Mountain wall: keep your cargo clear of the rock face.');}
  return true;
 }
 function reset(phase,level=1,chosenSeed=seed,carry=0){
  const layout=mountainLayout(level,chosenSeed);const start=MOUNTAIN.camps[0],r=roadAt(start.z);
  Object.assign(state,{phase,level,seed:chosenSeed,difficulty:layout.difficulty,targetCargoMass:Math.min(26,18+(level-1)*2),salvageMass:0,position:{x:r.x,y:r.height+.664,z:start.z},velocity:{x:0,y:0,z:0},yaw:0,roll:0,pitch:0,time:0,health:100,energy:100,attached:[],pickups:[],mass:12,centerOfMass:{x:0,y:.3,z:0},clearance:.664,hullRadius:.92,grounded:true,gliding:false,canopyOpen:false,boosting:false,wind:0,rocks:[],rockWarning:null,checkpointIndex:0,checkpointZ:start.z,checkpointName:start.name,falls:0,summitProgress:0,slope:0,balance:1,totalScore:carry,campaignScore:carry,objective:{title:'BUILD YOUR CLIMB',description:'Touch salvage and hold E to weld. Carry at least one part to the summit.'},stats:{distance:0,maxSpeed:0,partsAttached:0,detaches:0,collisions:0,hazardHits:0,airTime:0,boostTime:0,score:0}});
  state.pickups=layout.pickups.map(p=>{const result={...p,rotation:{x:0,y:p.rotationY,z:0},collected:false,open:false};setPickupPose(result,{position:{x:p.x,y:0,z:p.z},rotation:result.rotation});result.position.y=looseSupport(result);setPickupPose(result,pickupPose(result));return result;});mass();events=[];accumulator=0;jumpHeld=false;rockClock=0;hitCooldown=0;tipClock=0;lastWarning=-100;
 }
 reset('menu');
 function recover(reason){
  state.falls++;state.health=Math.max(0,state.health-18);const r=roadAt(state.checkpointZ);state.position={x:r.x,y:r.height+state.clearance,z:state.checkpointZ};state.velocity={x:0,y:0,z:0};state.yaw=0;state.roll=state.pitch=0;state.energy=Math.max(65,state.energy);state.grounded=true;state.gliding=state.canopyOpen=false;state.rocks=[];state.rockWarning=null;tipClock=0;settle();emit('damage',reason+' Recovered at '+state.checkpointName+'.');if(state.health<=0){state.phase='lost';emit('lost','The rig needs a rebuild. Try a lighter load.');}
 }
 function attachNearest(){
  if(state.phase!=='playing')return {ok:false};if(state.attached.length>=8){emit('notice','Rig full. Press Q to drop your last part.');return {ok:false};}
  const c=getAttachmentCandidate(state);if(!c){emit('notice','Touch a loose object with your rig, then hold E to weld.');return {ok:false};}
  const p=c.pickup,part={id:p.id,type:p.type,position:{...c.position},rotation:{...c.rotation},contact:{...c.contact,point:{...c.contact.point},normal:{...c.contact.normal}}};
  const parent=state.attached.find(p=>p.id===part.contact.parentId);if(parent?.type==='umbrella'&&!parent.canopyLocked){parent.canopyLocked=true;parent.lockedCanopyOpen=!!(state.canopyOpen||state.gliding||parent.open);}
  p.collected=true;state.attached.push(part);state.stats.partsAttached++;mass();settle();emit('attach',PARTS[part.type].name+' welded. Rig mass: '+state.mass.toFixed(1)+' kg.',{part,worldPoint:c.worldPoint});return {ok:true,part};
 }
 function detachLast(){if(state.phase!=='playing')return {ok:false};const part=state.attached.pop();if(!part)return {ok:false};let p=state.pickups.find(p=>p.id===part.id);if(!p){p={id:part.id,type:part.type};state.pickups.push(p);}setPickupPose(p,mountedWorldPose(state,part));Object.assign(p,{collected:false,dynamic:true,velocity:{x:0,y:0,z:0},ignoreUntil:state.time+.25,open:!!part.lockedCanopyOpen});const parent=state.attached.find(p=>p.id===part.contact?.parentId);if(parent?.type==='umbrella'&&!state.attached.some(p=>p.contact?.parentId===parent.id)){delete parent.canopyLocked;delete parent.lockedCanopyOpen;}state.stats.detaches++;mass();emit('detach','Cargo dropped. '+state.mass.toFixed(1)+' kg remaining.');return {ok:true,part,pickup:p};}
 function updateLoose(dt){for(const p of state.pickups)if(!p.collected&&p.dynamic){const pose=pickupPose(p);p.velocity.y-=17.5*dt;pose.position.y+=p.velocity.y*dt;if(onMountainRoad(pose.position.x,pose.position.z)){const floor=looseSupport(p,pose.position);if(pose.position.y<floor){pose.position.y=floor;p.velocity.y=0;p.dynamic=false;}}if(pose.position.y<-80){const r=roadAt(state.checkpointZ);pose.position={x:r.x+1.4,y:r.height+pickupFloorOffset(p),z:state.checkpointZ};p.dynamic=false;}setPickupPose(p,pose);}}
 function physics(dt,input){
  updateLoose(dt);mass();hitCooldown=Math.max(0,hitCooldown-dt);const c={fan:0,extinguisher:0,umbrella:0,fridge:0};for(const p of state.attached)if(p.type!=='umbrella'||!p.canopyLocked||p.lockedCanopyOpen)c[p.type]++;
  const forward=clamp(Number(input.forward)||0,-1,1),turn=clamp(Number(input.turn)||0,-1,1),brake=!!input.brake;
  const old={...state.position},road=roadAt(old.z),supported=onMountainRoad(old.x,old.z,.12),grounded=supported&&old.y<=floor()+.045&&state.velocity.y<=.2;state.grounded=grounded;
  const speed=Math.hypot(state.velocity.x,state.velocity.z),response=Math.pow(BASE_MASS/state.mass,.65),com=state.centerOfMass;
  const fan={x:0,y:0,z:0};let torque=0;for(const p of state.attached)if(p.type==='fan'){const d=transformDirection(p.rotation,{x:0,y:0,z:-1});for(const a of ['x','y','z'])fan[a]+=d[a];torque+=p.position.x*d.z-p.position.z*d.x;}
  const steering=(grounded?1:.3)*Math.pow(BASE_MASS/state.mass,.4)/(1+Math.max(0,com.y-.5)*.28);
  state.yaw+=(turn*1.75*clamp(speed/3,.7,1.2)*steering+clamp(torque,-2,2)*.15*response*(brake?.1:1))*dt;state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw));
  const fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw),rx=Math.cos(state.yaw),rz=Math.sin(state.yaw);
  state.boosting=!!input.boost&&c.extinguisher>0&&state.energy>.2&&!brake;
  if(state.boosting){state.energy=Math.max(0,state.energy-23*dt);state.stats.boostTime+=dt;}else state.energy=Math.min(100,state.energy+(brake?21:13)*dt);
  if(input.boost&&!c.extinguisher&&state.time-lastWarning>6){lastWarning=state.time;emit('notice','Weld an extinguisher to unlock pressure boost.');}
  let force=forward*7.8*response+(state.boosting?10.8*response:0);if(!grounded)force*=.23;
  const thrust=transformDirection({y:-state.yaw},fan),fanScale=(brake?0:14/state.mass)*(grounded?1:.6);
  state.velocity.x+=(fx*force+thrust.x*fanScale)*dt;state.velocity.z+=(fz*force+thrust.z*fanScale)*dt;
  const slope=mountainSlope(old.x,old.z);state.slope=slope;
  if(grounded&&!brake){state.velocity.z+=7.8*slope*dt;state.velocity.x-=Math.tan(road.bank)*8*dt;}
  const lateral=state.velocity.x*rx+state.velocity.z*rz,damping=1-Math.exp(-(grounded?Math.max(1.1,5.2-state.mass*.012+Math.min(2,c.fridge)*.5):.12)*dt);
  state.velocity.x-=rx*lateral*damping;state.velocity.z-=rz*lateral*damping;
  const drag=Math.exp(-(grounded?(brake?11:.65):.1)*dt);state.velocity.x*=drag;state.velocity.z*=drag;
  const upper=old.z<-45;state.wind=upper?Math.sin(state.time*.7)*(.7+.3*Math.sin(state.time*.19))*(1+state.difficulty*.6):0;
  if(!brake)state.velocity.x+=state.wind*(grounded?.28:2.3)*BASE_MASS/state.mass*(c.umbrella&&input.jump?1.8:1)*dt;
  if(input.jump&&!jumpHeld&&grounded){state.velocity.y=8.8*Math.pow(BASE_MASS/state.mass,.19);state.grounded=false;emit('jump','Hop!');}jumpHeld=!!input.jump;
  state.gliding=!!input.jump&&c.umbrella>0&&!state.grounded&&state.velocity.y<0;state.canopyOpen=!!input.jump&&c.umbrella>0&&!state.grounded;
  state.velocity.y-=(state.gliding?5.2:17.5)*dt;if(state.gliding)state.velocity.y=Math.max(state.velocity.y,-2.7);
  const travelSpeed=Math.hypot(state.velocity.x,state.velocity.z),speedLimit=(state.boosting?10.5:8.2)*clamp(response+.3,.55,1);if(travelSpeed>speedLimit){state.velocity.x*=speedLimit/travelSpeed;state.velocity.z*=speedLimit/travelSpeed;}
  state.position.x+=state.velocity.x*dt;state.position.z+=state.velocity.z*dt;state.position.y+=state.velocity.y*dt;
  constrainWall();
  if(onMountainRoad(state.position.x,state.position.z,.12)&&state.position.y<=floor()){
   const landingFloor=floor();
   if(grounded||old.y>=landingFloor-.06){const impact=-state.velocity.y;state.position.y=landingFloor;state.velocity.y=0;state.grounded=true;state.gliding=false;if(!grounded&&impact>4){emit('land','Cargo landed.',{impact});if(impact>10){state.health=Math.max(0,state.health-(impact-10)*2);emit('damage','Hard landing.');}}}
   else {state.grounded=false;if(state.velocity.y<=0){state.position.z=old.z;state.velocity.z=0;}}
  }else state.grounded=false;
  if(state.grounded){resolveLooseContacts(state);constrainWall();settle();}
  const tilt=road.bank+com.x*.31+state.wind*.035+(turn*speed*.024),high=Math.max(0,com.y-.45),stabilityLoss=Math.abs(tilt)*(1+high*.9)+Math.abs(com.z)*Math.abs(slope)*.18;
  state.balance=clamp(1-stabilityLoss/1.05,0,1);state.roll+=(clamp(road.bank-com.x*.31-state.wind*.035-turn*speed*.024,-.65,.65)-state.roll)*(1-Math.exp(-5*dt));state.pitch+=(clamp(Math.atan(slope)*Math.cos(state.yaw)+com.z*.1,-.8,.8)-state.pitch)*(1-Math.exp(-6*dt));
  const weightOffset=com.x*Math.cos(state.yaw)+com.z*Math.sin(state.yaw),edge=Math.abs(state.position.x+weightOffset*.45-roadAt(state.position.z).x);
  tipClock=state.grounded&&(state.balance<.12||edge>roadAt(state.position.z).halfWidth-.12)?tipClock+dt:Math.max(0,tipClock-dt*2);
  if(tipClock>.8){state.velocity.x+=(Math.sign(tilt)||1)*4*dt;state.health=Math.max(0,state.health-3*dt);if(tipClock>1.7)recover('Your load tipped the rig.');}
  for(let i=state.checkpointIndex+1;i<MOUNTAIN.camps.length;i++){const camp=MOUNTAIN.camps[i];if(state.position.z<=camp.z&&state.position.z>=camp.z-7&&state.grounded){state.checkpointIndex=i;state.checkpointZ=camp.z;state.checkpointName=camp.name;state.health=Math.min(100,state.health+14);state.energy=100;emit('checkpoint',camp.name+' secured. Rig repaired and pressure refilled.');}}
  rockClock+=dt;if(rockClock>9&&state.position.z<-45&&!state.rockWarning){rockClock=0;state.rockWarning={x:state.position.x,z:state.position.z-5,age:0};}
  if(state.rockWarning){state.rockWarning.age+=dt;if(state.rockWarning.age>1.5){const w=state.rockWarning;state.rocks.push({x:w.x,z:w.z,y:mountainHeight(w.x,w.z)+12,vy:-1,radius:.45});state.rockWarning=null;}}
  for(const rock of state.rocks){rock.vy-=14*dt;rock.y+=rock.vy*dt;rock.z+=dt*2;if(hitCooldown<=0&&Math.hypot(rock.x-state.position.x,rock.z-state.position.z)<state.hullRadius*.6+.45&&Math.abs(rock.y-state.position.y)<1.3){state.health=Math.max(0,state.health-12);state.velocity.x+=(rock.x<state.position.x?1:-1)*2.5;hitCooldown=1;state.stats.hazardHits++;rock.y=-999;emit('damage','Rockfall struck your cargo.');}}
  state.rocks=state.rocks.filter(r=>r.y>mountainHeight(r.x,r.z)-8);
  const current=roadAt(state.position.z);if(state.position.y<current.height-11||Math.abs(state.position.x-current.x)>18)recover('You slipped off the mountain.');
  state.summitProgress=clamp((MOUNTAIN.startZ-state.position.z)/(MOUNTAIN.startZ-MOUNTAIN.endZ),0,1);state.stats.distance+=Math.hypot(state.position.x-old.x,state.position.z-old.z);state.stats.maxSpeed=Math.max(state.stats.maxSpeed,speed);if(!state.grounded)state.stats.airTime+=dt;
  const nextGap=MOUNTAIN.gaps.find(g=>state.position.z>g.near&&state.position.z-g.near<13);
  state.objective=state.attached.length===0?{title:'WELD YOUR FIRST PART',description:'Touch salvage and hold E. Bring your own rig to the summit.'}:nextGap?{title:'BROKEN TRAIL AHEAD',description:'Build speed, press SPACE at the edge. Heavy cargo shortens your leap.'}:state.balance<.35?{title:'YOUR LOAD IS UNBALANCED',description:'Slow down. Press Q to drop the last part or rebuild at a shelter.'}:slope>.55?{title:'STEEP CLIMB',description:'Use SHIFT with an extinguisher. Heavy cargo may stall or roll backward.'}:{title:current.zone,description:'Reach the next shelter. Keep cargo balanced and watch the exposed edges.'};
  if(state.position.z<-172&&state.salvageMass<state.targetCargoMass)state.objective={title:'RECOVER MORE SALVAGE',description:'Deliver '+state.targetCargoMass+' kg of cargo. More salvage waits at the summit shelter.'};
  if(state.health<=0&&state.phase==='playing'){state.phase='lost';emit('lost','Your rig broke down. Rebuild for the ascent.');}
  if(state.phase==='playing'&&state.position.z<=MOUNTAIN.endZ&&state.grounded&&state.salvageMass>=state.targetCargoMass-.001){state.phase='won';state.stats.score=Math.max(0,7000+Math.round(state.health*10)+state.attached.length*250-Math.floor(state.time)*5-state.falls*200);state.totalScore+=state.stats.score;state.campaignScore=state.totalScore;emit('won','Summit reached. Every awkward part earned its place.');}
 }
 return {state,start(config={}){seed=(config.seed??seed)>>>0;round=0;reset('playing',config.level||1,seed);emit('start','Weld salvage. Balance the load. Reach the summit.');},restart(){round++;const n=(Math.imul(seed^round,1664525)+1013904223)>>>0;reset('playing',state.level,n,state.campaignScore-state.stats.score);emit('start','A fresh salvage layout. The mountain waits.');},nextLevel(){if(state.phase!=='won')return {ok:false};const carry=state.totalScore;seed=(Math.imul(seed,1664525)+1013904223)>>>0;reset('playing',state.level+1,seed,carry);emit('start','A new ascent. Stronger mountain wind.');return {ok:true};},pause(){if(state.phase==='playing'){state.phase='paused';accumulator=0;}},resume(){if(state.phase==='paused')state.phase='playing';},update(dt,input={}){if(state.phase!=='playing')return state;accumulator+=clamp(Number(dt)||0,0,.1);while(accumulator+1e-10>=STEP&&state.phase==='playing'){accumulator-=STEP;state.time+=STEP;physics(STEP,input);}return state;},attachNearest,detachLast,attachmentCandidate:()=>getAttachmentCandidate(state),drainEvents(){const e=events;events=[];return e;}};
}
