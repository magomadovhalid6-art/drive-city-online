import test from "node:test";
import assert from "node:assert/strict";
import {roads,signal,createTraffic,districts} from "../city/traffic.js";

test("Фазы противоположных потоков и время на освобождение перекрёстка",()=>{
  for(let p=0;p<4;p++) {
    let allRed=0;
    for(let t=0;t<28;t+=.25) {
      const a=signal(t,p,false),b=signal(t,p,true);
      assert.ok(a==="red"||b==="red");
      if(a==="red"&&b==="red")allRed+=.25;
    }
    assert.equal(allRed,6);
  }
});

for(const district of Object.values(districts)) test(district.label+" — 3 минуты городского движения",()=>{
  const sim=createTraffic(44,district.x,281,district.grid);
  assert.equal(sim.cars.length,44);
  const driver={x:district.x-3.6,z:-48};
  let turns=0,stops=0,moved=0;
  for(let frame=0;frame<5400;frame++){
    const prev=sim.cars.map(c=>[c.dir,c.x,c.z,c.speed,c.s,c.phase]);
    sim.update(1/30,driver);
    for(let n=0;n<sim.cars.length;n++) {
      const c=sim.cars[n];
      const [d,x,z,v,s,p]=prev[n];
      if(c.dir!==d && Math.hypot(x-c.x,z-c.z)<2) turns++;
      if(c.speed<.1 && signal(sim.time,c.phase,c.dir%2!==0)==="red" && c.brake)stops++;
      if(v<.1 && c.speed>=.1)moved++;
      if(s<= -4.3 && c.s> -4.3 && Math.hypot(x-c.x,z-c.z)<2)
        assert.notEqual(signal(sim.time,p,d%2!==0),"red");
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z));
      assert.ok(district.grid.some(a=>Math.abs(a-c.x)<7.6 || Math.abs(a-c.z)<7.6));
      assert.ok(Math.hypot(c.x-driver.x,c.z-driver.z)>3.1);
      if(frame%10===0)for(let k=0;k<n;k++) {
        const other=sim.cars[k];
        assert.ok(Math.hypot(c.x-other.x,c.z-other.z)>4.3);
      }
    }
  }
  assert.ok(turns>10 && stops>10 && moved>10);
});

test("Плотность трафика и край карты",()=>{
  for(const count of [0,22,44,66])assert.equal(createTraffic(count).cars.length,count);
  const sim=createTraffic(66);
  for(const x of [-1080,1080])for(const z of [-1080,1080]){
    for(let step=0;step<600;step++){
      sim.update(.1,{x,z});
      assert.ok(sim.cars.every(c=>Math.abs(c.x)<1109 && Math.abs(c.z)<1109));
    }
  }
});
test("Водитель пропускает пешехода и продолжает движение",()=>{
  const sim=createTraffic(1), car=sim.cars[0],player={x:35,z:78};
  const walker={x:car.x,z:car.z+7};
  for(let k=0;k<42;k++)sim.update(.1,player,walker);
  assert.ok(car.brake && car.speed<.1 && car.z<walker.z-4);
  const z0=car.z;
  sim.update(1.5,player);
  assert.ok(car.z>z0+1);
});
