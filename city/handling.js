import {transmission,limit} from './power.js?v=1.9';
// Локальные скорости в м/с. Разбиваем длинный кадр на шаги до 1/90 с.
const clamp=(x,n=1)=>Math.max(-n,Math.min(n,x));
const slow=(v,change)=>Math.sign(v)*Math.max(0,Math.abs(v)-change);
const follow=(a,b,rate,h)=>a+(b-a)*(1-Math.exp(-rate*h));
export function chassis(){
  return {rpm:820,number:1,shift:0,stall:false,moving:false,spin:0,v:0,side:0,steer:0,rate:0,slip:0,pitch:0,roll:0,bounce:0,dpitch:0,droll:0,dbounce:0};
}
function spring(q,key,target,w,h){
  const velocity='d'+key;
  q[velocity]+=((target-q[key])*w*w-1.54*w*q[velocity])*h;
  q[key]+=q[velocity]*h;
}
export function drive(q,dt,pos,yaw,input,gear,stats,weather,roads,blocked){
  if(dt<=0)return {distance:0,along:0,yaw,impact:0};
  const count=Math.max(1,Math.ceil(dt*90)), h=dt/count;
  let distance=0,impact=0,along=0;
  const grip=stats.grip*({sun:1,rain:.77,snow:.52}[weather]||1);
  const high=stats.high,stiffness=stats.spring||0, hz=11+stiffness*3;
  const compliance=(high?1.38:1)/(1+stiffness*.42);
  const driveAxle=stats.drive==='rwd'?1:stats.drive==='awd'?.75:.55;
  for(let i=0;i<count;i++){
    const start=q.v,abs=Math.abs(start),direction=Math.sign(start);
    q.steer=follow(q.steer,input.steer,input.steer?8:11,h);
    const power=transmission(q,h,gear,input,stats,input.manual);
    const gas=limit(Number(input.gas||0),0,1),brake=limit(Number(input.brake||0),0,1);
    const sliding=input.handbrake&&abs>4;
    const demand=stats.accel*power*gas;
    const traction=Math.min(1.23,grip*(stats.drive==='awd'?1.17:stats.drive==='fwd'?.92:1));
    q.spin=input.tcs===false?limit(demand/(8.8*traction)-1,0,1):0;
    const powerSlide=gear==='D'&&gas>.7&&power>0&&abs>10&&Math.abs(q.steer)>.72&&stats.hp>360;
    const slide=sliding?1:powerSlide?(.33+.36*stats.lock)*driveAxle:0;
    const locked=brake>.85&&input.abs===false&&abs>4;
    if(brake)q.v=slow(q.v,stats.braking*brake*traction*(locked?.72:1)*h);
    else if(power&&gas&&gear!=='N'&&(!input.handbrake||sliding)){
      const reverse=gear==='R',cap=reverse?9:stats.max/3.6;
      const torque=reverse?5*gas:demand*(1-.39*Math.min(1,(abs/cap)**2));
      const a=Math.min(11.5*traction,torque)*(1-q.spin*.35)*(reverse?-1:1);
      q.v=reverse?Math.max(-cap,q.v+h*a):Math.min(cap,q.v+h*a);
    }else q.v=slow(q.v,((q.cut?3.5:.65)+.003*abs*abs)*h);
    if(input.handbrake)q.v=slow(q.v,h*(sliding&&Math.abs(q.steer)>.15?5:20));
    // Поворот кузова не меняет мгновенно направление инерции.
    const maxRate=Math.min(Math.tan(.57)*abs/stats.wheelbase,stats.steer,19*grip/Math.max(1,abs));
    const rate=-q.steer*direction*maxRate*(high?.89:1)*(1+slide*1.06)*(locked?.19:1)*(stats.drive==="fwd"?1-.4*q.spin:1);
    q.rate=follow(q.rate,rate,sliding?7:10,h);
    const angle=q.rate*h*Math.min(abs/.18,1);
    yaw+=angle;
    const forward=q.v*Math.cos(angle)+q.side*Math.sin(angle);
    const lateral=q.side*Math.cos(angle)-q.v*Math.sin(angle);
    q.side=lateral*Math.exp(-h*(9.5-8.45*slide+(input.esp===false?-2:0)*(1-slide)-q.spin*driveAxle*3)*grip);
    q.v=forward;
    if(!input.gas&&Math.abs(q.v)<.05&&Math.abs(q.side)<.1)q.v=q.side=0;
    const dx=(q.v*Math.sin(yaw)+q.side*Math.cos(yaw))*h;
    const dz=(q.v*Math.cos(yaw)-q.side*Math.sin(yaw))*h;
    if((dx||dz)&&blocked(pos.x+dx,pos.z+dz,yaw)){
      yaw-=angle;
      impact=Math.hypot(q.v,q.side);q.v=q.side=q.rate=0;q.dpitch+=Math.min(.46,impact*.022);break;
    }
    pos.x+=dx;pos.z+=dz;distance+=Math.hypot(dx,dz);along+=q.v*h;
    let edge=Infinity;
    for(const a of roads)edge=Math.min(edge,Math.abs(pos.x-a),Math.abs(pos.z-a));
    const curb=Math.max(Math.abs(pos.z),Math.abs(pos.x))>1105?0:.19*Math.min(1,Math.max(0,(edge-7.25)/.85));
    const ripples=.006*Math.sin(pos.x*1.6+pos.z*1.2)*Math.min(1,abs/7);
    spring(q,'bounce',curb+ripples,hz+7,h);
    spring(q,'pitch',-clamp((q.v-start)/h,15)*.003*compliance,hz,h);
    spring(q,'roll',clamp(q.rate*q.v,19)*.0038*compliance,hz,h);
  }
  q.slip=Math.atan2(Math.abs(q.side),Math.max(.1,Math.abs(q.v)))*180/Math.PI;
  return {distance,along,yaw,impact};
}
