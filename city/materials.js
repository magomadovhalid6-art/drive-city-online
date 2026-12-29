import * as T from '../vendor/three.js';
import {groundTexture} from './assets.js';
import {randomSeries} from './traffic.js';

export function painted(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;
  return t;
}

export function streetSurface() {
  const tiling=2300/6;
  const map=groundTexture("asphalt_01.jpg",tiling);
  const normalMap=groundTexture("roadnormal.jpg",tiling,true);
  return new T.MeshPhongMaterial({map,normalMap,normalScale:new T.Vector2(.32,.32),shininess:9,specular:0x111111});
}

// Витрины с разным освещением, полками, отражениями и оконными переплётами.
export function showcases(){
  const paint=light=>(ctx,w,h)=>{
    const rng=randomSeries(281);
    ctx.fillStyle=light?'#040607':'#27343b';ctx.fillRect(0,0,w,h);
    for(let k=0;k<10;k++){
      const x=k*100;
      const gold=rng()>.45;
      const g=ctx.createLinearGradient(x,15,x,235);
      g.addColorStop(0,gold?'#e7c999':'#aec7d4');g.addColorStop(.38,gold?'#967f6a':'#738896');
      g.addColorStop(1,'#314048');ctx.fillStyle=g;ctx.fillRect(x+4,19,92,212);
      ctx.fillStyle='#fff1ce';ctx.fillRect(x+28,32,44,4);
      for(let i=0;i<3;i++){
        ctx.fillStyle='#27292e';ctx.fillRect(x+11,115+i*34,80,5);
        for(let j=0;j<9;j++){
          const h=6+17*rng();
          ctx.fillStyle=['#a27a5f','#594d3d','#d7bb83','#3f5154','#464c58'][Math.floor(rng()*5)];
          ctx.fillRect(x+13+j*8.3,115+i*34-h,6,h);
        }
      }
      if(!light){
        ctx.fillStyle='#1026378c';ctx.fillRect(x+4,19,92,212);
        ctx.fillStyle='#bce6ff28';ctx.beginPath();ctx.moveTo(x+60,19);ctx.lineTo(x+96,19);
        ctx.lineTo(x+35,231);ctx.lineTo(x+4,231);ctx.lineTo(x+4,188);ctx.fill();
      }
      ctx.fillStyle=light?'#000':'#1f2930';ctx.fillRect(x,61,100,5);
    }
  };
  const mat=new T.MeshStandardMaterial({map:painted(1000,256,paint(false)),emissiveMap:painted(1000,256,paint(true)),emissive:0xffffff,emissiveIntensity:.08,metalness:.22,roughness:.24,envMapIntensity:.28});
  return mat;
}

export function facade(glass) {
  // Одни и те же координаты окон на цветовой и светящейся текстурах.
  const draw=lit=>(ctx,w,h)=>{
    const rng=randomSeries(glass?882:384);
    ctx.fillStyle=lit?'black':glass?'#536a7c':'#fbf7f1';
    ctx.fillRect(0,0,w,h);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++) {
      const x=i*64,y=j*64, light=rng(),shade=rng(), curtain=rng();
      const m=glass?2:10, l=glass?3:9, ww=64-2*m, hh=glass?55:39;
      if(!lit) {
        ctx.fillStyle=glass?'#233447':'#d5d0c9';
        ctx.fillRect(x,y,64,3);ctx.fillRect(x,y,1,64);
        ctx.fillStyle=glass?'#b0cbd7':'#f9f7eb';
        ctx.fillRect(x,y+3,64,2);
        if(!glass) {
          for(let r=0;r<8;r++){
            ctx.fillStyle=r%2?'#4f382414':'#594c401a';ctx.fillRect(x,y+r*8,64,1);
            ctx.fillRect(x+(r%2)*8,y+r*8,1,8);
          }
        }
        ctx.fillStyle='#243347';ctx.fillRect(x+m-2,y+l-2,ww+4,hh+4);
        ctx.fillStyle='#00000038';ctx.fillRect(x+m-3,y+l+hh+2,ww+7,5);
      }
      if(lit && light<.62) continue;
      const grad=ctx.createLinearGradient(x,y,x+9,y+hh);
      if(lit) {
        grad.addColorStop(0,light>.91?'#def6ff':'#fff2ba');
        grad.addColorStop(1,light>.91?'#578cba':'#e99e5a');
      } else {
        grad.addColorStop(0,glass?'#cbdde2':'#acbccc');
        grad.addColorStop(1,glass?'#628294':'#3b4c58');
      }
      ctx.fillStyle=grad;ctx.fillRect(x+m,y+l,ww,hh);
      ctx.fillStyle='rgba(14,29,47,'+(lit?.15:shade*.42)+')';ctx.fillRect(x+m,y+l,ww,hh);
      if(curtain>.7){
        ctx.fillStyle=lit?'#46281170':'#e3eee934';ctx.fillRect(x+m,y+l,ww,curtain*hh*.58);
      }
      ctx.fillStyle=lit?'black':glass?'#324d65':'#c6c7be';
      ctx.fillRect(x+30,y+l,2,hh);ctx.fillRect(x+m,y+l+10,ww,2);
      if(!glass && !lit){ctx.fillStyle='#fcf9eb';ctx.fillRect(x+m-3,y+l+hh+1,ww+6,3);}
    }
  };
  const mat=new T.MeshStandardMaterial({roughness:glass?.28:.75,metalness:glass?.28:.04,envMapIntensity:glass?.43:.14,map:painted(512,512,draw(false)),emissiveMap:painted(512,512,draw(true)),emissive:0xffffff,emissiveIntensity:0});
  // Масштабируем UV по реальной ширине стены, чтобы этажи имели одинаковую высоту.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vec2 metres = vec2(mix(size.x,size.z,abs(normal.x)),size.y);
      vMapUv = uv*max(vec2(1.),floor(metres/vec2(3.1,3.45)+0.5))/8.;
      vEmissiveMapUv = vMapUv;
    `);
  };
  return mat;
}

export function halo(tint,opacity,additive) {
  const map=painted(128,128,(ctx)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,63);
    g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff80');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  return new T.MeshBasicMaterial({map,color:tint,transparent:true,opacity,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending});
}

export function environment(scene) {
  const uniforms={
    zenith:{value:new T.Color()}, horizon:{value:new T.Color()},
    night:{value:0},cloud:{value:0}
  };
  const dome=new T.Mesh(new T.SphereGeometry(540,32,20),new T.ShaderMaterial({
    uniforms, side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 v;
      uniform vec3 zenith,horizon;
      uniform float night,cloud;
      float hash(vec2 p){return fract(sin(dot(p,vec2(152.19,57.61)))*43758.545);}
      float noise(vec2 p){
        vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(v);
        float h=max(0.,d.y);
        vec3 c=mix(horizon,zenith,smoothstep(0.,.68,pow(h,.64)));
        vec2 q=d.xz/(h+.06)*2.4;
        float n=noise(q)*.55+noise(q*2.5)*.26+noise(q*5.8)*.13+noise(q*12.)*.06;
        float a=smoothstep(.4,.75,n)*smoothstep(.02,.24,h);
        c=mix(c,mix(vec3(1.45,1.38,1.29),vec3(.045,.06,.12),night),a*(.74-cloud*.48));
        float sun=max(dot(d,normalize(vec3(-.55,.47,.8))),0.);
        c+=(1.-cloud)*mix(vec3(1.,.81,.54),vec3(.5,.74,1.),night)*(pow(sun,16.)*.6+pow(sun,500.)*.9+smoothstep(.9994,.9996,sun)*4.);
        c+=night*step(.9985,hash(floor(d.xz/(h+.2)*450.)))*h*(1.-cloud);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder=-10;
  scene.add(dome);
  // Отражения в стекле, кузове и мокром асфальте.
  const panorama=painted(1024,512,(ctx,w,h)=>{
    const rng=randomSeries(27),grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#5398e7');grad.addColorStop(.49,'#fffdf2');grad.addColorStop(.5,'#51545c');grad.addColorStop(1,'#222732');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=9){
      const y=140+Math.floor(106*rng());
      ctx.fillStyle=rng()>.5?'#45566b':'#8a95a4';ctx.fillRect(x,y,9,258-y);
      ctx.fillStyle='#e1eaf3';for(let j=y;j<255;j+=5)ctx.fillRect(x,j,7,1);
    }
  });
  panorama.mapping=T.EquirectangularReflectionMapping;
  scene.environment=panorama;
  return {dome,uniforms};
}
