import moscow from './maps/moscow.js';
import grozny from './maps/grozny.js';
import dubai from './maps/dubai.js';
import tokyo from './maps/tokyo.js';

// Coordinates are metres west (+X) and north (+Z) of each map origin.
export const cities={
  moscow:{data:moscow,label:'Москва',avenue:'Кремлёвская набережная',sky:0x4389c0,horizon:0xfff0d7,sun:0xffedce,seed:1976,
    start:[115,-175,-1.315],track:[-8,-522],points:[['Спасская башня',-141,237],['Кремль',100,125],['Храм Василия Блаженного',-255,231],['Москва-река',-80,-167]]},
  grozny:{data:grozny,label:'Грозный',avenue:'Проспект Путина',sky:0x417fb4,horizon:0xffe7cd,sun:0xffdbad,seed:812,
    start:[151,3,-2.213],track:[-638,-27],points:[['Сердце Чечни',45,60],['Грозный-Сити',-220,-166],['Сунжа',-61,-145]]},
  dubai:{data:dubai,label:'Дубай',avenue:'Бульвар Мухаммеда бин Рашида',sky:0x3891bd,horizon:0xffdfbc,sun:0xffd398,seed:971,
    start:[194,227,-1.29],track:[737,-753],points:[['Бурдж-Халифа',37,15],['Дубай Молл',-411,134],['Дубайский фонтан',-102,-142]]},
  tokyo:{data:tokyo,label:'Токио',avenue:'Tokyo Tower Street',sky:0x5d84b6,horizon:0xffccd6,sun:0xffe5c4,seed:315,
    start:[131,74,-2.085],track:[-322,20],points:[['Токийская башня',42,-50],['Парк Сиба',-113,-160],['Дзодзё-дзи',-182,-104]]}
};

export function randomSeries(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function line(x,z,X,Z,width=0){
  const dx=X-x,dz=Z-z,length=Math.hypot(dx,dz)||.001;
  return {x,z,X,Z,width,length,fx:dx/length,fz:dz/length,yaw:Math.atan2(dx,dz)};
}
export function project(s,x,z){
  const t=Math.max(0,Math.min(s.length,(x-s.x)*s.fx+(z-s.z)*s.fz));
  const X=s.x+s.fx*t,Z=s.z+s.fz*t,dx=x-X,dz=z-Z;
  return {x:X,z:Z,dx,dz,d:Math.hypot(dx,dz)};
}
function spatial(){
  const cells=new Map(),key=(x,z)=>x*1000+z;
  function add(s,r){
    for(let i=Math.floor((Math.min(s.x,s.X)-r)/40);i<=Math.floor((Math.max(s.x,s.X)+r)/40);i++)
      for(let j=Math.floor((Math.min(s.z,s.Z)-r)/40);j<=Math.floor((Math.max(s.z,s.Z)+r)/40);j++){
        const k=key(i,j);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(s);
      }
  }
  const empty=[];
  return {add,near:(x,z)=>cells.get(key(Math.floor(x/40),Math.floor(z/40)))||empty};
}
export function streets(theme){
  const lanes=spatial(),walls=spatial(),edges=[],stops=[],nodes=new Map();
  const [tx,tz]=theme.track;
  const onPad=(x,z)=>Math.hypot(x-tx,z-tz)<52;
  const edge=(x,z)=>{
    if(onPad(x,z))return -10;
    let d=30;
    for(const s of lanes.near(x,z))d=Math.min(d,project(s,x,z).d-s.width/2);
    return d;
  };
  function addRoad(x,z,X,Z,width){
    const s=line(x,z,X,Z,width);
    if(s.length<.5)return;
    lanes.add(s,width/2+12);edges.push(s);
    if(width<8)return;
    for(const f of [s,line(X,Z,x,z,width)]){
      const k=f.x+','+f.z;
      if(!nodes.has(k))nodes.set(k,[]);
      nodes.get(k).push(f);
    }
    if(s.length>=28&&width>=10){
      for(const sign of [-1,1]){
        const a=sign*(width/2-1.95);
        const x=(s.x+s.X)/2+s.fz*a,z=(s.z+s.Z)/2-s.fx*a;
        if(Math.max(Math.abs(x),Math.abs(z))<1860&&!onPad(x,z))stops.push({x,z,yaw:s.yaw});
      }
    }
  }
  for(const [w,...p] of theme.data.roads){
    for(let i=2;i<p.length;i+=2)addRoad(p[i-2],p[i-1],p[i],p[i+1],w);
  }
  const nearest=(x,z)=>{
    let best,d=Infinity;
    for(const s of edges){
      if(s.width<9||s.length<13)continue;
      const a=project(s,x,z);
      if(a.d<d){best={x:a.x,z:a.z,yaw:s.yaw};d=a.d}
    }
    return best;
  };
  function wall(x,z,X,Z,kind='wall'){
    const s=line(x,z,X,Z);s.kind=kind;walls.add(s,4);
  }
  function contact(x,z,r=.92,camera=false){
    if(Math.max(Math.abs(x),Math.abs(z))>1990-r){
      return Math.abs(x)>Math.abs(z)?{nx:-Math.sign(x),nz:0}:{nx:0,nz:-Math.sign(z)};
    }
    if(onPad(x,z))return null;
    const curb=edge(x,z);
    for(const s of walls.near(x,z)){
      if(s.kind==='bank'&&(curb<.4||camera))continue;
      if(!camera&&curb<-1.2)continue;
      const a=project(s,x,z);
      if(a.d<r)return {nx:a.dx/(a.d||1),nz:a.dz/(a.d||1)};
    }
    return null;
  }
  return {nodes,edges,edge,nearest,stops,wall,contact,onPad,theme};
}
export function spawn(theme,slot,pad){
  const [x,z,yaw=0]=pad?theme.track:theme.start;
  const a=slot%2?3.5:0,b=Math.floor(slot/2)*7;
  return {x:x-b*Math.sin(yaw)+a*Math.cos(yaw),z:z-b*Math.cos(yaw)-a*Math.sin(yaw),yaw};
}
