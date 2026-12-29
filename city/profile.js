// Игровые, условные характеристики. Старый автопарк переносим без оплаты.
export const catalog = {
  bmw: {name:'BMW M5',series:'F90 · Competition',hp:625,max:285,price:42000,paint:0x5086b9},
  benz: {name:'Mercedes-AMG',series:'E 63 S · W213',hp:612,max:280,price:46000,paint:0xc2c5cb},
  priora: {name:'Lada Priora',series:'2170 · Седан',hp:106,max:180,price:0,paint:0x343a44},
  niva: {name:'4×4 SUV',type:2,hp:145,max:159,price:8000},
  granta: {name:'City Sedan',type:1,hp:162,max:198,price:9000},
  camry80: {name:'Classic 80',type:6,hp:115,max:173,price:6500},
  blackSedan: {name:'Black Sedan',type:5,hp:249,max:233,price:17000},
  silverSedan: {name:'Silver Sedan',type:4,hp:207,max:221,price:14000},
  familySedan: {name:'Family 90',type:7,hp:139,max:187,price:7800},
  sport: {name:'Sport GT',type:0,hp:430,max:265,price:26000},
  taxi: {name:'City Taxi',type:3,hp:152,max:190,price:8900}
};
export const engines=[
  {name:'Заводской',hp:0,cost:0},
  {name:'V6 · 3.0 Turbo',hp:450,cost:4500},
  {name:'V8 · 4.4 Bi-Turbo',hp:720,cost:9500},
  {name:'V12 · 6.0',hp:880,cost:16500}
];
export const kits={
  engine:engines,
  turbo:[{name:'Стандарт',cost:0},{name:'Stage 1',cost:1800},{name:'Stage 2',cost:3800}],
  brakes:[{name:'Заводские',cost:0},{name:'Спорт',cost:900},{name:'Керамика',cost:2600}],
  grip:[{name:'Дорожные',cost:0},{name:'Полуслики',cost:1200},{name:'Слики',cost:2250}]
};
export function defaults(id){
  return {paint:catalog[id].paint??null,vinyl:0,ink:0xffffff,glass:'clear',ride:'stock',
    spoiler:false,rims:'sport',engine:0,turbo:0,brakes:0,grip:0,parts:[]};
}
export function performanceFor(id,t){
  const base=catalog[id], hp=Math.round((engines[t.engine].hp||base.hp)*(1+.13*t.turbo));
  return {hp,max:Math.min(345,Math.round(base.max*Math.pow(hp/base.hp,.28))),
    accel:2.8*Math.pow(hp/106,.62)*(1+.04*t.grip),braking:20+t.brakes*4,steer:1.28+t.grip*.1};
}
export function readProfile(storage){
  const get=(k,f)=>{try{return JSON.parse(storage.getItem(k)??'null')??f}catch{return f}};
  const old=get('dco_owned',[]);
  const legacy=Object.keys(catalog).filter(id=>id!=='bmw'&&id!=='benz');
  const current=storage.getItem('dco_selected_car');
  const prev=get('drive13',null);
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
  for(const id in catalog)if(!p.tunes[id])p.tunes[id]=defaults(id);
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
    p.tunes[id]=defaults(id);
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
