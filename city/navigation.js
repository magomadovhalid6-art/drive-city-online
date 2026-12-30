
import {circuit,mountainPath} from './expansion.js?v=1.9';
export function drawMap(canvas,world,position,yaw,cars,onFoot,vehicle) {
  const ctx=canvas.getContext('2d'),size=canvas.width;
  const full=canvas.id==='worldMapCanvas';
  const scale=size/(full?3120:252);
  const X=x=>size/2-(x-(full?0:position.x))*scale;
  const Y=z=>size/2-(z-(full?300:position.z))*scale;
  const rect=(x,z,w,d,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(X(x+w/2),Y(z+d/2),w*scale,d*scale);
  };
  ctx.fillStyle='#1a2b35';ctx.fillRect(0,0,size,size);
  for(const p of world.parks)rect(p.x,p.z,p.w,p.d,'#285449');
  for(const p of world.water)rect(p.x,p.z,p.w,p.d,"#216988");
  for(const a of world.roads){
    rect(a,0,14.8,2216,'#58707c');rect(0,a,2216,14.8,'#58707c');
  }
  rect(0,0,4,2200,'#aabec7');
  for(const s of [-1,1]){
    rect(s*1450,300,23,2900,'#638091');rect(s*1300,300,23,2900,'#638091');
    rect(0,300+s*1450,2900,23,'#638091');
    for(let i=0;i<30;i+=2)rect(s*1300,-1100+i*100,390,16,'#638091');
  }
  rect(0,1140,2216,16,'#7995a6');
  rect(-650,1244,700,47,'#7995a6');
  rect(-650,1244,700,4,'#e1e9ec');
  rect(-129,1240,66,100,'#496873');
  rect(795,1360,18,445,'#7995a6');
  for(const track of [n=>circuit(n*Math.PI/60),n=>[mountainPath(1170+n*4.3),1170+n*4.3]]){
    ctx.strokeStyle='#7995a6';ctx.lineWidth=scale*20;ctx.beginPath();
    for(let i=0;i<=120;i++){const [x,z]=track(i);ctx.lineTo(X(x),Y(z))}
    ctx.stroke();
  }
  function dot(x,z,r,c) {
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(X(x),Y(z),r,0,Math.PI*2);ctx.fill();
  }
  for(const c of cars)dot(c.x,c.z,full?3.4:3.1,'#ffbd6b');
  for(const p of world.players||[])dot(p.x,p.z,5,'#ff61b8');
  if(onFoot)dot(vehicle.x,vehicle.z,full?6:5,'#76dfff');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';
  const used=[];
  function label(txt,x,y,color,font) {
    ctx.font='800 '+font+'px Manrope, sans-serif';ctx.fillStyle=color;
    const half=ctx.measureText(txt).width/2+5;
    x=Math.max(half,Math.min(size-half,x));
    ctx.strokeStyle='#14252ee6';ctx.lineWidth=4;
    for(const dy of [0,font+6,-font-6]){
      if(used.some(r=>Math.abs(x-r.x)<half+r.half&&Math.abs(y+dy-r.y)<font+4))continue;
      if(y+dy<font*.6||y+dy>size-font*.6)continue;
      if(Math.abs(x-X(position.x))<half+8&&Math.abs(y+dy-Y(position.z))<18)continue;
      used.push({x,y:y+dy,half});
      ctx.strokeText(txt,x,y+dy);ctx.fillText(txt,x,y+dy);return;
    }
  }
  if(full){
    label(world.theme.label.toUpperCase(),X(0),Y(970),'white',30);
    for(const p of world.points) {
      dot(p.x,p.z,5,'#9fcdff');
      if(!['Автосалон','Паркинг','АЗС'].includes(p.label))label(p.label,X(p.x)+(p.x<0?-50:50),Y(p.z)-16,'#b1e1ff',21);
    }
  }else{
    for(const p of world.points) {
      const x=X(p.x),y=Y(p.z);
      if(x<4 || x>size-4 || y<4 || y>size-4 || Math.hypot(x-size/2,y-size/2)<24) continue;
      label(p.label,x,y,'#caeaff',13);
    }
  }
  const goal=world.goal||world.destination;
  if(goal){
    const dx=X(goal.x)-size/2,dy=Y(goal.z)-size/2;
    const k=full?1:Math.min(1,(size/2-14)/Math.max(1,Math.hypot(dx,dy)));
    const x=size/2+dx*k,y=size/2+dy*k;
    ctx.save();ctx.strokeStyle='#ffc049';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(X(position.x),Y(position.z));ctx.lineTo(x,y);
    ctx.setLineDash([6,6]);ctx.stroke();ctx.restore();
    ctx.fillStyle='#ffc049';ctx.strokeStyle='#172432';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(x,y,full?10:8,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.save();ctx.translate(X(position.x),Y(position.z));ctx.rotate(-yaw);
  ctx.fillStyle='#c8f169';ctx.strokeStyle='#14252e';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(10,12);ctx.lineTo(0,8);ctx.lineTo(-10,12);ctx.closePath();
  ctx.fill();ctx.stroke();ctx.restore();
}
