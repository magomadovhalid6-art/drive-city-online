// Локальные скорости в м/с. Разбиваем длинный кадр на шаги до 1/90 с.
const clamp=(x,n=1)=>Math.max(-n,Math.min(n,x));
const slow=(v,change)=>Math.sign(v)*Math.max(0,Math.abs(v)-change);
const follow=(a,b,rate,h)=>a+(b-a)*(1-Math.exp(-rate*h));
export function chassis(){
  return {slide:0,v:0,side:0,steer:0,rate:0,slip:0,pitch:0,roll:0,bounce:0,dpitch:0,droll:0,dbounce:0};
}
function spring(q,key,target,w,h){
  const velocity='d'+key;
  q[velocity]+=((target-q[key])*w*w-1.54*w*q[velocity])*h;
  q[key]+=q[velocity]*h;
}
export function drive(q,dt,pos,yaw,input,gear,stats,weather,roads,blocked){
  // A paused or just-reset clock can return zero. Avoid dividing the change in speed by zero.
  if(!(dt>0)||!Number.isFinite(dt))return {distance:0,along:0,yaw,impact:0,hit:null};
  const count=Math.max(1,Math.ceil(dt*90)), h=dt/count;
  let hit=null,distance=0,impact=0,along=0;
  const grip=stats.grip*({sun:1,rain:.77,snow:.52}[weather]||1);
  const high=stats.high,stiffness=stats.spring||0, hz=11+stiffness*3;
  const compliance=(high?1.38:1)/(1+stiffness*.42);
  const driveAxle=stats.drive==='rwd'?1:stats.drive==='awd'?.75:.55;
  for(let i=0;i<count;i++){
    const start=q.v,abs=Math.abs(start),direction=Math.sign(start);
    q.steer=follow(q.steer,input.steer,input.steer?8:11,h);
    const sliding=input.handbrake&&abs>4;
    const mode=stats.slide??1;
    const power=gear==='D'&&input.gas&&abs>8&&Math.abs(q.steer)>(mode===2?.32:.68);
    const target=sliding?1:power&&mode===2?.87:power&&mode===1&&stats.hp>280?.58*driveAxle:0;
    q.slide=follow(q.slide,target,target>q.slide?14:input.gas&&mode?2.45:6,h);
    const slide=q.slide*(mode===0?.73:1);
    const traction=Math.min(1.15,grip*(stats.drive==='awd'?1.14:1));
    if(input.brake)q.v=slow(q.v,stats.braking*traction*h);
    else if(input.gas&&gear!=='N'&&(!input.handbrake||sliding)){
      const reverse=gear==='R',cap=reverse?9:stats.max/3.6;
      const torque=reverse?5:stats.accel*(1-.39*Math.min(1,(abs/cap)**2));
      const a=Math.min(14*traction,torque)*(reverse?-1:1);
      q.v=reverse?Math.max(-cap,q.v+h*a):Math.min(cap,q.v+h*a);
    }else q.v=slow(q.v,(.65+.003*abs*abs)*h);
    if(input.handbrake)q.v=slow(q.v,h*(sliding&&Math.abs(q.steer)>.15?5:20));
    // Поворот кузова не меняет мгновенно направление инерции.
    const maxRate=Math.min(stats.steer*abs/8,stats.steer,19*grip/Math.max(1,abs));
    const rate=-q.steer*direction*maxRate*(high?.89:1)*(1+slide*1.06);
    q.rate=follow(q.rate,rate,sliding?7:10,h);
    // Limit spin past the sustainable slip angle and let countersteer pull the car straight.
    const ratio=Math.abs(q.side)/(abs+1);
    const stability=slide*Math.max(0,ratio-.53)*2.1;
    q.rate+=Math.sign(q.side*q.v)*stability*h*9;
    const angle=q.rate*h*Math.min(abs/2,1);
    yaw+=angle;
    const forward=q.v*Math.cos(angle)+q.side*Math.sin(angle);
    const lateral=q.side*Math.cos(angle)-q.v*Math.sin(angle);
    q.side=lateral*Math.exp(-h*(9.5-8.77*slide+stability*4)*grip);
    q.v=forward;
    if(!input.gas&&Math.abs(q.v)<.05&&Math.abs(q.side)<.1)q.v=q.side=0;
    const dx=(q.v*Math.sin(yaw)+q.side*Math.cos(yaw))*h;
    const dz=(q.v*Math.cos(yaw)-q.side*Math.sin(yaw))*h;
    const obstacle=(dx||dz)&&blocked(pos.x+dx,pos.z+dz,yaw);
    if(obstacle){
      const vx=dx/h,vz=dz/h;
      if(obstacle===true){impact=Math.hypot(vx,vz);q.v=q.side=q.rate=0;break}
      const {nx,nz}=obstacle;
      const normal=vx*nx+vz*nz;
      if(normal<0){
        impact=-normal;
        const sin=Math.sin(yaw),cos=Math.cos(yaw);
        const x=-(nx*cos-nz*sin),z=-(nx*sin+nz*cos);
        hit={x,z};
        const rebound=impact<2?1:1.23;
        const X=(vx-normal*nx*rebound)*.82,Z=(vz-normal*nz*rebound)*.82;
        q.v=Z*cos+X*sin;q.side=X*cos-Z*sin;
        q.rate=clamp(x*(obstacle.end||0)*impact*.1,1.35);
        q.dpitch+=z*Math.min(.92,impact*.041);q.droll+=x*Math.min(.9,impact*.05);
        pos.x+=nx*.075;pos.z+=nz*.075;break;
      }
    }
    pos.x+=dx;pos.z+=dz;distance+=Math.hypot(dx,dz);along+=q.v*h;
    const edge=roads.edge?roads.edge(pos.x,pos.z):0;
    const curb=.075*Math.exp(-((edge/.85)**2));
    const ripples=.006*Math.sin(pos.x*1.6+pos.z*1.2)*Math.min(1,abs/7);
    spring(q,'bounce',curb+ripples,hz+7,h);
    spring(q,'pitch',-clamp((q.v-start)/h,15)*.003*compliance,hz,h);
    spring(q,'roll',clamp(q.rate*q.v,19)*.0038*compliance,hz,h);
  }
  q.slip=Math.atan2(Math.abs(q.side),Math.max(.1,Math.abs(q.v)))*180/Math.PI;
  return {distance,along,yaw,impact,hit};
}
