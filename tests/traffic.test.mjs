import test from 'node:test';
import assert from 'node:assert/strict';
import {red,createTraffic,districts} from '../city/traffic.js';
import {streets,spawn,project} from '../city/streets.js';

test('Перекрёсток закрывается для обоих направлений перед сменой фазы',()=>{
  for(let X=0;X<4;X++){
    let allRed=0;
    for(let i=0;i<96;i++){
      const a=red(i/4,{X,Z:0,fx:0}),b=red(i/4,{X,Z:0,fx:1});
      assert.ok(a||b);
      if(a&&b)allRed+=.25;
    }
    assert.equal(allRed,3.5);
  }
});
for(const district of Object.values(districts))test(district.label+' — 3 минуты движения по улицам',()=>{
  const net=streets(district),driver=spawn(district,0,false);
  const sim=createTraffic(44,net,driver,281);
  assert.equal(sim.cars.length,44);
  let turns=0,stops=0,moved=0;
  for(let frame=0;frame<5400;frame++){
    const prev=sim.cars.map(c=>[c.s,c.x,c.z,c.speed,c.d]);
    sim.update(1/30,driver);
    for(const [n,c] of sim.cars.entries()){
      const [s,x,z,v,d]=prev[n];
      if(c.s!==s&&Math.hypot(x-c.x,z-c.z)<2)turns++;
      if(c.speed<.1&&red(sim.time,s)&&c.brake)stops++;
      if(v<.1&&c.speed>=.1)moved++;
      if(s===c.s&&s.length-d>=5&&s.length-c.d<4.999&&net.nodes.get(s.X+','+s.Z).length>2)
        assert.ok(!red(sim.time,s));
      assert.ok(project(c.s,c.x,c.z).d<=c.s.width/2);
      assert.ok(Math.hypot(c.x-driver.x,c.z-driver.z)>4.3);
      if(frame%10===0)for(let k=0;k<n;k++){
        const other=sim.cars[k];
        assert.ok(Math.hypot(c.x-other.x,c.z-other.z)>4.3);
      }
    }
  }
  assert.ok(turns>10&&stops>10&&moved>10,JSON.stringify({turns,stops,moved}));
});
test('Трафик следует за водителем у границ карты',()=>{
  const net=streets(districts.moscow),sim=createTraffic(66,net,{x:0,z:0});
  for(const x of [-1900,1900])for(const z of [-1900,1900]){
    const driver={x,z};
    for(let step=0;step<40;step++){
      sim.update(.1,driver);
      assert.ok(sim.cars.every(c=>Math.abs(c.x)<2000&&Math.abs(c.z)<2000));
    }
    assert.ok(sim.cars.some(c=>Math.hypot(c.x-x,c.z-z)<650));
  }
});
test('Водитель пропускает пешехода и продолжает движение',()=>{
  const net=streets(districts.grozny),player={x:35,z:78};
  const sim=createTraffic(1,net,player),car=sim.cars[0];
  const s=net.edges.find(s=>s.length>70&&s.width>10);
  Object.assign(car,{s,d:18,x:s.x,z:s.z,fx:s.fx,fz:s.fz});
  player.x=s.x-50;player.z=s.z-50;sim.update(1/30,player);
  const walker={x:car.x+car.fx*7,z:car.z+car.fz*7};
  for(let k=0;k<42;k++)sim.update(.1,player,walker);
  assert.ok(car.brake&&car.speed<.1&&Math.hypot(car.x-walker.x,car.z-walker.z)>4);
  const d=car.d;
  sim.update(1.5,player);
  assert.ok(car.d>d+1);
});
