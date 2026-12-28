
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

const clock = new THREE.Clock();
const colliders = [];
const traffic = [];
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
box(500, 0.2, 500, grassMat, 0, -0.2, 0);
box(18, 0.12, 500, roadMat, 0, 0, 0);

const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
for (let z = -240; z < 250; z += 12) {
  box(0.22, 0.03, 5, lineMat, 0, 0.08, z);
}

for (let z = -210; z <= 210; z += 24) {
  for (const side of [-1, 1]) {
    const w = 12 + Math.random() * 7;
    const d = 14 + Math.random() * 8;
    const h = 12 + Math.random() * 35;
    const x = side * (18 + w / 2 + Math.random() * 9);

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

// ПРОЦЕДУРНАЯ МАШИНА ДЛЯ ДРУГИХ АВТОМОБИЛЕЙ
function createCar(color = 0x202020) {
  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.65, roughness: 0.3
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x172b38, metalness: 0.4, roughness: 0.18
  });

  box(2.05, 0.65, 4.5, paint, 0, 0.8, 0, car);
  box(1.7, 0.75, 2.1, glass, 0, 1.48, -0.15, car);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xaaaaaa, metalness: 0.8, roughness: 0.25
  });

  for (const x of [-1.05, 1.05]) {
    for (const z of [-1.45, 1.45]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.25, 24),
        wheelMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.48, z);
      car.add(wheel);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.27, 20),
        rimMat
      );
      rim.rotation.z = Math.PI / 2;
      rim.position.set(x * 1.01, 0.48, z);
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

// ЗАГРУЗКА НАСТОЯЩЕЙ МОДЕЛИ PRIORА
function loadPriora() {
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

        activeCar.remove(placeholder);
        activeCar.add(model);

        console.log("3D Priora загружена:", urls[index]);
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

// ТРАФИК
for (let i = 0; i < 7; i++) {
  const car = createCar(
    [0x222222, 0x174b9b, 0x9c2020, 0xeeeeee][i % 4]
  );
  car.position.set(i % 2 ? 5 : -5, 0, -35 - i * 24);
  traffic.push({ mesh: car, speed: 5 + Math.random() * 5 });
}

// ПЕРСОНАЖ
const person = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({ color: 0xc58d68 });
const clothes = new THREE.MeshStandardMaterial({ color: 0x263d80 });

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

// ДЕНЬГИ И ГАРАЖ
let money = Number(localStorage.getItem("dco_money")) || 10000;
let distance = 0;
let selectedCar = "priora";
let started = false;

const prices = {
  priora: 0,
  bmw: 25000,
  mercedes: 35000
};

let owned = JSON.parse(localStorage.getItem("dco_owned") || '["priora"]');

function saveProgress() {
  localStorage.setItem("dco_money", String(money));
  localStorage.setItem("dco_owned", JSON.stringify(owned));
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = "block";
  setTimeout(() => toast.style.display = "none", 2500);
}

// ДОБАВЛЯЕМ ВЫБОР МАШИН В МЕНЮ
const startCard = document.querySelector(".start-card");

if (startCard) {
  const garage = document.createElement("div");
  garage.style.cssText =
    "display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin:12px 0;color:white";

  garage.innerHTML = `
    <button data-car="priora">🖤 PRIORA · FREE</button>
    <button data-car="bmw">BMW · $25 000</button>
    <button data-car="mercedes">MERCEDES · $35 000</button>
  `;

  const play = document.getElementById("playBtn");
  startCard.insertBefore(garage, play);

  garage.querySelectorAll("button").forEach((button) => {
    button.style.cssText =
      "padding:10px;border-radius:9px;border:1px solid #777;background:#18242e;color:white;font-weight:bold";

    button.addEventListener("click", () => {
      const model = button.dataset.car;
      const price = prices[model];

      if (!owned.includes(model)) {
        if (money < price) {
          showToast("НЕ ХВАТАЕТ ДЕНЕГ!");
          return;
        }

        money -= price;
        owned.push(model);
        saveProgress();
      }

      selectedCar = model;
      garage.querySelectorAll("button").forEach((b) => {
        b.style.borderColor = "#777";
      });
      button.style.borderColor = "#39df91";
      updateHUD();
      showToast("ВЫБРАНА: " + model.toUpperCase());
    });
  });
}

// УПРАВЛЕНИЕ
const keys = {
  gas: false, brake: false, left: false, right: false
};

let speed = 0;
let heading = 0;

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown", (e) => {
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

// ЗАПУСК
const playBtn = document.getElementById("playBtn");

if (playBtn) {
  playBtn.addEventListener("click", () => {
    started = true;
    document.getElementById("startScreen").style.display = "none";

    if (selectedCar === "priora") {
      loadPriora();
    } else {
      activeCar.remove(placeholder);
      activeCar.add(placeholder);
      showToast("МАШИНА ВЫБРАНА");
    }
  });
}

// ИНТЕРФЕЙС
function updateHUD() {
  const speedEl = document.getElementById("speed");
  if (speedEl) speedEl.textContent = Math.round(Math.abs(speed) * 3.6);

  const moneyEl = document.getElementById("menuMoney");
  if (moneyEl) moneyEl.textContent = "$" + money;

  let balance = document.getElementById("gameBalance");
  if (!balance) {
    balance = document.createElement("div");
    balance.id = "gameBalance";
    balance.style.cssText =
      "position:fixed;top:65px;right:15px;z-index:20;color:white;background:#101820cc;padding:9px 13px;border-radius:10px;font-weight:bold";
    document.body.appendChild(balance);
  }
  balance.textContent = "💰 $" + money;
}

// КАМЕРА И ФАРЫ
let cameraMode = 0;

const cameraBtn = document.getElementById("cameraBtn");
if (cameraBtn) {
  cameraBtn.addEventListener("click", () => {
    cameraMode = (cameraMode + 1) % 2;
  });
}

const lightsBtn = document.getElementById("lightsBtn");
if (lightsBtn) {
  lightsBtn.addEventListener("click", () => {
    showToast("ФАРЫ");
  });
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

      // 100 долларов за каждый километр
      if (distance >= 1000) {
        const earned = Math.floor(distance / 1000) * 100;
        money += earned;
        distance %= 1000;
        saveProgress();
        showToast("ЗАРАБОТАНО: $" + earned);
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

    const cameraDistance = cameraMode === 0 ? 10 : 6;
    camera.position.set(
      activeCar.position.x - Math.sin(heading) * cameraDistance,
      cameraMode === 0 ? 6 : 3.5,
      activeCar.position.z - Math.cos(heading) * cameraDistance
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

updateHUD();
animate();
