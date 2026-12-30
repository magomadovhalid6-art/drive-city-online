import {field,slider} from './workbench.js?v=1.9';
import {places} from './expansion.js?v=1.9';
import {limit} from './power.js?v=1.9';
import {$,fmt} from './menu.js?v=1.9';

export function drivingPanel({p,save,release,toast,context,travel,service,inspect,photo,restart}){
  const settings=p.settings,dlg=$('board19'),tabs=$('boardTabs'),body=$('boardBody');
  let tilt=0;
  function apply(){
    $('manual19').hidden=!settings.manual;
    for(const [name,value] of [['controls',settings.size],['left',settings.left+'vw'],['right',-settings.right+'vw']])
      document.documentElement.style.setProperty('--'+name+'19',value);
    save();
  }
  apply();
  window.addEventListener('deviceorientation',e=>{
    if(!settings.tilt)return;
    const a=screen.orientation?.angle??window.orientation??0;
    tilt=limit((a%180?(a===90?e.beta:-e.beta):e.gamma)/32,-1,1);
  });
  const button=(area,textContent,onclick,chosen=false)=>field(area,'button',{textContent,onclick,className:chosen?'selected':''});
  const header=textContent=>field(body,'h3',{textContent});
  const note=textContent=>field(body,'p',{textContent});
  const row=()=>field(body,'div',{className:'row'});
  function show(page){
    tabs.replaceChildren();body.replaceChildren();
    const state=context();
    const group=state?[['auto','Авто'],['map','Карта']]:[];
    for(const [k,name] of [...group,['wheel','Управление'],['camera','Камеры и свет']])
      button(tabs,name,()=>show(k),page===k);
    const toggle=(area,k,title)=>button(area,title,async()=>{
      if(k==='tilt'&&!settings.tilt){
        const sensor=window.DeviceOrientationEvent;
        try{
          if(!sensor||sensor.requestPermission&&await sensor.requestPermission()!=='granted')throw Error();
        }catch{return note('Датчик наклона недоступен. Разреши доступ к движению устройства в Safari.')}
      }
      settings[k]=!settings[k];if(k==='manual')restart();apply();show(page);
    },settings[k]);
    if(page==='wheel'){
      header('Коробка передач и помощники');
      const area=row();
      for(const [k,title] of [['manual',settings.manual?'МКПП':'АКПП'],['abs','ABS'],['esp','ESP'],['tcs','TCS'],['tilt','Наклон']])toggle(area,k,title);
      note('Нажми педаль и веди палец вверх для полного нажатия или вниз для плавного старта. На механике удерживай сцепление и нажимай − или +. На клавиатуре используй Shift и Q / E.');
      slider(body,'Оборот руля',settings,'wheel',180,900,90,apply,'°');
      slider(body,'Чувствительность',settings,'sensitivity',.5,2,.1,apply,'×');
      slider(body,'Размер кнопок',settings,'size',.75,1.15,.05,apply,'×');
      slider(body,'Сдвиг руля',settings,'left',0,8,1,apply,'%');
      slider(body,'Сдвиг педалей',settings,'right',0,8,1,apply,'%');
    }else if(page==='camera'){
      const area=row();
      toggle(area,'autoRear','Камера при R');toggle(area,'mirror','Зеркало в салоне');
      toggle(area,'cycle','Смена дня и ночи');
      slider(body,'Расстояние до машины',settings,'distance',4,11,.25,apply,' м');
      slider(body,'Высота камеры',settings,'height',-1,3,.1,apply,' м');
      note('Кнопка камеры переключает вид сзади, из салона, с капота, с бампера и сверху. Двойное касание возвращает исходный ракурс.');
    }else if(page==='map'){
      const {world,online,foot}=state;
      header('Выбери место');
      note(world.goal?'Заверши или отмени заказ, чтобы поставить другую метку.':'Метка показывает направление на мини-карте. Переезд доступен за рулём в одиночной игре после остановки.');
      for(const pt of [...places,['Центр',-3.5,-48,0]]){
        const area=row();
        button(area,pt[0],()=>{
          if(world.goal)return;
          world.destination={x:pt[1],z:pt[2],label:pt[0]};dlg.close();toast('Метка · '+pt[0]);
        },world.destination?.label===pt[0]).disabled=!!world.goal;
        if(!online&&!foot)button(area,'Перенестись',()=>{dlg.close();travel(pt)}).disabled=!!world.goal;
      }
      if(world.destination)button(row(),'Убрать метку',()=>{world.destination=null;show(page)});
    }else{
      const {name,car,condition,near,stall,parts}=state;
      header(name+' · '+fmt(p.cash));
      note('Бак '+car.fuel.toFixed(1)+' / 60 л  ·  Кузов '+condition+'%  ·  Грязь '+Math.floor(car.dirt*100)+'%');
      const tools=row();
      button(tools,'Фоторежим',()=>{dlg.close();photo()});
      if(parts)button(tools,'Осмотр',()=>{dlg.close();inspect()});
      if(stall)button(tools,'Запуск двигателя',()=>{restart();dlg.close()});
      if(car.fuel<=1)button(tools,'Запасная канистра +5 л',()=>{car.fuel+=5;apply();show(page)});
      if(near){
        header('Сервис');
        for(const [text,kind,price] of [['Полный бак','gas',Math.ceil((60-car.fuel)*22)],['Мойка','wash',car.dirt>0?75:0],['Ремонт','repair',(100-condition)*20]]){
          button(row(),text+' · '+fmt(price),()=>{
            if(!price||p.cash<price)return;
            if(service(kind)){p.cash-=price;$('tripCash').textContent=fmt(p.cash);apply();show(page)}
          }).disabled=!price||p.cash<price;
        }
      }else button(row(),'Найти АЗС и мойку',()=>show('map'));
      note('Новые локации и быстрый переезд доступны во вкладке «Карта».');
    }
    dlg.scrollTop=0;
  }
  function open(page){
    release();dlg.querySelector('h2').textContent=context()?'В дороге':'Настройки';
    show(page);dlg.showModal();
  }
  $('drivePanel').onclick=()=>open('auto');
  $('drivingPrefs').onclick=()=>open('wheel');
  return {open,steer:()=>settings.tilt?tilt:0};
}
