// Deterministic arcade physics for a small wheeled creature built from scrap.
// Rendering, audio and input devices are intentionally outside this module.
export const PARTS=Object.freeze({
  fan:Object.freeze({type:'fan',name:'Desk Fan',mass:2.4,color:'#7fb6ac',description:'Adds constant thrust. Mount it off-center and the whole contraption pulls to one side.'}),
  extinguisher:Object.freeze({type:'extinguisher',name:'Fire Extinguisher',mass:4,color:'#bb563e',description:'Hold BOOST to spend pressure on a powerful burst. Pressure recovers when you coast.'}),
  umbrella:Object.freeze({type:'umbrella',name:'Umbrella',mass:1.2,color:'#d7aa63',description:'Hold JUMP in the air to open the canopy and slow your fall.'}),
  fridge:Object.freeze({type:'fridge',name:'Mini Fridge',mass:15,color:'#afc1b5',description:'Heavy cargo. Slower to accelerate, but much harder for fans and wind to push around.'}),
});
export const WORLD=Object.freeze({
  bounds:Object.freeze({minX:-22,maxX:22,minZ:-79,maxZ:31}),
  obstacles:Object.freeze(Array.from({length:6},(_,i)=>Object.freeze({id:'container-'+(i+1),x:i%2?15:-15,z:18-i*16,y:0,w:5.2,d:9.5,h:3.1}))),
  start:Object.freeze({x:0,z:20}),
  gates:Object.freeze([
    Object.freeze({id:'gate-1',name:'THE SORTING LINE',x:0,z:-4,width:14,barrierWidth:42.6,mechanism:'cargo-pressure-plate',requirementLabel:'WELD ANY PART',hint:'The pressure plate needs extra cargo. Weld any loose part.'}),
    Object.freeze({id:'gate-2',name:'THE LOADING RAMP',x:0,z:-28,width:12,barrierWidth:42.6,mechanism:'jammed-pressure-shutter',requirementLabel:'BOOST OR TWO FANS',hint:'Jammed shutter: hold BOOST with an extinguisher, or weld two fans.'}),
    Object.freeze({id:'gate-3',name:'THE WIND TUNNEL',x:0,z:-52,width:14,barrierWidth:42.6,mechanism:'wind-counterweight-lift',requirementLabel:'UMBRELLA OR FRIDGE',hint:'Hold JUMP with an umbrella to catch the wind, or use a fridge as the counterweight.'}),
  ]),
  hazards:Object.freeze([Object.freeze({id:'crusher-1',type:'crusher',x:0,z:-34,y:0,w:3.2,d:2.4,h:4.2,amplitude:7.5,speed:.85,phase:.6,damage:14})]),
  repairs:Object.freeze([Object.freeze({id:'repair-1',x:-5,z:-18,value:22}),Object.freeze({id:'repair-2',x:5,z:-35,value:22}),Object.freeze({id:'repair-3',x:0,z:-60,value:22})]),
  exit:Object.freeze({x:0,z:-65,width:16}),
});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const CLEARANCE=.65,STEP=1/120,BASE_MASS=12;
export function hazardPose(hazard,time){const angle=finite(time)*hazard.speed+hazard.phase;return {...hazard,x:hazard.x+Math.sin(angle)*hazard.amplitude,vx:Math.cos(angle)*hazard.amplitude*hazard.speed,vz:0};}
export function gateRequirement(state,index,input={}){
  const gate=WORLD.gates[index];if(!gate)return {ready:true,label:'REACH THE EXIT',description:'All mechanisms cleared. Reach the open exit.'};
  const count=type=>state.attached.filter(p=>p.type===type).length;
  const ready=!!state.checkpoints?.[index]?.passed||(index===0?state.attached.length>0:index===1?(count('fan')>=2||count('extinguisher')>0&&!!input.boost&&!input.brake&&state.energy>.1):count('fridge')>0||count('umbrella')>0&&!!input.jump);
  const readyDescription=index===0?'Pressure plate loaded. Roll through the sorting line.':index===1?(count('fan')>=2?'Twin fans have enough thrust. Push through the loading shutter.':'Pressure engaged. Keep BOOST held until you clear the shutter.'):(count('fridge')>0?'Counterweight balanced. Carry the fridge through the lift.':'Canopy catching the wind. Keep JUMP held through the exit lift.');
  return {ready,label:gate.requirementLabel,description:ready?readyDescription:gate.hint};
}
export function terrainHeight(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return 0;
  let h=0;
  if(z<=-15&&z>=-21)h=(-z-15)/6*1.8;
  else if(z<-21&&z>=-23)h=1.8;
  else if(z<-23&&z>=-29)h=(29+z)/6*1.8;
  else if(z<=-39&&z>=-46)h=(-z-39)/7*3;
  return h*clamp((13-Math.abs(x))/2,0,1);
}
function initialPickups(){
  const list=[['fan',-1.6,18],['extinguisher',2,9],['umbrella',-2,-8],['fridge',2.5,-14],['fan',-4,-22],['fan',4,-24],['extinguisher',2,-37],['umbrella',-3,-38],['fridge',5,-43]];
  return list.map(([type,x,z],i)=>({id:'scrap-'+(i+1),type,x,y:terrainHeight(x,z)+.55,z,collected:false}));
}
export function createSimulation(){
  const state={};let events=[],accumulator=0,jumpHeld=false,boostHeld=false,boosting=false,gateHint=0,nextCollisionEvent=0,nextImpactDamage=0;
  const emit=(type,message,detail={})=>{events.push({type,message,time:state.time??0,...detail});if(events.length>128)events.shift();};
  function reset(phase){
    Object.assign(state,{
      position:{x:WORLD.start.x,y:terrainHeight(WORLD.start.x,WORLD.start.z)+CLEARANCE,z:WORLD.start.z},
      velocity:{x:0,y:0,z:0},yaw:0,roll:0,pitch:0,time:0,timeRemaining:180,health:100,energy:100,mass:BASE_MASS,
      attached:[],pickups:initialPickups(),repairs:WORLD.repairs.map(p=>({...p,y:terrainHeight(p.x,p.z)+.45,collected:false})),phase,grounded:true,gliding:false,canopyOpen:false,boosting:false,
      checkpoints:WORLD.gates.map(g=>({...g,passed:false})),checkpointIndex:0,checkpoint:0,
      gateStates:WORLD.gates.map(g=>({id:g.id,ready:false,passed:false,blocked:false})),objective:{title:WORLD.gates[0].name,description:WORLD.gates[0].hint,ready:false,gateIndex:0,blocked:false},
      stats:{distance:0,partsAttached:0,detaches:0,maxSpeed:0,airTime:0,boostTime:0,collisions:0,hazardHits:0,repairsCollected:0,gatesPassed:0,score:0},
    });
    events=[];accumulator=0;jumpHeld=false;boostHeld=false;boosting=false;gateHint=0;nextCollisionEvent=0;nextImpactDamage=0;
  }
  reset('menu');
  const counts=()=>{const c={fan:0,extinguisher:0,umbrella:0,fridge:0};for(const p of state.attached)c[p.type]++;return c;};
  const updateMass=()=>{state.mass=BASE_MASS+state.attached.reduce((sum,p)=>sum+PARTS[p.type].mass,0);};
  function refreshGateStates(input={}){
    for(let i=0;i<state.checkpoints.length;i++){const status=state.gateStates[i],requirement=gateRequirement(state,i,input);status.ready=requirement.ready;status.passed=state.checkpoints[i].passed;if(status.ready||i!==state.checkpointIndex)status.blocked=false;state.checkpoints[i].ready=status.ready;}
    const index=state.checkpointIndex,gate=state.checkpoints[index],requirement=gateRequirement(state,index,input);
    state.objective={title:gate?.name||'THE OPEN ROAD',description:requirement.description,ready:requirement.ready,gateIndex:index,blocked:state.gateStates[index]?.blocked||false};
  }
  function attachNearest(){
    if(state.phase!=='playing')return {ok:false,message:'Start your escape before attaching a part.'};
    if(state.attached.length>=8){const message='Your chassis is full. Drop a part to make room.';emit('notice',message);return {ok:false,message};}
    let nearest=null,distance=3.001;
    for(const p of state.pickups){if(p.collected)continue;const d=Math.hypot(p.x-state.position.x,p.z-state.position.z);if(d<distance&&Math.abs(p.y-state.position.y)<3){nearest=p;distance=d;}}
    if(!nearest){const message='No loose part in reach. Move closer to a glowing pickup.';emit('notice',message);return {ok:false,message};}
    const right=(nearest.x-state.position.x)*Math.cos(state.yaw)+(nearest.z-state.position.z)*Math.sin(state.yaw);
    const side=right<-.15?'left':right>.15?'right':(state.attached.filter(p=>p.side==='left').length<=state.attached.filter(p=>p.side==='right').length?'left':'right');
    const part={id:nearest.id,type:nearest.type,side};nearest.collected=true;state.attached.push(part);state.stats.partsAttached++;state.stats.score+=80;updateMass();refreshGateStates();
    const message=PARTS[part.type].name+' attached on the '+side+'.';emit('attach',message,{part:{...part},pickupId:nearest.id,mass:state.mass});return {ok:true,message,part:{...part}};
  }
  function detachLast(){
    if(state.phase!=='playing')return {ok:false,message:'You can drop cargo while escaping.'};
    const part=state.attached.pop();if(!part){const message='Nothing attached yet.';emit('notice',message);return {ok:false,message};}
    const pickup=state.pickups.find(p=>p.id===part.id),sign=part.side==='left'?-1:1;
    if(pickup){pickup.x=clamp(state.position.x+Math.cos(state.yaw)*sign*1.9,WORLD.bounds.minX+1,WORLD.bounds.maxX-1);pickup.z=clamp(state.position.z+Math.sin(state.yaw)*sign*1.9,WORLD.bounds.minZ+1,WORLD.bounds.maxZ-1);pickup.y=terrainHeight(pickup.x,pickup.z)+.55;pickup.collected=false;}
    state.stats.detaches++;updateMass();refreshGateStates();const message=PARTS[part.type].name+' dropped.';emit('detach',message,{part:{...part},pickup:pickup?{...pickup}:null,mass:state.mass});return {ok:true,message,part:{...part}};
  }
  function loseHealth(amount,reason){if(amount<=0)return;state.health=clamp(state.health-amount,0,100);emit('damage',reason,{amount,health:state.health});if(state.health<=0){state.phase='lost';state.boosting=false;emit('lost','Your contraption broke apart. Rebuild and try again.',{stats:{...state.stats}});}}
  function surfaceHeight(x,z,feet){let height=terrainHeight(x,z);for(const o of WORLD.obstacles)if(Math.abs(x-o.x)<=o.w/2&&Math.abs(z-o.z)<=o.d/2&&feet>=o.y+o.h-.15)height=Math.max(height,o.y+o.h);return height;}
  function recordCollision(impact,id,hazardDamage=0){
    if(impact>.8&&state.time>=nextCollisionEvent){state.stats.collisions++;nextCollisionEvent=state.time+.35;emit('collision',id==='yard-fence'?'You clipped the yard fence.':'Cargo collision!',{obstacleId:id,impact});}
    if(impact>(hazardDamage ? .8 : 4)&&state.time>=nextImpactDamage){nextImpactDamage=state.time+.65;if(hazardDamage)state.stats.hazardHits++;loseHealth(hazardDamage||Math.min(12,(impact-3)*2.3),hazardDamage?'The moving crusher caught your cargo.':id==='yard-fence'?'You clipped the yard fence.':'You hit a cargo container.');}
  }
  function collideContainers(oldX,oldZ){
    const radius=.65;
    for(const o of [...WORLD.obstacles,...WORLD.hazards.map(h=>hazardPose(h,state.time))]){
      if(state.position.y-CLEARANCE>=o.y+o.h-.05)continue;
      const minX=o.x-o.w/2-radius,maxX=o.x+o.w/2+radius,minZ=o.z-o.d/2-radius,maxZ=o.z+o.d/2+radius;
      const dx=state.position.x-oldX,dz=state.position.z-oldZ;
      let enter=0,leave=1,nx=0,nz=0,rejected=false;
      for(const [start,delta,min,max,axis]of [[oldX,dx,minX,maxX,'x'],[oldZ,dz,minZ,maxZ,'z']]){
        if(Math.abs(delta)<1e-10){if(start<min||start>max){rejected=true;break;}continue;}
        let near=(min-start)/delta,far=(max-start)/delta,normal=-1;if(near>far){[near,far]=[far,near];normal=1;}
        if(near>enter){enter=near;nx=axis==='x'?normal:0;nz=axis==='z'?normal:0;}leave=Math.min(leave,far);if(enter>leave){rejected=true;break;}
      }
      if(rejected||enter>1||leave<0)continue;
      if(nx===0&&nz===0){
        const p=state.position;if(p.x<minX||p.x>maxX||p.z<minZ||p.z>maxZ)continue;
        const faces=[{depth:p.x-minX,nx:-1,nz:0},{depth:maxX-p.x,nx:1,nz:0},{depth:p.z-minZ,nx:0,nz:-1},{depth:maxZ-p.z,nx:0,nz:1}].sort((a,b)=>a.depth-b.depth);nx=faces[0].nx;nz=faces[0].nz;
      }
      const wallVX=o.vx||0,wallVZ=o.vz||0,impact=Math.max(0,-((state.velocity.x-wallVX)*nx+(state.velocity.z-wallVZ)*nz));
      if(nx)state.position.x=nx<0?minX-.001:maxX+.001;if(nz)state.position.z=nz<0?minZ-.001:maxZ+.001;
      const inward=(state.velocity.x-wallVX)*nx+(state.velocity.z-wallVZ)*nz;if(inward<0){state.velocity.x-=nx*inward*1.16;state.velocity.z-=nz*inward*1.16;}
      recordCollision(impact,o.id,o.damage||0);
    }
  }
  function physics(dt,input){
    const c=counts(),mass=state.mass,oldX=state.position.x,oldY=state.position.y,oldZ=state.position.z;
    const forward=clamp(finite(input.forward),-1,1),turn=clamp(finite(input.turn),-1,1),brake=!!input.brake;
    const grounded=state.position.y<=surfaceHeight(oldX,oldZ,oldY-CLEARANCE)+CLEARANCE+.025&&state.velocity.y<=.15;
    state.grounded=grounded;
    const horizontalSpeed=Math.hypot(state.velocity.x,state.velocity.z),massResponse=Math.pow(BASE_MASS/mass,.65);
    const fanImbalance=state.attached.reduce((sum,p)=>sum+(p.type==='fan'?(p.side==='left'?1:-1):0),0);
    const steering=(grounded?1:.37)*(brake?.65:1)*massResponse;
    state.yaw+=(turn*1.75*clamp(horizontalSpeed/3,.8,1.25)*steering+fanImbalance*.135*massResponse*(brake?.15:1))*dt;
    state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw));
    const frontX=Math.sin(state.yaw),frontZ=-Math.cos(state.yaw),rightX=Math.cos(state.yaw),rightZ=Math.sin(state.yaw);
    const boost=!!input.boost&&c.extinguisher>0&&state.energy>.1&&!brake;
    if(boost&&!boosting)emit('boostStart','Pressure boost!');
    if(!boost&&boosting)emit('boostEnd',state.energy<1?'Pressure depleted. Coast to recharge.':'Boost released.');
    boosting=boost;state.boosting=boost;
    if(!!input.boost&&!boostHeld&&c.extinguisher===0)emit('notice','Attach a fire extinguisher to unlock pressure boost.');
    boostHeld=!!input.boost;
    if(boost){state.energy=Math.max(0,state.energy-26*dt);state.stats.boostTime+=dt;}else if(!input.boost||c.extinguisher===0||brake)state.energy=Math.min(100,state.energy+(c.extinguisher?10:4)*dt);
    let acceleration=forward*4.6*massResponse+(brake?0:c.fan*8/mass)+(boost?6.8*massResponse*(1+Math.min(2,c.extinguisher-1)*.15):0);
    if(!grounded)acceleration*=.32;
    state.velocity.x+=frontX*acceleration*dt;state.velocity.z+=frontZ*acceleration*dt;
    // Lateral tire grip leaves room for noticeable heavy cargo inertia.
    const lateral=state.velocity.x*rightX+state.velocity.z*rightZ,lateralDamping=1-Math.exp(-(grounded?5.5+c.fridge*.8:.16)*dt);
    state.velocity.x-=rightX*lateral*lateralDamping;state.velocity.z-=rightZ*lateral*lateralDamping;
    const drag=Math.exp(-(grounded?(brake?8.5:.84):.13)*dt);state.velocity.x*=drag;state.velocity.z*=drag;
    if(state.position.z<-46&&state.position.z>-59){const gust=(.8+Math.sin(state.time*1.7)*.35)*BASE_MASS/mass;state.velocity.x+=gust*dt;}
    const cap=boost?11.5:7.5+c.fan*.55,speed=Math.hypot(state.velocity.x,state.velocity.z);if(speed>cap){state.velocity.x*=cap/speed;state.velocity.z*=cap/speed;}
    if(!!input.jump&&!jumpHeld&&grounded){state.velocity.y=5.6*Math.pow(BASE_MASS/mass,.18);state.grounded=false;emit('jump','Hop!',{withUmbrella:c.umbrella>0});}
    jumpHeld=!!input.jump;
    const gliding=!!input.jump&&c.umbrella>0&&!state.grounded&&state.velocity.y<0;state.gliding=gliding;
    state.velocity.y-=(gliding?4.5:17.5)*dt;if(gliding)state.velocity.y=Math.max(state.velocity.y,-2.1/Math.min(1.5,1+(c.umbrella-1)*.2));
    state.position.x+=state.velocity.x*dt;state.position.z+=state.velocity.z*dt;state.position.y+=state.velocity.y*dt;
    const floor=surfaceHeight(state.position.x,state.position.z,Math.max(oldY,state.position.y)-CLEARANCE)+CLEARANCE;
    if(state.position.y<=floor){const impact=-state.velocity.y;state.position.y=floor;state.velocity.y=0;state.grounded=true;state.gliding=false;if(!grounded&&impact>3.5){emit('land','Back on the wheels.',{impact});if(impact>9)loseHealth((impact-9)*2.8/(1+c.fridge*.3),'Hard landing.');}}
    else state.grounded=false;
    if(!state.grounded)state.stats.airTime+=dt;
    collideContainers(oldX,oldZ);
    const b=WORLD.bounds,margin=.7;let bounced=false;
    if(state.position.x<b.minX+margin){state.position.x=b.minX+margin;state.velocity.x=Math.abs(state.velocity.x)*.22;bounced=true;}if(state.position.x>b.maxX-margin){state.position.x=b.maxX-margin;state.velocity.x=-Math.abs(state.velocity.x)*.22;bounced=true;}
    if(state.position.z>b.maxZ-margin){state.position.z=b.maxZ-margin;state.velocity.z=-Math.abs(state.velocity.z)*.22;bounced=true;}if(state.position.z<b.minZ+margin){state.position.z=b.minZ+margin;state.velocity.z=Math.abs(state.velocity.z)*.22;bounced=true;}
    if(bounced)recordCollision(horizontalSpeed,'yard-fence');
    for(const status of state.gateStates)status.blocked=false;
    refreshGateStates(input);
    const activeGate=state.checkpoints[state.checkpointIndex],gateState=state.gateStates[state.checkpointIndex];
    if(activeGate&&!gateState.ready&&state.position.z<activeGate.z+1.9&&Math.abs(state.position.x-activeGate.x)<activeGate.barrierWidth/2+.65)gateState.blocked=true;
    if(activeGate&&!gateState.ready&&state.position.z<activeGate.z+.7&&Math.abs(state.position.x-activeGate.x)<activeGate.barrierWidth/2+.65){
      state.position.z=activeGate.z+.702;state.velocity.z=Math.max(.15,Math.abs(state.velocity.z)*.06);gateState.blocked=true;
      if(state.time>=gateHint){gateHint=state.time+3.5;emit('notice',activeGate.hint,{gateId:activeGate.id,requirement:activeGate.requirementLabel});}
    }
    state.canopyOpen=c.umbrella>0&&!!input.jump&&!state.grounded;
    for(const repair of state.repairs)if(!repair.collected&&state.health<99.9&&Math.hypot(state.position.x-repair.x,state.position.z-repair.z)<1.2&&Math.abs(state.position.y-repair.y)<2){repair.collected=true;const restored=Math.min(repair.value,100-state.health);state.health=Math.min(100,state.health+repair.value);state.energy=Math.min(100,state.energy+30);state.stats.repairsCollected++;state.stats.score+=100;emit('repair','Field repair: +'+Math.round(restored)+' integrity and fresh pressure.',{repairId:repair.id,restored,health:state.health});}
    const targetRoll=clamp(-turn*horizontalSpeed*.032+fanImbalance*.065,-.38,.38)/(1+c.fridge*.35);state.roll+=(targetRoll-state.roll)*(1-Math.exp(-7*dt));
    const ahead=terrainHeight(state.position.x+frontX*.5,state.position.z+frontZ*.5),behind=terrainHeight(state.position.x-frontX*.5,state.position.z-frontZ*.5);state.pitch+=(clamp(Math.atan2(behind-ahead,1),-.5,.5)-state.pitch)*(1-Math.exp(-8*dt));
    state.stats.distance+=Math.hypot(state.position.x-oldX,state.position.z-oldZ);state.stats.maxSpeed=Math.max(state.stats.maxSpeed,Math.hypot(state.velocity.x,state.velocity.z));
    const gate=state.checkpoints[state.checkpointIndex];
    if(gate&&state.gateStates[state.checkpointIndex].ready&&state.position.z<=gate.z+.5&&Math.abs(state.position.x-gate.x)<=gate.width/2){gate.passed=true;state.checkpointIndex++;state.checkpoint=state.checkpointIndex;state.stats.gatesPassed++;state.stats.score+=300;state.energy=Math.min(100,state.energy+20);state.health=Math.min(100,state.health+8);emit('checkpoint',gate.name+' cleared.',{index:state.checkpointIndex,gate:{...gate},total:state.checkpoints.length});}
    else if(gate&&state.position.z<gate.z-4&&state.time>=gateHint){gateHint=state.time+7;emit('notice','Line up with the next green checkpoint.');}
    refreshGateStates(input);
    if(state.phase==='playing'&&state.checkpointIndex===state.checkpoints.length&&state.position.z<=WORLD.exit.z&&Math.abs(state.position.x-WORLD.exit.x)<WORLD.exit.width/2){state.phase='won';state.boosting=false;state.stats.score+=Math.round(1000+state.health*5+state.attached.length*150);emit('won','You made it out. Every ridiculous part came with you.',{stats:{...state.stats},time:state.time});}
  }
  return {
    state,
    start(){reset('playing');emit('start','Find loose parts. Build something that should not work. Escape.');return state;},
    restart(){reset('playing');emit('start','A fresh contraption. A fresh escape.');return state;},
    pause(){if(state.phase==='playing'){state.phase='paused';accumulator=0;emit('pause','Paused.');}},
    resume(){if(state.phase==='paused'){state.phase='playing';accumulator=0;emit('resume','Back to the escape.');}},
    update(dt,input={}){if(state.phase!=='playing')return state;accumulator+=clamp(finite(dt),0,.1);while(accumulator+1e-10>=STEP&&state.phase==='playing'){accumulator-=STEP;state.time+=STEP;state.timeRemaining=Math.max(0,180-state.time);physics(STEP,input);if(state.timeRemaining<=1e-8&&state.phase==='playing'){state.phase='lost';state.boosting=false;emit('lost','The yard closed for the night. Try a lighter, faster build.',{stats:{...state.stats}});}}return state;},
    attachNearest,detachLast,
    drainEvents(){const out=events;events=[];return out;},
  };
}
