import {roads,districts} from './traffic.js';
export function drawMap(canvas,world,position,yaw,cars,onFoot,vehicle) {
  const ctx=canvas.getContext('2d'),size=canvas.width;
  const full=canvas.id==='worldMapCanvas';
  const scale=size/(full?2300:252);
  const X=x=>size/2-(x-(full?0:position.x))*scale;
  const Y=z=>size/2-(z-(full?0:position.z))*scale;
  const rect=(x,z,w,d,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(X(x+w/2),Y(z+d/2),w*scale,d*scale);
  };
  ctx.fillStyle='#1a2b35';ctx.fillRect(0,0,size,size);
  for(const p of world.parks)rect(p.x,p.z,p.w,p.d,'#285449');
  for(const a of roads){
    rect(a,0,14.8,2216,'#58707c');rect(0,a,2216,14.8,'#58707c');
  }
  for(const c of Object.values(districts))rect(c.x,0,4,2200,'#aabec7');
  function dot(x,z,r,c) {
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(X(x),Y(z),r,0,Math.PI*2);ctx.fill();
  }
  for(const c of cars)dot(c.x,c.z,full?3.4:3.1,'#ffbd6b');
  if(onFoot)dot(vehicle.x,vehicle.z,full?6:5,'#76dfff');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';
  function label(txt,x,y,color,font) {
    ctx.font='800 '+font+'px Manrope, sans-serif';ctx.fillStyle=color;
    ctx.strokeStyle='#14252ee6';ctx.lineWidth=4;ctx.strokeText(txt,x,y);ctx.fillText(txt,x,y);
  }
  if(full){
    for(const c of Object.values(districts)) label(c.label.toUpperCase(),X(c.x),Y(225),'white',22);
    for(const p of world.points) {
      dot(p.x,p.z,5,'#9fcdff');
      if(p.label==='АЗС')label('АЗС',X(p.x)+13,Y(p.z)+15,'#b1e1ff',15);
    }
  }else{
    for(const p of world.points) {
      const x=X(p.x),y=Y(p.z);
      if(x<4 || x>size-4 || y<4 || y>size-4 || Math.hypot(x-size/2,y-size/2)<24) continue;
      label(p.label,x,y,'#caeaff',13);
    }
  }
  ctx.save();ctx.translate(X(position.x),Y(position.z));ctx.rotate(-yaw);
  ctx.fillStyle='#c8f169';ctx.strokeStyle='#14252e';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(10,12);ctx.lineTo(0,8);ctx.lineTo(-10,12);ctx.closePath();
  ctx.fill();ctx.stroke();ctx.restore();
}
