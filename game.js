
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const mount = document.querySelector("#game");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b8d0);
scene.fog = new THREE.Fog(0x91b8d0, 100, 420);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

// LIGHTING
scene.add(new THREE.HemisphereLight(0xdceeff, 0x526044, 2));

const sun = new THREE.DirectionalLight(0xfff1d6, 3);
sun.position.set(-70, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

// MATERIALS
const groundMat = new THREE.MeshStandardMaterial({ color: 0x52634d, roughness: 1 });
const roadMat = new THREE.MeshStandardMaterial({ color: 0x292f35, roughness: 0.92 });
const lineMat = new THREE.MeshStandardMaterial({ color: 0xf4e6b5 });
const buildingMats = [
  0xb8b5ae, 0x858f99, 0xc3b9a5, 0x697c89, 0xd0d0c8
].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));

function cube(w, h, d, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// CITY GROUND
cube(500, 1, 500, groundMat, 0, -0.55, 0);

// ROADS
for (let i = -3; i <= 3; i++) {
  cube(13, 0.08, 500, roadMat, i * 55, 0, 0);
  cube(500, 0.08, 13, roadMat, 0, 0.02, i * 55);

  for (let j = -9; j <= 9; j++) {
    cube(0.18, 0.025, 4, lineMat, i * 55, 0.07, j * 12);
    cube(4, 0.025, 0.18, lineMat, j * 12, 0.07, i * 55);
  }
}

// BUILDINGS
let seed = 12345;
function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

for (let x = -3; x <= 3; x++) {
  for (let z = -3; z <= 3; z++) {
    for (let sideX of [-1, 1]) {
      for (let sideZ of [-1, 1]) {
        const bx = x * 55 + sideX * (12 + random() * 8);
        const bz = z * 55 + sideZ * (12 + random() * 8);
        const w = 12 + random() * 9;
        const d = 12 + random() * 9;
        const h = 10 + random() * 48;
        const mat = buildingMats[Math.floor(random() * buildingMats.length)];

        cube(w, h, d, mat, bx, h / 2, bz);

        // WINDOWS
        const glass = new THREE.MeshStandardMaterial({
          color: 0x8db9c9,
          metalness: 0.25,
          roughness: 0.25
        });

        for (let yy = 3; yy < h - 2; yy += 4) {
          for (let xx = -w / 2 + 2; xx < w / 2 - 1; xx += 3) {
            cube(1.3, 1.7, 0.12, glass, bx + xx, yy, bz + d / 2 + 0.08);
            cube(1.3, 1.7, 0.12, glass, bx + xx, yy, bz - d / 2 - 0.08);
          }
        }
      }
    }
  }
}

// CAR
const car = new THREE.Group();
scene.add(car);

const bodyMat = new THREE.MeshPhysicalMaterial({
  color: 0x1265d8,
  metalness: 0.72,
  roughness: 0.23,
  clearcoat: 1,
  clearcoatRoughness: 0.1
});

const darkMat = new THREE.MeshStandardMaterial({ color: 0x10151b, roughness: 0.4 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x182d3c,
  metalness: 0.25,
  roughness: 0.12,
  transmission: 0.08
});

cube(2.15, 0.65, 4.5, bodyMat, 0, 0.85, 0, car);
cube(1.8, 0.68, 2.15, bodyMat, 0, 1.42, -0.35, car);
cube(1.68, 0.54, 1.95, glassMat, 0, 1.48, -0.35, car);
cube(1.9, 0.13, 1.2, bodyMat, 0, 1.05, -1.45, car);

// FRONT AND REAR LIGHTS
const headMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xddeeff, emissiveIntensity: 2
});
const tailMat = new THREE.MeshStandardMaterial({
  color: 0xff1616, emissive: 0xff0000, emissiveIntensity: 1.5
});

for (const x of [-0.75, 0.75]) {
  cube(0.48, 0.2, 0.08, headMat, x, 0.98, -2.28, car);
  cube(0.42, 0.18, 0.08, tailMat, x, 1, 2.28, car);
}

// WHEELS
const wheels = [];
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.85 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9c4ce, metalness: 0.9, roughness: 0.25 });

for (const x of [-1.08, 1.08]) {
  for (const z of [-1.48, 1.48]) {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.48, z);
    car.add(wheel);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.47, 0.28, 24),
      wheelMat
    );
    tire.rotation.z = Math.PI / 2;
    wheel.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.3, 16),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    wheels.push(wheel);
  }
}

car.position.set(0, 0, 0);

// DRIVING
let speed = 0;
let steering = 0;
let heading = 0;
let acceleration = false;
let braking = false;
let left = false;
let right = false;
let cameraMode = 0;
let started = false;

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

hold("gasBtn", () => acceleration = true, () => acceleration = false);
hold("brakeBtn", () => braking = true, () => braking = false);
hold("leftBtn", () => left = true, () => left = false);
hold("rightBtn", () => right = true, () => right = false);

$("playBtn")?.addEventListener("click", () => {
  started = true;
  $("startScreen").style.display = "none";
  showToast("Добро пожаловать в город!");
});

$("cameraBtn")?.addEventListener("click", () => {
  cameraMode = (cameraMode + 1) % 3;
  showToast(["Камера сзади", "Ближняя камера", "Высокая камера"][cameraMode]);
});

let lightsOn = true;
$("lightsBtn")?.addEventListener("click", () => {
  lightsOn = !lightsOn;
  headMat.emissiveIntensity = lightsOn ? 2 : 0;
  showToast(lightsOn ? "Фары включены" : "Фары выключены");
});

function showToast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.style.opacity = 1;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.style.opacity = 0, 1800);
}

// NETWORK STATUS: DEMO MODE // CITY TRAFFIC
const trafficCars = [];
const trafficColors = [0xe53935, 0xf2f2f2, 0x202830, 0xf5b82e, 0x2878d0, 0x43a047];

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
        darkMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.4, z);
      group.add(wheel);
    }
  }

  if (axis === "x") group.rotation.y = direction > 0 ? Math.PI / 2 : -Math.PI / 2;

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
    speed: 7 + Math.random() * 6
  });
}

for (let i = 0; i < 12; i++) {
  const lane = i % 2 === 0 ? -2.7 : 2.7;
  const direction = i % 2 === 0 ? 1 : -1;
  const axis = i < 6 ? "z" : "x";
  const position = -210 + (i % 6) * 75;

  createTrafficCar(
    axis,
    lane,
    direction,
    position,
    trafficColors[i % trafficColors.length]
  );
}

let trafficLastTime = 0;

function trafficAnimation(time) {
  requestAnimationFrame(trafficAnimation);

  if (!trafficLastTime) trafficLastTime = time;
  const dt = Math.min((time - trafficLastTime) / 1000, 0.05);
  trafficLastTime = time;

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
}

requestAnimationFrame(trafficAnimation);
// END CITY TRAFFIC
if ($("netText")) $("netText").textContent = "ДЕМО · БЕЗ СЕРВЕРА";
if ($("netDot")) $("netDot").style.background = "#e5ad4a";
if ($("playerCount")) $("playerCount").textContent = "1 PLAYER";

// ANIMATION
const clock = new THREE.Clock();
const cameraTarget = new THREE.Vector3();

function animate() { // TRAFFIC LIGHTS AND PEDESTRIANS

const trafficLight = new THREE.Group();
scene.add(trafficLight);

const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
const redMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0x550000 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x00ff44, emissive: 0x005500 });
const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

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

const pedestrians = [];

function createPedestrian(x, z) {
  const person = new THREE.Group();

  const skin = new THREE.MeshStandardMaterial({ color: 0xd6a078 });
  const clothes = new THREE.MeshStandardMaterial({
    color: [0x2878d0, 0xe53935, 0x43a047][Math.floor(Math.random() * 3)]
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.9, 10),
    clothes
  );
  body.position.y = 1.05;
  person.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    skin
  );
  head.position.y = 1.7;
  person.add(head);

  person.position.set(x, 0, z);
  scene.add(person);

  pedestrians.push({
    person,
    startX: x,
    startZ: z,
    progress: Math.random() * 5,
    direction: Math.random() > 0.5 ? 1 : -1
  });
}

for (let i = 0; i < 8; i++) {
  createPedestrian(-5 + Math.random() * 10, -20 + i * 5);
}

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

  for (const p of pedestrians) {
    p.progress += dt * 1.2;

    p.person.position.x =
      p.startX + Math.sin(p.progress) * 2 * p.direction;

    p.person.position.z =
      p.startZ + Math.cos(p.progress) * 1.5;
  }
}

// END TRAFFIC LIGHTS AND PEDESTRIANS
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
updateCityLife(dt);
  if (started) {
    if (acceleration) speed += 17 * dt;
    else speed -= 5 * dt;

    if (braking) speed -= 27 * dt;
    speed = THREE.MathUtils.clamp(speed, -12, 100);

    const steerInput = (right ? 1 : 0) - (left ? 1 : 0);
    steering = THREE.MathUtils.damp(steering, steerInput, 7, dt);

    heading -= steering * speed * 0.0022;
    car.rotation.y = heading;

    car.position.x -= Math.sin(heading) * speed * dt * 0.12;
    car.position.z -= Math.cos(heading) * speed * dt * 0.12;

    wheels.forEach(w => {
      w.rotation.x -= speed * dt * 0.08;
    });

    $("speed").textContent = Math.round(Math.abs(speed));
    $("speedFill").style.width = Math.min(Math.abs(speed), 100) + "%";
    $("gear").textContent = speed > 1 ? "D" : speed < -1 ? "R" : "N";
  }

  let distance = cameraMode === 1 ? 5 : cameraMode === 2 ? 15 : 9;
  let height = cameraMode === 2 ? 10 : cameraMode === 1 ? 2.8 : 5;

  const desired = new THREE.Vector3(
    car.position.x + Math.sin(heading) * distance,
    car.position.y + height,
    car.position.z + Math.cos(heading) * distance
  );

  camera.position.lerp(desired, 1 - Math.exp(-4 * dt));

  cameraTarget.set(
    car.position.x,
    car.position.y + 1,
    car.position.z
  );
  camera.lookAt(cameraTarget);

  renderer.render(scene, camera);
}

animate();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
});
