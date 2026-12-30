// Игровые, условные характеристики. Старый автопарк переносим без оплаты.
import {extendFleet,legacyFrames} from './series.js?v=1.9';
import {ratios} from './power.js?v=1.9';
export const catalog = {
  g90:{name:'BMW M5 G90',series:'G90 · M Hybrid',hp:727,max:305,price:48500,paint:0x255e54,drive:'awd',width:1.97},
  m4: {name:'BMW M4',series:'G82 · Competition',hp:510,max:280,price:38000,paint:0xb0ca30,drive:'rwd',length:4.79},
  g63: {name:'Mercedes G63',series:'AMG · W463',hp:585,max:240,price:49000,paint:0x42484f,drive:'awd',length:4.85},
  rs7: {name:'Audi RS7',series:'C8 · Sportback',hp:600,max:280,price:46500,paint:0x983041,drive:'awd',length:5.01},
  camry: {name:'Toyota Camry',series:'XV70 · 3.5',hp:249,max:220,price:18500,paint:0xe7e6dd,drive:'fwd',length:4.88},
  vesta: {name:'Lada Vesta',series:'Sport · 1.8',hp:145,max:198,price:10500,paint:0x2685ae,drive:'fwd',length:4.42},
  bmw: {name:'BMW M5',series:'F90 · Competition',drive:'awd',hp:625,max:285,price:42000,paint:0x5086b9},
  benz: {name:'Mercedes E 63 S',series:'AMG · W213',drive:'awd',hp:612,max:280,price:46000,paint:0xc2c5cb},
  priora: {name:'Lada Priora',series:'2170 · Седан',hp:106,max:180,price:0,paint:0x343a44},
  niva: {name:'Lada Niva',series:'Legend · 4×4',length:3.74,paint:0x466348,drive:'awd',type:2,hp:145,max:159,price:8000},
  granta: {name:'Lada Granta',series:'FL · Седан',length:4.27,paint:0xd6d9df,drive:'fwd',type:1,hp:162,max:198,price:9000},
  camry80: {name:'ВАЗ-2107',series:'Классика · 1.6',type:6,hp:115,max:173,price:6500},
  blackSedan: {name:'Genesis G80',series:'DH · Седан',type:5,hp:249,max:233,price:17000},
  silverSedan: {name:'BMW 3',series:'F30 · Седан',type:4,hp:207,max:221,price:14000},
  familySedan: {name:'Honda Civic',series:'EG · Седан',drive:'fwd',type:7,hp:139,max:187,price:7800},
  sport: {name:'Porsche 718',series:'Cayman · Купе',type:0,hp:430,max:265,price:26000},
  taxi: {name:'VW Jetta',series:'VI · Такси',type:3,hp:152,max:190,price:8900}
};
extendFleet(catalog);
legacyFrames(catalog);
export const engines=[
  {name:'Заводской',hp:0,cost:0},
  {name:'V6 · 3.0 Turbo',hp:450,cost:4500},
  {name:'V8 · 4.4 Bi-Turbo',hp:720,cost:9500},
  {name:'V12 · 6.0',hp:880,cost:16500}
];
export const kits={
  engine:engines,
  piston:[{name:'Литые',cost:0},{name:'Кованые +5%',cost:1900},{name:'Гоночные +9%',cost:3800}],
  box:[{name:'Штатная',cost:0},{name:'Короткая',cost:1500},{name:'Секвентальная',cost:4200}],
  turbo:[{name:'Стандарт',cost:0},{name:'Турбина',cost:1800},{name:'Две турбины',cost:3800}],
  ecu:[{name:'Штатная',cost:0},{name:'Отклик +6%',cost:1250},{name:'Спорт +11%',cost:3000}],
  intake:[{name:'Штатный фильтр',cost:0},{name:'Холодный впуск +4%',cost:950},{name:'Ресивер +7%',cost:2200}],
  exhaust:[{name:'Заводской',cost:0},{name:'Спорт · 2 трубы',cost:1300},{name:'Трек · 4 трубы',cost:3200}],
  springs:[{name:'Комфорт',cost:0},{name:'Спорт',cost:1500},{name:'Койловеры',cost:2800}],
  body:[{name:'Стандарт',cost:0},{name:'Street · пороги',cost:1100},{name:'Track · карбон',cost:2600}],
  brakes:[{name:'Заводские',cost:0},{name:'Спорт',cost:900},{name:'Керамика',cost:2600}],
  grip:[{name:'Дорожные',cost:0},{name:'Полуслики',cost:1200},{name:'Слики',cost:2250}]
};
export function defaults(id){
  return {paint:catalog[id].paint??null,vinyl:0,ink:0xffffff,glass:'clear',ride:'stock',
    spoiler:false,rims:'sport',engine:0,turbo:0,brakes:0,grip:0,ecu:0,intake:0,exhaust:0,body:0,springs:0,tips:'steel',parts:[],piston:0,box:0,boost:1,final:3.48,gears:[...ratios],cutoff:7200,lock:30,
    axle:'stock',camber:0,offset:0,tyre:1,radius:1,air:0,finish:'metal',neon:0,plate:'',region:'95',layers:[],
    spokes:0,rimColor:0,led:0xe6f8ff,tints:[null,null,null,null],bumper:true,roofCarbon:false};
}
export function performanceFor(id,t){
  const base=catalog[id], hp=Math.round((engines[t.engine].hp||base.hp)*
    (1+.13*t.turbo*(t.boost??1)+[0,.05,.09][t.piston||0]+[0,.06,.11][t.ecu??0]+[0,.04,.07][t.intake??0]+.025*(t.exhaust||0)));
  const length=base.length||({g90:5.09,priora:4.47,camry80:4.4,blackSedan:4.79,familySedan:4.5,silverSedan:4.74,sport:4.5,taxi:4.54}[id]||5);
  const high=id==='g63'||id==='niva'||base.frame?.roof>1.65;
  return {hp,length,width:base.width||(high?1.95:1.82),wheelbase:length*(base.frame?.wheelbase||.59),
    wheel:(high?.404:.352)*t.radius,cutoff:t.cutoff,gears:t.gears,final:t.final*(t.box===1?1.14:1),
    lock:t.lock/100,boost:t.turbo*t.boost,box:t.box,drive:t.axle&&t.axle!=='stock'?t.axle:base.drive||(['priora','granta','taxi'].includes(id)?'fwd':'rwd'),
    grip:1+.082*t.grip+.02*t.body+(t.tyre-1)*.22-Math.abs(t.camber)*.003,spring:t.springs,high,max:Math.min(345,Math.round(base.max*Math.pow(hp/base.hp,.28))),
    accel:2.8*Math.pow(hp/106,.62)*(1+.04*t.grip),braking:20+t.brakes*4,steer:1.28+t.grip*.1};
}
export function readProfile(storage){
  const get=(k,f)=>{try{return JSON.parse(storage.getItem(k)??'null')??f}catch{return f}};
  const old=get('dco_owned',[]);
  const legacy=Object.keys(catalog).filter(id=>id==='priora'||catalog[id].type!==undefined);
  const current=storage.getItem('dco_selected_car');
  const prev=get('drive19',null)||get('drive13',null);
  const p=prev||{
    cash:50000+Math.max(0,Number(storage.getItem('dco_money'))||0),
    owned:legacy,selected:legacy.includes(current)?current:'priora',
    tunes:{},meters:0,friends:[],driver:storage.getItem('dco_driver')||'Driver',
    id:Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()
  };
  if(!prev){
    if(Array.isArray(old))for(const id of old)if(Object.prototype.hasOwnProperty.call(catalog,id)&&!p.owned.includes(id))p.owned.push(id);
    p.tunes[p.selected]={...defaults(p.selected),...get('dco_tuning',{})};
  }
  for(const id in catalog){
    const t=p.tunes[id]={...defaults(id),...p.tunes[id]};
    if(t.paint==null&&catalog[id].paint)t.paint=catalog[id].paint;
    for(const key of Object.keys(kits))if(!Number.isInteger(t[key])||!kits[key][t[key]])t[key]=0;
    if(!Array.isArray(t.parts))t.parts=[];
  }
  p.settings={wheel:900,sensitivity:1,abs:true,esp:true,tcs:true,manual:false,tilt:false,size:1,left:0,right:0,
    mirror:false,autoRear:true,distance:6.55,height:0,cycle:false,quality:'medium',...p.settings};
  p.settings.tilt=false;
  p.career={bank:0,xp:0,homes:[],best:{},parking:{},lastDay:'',fleet:{},medals:[],...p.career};
  p.avatar={sex:0,beard:0,face:0,extra:0,skin:1,hair:0,style:0,top:1,color:0,jeans:0,shoes:0,...p.avatar};
  p.jobs={taxi:0,courier:0,parking:0,...p.jobs};
  for(const key of ['truck','tow','police','repair'])p.jobs[key]??=0;
  if(!p.owned.includes(p.selected))p.selected='priora';
  return p;
}
export function trade(p,id,buy){
  const c=catalog[id];
  if(!c?.price||p.owned.includes(id)===buy)return false;
  if(buy){
    if(p.cash<c.price)return false;
    p.cash-=c.price;p.owned.push(id);p.selected=id;
  }else{
    p.owned=p.owned.filter(v=>v!==id);
    p.cash+=Math.floor(c.price*.65);
    p.tunes[id]=defaults(id);delete p.career.fleet[id];
    if(p.selected===id)p.selected='priora';
  }
  return true;
}
export function install(p,key,i){
  const t=p.tunes[p.selected], part=kits[key]?.[i];
  if(!part)return false;
  const code=key+i;
  if(part.cost&&!t.parts.includes(code)){
    if(part.cost>p.cash)return false;
    p.cash-=part.cost;t.parts.push(code);
  }
  t[key]=i;return true;
}
export function earn(p,meters){
  const start=Math.floor(p.meters/250);
  p.meters+=Math.max(0,meters);
  const gained=(Math.floor(p.meters/250)-start)*500;
  p.cash+=gained;return gained;
}
