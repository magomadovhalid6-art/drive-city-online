import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const mount = document.querySelector("#game");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab0bb);
scene.fog = new THREE.Fog(0x9ab0bb, 65, 260);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 600);
camera.position.set(0, 5, 10);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdcecff, 0x53616a, 2.0));
const sun = new THREE.DirectionalLight(0xffedcf, 3.2);
sun.position.set(-45, 80, 35); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -100; sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100; sun.shadow.camera.bottom = -100;
scene.add(sun);

const mat = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const asphalt = mat(0x303a40), sidewalk = mat(0x92999a), concrete = mat(0xb7b9b3), glass = new THREE.MeshStandardMaterial({color:0x182b35,metalness:.65,roughness:.18}), white = mat(0xe5e4d8), yellow = mat(0xe4c45f);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600,600), mat(0x687a70)); ground.rotation.x=-Math.PI/2; ground.position.y=-.12; ground.receiveShadow=true; scene.add(ground);

function box(w,h,d,material,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
// Road network and markings
for(let i=-4;i<=4;i++){
  const p=i*38;
  const road1=box(18,.08,600,asphalt,p,0,0); road1.receiveShadow=true;
  const road2=box(600,.08,18,asphalt,0,0,p); road2.receiveShadow=true;
  for(let n=-14;n<=14;n++){
    box(.18,.015,2.4,yellow,p,.052,n*19);
    box(2.4,.015,.18,white,n*19,.052,p);
  }
  box(2,.12,600,sidewalk,p-10,.02,0); box(2,.12,600,sidewalk,p+10,.02,0);
  box(600,.12,2,sidewalk,0,.02,p-10); box(600,.12,2,sidewalk,0,.02,p+10);
}
// City blocks
let seed=71; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const buildingMats=[0x697b83,0x8c918d,0x596a70,0xb0a99b,0x68777c].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.86}));
for(let gx=-4;gx<4;gx++) for(let gz=-4;gz<4;gz++){
  if(Math.abs(gx)<=0 && Math.abs(gz)<=0) continue;
  const cx=gx*38+19, cz=gz*38+19;
  const count=1+Math.floor(rnd()*3);
  for(let k=0;k<count;k++){
    const w=8+rnd()*9,d=8+rnd()*9,h=9+rnd()*40;
    const x=cx+(rnd()-.5)*12,z=cz+(rnd()-.5)*12;
    const b=box(w,h,d,buildingMats[Math.floor(rnd()*buildingMats.length)],x,h/2,z);
    // Window bands on street-facing facades
    const winMat=new THREE.MeshStandardMaterial({color:0x8eabb4,emissive:0x253b43,roughness:.3,metalness:.25});
    for(let yy=2.2;yy<h-1;yy+=2.6){
      for(let xx=-w/2+1.1;xx<w/2-0.6;xx+=2.2){
        box(.95,1.25,.045,winMat,x+xx,yy,z+d/2+.03);
      }
    }
    box(w+.3,.5,d+.3,mat(0x404c50),x,h+.25,z);
  }
}
// Street lamps
for(let x=-150;x<=150;x+=38) for(let z=-150;z<=150;z+=38){
  if(Math.abs(x%76)>2 && Math.abs(z%76)>2) continue;
  const pole=box(.18,5,.18,mat(0x303b40),x,2.5,z);
  box(1.2,.12,.35,mat(0xe9e1c4),x+.45,5,z);
}
// Trees
function tree(x,z){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2.4,7),mat(0x574637));trunk.position.set(x,1.2,z);trunk.castShadow=true;scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.6,1),mat(0x456b51));crown.position.set(x,3.2,z);crown.castShadow=true;scene.add(crown)}
for(let x=-150;x<=150;x+=19) for(let z=-150;z<=150;z+=19) if(rnd()>.58) tree(x+(rnd()-.5)*4,z+(rnd()-.5)*4);

// Detailed stylized sports coupe (procedural placeholder, replace with licensed GLB asset for realism)
function makeCar(color=0xd94a3f){
 const root=new THREE.Group(), bodyMat=new THREE.MeshStandardMaterial({color,metalness:.72,roughness:.24}), dark=mat(0x11191e,.32,.4), tire=mat(0x101214,.9), rim=new THREE.MeshStandardMaterial({color:0xaeb8bb,metalness:.9,roughness:.22});
 box(2.05,.55,4.35,bodyMat,0,.78,0,root);
 box(1.78,.62,2.05,bodyMat,0,1.27,-.28,root);
 const cabin=box(1.55,.65,1.72,glass,0,1.62,-.3,root);
 box(1.82,.12,1.15,bodyMat,0,2.0,-.28,root);
 for(const x of [-.72,.72]) for(const z of [-1.47,1.47]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,24),tire);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.48,z);wheel.castShadow=true;root.add(wheel);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.295,20),rim);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);root.add(hub);
 }
 const head=new THREE.MeshStandardMaterial({color:0xe9f3dc,emissive:0xc9dba7,emissiveIntensity:1.4});
 box(.55,.16,.08,head,-.62,.92,2.2,root);box(.55,.16,.08,head,.62,.92,2.2,root);
 box(.55,.13,.08,mat(0x9d1d1b),-.62,.92,-2.2,root);box(.55,.13,.08,mat(0x9d1d1b),.62,.92,-2.2,root);
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 return root;
}
const playerCar=makeCar(); scene.add(playerCar); playerCar.position.set(0,0,0);
const remoteCars=new Map();
const state={x:0,z:0,rot:0,speed:0,steer:0,gas:false,brake:false};
let cameraMode=0, lightsOn=true, playerId=null, socket=null, playerName="Driver";
const $=id=>document.getElementById(id);
function toast(t){$("toast").textContent=t;$("toast").style.opacity=1;setTimeout(()=>$("toast").style.opacity=0,1800)}
function connect(){
 const proto=location.protocol==="https:"?"wss":"ws";
 socket=new WebSocket(`${proto}://${location.host}`);
 socket.onopen=()=>{$("netText").textContent="ОНЛАЙН";$("netDot").parentElement.classList.add("connected");toast("Подключено к онлайн-миру")};
 socket.onmessage=e=>{
  const msg=JSON.parse(e.data);
  if(msg.type==="welcome"){playerId=msg.id}
  if(msg.type==="world"){
   const others=msg.players.filter(p=>p.id!==playerId);
   $("playerCount").textContent=`${msg.players.length} ONLINE`;
   const seen=new Set();
   for(const p of others){seen.add(p.id);let car=remoteCars.get(p.id);if(!car){car=makeCar(p.color);scene.add(car);remoteCars.set(p.id,car)}
    car.position.set(p.x,0,p.z);car.rotation.y=p.rot;
   }
   for(const [id,car] of remoteCars) if(!seen.has(id)){scene.remove(car);remoteCars.delete(id)}
  }
 };
 socket.onclose=()=>{$("netText").textContent="НЕТ СВЯЗИ";$("netDot").parentElement.classList.remove("connected");setTimeout(connect,2500)};
}
function sendState(){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"state",state:{x:state.x,z:state.z,rot:state.rot,name:playerName}}))}
function bindHold(id,key){const el=$(id);const down=e=>{e.preventDefault();state[key]=true};const up=e=>{e.preventDefault();state[key]=false};el.addEventListener("pointerdown",down);["pointerup","pointercancel","pointerleave"].forEach(t=>el.addEventListener(t,up))}
bindHold("gasBtn","gas");bindHold("brakeBtn","brake");bindHold("leftBtn","left");bindHold("rightBtn","right");
$("cameraBtn").onclick=()=>{cameraMode=(cameraMode+1)%3;toast(["Камера: сзади","Камера: близко","Камера: высокая"][cameraMode])};
$("lightsBtn").onclick=()=>{lightsOn=!lightsOn;toast(lightsOn?"Фары включены":"Фары выключены")};
$("playBtn").onclick=()=>{playerName=$("playerName").value.trim()||"Driver";$("startScreen").style.display="none";connect();toast("Добро пожаловать в город")};

const clock=new THREE.Clock();
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.04);
 const steer=(state.left?1:0)-(state.right?1:0);
 state.speed += (state.gas?18:0)*dt; state.speed -= (state.brake?36:state.gas?0:8)*dt;state.speed=Math.max(0,Math.min(145,state.speed));
 state.rot += steer*dt*(.65+state.speed/95)*(state.speed>0?1:0);
 const v=state.speed/3.6;
 state.x += Math.sin(state.rot)*v*dt;state.z += Math.cos(state.rot)*v*dt;
 playerCar.position.set(state.x,0,state.z);playerCar.rotation.y=state.rot;
 const desired = cameraMode===0?new THREE.Vector3(state.x-Math.sin(state.rot)*8,4.2,state.z-Math.cos(state.rot)*8):cameraMode===1?new THREE.Vector3(state.x-Math.sin(state.rot)*5,2.5,state.z-Math.cos(state.rot)*5):new THREE.Vector3(state.x,12,state.z-10);
 camera.position.lerp(desired,1-Math.pow(.001,dt));camera.lookAt(state.x,1,state.z+Math.cos(state.rot)*3);
 $("speed").textContent=Math.round(state.speed);$("speedFill").style.width=(state.speed/145*100)+"%";$("gear").textContent=state.speed<1?"N":state.speed<35?"1":state.speed<65?"2":state.speed<100?"3":"4";
 if(Math.floor(performance.now()/100)%2===0)sendState();
 renderer.render(scene,camera);
}
animate();
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))});
