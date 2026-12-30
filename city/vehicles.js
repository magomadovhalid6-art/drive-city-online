import * as T from '../vendor/three.js';
import {halo} from './materials.js?v=1.9';
import {model} from './assets.js?v=1.9';

// Длина, высота задних фонарей и положение по ширине кузова в метрах.
const types=[
  ['red-sports-car',4.50,.75,.73],
  ['realistic-modern-car',4.64,.88,.72],
  ['1990s-boxy-suv',4.58,.82,.83],
  ['yellow-taxi',4.54,.86,.70],
  ['silver-sedan-car',4.74,.85,.74],
  ['black-sedan-car',4.79,.87,.71],
  ['1980s-boxy-sedan',4.40,.73,.67],
  ['1990s-family-sedan',4.50,.79,.67]
];

export const carTypes=types.map(([name,length,y,x])=>({name,length,tail:[x,y,length*.51]}));
export function vehicleFactory(scene) {
  const shadow=halo(0x040509,.95,false);
  const cast=halo(0xfff4bf,.4,true);
  const unit=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const hot=new T.MeshBasicMaterial({color:0xff2d12,toneMapped:false});
  const cool=new T.MeshBasicMaterial({color:0xa00906,toneMapped:false});
  const front=new T.MeshBasicMaterial({color:0xfffad7,toneMapped:false});
  const lens=new T.SphereGeometry(1,7,4);
  const pool=[], models=[];
  const loaded=Promise.allSettled(types.map(async ([name,length],i)=>{
    const data=await model(name,length);
    models[i]=data;
    return data;
  })).then(results=>{
    if(!models.some(Boolean))throw Error('Модели трафика не загрузились');
    return results.filter(r=>r.status==='fulfilled').length;
  });

  function make(index) {
    const group=new T.Group();
    const contact=new T.Mesh(unit,shadow);
    contact.position.y=.046;contact.scale.set(3.65,1,6.9);
    const beam=new T.Mesh(unit,cast);
    beam.position.set(0,.049,4.65);beam.scale.set(4.65,1,6.8);
    group.add(contact,beam);
    scene.add(group);
    return {group,beam,lights:[],index:index%types.length};
  }
  function setup(v,k,data) {
    v.body=new T.Mesh(data.Near,data.mat);
    v.body.receiveShadow=true;
    v.group.add(v.body);
    v.data=data;
    const [,length,y,x]=types[k];
    for(const s of [-1,1]){
      const tail=new T.Mesh(lens,cool),head=new T.Mesh(lens,front);
      tail.scale.set(.173,.046,.075);
      head.scale.set(.16,.05,.075);
      tail.position.set(s*x,y,-length*.477);
      head.position.set(s*x,.69,length*.458);
      v.group.add(tail,head);
      v.lights.push({tail,head});
    }
  }
  function sync(cars,driver,night,visibility,quality) {
    for(const data of models)if(data)data.mat.envMapIntensity=night?.31:.82;
    for(let i=0;i<cars.length;i++){
      const state=cars[i];
      const v=pool[i]??=make(i);
      const distance=Math.hypot(state.x-driver.x,state.z-driver.z);
      const data=models[v.index] || models.find(Boolean);
      v.group.visible=!!data && distance<visibility;
      if(!v.group.visible) continue;
      if(!v.body)setup(v,models.indexOf(data),data);
      if(v.data!==data){
        v.group.remove(v.body);
        for(const {tail,head} of v.lights)v.group.remove(tail,head);
        v.lights.length=0;
        setup(v,v.index,data);
      }
      const near=distance<(quality==='low'?22:quality==='medium'?36:48);
      v.body.geometry=near?data.Near:data.Far;
      v.body.castShadow=near;
      v.group.position.set(state.x,0,state.z);
      v.group.rotation.y=state.yaw;
      for(const {tail,head} of v.lights){
        tail.visible=distance<78 && (state.brake||night);
        tail.material=state.brake?hot:cool;
        head.visible=night && distance<96;
      }
      v.beam.visible=night && distance<85;
    }
    for(let k=cars.length;k<pool.length;k++)pool[k].group.visible=false;
  }
  return {sync,shadow,unit,loaded};
}
