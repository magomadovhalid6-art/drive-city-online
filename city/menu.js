import {choices} from './avatar.js';
import {catalog,kits,install,performanceFor,trade} from './profile.js';
export const $=id=>document.getElementById(id);
export const fmt=n=>n.toLocaleString("ru-RU")+' ₵';
const icons={
  car:'M2 16V10L5 5H19L22 10V16H2ZM5 16V19H3V16M19 16V19H21V16M3 10H21M5 13H7M17 13H19',
  garage:'M2 21V7L12 2L22 7V21M6 21V10H18V21M6 14H18M6 18H18',
  user:'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',next:'M4 5L11 12L4 19M13 5L20 12L13 19',
  group:'M13 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M17 4q6 4 0 8M18 15Q22 16 22 20',
  tool:'M21.5 6.7a6.4 6.4 0 0 1-8.6 7.7l-6.7 6.7a2.42 2.42 0 0 1-3.4-3.4l6.7-6.7a6.4 6.4 0 0 1 7.7-8.6l-4.1 4.1 4.3 4.3z',
  gear:'M10 2h4l.7 2.7 2.2 1.2 2.6-.7 2 3.5-2 2v2.6l2 2-2 3.5-2.6-.7-2.2 1.2L14 22h-4l-.7-2.7-2.2-1.2-2.6.7-2-3.5 2-2v-2.6l-2-2 2-3.5 2.6.7 2.2-1.2zM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
  shop:'M4 11V21H20V11M9 21V15H15V21M2 8L4 3H20L22 8Q22 14 17 10Q14 13 12 10Q9 13 7 10Q2 14 2 8ZM8 3L7 9M16 3L17 9'
};
const el=(tag,container,text,cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;container.append(n);return n;
};
const button=(root,text,fn,selected=false)=>{
  const b=el('button',root,text,selected?'selected':'');b.onclick=fn;return b;
};
const colors=[0xf1f1ef,0x15181f,0x566270,0xb6b8bf,0x9a101d,0xf95619,0xf7ba25,0x07503e,0x57b8ed,0x2353ad,0x633599,0xf76892];
export async function copy(value,notify){
  try{await navigator.clipboard.writeText(value);notify('Скопировано')}
  catch{window.prompt('Скопируй код',value)}
}
export function createMenu({p,avatar,save,showToast,preview,studio,network,selectMode,refreshRoute}){
  let page='home',id=p.selected,category=0;
  document.querySelectorAll('[data-icon]').forEach(n=>{
    n.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n.dataset.icon]+'"/></svg>';
  });
  const sync=()=>{
    $('cash').textContent=p.cash.toLocaleString('ru-RU');$('nick').textContent=p.driver;
    $('currentCar').textContent=$('carDisplay').textContent=catalog[p.selected].name;
    $('odo').textContent='Пробег '+(p.meters/1000).toFixed(2)+' км · В гараже '+p.owned.length+' из '+Object.keys(catalog).length;
  };
  function specs(){
    const t=p.tunes[id],data=performanceFor(id,t),stats=$('stats');
    $('series').textContent=(catalog[id].series||'Drive City · Urban').toUpperCase();
    $('modelName').textContent=catalog[id].name;
    stats.replaceChildren();
    for(const [value,k] of [[data.hp,'л. с.'],[data.max,'км/ч'],[(27.78/data.accel).toFixed(1)+' c','0–100']]){
      const cell=el('span',stats,'');el('b',cell,value);el('small',cell,k);
    }
    preview(id);
  }
  function parts(){
    const t=p.tunes[id],area=$('parts'),bar=$('categories');
    const before=area.parentNode.scrollTop;
    area.replaceChildren();bar.replaceChildren();
    ['Мотор','Винилы','Кузов','Выхлоп','Пневма'].forEach((label,i)=>button(bar,label,()=>{category=i;parts();area.parentNode.scrollTop=0},category===i));
    function set(key,value){t[key]=value;save();parts();specs()}
    function options(key,title,items){
      el('h3',area,title);
      const row=el('div',area,'','row');
      for(const [value,label] of items)button(row,label,()=>set(key,value),value===t[key]);
    }
    function palette(key,title){
      el('h3',area,title);
      const row=el('div',area,'','row');
      for(const c of colors){
        const b=button(row,'',()=>set(key,c),c===t[key]);b.classList.add('swatch');
        b.style.background='#'+c.toString(16).padStart(6,'0');b.setAttribute('aria-label',title+' '+b.style.background);
      }
      button(row,'Сброс',()=>set(key,key==='ink'?0xffffff:catalog[id].paint??null));
    }
    function slider(key,title,min,max,unit){
      const label=el('label',area,'','adjust');
      const text=el('span',label,title),value=el('b',label,t[key]+' '+unit);
      const input=el('input',label,'');
      Object.assign(input,{type:'range',min,max,step:1,value:t[key]});
      input.oninput=()=>{
        t[key]=Number(input.value);value.textContent=t[key]+' '+unit;
        if(category===4)t.ride='air';
        if(key==='diameter'&&t.outlet==='auto')t.outlet='twins';
        studio.adjust(t,key);save();
      };
      input.onchange=()=>{parts();specs()};
    }
    if(category===4){
      el('h3',area,'Высота кузова');
      const strip=el('div',area,'','row');
      for(const [name,v] of [['Низко',-8],['Завод',0],['Выше',9]]){
        button(strip,name,()=>{t.front=t.rear=v;set('ride','air')},t.ride==='air'&&t.front===v&&t.rear===v);
      }
      slider('front','Передняя ось',-8,10,'см');slider('rear','Задняя ось',-8,10,'см');
      el('p',area,'Высота сохраняется для этой машины. На цельных моделях ход ограничен.');
      options('slide','Помощь при заносе',[[0,'Стабильность'],[1,'Спорт'],[2,'Дрифт']]);
    }else if(!category||category===3){
      for(const [key,title] of Object.entries(category===3?{exhaust:'Система выпуска'}:
        {engine:'Двигатель',ecu:'Прошивка ЭБУ',intake:'Впуск',turbo:'Наддув',brakes:'Тормоза',grip:'Шины',springs:'Жёсткость подвески'})){
        el('h3',area,title);
        kits[key].forEach((part,i)=>{
          const b=button(area,part.name,()=>{
            if(!install(p,key,i))return showToast('Не хватает денег. За 250 м пути ты получишь 500 ₵');
            save();sync();parts();specs();
          },t[key]===i);
          b.classList.add('option');
          el('small',b,t[key]===i?'Установлено':!part.cost||t.parts.includes(key+i)?'Выбрать':fmt(part.cost));
        });
      }
      if(category===3){
        options('outlet','Расположение труб',[['auto','По системе'],['single','Одна слева'],['twins','Две по краям'],['quad','Четыре'],['center','Центр'],['oval','Овал']]);
        slider('diameter','Диаметр',65,125,'мм');
        options('tips','Насадки',[['steel','Сталь'],['carbon','Карбон'],['titanium','Титан']]);
        el('p',area,'Спорт даёт +2,5% к базовой мощности, Трек даёт +5%. Звук меняется во время езды.');
      }
    }else if(category===1){
      options('vinyl','Рисунок',[[0,'Без винила'],[1,'Две полосы'],[2,'Диагональ'],[3,'Волна'],[4,'Клетка']]);
      palette('ink','Цвет винила');
    }else{
      el('h3',area,'Аэродинамический обвес');
      kits.body.forEach((part,i)=>{
        const b=button(area,part.name,()=>{
          if(!install(p,'body',i))return showToast('Не хватает денег');
          save();sync();parts();specs();
        },t.body===i);
        b.classList.add('option');
        el('small',b,t.body===i?'Установлено':!i||t.parts.includes('body'+i)?'Выбрать':fmt(part.cost));
      });
      palette('paint','Цвет кузова');
      options('rims','Диски',[['sport','Серебро'],['dark','Чёрные']]);
      options('ride','Подвеска',[['stock','Стандарт'],['low','Заниженная'],['air','Пневма']]);
      options('glass','Стёкла',[['clear','Светлые'],['dark','Тонировка']]);
      options('spoiler','Спойлер',[[false,'Нет'],[true,'Спорт']]);
    }
    area.parentNode.scrollTop=before;
  }
  function deal(){
    const market=page==='market',owned=p.owned.includes(id),price=catalog[id].price;
    const shelf=$('shelf'),btn=$('choose'),canSell=price>0;
    for(const b of shelf.children)b.classList.toggle('selected',b.dataset.car===id);
    const active=shelf.querySelector('.selected');
    if(active)active.scrollIntoView({block:'nearest',inline:'nearest'});
    $('deal').textContent=market?(owned?(canSell?'Выкуп за 65% цены. Тюнинг будет снят.':'Стартовая машина остаётся в гараже'):p.cash>=price?'Баланс после покупки   '+fmt(p.cash-price):'Не хватает '+fmt(price-p.cash)):'В гараже  '+p.owned.length+' / '+Object.keys(catalog).length;
    btn.textContent=market&&(!owned||canSell)?(owned?'Продать  ':'Купить  ')+fmt(owned?Math.floor(price*.65):price):p.selected===id?'К выбору карты':'Выбрать авто';
    btn.onclick=()=>{
      if(!market||owned&&!canSell){
        const same=id===p.selected;p.selected=id;save();sync();
        if(same)go('play');else{showToast(catalog[id].name+' выбрана');shelfUI()}
        return;
      }
      if(!owned&&price>p.cash)return showToast('Не хватает '+fmt(price-p.cash));
      const dlg=$('confirmTrade');
      $('dealName').textContent=catalog[id].name;
      $('dealText').textContent=owned?'Продать машину за '+fmt(Math.floor(price*.65))+'? Все её улучшения будут сняты.':'Купить машину за '+fmt(price)+' и выбрать её для поездки?';
      dlg.returnValue='';dlg.onclose=()=>{
        if(dlg.returnValue!=='yes'||!trade(p,id,!owned))return;
        save();sync();shelfUI();specs();showToast(owned?'Автомобиль продан':'Машина добавлена в гараж');
      };
      dlg.showModal();
    };
  }
  function shelfUI(){
    const shelf=$('shelf');shelf.replaceChildren();
    for(const [code,c] of Object.entries(catalog)){
      const owned=p.owned.includes(code);
      if(!owned&&page==='garage')continue;
      const b=button(shelf,c.name,()=>{id=code;deal();specs()});
      b.dataset.car=code;
      const color=p.tunes[code].paint??({sport:0xc12832,taxi:0xffbe28,blackSedan:0x30343b,familySedan:0x196457}[code]||0xb8c4ce);
      b.style.setProperty('--paint','#'+color.toString(16).padStart(6,'0'));
      el('small',b,!owned?fmt(c.price):p.selected===code?'За рулём':'В гараже');
    }
    deal();
  }
  function friends(){
    const root=$('friends');root.replaceChildren();
    for(const [code,name] of network.history){
      if(p.friends.some(f=>f.id===code))continue;
      const row=el('div',root,'','row');el('span',row,'Недавняя поездка · '+name);
      button(row,'Добавить',()=>addFriend(code,name));
    }
    for(const f of p.friends){
      const row=el('div',root,'','row');el('span',row,f.name+' · '+f.id);
      button(row,'Позвать',()=>{$('room').value=[p.id,f.id].sort().join('-');go('online');showToast('Выбери город и передай приглашение другу')});
      const del=button(row,'×',()=>{p.friends=p.friends.filter(a=>a!==f);save();friends()});
      del.setAttribute('aria-label','Удалить '+f.name);
    }
  }
  function addFriend(code,name){
    code=code.trim().toUpperCase();
    if(!/^[A-F0-9]{8}$/.test(code)||code===p.id)return showToast('Нужны 8 символов ID другого водителя');
    if(p.friends.some(f=>f.id===code))return showToast('Друг уже добавлен');
    p.friends.push({id:code,name:name.trim()||'Водитель'});save();friends();showToast('Друг добавлен');
  }
  $('friendForm').onsubmit=e=>{e.preventDefault();addFriend($('friendId').value,$('alias').value);e.target.reset()};
  $('copyId').textContent='ID '+p.id;$('copyId').onclick=()=>copy(p.id,showToast);
  for(const field of [$('playerName'),$('driverName')]){
    field.value=p.driver;
    field.oninput=e=>{
      p.driver=e.target.value.trim()||'Driver';save();sync();
      $(field.id==='driverName'?'playerName':'driverName').value=p.driver;
    };
  }
  function wardrobe(){
    const root=$('outfits');
    root.replaceChildren();
    for(const [key,[title,...values]] of Object.entries(choices)){
      el('h3',root,title);
      const row=el('div',root,'','row');
      values.forEach((value,i)=>{
        const color=typeof value==='number';
        const b=button(row,color?'':value,()=>{
          p.avatar[key]=i;save();avatar.dress(p.avatar);studio.draw();
          for(const btn of row.children)btn.classList.toggle('selected',btn===b);
        },p.avatar[key]===i);
        if(color){
          b.style.background='#'+value.toString(16).padStart(6,'0');b.classList.add('swatch');
          b.setAttribute('aria-label',title+' '+(i+1));
        }
      });
    }
  }

  function go(next){
    if(next==='tune'&&page==='garage'&&p.owned.includes(id)){p.selected=id;save()}
    if(next==='online'){selectMode('online');next='play'}
    if(page==='network'&&next!=='network')network.close();
    page=next;sync();if(next==="play")refreshRoute();
    const garage=['garage','market','tune','avatar'].includes(next);
    $('startScreen').dataset.page=garage?'studio':next;
    document.querySelectorAll('.shell>section').forEach(section=>{section.hidden=section.dataset.page!==$('startScreen').dataset.page});
    $('goBack').hidden=page==='home';$('goBack').dataset.go=page==='network'?'play':'home';
    document.querySelectorAll('.workTop button').forEach(b=>b.classList.toggle('selected',b.dataset.go===next));
    const dressing=page==='avatar';
    $('stats').hidden=$('views').hidden=dressing;
    $('wardrobe').hidden=!dressing;
    if(dressing){
      $('series').textContent='МОЙ ПРОФИЛЬ';
      $('modelName').textContent='Персонаж';
      $('custom').hidden=$('showcase').hidden=true;
      avatar.walk(0);avatar.dress(p.avatar);
      wardrobe();studio.open(avatar.person);
    }else if(garage){
      id=page==='market'?'m4':p.selected;
      $('custom').hidden=next!=='tune';$('showcase').hidden=next==='tune';
      studio.open();
      if(next==='tune'){parts();$('parts').parentNode.scrollTop=0}else shelfUI();
      specs();
    }else if(next==='home'){
      studio.open(undefined,$('homeCar'));preview(p.selected);
      $('homeSpec').textContent=performanceFor(p.selected,p.tunes[p.selected]).hp+' л. с.  /  '+Math.round(p.tunes[p.selected].fuel)+' л';
      $('record').textContent='Рекорд дрифта   '+p.driftBest.toLocaleString('ru-RU');
    }else studio.close();
    if(page==='friends')friends();
    if(page==='network')network.setup();
  }
  $('home').onclick=()=>go('home');
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
  for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>studio.view(Number(b.dataset.angle));
  $('turnLeft').onclick=()=>studio.turn(-1);$('turnRight').onclick=()=>studio.turn(1);
  go('home');return {go,sync,addFriend};
}
