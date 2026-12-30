import * as T from '../vendor/three.js';
import {painted,halo} from './materials.js?v=1.9';

// Одна WebGL-поверхность для студии и улицы. В студии перерисовываем только при изменениях.
export function studio(renderer,car,pad){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.05,85);
  const env=painted(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [k,col] of [[0,'#283548'],[.38,'#8a9db9'],[.47,'#d7e6fb'],[.5,'#182431'],[.78,'#435364'],[1,'#0b1014']])g.addColorStop(k,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      c.fillStyle=i%3?'#f8faff':'#ffbb77';c.fillRect(i*128,138,94,24);
      c.fillStyle='#19202e';c.fillRect(i*128+96,120,21,172);
      c.fillStyle='#ffffff';c.fillRect(i*128,184,100,6);
      c.fillStyle='#ff4c29';c.fillRect(i*128,246,128,4);
    }
  });
  env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
  scene.background=new T.Color(0x182630);scene.fog=new T.Fog(0x121925,11,45);
  const ambient=new T.HemisphereLight(0xe4f1ff,0xa0adcd,1.3);
  const key=new T.DirectionalLight(0xfffaf3,3.2);key.position.set(3,5,4);
  const fill=new T.DirectionalLight(0x96beff,4.6);fill.position.set(-5,3,-2);
  const rim=new T.PointLight(0xff8844,54,13);rim.position.set(2,2,-4);
  scene.add(ambient,key,fill,rim);
  function put(g,m,y=0){
    const o=new T.Mesh(g,m);o.position.y=y;scene.add(o);return o;
  }
  // Панорама за стеклом. Повторяемый рисунок для всех ракурсов.
  const cityLights=painted(2048,768,(c,w,h)=>{
    let seed=93;
    const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296};
    const sky=c.createLinearGradient(0,0,0,h);
    for(const [a,col] of [[0,'#1c3555'],[.34,'#597397'],[.54,'#daa990'],[.65,'#fbaf67'],[.88,'#303141'],[1,'#0e1221']])sky.addColorStop(a,col);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(let i=0;i<80;i++){
      c.fillStyle=i%3?'#ffe9c91c':'#3e425f11';c.fillRect(random()*w,100+random()*347,30+random()*320,1+random()*4);
    }
    const glow=c.createRadialGradient(1178,437,0,1178,437,312);
    glow.addColorStop(0,'#fff9cf');glow.addColorStop(.24,'#ffb7688a');glow.addColorStop(1,'#ff9b5300');
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    for(let j=0;j<3;j++){
      for(let x=0;x<w;){
        const bw=Math.round(24+random()*55),t=595-Math.pow(random(),2)*(j===1?415:258)+j*28;
        c.fillStyle=['#635e76','#333b55','#1f2539'][j];c.fillRect(x,t,bw,h-t);
        if(random()>.58){
          c.fillRect(x+bw*.24,t-13,bw*.55,14);c.fillRect(x+bw*.54,t-47,2,48);
          c.fillStyle='#ff6c45';c.fillRect(x+bw*.54,t-48,3,3);
        }
        c.fillStyle='#f8b58528';c.fillRect(x,t,bw*.22,h-t);
        const cw=3+Math.floor(random()*4);
        for(let v=t+6;v<h;v+=9)for(let k=x+3;k<x+bw-4;k+=cw+3){
          if(random()>.58)continue;
          c.fillStyle=['#fbc08b99','#fff2c4cd','#92bce0a4','#473b5155'][Math.floor(random()*4)];
          c.fillRect(k,v,cw,3);
        }
        x+=bw+random()*26;
      }
    }
  });
  const skyline=new T.MeshBasicMaterial({map:cityLights,toneMapped:false});
  const concrete=painted(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#687384';ctx.fillRect(0,0,w,h);
    for(let i=0;i<25000;i++){
      ctx.fillStyle=i%2?'#171f3419':'#ffffff21';ctx.fillRect(Math.random()*w,Math.random()*h,2,2);
    }
    ctx.fillStyle='#323847';ctx.fillRect(0,0,w,2);ctx.fillRect(0,0,2,h);
  });
  concrete.repeat.set(10,10);
  const floor=new T.MeshStandardMaterial({map:concrete,metalness:.28,roughness:.36,opacity:.83,transparent:true});
  const iron=new T.MeshStandardMaterial({color:0x192132,roughness:.41,metalness:.71});
  const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const amber=light(0xff9a47),white=light(0xfff8ea),stripe=light(0x697480);
  const box=(x,y,z,w,h,d,m,yaw=0)=>{
    const mesh=put(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.rotation.y=yaw;
  };
  const platform=put(new T.PlaneGeometry(34,34).rotateX(-Math.PI/2),floor,-.008);
  platform.renderOrder=-2;
  const ceiling=new T.MeshStandardMaterial({color:0x252f40,metalness:.38});
  box(0,6.52,0,29,.28,29,ceiling);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    const beam=(x,y,z,w,h,d,m)=>box(x*c+z*s,y,z*c-x*s,w,h,d,m,a);
    beam(0,3,-14,28,12,.12,skyline);
    beam(0,.27,-9.6,20,.62,.55,iron);
    beam(0,.54,-9.29,20,.073,.043,amber);
    beam(0,4.92,-9.6,20,.26,.45,iron);
    beam(0,4.71,-9.36,20,.05,.05,white);
    for(let k=-3;k<=3;k++){
      beam(k*3.1,3,-9.6,k%3?.092:.42,6.6,.38,iron);
      if(!(k%3))beam(k*3.1,2.4,-9.4,.046,3.98,.034,amber);
      beam(k*3.1,6.2,-6.8,.22,.35,5.6,iron);
      beam(k*3.1,5.98,-6.8,.085,.064,5.52,white);
    }
    beam(0,5.83,-3.84,7.88,.18,.38,iron);
    beam(0,5.7,-3.84,7.83,.065,.16,white);
    beam(0,.003,-3.54,6.5,.008,.024,stripe);
    for(const s of [-1,1])beam(s*3,.01,-3.54,.9,.008,.046,amber);
  }
  for(const [r,w,mat] of [[3.09,.025,amber],[3.17,.012,stripe]]){
    put(new T.RingGeometry(r,r+w,144).rotateX(-Math.PI/2),mat,.004);
  }
  const shade=put(new T.PlaneGeometry(4.5,7.85).rotateX(-Math.PI/2),halo(0x02030a,.92,false),.012);
  shade.renderOrder=-1;
  const reflection=new T.Group();
  scene.add(reflection);reflection.scale.y=-1;
  // Повторно используем сетки и материалы, чтобы не хранить вторую копию модели.
  function reflect(){
    reflection.clear();
    if(actor||!car.visible||renderer.getPixelRatio()<.85)return;
    car.updateWorldMatrix(true,true);
    car.traverseVisible(node=>{
      if(!node.isMesh||node.material.transparent||node.material.opacity<1)return;
      const mesh=new T.Mesh(node.geometry,node.material);
      mesh.matrix.copy(node.matrixWorld);mesh.matrixAutoUpdate=false;reflection.add(mesh);
    });
  }
  let subject=car,actor=false;
  let live=false,angle=.86,tilt=.104,zoom=1,raf=0;
  function paint(){
    raf=0;if(!live)return;
    const isHome=document.getElementById('startScreen').dataset.page==='home';
    const r=(isHome?hero:pad).getBoundingClientRect(),W=innerWidth,H=innerHeight;
    if(!r.width||!r.height)return;
    const high=car.userData.high;
    const h=actor?Math.max(2.58,1.84*r.height/r.width):Math.max(high?2.81:2.41,5.94*r.height/r.width)*zoom;
    const center=actor?.92:high?.928:.67;
    const L=Math.min(8.1,h/(2*Math.tan(12.3*Math.PI/180)));
    camera.fov=360/Math.PI*Math.atan(H/r.height*h/(2*L));
    camera.setViewOffset(W,H,W/2-r.left-r.width/2,H/2-r.top-r.height/2,W,H);
    camera.position.set(L*Math.sin(angle)*Math.cos(tilt),center+L*Math.sin(tilt),L*Math.cos(angle)*Math.cos(tilt));
    camera.lookAt(0,center,0);
    renderer.toneMappingExposure=1.09;reflect();
    renderer.render(scene,camera);
  }
  // Второй кадр после остановки нужен для показа WebGL-буфера в WebKit.
  let settle=0;
  const draw=()=>{
    if(!live)return;
    if(!raf)raf=requestAnimationFrame(paint);
    clearTimeout(settle);
    settle=setTimeout(()=>{if(live&&!raf)raf=requestAnimationFrame(paint)},130);
  };
  const hero=document.getElementById('homePad');
  let drag,oldRatio;
  for(const surface of [pad,hero]){
  const pad=surface;
  pad.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,tilt];pad.setPointerCapture(e.pointerId)};
  pad.onpointermove=e=>{
    if(!drag)return;
    angle=drag[2]-(e.clientX-drag[0])*.009;
    tilt=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.006,.045,.78);draw();
  };
  pad.onpointercancel=pad.onpointerup=()=>drag=null;
  pad.onwheel=e=>{zoom=T.MathUtils.clamp(zoom+e.deltaY*.0007,.78,1.38);draw()};
  new ResizeObserver(draw).observe(pad);
  }
  window.addEventListener('resize',draw);
  return {draw,open(model=car){
    scene.remove(subject);subject=model;
    if(actor!==(model!==car)||document.getElementById('startScreen').dataset.page==='home'){
      angle=model===car?.88:.27;tilt=model===car?.115:.08;zoom=1;
    }
    actor=model!==car;
    if(!live){oldRatio=renderer.getPixelRatio();renderer.setPixelRatio(Math.min(1.95,Math.max(1.15,devicePixelRatio),1800/innerWidth))}
    live=true;scene.add(subject);subject.visible=true;
    subject.position.set(0,0,0);subject.rotation.set(0,0,0);
    draw();
  },close(){if(live)renderer.setPixelRatio(oldRatio);live=false;reflection.clear();scene.remove(subject)},view(rad){angle=rad;tilt=.107;draw()},turn(dir){angle+=dir*Math.PI/6;draw()}};
}
