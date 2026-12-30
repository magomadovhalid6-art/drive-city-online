import * as T from '../vendor/three.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import {painted} from './materials.js?v=1.9';
import {groundTexture} from './assets.js?v=1.9';
import {randomSeries} from './traffic.js?v=1.9';

const tau=2*Math.PI;
function leafCluster(){
  // Разветвлённые побеги нарисованы на прозрачных участках кроны.
  const rng=randomSeries(501);
  return painted(512,512,ctx=>{
    const tips=[];
    function grow(x,y,d,a,n) {
      const u=x+Math.cos(a)*d,v=y+Math.sin(a)*d;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
      ctx.lineWidth=.42+n*.7;ctx.strokeStyle='#433723';ctx.stroke();
      if(n<2)tips.push([u,v,a]);
      if(n>0)for(let j=-1;j<=1;j++)
        grow(u,v,d*(.56+rng()*.29),a+j*(.34+rng()*.61)+(rng()-.5)*.54,n-1);
    }
    for(let i=0;i<10;i++)grow(256,268,50+rng()*27,i*tau/10,4);
    const palette=['#244121','#325029','#47672e','#60833d','#709747','#8da951','#a9bd66'];
    for(let layer=0;layer<3;layer++)for(const [x,y,a] of tips){
      const level=layer*1.45+(256-y)/110;
      for(let j=0;j<5;j++){
        const r=4+rng()*7;
        const ang=a+rng()*tau;
        const X=x+Math.cos(ang)*r*1.5,Y=y+Math.sin(ang)*r*1.5;
        ctx.fillStyle=palette[Math.max(0,Math.min(6,Math.floor(level+rng()*3.6)))];
        ctx.beginPath();ctx.ellipse(X,Y,r,r*(.28+rng()*.34),ang,0,tau);ctx.fill();
      }
    }
  });
}

function trunk(seed) {
  const rng=randomSeries(seed),geos=[];
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function limb(a,b,r1,r2,n) {
    const dir=b.clone().sub(a);
    const geo=new T.CylinderGeometry(r2,r1,dir.length(),n,1,true);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
    const c=a.clone().lerp(b,.5);
    geo.translate(c.x,c.y,c.z);geos.push(geo);
  }
  const joint=V(.16,2.15,.02);
  limb(V(0,-.05,0),V(.015,.44,0),.33,.2,9);
  limb(V(.015,.43,0),joint,.205,.16,9);
  limb(joint,V(-.1,5.94,.31),.165,.058,7);
  for(let i=0;i<7;i++){
    const a=i*2.4+rng()*.3,dx=Math.cos(a),dz=Math.sin(a);
    const stem=joint.clone().add(V(-i*.027,i*.28,0));
    const fork=V(dx*.92,stem.y+.86+rng()*.6,dz*.92);
    limb(stem,fork,.113,.067,5);
    limb(fork,V(dx*2,fork.y+1.25,dz*2),.073,.024,5);
    limb(fork,V(dx*1.6+dz*.76,fork.y+.82,dz*1.6-dx*.76),.062,.02,4);
  }
  const g=mergeGeometries(geos);
  geos.forEach(geo=>geo.dispose());
  return g;
}

function crown(seed) {
  const rng=randomSeries(seed), parts=[];
  for(let k=0;k<11;k++){
    const a=k*2.4, r=k<7?1.62:k===10?0:.82;
    const x=Math.cos(a)*r, y=k<7?4.72+rng()*.91:6.29+rng()*.9,z=Math.sin(a)*r;
    for(let f=0;f<3;f++){
      const geo=new T.PlaneGeometry(3.9+rng()*.62,3.93+rng()*.56);
      geo.rotateZ(rng()*tau);
      geo.rotateX((f===2?1.08:.22)*(rng()>.5?1:-1));
      geo.rotateY(a+f*1.94);
      geo.translate(x,y,z);
      const n=geo.attributes.normal,p=geo.attributes.position;
      const rgb=[];
      for(let i=0;i<p.count;i++){
        const dir=new T.Vector3(p.getX(i)*.28,.92,p.getZ(i)*.28).normalize();
        n.setXYZ(i,...dir.toArray());
        const v=Math.min(1.24,.47+p.getY(i)*.084+rng()*.09);
        rgb.push(v,v,v*.96);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      parts.push(geo);
    }
  }
  const geo=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  return geo;
}

function bladeTile(){
  const rng=randomSeries(631);
  const pos=[],rgb=[],indices=[];
  for(let i=0;i<23;i++){
    const x=rng()*.88-.44,z=rng()*.88-.44;
    const tall=.17+rng()*.16;
    const tint=new T.Color([0x749644,0x91aa47,0x668b38,0x99ad58][i%4]);
    for(let j=0;j<5;j++){
      const a=rng()*tau,dx=Math.cos(a),dz=Math.sin(a);
      const u=x+dx*.033,v=z+dz*.033;
      const w=.004+rng()*.005,h=tall*(.6+rng()*.51);
      const id=pos.length/3;
      pos.push(u-dz*w,0,v+dx*w,u+dz*w,0,v-dx*w,u+dx*.04,h*.64,v+dz*.04,
        u+dx*.04+dz*w*1.1,h*.64,v+dz*.04-dx*w*1.1,u+dx*.105,h,v+dz*.105);
      indices.push(id,id+1,id+2,id+2,id+1,id+3,id+3,id+4,id+2);
      for(const value of [.2,.2,.74,.74,1.29])rgb.push(tint.r*value,tint.g*value,tint.b*value);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);
  return g;
}

export function planting(scene,put,ground) {
  const rng=randomSeries(7999), wind={value:0};
  const crowns=[crown(540),crown(647)],trunks=[trunk(921),trunk(422)];
  const canopy=new T.MeshLambertMaterial({map:leafCluster(),alphaTest:.45,side:T.DoubleSide,
    vertexColors:true,emissive:0x192d11,emissiveIntensity:.52});
  // Двусторонние ветки освещаются одинаково с обеих сторон листа.
  canopy.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  const barkTex=painted(128,256,(ctx,w,h)=>{
    ctx.fillStyle='#675548';ctx.fillRect(0,0,w,h);
    for(let i=0;i<550;i++){
      ctx.fillStyle=i%2?'#35291c85':'#a3917852';
      ctx.fillRect(rng()*w,rng()*h,1+rng()*3,5+rng()*45);
    }
  });
  const bark=new T.MeshLambertMaterial({map:barkTex});
  function tree(x,z,size) {
    const idx=rng()<.5?0:1,angle=rng()*tau,w=size*(.76+rng()*.24),h=size*(.83+rng()*.32);
    const tint=[0xb8cc8e,0xd1e4cf,0xf3edac,0xabceac,0xeef5d2][Math.floor(rng()*5)];
    put(trunks[idx],bark,x,.18,z,w,h,w,0xffffff,angle,0,134);
    put(crowns[idx],canopy,x,.18,z,w,h,w,tint,angle,0,140);
  }
  const groundMap=groundTexture('leafy_grass.jpg',1);
  const turf=new T.MeshLambertMaterial({map:groundMap});
  turf.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv = uv*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))/3.7;
    `);
  };
  const tiles=[];
  function lawn(x,z,w,d,paths=false) {
    put(ground,turf,x,.204,z,w,1,d,0xd9f7bc,0,0,225,false);
    tiles.push({x,z,w,d,paths});
  }
  const blades=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  blades.onBeforeCompile=shader=>{
    shader.uniforms.uBreeze=wind;
    shader.vertexShader='uniform float uBreeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float ripple=sin(uBreeze*1.55+origin.x+origin.z*.69+position.z*2.);
      transformed.x+=position.y*position.y*(.32*ripple+.1);
    `);
  };
  const patch=new T.InstancedMesh(bladeTile(),blades,520);
  patch.frustumCulled=false;patch.count=0;
  scene.add(patch);
  let prevX=Infinity,prevZ=Infinity,prevQuality;
  const obj=new T.Object3D();
  function update(x,z,time,quality) {
    wind.value=time;
    if(prevQuality===quality && Math.hypot(prevX-x,prevZ-z)<4)return;
    prevX=x;prevZ=z;prevQuality=quality;
    const range=quality==='low'?13:quality==='medium'?22:30;
    const near=[];
    for(const t of tiles){
      if(Math.abs(t.x-x)>range+t.w*.5 || Math.abs(t.z-z)>range+t.d*.5)continue;
      const nx=Math.max(1,Math.floor(t.w/1.88)),nz=Math.max(1,Math.floor(t.d/1.88));
      const tw=t.w/nx,td=t.d/nz;
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const dx=(i+.5-nx/2)*tw,dz=(j+.5-nz/2)*td;
        if(t.paths && (Math.abs(dx)<2.24||Math.abs(dz)<2.24))continue;
        const X=t.x+dx,Z=t.z+dz,dist=Math.hypot(X-x,Z-z);
        if(dist<range)near.push({X,Z,tw,td,dist});
      }
    }
    near.sort((a,b)=>a.dist-b.dist);
    patch.count=Math.min(quality==='low'?90:quality==='medium'?240:520,near.length);
    for(let i=0;i<patch.count;i++){
      const {X,Z,tw,td,dist}=near[i];
      obj.position.set(X,.209,Z);
      obj.rotation.y=(Math.floor(Math.abs(X*157+Z*57))%2)*Math.PI;
      obj.scale.set(tw,(.87+.3*Math.sin(X*11+Z))*Math.min(1,.09*(range-dist)+.24),td);
      obj.updateMatrix();patch.setMatrixAt(i,obj.matrix);
    }
    patch.instanceMatrix.needsUpdate=true;
  }
  function lighting(night,snow,overcast){
    blades.color.setHex(night?0x334453:overcast?0xa3b6b8:0xffffff);
    turf.color.setHex(snow?0xb5cbd2:0xffffff);
    canopy.emissiveIntensity=night?.04:.44;
  }
  return {tree,lawn,update,lighting};
}
