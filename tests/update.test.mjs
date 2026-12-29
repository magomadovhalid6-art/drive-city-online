import {streets,spawn} from '../city/streets.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,readProfile,performanceFor,install,earn,trade} from '../city/profile.js';
import {Room,roomKey} from '../server/room.mjs';
import {districts,createTraffic} from '../city/traffic.js';

const storage=values=>({getItem:k=>values[k]??null});
test('Гараж, перенос прогресса и сохранение нулевого баланса',()=>{
  const p=readProfile(storage({dco_driver:'Тест',dco_selected_car:'taxi',dco_tuning:'{"glass":"dark"}',dco_money:'10000'}));
  assert.equal(p.cash,60000);
  assert.equal(p.driver,'Тест');assert.equal(p.selected,'taxi');assert.equal(p.tunes.taxi.glass,'dark');
  assert.equal(p.owned.length,9);
  p.cash=0;
  assert.equal(readProfile(storage({drive13:JSON.stringify(p)})).cash,0);
});
test('Рынок, двойная покупка, выбор машины после продажи и начисление за пробег',()=>{
  const p=readProfile(storage({}));
  assert.ok(trade(p,'bmw',true));assert.equal(p.cash,8000);
  assert.ok(!trade(p,'bmw',true));assert.ok(!trade(p,'benz',true));
  assert.ok(!trade(p,'priora',false));assert.equal(p.cash,8000);
  assert.ok(trade(p,'bmw',false));assert.equal(p.selected,'priora');
  assert.equal(p.cash,35300);assert.ok(!trade(p,'bmw',false));
  assert.equal(earn(p,249.75),0);assert.equal(earn(p,.25),500);assert.equal(earn(p,500),1000);
  assert.equal(p.cash,36800);assert.equal(earn(p,-90),0);assert.equal(p.meters,750);
});
test('Оплаченная деталь остаётся доступной на своей машине и влияет на вождение',()=>{
  const p=readProfile(storage({})),t=p.tunes.priora,base=performanceFor('priora',t);
  assert.ok(install(p,'engine',2));assert.equal(p.cash,40500);
  assert.ok(install(p,'engine',0));assert.ok(install(p,'engine',2));
  assert.equal(p.cash,40500);assert.equal(p.tunes.taxi.engine,0);
  for(const key of ['turbo','grip','brakes'])assert.ok(install(p,key,2));
  const result=performanceFor('priora',t);
  for(const key of ['hp','max','accel','braking','steer'])assert.ok(result[key]>base[key]);
  for(const id in catalog)assert.ok(Number.isFinite(performanceFor(id,p.tunes[id]).accel));
});
test('У городов независимые дорожные сетки, реки и комнаты',()=>{
  const keys=new Set(),grids=new Set();
  for(const [id,d] of Object.entries(districts)){
    const k=roomKey(new URL('ws://localhost/ws?map='+id+'&room=evening'));
    assert.ok(k);keys.add(k);grids.add(d.data.origin.join(','));
    const net=streets(d);
    assert.ok(d.data.water.length&&net.nodes.size>50);
    for(const n of [0,22,44,66])assert.equal(createTraffic(n,net,spawn(d,0,false)).cars.length,n);
  }
  assert.equal(keys.size,4);assert.equal(grids.size,4);
  assert.equal(roomKey(new URL('ws://localhost/ws?map=missing')),null);
  assert.equal(roomKey(new URL('ws://localhost/ws?map=dubai&room=..')),null);
});
class Peer extends EventTarget{
  received=[];
  send(s){this.received.push(JSON.parse(s))}
  close(){this.dispatchEvent(new Event('close'))}
  move(s){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(s)}))}
}
test('Два участника получают разные места, позиции и уход соседа',()=>{
  const r=new Room(),one=new Peer(),two=new Peer();
  r.connect(one,'a');r.connect(two,'b');
  assert.notEqual(one.received[0].slot,two.received[0].slot);
  one.move({type:'state',name:'test',x:-4,z:9,yaw:.7,car:'bmw',id:'b'});
  assert.equal(two.received.at(-1).players[0].id,'a');
  assert.equal(two.received.at(-1).players[0].car,'bmw');
  one.close();assert.deepEqual(two.received.at(-1).players,[]);
  two.close();assert.equal(r.players.size,0);
});
test('Комната ограничена 12 водителями и после выхода освобождает место',()=>{
  const room=new Room(), clients=Array.from({length:13},()=>new Peer());
  clients.forEach((ws,i)=>room.connect(ws,'user'+i));
  assert.equal(room.players.size,12);
  const slots=clients.slice(0,12).map(ws=>ws.received[0].slot);
  assert.equal(new Set(slots).size,12);
  assert.equal(clients[12].received.length,0);
  clients[3].close();
  const next=new Peer();
  room.connect(next,'new');
  assert.equal(next.received[0].slot,slots[3]);
  assert.equal(room.players.size,12);
});
test('Водитель видит актуальные машины при входе и не получает чужие деньги',()=>{
  const room=new Room(),a=new Peer(),b=new Peer();
  room.connect(a,'a');
  a.move({type:'state',name:'А',driver:'AA345667',cash:1234,x:8,z:2,yaw:0,car:'benz',vinyl:3,ink:0xffffff});
  room.connect(b,'b');
  const driver=b.received[1].players[0];
  assert.equal(driver.driver,'AA345667');
  assert.equal(driver.car,'benz');
  assert.equal(driver.vinyl,3);
  assert.equal(driver.cash,undefined);
  b.move({type:'state',name:'Б',x:9999,z:0,yaw:0});
  assert.equal(room.players.get(b).state,null);
});
