import * as T from '../vendor/three.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {asset} from './assets.js';
import {saloon,vinyl} from './saloons.js';

const loader=new GLTFLoader(), sources=new Map();
// The GLB is immutable. A private instance can be painted and damaged independently.
export async function coupe(id,t,lamps){
  try{
    if(!sources.has(id)){
      const pending=loader.loadAsync(asset(id+'.glb')).then(g=>g.scene.children[0]);
      sources.set(id,pending);
      pending.catch(()=>sources.delete(id));
    }
    const root=(await sources.get(id)).clone(true);
    const wheels=root.children.filter(node=>node.name.startsWith('Wheel'));
    if(wheels.length!==4)throw Error('Missing wheel nodes');
    root.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=node.receiveShadow=true;
      const m=node.material=node.material.clone();
      switch(m.name){
        case 'Body':
          m.color.setHex(t.paint);
          node.material=new T.MeshPhysicalMaterial();
          T.MeshStandardMaterial.prototype.copy.call(node.material,m);
          node.material.defines={STANDARD:'',PHYSICAL:''};
          node.material.clearcoat=1;
          node.material.clearcoatRoughness=.13;
          vinyl(node.material,t);break;
        case 'Windows':m.color.setHex(t.glass==='dark'?0x04070c:0x172534);break;
        case 'Rims':m.color.setHex(t.rims==='dark'?0x292c33:0xd0d8e3);break;
        case 'Tail':m.emissiveIntensity=.58;lamps.add(m);break;
        case 'LED':m.emissive.setHex(0xe6f8ff);break;
      }
    });
    root.userData.wheels=wheels;
    return root;
  }catch(error){
    console.warn('GLB unavailable, restoring original geometry',id,error);
    const root=saloon(id,t,lamps);root.userData.local=true;return root;
  }
}
export function disposeCar(root){
  if(!root)return;
  root.removeFromParent();
  root.traverse(n=>{
    if(!n.isMesh)return;
    n.material.dispose();
    if(root.userData.local||n.userData.dented)n.geometry.dispose();
  });
}
