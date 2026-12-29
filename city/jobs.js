// Точки стоят вдоль улиц, вне перекрёстков и встречной полосы.
export const jobs={
  taxi:{name:'Такси',pay:1400,steps:['Забери пассажира','Довези пассажира']},
  courier:{name:'Курьер',pay:2100,steps:['Забери посылку','Выйди и доставь пешком']},
  parking:{name:'Парковка',pay:950,steps:['Встань вдоль разметки']}
};
export function order(kind,roads,pos,serial){
  const stops=[];
  for(const x of roads){
    if(Math.abs(x)>1000)continue;
    for(let j=1;j<roads.length;j++){
      const z=(roads[j]+roads[j-1])/2;
      const stop={x:x-5.92,z};
      stop.distance=Math.hypot(pos.x-stop.x,pos.z-stop.z);
      if(stop.distance>33)stops.push(stop);
    }
  }
  stops.sort((a,b)=>a.distance-b.distance);
  const start=stops[serial%3];
  const next=stops.filter(s=>Math.hypot(start.x-s.x,start.z-s.z)>147);
  const end=next[serial%5];
  const route=kind==='parking'?[start]:[start,end];
  return {kind,route,step:0,hold:0,done:false};
}
export function advance(job,dt,pos,yaw,speed,foot){
  if(job.done)return 0;
  const {x,z}=job.route[job.step],parking=job.kind==='parking';
  const walk=job.kind==='courier'&&job.step===1;
  let aligned=Math.hypot(pos.x-x,pos.z-z)<(walk?3.2:4.8);
  if(parking)aligned=Math.abs(pos.x-x)<.69&&Math.abs(pos.z-z)<1.04&&Math.abs(Math.sin(yaw))<.215;
  job.hold=aligned&&foot===walk&&speed<.65?job.hold+dt:0;
  if(job.hold<(parking?1.45:.72))return 0;
  job.hold=0;
  if(++job.step<job.route.length)return 0;
  job.done=true;
  return jobs[job.kind].pay;
}
