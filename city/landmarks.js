import * as T from '../vendor/three.js';
import {painted} from './materials.js?v=1.9';

export function landmarks({b,put,cube,ball,clay,trim,cone,post,glassWall,collider,points,building,green,paintSign}){
  const cream=0xfef1d4,brick=0xb53c27,roof=0x23705b,gold=0xffc15d,slate=0x395265;
  const round=(x,y,z,d,h,c)=>put(post,clay,x,y,z,d,h,d,c);
  const dome=(x,y,z,d,h,c)=>put(ball,clay,x,y,z,d,h,d,c);
  const spike=(x,y,z,d,h,c)=>put(cone,clay,x,y,z,d,h,d,c);
  const glow=(x,y,z,w,h,d,c=gold)=>put(cube,trim,x,y,z,w,h,d,c);
  const clock=new T.MeshBasicMaterial({map:painted(256,256,ctx=>{
    ctx.fillStyle='#192431';ctx.fillRect(0,0,256,256);
    ctx.translate(128,128);ctx.strokeStyle='#ffcb60';ctx.lineWidth=7;
    ctx.beginPath();ctx.arc(0,0,121,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6);ctx.fillStyle='#fff3c6';ctx.fillRect(-3,-111,6,24);
    }
    ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(-48,-31);ctx.lineTo(0,0);ctx.lineTo(49,-70);ctx.stroke();
  })});
  const dial=(x,y,z,size)=>put(cube,clock,x,y,z,size,size,.15,0xffffff,Math.PI);
  function kremlin(){
    for(const sign of [-1,1]){
      const x=sign===1?52:17,z=sign===1?18:51;
      b(x,3.8,z,sign===1?68:2,7.6,sign===1?2:68,brick);
      collider(x,z,sign===1?68:2,sign===1?2:68);
      for(let j=0;j<34;j++){
        const X=sign===1?19+2*j:17,Z=sign===1?18:18+2*j;
        b(X,8.35,Z,1.04,1.72,1.04,brick);
        b(X,9.25,Z,1.2,.18,1.2,cream);
      }
    }
    for(const [x,z,k] of [[22,22,1],[17,79,.62],[81,18,.62]]){
      const size=12*k;
      b(x,12*k,z,size,24*k,size,brick);collider(x,z,size,size);
      for(const h of [10,17,23,26])b(x,h*k,z,size+.7,.7,size+.7,cream);
      b(x,25*k,z,size*.8,4*k,size*.8,brick);
      for(const s of [-1,1])for(const a of [-1,1]){
        b(x+s*size*.48,21*k,z+a*size*.48,.6,9*k,.6,cream);
        spike(x+s*size*.48,27*k,z+a*size*.48,1.82*k,6*k,roof);
      }
      for(let i=-2;i<=2;i++)b(x+2*i*k,14*k,z-size*.5,1.13*k,4*k,.22,slate);
      b(x,4*k,z-size*.5,4.7*k,8*k,.24,0x382a27);
      dial(x,20.2*k,z-size*.5-.16,5.3*k);
      spike(x,34*k,z,12*k,17*k,roof);round(x,42.6*k,z,.33,3,gold);
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4;
        put(cube,trim,x-Math.sin(a)*k,44*k+Math.cos(a)*k,z,.9*k,2.4*k,.38,0xff2914,0,a);
      }
    }
    for(let i=0;i<=8;i++){
      const a=i*Math.PI/4,x=52+(i?16:0)*Math.cos(a),z=56+(i?16:0)*Math.sin(a),h=i?(i%2?17:23):29;
      const c=[gold,roof,0x398dc0,brick][i%4];
      round(x,h/2,z,10,h,brick);collider(x,z,10,10);
      for(const y of [h-7,h-1,h])round(x,y,z,10.6,.57,cream);
      for(let k=0;k<8;k++)round(x+4.9*Math.sin(k*.785),h-4,z+4.9*Math.cos(k*.785),.74,5.5,cream);
      dome(x,h+3,z,11,9,c);spike(x,h+7,z,9,10,c);round(x,h+13,z,.26,4,gold);
      for(let k=0;k<8;k++)dome(x+4.35*Math.sin(k*.785),h+3,z+4.35*Math.cos(k*.785),2.6,8,k%2?cream:c);
    }
    points.push({x:22,z:20,label:'Кремль'});
  }
  function mosque(){
    const x=40,z=41;
    b(x,6,z,34,12,32,cream);collider(x,z,36,36);
    for(const s of [-1,1])for(const a of [-1,1]){
      const X=x+s*19,Z=z+a*19;
      round(X,18,Z,2.4,36,cream);collider(X,Z,2.5,2.5);
      for(const y of [15,23,31]){
        round(X,y,Z,3.9,1.25,cream);round(X,y-.71,Z,4,.34,gold);
        round(X,y+.67,Z,3.88,.18,slate);
      }
      spike(X,40,Z,2.55,9,slate);round(X,44.6,Z,.22,2,gold);
      dome(x+s*12,12,z+a*11,12,10,slate);
    }
    for(let k=0;k<4;k++){
      const X=x+Math.sin(k*Math.PI/2)*11,Z=z+Math.cos(k*Math.PI/2)*11;
      round(X,13,Z,12,5,cream);dome(X,15,Z,13.3,11,slate);
    }
    round(x,14,z,22,10,cream);round(x,18.75,z,22.6,.58,gold);dome(x,19,z,22.2,19,slate);
    round(x,29.3,z,.29,3.7,gold);dome(x,30.5,z,1.15,1.15,gold);
    for(let i=-4;i<=4;i++)for(const a of [0,1]){
      const X=a?x-17:x+i*3.65,Z=a?z+i*3.46:z-16;
      b(X,4.38,Z,a?.25:2.4,7.5,a?2.4:.25,slate);dome(X,8,Z,2.5,2.9,slate);
      round(X+(a?-1.5:1.75),4.5,Z+(a?1.7:-1.5),.44,9,cream);
    }
    for(let i=0;i<6;i++)dome(x-14+i*5.6,10.8,z-16,5.7,5.8,slate);
    b(x,9.25,z-16,34,.5,5.5,cream);glow(x,9,z-18.7,34,.16,.2);
    green.lawn(74,49,21,62,true);
    points.push({x,z,label:'Сердце Чечни'});
  }
  function complex(){
    for(const [x,z,h] of [[-45,59,86],[-71,49,59],[-22,70,54],[-28,28,37],[-68,22,31]]){
      building(x,z,18,17,h,true,0x91b3c9);
      for(const s of [-1,1])b(x+s*7,h*.5,z-8.6,.67,h,.83,cream);
      dome(x,h,z,17,12,0xb8935a);
      round(x,h+7,z,.32,9,gold);glow(x,h-2,z,18.5,.4,17.4);
      if(h===86)dial(x,h-9,z-8.7,9);
    }
    points.push({x:-45,z:59,label:'Грозный-Сити'});
  }
  function khalifa(){
    const x=36,z=52;
    collider(x,z,40,40);
    for(let i=0;i<13;i++){
      const r=14-i*.95,y=i*10+5;
      put(post,glassWall,x,y,z,r,10,r,0x99c3dd);
      for(let k=0;k<3;k++){
        const a=k*Math.PI*2/3,X=x+Math.sin(a)*r*.52,Z=z+Math.cos(a)*r*.52;
        if(i>10-k)continue;
        put(post,glassWall,X,y,Z,r*.85,10,r*.85,0xd3e4eb);
        round(X,y+5,Z,r*.88,.36,cream);
        glow(X,y,Z,.27,10,r*.86,0xb3ecff);
      }
      round(x,y+5,z,r*1.03,.22,cream);
    }
    spike(x,145,z,3.2,42,cream);glow(x,166,z,.37,1,.37);
    building(77,61,17,31,53,true,0xbcd1df);
    points.push({x,z,label:'Бурдж-Халифа'});
  }
  function sail(x,z){
    round(x,1,z,36,2,cream);
    for(let i=0;i<20;i++){
      const y=3+i*3,k=i/20,w=9+17*Math.sin(Math.PI*(.28+.72*k));
      put(cube,glassWall,x,y,z+k*9,w,3,w*.76,0x6bb2cd);
      b(x,y+1.5,z+k*9,w+.64,.33,w*.76+.64,cream);
      for(const s of [-1,1])b(x+s*(w*.5-.7),y,z+k*9-6,.94,3.5,1.4,cream);
    }
    round(x,35,z+12,1.1,70,cream);round(x+9,56,z+5,13,1.2,cream);
    points.push({x,z,label:'Бурдж-эль-Араб'});
  }
  return {kremlin,mosque,complex,khalifa,sail};
}
