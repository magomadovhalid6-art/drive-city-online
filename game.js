import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ==========================================
// DRIVE CITY ONLINE — MOBILE CITY VERSION
// ==========================================

const $ = id => document.getElementById(id);

const mount = $("game");
if (!mount) throw new Error("Не найден элемент #game");

const save = (key, value) => {
  try { localStorage.setItem("dco_" + key, JSON.stringify(value)); }
  catch (e) {}
};

const load = (key, fallback) => {
  try {
    const value = localStorage.getItem("dco_" + key);
    return value === null ? fallback : JSON.parse(value);
  } catch (e) { return fallback; }
};

let money = load("money", 10000);
let totalDistance = load("distance", 0);
let playerName = load("name", "Driver");
let ownedCars = load("ownedCars", ["priora"]);
let selectedCar = load("car", "priora");
let selectedMap = load("map", "moscow");

const carData = {
  priora: {
    name: "LADA PRIORA",
    price: 10000,
    color: 0x1678c9,
    length: 4.35,
    width: 1.78,
    height: 0.55,
    cabin: 0.78,
    sport: false
  },
  bmw: {
    name: "BMW",
    price: 25000,
    color: 0x20252d,
    length: 4.65,
    width: 1.9,
    height: 0.53,
    cabin: 0.75,
    sport: true
  },
  mercedes: {
    name: "MERCEDES",
    price: 35000,
    color: 0x777d84,
    length: 4.8,
    width: 1.92,
    height: 0.58,
    cabin: 0.8,
    sport: false
  }
};

const mapData = {
  moscow: {
    name: "МОСКВА",
    ground: 0x65766b,
    road: 0x292d32,
    building: [0xaaa69d, 0x8b9297, 0xb8b1a4]
  },
  grozny: {
    name: "ГРОЗНЫЙ",
    ground: 0x71806c,
    road: 0x292f35,
    building: [0xb8b8b1, 0xd0c9b8, 0x8d9b9f]
  },
  dubai: {
    name: "ДУБАЙ",
    ground: 0xc3a879,
    road: 0x34373b,
    building: [0xd3b98f, 0x9cabb3, 0xe0d4bd]
  }
};

// SCENE

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 420);

const camera = new THREE.PerspectiveCamera(
  65,
  window.innerWidth / window.innerHeight,
  0.1,
  700
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

// LIGHT

scene.add(new THREE.HemisphereLight(0xe5f2ff, 0x58604c, 2));

const sun = new THREE.DirectionalLight(0xfff0d5, 3);
sun.position.set(-70, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

// MATERIALS

const mat = (color, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const roadMat = mat(0x292d32);
const lineMat = mat(0xe9e5d6);
const sidewalkMat = mat(0x999b98);
const grassMat = mat(0x536e50);
const darkMat = mat(0x15191d);
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x82a9ba,
  roughness: 0.18,
  metalness: 0.35,
  transparent: true,
  opacity: 0.8
});

const cityGroup = new THREE.Group();
scene.add(cityGroup);

let traffic = [];
let streetLights = [];
let car;
let player;
let headlights = [];
let wheels = [];
let started = false;
let onFoot = false;
let cameraMode = 0;
let lightsOn = true;
let speed = 0;
let heading = 0;
let distanceSinceReward = 0;
let steering = 0;
let gas = false;
let brake = false;
let turnLeft = false;
let turnRight = false;
let gear = "D";

const clock = new THREE.Clock();

// HELPERS

function box(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, radiusTop, radiusBottom, height, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 12),
    material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// GROUND AND ROADS

function buildRoads() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500),
    mat(mapData[selectedMap].ground)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  cityGroup.add(ground);

  for (let i = -3; i <= 3; i++) {
    const z = i * 45;
    const x = i * 45;

    box(cityGroup, 500, 0.12, 15, roadMat, 0, 0, z);
    box(cityGroup, 15, 0.12, 500, roadMat, x, 0, 0);

    for (let p = -230; p < 230; p += 12) {
      box(cityGroup, 5, 0.025, 0.18, lineMat, p, 0.08, z);
      box(cityGroup, 0.18, 0.025, 5, lineMat, x, 0.08, p);
    }

    box(cityGroup, 500, 0.25, 2, sidewalkMat, 0, 0.02, z + 9);
    box(cityGroup, 500, 0.25, 2, sidewalkMat, 0, 0.02, z - 9);
    box(cityGroup, 2, 0.25, 500, sidewalkMat, x + 9, 0.02, 0);
    box(cityGroup, 2, 0.25, 500, sidewalkMat, x - 9, 0.02, 0);
  }
}

// BUILDINGS

function createBuilding(x, z, width, depth, height, color) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  cityGroup.add(group);

  const buildingMat = mat(color);
  box(group, width, height, depth, buildingMat, 0, height / 2, 0);

  box(
    group,
    width + 0.5,
    0.5,
    depth + 0.5,
    mat(0x555b60),
    0,
    height,
    0
  );

  const windowMat = mat(0x344b59, 0.3, 0.2);
  const windowRows = Math.min(8, Math.floor(height / 3));

  for (let row = 0; row < windowRows; row++) {
    const y = 2 + row * 2.6;
    if (y > height - 1) continue;

    for (let col = 0; col < Math.min(5, Math.floor(width / 2.5)); col++) {
      const wx = -width / 2 + 1.5 + col * 2.5;
      box(group, 1.1, 1.35, 0.08, windowMat, wx, y, depth / 2 + 0.05);
      box(group, 1.1, 1.35, 0.08, windowMat, wx, y, -depth / 2 - 0.05);
    }
  }

  return group;
}

function buildCityBlocks() {
  const palette = mapData[selectedMap].building;

  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 3; z++) {
      if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;

      const bx = x * 45 + (x % 2 ? 12 : -12);
      const bz = z * 45 + (z % 2 ? 12 : -12);

      const height = 12 + ((Math.abs(x * 13 + z * 17) % 6) * 4);
      const color = palette[Math.abs(x + z) % palette.length];

      createBuilding(bx, bz, 19, 19, height, color);
    }
  }
}

// LANDMARKS

function buildMoscowLandmark() {
  const red = mat(0x9e3430);
  const gold = mat(0xd7b34f, 0.3, 0.6);
  const white = mat(0xe9e0ca);

  // Кремлёвская стена
  box(cityGroup, 48, 7, 2, red, 0, 3.5, -85);
  box(cityGroup, 2, 7, 45, red, -23, 3.5, -62);
  box(cityGroup, 2, 7, 45, red, 23, 3.5, -62);

  // Башни
  for (const x of [-22, 0, 22]) {
    cylinder(cityGroup, 2.8, 3.2, 11, red, x, 5.5, -85);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.3, 5, 4),
      red
    );
    roof.position.set(x, 13, -85);
    cityGroup.add(roof);
    cylinder(cityGroup, 0.35, 0.35, 1.5, gold, x, 16, -85);
  }

  // Главная башня
  box(cityGroup, 9, 17, 9, red, 0, 8.5, -85);
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6, 8, 4),
    red
  );
  towerRoof.position.set(0, 21, -85);
  cityGroup.add(towerRoof);
  cylinder(cityGroup, 0.5, 0.5, 2, gold, 0, 26, -85);

  box(cityGroup, 38, 0.5, 28, white, 0, 0.1, -110);
}

function buildGroznyLandmark() {
  const white = mat(0xe8e1cf);
  const gold = mat(0xc9a044, 0.28, 0.5);
  const blue = mat(0x4c8ca2);

  // Мечеть
  box(cityGroup, 34, 12, 27, white, 0, 6, -85);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    gold
  );
  dome.position.set(0, 12, -85);
  cityGroup.add(dome);

  for (const x of [-19, 19]) {
    cylinder(cityGroup, 1.2, 1.6, 25, white, x, 12.5, -85);
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 5, 12),
      gold
    );
    top.position.set(x, 27, -85);
    cityGroup.add(top);
  }

  for (const x of [-10, 0, 10]) {
    box(cityGroup, 3, 5, 0.3, blue, x, 5, -71);
  }
}

function buildDubaiLandmark() {
  const towerMat = mat(0x8aa8b9, 0.22, 0.5);
  const silver = mat(0xcbd5d9, 0.25, 0.5);

  // Ступенчатая высотная башня
  const levels = [
    [15, 22, 20, 0],
    [12, 20, 17, 18],
    [9, 18, 14, 34],
    [6, 16, 11, 48],
    [3.5, 14, 8, 60]
  ];

  for (const [w, h, d, y] of levels) {
    box(cityGroup, w, h, d, towerMat, 0, y + h / 2, -85);
  }

  cylinder(cityGroup, 0.35, 0.8, 20, silver, 0, 77, -85);

  // Небольшие башни рядом
  for (const x of [-24, 24]) {
    box(cityGroup, 12, 35, 12, mat(0xb9b6aa), x, 17.5, -90);
  }
}

function buildCity(map) {
  selectedMap = map;
  save("map", selectedMap);

  while (cityGroup.children.length) {
    const object = cityGroup.children[0];
    cityGroup.remove(object);
  }

  traffic.forEach(item => scene.remove(item));
  traffic = [];
  streetLights = [];

  buildRoads();
  buildCityBlocks();

  if (map === "moscow") buildMoscowLandmark();
  if (map === "grozny") buildGroznyLandmark();
  if (map === "dubai") buildDubaiLandmark();

  createShop(-33, -31);
  createGasStation(33, 31);
  createTrees();
  createStreetLights();
  createTraffic();
}

// SHOPS AND GAS STATION

function createShop(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  cityGroup.add(group);

  box(group, 12, 5, 9, mat(0xd6d0bd), 0, 2.5, 0);
  box(group, 13, 0.5, 10, mat(0x354b59), 0, 5.2, 0);
  box(group, 7, 1.3, 0.2, mat(0x286b8b), 0, 4.1, 4.6);
  box(group, 2, 3, 0.15, glassMat, 0, 1.7, 4.65);
}

function createGasStation(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  cityGroup.add(group);

  box(group, 13, 0.5, 9, mat(0xf2f2ed), 0, 5, 0);
  box(group, 1, 5, 1, mat(0xf2f2ed), -5, 2.5, 0);
  box(group, 1, 5, 1, mat(0xf2f2ed), 5, 2.5, 0);
  box(group, 3, 2, 3, mat(0xd2382f), -3, 1, 5);
  box(group, 3, 2, 3, mat(0x2878b9), 3, 1, 5);
}

// TREES

function createTrees() {
  const trunkMat = mat(0x60432c);
  const leafMat = mat(0x315e3c);

  for (let i = 0; i < 45; i++) {
    const x = ((i * 37) % 400) - 200;
    const z = ((i * 61) % 400) - 200;

    if (Math.abs(x % 45) < 13 || Math.abs(z % 45) < 13) continue;

    cylinder(cityGroup, 0.25, 0.35, 2.2, trunkMat, x, 1.1, z);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 8, 7),
      leafMat
    );
    leaves.position.set(x, 3, z);
    leaves.castShadow = true;
    cityGroup.add(leaves);
  }
}

// STREET LIGHTS

function createStreetLights() {
  for (let i = -3; i <= 3; i++) {
    for (const side of [-1, 1]) {
      const x = i * 45 + side * 11;
      const z = i * 45 + side * 11;

      for (const p of [-30, 30]) {
        const a = new THREE.Group();
        a.position.set(x + p, 0, z);
        cityGroup.add(a);

        cylinder(a, 0.1, 0.15, 7, darkMat, 0, 3.5, 0);
        box(a, 1.5, 0.2, 0.4, mat(0xf5e8b0), 0.6, 7, 0);
      }
    }
  }
}

// CAR MODEL

function createCarModel(type) {
  const data = carData[type];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: data.color,
    metalness: 0.65,
    roughness: 0.27
  });

  const chrome = mat(0xb8c1c8, 0.2, 0.8);
  const rubber = mat(0x111315);
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xfff3d0,
    emissive: 0xffd78a,
    emissiveIntensity: 0.5
  });

  const L = data.length;
  const W = data.width;

  // Основной кузов
  box(group, W, data.height, L, bodyMat, 0, 0.75, 0);

  // Капот и багажник
  box(group, W * 0.92, 0.22, L * 0.27, bodyMat, 0, 1.1, L * 0.34);
  box(group, W * 0.92, 0.2, L * 0.2, bodyMat, 0, 1.1, -L * 0.39);

  // Салон
  box(group, W * 0.78, data.cabin, L * 0.46, bodyMat, 0, 1.45, -0.05);

  // Стёкла
  box(group, W * 0.73, data.cabin * 0.78, L * 0.4, glassMat, 0, 1.5, -0.05);

  // Крыша
  box(group, W * 0.7, 0.13, L * 0.34, bodyMat, 0, 1.9, -0.05);

  // Бамперы
  box(group, W * 0.95, 0.22, 0.2, chrome, 0, 0.55, L / 2);
  box(group, W * 0.95, 0.22, 0.2, chrome, 0, 0.55, -L / 2);

  // Решётка радиатора
  box(group, W * 0.35, 0.32, 0.06, darkMat, 0, 0.85, L / 2 + 0.04);

  // Фары и задние фонари
  for (const side of [-1, 1]) {
    box(group, 0.42, 0.2, 0.08, lamp, side * W * 0.34, 0.96, L / 2 + 0.07);
    box(group, 0.4, 0.22, 0.08, mat(0xc72e2e), side * W * 0.34, 0.95, -L / 2 - 0.05);

    // Зеркала
    box(group, 0.22, 0.16, 0.35, bodyMat, side * W * 0.57, 1.35, 0.65);
  }

  // Колёса
  wheels = [];
  for (const x of [-W / 2, W / 2]) {
    for (const z of [-L * 0.32, L * 0.32]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 0.24, 20),
        rubber
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.48, z);
      wheel.castShadow = true;
      group.add(wheel);
      wheels.push(wheel);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.26, 12),
        chrome
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.set(x, 0.48, z);
      group.add(hub);
    }
  }

  // Передние фары
  headlights = [];
  for (const side of [-1, 1]) {
    const light = new THREE.SpotLight(0xfff0ce, 0, 40, 0.4, 0.5, 1);
    light.position.set(side * 0.55, 1, L / 2);
    light.target.position.set(side * 0.55, 0, L / 2 + 15);
    group.add(light);
    group.add(light.target);
    headlights.push(light);
  }

  return group;
}

function replaceCar(type) {
  if (car) scene.remove(car);

  selectedCar = type;
  save("car", type);

  car = createCarModel(type);
  car.position.set(0, 0, 0);
  scene.add(car);

  const display = $("carDisplay");
  if (display) display.textContent = carData[type].name;

  const sub = $("carSub");
  if (sub) sub.textContent = "URBAN SERIES";

  updateHUD();
}

// TRAFFIC

function createTrafficCar(x, z, color, direction) {
  const group = new THREE.Group();
  const body = mat(color, 0.35, 0.45);

  box(group, 1.8, 0.65, 4, body, 0, 0.7, 0);
  box(group, 1.45, 0.65, 1.8, glassMat, 0, 1.25, -0.1);

  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10),
        darkMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.9, 0.35, front * 1.2);
      group.add(wheel);
    }
  }

  group.position.set(x, 0, z);
  group.rotation.y = direction;
  scene.add(group);
  return group;
}

function createTraffic() {
  const colors = [0xc7c7c7, 0x252a32, 0x9b302c, 0x315b91, 0xddd0b5];

  for (let i = 0; i < 7; i++) {
    const z = -100 + i * 30;
    const x = i % 2 ? 5 : -5;
    const direction = i % 2 ? Math.PI : 0;

    traffic.push(
      createTrafficCar(x, z, colors[i % colors.length], direction)
    );
  }
}

// PLAYER

function createPlayer() {
  player = new THREE.Group();

  const clothes = mat(0x253d6b);
  const skin = mat(0xd7a47e);

  cylinder(player, 0.35, 0.4, 1.1, clothes, 0, 0.85, 0);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 12, 10),
    skin
  );
  head.position.y = 1.55;
  player.add(head);

  player.visible = false;
  scene.add(player);
}

// HUD

function createHUD() {
  if ($("dc-money")) return;

  const hud = document.createElement("div");
  hud.id = "dc-hud";
  hud.innerHTML = `
    <div id="dc-money">10 000 $</div>
    <div id="dc-distance">0.00 KM</div>
    <div id="dc-reward">+100 $ / KM</div>
    <button id="dc-exit">ВЫЙТИ ИЗ МАШИНЫ</button>
  `;

  hud.style.cssText = `
    position:fixed;
    top:105px;
    left:12px;
    z-index:30;
    color:white;
    font-family:Arial,sans-serif;
    font-weight:bold;
    text-shadow:0 2px 5px #000;
    pointer-events:none;
  `;

  document.body.appendChild(hud);

  const moneyEl = $("dc-money");
  moneyEl.style.cssText = "font-size:21px;color:#ffe08a;margin-bottom:5px";

  $("dc-distance").style.cssText = "font-size:13px;margin-bottom:4px";
  $("dc-reward").style.cssText = "font-size:12px;color:#9df2a4";

  const exit = $("dc-exit");
  exit.style.cssText = `
    display:block;
    pointer-events:auto;
    margin-top:12px;
    padding:11px 14px;
    border:1px solid #ffffff66;
    border-radius:9px;
    background:#17232cdd;
    color:white;
    font-weight:bold;
  `;

  exit.addEventListener("click", toggleCar);
}

function updateHUD() {
  if ($("dc-money")) {
    $("dc-money").textContent = money.toLocaleString("ru-RU") + " $";
    $("dc-distance").textContent = totalDistance.toFixed(2) + " KM";
  }

  if ($("menuMoney")) {
    $("menuMoney").textContent = money.toLocaleString("ru-RU") + " $";
  }

  if ($("playerHudName")) {
    $("playerHudName").textContent = playerName.toUpperCase();
  }

  if ($("speed")) $("speed").textContent = Math.round(Math.abs(speed));
  if ($("gear")) $("gear").textContent = gear;

  if ($("speedFill")) {
    $("speedFill").style.width =
      Math.min(100, Math.abs(speed) / 1.2) + "%";
  }

  if ($("mapName")) {
    $("mapName").textContent = mapData[selectedMap].name;
  }
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2300);
}

// CAR / WALK MODE

function toggleCar() {
  if (!started) return;

  onFoot = !onFoot;
  player.visible = onFoot;
  car.visible = !onFoot;

  if (onFoot) {
    player.position.copy(car.position);
    player.position.x += 2.5;
    player.rotation.y = heading;
    speed = 0;
    $("dc-exit").textContent = "СЕСТЬ В МАШИНУ";
    showToast("Вы вышли из автомобиля");
  } else {
    $("dc-exit").textContent = "ВЫЙТИ ИЗ МАШИНЫ";
    showToast("Вы сели в автомобиль");
  }
}

// CAMERA

function updateCamera() {
  if (!car) return;

  const target = onFoot ? player.position : car.position;

  const distance = cameraMode === 0 ? 10 : cameraMode === 1 ? 17 : 5;
  const height = cameraMode === 2 ? 2.8 : 6;

  const offset = new THREE.Vector3(
    Math.sin(heading) * distance,
    height,
    Math.cos(heading) * distance
  );

  const desired = target.clone().add(offset);
  camera.position.lerp(desired, 0.09);
  camera.lookAt(target.x, target.y + 1, target.z);
}

// CONTROLS

function holdButton(id, callback) {
  const el = $(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    callback(true);
  });

  const stop = e => {
    e.preventDefault();
    callback(false);
  };

  el.addEventListener("pointerup", stop);
  el.addEventListener("pointercancel", stop);
  el.addEventListener("lostpointercapture", stop);
}

holdButton("gasBtn", value => gas = value);
holdButton("brakeBtn", value => brake = value);
holdButton("leftBtn", value => turnLeft = value);
holdButton("rightBtn", value => turnRight = value);

// KEYBOARD SUPPORT

window.addEventListener("keydown", e => {
  if (e.key === "ArrowUp" || e.key === "w") gas = true;
  if (e.key === "ArrowDown" || e.key === "s") brake = true;
  if (e.key === "ArrowLeft" || e.key === "a") turnLeft = true;
  if (e.key === "ArrowRight" || e.key === "d") turnRight = true;
});

window.addEventListener("keyup", e => {
  if (e.key === "ArrowUp" || e.key === "w") gas = false;
  if (e.key === "ArrowDown" || e.key === "s") brake = false;
  if (e.key === "ArrowLeft" || e.key === "a") turnLeft = false;
  if (e.key === "ArrowRight" || e.key === "d") turnRight = false;
});

// MENU

function setupChoices(containerId, attribute, current, callback) {
  const container = $(containerId);
  if (!container) return;

  container.querySelectorAll(".choice").forEach(button => {
    button.addEventListener("click", () => {
      const value = button.dataset[attribute];
      callback(value);

      container.querySelectorAll(".choice").forEach(item => {
        item.classList.toggle("selected", item === button);
      });
    });

    button.classList.toggle(
      "selected",
      button.dataset[attribute] === current
    );
  });
}

setupChoices("carChoices", "car", selectedCar, type => {
  const data = carData[type];

  if (!ownedCars.includes(type)) {
    if (money < data.price) {
      showToast("Нужно " + data.price.toLocaleString("ru-RU") + " $");
      return;
    }

    money -= data.price;
    ownedCars.push(type);
    save("money", money);
    save("ownedCars", ownedCars);
    showToast(data.name + " куплен!");
  }

  replaceCar(type);
});

setupChoices("mapChoices", "map", selectedMap, map => {
  buildCity(map);
  showToast("Город: " + mapData[map].name);
});

if ($("playerName")) {
  $("playerName").value = playerName;
}

if ($("playerName")) {
  $("playerName").addEventListener("change", () => {
    playerName = $("playerName").value.trim().slice(0, 18) || "Driver";
    save("name", playerName);
    updateHUD();
  });
}

// START GAME

function startGame() {
  playerName = $("playerName")?.value.trim() || "Driver";
  save("name", playerName);

  $("startScreen").style.display = "none";

  started = true;
  createHUD();
  updateHUD();

  if ($("netText")) $("netText").textContent = "DEMO";
  if ($("playerCount")) $("playerCount").textContent = "1 PLAYER";

  showToast("Добро пожаловать в " + mapData[selectedMap].name);
}

$("playBtn")?.addEventListener("click", startGame);

$("cameraBtn")?.addEventListener("click", () => {
  cameraMode = (cameraMode + 1) % 3;
  showToast("Камера " + (cameraMode + 1));
});

$("lightsBtn")?.addEventListener("click", () => {
  lightsOn = !lightsOn;
  headlights.forEach(light => {
    light.intensity = lightsOn ? 2 : 0;
  });
  showToast(lightsOn ? "Фары включены" : "Фары выключены");
});

// INITIAL WORLD

buildCity(selectedMap);
replaceCar(selectedCar);
createPlayer();

car.position.set(0, 0, 0);
camera.position.set(0, 7, 12);
camera.lookAt(0, 0, 0);
updateHUD();

// GAME LOOP

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (started) {
    if (!onFoot) {
      if (gas) speed += 18 * dt;
      if (brake) speed -= 30 * dt;

      if (!gas && !brake) {
        speed *= Math.pow(0.97, dt * 60);
      }

      speed = THREE.MathUtils.clamp(speed, -25, 130);

      const moving = Math.abs(speed) > 1;

      if (moving) {
        if (turnLeft) heading += 1.5 * dt * Math.sign(speed);
        if (turnRight) heading -= 1.5 * dt * Math.sign(speed);
      }

      car.rotation.y = heading;

      const forward = new THREE.Vector3(
        -Math.sin(heading),
        0,
        -Math.cos(heading)
      );

      car.position.addScaledVector(forward, speed * dt / 3.6);

      wheels.forEach(wheel => {
        wheel.rotation.x += speed * dt * 0.12;
      });

      const travelled = Math.abs(speed) * dt / 3600;
      totalDistance += travelled;
      distanceSinceReward += travelled;

      if (distanceSinceReward >= 1) {
        const earned = Math.floor(distanceSinceReward) * 100;
        money += earned;
        distanceSinceReward %= 1;

        save("money", money);
        save("distance", totalDistance);

        showToast("Заработано +" + earned + " $");
      }

      gear = speed > 2 ? "D" : speed < -2 ? "R" : "N";
    } else {
      const walkSpeed = 5 * dt;

      if (turnLeft) player.rotation.y += 2 * dt;
      if (turnRight) player.rotation.y -= 2 * dt;

      const direction = new THREE.Vector3(
        -Math.sin(player.rotation.y),
        0,
        -Math.cos(player.rotation.y)
      );

      if (gas) player.position.addScaledVector(direction, walkSpeed);
      if (brake) player.position.addScaledVector(direction, -walkSpeed);
    }

    // Traffic movement
    traffic.forEach((item, index) => {
      item.position.z += (index % 2 ? 5 : -5) * dt;

      if (item.position.z > 120) item.position.z = -120;
      if (item.position.z < -120) item.position.z = 120;
    });

    updateCamera();
    updateHUD();
  } else {
    // Camera preview
    camera.position.x = Math.sin(performance.now() * 0.00015) * 3;
    camera.position.y = 5;
    camera.position.z = 10;
    camera.lookAt(0, 0, 0);
  }

  renderer.render(scene, camera);
}

animate();

// RESIZE

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
});

// SAVE BEFORE LEAVING

window.addEventListener("beforeunload", () => {
  save("money", money);
  save("distance", totalDistance);
  save("name", playerName);
  save("ownedCars", ownedCars);
  save("car", selectedCar);
  save("map", selectedMap);
});
