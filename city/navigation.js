
export function drawMap(canvas,world,position,yaw,cars,onFoot,vehicle) {
  const ctx=canvas.getContext('2d'),size=canvas.width;
  const full=canvas.id==='worldMapCanvas';
  const scale=size/(full?4080:290);
  const X=x=>size/2-(x-(full?0:position.x))*scale;
  const Y=z=>size/2-(z-(full?0:position.z))*scale;
  ctx.fillStyle='#182936';ctx.fillRect(0,0,size,size);
  ctx.drawImage(world.plan,X(2000),Y(2000),4000*scale,4000*scale);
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
  if(full)label(world.theme.label.toUpperCase(),X(0),Y(1900),'white',30);
  for(const p of world.points){
    const x=X(p.x),y=Y(p.z);
    if(x<0||y<0||x>size||y>size)continue;
    const c=p.owned?'#c8f169':({fuel:'#ffc045',home:'#a497ff',shop:'#83c8eb',track:'#fb9076'})[p.kind]||'#e4faff';
    dot(p.x,p.z,p.kind==='shop'?2.7:5,c);
    if(p.kind==='shop'&&full||!full&&Math.hypot(x-size/2,y-size/2)<20)continue;
    label(p.owned?'Мой дом':p.kind==='fuel'?'АЗС':p.label,x,y-14,c,full?14:12);
  }
  if(full)for(const [txt,x,z] of world.theme.data.labels.slice(0,14))label(txt,X(x),Y(z),'#b2c2d2',12);
  const target=world.pin||world.goal;
  if(target){
    const dx=X(target.x)-size/2,dy=Y(target.z)-size/2;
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
