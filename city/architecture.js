import * as T from '../vendor/three.js';
import {line} from './streets.js';

// Build joined wall and roof meshes only for the blocks near the driver.
export function architecture(scene,theme,net,wall,glass,clay,shop,stations){
  const chunks=new Map(),active=new Set(),pending=[];
  const materials=[wall,glass,clay].map(source=>{
    const m=source.clone();m.vertexColors=true;m.side=T.DoubleSide;
    m.onBeforeCompile=T.Material.prototype.onBeforeCompile;return m;
  });
  const point=new T.Color(),paint=[0xe8c9a1,0xdae2ea,0xe8e5d9,0xc0caca,0xc79578,0xb6c4d5];
  const store=new Map();
  const bucket=(x,z)=>Math.floor(x/50)*1000+Math.floor(z/50);
  for(const [kind,x,z] of theme.data.shops||[])store.set(bucket(x,z),kind);
  for(const [h,...path] of theme.data.blocks){
    const x=path[0],z=path[1],key=Math.floor(x/180)*1000+Math.floor(z/180);
    if(net.onPad(x,z)||stations.some(a=>Math.abs(a.x-x)<15&&Math.abs(a.z-z)<12))continue;
    if(theme.label==='Грозный'&&Math.hypot(x-43,z-69)<60||
       theme.label==='Дубай'&&Math.hypot(x-37,z-15)<85||
       theme.label==='Токио'&&Math.hypot(x-42,z+50)<58||
       theme.label==='Москва'&&Math.hypot(x+255,z-231)<38)continue;
    if(!chunks.has(key))chunks.set(key,[]);
    const seed=Math.abs(x*47+z*13+h);
    const office=h>37||theme.label==='Дубай'&&h>=15;
    chunks.get(key).push({h,path,office,tint:office?0xc1dded:paint[seed%paint.length]});
    let facade;
    for(let i=0;i<path.length;i+=2){
      const j=(i+2)%path.length,X=path[i],Z=path[i+1],A=path[j],B=path[j+1];
      net.wall(X,Z,A,B);
      if(h<4||h>96||Math.hypot(X-A,Z-B)<8)continue;
      const d=net.edge((X+A)/2,(Z+B)/2);
      if(d<1||d>18||facade&&facade.d<d)continue;
      facade={s:line(X,Z,A,B),d};
    }
    const kind=store.get(bucket(x,z));
    if(facade&&(kind||seed%4===0))shop(facade.s,kind,seed);
  }
  function create(key){
    const data=materials.map(()=>({pos:[],uv:[],rgb:[]}));
    for(const {h,path,office,tint} of chunks.get(key)){
      const a=data[+office],roof=data[2],poly=[];
      point.setHex(tint);
      for(let i=0;i<path.length;i+=2){
        const j=(i+2)%path.length,x=path[i],z=path[i+1],X=path[j],Z=path[j+1];
        const u=Math.max(1,Math.round(Math.hypot(X-x,Z-z)/3.2))/8,v=Math.max(1,Math.round(h/3.5))/8;
        a.pos.push(x,0,z,X,0,Z,X,h,Z,x,0,z,X,h,Z,x,h,z);
        a.uv.push(0,0,u,0,u,v,0,0,u,v,0,v);
        for(let l=0;l<6;l++)a.rgb.push(point.r,point.g,point.b);
        poly.push(new T.Vector2(x,z));
      }
      for(const tri of T.ShapeUtils.triangulateShape(poly,[])){
        for(const i of tri){
          roof.pos.push(poly[i].x,h,poly[i].y);roof.uv.push(0,0);roof.rgb.push(.22,.25,.27);
        }
      }
    }
    const group=new T.Group();
    data.forEach(({pos,uv,rgb},i)=>{
      if(!pos.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
      const mesh=new T.Mesh(g,materials[i]);
      mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);
    });
    chunks.get(key).mesh=group;scene.add(group);return group;
  }
  let previous;
  function update(x,z,quality){
    const k=Math.floor(x/90)*1000+Math.floor(z/90)+quality;
    if(k!==previous){
      previous=k;pending.length=0;
      const near=new Set(),r=quality==='low'?305:quality==='medium'?390:480;
      for(let i=Math.floor((x-r)/180);i<=Math.floor((x+r)/180);i++)
        for(let j=Math.floor((z-r)/180);j<=Math.floor((z+r)/180);j++){
          const key=i*1000+j;
          if(!chunks.has(key))continue;
          near.add(key);
          if(!active.has(key))pending.push(key);
        }
      for(const key of active)if(!near.has(key)){
        const c=chunks.get(key);
        scene.remove(c.mesh);c.mesh.children.forEach(m=>m.geometry.dispose());
        c.mesh=null;active.delete(key);
      }
    }
    while(pending.length){
      const key=pending.pop();create(key);active.add(key);
    }
    materials[0].emissiveIntensity=wall.emissiveIntensity;
    materials[1].emissiveIntensity=glass.emissiveIntensity;
  }
  return update;
}
