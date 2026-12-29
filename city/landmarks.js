export function landmarks({b,put,cube,ball,clay,trim,cone,post,collider,green}){
  const cream=0xfef1d4,gold=0xffc15d,slate=0x395265;
  const round=(x,y,z,d,h,c)=>put(post,clay,x,y,z,d,h,d,c);
  const dome=(x,y,z,d,h,c)=>put(ball,clay,x,y,z,d,h,d,c);
  const spike=(x,y,z,d,h,c)=>put(cone,clay,x,y,z,d,h,d,c);
  const glow=(x,y,z,w,h,d,c=gold)=>put(cube,trim,x,y,z,w,h,d,c);
  function mosque(){
    const x=45,z=65;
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
    green.lawn(74,65,21,62,true);
  }
  return {mosque};
}
