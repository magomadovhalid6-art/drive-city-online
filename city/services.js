import {buy,fill,distance,costPerLitre,tank} from './economy.js';
import {$,fmt} from './menu.js';

export function services({p,save,toast,release,repair,recover,state}){
  const box=$('serviceBox'),list=$('serviceList');
  function row(title,desc,fn,disabled=false){
    const button=document.createElement('button'),b=document.createElement('b'),small=document.createElement('small');
    b.textContent=title;small.textContent=desc;button.disabled=disabled;
    button.append(b,small);button.onclick=fn;list.append(button);
  }
  function finish(msg){
    save();box.close();$('tripCash').textContent=fmt(p.cash);toast(msg);
  }
  function open(){
    const {world,pos,t,speed,condition,walking}=state();
    release();list.replaceChildren();
    const stopped=speed<1&&!walking;
    const nav=a=>{world.pin={...a.stop,label:a.label};box.close();toast(a.label+' · метка на карте')};
    const near=a=>Math.min(distance(pos,a),distance(pos,a.stop));
    const fuel=world.stations.slice().sort((a,b)=>near(a)-near(b))[0];
    const canFill=near(fuel)<18;
    $('serviceInfo').textContent=fmt(p.cash)+'   ·   '+t.fuel.toFixed(1)+' / '+tank+' л   ·   Кузов '+condition+'%';
    if(t.fuel<1)row('Аварийная канистра','Бесплатно · 5 л',()=>{t.fuel+=5;finish('В баке ещё 5 л')},!stopped);
    if(canFill){
      for(const size of [10,tank]){
        const price=Math.ceil(Math.min(size,tank-t.fuel)*costPerLitre);
        row(size===10?'Залить 10 л':'Полный бак',!stopped?'Остановись в машине':price?fmt(price):'Бак полон',()=>{
          const here=state();
          if(here.speed>=1||here.walking||Math.min(distance(here.pos,fuel),distance(here.pos,fuel.stop))>=18){box.close();toast('Остановись на АЗС');return}
          if(fill(p,t,size,true)){world.pin=null;finish('Заправлено · '+t.fuel.toFixed(1)+' л')}
          else toast('Недостаточно денег');
        },!stopped||!price);
      }
    }else row('К ближайшей АЗС',Math.round(near(fuel))+' м · '+costPerLitre+' ₵ за литр',()=>nav(fuel));
    if(world.pin)row('Убрать метку',world.pin.label,()=>{world.pin=null;box.close()});
    if(condition<100)row('Ремонт кузова',stopped?'Бесплатно':'Остановись в машине',()=>{repair();finish('Машина отремонтирована')},!stopped);
    row('Вернуть на дорогу','К ближайшей улице',()=>{recover();finish('Машина на дороге')},walking);
    for(const a of world.houses.slice().sort((a,b)=>near(a)-near(b))){
      const owned=p.homes[world.id]?.includes(a.id);
      if(owned||near(a)>24){
        row(a.label+' · '+(owned?'Мой дом':fmt(a.price)),Math.round(near(a))+' м · показать на карте',()=>nav(a));
      }else{
        row('Купить · '+a.label+' · '+fmt(a.price),speed>=1?'Сначала остановись':p.cash<a.price?'Недостаточно денег':'После покупки здесь можно начать поездку',()=>{
          list.replaceChildren();
          row('Подтвердить покупку',a.label+' · '+fmt(a.price),()=>{
            if(state().speed>=1||distance(state().pos,a.stop)>24&&distance(state().pos,a)>24){box.close();return}
            if(buy(p,world.id,a)){a.markOwned(true);world.pin=null;finish('Дом куплен · доступен в выборе старта')}
          });
          row('Отмена','Вернуться',open);
        },speed>=1||p.cash<a.price);
      }
    }
    if(!box.open)box.showModal();
  }
  $('service').onclick=open;
  let previous='';
  return {update(world,pos,t){
    const near=a=>distance(a,pos)<18||distance(a.stop,pos)<18;
    const title=t.fuel<1?'Канистра':world.stations.some(near)?'Заправка':world.houses.some(a=>distance(a,pos)<24||distance(a.stop,pos)<24)?'Дом':'Сервис';
    if(previous!==title){$('service').textContent=title;previous=title}
    const fuel=Math.ceil(t.fuel)+' л';
    if($('fuel').textContent!==fuel)$('fuel').textContent=fuel;
    $('fuel').classList.toggle('low',t.fuel<8);
  }};
}
