import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.js';
import {cities,streets,spawn} from '../city/streets.js';
import {places} from '../city/places.js';
import {useFuel,fill,buy,air,tank} from '../city/economy.js';
import {readProfile,catalog,defaults,performanceFor} from '../city/profile.js';
import {carTypes} from '../city/vehicles.js';
import {combo,deform,restore} from '../city/impact.js';
import {chassis,drive} from '../city/handling.js';
const profile=p=>readProfile({getItem:k=>k==='drive13'&&p?JSON.stringify(p):null});

test('Каждой машине соответствует своя непустая GLB-модель с геометрией',()=>{
  const geometry=new Set();
  for(const [id,c] of Object.entries(catalog)){
    const generated=c.length||id==='benz'||id==='bmw';
    const name=generated?'city/assets/'+id:id==='priora'?'priora-city':'city/assets/'+carTypes[c.type].name;
    const buffer=readFileSync(new URL('../'+name+'.glb',import.meta.url));
    assert.equal(buffer.toString('ascii',0,4),'glTF');
    assert.equal(buffer.readUInt32LE(4),2);
    assert.equal(buffer.readUInt32LE(8),buffer.length);
    const json=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
    assert.ok(json.meshes.length&&json.meshes.every(m=>m.primitives.length>0),id);
    if(generated)assert.equal(json.nodes.filter(n=>n.name.startsWith('Wheel')&&n.extras.radius>0).length,4,id);
    geometry.add(buffer.subarray(20+buffer.readUInt32LE(12)).toString('base64'));
  }
  assert.equal(geometry.size,16);
});
for(const theme of Object.values(cities))test(theme.label+' — границы в метрах, точки старта, АЗС и недвижимость',()=>{
  const net=streets(theme),{stations,houses}=places(net);
  for(const axis of ['x','z']){
    const coords=net.edges.flatMap(s=>[s[axis],s[axis.toUpperCase()]]);
    assert.equal(Math.max(...coords),2000);assert.equal(Math.min(...coords),-2000);
  }
  for(const pad of [true,false]){
    const s=spawn(theme,0,pad);assert.ok(net.edge(s.x,s.z)<-1);assert.equal(net.contact(s.x,s.z),null);
  }
  assert.ok(stations.length>=4);assert.equal(houses.length,4);
  for(const {stop} of [...stations,...houses])assert.ok(net.edge(stop.x,stop.z)<-2);
  const p=profile(),before=p.cash;
  assert.equal(buy(p,theme.label,houses[3]),false);
  assert.ok(buy(p,theme.label,houses[0]));
  const saved=profile(p);
  assert.equal(buy(saved,theme.label,houses[0]),false);
  assert.equal(saved.cash,before-houses[0].price);
});
test('Раздельные баки, пустой бак, недостаточный баланс, полная и частичная заправка',()=>{
  const p=profile(),t=p.tunes.priora;
  useFuel(t,1e6,true,25,625);assert.equal(t.fuel,0);
  assert.equal(profile(p).tunes.priora.fuel,0);assert.equal(p.tunes.m4.fuel,tank);
  p.cash=120;assert.equal(fill(p,t,10,false),false);assert.equal(fill(p,t,55,true),false);
  assert.equal(fill(p,t,10,true),true);assert.equal(t.fuel,10);assert.equal(p.cash,0);
  p.cash=540;assert.ok(fill(p,t,tank,true));assert.equal(t.fuel,tank);assert.equal(p.cash,0);
  assert.equal(fill(p,t,1,true),false);
});
test('Пневма по осям и настройки выпуска сохраняются отдельно для каждой машины',()=>{
  const p=profile();Object.assign(p.tunes.priora,{ride:'air',front:-8,rear:10,outlet:'quad',diameter:105});
  const q=profile(p);
  assert.deepEqual(air(q.tunes.priora),[-.08,.1]);assert.deepEqual(air(q.tunes.bmw),[0,0]);
  assert.equal(q.tunes.priora.outlet,'quad');assert.equal(q.tunes.priora.diameter,105);
});
test('Занос, множитель, фиксация очков, потеря серии при ударе',()=>{
  const score=combo(),stats=performanceFor('m4',{...defaults('m4'),slide:2});
  const q={...chassis(),v:18},pos={x:0,z:0};
  let yaw=0,peak=0;
  for(let i=0;i<60;i++){
    yaw=drive(q,1/60,pos,yaw,{gas:true,steer:.96,handbrake:i<8},'D',stats,'sun',{},()=>false).yaw;
    peak=Math.max(peak,q.slip);
  }
  assert.ok(peak>12&&peak<82);
  assert.equal(score(2.2,15,peak,false).multi,2);
  assert.ok(score(1.5,4,0,false).bank>0);assert.equal(score(1.5,4,0,false).bank,0);
  score(.6,21,30,false);assert.equal(score(.1,10,24,true).points,0);
  assert.equal(score(2,0,0,false).bank,0);
});
test('Удар с передней стороны, изоляция геометрии и полное восстановление',()=>{
  const q={...chassis(),v:22};
  const {hit,impact}=drive(q,.1,{x:0,z:0},0,{steer:0},'D',performanceFor('m4',defaults('m4')),'sun',{},()=>({nx:0,nz:-1,end:1.32}));
  assert.ok(impact>20&&hit.z>0&&q.v<0);
  const geometry=new T.BoxGeometry(1.8,1.3,4,8,8,8).translate(0,.66,0);
  const car=new T.Mesh(geometry),before=geometry.attributes.position;
  deform(car,hit,impact);const after=car.geometry.attributes.position;
  let changed=0;
  for(let i=0;i<before.count;i++){
    if(before.getZ(i)===after.getZ(i))continue;
    assert.ok(before.getZ(i)>1.2&&after.getZ(i)<before.getZ(i));changed++;
  }
  assert.ok(changed>0);restore(car);assert.equal(car.geometry,geometry);
});
test('Кадр с нулевым временем после сброса часов не ломает наклон кузова',()=>{
  const q=chassis(),p={x:115,z:-175},stats=performanceFor('priora',defaults('priora'));
  for(const dt of [0,.03,0,0,.01,.03]){
    const result=drive(q,dt,p,-1.315,{steer:0,gas:true},'D',stats,'sun',{},()=>false);
    assert.ok(Object.values(q).every(Number.isFinite));
    assert.ok(Number.isFinite(result.yaw)&&Number.isFinite(p.x));
    if(!dt)assert.equal(result.distance,0);
  }
});
