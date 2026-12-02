// Fixed-step cliff climbing; independent of rendering and input devices.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const CLIFF={height:64,reach:2.55,catchRadius:1.65,width:11};
export function createCliff(seed=17,level=1){
 let n=seed>>>0;const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const holds=[],ledges=[{id:'base',x:0,y:0,width:7,checkpoint:true}];
 let lastX=0;for(let i=0;i<44;i++){
  const y=1.4+i*1.43;if(i===14||i===30)continue;const x=clamp(lastX+(random()-.5)*2.5,-4.1,4.1);lastX=x;
  holds.push({id:'hold-'+i,x,y,fragile:i>7&&i%7===4,broken:false});
  if(i>0&&i%8===0)ledges.push({id:'camp-'+i,x,y:y-.95,width:3.6,checkpoint:true});
  if(i%5===2)holds.push({id:'side-'+i,x:clamp(x+(random()>.5?2.1:-2.1),-5,5),y:y+.5,fragile:true,broken:false,bonus:true});
 }
 ledges.push({id:'summit',x:lastX,y:64,width:5,checkpoint:false});
 return {seed,level,holds,ledges,height:64};
}
export function createClimbSimulation({seed=17,level=1}={}){
 let course=createCliff(seed,level),events=[],accumulator=0,previousJump=false,transferClock=0,catchLock=0,rockClock=0;
 const state={phase:'menu',level,seed,course,position:{x:0,y:0},velocity:{x:0,y:0},grip:null,gripAge:0,stamina:100,grounded:true,time:0,falls:0,bestHeight:0,checkpoint:0,checkpointX:0,checkpointId:'base',wind:0,rocks:[],warning:null,score:0,crumble:0};
 const emit=(type,message)=>events.push({type,message});
 function restart(nextLevel=state.level){Object.assign(state,{phase:'playing',level:nextLevel,position:{x:0,y:0},velocity:{x:0,y:0},grip:null,gripAge:0,stamina:100,grounded:true,time:0,falls:0,bestHeight:0,checkpoint:0,checkpointX:0,checkpointId:'base',wind:0,rocks:[],warning:null,score:0,crumble:0});course=createCliff(seed,nextLevel);state.course=course;events=[];accumulator=0;previousJump=false;transferClock=0;catchLock=0;rockClock=0;emit('start','Hold E to grip. Use WASD to choose your next hold.');}
 function fall(reason='The cliff wins this time.'){
  state.falls++;state.position={x:state.checkpointX,y:state.checkpoint};state.velocity={x:0,y:0};state.grip=null;state.stamina=100;state.grounded=true;state.rocks=[];state.warning=null;catchLock=.4;
  for(const h of course.holds)if(h.y>state.checkpoint)h.broken=false;
  emit('fall',reason+' Back to your last camp.');
 }
 function candidates(){return course.holds.filter(h=>!h.broken&&h.id!==state.grip?.id&&Math.hypot(h.x-state.position.x,h.y-(state.position.y+.8))<=CLIFF.catchRadius);}
 function step(dt,input){
  state.time+=dt;transferClock-=dt;catchLock-=dt;const ix=clamp(Number(input.x)||0,-1,1),iy=clamp(Number(input.y)||0,-1,1),jump=!!input.jump&&!previousJump;previousJump=!!input.jump;
  const oldY=state.position.y;state.wind=state.position.y>23?Math.sin(state.time*.75)*(.5+.5*Math.sin(state.time*.23))*(state.level*.12+.8):0;
  if(state.grip&&(!input.grip||state.stamina<=0||state.grip.broken)){state.grip=null;catchLock=.12;}
  if(jump&&(state.grip||state.grounded)){
   state.grip=null;state.grounded=false;state.velocity.x=ix*5.4;state.velocity.y=7.6;state.stamina=Math.max(0,state.stamina-10);catchLock=.35;emit('jump','Reach for the next hold.');
  }
  if(input.grip&&!state.grip&&catchLock<=0&&state.stamina>2){
   const choices=candidates().sort((a,b)=>Math.hypot(a.x-state.position.x,a.y-state.position.y-.8)-Math.hypot(b.x-state.position.x,b.y-state.position.y-.8));
   if(choices.length){state.grip=choices[0];state.gripAge=0;state.velocity={x:0,y:0};transferClock=.2;emit('grip','');}
  }
  if(state.grip){
   state.gripAge+=dt;state.grounded=false;state.stamina=Math.max(0,state.stamina-dt*(3.3+Math.abs(state.wind)*2.5));
   const anchor=state.grip;
   if((ix||iy)&&transferClock<=0){
    const options=course.holds.filter(h=>!h.broken&&h.id!==anchor.id&&Math.hypot(h.x-anchor.x,h.y-anchor.y)<=CLIFF.reach&&((h.x-anchor.x)*ix+(h.y-anchor.y)*iy)>.35).sort((a,b)=>{
     const score=h=>((h.x-anchor.x)*ix+(h.y-anchor.y)*iy)/Math.hypot(h.x-anchor.x,h.y-anchor.y)-Math.hypot(h.x-anchor.x,h.y-anchor.y)*.07;
     return score(b)-score(a);
    });
    if(options.length){state.grip=options[0];state.gripAge=0;transferClock=.78;state.stamina=Math.max(0,state.stamina-2.1);emit('grip','');}
   }
   const target=state.grip;state.position.x+=(target.x-state.position.x)*(1-Math.exp(-11*dt));state.position.y+=(target.y-.85-state.position.y)*(1-Math.exp(-11*dt));state.velocity={x:0,y:0};
   state.crumble=target.fragile?Math.max(0,1-state.gripAge/1.35):1;
   if(target.fragile&&state.gripAge>1.35){target.broken=true;state.grip=null;catchLock=.18;emit('break','Loose rock! Find another hold.');}
  }else{
   if(!state.grounded){state.velocity.x+=(ix*4+state.wind*3)*dt;state.velocity.x*=Math.exp(-.6*dt);state.velocity.y-=12.5*dt;}
   else{state.velocity.x=ix*2.6;state.stamina=Math.min(100,state.stamina+33*dt);}
   state.position.x=clamp(state.position.x+state.velocity.x*dt,-CLIFF.width/2,CLIFF.width/2);state.position.y+=state.velocity.y*dt;
   let supported=false;
   for(const ledge of course.ledges){if(Math.abs(state.position.x-ledge.x)<=ledge.width/2-.18&&state.velocity.y<=0&&oldY>=ledge.y-.08&&state.position.y<=ledge.y+.06){
    if(state.velocity.y<-7){state.falls++;emit('fall','Hard landing. Rest your hands before trying again.');}state.position.y=ledge.y;state.velocity.y=0;supported=true;
    if(ledge.checkpoint&&ledge.y>state.checkpoint+.1){state.checkpoint=ledge.y;state.checkpointX=ledge.x;state.checkpointId=ledge.id;state.stamina=100;emit('camp','Camp secured. Grip restored.');}
    if(ledge.id==='summit'){state.phase='won';state.score=Math.max(0,5000+state.level*1000-Math.floor(state.time)*4-state.falls*150);emit('won','Above the storm.');}
   }}
   state.grounded=supported;
  }
  // Releasing a grip above a shelf is the deliberate rest action.
  state.bestHeight=Math.max(state.bestHeight,state.position.y);
  if(state.position.y<state.checkpoint-10||state.position.y<-4)fall();
  rockClock+=dt;
  if(rockClock>7&&state.position.y>9&&!state.grounded){rockClock=0;state.warning={x:state.position.x,age:0};}
  if(state.warning){state.warning.age+=dt;if(state.warning.age>1.4){state.rocks.push({x:state.warning.x,y:state.position.y+10,vy:-1});state.warning=null;}}
  for(const r of state.rocks){r.vy-=8*dt;r.y+=r.vy*dt;if(Math.abs(r.x-state.position.x)<.5&&Math.abs(r.y-state.position.y-.7)<.75){r.y=-999;state.stamina=Math.max(0,state.stamina-28);state.grip=null;state.velocity.x=state.wind>0?-2:2;state.velocity.y=-1;catchLock=.25;emit('hit','Rockfall! Catch another hold.');}}
  state.rocks=state.rocks.filter(r=>r.y>state.position.y-18);
 }
 return {state,start:()=>restart(),restart:()=>restart(),nextLevel(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;state.seed=seed;restart(state.level+1);},pause(){if(state.phase==='playing')state.phase='paused';},resume(){if(state.phase==='paused')state.phase='playing';},update(dt,input={}){if(state.phase!=='playing')return;accumulator+=clamp(dt,0,.1);while(accumulator>=1/120&&state.phase==='playing'){step(1/120,input);accumulator-=1/120;}},drainEvents(){const e=events;events=[];return e;},candidates};
}
