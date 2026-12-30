// Координаты точек въезда, метр на единицу. Все площадки соединены проездом вдоль Z=1140.
export const bounds={west:-1500,east:1500,south:-1200,north:1800};
export const places=[
  ['АЗС и мойка',0,1192,0],
  ['Парковка',-129,1200,0],
  ['Аэропорт · 402 м',-805,1244,Math.PI/2],
  ['Дрифт',-225,1460,0],
  ['Кольцо',362,1240,Math.PI/2],
  ['Посёлок',795,1260,0],
  ['Грунтовка',966,1185,0],
  ['Порт',-1300,320,0],
  ['Бизнес-парк',1300,350,0],
  ['Северное шоссе',0,1750,Math.PI/2]
];
export function mountainPath(z){return 965+61*Math.sin((z-1185)/49)}
export function circuit(n){
  return [335+244*Math.cos(n)+27*Math.sin(3*n),1440+200*Math.sin(n)];
}
export function expand({b,put,ground,cube,clay,trim,cone,glassWall,collider,flat,points,tree,lamp,paintSign,dubai}){
  const grey=0x5b6571,white=0xf2eee6,red=0xe24532,teal=0x14e3ce,navy=0x203142;
  function paint(x,z,w,d,c=white,y=.048,a=0){
    put(ground,clay,x,y,z,w,1,d,c,a,0,400,false);
  }
  function wall(x,z,w,d,h=1.1,c=grey){
    b(x,h/2,z,w,h,d,c);collider(x,z,w,d);
  }
  function building(x,z,w,d,h,c){
    wall(x,z,w,d,h,c);
    b(x,h+.22,z,w+1,.44,d+1,navy);
    for(const s of [-1,1]){
      for(let f=0;f<h-1;f+=4)put(cube,glassWall,x,f+1.92,z+s*d/2,w-.67,2.44,.2,0x80b9cb);
      for(let k=0;k<w;k+=5)b(x-w/2+k,h/2,z+s*d/2,.27,h,.58,white);
    }
  }
  for(const [label,x,z] of places)points.push({label,x,z});
  for(let i=-11;i<11;i++){
    const x=i*100+50;
    paint(x,1140,100,16,0x424957,.016);
    for(const s of [-1,1])paint(x,1140+7*s,100,.18);
    for(let k=0;k<10;k++)paint(i*100+k*10,1140,5,.16,0xffcb5e);

    for(const z of [1662,1712,1781]){
      paint(x,z,100,z===1781?37:50,dubai?0xc1ac82:0x719454,.012);
    }
    for(let n=0;n<3;n++){
      const u=x-28+n*31;
      tree?.(u,1710+8*Math.sin(i*n+3),.91+.2*Math.cos(i+n),dubai);
      tree?.(u,1682+7*Math.cos(i*n),.93,dubai);
    }
    lamp?.(x,1736,1);
    if(i%2===0){
      put(cone,clay,x,25,1910,300,116+Math.cos(i*20)*54,180,0x788876);
      for(const s of [-1,1]){
        for(let j=0;j<10;j++){
          const u=x+j*10-45,v=300+s*1469;
          b(u,2.4,v,.48,5,.48,0x664332);
          put(cone,clay,u,7,v,7.44,12+3*Math.sin(u),7.44,0x316042);
        }
      }
    }
  }
  // Внешняя дорога и короткие секции ограждений для отсечения невидимых объектов.
  for(let i=0;i<30;i++){
    const x=bounds.west+50+i*100,z=bounds.south+50+i*100;
    for(const s of [-1,1]){
      wall(s*1500.75,z,1.5,100);
      wall(x,300+s*1500.75,100,1.5);
      const a=s*1450,v=300+s*1450;
      for(const u of [a,1300*s]){
        paint(u,z,23,100,0x444c53,.028);
        for(const d of [-1,1])paint(u+d*10.4,z,.15,100);
        for(let j=0;j<10;j++)paint(u,z-49+j*10,.17,5,0xffd681);
      }
      paint(x,v,100,23,0x444c53,.031);
      for(const d of [-1,1])paint(x,v+d*10.4,100,.15);
      for(let j=0;j<10;j++)paint(x-49+j*10,v,5,.17,0xffd681);
      if(i%2===0){
        b(a+s*15,4,z,.23,8,.23,navy);
        b(a+s*11,8,z,8,.23,.23,white);
      }
    }
    const colors=[0xaa4835,0x1e6091,0xc88440,0x508376];
    if(i>0&&i<29){
      for(const offset of [-68,76]){
        const u=-1300+offset;
        for(let k=0;k<5;k++){
          const a=u-22+k*11,h=2.7*(1+(k+i)%4);
          wall(a,z,10.4,27,h,colors[(i+k)%4]);
          for(const d of [-1,1])for(let j=0;j<4;j++)b(a+j*2.7-4,h/2,z+13.5*d,.15,h,.24,navy);
        }
      }
      if(i%4===0){
        for(const a of [-1421,-1318])wall(a,z+35,2.4,5,26,red);
        b(-1370,26,z+35,110,3.8,6,red);
        b(-1370,30,z+35,98,.38,1.3,white);
      }
      for(const side of [-1,1]){
        const u=1300+side*77,h=14+((i*17+side*8)%5)*6;
        building(u,z,52,48,h,i%2?white:grey);
        for(const d of [-1,1]){
          const X=u+d*31;
          for(const dz of [-12,0,12]){
            b(X,1.5,z+dz,.47,3,.47,0x76513b);
            put(cone,clay,X,4.2,z+dz,5.4,5.7,5.4,0x386758);
          }
        }
      }
    }
    if(i%2===0)for(const d of [-1,1]){
      const u=1300*d;
      paint(u,z+50,390,16,0x474e59,.034);
      for(let j=0;j<39;j++)paint(u-190+j*10,z+50,5,.18);
    }
  }
  // Сервисная станция с колонками по сторонам проезда.
  for(const s of [-1,1]){
    wall(s*4,1192,1.3,14,.18,white);
    wall(s*4,1192,.64,.64,5,navy);
    for(const z of [1187,1197]){
      wall(s*4,z,1.37,1.1,2.1,teal);
      b(s*4,1.54,z,1.4,.74,1.13,navy);
      b(s*4,1.59,z,1.42,.24,.68,white);
    }
    for(const z of [1183,1201])put(cube,trim,s*5,4.87,z,9.5,.17,.27,teal);
  }
  b(0,5.25,1192,20,.62,18,navy);
  paintSign?.(0,5.25,1182.88,Math.PI,7,9.5);
  for(const z of [1180,1203]){
    for(const s of [-1,1])paint(s*2.85,z,1.4,.15,teal);
  }
  building(0,1221,34,11,5.5,white);
  building(-37,1193,18,31,6.6,navy);
  for(let i=0;i<4;i++)b(-27.9,2,1183+i*6.5,.15,4,5,teal);
  // Парковочные карманы и навес.
  for(let row=0;row<5;row++){
    const z=1195+row*19;
    for(let i=-8;i<=8;i++)paint(-129+i*3.25,z+9,.12,6.2);
    paint(-129,z+12,52,.16);
    for(const s of [-1,1])wall(-129+s*28,z+8,.62,.62,5);
    b(-129,5,z+8,59,.34,9,0x667587);
    for(let i=-5;i<=5;i+=2)b(-129+i*5,4.78,z+6,3,.08,.28,white);
  }
  // Две полосы длиной 402 метра, контрольные линии и терминал.
  for(let i=-10;i<=-4;i++){
    const x=i*100+50;
    paint(x,1244,100,47,0x343b43,.022);
    for(const s of [-1,1]){
      paint(x,1244+s*22,100,.32);
      for(let n=0;n<10;n++)put(cube,trim,x+n*10-45,.12,1244+s*23,.42,.18,.42,0x38bfff);
    }
    for(let n=0;n<5;n++)paint(x+n*20-40,1244,9,.25);
  }
  for(const x of [-805,-403]){
    for(let j=0;j<2;j++)for(let n=-17;n<17;n++)paint(x+j,1244+n,1,1,(n+j)%2?white:navy,.062);
    for(const s of [-1,1])wall(x,1244+s*18,.6,.7,7,navy);
    b(x,7,1244,.86,1.42,37,red);
    for(let n=-3;n<=3;n++)put(cube,trim,x-.46,7,1244+n*1.8,.12,.62,.68,teal);
  }
  for(let x=-964;x<-385;x+=95)building(x,1370,87,38,12,white);
  wall(-846,1326,8,8,40,grey);building(-846,1326,9,8,5,navy);
  b(-846,40,1326,22,1,22,white);put(cube,glassWall,-846,43,1326,20,5,20,0x81b3d6);
  b(-846,46,1326,22,1,22,navy);
  // Площадка для «восьмёрки».
  for(const side of [-1,1]){
    const x=-225+side*53;
    wall(x,1460,5,5,1.3,red);
    for(let j=0;j<72;j++){
      const n=j*Math.PI/36;
      paint(x+53*Math.cos(n),1460+53*Math.sin(n),.35,4.6,j%2?white:0xffae44,.046,-n);
    }
  }
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    const x=35+i*100,z=1225+j*100;
    paint(x,z,100,100,dubai?0xc6b68d:0x82985a,.011);
  }
  for(const s of [-1,1])for(let n=0;n<12;n++){
    tree?.(335+s*(125+Math.sin(n)*9),1340+n*19,.93,dubai);
  }
  for(let i=0;i<7;i++){
    paint(-950+i*100,1296,100,55,dubai?0xcdbb97:0x6a8148,.016);
    for(const d of [-1,1])lamp?.(-950+i*100,1244+26*d,1);
  }
  // Кольцо с красно-белыми поребриками.
  for(let n=0;n<240;n++){
    const u=n*Math.PI/120,[x,z]=circuit(u),[nx,nz]=circuit(u+.001);
    const a=Math.atan2(nx-x,nz-z);
    paint(x,z,20,9,0x343a42,.023,a);
    for(const s of [-1,1])paint(x+s*9.5*Math.cos(a),z-s*9.5*Math.sin(a),1.2,8.6,n%2?white:red,.046,a);
    if(!(n%5))for(const s of [-1,1])put(cone,clay,x+s*12*Math.cos(a),.55,z-s*12*Math.sin(a),.88,1.1,.88,0xff6a00);
  }
  for(let i=0;i<5;i++)building(297+i*26,1280,25.9,16,8,white);
  for(let i=0;i<6;i++)b(372,1+i*.7,1208-i*2.7,100,2,3,i%2?navy:grey);
  // Посёлок, холмы и грунтовка.
  for(let j=0;j<8;j++){
    const z=1210+j*60;
    for(const s of [-1,1]){
      const x=795+s*38;
      flat(x,z,57,51,0x7d9958,.025,390);
      building(x,z,25,17,5.6,0xe6ca96);
      b(x,5.87,z,28,.32,19,0x924e39);
      put(cone,clay,x,8.5,z,35,6.7,25,0xaa5941);
      put(cone,clay,x+14,4,z-11,6,9,6,0x3e744c);
      paint(795,z,18,60,grey,.031);
    }
  }
  for(let z=1170;z<1690;z+=5){
    const x=mountainPath(z),a=Math.atan2(mountainPath(z+1)-x,1);
    paint(x,z,21,10,0xc79962,.05,a);
    if(!(z%25))for(const s of [-1,1]){
      const u=x+s*64;
      put(cone,clay,u,8,z,79,29+9*Math.sin(z),72,0x87845d);
      collider(u,z,42,29);
      put(cone,clay,x+s*21,2.4,z,4.6,6,4.6,0x4b7641);
    }
  }
}
