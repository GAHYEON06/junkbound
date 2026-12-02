import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from '../vendor/three.module.js';
import {createSimulation} from '../src/simulation.js';
import {getAttachmentCandidate, localToWorld, mountedWorldPose} from '../src/attachments.js';

// CPU scene-construction/integration tests using the real vendored Three.js.
// Only the 2D label-painting surface is stubbed: no WebGL renderer, screenshot,
// GPU timing, or visual-quality assertion is represented by these tests.
const paintContext = {fillRect() {}, fillText() {}};
globalThis.document = {createElement(tag) {
  assert.equal(tag, 'canvas');
  return {width: 0, height: 0, getContext(kind) {assert.equal(kind, '2d');return paintContext;}};
}};
const source = (await fs.readFile(new URL('../src/vehicle.js', import.meta.url), 'utf8'))
  .replace(/from\s+['"]three['"]/, `from '${new URL('../vendor/three.module.js', import.meta.url).href}'`);
const {createVehicle, makePart} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const types = ['fan', 'extinguisher', 'umbrella', 'fridge'];
const vector = value => new THREE.Vector3(value.x, value.y, value.z);
function near(actual, expected, message, epsilon = 1e-7) {
  assert.ok(actual.distanceTo(expected) < epsilon, `${message}: ${actual.toArray()} vs ${expected.toArray()}`);
}
function sceneFixture(overrides = {}) {
  const sim = createSimulation();sim.start();
  Object.assign(sim.state, {position:{x:7,y:2.3,z:-11},velocity:{x:0,y:0,z:0},yaw:.73,roll:0,pitch:0,time:0,grounded:true,gliding:false,canopyOpen:false,boosting:false,attached:[],pickups:[],...overrides});
  const scene = new THREE.Scene(), vehicle = createVehicle(scene);
  return {sim,state:sim.state,scene,vehicle};
}
const findPart = (vehicle, id) => vehicle.root.getObjectByName('Mounted part / ' + id);
function checkPose(state, vehicle, part) {
  vehicle.root.updateMatrixWorld(true);
  const object = findPart(vehicle, part.id);assert.ok(object?.visible, 'mounted object is present and visible');
  near(object.position, vector(part.position), 'authoritative local origin');
  const expectedLocal = new THREE.Quaternion().setFromEuler(new THREE.Euler(part.rotation.x,part.rotation.y,part.rotation.z));
  assert.ok(object.quaternion.angleTo(expectedLocal) < 1e-6, 'all Euler axes are preserved');
  const worldPose = mountedWorldPose(state, part);
  near(object.getWorldPosition(new THREE.Vector3()), vector(worldPose.position), 'physics and renderer agree on world origin');
  const expectedWorld = new THREE.Quaternion().setFromEuler(new THREE.Euler(worldPose.rotation.x,worldPose.rotation.y,worldPose.rotation.z));
  assert.ok(object.getWorldQuaternion(new THREE.Quaternion()).angleTo(expectedWorld) < 1e-6, 'physics and renderer agree on world orientation');
  return object;
}
function checkContact(state, object, contact) {
  const patch=object.userData.weldPatch;assert.ok(patch?.visible, 'actual contact has a visible seam');
  near(patch.position, vector(contact.point), 'seam uses chassis-local contact point');
  near(patch.getWorldPosition(new THREE.Vector3()), vector(localToWorld(state, contact.point)), 'seam world position');
  const actualNormal=new THREE.Vector3(0,1,0).transformDirection(patch.matrixWorld);
  const expectedNormal=vector(contact.normal).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),-state.yaw);
  assert.ok(actualNormal.dot(expectedNormal)>.999999, 'seam follows contact normal after chassis yaw');
}

test('CPU Three scene: every part preserves all-axis simulation poses under chassis yaw', () => {
  const {state,vehicle}=sceneFixture();
  state.attached=types.map((type,i)=>({id:'pose-'+type,type,position:{x:(i-1.5)*.64,y:.23+i*.4,z:-.57+i*.31},rotation:{x:.13+i*.17,y:-.49+i*.38,z:-.23+i*.19},contact:{parentId:'chassis',point:{x:(i-1.5)*.18,y:.55,z:-.43},normal:{x:0,y:0,z:-1}}}));
  vehicle.update(state,1/60);
  for(const part of state.attached)checkContact(state,checkPose(state,vehicle,part),part.contact);
});

test('CPU Three scene: child-on-part pose is chassis-local and is never transformed twice', () => {
  const parent={id:'parent-fridge',type:'fridge',position:{x:.55,y:.8,z:.1},rotation:{x:.14,y:.6,z:-.12},contact:{parentId:'chassis',point:{x:.45,y:.55,z:.1},normal:{x:1,y:0,z:0}}};
  const child={id:'child-fan',type:'fan',position:{x:1.06,y:1.12,z:-.29},rotation:{x:-.22,y:1.3,z:.34},contact:{parentId:parent.id,point:{x:.86,y:1.11,z:-.23},normal:{x:1,y:0,z:0}}};
  const {state,vehicle}=sceneFixture({attached:[parent,child]});vehicle.update(state,1/60);
  const object=checkPose(state,vehicle,child);checkContact(state,object,child.contact);
  assert.equal(object.parent,findPart(vehicle,parent.id).parent,'parts share the chassis frame rather than nesting transforms');
  parent.position.x+=.7;parent.rotation.y+=.9;
  vehicle.update(state,1/60);
  checkPose(state,vehicle,child);
});

test('CPU Three scene: existing mounted object follows changed poses, without side-based snapping', () => {
  const part={id:'moving-pose',type:'extinguisher',side:'left',position:{x:.24,y:1.4,z:-.61},rotation:{x:.3,y:-.2,z:.5}};
  const {state,vehicle}=sceneFixture({attached:[part]});vehicle.update(state,1/60);
  const original=findPart(vehicle,part.id);
  part.position={x:-1.17,y:.36,z:.82};part.rotation={x:-.4,y:1.9,z:-.2};part.side='right';
  vehicle.update(state,1/60);
  assert.equal(findPart(vehicle,part.id),original,'pose changes reuse the mounted model');
  checkPose(state,vehicle,part);
});

test('CPU Three scene: missing gameplay poses never fall back to legacy left/right slots', () => {
  const {state,vehicle}=sceneFixture({attached:[{id:'unposed',type:'fan',side:'left'}]});
  vehicle.update(state,1/60);assert.equal(findPart(vehicle,'unposed'),undefined);
  state.attached=[{id:'posed',type:'fan',position:{x:.8,y:.4,z:0},rotation:{x:0,y:0,z:0}}];vehicle.update(state,1/60);
  delete state.attached[0].position;vehicle.update(state,1/60);assert.equal(findPart(vehicle,'posed').visible,false);
  state.phase='menu';state.attached=[{id:'preview',type:'fan',side:'left'}];vehicle.update(state,1/60);
  assert.ok(findPart(vehicle,'preview')?.visible,'legacy placement is allowed only for title-screen preview');
});

test('CPU Three scene: welded canopy locks preserve both closed and open contact poses', () => {
  for(const lockedCanopyOpen of [false,true]) {
    const parent={id:'umbrella',type:'umbrella',position:{x:.8,y:.5,z:.1},rotation:{x:0,y:0,z:0},canopyLocked:true,lockedCanopyOpen};
    const child={id:'cargo',type:'fan',position:{x:.8,y:1.6,z:.1},rotation:{x:0,y:0,z:0},contact:{parentId:'umbrella',point:{x:.8,y:1.6,z:.1},normal:{x:0,y:1,z:0}}};
    const {state,vehicle}=sceneFixture({attached:[parent,child],canopyOpen:!lockedCanopyOpen,gliding:!lockedCanopyOpen});
    for(let i=0;i<90;i++){state.time=i/60;vehicle.update(state,1/60);}
    const umbrella=findPart(vehicle,'umbrella');
    assert.ok(Math.abs(umbrella.userData.openAmount-Number(lockedCanopyOpen))<1e-5,'rendered cloth agrees with explicit physical lock');
    checkPose(state,vehicle,child);
  }
});

function addPickupAtLocal(state,type,position,rotation={x:0,y:0,z:0}) {
  const world=mountedWorldPose(state,{position,rotation});
  const pickup={id:'loose-'+type,type,collected:false,open:false,position:world.position,rotation:world.rotation,x:world.position.x,y:world.position.y,z:world.position.z};
  state.pickups=[pickup];return pickup;
}
for(const placement of ['front','top','chain'])test(`CPU contact-to-render integration: ${placement} weld uses the candidate pose and contact seam`, () => {
  const {state,vehicle}=sceneFixture();
  if(placement==='chain')state.attached=[{id:'support-fridge',type:'fridge',position:{x:0,y:1.365,z:0},rotation:{x:0,y:0,z:0}}];
  const type=placement==='chain'?'extinguisher':'fridge';
  const localPosition=placement==='front'?{x:0,y:.3,z:-1.05}:placement==='top'?{x:0,y:1.365,z:0}:{x:.555,y:1.5,z:0};
  const pickup=addPickupAtLocal(state,type,localPosition);
  const candidate=getAttachmentCandidate(state);
  assert.ok(candidate,`${placement} fixture touches a real compound hull`);
  assert.equal(candidate.pickupId,pickup.id);
  if(placement==='chain')assert.equal(candidate.contact.parentId,'support-fridge','child can attach to already mounted cargo');
  else assert.equal(candidate.contact.parentId,'chassis');
  assert.ok(candidate.snapDistance<=.181,'contact capture makes only a short surface correction');
  // Before attaching the new object, raycast the visible parent meshes with
  // real Three.js geometry. This detects contact seams floating in broad-phase
  // empty space, while allowing the documented coarse-hull tolerance.
  vehicle.update(state,1/60);vehicle.root.updateMatrixWorld(true);
  const normal=vector(candidate.worldNormal).normalize(),point=vector(candidate.worldPoint);
  const ray=new THREE.Raycaster(point.clone().addScaledVector(normal,.35),normal.clone().negate(),0,.72);
  const hits=ray.intersectObject(vehicle.root,true);
  assert.ok(hits.length,`${placement} contact faces visible parent geometry`);
  const nearestSurfaceGap=Math.min(...hits.map(hit=>Math.abs(hit.distance-.35)));
  assert.ok(nearestSurfaceGap<=.19,`${placement} seam is within compound approximation of the visible model (${nearestSurfaceGap})`);
  const mounted={id:pickup.id,type:pickup.type,position:{...candidate.position},rotation:{...candidate.rotation},contact:structuredClone(candidate.contact)};
  state.attached.push(mounted);pickup.collected=true;vehicle.update(state,1/60);
  const rendered=checkPose(state,vehicle,mounted);checkContact(state,rendered,candidate.contact);
  assert.ok(rendered.getWorldPosition(new THREE.Vector3()).distanceTo(vector(pickup.position))<=candidate.snapDistance+1e-6,'no extra renderer translation beyond physics surface capture');
});

test('CPU Three resources: repeated detach and attach cycles reuse the same part geometry and materials', () => {
  const {state,vehicle}=sceneFixture(),geometryIds=new Set(),materialIds=new Set(),modelsByType=new Map();
  let warmedGeometryCount,warmedMaterialCount;
  for(let cycle=0;cycle<60;cycle++) {
    state.attached=types.map((type,i)=>({id:`cycle-${cycle}-${type}`,type,position:{x:(i-1.5)*.8,y:.5,z:0},rotation:{x:.1,y:cycle*.01,z:0},contact:{parentId:'chassis',point:{x:0,y:.6,z:0},normal:{x:0,y:1,z:0}}}));
    state.time=cycle*.1;vehicle.update(state,1/60);
    for(const part of state.attached){const object=findPart(vehicle,part.id);if(cycle===0)modelsByType.set(part.type,object);else assert.equal(object,modelsByType.get(part.type),'part object is reused across detach cycles');}
    vehicle.root.traverse(object=>{if(!object.isMesh)return;geometryIds.add(object.geometry.uuid);for(const m of Array.isArray(object.material)?object.material:[object.material])materialIds.add(m.uuid);});
    if(cycle===1){warmedGeometryCount=geometryIds.size;warmedMaterialCount=materialIds.size;}
    if(cycle>1){assert.equal(geometryIds.size,warmedGeometryCount,'no unbounded geometry creation');assert.equal(materialIds.size,warmedMaterialCount,'no unbounded material/texture creation');}
    state.attached=[];vehicle.update(state,1/60);
    assert.equal(vehicle.root.getObjectByName('Contact-mounted parts').children.length,0);
    assert.equal(vehicle.root.getObjectByName('Contact weld seams').children.length,0);
  }
});

test('CPU Three model kit: independently created pickups share GPU resource identities', () => {
  for(const type of types){const a=makePart(type),b=makePart(type),ma=[],mb=[];a.traverse(o=>{if(o.isMesh)ma.push(o);});b.traverse(o=>{if(o.isMesh)mb.push(o);});assert.equal(ma.length,mb.length);assert.ok(ma.length>0);for(let i=0;i<ma.length;i++){assert.equal(ma[i].geometry,mb[i].geometry,`${type} geometry is shared`);assert.equal(ma[i].material,mb[i].material,`${type} material and label textures are shared`);}}
});

test('heavy cargo and seams stay in the collision frame during body lean and landing animation',()=>{
 const part={id:'loaded-fridge',type:'fridge',position:{x:1.1,y:-.5,z:.25},rotation:{x:.2,y:.6,z:.3},contact:{parentId:'chassis',point:{x:.45,y:.4,z:0},normal:{x:1,y:0,z:0}}};
 const {state,vehicle}=sceneFixture({attached:[part],roll:.35,pitch:-.4,velocity:{x:2,y:-7,z:-3},grounded:false,time:1});
 for(let i=0;i<12;i++){vehicle.update(state,1/60);checkContact(state,checkPose(state,vehicle,part),part.contact);}
 state.grounded=true;state.velocity.y=0;vehicle.update(state,1/60);checkContact(state,checkPose(state,vehicle,part),part.contact);
});
