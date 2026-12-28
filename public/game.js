
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const mount = document.getElementById("game");
if (!mount) throw new Error("Не найден элемент #game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 330);

const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x526070, 2));
const sun = new THREE.DirectionalLight(0xfff0d8, 3);
sun.position.set(-60, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const roadMat = new THREE.MeshStandardMaterial({ color: 0x30343a });
const grassMat = new THREE.MeshStandardMaterial({ color: 0x55764c });
const buildingMat = new THREE.MeshStandardMaterial({ color: 0xb5b5b0 });
const windowMat = new THREE.MeshStandardMaterial({
  color: 0x527b91, metalness: 0.3, roughness: 0.25
});

const colliders = [];
const traffic = [];
const clock = new THREE.Clock();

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

function addCollider(x, z, halfX, halfZ, type = "building") {
  colliders.push({ x, z, halfX, halfZ, type });
}

box(500, 0.2, 500, grassMat, 0, -0.2, 0);
box(18, 0.12, 500, roadMat, 0, 0, 0);

for (let z = -240; z < 250; z += 12) {
  box(0.22, 0.03, 5, new THREE.MeshStandardMaterial({color: 0xffffff}), 0, 0.08, z);
}

// Дома и здания с физическими границами
for (let z = -210; z <= 210; z += 24) {
  for (const side of [-1, 1]) {
    const w = 12 + Math.random() * 7;
    const d = 14 + Math.random() * 8;
    const h = 12 + Math.random() * 35;
    const x = side * (18 + w / 2 + Math.random() * 9);

    const building = box(w, h, d, buildingMat, x, h / 2, z);
    building.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(0.08, 0.08, 0.55 + Math.random() * 0.2)
    });

    for (let floor = 2; floor < h - 2; floor += 4) {
      for (let wx = -w / 2 + 1.5; wx < w / 2 - 1; wx += 3) {
        box(1.5, 1.8, 0.12, windowMat, x + wx, floor, z - d / 2 - 0.08);
      }
    }

    addCollider(x, z, w / 2 + 0.8, d / 2 + 0.8);
  }
}

// Автомобиль
function createCar(color = 0x202020, isPlayer = false) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.65, roughness: 0.3
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x172b38, metalness: 0.4, roughness: 0.18
  });

  box(2.05, 0.65, 4.5, paint, 0, 0.8, 0, car);
  box(1.7, 0.75, 2.1, glass, 0, 1.48, -0.15, car);
  box(1.95, 0.12, 1.1, paint, 0, 1.1, 1.55, car);

  const wheelMat = new THREE.MeshStandardMaterial({color: 0x111111});
  for (const x of [-1.05, 1.05]) {
    for (const z of [-1.45, 1.45]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.25, 20),
        wheelMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.48, z);
      car.add(wheel);
    }
  }

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xfff2c0, emissive: 0x665522
  });
  box(0.55, 0.22, 0.08, headlight, -0.65, 0.9, 2.28, car);
  box(0.55, 0.22, 0.08, headlight, 0.65, 0.9, 2.28, car);

  car.position.y = 0;
  scene.add(car);
  return car;
}

let activeCar = createCar(0x202020, true);
activeCar.position.set(0, 0, 0);

// Другие машины — тоже имеют границы столкновения
for (let i = 0; i < 7; i++) {
  const car = createCar([0x222222, 0x174b9b, 0x9c2020, 0xeeeeee][i % 4]);
  car.position.set(i % 2 ? 5 : -5, 0, -35 - i * 24);
  traffic.push({ mesh: car, speed: 5 + Math.random() * 5 });
}

// Персонаж на тротуаре
const person = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({color: 0xc58d68});
const clothes = new THREE.MeshStandardMaterial({color: 0x263d80});
const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.28, 0.35, 1.1, 12), clothes
);
body.position.y = 1.05;
person.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.25, 16, 16), skin
);
head.position.y = 1.8;
person.add(head);
person.position.set(11, 0, 5);
scene.add(person);

const personCollider = { x: 11, z: 5, radius: 0.8 };

// Проверка столкновения с домами, машинами и персонажем
function blocked(x, z) {
  const carRadius = 1.55;

  for (const c of colliders) {
    if (
      Math.abs(x - c.x) < c.halfX + carRadius &&
      Math.abs(z - c.z) < c.halfZ + carRadius
    ) return true;
  }

  for (const t of traffic) {
    const dx = x - t.mesh.position.x;
    const dz = z - t.mesh.position.z;
    if (Math.hypot(dx, dz) < 3.3) return true;
  }

  const pdx = x - personCollider.x;
  const pdz = z - personCollider.z;
  if (Math.hypot(pdx, pdz) < carRadius + personCollider.radius) return true;

  return false;
}

// Управление
const keys = { gas: false, brake: false, left: false, right: false };
let speed = 0;
let heading = 0;
let money = 10000;
let distance = 0;

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
  });
  for (const event of ["pointerup", "pointercancel", "pointerleave"]) {
    el.addEventListener(event, () => keys[key] = false);
  }
}

bindButton("gasBtn", "gas");
bindButton("brakeBtn", "brake");
bindButton("leftBtn", "left");
bindButton("rightBtn", "right");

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

let started = false;
const playBtn = document.getElementById("playBtn");
if (playBtn) {
  playBtn.addEventListener("click", () => {
    started = true;
    const screen = document.getElementById("startScreen");
    if (screen) screen.style.display = "none";
  });
}

function updateHUD() {
  const speedEl = document.getElementById("speed");
  if (speedEl) speedEl.textContent = Math.round(Math.abs(speed) * 3.6);
  const moneyEl = document.getElementById("menuMoney");
  if (moneyEl) moneyEl.textContent = "$" + money;
}

function resize() {
  const w = mount.clientWidth || innerWidth;
  const h = mount.clientHeight || innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener("resize", resize);
resize();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);

  if (started) {
    if (keys.gas) speed = Math.min(speed + 12 * dt, 32);
    else if (keys.brake) speed = Math.max(speed - 22 * dt, -10);
    else speed *= 0.985;

    if (keys.left) heading += 1.5 * dt * (speed >= 0 ? 1 : -1);
    if (keys.right) heading -= 1.5 * dt * (speed >= 0 ? 1 : -1);

    const forward = new THREE.Vector3(
      Math.sin(heading), 0, Math.cos(heading)
    );

    const nextX = activeCar.position.x + forward.x * speed * dt;
    const nextZ = activeCar.position.z + forward.z * speed * dt;

    if (!blocked(nextX, nextZ)) {
      activeCar.position.x = nextX;
      activeCar.position.z = nextZ;
      activeCar.rotation.y = heading;
      distance += Math.abs(speed * dt);
      if (distance > 100) {
        money += 10;
        distance = 0;
      }
    } else {
      speed = 0;
    }

    for (const t of traffic) {
      t.mesh.position.z += t.speed * dt;
      if (t.mesh.position.z > activeCar.position.z + 60) {
        t.mesh.position.z = activeCar.position.z - 180;
      }
    }

    camera.position.set(
      activeCar.position.x - Math.sin(heading) * 10,
      6,
      activeCar.position.z - Math.cos(heading) * 10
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
