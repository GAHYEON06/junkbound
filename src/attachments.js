// Renderer-independent contact geometry. All points are model origins, not pickup
// centers. Convex compound hulls follow the authored parts; no side-slot mounts.
export const CONTACT_TOLERANCE=.18;
const v=(x=0,y=0,z=0)=>({x,y,z}),add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,s)=>v(a.x*s,a.y*s,a.z*s),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),len=a=>Math.hypot(a.x,a.y,a.z),unit=a=>mul(a,1/(len(a)||1));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const freezeBounds=(min,max)=>Object.freeze({min:Object.freeze(v(...min)),max:Object.freeze(v(...max))});
export const PART_BOUNDS=Object.freeze({
  fan:freezeBounds([-.384,-.0275,-.18],[.384,1.044,.2975]),
  extinguisher:freezeBounds([-.155,0,-.162],[.2724,.837,.305]),
  umbrella:freezeBounds([-.092,-.062,-.092],[.092,1.565,.092]),
  fridge:freezeBounds([-.35,-.105,-.435],[.35,1.135,.345]),
});
const b=(name,min,max)=>({kind:'box',name,center:v((min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2),half:v((max[0]-min[0])/2,(max[1]-min[1])/2,(max[2]-min[2])/2)});
const c=(name,center,radius,height,axis='y')=>({kind:'cylinder',name,center:v(...center),radius,halfHeight:height/2,axis});
const s=(name,center,radius)=>({kind:'sphere',name,center:v(...center),radius});
export const CHASSIS_COLLIDERS=Object.freeze([
  b('chassis-body',[-.45,.31,-.43],[.45,.69,.41]),
  b('helmet',[-.38,.75,-.49],[.4,1.21,.2]),
  c('drive-wheel',[0,0,0],.654,.56,'x'),
]);
function canopyIsOpen(part,state){return part.canopyLocked?!!part.lockedCanopyOpen:!!(part.open||state.canopyOpen||state.gliding);}
export function partColliders(type,{open=false}={}){
  if(type==='fan')return [b('pedestal',[-.24,-.0275,-.18],[.24,.0775,.18]),b('stand',[-.06,.095,-.02],[.06,.53,.10]),c('fan-cage',[0,.66,-.015],.384,.23,'z'),c('motor',[0,.66,.155],.15,.285,'z'),s('hub',[0,.66,-.125],.055)];
  if(type==='extinguisher')return [c('bottle',[0,.3425,0],.155,.685),b('valve',[-.105,.685,-.105],[.185,.837,.05]),c('nozzle',[.20,.27,.20],.052,.21,'z')];
  if(type==='umbrella')return [c('shaft',[0,.687,0],.025,1.50),open?{kind:'dome',name:'open-canopy',center:v(0,1.12,0),radius:.912,height:.411}:c('closed-canopy',[0,1.1075,0],.092,.915)];
  if(type==='fridge')return [b('fridge-body',[-.35,-.105,-.435],[.35,1.135,.345])];
  return [];
}
export function rotationMatrix(rotation={}){
  const x=rotation.x||0,y=rotation.y||0,z=rotation.z||0,a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
  return [c*e,-c*f,d,a*f+b*d*e,a*e-b*d*f,-b*c,b*f-a*d*e,b*e+a*d*f,a*c];
}
const rotate=(m,p)=>v(m[0]*p.x+m[1]*p.y+m[2]*p.z,m[3]*p.x+m[4]*p.y+m[5]*p.z,m[6]*p.x+m[7]*p.y+m[8]*p.z);
const inverseRotate=(m,p)=>v(m[0]*p.x+m[3]*p.y+m[6]*p.z,m[1]*p.x+m[4]*p.y+m[7]*p.z,m[2]*p.x+m[5]*p.y+m[8]*p.z);
function multiply(a,b){const out=[];for(let row=0;row<3;row++)for(let col=0;col<3;col++)out[row*3+col]=a[row*3]*b[col]+a[row*3+1]*b[3+col]+a[row*3+2]*b[6+col];return out;}
function matrixRotation(m){const y=Math.asin(clamp(m[2],-1,1));return Math.abs(m[2])<.9999999?v(Math.atan2(-m[5],m[8]),y,Math.atan2(-m[1],m[0])):v(Math.atan2(m[7],m[4]),y,0);}
export function localToWorld(state,point){return add(state.position,rotate(rotationMatrix({y:-(state.yaw||0)}),point));}
export function worldToLocal(state,point){return rotate(rotationMatrix({y:state.yaw||0}),sub(point,state.position));}
export function mountedWorldPose(state,part){const root=rotationMatrix({y:-(state.yaw||0)});return {position:localToWorld(state,part.position),rotation:matrixRotation(multiply(root,rotationMatrix(part.rotation)))};}
export function pickupPose(p){return {position:p.position?{...p.position}:v(p.x,p.y,p.z),rotation:p.rotation?{...p.rotation}:v(0,p.rotationY||0,0)};}
export function setPickupPose(p,pose){p.position={...pose.position};p.rotation={...pose.rotation};p.x=p.position.x;p.y=p.position.y;p.z=p.position.z;p.rotationY=p.rotation.y;}
export function pickupFloorOffset(p){const bounds=PART_BOUNDS[p.type],matrix=rotationMatrix(pickupPose(p).rotation);let min=Infinity;for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])min=Math.min(min,rotate(matrix,v(x,y,z)).y);return -min+.025;}
function shape(primitive,pose,owner){const matrix=rotationMatrix(pose.rotation);return {...primitive,matrix,center:add(pose.position,rotate(matrix,primitive.center)),owner};}
export function rigColliders(state){const out=CHASSIS_COLLIDERS.map(p=>shape(p,{position:v(),rotation:v()},'chassis'));for(const part of state.attached||[])if(part.position)for(const primitive of partColliders(part.type,{open:canopyIsOpen(part,state)}))out.push(shape(primitive,part,part.id));return out;}
function support(o,dir){const d=inverseRotate(o.matrix,dir);let p;
  if(o.kind==='box')p=v(d.x>=0?o.half.x:-o.half.x,d.y>=0?o.half.y:-o.half.y,d.z>=0?o.half.z:-o.half.z);
  else if(o.kind==='sphere')p=mul(unit(d),o.radius);
  else if(o.kind==='dome'){const radial=Math.hypot(d.x,d.z),radius=d.y>1e-10?clamp(radial*o.radius*o.radius/(2*o.height*d.y),0,o.radius):o.radius;p=v(radial?d.x/radial*radius:0,o.height*(1-radius*radius/(o.radius*o.radius)),radial?d.z/radial*radius:0);}
  else{const axis=o.axis||'y',radial=v(d.x,d.y,d.z);radial[axis]=0;p=mul(unit(radial),o.radius);p[axis]=d[axis]>=0?o.halfHeight:-o.halfHeight;}
  return add(o.center,rotate(o.matrix,p));
}
function bounds(o){const min=v(),max=v();for(const axis of ['x','y','z']){const d=v();d[axis]=1;max[axis]=support(o,d)[axis];min[axis]=support(o,mul(d,-1))[axis];}return {min,max};}
function boundsGap(a,b){let sq=0;for(const axis of ['x','y','z']){const gap=Math.max(0,a.min[axis]-b.max[axis],b.min[axis]-a.max[axis]);sq+=gap*gap;}return Math.sqrt(sq);}
function solve(matrix,rhs){const n=rhs.length,a=matrix.map((row,i)=>[...row,rhs[i]]);for(let col=0;col<n;col++){let pivot=col;for(let row=col+1;row<n;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;if(Math.abs(a[pivot][col])<1e-12)return null;[a[pivot],a[col]]=[a[col],a[pivot]];const scale=a[col][col];for(let k=col;k<=n;k++)a[col][k]/=scale;for(let row=0;row<n;row++)if(row!==col){const f=a[row][col];for(let k=col;k<=n;k++)a[row][k]-=f*a[col][k];}}return a.map(row=>row[n]);}
function closestSimplex(simplex){let best=null;for(let mask=1;mask<(1<<simplex.length);mask++){const points=simplex.filter((_,i)=>mask&(1<<i));if(points.length>4)continue;let weights;if(points.length===1)weights=[1];else{const a=points[0].p,edges=points.slice(1).map(p=>sub(p.p,a)),solution=solve(edges.map(e=>edges.map(f=>dot(e,f))),edges.map(e=>-dot(e,a)));if(!solution)continue;weights=[1-solution.reduce((sum,x)=>sum+x,0),...solution];if(weights.some(w=>w< -1e-7))continue;}
    let p=v(),a=v(),b=v();points.forEach((point,i)=>{p=add(p,mul(point.p,weights[i]));a=add(a,mul(point.a,weights[i]));b=add(b,mul(point.b,weights[i]));});const distance=dot(p,p);if(!best||distance<best.squared){best={p,a,b,squared:distance,simplex:points.filter((_,i)=>weights[i]>1e-8)};}}
  return best;
}
export function convexDistance(a,b){const vertex=d=>{const pa=support(a,d),pb=support(b,mul(d,-1));return {p:sub(pa,pb),a:pa,b:pb};};let direction=sub(b.center,a.center);if(len(direction)<1e-8)direction=v(1,0,0);let result=closestSimplex([vertex(direction)]);
  for(let i=0;i<28;i++){if(result.squared<1e-12)return {...result,distance:0,overlap:true};direction=mul(result.p,-1);const next=vertex(direction),improvement=result.squared-dot(result.p,next.p);if(improvement<1e-9*Math.max(1,result.squared)||result.simplex.some(p=>len(sub(p.p,next.p))<1e-8))break;const updated=closestSimplex([...result.simplex,next]);if(!updated)break;result=updated;}
  const distance=Math.sqrt(Math.max(0,result.squared));return {...result,distance,overlap:distance<1e-6,normal:distance>1e-8?mul(sub(result.b,result.a),1/distance):v(1,0,0)};
}
function penetration(a,b){const axes=[v(1,0,0),v(0,1,0),v(0,0,1)],aa=[v(a.matrix[0],a.matrix[3],a.matrix[6]),v(a.matrix[1],a.matrix[4],a.matrix[7]),v(a.matrix[2],a.matrix[5],a.matrix[8])],bb=[v(b.matrix[0],b.matrix[3],b.matrix[6]),v(b.matrix[1],b.matrix[4],b.matrix[7]),v(b.matrix[2],b.matrix[5],b.matrix[8])];axes.push(...aa,...bb,sub(b.center,a.center));for(const x of aa)for(const y of bb)axes.push(cross(x,y));let best={depth:Infinity,normal:v(1,0,0)};for(let axis of axes){if(len(axis)<1e-8)continue;axis=unit(axis);if(dot(sub(b.center,a.center),axis)<0)axis=mul(axis,-1);const depth=dot(support(a,axis),axis)-dot(support(b,mul(axis,-1)),axis);if(depth<best.depth)best={depth,normal:axis};}return best;}
function localPickup(state,p){const pose=pickupPose(p),rootInverse=rotationMatrix({y:state.yaw||0});return {position:worldToLocal(state,pose.position),rotation:matrixRotation(multiply(rootInverse,rotationMatrix(pose.rotation)))};}
function looseShapes(p,pose){return partColliders(p.type,{open:!!p.open}).map(primitive=>shape(primitive,pose,p.id));}
export function rigFootprint(state){const matrix=rotationMatrix({y:-(state.yaw||0)});let minX=-.65,maxX=.65,minZ=-.65,maxZ=.65;for(const o of rigColliders(state)){for(const [axis,dir]of [['x',v(1,0,0)],['z',v(0,0,1)]]){const localDir=inverseRotate(matrix,dir),positive=rotate(matrix,support(o,localDir)),negative=rotate(matrix,support(o,mul(localDir,-1)));if(axis==='x'){maxX=Math.max(maxX,positive.x);minX=Math.min(minX,negative.x);}else{maxZ=Math.max(maxZ,positive.z);minZ=Math.min(minZ,negative.z);}}}return {minX,maxX,minZ,maxZ,radius:Math.max(Math.hypot(minX,minZ),Math.hypot(maxX,maxZ))};}
export function getAttachmentCandidate(state){if(state.phase!=='playing'||(state.attached?.length||0)>=8)return null;const rig=rigColliders(state),rb=rig.map(bounds),options=[];
  for(const pickup of state.pickups||[]){if(pickup.collected)continue;const pose=localPickup(state,pickup),loose=looseShapes(pickup,pose);for(const moving of loose){const mb=bounds(moving);for(let i=0;i<rig.length;i++){if(boundsGap(rb[i],mb)>CONTACT_TOLERANCE+.001)continue;const parent=rig[i],distance=convexDistance(parent,moving);let normal=distance.normal,gap=distance.distance,correction;
        if(distance.overlap){const p=penetration(parent,moving);if(p.depth<-.001||p.depth>CONTACT_TOLERANCE)continue;normal=p.normal;gap=-Math.max(0,p.depth);correction=mul(normal,Math.max(0,p.depth)+.004);}else{if(gap>CONTACT_TOLERANCE)continue;correction=mul(normal,.004-gap);}
        if(len(correction)>CONTACT_TOLERANCE+1e-8)continue;const snapped={position:add(pose.position,correction),rotation:pose.rotation},snappedShapes=looseShapes(pickup,snapped);let invalid=false;for(const candidateShape of snappedShapes){const cb=bounds(candidateShape);for(let n=0;n<rig.length;n++){if(boundsGap(cb,rb[n])>.001)continue;const check=convexDistance(rig[n],candidateShape);if(check.overlap&&penetration(rig[n],candidateShape).depth>.002){invalid=true;break;}}if(invalid)break;}if(invalid)continue;
        const weld=convexDistance(parent,snappedShapes[loose.indexOf(moving)]);normal=weld.normal||normal;const point=weld.a,contact={parentId:parent.owner,point:add(point,mul(normal,.002)),normal:{...normal},feature:parent.name},worldPoint=localToWorld(state,contact.point),worldNormal=rotate(rotationMatrix({y:-(state.yaw||0)}),normal);
        options.push({pickupId:pickup.id,id:pickup.id,type:pickup.type,pickup,gap,distance:Math.max(0,gap),position:snapped.position,rotation:snapped.rotation,contact,worldPoint,worldNormal,snapDistance:len(correction)});
      }}}
  options.sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap)||a.snapDistance-b.snapDistance||a.pickupId.localeCompare(b.pickupId));return options[0]||null;
}
// Loose props behave as solid contact objects. The chassis stops at the touched
// volume instead of driving through it while the player presses the weld key.
export function resolveLooseContacts(state){let touched=false;for(let iteration=0;iteration<3;iteration++){let collision=null;const rig=rigColliders(state),rb=rig.map(bounds);for(const pickup of state.pickups||[]){if(pickup.collected||pickup.ignoreUntil>state.time)continue;const pose=localPickup(state,pickup);for(const moving of looseShapes(pickup,pose)){const mb=bounds(moving);for(let i=0;i<rig.length;i++){if(boundsGap(rb[i],mb)>.001)continue;const distance=convexDistance(rig[i],moving);if(!distance.overlap)continue;const p=penetration(rig[i],moving);if(p.depth>.001&&p.depth<1.5&&(!collision||p.depth<collision.depth))collision=p;}}}if(!collision)break;const worldNormal=rotate(rotationMatrix({y:-(state.yaw||0)}),collision.normal);state.position=sub(state.position,mul(worldNormal,collision.depth+.004));const toward=dot(state.velocity,worldNormal);if(toward>0)state.velocity=sub(state.velocity,mul(worldNormal,toward));if(worldNormal.y<-.6)state.grounded=true;touched=true;}return touched;}
export function rigVerticalBounds(state){let minY=-.654,maxY=1.21;for(const o of rigColliders(state)){const bb=bounds(o);minY=Math.min(minY,bb.min.y);maxY=Math.max(maxY,bb.max.y);}return {minY,maxY};}
export function transformDirection(rotation,direction){return rotate(rotationMatrix(rotation),direction);}
export function partMassCenter(part){const b=PART_BOUNDS[part.type],center=v((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2);return add(part.position,rotate(rotationMatrix(part.rotation),center));}

// Support every fitted collider, including cargo over a ramp beyond the wheel.
// Samples are conservative within each primitive, rather than across empty rig space.
export function rigSupportHeight(state,heightAt){
 const matrix=rotationMatrix({y:-(state.yaw||0)});let supportHeight=-Infinity;
 for(const collider of rigColliders(state)){
  const bb=bounds(collider);
  for(const x of [bb.min.x,(bb.min.x+bb.max.x)/2,bb.max.x])for(const z of [bb.min.z,(bb.min.z+bb.max.z)/2,bb.max.z]){
   const offset=rotate(matrix,v(x,0,z));
   supportHeight=Math.max(supportHeight,heightAt(state.position.x+offset.x,state.position.z+offset.z)-bb.min.y+.01);
  }
 }
 return supportHeight;
}
