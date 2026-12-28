
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// DRIVE CITY ONLINE — PROCEDURAL 3D

const $ = id => document.getElementById(id);
const mount = $("game");

if (!mount) throw new Error("Не найден элемент game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 120, 650);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
mount.appendChild(renderer.domElement);

// LIGHTING

scene.add(new THREE.HemisphereLight(0xe6f3ff, 0x526044, 2));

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
const concrete = mat(0x777b7d);
const grass = mat(0x536d4d);
const glass = new THREE.MeshPhysicalMaterial({
  color: 0x83b8cf,
  roughness: 0.16,
  metalness: 0.25,
  transparent: true,
  opacity: 0.82
});
const rubber = mat(0x111214);
const chrome = mat(0xc5ccd2, 0.18, 0.85);
const white = mat(0xffffff, 0.25);
const lampMat = new THREE.MeshStandardMaterial({
  color: 0xfff2cb,
  emissive: 0xffd27a,
  emissiveIntensity: 1.5
});

// OBJECT HELPERS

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
  box(world, 900, 0.12, 17, asphalt, 0, 0, i * 55);
  box(world, 17, 0.12, 900, asphalt, i * 55, 0, 0);

  for (let j = -15; j <= 15; j++) {
    box(world, 0.18, 0.025, 4, white, 0, 0.08, j * 18 + i * 55);
    box(world, 4, 0.025, 0.18, white, j * 18 + i * 55, 0.08, 0);
  }
}

// BUILDINGS

const buildingColors = [
  0xbab4a8, 0x888e94, 0xc3b9a6,
  0x777f88, 0xd0c8ba, 0x9b9d9c
];

function createBuilding(x, z, seed) {
  const group = new THREE.Group();
  const width = 17 + (seed % 3) * 3;
  const depth = 17 + (seed % 4) * 2;
  const height = 18 + (seed * 13 % 55);

  const facade = mat(buildingColors[seed % buildingColors.length]);
  box(group, width, height, depth, facade, 0, height / 2, 0);

  const windowMat = mat(0x344f63, 0.2, 0.35);
  const balconyMat = mat(0xb5b3aa, 0.8);

  const floors = Math.floor(height / 3.2);
  const columns = Math.floor(width / 3.4);

  for (let floor = 0; floor < floors; floor++) {
    for (let col = 0; col < columns; col++) {
      const wx = -width / 2 + 2 + col * 3.4;
      const wy = 2.1 + floor * 3.2;

      box(group, 1.35, 1.7, 0.12, windowMat,
        wx, wy, depth / 2 + 0.07);

      box(group, 1.35, 0.12, 0.5, balconyMat,
        wx, wy - 0.95, depth / 2 + 0.22);
    }
  }

  // Roof
  box(group, width + 0.8, 0.5, depth + 0.8,
    mat(0x565b60), 0, height + 0.2, 0);

  group.position.set(x, 0, z);
  world.add(group);
}

let seed = 1;

for (let x = -6; x <= 6; x++) {
  for (let z = -6; z <= 6; z++) {
    if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;
    createBuilding(x * 55 + 25, z * 55 + 25, seed++);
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
  box(world, 0.8, 0.25, 0.5, lampMat, x + 1.7, 6.9, 11);
}

// CAR MODEL

function createCar(color, style = "sedan") {
  const car = new THREE.Group();
  const paint = mat(color, 0.23, 0.65);
  const dark = mat(0x18232b, 0.2, 0.3);

  // Main body
  box(car, 1.95, 0.58, 4.5, paint, 0, 0.78, 0);
  box(car, 1.85, 0.22, 1.0, paint, 0, 1.05, 1.55);
  box(car, 1.85, 0.22, 0.9, paint, 0, 1.05, -1.65);

  // Cabin
  box(car, 1.58, 0.9, 2.35, paint, 0, 1.43, -0.15);

  // Windows
  box(car, 1.45, 0.65, 2.05, glass, 0, 1.48, -0.15);

  // Roof
  box(car, 1.62, 0.13, 1.85, paint, 0, 1.94, -0.2);

  // Front and rear lights
  for (const x of [-0.67, 0.67]) {
    box(car, 0.42, 0.2, 0.08, lampMat, x, 0.88, 2.27);
    box(car, 0.42, 0.2, 0.08, mat(0xd52b27), x, 0.88, -2.27);
  }

  // Bumpers
  box(car, 1.95, 0.18, 0.2, chrome, 0, 0.55, 2.3);
  box(car, 1.95, 0.18, 0.2, chrome, 0, 0.55, -2.3);

  // Mirrors
  for (const x of [-1.03, 1.03]) {
    box(car, 0.28, 0.2, 0.35, dark, x, 1.45, 0.75);
  }

  // Wheels and rims
  const wheels = [];

  for (const x of [-1.02, 1.02]) {
    for (const z of [-1.48, 1.48]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.25, 24),
        rubber
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.44, z);
      wheel.castShadow = true;
      car.add(wheel);
      wheels.push(wheel);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.27, 16),
        chrome
      );
      rim.rotation.z = Math.PI / 2;
      rim.position.copy(wheel.position);
      car.add(rim);
    }
  }

  return { mesh: car, wheels };
}

// SELECTED CAR

let selectedCar = "priora";

const carColors = {
  priora: 0x176fc0,
  bmw: 0x20252d,
  mercedes: 0x9c9fa3
};

const playerCar = createCar(carColors.priora);
const car = playerCar.mesh;
scene.add(car);

// TRAFFIC

const traffic = [];

function createTraffic(x, z, color) {
  const vehicle = createCar(color);
  vehicle.mesh.position.set(x, 0, z);
  scene.add(vehicle.mesh);

  traffic.push({
    mesh: vehicle.mesh,
    wheels: vehicle.wheels,
    speed: 10 + Math.random() * 14,
    direction: Math.random() > 0.5 ? 1 : -1
  });
}

for (let i = 0; i < 12; i++) {
  createTraffic(
    i % 2 ? 5 : -5,
    -150 + i * 26,
    [0xeeeeee, 0x252932, 0x9b302c, 0x315b91][i % 4]
  );
}

// GAME STATE

let velocity = 0;
let heading = 0;
let distance = 0;
let money = 10000;
let damage = 0;
let started = false;
let currentMap = "moscow";

const keys = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

// CONTROLS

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

// MENU

document.querySelectorAll("[data-car]").forEach(button => {
  button.addEventListener("click", () => {
    selectedCar = button.dataset.car;
    document.querySelectorAll("[data-car]").forEach(item =>
      item.classList.toggle("selected", item === button)
    );
  });
});

document.querySelectorAll("[data-map]").forEach(button => {
  button.addEventListener("click", () => {
    currentMap = button.dataset.map;
    document.querySelectorAll("[data-map]").forEach(item =>
      item.classList.toggle("selected", item === button)
    );
  });
});

$("playBtn")?.addEventListener("click", () => {
  if (started) return;

  started = true;

  const name = $("playerName")?.value || "Driver";
  if ($("playerHudName")) $("playerHudName").textContent = name.toUpperCase();

  const newCar = createCar(carColors[selectedCar]);
  scene.remove(car);
  car.clear();

  newCar.mesh.position.copy(car.position);
  newCar.mesh.rotation.copy(car.rotation);
  scene.add(newCar.mesh);

  activeCar = newCar;

  const names = {
    priora: "LADA PRIORA",
    bmw: "BMW",
    mercedes: "MERCEDES"
  };

  if ($("carDisplay")) $("carDisplay").textContent = names[selectedCar];
  if ($("mapName")) $("mapName").textContent = currentMap.toUpperCase();

  if ($("startScreen")) $("startScreen").style.display = "none";
});

let activeCar = playerCar;

// CAMERA

camera.position.set(0, 7, 12);
camera.lookAt(0, 0, 0);

// UPDATE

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

    const steer = Number(keys.left) - Number(keys.right);

    if (Math.abs(velocity) > 0.5) {
      heading += steer * 1.5 * dt * Math.sign(velocity);
    }

    const player = activeCar.mesh;
    player.rotation.y = heading;

    const forward = new THREE.Vector3(
      Math.sin(heading), 0, Math.cos(heading)
    );

    const previous = player.position.clone();

    player.position.addScaledVector(forward, velocity * dt / 3.6);

    // Traffic movement and collisions

    for (const item of traffic) {
      item.mesh.position.z += item.speed * item.direction * dt;

      if (item.mesh.position.z > 180) item.mesh.position.z = -180;
      if (item.mesh.position.z < -180) item.mesh.position.z = 180;

      if (player.position.distanceTo(item.mesh.position) < 2.7) {
        player.position.copy(previous);
        velocity *= -0.25;
        damage = Math.min(100, damage + 5);
      }

      item.wheels.forEach(wheel => {
        wheel.rotation.x += item.speed * dt;
      });
    }

    activeCar.wheels.forEach(wheel => {
      wheel.rotation.x += velocity * dt * 0.12;
    });

    distance += Math.abs(velocity) * dt / 3600;

    const speed = Math.round(Math.abs(velocity));

    if ($("speed")) $("speed").textContent = speed;
    if ($("gear")) $("gear").textContent = velocity > 1 ? "D" : velocity < -1 ? "R" : "N";
    if ($("speedFill")) $("speedFill").style.width = Math.min(100, speed / 160 * 100) + "%";

    if (speed > 0.5) {
      money += Math.abs(velocity) * dt / 3600 * 100;
    }

    const cameraOffset = new THREE.Vector3(
      -Math.sin(heading) * 10,
      6,
      -Math.cos(heading) * 10
    );

    camera.position.lerp(
      player.position.clone().add(cameraOffset),
      0.09
    );

    camera.lookAt(
      player.position.x,
      player.position.y + 1,
      player.position.z
    );
  }

  renderer.render(scene, camera);
}

animate();

// RESIZE

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
});
