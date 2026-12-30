export const ratios=[3.42,2.19,1.54,1.19,.96,.78];
export const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
export function torqueCurve(rpm,cutoff,boost){
  const n=limit(rpm/cutoff,0,1.1);
  return (.66+.34*Math.sin(Math.PI*n))*(1-boost*.14*(1-Math.min(1,n*2.7)));
}
export function transmission(q,dt,gear,key,s,manual){
  const v=Math.abs(q.v), gas=Number(key.gas);
  const neutral=gear==='N'||key.clutch;
  q.shift=Math.max(0,q.shift-dt);
  const rpmAt=g=>v*60/(s.wheel*2*Math.PI)*s.final*s.gears[g-1];
  if(!manual&&gear==='D'&&!q.shift){
    const rpm=rpmAt(q.number);
    if(q.number<6&&rpm>s.cutoff*(.54+.37*gas)){q.number++;q.shift=s.box===2?.07:.17}
    else if(q.number>1&&rpm<s.cutoff*(.22+.16*gas)&&rpmAt(q.number-1)<s.cutoff*.88){q.number--;q.shift=s.box===2?.06:.14}
  }
  const moving=gear==='R'?rpmAt(1)*.86:rpmAt(q.number);
  const engage=manual&&gear==='D'&&!neutral;
  if(engage&&moving<510&&((q.number>1&&v<1)||(!gas&&q.moving&&v<.6))){
    q.stall=true;
  }
  if(v>2)q.moving=true;
  if(neutral||gear==='R')q.moving=false;
  const target=q.stall?0:neutral?820+gas*(s.cutoff-820):Math.max(820+gas*550,moving);
  q.rpm+=(Math.min(s.cutoff,target)-q.rpm)*(1-Math.exp(-dt*13));
  q.cut=!neutral&&moving>s.cutoff;
  if(neutral||q.stall||q.cut)return 0;
  const ratio=gear==='R'?1:s.gears[q.number-1]/ratios[0];
  return (q.shift?.25:1)*Math.pow(ratio,.64)*s.final/3.48*torqueCurve(q.rpm,s.cutoff,s.boost)*1.17;
}
// Проверка двух повёрнутых прямоугольников по четырём разделяющим осям.
export function overlaps(x,z,a,w,l,X,Z,b,W,L){
  const dx=X-x,dz=Z-z;
  if(Math.abs(dx)>w+l+W+L||Math.abs(dz)>w+l+W+L)return false;
  const c=Math.abs(Math.cos(a-b)),s=Math.abs(Math.sin(a-b));
  const ax=Math.cos(a),az=Math.sin(a),bx=Math.cos(b),bz=Math.sin(b);
  return Math.abs(dx*ax-dz*az)<w+W*c+L*s&&Math.abs(dx*az+dz*ax)<l+L*c+W*s
    &&Math.abs(dx*bx-dz*bz)<W+w*c+l*s&&Math.abs(dx*bz+dz*bx)<L+l*c+w*s;
}
