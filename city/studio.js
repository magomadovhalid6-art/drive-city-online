import * as T from '../vendor/three.js';
import {painted,halo} from './materials.js';

// Одна WebGL-поверхность для студии и улицы. В студии перерисовываем только при изменениях.
export function studio(renderer,car,pad){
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
  scene.background=new T.Color(0x141d2a);scene.fog=new T.Fog(0x121925,7,24);
  const ambient=new T.HemisphereLight(0xe4f1ff,0xa0adcd,1.3);
  const key=new T.DirectionalLight(0xfffaf3,3.2);key.position.set(3,5,4);
  const fill=new T.DirectionalLight(0x96beff,4.6);fill.position.set(-5,3,-2);
  const rim=new T.PointLight(0xff6836,48,13);rim.position.set(2,2,-4);
  scene.add(ambient,key,fill,rim);
  function put(g,m,y=0){
    const o=new T.Mesh(g,m);o.position.y=y;scene.add(o);return o;
  }
  const metal=new T.MeshStandardMaterial({color:0x303743,metalness:.73,roughness:.36});
  const black=new T.MeshStandardMaterial({color:0x151b26,roughness:.57,metalness:.45});
  const warm=new T.MeshBasicMaterial({color:0xff5523,toneMapped:false});
  const ice=new T.MeshBasicMaterial({color:0xd9eaff,toneMapped:false});
  put(new T.CylinderGeometry(11,11,.2,80),black,-.17);
  put(new T.CylinderGeometry(3.47,3.47,.08,128),metal,-.04);
  const ao=put(new T.PlaneGeometry(4.5,7).rotateX(-Math.PI/2),halo(0x000000,1,false),.006);
  const ring=(r,w,y,m)=>put(new T.TorusGeometry(r,w,6,128).rotateX(Math.PI/2),m,y);
  ring(3.48,.018,-.015,warm);ring(3.32,.012,.002,black);ring(3.27,.005,.002,ice);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    const beam=put(new T.BoxGeometry(1.7,10,.26),i%4?black:metal,4.7);
    beam.position.set(9*Math.sin(a),4.7,9*Math.cos(a));beam.rotation.y=a;
    if(i%4===0){
      const o=put(new T.BoxGeometry(.128,6.52,.1),ice,3.7);
      o.position.set(8.82*Math.sin(a),3.7,8.82*Math.cos(a));o.rotation.y=a;
    }
  }
  ring(8.6,.035,.61,warm);ring(8.6,.015,.76,warm);ring(8.55,.09,4,ice);ring(8.6,.03,4.2,ice);
  let live=false,angle=.73,tilt=.166,zoom=1,raf=0;
  function paint(){
    raf=0;if(!live)return;
    const r=pad.getBoundingClientRect(),W=innerWidth,H=innerHeight;
    if(!r.width||!r.height)return;
    const h=Math.max(3.21,6.42*r.height/r.width)*zoom;
    const L=Math.min(8.1,h/(2*Math.tan(12.3*Math.PI/180)));
    camera.fov=360/Math.PI*Math.atan(H/r.height*h/(2*L));
    camera.setViewOffset(W,H,W/2-r.left-r.width/2,H/2-r.top-r.height/2,W,H);
    camera.position.set(L*Math.sin(angle)*Math.cos(tilt),.70+L*Math.sin(tilt),L*Math.cos(angle)*Math.cos(tilt));
    camera.lookAt(0,.70,0);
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
  new ResizeObserver(draw).observe(pad);
  window.addEventListener('resize',draw);
  return {draw,open(){
    live=true;scene.add(car);car.position.set(0,0,0);car.rotation.set(0,0,0);
    draw();
  },close(){live=false;scene.remove(car)},turn(dir){angle+=dir*Math.PI/6;draw()}};
}
