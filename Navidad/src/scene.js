import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export const DURATION = 24;
const TAU = Math.PI*2;
const clamp = (n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const ease = n=>{n=clamp(n);return n*n*(3-2*n)};
const out = n=>1-Math.pow(1-clamp(n),3);
const mix=(a,b,x)=>a+(b-a)*x;
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const color=c=>new THREE.Color(c);
let seed=209325;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>mix(a,b,rand());
const pick=a=>a[Math.floor(rand()*a.length)];
const mesh=(geo,mat)=>new THREE.Mesh(geo,mat);
const metal=(c,rough=.29,m=.8)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:rough});
const emissive=(c,intensity=2)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:intensity,roughness:.3,metalness:.25});
const radius = h => .07+1.92*Math.pow(1-clamp(h),.86);
const height = h => .63+4.42*h;

// Point-shader: each needle has its own birth time, orbital approach and colour.
// Leaves move from a spiral of golden dust to settled green needles on a branch.
const needleVert = `
 attribute float aBirth; attribute float aPhase; attribute float aSize; attribute float aTip;
 attribute vec3 aColor;
 uniform float uTime; uniform float uPixelRatio; uniform float uScale;
 varying vec3 vColor; varying float vAlpha; varying float vPhase; varying float vTravel;
 void main(){
   float f=clamp((uTime-aBirth)/1.38,0.,1.);
   float e=f*f*(3.-2.*f);
   float q=1.-e;
   vec3 p=position;
   float ang=aPhase+q*5.8;
   p.x=mix(position.x,cos(ang)*(1.4+q*2.6),q);
   p.z=mix(position.z,sin(ang)*(1.4+q*2.6),q);
   p.y+=q*(1.0+0.7*sin(aPhase*4.));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(aSize*uPixelRatio*uScale*(1.+q*.8)/max(1.,-mv.z),1.,8.*uPixelRatio);
   vAlpha=smoothstep(0.,.15,f);
   vColor=mix(aColor,vec3(1.8,.91,.25),q*.92);
   vPhase=aPhase;vTravel=q;
 }`;
const needleFrag=`
 varying vec3 vColor;varying float vAlpha; varying float vPhase; varying float vTravel;
 void main(){
   if(vAlpha<.02)discard;
   vec2 p=gl_PointCoord-.5;
   float a=vPhase; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
   float r=length(p*vec2(1.25,2.35));
   if(r>.53)discard;
   float edge=1.-smoothstep(.28,.53,r);
   vec3 c=vColor*(.82+(.30*(1.-r)));
   gl_FragColor=vec4(c,edge*vAlpha);
 }`;
const glintVert=`
 attribute vec3 aColor;attribute float aPhase;attribute float aSize;attribute float aBirth;
 uniform float uTime;uniform float uAmbient;uniform float uPixelRatio;uniform float uScale;
 varying vec3 vColor;varying float vLight;
 void main(){
  float f=clamp((uTime-aBirth)/.65,0.,1.);
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  float pulse=.7+.28*sin(uAmbient*2.8+aPhase);
  vColor=aColor; vLight=f*pulse;
  gl_PointSize=clamp(aSize*uScale*uPixelRatio/max(1.,-mv.z),2.,75.*uPixelRatio)*(.88+.12*pulse);
 }`;
const glintFrag=`
 varying vec3 vColor;varying float vLight;
 void main(){
  vec2 p=gl_PointCoord-.5;float r=length(p);
  if(r>.5||vLight<.001)discard;
  float halo=pow(max(0.,1.-r*2.),2.7);
  float core=exp(-r*r*180.);
  gl_FragColor=vec4(vColor*(.65+core*1.7),vLight*(halo*.70+core*.70));
 }`;

function makeGeometry(fields) {
 const g=new THREE.BufferGeometry();
 for(const [name,values,size] of fields)g.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
 g.computeBoundingSphere();return g;
}
function cylinderBetween(a,b,r,mat) {
 const dir=b.clone().sub(a);
 const m=mesh(new THREE.CylinderGeometry(r*.48,r,dir.length(),6,1),mat);
 m.position.copy(a.clone().add(b).multiplyScalar(.5));
 m.quaternion.setFromUnitVectors(vec(0,1,0),dir.normalize());return m;
}
function starShape(points=5,outer=.43,inner=.19){
 const shape=new THREE.Shape();
 for(let i=0;i<points*2;i++){const r=i%2?inner:outer,a=Math.PI*.5+i*Math.PI/points;const x=r*Math.cos(a),y=r*Math.sin(a);i?shape.lineTo(x,y):shape.moveTo(x,y)}
 shape.closePath();return shape;
}
function makeGlowTexture(){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.16,'rgba(255,255,255,.85)');g.addColorStop(.38,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,128,128);return new THREE.CanvasTexture(canvas)}
function ring(radius,tube,mat){const m=mesh(new THREE.TorusGeometry(radius,tube,8,128),mat);m.rotation.x=Math.PI/2;return m}

export class ChristmasScene {
 constructor(canvas, host, {reduced=false,onPick=()=>{}}={}) {
  this.canvas=canvas;this.host=host;this.reduced=reduced;this.onPick=onPick;
  this.scene=new THREE.Scene();this.scene.background=color(0x090b18);
  this.scene.fog=new THREE.FogExp2(0x131025,.024);
  this.camera=new THREE.PerspectiveCamera(38,1,.05,100);
  this.camera.position.set(7.1,4.2,11.8);
  this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
  this.renderer.shadowMap.enabled=false;
  this.glowTexture=makeGlowTexture();
  const pmrem=new THREE.PMREMGenerator(this.renderer);
  const room=new RoomEnvironment();
  this.env=pmrem.fromScene(room,.025).texture;
  this.scene.environment=this.env;
  this.scene.environmentIntensity=.55;
  pmrem.dispose();room.dispose();
  this.scene.add(new THREE.HemisphereLight(0xffe4b5,0x4e385e,1.13));
  const key=new THREE.DirectionalLight(0xffdda5,2.45);key.position.set(-5,8,7);this.scene.add(key);
  const rim=new THREE.DirectionalLight(0x9574ff,2.5);rim.position.set(6,7,-6);this.scene.add(rim);
  this.centerLight=new THREE.PointLight(0xffcb75,0,12,1.6);this.centerLight.position.set(0,3,2.5);this.scene.add(this.centerLight);
  this.tree=new THREE.Group();this.scene.add(this.tree);
  this.gifts=new THREE.Group();this.tree.add(this.gifts);
  this.branches=[];this.baubles=[];this.presentList=[];this.ribbons=[];
  this.angle=0;this.dragAngle=0;this.drag=null;this.finish=false;this.manualBurst=-100;
  this.makeStage();this.makeSky();this.makeTree();this.makeGarland();this.makeOrnaments();this.makeLights();this.makeGifts();this.makeCandy();this.makeStar();this.makeFireworks();this.makeTicket();
  // GPU postprocessing brings a soft cinematic glow to lights and the star.
  this.composer=new EffectComposer(this.renderer);
  this.composer.addPass(new RenderPass(this.scene,this.camera));
  this.bloom=new UnrealBloomPass(new THREE.Vector2(800,600),.56,.65,.96);this.composer.addPass(this.bloom);
  this.composer.addPass(new OutputPass());
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);this.resize();
  this.bindPointer();
 }
 makeStage(){
  const base=new THREE.Group();this.scene.add(base);
  const velvet=metal(0x301d41,.65,.33), dark=metal(0x151829,.42,.62), gold=metal(0xc58b43,.25,.83);
  const top=metal(0x151729,.52,.28);
  const cyl=(r1,r2,h,y,m)=>{const v=mesh(new THREE.CylinderGeometry(r1,r2,h,128),m);v.position.y=y;base.add(v)};
  cyl(2.53,2.65,.21,-.46,dark);cyl(2.49,2.53,.12,-.295,gold);cyl(2.44,2.49,.16,-.15,velvet);cyl(2.45,2.45,.065,-.04,top);
  for(const [r,y,t] of [[2.49,-.23,.018],[2.56,-.43,.021],[2.40,.015,.018],[2.10,.006,.008],[1.94,.007,.006]]){
   const x=ring(r,t,gold);x.position.y=y;base.add(x);
  }
  const rimMaterial=emissive(0xffbe59,.7);
  for(let i=0;i<64;i++){
   const a=i*TAU/64,r=2.36;const p=mesh(new THREE.SphereGeometry(.021,5,4),rimMaterial);p.position.set(Math.cos(a)*r,.025,Math.sin(a)*r);base.add(p)
  }
  // Golden engraved radial markings on the stage.
  const coords=[];
  for(let i=0;i<48;i++){const a=i*TAU/48,r=2.12;coords.push(Math.cos(a)*r,.009,Math.sin(a)*r,Math.cos(a)*(r+.07+((i%4===0)?.09:0)),.009,Math.sin(a)*(r+.07+((i%4===0)?.09:0)))}
  base.add(new THREE.LineSegments(makeGeometry([['position',coords,3]]),new THREE.LineBasicMaterial({color:0xa58365,transparent:true,opacity:.75})));
  this.platform=base;
  // Wide decorative rings, tilted behind the tree like a clockwork observatory.
  this.halo=new THREE.Group();this.halo.position.set(0,2.6,-3.0);this.scene.add(this.halo);
  const haloMat=metal(0xcaa36d,.38,.7);
  for(const [rad,t,z] of [[3.35,.014,0],[3.51,.023,-.05],[3.69,.008,-.12]]){
   const h=mesh(new THREE.TorusGeometry(rad,t,8,160),haloMat);h.position.z=z;this.halo.add(h);
  }
  for(let i=0;i<60;i++){
   const a=i*TAU/60,r=3.52,l=i%5===0?.13:.065;
   const mark=cylinderBetween(vec(Math.cos(a)*r,Math.sin(a)*r,-.035),vec(Math.cos(a)*(r+l),Math.sin(a)*(r+l),-.035),.008,haloMat);this.halo.add(mark)
  }
  this.halo.rotation.y=.22;
  // Low soft glow draws a visual pool below the platform.
  const glowMat=new THREE.SpriteMaterial({map:this.glowTexture,color:0x9b72e2,transparent:true,opacity:.23,depthWrite:false,blending:THREE.AdditiveBlending});
  const glow=new THREE.Sprite(glowMat);glow.scale.set(10,4,1);glow.position.set(0,.1,-4);this.scene.add(glow);
  for(const [x,y,z,s,c,o] of [[-2.8,3.7,-6,11,0x8450bc,.27],[3.7,2.8,-7,12,0x405ba0,.24],[0,4.2,-5.5,10,0x3c805e,.14]]){
   const nebula=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:c,opacity:o,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending}));nebula.scale.set(s,s*.75,1);nebula.position.set(x,y,z);this.scene.add(nebula);
  }
 }
 makeSky(){
  const pos=[],col=[],sizes=[],phase=[];
  for(let i=0;i<490;i++){
   const x=range(-9,9),y=range(-1.4,10),z=range(-12,-3);pos.push(x,y,z);
   const c=color(pick([0xffd998,0xb2b0f9,0xe7e7ff,0xd9978a]));col.push(c.r*1.7,c.g*1.7,c.b*1.7);sizes.push(range(1,4));phase.push(range(0,TAU))
  }
  const g=makeGeometry([['position',pos,3],['aColor',col,3],['aSize',sizes,1],['aPhase',phase,1],['aBirth',new Array(sizes.length).fill(-1),1]]);
  const m=new THREE.ShaderMaterial({vertexShader:glintVert,fragmentShader:glintFrag,uniforms:{uTime:{value:30},uAmbient:{value:0},uPixelRatio:{value:1},uScale:{value:60}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});this.sky=new THREE.Points(g,m);this.scene.add(this.sky);
  this.snowGeo=new THREE.BufferGeometry();const sp=[],ss=[];
  for(let i=0;i<210;i++){sp.push(range(-6,6),range(-.1,8),range(-4,6));ss.push(range(.25,.8))}
  this.snowSpeed=ss;this.snowGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  this.snow=new THREE.Points(this.snowGeo,new THREE.PointsMaterial({color:0xffe4bc,size:.042,map:this.glowTexture,transparent:true,opacity:.78,depthWrite:false,blending:THREE.AdditiveBlending}));this.scene.add(this.snow);
 }
 makeTree(){
  const pos=[],birth=[],phase=[],size=[],tip=[],col=[];
  const leaves=[0x123b32,0x216346,0x286e4a,0x359557,0x3ea66c,0x64ad75,0x7ebc85,0x195044];
  const bark=metal(0x432f29,.90,.01);
  this.trunk=mesh(new THREE.CylinderGeometry(.075,.22,.92,12),bark);this.trunk.position.y=.45;this.tree.add(this.trunk);
  // Each branch is an actual spine with clusters of radiating side shoots.
  // Staggered whorls produce a full, irregular tree, not simply a cone.
  for(let level=0;level<14;level++){
   const h=.025+level*.068;
   const n=Math.round(mix(15,7,h)),levelAngle=level*2.399;
   for(let j=0;j<n;j++){
    const a=levelAngle+j*TAU/n+range(-.13,.13);
    const len=radius(h)*range(.80,1.10),dy=range(-.16,.09)+.13*h,y=height(h)+range(-.09,.09);
    const spine=t=>vec(Math.cos(a)*len*t,y+dy*t+.15*t*t,Math.sin(a)*len*t);
    const st=spine(.08),end=spine(1);
    const branchGroup=new THREE.Group();branchGroup.position.copy(st);
    const stem=cylinderBetween(vec(),end.clone().sub(st),Math.max(.006,.022*(1-h)),bark);branchGroup.add(stem);
    branchGroup.userData.birth=2.1+level*.43+range(0,.6);this.branches.push(branchGroup);this.tree.add(branchGroup);
    // Needle clouds along branch and tapered side shoots.
    const per=Math.round(mix(230,120,h));
    for(let k=0;k<per;k++){
     const t=Math.pow(rand(),.83),p=spine(t),side=rand()<.5?-1:1;
     const sideLen=(1-t)*range(.14,.30)+.042;
     const angle=a+side*range(.95,1.65),q=range(0,1);
     p.x+=Math.cos(angle)*sideLen*q;p.z+=Math.sin(angle)*sideLen*q;p.y+=range(-.14,.15)*(1-.45*h)+.065*q;
     let c=color(pick(leaves));c.multiplyScalar(range(.63,1.2));
     pos.push(p.x,p.y,p.z);birth.push(2.0+level*.48+t*1.1+range(0,.9));phase.push(range(0,TAU));size.push(range(.64,1.20));tip.push(q);col.push(c.r,c.g,c.b)
    }
   }
  }
  // Soft dense central foliage and the tapered top.
  for(let i=0;i<8500;i++){
   const h=range(.03,.999),a=range(0,TAU);
   const r=radius(h)*Math.sqrt(rand())*(.55+(.14*Math.sin(h*TAU*14)));
   const p=vec(Math.cos(a)*r,height(h)+range(-.065,.065),Math.sin(a)*r),c=color(pick(leaves)).multiplyScalar(range(.67,1.12));
   pos.push(p.x,p.y,p.z);birth.push(2.0+h*6.7+range(0,1));phase.push(range(0,TAU));size.push(range(.62,1.05));tip.push(0);col.push(c.r,c.g,c.b)
  }
  this.needleCount=birth.length;
  const g=makeGeometry([['position',pos,3],['aBirth',birth,1],['aPhase',phase,1],['aSize',size,1],['aTip',tip,1],['aColor',col,3]]);
  this.needleMaterial=new THREE.ShaderMaterial({vertexShader:needleVert,fragmentShader:needleFrag,uniforms:{uTime:{value:-1},uPixelRatio:{value:1},uScale:{value:45}},transparent:true,depthWrite:true});
  this.needles=new THREE.Points(g,this.needleMaterial);this.needles.frustumCulled=false;this.tree.add(this.needles);
 }
 makeGarland(){
  // A 3D tube is revealed along its length, like spun golden sugar.
  const points=[];const segments=420;
  for(let i=0;i<=segments;i++){const h=.035+.89*i/segments,a=h*TAU*5.15,r=radius(h)*.94+.05;points.push(vec(Math.cos(a)*r,height(h)+.015,Math.sin(a)*r))}
  const path=new THREE.CatmullRomCurve3(points);
  const geometry=new THREE.TubeGeometry(path,segments,.030,7,false);
  this.garland=mesh(geometry,metal(0xe6b85d,.25,.85));this.tree.add(this.garland);
  const p=[],b=[],c=[],s=[],ph=[];
  for(let i=0;i<190;i++){const t=i/189,o=path.getPoint(t),cc=color(0xffdc84).multiplyScalar(2.2);p.push(o.x,o.y+.007,o.z);c.push(cc.r,cc.g,cc.b);s.push(.45);b.push(8.5+t*4.1);ph.push(i*.6)}
  this.garlandGlow=this.createGlints(p,c,s,ph,b);this.tree.add(this.garlandGlow);
 }
 createGlints(pos,col,sizes,phase,birth){
  const g=makeGeometry([['position',pos,3],['aColor',col,3],['aSize',sizes,1],['aPhase',phase,1],['aBirth',birth,1]]);
  const m=new THREE.ShaderMaterial({vertexShader:glintVert,fragmentShader:glintFrag,uniforms:{uTime:{value:-1},uAmbient:{value:0},uPixelRatio:{value:1},uScale:{value:45}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  return new THREE.Points(g,m);
 }
 makeOrnaments(){
  const colors=[0xb91536,0xf1ad59,0xefe0e3,0x704aab,0x8e1641,0xf5c36b];
  const ornamentGeo=new THREE.SphereGeometry(1,22,14),capGeo=new THREE.CylinderGeometry(.22,.25,.22,10);
  const gold=metal(0xebca79,.2,.9);
  for(let i=0;i<52;i++){
   const h=.055+.82*(i+.5)/52,a=i*2.39996+range(-.13,.13),r=radius(h)*.93+.035;
   const size=range(.078,.132)*(1-.27*h),target=vec(Math.cos(a)*r,height(h)-.065,Math.sin(a)*r);
   const g=new THREE.Group();const sphere=mesh(ornamentGeo,metal(colors[i%colors.length],.16,.74));g.add(sphere);
   const cap=mesh(capGeo,gold);cap.position.y=1.065;g.add(cap);
   if(i%3===0){
    const stripe=mesh(new THREE.TorusGeometry(.995,.036,6,32),gold);stripe.rotation.x=Math.PI/2;g.add(stripe);
   }
   if(i%7===0){
    const star=mesh(new THREE.OctahedronGeometry(.26),gold);star.position.z=.985;g.add(star);
   }
   g.rotation.set(range(-.18,.18),range(0,TAU),range(-.15,.15));g.scale.setScalar(size);g.visible=false;
   g.userData={index:i,target,birth:11.8+i/52*4.0,size,sphere,a};
   sphere.userData.ornament=i;this.baubles.push(g);this.tree.add(g)
  }
 }
 makeLights(){
  const pos=[],col=[],size=[],phase=[],birth=[];
  for(let i=0;i<300;i++){
   const h=range(.04,.96),a=range(0,TAU),r=radius(h)*range(.80,1.02)+.02,cc=color(pick([0xffd17a,0xfff0ca,0xff9c59,0xe2b3ff])).multiplyScalar(range(1.5,2.4));
   pos.push(Math.cos(a)*r,height(h),Math.sin(a)*r);col.push(cc.r,cc.g,cc.b);size.push(range(.85,1.65));phase.push(range(0,TAU));birth.push(15.0+h*1.8+range(0,.75))
  }
  this.lights=this.createGlints(pos,col,size,phase,birth);this.tree.add(this.lights);
 }
 makeGifts(){
  const giftMaterials=[metal(0x8e2444,.45,.18),metal(0x233c5e,.4,.3),metal(0xcda04b,.4,.48),metal(0x326348,.48,.22),metal(0x55366e,.48,.23)];
  const ribbonMat=metal(0xffd987,.23,.85);
  for(let i=0;i<7;i++){
   const a=i*TAU/7+.24,r=range(1.39,1.93),w=range(.40,.68),h=range(.34,.59),d=range(.39,.59);
   const gift=new THREE.Group();
   const body=mesh(new THREE.BoxGeometry(w,h,d),giftMaterials[i%giftMaterials.length]);body.position.y=h*.5;gift.add(body);
   const lid=mesh(new THREE.BoxGeometry(w*1.035,.075,d*1.035),giftMaterials[i%giftMaterials.length]);lid.position.y=h+.025;gift.add(lid);
   const ribbon1=mesh(new THREE.BoxGeometry(w*.20,h+.11,d*1.051),ribbonMat);ribbon1.position.y=h*.5+.02;gift.add(ribbon1);
   const ribbon2=mesh(new THREE.BoxGeometry(w*1.051,h+.11,d*.19),ribbonMat);ribbon2.position.y=h*.5+.02;gift.add(ribbon2);
   const ribbonCenter=mesh(new THREE.SphereGeometry(.045,10,8),ribbonMat);ribbonCenter.position.y=h+.12;gift.add(ribbonCenter);
   for(const side of [-1,1]){
    const loop=mesh(new THREE.TorusGeometry(.105,.022,8,32),ribbonMat);loop.scale.set(1,.47,1);loop.position.set(side*.10,h+.12,0);loop.rotation.set(.18,0,side*.42);gift.add(loop);
   }
   gift.userData={target:vec(Math.cos(a)*r,.035,Math.sin(a)*r),rotation:a+.6,birth:17.0+i*.39};
   gift.visible=false;this.gifts.add(gift);this.presentList.push(gift)
  }
 }
 makeCandy(){
  this.candies=[];
  // Curved sugar-cane geometry with a true spiral of ruby and cream.
  const pathPoints=[vec(0,0,0),vec(0,.35,0),vec(0,.72,0),vec(0,1.03,0)];
  for(let i=0;i<=16;i++){const a=Math.PI-i/16*Math.PI;pathPoints.push(vec(.21+.21*Math.cos(a),1.03+.21*Math.sin(a),0))}
  const path=new THREE.CatmullRomCurve3(pathPoints),segments=96,radial=12;
  const g=new THREE.TubeGeometry(path,segments,.057,radial,false),colors=[];
  const red=color(0xbb1c3f),cream=color(0xffe5b9);
  for(let i=0;i<=segments;i++)for(let j=0;j<=radial;j++){const c=Math.sin(i*.48+j/radial*TAU*2)>-.10?red:cream;colors.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.12,roughness:.23});
  for(let i=0;i<3;i++){
   const a=[.35,2.45,4.55][i],r=2.09,gp=new THREE.Group();gp.position.set(Math.cos(a)*r,.027,Math.sin(a)*r);
   const cane=mesh(g,mat);gp.add(cane);gp.rotation.y=a+1;gp.rotation.z=(i%2?.13:-.09);
   gp.userData.birth=18.4+i*.27;this.tree.add(gp);this.candies.push(gp);
  }
 }
 makeStar(){
  const g=new THREE.Group();
  const shape=starShape();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.032,bevelThickness:.04,curveSegments:1});
  geo.translate(0,0,-.05);
  const m=mesh(geo,[emissive(0xffcb64,.55),metal(0xce8f38,.16,.88)]);g.add(m);
  // A luminous center and tiny faceted accents.
  const core=mesh(new THREE.OctahedronGeometry(.15),emissive(0xffdf95,1.3));core.scale.z=.6;g.add(core);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:0xffbc57,opacity:.69,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(1.85,1.85,1);g.add(glow);glow.position.z=-.1;
  this.star=g;this.starGlow=glow;this.scene.add(g);g.visible=false;
 }
 makeTicket(){
  // An unopened, levitating gift on the stage before the cinematic begins.
  const g=new THREE.Group(),purple=metal(0x54294e,.39,.35),gold=metal(0xe4b36a,.24,.85);
  const box=mesh(new THREE.BoxGeometry(.93,.76,.93),purple);box.position.y=.40;g.add(box);
  const lid=mesh(new THREE.BoxGeometry(.99,.14,.99),purple);lid.position.y=.82;g.add(lid);
  const r1=mesh(new THREE.BoxGeometry(.16,.98,.995),gold);r1.position.y=.42;g.add(r1);
  const r2=mesh(new THREE.BoxGeometry(.995,.98,.16),gold);r2.position.y=.42;g.add(r2);
  for(const side of [-1,1]){const bow=mesh(new THREE.TorusGeometry(.22,.035,8,40),gold);bow.scale.set(1,.53,1);bow.position.set(.21*side,.99,0);bow.rotation.z=side*.45;g.add(bow)}
  this.ticket=g;this.scene.add(g);
  this.seedGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:0xffd799,opacity:.85,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.seedGlow.scale.set(.01,.01,1);this.scene.add(this.seedGlow);
  this.seedPoint=mesh(new THREE.IcosahedronGeometry(.045,1),emissive(0xfff0b3,3.2));this.scene.add(this.seedPoint);
 }
 makeFireworks(){
  const count=1600,p=[],v=[],colors=[],birth=[],sizes=[];
  // Hand-authored events: a seed flash, a sugar-spun ribbon shower and a finale.
  const events=[{t:1.1,c:[0,.95,0],n:170},{t:8.1,c:[0,4.7,0],n:150},{t:12.5,c:[0,3.2,0],n:120},{t:20.7,c:[0,5.45,0],n:360},{t:21.7,c:[-2.4,4.3,-1.5],n:250},{t:22.25,c:[2.4,4.7,-1.2],n:250},{t:22.9,c:[0,6.3,-2.5],n:300}];
  for(const e of events)for(let i=0;i<e.n;i++){
   const a=range(0,TAU),u=range(-1,1),l=range(.45,2.35),r=Math.sqrt(1-u*u);
   p.push(...e.c);v.push(Math.cos(a)*r*l,u*l,Math.sin(a)*r*l);
   const cc=color(pick([0xffd178,0xffedbf,0xff9e8b,0xdcb4ff,0xffffff])).multiplyScalar(range(1.2,2));colors.push(cc.r,cc.g,cc.b);birth.push(e.t+range(0,.22));sizes.push(range(.55,1.32))
  }
  this.fireworksCount=birth.length;
  const geometry=makeGeometry([['position',p,3],['aVelocity',v,3],['aColor',colors,3],['aBirth',birth,1],['aSize',sizes,1]]);
  const material=new THREE.ShaderMaterial({vertexShader:`
   attribute vec3 aVelocity;attribute vec3 aColor;attribute float aBirth;attribute float aSize;
   uniform float uTime;uniform float uEncore;uniform float uPixelRatio;uniform float uScale;
   varying vec3 vColor;varying float vAlpha;
   void main(){
    float t=uTime-aBirth;
    if(uEncore>=0.&&aBirth>20.)t=uEncore-(aBirth-20.7);
    float e=max(t,0.);vec3 p=position+aVelocity*(1.-exp(-e*1.35))*1.7;
    p.y-=.39*e*e;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
    vAlpha=step(0.,t)*max(0.,1.-e/2.7);vColor=aColor;
    gl_PointSize=clamp(aSize*uPixelRatio*uScale/max(1.,-mv.z),2.,14.);
   }`,fragmentShader:`
    varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);if(r>.5||vAlpha<.01)discard;gl_FragColor=vec4(vColor,(1.-smoothstep(.08,.5,r))*vAlpha);}
   `,uniforms:{uTime:{value:-1},uEncore:{value:-1},uPixelRatio:{value:1},uScale:{value:45}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  this.fireworks=new THREE.Points(geometry,material);this.fireworks.frustumCulled=false;this.scene.add(this.fireworks)
 }
 resize(){
  const {width,height}=this.host.getBoundingClientRect();
  if(width<2||height<2)return;
  this.width=width;this.height=height;const mobile=width<520;
  this.pixelRatio=Math.min(window.devicePixelRatio||1,mobile?1.35:1.6);
  this.renderer.setPixelRatio(this.pixelRatio);this.renderer.setSize(width,height,false);
  this.composer.setPixelRatio(this.pixelRatio);this.composer.setSize(width,height);
  this.camera.aspect=width/height;this.camera.fov=mobile?42:38;this.camera.updateProjectionMatrix();
  const pscale=height*.092;
  for(const o of [this.needles,this.lights,this.garlandGlow,this.sky,this.fireworks]){o.material.uniforms.uPixelRatio.value=this.pixelRatio;o.material.uniforms.uScale.value=pscale}
 }
 bindPointer(){
  const el=this.canvas,raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  el.addEventListener('pointerdown',e=>{if(this.finish){this.drag={x:e.clientX,y:e.clientY,last:e.clientX,moved:false};try{el.setPointerCapture(e.pointerId)}catch{}}});
  el.addEventListener('pointermove',e=>{if(!this.drag)return;const dx=e.clientX-this.drag.last;this.drag.last=e.clientX;if(Math.abs(e.clientX-this.drag.x)>7)this.drag.moved=true;if(this.drag.moved)this.dragAngle+=dx*.008});
  const stop=e=>{if(!this.drag)return;let d=this.drag;this.drag=null;if(d.moved||!this.finish||e.type==='pointercancel')return;const r=el.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,this.camera);const hit=raycaster.intersectObjects(this.baubles.map(x=>x.userData.sphere),false);if(hit.length)this.onPick(hit[0].object.userData.ornament)};
  el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);
 }
 encore(ambient){this.manualBurst=ambient}
 update(t,ambient,dt){
  const idle=t<0,ended=t>=DURATION;
  this.finish=ended;
  const time=idle?-1:t,animTime=idle?0:t;
  // Responsive orbit: slow movement for a cinematic perspective, draggable after the finale.
  const mobile=this.width/this.height<.9;
  const distance=mobile?13.40:12.80;
  const cinematic=idle?-.18:mix(-.35,.24,ease(animTime/24));
  const a=(this.reduced?0:cinematic+Math.sin(ambient*.14)*.065)+this.dragAngle;
  const zoom=idle?1.04:mix(1.14,1,ease(animTime/5))*mix(1,.97,ease((animTime-19)/5));
  this.camera.position.set(Math.sin(a)*distance*zoom,3.85+Math.cos(ambient*.20)*.075,Math.cos(a)*distance*zoom);
  this.camera.lookAt(0,2.60,0);
  this.halo.rotation.z=this.reduced?0:ambient*.024;
  this.halo.rotation.y=-.12;
  this.tree.rotation.y=this.reduced?0:ambient*.13;
  this.ticket.visible=idle||time<1.8;
  this.ticket.position.y=(idle?.36+.12*Math.sin(ambient*1.6):.36+out(time/1.6)*.8);
  this.ticket.scale.setScalar(idle?1.15:1.15*(1-ease(time/1.65)));
  this.ticket.rotation.y=ambient*.36;this.ticket.rotation.z=Math.sin(ambient*1.4)*.04;
  this.seedGlow.visible=!idle&&time<3.3;
  this.seedGlow.scale.setScalar(!idle?Math.max(.01,Math.sin(clamp(time/3.3)*Math.PI)*2.7):.01);
  this.seedGlow.position.set(0,.65+out(time/3.2)*2.4,0);this.seedPoint.visible=this.seedGlow.visible;this.seedPoint.position.copy(this.seedGlow.position);
  this.trunk.visible=time>.65;this.trunk.scale.y=Math.max(.001,out((time-.65)/1.5));this.trunk.position.y=.02+.45*this.trunk.scale.y;
  for(const b of this.branches){const f=out((time-b.userData.birth)/1.1);b.visible=f>.001;b.scale.setScalar(Math.max(.001,f))}
  this.needleMaterial.uniforms.uTime.value=time;
  const ribbonProgress=clamp((time-8.5)/4.1);
  const drawCount=Math.floor(this.garland.geometry.index.count*ribbonProgress/42)*42;
  this.garland.geometry.setDrawRange(0,drawCount);this.garland.visible=ribbonProgress>0;
  for(const points of [this.garlandGlow,this.lights]){points.material.uniforms.uTime.value=time;points.material.uniforms.uAmbient.value=ambient;points.visible=time>8}
  for(const b of this.baubles){const {target,birth,size,a}=b.userData,f=out((time-birth)/1.15);b.visible=f>0;const d=1-f;b.position.set(target.x+d*Math.cos(a+2.2*d)*1.4,target.y+d*2.2,target.z+d*Math.sin(a+2.2*d)*1.4);b.scale.setScalar(Math.max(.001,size*f));b.rotation.y=.3+Math.sin(ambient*.55+a)*.2}
  for(const g of this.presentList){const {target,rotation,birth}=g.userData,f=out((time-birth)/.85);g.visible=f>0;g.position.copy(target);g.position.y+=Math.sin(f*Math.PI)*.48;g.rotation.y=rotation+(1-f)*1.5;g.scale.setScalar(Math.max(.001,f))}
  for(const candy of this.candies){const f=out((time-candy.userData.birth)/.6);candy.visible=f>0;candy.scale.setScalar(Math.max(.001,f))}
  const sf=out((time-19.4)/1.48);this.star.visible=sf>0;this.star.position.set((1-sf)*1.8,5.38+(1-sf)*1.9,0);this.star.rotation.y=this.camera.rotation.y+.17*Math.sin(ambient*.9)+(1-sf)*6.0;this.star.scale.setScalar(Math.max(.001,sf));this.starGlow.material.opacity=.48+.08*Math.sin(ambient*2);
  this.centerLight.intensity=mix(0,3.4,ease((time-15)/3));
  this.sky.material.uniforms.uAmbient.value=ambient;
  this.fireworks.material.uniforms.uTime.value=time;
  const encore=ambient-this.manualBurst;this.fireworks.material.uniforms.uEncore.value=encore>=0&&encore<5?encore:-1;
  if(!this.reduced){const p=this.snowGeo.attributes.position.array;for(let i=0;i<this.snowSpeed.length;i++){p[3*i+1]-=dt*this.snowSpeed[i];p[3*i]+=Math.sin(ambient*.7+i)*dt*.10;if(p[3*i+1]<-.2)p[3*i+1]=8.3}this.snowGeo.attributes.position.needsUpdate=true}
  this.composer.render()
 }
}
