import * as T from '../vendor/three.js';

export function roadFX(scene){
  // Один буфер на 240 пар отпечатков. Старые следы заменяются по кругу.
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x151719,transparent:true,opacity:.58,depthWrite:false}),480);
  marks.frustumCulled=false;marks.count=0;scene.add(marks);
  const temp=new T.Object3D(),last=[],smoke=[];
  let index=0,age=0;
  const ball=new T.SphereGeometry(1,7,5);
  for(let i=0;i<18;i++){
    const m=new T.Mesh(ball,new T.MeshBasicMaterial({color:0xd9dfe3,transparent:true,opacity:0,depthWrite:false}));
    m.visible=false;smoke.push(m);scene.add(m);
  }
  function update(dt,car,stats,burning,wet){
    for(const m of smoke)if(m.visible){
      m.position.y+=dt*.8;m.scale.addScalar(.8*dt);m.material.opacity-=dt*.42;
      if(m.material.opacity<=0)m.visible=false;
    }
    if(!burning){last.length=0;return}
    const a=car.rotation.y,c=Math.cos(a),s=Math.sin(a),z=-stats.wheelbase*.5;
    age+=dt;
    for(let i=0;i<2;i++){
      const x=(i?1:-1)*stats.width*.42;
      const X=car.position.x+c*x+s*z,Z=car.position.z+c*z-s*x;
      const from=last[i],y=car.position.y+.071;
      if(from){
        const len=Math.hypot(X-from.x,Z-from.z);
        if(len<.17)continue;
        if(len<10){
          temp.position.set((X+from.x)/2,y,(Z+from.z)/2);
          temp.rotation.y=Math.atan2(X-from.x,Z-from.z);temp.scale.set(.205,1,len+.036);temp.updateMatrix();
          marks.setMatrixAt(index,temp.matrix);index=(index+1)%480;
          marks.count=Math.min(480,marks.count+1);marks.instanceMatrix.needsUpdate=true;
        }
      }
      last[i]={x:X,z:Z};
      if(age>.082){
        const m=smoke.find(n=>!n.visible);
        if(m){m.visible=true;m.position.set(X,y+.18,Z);m.scale.setScalar(.24);m.material.opacity=wet?.13:.31}
      }
    }
    if(age>.082)age=0;
  }
  function clear(){last.length=0;marks.count=index=0;for(const m of smoke)m.visible=false}
  return {update,clear};
}

export function rearMirror(){
  const target=new T.WebGLRenderTarget(384,96);
  const back=new T.PerspectiveCamera(33,4,.2,165),screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,5);
  lens.position.z=1;
  const glass=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide,depthTest:false}));
  glass.scale.x=-1;screen.add(glass);
  let next=0;
  return (renderer,scene,car,heading)=>{
    const now=performance.now();
    if(now>next){
      next=now+145;
      const s=Math.sin(heading),c=Math.cos(heading);
      back.position.copy(car.position).add(new T.Vector3(-3*s,1.42,-3*c));
      back.lookAt(back.position.x-10*s,1.2,back.position.z-10*c);
      renderer.setRenderTarget(target);renderer.render(scene,back);renderer.setRenderTarget(null);
    }
    const size=renderer.getSize(new T.Vector2()),w=Math.round(size.x*.23),h=Math.round(w*.25);
    renderer.autoClear=false;
    renderer.setViewport((size.x-w)/2,size.y-h-(size.y<500?86:122),w,h);
    renderer.render(screen,lens);renderer.setViewport(0,0,size.x,size.y);renderer.autoClear=true;
  };
}

export function soundEffect(ctx,kind){
  if(!ctx||ctx.state!=='running')return;
  const duration={impact:.33,skid:.16,shift:.13}[kind],t=ctx.currentTime;
  const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),samples=buf.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  noise.buffer=buf;filter.type='bandpass';filter.frequency.value={impact:225,skid:1750,shift:790}[kind];
  filter.Q.value=kind==='skid'?6:1;
  gain.gain.setValueAtTime(kind==='impact'?.6:kind==='shift'?.13:.054,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(ctx.destination);noise.start();
}
