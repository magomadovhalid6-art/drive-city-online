import * as T from '../vendor/three.js';
import {driver} from './avatar.js';

// Shared rendering for the minimap and the full street plan.
export function plan(theme){
  const map=document.createElement('canvas');map.width=map.height=3072;
  const c=map.getContext('2d');c.fillStyle='#182936';c.fillRect(0,0,map.width,map.height);
  c.translate(1536,1536);c.scale(-.768,-.768);
  function path(a,start=0){
    c.beginPath();c.moveTo(a[start],a[start+1]);
    for(let i=start+2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  }
  const {parks,water,blocks,roads}=theme.data;
  for(const [list,color,start] of [[parks,'#215047',0],[blocks,'#263b4b',1],[water,'#226792',0]]){
    c.fillStyle=color;for(const p of list){path(p,start);c.fill()}
  }
  c.lineCap=c.lineJoin='round';
  for(const a of roads){
    path(a,1);c.lineWidth=a[0];c.strokeStyle=a[0]>=11?'#9aaeb9':a[0]>=8?'#6c8190':'#485e6d';c.stroke();
  }
  c.beginPath();c.arc(...theme.track,50,0,Math.PI*2);c.fillStyle='#735444';c.fill();
  return map;
}
export function pedestrians(scene,paths){
  const people=Array.from({length:6},(_,i)=>{
    const a=driver();scene.add(a.person);a.person.visible=false;
    a.dress({hair:i%4,skin:i%3,style:i%4,color:i,top:i%3,jeans:i%5,shoes:0});
    return a;
  });
  let px=Infinity,pz=Infinity,visible=[];
  return (x,z,t,quality)=>{
    if(Math.hypot(x-px,z-pz)>22){
      px=x;pz=z;
      visible=paths.filter(a=>Math.abs(a.x-x)<110&&Math.abs(a.z-z)<110)
        .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,6);
    }
    people.forEach((rig,i)=>{
      const s=visible[i],person=rig.person;
      person.visible=!!s&&(quality!=='low'||i<2);
      if(!person.visible)return;
      const v=(t*(1.17+i*.06)+i*13)%(2*s.distance),d=Math.min(v,2*s.distance-v);
      person.position.set(s.x+s.fx*d,.12,s.z+s.fz*d);
      person.rotation.y=s.yaw+(v>s.distance?Math.PI:0);
      rig.walk(t*(5.6+i*.18));
    });
  };
}
