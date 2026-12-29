import {$,copy} from './menu.js';
import {districts} from './traffic.js?v=1.3';
import {catalog,defaults} from './profile.js';
import {saloon,releaseObject} from './saloons.js';
import {carTypes} from './vehicles.js';
import {model} from './assets.js';
import {painted} from './materials.js';
import * as T from '../vendor/three.js';

export function online({p,scene,remotePriora,dressVehicle,getMap,start,toast,storage}){
  let peer,wire,own,live=false,last=0,slot=0,linkMap,loading=false;
  let direct=location.hostname.endsWith('github.io')||location.protocol==='file:';
  const cars=new Map(),history=new Map();
  const rtc=typeof window.RTCPeerConnection==='function';
  const status=msg=>$('linkStatus').textContent=msg;
  function title(){
    const label=live?'ОНЛАЙН · '+(cars.size+1):'НЕТ СВЯЗИ';
    if($('playerCount').textContent!==label)$('playerCount').textContent=label;
  }
  function drop(id){
    const c=cars.get(id);if(!c)return;
    scene.remove(c.group);if(c.custom)releaseObject(c.custom);
    if(c.shared)c.shared.traverse(part=>{if(part.isMesh)part.material.dispose()});
    c.tag.material.map.dispose();c.tag.material.dispose();cars.delete(id);
  }
  function clean(){for(const id of cars.keys())drop(id)}
  function close(){
    live=false;loading=false;
    const previous=wire;wire=null;previous?.close();peer?.close();peer=null;
    clean();slot=0;own=null;
  }
  function disconnected(){
    const active=live;live=false;clean();title();
    if(active)toast('Связь прервалась. Можно продолжить поездку одному.');
    status('Нет соединения. Повтори попытку или выбери другой способ.');
    $('join').disabled=direct;
  }
  async function spawn(s){
    const group=new T.Group(),name=String(s.name||'Водитель').slice(0,18);
    const map=painted(512,80,(ctx,w,h)=>{
      ctx.fillStyle='#0b1120cc';ctx.fillRect(0,0,w,h);ctx.fillStyle='white';ctx.font='bold 36px Arial';ctx.textAlign='center';ctx.fillText(name,256,54,480);
    });
    const tag=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
    tag.position.y=2.38;tag.scale.set(3.2,.5,1);group.add(tag);scene.add(group);
    group.position.set(s.x,0,s.z);group.rotation.y=s.yaw;
    const c={group,tag,s};cars.set(s.id,c);
    if(/^[0-9A-F]{8}$/.test(s.driver)&&s.driver!==p.id)history.set(s.driver,name);
    const code=Object.prototype.hasOwnProperty.call(catalog,s.car)?s.car:'granta',entry=catalog[code];
    const t=defaults(code);
    if(Number.isInteger(s.paint))t.paint=s.paint&0xffffff;
    if(Number.isInteger(s.ink))t.ink=s.ink&0xffffff;
    if(Number.isInteger(s.vinyl)&&s.vinyl>=0&&s.vinyl<=4)t.vinyl=s.vinyl;
    if(code==='bmw'||code==='benz'){
      c.custom=saloon(code,t,new Set());group.add(c.custom);
    }else{
      let mesh;
      // Ограничиваем число тяжёлых копий Priora на телефонах.
      if(code==='priora'&&cars.size<=2){
        try{mesh=await remotePriora(t)}catch{}
      }
      if(!mesh){
        const data=carTypes[entry.type??6];
        const source=await model(data.name,data.length);
        mesh=new T.Mesh(source.Far,source.mat.clone());
        dressVehicle(mesh,source.size.y,t);
      }
      if(cars.get(s.id)===c){
        c.shared=mesh;group.add(mesh);
      }else mesh.traverse(part=>{if(part.isMesh)part.material.dispose()});
    }
  }
  function receive(list){
    if(!Array.isArray(list))return;
    const seen=new Set();
    for(const s of list.slice(0,12)){
      if(!s||typeof s.id!=='string'||s.id===own||![s.x,s.z,s.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<2000))continue;
      seen.add(s.id);
      if(cars.has(s.id))cars.get(s.id).s=s;
      else {
        const job=spawn(s),record=cars.get(s.id);
        job.catch(()=>{if(cars.get(s.id)===record)drop(s.id)});
      }
    }
    for(const id of cars.keys())if(!seen.has(id))drop(id);
    title();
  }
  function update(car,dt){
    if(!live)return [];
    const now=performance.now();
    if(now-last>80&&wire.bufferedAmount<16384){
      last=now;const t=p.tunes[p.selected];
      try{wire.send(JSON.stringify({type:'state',name:p.driver,driver:p.id,car:p.selected,paint:t.paint,ink:t.ink,
        vinyl:t.vinyl,x:car.position.x,z:car.position.z,yaw:car.rotation.y%(Math.PI*2)}))}
      catch{disconnected();return []}
    }
    const dots=[];
    for(const {group,s} of cars.values()){
      const a=1-Math.exp(-dt*12),r=s.yaw-group.rotation.y;
      group.position.x+=(s.x-group.position.x)*a;group.position.z+=(s.z-group.position.z)*a;
      group.rotation.y+=Math.atan2(Math.sin(r),Math.cos(r))*a;dots.push(group.position);
    }
    title();return dots;
  }
  function tab(usePeer){
    close();direct=usePeer;
    $('peerTab').classList.toggle('selected',direct);$('serverTab').classList.toggle('selected',!direct);
    $('peerBox').hidden=!direct;$('serverBox').hidden=direct;
    $('outgoing').hidden=true;$('join').disabled=direct;$('inCode').value='';
    $('offer').disabled=$('accept').disabled=!rtc;
    if(direct&&!rtc)return status('В этом браузере нет WebRTC. Открой игру в Safari или Chrome либо выбери «Сервер».');
    status(direct?'Ожидаем приглашение или ответ.':'До 12 игроков в комнате.');
  }
  $('peerTab').onclick=()=>tab(true);$('serverTab').onclick=()=>tab(false);
  $('endpoint').value=storage.getItem('dco_ws13')||'';
  function setup(){
    linkMap=getMap();tab(direct);
    $('netMap').textContent=districts[linkMap].label+' · '+catalog[p.selected].name+' · ID '+p.id;
  }
  function channel(ch){
    wire=ch;
    ch.onopen=()=>{
      if(wire!==ch)return;
      $('outgoing').hidden=true;
      live=true;status('Друг подключён. Теперь оба нажмите «В поездку».');$('join').disabled=false;
    };
    ch.onclose=()=>{if(wire===ch)disconnected()};
    ch.onmessage=e=>{
      if(wire!==ch||typeof e.data!=='string'||e.data.length>950)return;
      try{const msg=JSON.parse(e.data);if(msg.type==='state')receive([{...msg,id:'peer'}])}catch{}
    };
  }
  function makePeer(host){
    close();loading=true;slot=host?0:1;$('outgoing').hidden=true;
    const pc=peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    if(host)channel(pc.createDataChannel('drive',{ordered:false,maxRetransmits:0}));
    else pc.ondatachannel=e=>{if(peer===pc&&!wire)channel(e.channel)};
    pc.onconnectionstatechange=()=>{
      if(peer===pc&&pc.connectionState==='failed')disconnected();
    };
    return pc;
  }
  async function code(pc,desc){
    await pc.setLocalDescription(desc);
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()};
      setTimeout(resolve,4800);
    });
    if(peer!==pc)return;
    const {type,sdp}=pc.localDescription;
    if(!sdp.includes('a=candidate:')){
      close();
      $('outgoing').hidden=true;
      return status('Нет доступного сетевого адреса. Смените сеть или выберите «Сервер».');
    }
    $('outCode').value=btoa(JSON.stringify({map:linkMap,desc:{type,sdp}}));
    $('signalTitle').textContent=slot?'Ответ для хозяина':'Приглашение для друга';
    $('outgoing').hidden=false;
    status(slot?'Отправь ответ другу.':'Передай код другу и вставь его ответ ниже.');
    $('outgoing').scrollIntoView({block:'nearest'});
  }
  async function signal(host){
    if(!rtc||loading)return;
    loading=true;
    $('accept').disabled=$('offer').disabled=true;
    try{
      status('Готовим соединение…');
      if(host){
        const pc=makePeer(true);await code(pc,await pc.createOffer());
      }else{
        const {map,desc}=JSON.parse(atob($('inCode').value.trim()));
        if(map!==linkMap)return status('Карты должны совпадать. Карта друга — '+(districts[map]?.label||'неизвестна'));
        if(!['offer','answer'].includes(desc?.type)||!desc.sdp.includes('m=application')||/m=(audio|video)/.test(desc.sdp))throw Error();
        if(desc.type==='offer'){
          const pc=makePeer(false);await pc.setRemoteDescription(desc);await code(pc,await pc.createAnswer());
        }else{
          if(!peer||slot!==0)return status('Сперва создай приглашение на этом устройстве.');
          const pc=peer;
          await pc.setRemoteDescription(desc);
          if(!live&&pc===peer){
            status('Соединяемся с другом…');
            setTimeout(()=>{
              if(pc===peer&&!live)status('Нет ответа. Попробуйте другую сеть или выберите «Сервер».');
            },15000);
          }
        }
        $('inCode').value='';
      }
    }catch{status('Проверь код и поддержку WebRTC. Если соединение не проходит, попробуй сервер.')}
    finally{loading=false;$('accept').disabled=$('offer').disabled=false}
  }
  $('offer').onclick=()=>signal(true);$('accept').onclick=()=>signal(false);
  $('copyCode').onclick=()=>copy($('outCode').value,toast);
  $('join').onclick=async()=>{
    if(loading)return;
    if(direct){if(live)await start();return}
    const room=$('room').value.trim();
    if(!/^[a-zA-Z0-9_-]{1,20}$/.test(room))return status('Комната — до 20 латинских букв, цифр, знаков _ или -.');
    const address=$('endpoint').value.trim();
    if(!address&&(location.hostname.endsWith('github.io')||location.protocol==='file:'))return status('Введи адрес сервера wss:// или выбери «С другом».');
    try{
      const url=new URL(address||((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'));
      if(!['ws:','wss:'].includes(url.protocol)||url.username||url.password)throw Error();
      if(location.protocol==='https:'&&url.protocol!=='wss:')throw Error();
      url.searchParams.set('map',linkMap);url.searchParams.set('room',room);
      close();loading=true;status('Подключение…');
      const ws=wire=new WebSocket(url);
      const timer=setTimeout(()=>{if(wire===ws&&!live)ws.close()},9000);
      ws.onclose=()=>{clearTimeout(timer);if(wire===ws){loading=false;disconnected()}};
      ws.onmessage=e=>{
        if(wire!==ws||typeof e.data!=='string'||e.data.length>20000)return;
        let msg;try{msg=JSON.parse(e.data)}catch{return}
        if(msg?.type==='welcome'&&!live&&typeof msg.id==='string'){
          clearTimeout(timer);live=true;loading=false;storage.setItem('dco_ws13',address);own=msg.id;
          slot=Number.isInteger(msg.slot)?msg.slot%12:0;start();
        }else if(msg?.type==='world'&&live)receive(msg.players);
      };
    }catch{loading=false;status('Проверь адрес сервера. Для HTTPS нужен адрес wss://')}
  };
  return {close,setup,update,history,get ready(){return live},get slot(){return slot}};
}
