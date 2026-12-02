import * as THREE from 'three';

export function createEffects(scene){
 const capacity=460,positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3),sizes=new Float32Array(capacity),alphas=new Float32Array(capacity),particles=Array.from({length:capacity},()=>({life:0,total:1,v:new THREE.Vector3(),gravity:0}));let cursor=0,boostClock=0,dustClock=0,shake=0;
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.setAttribute('size',new THREE.BufferAttribute(sizes,1));geometry.setAttribute('alpha',new THREE.BufferAttribute(alphas,1));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,blending:THREE.AdditiveBlending,uniforms:{pixelScale:{value:1}},vertexShader:'attribute float size; attribute float alpha; varying vec3 vColor; varying float vAlpha; uniform float pixelScale; void main(){vColor=color;vAlpha=alpha;vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*pixelScale*230.0/max(1.0,-p.z),1.0,60.0);}',fragmentShader:'varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.0;float a=pow(max(0.0,1.0-r),2.0)*vAlpha;gl_FragColor=vec4(vColor,a);#include <tonemapping_fragment>\n#include <colorspace_fragment>}'.replace(';#include',';\n#include')});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=3;scene.add(points);
 function emit(position,velocity,color,size,life,gravity){const i=cursor++%capacity,p=particles[i];p.life=p.total=life;p.v.copy(velocity);p.gravity=gravity;positions.set(position.toArray(),i*3);const c=new THREE.Color(color);colors.set(c.toArray(),i*3);sizes[i]=size;alphas[i]=1;}
 function burst(position,kind='weld'){
  const count=kind==='land'?28:kind==='damage'?35:32;
  for(let i=0;i<count;i++){const velocity=new THREE.Vector3((Math.random()-.5)*5,Math.random()*4+.3,(Math.random()-.5)*5);emit(position,velocity,kind==='land'?0x769086:kind==='checkpoint'?0x89e5cb:0xffc373,kind==='land'?.7:.12,kind==='land'?.8:.4+Math.random()*.4,kind==='land'?-1:8);}
  if(kind==='land')shake=.08;if(kind==='damage')shake=.22;
 }
 return {burst,offset:new THREE.Vector3(),update(dt,state){
   const active=state.phase==='playing',speed=Math.hypot(state.velocity.x,state.velocity.z);boostClock+=dt;dustClock+=dt;
   if(active&&state.boosting&&boostClock>.025){boostClock=0;const back=new THREE.Vector3(-Math.sin(state.yaw),.12,Math.cos(state.yaw));for(let i=0;i<5;i++)emit(new THREE.Vector3(state.position.x,state.position.y+.45,state.position.z).addScaledVector(back,.8),back.clone().multiplyScalar(2+Math.random()*2).add(new THREE.Vector3((Math.random()-.5)*.5,.2,0)),0x9ce9e8,.45,.5,0);}
   if(active&&state.grounded&&speed>3&&dustClock>.09){dustClock=0;emit(new THREE.Vector3(state.position.x,state.position.y-.35,state.position.z),new THREE.Vector3((Math.random()-.5),.3,.1),0x48605d,.55,.65,-.3);}
   for(let i=0;i<capacity;i++){const p=particles[i];if(p.life<=0){alphas[i]=0;continue;}p.life-=dt;p.v.y-=p.gravity*dt;positions[i*3]+=p.v.x*dt;positions[i*3+1]+=p.v.y*dt;positions[i*3+2]+=p.v.z*dt;alphas[i]=Math.max(0,p.life/p.total)*.85;}
   shake=Math.max(0,shake-dt*.7);this.offset.set((Math.random()-.5)*shake,(Math.random()-.5)*shake*.5,0);
   for(const name of ['position','color','size','alpha'])geometry.attributes[name].needsUpdate=true;
 },dispose(){scene.remove(points);geometry.dispose();material.dispose();}};
}

export function createPostProcessing(renderer){
 const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true});target.samples=4;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const material=new THREE.ShaderMaterial({uniforms:{tScene:{value:target.texture},resolution:{value:new THREE.Vector2(1,1)},time:{value:0},boost:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
  uniform sampler2D tScene;uniform vec2 resolution;uniform float time;uniform float boost;varying vec2 vUv;
  void main(){vec2 px=1.0/resolution;vec3 c=texture2D(tScene,vUv).rgb;vec3 bloom=vec3(0.);
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 tap=texture2D(tScene,vUv+vec2(float(x),float(y))*px*3.0).rgb;bloom+=max(vec3(0.),tap-vec3(1.0));}
   c+=bloom*.035;vec2 q=vUv-.5;float vig=1.-dot(q,q)*.34;c*=vig;
   c=mix(c,c*vec3(.97,1.025,1.04),.22);float grain=fract(sin(dot(vUv*resolution+time,vec2(12.9898,78.233)))*43758.5453)-.5;c+=grain*.006;
   c+=vec3(.015,.035,.035)*boost*dot(q,q);gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);scene.add(quad);
 return {render(world,camera3d,time,boost){const size=renderer.getDrawingBufferSize(material.uniforms.resolution.value);if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);material.uniforms.time.value=time;material.uniforms.boost.value=boost?1:0;renderer.setRenderTarget(target);renderer.render(world,camera3d);renderer.setRenderTarget(null);renderer.render(scene,camera);},dispose(){target.dispose();material.dispose();quad.geometry.dispose();}};
}
