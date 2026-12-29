// Exports Drive City's material-separated procedural bodies, with independent wheels.
// Coordinates are in metres. Only the two unique left/right wheel meshes are stored.
import {writeFileSync} from 'node:fs';
import {catalog,defaults} from '../city/profile.js';
import {saloon} from '../city/saloons.js';

function encode(root,id){
  const json={asset:{version:'2.0',generator:'Drive City 1.5'},scene:0,scenes:[{nodes:[0]}],
    nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[]};
  const bytes=[],materials=new Map(),wheelMeshes=new Map();
  let length=0;
  function attribute(data,type,componentType,options={}){
    const block=Buffer.from(data.buffer);
    const bufferView=json.bufferViews.push({buffer:0,byteOffset:length,byteLength:block.length})-1;
    bytes.push(block,Buffer.alloc((-block.length)&3));length+=(block.length+3)&~3;
    return json.accessors.push({bufferView,type,componentType,count:data.length/(type==='VEC3'?3:1),...options})-1;
  }
  function material(m){
    if(materials.has(m))return materials.get(m);
    const spec={name:m.name||'Detail'+json.materials.length,doubleSided:true,pbrMetallicRoughness:{
      baseColorFactor:[...m.color.toArray(),1],metallicFactor:m.metalness??0,roughnessFactor:m.roughness??.6}};
    if(m.emissive)spec.emissiveFactor=m.emissive.toArray();
    const idx=json.materials.push(spec)-1;
    materials.set(m,idx);return idx;
  }
  function surface(mesh){
    const {position,normal}=mesh.geometry.attributes;
    const table=new Map(),p=[],n=[],ix=[],min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
    for(let i=0;i<position.count;i++){
      const point=position.array.subarray(i*3,i*3+3),norm=normal.array.subarray(i*3,i*3+3);
      const key=point.join(',')+','+norm.join(',');
      if(!table.has(key)){
        table.set(key,p.length/3);
        p.push(...point);n.push(...norm);
        for(let k=0;k<3;k++){
          min[k]=Math.min(min[k],point[k]);max[k]=Math.max(max[k],point[k]);
        }
      }
      ix.push(table.get(key));
    }
    if(table.size>=65535)throw Error('Split oversized surface');
    return {attributes:{POSITION:attribute(new Float32Array(p),'VEC3',5126,{min,max}),
      NORMAL:attribute(new Float32Array(n),'VEC3',5126)},indices:attribute(new Uint16Array(ix),'SCALAR',5123),
      material:material(mesh.material)};
  }
  function part(group,name,shared){
    const node={name,scale:group.scale.toArray(),translation:group.position.toArray()};
    const idx=json.nodes.push(node)-1;
    if(shared&&wheelMeshes.has(shared))node.mesh=wheelMeshes.get(shared);
    else{
      const primitives=group.children.filter(c=>c.isMesh).map(surface);
      node.mesh=json.meshes.push({name,primitives})-1;
      if(shared)wheelMeshes.set(shared,node.mesh);
    }
    if(shared)node.extras={radius:group.userData.radius};
    return idx;
  }
  part(root,id);
  json.nodes[0].children=root.userData.wheels.map((wheel,i)=>part(wheel,'Wheel'+i,Math.sign(wheel.position.x)));
  json.buffers.push({byteLength:length});
  const data=Buffer.from(JSON.stringify(json)),size=(data.length+3)&~3;
  const header=Buffer.alloc(20+size+8,32);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(header.length+length,8);
  header.writeUInt32LE(size,12);header.write('JSON',16);data.copy(header,20);
  header.writeUInt32LE(length,20+size);header.write('BIN\0',24+size);
  return Buffer.concat([header,...bytes]);
}
for(const [id,c] of Object.entries(catalog)){
  if(!c.length&&!['bmw','benz'].includes(id))continue;
  const root=saloon(id,{...defaults(id),rims:'dark'},new Set());
  const file=encode(root,id);
  writeFileSync(new URL('../city/assets/'+id+'.glb',import.meta.url),file);
  console.log(id,file.length);
}
