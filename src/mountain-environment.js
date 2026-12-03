import * as THREE from 'three';
import {createMountainForest} from './mountain-foliage.js?v=0.7.3';
import {roadAt,mountainHeight,mountainFlankHeight,MOUNTAIN_FLANK_DISTANCES,MOUNTAIN} from './mountain-course.js?v=0.7.3';

// The route module is the only authority for the ridden surface. Everything
// outside that ribbon is an unreachable cliff, valley or distant mountain.
export function createMountainEnvironment(scene){
  const root=new THREE.Group();root.name='Mountain / Shared-course alpine environment';scene.add(root);
  scene.background=new THREE.Color('#aec2ce');scene.fog=new THREE.FogExp2('#a9bcc5',.0034);
  let randomState=70409;const random=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;};
  const clamp=THREE.MathUtils.clamp;
  // Hashed value fields have no repeating wave period or crossed-sine bands.
  function hash2(x,z){let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295*2-1;}
  function valueNoise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash2(ix,iz),hash2(ix+1,iz),u),THREE.MathUtils.lerp(hash2(ix,iz+1),hash2(ix+1,iz+1),u),v);}
  const noise=(x,z)=>valueNoise(x*.09,z*.09)*.6+valueNoise(x*.31+17,z*.31-8)*.3+valueNoise(x*.73-4,z*.73+25)*.1;
  function surfaceMap(type){
    const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),image=g.createImageData(512,512);
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){const n=noise(x*.11,y*.11),patch=valueNoise(x*.016+31,y*.016-7),fine=random()-.5,i=(y*512+x)*4;const value=type==='trail'?148+n*2+fine*15:125+n*8+patch*5+fine*12;image.data[i]=clamp(value+(type==='trail'?7:4),0,255);image.data[i+1]=clamp(value+(type==='trail'?4:7),0,255);image.data[i+2]=clamp(value-(type==='trail'?7:0),0,255);image.data[i+3]=255;}
    g.putImageData(image,0,0);if(type==='rock')for(let k=0;k<24;k++){let x=random()*512,y=random()*512;g.strokeStyle=k%3?'rgba(45,57,57,.15)':'rgba(221,220,194,.16)';g.lineWidth=1+random()*2;g.beginPath();g.moveTo(x,y);for(let j=0;j<7;j++){x+=10+random()*18;y+=(random()-.5)*16;g.lineTo(x,y);}g.stroke();}
    if(type==='trail'){
      // Small baked gravel gives the driven surface a readable physical scale.
      for(let i=0;i<2400;i++){const x=random()*512,y=random()*512,r=.7+random()*2.3;g.beginPath();g.ellipse(x+.6,y+.8,r,r*.6,random()*3,0,Math.PI*2);g.fillStyle='rgba(45,49,43,.16)';g.fill();g.beginPath();g.ellipse(x,y,r*.85,r*.5,random()*3,0,Math.PI*2);g.fillStyle=random()>.48?'rgba(215,211,185,.27)':'rgba(96,105,91,.19)';g.fill();}
      for(let i=0;i<210;i++){const x=random()*512,y=random()*512;g.beginPath();g.moveTo(x,y);g.lineTo(x+2+random()*5,y+3+random()*5);g.strokeStyle='rgba(100,81,52,.16)';g.lineWidth=.65;g.stroke();}
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
  }
  const rockMap=surfaceMap('rock'),trailMap=surfaceMap('trail');
  const rockMaterial=new THREE.MeshStandardMaterial({color:'#f0f1eb',map:rockMap,bumpMap:rockMap,bumpScale:.055,roughness:.96,metalness:0,vertexColors:true});
  const trailMaterial=new THREE.MeshStandardMaterial({color:'#ffffff',map:trailMap,bumpMap:trailMap,bumpScale:.038,roughness:.97,metalness:0,vertexColors:true});
  const snowMaterial=new THREE.MeshStandardMaterial({color:'#e1e9e6',roughness:.95,metalness:0});
  const timber=new THREE.MeshStandardMaterial({color:'#817760',roughness:.9});
  const orange=new THREE.MeshStandardMaterial({color:'#d99254',roughness:.83}),cream=new THREE.MeshStandardMaterial({color:'#eee1b9',roughness:.84});
  function mesh(geometry,material,name){const o=new THREE.Mesh(geometry,material);o.name=name;o.castShadow=o.receiveShadow=true;root.add(o);return o;}
  function box(w,h,d,m,x,y,z,name='trail structure'){const o=mesh(new THREE.BoxGeometry(w,h,d),m,name);o.position.set(x,y,z);return o;}
  function cylinder(r,h,m,x,y,z,name='trail marker'){const o=mesh(new THREE.CylinderGeometry(r,r,h,10),m,name);o.position.set(x,y,z);return o;}
  const routeStart=Math.max(18,MOUNTAIN.startZ+6),routeEnd=Math.min(-198,MOUNTAIN.endZ-10);
  const zSet=new Set([routeStart,routeEnd]);for(let z=routeStart;z>=routeEnd;z-=.5)zSet.add(z);for(const g of MOUNTAIN.gaps){zSet.add(g.near);zSet.add(g.far);}for(const p of MOUNTAIN.points||[])zSet.add(p[0]);
  const rows=[...zSet].filter(z=>z<=routeStart&&z>=routeEnd).sort((a,b)=>b-a);
  const surfaceY=(x,z)=>mountainHeight(x,z);
  function colorAt(x,y,z,edge=0){const n=noise(x,z),elevation=y;const base=new THREE.Color().setRGB(.47+n*.035,.51+n*.03,.49+n*.025);if(elevation<28)base.lerp(new THREE.Color('#777e65'),clamp(edge*.3+n*.16,0,.45));const snow=clamp((elevation-54)/26+edge*.14+n*.2,0,1);base.lerp(new THREE.Color('#d3dfdc'),snow*.9);return base;}
  function grid(columns,sample,material,name,{skipGaps=true}={}){const positions=[],colors=[],uvs=[],indices=[];for(let r=0;r<rows.length;r++)for(let c=0;c<columns;c++){const p=sample(rows[r],c,r);positions.push(p.x,p.y,p.z);const color=p.color||colorAt(p.x,p.y,p.z,p.edge||0);colors.push(color.r,color.g,color.b);uvs.push(p.uv?.[0]??p.x/7,p.uv?.[1]??p.z/7);}for(let r=0;r<rows.length-1;r++){if(skipGaps&&roadAt((rows[r]+rows[r+1])*.5).gap)continue;for(let c=0;c<columns-1;c++){const a=r*columns+c,b=a+1,d=(r+1)*columns+c,e=d+1;indices.push(a,b,d,b,e,d);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();const o=mesh(g,material,name);return o;
  }
  // Seventeen samples across each half-meter row preserve slope and banking.
  const road=grid(17,(z,c)=>{const r=roadAt(z),u=c/16*2-1,x=r.x+u*r.halfWidth,n=noise(x*1.7,z);const edge=Math.pow(Math.abs(u),3);
    // One wheel leaves an irregular polished centre, with darker gravel shoulders.
    // Colour only: the ridden surface remains exactly mountainHeight.
    const wheelOffset=valueNoise(z*.11,7)*.17+valueNoise(z*.37,19)*.065;
    const worn=Math.exp(-Math.pow((x-r.x-wheelOffset)/.58,2));
    const scree=clamp((Math.abs(u)-.48)/.52+noise(x*2,z*2)*.15,0,1);
    const strata=Math.pow(clamp(valueNoise(x*1.8+3,z*1.4-5)*.5+.5,0,1),3)*scree;
    const color=new THREE.Color('#92927c').multiplyScalar(1+n*.035);
    color.lerp(new THREE.Color('#c6b99a'),worn*.68);
    color.lerp(new THREE.Color('#59665e'),scree*.48+strata*.17);
    if(r.height>48)color.lerp(new THREE.Color('#dbe5e2'),edge*clamp((r.height-48)/18,0,.86));
    return {x,y:surfaceY(x,z),z,color,uv:[x/1.8,z/1.8]};},trailMaterial,'Authoritative worn climbing trail');
  road.userData={groundSurface:true,collisionSource:'mountain-course roadAt / mountainGround',sampleStep:.5,rows:rows.length,gaps:MOUNTAIN.gaps.map(g=>({...g})),nocollide:'Ground collision samples the same shared roadAt surface; gaps are omitted.'};
  // The path is cut into the east side of one mountain, not extruded as a ramp.
  // These are the exact piecewise profile knots used by the wall collision code.
  const outward=Array.from(MOUNTAIN_FLANK_DISTANCES);
  const cliffY=(side,z,distance)=>mountainFlankHeight(side,z,distance);
  for(const side of [-1,1]){
    const wall=grid(outward.length,(z,c)=>{const r=roadAt(z),distance=outward[c],x=r.x+side*(r.halfWidth+distance),y=cliffY(side,z,distance),color=colorAt(x,y,z,side<0?.4:1);const strata=valueNoise(z*.13+3,y*.32-9),fracture=valueNoise(z*.47,y*.51+16);color.multiplyScalar(.91+strata*.065+fracture*.025);if(side<0&&distance<1.8)color.lerp(new THREE.Color('#707f72'),.16);return {x,y,z,color,edge:1,uv:[z/2.8,y/2.8]};},rockMaterial,side<0?'Uphill mountain wall / shared collision profile':'Downhill valley talus / unsupported',{skipGaps:side>0});
    if(side<0){const index=wall.geometry.index;for(let i=0;i<index.count;i+=3){const a=index.getX(i);index.setX(i,index.getX(i+2));index.setX(i+2,a);}wall.geometry.computeVertexNormals();}
    wall.userData={mountainFlank:true,side,profileDistances:outward.slice(),sampleStep:.5,continuousAcrossGaps:side<0,collisionSource:side<0?'mountain-course mountainFlankHeight / mountainWallInfo / mountainWallBoundary':'Outside supported ribbon; falling terrain',nocollide:side>0?'Downhill scree is not a second driving surface.':undefined};
  }
  // Exposed cross sections reveal the actual void at both mountain jump gaps.
  for(const gap of MOUNTAIN.gaps)for(const z of [gap.near,gap.far]){const r=roadAt(z),p=[],uv=[],idx=[];const profile=[{x:r.x-r.halfWidth,y:surfaceY(r.x-r.halfWidth,z)}];profile.push({x:r.x+r.halfWidth,y:surfaceY(r.x+r.halfWidth,z)});for(let i=1;i<outward.length;i++)profile.push({x:r.x+r.halfWidth+outward[i],y:cliffY(1,z,outward[i])});const capBottom=Math.min(r.height-75,...profile.map(a=>a.y-8));for(const a of profile){p.push(a.x,a.y,z,a.x,capBottom,z);uv.push(a.x/7,a.y/7,a.x/7,capBottom/7);}for(let i=0;i<profile.length-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+2,a+1,a+3);}if(z===gap.near)for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+2]]=[idx[i+2],idx[i]];const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:p.length/3},()=>[.44,.49,.49]).flat(),3));geo.setIndex(idx);geo.computeVertexNormals();mesh(geo,rockMaterial,'Broken mountain escarpment').userData.nocollide='Below the jump ledge, outside supported terrain.';}
  // Distant massifs are complete three-dimensional landforms, not image cards.
  function massif(cx,cz,base,height,rx,rz,seed){const count=39,p=[],colors=[],uv=[],idx=[];for(let iz=0;iz<count;iz++)for(let ix=0;ix<count;ix++){const nx=ix/(count-1)*2-1,nz=iz/(count-1)*2-1,x=cx+nx*rx,z=cz+nz*rz;const ridge=Math.max(0,1-Math.abs(nx+.17*Math.sin(nz*4+seed)))*Math.max(0,1-Math.abs(nz));const peak=Math.pow(ridge,1.35),variation=1+.14*Math.sin(nx*18+nz*13+seed)+.07*Math.sin(nx*39-nz*24);const y=base+height*peak*variation;p.push(x,y,z);uv.push(x/14,z/14);const color=new THREE.Color('#758a91');color.lerp(new THREE.Color('#b8c7c7'),clamp((y-base)/height-.58+noise(x,z)*.12,0,1)*2.8);colors.push(color.r,color.g,color.b);}for(let iz=0;iz<count-1;iz++)for(let ix=0;ix<count-1;ix++){const a=iz*count+ix;idx.push(a,a+count,a+1,a+1,a+count,a+count+1);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const o=mesh(g,rockMaterial,'Layered distant alpine massif');o.castShadow=false;o.userData.nocollide='Distant unreachable backdrop mountain.';}
  for(const data of [[-118,-32,-75,145,70,125,1],[126,-95,-80,171,75,115,4],[-125,-220,-65,168,75,110,7],[130,-275,-70,194,90,130,10],[-30,-362,-45,205,102,103,13],[-245,-165,-100,205,95,155,17],[255,-225,-110,235,105,150,19]])massif(...data);
  const dummy=new THREE.Object3D();function instanced(g,m,items,name){const o=new THREE.InstancedMesh(g,m,items.length);o.name=name;items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx||0,p.ry||0,p.rz||0);dummy.scale.set(p.sx??p.s??1,p.sy??p.s??1,p.sz??p.s??1);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);if(p.color)o.setColorAt(i,new THREE.Color(p.color));});o.castShadow=o.receiveShadow=true;o.userData.nocollide='Natural dressing outside the real trail footprint.';root.add(o);return o;}
  const boulderGeo=new THREE.IcosahedronGeometry(1,1);const bp=boulderGeo.attributes.position;for(let i=0;i<bp.count;i++){const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i),r=.95+.05*Math.sin(x*11+y*17+z*13);bp.setXYZ(i,x*r,y*r,z*r);}boulderGeo.computeVertexNormals();
  const boulders=[],forestPlacements=[];
  const edgeScree=[];
  // Broken rock lips sit wholly beyond support and below the driven plane.
  // Their inner bounds never imply an extra walkable shoulder.
  for(let z=15;z>-197;z-=.8){const r=roadAt(z);if(r.gap)continue;for(const side of [-1,1]){
    if(random()<.27)continue;const size=.07+random()*.16,d=size*2.1+.12+random()*.14;
    const x=r.x+side*(r.halfWidth+d),y=side<0?cliffY(side,z,d)-size*.82:Math.min(cliffY(side,z,d),surfaceY(x,z)-size*.65)-size*.3;
    edgeScree.push({x,y,z,sx:size,sy:size*.55,sz:size*(1+random()),ry:random()*6,rx:random(),color:r.height>50?'#bcc5be':'#777b66'});
  }}
  instanced(boulderGeo,new THREE.MeshStandardMaterial({color:'#b6b5a2',roughness:1}),edgeScree,'Broken trail lip / below support edge');
  for(let i=0;i<170;i++){const z=rows[Math.floor(random()*rows.length)],r=roadAt(z);if(r.gap)continue;const side=1,size=.5+random()*2.3,distance=5+size*1.5+random()*17,x=r.x+side*(r.halfWidth+distance),y=cliffY(side,z,distance)-size*.28;boulders.push({x,y,z,sx:size,sy:size*(.7+random()*.6),sz:size*(.75+random()*.55),ry:random()*6,rx:random()*.6,color:y>48?'#cbd4cf':random()>.5?'#b4b6a4':'#a3aca5'});}
  function weatheredRock(seed){const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position,colors=[],uv=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1+Math.sin(x*4.1+z*3.3+seed)*.075+Math.sin(y*8.2-z*2.4)*.045,strata=Math.sin(y*15+z*1.5+seed)*.025;const xx=x*r+strata,yy=y*r,zz=z*r;p.setXYZ(i,xx,yy,zz);const top=clamp((yy+.35)/1.35,0,1),moss=clamp(Math.sin(xx*8+zz*6+seed)*.5,0,.3);const c=new THREE.Color('#79857f').lerp(new THREE.Color('#c9c7b1'),top*.7);c.lerp(new THREE.Color('#78876c'),moss*(1-top));colors.push(c.r,c.g,c.b);uv.push(xx*.6+zz*.2,yy*.9);}g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;}
  for(let i=0;i<4;i++)instanced(weatheredRock(i*2.1+1),rockMaterial,boulders.filter((_,j)=>j%4===i),'Weathered alpine rock / variant '+i);
  // Cluster species and ages rather than repeating equal trees along the road.
  const groves=Array.from({length:12},(_,i)=>({z:10-i*9+(random()-.5)*8,side:1,distance:6+random()*12}));
  for(let i=0;i<150;i++){
    const grove=groves[i%groves.length],z=grove.z+(random()-.5)*14,r=roadAt(z);if(r.gap||r.height>43||z>16)continue;
    const height=4.8+Math.pow(random(),.7)*7.2,width=height*(.17+random()*.055),side=1;
    const distance=Math.max(width+3,grove.distance+(random()-.5)*7),x=r.x+side*(r.halfWidth+distance),y=cliffY(side,z,distance)-.08;
    forestPlacements.push({x,y,z,height,width,rotation:random()*Math.PI*2,variant:i%6});
  }
  // Sparse bent grass on lower scree breaks the bare geometric road edge.
  const grassPositions=[],grassColors=[];for(let blade=0;blade<22;blade++){
    const angle=random()*Math.PI*2,bx=(random()-.5)*.6,bz=(random()-.5)*.6,h=.18+random()*.38,w=.014+random()*.02;
    for(let step=0;step<3;step++){const t0=step/3,t1=(step+1)/3,point=(t,side)=>[bx+Math.sin(angle)*t*t*.18+Math.cos(angle)*w*(1-t)*side,h*t,bz+Math.cos(angle)*t*t*.18-Math.sin(angle)*w*(1-t)*side];
      for(const q of [point(t0,-1),point(t0,1),point(t1,-1),point(t0,1),point(t1,1),point(t1,-1)]){grassPositions.push(...q);const color=new THREE.Color('#4f6650').lerp(new THREE.Color('#b7b389'),q[1]/h*.85);grassColors.push(color.r,color.g,color.b);}
    }
  }
  const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute(grassPositions,3));grassGeo.setAttribute('color',new THREE.Float32BufferAttribute(grassColors,3));grassGeo.computeVertexNormals();
  const grass=[];for(let i=0;i<125;i++){const z=12-random()*113,r=roadAt(z);if(r.gap||r.height>35)continue;const side=1,d=.35+random()*.6,x=r.x+side*(r.halfWidth+d);grass.push({x,y:cliffY(side,z,d)-.03,z,s:.65+random()*.65,ry:random()*6});}
  instanced(grassGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide}),grass,'Scree grass and dry alpine tufts');
  // Deliberately staged mature trees let the branch work read from the first camera.
  for(const [z,side,variant]of [[7,1,0],[-7,1,2],[-19,1,4],[-34,1,1]]){const r=roadAt(z),height=12.5,width=2.35,distance=width+3.5;forestPlacements.push({x:r.x+side*(r.halfWidth+distance),y:cliffY(side,z,distance)-.06,z,height,width,rotation:side*.8+variant,variant});}
  const forest=createMountainForest(root,forestPlacements);root.userData.forest=forest.stats;
  root.userData.forestPlacements=forestPlacements.map(({x,y,z,height,width})=>({x,y,z,height,width,side:1}));
  root.userData.artDirection={terrain:'A trail carved into one mountain: uphill west wall / downhill east valley',surfacePattern:'Hashed nonperiodic value patches and baked fine gravel; no crossed sine bands',groundSource:'mountain-course mountainHeight',flankSource:'mountain-course mountainFlankHeight',noLeftWallTrees:true};
  // Solid edge stakes sit outside the supported width. No fake on-road rocks.
  const stakes=[],reflectors=[];for(let z=12;z>-194;z-=7.5){const r=roadAt(z);if(r.gap)continue;for(const side of [-1,1]){const x=r.x+side*(r.halfWidth+.09),y=cliffY(side,z,.09);stakes.push({x,y:y+.48,z,sx:.075,sy:.96,sz:.075});reflectors.push({x,y:y+.89,z,sx:.11,sy:.13,sz:.11,color:side<0?'#e8dfbf':'#d89b65'});}}
  instanced(new THREE.BoxGeometry(1,1,1),timber,stakes,'Trail edge stakes');instanced(new THREE.BoxGeometry(1,1,1),cream,reflectors,'Cream and amber reflectors');
  const flagItems=[];
  function flag(x,y,z,side=1){cylinder(.035,2.2,timber,x,y+1.1,z,'Camp flag pole').userData.nocollide='Camp marker just outside the drivable edge.';const geometry=new THREE.PlaneGeometry(.87,.47,8,2);geometry.translate(.46,0,0);const flag=mesh(geometry,new THREE.MeshStandardMaterial({color:'#d59459',roughness:.92,side:THREE.DoubleSide}),'Wind-driven camp flag');flag.position.set(x,y+1.89,z);if(side<0)flag.rotation.y=Math.PI;flag.userData.nocollide='Fabric marker outside the road.';flagItems.push({flag,base:Float32Array.from(geometry.attributes.position.array),phase:random()*6});}
  function sign(text,z,side=1){const r=roadAt(z),x=r.x+side*(r.halfWidth+.72),base=cliffY(side,z,.72),y=surfaceY(r.x+side*r.halfWidth,z),postHeight=y+1.5-base;cylinder(.032,postHeight,timber,x,base+postHeight/2,z,'Trail warning post').userData.nocollide='Warning post outside supported road.';const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#e5d6ac';g.fillRect(0,0,512,256);g.strokeStyle='#665c45';g.lineWidth=12;g.strokeRect(8,8,496,240);g.fillStyle='#6d533b';g.font='900 48px Arial';g.textAlign='center';g.fillText(text,256,151);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const panel=mesh(new THREE.BoxGeometry(1.16,.55,.045),new THREE.MeshStandardMaterial({map:texture,roughness:.9}),'Mountain warning: '+text);panel.position.set(x,y+1.3,z);panel.userData.nocollide='Sign outside supported road.';}
  for(const camp of MOUNTAIN.camps){const r=roadAt(camp.z),side=1,x=r.x+side*(r.halfWidth+.065),y=cliffY(side,camp.z,.065);flag(x,y,camp.z,side);sign(camp.name,camp.z-1,side);}
  sign('NARROW RIDGE',-49,1);sign('JUMP GAP',-96.5,1);sign('JUMP GAP',-154.5,1);sign('SUMMIT',-182,1);
  const rockPool=[];for(let i=0;i<12;i++){const rock=mesh(boulderGeo,rockMaterial,'Active falling rock');rock.visible=false;rock.userData.collisionSource='state.rocks sphere';rockPool.push(rock);}
  const warningGeometry=new THREE.BufferGeometry(),warningMaterial=new THREE.MeshBasicMaterial({color:'#e8a960',transparent:true,opacity:.65,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),warning=mesh(warningGeometry,warningMaterial,'Falling-rock warning footprint');warning.castShadow=false;warning.visible=false;warning.userData.decal=true;
  const warningPositions=new THREE.Float32BufferAttribute(new Float32Array(82*3),3),warningIndices=[];for(let i=0;i<40;i++){const n=i*2;warningIndices.push(n,n+2,n+1,n+2,n+3,n+1);}warningGeometry.setAttribute('position',warningPositions);warningGeometry.setIndex(warningIndices);
  function warningRing(w){for(let i=0;i<=40;i++){const a=i*Math.PI/20;for(let band=0;band<2;band++){const r=1.1+band*.09,x=w.x+Math.cos(a)*r,z=w.z+Math.sin(a)*r;warningPositions.setXYZ(i*2+band,x,mountainHeight(x,z)+.035,z);}}warningPositions.needsUpdate=true;warningGeometry.computeBoundingSphere();}

  return {root,road,materials:{rockMaterial,trailMaterial,snowMaterial},update(dt,state={}){forest.update?.(dt,state);const time=state.time||0,wind=typeof state.wind==='number'?Math.abs(state.wind):Math.hypot(state.wind?.x||0,state.wind?.z||0);for(const {flag,base,phase}of flagItems){const positions=flag.geometry.attributes.position;for(let i=0;i<positions.count;i++){const x=base[i*3],y=base[i*3+1];positions.setXYZ(i,x,y+Math.sin(time*3.4+phase+x*3)*x*.025,base[i*3+2]+Math.sin(time*(3+Math.min(wind,2))+phase-x*6)*x*.105);}positions.needsUpdate=true;flag.geometry.computeVertexNormals();}const rocks=state.rocks||[];for(let i=0;i<rockPool.length;i++){const rock=rockPool[i],data=rocks[i];rock.visible=!!data;if(data){rock.position.set(data.x,data.y,data.z);rock.scale.setScalar(data.radius||.6);rock.rotation.set(time*1.1+i,time*.7+i*.6,time*.45);}}warning.visible=!!state.rockWarning;if(state.rockWarning){warningRing(state.rockWarning);warningMaterial.opacity=.42+Math.sin((state.rockWarning.age??time)*6)*.16;}}};
}


