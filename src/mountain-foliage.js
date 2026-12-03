import * as THREE from 'three';

// Original alpine branch kit. No cone foliage, imported assets or image requests.
// Six reusable trees share one 512px needle atlas and one small bark map.
const CANONICAL_HEIGHT=8,CANONICAL_RADIUS=1.6,MAX_TREES=160;
const UP=new THREE.Vector3(0,1,0),dummy=new THREE.Object3D();
const variantNames=['alpine spruce','open Scots pine','wind-shaped spruce','sparse old pine','young irregular fir','broken-leader conifer'];
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function needleAtlas(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,512);
  for(let tile=0;tile<4;tile++){const random=rng(7301+tile*193),ox=(tile%2)*256,oy=Math.floor(tile/2)*256;ctx.save();ctx.translate(ox,oy);ctx.lineCap='round';ctx.lineJoin='round';
    const tipX=123+(random()-.5)*15,tipY=25;ctx.strokeStyle='#82735a';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(128,234);ctx.quadraticCurveTo(126,115,tipX,tipY);ctx.stroke();
    const rows=tile===3?10:13;
    for(let row=0;row<rows;row++){const t=row/(rows-1),y=222-t*169,x=128+(tipX-128)*t,reach=(1-t*.77)*(48+random()*16);
      for(const side of [-1,1]){const endX=x+side*reach,endY=y-19-random()*15;ctx.strokeStyle=row%3?'#65714e':'#817958';ctx.lineWidth=1.9;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+side*reach*.55,y-7,endX,endY);ctx.stroke();
        // A filled jagged macro-frond survives minification. Individual needles
        // protrude from this green mass rather than disappearing into alpha mips.
        const dx=endX-x,dy=endY-y,dl=Math.hypot(dx,dy),pxn=-dy/dl,pyn=dx/dl,outline=[];
        for(let k=0;k<=10;k++){const u=k/10,w=(5+Math.sin(u*Math.PI)*10)*(1-u*.55)+(k%2?1.7:0);outline.push([x+dx*u+pxn*w,y+dy*u+pyn*w]);}
        for(let k=10;k>=0;k--){const u=k/10,w=(5+Math.sin(u*Math.PI)*10)*(1-u*.55)+(k%2?1.7:0);outline.push([x+dx*u-pxn*w,y+dy*u-pyn*w]);}
        ctx.fillStyle=(row+tile)%3?'#3c6548':'#31573e';ctx.beginPath();outline.forEach(([xx,yy],i)=>i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.closePath();ctx.fill();
        const needles=13+Math.floor(random()*4);for(let n=0;n<needles;n++){const u=n/(needles-1),px=x+(endX-x)*u,py=y+(endY-y)*u,needleLength=(9+random()*11)*(1-u*.35),angle=side*(.65+random()*.38);for(const direction of [-1,1]){const nx=px+Math.sin(angle)*needleLength*direction*.7,ny=py-Math.cos(angle)*needleLength;ctx.strokeStyle=['#557c51','#6b8f5c','#3e6944','#7c9c6b'][(row+n+tile+(direction>0?1:0))%4];ctx.lineWidth=2.6+random()*1.2;ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo((px+nx)/2+side*1.5,(py+ny)/2,nx,ny);ctx.stroke();}}
      }
    }
    for(let n=0;n<15;n++){const y=68-n*2.55,x=tipX+(128-tipX)*((y-25)/209);ctx.strokeStyle=n%2?'#77996a':'#486d49';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(n%2?1:-1)*(10-n*.38),y-13);ctx.stroke();}ctx.restore();
  }
  const pixels=ctx.getImageData?.(0,0,512,512),rgba=pixels?.data;let coverage=null;if(rgba){let occupied=0;for(let i=0;i<rgba.length;i+=4){if(rgba[i+3]>=115)occupied++;if(rgba[i+3]===0){rgba[i]=60;rgba[i+1]=98;rgba[i+2]=67;}}coverage=occupied/(512*512);ctx.putImageData(pixels,0,0);}const texture=new THREE.CanvasTexture(canvas);texture.userData.alphaCoverage=coverage;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;return texture;
}
function barkTexture(){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const ctx=canvas.getContext('2d'),random=rng(6112);ctx.fillStyle='#827461';ctx.fillRect(0,0,256,512);for(let i=0;i<105;i++){const x=random()*256,y=random()*512,w=1+random()*5,h=15+random()*125;ctx.fillStyle=i%3?'rgba(45,43,36,.23)':'rgba(186,165,128,.28)';ctx.fillRect(x,y,w,h);ctx.strokeStyle='rgba(62,54,43,.32)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*4,y+h*.45);ctx.lineTo(x-1,y+h);ctx.stroke();}const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
function builder(){return {position:[],normal:[],uv:[],color:[],index:[]};}
function vertex(out,p,n,uv,color){const i=out.position.length/3;out.position.push(p.x,p.y,p.z);out.normal.push(n.x,n.y,n.z);out.uv.push(...uv);if(out.color)out.color.push(color?.r??1,color?.g??1,color?.b??1);return i;}
function tube(out,a,b,r0,r1,radial=5,cap=false){const direction=b.clone().sub(a),length=direction.length();if(length<1e-5)return;direction.divideScalar(length);const reference=Math.abs(direction.y)>.92?new THREE.Vector3(0,0,1):UP,side=new THREE.Vector3().crossVectors(direction,reference).normalize(),other=new THREE.Vector3().crossVectors(direction,side).normalize(),start=out.position.length/3;
  for(let ring=0;ring<2;ring++){const center=ring?b:a,r=ring?r1:r0;for(let i=0;i<=radial;i++){const angle=i/radial*Math.PI*2,radialNormal=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other,Math.sin(angle)),p=center.clone().addScaledVector(radialNormal,r),normal=radialNormal.clone().addScaledVector(direction,(r0-r1)/length).normalize();vertex(out,p,normal,[i/radial,(center.y+length*.15)*.55]);}}
  for(let i=0;i<radial;i++){const lo=start+i,hi=start+radial+1+i;out.index.push(lo,lo+1,hi,lo+1,hi+1,hi);}
  if(cap){const center=vertex(out,b,direction,[.5,.5]);for(let i=0;i<radial;i++)out.index.push(center,start+radial+1+i,start+radial+2+i);}
}
function card(out,anchor,direction,widthAxis,length,width,tile,shade){const center=anchor.clone().addScaledVector(direction,length*.5),across=widthAxis.clone().normalize(),normal=new THREE.Vector3().crossVectors(across,direction).normalize(),start=out.position.length/3,color=new THREE.Color().setRGB(shade*.90,shade,shade*.95);const tileX=(tile%2)*256,tileY=Math.floor(tile/2)*256;
  // The atlas stem begins at the branch anchor; transparent card corners are
  // never used as a planting reference or as collision geometry.
  for(const [sx,sy,u,v]of [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]]){const p=center.clone().addScaledVector(across,sx*width*.5).addScaledVector(direction,sy*length*.5);vertex(out,p,normal,[(tileX+8+u*240)/512,1-(tileY+8+(1-v)*240)/512],color);}out.index.push(start,start+1,start+2,start,start+2,start+3);
}
function finish(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(data.normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(data.color,3));g.setIndex(data.index);return g;}
function makeVariant(index){
  const random=rng(42081+index*793),wood=builder(),needles=builder();
  const wind=index===2?.58:index===3?.18:.10,top=index===5?7.55:8;
  const trunkPoint=y=>new THREE.Vector3(wind*(y/top)**2+Math.sin(y*.8+index)*.055*(y/top),y,Math.cos(y*.65+index)*.045*(y/top));
  let previous=trunkPoint(0);for(let i=1;i<=10;i++){const t=i/10,next=trunkPoint(t*top);tube(wood,previous,next,.14*(1-(i-1)/10)**.8+.012,.14*(1-t)**.8+.012,7,i===10);previous=next;}
  // Bare lower stubs deliberately expose the tapered trunk and rooted structure.
  const stubs=index===3?9:5;for(let i=0;i<stubs;i++){const y=.4+i*.23,angle=i*2.4+index,len=.18+random()*.32,a=trunkPoint(y),b=a.clone().add(new THREE.Vector3(Math.cos(angle)*len,.035,Math.sin(angle)*len));tube(wood,a,b,.025,.009,4,true);}
  const levels=index===1?7:index===4?8:9,start=index===1?.40:index===3?.44:.20;
  let branchCount=0,cardCount=0;
  for(let layer=0;layer<levels;layer++){const t=start+(1-start-.055)*(layer/(levels-1)),y=t*top+(random()-.5)*.12,origin=trunkPoint(y),count=index===3?3:index===4?3:4,phase=layer*2.39996+index*.7;
    for(let branch=0;branch<count;branch++){if((index===1||index===3)&&random()<.17)continue;const angle=phase+branch/count*Math.PI*2+(random()-.5)*.35;
      let reach=(index===1?1.05+Math.sin((t-.4)*Math.PI)*.5:index===3?.9+Math.sin((t-.4)*Math.PI)*.65:index===4?.7:1.45*(1-t*.77))*(.8+random()*.3);
      if(index===2)reach*=Math.cos(angle)>.1?.56:1.08;if(index===5&&branch===2&&layer>5)continue;
      const direction=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle)),mid=origin.clone().addScaledVector(direction,reach*.48),tip=origin.clone().addScaledVector(direction,reach);mid.y+=.10+random()*.06;tip.y+=layer<3?-.13-random()*.12:.08+random()*.10;
      tube(wood,origin,mid,.025*(1-t*.45),.014,4);tube(wood,mid,tip,.014,.0045,4);branchCount++;
      const sparse=index===3||index===1,clusters=sparse?3:4;
      for(let cluster=0;cluster<clusters;cluster++){const u=.24+cluster*(.72/(clusters-1)),anchor=u<.48?new THREE.Vector3().lerpVectors(origin,mid,u/.48):new THREE.Vector3().lerpVectors(mid,tip,clamp01((u-.48)/.52)),sideSign=(cluster+branch)%2?1:-1,twigDirection=direction.clone().applyAxisAngle(UP,sideSign*(.35+random()*.3));anchor.y+=Math.sin(layer*2.1+branch*3.7+cluster*1.9)*.055;twigDirection.y=(layer<3?-.11:.11)+(random()-.5)*.48;twigDirection.normalize();const length=(.39+random()*.22+(1-t)*.13)*1.3,width=length*(.86+random()*.18),twigTip=anchor.clone().addScaledVector(twigDirection,length*.88);
        if(cluster===0)tube(wood,anchor,twigTip,.008,.0025,4);
        const transverse=new THREE.Vector3().crossVectors(twigDirection,UP).normalize().applyAxisAngle(twigDirection,Math.sin(index*1.7+layer*2.1+branch*1.3+cluster*2.4)*.22),vertical=new THREE.Vector3().crossVectors(twigDirection,transverse).normalize(),tile=(branch+cluster+index)%4,shade=.88+random()*.15;
        card(needles,anchor,twigDirection,transverse,length,width,tile,shade);card(needles,anchor,twigDirection,vertical,length,width*(sparse?.95:1.15),tile,shade*.96);cardCount+=2;
        // An end-on spray closes the thin silhouette when a bough points at the camera.
        if(!sparse){const endAnchor=twigTip.clone().addScaledVector(UP,-length*.3);card(needles,endAnchor,UP,transverse,length*.68,width*.94,tile,shade*.95);cardCount++;}
      }
    }
  }
  if(index===5){const a=trunkPoint(top-.18),b=a.clone().add(new THREE.Vector3(-.24,.08,.07));tube(wood,a,b,.025,.012,5,true);}
  const woodGeometry=finish(wood),needleGeometry=finish(needles),geometries=[woodGeometry,needleGeometry];let minY=Infinity,maxY=-Infinity,maxRadius=0;
  for(const g of geometries){const p=g.attributes.position;for(let i=0;i<p.count;i++){minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));maxRadius=Math.max(maxRadius,Math.hypot(p.getX(i),p.getZ(i)));}}
  const horizontalScale=Math.min(1,CANONICAL_RADIUS*.965/maxRadius),verticalScale=CANONICAL_HEIGHT/(maxY-minY);
  for(const g of geometries){g.scale(horizontalScale,verticalScale,horizontalScale);g.translate(0,-minY*verticalScale,0);g.computeBoundingBox();g.boundingBox.expandByScalar(.024);g.computeBoundingSphere();g.boundingSphere.radius+=.03;}
  return {wood:woodGeometry,needles:needleGeometry,name:variantNames[index],branchCount,cardCount,triangles:(wood.index.length+needles.index.length)/3,radius:maxRadius*horizontalScale};
}
const clamp01=x=>Math.max(0,Math.min(1,x));

export function createMountainForest(root,placements=[]){
  const group=new THREE.Group();group.name='Alpine branch-and-needle forest';root.add(group);
  const atlas=needleAtlas(),bark=barkTexture(),timeUniform={value:0},windUniform={value:1};
  const woodMaterial=new THREE.MeshStandardMaterial({color:'#ffffff',map:bark,bumpMap:bark,bumpScale:.032,roughness:.96,metalness:0});
  const leafMaterial=new THREE.MeshStandardMaterial({color:'#ffffff',map:atlas,alphaTest:.45,transparent:false,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.97,metalness:0,vertexColors:true});leafMaterial.shadowSide=THREE.DoubleSide;
  const leafDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:atlas,alphaTest:.45,side:THREE.DoubleSide});leafDepth.alphaToCoverage=true;
  const leafDistance=new THREE.MeshDistanceMaterial({map:atlas,alphaTest:.45,side:THREE.DoubleSide});
  const woodDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  function sway(material){material.onBeforeCompile=shader=>{shader.uniforms.uForestTime=timeUniform;shader.uniforms.uForestWind=windUniform;shader.vertexShader='uniform float uForestTime;uniform float uForestWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nfloat forestPhase=position.y*.85;\n#ifdef USE_INSTANCING\nforestPhase+=instanceMatrix[3].x*.05+instanceMatrix[3].z*.04;\n#endif\ntransformed.x+=sin(uForestTime*.9+forestPhase)*.012*uForestWind*pow(clamp(position.y/8.,0.,1.),2.);`);};material.customProgramCacheKey=()=>`mountain-branch-sway-1`;}for(const m of [woodMaterial,leafMaterial,leafDepth,leafDistance,woodDepth])sway(m);
  const variants=Array.from({length:6},(_,i)=>makeVariant(i)),buckets=Array.from({length:6},()=>[]),selected=placements.slice(0,MAX_TREES);
  selected.forEach((p,i)=>buckets[Math.abs(Math.floor(p.variant??i))%6].push(p));
  let drawCalls=0,triangles=0;const variantsStats=[];
  for(let variant=0;variant<6;variant++){const kit=variants[variant],items=buckets[variant];variantsStats.push({variant,name:kit.name,trees:items.length,branches:kit.branchCount,cards:kit.cardCount,trianglesPerTree:kit.triangles,canonicalRadius:kit.radius});if(!items.length)continue;
    const trunkMesh=new THREE.InstancedMesh(kit.wood,woodMaterial,items.length),leafMesh=new THREE.InstancedMesh(kit.needles,leafMaterial,items.length);trunkMesh.name=kit.name+' / bark and exposed branches';leafMesh.name=kit.name+' / individual needle sprays';trunkMesh.customDepthMaterial=woodDepth;leafMesh.customDepthMaterial=leafDepth;leafMesh.customDistanceMaterial=leafDistance;
    items.forEach((p,i)=>{const height=Math.max(.5,Number(p.height)||8),width=Math.max(.15,Number(p.width)||height*.2);dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rotation??p.ry??0,0);dummy.scale.set(width/CANONICAL_RADIUS,height/CANONICAL_HEIGHT,width/CANONICAL_RADIUS);dummy.updateMatrix();trunkMesh.setMatrixAt(i,dummy.matrix);leafMesh.setMatrixAt(i,dummy.matrix);const variation=.92+((i*17+variant*13)%19)/100;leafMesh.setColorAt(i,new THREE.Color().setRGB(variation,variation,variation));});
    for(const o of [trunkMesh,leafMesh]){o.castShadow=o.receiveShadow=true;o.userData.nocollide='Rooted forest outside the drivable trail, with radius bounded by placement.width.';group.add(o);}drawCalls+=2;triangles+=kit.triangles*items.length;
  }
  const stats={trees:selected.length,requestedTrees:placements.length,variants:6,drawCalls,triangles,atlas:{width:512,height:512,tiles:4,alphaTest:.45,cutoutDepth:true,alphaCoverage:atlas.userData.alphaCoverage},variantDetails:variantsStats};group.userData.forestStats=stats;
  return {root:group,group,stats,update(dt,state={}){timeUniform.value=Number(state.time)||0;const wind=typeof state.wind==='number'?Math.abs(state.wind):Math.hypot(state.wind?.x||0,state.wind?.z||0);windUniform.value=1+Math.min(.5,wind*.15);}};
}
