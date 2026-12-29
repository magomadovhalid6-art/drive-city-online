// Landmark positions use the same local origin as the street data.
export function sights(id,{b,put,cube,post,cone,ball,clay,trim,glassWall,wall,mosque}){
  const red=0xad3224,grey=0xd6e0df,gold=0xffce59,green=0x187769;
  const column=(x,y,z,w,h,color,material=clay)=>put(post,material,x,y,z,w,h,w,color);
  const spike=(x,y,z,w,h,c)=>put(cone,clay,x,y,z,w,h,w,c);
  if(id==='grozny'){
    mosque();
    for(const [x,z,h] of [[-257,-235,145],[-268,-103,121],[-199,-144,118],[-310,-202,92],[-346,-180,92]]){
      put(ball,clay,x,h,z,27,19,27,0xd4a048);
      column(x,h+11,z,.55,13,gold);column(x,h,z,28,.8,gold,trim);
    }
  }
  if(id==='moscow'){
    const towers=[[344,-258],[245,-191],[78,-119],[11,-101],[-76,-89],[-182,-79],[-257,-75],[-202,85],[-172,157],[-141,237],[-29,346],[81,458],[161,528],[221,369],[287,209],[346,24],[400,-113],[413,-167]];
    for(let i=0;i<towers.length;i++){
      const [x,z]=towers[i],[X,Z]=towers[(i+1)%towers.length],L=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x);
      wall(x,z,X,Z);b((x+X)/2,6,(z+Z)/2,L,12,3,red,a);
      b((x+X)/2,11,(z+Z)/2,L,.4,3.8,0xf5c49b,a);
      for(let j=0;j<L;j+=3)b(x+(X-x)*j/L,12.9,z+(Z-z)*j/L,1.8,2,2.4,red,a,240);
      const h=i===9?48:i%3===0?36:24;
      b(x,h/2,z,12,h,12,red);spike(x,h+10,z,14,24,green);
      for(const y of [h-7,h-1,h])b(x,y,z,13,.63,13,grey);
      column(x,h+22,z,.4,5,gold);
      if(i===9){
        for(const s of [-1,1]){
          b(x,h-9,z+s*6.1,9,9,.2,0x1d2730);
          for(let j=0;j<12;j++)b(x+3.68*Math.cos(j*.524),h-9+3.68*Math.sin(j*.524),z+s*6.3,.46,.54,.25,gold);
          b(x+1.4,h-9,z+s*6.45,3,.28,.2,gold);b(x,h-7.9,z+s*6.45,.28,2.3,.2,gold);
        }
      }
    }
    for(let k=0;k<9;k++){
      const x=-255+(k?17:0)*Math.sin(k*.7854),z=231+(k?17:0)*Math.cos(k*.7854),h=k?24+(k%2)*9:46;
      column(x,h/2,z,12,h,red);column(x,h,z,13,1.4,grey);
      put(ball,clay,x,h+5,z,12,14,12,[gold,green,0x3291b8,red][k%4]);
      spike(x,h+11,z,10,12,gold);wall(x-5,z,x+5,z);
    }
  }
  if(id==='dubai'){
    for(let i=0;i<34;i++){
      const r=39-i,y=i*20+10;
      column(37,y,15,r,20,0xaed5fb,glassWall);
      for(let k=0;k<3&&i<30;k++){
        if(i>29-k*2)break;
        const x=37+Math.sin(k*2.094)*r*.68,z=15+Math.cos(k*2.094)*r*.68;
        column(x,y,z,r*.84,20,0xcde6ef,glassWall);
        column(x,y+10,z,r*.87,.8,grey);
      }
    }
    spike(37,747,15,7,162,grey);
    for(const s of [-1,1])wall(10,15+s*25,64,15+s*25);
  }
  if(id==='tokyo'){
    for(let i=0;i<24;i++){
      const r=3+28*(1-i/24)**3,y=i*11+6,c=i%6<3?0xff4920:grey;
      for(const s of [-1,1]){
        for(const t of [-1,1])b(42+s*r,y,-50+t*r,2,12,2,c);
        b(42+s*r,y,-50,1,1,2*r,c);b(42,y,-50+s*r,2*r,1,1,c);
        for(const t of [-1,1])put(cube,clay,42,y,-50+s*r,.87,Math.hypot(2*r,11),.94,c,0,t*Math.atan2(2*r,11));
      }
    }
    for(const y of [145,244]){column(42,y,-50,25,11,0x374963);column(42,y+6,-50,26,2,0xff8a30,trim)}
    spike(42,298,-50,6,70,0xff4626);
  }
}
