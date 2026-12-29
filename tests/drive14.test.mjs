import {streets} from '../city/streets.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import serve from '../server.js';
import {Room} from '../server/room.mjs';
import {catalog,readProfile,defaults,performanceFor,install} from '../city/profile.js';
import {chassis,drive} from '../city/handling.js';
import {order,jobs,advance} from '../city/jobs.js';
import {districts} from '../city/traffic.js';
import {cabins} from '../city/interiors.js';
import {encodeAvatar,decodeAvatar,driver} from '../city/avatar.js';
import {saloon,releaseObject} from '../city/saloons.js';

const config=id=>performanceFor(id,defaults(id));
const idle={gas:false,brake:false,steer:0,handbrake:false};
const free=()=>false;
function simulate(hz,duration,stats,input,v=0,gear='D',weather='sun'){
  const q={...chassis(),v},pos={x:0,z:0};
  let yaw=0;
  for(let i=0;i<duration*hz;i++)
    yaw=drive(q,1/hz,pos,yaw,{...idle,...input},gear,stats,weather,[0],free).yaw;
  return {...q,...pos,yaw};
}
test('У всех 16 автомобилей есть салон, характеристики и рабочий старт на 120 Гц',()=>{
  assert.equal(Object.keys(catalog).length,16);
  for(const id of Object.keys(catalog)){
    assert.ok(cabins[id],id);
    const stats=config(id);
    assert.ok(simulate(120,1,stats,{gas:true}).z>1,id);
    assert.ok(simulate(60,1,stats,{gas:true},0,'R').z<0);
    assert.equal(simulate(60,1,stats,{gas:true},0,'N').z,0);
  }
});
test('Кузова имеют четыре колеса, габариты в метрах и конечные координаты',()=>{
  for(const [id,entry] of Object.entries(catalog)){
    if(!entry.length&&!['bmw','benz'].includes(id))continue;
    const car=saloon(id,defaults(id),new Set());
    assert.equal(car.userData.wheels.length,4);
    let lo=Infinity,hi=-Infinity;
    car.traverse(m=>{
      if(!m.isMesh)return;
      const g=m.geometry;
      for(const attribute of ['position','normal'])assert.ok(g.attributes[attribute].array.every(Number.isFinite),id);
      g.computeBoundingBox();lo=Math.min(lo,g.boundingBox.min.z);hi=Math.max(hi,g.boundingBox.max.z);
    });
    assert.ok(Math.abs((hi-lo)*car.scale.z-(entry.length||5))<.39,id);
    releaseObject(car);
  }
});
test('Физика при 30 и 120 Гц, угол заноса, возврат сцепления и крен',()=>{
  const stats=config('m4');
  const run=hz=>simulate(hz,3,stats,{gas:true});
  assert.ok(Math.abs(run(30).z-run(120).z)<.17);
  const turn=(q,handbrake)=>simulate(60,.48,q,{handbrake,steer:1},18);
  const slip=turn(stats,true);
  assert.ok(slip.slip>turn(stats,false).slip+8&&slip.slip>11);
  assert.ok(Math.abs(turn({...stats,spring:2},false).roll)<Math.abs(turn(stats,false).roll));
  const start=slip.slip;
  drive(slip,1,slip,slip.yaw,idle,'D',stats,'sun',[0],free);
  assert.ok(slip.slip<start*.2);
  assert.ok(simulate(60,.4,stats,{brake:true},18,'D','snow').v>simulate(60,.4,stats,{brake:true},18).v);
});
test('Столкновение останавливает машину перед препятствием',()=>{
  const q={...chassis(),v:66},pos={x:0,z:0};
  const result=drive(q,.1,pos,0,idle,'D',config('rs7'),'sun',[0],(_,z)=>z>3.1);
  assert.ok(result.impact>50&&pos.z<=3.1&&q.v===0);
});
test('Перенос старого профиля, одежда, покупки и повторная установка',()=>{
  const profile=readProfile({getItem:()=>null});
  profile.tunes.niva.paint=null;
  profile.selected='niva';profile.tunes.niva.spoiler=true;delete profile.jobs;delete profile.avatar;
  const p=readProfile({getItem:k=>k==='drive13'?JSON.stringify(profile):null});
  assert.equal(p.selected,'niva');assert.equal(p.tunes.niva.spoiler,true);
  assert.equal(p.tunes.niva.paint,catalog.niva.paint);
  Object.assign(p.avatar,{style:2,top:2,jeans:3});const rig=driver();rig.dress(p.avatar);rig.walk(.3);
  assert.deepEqual(decodeAvatar(encodeAvatar(p.avatar)),p.avatar);
  assert.equal(p.jobs.courier,0);
  for(const key of ['ecu','intake','body','exhaust','springs']){
    assert.ok(install(p,key,2));const balance=p.cash;
    assert.ok(install(p,key,0));assert.ok(install(p,key,2));assert.equal(balance,p.cash);
  }
  assert.ok(performanceFor('niva',p.tunes.niva).hp>catalog.niva.hp);
});
for(const [kind,spec] of Object.entries(jobs))test(spec.name+' во всех городах, условия и однократная оплата',()=>{
  for(const district of Object.values(districts)){
    const grid=streets(district);
    for(let i=0;i<9;i++){
      const job=order(kind,grid,{x:0,z:0},i);
      const [a,b]=job.route;
      assert.ok(a.distance>33);
      assert.equal(advance(job,2,a,0,8,false),0);
      assert.equal(advance(job,2,a,0,0,true),0);
      if(b){
        assert.equal(advance(job,1,a,a.yaw,0,false),0);assert.equal(job.step,1);
        assert.equal(advance(job,1,b,0,0,kind!=='courier'),0);
        assert.equal(advance(job,1,b,0,0,kind==='courier'),spec.pay);
      }else{
        assert.equal(advance(job,2,a,a.yaw+Math.PI/2,0,false),0);
        assert.equal(advance(job,1,a,a.yaw,0,false),0);
        assert.equal(advance(job,1,a,a.yaw,0,false),spec.pay);
      }
      assert.equal(advance(job,3,b||a,a.yaw,0,false),0);
    }
  }
});
test('Чат ограничивает длину, частоту и требует состояние водителя',()=>{
  const room=new Room(),ws=new EventTarget(),inbox=[];
  ws.send=data=>inbox.push(JSON.parse(data));
  const msg=data=>ws.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));
  room.connect(ws,'one');
  const chat=text=>msg({type:'chat',text});
  chat('Рано');
  msg({type:'state',x:1,z:2,yaw:0,foot:{x:Infinity,z:2,yaw:0}});
  chat('а'.repeat(161));chat('  ');chat('Один');chat('Два');
  assert.equal(room.players.get(ws).state.foot,null);
  assert.deepEqual(inbox.filter(m=>m.type==='chat').map(m=>m.text),['Один']);
});
test('Реальный WebSocket, три клиента в двух комнатах, пешеход, чат и выход',{timeout:7000},async t=>{
  const server=await serve(0);
  if(!server.listening)await once(server,'listening');
  const base='127.0.0.1:'+server.address().port;
  const peers=[];
  t.after(()=>{for(const peer of peers)peer.terminate();server.close()});
  async function join(room){
    const ws=new WebSocket('ws://'+base+'/ws?map=moscow&room='+room);
    peers.push(ws);ws.inbox=[];
    ws.on('message',s=>ws.inbox.push(JSON.parse(s)));
    await once(ws,'message');return ws;
  }
  const a=await join('public'),b=await join('public'),c=await join('drift');
  const move=once(b,'message');
  a.send(JSON.stringify({type:'state',name:'Вера',car:'bmw',avatar:'1212400',foot:{x:11,z:20,yaw:.5},x:13,z:21,yaw:1}));
  await move;
  assert.equal(b.inbox.at(-1).players[0].foot.x,11);
  assert.equal(b.inbox.at(-1).players[0].avatar,'1212400');
  const chat=once(b,'message');
  a.send(JSON.stringify({type:'chat',name:'От чужого имени',id:'fake',text:'Привет!'}));await chat;
  const got=b.inbox.at(-1);assert.equal(got.name,'Вера');assert.equal(got.id,a.inbox[0].id);
  assert.equal(got.text,'Привет!');
  const leave=once(b,'message');a.close();await leave;
  assert.deepEqual(b.inbox.at(-1).players,[]);
  assert.equal(c.inbox.length,2);
});
