import * as T from '../vendor/three.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';

const loader=new GLTFLoader();
const cache=new Map();
const textures=new T.TextureLoader();
export function asset(file){
  return window.driveAssets?.[file] || './city/assets/'+file;
}

export function groundTexture(file,repeat,normal=false) {
  const t=textures.load(asset(file));
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(repeat,repeat);t.anisotropy=4;
  if(!normal)t.colorSpace=T.SRGBColorSpace;
  return t;
}

// У GLB два уровня детализации с общей текстурой. Матрицы узлов включают
// распаковку координат KHR_mesh_quantization. Переводим их в метры один раз.
export function model(name,length=1,axis='z'){
  const id=[name,length,axis].join('/');
  if(cache.has(id))return cache.get(id);
  const pending=loader.loadAsync(asset(name+'.glb')).then(({scene})=>{
    scene.updateMatrixWorld(true);
    const levels={};
    for(const label of ['Near','Far']){
      const mesh=scene.getObjectByName(label);
      const geo=mesh.geometry;
      for(const key of ['position','normal']){
        const source=geo.attributes[key];
        if(!source || source.array instanceof Float32Array)continue;
        const v=new Float32Array(source.count*3);
        for(let i=0;i<source.count;i++){
          v[3*i]=source.getX(i);v[3*i+1]=source.getY(i);v[3*i+2]=source.getZ(i);
        }
        geo.setAttribute(key,new T.BufferAttribute(v,3));
      }
      geo.applyMatrix4(mesh.matrixWorld);geo.computeBoundingBox();
      const bounds=geo.boundingBox, center=bounds.getCenter(new T.Vector3());
      const scale=length/bounds.getSize(new T.Vector3())[axis];
      geo.translate(-center.x,-bounds.min.y,-center.z);
      geo.scale(scale,scale,scale);geo.computeBoundingSphere();
      levels[label]=geo;
      levels.mat=mesh.material;
    }
    levels.size=levels.Near.boundingBox.getSize(new T.Vector3());
    levels.mat.map.anisotropy=4;
    levels.mat.envMapIntensity=.68;
    levels.mat.name=name;
    return levels;
  }).catch(error=>{cache.delete(id);throw error;});
  cache.set(id,pending);
  return pending;
}
