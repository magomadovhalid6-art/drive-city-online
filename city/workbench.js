import {catalog,performanceFor} from './profile.js?v=1.9';
import {torqueCurve,ratios} from './power.js?v=1.9';
const hex=n=>'#'+n.toString(16).padStart(6,'0');
export function field(root,type,attrs){
  const n=document.createElement(type);
  Object.assign(n,attrs);root.append(n);return n;
}
export function slider(root,title,obj,key,min,max,step,changed,unit=''){
  const label=field(root,'label',{className:'slider19',textContent:title});
  const val=field(label,'b',{textContent:obj[key]==null?'Авто':obj[key]+unit});
  const rail=field(label,'input',{type:'range',min,max,step,value:obj[key]??.55});
  rail.setAttribute('aria-label',title);
  rail.oninput=()=>{obj[key]=+rail.value;val.textContent=rail.value+unit};
  rail.onchange=()=>changed();return rail;
}
export function dyno(root,id,t){
  const s=performanceFor(id,t),max=s.cutoff,chart=field(root,'canvas',{width:600,height:285,className:'dyno19'});
  const g=chart.getContext('2d');
  const speed=[],torque=[],power=[];
  for(let n=0;n<=50;n++){
    const rpm=800+(max-800)*n/50;
    speed.push(rpm);torque.push(torqueCurve(rpm,max,s.boost));
    power.push(rpm*torque[n]);
  }
  const scale=s.hp/Math.max(...power);
  const peak=Math.round(Math.max(...torque)*scale*7023);
  g.fillStyle='#06121d';g.fillRect(0,0,600,285);
  g.strokeStyle='#21313e';g.lineWidth=1;
  for(let n=0;n<=10;n++){
    g.beginPath();g.moveTo(20+n*56,54);g.lineTo(20+n*56,235);g.stroke();
    if(n%2===0){g.beginPath();g.moveTo(20,54+n*18);g.lineTo(580,54+n*18);g.stroke()}
  }
  g.font='bold 24px sans-serif';g.lineWidth=4;
  for(const [index,samples] of [power,torque].entries()){
    g.strokeStyle=g.fillStyle=index?'#ffb661':'#62f1dc';g.beginPath();
    const mx=Math.max(...samples);
    samples.forEach((v,n)=>g.lineTo(20+n*11.2,234-v/mx*170));g.stroke();
    g.fillText(index?peak+' Н·м':s.hp+' л. с.',index?320:20,36);
  }
  g.fillStyle='#afc4ce';g.font='19px sans-serif';
  for(let i=0;i<5;i++)g.fillText(Math.round(speed[i*12]),19+i*130,265);
  chart.setAttribute('aria-label',s.hp+' л. с. · '+peak+' Н·м');
}
export function advanced({area,id,t,options,set,sync,parts,specs,save,category,el,button}){
  const title=name=>el('h3',area,name);
  const commit=()=>{save();specs()};
  function color(name,obj,key){
    const row=el('label',area,name,'slider19');
    const input=field(row,'input',{type:'color',value:hex(obj[key]||0xb6b8bf)});
    input.onchange=()=>{obj[key]=parseInt(input.value.slice(1),16);commit()};
  }
  const bar=(title,key,min,max,step,unit)=>slider(area,title,t,key,min,max,step,commit,unit);
  if(category===4){
    title('Расчётный диностенд · об/мин');dyno(area,id,t);
    options('axle','Привод',[['stock','Завод'],['fwd','FWD'],['rwd','RWD'],['awd','AWD']]);
    bar('Блокировка','lock',0,100,5,' %');
    if(t.turbo)bar('Наддув','boost',.4,1.8,.1,' бар');
    else el('p',area,'Для настройки давления установи турбину в разделе «Мотор».');
    bar('Отсечка','cutoff',5800,9200,100,' об/мин');
    title('Передаточные числа');
    bar('Главная пара','final',2.4,4.7,.02);
    ratios.forEach((r,i)=>slider(area,(i+1)+' передача',t.gears,i,+(r*.84).toFixed(2),+(r*1.14).toFixed(2),.01,commit));
    button(area,'Заводские числа',()=>{t.final=3.48;set('gears',[...ratios])});
  }
  if(category===2){
    color('Своя краска',t,'paint');
    options('finish','Лак',[['metal','Металлик'],['matte','Матовый'],['chrome','Хром']]);
    options('neon','Подсветка днища',[[0,'Нет'],[0x09ffd6,'Мята'],[0x497bff,'Синий'],[0xd835fb,'Ультра'],[0xff3146,'Алый']]);
    options('led','Свет фар',[[0xe6f8ff,'Белый'],[0xffdc98,'Тёплый'],[0x99dbff,'Лёд']]);
    if(catalog[id].frame){
      options('bumper','Бампер',[[true,'С накладкой'],[false,'Без накладки']]);
      options('roofCarbon','Крыша',[[false,'Стандарт'],[true,'Карбон']]);
    }
    const model=catalog[id].frame;
    if(model||id==='g90'){
      title('Тонировка по стёклам');
      ['Переднее Л','Переднее П','Заднее Л','Заднее П'].forEach((label,i)=>{
        if(i>1&&model&&(model.roof<1.36||[2,10].includes(model.i)))return;
        slider(area,label,t.tints,i,0,1,.05,commit);
      });
    }
    title('Номер и регион');
    const row=el('div',area,'','row');
    const num=field(row,'input',{value:t.plate,placeholder:'А123ВС',maxLength:6});
    const reg=field(row,'input',{value:t.region,maxLength:3,placeholder:'95',inputMode:'numeric'});
    num.style.width='7em';reg.style.width='4.4em';
    button(row,'Готово',()=>{t.region=reg.value.replace(/\D/g,'').slice(0,3)||'95';set('plate',num.value.toUpperCase().replace(/[^А-ЯA-Z0-9]/g,'').slice(0,6))});
  }
  if(category===5){
    title('Диски и шины');
    if(id!=='g90'&&id!=='priora')options('spokes','Спицы',[[0,'Завод'],...[4,5,6,7,8,9,10,12,16,20].map(n=>[n,n])]);
    color('Цвет диска',t,'rimColor');
    bar('Ширина','tyre',.8,1.32,.02);
    bar('Размер','radius',.91,1.08,.01);
    bar('Развал','camber',-12,5,1,'°');
    bar('Вылет','offset',-3,10,1,' см');
    bar('Пневмоподвеска','air',-7,12,1,' см');
    button(area,'Сбросить',()=>{Object.assign(t,{tyre:1,radius:1,camber:0,offset:0,air:0,rimColor:0});set('spokes',0)});
  }
  if(category===1){
    title('Слои · обе стороны');
    const row=el('div',area,'','row');
    for(const [kind,name] of ['Круг','Полоса','Ромб'].entries()){
      button(row,'+ '+name,()=>set('layers',[...t.layers,{kind,x:0,y:.6,rot:0,size:.55,color:t.ink}])).disabled=t.layers.length>=6;
    }
    for(const [i,l] of t.layers.entries()){
      title((i+1)+' · '+['Круг','Полоса','Ромб'][l.kind]);
      color('Цвет',l,'color');
      for(const [k,n,a,b,d] of [['x','Вдоль',-2,2,.05],['y','Высота',.2,1.25,.025],['size','Масштаб',.1,1.5,.025],['rot','Угол',-180,180,5]])slider(area,n,l,k,a,b,d,commit);
      const r=el('div',area,'','row');
      button(r,'На передний план',()=>set('layers',[...t.layers.filter(a=>a!==l),l]));
      button(r,'Удалить',()=>set('layers',t.layers.filter(a=>a!==l)));
    }
  }
}
