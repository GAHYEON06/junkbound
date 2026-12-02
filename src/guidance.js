// Player-facing advice derived from the same live state as the mechanisms.
export const PART_TIPS=Object.freeze({
 fan:'Constant thrust. Off-center mounts pull your steering.',
 extinguisher:'Hold SHIFT for pressure boost. Coast to refill.',
 umbrella:'Hold SPACE in the air to catch the wind.',
 fridge:'Heavy, stable cargo. Balances the wind lift.'
});
export function getGuidance(state,candidate){
 const index=state.checkpointIndex||0,gate=state.checkpoints?.[index];
 const targetId=candidate?.pickupId||candidate?.pickup?.id||candidate?.id;
 const contact=state.pickups.find(p=>p.id===targetId&&!p.collected);
 const nearest=state.pickups.filter(p=>!p.collected).map(p=>({p,d:Math.hypot((p.position?.x??p.x)-state.position.x,(p.position?.z??p.z)-state.position.z)})).filter(v=>v.d<10).sort((a,b)=>a.d-b.d)[0];
 const distance=Math.ceil(Math.hypot((gate?.x??0)-state.position.x,(gate?.z??-65)-state.position.z));
 const ready=!!state.objective?.ready;
 const base={distance,ready,stage:index,focusId:contact?.id||(!state.attached.length?nearest?.p.id:null)||null,key:'WASD',title:'Head for the marked gate',detail:'Stay inside the dashed lines. Carry your construction home.'};
 if(state.phase!=='playing')return {...base,visible:false};
 if(contact&&state.attached.length>=8)return {...base,visible:true,key:'Q',title:'Your rig is full',detail:'Drop the last attached part to make room.'};
 if(contact)return {...base,visible:true,key:'E',title:'Hold to weld at contact',detail:PART_TIPS[contact.type]||'Build onto your chassis or another part.'};
 if(!state.attached.length)return {...base,visible:true,title:nearest?'Touch a nearby salvage part':'Find your first salvage part',detail:'Drive into a loose object, then hold E. The weld follows the contact point.'};
 if(index===1&&!ready){
  if(state.attached.some(p=>p.type==='extinguisher'))return {...base,visible:true,key:'SHIFT',title:'Power the loading shutter',detail:'Hold boost as you drive through. Pressure refills while coasting.'};
  return {...base,visible:true,key:'E',title:'Build a power source',detail:'Weld an extinguisher or two fans before the loading shutter.'};
 }
 if(index===2&&!ready){
  const umbrella=state.attached.some(p=>p.type==='umbrella'&&(!p.canopyLocked||p.lockedCanopyOpen));
  return {...base,visible:true,key:umbrella?'SPACE':'E',title:umbrella?'Catch the wind':'Build for the wind lift',detail:umbrella?'Hold SPACE through the lift to open your canopy.':'Use an umbrella to glide, or a fridge as a counterweight.'};
 }
 return {...base,visible:true,title:index>=3?'Bring it home':ready?'Gate mechanism ready':'Reach the next mechanism',detail:index>=3?'The exit is open. Keep driving to extraction.':state.objective?.description||base.detail};
}
