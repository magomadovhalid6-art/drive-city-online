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
export function createMenu({p,save,showToast,preview,studio,network,selectMode,refreshRoute}){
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
    ['Мотор','Винилы','Кузов'].forEach((label,i)=>button(bar,label,()=>{category=i;parts();area.parentNode.scrollTop=0},category===i));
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
    if(!category){
      for(const [key,title] of Object.entries({engine:'Двигатель',turbo:'Наддув',brakes:'Тормоза',grip:'Шины'})){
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
    }else if(category===1){
      options('vinyl','Рисунок',[[0,'Без винила'],[1,'Две полосы'],[2,'Диагональ'],[3,'Волна'],[4,'Клетка']]);
      palette('ink','Цвет винила');
    }else{
      palette('paint','Цвет кузова');
      options('rims','Диски',[['sport','Серебро'],['dark','Чёрные']]);
      options('ride','Подвеска',[['stock','Стандарт'],['low','Заниженная']]);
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
  $('playerName').value=p.driver;
  $('playerName').oninput=e=>{p.driver=e.target.value.trim()||'Driver';save();sync()};

  function go(next){
    if(next==='online'){selectMode('online');next='play'}
    if(page==='network'&&next!=='network')network.close();
    page=next;sync();if(next==="play")refreshRoute();
    const garage=['garage','market','tune'].includes(next);
    $('startScreen').dataset.page=garage?'studio':next;
    document.querySelectorAll('.shell>section').forEach(section=>{section.hidden=section.dataset.page!==$('startScreen').dataset.page});
    $('goBack').hidden=page==='home';$('goBack').dataset.go=page==='network'?'play':'home';
    document.querySelectorAll('.workTop button').forEach(b=>b.classList.toggle('selected',b.dataset.go===next));
    if(garage){
      id=page==='market'?'bmw':p.selected;
      $('custom').hidden=next!=='tune';$('showcase').hidden=next==='tune';
      studio.open();
      if(next==='tune'){parts();$('parts').parentNode.scrollTop=0}else shelfUI();
      specs();
    }else studio.close();
    if(page==='friends')friends();
    if(page==='network')network.setup();
  }
  $('home').onclick=()=>go('home');
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
  $('turnLeft').onclick=()=>studio.turn(-1);$('turnRight').onclick=()=>studio.turn(1);
  go('home');return {go,sync,addFriend};
}
