import * as T from '../vendor/three.js';
import {painted,halo} from './materials.js';

// Одна WebGL-поверхность для студии и улицы. В студии перерисовываем только при изменениях.
export function studio(renderer,car,table,adjust){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.05,85);
  const env=painted(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [k,col] of [[0,'#283548'],[.38,'#8a9db9'],[.47,'#d7e6fb'],[.5,'#182431'],[.78,'#435364'],[1,'#0b1014']])g.addColorStop(k,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      c.fillStyle=i%3?'#f8faff':'#ffa379';c.fillRect(i*128,138,94,24);
      c.fillStyle='#19202e';c.fillRect(i*128+96,120,21,172);
      c.fillStyle='#ffffff';c.fillRect(i*128,184,100,6);
      c.fillStyle='#ff4c29';c.fillRect(i*128,246,128,4);
    }
  });
  env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
  scene.background=new T.Color(0x182630);scene.fog=new T.Fog(0x121925,7,24);
  const ambient=new T.HemisphereLight(0xe4f1ff,0xa0adcd,1.3);
  const key=new T.DirectionalLight(0xfffaf3,3.2);key.position.set(3,5,4);
  const fill=new T.DirectionalLight(0x96beff,4.6);fill.position.set(-5,3,-2);
  const rim=new T.PointLight(0x8dd3ff,38,13);rim.position.set(2,2,-4);
  scene.add(ambient,key,fill,rim);
  function put(g,m,y=0){
    const o=new T.Mesh(g,m);o.position.y=y;scene.add(o);return o;
  }
  const concrete=painted(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#9da9b1';ctx.fillRect(0,0,w,h);
    for(let i=0;i<13000;i++){
      ctx.fillStyle=i%2?'#20293214':'#ffffff24';ctx.fillRect(Math.random()*w,Math.random()*h,2,2);
    }
    ctx.fillStyle='#485865';ctx.fillRect(0,0,w,2);ctx.fillRect(0,0,2,h);
  });
  concrete.repeat.set(9,9);
  const floor=new T.MeshStandardMaterial({map:concrete,metalness:.48,roughness:.33,color:0x7a8995});
  const wall=new T.MeshStandardMaterial({color:0x36424b,roughness:.62});
  const iron=new T.MeshStandardMaterial({color:0x101923,roughness:.46,metalness:.74});
  const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const strip=light(0xfbbc47),white=light(0xe7faff),stripe=light(0x758894);
  const box=(x,y,z,w,h,d,m,yaw=0)=>{
    const mesh=put(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.rotation.y=yaw;
  };
  box(0,-.105,0,24,.2,24,floor);
  const sign=painted(1024,180,(ctx,w,h)=>{
    ctx.fillStyle='#13242b';ctx.fillRect(0,0,w,h);ctx.font='italic 900 115px Arial';
    ctx.fillStyle='#ecfaff';ctx.fillText('DRIVE',57,132);
    ctx.fillStyle='#ffbc41';ctx.fillText('CITY',427,132);
    ctx.font='900 64px Arial';ctx.fillText('/ 15',800,117);
  });
  const label=new T.MeshBasicMaterial({map:sign,toneMapped:false});
  for(const s of [-1,1]){
    box(s*1.88,.001,0,.045,.008,7.5,stripe);
    box(0,.001,s*3.75,3.81,.008,.045,stripe);
    for(let i=0;i<8;i++)box(s*2.12,.002,2.7-i*.76,.26,.007,.066,strip,-s*.61);
    box(0,3,s*9.5,19,7,.6,wall);box(s*9.5,3,0,.6,7,19,wall);
    box(0,1.02,s*9.1,19,2,.2,iron);box(s*9.1,1.02,0,.2,2,19,iron);
    box(0,2,s*8.98,18,.064,.055,strip);box(s*8.98,2,0,.055,.064,18,strip);
    box(0,3.42,s*9.04,6.34,1.11,.1,label);
    for(let i=-2;i<=2;i++){
      box(i*4,3.2,s*8.92,.36,6.4,.43,iron);
      box(s*8.92,3.2,i*4,.43,6.4,.36,iron);
      box(s*8.685,2.33,i*4,.078,4.12,.168,white);
      box(i*4,2.33,s*8.684,.168,4.12,.078,white);
      box(s*4.3,5.75,i*4,6,.065,.21,white);
    }
    for(let i=0;i<18;i++)box(s*9.14,2.28+i*.175,0,.07,.069,17.6,iron);
  }
  const platform=put(new T.CylinderGeometry(3.43,3.55,.105,96),new T.MeshStandardMaterial({color:0x313c47,roughness:.27,metalness:.6}),-.05);
  for(const r of [3.3,3.38])put(new T.RingGeometry(r,r+.022,96).rotateX(-Math.PI/2),r>3.32?strip:white,.008);
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;box(3.15*Math.sin(a),.007,3.15*Math.cos(a),.032,.008,.135,i%3?stripe:strip,a);
  }
  put(new T.PlaneGeometry(4.28,7.16).rotateX(-Math.PI/2),halo(0x000000,1,false),.009);
  let subject=car,actor=false,pad=table;
  let live=false,angle=.86,tilt=.188,zoom=1,raf=0;
  function paint(){
    raf=0;if(!live)return;
    const r=pad.getBoundingClientRect(),W=renderer.domElement.clientWidth,H=renderer.domElement.clientHeight;
    if(!r.width||!r.height)return;
    const high=car.userData.high;
    const h=actor?Math.max(2.58,1.84*r.height/r.width):Math.max(high?3.28:2.72,6.22*r.height/r.width)*zoom;
    const center=actor?.92:high?.928:.67;
    const L=Math.min(8.1,h/(2*Math.tan(12.3*Math.PI/180)));
    camera.fov=360/Math.PI*Math.atan(H/r.height*h/(2*L));
    camera.setViewOffset(W,H,W/2-r.left-r.width/2,H/2-r.top-r.height/2,W,H);
    camera.position.set(L*Math.sin(angle)*Math.cos(tilt),center+L*Math.sin(tilt),L*Math.cos(angle)*Math.cos(tilt));
    camera.lookAt(0,center,0);
    renderer.toneMappingExposure=1.06;
    renderer.render(scene,camera);
  }
  const draw=()=>{if(live&&!raf)raf=requestAnimationFrame(paint)};
  let drag;
  pad.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,tilt];pad.setPointerCapture(e.pointerId)};
  pad.onpointermove=e=>{
    if(!drag)return;
    angle=drag[2]-(e.clientX-drag[0])*.009;
    tilt=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.006,.045,.78);draw();
  };
  pad.onpointercancel=pad.onpointerup=()=>drag=null;
  pad.onwheel=e=>{zoom=T.MathUtils.clamp(zoom+e.deltaY*.0007,.78,1.38);draw()};
  for(const type of ['onpointerdown','onpointermove','onpointercancel','onpointerup','onwheel'])
    document.getElementById('homeCar')[type]=table[type];
  const observer=new ResizeObserver(draw);
  observer.observe(table);observer.observe(document.getElementById('homeCar'));
  window.addEventListener('resize',draw);
  return {draw,adjust,open(model=car,target=table){
    pad=target;zoom=1;
    if(target!==table){angle=.89;tilt=.155}
    scene.remove(subject);subject=model;
    if(actor!==(model!==car)){angle=model===car?.73:.27;tilt=model===car?.166:.08}
    actor=model!==car;
    live=true;scene.add(subject);subject.visible=true;
    subject.position.set(0,0,0);subject.rotation.set(0,0,0);
    draw();
  },close(){live=false;scene.remove(subject)},view(rad){angle=rad;tilt=.107;draw()},turn(dir){angle+=dir*Math.PI/6;draw()}};
}
