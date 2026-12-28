
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ========================================
// DRIVE CITY ONLINE — MOBILE GAME
// ========================================

const mount = document.querySelector("#game");

if (!mount) {
  throw new Error('Не найден элемент #game в index.html');
}

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 130, 480);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 700
);

camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

mount.appendChild(renderer.domElement);

// LIGHTING
scene.add(new THREE.HemisphereLight(0xe3f2ff, 0x526044, 2));

const sun = new THREE.DirectionalLight(0xfff1d6, 3);
sun.position.set(-70, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
scene.add(sun);

// MATERIALS
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x65745b,
  roughness: 1
});

const roadMat = new THREE.MeshStandardMaterial({
  color: 0x292f35,
  roughness: 0.95
});

const sidewalkMat = new THREE.MeshStandardMaterial({
  color: 0x999b98,
  roughness: 1
});

const lineMat = new THREE.MeshStandardMaterial({
  color: 0xf4e6b5
});

const buildingMats = [
  0xb8b5ae, 0x858f99, 0xc3b9a5,
  0x697c89, 0xd0d0c8, 0xa4a9a2
].map(color => new THREE.MeshStandardMaterial({
  color,
  roughness: 0.85
}));

function cube(w, h, d, mat, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    mat
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ========================================
// CITY
// ========================================

cube(500, 1, 500, groundMat, 0, -0.6, 0);

// ROADS AND SIDEWALKS
for (let i = -3; i <= 3; i++) {
  const roadPosition = i * 55;

  cube(13, 0.08, 500, roadMat, roadPosition, 0, 0);
  cube(500, 0.08, 13, roadMat, 0, 0.02, roadPosition);

  cube(17, 0.15, 500, sidewalkMat, roadPosition - 15, -0.02, 0);
  cube(17, 0.15, 500, sidewalkMat, roadPosition + 15, -0.02, 0);
  cube(500, 0.15, 17, sidewalkMat, 0, -0.02, roadPosition - 15);
  cube(500, 0.15, 17, sidewalkMat, 0, -0.02, roadPosition + 15);

  for (let j = -20; j <= 20; j++) {
    if (j % 2 === 0) {
      cube(0.18, 0.025, 4, lineMat,
        roadPosition, 0.07, j * 12);

      cube(4, 0.025, 0.18, lineMat,
        j * 12, 0.07, roadPosition);
    }
  }
}

// BUILDINGS
let seed = 12345;

function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

const glassMat = new THREE.MeshStandardMaterial({
  color: 0x79aabb,
  metalness: 0.35,
  roughness: 0.25
});

const doorMat = new THREE.MeshStandardMaterial({
  color: 0x394b59,
  metalness: 0.2,
  roughness: 0.4
});

for (let x = -3; x <= 3; x++) {
  for (let z = -3; z <= 3; z++) {
    for (const sideX of [-1, 1]) {
      for (const sideZ of [-1, 1]) {
        const bx = x * 55 + sideX * (18 + random() * 4);
        const bz = z * 55 + sideZ * (18 + random() * 4);

        const w = 9 + random() * 4;
        const d = 9 + random() * 4;
        const h = 12 + random() * 35;

        const mat = buildingMats[
          Math.floor(random() * buildingMats.length)
        ];

        cube(w, h, d, mat, bx, h / 2, bz);

        // ROOF
        cube(w + 0.4, 0.3, d + 0.4,
          doorMat, bx, h + 0.15, bz);

        // WINDOWS
        for (let yy = 3; yy < h - 2; yy += 4) {
          for (let xx = -w / 2 + 2; xx < w / 2 - 1; xx += 3) {
            cube(1.3, 1.5, 0.1,
              glassMat, bx + xx, yy, bz + d / 2 + 0.06);

            cube(1.3, 1.5, 0.1,
              glassMat, bx + xx, yy, bz - d / 2 - 0.06);
          }
        }

        // ENTRANCE
        cube(1.7, 2.5, 0.15,
          doorMat, bx, 1.25, bz + d / 2 + 0.12);
      }
    }
  }
}

// ========================================
// PLAYER CAR
// ========================================

const car = new THREE.Group();
scene.add(car);

const bodyMat = new THREE.MeshPhysicalMaterial({
  color: 0x075bd5,
  metalness: 0.8,
  roughness: 0.2,
  clearcoat: 1,
  clearcoatRoughness: 0.08
});

const darkMat = new THREE.MeshStandardMaterial({
  color: 0x10151b,
  roughness: 0.4
});

const windowMat = new THREE.MeshPhysicalMaterial({
  color: 0x142b3d,
  metalness: 0.4,
  roughness: 0.12,
  clearcoat: 1
});

const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xc4cbd2,
  metalness: 0.9,
  roughness: 0.2
});

const headMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xddeeff,
  emissiveIntensity: 2
});

const tailMat = new THREE.MeshStandardMaterial({
  color: 0xff1616,
  emissive: 0xff0000,
  emissiveIntensity: 1.5
});

// BODY
cube(2.15, 0.65, 4.6, bodyMat, 0, 0.85, 0, car);
cube(2.05, 0.18, 1.15, bodyMat, 0, 1.1, -1.65, car);
cube(1.95, 0.16, 1.0, bodyMat, 0, 1.1, 1.65, car);

// ROOF AND CABIN
cube(1.85, 0.75, 2.25, bodyMat, 0, 1.48, -0.25, car);

cube(1.68, 0.55, 1.95,
  windowMat, 0, 1.53, -0.25, car);

// FRONT AND REAR GLASS
cube(1.7, 0.55, 0.1,
  windowMat, 0, 1.52, -1.38, car);

cube(1.7, 0.5, 0.1,
  windowMat, 0, 1.52, 0.88, car);

// BUMPERS
cube(2.1, 0.25, 0.18,
  darkMat, 0, 0.55, -2.32, car);

cube(2.1, 0.25, 0.18,
  darkMat, 0, 0.55, 2.32, car);

// LIGHTS
for (const x of [-0.76, 0.76]) {
  cube(0.48, 0.2, 0.08,
    headMat, x, 0.98, -2.34, car);

  cube(0.42, 0.18, 0.08,
    tailMat, x, 1, 2.34, car);

  cube(0.12, 0.16, 0.08,
    chromeMat, x, 1.05, -2.36, car);
}

// MIRRORS
for (const x of [-1.15, 1.15]) {
  cube(0.3, 0.18, 0.3,
    darkMat, x, 1.45, -0.9, car);
}

// WHEELS
const wheels = [];
const tireMat = new THREE.MeshStandardMaterial({
  color: 0x101114,
  roughness: 0.9
});

for (const x of [-1.08, 1.08]) {
  for (const z of [-1.48, 1.48]) {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.48, z);
    car.add(wheel);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.3, 32),
      tireMat
    );

    tire.rotation.z = Math.PI / 2;
    wheel.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.32, 24),
      chromeMat
    );

    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);

    wheels.push(wheel);
  }
}

car.position.set(0, 0, 0);

// ========================================
// MONEY AND GAME HUD
// ========================================

let money = 10000;
let totalDistance = 0;
let rewardDistance = 0;

const hud = document.createElement("div");

hud.innerHTML = `
  <div id="dc-money">💰 10 000 $</div>
  <div id="dc-distance">📍 0.00 km</div>
  <div id="dc-reward">100 $ за каждый км</div>
  <button id="dc-exit">Выйти из машины</button>
`;

hud.style.cssText = `
  position:fixed;
  inset:0;
  z-index:20;
  pointer-events:none;
  font-family:Arial,sans-serif;
`;

document.body.appendChild(hud);

const hudStyle = document.createElement("style");

hudStyle.textContent = `
  #dc-money,#dc-distance,#dc-reward {
    position:absolute;
    left:12px;
    color:white;
    background:rgba(0,0,0,.72);
    padding:10px 13px;
    border-radius:12px;
    font-weight:bold;
    font-size:15px;
    pointer-events:none;
  }

  #dc-money { top:12px; color:#ffe477; }
  #dc-distance { top:57px; }
  #dc-reward { top:101px; font-size:12px; }

  #dc-exit {
    position:absolute;
    bottom:125px;
    right:15px;
    border:0;
    border-radius:12px;
    padding:13px 17px;
    background:#1769d2;
    color:white;
    font-weight:bold;
    font-size:14px;
    pointer-events:auto;
  }
`;

document.head.appendChild(hudStyle);

function updateMoney() {
  document.getElementById("dc-money").textContent =
    "💰 " + money.toLocaleString("ru-RU") + " $";

  document.getElementById("dc-distance").textContent =
    "📍 " + (totalDistance / 1000).toFixed(2) + " km";
}

// ========================================
// CONTROLS
// ========================================

let speed = 0;
let steering = 0;
let heading = 0;

let acceleration = false;
let braking = false;
let left = false;
let right = false;

let cameraMode = 0;
let started = false;
let onFoot = false;

const $ = id => document.getElementById(id);

function hold(id, down, up) {
  const el = $(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    down();
  });

  ["pointerup", "pointercancel", "pointerleave"].forEach(event => {
    el.addEventListener(event, up);
  });
}

hold("gasBtn",
  () => acceleration = true,
  () => acceleration = false
);

hold("brakeBtn",
  () => braking = true,
  () => braking = false
);

hold("leftBtn",
  () => left = true,
  () => left = false
);

hold("rightBtn",
  () => right = true,
  () => right = false
);

// START
$("playBtn")?.addEventListener("click", () => {
  started = true;
  if ($("startScreen")) {
    $("startScreen").style.display = "none";
  }
  showToast("Добро пожаловать в город!");
});

// CAMERA
$("cameraBtn")?.addEventListener("click", () => {
  cameraMode = (cameraMode + 1) % 3;

  showToast([
    "Камера сзади",
    "Ближняя камера",
    "Высокая камера"
  ][cameraMode]);
});

// LIGHTS
let lightsOn = true;

$("lightsBtn")?.addEventListener("click", () => {
  lightsOn = !lightsOn;
  headMat.emissiveIntensity = lightsOn ? 2 : 0;
  showToast(lightsOn ? "Фары включены" : "Фары выключены");
});

// TOAST
function showToast(message) {
  let el = $("toast");

  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }

  el.textContent = message;
  el.style.cssText = `
    position:fixed;
    top:155px;
    left:50%;
    transform:translateX(-50%);
    z-index:30;
    background:rgba(0,0,0,.8);
    color:white;
    padding:12px 18px;
    border-radius:12px;
    opacity:1;
    transition:opacity .3s;
    pointer-events:none;
  `;

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    el.style.opacity = 0;
  }, 1800);
}

// ========================================
// EXIT AND ENTER CAR
// ========================================

const player = new THREE.Group();
scene.add(player);

const playerBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.25, 0.3, 1, 12),
  new THREE.MeshStandardMaterial({ color: 0x2878d0 })
);

playerBody.position.y = 0.85;
player.add(playerBody);

const playerHead = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0xd6a078 })
);

playerHead.position.y = 1.5;
player.add(playerHead);

player.visible = false;

function toggleCar() {
  if (!onFoot) {
    onFoot = true;

    player.position.copy(car.position);
    player.rotation.y = heading;

    car.visible = true;
    player.visible = true;

    showToast("Ты вышел из машины");
    $("dc-exit").textContent = "Сесть в машину";
  } else {
    if (player.position.distanceTo(car.position) > 8) {
      showToast("Подойди ближе к машине");
      return;
    }

    onFoot = false;
    player.visible = false;
    car.visible = true;

    showToast("Ты сел в машину");
    $("dc-exit").textContent = "Выйти из машины";
  }
}

$("dc-exit").addEventListener("click", toggleCar);

// ========================================
// CITY TRAFFIC
// ========================================

const trafficCars = [];

const trafficColors = [
  0xe53935, 0xf2f2f2, 0x202830,
  0xf5b82e, 0x2878d0, 0x43a047
];

function createTrafficCar(axis, lane, direction, position, color) {
  const group = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.45,
    roughness: 0.3
  });

  const windows = new THREE.MeshStandardMaterial({
    color: 0x263b4a,
    metalness: 0.2,
    roughness: 0.2
  });

  cube(1.75, 0.65, 3.4, paint, 0, 0.75, 0, group);
  cube(1.45, 0.65, 1.65, windows, 0, 1.35, -0.15, group);

  for (const x of [-0.9, 0.9]) {
    for (const z of [-1.05, 1.05]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.2, 16),
        tireMat
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.4, z);
      group.add(wheel);
    }
  }

  if (axis === "x") {
    group.rotation.y =
      direction > 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  if (axis === "z") {
    group.position.set(lane, 0, position);
  } else {
    group.position.set(position, 0, lane);
  }

  scene.add(group);

  trafficCars.push({
    group,
    axis,
    lane,
    direction,
    speed: 7 + Math.random() * 5
  });
}

for (let i = 0; i < 5; i++) {
  const lane = i % 2 === 0 ? -2.7 : 2.7;
  const direction = i % 2 === 0 ? 1 : -1;
  const axis = i < 3 ? "z" : "x";
  const position = -180 + i * 75;

  createTrafficCar(
    axis,
    lane,
    direction,
    position,
    trafficColors[i % trafficColors.length]
  );
}

// ========================================
// TRAFFIC LIGHTS
// ========================================

const trafficLight = new THREE.Group();
scene.add(trafficLight);

const poleMat = new THREE.MeshStandardMaterial({
  color: 0x333333
});

const redMat = new THREE.MeshStandardMaterial({
  color: 0xff0000,
  emissive: 0x550000
});

const greenMat = new THREE.MeshStandardMaterial({
  color: 0x00ff44,
  emissive: 0x005500
});

const blackMat = new THREE.MeshStandardMaterial({
  color: 0x111111
});

function addTrafficLight(x, z) {
  cube(0.15, 4, 0.15, poleMat, x, 2, z, trafficLight);
  cube(0.7, 1.5, 0.45, blackMat, x, 4.5, z, trafficLight);

  const red = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 16),
    redMat
  );

  red.position.set(x, 4.9, z + 0.24);
  trafficLight.add(red);

  const green = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 16),
    greenMat
  );

  green.position.set(x, 4.2, z + 0.24);
  trafficLight.add(green);

  return { red, green };
}

const lights = [
  addTrafficLight(-5, -12),
  addTrafficLight(5, 12)
];

let lightGreen = true;
let lightTimer = 0;

function updateCityLife(dt) {
  lightTimer += dt;

  if (lightTimer > 8) {
    lightTimer = 0;
    lightGreen = !lightGreen;
  }

  for (const light of lights) {
    light.red.visible = !lightGreen;
    light.green.visible = lightGreen;
  }
}

// ========================================
// ANIMATION
// ========================================

const clock = new THREE.Clock();
const cameraTarget = new THREE.Vector3();
const previousPosition = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  updateCityLife(dt);

  // TRAFFIC
  for (const item of trafficCars) {
    const p = item.group.position;

    if (item.axis === "z") {
      p.z += item.direction * item.speed * dt;

      if (p.z > 240) p.z = -240;
      if (p.z < -240) p.z = 240;
    } else {
      p.x += item.direction * item.speed * dt;

      if (p.x > 240) p.x = -240;
      if (p.x < -240) p.x = 240;
    }
  }

  if (started) {
    const active = onFoot ? player : car;

    previousPosition.copy(active.position);

    if (acceleration) speed += (onFoot ? 8 : 17) * dt;
    else speed -= 5 * dt;

    if (braking) speed -= 27 * dt;

    speed = THREE.MathUtils.clamp(
      speed,
      onFoot ? -5 : -12,
      onFoot ? 12 : 100
    );

    const steerInput =
      (right ? 1 : 0) - (left ? 1 : 0);

    steering = THREE.MathUtils.damp(
      steering, steerInput, 7, dt
    );

    heading -= steering * speed * (onFoot ? 0.012 : 0.0022);

    active.rotation.y = heading;

    active.position.x -= Math.sin(heading) * speed * dt * 0.12;
    active.position.z -= Math.cos(heading) * speed * dt * 0.12;

    if (!onFoot) {
      wheels.forEach((wheel, i) => {
        wheel.rotation.x -= speed * dt * 0.08;

        if (i < 2) {
          wheel.rotation.y = steering * 0.35;
        }
      });
    }

    const moved = active.position.distanceTo(previousPosition);

    totalDistance += moved;
    rewardDistance += moved;

    // $100 FOR EACH KILOMETER
    while (rewardDistance >= 1000) {
      rewardDistance -= 1000;
      money += 100;

      updateMoney();
      showToast("+100 $ за километр!");
    }

    if ($("speed")) {
      $("speed").textContent = Math.round(Math.abs(speed));
    }

    if ($("speedFill")) {
      $("speedFill").style.width =
        Math.min(Math.abs(speed), 100) + "%";
    }

    if ($("gear")) {
      $("gear").textContent =
        onFoot ? "P" :
        speed > 1 ? "D" :
        speed < -1 ? "R" : "N";
    }

    updateMoney();
  }

  const active = onFoot ? player : car;

  const distance = cameraMode === 1 ? 5 :
                   cameraMode === 2 ? 15 : 9;

  const height = cameraMode === 2 ? 10 :
                 cameraMode === 1 ? 2.8 : 5;

  const desired = new THREE.Vector3(
    active.position.x + Math.sin(heading) * distance,
    active.position.y + height,
    active.position.z + Math.cos(heading) * distance
  );

  camera.position.lerp(
    desired,
    1 - Math.exp(-4 * dt)
  );

  cameraTarget.set(
    active.position.x,
    active.position.y + 1,
    active.position.z
  );

  camera.lookAt(cameraTarget);

  renderer.render(scene, camera);
}

updateMoney();
animate();

// ========================================
// RESIZE
// ========================================

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.2));
});

// DEMO NETWORK STATUS
if ($("netText")) {
  $("netText").textContent = "ДЕМО · БЕЗ СЕРВЕРА";
}

if ($("netDot")) {
  $("netDot").style.background = "#e5ad4a";
}

if ($("playerCount")) {
  $("playerCount").textContent = "1 PLAYER";
}
