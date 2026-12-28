
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ==========================================
// DRIVE CITY ONLINE — NEW MOBILE VERSION
// ==========================================

const $ = id => document.getElementById(id);
const mount = $("game");

if (!mount) throw new Error("Не найден #game");

let money = 10000;
try {
  money = Math.max(0, Number(localStorage.getItem("dc_money")) || 10000);
} catch {}

let totalDistance = 0;
let rewardDistance = 0;
let speed = 0;
let heading = 0;
let steering = 0;

let acceleration = false;
let braking = false;
let left = false;
let right = false;
let started = false;
let onFoot = false;
let cameraMode = 0;
let lightsOn = true;

let selectedCar = "priora";
let selectedMap = "moscow";
let playerName = "Driver";

const carInfo = {
  priora: { name: "LADA", model: "PRIORA", color: 0x1768d5 },
  bmw: { name: "BMW", model: "SPORT", color: 0x20252b },
  mercedes: { name: "MERCEDES", model: "BENZ", color: 0xc6cbd0 }
};

const mapInfo = {
  moscow: { name: "МОСКВА", sky: 0x9bbbd0, ground: 0x687366 },
  grozny: { name: "ГРОЗНЫЙ", sky: 0x9cb8ca, ground: 0x687b65 },
  dubai: { name: "ДУБАЙ", sky: 0xf0b982, ground: 0xb69a70 }
};

// ==========================================
// THREE.JS
// ==========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(mapInfo.moscow.sky);
scene.fog = new THREE.Fog(mapInfo.moscow.sky, 150, 520);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 900
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

mount.appendChild(renderer.domElement);

// ==========================================
// LIGHTS
// ==========================================

const hemi = new THREE.HemisphereLight(0xe5f3ff, 0x6d6956, 2.1);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0d6, 3);
sun.position.set(-80, 120, 70);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -110;
sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110;
sun.shadow.camera.bottom = -110;
scene.add(sun);

// ==========================================
// MATERIALS AND HELPERS
// ==========================================

const mats = {
  road: new THREE.MeshStandardMaterial({ color: 0x292e34, roughness: 0.95 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0xaaa9a1, roughness: 1 }),
  line: new THREE.MeshStandardMaterial({ color: 0xf5e8c5 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x65795b }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x6e9eae, metalness: 0.45, roughness: 0.2
  }),
  darkGlass: new THREE.MeshPhysicalMaterial({
    color: 0x142a39, metalness: 0.35, roughness: 0.13
  }),
  black: new THREE.MeshStandardMaterial({ color: 0x111519, roughness: 0.55 }),
  chrome: new THREE.MeshStandardMaterial({
    color: 0xcbd2d8, metalness: 0.9, roughness: 0.2
  }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff }),
  red: new THREE.MeshStandardMaterial({
    color: 0xff1616, emissive: 0x990000
  }),
  yellow: new THREE.MeshStandardMaterial({
    color: 0xffd84a, emissive: 0x554000
  })
};

const city = new THREE.Group();
scene.add(city);

const trafficGroup = new THREE.Group();
scene.add(trafficGroup);

function box(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d), material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, r1, r2, h, material, x, y, z, segments = 24) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r2, h, segments), material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(parent, radius, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16), material
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// ==========================================
// BUILDINGS
// ==========================================

const buildingColors = [
  0xb8b7ae, 0x87939c, 0xc8bda9,
  0x6e8491, 0xd4d1c7, 0x999f99,
  0xaaa9a4, 0x7d888c
];

let randomSeed = 12345;

function random() {
  randomSeed = (randomSeed * 16807) % 2147483647;
  return (randomSeed - 1) / 2147483646;
}

function createBuilding(x, z, w, d, h, color) {
  const group = new THREE.Group();
  city.add(group);

  const material = new THREE.MeshStandardMaterial({
    color, roughness: 0.83
  });

  box(group, w, h, d, material, x, h / 2, z);

  box(
    group, w + 0.3, 0.3, d + 0.3,
    mats.chrome, x, h + 0.15, z
  );

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x7ea6b9,
    metalness: 0.4,
    roughness: 0.25
  });

  for (let y = 2.5; y < h - 1; y += 3.5) {
    for (let wx = -w / 2 + 1.5; wx < w / 2 - 1; wx += 2.5) {
      box(
        group, 1.15, 1.45, 0.08,
        windowMat, x + wx, y, z + d / 2 + 0.05
      );

      box(
        group, 1.15, 1.45, 0.08,
        windowMat, x + wx, y, z - d / 2 - 0.05
      );
    }
  }

  return group;
}

// ==========================================
// SHOPS AND GAS STATIONS
// ==========================================

function createShop(x, z, name, color) {
  const group = new THREE.Group();
  city.add(group);

  const paint = new THREE.MeshStandardMaterial({
    color, roughness: 0.7
  });

  box(group, 12, 5, 8, paint, x, 2.5, z);

  box(
    group, 12.3, 1, 0.25,
    mats.white, x, 5.2, z + 4
  );

  box(
    group, 10, 1.3, 0.3,
    mats.darkGlass, x, 3.1, z + 4.12
  );

  box(
    group, 2, 2.4, 0.2,
    mats.darkGlass, x - 3, 1.5, z + 4.15
  );

  box(
    group, 2, 2.4, 0.2,
    mats.darkGlass, x + 3, 1.5, z + 4.15
  );

  // Store sign
  const sign = box(
    group, 5, 0.8, 0.2,
    mats.yellow, x, 5.8, z + 4.2
  );

  return group;
}

function createGasStation(x, z) {
  const group = new THREE.Group();
  city.add(group);

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe9e9e5, roughness: 0.5
  });

  const redPaint = new THREE.MeshStandardMaterial({
    color: 0xd62828
  });

  box(group, 16, 0.7, 11, roofMat, x, 5, z);

  for (const dx of [-6, 6]) {
    for (const dz of [-4, 4]) {
      cylinder(
        group, 0.16, 0.16, 5,
        mats.white, x + dx, 2.5, z + dz
      );
    }
  }

  for (const dx of [-4, 0, 4]) {
    box(
      group, 1.2, 2, 1.2,
      redPaint, x + dx, 1.1, z
    );
  }
}

// ==========================================
// CITY LANDMARKS
// ==========================================

function createKremlin() {
  const redBrick = new THREE.MeshStandardMaterial({ color: 0x9e4938 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x28734d });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe9bd45, metalness: 0.7
  });

  // Kremlin wall
  box(city, 45, 9, 4, redBrick, 0, 4.5, -95);

  // Towers
  for (const x of [-19, -9, 0, 9, 19]) {
    box(city, 5, 17, 5, redBrick, x, 8.5, -95);
    cylinder(city, 0, 3.2, 5, roof, x, 19, -95, 4);
    sphere(city, 0.55, gold, x, 22, -95);
  }

  // Central tower
  box(city, 7, 23, 7, redBrick, 0, 11.5, -101);
  cylinder(city, 0, 4, 8, roof, 0, 27, -101, 4);
  sphere(city, 0.7, gold, 0, 32, -101);
}

function createGroznyLandmark() {
  const cream = new THREE.MeshStandardMaterial({ color: 0xe8dfc6 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd7b45b, metalness: 0.65
  });

  // Mosque base
  cylinder(city, 22, 24, 5, cream, 0, 2.5, -100, 48);

  // Main dome
  sphere(city, 12, gold, 0, 10, -100);
  cylinder(city, 12, 12, 4, cream, 0, 6, -100, 48);

  // Four minarets
  for (const x of [-19, 19]) {
    for (const z of [-115, -85]) {
      cylinder(city, 1.8, 2.3, 24, cream, x, 12, z);
      cylinder(city, 0, 2.5, 4, gold, x, 26, z);
    }
  }

  // Decorative smaller domes
  for (const x of [-10, 10]) {
    sphere(city, 4, gold, x, 8, -100);
  }
}

function createDubaiLandmark() {
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x8bb6c9,
    metalness: 0.55,
    roughness: 0.18
  });

  const tower = new THREE.Group();
  city.add(tower);

  const heights = [28, 45, 65, 90, 115, 140];

  for (let i = 0; i < heights.length; i++) {
    const w = 19 - i * 2.7;
    box(
      tower, w, heights[i] - (i ? heights[i - 1] : 0), w,
      glass, 0, (heights[i] + (i ? heights[i - 1] : 0)) / 2,
      -115
    );
  }

  cylinder(
    tower, 0, 1.3, 38, mats.chrome, 0, 159, -115, 12
  );

  // Dubai skyline
  for (let i = 0; i < 8; i++) {
    const x = (i - 4) * 19;
    const h = 35 + random() * 55;

    createBuilding(
      x, -145 - random() * 20,
      11, 12, h, 0x7799a8
    );
  }
}

// ==========================================
// BUILD CITY BY SELECTED MAP
// ==========================================

function buildCity(map) {
  while (city.children.length) {
    const obj = city.children[0];
    city.remove(obj);
  }

  randomSeed = map === "moscow" ? 12345 :
               map === "grozny" ? 54321 : 98765;

  const info = mapInfo[map];

  scene.background.setHex(info.sky);
  scene.fog.color.setHex(info.sky);

  const groundMat = new THREE.MeshStandardMaterial({
    color: info.ground, roughness: 1
  });

  box(city, 600, 1, 600, groundMat, 0, -0.65, 0);

  // Road grid
  for (let i = -4; i <= 4; i++) {
    const p = i * 55;

    box(city, 14, 0.12, 600, mats.road, p, 0, 0);
    box(city, 600, 0.12, 14, mats.road, 0, 0, p);

    box(city, 18, 0.17, 600, mats.sidewalk, p - 16, -0.02, 0);
    box(city, 18, 0.17, 600, mats.sidewalk, p + 16, -0.02, 0);
    box(city, 600, 0.17, 18, mats.sidewalk, 0, -0.02, p - 16);
    box(city, 600, 0.17, 18, mats.sidewalk, 0, -0.02, p + 16);

    for (let j = -23; j <= 23; j += 2) {
      box(
        city, 0.18, 0.025, 4,
        mats.line, p, 0.08, j * 12
      );

      box(
        city, 4, 0.025, 0.18,
        mats.line, j * 12, 0.08, p
      );
    }
  }

  // Buildings in blocks
  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 3; z++) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bx = x * 55 + sx * (23 + random() * 3);
          const bz = z * 55 + sz * (23 + random() * 3);

          const w = 10 + random() * 5;
          const d = 10 + random() * 5;
          let h = 12 + random() * 32;

          if (map === "dubai") h += 10;

          const color = buildingColors[
            Math.floor(random() * buildingColors.length)
          ];

          createBuilding(bx, bz, w, d, h, color);
        }
      }
    }
  }

  // Shops
  createShop(-23, -23, "SHOP", 0xc6a65d);
  createShop(23, 23, "MARKET", 0x4c8a91);
  createShop(-23, 78, "STORE", 0x9c6049);

  // Gas station
  createGasStation(75, 75);

  if (map === "moscow") createKremlin();
  if (map === "grozny") createGroznyLandmark();
  if (map === "dubai") createDubaiLandmark();

  // Decorative trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x59402a });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x397344 });

  for (let i = 0; i < 55; i++) {
    const x = (random() - 0.5) * 420;
    const z = (random() - 0.5) * 420;

    if (Math.abs(x % 55) < 13 || Math.abs(z % 55) < 13) continue;

    cylinder(city, 0.25, 0.35, 2.5, trunkMat, x, 1.25, z);
    sphere(city, 1.7, leafMat, x, 3, z);
  }
}

// ==========================================
// PLAYER CAR
// ==========================================

const car = new THREE.Group();
scene.add(car);

const wheels = [];
let headMaterial;
let tailMaterial;

function buildCar(type) {
  while (car.children.length) car.remove(car.children[0]);
  wheels.length = 0;

  const info = carInfo[type];

  const paint = new THREE.MeshPhysicalMaterial({
    color: info.color,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08
  });

  const glass = mats.darkGlass;
  const black = mats.black;

  const isPriorа = type === "priora";
  const isBMW = type === "bmw";

  const length = isPriorа ? 4.5 : isBMW ? 4.8 : 5;
  const width = isPriorа ? 1.85 : 2;

  // Lower body
  box(car, width, 0.65, length, paint, 0, 0.83, 0);

  // Hood
  box(
    car, width * 0.96, 0.16, 1.25,
    paint, 0, 1.12, -length * 0.34
  );

  // Trunk
  box(
    car, width * 0.95, 0.18, 0.95,
    paint, 0, 1.12, length * 0.36
  );

  // Cabin
  const cabinLength = isPriorа ? 2.15 : 2.35;

  box(
    car, width * 0.82, 0.72, cabinLength,
    paint, 0, 1.48, -0.12
  );

  box(
    car, width * 0.77, 0.52, cabinLength - 0.15,
    glass, 0, 1.52, -0.12
  );

  // Windshields
  box(
    car, width * 0.8, 0.52, 0.1,
    glass, 0, 1.5, -1.28
  );

  box(
    car, width * 0.8, 0.48, 0.1,
    glass, 0, 1.5, 1.02
  );

  // Bumpers
  box(car, width + 0.08, 0.23, 0.18, black, 0, 0.55, -length / 2);
  box(car, width + 0.08, 0.23, 0.18, black, 0, 0.55, length / 2);

  // Front grille
  box(
    car, isBMW ? 0.85 : 1.05, 0.3, 0.08,
    black, 0, 0.83, -length / 2 - 0.09
  );

  // BMW kidney grille
  if (isBMW) {
    for (const x of [-0.23, 0.23]) {
      box(
        car, 0.12, 0.23, 0.09,
        mats.chrome, x, 0.84, -length / 2 - 0.15
      );
    }
  }

  // Lights
  headMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xddeeff,
    emissiveIntensity: 2
  });

  tailMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1717,
    emissive: 0x990000,
    emissiveIntensity: 1.5
  });

  for (const x of [-0.72, 0.72]) {
    box(
      car, 0.48, 0.2, 0.09,
      headMaterial, x, 0.98, -length / 2 - 0.1
    );

    box(
      car, 0.43, 0.18, 0.09,
      tailMaterial, x, 0.98, length / 2 + 0.1
    );

    box(
      car, 0.12, 0.13, 0.08,
      mats.chrome, x, 1.02, -length / 2 - 0.16
    );
  }

  // Side mirrors
  for (const x of [-1.08, 1.08]) {
    box(car, 0.28, 0.16, 0.28, black, x, 1.45, -0.9);
  }

  // Wheels
  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x101114, roughness: 0.9
  });

  for (const x of [-1.05, 1.05]) {
    for (const z of [-1.45, 1.45]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.48, z);
      car.add(wheel);

      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.29, 32),
        tireMaterial
      );
      tire.rotation.z = Math.PI / 2;
      wheel.add(tire);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.31, 24),
        mats.chrome
      );
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);

      wheels.push(wheel);
    }
  }

  car.position.set(0, 0, 0);
  car.visible = true;
}

// ==========================================
// PLAYER ON FOOT
// ==========================================

const player = new THREE.Group();
scene.add(player);

const playerClothes = new THREE.MeshStandardMaterial({
  color: 0x2878d0
});

const playerSkin = new THREE.MeshStandardMaterial({
  color: 0xd6a078
});

cylinder(player, 0.24, 0.28, 0.9, playerClothes, 0, 0.85, 0);
sphere(player, 0.22, playerSkin, 0, 1.5, 0);

player.visible = false;

// ==========================================
// TRAFFIC
// ==========================================

const trafficCars = [];

function createTrafficCar(axis, lane, direction, position, color) {
  const group = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.4, roughness: 0.35
  });

  box(group, 1.8, 0.7, 3.6, paint, 0, 0.75, 0);
  box(group, 1.5, 0.65, 1.7, mats.darkGlass, 0, 1.35, -0.1);

  if (axis === "z") {
    group.position.set(lane, 0, position);
  } else {
    group.position.set(position, 0, lane);
    group.rotation.y = direction > 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  trafficGroup.add(group);

  trafficCars.push({
    group,
    axis,
    lane,
    direction,
    speed: 7 + Math.random() * 5
  });
}

function buildTraffic() {
  while (trafficGroup.children.length) {
    trafficGroup.remove(trafficGroup.children[0]);
  }

  trafficCars.length = 0;

  const colors = [
    0xe53935, 0xf2f2f2, 0x202830,
    0xf5b82e, 0x2878d0, 0x43a047
  ];

  for (let i = 0; i < 6; i++) {
    createTrafficCar(
      i < 3 ? "z" : "x",
      i % 2 === 0 ? -2.7 : 2.7,
      i % 2 === 0 ? 1 : -1,
      -180 + i * 70,
      colors[i]
    );
  }
}

// ==========================================
// MONEY HUD
// ==========================================

const hud = document.createElement("div");

hud.innerHTML = `
  <div id="dc-money">💰 10 000 $</div>
  <div id="dc-distance">📍 0.00 км</div>
  <div id="dc-reward">100 $ за каждый км</div>
  <button id="dc-exit">Выйти из машины</button>
`;

document.body.appendChild(hud);

function saveMoney() {
  try {
    localStorage.setItem("dc_money", String(money));
  } catch {}
}

function updateMoney() {
  const formatted = money.toLocaleString("ru-RU") + " $";

  $("dc-money").textContent = "💰 " + formatted;
  $("dc-distance").textContent =
    "📍 " + (totalDistance / 1000).toFixed(2) + " км";

  $("menuMoney").textContent = formatted;
}

// ==========================================
// MENU SELECTION
// ==========================================

function selectChoice(containerId, attribute, value) {
  const container = $(containerId);
  if (!container) return;

  container.querySelectorAll(".choice").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset[attribute] === value
    );
  });
}

$("carChoices")?.addEventListener("click", event => {
  const button = event.target.closest("[data-car]");
  if (!button) return;

  selectedCar = button.dataset.car;
  selectChoice("carChoices", "car", selectedCar);
  showToast("Выбран автомобиль: " + carInfo[selectedCar].name + " " + carInfo[selectedCar].model);
});

$("mapChoices")?.addEventListener("click", event => {
  const button = event.target.closest("[data-map]");
  if (!button) return;

  selectedMap = button.dataset.map;
  selectChoice("mapChoices", "map", selectedMap);
  showToast("Выбрана карта: " + mapInfo[selectedMap].name);
});

// ==========================================
// START GAME
// ==========================================

$("playBtn")?.addEventListener("click", () => {
  playerName = ($("playerName")?.value || "Driver").trim().slice(0, 18);

  if (!playerName) playerName = "Driver";

  buildCity(selectedMap);
  buildCar(selectedCar);
  buildTraffic();

  $("carDisplay").innerHTML =
    carInfo[selectedCar].name + " <span>" + carInfo[selectedCar].model + "</span>";

  $("mapName").textContent = mapInfo[selectedMap].name;
  $("playerHudName").textContent = playerName.toUpperCase();

  $("startScreen").style.display = "none";

  started = true;

  updateMoney();
  showToast("Добро пожаловать, " + playerName + "!");
});

// ==========================================
// CONTROLS
// ==========================================

function hold(id, down, up) {
  const element = $(id);
  if (!element) return;

  element.addEventListener("pointerdown", event => {
    event.preventDefault();
    down();
  });

  ["pointerup", "pointercancel", "pointerleave"].forEach(name => {
    element.addEventListener(name, up);
  });
}

hold("gasBtn", () => acceleration = true, () => acceleration = false);
hold("brakeBtn", () => braking = true, () => braking = false);
hold("leftBtn", () => left = true, () => left = false);
hold("rightBtn", () => right = true, () => right = false);

$("cameraBtn")?.addEventListener("click", () => {
  cameraMode = (cameraMode + 1) % 3;
  showToast(["Камера сзади", "Ближняя камера", "Высокая камера"][cameraMode]);
});

$("lightsBtn")?.addEventListener("click", () => {
  lightsOn = !lightsOn;
  if (headMaterial) headMaterial.emissiveIntensity = lightsOn ? 2 : 0;
  showToast(lightsOn ? "Фары включены" : "Фары выключены");
});

// ==========================================
// EXIT AND ENTER CAR
// ==========================================

function toggleCar() {
  if (!started) return;

  if (!onFoot) {
    onFoot = true;
    player.position.copy(car.position);
    player.position.x += 2.5;
    player.rotation.y = heading;
    player.visible = true;
    car.visible = true;

    $("dc-exit").textContent = "Сесть в машину";
    showToast("Ты вышел из машины");
  } else {
    if (player.position.distanceTo(car.position) > 8) {
      showToast("Подойди ближе к машине");
      return;
    }

    onFoot = false;
    player.visible = false;
    $("dc-exit").textContent = "Выйти из машины";
    showToast("Ты сел в машину");
  }
}

$("dc-exit").addEventListener("click", toggleCar);

// ==========================================
// TOAST
// ==========================================

function showToast(message) {
  const element = $("toast");
  if (!element) return;

  element.textContent = message;
  element.style.opacity = "1";

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    element.style.opacity = "0";
  }, 1800);
}

// ==========================================
// GAME LOOP
// ==========================================

const clock = new THREE.Clock();
const cameraTarget = new THREE.Vector3();
const previousPosition = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  // Traffic
  for (const item of trafficCars) {
    const p = item.group.position;

    if (item.axis === "z") {
      p.z += item.direction * item.speed * dt;
      if (p.z > 280) p.z = -280;
      if (p.z < -280) p.z = 280;
    } else {
      p.x += item.direction * item.speed * dt;
      if (p.x > 280) p.x = -280;
      if (p.x < -280) p.x = 280;
    }
  }

  if (started) {
    const active = onFoot ? player : car;

    previousPosition.copy(active.position);

    const maxSpeed = onFoot ? 12 : 115;

    if (acceleration) speed += (onFoot ? 8 : 18) * dt;
    else speed -= 5 * dt;

    if (braking) speed -= 28 * dt;

    speed = THREE.MathUtils.clamp(
      speed, onFoot ? -5 : -15, maxSpeed
    );

    const input = (right ? 1 : 0) - (left ? 1 : 0);

    steering = THREE.MathUtils.damp(
      steering, input, 7, dt
    );

    heading -= steering * speed * (onFoot ? 0.012 : 0.0022);

    active.rotation.y = heading;

    active.position.x -= Math.sin(heading) * speed * dt * 0.12;
    active.position.z -= Math.cos(heading) * speed * dt * 0.12;

    if (!onFoot) {
      wheels.forEach((wheel, index) => {
        wheel.rotation.x -= speed * dt * 0.08;

        if (index < 2) {
          wheel.rotation.y = steering * 0.35;
        }
      });
    }

    const moved = active.position.distanceTo(previousPosition);

    totalDistance += moved;
    rewardDistance += moved;

    while (rewardDistance >= 1000) {
      rewardDistance -= 1000;
      money += 100;
      saveMoney();
      showToast("+100 $ за километр!");
    }

    $("speed").textContent = Math.round(Math.abs(speed));
    $("speedFill").style.width =
      Math.min(Math.abs(speed), 100) + "%";

    $("gear").textContent =
      onFoot ? "P" :
      speed > 1 ? "D" :
      speed < -1 ? "R" : "N";

    updateMoney();
  }

  // Follow camera
  const active = onFoot ? player : car;

  const distance = cameraMode === 1 ? 5 :
                   cameraMode === 2 ? 15 : 9;

  const height = cameraMode === 1 ? 2.8 :
                 cameraMode === 2 ? 10 : 5;

  const desired = new THREE.Vector3(
    active.position.x + Math.sin(heading) * distance,
    active.position.y + height,
    active.position.z + Math.cos(heading) * distance
  );

  camera.position.lerp(desired, 1 - Math.exp(-4 * dt));

  cameraTarget.set(
    active.position.x,
    active.position.y + 1,
    active.position.z
  );

  camera.lookAt(cameraTarget);

  renderer.render(scene, camera);
}

// ==========================================
// INITIALIZATION
// ==========================================

camera.position.set(0, 5, 10);

updateMoney();
animate();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
});

// Demo network status
if ($("netText")) $("netText").textContent = "ДЕМО · БЕЗ СЕРВЕРА";
if ($("netDot")) $("netDot").style.background = "#e5ad4a";
if ($("playerCount")) $("playerCount").textContent = "1 PLAYER";
