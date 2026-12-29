// Координаты используются и для дорог, и для навигации, и для движения.
export const roads = [-1100,-900,-700,-600,-500,-400,-300,-200,-100,0,100,200,300,400,500,600,700,900,1100];
export const districts = {
  moscow: { x:0, label:"Москва", avenue:"Кремль · Москва-Сити", sky:0x3984c0, horizon:0xe2eef4, sun:0xffedce,
    grid:roads,seed:1976,river:100,axis:'z',water:'Москва-река' },
  grozny: { x:0, label:"Грозный", avenue:"Сердце Чечни · Грозный-Сити", sky:0x417fb4, horizon:0xffe7cd, sun:0xffdbad,
    grid:[-1100,-950,-770,-610,-440,-320,-200,-100,0,100,215,335,490,675,820,960,1100],seed:812,river:-200,axis:'x',water:'Сунжа' },
  dubai: { x:0, label:"Дубай", avenue:"Бурдж-Халифа · Марина", sky:0x3891bd, horizon:0xffdfbc, sun:0xffd398,
    grid:[-1100,-870,-660,-490,-290,-100,0,100,300,455,650,900,1100],seed:971,river:-100,axis:'x',water:'Марина' }
};
export function randomSeries(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const lane = 3.6;
const entry = 11.2, radius = entry - lane, arc = radius * Math.PI / 2;
const stop = 15.5 - entry;
const dirs = [[0,1],[-1,0],[0,-1],[1,0]];
export const phaseAt = (i,j) => (i+j+2)%4;
export function signal(t, phase, horizontal) {
  const s = (t + phase*7 + (horizontal ? 14 : 0))%28;
  // Интервал с двумя красными даёт время освободить перекрёсток.
  return s < 9 ? "green" : s < 11 ? "amber" : "red";
}

export function createTraffic(count,center=0,seed=281,roads=districts.moscow.grid) {
  function roadAhead(i,j,dir) {
    const [dx,dz] = dirs[dir];
    return roads[i+dx] !== undefined && roads[j+dz] !== undefined;
  }

  function junction(car,i,j,dir,rng) {
    car.i=i; car.j=j; car.dir=dir;
    car.phase = phaseAt(i,j);
    const right = (dir+1)%4;
    car.turn = !roadAhead(i,j,dir) || (roadAhead(i,j,right) && rng()<0.38);
    car.committed=false;
    car.limit = car.turn ? arc : entry*2;
  }

  // s = 0 на входе в перекрёсток. На повороте скорость направлена по касательной.
  function pose(car) {
    const [dx,dz] = dirs[car.dir];
    const a = car.turn && car.s>0 ? car.s/radius : 0;
    const f = (a ? radius*Math.sin(a) : car.s) - entry;
    const r = lane + radius*(1-Math.cos(a));
    car.x = roads[car.i]+f*dx-r*dz;
    car.z = roads[car.j]+f*dz+r*dx;
    car.yaw = Math.atan2(dx,dz)-a;
    car.fx = Math.sin(car.yaw); car.fz = Math.cos(car.yaw);
  }

  function advance(car,ds,rng) {
    car.s+=ds;
    if(car.s>=car.limit) {
      const dir=(car.dir+(car.turn?1:0))%4;
      const [dx,dz]=dirs[dir], i=car.i+dx, j=car.j+dz;
      const length=Math.abs(roads[i]-roads[car.i])+Math.abs(roads[j]-roads[car.j]);
      car.s -= car.limit + length - 2*entry;
      junction(car,i,j,dir,rng);
    }
    pose(car);
  }

  const rng=randomSeries(seed), cars=[];
  let time=0;
  const player={x:center-lane,z:-48};
  function clear(x,z,except) {
    return Math.hypot(x-player.x,z-player.z)>12 &&
      cars.every(c=>c===except || Math.hypot(c.x-x,c.z-z)>14);
  }
  function place(car,i,j,d,before) {
    junction(car,i,j,d,rng);
    car.s=entry-before;
    car.speed=before<29 ? 3 : 7;
    car.brake=false;
    pose(car);
  }
  // Берём участки дороги вблизи игрока. Повторная расстановка только за туманом.
  function spawn(car,initial) {
    const sample = {};
    for(let k=0;k<(initial?1200:180);k++) {
      const i=Math.floor(rng()*roads.length),j=Math.floor(rng()*roads.length);
      const d=Math.floor(rng()*4),[dx,dz]=dirs[d];
      if(!roadAhead(i,j,(d+2)%4) || !roadAhead(i,j,(d+1)%4)) continue;
      const span = Math.abs(roads[i]-roads[i-dx])+Math.abs(roads[j]-roads[j-dz]);
      place(sample,i,j,d,23+rng()*(span-46));
      const dist=Math.hypot(sample.x-player.x,sample.z-player.z);
      if(dist>(initial?(k<180?245:370):380) || (!initial && dist<275) || !clear(sample.x,sample.z,car)) continue;
      Object.assign(car,sample);
      return true;
    }
    return false;
  }
  const ci=roads.indexOf(center),cj=roads.indexOf(0);
  const first=[[0,0,0,31],[0,-1,2,72],[0,-1,2,40],[0,0,1,36],[0,0,3,24],
    [0,1,0,65],[0,0,2,41],[0,0,1,55],[0,0,3,63]];
  for(let id=0;id<count;id++){
    const c={id,cruise:9.6+rng()*4.4};
    if(id<first.length){
      const [i,j,d,b]=first[id]; place(c,ci+i,cj+j,d,b);
      if(id===0) { c.turn=true; c.limit=arc; }
    } else if(!spawn(c,true)) continue;
    cars.push(c);
  }

  function tick(dt,driver,walker) {
    time+=dt;
    player.x=driver.x;player.z=driver.z;
    for(const c of cars) {
      if(Math.hypot(c.x-driver.x,c.z-driver.z)>430) spawn(c,false);
      const color=signal(time,c.phase,c.dir%2===1);
      let gap=Infinity;
      const toLine=-c.s-stop;
      if(!c.committed){
        if(color==="green" || (color==="amber" && toLine<c.speed*c.speed/11)){
          if(toLine<=0.1 || color==="amber") c.committed=true;
        } else gap=Math.max(0,toLine);
      }
      const obstacle=(p,buffer,width)=>{
        const x=p.x-c.x,z=p.z-c.z;
        const ahead=x*c.fx+z*c.fz;
        if(ahead<=0 || ahead>36 || Math.abs(x*c.fz-z*c.fx)>width) return;
        gap=Math.min(gap,Math.max(0,ahead-buffer));
      };
      obstacle(driver,6.3,2.65);
      if(walker) obstacle(walker,4.4,1.8);
      for(const other of cars) {
        if(other===c) continue;
        if(other.i===c.i && other.j===c.j && other.dir===c.dir && c.s<other.s && other.s<2)
          gap=Math.min(gap,Math.max(0,other.s-c.s-6.3));
        // Не выезжаем поперёк очереди, не успевшей покинуть перекрёсток.
        if(c.s<0 && c.s>-28 && other.s>0 && c.i===other.i && c.j===other.j && (c.dir-other.dir)%2)
          gap=Math.min(gap,Math.max(0,toLine));
        obstacle(other,6.2,2.35);
      }
      const cruise=c.turn && c.s>-15 ? 6.5 : c.cruise;
      const target=Math.min(cruise,Math.sqrt(8*gap),gap*1.8);
      c.nextSpeed=Math.max(0,c.speed+Math.max(-6.5*dt,Math.min(2.9*dt,target-c.speed)));
      c.brake = target<c.speed-0.1 || c.nextSpeed<0.6;
      c.ds = Math.min(gap, c.nextSpeed*dt);
    }
    for(const c of cars) {
      c.speed=c.ds<0.0001?0:c.nextSpeed;
      advance(c,c.ds,rng);
    }
  }
  return {cars, get time(){return time}, update(dt,driver,walker){
    while(dt>1e-8) {const step=Math.min(dt,1/30);tick(step,driver,walker);dt-=step;}
  }};
}
