import {driver,encodeAvatar,decodeAvatar} from './avatar.js?v=1.9';
import {accessories} from './trim.js?v=1.9';
import {$,copy} from './menu.js?v=1.9';
import {districts} from './traffic.js?v=1.9';
import {catalog,defaults} from './profile.js?v=1.9';
import {saloon,releaseObject} from './saloons.js?v=1.9';
import {carTypes} from './vehicles.js?v=1.9';
import {model} from './assets.js?v=1.9';
import {painted} from './materials.js?v=1.9';
import * as T from '../vendor/three.js';

export function online({releaseInputs,p,scene,remotePriora,remoteGrand,dressVehicle,getMap,start,toast,storage}){
  let peer,wire,own,live=false,last=0,slot=0,linkMap,loading=false;
  let direct=location.hostname.endsWith('github.io')||location.protocol==='file:';
  const cars=new Map(),history=new Map();
  const rtc=typeof window.RTCPeerConnection==='function';
  const status=msg=>$('linkStatus').textContent=msg;
  const chat=$('chat'),box=$('chatBox'),messages=$('messages'),say=$('say');
  let unread=0,sent=-Infinity;
  function resetChat(){
    box.close();messages.replaceChildren();say.value='';chat.hidden=true;
    chat.textContent='Чат';unread=0;sent=-Infinity;
  }
  function line(name,text,mine){
    if(!live||typeof text!=='string'||!text.trim())return;
    const row=document.createElement('p'),who=document.createElement('strong');
    who.textContent=(mine?'Ты':String(name||'Игрок').slice(0,18))+'  ';
    row.append(who,document.createTextNode(text.slice(0,160)));
    messages.append(row);
    if(messages.children.length>60)messages.firstChild.remove();
    messages.scrollTop=messages.scrollHeight;
    if(!box.open&&!mine)chat.textContent='Чат · '+(++unread);
  }
  chat.onclick=()=>{
    if(!live)return;
    releaseInputs();unread=0;chat.textContent='Чат';
    $('chatTitle').textContent=direct?'Чат с другом':'Чат · '+$('room').value.trim();
    box.showModal();messages.scrollTop=messages.scrollHeight;say.focus();
  };
  $('chatForm').onsubmit=e=>{
    e.preventDefault();
    const text=say.value.trim(),now=performance.now();
    if(!text||!live)return;
    if(now-sent<700||wire.bufferedAmount>16384){say.placeholder='Подожди секунду';return}
    try{
      wire.send(JSON.stringify({type:'chat',text}));
      if(direct)line(p.driver,text,true);
      say.value='';sent=now;say.focus();
    }catch{disconnected()}
  };
  function title(){
    const label=live?'ОНЛАЙН · '+(cars.size+1):'НЕТ СВЯЗИ';
    if($('playerCount').textContent!==label)$('playerCount').textContent=label;
  }
  function drop(id){
    const c=cars.get(id);if(!c)return;
    if(c.walker){scene.remove(c.walker.person);releaseObject(c.walker.person)}
    if(c.trim)releaseObject(c.trim);
    scene.remove(c.group);if(c.custom)releaseObject(c.custom);
    if(c.shared)c.shared.traverse(part=>{if(part.isMesh)part.material.dispose()});
    c.tag.material.map.dispose();c.tag.material.dispose();cars.delete(id);
  }
  function clean(){for(const id of cars.keys())drop(id)}
  function close(){
    resetChat();live=false;loading=false;
    const previous=wire;wire=null;previous?.close();peer?.close();peer=null;
    clean();slot=0;own=null;
  }
  function disconnected(){
    const active=live;resetChat();live=false;clean();title();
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
    t.body=[1,2].includes(s.body)?s.body:0;
    t.exhaust=[1,2].includes(s.exhaust)?s.exhaust:0;t.spoiler=s.spoiler===true;
    c.trim=new T.Group();accessories(code,t,c.trim);group.add(c.trim);
    if(entry.length||code==='bmw'||code==='benz'){
      c.custom=saloon(code,t,new Set());group.add(c.custom);
    }else{
      let mesh;
      // Ограничиваем число тяжёлых копий Priora на телефонах.
      if(code==='g90'){
        if(cars.size<=2)try{mesh=await remoteGrand(t)}catch{}
        if(!mesh){
          if(cars.get(s.id)===c){c.custom=saloon('bmw',t,new Set());group.add(c.custom)}
          return;
        }
      }else if(code==='priora'&&cars.size<=2){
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
  function update(car,dt,person){
    if(!live)return [];
    chat.hidden=false;
    const now=performance.now();
    if(now-last>80&&wire.bufferedAmount<16384){
      last=now;const t=p.tunes[p.selected];
      const foot=person.visible?{x:person.position.x,z:person.position.z,yaw:person.rotation.y%(2*Math.PI)}:null;
      try{wire.send(JSON.stringify({type:'state',foot,avatar:encodeAvatar(p.avatar),exhaust:t.exhaust,body:t.body,spoiler:t.spoiler,name:p.driver,driver:p.id,car:p.selected,paint:t.paint,ink:t.ink,
        vinyl:t.vinyl,x:car.position.x,z:car.position.z,yaw:car.rotation.y%(Math.PI*2)}))}
      catch{disconnected();return []}
    }
    const dots=[];
    for(const c of cars.values()){
      const {group,s,tag}=c;
      const here=person.visible?person.position:car.position;
      group.visible=group.position.distanceToSquared(here)<230**2;
      const a=1-Math.exp(-dt*12),r=s.yaw-group.rotation.y;
      group.position.x+=(s.x-group.position.x)*a;group.position.z+=(s.z-group.position.z)*a;
      group.rotation.y+=Math.atan2(Math.sin(r),Math.cos(r))*a;
      const f=s.foot;
      if(f&&[f.x,f.z,f.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<2000)){
        if(!c.walker){
          c.walker=driver();c.walker.dress(decodeAvatar(typeof s.avatar==='string'?s.avatar:''));
          c.phase=0;scene.add(c.walker.person);
        }
        const walker=c.walker.person;
        if(tag.parent!==walker){walker.add(tag);walker.position.set(f.x,0,f.z)}
        const dx=f.x-walker.position.x,dz=f.z-walker.position.z;
        walker.position.x+=dx*a;walker.position.z+=dz*a;
        walker.rotation.y=f.yaw;walker.visible=walker.position.distanceToSquared(here)<115**2;
        c.phase+=Math.hypot(dx,dz)*a*3.2;
        c.walker.walk(Math.hypot(dx,dz)>.055?.62*Math.sin(c.phase):0);
        dots.push(walker.position);
      }else{
        if(c.walker){c.walker.person.visible=false;if(tag.parent!==group)group.add(tag)}
        dots.push(group.position);
      }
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
      try{const msg=JSON.parse(e.data);if(msg.type==='state')receive([{...msg,id:'peer'}]);else if(msg.type==='chat')line(cars.get('peer')?.s.name,msg.text,false)}catch{}
    };
  }
  function makePeer(host){
    close();loading=true;slot=host?0:1;$('outgoing').hidden=true;
    const pc=peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    if(host)channel(pc.createDataChannel('drive',{ordered:false}));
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
      ws.onclose=e=>{clearTimeout(timer);if(wire===ws){
        loading=false;disconnected();if(e.reason==='full')status('Комната заполнена. Выбери другое название.');
      }};
      ws.onmessage=e=>{
        if(wire!==ws||typeof e.data!=='string'||e.data.length>20000)return;
        let msg;try{msg=JSON.parse(e.data)}catch{return}
        if(msg?.type==='welcome'&&!live&&typeof msg.id==='string'){
          clearTimeout(timer);live=true;loading=false;storage.setItem('dco_ws13',address);own=msg.id;
          slot=Number.isInteger(msg.slot)?msg.slot%12:0;start();
        }else if(msg?.type==='world'&&live)receive(msg.players);
        else if(msg?.type==='chat'&&live)line(msg.name,msg.text,msg.id===own);
      };
    }catch{loading=false;status('Проверь адрес сервера. Для HTTPS нужен адрес wss://')}
  };
  return {close,setup,update,history,get ready(){return live},get slot(){return slot}};
}
