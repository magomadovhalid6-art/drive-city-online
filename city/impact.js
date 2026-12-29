import * as T from '../vendor/three.js';

// Keep pristine shared GLB buffers for the garage, other players and repair.
export function deform(car,hit,speed){
  const inv=new T.Matrix4(),v=new T.Vector3(),back=new T.Matrix4();
  car.updateWorldMatrix(true,true);inv.copy(car.matrixWorld).invert();
  const depth=Math.min(.39,(speed-2)*.012);
  const front=Math.abs(hit.z)>Math.abs(hit.x);
  const axis=front?'z':'x',dir=Math.sign(hit[axis]);
  const box=new T.Box3();
  const pieces=[];
  car.traverse(m=>{
    if(!m.isMesh)return;
    for(let n=m;n&&n!==car;n=n.parent)if(n.userData.radius)return;
    const mat=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone().applyMatrix4(mat));pieces.push([m,mat]);
  });
  const edge=(dir>0?box.max:box.min)[axis];
  for(const [m,mat] of pieces){
    if(!m.userData.dented){
      m.userData.original=m.geometry;m.geometry=m.geometry.clone();m.userData.dented=true;
    }
    const attr=m.geometry.attributes.position;
    back.copy(mat).invert();
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i).applyMatrix4(mat);
      const u=front?v.x-hit.x*.45:v.z-hit.z;
      const r=((v[axis]-edge)/.76)**2+((v.y-.68)/.65)**2+(u/1.26)**2;
      if(r>=1)continue;
      const q=depth*(1-r)**2;
      v[axis]-=dir*q;v.y+=q*(.24+.135*Math.sin(u*19));
      v.applyMatrix4(back);attr.setXYZ(i,v.x,v.y,v.z);
    }
    attr.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingBox();
  }
}
export function restore(car){
  car.traverse(m=>{
    if(m.userData.dented){
      m.geometry.dispose();m.geometry=m.userData.original;delete m.userData.original;delete m.userData.dented;
    }
  });
}
export function combo(){
  let points=0,grace=0,seconds=0;
  return function score(dt,speed,angle,crash){
    if(crash){grace=0;points=seconds=0}
    const sliding=!crash&&speed>5&&angle>10&&angle<82;
    if(sliding){
      seconds+=dt;grace=1.35;
      points+=dt*speed*angle*.32*Math.min(5,1+Math.floor(seconds/2));
    }else grace-=dt;
    const bank=grace<=0?Math.floor(points):0;
    if(grace<=0)points=seconds=0;
    return {sliding,points:Math.floor(points),bank,multi:Math.min(5,1+Math.floor(seconds/2))};
  };
}
export function rubber(scene){
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.21,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x11151c,depthWrite:false,transparent:true,opacity:.62}),340);
  marks.count=0;marks.frustumCulled=false;scene.add(marks);
  const last=[],obj=new T.Object3D();
  let idx=0;
  return function trace(car,on,reset=false){
    if(reset)marks.count=idx=0;
    if(!on){last.length=0;return}
    const a=car.rotation.y;
    for(const i of [0,1]){
      const x=car.position.x+Math.cos(a)*(i?-.81:.81)-1.4*Math.sin(a);
      const z=car.position.z-Math.sin(a)*(i?-.81:.81)-1.4*Math.cos(a);
      const p=last[i],d=p?Math.hypot(x-p.x,z-p.z):0;
      if(p&&d<.18)continue;
      last[i]={x,z};
      if(!p||d>6)continue;
      obj.position.set((x+p.x)/2,.055,(z+p.z)/2);obj.scale.z=d+.012;
      obj.rotation.y=Math.atan2(x-p.x,z-p.z);obj.updateMatrix();
      marks.setMatrixAt(idx++%340,obj.matrix);
      marks.count=Math.min(340,idx);marks.instanceMatrix.needsUpdate=true;
    }
  };
}
