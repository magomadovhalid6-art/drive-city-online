import {expand} from './expansion.js?v=1.9';
import * as T from '../vendor/three.js';
import {landmarks} from "./landmarks.js?v=1.9";
import {randomSeries,phaseAt,signal,districts} from './traffic.js?v=1.9';
import {planting} from "./planting.js?v=1.9";
import {model} from "./assets.js?v=1.9";
import {painted,showcases,streetSurface,facade,halo,environment} from './materials.js?v=1.9';

const colors=[0xe1c4ae,0xf5e1c4,0xf3ede2,0xc68868,0xa8bcc5,0xc5cbbe];
const stone=0xc7c3b9, iron=0x374251, white=0xf6f3e6;
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
const side=7.6;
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
  const scene=new T.Group(),theme=districts[id],roads=theme.grid;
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
  const pavement=new T.MeshLambertMaterial({map:paving});
  const clay=new T.MeshLambertMaterial(), outline=new T.MeshBasicMaterial();
  const stoneWall=facade(false),glassWall=facade(true);
  const shopSigns=signNames.map((_,i)=>signage(i,dubai));
  const points=[],parks=[], lamps=[];
  const sky=environment(scene);parent.environment=scene.environment;
  const asphalt=streetSurface();
  const surface=new T.Mesh(new T.PlaneGeometry(3100,3100),asphalt);
  surface.position.z=300;
  surface.rotation.x=-Math.PI/2;
  surface.receiveShadow=true;
  scene.add(surface);
  const glow=halo(0xffcb77,.56,true);
  const shade=halo(0x101514,.50,false);
  const bulb=new T.MeshBasicMaterial({color:0xfff8dc,toneMapped:false});
  const trim=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const b=(x,y,z,w,h,d,c,yaw=0,r=0)=>put(cube,clay,x,y,z,w,h,d,c,yaw,0,r);
  const flat=(x,z,w,d,c,y=.026,r=180)=>put(ground,clay,x,y,z,w,1,d,c,0,0,r,false);
  const mark=(x,z,w,d,c=white)=>put(ground,outline,x,.024,z,w,1,d,c,0,0,215,false);
  const grid=new Map();
  function collider(x,z,w,d){
    const c={x,z,halfX:w/2,halfZ:d/2};
    // Учитываем радиус машины на границе ячейки.
    for(let i=Math.floor((x-w/2-3.5)/40);i<=Math.floor((x+w/2+3.5)/40);i++)
      for(let j=Math.floor((z-d/2-3.5)/40);j<=Math.floor((z+d/2+3.5)/40);j++){
        const key=i*1000+j;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(c);
      }
  }
  const empty=[];
  const nearby=(x,z)=>grid.get(Math.floor(x/40)*1000+Math.floor(z/40))||empty;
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

  function building(x,z,w,d,h,office,c,yaw=0) {
    const mat=office?glassWall:stoneWall;
    put(cube,mat,x,3.7+(h-3.7)/2,z,w,h-3.7,d,c,yaw);
    put(cube,windows,x,1.99,z,w-.14,3.74,d-.14,white,yaw);
    b(x,.34,z,w+.12,.38,d+.12,0x5a6263,yaw,130);
    if(office){
      const frame=0xc7d1d5;
      for(const s of [-1,1]){
        for(const t of [-1,1])b(x+s*w*.49,h*.5,z+t*d*.49,.47,h,.47,frame,0,140);
        if(w>20)for(let k=-1;k<=1;k++)b(x+s*w*.5,h*.5+1.92,z+k*d*.29,.36,h-3.85,.31,frame,0,114);
      }
    }
    b(x,h+.22,z,w+.45,.56,d+.45,office?0x657987:stone,yaw);
    b(x,3.91,z,w+.75,.32,d+.75,0xe7e4dc,yaw);
    if(h<27) b(x,h+1.2,z,w*.54,2,d*.51,0x878987,yaw);
    if(h>38) {
      put(cube,trim,x,h+.55,z,w+.38,.31,d+.38,pick(rng,[0x84e0ff,0xffc278,0xeee9da]),yaw);
      b(x,h+1.15,z,w*.62,1.85,d*.62,0x486175,yaw);
    }
    if(!office && h>=14) for(const side of [-1,1]){
      for(let level=7;level<h-1;level+=7){
        b(x+side*(w*.5+.4),level,z,.95,.18,d*.55,0xf3eddc,0,98);
        b(x+side*(w*.5+.8),level+.49,z,.1,.69,d*.55,0x607680,0,98);
        b(x+side*(w*.5+.8),level+.92,z,.12,.09,d*.55,0xeeeeea,0,94);
        for(const tz of [-.25,0,.25])b(x+side*(w*.5+.8),level+.49,z+d*tz,.12,.84,.12,white,0,76);
      }
    }
    // Входная группа с козырьком, ручками и подсветкой.
    const door=z+d/2;
    b(x,1.56,door,3.2,2.84,.28,iron,0,96);
    for(const s of [-1,1]){
      b(x+s*.71,1.54,door+.153,1.32,2.57,.081,0x39566a,0,96);
      b(x+s*.196,1.38,door+.238,.034,.62,.066,white,0,68);
      b(x+s*1.97,1.68,door+.83,.122,2.95,.122,iron,0,86);
    }
    b(x,3.042,door+.46,4.58,.22,1.694,0x394653,0,100);
    put(cube,bulb,x,2.91,door+.72,2.56,.041,.097,white,0,0,85,false);
    b(x,.226,door+.52,3.48,.122,1.134,0x737e85,0,81);
    if(!office)for(let k=0;k<2;k++){
      const px=x+w*.28,pz=z-d*.5-.245;
      b(px,5.512+k*3.62,pz,1.07,.694,.422,0xe1dfda,0,77);
      for(let n=0;n<3;n++)b(px,5.4+k*3.62+n*.139,pz-.222,.89,.046,.047,iron,0,68);
    }
    collider(x,z,w,d);
    put(ground,shade,x,.204,z,w*1.8,1,d*1.8,0xffffff,0,0,150,false);
  }

  function shop(x,z,w,d,sx,sz,idx) {
    const nx=sx, nz=sz;
    // Две витрины на углу с подсвеченными вывесками.
    for(const alongX of [false,true]){
      const px=alongX?x:x+nx*(w*.5+.15),pz=alongX?z+nz*(d*.5+.15):z;
      const a=alongX?(nz>0?0:Math.PI):(nx>0?Math.PI/2:-Math.PI/2);
      const width=alongX?w:d;
      paintSign(px,3.18,pz,a,idx,6.15);
      for(let i=-2;i<=2;i++){
        const offset=i*width*.19;
        b(px+(alongX?offset:0),1.48,pz+(alongX?0:offset),.21,2.75,.21,stone,0,105);
      }
      b(px,2.58,pz,width*.88,.13,1.25,0x212e38,a,120);
    }
  }

  function park(x,z,w,d,palm) {
    green.lawn(x,z,w,d,true);
    flat(x,z,w,3,0xe3d1af,.215);flat(x,z,3,d,0xe3d1af,.215);
    parks.push({x,z,w,d});
    for(const s of [-1,1])for(const t of [-1,1]){
      tree(x+s*w*.26,z+t*d*.28,1.3,palm);
      b(x+s*4,.7,z+t*4,3,.22,.88,0x875338,0,90);
      b(x+s*4,1.08,z+t*4.39,3,.65,.13,0x83533b,0,90);
      for(const leg of [-1,1])b(x+s*4+leg,.42,z+t*4,.14,.58,.68,iron,0,90);
    }
    put(post,clay,x,.43,z,8.8,.65,8.8,0xe1d9c6,0,0,170);
    put(post,clay,x,.8,z,8,.1,8,0x4bb9c9,0,0,170);
    put(post,clay,x,1.8,z,.32,2.25,.32,0xa3dce6,0,0,145);
    collider(x,z,7,7);
  }

  function fuel(x,z) {
    flat(x,z,33,32,0x939591,.208);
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
    points.push({x,z,label:'АЗС'});
  }

  function garage(x,z,dealer) {
    if(dealer){
      building(x,z,27,22,10,true,0xb9dded);
      shop(x,z,27,22,1,-1,6);
    } else {
      for(let j=0;j<4;j++){
        const y=.45+j*3.2;
        b(x,y,z,28,.44,27,0xb0b2b5);
        b(x,y+.35,z-13.4,28,.45,.24,0x596976);
        for(const s of [-1,1]) for(const t of [-1,0,1])
          b(x+s*13,y+1.58,z+t*12,.52,3.2,.52,stone);
      }
      paintSign(x,6.2,z-13.66,Math.PI,8);
      collider(x,z,28,27);
    }
    points.push({x,z,label:dealer?'Автосалон':'Паркинг'});
  }

  const sites=landmarks({b,put,cube,ball,clay,trim,cone,post,glassWall,collider,points,building,green,paintSign});
  const river=new T.MeshStandardMaterial({color:dubai?0x11879f:grozny?0x377c80:0x42647c,
    roughness:.2,metalness:.43,normalMap:asphalt.normalMap,normalScale:new T.Vector2(.27,.29)});
  function waterfront(x,z,w,d){
    const across=theme.axis==='z';
    const W=w-(across?1:13),D=d-(across?13:1);
    put(ground,river,x,.061,z,W,1,D,0xffffff,0,0,450,false);
    water.push({x,z,w:W,d:D});collider(x,z,W,D);
    for(const s of [-1,1]){
      const X=x+s*(W/2+.63),Z=z+s*(D/2+.63);
      b(X,.38,z,1.3,.76,D+2,stone);b(x,.38,Z,W,.76,1.3,stone);
      b(X,.91,z,.16,.13,D,iron);b(x,.91,Z,W,.13,.16,iron);
      for(let k=-D/2;k<D/2;k+=5)b(X,.82,z+k,.13,.25,.13,iron);
      for(let k=-W/2;k<W/2;k+=5)b(x+k,.82,Z,.13,.25,.13,iron);
      if(across)for(let k=-W/2+6;k<W/2;k+=18)tree(x+k,Z+s*3,1,false);
      else for(let k=-D/2+6;k<D/2;k+=18)tree(X+s*3,z+k,1,dubai);
    }
    if(dubai && z===50)sites.sail(x,z);
    else if(dubai || Math.abs(x)<160){
      for(const s of [-1,1]){
        const X=x+s*W*.27,Z=z+s*D*.27;
        b(X,.72,Z,5,1.48,15,white);b(X,1.9,Z,4,1.2,9,0x354858);
        b(X,2.6,Z,4.2,.25,9.3,white);b(X,4.25,Z,.15,4,.15,iron);
      }
    }
  }

  function yard(x,z,w,index){
    // Проезд проходит по свободной полосе между четырьмя углами квартала.
    const offset=w*.25;
    flat(x+offset,z,w*.5,5.54,0x64686b,.229,103);
    flat(x,z-8,10.51,17.5,0x686b6b,.232,109);
    for(let i=-1;i<=1;i++){
      const u=x+i*3.23;
      flat(u,z-13,2.18,.136,white,.245,92);
      flat(u-1.615,z-10.6,.108,5,white,.245,92);
      if((index+i)%3!==0)continue;
      const sedan=index%2?'silver-sedan-car':'black-sedan-car';
      placeModel(sedan,index%2?4.74:4.79,'z',u,.243,z-10.6,0,1,95);
      collider(u,z-10.6,1.96,4.8);
      put(ground,shade,u,.25,z-10.6,3.92,1,6.92,white,0,0,88,false);
    }
    flat(x+4.845,z-10.6,.108,5,white,.245,92);
    green.lawn(x,z+10,8.85,11);
    for(const s of [-1,1]){
      const px=x+s*2.42,pz=z+5.98;
      for(const y of [.65,1.04])b(px,y,pz+(y>.8?.257:0),2.45,y>.8?.36:.104,y>.8?.093:.62,0x9b6947,0,70);
      for(const k of [-1,1])b(px+k*.93,.56,pz+.178,.103,.78,.129,iron,0,63);
      collider(px,pz,2.45,.65);
      const bx=x+s*4.35;
      b(bx,.652,z+3.65,.512,.90,.512,iron,0,68);
      b(bx,1.13,z+3.65,.54,.087,.54,0x72a580,0,68);
    }
    b(x,.453,z+11.5,4.4,.512,4.4,0xcc995d,0,86);
    b(x,.721,z+11.5,4.16,.054,4.17,0xe8cd97,0,81);
    collider(x,z+11.5,4.4,4.4);
  }
  function drains(x,z,alongX){
    const dx=alongX?0:1,dz=alongX?1:0;
    put(post,clay,x+dx*1.45,.017,z+dz*1.45,.89,.021,.89,0x24272a,0,0,85,false);
    put(post,clay,x+dx*1.45,.032,z+dz*1.45,.738,.014,.738,0x515051,0,0,82,false);
    for(const s of [-1,1]){
      const X=x+dx*6.66*s,Z=z+dz*6.66*s;
      flat(X,Z,alongX?.96:.49,alongX?.49:.96,0x232729,.028,92);
      for(let j=-3;j<4;j++)flat(X+dz*j*.114,Z+dx*j*.114,alongX?.037:.491,alongX?.491:.037,0x595c5e,.036,67);
    }
  }
  // Каждый квартал отступает от осей обеих улиц на одну и ту же величину.
  // Никакие дома, бордюры и деревья не перекрывают сквозной проезд.
  for(let i=1;i<roads.length;i++)for(let j=1;j<roads.length;j++){
    const left=roads[i-1],bottom=roads[j-1],right=roads[i],top=roads[j];
    const x=(left+right)/2,z=(bottom+top)/2,w=right-left-2*side,d=top-bottom-2*side;
    const city=0,palm=dubai;
    const wet=(theme.axis==='z'?bottom:left)===theme.river;
    if(wet)waterfront(x,z,w,d);
    else {
      const central=Math.abs(z)<180 && Math.abs(x-city)<180;
      b(x,.032,z,w,.29,d,palm?0xcfbfa4:0xb0b2af);
      put(ground,pavement,x,.19,z,w-1,1,d-1,palm?0xe3d0b6:0xc8c6bf,0,0,240,false);
      const plaza=left===0 && bottom===0, towers=grozny&&right===0&&bottom===0;
      if(plaza || towers){
        if(towers)sites.complex();
        else if(dubai)sites.khalifa();
        else if(grozny)sites.mosque();
        else sites.kremlin();
      }else for(const sx of [-1,1])for(const sz of [-1,1]){
        const u=x+sx*(w*.5-21),v=z+sz*(d*.5-21);
        if(id==='moscow'&&left===0&&bottom===200&&sz<0){
          if(sx<0){
            for(let k=0;k<15;k++){
              put(cube,glassWall,u,4+k*7,v,20,7.1,17,0xbbdefc,k*.08);
              b(u,7.4+k*7,v,20.3,.23,17.3,0xdbe3e8,k*.08);
            }
            collider(u,v,24,24);points.push({x:u,z:v,label:'Москва-Сити'});
          }else building(u,v,22,22,130,true,0xe6c094);
          continue;
        }
        if(Math.abs(u-city+28.6)<1 && Math.abs(v-28.6)<1){fuel(u,v);continue;}
        if(Math.abs(u-city-28.6)<1 && Math.abs(v+28.6)<1){park(u,v,35,36,palm);continue;}
        if(Math.abs(u-city+28.6)<1 && Math.abs(v+71.4)<1){garage(u,v,true);continue;}
        if(Math.abs(u-city+71.4)<1 && Math.abs(v-71.4)<1){garage(u,v,false);continue;}
        if(!dubai && central && Math.abs(v)>60 && Math.abs(u-city)<132 && (sx===sz || Math.abs(v)>100)){
          const villa=Math.abs(v)>120 && sx!==sz;
          const height=villa?13.4:27;
          placeModel(villa?'modern-house':'modern-apartment-building',height,'y',u,.19,v,sx<0?-Math.PI/2:Math.PI/2,1,240);
          collider(u,v,villa?21:16,20);
          put(ground,shade,u,.207,v,35,1,35,0xffffff,0,0,150,false);
          continue;
        }
        if(rng()<.095 && !central) {park(u,v,32,32,palm);continue;}
        const office=rng()<(palm?.84:grozny?.11:.32);
        const high=office?(palm?32:central?22:14)+rng()*(palm?69:35):10+rng()*(grozny?9:21);
        const bw=21+rng()*9,bd=21+rng()*9;
        building(u,v,bw,bd,high,office,office?pick(rng,[0xbdd3df,0xfdf7f0,0xa3c5ec]):pick(rng,grozny?[0xffecd0,0xf4c794,0xe8c299,0xeed7bf]:colors));
        if(central || rng()<.32)shop(u,v,bw,bd,sx,sz,Math.floor(rng()*6));
      }
      const courtyard=!plaza&&!towers&&w<=110&&d<=110;
      if(courtyard)yard(x,z,w,i*13+j);
      if(w>110 || d>110) park(x,z,w>110?w-85:16,d>110?d-85:16,palm);
      for(const s of [-1,1]) {
        const curbX=x+s*(w*.5-2),curbZ=z+s*(d*.5-2);
        const main=Math.abs(curbX-city)<12 && Math.abs(z)<100;
        for(let v=bottom+18;v<top-13;v+=16){
          const forecourt=Math.abs(curbX-city)<12 && v>11 && v<44;
          if(!(courtyard&&s===1&&Math.abs(v-z)<5)&&!forecourt && !(main && s>0 && v===-34) && !(central && s<0 && v===z)) {
            tree(curbX,v,.89+rng()*.35,palm);
            green.lawn(curbX,v,2.9,main?11.9:6.5);
          }
        }
        for(let u=left+20;u<right-11;u+=20){
          tree(u,curbZ,.85+rng()*.34,palm);
          green.lawn(u,curbZ,10,2.8);
        }
        if(main && s>0 && z===-50) {
          flat(curbX,-34,3.75,14.4,0x5b6066,.214,115);
          for(const v of [-41,-34,-27])flat(curbX,v,3.75,.12,white,.22,115);
          for(const [name,len,v] of [['black-sedan-car',4.79,-37.4],['silver-sedan-car',4.74,-30.5]]){
            placeModel(name,len,'z',curbX,.226,v,0,1,125);
            put(ground,shade,curbX,.233,v,3.84,1,7.13,0xffffff,0,0,100,false);
            collider(curbX,v,1.98,len);
          }
        }
        for(let v=bottom+28;v<top-13;v+=32){ if(courtyard&&s===1&&Math.abs(v-z)<4)continue;lamp(curbX+s*.95,main && s>0 && v===-40?-44:v,s); }
        // Разметка вдоль бордюра и оси, с разрывами у перекрёстков.
        mark(x+s*(w*.5+.63),z,.13,d-.8);
        mark(x,z+s*(d*.5+.63),w-.8,.13);
      }
      if(central && !plaza && !towers){
        const xx=left+11.4;
        b(xx,3.05,z,2.75,.21,6.6,iron);
        b(xx+1.23,1.55,z,.15,2.9,6.5,0x567b8b);
        b(xx,.72,z,.78,.21,4,0x875e47);
        for(const s of [-1,1])b(xx-1.18,1.61,z+s*3,.14,3,.14,iron);
        collider(xx,z,2.7,6.5);
      }
    }
    drains(left,z+16,false);drains(x-16,bottom,true);
    for(let v=bottom+17;v<=top-16;v+=9)mark(left,v,.20,4.6);
    for(let u=left+17;u<=right-16;u+=9)mark(u,bottom,4.6,.20);
  }
  points.push({x:water[Math.floor(water.length/2)].x,z:water[Math.floor(water.length/2)].z,label:theme.water});
  // Одинаковая фаза для пары противоположных направлений.
  const lensColors={red:0xff342d,amber:0xffbc21,green:0x32ff89};
  for(let p=0;p<4;p++)for(const horizontal of [false,true]){
    const lights={};
    for(const color in lensColors) lights[color]=new T.MeshBasicMaterial({toneMapped:false});
    lamps.push({p,horizontal,lights});
  }
  for(let i=0;i<roads.length;i++) for(let j=0;j<roads.length;j++) {
    const x=roads[i],z=roads[j];
    for(const s of [-1,1]){
      for(let k=-6;k<=6;k++){
        mark(x+k*1.08,z+s*9.55,.57,2.7);
        mark(x+s*9.55,z+k*1.08,2.7,.57);
      }
      mark(x+s*3.63,z+s*12.65,6.72,.35);
      mark(x+s*12.65,z-s*3.63,.35,6.72);
      for(const horizontal of [false,true]){
        const {lights}=lamps[phaseAt(i,j)*2+Number(horizontal)];
        const dx=horizontal?s:0,dz=horizontal?0:s;
        const u=x+dx*11.9+dz*8.22, v=z+dz*11.9-dx*8.22;
        put(post,clay,u,2.5,v,.17,5,.17,iron,0,0,147);
        const tx=u-dz*.54,tz=v+dx*.54;
        b(tx,4.3,tz,.74,1.99,.45,0x141b22,horizontal?Math.PI/2:0,150);
        b((tx+u)/2,4.4,(tz+v)/2,.65,.12,.12,iron,horizontal?Math.PI/2:0,150);
        for(const [idx,key] of Object.keys(lights).entries()){
          put(ball,lights[key],tx+dx*.23,4.93-idx*.62,tz+dz*.23,.46,.46,.46,0xffffff,0,0,148,false);
        }
      }
    }
  }
  { const x=0;
    for(const z of [-115,-18,81,282]){
      b(x-8.3,3.94,z,.23,7.84,.23,iron);
      b(x-4.32,7.75,z,8.23,.19,.24,iron);
      paintSign(x-3.96,7.58,z-.17,Math.PI,signIndex(x),6.54);
    }
  }
  // Отдельные группы для покрытия и разметки окраин. Городские плитки
  // при быстром переезде могут полностью исчезнуть из области видимости.
  expand({b,put,ground:ground.clone(),cube,clay,trim,cone,glassWall,collider,flat,points,tree,lamp,paintSign,dubai});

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
    asphalt.roughness=wet?.25:.94;
    asphalt.envMapIntensity=night?.12:wet?.95:.26;
    asphalt.color.setHex(snow?0xffffff:wet?0x989ab0:0xcad0d5);
    if(snow)asphalt.color.multiplyScalar(2.35);
  }
  const nightColor=new T.Color(),sunset=new T.Color(0xfbb78b);
  function twilight(t,weather,sun,hemi){
    const u=sky.uniforms,wet=weather==='rain',snow=weather==='snow',cloudy=wet||snow;
    const blend=(color,day,end)=>color.setHex(day).lerp(nightColor.setHex(end),t);
    blend(u.horizon.value,wet?0x9ba8b0:snow?0xdde3e9:theme.horizon,wet?0x253043:0x28395b);
    if(!cloudy)u.horizon.value.lerp(sunset,Math.sin(t*Math.PI)*.74);
    scene.fog.color.copy(u.horizon.value);
    blend(u.zenith.value,wet?0x526473:snow?0x91aac6:theme.sky,0x040d23);
    u.night.value=t;windows.emissiveIntensity=.1+t*.96;glow.opacity=t*.48;
    hemi.intensity=(cloudy?1.65:1.53)*(1-t)+.84*t;
    blend(sun.color,cloudy?0xeaf5ff:theme.sun,0x8fb1ff);
    if(!cloudy)sun.color.lerp(sunset,Math.sin(t*Math.PI));
    sun.intensity=(cloudy?.94:2.45)*(1-t)+.49*t;
  }
  let previous=-1;
  function update(target,camera,time,quality,weather,sun) {
    const {x,z}=target;
    around(x,z,quality);
    green.update(x,z,time,quality);
    sky.dome.position.copy(camera.position);
    scene.fog.near=weather==='sun'?60:25;
    scene.fog.far=Math.min(weather==='rain'?195:weather==='snow'?156:360,{low:196,medium:264,high:345}[quality]);
    sun.position.set(x-44,62,z+45);
    sun.target.position.set(x,0,z);
    if(Math.floor(time)!==previous){
      previous=Math.floor(time);
      for(const {p,horizontal,lights} of lamps){
        const key=signal(time,p,horizontal);
        for(const name in lights)lights[name].color.setHex(name===key?lensColors[name]:0x2d3036);
      }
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
  return {twilight,nearby,lighting,update,parks,points,water,theme,roads,id,dispose,ready:Promise.all(ready)};
}
