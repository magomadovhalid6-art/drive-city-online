
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ==========================================
// DRIVE CITY ONLINE — FULL MOBILE VERSION
// ==========================================

const $ = id => document.getElementById(id);
const mount = $("game");

if (!mount) throw new Error("Не найден контейнер #game");

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 130, 650);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 1000
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
mount.appendChild(renderer.domElement);

// LIGHT
scene.add(new THREE.HemisphereLight(0xe7f3ff, 0x59634d, 2));

const sun = new THREE.DirectionalLight(0xffedce, 3);
sun.position.set(-70, 110, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -120;
sun.shadow.camera.right = 120;
sun.shadow.camera.top = 120;
sun.shadow.camera.bottom = -120;
scene.add(sun);

// MATERIALS
const mat = (color, roughness = 0.65, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const asphalt = mat(0x292d32);
const grass = mat(0x536d4d);
const concrete = mat(0x99958c);
const rubber = mat(0x101113);
const chrome = mat(0xc5ccd2, 0.18, 0.85);
const dark = mat(0x182027, 0.3, 0.2);
const headlight = new THREE.MeshStandardMaterial({
  color: 0xfff1c9,
  emissive: 0xffd77a,
  emissiveIntensity: 0.8
});
const redLight = mat(0xb51c25);

const glass = new THREE.MeshPhysicalMaterial({
  color: 0x82b5cc,
  roughness: 0.16,
  metalness: 0.2,
  transparent: true,
  opacity: 0.65
});

// HELPERS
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

function cylinder(parent, radius, height, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 16),
    material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// WORLD
const world = new THREE.Group();
scene.add(world);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  grass
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.12;
ground.receiveShadow = true;
world.add(ground);

// ROADS
for (let i = -7; i <= 7; i++) {
  box(world, 900, 0.12, 18, asphalt, 0, 0, i * 55);
  box(world, 18, 0.12, 900, asphalt, i * 55, 0, 0);

  for (let j = -15; j <= 15; j++) {
    box(world, 0.16, 0.025, 4, chrome, 0, 0.08, i * 55 + j * 18);
    box(world, 4, 0.025, 0.16, chrome, i * 55 + j * 18, 0.08, 0);
  }
}

// BUILDINGS
const buildingColors = [
  0xbab4a8, 0x888e94, 0xc3b9a6,
  0x777f88, 0xd0c8ba, 0x9b9d9c
];

function createBuilding(x, z, seed) {
  const group = new THREE.Group();

  const width = 17 + seed % 3 * 3;
  const depth = 17 + seed % 4 * 2;
  const height = 18 + seed * 13 % 55;

  box(
    group, width, height, depth,
    mat(buildingColors[seed % buildingColors.length]),
    0, height / 2, 0
  );

  const windows = mat(0x344f63, 0.2, 0.35);
  const balcony = mat(0xb5b3aa);

  const floors = Math.floor(height / 3.2);
  const columns = Math.floor(width / 3.4);

  for (let floor = 0; floor < floors; floor++) {
    for (let col = 0; col < columns; col++) {
      const wx = -width / 2 + 2 + col * 3.4;
      const wy = 2.1 + floor * 3.2;

      box(group, 1.35, 1.7, 0.12, windows,
        wx, wy, depth / 2 + 0.07);

      box(group, 1.35, 0.1, 0.5, balcony,
        wx, wy - 0.95, depth / 2 + 0.22);
    }
  }

  box(group, width + 0.8, 0.5, depth + 0.8,
    mat(0x565b60), 0, height + 0.2, 0);

  group.position.set(x, 0, z);
  world.add(group);
}

let buildingSeed = 1;

for (let x = -6; x <= 6; x++) {
  for (let z = -6; z <= 6; z++) {
    if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;
    createBuilding(x * 55 + 25, z * 55 + 25, buildingSeed++);
  }
}

// TREES
function createTree(x, z) {
  const tree = new THREE.Group();

  cylinder(tree, 0.35, 3.5, mat(0x60442d), 0, 1.75, 0);

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 10, 8),
    mat(0x315e35)
  );

  crown.position.y = 4.3;
  crown.castShadow = true;
  tree.add(crown);

  tree.position.set(x, 0, z);
  world.add(tree);
}

for (let i = -12; i <= 12; i++) {
  createTree(i * 17, 13);
  createTree(i * 17, -13);
}

// STREET LIGHTS
for (let i = -12; i <= 12; i++) {
  const x = i * 28;

  cylinder(world, 0.12, 7, chrome, x, 3.5, 11);
  box(world, 2.1, 0.12, 0.12, chrome, x + 0.9, 7, 11);
  box(world, 0.8, 0.25, 0.5, headlight, x + 1.7, 6.9, 11);
}

// MOSQUE LANDMARK — PROCEDURAL DECORATION
function createMosque(x, z) {
  const mosque = new THREE.Group();
  const stone = mat(0xe5d7bd);
  const gold = mat(0xc8a65a, 0.25, 0.7);

  cylinder(mosque, 5, 1, stone, 0, 0.5, 0);

  box(mosque, 9, 7, 9, stone, 0, 4, 0);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.7, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    gold
  );
  dome.position.y = 7.5;
  mosque.add(dome);

  for (const dx of [-3.5, 3.5]) {
    for (const dz of [-3.5, 3.5]) {
      cylinder(mosque, 0.35, 11, stone, dx, 5.5, dz);
      cylinder(mosque, 0.65, 0.5, gold, dx, 11, dz);
    }
  }

  mosque.position.set(x, 0, z);
  world.add(mosque);
}

createMosque(0, -75);

// CAR MODEL
function createCar(color, style = "sedan") {
  const car = new THREE.Group();

  const paint = mat(color, 0.22, 0.55);
  const interior = mat(0x202329);
  const doorLine = mat(0x34383d);
  const wheels = [];

  function part(w, h, d, material, x, y, z, rx = 0) {
    const mesh = box(car, w, h, d, material, x, y, z);
    mesh.rotation.x = rx;
    return mesh;
  }

  // BODY
  part(1.94, 0.48, 4.55, paint, 0, 0.76, 0);
  part(1.88, 0.2, 1.25, paint, 0, 1.04, 1.55);
  part(1.88, 0.2, 1.1, paint, 0, 1.04, -1.65);

  // BUMPERS
  part(1.98, 0.22, 0.22, paint, 0, 0.55, 2.32);
  part(1.98, 0.22, 0.22, paint, 0, 0.55, -2.32);
  part(1.7, 0.08, 0.12, chrome, 0, 0.48, 2.44);

  // ROOF
  part(1.58, 0.14, 1.95, paint, 0, 1.93, -0.12);

  // PILLARS
  for (const x of [-0.76, 0.76]) {
    part(0.12, 0.83, 0.14, paint, x, 1.47, 0.92, -0.16);
    part(0.12, 0.83, 0.14, paint, x, 1.47, -1.05, 0.16);
    part(0.12, 0.75, 0.13, paint, x, 1.51, -0.08);
  }

  // WINDOWS
  for (const x of [-0.805, 0.805]) {
    part(0.035, 0.58, 0.88, glass, x, 1.51, 0.49);
    part(0.035, 0.58, 0.88, glass, x, 1.51, -0.60);
  }

  part(1.43, 0.7, 0.055, glass, 0, 1.55, 1, -0.24);
  part(1.43, 0.7, 0.055, glass, 0, 1.55, -1.12, 0.24);

  // INTERIOR
  part(1.35, 0.12, 1.5, interior, 0, 1.22, -0.1);
  part(1.25, 0.12, 0.18, interior, 0, 1.36, 0.85);
  part(1.25, 0.12, 0.18, interior, 0, 1.36, -0.85);

  for (const x of [-0.42, 0.42]) {
    part(0.48, 0.58, 0.16, interior, x, 1.55, 0.12);
    part(0.48, 0.12, 0.43, interior, x, 1.3, 0.3);
  }

  // DASHBOARD
  part(1.35, 0.17, 0.24, interior, 0, 1.25, 0.92);

  // STEERING WHEEL
  const steering = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.035, 8, 20),
    chrome
  );
  steering.position.set(-0.43, 1.42, 0.68);
  steering.rotation.x = 0.5;
  car.add(steering);

  // DOORS AND HANDLES
  for (const x of [-0.99, 0.99]) {
    for (const z of [-0.55, 0.62]) {
      part(0.035, 0.07, 0.22, chrome, x, 1.02, z);
    }
    part(0.035, 0.1, 2.1, doorLine, x, 0.76, 0);
  }

  // MIRRORS
  for (const x of [-1.08, 1.08]) {
    part(0.16, 0.18, 0.32, dark, x, 1.43, 0.92);
  }

  // LIGHTS
  for (const x of [-0.68, 0.68]) {
    part(0.48, 0.22, 0.08, headlight, x, 0.91, 2.29);
    part(0.42, 0.23, 0.08, redLight, x, 0.91, -2.29);
  }

  // FRONT GRILLE
  part(0.85, 0.23, 0.07, dark, 0, 0.87, 2.31);
  part(0.35, 0.09, 0.07, chrome, 0, 0.87, 2.36);

  // NUMBER PLATES
  part(0.62, 0.16, 0.035, mat(0xffffff), 0, 0.58, 2.46);
  part(0.62, 0.16, 0.035, mat(0xffffff), 0, 0.58, -2.46);

  // WHEELS AND RIMS
  for (const x of [-1.01, 1.01]) {
    for (const z of [-1.48, 1.48]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.27, 28),
        rubber
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.44, z);
      wheel.castShadow = true;
      car.add(wheel);
      wheels.push(wheel);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.27, 0.29, 24),
        chrome
      );

      rim.rotation.z = Math.PI / 2;
      rim.position.copy(wheel.position);
      car.add(rim);
    }
  }

  return { mesh: car, wheels };
}

// PLAYER CAR
const carColors = {
  priora: 0x176fc0,
  bmw: 0x20252d,
  mercedes: 0x9c9fa3
};

let selectedCar = "priora";
let activeCar = createCar(carColors.priora);
scene.add(activeCar.mesh);

// TRAFFIC
const traffic = [];

function createTraffic(x, z, color, direction) {
  const vehicle = createCar(color);
  vehicle.mesh.position.set(x, 0, z);
  scene.add(vehicle.mesh);

  traffic.push({
    ...vehicle,
    speed: 9 + Math.random() * 13,
    direction
  });
}

for (let i = 0; i < 12; i++) {
  createTraffic(
    i % 2 ? 5 : -5,
    -150 + i * 26,
    [0xeeeeee, 0x252932, 0x9b302c, 0x315b91][i % 4],
    i % 2 ? 1 : -1
  );
}

// GAME STATE
let velocity = 0;
let heading = 0;
let money = 10000;
let distance = 0;
let damage = 0;
let started = false;
let currentMap = "moscow";

const keys = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

// CONTROL BUTTONS
function bindButton(id, key) {
  const button = $(id);
  if (!button) return;

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    keys[key] = true;
  });

  const release = () => {
    keys[key] = false;
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindButton("gasBtn", "gas");
bindButton("brakeBtn", "brake");
bindButton("leftBtn", "left");
bindButton("rightBtn", "right");

// KEYBOARD
window.addEventListener("keydown", event => {
  if (event.key === "ArrowUp" || event.key === "w") keys.gas = true;
  if (event.key === "ArrowDown" || event.key === "s") keys.brake = true;
  if (event.key === "ArrowLeft" || event.key === "a") keys.left = true;
  if (event.key === "ArrowRight" || event.key === "d") keys.right = true;
});

window.addEventListener("keyup", event => {
  if (["ArrowUp", "w"].includes(event.key)) keys.gas = false;
  if (["ArrowDown", "s"].includes(event.key)) keys.brake = false;
  if (["ArrowLeft", "a"].includes(event.key)) keys.left = false;
  if (["ArrowRight", "d"].includes(event.key)) keys.right = false;
});

// CAR SELECTION
document.querySelectorAll("[data-car]").forEach(button => {
  button.addEventListener("click", () => {
    selectedCar = button.dataset.car;

    document.querySelectorAll("[data-car]").forEach(item => {
      item.classList.toggle("selected", item === button);
    });
  });
});

// MAP SELECTION
document.querySelectorAll("[data-map]").forEach(button => {
  button.addEventListener("click", () => {
    currentMap = button.dataset.map;

    document.querySelectorAll("[data-map]").forEach(item => {
      item.classList.toggle("selected", item === button);
    });
  });
});

// START GAME
$("playBtn")?.addEventListener("click", () => {
  if (started) return;

  started = true;

  const name = $("playerName")?.value || "Driver";

  if ($("playerHudName")) {
    $("playerHudName").textContent = name.toUpperCase();
  }

  scene.remove(activeCar.mesh);

  activeCar = createCar(carColors[selectedCar]);
  scene.add(activeCar.mesh);

  activeCar.mesh.position.set(0, 0, 0);
  activeCar.mesh.rotation.y = 0;

  const names = {
    priora: "LADA PRIORA",
    bmw: "BMW",
    mercedes: "MERCEDES"
  };

  if ($("carDisplay")) {
    $("carDisplay").textContent = names[selectedCar];
  }

  if ($("mapName")) {
    const mapNames = {
      moscow: "МОСКВА",
      grozny: "ГРОЗНЫЙ",
      dubai: "ДУБАЙ"
    };
    $("mapName").textContent = mapNames[currentMap];
  }

  if ($("startScreen")) {
    $("startScreen").style.display = "none";
  }
});

// CAMERA
camera.position.set(0, 7, -12);
camera.lookAt(0, 0, 0);

// OPTIONAL CAMERA BUTTON
let cameraMode = 0;

$("cameraBtn")?.addEventListener("click", () => {
  cameraMode = (cameraMode + 1) % 2;
});

// OPTIONAL LIGHT BUTTON
let lightsOn = true;

$("lightsBtn")?.addEventListener("click", () => {
  lightsOn = !lightsOn;
  sun.intensity = lightsOn ? 3 : 1.3;
});

// HUD
function updateHUD() {
  const speed = Math.round(Math.abs(velocity));

  if ($("speed")) $("speed").textContent = speed;

  if ($("gear")) {
    $("gear").textContent =
      velocity > 1 ? "D" :
      velocity < -1 ? "R" : "N";
  }

  if ($("speedFill")) {
    $("speedFill").style.width =
      Math.min(100, speed / 160 * 100) + "%";
  }

  if ($("menuMoney")) {
    $("menuMoney").textContent = Math.floor(money).toLocaleString("ru-RU") + " $";
  }
}

// PHYSICS AND ANIMATION
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (started) {
    if (keys.gas) velocity += 18 * dt;
    if (keys.brake) velocity -= 30 * dt;

    if (!keys.gas && !keys.brake) {
      velocity *= Math.pow(0.985, dt * 60);
    }

    velocity = THREE.MathUtils.clamp(velocity, -35, 160);

    const steer =
      Number(keys.left) - Number(keys.right);

    if (Math.abs(velocity) > 0.5) {
      heading += steer * 1.5 * dt * Math.sign(velocity);
    }

    const player = activeCar.mesh;
    player.rotation.y = heading;

    const forward = new THREE.Vector3(
      Math.sin(heading), 0, Math.cos(heading)
    );

    const previousPosition = player.position.clone();

    player.position.addScaledVector(
      forward,
      velocity * dt / 3.6
    );

    // TRAFFIC
    for (const item of traffic) {
      item.mesh.position.z += item.speed * item.direction * dt;

      if (item.mesh.position.z > 180) {
        item.mesh.position.z = -180;
      }

      if (item.mesh.position.z < -180) {
        item.mesh.position.z = 180;
      }

      // COLLISION
      if (player.position.distanceTo(item.mesh.position) < 2.7) {
        player.position.copy(previousPosition);
        velocity *= -0.25;
        damage = Math.min(100, damage + 5);
      }

      item.wheels.forEach(wheel => {
        wheel.rotation.x += item.speed * dt * 0.12;
      });
    }

    activeCar.wheels.forEach(wheel => {
      wheel.rotation.x += velocity * dt * 0.12;
    });

    // DISTANCE AND MONEY
    const traveled = Math.abs(velocity) * dt / 3600;
    distance += traveled;

    if (Math.abs(velocity) > 0.5) {
      money += traveled * 100;
    }

    // CAMERA
    const followDistance = cameraMode === 0 ? 11 : 17;
    const cameraHeight = cameraMode === 0 ? 6 : 9;

    const offset = new THREE.Vector3(
      -Math.sin(heading) * followDistance,
      cameraHeight,
      -Math.cos(heading) * followDistance
    );

    camera.position.lerp(
      player.position.clone().add(offset),
      0.09
    );

    camera.lookAt(
      player.position.x,
      player.position.y + 1,
      player.position.z
    );

    updateHUD();
  }

  renderer.render(scene, camera);
}

animate();

// RESIZE
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
});
