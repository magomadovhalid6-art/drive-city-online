
export function places(net){
  const {theme}=net;
  const points=theme.points.map(([label,x,z])=>({label,x,z}));
  const houses=[],stations=[];
  const dist=(x,z,a)=>Math.hypot(a.x-x,a.z-z);
  // All services have a stopping point on a driveable road.
  function station(x,z,fictional){
    if(Math.max(Math.abs(x),Math.abs(z))>1940||stations.some(s=>dist(x,z,s)<340)||net.onPad(x,z))return;
    const stop=net.nearest(x,z);
    if(dist(x,z,stop)>94||net.onPad(stop.x,stop.z))return;
    const site={x,z,stop,kind:'fuel',label:fictional?'АЗС Drive':'АЗС',fictional};
    stations.push(site);points.push(site);
  }
  for(const [x,z] of theme.data.fuel)station(x,z,false);
  for(const dx of [-1300,0,1300])for(const dz of [-1300,0,1300]){
    const [x,z]=dx||dz?[dx,dz]:theme.start;
    if(stations.some(s=>dist(x,z,s)<480))continue;
    const nearby=net.edges.filter(s=>s.length>36&&s.width>=10).sort((a,b)=>dist(x,z,a)-dist(x,z,b));
    for(const s of nearby.slice(0,40)){
      const cx=(s.X+s.x)/2,cz=(s.Z+s.z)/2;
      const X=cx+19*s.fz,Z=cz-19*s.fx;
      if(net.edge(X,Z)>10){station(X,Z,true);break}
    }
  }
  const [x,z]=theme.track;
  points.push({x,z,kind:'track',label:'Дрифт-парк'});
  const [startX,startZ]=theme.start;
  const choices=[];
  for(const [h,...path] of theme.data.blocks){
    if(h<5||h>60)continue;
    for(let i=2;i<path.length;i+=2){
      const x=(path[i]+path[i-2])/2,z=(path[i+1]+path[i-1])/2;
      if(Math.hypot(path[i]-path[i-2],path[i+1]-path[i-1])<10||net.onPad(x,z)||Math.max(Math.abs(x),Math.abs(z))>1780)continue;
      if(net.edge(x,z)<3||net.edge(x,z)>15)continue;
      choices.push({x,z});break;
    }
  }
  for(const [i,[tx,tz]] of [[startX,startZ],[900,-875],[-890,765],[-1220,-980]].entries()){
    const candidates=choices.filter(a=>stations.every(s=>dist(a.x,a.z,s)>55)&&houses.every(b=>dist(a.x,a.z,b)>400));
    const a=candidates.sort((a,b)=>dist(tx,tz,a)-dist(tx,tz,b))[0];if(!a)continue;
    const stop=net.nearest(a.x,a.z);
    const home={...a,stop,kind:'home',label:['Студия','Таунхаус','Резиденция','Пентхаус'][i],price:[12000,24000,37000,62000][i],id:i+1};
    houses.push(home);points.push(home);
  }
  return {houses,stations,points};
}
