(()=>{'use strict';
const mount=document.querySelector('#tree-canvas'),stage=document.querySelector('#tree-stage'),tip=document.querySelector('#tree-tip'),reset=document.querySelector('#tree-reset'),orbit=document.querySelector('#tree-orbit'),mode=document.querySelector('#tree-mode');if(!mount||!mode)return;
let start=null,running=false;
mode.addEventListener('click',()=>{if(running){running=false;mode.textContent='开启 3D';mode.setAttribute('aria-pressed','false');stage.dataset.scene='photo';mount.hidden=true;reset.disabled=true;orbit.disabled=true;tip.textContent='静景 · 可切换到 3D 探索';start?.(false);return;}running=true;mode.textContent='返回静景';mode.setAttribute('aria-pressed','true');stage.dataset.scene='3d';mount.hidden=false;if(start){start=(on)=>{active=on;if(on){resize();syncMotion();}else if(frame){cancelAnimationFrame(frame);frame=0;}};
reset.disabled=false;orbit.disabled=false;tip.textContent='拖动旋转 · 滚轮或双指缩放';start(true);return;}try{init()}catch{fallback()}});
function init(){

if(!window.THREE||!THREE.OrbitControls){fallback();return}
const V=THREE.Vector3;
let rseed=6929;const random=()=>((rseed=Math.imul(1664525,rseed)+1013904223|0)>>>0)/4294967296;
const rand=(a,b)=>a+(b-a)*random(),up=new V(0,1,0),motion=matchMedia('(prefers-reduced-motion: reduce)');
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});}catch{fallback();return}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;mount.append(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();active=false});
const scene=new THREE.Scene();scene.background=new THREE.Color(0xaecaad);scene.fog=new THREE.FogExp2(0xb0cbb4,.046);
const camera=new THREE.PerspectiveCamera(42,1,.1,145),controls=new THREE.OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.065;controls.enablePan=false;controls.autoRotateSpeed=.38;controls.minDistance=8.5;controls.maxDistance=32;controls.minPolarAngle=.8;controls.maxPolarAngle=1.50;controls.rotateSpeed=.72;controls.zoomSpeed=.65;
const light=new THREE.DirectionalLight(0xffdfaa,2.05);light.position.set(-7,13,5);light.castShadow=true;Object.assign(light.shadow.camera,{left:-7,right:7,top:8,bottom:-7,near:.5,far:33});light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.028;scene.add(light,new THREE.HemisphereLight(0xe4f9ff,0x50452d,1.74));const bounce=new THREE.DirectionalLight(0xc7eaf9,.34);bounce.position.set(9,5,-6);scene.add(bounce);
const groundY=(x,z)=>.105*Math.sin(x*.35+z*.41)+.064*Math.cos(x*.85-z*.7)-.035;
function texture(kind){
 const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');
 ctx.fillStyle=kind==='bark'?'#52412b':'#555a36';ctx.fillRect(0,0,256,256);
 for(let i=0;i<5000;i++){
  const x=rand(0,256),y=rand(0,256),a=rand(.04,.32);
  if(kind==='bark'){
   ctx.strokeStyle=i%3?'rgba(25,18,11,'+a+')':'rgba(196,153,97,'+a+')';ctx.lineWidth=rand(.35,2.4);ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+rand(-4,4),y+8,x+rand(-5,5),y+rand(15,32),x+rand(-3,3),y+rand(22,86));ctx.stroke();
  }else{ctx.fillStyle=i%3?'rgba(20,38,12,'+a+')':'rgba(150,136,74,'+a+')';ctx.fillRect(x,y,rand(1,7),rand(.4,2.5));}
 }
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
const gt=texture('soil'),bt=texture('bark');gt.repeat.set(24,24);
const turf=new THREE.PlaneGeometry(125,125,75,75);turf.rotateX(-Math.PI/2);const v=turf.attributes.position;
for(let i=0;i<v.count;i++)v.setY(i,groundY(v.getX(i),v.getZ(i)));turf.computeVertexNormals();
const land=new THREE.Mesh(turf,new THREE.MeshStandardMaterial({map:gt,color:0x9b9a77,roughness:1}));land.receiveShadow=true;scene.add(land);
const wood=new THREE.MeshStandardMaterial({map:bt,bumpMap:bt,bumpScale:.095,color:0xc5a37a,roughness:.94});
const leafMat=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:.83,metalness:0});
const limestone=new THREE.MeshStandardMaterial({color:0xa39b81,roughness:1});
const leafGeometry=new THREE.BufferGeometry();
leafGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.28,.27,0,-.32,.60,.01,0,1,0,.31,.58,.01,.27,.25,0,0,.48,.13],3));
leafGeometry.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leafGeometry.computeVertexNormals();
function tube(points,rb,rt,detail=9,radial=6,material=wood){
 const curve=new THREE.CatmullRomCurve3(points);const geo=new THREE.TubeGeometry(curve,detail,1,radial,false),p=geo.attributes.position;
 for(let a=0;a<=detail;a++){
  const t=a/detail,center=curve.getPointAt(t),r=rt+(rb-rt)*Math.pow(1-t,1.08);
  for(let b=0;b<=radial;b++){const j=a*(radial+1)+b;let xx=p.getX(j)-center.x,yy=p.getY(j)-center.y,zz=p.getZ(j)-center.z;
   const bump=1+.095*Math.sin(b*Math.PI*2/radial*3+a*.63);p.setXYZ(j,center.x+xx*r*bump,center.y+yy*r*bump,center.z+zz*r*bump);}
 }
 geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,material);mesh.castShadow=rb>.05;mesh.receiveShadow=rb>.07;scene.add(mesh);return curve;
}
const clusters=[];
const barkBase=new V(0,groundY(0,0)-.04,0);
const trunk=tube([barkBase,new V(.11,1.2,-.10),new V(-.22,2.75,.06),new V(.00,4.45,-.20),new V(.13,6.32,-.12),new V(.33,7.47,-.32)],.61,.038,37,13);
for(let n=0;n<10;n++){
 const a=n*6.283/10+rand(-.25,.25),dist=rand(1.05,1.88),x=Math.cos(a)*dist,z=Math.sin(a)*dist;
 tube([new V(.18*Math.cos(a),rand(.20,.61),.18*Math.sin(a)),new V(x*.42,.17,z*.42),new V(x*.78,groundY(x*.78,z*.78)+.05,z*.78),new V(x,groundY(x,z)-.07,z)],rand(.13,.25),.012,10,7);
}
function grow(from,az,lean,len,r,level,rich){
 const d=new V(Math.cos(az)*Math.sin(lean),Math.cos(lean),Math.sin(az)*Math.sin(lean));const lateral=new V(-Math.sin(az),0,Math.cos(az));
 const to=from.clone().addScaledVector(d,len).addScaledVector(lateral,rand(-.25,.25)*len).addScaledVector(up,rand(.03,.15)*len);
 const p1=from.clone().lerp(to,.38).addScaledVector(lateral,rand(-.13,.13)*len).addScaledVector(up,-.055*len);
 const p2=from.clone().lerp(to,.68).addScaledVector(lateral,rand(-.15,.15)*len).addScaledVector(up,.045*len);
 const curve=tube([from,p1,p2,to],r,Math.max(.006,r*.25),level>1?11:5,level>1?7:4);
 if(level===0){clusters.push({to,scale:Math.min(.85,Math.max(.32,len*.77)),rich,dir:d});return}
 const forks=level>1?3:3;
 for(let j=0;j<forks;j++){const at=.47+j*.21+rand(-.039,.038),f=curve.getPoint(Math.min(at,.98)),sign=j===1?-1:1;
  grow(f,az+sign*rand(.32,.95)+(j===2?-.28:0),Math.min(1.63,Math.max(.29,lean+rand(-.28,.19))),len*rand(.48,.72)*(j===2?.85:1),r*rand(.34,.55),level-1,rich+rand(-.08,.09));}
 if(level===1)clusters.push({to:to.clone(),scale:len*.57,rich,dir:d});
}
for(let j=0;j<15;j++){
 const y=.36+j*.037,from=trunk.getPoint(y),az=j*2.39996+rand(-.23,.23),len=(3.0*Math.sin(.88+j*.125)+.74)*rand(.86,1.14);
 grow(from,az,rand(.77,1.22),len,Math.max(.085,.24-j*.011),2,rand(.10,.75));
}
const obj=new THREE.Object3D(),leaf=new THREE.InstancedMesh(leafGeometry,leafMat,clusters.length*68);leaf.castShadow=true;leaf.receiveShadow=false;
let index=0;const palette=[0x435631,0x506938,0x657944,0x778a4b,0x89994e,0xa0a55b].map(c=>new THREE.Color(c));
for(const c of clusters){
 const scal=c.scale;for(let j=0;j<68;j++){
 const a=rand(0,Math.PI*2),b=rand(-1,1),rr=Math.cbrt(random()),s=Math.sqrt(1-b*b);
 obj.position.set(c.to.x+Math.cos(a)*s*rr*scal*1.28,c.to.y+b*rr*scal*.73,c.to.z+Math.sin(a)*s*rr*scal*1.23);
 obj.rotation.set(rand(-1.6,1.6),rand(0,6.28),rand(-2.4,2.4));const k=rand(.075,.23);obj.scale.set(k*rand(.82,1.25),k,1);obj.updateMatrix();leaf.setMatrixAt(index,obj.matrix);
 const tone=palette[Math.max(0,Math.min(palette.length-1,Math.floor(rand(0,4.1)+c.rich)))].clone();tone.multiplyScalar(rand(.70,1.18));leaf.setColorAt(index++,tone);
 }}
scene.add(leaf);
const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.10,0,0,.1,0,0,.045,.63,.10, -.03,0,-.06,.09,0,.02,-.11,.47,.05, -.10,0,.01,.06,0,.035,.17,.40,-.1],3));grassGeo.computeVertexNormals();
const grass=new THREE.InstancedMesh(grassGeo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,color:0xffffff,roughness:1}),3050);grass.receiveShadow=true;
for(let i=0;i<grass.count;i++){const a=rand(0,6.28),rr=rand(.8,15),x=Math.cos(a)*rr,z=Math.sin(a)*rr,k=rand(.19,.63)*(rr<1.55?.13:1);obj.position.set(x,groundY(x,z)-.025,z);obj.scale.set(k,rand(.3,.9)*k,1);obj.rotation.set(0,rand(0,6.28),0);obj.updateMatrix();grass.setMatrixAt(i,obj.matrix);grass.setColorAt(i,new THREE.Color(i%4?0x69784a:0x465437).multiplyScalar(rand(.65,1.22)));}
scene.add(grass);
const rock=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),limestone,48);rock.castShadow=true;rock.receiveShadow=true;
for(let i=0;i<rock.count;i++){const a=rand(0,6.28),rr=rand(1.1,15),x=Math.cos(a)*rr,z=Math.sin(a)*rr,k=rand(.047,.32);obj.position.set(x,groundY(x,z)+k*.09,z);obj.scale.set(k*rand(.7,1.6),k*rand(.3,.66),k);obj.rotation.set(rand(0,3),rand(0,3),rand(0,3));obj.updateMatrix();rock.setMatrixAt(i,obj.matrix);}
scene.add(rock);
const pineBark=new THREE.MeshStandardMaterial({color:0x435342,roughness:1}),pineGeo=new THREE.ConeGeometry(1,1,7,1);
for(let i=0;i<73;i++){const a=rand(0,6.28),rr=rand(11,44),x=Math.cos(a)*rr,z=Math.sin(a)*rr,h=rand(2.4,7.5);for(let k=0;k<3;k++){const cone=new THREE.Mesh(pineGeo,pineBark);const w=h*(.27-k*.044)*rand(.87,1.11);cone.scale.set(w,h*.51,w);cone.rotation.y=rand(0,6.28);cone.position.set(x,groundY(x,z)+h*(.31+k*.22),z);scene.add(cone);}}
let wasSmall=null, active=true,frame=0,old=0;
function home(){
 const small=stage.clientWidth<640;camera.position.set(small?7.1:7.3,small?4.55:4.85,small?18.4:13.4);controls.target.set(0,3.6,0);controls.update();wasSmall=small;render();
}
function render(){if(active)renderer.render(scene,camera);}
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(w<2||h<2)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);if(wasSmall!==(w<640))home();else render();}
new ResizeObserver(resize).observe(stage);
function tick(now){frame=requestAnimationFrame(tick);if(!active||document.hidden||now-old<25)return;old=now;controls.update();render();}
controls.addEventListener('change',render);
function syncMotion(){if(frame)cancelAnimationFrame(frame);frame=0;controls.enableDamping=!motion.matches;if(motion.matches){controls.autoRotate=false;orbit.setAttribute('aria-pressed','false');orbit.textContent='自动环绕';}else frame=requestAnimationFrame(tick);render();}
motion.addEventListener?.('change',syncMotion);
orbit.addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;orbit.setAttribute('aria-pressed',String(controls.autoRotate));orbit.textContent=controls.autoRotate?'暂停环绕':'自动环绕';if(controls.autoRotate&&!frame)frame=requestAnimationFrame(tick);if(!controls.autoRotate&&motion.matches)syncMotion();});
reset.addEventListener('click',home);resize();home();syncMotion();
start=(on)=>{active=on;if(on){resize();syncMotion();}else if(frame){cancelAnimationFrame(frame);frame=0;}};
reset.disabled=false;orbit.disabled=false;tip.textContent='拖动旋转 · 滚轮或双指缩放';stage.dataset.ready='true';
}
function fallback(){running=false;stage.dataset.scene='photo';mount.hidden=true;mount.replaceChildren();mode.disabled=true;mode.setAttribute('aria-pressed','false');tip.textContent='此设备不支持 3D，已保留静景。';reset.disabled=true;orbit.disabled=true;}
})();
