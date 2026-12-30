import {drivingPanel} from './city/driver19.js?v=1.9';
import {roadFX,rearMirror,soundEffect} from './city/roadfx.js?v=1.9';
import {grand,disposeShared,pose} from './city/grand.js?v=1.9';
import {overlaps,limit} from './city/power.js?v=1.9';
import {instrumentPhoto} from './city/instruments.js?v=1.9';
import {interior} from './city/interiors.js?v=1.9';
import {dispatch} from './city/dispatch.js?v=1.9';
import {driver} from './city/avatar.js?v=1.9';
import {drive,chassis} from './city/handling.js?v=1.9';
import {accessories} from './city/trim.js?v=1.9';
import {studio} from "./city/studio.js?v=1.9";
import {catalog as vehicleCatalog, readProfile, earn, performanceFor} from "./city/profile.js?v=1.9";
import {online} from "./city/network.js?v=1.9";
import {saloon,vinyl,releaseObject} from "./city/saloons.js?v=1.9";
import {createMenu,$,fmt} from "./city/menu.js?v=1.9";

import * as THREE from "./vendor/three.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { DRACOLoader } from "./vendor/loaders/DRACOLoader.js";
import { buildCity } from "./city/world.js?v=1.9";
import { createTraffic, districts, lane } from "./city/traffic.js?v=1.9";
import { model as cityModel } from "./city/assets.js?v=1.9";
import { halo } from "./city/materials.js?v=1.9";
import { vehicleFactory,carTypes } from "./city/vehicles.js?v=1.9";
import { drawMap } from "./city/navigation.js?v=1.9";
// DRIVE CITY ONLINE
const mount = document.getElementById("game");
if (!mount) throw new Error("Не найден элемент #game");

// В приватном просмотре хранилище иногда недоступно, поездка всё равно запускается.
const storage={
  getItem(key){try{return window.localStorage.getItem(key)}catch{return null}},
  setItem(key,value){try{window.localStorage.setItem(key,value)}catch{}}
};
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 350);

const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
const canvas3D=document.createElement("canvas");
const touchScreen=window.matchMedia("(pointer:coarse)").matches;
const context=canvas3D.getContext("webgl2",{antialias:!touchScreen,alpha:false,powerPreference:"high-performance"})
  || canvas3D.getContext("webgl2",{antialias:false});
if(!context) {
  window.noWebGL=true;
  const status=document.getElementById("assetStatus");
  status.textContent="3D недоступно. Закрой другие вкладки с играми и открой эту ссылку в Safari.";
  const retry=document.getElementById("playBtn");
  retry.textContent="ПОВТОРИТЬ ЗАПУСК";
  retry.disabled=false;
  retry.onclick=()=>location.reload();
  throw new Error("Не удалось запустить WebGL 2");
}
const renderer = new THREE.WebGLRenderer({canvas:canvas3D,context,alpha:false});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touchScreen?1.2:1.4));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.style.display = "block";
mount.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x526070, 2);
scene.add(hemiLight);

const sun = new THREE.DirectionalLight(0xfff0d8, 3);
sun.position.set(-60, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

// ВРЕМЯ СУТОК И ГРАФИКА
let timeMode = "day";
let graphicsQuality = "high";
function setTimeMode(mode) {
  timeMode = mode === "night" ? "night" : "day";
  const night = timeMode === "night";
  updateLighting();
  document.querySelectorAll("[data-time]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.time === timeMode);
  });
  showToast(night ? "НОЧЬ В ГОРОДЕ" : "ДЕНЬ В ГОРОДЕ");
}
let pixelCeiling=1,seconds=0,frames=0;
function adaptMobile(dt){
  if(!touchScreen||dt<=0||document.hidden)return;
  seconds+=dt;frames++;
  if(seconds<2.5||frames<12)return;
  const fps=frames/seconds,scale=renderer.getPixelRatio();
  const next=Math.min(pixelCeiling,Math.max(.71,scale+(fps<26?-.105:fps>46?.055:0)));
  if(Math.abs(scale-next)>.03)renderer.setPixelRatio(next);
  seconds=frames=0;
}
function setGraphicsQuality(level) {
  graphicsQuality = ["low", "medium", "high"].includes(level) ? level : "medium";
  const limits = { low: .9, medium: 1.1, high: touchScreen?1.32:1.5 };
  pixelCeiling=Math.min(window.devicePixelRatio||1,limits[graphicsQuality]);
  storage.setItem('dco_quality',graphicsQuality);renderer.setPixelRatio(pixelCeiling);
  renderer.shadowMap.enabled = graphicsQuality !== "low";
  const resolution=graphicsQuality==='high'?1024:512;
  if(sun.shadow.mapSize.x!==resolution){
    sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(resolution,resolution);
  }
  sun.shadow.needsUpdate = true;
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.querySelectorAll("[data-quality]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.quality === graphicsQuality);
  });
  showToast("ГРАФИКА: " + (graphicsQuality === "high" ? "ВЫСОКАЯ" : graphicsQuality === "medium" ? "СРЕДНЯЯ" : "НИЗКАЯ"));
}
document.querySelectorAll("[data-time]").forEach((button) => button.addEventListener("click", () => setTimeMode(button.dataset.time)));
document.querySelectorAll("[data-quality]").forEach((button) => button.addEventListener("click", () => setGraphicsQuality(button.dataset.quality)));

// ЗВУК ДВИГАТЕЛЯ: запускается только после нажатия пользователя (ограничение iOS).
let audioContext = null;
let engineOscillator = null;
let engineGain = null, engineFilter;
let soundEnabled = true;
function startEngineAudio() {
  if(!soundEnabled)return;
  if(engineOscillator){audioContext.resume().catch(()=>{});return}
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    audioContext = new AudioContextClass();
    engineOscillator = audioContext.createOscillator();
    engineGain = audioContext.createGain();
    const filter = engineFilter = audioContext.createBiquadFilter();
    engineOscillator.type = "sawtooth";
    engineOscillator.frequency.value = 58;
    filter.type = "lowpass";
    filter.frequency.value = 380;
    engineGain.gain.value = 0.018;
    engineOscillator.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(audioContext.destination);
    engineOscillator.start();
  } catch (error) {
    console.warn("Звук двигателя недоступен:", error);
  }
}
const soundToggle = document.getElementById("soundToggle");
if (soundToggle) soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) startEngineAudio();
  if (engineGain && audioContext) engineGain.gain.setTargetAtTime(soundEnabled && started ? 0.018 : 0, audioContext.currentTime, 0.08);
  soundToggle.textContent = soundEnabled ? "ЗВУК: ВКЛ" : "ЗВУК: ВЫКЛ";
});

const clock = new THREE.Clock();
let trafficSim;
let traffic = [];
let world;
const fleet=vehicleFactory(scene);
const readyForStreet=fleet.loaded.catch(()=>0);

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("./vendor/draco/");
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);


const activeCar=new THREE.Group();
scene.add(activeCar);
const cockpit=new THREE.Group();
activeCar.add(cockpit);cockpit.visible=false;
let cabinView;

// ЗАГРУЗКА НАСТОЯЩЕЙ МОДЕЛИ PRIORА
async function prioraSource(){
  try {
    const gltf=await loader.loadAsync(window.embeddedPriora || "./priora-city.glb");
    return gltf.scene;
  } catch(err) {
    console.warn("Повторная загрузка Priora",err);
    return (await loader.loadAsync("./priora-v3.glb")).scene;
  }
}
let prioraCache;
function createPriora(source,finish,lamps){
  const pivot=new THREE.Group();
  pivot.rotation.y=.464+Math.PI;
  pivot.add(source);
  pivot.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(pivot,true);
  const scale=4.47/bounds.getSize(new THREE.Vector3()).z;
  pivot.scale.setScalar(scale);
  pivot.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  pivot.position.y=-bounds.min.y*scale+.016;
  const root=new THREE.Group();
  root.add(pivot);root.updateMatrixWorld(true);
  root.traverse(child=>{
    if(!child.isMesh)return;
    child.castShadow=child.receiveShadow=true;
    const m=child.material;
    if(m.name==="Car windshield glass"){
      m.color.setHex(finish.glass==="dark"?0x0a151d:0x192b38);
      m.metalness=.34; m.roughness=.21;
    }
    if(m.name==="Car Paint"){
      m.color.setHex(finish.paint??0x242831);
      m.metalness=.58;m.roughness=.24;
      m.onBeforeCompile=THREE.Material.prototype.onBeforeCompile;
      m.customProgramCacheKey=THREE.Material.prototype.customProgramCacheKey;
      vinyl(m,finish,child.matrixWorld.clone());m.needsUpdate=true;
    }
    if(m.name.startsWith("Bling_Bling_chrom"))m.color.setHex(finish.rims==="dark"?0x1b1b20:0xbbc6d2);
    if(m.name==="priora_optik_rear"){
      m.emissiveMap=null; m.emissive.setHex(0xb40205);lamps.add(m);
    }
  });
  // В исходном GLB диски, спицы и покрышки имеют разные узлы.
  root.userData.shared=true;root.userData.wheels=[];
  const pieces=[];
  root.traverse(n=>{
    if(!n.isMesh)return;
    const b=new THREE.Box3().setFromObject(n,true),c=b.getCenter(new THREE.Vector3());
    if(Math.abs(c.x)>.48&&Math.abs(c.z)>.95&&b.max.y<.764&&b.min.y<.48&&b.max.z-b.min.z<.85)pieces.push([n,c]);
  });
  for(const [tyre,center] of pieces.filter(([n])=>n.material.name.startsWith('pneu'))){
    const group=new THREE.Group();group.position.copy(center);root.add(group);group.updateMatrixWorld(true);
    group.userData.radius=center.y;
    for(const [n,c] of pieces)if(center.distanceTo(c)<.29)group.attach(n);
    root.userData.wheels.push(group);
  }
  return root;
}

const contact = new THREE.Mesh(fleet.unit,fleet.shadow);
contact.scale.set(3.6,1,7.1);
contact.position.y=.057;
activeCar.add(contact);
// Отражение задних фонарей на дороге и мягкая засветка у рассеивателей.
const tailPool=new THREE.Mesh(fleet.unit,halo(0xff3017,.22,true));
tailPool.scale.set(3.3,1,3.15);
tailPool.position.set(0,.064,-2.63);
activeCar.add(tailPool);
const rearGlow=halo(0xff1b0a,.54,true);
const tailSprites=[-1,1].map(sign=>{
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
    map:rearGlow.map,color:rearGlow.color,blending:THREE.AdditiveBlending,
    depthWrite:false,toneMapped:false,transparent:true
  }));
  sprite.scale.set(.58,.34,1);
  sprite.position.set(sign*.74,.72,-2.22);
  activeCar.add(sprite);
  return sprite;
});
function updateTailLights(braking){
  const lit=braking||headlightsOn;
  tailPool.visible=lit;
  tailPool.position.y=.064;
  lowBeam.position.y=.046;
  tailPool.material.opacity=braking?.39:.17;
  for(const mat of rearLamps)mat.emissiveIntensity=braking?6:headlightsOn?2.7:.24;
  for(const s of tailSprites){
    s.visible=lit&&!cockpit.visible;
    s.material.opacity=braking?.84:.4;
  }
}

function showCockpit() {
  cockpit.visible=playerMode==="car" && cameraMode==="first"&&!reverseView();
  if(cockpit.visible&&!cabinView){
    cabinView=interior(p.selected,tuningState.paint);
    cockpit.add(cabinView.cabin);
  }
  damageGroup.visible=!cockpit.visible;
  if(currentPlayerModel) currentPlayerModel.visible=!cockpit.visible;

  tuningParts.visible=!cockpit.visible;
}
// ПЕРСОНАЖ
const avatar=driver(),person=avatar.person;
person.visible=false;scene.add(person);
const personCollider={x:9999,z:9999,radius:.52};
let playerMode="car",walkPhase=0;
function blockedOnFoot(x,z){
 for(const c of world.nearby(x,z))if(Math.abs(x-c.x)<c.halfX+.35&&Math.abs(z-c.z)<c.halfZ+.35)return true;
 for(const t of traffic)if(Math.hypot(x-t.x,z-t.z)<2.1)return true;
 if(Math.hypot(x-activeCar.position.x,z-activeCar.position.z)<2.45)return true;
 return false;
}

// ВИДИМЫЕ ПОСЛЕДСТВИЯ АВАРИЙ: повреждённые панели, обломки и дым.
const damageGroup=new THREE.Group();activeCar.add(damageGroup);
const smokePuffs=[];let lastSmokeAt=0;
function spawnSmokePuff(){
 const mat=new THREE.MeshBasicMaterial({color:0x7d8588,transparent:true,opacity:.32,depthWrite:false});
 const puff=new THREE.Mesh(new THREE.SphereGeometry(.22,9,8),mat);
 puff.position.copy(activeCar.position).add(new THREE.Vector3((Math.random()-.5)*.8,1.25,(Math.random()-.5)*1.5));
 scene.add(puff);smokePuffs.push({mesh:puff,life:1.45,max:1.45});
}
function showCrashDamage(impactSpeed){
 const rear=gearMode==="R",z=rear?-2.25:2.25;
 const dark=new THREE.MeshStandardMaterial({color:0x171b1d,metalness:.45,roughness:.72});
 const metal=new THREE.MeshStandardMaterial({color:0x596168,metalness:.72,roughness:.42});
 const dent=new THREE.Mesh(new THREE.BoxGeometry(.72,.18,.09),dark);
 dent.position.set((Math.random()-.5)*.8,.66,z);dent.rotation.y=(Math.random()-.5)*.35;dent.rotation.x=(Math.random()-.5)*.2;damageGroup.add(dent);
 const shard=new THREE.Mesh(new THREE.BoxGeometry(.18,.08,.24),metal);
 shard.position.set((Math.random()-.5)*1.4,.48,z+(rear?.12:-.12));shard.rotation.set(Math.random(),Math.random(),Math.random());damageGroup.add(shard);
 if(damageGroup.children.length>24)damageGroup.remove(damageGroup.children[0],damageGroup.children[1]);
 for(let i=0;i<Math.min(5,Math.max(2,Math.round(impactSpeed/5)));i++)spawnSmokePuff();
}


// СТОЛКНОВЕНИЯ
function blocked(x,z,yaw){
  const w=driveStats.width/2,l=driveStats.length/2;
  for(const c of world.nearby(x,z))
    if(overlaps(x,z,yaw,w,l,c.x,c.z,0,c.halfX,c.halfZ))return true;
  for(const t of traffic)
    if(Math.abs(x-t.x)<7&&Math.abs(z-t.z)<7&&overlaps(x,z,yaw,w,l,t.x,t.z,Math.atan2(t.fx,t.fz),.96,2.32))return true;
  return false;
}

const p=readProfile(storage);
let started=false,tuningState=p.tunes[p.selected];
let vehicleLoadToken=0,currentPlayerModel=null,toastTimer,driveStats,ui;
const rearLamps=new Set();
function saveProgress(){storage.setItem("drive19",JSON.stringify(p))}
saveProgress();
window.addEventListener("pagehide",saveProgress);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveProgress()});

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer=setTimeout(() => toast.style.display = "none", 1800);
}

// У дополнительных машин стекло и кузов используют общую текстуру.
// Тонируем тёмные участки на высоте окон без внешних накладок.
function customizeFinish(material,height,finish) {
  const paint=finish.paint===null ? null : new THREE.Color(finish.paint);
  const tint=finish.glass==="dark";
  const darkRims=finish.rims==="dark";
  if(!paint && !tint && !darkRims && !finish.vinyl)return;
  material.onBeforeCompile=shader=>{
    shader.uniforms.bodyFinish={value:paint||new THREE.Color(1,1,1)};
    shader.uniforms.finishMask={value:new THREE.Vector3(Number(!!paint),Number(tint),Number(darkRims))};
    shader.uniforms.carHeight={value:height};
    shader.vertexShader=`varying vec3 localPos;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localPos=position;
    `);
    shader.fragmentShader=`varying vec3 localPos;
      uniform vec3 finishMask,bodyFinish;
      uniform float carHeight;
    \n`+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float y=localPos.y/carHeight;
      float value=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
      float glass=smoothstep(.52,.66,y)*(1.-smoothstep(.83,.96,y))*(1.-smoothstep(.075,.35,value));
      float wheels=(1.-smoothstep(.50,.67,localPos.y))*smoothstep(.62,.83,abs(localPos.x))*smoothstep(.84,1.15,abs(localPos.z));
      float body=(1.-wheels)*(1.-glass)*smoothstep(.012,.1,value);
      diffuseColor.rgb=mix(diffuseColor.rgb,bodyFinish*(.28+.77*value),body*finishMask.x*.94);
      diffuseColor.rgb*=1.-.79*glass*finishMask.y;
      diffuseColor.rgb*=1.-.8*wheels*finishMask.z;
    `);
  };
}
// Копии используют общую геометрию, у каждого водителя свои материалы.
async function remotePriora(finish){
  prioraCache??=prioraSource();
  const source=(await prioraCache).clone(true);
  source.traverse(mesh=>{if(mesh.isMesh)mesh.material=mesh.material.clone()});
  return createPriora(source,finish,new Set());
}
function dressVehicle(mesh,height,finish){
  customizeFinish(mesh.material,height,finish);
  vinyl(mesh.material,finish,new THREE.Matrix4(),true);
}
async function loadSelectedVehicle(id){
  cabinView?.dispose();cabinView=null;
  tuningState=p.tunes[id];
  const token=++vehicleLoadToken;
  const entry=vehicleCatalog[id];
  activeCar.userData.high=id==="niva"||id==="g63"||entry.frame?.roof>1.65;
  const type=carTypes[entry.type];
  rearLamps.clear();
  if(currentPlayerModel){
    activeCar.remove(currentPlayerModel);
    if(currentPlayerModel.isMesh)currentPlayerModel.material.dispose();
    if(currentPlayerModel.userData.shared)disposeShared(currentPlayerModel);else if(currentPlayerModel.userData.wheels)releaseObject(currentPlayerModel);
    currentPlayerModel=null;
  }
  try{
    if(id==='g90'){
      const model=await grand(loader,tuningState,rearLamps);
      if(token!==vehicleLoadToken){disposeShared(model);return false}
      currentPlayerModel=model;
    }else if(entry.length||id==="bmw"||id==="benz"){
      currentPlayerModel=saloon(id,tuningState,rearLamps);
    }else if(id==="priora"){
      prioraCache??=prioraSource();
      const source=(await prioraCache).clone(true);
      source.traverse(n=>{if(n.isMesh)n.material=n.material.clone()});
      if(token!==vehicleLoadToken)return false;
      currentPlayerModel=createPriora(source,tuningState,rearLamps);
    }else{
      const data=await cityModel(type.name,type.length);
      if(token!==vehicleLoadToken)return false;
      currentPlayerModel=new THREE.Mesh(data.Near,data.mat.clone());
      currentPlayerModel.castShadow=currentPlayerModel.receiveShadow=true;
      dressVehicle(currentPlayerModel,data.size.y,tuningState);
    }
    applyStyling(currentPlayerModel,tuningState);
    for(const light of headlightRig.children)if(light.isSpotLight)light.color.setHex(tuningState.led);
    activeCar.add(currentPlayerModel);
    shutters={};
    const [width,y,z]=id==="priora"?[.69,.78,2.21]:entry.length?[.68,id==="g63"?.53:.88,entry.length*.51]:type?.tail||[.68,.88,2.53];
    for(const s of tailSprites)s.position.set(Math.sign(s.position.x)*width,y,-z);
    showCockpit();rebuildTuning(id);
    if(!started){tailPool.visible=false;for(const sprite of tailSprites)sprite.visible=false}
    garage.draw();
    return true;
  }catch(error){
    if(token!==vehicleLoadToken)return false;
    if(id==="priora")prioraCache=null;
    console.warn("Ошибка загрузки автомобиля",error);
    showToast("Не удалось загрузить машину. Проверь сеть или выбери другую.");
    return false;
  }
}


// УПРАВЛЕНИЕ: РУЛЬ, ПЕДАЛИ И МЕХАНИЧЕСКИЙ СЕЛЕКТОР D/R/N
const keys = { gas: false, brake: false, handbrake: false, left: false, right: false };
let wheelSteerInput = 0;
const dynamics=chassis();
let speed = 0;
let heading = 0;
let gearMode = "D";
let cameraMode = "third";
let carCondition = 100;
let lastImpactAt = 0;

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  let finger=null,startY=0;
  const analog=id==='gasBtn'||id==='brakeBtn';
  el.addEventListener('pointermove',e=>{
    if(analog&&finger===e.pointerId)keys[key]=limit(.8+(startY-e.clientY)/68,.04,1);
  });
  el.addEventListener("pointerdown", (e) => {
    finger=e.pointerId;startY=e.clientY;
    e.preventDefault();
    keys[key] = analog?.8:true;el.classList.add("held");
    el.setPointerCapture?.(e.pointerId);
  });
  const release = () => { finger=null;keys[key] = false;el.classList.remove("held"); };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(event, release);
}
bindButton("clutch","clutch");
bindButton("gasBtn", "gas");
bindButton("brakeBtn", "brake");
bindButton("handbrakeBtn", "handbrake");
bindButton("leftBtn", "left");
bindButton("rightBtn", "right");
bindButton("walkForwardBtn","gas");
bindButton("walkBackBtn","brake");
bindButton("walkLeftBtn","left");
bindButton("walkRightBtn","right");

// СЕНСОРНЫЙ РУЛЬ: плавное управление поворотом пальцем на экране iPhone.
const steeringWheel = document.getElementById("steeringWheel");
let wheelDrag=null;
function setWheel(value){
  wheelSteerInput=THREE.MathUtils.clamp(value,-1,1);
  steeringWheel.style.setProperty('--wheel-angle',wheelSteerInput*p.settings.wheel*.5+'deg');
  steeringWheel.setAttribute('aria-valuenow',Math.round(wheelSteerInput*100));
}
function centerWheel(){
  wheelDrag=null;steeringWheel.classList.remove('dragging');setWheel(0);
}
steeringWheel.onpointerdown=e=>{
  if(wheelDrag)return;
  e.preventDefault();
  const r=steeringWheel.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  wheelDrag={id:e.pointerId,x,y,start:e.clientX,radius:r.width/2,angle:Math.atan2(e.clientY-y,e.clientX-x),
    linear:Math.hypot(e.clientX-x,e.clientY-y)<r.width*.255};
  steeringWheel.setPointerCapture(e.pointerId);steeringWheel.classList.add('dragging');
};
steeringWheel.onpointermove=e=>{
  const d=wheelDrag;if(!d||e.pointerId!==d.id)return;
  if(d.linear){setWheel((e.clientX-d.start)/d.radius);return}
  const angle=Math.atan2(e.clientY-d.y,e.clientX-d.x),delta=angle-d.angle;
  d.angle=angle;
  setWheel(wheelSteerInput+Math.atan2(Math.sin(delta),Math.cos(delta))/(p.settings.wheel*Math.PI/360));
};
steeringWheel.onpointerup=steeringWheel.onpointercancel=steeringWheel.onlostpointercapture=e=>{
  if(e.pointerId===wheelDrag?.id)centerWheel();
};
steeringWheel.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')setWheel(e.key==='ArrowLeft'?-1:1);
};
steeringWheel.onkeyup=steeringWheel.onblur=centerWheel;

const gearButtons = document.querySelectorAll("[data-gear]");
gearButtons.forEach((button) => button.addEventListener("click", () => {
  const next=button.dataset.gear;
  if((next==='R'&&dynamics.v>1)||(next==='D'&&dynamics.v< -1))return showToast('Сначала остановись');
  gearMode=next;if(speed<1)dynamics.number=1;
  showCockpit();
  gearButtons.forEach((b) => b.classList.toggle("active", b === button));
  const gearLabel = document.getElementById("gear");
  if (gearLabel) gearLabel.textContent = gearMode;

  showToast("ПЕРЕДАЧА: " + gearMode);
}));

window.addEventListener("keydown", (e) => {
  if(!started||photoMode||e.target.tagName==='INPUT'||document.querySelector('dialog[open]'))return;
  if(e.key==='Shift')keys.clutch=true;
  if(!e.repeat&&['KeyQ','KeyE'].includes(e.code))shift(e.code==='KeyE'?1:-1);
  if(e.code==='Space'){e.preventDefault();keys.handbrake=true}
  if (e.key === "ArrowUp" || e.code === "KeyW") keys.gas = true;
  if (e.key === "ArrowDown" || e.code === "KeyS") keys.brake = true;
  if (e.key === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.key === "ArrowRight" || e.code === "KeyD") keys.right = true;
});

window.addEventListener("keyup", (e) => {
  if(e.key==='Shift')keys.clutch=false;
  if(e.code==='Space')keys.handbrake=false;
  if (e.key === "ArrowUp" || e.code === "KeyW") keys.gas = false;
  if (e.key === "ArrowDown" || e.code === "KeyS") keys.brake = false;
  if (e.key === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.key === "ArrowRight" || e.code === "KeyD") keys.right = false;
});


const exitCarBtn=document.getElementById("exitCarBtn");
if(exitCarBtn)exitCarBtn.addEventListener("click",()=>{
 if(playerMode==="car"){
  if(Math.abs(speed)>0.8){showToast("ОСТАНОВИСЬ, ЧТОБЫ ВЫЙТИ");return;}
  const sideX=Math.cos(heading),sideZ=-Math.sin(heading);
  const offset=[2.7,-2.7].find(d=>!blockedOnFoot(activeCar.position.x+sideX*d,activeCar.position.z+sideZ*d));
  if(!offset){showToast('Нет места у дверей');return}
  Object.assign(dynamics,chassis());
  $("reverse19").style.display="none";
  person.position.set(activeCar.position.x+sideX*offset,0,activeCar.position.z+sideZ*offset);
  person.rotation.y=heading;person.visible=true;playerMode="walk";
  personCollider.x=person.position.x;personCollider.z=person.position.z;
  document.body.classList.add("on-foot");exitCarBtn.textContent="СЕСТЬ В АВТО";
  showToast("ТЫ ВЫШЕЛ ИЗ АВТОМОБИЛЯ");
 }else{
  if(Math.hypot(person.position.x-activeCar.position.x,person.position.z-activeCar.position.z)>4.2){showToast("ПОДОЙДИ БЛИЖЕ К МАШИНЕ");return;}
  person.visible=false;playerMode="car";personCollider.x=9999;personCollider.z=9999;
  document.body.classList.remove("on-foot");exitCarBtn.textContent="ВЫЙТИ ИЗ АВТО";
  heading=activeCar.rotation.y;cameraMode="third";cameraBtn.textContent="КАМЕРА";showToast("ТЫ СЕЛ В АВТОМОБИЛЬ");
 }
 resetView();showCockpit();
});
let selectedMode='single';
function selectMode(mode){
  selectedMode=mode;
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===mode));
  $('tripInfo').textContent=mode==='online'?'Поездка с другом или комната на сервере':'За каждые 250 м пути ты получишь 500 ₵';
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
const tuningParts = new THREE.Group();
activeCar.add(tuningParts);
function rebuildTuning(id){
  releaseObject(tuningParts);
  tuningParts.clear();
  accessories(id,tuningState,tuningParts);
  suspend(chassis(),0);
}
function suspend(q,along){
  const wheels=currentPlayerModel.userData.wheels;
  const lower=(tuningState.ride==='low'?(wheels?.045:.018):0)-tuningState.air*.01-(tuningState.radius-1)*.36;
  const roll=q.roll*(wheels?1:.36),pitch=q.pitch*(wheels?1:.36);
  activeCar.position.y=q.bounce;
  for(const group of [currentPlayerModel,tuningParts]){
    group.position.y=-lower;
    group.rotation.set(pitch,0,roll,'ZXY');
  }
  for(const node of wheels||[]){
    node.rotation.order='YZX';
    node.rotation.x=(node.rotation.x+along/node.userData.radius)%(2*Math.PI);
    if(node.position.z>0)node.rotation.y=-q.steer*.57;
    node.position.y=node.userData.radius+lower+Math.max(-.079,Math.min(.079,
      pitch*node.position.z*currentPlayerModel.scale.z-roll*node.position.x));
  }
  contact.position.y=.057;
}
let shutters={};
function applyStyling(model,t){
  for(const wheel of model.userData.wheels||[]){
    wheel.position.x+=Math.sign(wheel.position.x)*t.offset*.01;
    wheel.userData.radius*=t.radius;
    wheel.scale.multiply(new THREE.Vector3(t.tyre,t.radius,t.radius));
    wheel.rotation.z=Math.sign(wheel.position.x)*(-t.camber)*Math.PI/180;
  }
  model.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(m.name==='Car Paint'||m.name==='DC Paint'){
      m.roughness=t.finish==='chrome'?.115:t.finish==='matte'?.66:.221;
      m.metalness=t.finish==='chrome'?.93:t.finish==='matte'?.17:.51;
      if('clearcoat' in m)m.clearcoat=t.finish==='matte'?0:.88;
      m.userData.original=m.color.clone();
    }else if(m.name.startsWith('Bling_Bling_chrom')&&t.rimColor)m.color.setHex(t.rimColor);
  });
}
function inspect(model){
  const area=$('panelSwitches');area.replaceChildren();
  if(!model?.userData.panels)return showToast('Дождись загрузки машины');
  for(const [key,name] of Object.entries({doors:'Двери',bonnet:'Капот',boot:'Багажник',glass:'Окна',mirrors:'Зеркала'})){
    if(key==='mirrors'&&!model.userData.panels.mirrorL)continue;
    const btn=document.createElement('button');btn.textContent=name;btn.classList.toggle('selected',!!shutters[key]);
    btn.onclick=()=>{shutters[key]=!shutters[key];pose(model,shutters);btn.classList.toggle('selected',!!shutters[key]);garage.draw()};
    area.append(btn);
  }
  $('exhibit').showModal();
}
$('inspect').onclick=()=>inspect(currentPlayerModel);
const playBtn=$("playBtn");
const garage=studio(renderer,activeCar,$('turntable'));

function releaseInputs(){
  for(const key in keys) keys[key]=false;
  centerWheel();orbitDrag=null;
  document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
}
window.addEventListener("blur",releaseInputs);
document.addEventListener("visibilitychange",releaseInputs);
document.getElementById("backBtn").addEventListener("click",()=>{
  if(!started)return;
  if(headlightsOn)lightsControlBtn.click();
  started=false;road.clear();$('reverse19').style.display='none';
  world.destination=null;
  if(touchScreen)renderer.setPixelRatio(pixelCeiling);
  cancelAnimationFrame(frameId);
  releaseInputs();
  if(engineGain)engineGain.gain.setValueAtTime(0,audioContext.currentTime);
  playerMode="car"; person.visible=false;
  personCollider.x=personCollider.z=9999;
  exitCarBtn.textContent="ВЫЙТИ ИЗ АВТО";
  document.body.classList.remove("game-active","on-foot");
  document.getElementById("startScreen").hidden=false;
  document.getElementById("toast").style.display="none";
  orbitDrag=null;orbitYaw=orbitPitch=0;speed=0;heading=0;carCondition=100;activeCar.rotation.y=0;
  document.getElementById("carCondition").textContent="100%";
  document.getElementById("carCondition").style.color="";
  releaseObject(damageGroup);damageGroup.clear();
  for(const p of smokePuffs){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();}
  smokePuffs.length=0;
  gearMode="D";gearButtons.forEach(b=>b.classList.toggle("active",b.dataset.gear==="D"));
  cameraMode="third";cameraBtn.textContent="КАМЕРА";
  showCockpit();
  ++vehicleLoadToken;work.clear();network.close();saveProgress();closeWorldMap.click();
  ui.go('home');
});
window.addEventListener("keydown",e=>{
  if(!started||photoMode||e.repeat||e.target.tagName==='INPUT'||document.querySelector('dialog[open]'))return;
  if(e.code==='KeyT'&&!$('chat').hidden){e.preventDefault();$('chat').click()}
  if(e.key==="Escape" && worldMapOverlay.classList.contains("open"))closeWorldMap.click();
  else if(e.code==="KeyC")cameraBtn.click();
  else if(e.code==="KeyM")(worldMapOverlay.classList.contains("open")?closeWorldMap:miniMapBtn).click();
});

// Перетаскивание свободной части экрана поворачивает камеру вокруг машины.
let orbitDrag=null,orbitYaw=0,orbitPitch=0,previousTap=null;
function resetView(){
  orbitDrag=previousTap=null;orbitYaw=orbitPitch=0;
}
canvas3D.style.touchAction='none';
canvas3D.onpointerdown=e=>{
  if(!started||orbitDrag)return;
  const x=e.clientX,y=e.clientY;
  orbitDrag={id:e.pointerId,x,y,yaw:orbitYaw,pitch:orbitPitch,time:performance.now()};
  canvas3D.setPointerCapture(e.pointerId);
};
canvas3D.onpointermove=e=>{
  const d=orbitDrag;if(!d||d.id!==e.pointerId)return;
  const dx=(e.clientX-d.x)/innerWidth,dy=(e.clientY-d.y)/innerHeight;
  const inside=cockpit.visible;
  orbitYaw=inside?THREE.MathUtils.clamp(d.yaw-dx*3.9,-1.43,1.43):d.yaw-dx*5.5;
  orbitPitch=THREE.MathUtils.clamp(d.pitch+dy*1.45,inside?-.57:-.26,inside?.48:.91);
};
canvas3D.onpointerup=e=>{
  const d=orbitDrag;if(!d||e.pointerId!==d.id)return;
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<10&&performance.now()-d.time<280){
    if(previousTap&&d.time-previousTap.time<370&&Math.hypot(d.x-previousTap.x,d.y-previousTap.y)<45)resetView();
    else previousTap=d;
  }
  orbitDrag=null;
};
canvas3D.onpointercancel=canvas3D.onlostpointercapture=e=>{if(e.pointerId===orbitDrag?.id)orbitDrag=null};

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function phase(percent,label){
  $('phase').textContent=label;$('pct').textContent=percent+'%';
  $('rail').firstElementChild.style.width=percent+'%';
}
let launching=false;
async function startTrip(){
  if(launching||started)return;
  launching=true;
  const panel=$('startScreen'),loading=$('loading'),modeOnline=selectedMode==='online';
  panel.inert=true;loading.hidden=false;
  const theme=districts[selectedMap],began=performance.now();
  $('loadTitle').textContent=theme.label;

  phase(6,'Подготавливаем автомобиль');
  try{
    startEngineAudio();if(engineGain)engineGain.gain.setValueAtTime(0,audioContext.currentTime);
    await wait(85);garage.close();scene.add(activeCar,person);
    avatar.dress(p.avatar);avatar.walk(0);person.visible=false;
    if(!await loadSelectedVehicle(p.selected))throw Error('Не удалось загрузить автомобиль');
    Object.assign(dynamics,chassis());
    driveStats=performanceFor(p.selected,tuningState);
    car=p.career.fleet[p.selected]??={fuel:60,dirt:0,condition:100};
    carCondition=car.condition??100;paintDirt();
    $('carCondition').textContent=carCondition+'%';
    phase(28,'Строим улицы и набережные');await wait(95);
    if(world?.id!==selectedMap){
      world?.dispose();world=null;
      world=buildCity(scene,sun,selectedMap);
    }
    phase(54,'Загружаем здания и транспорт');await Promise.all([world.ready,readyForStreet,wait(100)]);
    if(modeOnline&&!network.ready)throw Error('Соединение прервано. Подключись ещё раз.');
    releaseInputs();applyMap(selectedMap);
    trafficSim=createTraffic(modeOnline?0:density,theme.x,281,theme.grid);
    traffic=trafficSim.cars;world.players=[];
    work.start(world,()=>person.visible?person.position:activeCar.position);
    if(modeOnline){
      const slot=network.slot;
      activeCar.position.x=slot%2?lane:-lane;
      activeCar.position.z=-48-Math.floor(slot/2)*7;
    }
    camera.position.set(activeCar.position.x,2.70,activeCar.position.z-6.55);
    camera.lookAt(activeCar.position.x,1.32,activeCar.position.z+2.7);
    $('netText').textContent=theme.label.toUpperCase();
    $('playerCount').textContent=modeOnline?'ОНЛАЙН':'';
    $('playerHudName').textContent=p.driver.toUpperCase().slice(0,18);
    $('tripCash').textContent=fmt(p.cash);
    instrumentPhoto(renderer,activeCar,$('dashCar'));
    phase(81,'Настраиваем свет и камеру');await wait(85);
    if(timeMode==='night'&&!headlightsOn)lightsControlBtn.click();
    updateTailLights(false);
    world.update(activeCar.position,camera,0,graphicsQuality,weatherMode,sun);
    fleet.sync(traffic,activeCar.position,timeMode==='night',scene.fog.far,graphicsQuality);
    renderer.render(scene,camera);
    phase(100,'Можно ехать');await wait(Math.max(200,1450-(performance.now()-began)));
    if(modeOnline&&!network.ready)throw Error('Связь потеряна. Повтори подключение.');
    panel.hidden=true;document.body.classList.add('game-active');
    started=true;clock.getDelta();animate();
  }catch(e){
    console.error(e);network.close();started=false;panel.hidden=false;document.body.classList.remove('game-active');
    ui.go('play');showToast(e.message||'Ошибка запуска');
  }finally{loading.hidden=true;panel.inert=false;launching=false}
}
playBtn.disabled=false;
playBtn.onclick=()=>selectedMode==='online'?ui.go('network'):startTrip();

// ЖИВАЯ КАРТА ГОРОДА: мини-карта и полноэкранный вид с положением машины.
let lastMapUpdate=0;
function refreshCityMaps(force=false) {
  if(!world)return;
  const now=performance.now();
  if(!force && now-lastMapUpdate<(graphicsQuality==='low'?200:115))return;
  lastMapUpdate=now;
  const foot=playerMode==="walk";
  const position=foot ? person.position : activeCar.position;
  const paint=id=>drawMap(document.getElementById(id),world,position,heading,traffic,foot,activeCar.position);
  paint("miniMapCanvas");
  const overlay=document.getElementById("worldMapOverlay");
  if(overlay.classList.contains("open")){
    paint("worldMapCanvas");
    document.getElementById("mapCoordinates").textContent="ПОЗИЦИЯ  "+Math.round(position.x)+" м / "+Math.round(position.z)+" м";
  }
}
const miniMapBtn = document.getElementById("miniMapBtn");
const worldMapOverlay = document.getElementById("worldMapOverlay");
const closeWorldMap = document.getElementById("closeWorldMap");
if (miniMapBtn && worldMapOverlay) miniMapBtn.addEventListener("click", () => {
  releaseInputs();$('mapCity').textContent=world.theme.label;
  $('clear19').hidden=!world.destination;
  worldMapOverlay.classList.add("open"); worldMapOverlay.setAttribute("aria-hidden","false"); refreshCityMaps(true);
});
if (closeWorldMap && worldMapOverlay) closeWorldMap.addEventListener("click", () => {
  worldMapOverlay.classList.remove("open"); worldMapOverlay.setAttribute("aria-hidden","true");
});
if (worldMapOverlay) worldMapOverlay.addEventListener("click", (event) => {
  if (event.target === worldMapOverlay) { worldMapOverlay.classList.remove("open"); worldMapOverlay.setAttribute("aria-hidden","true"); }
});

$('places19').onclick=()=>{closeWorldMap.click();board.open('map')};
$('clear19').onclick=()=>{world.destination=null;$('clear19').hidden=true;refreshCityMaps(true)};
$('worldMapCanvas').onclick=e=>{
  if(world.goal)return showToast('Сначала заверши заказ');
  const r=e.currentTarget.getBoundingClientRect();
  const x=limit((.5-(e.clientX-r.left)/r.width)*3120,-1495,1495);
  const z=limit(300+(.5-(e.clientY-r.top)/r.height)*3120,-1195,1795);
  world.destination={x,z,label:'Моя метка'};
  $('clear19').hidden=false;refreshCityMaps(true);
};
// ИНТЕРФЕЙС
function updateHUD() {
  const speedEl = document.getElementById("speed");
  const kmh=String(Math.round(Math.abs(speed)*3.6));
  if(speedEl.textContent!==kmh)speedEl.textContent=kmh;
  const speedFill = document.getElementById("speedFill");
  if (speedFill) speedFill.style.width = Math.min(100, dynamics.rpm / driveStats.cutoff * 100) + "%";
  const gearEl = document.getElementById("gear");
  if(gearEl.textContent!==gearText())gearEl.textContent=gearText();
  const fuel=Math.ceil(car.fuel)+' л';
  if($('fuel19').textContent!==fuel)$('fuel19').textContent=fuel;
  const drift=playerMode==='car'&&speed>5&&dynamics.slip>11;
  $('drift').hidden=!drift;
  if(drift)$('drift').textContent='ДРИФТ  '+Math.round(dynamics.slip)+'°';
  refreshCityMaps();

}

// Режим камеры хранится в cameraMode выше и переключается кнопкой КАМЕРА.

// Фары управляются переключателем ниже, после создания световых приборов.


// ВЫБОР КАРТЫ — карточки меню меняют активный город и окружение.
let selectedMap = "moscow";
let density = 44;
document.querySelectorAll("[data-density]").forEach(button=>button.addEventListener("click",()=>{
  density=Number(button.dataset.density);
  document.querySelectorAll("[data-density]").forEach(b=>b.classList.toggle("selected",b===button));
}));
function updateLighting() {
  const night=timeMode==="night";
  if(!world||selectedMap!==world.id)return;
  world.lighting(districts[selectedMap],night,weatherMode,sun,hemiLight,renderer);
  activeCar.traverse(node=>{
    for (const material of [].concat(node.material||[])) {
      if(material.isMeshStandardMaterial) material.envMapIntensity=material.name==="Car windshield glass" ? (night?.19:.24) : (night?.53:.9);
    }
  });
}
function applyMap(id) {
  selectedMap=id;
  const city=districts[id];
  activeCar.position.set(city.x-lane,0,-48);
  contact.position.y=.057-activeCar.position.y;
  document.querySelectorAll("[data-map]").forEach(b=>b.classList.toggle("selected",b.dataset.map===id));
  document.getElementById("assetStatus").textContent=city.label+"   /   "+vehicleCatalog[p.selected].name;
  updateLighting();
}
document.querySelectorAll("[data-map]").forEach(button=>button.addEventListener("click",()=>applyMap(button.dataset.map)));

// ФАРЫ: включаются отдельной кнопкой и освещают дорогу перед машиной.
const headlightRig = new THREE.Group();
const headlightTargets = [];
const lowBeam=new THREE.Mesh(fleet.unit,halo(0xffefcf,.28,true));
lowBeam.scale.set(6.3,1,14.0);
lowBeam.position.set(0,.046,8.05);
headlightRig.add(lowBeam);
for (const x of [-0.62, 0.62]) {
  const lamp = new THREE.SpotLight(0xfff1cf, 98, 54, Math.PI / 7, 0.55, 1.2);
  lamp.position.set(x, 0.95, 2.0);
  const target = new THREE.Object3D();
  target.position.set(x, 0.25, 24);
  headlightRig.add(lamp, target);
  lamp.target = target;
  headlightTargets.push(lamp);
}
headlightRig.visible = false;
activeCar.add(headlightRig);
let headlightsOn = false;
const lightsControlBtn = document.getElementById("lightsBtn");
if (lightsControlBtn) {
  lightsControlBtn.addEventListener("click", () => {
    headlightsOn = !headlightsOn;
    headlightRig.visible = headlightsOn;
    lightsControlBtn.classList.toggle("active", headlightsOn);
    showToast(headlightsOn ? "ФАРЫ ВКЛЮЧЕНЫ" : "ФАРЫ ВЫКЛЮЧЕНЫ");
  });
}

// ПОГОДА: солнце, дождь и снег.
let weatherMode = "sun";
let weatherPoints = null;
let weatherPositions = null;
let weatherSpeeds = null;
function createWeatherParticles() {
  const count = touchScreen?270:520;
  const geometry = new THREE.BufferGeometry();
  weatherPositions = new Float32Array(count * 3);
  weatherSpeeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    weatherPositions[i * 3] = (Math.random() - 0.5) * 90;
    weatherPositions[i * 3 + 1] = Math.random() * 34;
    weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 110;
    weatherSpeeds[i] = 10 + Math.random() * 18;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(weatherPositions, 3));
  const material = new THREE.PointsMaterial({ color: 0xeaf5ff, size: 0.14, transparent: true, opacity: 0.8, sizeAttenuation: true });
  weatherPoints = new THREE.Points(geometry, material);
  weatherPoints.visible = false;
  scene.add(weatherPoints);
}
createWeatherParticles();
function setWeather(mode) {
  weatherMode = mode;
  const button = document.getElementById("weatherBtn");
  const modes = {
    sun: { icon: "☀", label: "СОЛНЕЧНО", sky: 0x9bbbd0, fog: 0x9bbbd0, particles: false, color: 0xfff0d8, intensity: 3 },
    rain: { icon: "🌧", label: "ДОЖДЬ", sky: 0x657987, fog: 0x657987, particles: true, color: 0xc5d5e2, intensity: 1.45 },
    snow: { icon: "❄", label: "СНЕГ", sky: 0x9aaebc, fog: 0x9aaebc, particles: true, color: 0xeaf5ff, intensity: 1.9 }
  };
  const cfg = modes[mode] || modes.sun;
  if (button) { button.textContent = cfg.icon; button.setAttribute("aria-label", "Погода: " + cfg.label); }
  updateLighting();
  weatherPoints.visible = cfg.particles;
  weatherPoints.material.color.setHex(mode === "rain" ? 0x9ebbd0 : 0xffffff);
  weatherPoints.material.size = mode === "rain" ? 0.075 : 0.19;
  weatherPoints.material.opacity = mode === "rain" ? 0.65 : 0.9;
  showToast("ПОГОДА: " + cfg.label);
}
function updateWeather(dt) {
  if (!weatherPoints || !weatherPoints.visible || !started) return;
  const pos = weatherPoints.geometry.attributes.position.array;
  for (let i = 0; i < weatherSpeeds.length; i++) {
    pos[i * 3 + 1] -= weatherSpeeds[i] * dt * (weatherMode === "snow" ? 0.28 : 1.7);
    if (weatherMode === "snow") pos[i * 3] += Math.sin((pos[i * 3 + 2] + i) * 0.05) * dt * 1.5;
    if (pos[i * 3 + 1] < 0) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = 28 + Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
  }
  const focus=playerMode==="walk"?person:activeCar;
  weatherPoints.position.set(focus.position.x, 0, focus.position.z);
  weatherPoints.geometry.attributes.position.needsUpdate = true;
}
const cameraBtn = document.getElementById("cameraBtn");
if (cameraBtn) cameraBtn.addEventListener("click", () => {
  if(playerMode!=="car")return;
  const views={third:'Сзади',first:'Салон',hood:'Капот',bumper:'Бампер',top:'Сверху'};
  const order=Object.keys(views);
  resetView();cameraMode=order[(order.indexOf(cameraMode)+1)%order.length];
  showCockpit();cameraBtn.textContent=views[cameraMode].toUpperCase();
  showToast('Камера · '+views[cameraMode]);
});

const weatherBtn = document.getElementById("weatherBtn");
if (weatherBtn) weatherBtn.addEventListener("click", () => {
  setWeather(weatherMode === "sun" ? "rain" : weatherMode === "rain" ? "snow" : "sun");
});

// РАЗМЕР ЭКРАНА: iPhone Safari + поворот устройства
function resize() {
  const rect = mount.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width || window.innerWidth));
  const h = Math.max(1, Math.round(rect.height || window.innerHeight));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  garage.draw();
}
window.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", () => {
  setTimeout(resize, 120);
  setTimeout(resize, 450);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", resize, { passive: true });
}
if ("ResizeObserver" in window) {
  new ResizeObserver(resize).observe(mount);
}
resize();


// ИГРОВОЙ ЦИКЛ
let frameId;
function animate() {
  if(!started) return;
  frameId=requestAnimationFrame(animate);
  const elapsed=clock.getDelta();adaptMobile(elapsed);
  const dt=photoMode&&selectedMode==="single"?0:Math.min(elapsed,.1);
  trafficSim.update(dt,activeCar.position,playerMode==="walk"?person.position:null);

  if (started) {
    if (engineOscillator && audioContext && engineGain) {
      const rev=dynamics.rpm,exhaust=tuningState.exhaust,hp=driveStats.hp;
      const pulses=hp>=490?4:hp>=260?3:2,now=audioContext.currentTime;
      engineFilter.frequency.setTargetAtTime(175+exhaust*125+Number(keys.gas)*210+rev*.1,now,.095);
      engineOscillator.frequency.setTargetAtTime(Math.max(19,rev*pulses/60)*(1-.05*exhaust),now,.045);
      engineGain.gain.setTargetAtTime(soundEnabled&&!dynamics.stall&&car.fuel>0?(playerMode==='car'?1:.45)*(.014+rev*.000004+Number(keys.gas)*.009):0,now,.06);
    }
    cycleTime(dt);
    updateWeather(dt);
    updateTailLights(keys.brake||keys.handbrake);
    if(playerMode==="walk"){
      const turn=(keys.left?1:0)-(keys.right?1:0);
      heading+=turn*2.25*dt;
      const walkDirection=(keys.gas?1:0)-(keys.brake?1:0);
      const walkDistance=walkDirection*4.4*dt;
      const nx=person.position.x+Math.sin(heading)*walkDistance;
      const nz=person.position.z+Math.cos(heading)*walkDistance;
      if(walkDirection===0||!blockedOnFoot(nx,nz)){
        person.position.x=nx;person.position.z=nz;
      }
      person.rotation.y=heading;
      personCollider.x=person.position.x;personCollider.z=person.position.z;
      walkPhase+=Math.abs(walkDistance)*3.2;
      const swing=Math.sin(walkPhase)*.62*Math.abs(walkDirection);
      avatar.walk(swing);
      const az=heading+orbitYaw,d=6.2*Math.cos(orbitPitch);
      const footCamera=new THREE.Vector3(person.position.x-Math.sin(az)*d,3.2+6*Math.sin(orbitPitch),person.position.z-Math.cos(az)*d);
      camera.position.lerp(footCamera,1-Math.exp(-dt*6));
      camera.lookAt(person.position.x+Math.sin(az)*1.8,1.25,person.position.z+Math.cos(az)*1.8);
      speed=0;
    }else{

      const steerInput=Math.abs(wheelSteerInput)>.025?wheelSteerInput:Number(keys.right)-Number(keys.left)||board.steer();
      const lastGear=dynamics.number,stalled=dynamics.stall;
      const input={...p.settings,...keys,gas:car.fuel>0?keys.gas:0,steer:limit(steerInput*p.settings.sensitivity,-1,1)};
      const motion=drive(dynamics,dt,activeCar.position,heading,input,gearMode,driveStats,weatherMode,world.roads,blocked);
      if(!stalled&&dynamics.stall)showToast('Мотор заглох · Авто → Запуск двигателя');
      if(dynamics.number!==lastGear&&soundEnabled)soundEffect(audioContext,'shift');
      activeCar.rotation.y=heading=motion.yaw;
      speed=motion.impact||Math.hypot(dynamics.v,dynamics.side);
      travelEffects(dt,motion.distance);
      const reward=earn(p,motion.distance);
      if(reward){saveProgress();$('tripCash').textContent=fmt(p.cash);showToast('Пробег 250 м  +'+fmt(reward))}
      suspend(dynamics,motion.along);
      if(motion.impact){
        const now=performance.now();
        if(Math.abs(speed)>2&&now-lastImpactAt>900){
          carCondition=Math.max(0,carCondition-Math.max(1,Math.round(Math.abs(speed)*.22)));
          lastImpactAt=now;car.condition=carCondition;
          if(soundEnabled)soundEffect(audioContext,"impact");
          showToast("АВАРИЯ! КУЗОВ ПОВРЕЖДЁН • "+carCondition+"%");
          showCrashDamage(Math.abs(speed));
          const conditionEl=document.getElementById("carCondition");
          if(conditionEl){conditionEl.textContent=carCondition+"%";conditionEl.style.color=carCondition<35?"#ff6868":"#c8f169";}
        }
        speed=0;
      }

      const backing=reverseView();
      if(cockpit.visible!==(cameraMode==='first'&&!backing))showCockpit();
      $('reverse19').style.display=backing?'block':'none';
      if(backing||cameraMode==='hood'||cameraMode==='bumper'){
        const dir=backing?-1:1,high=driveStats.high;
        const height=backing?1.08:cameraMode==='hood'?(high?1.52:1.215):.52;
        const z=cameraMode==='hood'&&!backing?driveStats.length*.24:dir*(driveStats.length*.5+.32);
        const a=heading+orbitYaw;
        camera.position.set(0,height,z).applyAxisAngle(up,heading).add(activeCar.position);
        camera.lookAt(camera.position.x+dir*Math.sin(a)*8,camera.position.y+(backing?-1.98:-.61)+orbitPitch*7,camera.position.z+dir*Math.cos(a)*8);
      }else if(cameraMode==='top'){
        const a=heading+orbitYaw;
        camera.position.set(-Math.sin(a)*2,13+p.settings.height,-Math.cos(a)*2).add(activeCar.position);
        camera.lookAt(activeCar.position);
      }else if(cameraMode==="first"){
        cabinView.update(Math.round(speed*3.6),gearText(),dynamics.steer,dynamics.rpm,p.settings.wheel);
        cockpit.rotation.set(dynamics.pitch*.5,0,dynamics.roll*.5,'ZXY');
        cockpit.updateWorldMatrix(true,true);
        const eye=cabinView.height+1.292;
        camera.position.set(.39,eye,-.212).applyMatrix4(cockpit.matrixWorld);
        const pitch=orbitPitch-.143;
        const target=new THREE.Vector3(.39+Math.sin(orbitYaw)*Math.cos(pitch),eye+Math.sin(pitch),
          -.212+Math.cos(orbitYaw)*Math.cos(pitch));
        camera.lookAt(target.applyMatrix4(cockpit.matrixWorld));
      }else{
        const az=heading+orbitYaw,d=p.settings.distance*Math.cos(orbitPitch);
        const desiredCamera=new THREE.Vector3(activeCar.position.x-Math.sin(az)*d,Math.max(.45,2.70+p.settings.height+Math.sin(orbitPitch)*p.settings.distance),activeCar.position.z-Math.cos(az)*d);
        camera.position.lerp(desiredCamera,photoMode?1:1-Math.exp(-dt*7));
        const cameraFocus=new THREE.Vector3(activeCar.position.x+Math.sin(az)*(photoMode?0:2.7),photoMode?.86:1.32,activeCar.position.z+Math.cos(az)*(photoMode?0:2.7));
        camera.lookAt(cameraFocus);
      }
    }
    for(let i=smokePuffs.length-1;i>=0;i--){
      const p=smokePuffs[i];p.life-=dt;p.mesh.position.y+=dt*.72;p.mesh.scale.multiplyScalar(1+dt*.75);
      p.mesh.material.opacity=Math.max(0,.32*(p.life/p.max));
      if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();smokePuffs.splice(i,1);}
    }
    if(playerMode==="car"&&carCondition<55&&performance.now()-lastSmokeAt>1350){lastSmokeAt=performance.now();spawnSmokePuff();}
    if(selectedMode==='online')world.players=network.update(activeCar,dt,person);
    work.update(dt,person.visible,heading,speed);
    updateHUD();
  }
  const focus=playerMode==="walk"?person.position:activeCar.position;
  world.update(focus,camera,trafficSim.time,graphicsQuality,weatherMode,sun);
  fleet.sync(traffic,focus,timeMode==="night",scene.fog.far,graphicsQuality);

  renderer.render(scene, camera);
  if(cockpit.visible&&p.settings.mirror)(mirror??=rearMirror())(renderer,scene,activeCar,heading);
}

const up=new THREE.Vector3(0,1,0),road=roadFX(scene);
let car,mirror,photoMode=false,lastSkid=0,lightPhase=0,oldDirt=-1;
const gearText=()=>dynamics.stall?'OFF':gearMode==='D'?(p.settings.manual?'M':'D')+dynamics.number:gearMode;
function reverseView(){return !photoMode&&p.settings.autoRear&&gearMode==='R'&&playerMode==='car'}
function shift(dir){
  if(!started||!p.settings.manual||gearMode!=='D')return;
  if(!keys.clutch)return showToast('Выжми сцепление');
  dynamics.number=limit(dynamics.number+dir,1,6);dynamics.shift=.09;
  if(soundEnabled)soundEffect(audioContext,'shift');
}
$('up19').onpointerdown=()=>shift(1);$('down19').onpointerdown=()=>shift(-1);
function restart(){dynamics.number=1;dynamics.rpm=820;dynamics.stall=dynamics.moving=false}
function paintDirt(){
  oldDirt=car.dirt;
  const dust=new THREE.Color(0x937759);
  currentPlayerModel.traverse(o=>{
    const m=o.material;
    if(m?.userData?.original)m.color.copy(m.userData.original).lerp(dust,car.dirt*.36);
  });
}
function travelEffects(dt,distance){
  if(speed>.8&&(shutters.doors||shutters.boot||shutters.bonnet)){
    shutters.doors=shutters.boot=shutters.bonnet=false;pose(currentPlayerModel,shutters);
  }
  const pos=activeCar.position;
  if(world.destination&&Math.hypot(pos.x-world.destination.x,pos.z-world.destination.z)<9){
    showToast('На месте · '+world.destination.label);world.destination=null;
  }
  const gas=car.fuel;
  car.fuel=Math.max(0,gas-distance*(.0011+.0008*Number(keys.gas)+driveStats.hp*.00000062));
  if(gas>0&&car.fuel===0)showToast('Бак пуст · Авто → Запасная канистра');
  car.dirt=Math.min(1,car.dirt+distance*(pos.z>1150&&pos.x>865?.001:weatherMode==='rain'?.00025:.000035));
  if(Math.abs(oldDirt-car.dirt)>.025)paintDirt();
  const skid=speed>4&&(dynamics.slip>12||dynamics.spin>.16||keys.handbrake||(!p.settings.abs&&keys.brake>.85));
  road.update(dt,activeCar,driveStats,skid,weatherMode!=='sun');
  if(skid&&soundEnabled&&performance.now()-lastSkid>125){
    lastSkid=performance.now();soundEffect(audioContext,'skid');
  }
}
function cycleTime(dt){
  if(!p.settings.cycle){
    if(lightPhase){lightPhase=0;updateLighting()}
    return;
  }
  lightPhase+=dt;
  const night=timeMode==='night',dusk=Math.max(0,(lightPhase-135)/45);
  if(dusk>0)world.twilight(night?1-dusk:dusk,weatherMode,sun,hemiLight);
  if(lightPhase>=180){
    lightPhase=0;setTimeMode(night?'day':'night');
    if(headlightsOn===night)lightsControlBtn.click();
  }
}
function travel([label,x,z,yaw]){
  if(speed>.5||selectedMode==='online'||person.visible||world.goal)return showToast('Для переезда остановись');
  if(blocked(x,z,yaw))return showToast('Место занято. Попробуй ещё раз');
  activeCar.position.set(x,0,z);activeCar.rotation.y=heading=yaw;
  camera.position.set(x-Math.sin(yaw)*6.55,2.7,z-Math.cos(yaw)*6.55);
  Object.assign(dynamics,chassis());resetView();road.clear();world.destination=null;
  speed=0;showToast(label);
}
function atStation(){
  const {x,z}=activeCar.position;
  return world.points.some(p=>p.label.startsWith('АЗС')&&Math.hypot(x-p.x,z-p.z)<18);
}
const board=drivingPanel({p,save:saveProgress,release:releaseInputs,toast:showToast,travel,restart,
  context:()=>started?{car,world,name:vehicleCatalog[p.selected].name,condition:carCondition,stall:dynamics.stall,
    near:atStation(),online:selectedMode==='online',
    parts:!!currentPlayerModel.userData.panels,foot:person.visible}:null,
  service(kind){
    if(speed>.6||!atStation())return false;
    if(kind==='gas')car.fuel=60;
    if(kind==='wash'){car.dirt=0;paintDirt()}
    if(kind==='repair'){
      carCondition=car.condition=100;releaseObject(damageGroup);damageGroup.clear();
      $('carCondition').textContent='100%';$('carCondition').style.color='';
    }
    return true;
  },
  inspect(){
    if(speed>.5)return showToast('Сначала остановись');
    cameraMode='third';showCockpit();inspect(currentPlayerModel);
  },
  photo(){
    photoMode=true;cameraMode='third';showCockpit();
    document.body.classList.add('photoMode');$('photo19').hidden=false;
  }
});
$('closePhoto').onclick=()=>{
  photoMode=false;document.body.classList.remove('photoMode');$('photo19').hidden=true;
};
$('snap19').onclick=()=>{
  renderer.render(scene,camera);
  const a=document.createElement('a');a.download='Drive-City-'+p.selected+'.jpg';
  a.href=canvas3D.toDataURL('image/jpeg',.965);a.click();
};

const work=dispatch({scene,p,save:saveProgress,toast:showToast,release:releaseInputs});
const network=online({releaseInputs,p,scene,remotePriora,remoteGrand:t=>grand(loader,t,new Set()),dressVehicle,getMap:()=>selectedMap,start:startTrip,toast:showToast,storage});
applyMap("moscow");
ui=createMenu({p,avatar,save:saveProgress,showToast,studio:garage,preview:loadSelectedVehicle,network,selectMode,refreshRoute:()=>applyMap(selectedMap)});
if(touchScreen||storage.getItem('dco_quality')){setGraphicsQuality(storage.getItem('dco_quality')||'medium');$('toast').style.display='none'}
phase(63,'Готовим меню');
Promise.all([document.fonts.ready,wait(430),Promise.race([ui.ready,wait(11000)])]).then(async()=>{
  phase(100,'Готово');await wait(240);
  if(!launching){
    garage.draw();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(!launching)$('loading').hidden=true;
  }
});
