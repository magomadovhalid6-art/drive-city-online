import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const mount = document.getElementById("game");
if (!mount) throw new Error("Game container not found");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 400);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 700
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe5f2ff, 0x58604c, 2));

const sun = new THREE.DirectionalLight(0xffedce, 3);
sun.position.set(-60, 100, 50);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const material = (color, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const roadMaterial = material(0x292d32);
const buildingMaterial = material(0xaaa69d);
const glassMaterial = new THREE.MeshStandardMaterial({
  color: 0x7198ac,
  roughness: 0.2,
  metalness: 0.3
});

const city = new THREE.Group();
scene.add(city);

function addBox(parent, w, h, d, mat, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d), mat
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ГОРОД

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  material(0x62735c)
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.1;
city.add(ground);

for (let i = -3; i <= 3; i++) {
  addBox(city, 500, 0.12, 16, roadMaterial, 0, 0, i * 45);
  addBox(city, 16, 0.12, 500, roadMaterial, i * 45, 0, 0);
}

for (let x = -3; x <= 3; x++) {
  for (let z = -3; z <= 3; z++) {
    if (Math.abs(x) <= 1 && Math.abs(z) <= 1) continue;

    const height = 15 + Math.abs(x * 13 + z * 17) % 30;

    addBox(
      city, 20, height, 20,
      buildingMaterial,
      x * 45 + 13,
      height / 2,
      z * 45 + 13
    );

    const windows = material(0x354d5d, 0.25, 0.2);

    for (let row = 0; row < Math.min(5, Math.floor(height / 4)); row++) {
      for (let col = 0; col < 4; col++) {
        addBox(
          city, 1.5, 1.5, 0.08, windows,
          x * 45 + 5 + col * 4,
          3 + row * 4,
          z * 45 + 23.05
        );
      }
    }
  }
}

// АВТОМОБИЛЬ

const car = new THREE.Group();
scene.add(car);

const paint = material(0x176fc0, 0.25, 0.65);
const rubber = material(0x111315);
const chrome = material(0xb9c2ca, 0.2, 0.8);

addBox(car, 1.85, 0.58, 4.4, paint, 0, 0.8, 0);
addBox(car, 1.7, 0.2, 1.1, paint, 0, 1.15, 1.35);
addBox(car, 1.7, 0.2, 0.9, paint, 0, 1.15, -1.65);
addBox(car, 1.45, 0.75, 2, paint, 0, 1.45, -0.15);
addBox(car, 1.35, 0.55, 1.85, glassMaterial, 0, 1.48, -0.15);
addBox(car, 1.4, 0.12, 1.65, paint, 0, 1.85, -0.15);

addBox(car, 1.9, 0.18, 0.2, chrome, 0, 0.58, 2.2);
addBox(car, 1.9, 0.18, 0.2, chrome, 0, 0.58, -2.2);

const wheels = [];

for (const x of [-0.95, 0.95]) {
  for (const z of [-1.4, 1.4]) {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.25, 20),
      rubber
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.45, z);
    wheel.castShadow = true;
    car.add(wheel);
    wheels.push(wheel);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.27, 16),
      chrome
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(wheel.position);
    car.add(hub);
  }
}

// ДРУГИЕ МАШИНЫ И СТОЛКНОВЕНИЯ

const traffic = [];

function createTraffic(x, z, color) {
  const vehicle = new THREE.Group();
  const body = material(color, 0.35, 0.4);

  addBox(vehicle, 1.8, 0.65, 4, body, 0, 0.7, 0);
  addBox(vehicle, 1.45, 0.65, 1.8, glassMaterial, 0, 1.25, 0);

  vehicle.position.set(x, 0, z);
  scene.add(vehicle);

  traffic.push({
    mesh: vehicle,
    speed: 3 + Math.random() * 5
  });
}

for (let i = 0; i < 8; i++) {
  createTraffic(
    i % 2 ? 5 : -5,
    -100 + i * 25,
    [0xeeeeee, 0x20252b, 0x9b302c, 0x315b91][i % 4]
  );
}

let velocity = 0;
let heading = 0;
let steering = 0;
let damage = 0;

const keys = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function bindButton(id, key) {
  const button = document.getElementById(id);
  if (!button) return;

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
  });

  const release = () => keys[key] = false;
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindButton("gasBtn", "gas");
bindButton("brakeBtn", "brake");
bindButton("leftBtn", "left");
bindButton("rightBtn", "right");

window.addEventListener("keydown", e => {
  if (e.key === "ArrowUp") keys.gas = true;
  if (e.key === "ArrowDown") keys.brake = true;
  if (e.key === "ArrowLeft") keys.left = true;
  if (e.key === "ArrowRight") keys.right = true;
});

window.addEventListener("keyup", e => {
  if (e.key === "ArrowUp") keys.gas = false;
  if (e.key === "ArrowDown") keys.brake = false;
  if (e.key === "ArrowLeft") keys.left = false;
  if (e.key === "ArrowRight") keys.right = false;
});

// ФИЗИКА

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (keys.gas) velocity += 16 * dt;
  if (keys.brake) velocity -= 28 * dt;
  if (!keys.gas && !keys.brake) velocity *= Math.pow(0.97, dt * 60);

  velocity = THREE.MathUtils.clamp(velocity, -25, 130);

  const steeringInput = Number(keys.left) - Number(keys.right);

  if (Math.abs(velocity) > 1) {
    heading += steeringInput * 1.4 * dt * Math.sign(velocity);
  }

  car.rotation.y = heading;

  const forward = new THREE.Vector3(
    -Math.sin(heading), 0, -Math.cos(heading)
  );

  const previousPosition = car.position.clone();
  car.position.addScaledVector(forward, velocity * dt / 3.6);

  // Проверка столкновений
  for (const item of traffic) {
    item.mesh.position.z += item.speed * dt;

    if (item.mesh.position.z > 120) {
      item.mesh.position.z = -120;
    }

    const distance = car.position.distanceTo(item.mesh.position);

    if (distance < 2.5) {
      car.position.copy(previousPosition);
      velocity *= -0.25;
      damage = Math.min(100, damage + 10);
    }
  }

  wheels.forEach(wheel => {
    wheel.rotation.x += velocity * dt * 0.12;
  });

  const cameraOffset = new THREE.Vector3(
    Math.sin(heading) * 10,
    6,
    Math.cos(heading) * 10
  );

  camera.position.lerp(
    car.position.clone().add(cameraOffset),
    0.09
  );

  camera.lookAt(car.position.x, car.position.y + 1, car.position.z);

  renderer.render(scene, camera);
}

camera.position.set(0, 7, 12);
camera.lookAt(0, 0, 0);
animate();

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
