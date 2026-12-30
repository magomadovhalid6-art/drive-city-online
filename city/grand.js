import * as T from '../vendor/three.js';
import {asset} from './assets.js?v=1.9';
import {vinyl} from './saloons.js?v=1.9';
// BMW G90 M5, JUST GAME, CC BY 4.0. Оптимизированы сетки, выделены колёса и створки.
let cache;
export async function grand(loader,t,lamps){
  cache??=loader.loadAsync(asset('m5-g90.glb')).catch(err=>{cache=null;throw err});
  const source=(await cache).scene;
  const root=new T.Group(), wheels=[],panels={},materials=new Map();
  root.userData={wheels,panels,shared:true};
  function joint(node,x,y,z,parent=root){
    const hinge=new T.Group();
    hinge.position.set(x,y,z);
    node.position.set(-x,-y,-z);
    parent.add(hinge);hinge.add(node);return hinge;
  }
  for(const src of source.children){
    const name=src.name,node=src.clone(true);
    node.traverse(m=>{
      if(!m.isMesh)return;
      m.castShadow=true;m.receiveShadow=true;
      const label=m.material.name;
      if(materials.has(label)){m.material=materials.get(label);return}
      const mat=m.material=m.material.clone();
      materials.set(label,mat);
      if(label==='0.005'){
        mat.color.setHex(t.paint);mat.metalness=.53;mat.roughness=.235;
        mat.name='DC Paint';vinyl(mat,t);
      }else if(label==='0.002'||label==='black1'){
        mat.color.setHex(label==='black1'?0x141920:0x22262c);mat.roughness=.36;mat.metalness=.28;
      }else if(label==='material'){
        mat.color.setHex(0x41586e);mat.roughness=.085;mat.metalness=.6;mat.transparent=true;
        mat.opacity=t.glass==='dark'?.95:.53;mat.depthWrite=false;
      }else if(label==='glass_red'){
        mat.emissive.setHex(0x980009);lamps.add(mat);
      }else if(/paint_orange|metalicpaint/.test(label)){
        mat.color.setHex(t.rimColor||(t.rims==='dark'?0x242830:0xb5b7bc));mat.metalness=.83;mat.roughness=.24;
      }
    });
    if(name.startsWith('wheel')){
      const front=name.endsWith('F'),a=front?.83:.81;
      const wheel=joint(node,name[5]==='L'?a:-a,.414,front?1.613:-1.393);
      wheel.userData.radius=.37;wheels.push(wheel);
    }else if(name.startsWith('door')){
      panels[name]=joint(node,name[4]==='L'?.9:-.9,0,name[5]==='F'?.914:-.249);
    }else if(name==='bonnet')panels.bonnet=joint(node,0,1.036,.963);
    else if(name==='boot')panels.boot=joint(node,0,1.082,-1.84);
    else if(!name.startsWith('glass'))root.add(node);
  }
  for(const [i,s] of ['LF','RF','LR','RR'].entries()){
    const door=panels['door'+s],node=source.getObjectByName('glass'+s).clone(true);
    node.traverse(m=>{if(m.isMesh){
      m.material=m.material.clone();
      m.material.color.setHex(0x394556);m.material.transparent=true;m.material.depthWrite=false;
      m.material.opacity=t.tints[i]?? (t.glass==='dark'?.95:.56);
      m.material.roughness=.115;m.material.metalness=.6;
    }});
    node.position.copy(door.position).negate();door.add(node);
    panels['glass'+s]=node;
  }
  for(const n of root.children)n.position.y-=.036;
  return root;
}
export function disposeShared(model){
  const mats=new Set();
  model.traverse(n=>{if(n.isMesh)mats.add(n.material)});
  mats.forEach(m=>m.dispose());
}
export function pose(model,open={}){
  const parts=model?.userData.panels;
  if(!parts)return;
  for(const [name,node] of Object.entries(parts)){
    if(name.startsWith('door'))node.rotation.y=open.doors?(name[4]==='L'?-1:1)*.98:0;
    if(name.startsWith('glass'))node.visible=!open.glass;
    if(name.startsWith('mirror'))node.rotation.y=open.mirrors?(name.endsWith('L')?1:-1)*1.24:0;
  }
  parts.bonnet.rotation.x=open.bonnet?-1.025:0;
  parts.boot.rotation.x=open.boot?1.17:0;
}
