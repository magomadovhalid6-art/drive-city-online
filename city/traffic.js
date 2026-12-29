import {randomSeries} from './streets.js';
export {randomSeries,cities as districts} from './streets.js';

// Deterministic two-way lane paths follow the real street polyline vertices.
export function createTraffic(count,net,driver,seed=281){
  const rng=randomSeries(seed),cars=[];
  let time=0;
  const dir=net.theme.label==='Токио'?1:-1;
  const routes=net.edges.filter(s=>s.length>16&&s.width>=9);
  function pose(c){
    const {s,d}=c;
    const offset=dir*Math.min(2.55,s.width*.205)*Math.min(1,d/5,(s.length-d)/5);
    c.x=s.x+s.fx*d+offset*s.fz;c.z=s.z+s.fz*d-offset*s.fx;
    c.fx=s.fx;c.fz=s.fz;
  }
  function place(c,driver,initial){
    for(let i=0;i<500;i++){
      const s=routes[Math.floor(rng()*routes.length)];
      const a={s,d:5+(s.length-10)*rng()};pose(a);
      const distance=Math.hypot(a.x-driver.x,a.z-driver.z);
      if(Math.max(Math.abs(a.x),Math.abs(a.z))>1985||distance<(initial?20:340)||distance>(i<200?480:1700)||net.onPad(a.x,a.z))continue;
      if(cars.some(other=>other!==c&&Math.hypot(other.x-a.x,other.z-a.z)<13))continue;
      Object.assign(c,a,{yaw:s.yaw,speed:6,brake:false,stationary:0});
      return true;
    }
    return false;
  }
  for(let id=0;id<count;id++){
    const c={id,cruise:8+rng()*6};
    if(place(c,driver,true))cars.push(c);
  }
  function tick(dt,driver,walker){
    time+=dt;
    for(const c of cars){
      const distance=Math.hypot(c.x-driver.x,c.z-driver.z);
      if(distance>650||distance>340&&c.stationary>16)place(c,driver,false);
      let gap=Infinity;
      function watch(o,buffer){
        const x=o.x-c.x,z=o.z-c.z,along=x*c.fx+z*c.fz;
        if(along>0&&along<38&&Math.abs(x*c.fz-z*c.fx)<2.35)gap=Math.min(gap,Math.max(0,along-buffer));
      }
      watch(driver,6.6);if(walker)watch(walker,4.7);
      for(const other of cars)if(other!==c)watch(other,6.3);
      const {s}=c,choices=net.nodes.get(s.X+','+s.Z);
      const remaining=s.length-c.d;
      if(choices.length>2&&remaining>=5&&red(time,s))gap=Math.min(gap,remaining-5);
      const target=Math.min(c.cruise,Math.sqrt(9*gap),gap*1.7);
      c.brake=target<c.speed-.1||target<.5;
      c.speed=Math.max(0,c.speed+Math.max(-7*dt,Math.min(3*dt,target-c.speed)));
      const {x,z,d}=c;
      c.d+=Math.min(c.speed*dt,gap);
      if(c.d>=s.length){
        c.d-=s.length;
        const next=choices.filter(t=>t.X!==s.x||t.Z!==s.z);
        c.s=next.length?next[Math.floor(rng()*next.length)]:choices[0];
      }
      pose(c);
      if(Math.max(Math.abs(c.x),Math.abs(c.z))>1988){
        c.s=net.nodes.get(c.s.X+','+c.s.Z).find(t=>t.X===c.s.x&&t.Z===c.s.z);
        c.d=c.s.length-c.d;pose(c);
      }
      // A bend can put a car in the path of a vehicle on a different road.
      const tooClose=(o,r)=>Math.abs(o.x-c.x)<r&&Math.abs(o.z-c.z)<r&&(o.x-c.x)**2+(o.z-c.z)**2<r*r;
      if(tooClose(driver,4.7)||walker&&tooClose(walker,3.8)||cars.some(o=>o!==c&&tooClose(o,4.35))){
        Object.assign(c,{x,z,d,s,fx:s.fx,fz:s.fz,brake:true,speed:0});
      }
      c.stationary=c.speed<.1?c.stationary+dt:0;
      c.yaw+=Math.atan2(Math.sin(c.s.yaw-c.yaw),Math.cos(c.s.yaw-c.yaw))*(1-Math.exp(-dt*12));
    }
  }
  return {cars,get time(){return time},update(dt,driver,walker){
    while(dt>1e-8){const h=Math.min(dt,1/30);tick(h,driver,walker);dt-=h}
  }};
}
export function red(time,s){
  return (time+Math.abs(s.X+s.Z)%21+(Math.abs(s.fx)>.707?12:0))%24>10;
}
