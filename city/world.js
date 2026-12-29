import * as T from '../vendor/three.js';
import {landmarks} from "./landmarks.js";
import {randomSeries,cities as districts,streets} from './streets.js';
import {architecture} from './architecture.js';
import {pedestrians,plan} from './promenade.js';
import {places} from './places.js';
import {sights} from './sights.js';
import {red} from './traffic.js';
import {planting} from "./planting.js";
import {model} from "./assets.js";
import {painted,showcases,streetSurface,facade,halo,environment} from './materials.js';

const colors=[0xe1c4ae,0xf5e1c4,0xf3ede2,0xc68868,0xa8bcc5,0xc5cbbe];
const stone=0xc7c3b9, iron=0x374251, white=0xf6f3e6;
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];

const signNames=['КОФЕ','ПЕКАРНЯ','МАРКЕТ','АПТЕКА','ОТЕЛЬ','ГАЛЕРЕЯ','АВТОСАЛОН','АЗС   /   DRIVE','ПАРКИНГ','М О С К В А','Г Р О З Н Ы Й','D U B A I'];
const signColors=['#8a3d2c','#b78045','#275046','#008976','#22324c','#443349','#165389','#db502e','#246aba','#17528a','#14705b','#1a6378'];

function signage(index,dubai){
  const map=painted(512,96,(ctx,w,h)=>{
    ctx.fillStyle=signColors[index];ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 51px Arial,sans-serif';
    ctx.fillText((dubai?['COFFEE','BAKERY','MARKET','PHARMACY','HOTEL','GALLERY','MOTORS','FUEL','PARKING']:[])[index]||signNames[index],w/2,h/2+3,w-34);
    ctx.fillStyle='#ffffff50';ctx.fillRect(0,h-5,w,3);
  });
  return new T.MeshBasicMaterial({map, toneMapped:false});
}

// Видеокарта рисует все экземпляры одного материала и формы за один вызов.
// При переезде пересобирается только набор видимых кварталов.
function batches(scene) {
  const pools=new Map(), temp=new T.Object3D(), col=new T.Color();
  let cx=Infinity,cz=Infinity,lastQuality='';
  function put(geo,mat,x,y,z,w,h,d,color=0xffffff,yaw=0,roll=0,range=0,cast=true,level=0) {
    const key=geo.id+'_'+mat.id+'_'+cast+'_'+level;
    let batch=pools.get(key);
    if(!batch) {
      batch={geo,mat,cast,level,cells:new Map()};
      pools.set(key,batch);
    }
    const tile=Math.floor(x/160)*1000+Math.floor(z/160);
    if(!batch.cells.has(tile))batch.cells.set(tile,[]);
    batch.cells.get(tile).push({x,y,z,w,h,d,color,yaw,roll,range});
    lastQuality="";
  }
  function around(x,z,quality) {
    if(Math.hypot(x-cx,z-cz)<16 && quality===lastQuality) return;
    cx=x;cz=z;lastQuality=quality;
    const far={low:224,medium:305,high:390}[quality];
    for(const b of pools.values()){
      const items=[],radius=b.level===1?48:far+45;
      const threshold=quality==='low'?20:quality==='medium'?36:48;
      for(let i=Math.floor((x-radius)/160);i<=Math.floor((x+radius)/160);i++){
        for(let j=Math.floor((z-radius)/160);j<=Math.floor((z+radius)/160);j++){
          const cell=b.cells.get(i*1000+j);
          if(!cell)continue;
          for(const a of cell){
            const r=(a.range?Math.min(far,a.range*(quality==='low'?.72:1)):far)+45;
            const distance=(a.x-x)**2+(a.z-z)**2;
            if(distance>=r*r||b.level===1&&distance>=threshold**2||b.level===2&&distance<threshold**2)continue;
            items.push(a);
          }
        }
      }
      if(!items.length) { if(b.mesh)b.mesh.visible=false; continue; }
      if(!b.mesh || b.mesh.instanceMatrix.count<items.length){
        if(b.mesh){scene.remove(b.mesh);b.mesh.dispose();}
        const mesh=new T.InstancedMesh(b.geo,b.mat,Math.ceil(items.length*1.35));
        mesh.frustumCulled=false;
        mesh.receiveShadow=!b.mat.isMeshBasicMaterial;
        mesh.castShadow=b.cast;
        scene.add(mesh);
        b.mesh=mesh;
      }
      const m=b.mesh;m.count=items.length;m.visible=true;
      let i=0;
      for(const a of items){
        temp.position.set(a.x,a.y,a.z);temp.scale.set(a.w,a.h,a.d);
        temp.rotation.set(0,a.yaw,a.roll,'YXZ');temp.updateMatrix();
        m.setMatrixAt(i,temp.matrix);m.setColorAt(i++,col.setHex(a.color));
      }
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor.needsUpdate=true;
    }
  }
  return {put,around};
}

export function buildCity(parent,sun,id) {
  const scene=new T.Group(),theme=districts[id],roads=streets(theme);
  scene.fog=parent.fog;parent.add(scene);
  const rng=randomSeries(theme.seed),shared=new Set();
  const dubai=id==='dubai',grozny=id==='grozny',water=[];

  const {put,around}=batches(scene);
  const cube=new T.BoxGeometry(),post=new T.CylinderGeometry(.5,.5,1,8);
  const ball=new T.SphereGeometry(.5,8,6);
  const cone=new T.ConeGeometry(.5,1,12);
  const ground=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const green=planting(scene,put,ground);
  const windows=showcases();
  const scenery=new Map(), ready=[];
  function placeModel(name,length,axis,x,y,z,yaw=0,scale=1,range=174) {
    if(!scenery.has(name)){
      const positions=[];
      scenery.set(name,positions);
      const load=model(name,length,axis).then(data=>{
        shared.add(data.Near);shared.add(data.Far);shared.add(data.mat);
        for(const q of positions){
          for(const level of [1,2]){
            put(level===1?data.Near:data.Far,data.mat,q.x,q.y,q.z,q.scale,q.scale,q.scale,
              0xffffff,q.yaw,0,q.range,level===1,level);
          }
        }
        return data;
      }).catch(e=>console.warn("Не загружена модель",name,e));
      ready.push(load);
    }
    scenery.get(name).push({x,y,z,yaw,scale,range});
  }
  const paving=painted(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#e5e4df';ctx.fillRect(0,0,w,h);
    const r=randomSeries(921);
    for(let i=0;i<12800;i++){
      ctx.fillStyle=r()>.4?'#64544311':'#f2f2ea55';
      ctx.fillRect(r()*w,r()*h,2,2);
    }
    ctx.strokeStyle='#989799';ctx.lineWidth=.85;
    for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=16)ctx.strokeRect(i,j,16,16);
  });
  paving.repeat.set(7,7);
  const pavement=new T.MeshLambertMaterial({map:paving,depthWrite:false});
  const clay=new T.MeshLambertMaterial(), outline=new T.MeshBasicMaterial();
  const stoneWall=facade(false),glassWall=facade(true);
  const shopSigns=signNames.map((_,i)=>signage(i,dubai));
  const {stations,houses,points}=places(roads),lamps=[];
  const sky=environment(scene);
  const asphalt=streetSurface();
  asphalt.map.repeat.set(1,1);asphalt.normalMap.repeat.set(1,1);
  asphalt.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 roadUv=(instanceMatrix*vec4(position,1.)).xz/6.;
      vMapUv=roadUv;vNormalMapUv=roadUv;
    `);
  };
  // The paving is a backdrop. Never let it occlude a road at a shallow viewing angle.
  const floor=new T.Mesh(new T.PlaneGeometry(4140,4140,100,100),pavement);
  floor.renderOrder=-5;
  paving.repeat.set(340,340);
  floor.rotation.x=-Math.PI/2;floor.position.y=-.068;floor.receiveShadow=true;scene.add(floor);
  const glow=halo(0xffcb77,.56,true);
  const shade=halo(0x101514,.50,false);
  const bulb=new T.MeshBasicMaterial({color:0xfff8dc,toneMapped:false});
  const trim=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const b=(x,y,z,w,h,d,c,yaw=0,r=0)=>put(cube,clay,x,y,z,w,h,d,c,yaw,0,r);
  const flat=(x,z,w,d,c,y=.026,r=180)=>put(ground,clay,x,y,z,w,1,d,c,0,0,r,false);
  const mark=(x,z,w,d,c=white)=>put(ground,outline,x,.024,z,w,1,d,c,0,0,215,false);
  function collider(x,z,w,d){
    for(const s of [-1,1]){
      roads.wall(x+s*w/2,z-d/2,x+s*w/2,z+d/2);
      roads.wall(x-w/2,z+s*d/2,x+w/2,z+s*d/2);
    }
  }
  const paintSign=(x,y,z,yaw,idx,width=8)=>put(cube,shopSigns[idx],x,y,z,width,width*.1875,.12,0xffffff,yaw,0,130,false);
  const signIndex = ()=>dubai?11:grozny?10:9;

  function tree(x,z,size,palm) {
    if(palm)placeModel('palm-tree',7.8,'y',x,.19,z,x+z,size,156);
    else {
      rng();
      green.tree(x,z,size);
    }
    put(ground,shade,x,.218,z,6.5*size,1,6.5*size,0xffffff,0,0,92,false);
  }

  function lamp(x,z,sgn){
    put(post,clay,x,3.78,z,.14,7.5,.14,iron,0,0,170);
    b(x+sgn*1.15,7.44,z,2.5,.105,.14,iron,0,170);
    put(cube,bulb,x+sgn*2.2,7.32,z,1.18,.17,.48,white,0,0,170,false);
    put(ground,glow,x+sgn*5,.046,z,15,1,23,0xffffff,0,0,144,false);
  }

  function fuel(x,z) {
    flat(x,z,30,26,0x939591,.016);
    b(x,5.5,z,24,.65,14,0xeeeeea);
    put(cube,trim,x,5.38,z,24.1,.34,14.1,0xf15235);
    paintSign(x,5.65,z-7.12,Math.PI,7,6.8);
    paintSign(x+12.1,5.65,z,Math.PI/2,7,6.8);
    for(const s of [-1,1]){
      b(x+s*7,2.72,z,.6,5.4,.6,white);
      b(x+s*7,.38,z,2,.4,8,stone);
      for(const f of [-1,1]){
        b(x+s*7,1.37,z+f*2,1.25,1.78,1,0xd93e31);
        b(x+s*7,1.69,z+f*2,1.32,.63,1.08,iron);
      }
      collider(x+s*7,z,1.5,7);
    }
    paintSign(x,5.65,z+7.12,0,7,6.8);
  }

  function shop(s,kind,seed){
    const x=(s.x+s.X)/2,z=(s.z+s.Z)/2,a=s.yaw-Math.PI/2,w=Math.min(13,s.length-.3);
    const idx=({cafe:0,bakery:1,pharmacy:3,restaurant:0,supermarket:2,shop:2})[kind]??seed%6;
    put(cube,windows,x,1.56,z,w,3.15,.66,white,a,0,130);
    paintSign(x,3.76,z,a,idx,Math.min(w,6.7));
    b(x,3.05,z,w+.25,.19,1.32,0x253448,a,140);
    for(const t of [-1,0,1])b(x+t*s.fx*w*.47,1.5,z+t*s.fz*w*.47,.18,3,.72,stone,a,100);
    if(kind&&points.every(p=>Math.hypot(p.x-x,p.z-z)>110))points.push({label:signNames[idx],kind:'shop',x,z});
  }
  const buildings=architecture(scene,theme,roads,stoneWall,glassWall,clay,shop,stations);
  const paths=[];
  for(const s of roads.edges){
    const {fx,fz,yaw:a,length:L,width:w}=s,x=(s.x+s.X)/2,z=(s.z+s.Z)/2;
    // Keep the near end visible when the centre of a long avenue is out of range.
    const count=Math.ceil(L/80);
    for(let i=0;i<count;i++){
      const d=((i+.5)/count-.5)*L;
      put(ground,asphalt,x+fx*d,0,z+fz*d,w,1,L/count+Math.min(w*.55,4),white,a,0,420,false);
    }
    if(w>=9&&L>6){
      for(let d=-L/2+3.5;d<L/2-2;d+=8)
        put(ground,outline,x+d*fx,.023,z+d*fz,.16,1,3.6,white,a,0,160,false);
    }
    if(w<8||L<13)continue;
    for(const sign of [-1,1]){
      const dx=fz*sign,dz=-fx*sign;
      const X=x+dx*w/2,Z=z+dz*w/2;
      if(roads.onPad(X,Z))continue;
      for(let d=-L/2+6;d<L/2-5;d+=6){
        const u=X+fx*d,v=Z+fz*d;
        if(roads.edge(u,v)<-.55||stations.some(p=>Math.hypot(p.x-u,p.z-v)<25))continue;
        b(u,.018,v,.26,.175,6.01,stone,a,148);
        put(ground,outline,u-dx*.39,.026,v-dz*.39,.12,1,6.01,white,a,0,165,false);
      }
      for(let d=-L/2+12;d<L/2-8;d+=24){
        const u=X+fx*d+dx*2.15,v=Z+fz*d+dz*2.15;
        if(roads.edge(u,v)<1.4||stations.some(p=>Math.hypot(p.x-u,p.z-v)<23))continue;
        if(sign===1||rng()<.28)tree(u,v,.78+rng()*.49,dubai);
        else lamp(u,v,-Math.sign(dx||1));
        if(d+10<L/2&&roads.edge(u+fx*8,v+fz*8)>1){
          paths.push({x:u+dx*1.6,z:v+dz*1.6,fx,fz,yaw:a,distance:8});
          if(rng()<.21){
            const name=pick(rng,['black-sedan-car','silver-sedan-car','yellow-taxi']);
            const bx=u+fx*6,bz=v+fz*6;
            placeModel(name,name==='yellow-taxi'?4.54:name==='silver-sedan-car'?4.74:4.79,'z',bx,.035,bz,a,1,118);
            roads.wall(bx-1.6*fx,bz-1.6*fz,bx+1.6*fx,bz+1.6*fz);
          }
        }
      }
    }
    if(w>=10&&roads.nodes.get(s.X+','+s.Z)?.length>2){
      const X=s.X-fx*6-fz*(w/2+.5),Z=s.Z-fz*6+fx*(w/2+.5);
      const light=new T.MeshBasicMaterial({color:0x1fea73,toneMapped:false});
      b(X,2,Z,.14,4,.14,iron,a,100);b(X,4.2,Z,.66,1.32,.42,0x132129,a,110);
      put(ball,light,X-fx*.26,4.25,Z-fz*.26,.4,.4,.4,white,a,0,110,false);
      lamps.push({s,light});
      for(let i=-4;i<=4;i++)put(ground,outline,s.X-fx*6+i*fz,.026,s.Z-fz*6-i*fx,.53,1,2.4,white,a,0,140,false);
    }
  }
  const walkers=pedestrians(scene,paths);
  function regions(rows,mat,bank){
    const vertices=[];
    for(const path of rows){
      const poly=[];
      for(let i=0;i<path.length;i+=2){
        const j=(i+2)%path.length;
        poly.push(new T.Vector2(path[i],path[i+1]));
        if(bank)roads.wall(path[i],path[i+1],path[j],path[j+1],'bank');
      }
      for(const tri of T.ShapeUtils.triangulateShape(poly,[]))
        for(const k of tri)vertices.push(poly[k].x,bank?-.031:-.049,poly[k].y);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();mat.side=T.DoubleSide;scene.add(new T.Mesh(geo,mat));
  }
  regions(theme.data.parks,new T.MeshLambertMaterial({color:0x729850}),false);
  regions(theme.data.water,new T.MeshStandardMaterial({color:dubai?0x0b9eb6:0x35698a,metalness:.39,roughness:.2}),true);
  for(const station of stations)fuel(station.x,station.z);
  for(const h of houses){
    const x=h.x,z=h.z;
    b(x,1.4,z,.15,2.8,.15,iron);
    const sign=signage(0,false),map=sign.map,c=map.image.getContext('2d');
    c.fillStyle='#194844';c.fillRect(0,0,512,96);c.fillStyle='#fff';c.textAlign='center';c.font='bold 49px Arial';
    h.markOwned=owned=>{
      h.owned=owned;
      c.fillStyle=owned?'#306826':'#194844';c.fillRect(0,0,512,96);
      c.fillStyle='#fff';c.fillText(owned?'МОЙ ДОМ':'ДОМ   /   '+h.price+' ₵',256,51);
      map.needsUpdate=true;
    };
    h.markOwned(false);
    put(cube,sign,x,2.55,z,4.7,.89,.16,white,h.stop.yaw+Math.PI/2,0,130);
  }
  const [tx,tz]=theme.track;
  put(ground,asphalt,tx,.025,tz,97,1,97,white,0,0,360,false);
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36,X=tx+Math.sin(a)*44,Z=tz+Math.cos(a)*44;
    b(X,.14,Z,3.9,.2,.6,i%2?white:0xe74616,a,230);
    if(i%3===0)put(cone,clay,X,.54,Z,.45,.84,.45,0xff6911,0,0,170);
    for(const r of [20,32])put(ground,outline,tx+Math.sin(a)*r,.042,tz+Math.cos(a)*r,r*.066,1,.22,white,a,0,150,false);
  }
  const {mosque}=landmarks({b,put,cube,ball,clay,trim,cone,post,collider,green});
  sights(id,{b,put,cube,ball,clay,trim,cone,post,glassWall,wall:roads.wall,mosque});
  for(const sign of [-1,1])for(let n=-1950;n<2000;n+=100){
    b(1991*sign,.56,n,1,1.15,100,stone);b(n,.56,1991*sign,100,1.15,1,stone);
  }
  function lighting(theme,night,weather,sun,hemi,renderer) {
    const wet=weather==='rain', snow=weather==='snow',cloudy=wet||snow;
    green.lighting(night,snow,cloudy);
    windows.emissiveIntensity=night?1.06:.10;
    windows.envMapIntensity=night?.08:.34;
    glassWall.envMapIntensity=night?.08:.52;
    const u=sky.uniforms;
    const horizon=night?(wet?0x253043:0x28395b):(wet?0x9ba8b0:snow?0xdde3e9:theme.horizon);
    u.horizon.value.setHex(horizon);
    u.zenith.value.setHex(night?0x040d23:wet?0x526473:snow?0x91aac6:theme.sky);
    u.night.value=+night;u.cloud.value=+cloudy;
    scene.fog.color.setHex(horizon);
    hemi.color.setHex(night?0x95b8ff:0xe4f2ff);
    hemi.groundColor.setHex(night?0x656190:0xc9bca7);
    hemi.intensity=night?.84:cloudy?1.65:1.53;
    sun.color.setHex(night?0x8fb1ff:cloudy?0xeaf5ff:theme.sun);
    sun.intensity=night?.49:cloudy?.94:2.45;
    renderer.toneMappingExposure=night?1.14:1.04;
    stoneWall.emissiveIntensity=glassWall.emissiveIntensity=night?1.6:0;
    glow.opacity=night?.48:0;
    outline.color.setHex(night?0xb4bac8:0xffffff);
    trim.color.setScalar(night?1.75:.9);
    asphalt.shininess=wet?45:9;
    asphalt.specular.setHex(wet?0x777d84:0x111111);
    asphalt.color.setHex(snow?0xffffff:wet?0x989ab0:0xcad0d5);
    if(snow)asphalt.color.multiplyScalar(2.35);
  }
  let previous=-1;
  function update(target,camera,time,quality,weather,sun) {
    const {x,z}=target;
    around(x,z,quality);buildings(x,z,quality);walkers(x,z,time,quality);
    green.update(x,z,time,quality);
    sky.dome.position.copy(camera.position);
    scene.fog.near=weather==='sun'?60:25;
    scene.fog.far=Math.min(weather==='rain'?195:weather==='snow'?156:360,{low:196,medium:264,high:345}[quality]);
    sun.position.set(x-44,62,z+45);
    sun.target.position.set(x,0,z);
    if(Math.floor(time)!==previous){
      previous=Math.floor(time);
      for(const {s,light} of lamps)light.color.setHex(red(time,s)?0xff3316:0x1dfa89);
    }
  }
  parent.add(sun.target);
  Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:195});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00042;sun.shadow.normalBias=.045;
  function dispose(){
    parent.remove(scene);
    const resources=new Set([scene.environment]);
    scene.traverse(m=>{
      if(!m.isMesh)return;
      if(m.isInstancedMesh)resources.add(m);
      if(!shared.has(m.geometry))resources.add(m.geometry);
      if(!shared.has(m.material)){
        resources.add(m.material);
        for(const tex of Object.values(m.material))if(tex?.isTexture)resources.add(tex);
      }
    });
    resources.forEach(o=>o.dispose());
    if(parent.environment===scene.environment)parent.environment=null;
    scene.clear();
  }
  return {reflection:scene.environment,contact:roads.contact,lighting,update,points,stations,houses,plan:plan(theme),theme,roads,id,dispose,ready:Promise.all(ready)};
}
