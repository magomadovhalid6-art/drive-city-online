
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/DRACOLoader.js";

// DRIVE CITY ONLINE
const mount = document.getElementById("game");
if (!mount) throw new Error("Не найден элемент #game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 350);

const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
  alpha: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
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
  scene.background.setHex(night ? 0x07111f : 0x9bbbd0);
  scene.fog.color.setHex(night ? 0x101b2c : 0x9bbbd0);
  hemiLight.intensity = night ? 0.48 : 2;
  sun.color.setHex(night ? 0x9bbcff : 0xfff0d8);
  sun.intensity = night ? 0.28 : 3;
  renderer.toneMappingExposure = night ? 0.82 : 1.12;
  document.querySelectorAll("[data-time]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.time === timeMode);
  });
  showToast(night ? "НОЧЬ В ГОРОДЕ" : "ДЕНЬ В ГОРОДЕ");
}
function setGraphicsQuality(level) {
  graphicsQuality = ["low", "medium", "high"].includes(level) ? level : "medium";
  const limits = { low: 1, medium: 1.2, high: 1.5 };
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
  if (engineGain && audioContext) engineGain.gain.setTargetAtTime(soundEnabled ? 0.018 : 0, audioContext.currentTime, 0.08);
  soundToggle.textContent = soundEnabled ? "ЗВУК: ВКЛ" : "ЗВУК: ВЫКЛ";
});

const clock = new THREE.Clock();
const colliders = [];
const traffic = [];
const cityBuildingGroups = [];
const cityTreeGroups = [];
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

const roadMat = new THREE.MeshStandardMaterial({ color: 0x30343a });
const grassMat = new THREE.MeshStandardMaterial({ color: 0x55764c });
const windowMat = new THREE.MeshStandardMaterial({
  color: 0x527b91, metalness: 0.3, roughness: 0.25
});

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

function addCollider(x, z, halfX, halfZ) {
  colliders.push({ x, z, halfX, halfZ });
}

// ГОРОД
box(2300, 0.2, 2300, grassMat, 0, -0.2, 0);
box(18, 0.12, 2300, roadMat, 0, 0, 0);

const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
for (let z = -1140; z < 1150; z += 12) {
  box(0.22, 0.03, 5, lineMat, 0, 0.08, z);
}

for (let z = -410; z <= 410; z += 24) {
  for (const side of [-1, 1]) {
    const w = 12 + Math.random() * 7;
    const d = 14 + Math.random() * 8;
    const h = 12 + Math.random() * 35;
    const x = side * (52 + w / 2 + Math.random() * 9);

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(
        0.08, 0.08, 0.55 + Math.random() * 0.2
      )
    });

    box(w, h, d, mat, x, h / 2, z);

    for (let floor = 2; floor < h - 2; floor += 4) {
      for (let wx = -w / 2 + 1.5; wx < w / 2 - 1; wx += 3) {
        box(1.5, 1.8, 0.12, windowMat,
          x + wx, floor, z - d / 2 - 0.08);
      }
    }

    addCollider(x, z, w / 2 + 0.8, d / 2 + 0.8);
  }
}


// РАСШИРЕННЫЙ ГОРОД: РАЙОНЫ, ПЕРЕКРЁСТКИ, ТРОТУАРЫ И ФОНАРИ
const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xaaa9a1, roughness: 0.95 });
const curbMat = new THREE.MeshStandardMaterial({ color: 0x686b6d });
const asphaltLineMat = new THREE.MeshStandardMaterial({ color: 0xe8dfb8 });
const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x252a2d, metalness: 0.65, roughness: 0.4 });
const lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xffe6ad, emissive: 0x8b6b32, emissiveIntensity: 0.55 });
const parkMat = new THREE.MeshStandardMaterial({ color: 0x416b3d });
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x59402b });
const treeLeafMats = [
  new THREE.MeshStandardMaterial({ color: 0x315d35 }),
  new THREE.MeshStandardMaterial({ color: 0x477b40 }),
  new THREE.MeshStandardMaterial({ color: 0x62864a })
];

function cityRoad(x, z, width, depth) {
  box(width, 0.13, depth, roadMat, x, 0.015, z);
  // бордюры по краям дороги
  for (const side of [-1, 1]) {
    box(0.42, 0.22, depth, curbMat, x + side * (width / 2 + 0.22), 0.09, z);
    box(2.4, 0.16, depth, sidewalkMat, x + side * (width / 2 + 1.55), 0.11, z);
  }
}

function addStreetLamp(x, z) {
  const pole = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.5, 8), lampPoleMat);
  stem.position.y = 2.75;
  pole.add(stem);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), lampPoleMat);
  arm.position.set(0.48, 5.35, 0);
  pole.add(arm);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.3), lampGlowMat);
  bulb.position.set(0.88, 5.23, 0);
  pole.add(bulb);
  pole.position.set(x, 0, z);
  scene.add(pole);
}

function addCityTree(x,z,scale=1){
 const tree=new THREE.Group(), bark=new THREE.MeshStandardMaterial({color:0x60432d,roughness:1});
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.3,3.2,10),bark);trunk.position.y=1.6;trunk.castShadow=true;tree.add(trunk);
 for(let b=0;b<4;b++){const br=new THREE.Mesh(new THREE.CylinderGeometry(.05,.11,1.35,7),bark);br.position.set(Math.cos(b*Math.PI/2)*.38,2.25,Math.sin(b*Math.PI/2)*.38);br.rotation.z=Math.cos(b*Math.PI/2)*-.55;br.rotation.x=Math.sin(b*Math.PI/2)*.55;tree.add(br);}
 for(let k=0;k<7;k++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(k<3?1.02:.48,14,12),treeLeafMats[k%3]);leaf.position.set(k<3?(Math.random()-.5)*.5:Math.cos(k*Math.PI/2)*.75,2.8+(k<3?k*.58:Math.random()*.5),k<3?(Math.random()-.5)*.5:Math.sin(k*Math.PI/2)*.75);leaf.scale.set(1.1,1.12,1.08);leaf.castShadow=true;tree.add(leaf);}
 tree.position.set(x,0,z);tree.scale.setScalar(scale);scene.add(tree);
 cityTreeGroups.push({group:tree,x,z,scale});
}

function addDistrictBuilding(x, z, w, d, h, color) {
  const building = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x777a7b, roughness: 0.72 });
  const darkGlass = new THREE.MeshStandardMaterial({
    color: 0x142a38, metalness: 0.42, roughness: 0.2
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  building.add(body);

  // Крыша с парапетом и техническими блоками.
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.38, d + 0.8), trim);
  roof.position.y = h + 0.19;
  building.add(roof);
  if(h<=23){
    const pitchedRoof=new THREE.Mesh(new THREE.ConeGeometry(1,1,4),new THREE.MeshStandardMaterial({color:0x555b5d,roughness:.9}));
    pitchedRoof.scale.set(w*.72,4.2,d*.72);
    pitchedRoof.rotation.y=Math.PI/4;
    pitchedRoof.position.set(0,h+2.25,0);
    pitchedRoof.castShadow=true;
    building.add(pitchedRoof);
  }
  const parapet = new THREE.MeshStandardMaterial({ color: 0x9b9b94, roughness: 0.9 });
  const parapetH = 0.8;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, parapetH, d + 0.7), parapet);
    rail.position.set(sx * (w / 2 - 0.1), h + 0.72, 0);
    building.add(rail);
  }
  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, 0.22), parapet);
    rail.position.set(0, h + 0.72, sz * (d / 2 - 0.1));
    building.add(rail);
  }
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x62696b, metalness: 0.35, roughness: 0.7 });
  for (let i = 0; i < 2; i++) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 1.7), hvacMat);
    unit.position.set(-w * 0.22 + i * w * 0.44, h + 0.85, 0);
    building.add(unit);
  }

  const rows = Math.max(2, Math.floor((h - 3) / 4.1));
  const cols = Math.max(2, Math.floor(w / 4.1));
  const windowGeo = new THREE.BoxGeometry(1.45, 1.65, 0.14);
  const frontZ = -d / 2 - 0.09;
  const frontWindows = new THREE.InstancedMesh(windowGeo, windowMat, rows * cols);
  const sideWindows = new THREE.InstancedMesh(windowGeo, windowMat, rows * 2);
  const dummy = new THREE.Object3D();
  let wi = 0;
  for (let row = 0; row < rows; row++) {
    const wy = 3.0 + row * 4.0;
    for (let col = 0; col < cols; col++) {
      const wx = -w / 2 + (col + 0.8) * w / (cols + 0.5);
      dummy.position.set(wx, wy, frontZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      frontWindows.setMatrixAt(wi++, dummy.matrix);
    }
    for (const side of [-1, 1]) {
      dummy.position.set(side * (w / 2 + 0.09), wy, 0);
      dummy.rotation.set(0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
      dummy.updateMatrix();
      sideWindows.setMatrixAt(row * 2 + (side > 0 ? 1 : 0), dummy.matrix);
    }
  }
  frontWindows.instanceMatrix.needsUpdate = true;
  sideWindows.instanceMatrix.needsUpdate = true;
  building.add(frontWindows, sideWindows);

  // Балконы на жилых этажах — отдельные плиты и тонкие ограждения.
  const balconyFloorGeo = new THREE.BoxGeometry(2.25, 0.16, 0.72);
  const balconyRailGeo = new THREE.BoxGeometry(2.25, 0.12, 0.08);
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0x777f82, metalness: 0.35, roughness: 0.55 });
  const balconyCount = Math.max(1, Math.floor(rows / 2)) * Math.max(1, Math.ceil(cols / 2));
  const balconyFloors = new THREE.InstancedMesh(balconyFloorGeo, balconyMat, balconyCount);
  const balconyRails = new THREE.InstancedMesh(balconyRailGeo, balconyMat, balconyCount);
  let bi = 0;
  for (let row = 1; row < rows; row += 2) {
    for (let col = 0; col < cols; col += 2) {
      const bx = -w / 2 + (col + 0.8) * w / (cols + 0.5);
      const by = 3.0 + row * 4.0 - 0.95;
      dummy.position.set(bx, by, frontZ - 0.38);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      balconyFloors.setMatrixAt(bi, dummy.matrix);
      dummy.position.set(bx, by + 0.42, frontZ - 0.72);
      dummy.updateMatrix();
      balconyRails.setMatrixAt(bi, dummy.matrix);
      bi++;
    }
  }
  balconyFloors.count = bi;
  balconyRails.count = bi;
  balconyFloors.instanceMatrix.needsUpdate = true;
  balconyRails.instanceMatrix.needsUpdate = true;
  building.add(balconyFloors, balconyRails);

  // Витрины и козырёк первого этажа.
  const storefront = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.65, 0.16), darkGlass);
  storefront.position.set(0, 1.65, frontZ - 0.02);
  building.add(storefront);
  const signMat = new THREE.MeshStandardMaterial({
    color: [0x315d72, 0x6d4932, 0x435c42, 0x594b70][Math.floor(Math.random() * 4)],
    emissive: 0x111820, roughness: 0.65
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.48, 0.22), signMat);
  sign.position.set(0, 3.25, frontZ - 0.08);
  building.add(sign);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.16, 1.0), trim);
  awning.position.set(0, 2.95, frontZ - 0.48);
  building.add(awning);

  building.position.set(x, 0, z);
  scene.add(building);
  cityBuildingGroups.push({ group: building, x, z, w, d, h });
  addCollider(x, z, w / 2 + 1.2, d / 2 + 1.2);
}

// ЦЕНТРАЛЬНЫЙ ПРОСПЕКТ: ТРОТУАРЫ, БОРДЮРЫ, ДЕРЕВЬЯ И ОСВЕЩЕНИЕ
for (const side of [-1, 1]) {
  box(3.2, 0.16, 500, sidewalkMat, side * 11.7, 0.08, 0);
  box(0.28, 0.22, 500, curbMat, side * 9.95, 0.1, 0);
  for (let z = -428; z <= 428; z += 32) {
    addStreetLamp(side * 13.7, z);
  }
  for (let z = -216; z <= 216; z += 48) {
    addCityTree(side * 17.0, z, 0.82 + Math.random() * 0.12);
  }
}

// ГОРОДСКАЯ ИНФРАСТРУКТУРА: остановки, скамейки и урны.
const streetMetal = new THREE.MeshStandardMaterial({color:0x303b40,metalness:.72,roughness:.36});
const shelterGlass = new THREE.MeshStandardMaterial({color:0x7da4ad,metalness:.28,roughness:.22,transparent:true,opacity:.48});
const benchWood = new THREE.MeshStandardMaterial({color:0x79583b,roughness:.82});
const signBlue = new THREE.MeshStandardMaterial({color:0x176c9a,roughness:.55});
const binMat = new THREE.MeshStandardMaterial({color:0x46535a,metalness:.4,roughness:.7});
function addCityBusStop(x,z,side=1) {
  const stop = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8,.22,2.1),streetMetal);
  roof.position.set(0,3.05,0); stop.add(roof);
  for(const sx of [-2.65,2.65]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.12,3,.12),streetMetal);
    post.position.set(sx,1.5,0); stop.add(post);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(.055,2.25,1.8),shelterGlass);
    glass.position.set(sx*.91,1.62,0); stop.add(glass);
  }
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(5.2,2.2,.055),shelterGlass);
  backGlass.position.set(0,1.62,.92); stop.add(backGlass);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4,.16,.48),benchWood);
  seat.position.set(0,.82,.48); stop.add(seat);
  for(const sx of [-1.45,1.45]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.1,.8,.1),streetMetal);
    leg.position.set(sx,.4,.48); stop.add(leg);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.48,2.6,.16),signBlue);
  sign.position.set(3.25,1.3,0); stop.add(sign);
  const signTop = new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.2),new THREE.MeshStandardMaterial({color:0xc8f169,emissive:0x33451a}));
  signTop.position.set(3.25,2.65,0); stop.add(signTop);
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(.28,.32,.82,10),binMat);
  bin.position.set(-3.45,.42,.3); stop.add(bin);
  stop.position.set(x,0,z); stop.rotation.y=side<0?Math.PI:0;
  scene.add(stop);
}
for(const side of [-1,1]) {
  for(const z of [-300,-100,100,300]) addCityBusStop(side*91,z,side);
  for(const z of [-250,-50,150,350]) {
    const bench = new THREE.Group();
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.4,.14,.48),benchWood);
    plank.position.y=.62; bench.add(plank);
    for(const sx of [-.9,.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.12,.62,.12),streetMetal);
      leg.position.set(sx,.31,0); bench.add(leg);
    }
    bench.position.set(side*24,0,z); scene.add(bench);
  }
}

// ПЕШЕХОДНЫЕ ПЕРЕХОДЫ НА ГЛАВНОЙ УЛИЦЕ
const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xf0eee4, roughness: 0.9 });
for (const z of [-180, -90, 0, 90, 180]) {
  for (let x = -7.5; x <= 7.5; x += 2.5) {
    box(1.25, 0.035, 5.5, crosswalkMat, x, 0.095, z);
  }
}

// ЧЕТЫРЕ ПРОДОЛЬНЫЕ УЛИЦЫ В ЖИЛЫХ РАЙОНАХ
for (const side of [-1, 1]) {
  for (const roadX of [78, 158, 238, 318, 398]) {
    cityRoad(side * roadX, 0, 11, 880);
    // прерывистая разметка
    for (let z = -232; z <= 232; z += 18) {
      box(0.18, 0.035, 6, asphaltLineMat, side * roadX, 0.105, z);
    }
  }

  // Поперечные улицы и перекрёстки
  for (const crossZ of [-400, -300, -200, -100, 0, 100, 200, 300, 400]) {
    cityRoad(side * 158, crossZ, 165, 11);
    for (let x = 82; x <= 235; x += 8) {
      box(0.7, 0.035, 0.18, asphaltLineMat, side * x, 0.105, crossZ);
    }
  }

  // Новая внешняя сетка улиц расширяет игровую территорию до 900 × 900 м.
  for (const crossZ of [-300, -200, -100, 0, 100, 200, 300]) {
    cityRoad(side * 358, crossZ, 165, 11);
    for (let x = 280; x <= 435; x += 8) {
      box(0.7, 0.035, 0.18, asphaltLineMat, side * x, 0.105, crossZ);
    }
  }
  for (let z = -330; z <= 330; z += 66) addStreetLamp(side * 308, z);

  // Кварталы с домами, магазинами и небольшими зелёными зонами
  for (const xBase of [112, 192]) {
    for (const zBase of [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360]) {
      const x = side * (xBase + (Math.random() - 0.5) * 8);
      const z = zBase + (Math.random() - 0.5) * 9;
      const w = 23 + Math.random() * 9;
      const d = 25 + Math.random() * 9;
      const h = 16 + Math.random() * 34;
      const colors = [0xc8bba6, 0xb6c0c0, 0xd0c7b8, 0xaaaeb4, 0xc5b6a4];
      addDistrictBuilding(x, z, w, d, h, colors[Math.floor(Math.random() * colors.length)]);

      // деревья вдоль кварталов
      addCityTree(side * (xBase - 20), zBase - 19, 0.85);
      addCityTree(side * (xBase + 20), zBase + 19, 0.9);
    }
  }

  // Фонари вдоль дорог
  for (let z = -410; z <= 410; z += 42) {
    addStreetLamp(side * 69, z);
    addStreetLamp(side * 167, z + 12);
  }
}

// МЕГАКАРТА 2300 × 2300 М: внешние районы, магистрали и переулки.
for (const axis of [-1100, -900, -700, -500, 500, 700, 900, 1100]) {
  cityRoad(axis, 0, 12, 2300);
  cityRoad(0, axis, 2300, 12);
  for (let mark = -1050; mark <= 1050; mark += 140) {
    box(0.18, 0.035, 6, asphaltLineMat, axis, 0.105, mark);
    box(6, 0.035, 0.18, asphaltLineMat, mark, 0.105, axis);
  }
}
const alleyMat = new THREE.MeshStandardMaterial({ color: 0x292e33, roughness: 0.96 });
for (let blockX = -1000; blockX <= 1000; blockX += 200) {
  for (let blockZ = -1000; blockZ <= 1000; blockZ += 200) {
    if (Math.abs(blockX) < 450 && Math.abs(blockZ) < 450) continue;
    box(6, 0.10, 112, alleyMat, blockX + 100, 0.025, blockZ);
    box(112, 0.10, 6, alleyMat, blockX, 0.025, blockZ + 100);
    if ((Math.abs(blockX / 200) + Math.abs(blockZ / 200)) % 2 === 0) {
      const bx = blockX + (blockX >= 0 ? 48 : 152);
      const bz = blockZ + (blockZ >= 0 ? 48 : 152);
      const colors = [0xc8bba6, 0xb6c0c0, 0xd0c7b8, 0xaaaeb4];
      addDistrictBuilding(bx, bz, 25 + Math.random() * 8, 24 + Math.random() * 8, 14 + Math.random() * 22, colors[Math.floor(Math.random() * colors.length)]);
    }
  }
}
for (const x of [-1050, -850, -650, -450, 450, 650, 850, 1050]) {
  for (const z of [-1050, -700, -350, 0, 350, 700, 1050]) addStreetLamp(x, z);
}

// Небольшие площади и скверы между кварталами
for (const side of [-1, 1]) {
  for (const z of [-120, 120]) {
    box(28, 0.12, 30, parkMat, side * 35, 0.02, z);
    for (let i = 0; i < 5; i++) {
      addCityTree(side * (25 + Math.random() * 20), z - 12 + Math.random() * 24, 0.75);
    }
  }
}


// ЖИВАЯ ТРАВА И ПАРКОВЫЕ ЗОНЫ (InstancedMesh для производительности iPhone)
const bladeGeo=new THREE.BufferGeometry();
bladeGeo.setAttribute("position",new THREE.Float32BufferAttribute([0,0,0,-.07,.38,0,.07,.38,0,0,0,0,0,.32,.07,0,.32,-.07],3));bladeGeo.setIndex([0,1,2,3,4,5]);
const blades=new THREE.InstancedMesh(bladeGeo,new THREE.MeshStandardMaterial({color:0x4f8138,roughness:1,side:THREE.DoubleSide}),3600);
const bladeDummy=new THREE.Object3D();let bladeN=0;
for(const c of [{x:-35,z:-120},{x:35,z:-120},{x:-35,z:120},{x:35,z:120},{x:-520,z:-260},{x:520,z:260}])for(let i=0;i<600;i++){
 bladeDummy.position.set(c.x+(Math.random()-.5)*25,.12,c.z+(Math.random()-.5)*25);bladeDummy.rotation.y=Math.random()*Math.PI;const s=.45+Math.random()*.8;bladeDummy.scale.set(s,s,s);bladeDummy.updateMatrix();blades.setMatrixAt(bladeN++,bladeDummy.matrix);
}
blades.count=bladeN;blades.instanceMatrix.needsUpdate=true;scene.add(blades);
const shopPoints=[];
function signTexture(label,bg){const c=document.createElement("canvas");c.width=512;c.height=128;const x=c.getContext("2d");x.fillStyle=bg;x.fillRect(0,0,512,128);x.fillStyle="#fff";x.font="900 48px Arial";x.textAlign="center";x.textBaseline="middle";x.fillText(label,256,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function addStreetShop(x,z,label,kind="market",side=1){
 const g=new THREE.Group(),w=kind==="dealer"?20:13,d=kind==="dealer"?14:11,h=kind==="dealer"?6.5:5.2;
 const wall=new THREE.MeshStandardMaterial({color:kind==="dealer"?0x9ca8ad:0xc9c4b8,roughness:.88}),glass=new THREE.MeshStandardMaterial({color:0x183342,metalness:.25,roughness:.18});
 const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wall);body.position.y=h/2;body.castShadow=true;g.add(body);
 const fz=-side*(d/2+.04),display=new THREE.Mesh(new THREE.BoxGeometry(w*.78,h*.58,.12),glass);display.position.set(0,h*.43,fz);g.add(display);
 const door=new THREE.Mesh(new THREE.BoxGeometry(1.25,h*.66,.16),new THREE.MeshStandardMaterial({color:0x30383c}));door.position.set(w*.32,h*.34,fz-.02);g.add(door);
 const sign=new THREE.Mesh(new THREE.BoxGeometry(w*.88,1.05,.2),new THREE.MeshStandardMaterial({map:signTexture(label,kind==="dealer"?"#172d40":kind==="fuel"?"#8b302b":"#174b36")}));sign.position.set(0,h-.15,fz-.08);g.add(sign);
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(w+1,.22,1.65),new THREE.MeshStandardMaterial({color:0x30383c}));canopy.position.set(0,h*.65,fz-side*.8);g.add(canopy);
 if(kind==="fuel")for(let i=0;i<3;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(.8,1.5,.65),new THREE.MeshStandardMaterial({color:0xe9e9e4}));p.position.set(-w*.25+i*w*.25,.75,fz-side*3);g.add(p);}
 g.position.set(x,0,z);scene.add(g);addCollider(x,z,w/2+.8,d/2+.8);shopPoints.push({x,z,label,kind});
}
for(const side of [-1,1]){addStreetShop(side*36,-82,"MINI MARKET","market",side);addStreetShop(side*36,82,"AUTO PARTS","market",side);addStreetShop(side*47,185,"АЗС DRIVE","fuel",side);addStreetShop(side*55,-220,"АВТОСАЛОН","dealer",side);}
const shrubMat=new THREE.MeshStandardMaterial({color:0x35663a,roughness:1});
for(const p of [{x:-25,z:-130},{x:25,z:-130},{x:-25,z:130},{x:25,z:130}])for(let i=0;i<9;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.7,10,8),shrubMat);b.position.set(p.x+(Math.random()-.5)*17,.48,p.z+(Math.random()-.5)*16);b.scale.y=.72;scene.add(b);}

// ПРОЦЕДУРНАЯ МАШИНА ДЛЯ ДРУГИХ АВТОМОБИЛЕЙ
function createCar(color = 0x202020, variant = 0) {
  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.65, roughness: 0.3
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x172b38, metalness: 0.4, roughness: 0.18
  });

  // Четыре разные силуэта NPC: седан, хэтчбек, универсал и SUV.
  const shapes = [
    { width: 2.05, length: 4.5, cabin: 2.1, height: 1.48, wheelY: .48 },
    { width: 1.95, length: 4.0, cabin: 1.95, height: 1.46, wheelY: .48 },
    { width: 2.0, length: 4.8, cabin: 2.55, height: 1.52, wheelY: .5 },
    { width: 2.15, length: 4.65, cabin: 2.2, height: 1.72, wheelY: .55 }
  ];
  const shape = shapes[variant % shapes.length];
  box(shape.width, 0.65, shape.length, paint, 0, 0.8, 0, car);
  box(shape.width - .13, 0.12, 1.25, paint, 0, 1.12, shape.length * .33, car);
  box(shape.width - .13, 0.12, 1.05, paint, 0, 1.12, -shape.length * .34, car);
  box(shape.width - .35, .75, shape.cabin, glass, 0, shape.height, -.12, car);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x171b1e, metalness: 0.72, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9ca6aa, metalness: 0.9, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb51f20, emissive: 0x3a0505 });
  // Передний и задний бамперы, решётка радиатора
  box(1.98, 0.2, 0.18, trimMat, 0, 0.55, 2.27, car);
  box(1.98, 0.2, 0.18, trimMat, 0, 0.55, -2.27, car);
  box(0.72, 0.24, 0.045, chromeMat, 0, 0.82, 2.37, car);
  box(0.5, 0.28, 0.045, trimMat, 0, 0.83, 2.40, car);
  // Боковые окна и зеркала
  for (const side of [-1, 1]) {
    box(0.06, 0.48, 1.45, glass, side * 0.87, 1.55, -0.18, car);
    box(0.22, 0.13, 0.28, trimMat, side * 1.08, 1.35, 0.78, car);
    box(0.08, 0.08, 0.1, chromeMat, side * 1.19, 1.36, 0.78, car);
  }
  // Задние фонари и боковые молдинги
  box(0.48, 0.24, 0.06, tailMat, -0.68, 0.92, -2.31, car);
  box(0.48, 0.24, 0.06, tailMat, 0.68, 0.92, -2.31, car);
  box(1.55, 0.07, 0.06, chromeMat, 0, 0.63, -2.38, car);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xaaaaaa, metalness: 0.8, roughness: 0.25
  });

  for (const x of [-shape.width * .51, shape.width * .51]) {
    for (const z of [-shape.length * .32, shape.length * .32]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.25, 24),
        wheelMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, shape.wheelY, z);
      car.add(wheel);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.27, 20),
        rimMat
      );
      rim.rotation.z = Math.PI / 2;
      rim.position.set(x * 1.01, shape.wheelY, z);
      car.add(rim);
    }
  }

  const lamp = new THREE.MeshStandardMaterial({
    color: 0xfff2c0, emissive: 0x665522
  });

  box(0.55, 0.22, 0.08, lamp, -0.65, 0.9, 2.28, car);
  box(0.55, 0.22, 0.08, lamp, 0.65, 0.9, 2.28, car);

  scene.add(car);
  return car;
}

// ИГРОВАЯ МАШИНА
const activeCar = new THREE.Group();
scene.add(activeCar);

const placeholder = createCar(0x080808);
scene.remove(placeholder);
activeCar.add(placeholder);

activeCar.position.set(0, 0, 0);


// ПРОЦЕДУРНЫЙ ИНТЕРЬЕР PRIORA: ТОРПЕДО, ПРИБОРЫ, РУЛЬ И СИДЕНЬЯ
function addPrioraInterior() {
  const cabin = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.82 });
  const softMat = new THREE.MeshStandardMaterial({ color: 0x292f33, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x737d82, metalness: 0.72, roughness: 0.28 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x07151b, emissive: 0x12313a, emissiveIntensity: 0.65 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: 0.96 });
  box(1.95, 0.34, 0.52, dashMat, 0, 1.02, 1.38, cabin);
  box(1.98, 0.09, 0.48, softMat, 0, 1.22, 1.33, cabin);
  box(0.52, 0.28, 0.055, screenMat, 0, 1.25, 1.08, cabin);
  box(0.34, 0.17, 0.045, trimMat, 0, 0.91, 1.08, cabin);
  for (const x of [-0.48, 0.48]) {
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.105,0.105,0.025,24), screenMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(x, 1.25, 1.085);
    cabin.add(gauge);
  }
  // Центральная консоль и тоннель коробки передач
  box(0.5, 0.38, 1.05, softMat, 0.12, 0.72, 0.55, cabin);
  box(0.42, 0.06, 0.38, trimMat, 0.12, 0.94, 0.53, cabin);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09,16,12), trimMat);
  knob.position.set(0.12, 1.04, 0.38);
  cabin.add(knob);
  // Руль водителя слева, его плоскость обращена к водителю
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31,0.045,12,40), softMat);
  rim.position.set(-0.55, 1.18, 0.72);
  cabin.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.105,0.105,0.09,24), trimMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(-0.55,1.18,0.72);
  cabin.add(hub);
  for (let i=0;i<3;i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.045,0.28,0.055), trimMat);
    spoke.position.set(-0.55,1.18,0.72);
    spoke.rotation.z = i * Math.PI * 2/3;
    cabin.add(spoke);
  }
  // Передние кресла и подголовники
  for (const x of [-0.58,0.58]) {
    box(0.72,0.78,0.62,seatMat,x,0.82,-0.72,cabin);
    box(0.58,0.34,0.24,seatMat,x,1.38,-0.88,cabin);
  }
  // Стойки лобового стекла внутри салона
  for (const x of [-0.92,0.92]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09,0.92,0.12), softMat);
    pillar.position.set(x,1.55,1.05);
    pillar.rotation.x = -0.22;
    cabin.add(pillar);
  }
  activeCar.add(cabin);
}

// ЗАГРУЗКА НАСТОЯЩЕЙ МОДЕЛИ PRIORА
function loadPriora(requestToken = ++vehicleLoadToken) {
  showToast("ЗАГРУЖАЕМ 3D PRIORA...");

  const urls = [
    "https://raw.githubusercontent.com/magomadovhalid6-art/drive-city-online/main/priora-v3.glb",
    new URL("./priora-v3.glb", import.meta.url).href
  ];

  const tryLoad = (index) => {
    if (index >= urls.length) {
      console.error("Не удалось загрузить 3D Priora ни с одного адреса.");
      showToast("ОШИБКА ЗАГРУЗКИ 3D PRIORA");
      return;
    }

    loader.load(
      urls[index],
      (gltf) => {
        if (requestToken !== vehicleLoadToken) return;
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const largest = Math.max(size.x, size.z);

        if (!largest || !Number.isFinite(largest)) {
          console.error("3D Priora: неверные размеры модели.");
          showToast("ОШИБКА РАЗМЕРА 3D МОДЕЛИ");
          return;
        }

        const scale = 4.5 / largest;
        model.scale.setScalar(scale);
        model.position.x = -center.x * scale;
        model.position.z = -center.z * scale;
        model.position.y = -bounds.min.y * scale;

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        // У модели Priora продольная ось была повернута примерно на 26.6°.
        // Выравниваем кузов по направлению движения (+Z), не меняя физику машины.
        const modelPivot = new THREE.Group();
        modelPivot.rotation.y = 0.464 + Math.PI;
        modelPivot.add(model);

        activeCar.remove(placeholder);
        if (currentPlayerModel) activeCar.remove(currentPlayerModel);
        currentPlayerModel = modelPivot;
        activeCar.add(modelPivot);
        if (selectedPaint !== null) applyBodyPaint(selectedPaint);
        // Салон Priora создаётся отдельно и используется в режиме камеры от первого лица.

        console.log("3D Priora загружена и выровнена:", urls[index]);
        showToast("3D PRIORA ЗАГРУЖЕНА!");
      },
      undefined,
      (error) => {
        console.error("Ошибка загрузки 3D Priora:", urls[index], error);
        tryLoad(index + 1);
      }
    );
  };

  tryLoad(0);
}

// Интерьер устанавливается внутри машины и виден при переключении на камеру водителя.
addPrioraInterior();

// ДВУСТОРОННИЙ ТРАФИК: ПРАВАЯ И ЛЕВАЯ ПОЛОСЫ ИМЕЮТ РАЗНЫЕ НАПРАВЛЕНИЯ
for (let i = 0; i < 8; i++) {
  const car = createCar([0x222222, 0x174b9b, 0x9c2020, 0xeeeeee, 0x52615b, 0x8c8f94][i % 6], i % 4);
  const direction = i % 2 === 0 ? 1 : -1;
  const laneX = direction === 1 ? -4.1 : 4.1;
  const startZ = direction === 1 ? -48 - Math.floor(i / 2) * 48 : 48 + Math.floor(i / 2) * 48;
  car.position.set(laneX, 0, startZ);
  car.rotation.y = direction === 1 ? 0 : Math.PI;
  traffic.push({ mesh: car, speed: 7 + (i % 3) * 1.4, laneX, direction });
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
 for(const t of traffic)if(Math.hypot(x-t.mesh.position.x,z-t.mesh.position.z)<2.1)return true;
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

// РАСШИРЕНИЕ ГОРОДА:// РАСШИРЕНИЕ ГОРОДА: дополнительные кварталы с готовыми PBR GLB-моделями.
// Все внешние модели ниже опубликованы под CC0; текстуры находятся внутри GLB.
function loadGLB(url) {
  return new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
  });
}
function prepareCityModel(source, targetHeight, fitAxis = "y") {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  const initialBounds = new THREE.Box3().setFromObject(model);
  const initialSize = initialBounds.getSize(new THREE.Vector3());
  const sourceDimension = fitAxis === "length" ? Math.max(initialSize.x, initialSize.z) : initialSize.y;
  if (!sourceDimension) return model;
  model.scale.setScalar(targetHeight / sourceDimension);
  model.updateMatrixWorld(true);
  const scaledBounds = new THREE.Box3().setFromObject(model);
  model.position.y -= scaledBounds.min.y;
  model.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!material) continue;
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"]) {
          const texture = material[key];
          if (texture) texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        }
      }
    }
  });
  return model;
}
function addAssetCopies(source, positions, targetHeight, kind) {
  for (const p of positions) {
    const model = prepareCityModel(source, targetHeight, kind === "parked-car" ? "length" : "y");
    model.position.set(p.x, model.position.y, p.z);
    model.rotation.y = p.rotation || 0;
    if (kind === "building" || kind === "pedestrian") {
      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = false;
          node.receiveShadow = kind !== "pedestrian";
        }
      });
    }
    scene.add(model);
    if (kind === "building") {
      addCollider(p.x, p.z, p.halfX || 11, p.halfZ || 9);
    } else if (kind === "parked-car") {
      colliders.push({ x: p.x, z: p.z, halfX: 2.7, halfZ: 1.35 });
    }
  }
}
async function loadRealisticCityAssets() {
  // Настоящие текстурированные GLB-ассеты с PBR-картами (CC0).
  // GLB загружаются один раз и переиспользуются клонами, чтобы не повторять сетевые запросы.
  const sources = {
    apartment: "https://mint.gg/free-3d-models/download/modern-apartment-building.glb",
    house: "https://mint.gg/free-3d-models/download/modern-house.glb",
    tower: "https://mint.gg/free-3d-models/download/glass-skyscraper-tower.glb",
    carBlack: "https://mint.gg/free-3d-models/download/black-sedan-car.glb",
    carSilver: "https://mint.gg/free-3d-models/download/silver-sedan-car.glb",
    carModern: "https://mint.gg/free-3d-models/download/realistic-modern-car.glb",
    treeOak: "https://mint.gg/free-3d-models/download/oak-tree.glb",
    treePine: "https://mint.gg/free-3d-models/download/pine-tree.glb",
    grassClump: "https://mint.gg/free-3d-models/download/green-grass-clump.glb"
  };
  const status = document.getElementById("assetStatus");
  if (status) status.textContent = "ЗАГРУЗКА PBR GLB-МОДЕЛЕЙ…";
  const results = await Promise.allSettled(
    Object.entries(sources).map(async ([key,url]) => [key,await loadGLB(url)])
  );
  const assets = {};
  const failed = [];
  for (const result of results) {
    if (result.status === "fulfilled") assets[result.value[0]] = result.value[1];
    else failed.push(result.reason);
  }

  const prepare = (source,height,axis="y") => {
    const model=prepareCityModel(source,height,axis);
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=false;
      node.receiveShadow=false;
      const mats=Array.isArray(node.material)?node.material:[node.material];
      for(const mat of mats)if(mat){
        mat.envMapIntensity=1.15;
        if(mat.map)mat.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      }
    });
    return model;
  };

  // ЗДАНИЯ: выбираем 30 ближайших к игровым районам объектов, дальняя застройка остаётся лёгкой.
  const buildingSources=[assets.apartment,assets.house,assets.tower].filter(Boolean);
  if(buildingSources.length){
    const centers=[{x:0,z:0},{x:620,z:0},{x:-620,z:0}];
    const nearestBuildings=cityBuildingGroups.map(item=>{
      const distance=Math.min(...centers.map(c=>Math.hypot(item.x-c.x,item.z-c.z)));
      return {item,distance};
    }).sort((a,b)=>a.distance-b.distance).slice(0,14);
    for(let i=0;i<nearestBuildings.length;i++){
      const item=nearestBuildings[i].item;
      item.group.visible=false;
      const source=item.h>31&&assets.tower?assets.tower:item.h<23&&assets.house?assets.house:(assets.apartment||assets.house||assets.tower);
      if(!source)continue;
      const targetHeight=item.h>31?Math.min(48,Math.max(32,item.h)):Math.min(25,Math.max(15,item.h+2));
      const model=prepare(source,targetHeight,"y");
      model.position.set(item.x,model.position.y,item.z);
      model.rotation.y=(i%2)*Math.PI;
      scene.add(model);
    }
  }

  // ГОРОДСКИЕ ДЕРЕВЬЯ: 20 близких к дороге и паркам деревьев заменяются готовыми GLB.
  const treeSources=[assets.treeOak,assets.treePine].filter(Boolean);
  if(treeSources.length){
    const centers=[{x:0,z:0},{x:620,z:0},{x:-620,z:0}];
    const selectedTrees=cityTreeGroups.map(item=>{
      const distance=Math.min(...centers.map(c=>Math.hypot(item.x-c.x,item.z-c.z)));
      return {item,distance};
    }).sort((a,b)=>a.distance-b.distance).slice(0,12);
    selectedTrees.forEach(({item},i)=>{
      item.group.visible=false;
      const source=treeSources[i%treeSources.length];
      const model=prepare(source, i%3===0?8.2:7.1,"y");
      model.position.set(item.x,model.position.y,item.z);
      model.rotation.y=(i*1.73)%Math.PI*2;
      scene.add(model);
    });
  }

  // ТРАВА: PBR-кусты травы в скверах и зелёных зонах трёх районов.
  if(assets.grassClump){
    const grassSpots=[
      [-27,-132],[-19,-116],[25,-128],[32,-111],[-28,112],[-18,132],[24,114],[31,133],
      [548,142],[565,153],[688,-142],[704,-153]
    ];
    grassSpots.forEach(([x,z],i)=>{
      const model=prepare(assets.grassClump,2.25+(i%3)*.22,"y");
      model.position.set(x,0.02,z);
      model.rotation.y=(i*2.17)%Math.PI*2;
      scene.add(model);
    });
  }

  // NPC И ПРИПАРКОВАННЫЕ МАШИНЫ: глянцевые кузова, стекло и встроенные текстуры.
  const carModels=[assets.carBlack,assets.carSilver,assets.carModern].filter(Boolean);
  if(carModels.length){
    for(let i=0;i<traffic.length;i++){
      const t=traffic[i],source=carModels[i%carModels.length];
      const replacement=prepare(source,4.8,"length");
      replacement.position.set(t.mesh.position.x,replacement.position.y,t.mesh.position.z);
      replacement.rotation.copy(t.mesh.rotation);
      scene.remove(t.mesh);scene.add(replacement);t.mesh=replacement;
    }
    for(const side of [-1,1]){
      for(let z=-240,index=0;z<=240;z+=160,index++){
        const source=carModels[(index+(side>0?1:0))%carModels.length];
        const parked=prepare(source,4.8,"length");
        parked.position.set(side*13.5,parked.position.y,z);
        parked.rotation.y=side<0?Math.PI/2:-Math.PI/2;
        scene.add(parked);
        colliders.push({x:side*13.5,z,halfX:2.7,halfZ:1.35});
      }
    }
  }

  // ЗАМЕНА ПРОЦЕДУРНЫХ ДОМИНАНТ В ОТДЕЛЬНЫХ КАРТАХ НА GLB-НЕБОСКРЁБ.
  if(assets.tower){
    for(const [group,x,z,height] of [
      [mapLandmarkGroups.grozny,620,28,76],
      [mapLandmarkGroups.dubai,-620,-28,88]
    ]){
      if(!group)continue;
      group.clear();
      const model=prepare(assets.tower,height,"y");
      model.position.set(x,model.position.y,z);
      group.add(model);
    }
  }

  const counts={
    buildings:buildingSources.length,
    cars:carModels.length,
    trees:treeSources.length,
    grass:assets.grassClump?1:0
  };
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  if(status)status.textContent="PBR GLB: "+counts.buildings+" ДОМОВ · "+counts.cars+" АВТО · "+counts.trees+" ДЕРЕВЬЕВ · "+counts.grass+" ТРАВА";
  showToast(failed.length===0?"PBR GLB-МОДЕЛИ ЗАГРУЖЕНЫ":"GLB: "+total+"/9 · ПРОВЕРЬТЕ СЕТЬ");
  console.info("PBR GLB asset result",{counts,failed:failed.length,placedBuildings:Math.min(30,cityBuildingGroups.length),placedTrees:Math.min(20,cityTreeGroups.length)});
}
loadRealisticCityAssets().catch(error=>console.warn("PBR GLB city assets:",error));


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
    if (Math.hypot(
      x - t.mesh.position.x,
      z - t.mesh.position.z
    ) < 3.3) return true;
  }

  if (Math.hypot(
    x - personCollider.x,
    z - personCollider.z
  ) < carRadius + personCollider.radius) return true;

  return false;
}

// ДЕНЬГИ И ГАРАЖ — ВСЕ ДОСТУПНЫЕ МАШИНЫ БЕСПЛАТНЫ
let money = Number(localStorage.getItem("dco_money")) || 10000;
let distance = 0;
let selectedCar = localStorage.getItem("dco_selected_car") || "priora";
let started = false;

const vehicleCatalog = {
  priora: { name: "LADA PRIORA", source: "local", height: 4.5 },
  niva: { name: "NIVA • SUV", source: "https://mint.gg/free-3d-models/download/1990s-boxy-suv.glb", height: 4.7 },
  granta: { name: "GRANTA • SEDAN", source: "https://mint.gg/free-3d-models/download/1990s-family-sedan.glb", height: 4.5 },
  camry80: { name: "CAMRY 80 • CLASSIC", source: "https://mint.gg/free-3d-models/download/1980s-boxy-sedan.glb", height: 4.6 },
  blackSedan: { name: "BLACK SEDAN", source: "https://mint.gg/free-3d-models/download/black-sedan-car.glb", height: 4.5 },
  silverSedan: { name: "SILVER SEDAN", source: "https://mint.gg/free-3d-models/download/silver-sedan-car.glb", height: 4.5 },
  familySedan: { name: "90s FAMILY SEDAN", source: "https://mint.gg/free-3d-models/download/1990s-family-sedan.glb", height: 4.5 }
};
if (!vehicleCatalog[selectedCar]) selectedCar = "priora";
const prices = Object.fromEntries(Object.keys(vehicleCatalog).map((id) => [id, 0]));
let owned = Object.keys(vehicleCatalog);
let vehicleLoadToken = 0;
const vehicleGLBCache = new Map();
let currentPlayerModel = null;

function saveProgress() {
  localStorage.setItem("dco_money", String(money));
  localStorage.setItem("dco_owned", JSON.stringify(owned));
  localStorage.setItem("dco_selected_car", selectedCar);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = "block";
  setTimeout(() => toast.style.display = "none", 2500);
}

async function loadSelectedVehicle() {
  const modelId = selectedCar;
  const config = vehicleCatalog[modelId] || vehicleCatalog.priora;
  const token = ++vehicleLoadToken;
  showToast("ЗАГРУЖАЕМ: " + config.name);
  if (selectedCar === "priora") {
    loadPriora(token);
    return;
  }
  try {
    let promise = vehicleGLBCache.get(modelId);
    if (!promise) {
      promise = loadGLB(config.source);
      vehicleGLBCache.set(modelId, promise);
    }
    const source = await promise;
    if (token !== vehicleLoadToken) return;
    const model = prepareCityModel(source, config.height, "length");
    model.rotation.y = 0;
    activeCar.remove(placeholder);
    if (currentPlayerModel) activeCar.remove(currentPlayerModel);
    currentPlayerModel = model;
    activeCar.add(model);
    if (selectedPaint !== null) applyBodyPaint(selectedPaint);
    showToast(config.name + " ГОТОВА К ПОЕЗДКЕ");
  } catch (error) {
    vehicleGLBCache.delete(modelId);
    console.warn("Не удалось загрузить выбранную GLB-модель:", error);
    showToast("GLB НЕ ЗАГРУЗИЛАСЬ — ПРОВЕРЬ ИНТЕРНЕТ");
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
  if (carSub) carSub.textContent = selectedCar === "priora" ? "URBAN SERIES" : "GLB 3D MODEL • FREE";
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
  if (e.key === "ArrowUp" || e.key === "w") keys.gas = true;
  if (e.key === "ArrowDown" || e.key === "s") keys.brake = true;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowUp" || e.key === "w") keys.gas = false;
  if (e.key === "ArrowDown" || e.key === "s") keys.brake = false;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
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
  cameraMode="third";showToast("ТЫ СЕЛ В АВТОМОБИЛЬ");
 }
});
// РЕЖИМЫ ГЛАВНОГО МЕНЮ И БАЗОВЫЙ ВЫБОР ЦВЕТА КУЗОВА.
let selectedMode = "single";
const modeButtons = document.querySelectorAll("[data-mode]");
modeButtons.forEach((button) => button.addEventListener("click", () => {
  selectedMode = button.dataset.mode;
  modeButtons.forEach((item) => item.classList.toggle("selected", item === button));
  const paintPanel = document.getElementById("paintPanel");
  if (paintPanel) paintPanel.hidden = selectedMode !== "tuning";
  if (selectedMode === "online") showToast("ОНЛАЙН: НУЖЕН СЕТЕВОЙ СЕРВЕР — РЕЖИМ ПОКА НЕ АКТИВЕН");
  else if (selectedMode === "tuning") showToast("ТЮНИНГ: ВЫБЕРИ ЦВЕТ КУЗОВА");
  else if (selectedMode === "shop") showToast("АВТОСАЛОН: ВЫБЕРИ МАШИНУ НИЖЕ");
}));
let selectedPaint = null;
function applyBodyPaint(hex) {
  selectedPaint = hex;
  if (!activeCar) return;
  activeCar.traverse((node) => {
    if (!node.isMesh) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    mats.forEach((mat) => {
      if (mat && mat.color && (mat.metalness || 0) > 0.12 && (mat.roughness || 1) > 0.18) mat.color.setHex(hex);
    });
  });
  showToast("ЦВЕТ КУЗОВА ИЗМЕНЁН");
}
document.querySelectorAll("[data-paint]").forEach((button) => button.addEventListener("click", () => applyBodyPaint(Number(button.dataset.paint))));

// ДОПОЛНИТЕЛЬНЫЙ ВНЕШНИЙ ТЮНИНГ: спойлер, диски, высота и тонировка.
const tuningState = { spoiler: false, rims: "sport", ride: "stock", glass: "clear" };
const tuningParts = new THREE.Group();
activeCar.add(tuningParts);
function rebuildTuning() {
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
  if(tuningState.glass==="dark") {
    const tint = new THREE.MeshStandardMaterial({color:0x08131b,transparent:true,opacity:.38,metalness:.15,roughness:.2,depthWrite:false});
    for(const side of [-1,1]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.48,.46,.035),tint);
      pane.position.set(side*.78,1.52,-.12);
      tuningParts.add(pane);
    }
  }
}
document.querySelectorAll("[data-tune]").forEach(button=>button.addEventListener("click",()=>{
  tuningState[button.dataset.tune]=button.dataset.value==="on"?true:button.dataset.value==="off"?false:button.dataset.value;
  localStorage.setItem("dco_tuning",JSON.stringify(tuningState));
  rebuildTuning();
  document.querySelectorAll("[data-tune]").forEach(b=>b.classList.toggle("active",b.dataset.tune===button.dataset.tune && b.dataset.value===button.dataset.value));
  const status=document.getElementById("tuningStatus");
  if(status) status.textContent="ТЮНИНГ ПРИМЕНЁН • "+button.textContent;
}));
try { Object.assign(tuningState,JSON.parse(localStorage.getItem("dco_tuning")||"{}")); } catch {}
rebuildTuning();


// ЗАПУСК
const playBtn = document.getElementById("playBtn");

if (playBtn) {
  playBtn.addEventListener("click", () => {
    if (selectedMode === "online") { showToast("ОНЛАЙН ПОЯВИТСЯ ПОСЛЕ ПОДКЛЮЧЕНИЯ СЕРВЕРА"); return; }
    started = true;
    startEngineAudio();
    document.getElementById("startScreen").style.display = "none";
    document.querySelectorAll(".topbar,.left-panel,.right-panel,.bottom-controls").forEach((el) => el.classList.add("game-hud-visible"));
    document.body.classList.add("game-active");
    const driverName = document.getElementById("playerName");
    const playerHudName = document.getElementById("playerHudName");
    if (playerHudName && driverName) playerHudName.textContent = (driverName.value || "ВОДИТЕЛЬ").toUpperCase().slice(0, 18);

    loadSelectedVehicle();
  });
}

// ЖИВАЯ КАРТА ГОРОДА: мини-карта и полноэкранный вид с положением машины.
function drawCityMap(canvas) {
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
  const range = 1150, scale = Math.min(w, h) / (range * 2);
  const px = (x) => cx + x * scale;
  const py = (z) => cy + z * scale;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#294b39"; ctx.fillRect(0, 0, w, h);
  // Парки и кварталы
  ctx.fillStyle = "#355b43";
  for (let x = -1000; x < 1050; x += 200) for (let z = -1000; z < 1050; z += 200) {
    if (Math.abs(x) < 450 && Math.abs(z) < 450) continue;
    ctx.fillRect(px(x + 18), py(z + 18), 164 * scale, 164 * scale);
  }
  ctx.fillStyle = "#63716a";
  for (let x = -430; x <= 430; x += 80) for (let z = -430; z <= 430; z += 80) {
    if (Math.abs(x) < 30) continue;
    ctx.fillRect(px(x - 13), py(z - 13), 26 * scale, 26 * scale);
  }
  // Магистрали и улицы — схема соответствует дорожной сетке игрового мира.
  ctx.strokeStyle = "#c3c9c4"; ctx.lineWidth = Math.max(2, 11 * scale);
  ctx.beginPath(); ctx.moveTo(px(0), 0); ctx.lineTo(px(0), h);
  for (const x of [-1100,-900,-700,-500,500,700,900,1100]) { ctx.moveTo(px(x),0); ctx.lineTo(px(x),h); }
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,py(0)); ctx.lineTo(w,py(0));
  for (const z of [-1100,-900,-700,-500,500,700,900,1100]) { ctx.moveTo(0,py(z)); ctx.lineTo(w,py(z)); }
  ctx.stroke();
  ctx.strokeStyle = "#929d97"; ctx.lineWidth = Math.max(1.5, 6 * scale);
  ctx.beginPath();
  for (const x of [-398,-318,-238,-158,-78,78,158,238,318,398]) { ctx.moveTo(px(x),py(-460)); ctx.lineTo(px(x),py(460)); }
  for (const z of [-400,-300,-200,-100,100,200,300,400]) { ctx.moveTo(px(-440),py(z)); ctx.lineTo(px(440),py(z)); }
  ctx.stroke();
  // Игрок и направление движения
  const carX = activeCar ? activeCar.position.x : 0;
  const carZ = activeCar ? activeCar.position.z : 0;
  const mapX = px(carX), mapY = py(carZ);
  ctx.save(); ctx.translate(mapX, mapY); ctx.rotate(-(heading || 0));
  ctx.fillStyle = "#d8ff75"; ctx.strokeStyle = "#142018"; ctx.lineWidth = Math.max(2, w * .012);
  ctx.beginPath(); ctx.moveTo(0, -w * .035); ctx.lineTo(w * .024, w * .028); ctx.lineTo(0, w * .018); ctx.lineTo(-w * .024, w * .028); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (canvas.id === "worldMapCanvas") {
    ctx.fillStyle = "#f3f5e8"; ctx.font = "bold 20px sans-serif";
    ctx.fillText("N", w - 34, 30);
    ctx.fillStyle = "#d8ff75"; ctx.beginPath(); ctx.arc(mapX,mapY,9,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#152018";ctx.lineWidth=3;ctx.stroke();
  }
}
function refreshCityMaps() {
  drawCityMap(document.getElementById("miniMapCanvas"));
  const overlay = document.getElementById("worldMapOverlay");
  if (overlay && overlay.classList.contains("open")) drawCityMap(document.getElementById("worldMapCanvas"));
  const label = document.getElementById("mapCoordinates");
  if (label && activeCar) label.textContent = "ПОЗИЦИЯ: " + Math.round(activeCar.position.x) + " м / " + Math.round(activeCar.position.z) + " м";
}
const miniMapBtn = document.getElementById("miniMapBtn");
const worldMapOverlay = document.getElementById("worldMapOverlay");
const closeWorldMap = document.getElementById("closeWorldMap");
if (miniMapBtn && worldMapOverlay) miniMapBtn.addEventListener("click", () => {
  worldMapOverlay.classList.add("open"); worldMapOverlay.setAttribute("aria-hidden","false"); refreshCityMaps();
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
const mapThemes = {
  moscow: { label: "МОСКВА", sky: 0x9bbbd0, fog: 0x9bbbd0, ground: 0x55764c, sun: 0xfff0d8, intensity: 3 },
  grozny: { label: "ГРОЗНЫЙ", sky: 0xb7c9d2, fog: 0xb7c9d2, ground: 0x657b4d, sun: 0xffe6c4, intensity: 3.1 },
  dubai: { label: "ДУБАЙ", sky: 0xe7b98a, fog: 0xe7b98a, ground: 0xb69a69, sun: 0xffd49a, intensity: 3.4 }
};
const mapLandmarkGroups={grozny:new THREE.Group(),dubai:new THREE.Group()};
scene.add(mapLandmarkGroups.grozny,mapLandmarkGroups.dubai);
mapLandmarkGroups.grozny.visible=false;mapLandmarkGroups.dubai.visible=false;
function makeLandmarkTower(group,x,z,w,d,h,color,spire=false){
 const shell=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,metalness:.42,roughness:.24}));
 shell.position.set(x,h/2,z);shell.castShadow=true;shell.receiveShadow=true;group.add(shell);
 const glass=new THREE.MeshStandardMaterial({color:0x5b8294,metalness:.55,roughness:.2});
 for(let floor=3;floor<h-2;floor+=3.2){
  const band=new THREE.Mesh(new THREE.BoxGeometry(w+.08,.12,d+.08),new THREE.MeshStandardMaterial({color:0xb8c3c6,metalness:.65,roughness:.35}));
  band.position.set(x,floor,z);group.add(band);
 }
 const crown=new THREE.Mesh(new THREE.BoxGeometry(w*.72,1.4,d*.72),glass);crown.position.set(x,h+.7,z);group.add(crown);
 if(spire){const tip=new THREE.Mesh(new THREE.ConeGeometry(.65,Math.min(18,h*.28),8),glass);tip.position.set(x,h+8,z);group.add(tip);}
 const face=new THREE.Mesh(new THREE.BoxGeometry(w*.72,h*.76,.12),glass);face.position.set(x,h*.5,z-d/2-.08);group.add(face);
}
makeLandmarkTower(mapLandmarkGroups.grozny,620,28,22,18,58,0xb7c2c7,true);
makeLandmarkTower(mapLandmarkGroups.grozny,654,-24,18,17,43,0x9caeb6,false);
makeLandmarkTower(mapLandmarkGroups.grozny,582,-34,15,14,32,0xc0c6c6,false);
makeLandmarkTower(mapLandmarkGroups.dubai,-620,-28,18,18,76,0x8db0bc,true);
makeLandmarkTower(mapLandmarkGroups.dubai,-660,32,23,20,48,0xc3b69f,false);
makeLandmarkTower(mapLandmarkGroups.dubai,-575,45,16,16,38,0xd1c2a8,false);
// Зелёные зоны в новых районах: деревья и отдельные плотные участки 3D-травы.
for(const z of [-105,-65,-25,25,65,105]){
 addCityTree(560,z,0.95+Math.random()*.18);
 addCityTree(690,z,0.9+Math.random()*.2);
 addCityTree(-560,z,0.95+Math.random()*.18);
 addCityTree(-700,z,0.9+Math.random()*.2);
}
const districtGrass=new THREE.InstancedMesh(bladeGeo,blades.material,2800);
const grassDummy=new THREE.Object3D();let districtGrassIndex=0;
for(const center of [{x:550,z:145},{x:690,z:-145},{x:-550,z:145},{x:-700,z:-145}])for(let i=0;i<700;i++){
 grassDummy.position.set(center.x+(Math.random()-.5)*34,.12,center.z+(Math.random()-.5)*34);
 grassDummy.rotation.y=Math.random()*Math.PI;const scale=.55+Math.random()*.9;
 grassDummy.scale.set(scale,scale,scale);grassDummy.updateMatrix();
 districtGrass.setMatrixAt(districtGrassIndex++,grassDummy.matrix);
}
districtGrass.count=districtGrassIndex;districtGrass.instanceMatrix.needsUpdate=true;scene.add(districtGrass);
const mapSpawns={moscow:{x:0,z:0},grozny:{x:500,z:0},dubai:{x:-500,z:0}};
const mapChoices = document.getElementById("mapChoices");
function applyMap(mapId) {
  const theme = mapThemes[mapId] || mapThemes.moscow;
  selectedMap = mapId in mapThemes ? mapId : "moscow";
  scene.background.setHex(theme.sky);
  scene.fog.color.setHex(theme.fog);
  grassMat.color.setHex(theme.ground);
  sun.color.setHex(theme.sun);
  sun.intensity = theme.intensity;
  mapLandmarkGroups.grozny.visible = selectedMap === "grozny";
  mapLandmarkGroups.dubai.visible = selectedMap === "dubai";
  if (!started) {
    const spawn = mapSpawns[selectedMap];
    activeCar.position.set(spawn.x,0,spawn.z);
    personCollider.x=9999;personCollider.z=9999;
  }
  if (mapChoices) mapChoices.querySelectorAll("[data-map]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.map === selectedMap);
  });
}
if (mapChoices) {
  mapChoices.querySelectorAll("[data-map]").forEach((button) => {
    button.addEventListener("click", () => {
      applyMap(button.dataset.map);
      showToast("КАРТА ВЫБРАНА: " + mapThemes[selectedMap].label);
    });
  });
}
applyMap("moscow");

// NEXT GEN CITY DISTRICTS: заправка, автосалон, паркинг и светофоры.
function addNextGenLandmarks() {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x777d80, roughness: 0.92 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e8df, roughness: 0.8 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x102b3a, metalness: 0.55, roughness: 0.18 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd7352b, metalness: 0.25, roughness: 0.4 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2476b8, metalness: 0.25, roughness: 0.4 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf3c64e, emissive: 0x5c3b08, emissiveIntensity: 0.2 });

  // АЗС с навесом, колонками и магазином.
  box(38, 0.18, 34, concrete, 39, 0.02, 28);
  box(13, 0.14, 20, roadMat, 20, 0.03, 28);
  box(19, 0.62, 13, white, 38, 5.1, 28);
  for (const x of [30, 46]) for (const z of [23, 33]) {
    box(0.38, 4.8, 0.38, curbMat, x, 2.5, z);
  }
  for (const x of [33, 42]) {
    box(1.15, 1.8, 0.9, white, x, 1.0, 27);
    box(0.82, 0.42, 0.08, darkGlass, x, 1.35, 26.52);
    box(0.22, 0.48, 0.12, yellow, x, 0.68, 26.48);
    box(0.08, 0.85, 0.08, curbMat, x + 0.72, 0.48, 27);
  }
  box(9, 5.5, 10, white, 54, 2.75, 28);
  box(9.2, 2.4, 0.18, darkGlass, 54, 1.9, 22.9);
  box(9.5, 0.5, 0.35, red, 54, 4.8, 22.8);
  box(0.35, 8, 0.35, curbMat, 26, 4, 18);
  box(7, 0.6, 1.0, yellow, 26, 8.1, 18);
  addCollider(54, 28, 5.2, 5.5);

  // Автосалон со стеклянным фасадом.
  box(34, 0.16, 27, concrete, -42, 0.02, -34);
  box(23, 7, 13, white, -54, 3.5, -34);
  box(23.2, 4.5, 0.18, darkGlass, -54, 3.0, -40.58);
  box(24, 0.55, 0.5, blue, -54, 7.1, -40.6);
  box(0.45, 0.4, 13.5, red, -42.3, 0.25, -34);
  addCollider(-54, -34, 12, 7);

  // Многоуровневая парковка.
  box(28, 0.2, 31, concrete, -48, 0.03, 112);
  box(25, 0.5, 28, white, -48, 0.3, 112);
  for (let level = 0; level < 3; level++) {
    const y = 0.8 + level * 3.4;
    box(24, 0.35, 27, concrete, -48, y, 112);
    box(24, 0.22, 0.35, curbMat, -48, y + 0.3, 98.5);
    box(24, 0.22, 0.35, curbMat, -48, y + 0.3, 125.5);
    for (const x of [-59, -48, -37]) box(0.18, 2.5, 0.16, blue, x, y + 1.5, 98.5);
  }
  addCollider(-48, 112, 13, 15);

  // Разметка парковочных мест рядом с объектами.
  for (let i = 0; i < 6; i++) {
    box(0.12, 0.035, 5.5, white, 25 + i * 4.2, 0.14, 44);
    box(0.12, 0.035, 5.5, white, -63 + i * 4.2, 0.14, -16);
  }

  // Светофоры на главных переходах.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x20272b, metalness: 0.6, roughness: 0.4 });
  const redLamp = new THREE.MeshStandardMaterial({ color: 0xff3434, emissive: 0x8b0808, emissiveIntensity: 0.8 });
  const amberLamp = new THREE.MeshStandardMaterial({ color: 0xffc247, emissive: 0x805000, emissiveIntensity: 0.5 });
  const greenLamp = new THREE.MeshStandardMaterial({ color: 0x52e27a, emissive: 0x12652a, emissiveIntensity: 0.55 });
  for (const z of [-180, -90, 90, 180]) {
    for (const side of [-1, 1]) {
      const x = side * 9.6;
      box(0.16, 4.6, 0.16, poleMat, x, 2.3, z);
      box(0.62, 1.55, 0.48, poleMat, x, 4.25, z);
      for (let n = 0; n < 3; n++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), [redLamp, amberLamp, greenLamp][n]);
        bulb.position.set(x, 4.75 - n * 0.48, z + 0.25);
        scene.add(bulb);
      }
    }
  }

  // Декоративный фонтан на городской площади.
  const fountainStone = new THREE.MeshStandardMaterial({ color: 0x9ba5a7, roughness: 0.42 });
  const water = new THREE.MeshStandardMaterial({ color: 0x4a9eb2, metalness: 0.35, roughness: 0.18 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.55, 32), fountainStone);
  basin.position.set(35, 0.32, -120);
  scene.add(basin);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.12, 32), water);
  pool.position.set(35, 0.62, -120);
  scene.add(pool);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.3, 12), water);
  jet.position.set(35, 1.75, -120);
  scene.add(jet);
}
addNextGenLandmarks();

// ФАРЫ: включаются отдельной кнопкой и освещают дорогу перед машиной.
const headlightRig = new THREE.Group();
const headlightTargets = [];
for (const x of [-0.62, 0.62]) {
  const lamp = new THREE.SpotLight(0xe8f3ff, 2.2, 58, Math.PI / 7, 0.55, 1.2);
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
  scene.background.setHex(cfg.sky);
  scene.fog.color.setHex(cfg.fog);
  sun.color.setHex(cfg.color);
  sun.intensity = cfg.intensity;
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
  weatherPoints.position.set(activeCar.position.x, 0, activeCar.position.z);
  weatherPoints.geometry.attributes.position.needsUpdate = true;
}
const cameraBtn = document.getElementById("cameraBtn");
if (cameraBtn) cameraBtn.addEventListener("click", () => {
  cameraMode = cameraMode === "third" ? "first" : "third";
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
function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (started) {
    if (engineOscillator && audioContext && engineGain) {
      engineOscillator.frequency.setTargetAtTime(54 + Math.abs(speed) * 4.1, audioContext.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(soundEnabled ? 0.012 + Math.min(Math.abs(speed) / 32, 1) * 0.018 : 0, audioContext.currentTime, 0.08);
    }
    updateWeather(dt);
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
      if (engineOscillator && audioContext && engineGain) {
        engineOscillator.frequency.setTargetAtTime(54 + Math.abs(speed) * 4.1, audioContext.currentTime, 0.06);
        engineGain.gain.setTargetAtTime(soundEnabled ? 0.012 + Math.min(Math.abs(speed) / 32, 1) * 0.018 : 0, audioContext.currentTime, 0.08);
      }
      if (keys.gas && gearMode === "D") speed = Math.min(speed + 12 * dt, 32);
      else if (keys.gas && gearMode === "R") speed = Math.max(speed - 7 * dt, -8);
      else if (keys.brake) speed = Math.abs(speed) > 0.8 ? speed - Math.sign(speed) * 25 * dt : 0;
      else speed *= keys.handbrake ? 0.90 : 0.988;

      const steeringPower = Math.min(Math.abs(speed) / 7, 1);
      const steerInput = Math.abs(wheelSteerInput) > 0.08 ? wheelSteerInput : (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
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
      for(const t of traffic){
        t.mesh.position.z+=t.speed*t.direction*dt;
        t.mesh.position.x+=(t.laneX-t.mesh.position.x)*Math.min(1,dt*2);
        t.mesh.rotation.y=t.direction===1?0:Math.PI;
        if(t.direction===1&&t.mesh.position.z>activeCar.position.z+65)t.mesh.position.z=activeCar.position.z-210-Math.random()*45;
        else if(t.direction===-1&&t.mesh.position.z<activeCar.position.z-65)t.mesh.position.z=activeCar.position.z+210+Math.random()*45;
      }
      if(cameraMode==="first"){
        activeCar.updateMatrixWorld(true);
        const cockpitEye=new THREE.Vector3(-0.55,1.48,-0.18).applyMatrix4(activeCar.matrixWorld);
        const cockpitLook=new THREE.Vector3(-0.55,1.28,8).applyMatrix4(activeCar.matrixWorld);
        camera.position.lerp(cockpitEye,1-Math.exp(-dt*12));
        camera.lookAt(cockpitLook);
      }else{
        const desiredCamera=new THREE.Vector3(activeCar.position.x-Math.sin(heading)*9,4.8,activeCar.position.z-Math.cos(heading)*9);
        camera.position.lerp(desiredCamera,1-Math.exp(-dt*7));
        const cameraFocus=new THREE.Vector3(activeCar.position.x+Math.sin(heading)*1.8,1.1,activeCar.position.z+Math.cos(heading)*1.8);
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
  } else {
    camera.position.set(0, 9, -15);
    camera.lookAt(0, 0, 0);
  }

  renderer.render(scene, camera);
}

updateHUD();
animate();
