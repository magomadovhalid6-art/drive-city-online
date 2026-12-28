
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// DRIVE CITY ONLINE — 3D CAR UPDATE

const mount = document.getElementById("game");
if (!mount) throw new Error("Не найден элемент #game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 360);

const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 700);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x526070, 2));

const sun = new THREE.DirectionalLight(0xfff0d8, 3);
sun.position.set(-60, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const mats = {
  road: new THREE.MeshStandardMaterial({ color: 0x30343a }),
  grass: new THREE.MeshStandardMaterial({ color: 0x55764c }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff }),
  black: new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.25, metalness: 0.75 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.9 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xb9c2c8, metalness: 0.9, roughness: 0.2 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x142c3c, metalness: 0.5, roughness: 0.15 }),
  light: new THREE.MeshStandardMaterial({ color: 0xfff4c5, emissive: 0x665522 }),
  redLight: new THREE.MeshStandardMaterial({ color: 0x990b0b, emissive: 0x330000 })
};

const clock = new THREE.Clock();
const colliders = [];
const traffic = [];

function box(w, h, d, material, x, y, z, parent = scene) {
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

function addCollider(x, z, halfX, halfZ) {
  colliders.push({ x, z, halfX, halfZ });
}

// ЗЕМЛЯ И ДОРОГА

box(600, 0.2, 600, mats.grass, 0, -0.2, 0);
box(18, 0.12, 600, mats.road, 0, 0, 0);

for (let z = -290; z < 300; z += 12) {
  box(0.18, 0.025, 5, mats.white, 0, 0.08, z);
}

for (const x of [-8.5, 8.5]) {
  box(0.12, 0.03, 600, mats.white, x, 0.08, 0);
}

// ГОРОД

const windowMaterial = new THREE.MeshStandardMaterial({
  color: 0x527b91,
  metalness: 0.3,
  roughness: 0.25
});

for (let z = -260; z <= 260; z += 25) {
  for (const side of [-1, 1]) {
    const w = 12 + Math.random() * 7;
    const d = 14 + Math.random() * 8;
    const h = 12 + Math.random() * 35;
    const x = side * (19 + w / 2 + Math.random() * 8);

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(
        0.08, 0.08, 0.55 + Math.random() * 0.2
      )
    });

    box(w, h, d, material, x, h / 2, z);

    for (let floor = 2; floor < h - 2; floor += 4) {
      for (let wx = -w / 2 + 1.5; wx < w / 2 - 1; wx += 3) {
        box(
          1.5, 1.8, 0.12,
          windowMaterial,
          x + wx, floor, z - d / 2 - 0.08
        );
      }
    }

    addCollider(x, z, w / 2 + 0.8, d / 2 + 0.8);
  }
}

// 3D-АВТОМОБИЛИ

function createCar(model = "priora", color = 0x080808) {
  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.72,
    roughness: 0.24
  });

  const darkGlass = mats.glass;
  const chrome = mats.chrome;

  // Основной кузов
  box(2.05, 0.55, 4.55, paint, 0, 0.78, 0, car);

  // Капот
  box(1.95, 0.18, 1.25, paint, 0, 1.12, 1.55, car);

  // Багажник
  box(1.9, 0.18, 0.9, paint, 0, 1.12, -1.75, car);

  // Крыша и салон
  box(1.7, 0.72, 2.15, darkGlass, 0, 1.52, -0.05, car);
  box(1.78, 0.12, 2.2, paint, 0, 1.92, -0.05, car);

  // Стойки
  for (const x of [-0.82, 0.82]) {
    box(0.09, 0.75, 0.12, paint, x, 1.52, 0.95, car);
    box(0.09, 0.75, 0.12, paint, x, 1.52, -1.05, car);
  }

  // Передняя решётка
  if (model === "bmw") {
    box(0.42, 0.35, 0.09, chrome, -0.25, 0.82, 2.31, car);
    box(0.42, 0.35, 0.09, chrome, 0.25, 0.82, 2.31, car);
  } else {
    box(0.9, 0.24, 0.09, chrome, 0, 0.82, 2.31, car);
  }

  // Передний и задний бамперы
  box(1.95, 0.18, 0.15, chrome, 0, 0.55, 2.32, car);
  box(1.95, 0.18, 0.15, chrome, 0, 0.55, -2.32, car);

  // Фары и задние фонари
  for (const x of [-0.7, 0.7]) {
    box(0.48, 0.2, 0.08, mats.light, x, 0.96, 2.3, car);
    box(0.42, 0.2, 0.08, mats.redLight, x, 0.96, -2.3, car);
  }

  // Зеркала
  for (const x of [-1.12, 1.12]) {
    box(0.28, 0.18, 0.35, paint, x, 1.45, 0.65, car);
  }

  // Дверные ручки
  for (const x of [-1.04, 1.04]) {
    for (const z of [-0.65, 0.5]) {
      box(0.04, 0.07, 0.25, chrome, x, 1.05, z, car);
    }
  }

  // Колёса и диски
  const wheels = [];

  for (const x of [-1.08, 1.08]) {
    for (const z of [-1.45, 1.45]) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(x, 0.48, z);

      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.27, 24),
        mats.rubber
      );
      tire.rotation.z = Math.PI / 2;
      wheelGroup.add(tire);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.29, 20),
        chrome
      );
      rim.rotation.z = Math.PI / 2;
      wheelGroup.add(rim);

      car.add(wheelGroup);
      wheels.push(wheelGroup);
    }
  }

  // Эмблема BMW
  if (model === "bmw") {
    const emblem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.035, 24),
      chrome
    );
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 1.0, 2.37);
    car.add(emblem);
  }

  // Звезда Mercedes
  if (model === "mercedes") {
    const star = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.35, 3),
      chrome
    );
    star.position.set(0, 1.12, 2.4);
    star.rotation.x = Math.PI / 2;
    car.add(star);
  }

  // Приора — чёрная с хромированной решёткой
  if (model === "priora") {
    box(0.55, 0.07, 0.06, chrome, 0, 0.72, 2.38, car);
  }

  car.userData.wheels = wheels;
  car.userData.model = model;
  car.userData.damage = 0;

  scene.add(car);
  return car;
}

// ОСНОВНАЯ МАШИНА

let selectedCar = "priora";
let activeCar = createCar("priora", 0x080808);
activeCar.position.set(0, 0, 0);

const carColors = {
  priora: 0x080808,
  bmw: 0x20252d,
  mercedes: 0xc5c5c5
};

// ВЫБОР МАШИНЫ В МЕНЮ

document.querySelectorAll("[data-car]").forEach(button => {
  button.addEventListener("click", () => {
    selectedCar = button.dataset.car || "priora";
  });
});

// ДРУГИЕ АВТОМОБИЛИ НА ДОРОГЕ

const trafficModels = ["priora", "bmw", "mercedes"];

for (let i = 0; i < 7; i++) {
  const model = trafficModels[i % trafficModels.length];
  const car = createCar(model, [
    0xeeeeee, 0x174b9b, 0x9c2020,
    0x222222, 0x777777
  ][i % 5]);

  car.position.set(i % 2 ? 5 : -5, 0, -35 - i * 24);

  traffic.push({
    mesh: car,
    speed: 5 + Math.random() * 5
  });
}

// ПЕРСОНАЖ

const person = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({ color: 0xc58d68 });
const clothes = new THREE.MeshStandardMaterial({ color: 0x263d80 });

const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.28, 0.35, 1.1, 12),
  clothes
);
body.position.y = 1.05;
person.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.25, 16, 16),
  skin
);
head.position.y = 1.8;
person.add(head);

person.position.set(11, 0, 5);
scene.add(person);

const personCollider = { x: 11, z: 5, radius: 0.8 };

// СТОЛКНОВЕНИЯ

function getCollision(x, z) {
  const radius = 1.55;

  for (const c of colliders) {
    if (
      Math.abs(x - c.x) < c.halfX + radius &&
      Math.abs(z - c.z) < c.halfZ + radius
    ) {
      return "building";
    }
  }

  for (const t of traffic) {
    const dx = x - t.mesh.position.x;
    const dz = z - t.mesh.position.z;

    if (Math.hypot(dx, dz) < 3.5) {
      return t;
    }
  }

  const dx = x - personCollider.x;
  const dz = z - personCollider.z;

  if (Math.hypot(dx, dz) < radius + personCollider.radius) {
    return "person";
  }

  return null;
}

// УПРАВЛЕНИЕ

const keys = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

let speed = 0;
let heading = 0;
let money = 10000;
let distance = 0;
let started = false;
let cameraFar = false;
let lightsOn = true;

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
  });

  el.addEventListener("pointerup", () => keys[key] = false);
  el.addEventListener("pointercancel", () => keys[key] = false);
  el.addEventListener("pointerleave", () => keys[key] = false);
}

bindButton("gasBtn", "gas");
bindButton("brakeBtn", "brake");
bindButton("leftBtn", "left");
bindButton("rightBtn", "right");

window.addEventListener("pointerup", () => {
  keys.gas = false;
  keys.brake = false;
  keys.left = false;
  keys.right = false;
});

window.addEventListener("keydown", e => {
  if (e.key === "ArrowUp" || e.key === "w") keys.gas = true;
  if (e.key === "ArrowDown" || e.key === "s") keys.brake = true;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
});

window.addEventListener("keyup", e => {
  if (e.key === "ArrowUp" || e.key === "w") keys.gas = false;
  if (e.key === "ArrowDown" || e.key === "s") keys.brake = false;
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
});

// СТАРТ ИГРЫ

const playBtn = document.getElementById("playBtn");

if (playBtn) {
  playBtn.addEventListener("click", () => {
    if (activeCar) scene.remove(activeCar);

    activeCar = createCar(
      selectedCar,
      carColors[selectedCar] || 0x080808
    );

    activeCar.position.set(0, 0, 0);
    speed = 0;
    heading = 0;
    started = true;

    const screen = document.getElementById("startScreen");
    if (screen) screen.style.display = "none";
  });
}

// КАМЕРА И ФАРЫ

const cameraBtn = document.getElementById("cameraBtn");
if (cameraBtn) {
  cameraBtn.addEventListener("click", () => {
    cameraFar = !cameraFar;
  });
}

const lightsBtn = document.getElementById("lightsBtn");
if (lightsBtn) {
  lightsBtn.addEventListener("click", () => {
    lightsOn = !lightsOn;
    sun.intensity = lightsOn ? 3 : 1.1;
  });
}

// ИНТЕРФЕЙС

function updateHUD() {
  const speedEl = document.getElementById("speed");
  if (speedEl) {
    speedEl.textContent = Math.round(Math.abs(speed) * 3.6);
  }

  const moneyEl = document.getElementById("menuMoney");
  if (moneyEl) {
    moneyEl.textContent = "$" + money;
  }
}

// РАЗМЕР ЭКРАНА

function resize() {
  const w = mount.clientWidth || innerWidth;
  const h = mount.clientHeight || innerHeight;

  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

window.addEventListener("resize", resize);
resize();

// ИГРОВОЙ ЦИКЛ

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (started) {
    if (keys.gas) {
      speed = Math.min(speed + 12 * dt, 32);
    } else if (keys.brake) {
      speed = Math.max(speed - 22 * dt, -10);
    } else {
      speed *= 0.985;
    }

    if (keys.left) {
      heading += 1.5 * dt * (speed >= 0 ? 1 : -1);
    }

    if (keys.right) {
      heading -= 1.5 * dt * (speed >= 0 ? 1 : -1);
    }

    const forward = new THREE.Vector3(
      Math.sin(heading), 0, Math.cos(heading)
    );

    const nextX = activeCar.position.x + forward.x * speed * dt;
    const nextZ = activeCar.position.z + forward.z * speed * dt;

    const collision = getCollision(nextX, nextZ);

    if (!collision) {
      activeCar.position.x = nextX;
      activeCar.position.z = nextZ;
      activeCar.rotation.y = heading;

      distance += Math.abs(speed * dt);

      if (distance >= 100) {
        money += 10;
        distance = 0;
      }
    } else {
      speed = 0;

      // При ударе о другую машину она слегка отталкивается
      if (typeof collision === "object") {
        collision.speed = -2;
      }
    }

    // Движение городского транспорта
    for (const t of traffic) {
      t.mesh.position.z += t.speed * dt;

      if (t.mesh.position.z > activeCar.position.z + 60) {
        t.mesh.position.z = activeCar.position.z - 180;
      }

      if (t.speed < 0) {
        t.speed = Math.min(t.speed + 5 * dt, 5);
      }
    }

    // Вращение колёс
    for (const wheel of activeCar.userData.wheels) {
      wheel.rotation.x += speed * dt * 1.8;
    }

    // Камера
    const follow = cameraFar ? 15 : 10;

    camera.position.set(
      activeCar.position.x - Math.sin(heading) * follow,
      cameraFar ? 9 : 6,
      activeCar.position.z - Math.cos(heading) * follow
    );

    camera.lookAt(
      activeCar.position.x,
      1,
      activeCar.position.z + 2
    );

    updateHUD();
  } else {
    camera.position.set(0, 9, -15);
    camera.lookAt(0, 0, 0);
  }

  renderer.render(scene, camera);
}

animate();
