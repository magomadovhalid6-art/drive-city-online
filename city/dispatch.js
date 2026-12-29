import * as T from '../vendor/three.js';
import {jobs,order,advance} from './jobs.js';
import {$,fmt} from './menu.js';

export function dispatch({scene,p,save,toast,release}){
  const panel=$('dispatch'),hint=$('jobHint'),marker=new T.Group();
  const gold=new T.MeshBasicMaterial({color:0xffc049,toneMapped:false,side:T.DoubleSide});
  const hoop=new T.Mesh(new T.RingGeometry(2.84,3.12,40),gold);
  hoop.rotation.x=-Math.PI/2;
  const bay=new T.Group();
  for(const s of [-1,1]){
    const stripe=new T.Mesh(new T.BoxGeometry(.14,.026,7.1),gold);
    stripe.position.x=s*1.6;bay.add(stripe);
    const line=new T.Mesh(new T.BoxGeometry(3.24,.026,.14),gold);
    line.position.z=s*3.55;bay.add(line);
  }
  const arrow=new T.Mesh(new T.ConeGeometry(.61,1,6),gold);
  arrow.rotation.z=Math.PI;
  marker.add(bay,hoop,arrow);scene.add(marker);marker.visible=false;
  let world,job,where;
  function clear(){
    if(world)world.goal=null;
    job=null;marker.visible=false;hint.hidden=true;
  }
  function mark(){
    const target=world.goal=job.route[job.step];
    marker.position.set(target.x,.075,target.z);
    bay.rotation.y=target.yaw;
    marker.visible=true;hint.hidden=false;
    bay.visible=job.kind==='parking';hoop.visible=!bay.visible;
    gold.color.setHex(0xffc049);
  }
  const details={
    taxi:'Остановись у пассажира, затем у точки высадки.',
    courier:'Получи посылку в машине. У адресата выйди и подойди к метке.',
    parking:'Поставь машину в центр рамки вдоль дороги и остановись на 1,5 с.'
  };
  $('work').onclick=()=>{
    release();
    const list=$('jobList');list.replaceChildren();
    for(const [kind,spec] of Object.entries(jobs)){
      if(job&&kind!==job.kind)continue;
      const btn=document.createElement('button'),heading=document.createElement('strong'),desc=document.createElement('span');
      heading.textContent=spec.name+'   +'+fmt(spec.pay);
      desc.textContent=details[kind]+' Выполнено '+p.jobs[kind];
      btn.append(heading,desc);btn.dataset.job=kind;
      btn.onclick=()=>{
        if(!job){job=order(kind,world.roads,where(),p.jobs[kind]);mark()}
        panel.close();
      };
      list.append(btn);
    }
    $('quitJob').hidden=!job;
    panel.showModal();
  };
  $('quitJob').onclick=()=>{clear();panel.close();toast('Заказ отменён')};
  function update(dt,foot,yaw,speed){
    if(!job)return;
    const pos=where(),step=job.step,kind=job.kind,spec=jobs[kind];
    const reward=panel.open?0:advance(job,dt,pos,yaw,speed,foot);
    if(reward){
      p.cash+=reward;p.jobs[kind]++;save();clear();
      $('tripCash').textContent=fmt(p.cash);toast(spec.name+'  +'+fmt(reward));return;
    }
    if(step!==job.step){
      mark();toast(kind==='taxi'?'Пассажир в машине':'Посылка получена');
    }
    const dist=Math.round(Math.hypot(pos.x-world.goal.x,pos.z-world.goal.z));
    const walk=kind==='courier'&&job.step===1;
    const action=job.hold?'Стой на месте':foot&&!walk?'Сядь за руль':walk&&!foot&&dist>10?'Довези посылку':spec.steps[job.step];
    const message=action+' · '+dist+' м';
    if(hint.textContent!==message)hint.textContent=message;
    gold.color.setHex(job.hold?0xbfff71:0xffc049);
    arrow.position.y=3.46+Math.sin(performance.now()*.004)*.23;
  }
  return {start(city,position){clear();world=city;where=position},clear,update};
}
