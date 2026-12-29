export const tank=55;
export const costPerLitre=12;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function useFuel(t,meters,gas,slip,hp){
  const litres=meters*(.00125+Math.min(1100,hp)*.0000014)*(gas?1:.27)*(slip>12?1.4:1);
  t.fuel=Math.max(0,t.fuel-litres);
}
export function fill(p,t,litres,service){
  const amount=Math.max(0,Math.min(tank-t.fuel,litres));
  const price=Math.ceil(amount*costPerLitre);
  if(!service||amount<=0||price>p.cash)return false;
  p.cash-=price;t.fuel+=amount;return true;
}
export function buy(p,city,home){
  p.homes[city]??=[];
  if(p.homes[city].includes(home.id)||home.price>p.cash)return false;
  p.cash-=home.price;p.homes[city].push(home.id);return true;
}
export function air(t){
  if(t.ride==='air')return [t.front/100,t.rear/100];
  return t.ride==='low'?[-.055,-.055]:[0,0];
}
