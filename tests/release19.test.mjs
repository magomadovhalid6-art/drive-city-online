import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalog,readProfile,defaults,performanceFor} from '../city/profile.js';
import {expand,bounds,places} from '../city/expansion.js';
import {chassis,drive} from '../city/handling.js';
import {transmission,overlaps} from '../city/power.js';
import {saloon,releaseObject} from '../city/saloons.js';
import {disposeShared,grand,pose} from '../city/grand.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {decodeAvatar} from '../city/avatar.js';

test('Версия 1.4 сохраняет деньги, пробег, машины и тюнинг, профиль 1.9 приоритетнее',()=>{
  const storage=new Map(),api={getItem:k=>storage.get(k)};
  const p=readProfile(api);
  p.owned.push('m4');p.selected='m4';p.meters=8622;p.cash=3156;
  p.tunes.m4={paint:0x100025,engine:2,parts:['engine2'],spoiler:true};
  delete p.career;delete p.settings;
  storage.set('drive13',JSON.stringify(p));
  const next=readProfile(api);
  assert.deepEqual(next.owned,p.owned);
  assert.equal(next.meters,8622);
  assert.equal(next.cash,3156);assert.equal(next.selected,'m4');
  assert.equal(next.tunes.m4.engine,2);assert.equal(next.tunes.m4.gears.length,6);
  assert.equal(next.settings.wheel,900);
  next.cash=0;storage.set('drive19',JSON.stringify(next));assert.equal(readProfile(api).cash,0);
  assert.equal(decodeAvatar('1212400').style,2);
});
test('Территория 3000 × 3000 м, ограждения по контуру и доступные точки переезда',()=>{
  const {west,east,south,north}=bounds;
  assert.equal(east-west,3000);assert.equal(north-south,3000);
  const blocks=[],noop=()=>{};
  expand({b:noop,put:noop,flat:noop,points:[],collider:(x,z,w,d)=>blocks.push([x,z,0,w/2,d/2])});
  const hits=(x,z,a=0)=>blocks.some(box=>overlaps(x,z,a,1.04,2.85,...box));
  for(let n=0;n<3000;n+=13){
    for(const z of [south,north])assert.ok(hits(n+west,z));
    for(const x of [west,east])assert.ok(hits(x,n+south));
    if(n>=50&&n<=2950){
      assert.ok(!hits(n+west,1750,Math.PI/2));
      assert.ok(!hits(1450,n+south));
    }
  }
  for(const [name,x,z,a] of places)assert.ok(!hits(x,z,a),name);
});
test('Кузов проходит в узком коридоре только вдоль своей оси',()=>{
  assert.equal(overlaps(0,0,0,.95,2.55,1.4,0,0,.12,3),false);
  assert.equal(overlaps(0,0,Math.PI/2,.95,2.55,1.4,0,0,.12,3),true);
});
test('МКПП, сцепление, остановка двигателя, АКПП и фоторежим',()=>{
  const s=performanceFor('g90',defaults('g90')),q=chassis();
  const gas={gas:1,brake:false,steer:0};
  assert.equal(transmission(q,.1,'D',{...gas,clutch:true},s,true),0);
  assert.ok(q.rpm>4000);
  q.number=4;transmission(q,.1,'D',gas,s,true);
  assert.equal(q.stall,true);
  Object.assign(q,chassis(),{v:22});
  transmission(q,.1,'D',gas,s,false);
  assert.equal(q.number,2);
  const pos={x:1,z:2},before={...q};
  for(let i=0;i<60;i++)drive(q,0,pos,0,gas,'D',s,'sun',[0],()=>false);
  assert.deepEqual(q,before);assert.deepEqual(pos,{x:1,z:2});
});
test('Открываются панели каждого нового семейства и шести обновлённых кузовов',()=>{
  const frames=Object.keys(catalog).filter(id=>catalog[id].frame?.v===0);
  assert.equal(frames.length,21);
  for(const id of frames){
    const car=saloon(id,defaults(id),new Set()),panels=car.userData.panels;
    pose(car,{doors:true,bonnet:true,boot:true,glass:true});
    assert.notEqual(panels.doorLF.rotation.y,0,id);assert.ok(panels.bonnet.rotation.x<0,id);
    assert.ok(panels.boot.rotation.x>0,id);assert.equal(panels.glassRF.visible,false,id);
    pose(car);assert.equal(panels.glassRF.visible,true,id);releaseObject(car);
  }
});
test('BMW M5 G90 загружается из поставляемого GLB с независимыми колёсами и дверями',async()=>{
  const bytes=await readFile(new URL('../city/assets/m5-g90.glb',import.meta.url));
  // Подменяем только декодирование встроенных текстур, у Node нет ImageBitmap.
  globalThis.self=globalThis;globalThis.window={};
  globalThis.createImageBitmap=async blob=>{assert.ok(blob.size);return {width:1,height:1}};
  try{
    const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const car=await grand({loadAsync:async()=>gltf},defaults('g90'),new Set());
    const {wheels,panels}=car.userData;
    assert.equal(wheels.length,4);
    pose(car,{doors:true,bonnet:true,boot:true});
    for(const name of ['doorLF','doorRF','doorLR','doorRR'])assert.ok(Math.abs(panels[name].rotation.y)>.9);
    pose(car);assert.equal(panels.boot.rotation.x,0);disposeShared(car);
  }finally{delete globalThis.window;delete globalThis.self;delete globalThis.createImageBitmap}
});
