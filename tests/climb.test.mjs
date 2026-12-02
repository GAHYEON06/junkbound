import test from 'node:test';
import assert from 'node:assert/strict';
import {createCliff,createClimbSimulation,CLIFF} from '../src/climb-simulation.js';
const advance=(sim,seconds,input={})=>{for(let i=0;i<seconds*120;i++)sim.update(1/120,input);};
test('cliff generation preserves reachable main holds, two compulsory gaps and five resting camps across 300 seeds',()=>{
 for(let seed=1;seed<=300;seed++){const c=createCliff(seed),main=c.holds.filter(h=>h.id.startsWith('hold-'));assert.equal(c.holds.some(h=>h.id==='hold-14'||h.id==='hold-30'),false);assert.equal(c.ledges.filter(l=>l.checkpoint&&l.y>0).length,5);let gaps=0;for(let i=1;i<main.length;i++){const d=Math.hypot(main[i].x-main[i-1].x,main[i].y-main[i-1].y);assert(d<3.2);if(d>CLIFF.reach)gaps++;}assert.equal(gaps,2);assert(main.every(h=>Math.abs(h.x)<=CLIFF.width/2));}
 assert.deepEqual(createCliff(44),createCliff(44));assert.notDeepEqual(createCliff(44).holds,createCliff(45).holds);
});
test('climbing needs the grip action, consumes strength, and releasing restores real gravity',()=>{const a=createClimbSimulation({seed:14});a.start();advance(a,1,{y:1});assert.equal(a.state.position.y,0);advance(a,1,{y:1,grip:true});assert(a.state.position.y>1);assert(a.state.stamina<100);const height=a.state.position.y;advance(a,.3,{});assert(a.state.position.y<height);assert.equal(a.state.grip,null);});
test('fragile holds break, empty grip strength releases, and a camp restores a falling climber',()=>{const sim=createClimbSimulation({seed:14});sim.start();const s=sim.state,h=s.course.holds.find(h=>h.fragile);s.position={x:h.x,y:h.y-.85};s.grip=h;advance(sim,1.5,{grip:true});assert(h.broken);s.stamina=0;sim.update(1/120,{grip:true});assert.equal(s.grip,null);s.checkpoint=11.89;s.checkpointX=1;s.position={x:1,y:0};sim.update(1/120,{});assert.equal(s.position.y,s.checkpoint);assert.equal(s.position.x,1);assert.equal(s.stamina,100);assert(s.falls>0);});
test('rockfall is warned before it spawns and a collision knocks the grip loose',()=>{const sim=createClimbSimulation({seed:14});sim.start();const s=sim.state,h=s.course.holds.find(h=>h.id==='hold-10');s.position={x:h.x,y:h.y-.85};s.grip=h;advance(sim,7.1,{grip:true});assert(s.warning);assert.equal(s.rocks.length,0);advance(sim,1.5,{grip:true});assert(s.rocks.length>0);s.rocks=[{x:s.position.x,y:s.position.y+.7,vy:0}];const before=s.stamina;sim.update(1/120,{grip:true});assert(s.stamina<before-20);assert.equal(s.grip,null);});
test('pause freezes state and fixed stepping agrees at 30 and 120 Hz',()=>{const a=createClimbSimulation({seed:14}),b=createClimbSimulation({seed:14});a.start();b.start();for(let i=0;i<120;i++)a.update(1/30,{grip:true,y:1});for(let i=0;i<480;i++)b.update(1/120,{grip:true,y:1});assert.deepEqual(a.state.position,b.state.position);a.pause();const frozen=JSON.stringify(a.state);advance(a,2,{grip:true,y:1});assert.equal(JSON.stringify(a.state),frozen);});
function climb(seed){
 const sim=createClimbSimulation({seed});sim.start();const s=sim.state;let rest=0,jumping=0,lastJump=-10,jumps=0,camps=new Set();
 for(let i=0;i<120*150&&s.phase==='playing';i++){
  let input={grip:true,y:1,x:0};const camp=s.course.ledges.find(l=>l.checkpoint&&l.y>s.checkpoint+.1&&Math.abs(l.x-s.position.x)<l.width/2-.2&&s.position.y>=l.y&&s.position.y-l.y<.5);
  if(camp||rest>0){input={};rest=camp?.5:Math.max(0,rest-1/120);}
  if(s.grip&&['hold-13','hold-29','hold-43'].includes(s.grip.id)&&s.time-lastJump>1.5&&Math.abs(s.position.y-(s.grip.y-.85))<.05){input={grip:true,y:1,jump:true};lastJump=s.time;jumping=1.3;jumps++;}
  if(jumping>0){jumping-=1/120;const id=s.position.y>57?'hold-43':s.position.y>35?'hold-31':'hold-15',h=s.course.holds.find(h=>h.id===id);input.x=Math.max(-1,Math.min(1,(h.x-s.position.x)*1.3));}
  sim.update(1/120,input);if(s.checkpoint)camps.add(s.checkpoint);
 }
 return {sim,jumps,camps};
}
test('normal-input ascents reach the summit through camps and leaps, then unlock a different expedition',()=>{
 const evidence=[];for(const seed of [14,71,2026]){const {sim,jumps,camps}=climb(seed),s=sim.state;assert.equal(s.phase,'won','seed '+seed+' must be completable');assert.equal(s.position.y,64);assert(jumps>=3);assert(camps.size>=4);evidence.push({seed,time:Number(s.time.toFixed(2)),falls:s.falls,jumps,camps:camps.size});const oldSeed=s.seed;sim.nextLevel();assert.equal(s.level,2);assert.notEqual(s.seed,oldSeed);assert.equal(s.phase,'playing');}
 console.log('CLIFF_INPUT_ONLY_EVIDENCE '+JSON.stringify(evidence));
});
