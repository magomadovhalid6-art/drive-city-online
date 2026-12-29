
import * as THREE from "./vendor/three.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { DRACOLoader } from "./vendor/loaders/DRACOLoader.js";
import { buildCity } from "./city/world.js";
import { createTraffic, districts, lane } from "./city/traffic.js";
import { model as cityModel } from "./city/assets.js";
import { halo } from "./city/materials.js";
import { vehicleFactory,carTypes } from "./city/vehicles.js";
import { drawMap } from "./city/navigation.js";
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
function setGraphicsQuality(level) {
  graphicsQuality = ["low", "medium", "high"].includes(level) ? level : "medium";
  const limits = { low: .9, medium: 1.1, high: touchScreen?1.32:1.5 };
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, limits[graphicsQuality]));
  renderer.shadowMap.enabled = graphicsQuality !== "low";
  sun.shadow.mapSize.set(1024, 1024);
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
let engineGain = null;
let soundEnabled = true;
function startEngineAudio() {
  if (!soundEnabled || engineOscillator) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    audioContext = new AudioContextClass();
    engineOscillator = audioContext.createOscillator();
    engineGain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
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
const colliders = [];
let trafficSim;
let traffic = [];
const world=buildCity(scene,colliders,sun);
const fleet=vehicleFactory(scene);
const readyForStreet=Promise.all([world.ready,fleet.loaded]).catch(err=>{
  console.warn("Часть моделей недоступна",err);
  return [[],0];
});
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("./vendor/draco/");
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);


function box(w, h, d, material, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d), material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}


// ИГРОВАЯ МАШИНА
const activeCar = new THREE.Group();
scene.add(activeCar);


activeCar.position.set(0, 0, 0);


// ПРОЦЕДУРНЫЙ ИНТЕРЬЕР PRIORA: ТОРПЕДО, ПРИБОРЫ, РУЛЬ И СИДЕНЬЯ
function addPrioraInterior() {
  const cabin = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.82 });
  const softMat = new THREE.MeshStandardMaterial({ color: 0x292f33, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x737d82, metalness: 0.72, roughness: 0.28 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x07151b, emissive: 0x12313a, emissiveIntensity: 0.65 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: 0.96 });
  box(3.8, 1.10, 0.84, dashMat, 0, 0.53, 1.47, cabin);
  box(3.8, 0.09, 0.79, softMat, 0, 1.12, 1.39, cabin);
  box(0.36, 0.17, 0.055, screenMat, -0.09, 1.02, .986, cabin);
  box(0.34, 0.17, 0.045, trimMat, 0, 0.91, 1.08, cabin);
  for (const x of [0.29, 0.52]) {
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.105,0.105,0.025,24), screenMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(x, 1.105, .98);
    cabin.add(gauge);
  }
  // Центральная консоль и тоннель коробки передач
  box(0.5, 0.38, 1.05, softMat, 0.12, 0.72, 0.55, cabin);
  box(0.42, 0.06, 0.38, trimMat, 0.12, 0.94, 0.53, cabin);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09,16,12), trimMat);
  knob.position.set(0.12, 1.04, 0.38);
  cabin.add(knob);
  // Руль водителя слева, его плоскость обращена к водителю
  const steering=new THREE.Group();
  steering.name="cockpit-wheel";
  steering.position.set(.4,1.04,.84);
  cabin.add(steering);
  steering.add(new THREE.Mesh(new THREE.TorusGeometry(.222,.029,10,40),softMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.086,.086,.055,24), trimMat);
  hub.rotation.x = Math.PI / 2;
  steering.add(hub);
  for(const angle of [Math.PI,1.35,-1.35]){
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(.036,.203,.032),trimMat);
    spoke.rotation.z=angle;
    spoke.position.set(-Math.sin(angle)*.12,Math.cos(angle)*.12,0);
    steering.add(spoke);
  }
  // Передние кресла и подголовники
  for (const x of [-0.58,0.58]) {
    box(0.72,0.78,0.62,seatMat,x,0.82,-0.72,cabin);
    box(0.58,0.34,0.24,seatMat,x,1.38,-0.88,cabin);
  }
  // Стойки лобового стекла внутри салона
  for (const x of [-0.92,0.92]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07,1.06,0.09), softMat);
    pillar.position.set(x*1.19,1.63,.83);
    pillar.rotation.x = -0.22;
    cabin.add(pillar);
  }
  cabin.name="cockpit";
  cabin.visible=false;
  activeCar.add(cabin);
}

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
function createPriora(source){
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
  root.add(pivot);
  root.traverse(child=>{
    if(!child.isMesh)return;
    child.castShadow=child.receiveShadow=true;
    const m=child.material;
    if(m.name==="Car windshield glass"){
      m.color.setHex(tuningState.glass==="dark"?0x0a151d:0x192b38);
      m.metalness=.34; m.roughness=.21;
    }
    if(m.name==="Car Paint"){
      m.color.setHex(selectedPaint??0x242831);
      m.metalness=.58;m.roughness=.24;
    }
    if(m.name.startsWith("Bling_Bling_chrom"))m.color.setHex(tuningState.rims==="dark"?0x1b1b20:0xbbc6d2);
    if(m.name==="priora_optik_rear"){
      m.emissiveMap=null; m.emissive.setHex(0xb40205);rearLamps.add(m);
    }
  });
  console.info("3D Priora загружена");
  return root;
}

// Интерьер устанавливается внутри машины и виден при переключении на камеру водителя.
addPrioraInterior();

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
  tailPool.position.y=.064-activeCar.position.y;
  lowBeam.position.y=.046-activeCar.position.y;
  tailPool.material.opacity=braking?.39:.17;
  for(const mat of rearLamps)mat.emissiveIntensity=braking?6:headlightsOn?2.7:.24;
  for(const s of tailSprites){
    s.visible=lit&&!cockpit.visible;
    s.material.opacity=braking?.84:.4;
  }
}
const cockpit=activeCar.getObjectByName("cockpit");
function showCockpit() {
  cockpit.visible=playerMode==="car" && cameraMode==="first";
  if(currentPlayerModel) currentPlayerModel.visible=!cockpit.visible;

  tuningParts.visible=!cockpit.visible;
}
// ПЕРСОНАЖ
// УПРАВЛЯЕМЫЙ ПЕРСОНАЖ: полноценный силуэт с анимируемыми руками и ногами.
const person = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({ color: 0xc58d68, roughness: .78 });
const clothes = new THREE.MeshStandardMaterial({ color: 0x263d80, roughness: .86 });
const pants = new THREE.MeshStandardMaterial({ color: 0x202a36, roughness: .92 });
const shoes = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: .85 });
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.34,.62,5,10),clothes);
torso.position.y=1.22;person.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(.235,18,16),skin);
head.position.y=1.91;person.add(head);
const hair = new THREE.Mesh(new THREE.SphereGeometry(.24,16,10,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:0x25201c,roughness:1}));
hair.position.y=2.02;person.add(hair);
const personRig={leftArm:new THREE.Group(),rightArm:new THREE.Group(),leftLeg:new THREE.Group(),rightLeg:new THREE.Group()};
for(const [key,x,y,mat,len] of [
 ["leftArm",-.43,1.48,clothes,.66],["rightArm",.43,1.48,clothes,.66],
 ["leftLeg",-.18,.72,pants,.78],["rightLeg",.18,.72,pants,.78]
]){
 const pivot=personRig[key];pivot.position.set(x,y,0);
 const limb=new THREE.Mesh(new THREE.CapsuleGeometry(key.includes("Arm")?.105:.13,len*.42,4,8),mat);
 limb.position.y=-len*.34;pivot.add(limb);
 if(key.includes("Arm")){const hand=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),skin);hand.position.y=-len*.78;pivot.add(hand);}
 else{const shoe=new THREE.Mesh(new THREE.BoxGeometry(.27,.13,.42),shoes);shoe.position.set(0,-len*.78,.09);pivot.add(shoe);}
 person.add(pivot);
}
person.position.set(0,0,0);person.visible=false;scene.add(person);
const personCollider={x:9999,z:9999,radius:.52};
let playerMode="car",walkPhase=0;
function blockedOnFoot(x,z){
 for(const c of colliders)if(Math.abs(x-c.x)<c.halfX+.35&&Math.abs(z-c.z)<c.halfZ+.35)return true;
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
 const rear=speed<0,z=rear?-2.25:2.25;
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
function blocked(x, z) {
  const carRadius = 1.55;

  for (const c of colliders) {
    if (
      Math.abs(x - c.x) < c.halfX + carRadius &&
      Math.abs(z - c.z) < c.halfZ + carRadius
    ) return true;
  }

  for (const t of traffic) {
    const dx=x-t.x, dz=z-t.z;
    if(Math.abs(dx*t.fx+dz*t.fz)<4.45 && Math.abs(dx*t.fz-dz*t.fx)<2.08) return true;
  }

  if (Math.hypot(
    x - personCollider.x,
    z - personCollider.z
  ) < carRadius + personCollider.radius) return true;

  return false;
}

// ДЕНЬГИ И ГАРАЖ — ВСЕ ДОСТУПНЫЕ МАШИНЫ БЕСПЛАТНЫ
let money = Number(storage.getItem("dco_money")) || 10000;
let distance = 0;
let selectedCar = storage.getItem("dco_selected_car") || "priora";
let started = false;

const vehicleCatalog = {
  priora: { name:"LADA PRIORA" },
  niva: { name:"4×4 · SUV",type:2 },
  granta: { name:"CITY SEDAN",type:1 },
  camry80: { name:"CLASSIC 80",type:6 },
  blackSedan: { name:"BLACK SEDAN",type:5 },
  silverSedan: { name:"SILVER SEDAN",type:4 },
  familySedan: { name:"90s FAMILY SEDAN",type:7 },
  sport: { name:"SPORT GT",type:0 },
  taxi: { name:"CITY TAXI",type:3 }
};
if (!vehicleCatalog[selectedCar]) selectedCar = "priora";
const prices = Object.fromEntries(Object.keys(vehicleCatalog).map((id) => [id, 0]));
let owned = Object.keys(vehicleCatalog);
let vehicleLoadToken = 0;

let currentPlayerModel = null;
const rearLamps=new Set();
let toastTimer;

function saveProgress() {
  storage.setItem("dco_money", String(money));
  storage.setItem("dco_owned", JSON.stringify(owned));
  storage.setItem("dco_selected_car", selectedCar);
}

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
function customizeFinish(material,height) {
  const paint=selectedPaint===null ? null : new THREE.Color(selectedPaint);
  const tint=tuningState.glass==="dark";
  const darkRims=tuningState.rims==="dark";
  if(!paint && !tint && !darkRims)return;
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
async function loadSelectedVehicle(){
  const id=selectedCar;
  const token=++vehicleLoadToken;
  const entry=vehicleCatalog[id];
  const type=carTypes[entry.type];
  rearLamps.clear();
  if(currentPlayerModel){
    activeCar.remove(currentPlayerModel);
    if(currentPlayerModel.isMesh)currentPlayerModel.material.dispose();
    currentPlayerModel=null;
  }
  try{
    if(id==="priora"){
      prioraCache??=prioraSource();
      const source=await prioraCache;
      if(token!==vehicleLoadToken)return false;
      currentPlayerModel=createPriora(source);
    }else{
      const data=await cityModel(type.name,type.length);
      if(token!==vehicleLoadToken)return false;
      currentPlayerModel=new THREE.Mesh(data.Near,data.mat.clone());
      currentPlayerModel.castShadow=currentPlayerModel.receiveShadow=true;
      customizeFinish(currentPlayerModel.material,data.size.y);
    }
    activeCar.add(currentPlayerModel);
    const [width,y,z]=id==="priora"?[.69,.78,2.21]:carTypes[entry.type].tail;
    for(const s of tailSprites)s.position.set(Math.sign(s.position.x)*width,y,-z);
    showCockpit();
    updateLighting();
    return true;
  }catch(error){
    if(token!==vehicleLoadToken)return false;
    if(id==="priora")prioraCache=null;
    console.warn("Ошибка загрузки автомобиля",error);
    showToast("Не удалось загрузить машину. Проверь сеть или выбери другую.");
    return false;
  }
}

// ГАРАЖ: выбор без оплаты и без блокировок
const carChoices = document.getElementById("carChoices");
function updateGarageUI() {
  if (!carChoices) return;
  const currentConfig = vehicleCatalog[selectedCar] || vehicleCatalog.priora;
  const carDisplay = document.getElementById("carDisplay");
  if (carDisplay) carDisplay.textContent = currentConfig.name;
  const carSub = document.getElementById("carSub");
  if (carSub) carSub.textContent = "URBAN SERIES";
  carChoices.querySelectorAll("[data-car]").forEach((button) => {
    const model = button.dataset.car;
    const config = vehicleCatalog[model];
    const isSelected = selectedCar === model;
    const title = config?.name || model.toUpperCase();
    const small = button.querySelector("small");
    if (small) small.textContent = isSelected ? "ВЫБРАНА" : "БЕСПЛАТНО";
    button.classList.toggle("selected", isSelected);
    button.classList.remove("locked");
    button.setAttribute("aria-label", title + (isSelected ? ", выбрана" : ", бесплатно"));
  });
}
if (carChoices) {
  carChoices.querySelectorAll("[data-car]").forEach((button) => {
    button.addEventListener("click", () => {
      const model = button.dataset.car;
      if (!vehicleCatalog[model]) return;
      if(selectedCar!==model)selectedPaint=null;
      selectedCar = model;
      saveProgress();
      updateGarageUI();
      updateHUD();
      if (started) loadSelectedVehicle();
      else showToast(vehicleCatalog[model].name + " ВЫБРАНА • БЕСПЛАТНО");
    });
  });
}
updateGarageUI();

// УПРАВЛЕНИЕ: РУЛЬ, ПЕДАЛИ И МЕХАНИЧЕСКИЙ СЕЛЕКТОР D/R/N
const keys = { gas: false, brake: false, handbrake: false, left: false, right: false };
let wheelSteerInput = 0;
let speed = 0;
let heading = 0;
let gearMode = "D";
let cameraMode = "third";
let carCondition = 100;
let lastImpactAt = 0;

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    keys[key] = true;
    el.setPointerCapture?.(e.pointerId);
  });
  const release = () => { keys[key] = false; };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(event, release);
}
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
if (steeringWheel) {
  let wheelPointerId = null;
  let wheelStartX = 0;
  let wheelValue = 0;
  const setWheel = (value) => {
    wheelValue = Math.max(-1, Math.min(1, value));
    wheelSteerInput = wheelValue;
    keys.left = wheelValue < -0.12;
    keys.right = wheelValue > 0.12;
    steeringWheel.style.setProperty("--wheel-angle", (wheelValue * 125) + "deg");
    steeringWheel.setAttribute("aria-valuenow", String(Math.round(wheelValue * 100)));
  };
  steeringWheel.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    wheelPointerId = event.pointerId;
    wheelStartX = event.clientX;
    steeringWheel.setPointerCapture?.(event.pointerId);
    setWheel(0);
  });
  steeringWheel.addEventListener("pointermove", (event) => {
    if (event.pointerId !== wheelPointerId) return;
    event.preventDefault();
    setWheel((event.clientX - wheelStartX) / 58);
  });
  const releaseWheel = (event) => {
    if (event.pointerId !== wheelPointerId) return;
    wheelPointerId = null;
    setWheel(0);
  };
  ["pointerup","pointercancel","lostpointercapture"].forEach((name) => steeringWheel.addEventListener(name, releaseWheel));
  steeringWheel.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") setWheel(-1);
    if (event.key === "ArrowRight") setWheel(1);
    if (event.key === "Enter" || event.key === " ") setWheel(0);
  });
}

const gearButtons = document.querySelectorAll("[data-gear]");
gearButtons.forEach((button) => button.addEventListener("click", () => {
  gearMode = button.dataset.gear;
  gearButtons.forEach((b) => b.classList.toggle("active", b === button));
  const gearLabel = document.getElementById("gear");
  if (gearLabel) gearLabel.textContent = gearMode;
  if (gearMode !== "D" && gearMode !== "R") speed = 0;
  showToast("ПЕРЕДАЧА: " + gearMode);
}));

window.addEventListener("keydown", (e) => {
  if(!started || e.target.tagName==="INPUT")return;
  if (e.key === "ArrowUp" || e.code === "KeyW") keys.gas = true;
  if (e.key === "ArrowDown" || e.code === "KeyS") keys.brake = true;
  if (e.key === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.key === "ArrowRight" || e.code === "KeyD") keys.right = true;
});

window.addEventListener("keyup", (e) => {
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
  person.position.set(activeCar.position.x+sideX*2.7,0,activeCar.position.z+sideZ*2.7);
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
 showCockpit();
});
// РЕЖИМЫ ГЛАВНОГО МЕНЮ И БАЗОВЫЙ ВЫБОР ЦВЕТА КУЗОВА.
let selectedMode = "single";
const modeButtons = document.querySelectorAll("[data-mode]");
modeButtons.forEach((button) => button.addEventListener("click", () => {
  selectedMode = button.dataset.mode;
  modeButtons.forEach((item) => item.classList.toggle("selected", item === button));
  const paintPanel = document.getElementById("paintPanel");
  if (paintPanel) paintPanel.hidden = false;
  if (selectedMode === "tuning" || selectedMode === "shop") {
    document.querySelector('[data-menu-tab="garage"]').click();
    document.getElementById(selectedMode==="tuning"?"paintPanel":"carChoices").scrollIntoView({block:"center"});
    selectedMode="single";
    modeButtons.forEach(item=>item.classList.toggle("selected",item.dataset.mode==="single"));
    return;
  }
  if (selectedMode === "online") showToast("ОНЛАЙН: НУЖЕН СЕТЕВОЙ СЕРВЕР — РЕЖИМ ПОКА НЕ АКТИВЕН");
  
}));
let selectedPaint = null;
function applyBodyPaint(hex) {
  selectedPaint=hex;
  if(currentPlayerModel)currentPlayerModel.traverse(node=>{
    if(node.isMesh && node.material.name==="Car Paint")
      node.material.color.setHex(hex);
  });
  showToast("ЦВЕТ КУЗОВА ИЗМЕНЁН");
}
document.querySelectorAll("[data-paint]").forEach((button) => button.addEventListener("click", () => applyBodyPaint(Number(button.dataset.paint))));

// ДОПОЛНИТЕЛЬНЫЙ ВНЕШНИЙ ТЮНИНГ: спойлер, диски, высота и тонировка.
const tuningState = { spoiler: false, rims: "sport", ride: "stock", glass: "clear" };
const tuningParts = new THREE.Group();
activeCar.add(tuningParts);
function rebuildTuning() {
  tuningParts.children.forEach(n=>{n.geometry.dispose();n.material.dispose()});
  tuningParts.clear();
  const carbon = new THREE.MeshStandardMaterial({ color: 0x101417, metalness: .72, roughness: .28 });
  if (tuningState.spoiler) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.65,.10,.34), carbon);
    wing.position.set(0,1.52,-2.02);
    tuningParts.add(wing);
    for (const x of [-.58,.58]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.09,.28,.09), carbon);
      leg.position.set(x,1.38,-1.92);
      tuningParts.add(leg);
    }
  }
  activeCar.traverse(node => {
    if(!node.isMesh || !node.geometry || node.geometry.type!=="CylinderGeometry" || node.position.y<.25 || node.position.y>.8) return;
    const mats=Array.isArray(node.material)?node.material:[node.material];
    mats.forEach(m=>{
      if(!m || !m.color) return;
      if(m.color.getHex()===0xaaaaaa || m.color.getHex()===0xc2c8ca || m.color.getHex()===0x15191d) {
        m.color.setHex(tuningState.rims==="dark"?0x15191d:0xc2c8ca);
      }
    });
  });
  activeCar.position.y = tuningState.ride==="low" ? -.12 : 0;
  contact.position.y=.057-activeCar.position.y;

}
document.querySelectorAll("[data-tune]").forEach(button=>button.addEventListener("click",()=>{
  tuningState[button.dataset.tune]=button.dataset.value==="on"?true:button.dataset.value==="off"?false:button.dataset.value;
  storage.setItem("dco_tuning",JSON.stringify(tuningState));
  rebuildTuning();
  document.querySelectorAll("[data-tune]").forEach(b=>b.classList.toggle("active",b.dataset.tune===button.dataset.tune && b.dataset.value===button.dataset.value));
  const status=document.getElementById("tuningStatus");
  if(status) status.textContent="ТЮНИНГ ПРИМЕНЁН • "+button.textContent;
}));
try { Object.assign(tuningState,JSON.parse(storage.getItem("dco_tuning")||"{}")); } catch {}
rebuildTuning();


// ЗАПУСК
const playBtn = document.getElementById("playBtn");
const nameInput=document.getElementById("playerName");
nameInput.value=storage.getItem("dco_driver")||"Driver";
function releaseInputs(){
  for(const key in keys) keys[key]=false;
  wheelSteerInput=0;
  steeringWheel.style.setProperty("--wheel-angle","0deg");
}
window.addEventListener("blur",releaseInputs);
document.addEventListener("visibilitychange",releaseInputs);
document.getElementById("backBtn").addEventListener("click",()=>{
  if(!started)return;
  if(headlightsOn)lightsControlBtn.click();
  started=false;
  cancelAnimationFrame(frameId);
  releaseInputs();
  if(engineGain)engineGain.gain.setValueAtTime(0,audioContext.currentTime);
  playerMode="car"; person.visible=false;
  personCollider.x=personCollider.z=9999;
  exitCarBtn.textContent="ВЫЙТИ ИЗ АВТО";
  document.body.classList.remove("game-active","on-foot");
  document.getElementById("startScreen").hidden=false;
  document.getElementById("toast").style.display="none";
  speed=0;heading=0;carCondition=100;activeCar.rotation.y=0;
  document.getElementById("carCondition").textContent="100%";
  document.getElementById("carCondition").style.color="";
  damageGroup.clear();
  for(const p of smokePuffs){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();}
  smokePuffs.length=0;
  gearMode="D";gearButtons.forEach(b=>b.classList.toggle("active",b.dataset.gear==="D"));
  cameraMode="third";cameraBtn.textContent="КАМЕРА";
  showCockpit();
  applyMap(selectedMap);
  document.querySelector('[data-menu-tab="play"]').click();
  ++vehicleLoadToken;
});
window.addEventListener("keydown",e=>{
  if(!started || e.repeat)return;
  if(e.key==="Escape" && worldMapOverlay.classList.contains("open"))closeWorldMap.click();
  else if(e.code==="KeyC")cameraBtn.click();
  else if(e.code==="KeyM")(worldMapOverlay.classList.contains("open")?closeWorldMap:miniMapBtn).click();
});

if (playBtn) {
  playBtn.disabled=false;
  playBtn.innerHTML="НАЧАТЬ ИГРУ <span>➜</span>";
  playBtn.addEventListener("click", async () => {
    if (selectedMode === "online") { showToast("ОНЛАЙН ПОЯВИТСЯ ПОСЛЕ ПОДКЛЮЧЕНИЯ СЕРВЕРА"); return; }
    if(playBtn.disabled || started)return;
    const menu=document.getElementById("startScreen");
    menu.inert=true;
    playBtn.disabled=true;
    playBtn.textContent="ЗАГРУЗКА МАШИН И УЛИЦ…";
    startEngineAudio();
    if(engineGain)engineGain.gain.setValueAtTime(0,audioContext.currentTime);
    let loaded=false;
    try{
      const [player]=await Promise.all([loadSelectedVehicle(),Promise.race([readyForStreet,new Promise(done=>setTimeout(done,8000))])]);
      loaded=player;
    }finally{
      menu.inert=false;
      playBtn.disabled=false;
      playBtn.innerHTML="НАЧАТЬ ИГРУ <span>➜</span>";
    }
    if(!loaded)return;
    rebuildTuning();
    applyMap(selectedMap);
    releaseInputs();
    trafficSim=createTraffic(density,districts[selectedMap].x);
    traffic=trafficSim.cars;
    camera.position.set(activeCar.position.x,2.70,activeCar.position.z-6.55);
    camera.lookAt(activeCar.position.x,1.32,activeCar.position.z+2.7);
    document.getElementById("netText").textContent=districts[selectedMap].label.toUpperCase();
    document.getElementById("playerCount").textContent="ОДИНОЧНАЯ ИГРА";
    started = true;
    if(timeMode==="night" && !headlightsOn) lightsControlBtn.click();
    clock.getDelta();
    startEngineAudio();
    document.getElementById("startScreen").hidden=true;
    document.querySelectorAll(".topbar,.left-panel,.right-panel,.bottom-controls").forEach((el) => el.classList.add("game-hud-visible"));
    document.body.classList.add("game-active");
    const driverName = document.getElementById("playerName");
    storage.setItem("dco_driver",driverName.value);
    const playerHudName = document.getElementById("playerHudName");
    if (playerHudName && driverName) playerHudName.textContent = (driverName.value || "ВОДИТЕЛЬ").toUpperCase().slice(0, 18);

    animate();
  });
}

// ЖИВАЯ КАРТА ГОРОДА: мини-карта и полноэкранный вид с положением машины.
let lastMapUpdate=0;
function refreshCityMaps(force=false) {
  const now=performance.now();
  if(!force && now-lastMapUpdate<100)return;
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
  worldMapOverlay.classList.add("open"); worldMapOverlay.setAttribute("aria-hidden","false"); refreshCityMaps(true);
});
if (closeWorldMap && worldMapOverlay) closeWorldMap.addEventListener("click", () => {
  worldMapOverlay.classList.remove("open"); worldMapOverlay.setAttribute("aria-hidden","true");
});
if (worldMapOverlay) worldMapOverlay.addEventListener("click", (event) => {
  if (event.target === worldMapOverlay) { worldMapOverlay.classList.remove("open"); worldMapOverlay.setAttribute("aria-hidden","true"); }
});

// ИНТЕРФЕЙС
function updateHUD() {
  const speedEl = document.getElementById("speed");
  if (speedEl) speedEl.textContent = Math.round(Math.abs(speed) * 3.6);
  const speedFill = document.getElementById("speedFill");
  if (speedFill) speedFill.style.width = Math.min(100, Math.abs(speed) / 32 * 100) + "%";
  const gearEl = document.getElementById("gear");
  if (gearEl) gearEl.textContent = gearMode;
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
  activeCar.position.set(city.x-lane,tuningState.ride==="low"?-.12:0,-48);
  contact.position.y=.057-activeCar.position.y;
  document.querySelectorAll("[data-map]").forEach(b=>b.classList.toggle("selected",b.dataset.map===id));
  document.getElementById("assetStatus").textContent=city.label+"  /  "+city.avenue+"    •    Свободная поездка";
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
  const count = 520;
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
  cameraMode = cameraMode === "third" ? "first" : "third";
  showCockpit();
  cameraBtn.textContent = cameraMode === "first" ? "1-Е ЛИЦО" : "3-Е ЛИЦО";
  showToast(cameraMode === "first" ? "КАМЕРА ИЗ САЛОНА" : "КАМЕРА СНАРУЖИ");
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
  const dt = Math.min(clock.getDelta(), 0.1);
  trafficSim.update(dt,activeCar.position,playerMode==="walk"?person.position:null);

  if (started) {
    if (engineOscillator && audioContext && engineGain) {
      engineOscillator.frequency.setTargetAtTime(54 + Math.abs(speed) * 4.1, audioContext.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(soundEnabled ? 0.012 + Math.min(Math.abs(speed) / 32, 1) * 0.018 : 0, audioContext.currentTime, 0.08);
    }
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
      personRig.leftArm.rotation.x=swing;personRig.rightArm.rotation.x=-swing;
      personRig.leftLeg.rotation.x=-swing;personRig.rightLeg.rotation.x=swing;
      const footCamera=new THREE.Vector3(person.position.x-Math.sin(heading)*6.2,3.2,person.position.z-Math.cos(heading)*6.2);
      camera.position.lerp(footCamera,1-Math.exp(-dt*6));
      camera.lookAt(person.position.x+Math.sin(heading)*1.8,1.25,person.position.z+Math.cos(heading)*1.8);
      speed=0;
    }else{

      if (keys.handbrake) speed = Math.sign(speed)*Math.max(0,Math.abs(speed)-32*dt);
      else if (keys.gas && gearMode === "D") speed = Math.min(speed + 12 * dt, 32);
      else if (keys.gas && gearMode === "R") speed = Math.max(speed - 7 * dt, -8);
      else if (keys.brake) speed = Math.sign(speed)*Math.max(0,Math.abs(speed)-25*dt);
      else speed *= Math.pow(keys.handbrake ? 0.90 : 0.988,dt*60);

      const steeringPower = Math.min(Math.abs(speed) / 7, 1);
      const steerInput = Math.abs(wheelSteerInput) > 0.08 ? wheelSteerInput : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      heading -= steerInput * 1.45 * steeringPower * dt * (speed >= 0 ? 1 : -1);
      const forward = new THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
      const nextX = activeCar.position.x + forward.x * speed * dt;
      const nextZ = activeCar.position.z + forward.z * speed * dt;
      if (!blocked(nextX,nextZ)) {
        activeCar.position.x=nextX;activeCar.position.z=nextZ;activeCar.rotation.y=heading;
      } else {
        const now=performance.now();
        if(Math.abs(speed)>2&&now-lastImpactAt>900){
          carCondition=Math.max(0,carCondition-Math.max(1,Math.round(Math.abs(speed)*.22)));
          lastImpactAt=now;
          showToast("АВАРИЯ! КУЗОВ ПОВРЕЖДЁН • "+carCondition+"%");
          showCrashDamage(Math.abs(speed));
          const conditionEl=document.getElementById("carCondition");
          if(conditionEl){conditionEl.textContent=carCondition+"%";conditionEl.style.color=carCondition<35?"#ff6868":"#c8f169";}
        }
        speed=0;
      }

      if(cameraMode==="first"){
        activeCar.updateMatrixWorld(true);
        cockpit.getObjectByName("cockpit-wheel").rotation.z=steerInput*1.18;
        const cockpitEye=new THREE.Vector3(.4,1.6,-.13).applyMatrix4(activeCar.matrixWorld);
        const cockpitLook=new THREE.Vector3(.4,1.28,8).applyMatrix4(activeCar.matrixWorld);
        camera.position.lerp(cockpitEye,1-Math.exp(-dt*12));
        camera.lookAt(cockpitLook);
      }else{
        const desiredCamera=new THREE.Vector3(activeCar.position.x-Math.sin(heading)*6.55,2.70,activeCar.position.z-Math.cos(heading)*6.55);
        camera.position.lerp(desiredCamera,1-Math.exp(-dt*7));
        const cameraFocus=new THREE.Vector3(activeCar.position.x+Math.sin(heading)*2.7,1.32,activeCar.position.z+Math.cos(heading)*2.7);
        camera.lookAt(cameraFocus);
      }
    }
    for(let i=smokePuffs.length-1;i>=0;i--){
      const p=smokePuffs[i];p.life-=dt;p.mesh.position.y+=dt*.72;p.mesh.scale.multiplyScalar(1+dt*.75);
      p.mesh.material.opacity=Math.max(0,.32*(p.life/p.max));
      if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();smokePuffs.splice(i,1);}
    }
    if(playerMode==="car"&&carCondition<55&&performance.now()-lastSmokeAt>1350){lastSmokeAt=performance.now();spawnSmokePuff();}
    updateHUD();
  }
  const focus=playerMode==="walk"?person.position:activeCar.position;
  world.update(focus,camera,trafficSim.time,graphicsQuality,weatherMode,sun);
  fleet.sync(traffic,focus,timeMode==="night",scene.fog.far,graphicsQuality);

  renderer.render(scene, camera);
}

applyMap("moscow");
updateHUD();
