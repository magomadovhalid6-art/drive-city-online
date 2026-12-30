import {identity} from './identity.js?v=1.9';
import * as T from '../vendor/three.js';
import {catalog} from './profile.js?v=1.9';
import {carTypes} from './vehicles.js?v=1.9';

export function accessories(id,t,group){
  identity(id,group,t);
  const entry=catalog[id],suv=id==='g63'||id==='niva'||entry.frame?.roof>1.65;
  const half=(entry.length||carTypes[entry.type]?.length||(id==='priora'?4.47:5))/2;
  const width=entry.width?entry.width/2-.022:id==='vesta'||id==='priora'?.864:.94;
  const material=color=>new T.MeshStandardMaterial({color,metalness:.64,roughness:.28});
  const carbon=material(0x151b23),trim=material(t.body===1?t.paint??0x7a8591:0x171b21);
  const steel=material({steel:0xdfeaf6,carbon:0x313844,titanium:0x537bde}[t.tips]);
  const part=(geometry,mat,x,y,z)=>{
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);mesh.castShadow=true;group.add(mesh);
  };
  const piece=(x,y,z,w,h,d,m=carbon)=>part(new T.BoxGeometry(w,h,d),m,x,y,z);
  if(t.neon){
    const glow=new T.MeshBasicMaterial({color:t.neon,toneMapped:false,transparent:true,opacity:.58,blending:T.AdditiveBlending,depthWrite:false});
    for(const s of [-1,1])piece(s*width,.115,0,.071,.028,half*1.4,glow);
    for(let i=0;i<5;i++)piece(0,.039+i*.002,0,1.9+i*.2,.001,half*1.4+i*.1,new T.MeshBasicMaterial({color:t.neon,opacity:.125,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  }
  if(t.spoiler){
    const y=suv?2.07:1.38,z=-half+.353;
    piece(0,y,z,1.67,.063,.294);
    for(const s of [-1,1]){
      piece(s*.563,y-.158,z+.04,.06,.31,.086);
      piece(s*.818,y,z,.047,.149,.345);
    }
  }
  if(t.body){
    piece(0,.132,half-.055,1.874,.062,.34,trim);
    piece(0,.139,-half+.042,1.79,.078,.31,trim);
    for(const s of [-1,1]){
      piece(width*s,.137,0,.174,.082,half*.83,trim);
      if(t.body===2){
        piece(s*.888,.199,half+.027,.033,.166,.214);
        for(const x of [.137,.343])piece(x*s,.134,-half+.017,.032,.139,.318);
      }
    }
  }
  if(t.exhaust||t.tips!=='steel'){
    for(const s of [-1,1])for(let k=0;k<(t.exhaust===2?2:1);k++){
      const x=s*(t.exhaust===2?.549+k*.164:.647);
      const r=t.exhaust===2?.076:.092;
      for(const [radius,z,mat] of [[r,-half-.018,steel],[r*.78,-half-.022,carbon]]){
        part(new T.CylinderGeometry(radius,radius,.248,20).rotateX(Math.PI/2),mat,x,suv?.202:.232,z);
      }
    }
  }
}
