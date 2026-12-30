import {catalog} from './profile.js?v=1.9';
import {coach19} from './coach19.js?v=1.9';
import {coachwork} from './coachwork.js?v=1.9';
import * as T from '../vendor/three.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

// Локальные координаты кузова позволяют наклеивать винил через стыки панелей.
export function vinyl(mat,t,matrix=new T.Matrix4(),masked=false){
  const layers=(t.layers||[]).slice(0,6);
  if(!t.vinyl&&!layers.length)return;
  const before=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'wrap19-'+masked+'-'+layers.length;
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.wrapFrame={value:matrix};
    shader.uniforms.ink={value:new T.Color(t.ink)};
    shader.uniforms.decal={value:t.vinyl};
    let define='',overlay='';
    layers.forEach((v,i)=>{
      const key='layer'+i,color='shade'+i;
      shader.uniforms[key]={value:new T.Vector4(v.x,v.y,v.size,v.rot*Math.PI/180)};
      shader.uniforms[color]={value:new T.Vector4(...new T.Color(v.color).toArray(),v.kind)};
      define+='uniform vec4 '+key+', '+color+'; ';
      overlay+=`{
        vec4 uvp=${key};
        vec2 loc=(p.zy-uvp.xy)/uvp.z;
        loc=mat2(cos(uvp.w),-sin(uvp.w),sin(uvp.w),cos(uvp.w))*loc;
        float kind=${color}.a;
        float sd=kind<.5 ? length(loc) : kind<1.5 ? max(abs(loc.x)*.31,abs(loc.y)*2.) : abs(loc.x)+abs(loc.y);
        float mask=step(.657,abs(p.x))*(1.-smoothstep(.48,.50,sd));
        diffuseColor.rgb=mix(diffuseColor.rgb,${color}.rgb,mask*${masked?'body':'1.'});
      }`;
    });
    shader.vertexShader='varying vec3 skinPos; uniform mat4 wrapFrame;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n skinPos=(wrapFrame*vec4(position,1.)).xyz;');
    shader.fragmentShader=define+'varying vec3 skinPos; uniform vec3 ink; uniform float decal;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=skinPos;
      float line=abs(abs(p.x)-.16);
      float slash=abs(mod(p.z+p.y*.65, .25)-.125);
      float edge=abs(p.y-.52-.085*sin(2.4*p.z));
      float graphic=decal<1.5 ? 1.-smoothstep(.085,.091,line) :
       decal<2.5 ? step(.057,slash)*step(-.9,p.z+p.y*.65)*step(p.z+p.y*.65,.1)*step(.70,abs(p.x)) :
       decal<3.5 ? (1.-smoothstep(.066,.070,edge)+step(.10,edge)*step(edge,.119))*step(.7,abs(p.x)) :
       step(.7,abs(p.x))*step(.4,p.y)*step(p.y,.815)*mod(floor(7.*p.z)+floor(7.*p.y),2.);
      diffuseColor.rgb=mix(diffuseColor.rgb,ink,step(.5,decal)*graphic*${masked?'body':'1.'});
      ${overlay}`);
  };
}
const v=(...p)=>new T.Vector3(...p);
export function releaseObject(root){
  if(!root)return;
  const materials=new Set(),geos=new Set();
  root.traverse(m=>{if(m.isMesh){geos.add(m.geometry);materials.add(m.material)}});
  for(const g of geos)g.dispose();
  for(const m of materials)m.dispose();
}

// Процедурные кузова и колёса. Продольная ось Z, передний бампер со стороны +Z.
export function saloon(id,t,lamps){
  const m=id==='benz',tall=id==='g63'||id==='niva'||catalog[id].frame?.roof>1.65,root=new T.Group();
  const metal=(color,metalness=.5,roughness=.26)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
  const paint=new T.MeshPhysicalMaterial({color:t.paint,metalness:.63,roughness:.245,clearcoat:1,clearcoatRoughness:.13,side:T.DoubleSide});
  paint.name='DC Paint';
  vinyl(paint,t);
  const dark=metal(0x10141b,.37,.31), black=metal(0x080a0e,.12,.6), chrome=metal(0xd0d8e3,.84,.18);
  const glass=metal(t.glass==='dark'?0x04070c:0x172534,.54,.128),rubber=metal(0x111114,.05,.79);
  const rim=t.rimColor?metal(t.rimColor,.78,.26):t.rims==='dark'?metal(0x292c33,.78,.26):chrome,disc=metal(0x555862,.73,.47);
  const brake=metal(0xe53419), lampsRed=metal(0x950015,.36,.19);
  lampsRed.emissive.set(0xff0011);lampsRed.emissiveIntensity=.58;lamps.add(lampsRed);
  const led=new T.MeshBasicMaterial({color:t.led||0xe6f8ff,toneMapped:false,side:T.DoubleSide});
  const buckets=new Map();
  function add(geo,mat,group=root){
    if(!buckets.has(group))buckets.set(group,new Map());
    const list=buckets.get(group);
    if(!list.has(mat))list.set(mat,[]);
    const g=geo.index?geo.toNonIndexed():geo;g.deleteAttribute('uv');
    list.get(mat).push(g);
  }
  function block(x,y,z,w,h,d,mat,ang=0,group=root){
    add(new T.BoxGeometry(w,h,d).rotateX(ang).translate(x,y,z),mat,group);
  }
  function tube(points,r,mat,closed=false){
    const c=new T.CatmullRomCurve3(points.map(p=>v(...p)),closed);
    add(new T.TubeGeometry(c,points.length*4,r,6,closed),mat);
  }
  function skin(rows,mat,closed=false){
    const pos=[],idx=[],n=rows[0].length;
    rows.forEach((row,i)=>row.forEach((p,j)=>{
      pos.push(...p);
      if(!i||(!closed&&!j))return;
      const a=i*n+j,b=j?a-1:a+n-1;
      idx.push(a,b,b-n,b-n,a-n,a);
    }));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();add(g,mat);
  }
  function patch(points,mat){
    const tri=[];
    for(let i=2;i<points.length;i++)tri.push(...points[0],...points[i-1],...points[i]);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tri,3));g.computeVertexNormals();add(g,mat);
  }
  function wheels(s,custom){
    for(const d of [-1,1]){
      const z=(custom?.axle??1.49)*d;
      const wheel=new T.Group();
      const radius=custom?.radius??(tall?.409:.369);
      wheel.position.set((custom?.x??(tall?.88:.826))*s,radius,z);wheel.userData.radius=radius;
      if(custom)wheel.scale.set(1,radius/.36,radius/.36);
      else if(tall)wheel.scale.set(1.11,1.12,1.12);
      const spokes=t.spokes||{benz:10,bmw:7,m4:5,g63:10,niva:6,granta:6,rs7:5}[id]||8;root.add(wheel);
      const cyl=(r,thick,x,mat)=>add(new T.CylinderGeometry(r,r,thick,44).rotateZ(Math.PI/2).translate(x*s,0,0),mat,wheel);
      const circle=(r,thick,x,mat)=>add(new T.TorusGeometry(r,thick,8,48).rotateY(Math.PI/2).translate(x*s,0,0),mat,wheel);
      cyl(.349,.24,0,rubber);circle(.312,.049,.093,rubber);
      for(const x of [-.08,-.028,.028,.08])circle(.348,.004,x,black);
      cyl(.258,.027,.123,black);cyl(.214,.012,.137,disc);circle(.256,.012,.139,rim);
      block(.145*s,0,.154,.018,.193,.066,brake,0,wheel);
      for(let j=0;j<spokes;j++)for(const offset of [-1,1]){
        const a=j*Math.PI*2/spokes;
        const g=new T.BoxGeometry(.024,.225,m?.012:.023).rotateX(offset*(m?.12:.29)).translate(.154*s,.14,offset*(m?.015:.033)).rotateX(a);
        add(g,rim,wheel);
      }
      cyl(.064,.037,.153,rim);cyl(.041,.01,.177,dark);
      if(!tall&&!custom)tube(Array.from({length:19},(_,k)=>[s*.965,.355+.413*Math.sin(k*Math.PI/18),z+.417*Math.cos(k*Math.PI/18)]),.02,paint);
    }
  }
  if(catalog[id].frame){
    coach19(id,root,{t,add,block,paint,glass,black,dark,chrome,led,lampsRed,rubber,rim,wheels});
  }else if(catalog[id].length){
    coachwork(id,{t,add,skin,patch,block,tube,paint,glass,black,dark,chrome,led,lampsRed,rubber,rim,wheels});
    root.scale.z=catalog[id].length/5;
    if(id==='vesta'||id==='granta')root.scale.x=.93;
    if(id==='niva')root.scale.x=.898;
    // Сохраняем круглую форму шин при изменении длины кузова.
    for(const wheel of root.children)wheel.scale.z/=root.scale.z;
    if(id==='camry')root.scale.x=.97;
  }else{
  // Профиль арок вырезан в боковинах. Скругление капота отличается у двух седанов.
  const profile=[],belt=[],roofline=[];
  for(let i=0;i<=124;i++){
    const z=(i-62)*.04,a=Math.abs(z),end=Math.max(0,(a-2.04)/.44);
    const f=Math.min(1,Math.max(0,(z-.82)/1.66));
    const w=m?.932+.018*Math.sin(z*1.98)**2-.22*end**2:.955-.023*Math.cos(z*2.15)-.186*end**2;
    const h=.982-.04*z-.083*f*f-(m?.065:.027)*end*end-(m?.018:0);
    const dz=Math.max(0,Math.abs(a-1.49));
    const arch=dz<.408?.36+Math.sqrt(.408**2-dz**2):.16+.05*end;
    const b=Math.max(h-(m?.134:.085),arch+.024);
    profile.push([[-w+.04,arch,z],[-w,Math.max(arch,.33),z],[-w-.006,b,z],[-w+.018,h-.014,z],
      [-w+.128,h+.025,z],[-.60,h+.037,z],[0,h+.062,z],[.60,h+.037,z],
      [w-.128,h+.025,z],[w-.018,h-.014,z],[w+.006,b,z],[w,Math.max(arch,.33),z],[w-.04,arch,z]]);
    belt.push([w+.007,b,z]);
  }
  skin(profile,paint);
  for(const edge of [profile[0],profile[profile.length-1]])patch(edge,paint);
  block(0,.35,0,1.56,.36,4.76,black);
  const cab=m?[
    [-2.15,1.028,.82],[-1.77,1.192,.764],[-1.43,1.35,.718],[-1.09,1.435,.686],[-.68,1.476,.665],[-.1,1.47,.683],[.34,1.405,.715],[.62,1.264,.755],[.96,1.079,.806],[1.23,.956,.853]
  ]:[[-1.84,1.065,.81],[-1.55,1.216,.77],[-1.27,1.376,.72],[-1.01,1.445,.7],[-.56,1.461,.693],[-.14,1.454,.691],[.19,1.427,.704],[.53,1.278,.754],[.87,1.105,.794],[1.05,.975,.86]];
  for(const [z,y,w] of cab)roofline.push([[-w,y-.036,z],[-w*.78,y+.004,z],[0,y+.024,z],[w*.78,y+.004,z],[w,y-.036,z]]);
  skin(roofline.slice(0,4),glass);skin(roofline.slice(3,7),m?paint:dark);skin(roofline.slice(6),glass);
  for(const s of [-1,1]){
    const windows=cab.map(([z,y,w])=>[[s*w,y-.036,z],[s*.885,.985-.042*z-(m?.014:0),z]]);
    skin(windows,glass);
    tube(windows.map(r=>r[0]),.037,paint);tube(windows.map(r=>r[1]),.016,m?chrome:dark);
    tube(windows[5],.045,dark);tube(windows[2],.03,dark);
    patch([...windows[0],...windows[1].slice().reverse(),windows[2][0],...windows[2].slice(1)],paint);
    for(const z of [-1.23,-.145,.98]){
      const x=s*(.956-.012*Math.cos(z*2.15));
      tube([[x,.935-z*.042,z],[x,.80,z-.024],[x,.58,z-.036],[x,.26,Math.max(-1,z-.055)]],.006,black);
    }
    for(const z of [-1,-.002])block(s*(.966-.012*Math.cos(z*2.15)),.828-z*.042,z,.039,.037,.179,m?chrome:paint);
    tube(belt.filter((p,j)=>j%4===0).map(([x,y,z])=>[s*x,y,z]),.008,paint);
    block(s*.925,.184,0,.108,.11,2.1,paint);block(s*.936,.132,0,.118,.043,2.22,dark);
    tube([[s*.82,1.004,.785],[s*.94,1.066,.795],[s*1.03,1.09,.77]],.04,dark);
    add(new T.SphereGeometry(1,18,10).scale(.139,.072,.097).translate(s*1.031,1.109,.739),m?paint:dark);
    block(s*1.038,1.109,.646,.19,.076,.012,chrome);
    tube([[s*.44,.988,1.01],[s*.409,.92,1.68],[s*.365,.808,2.32]],.011,paint);
    wheels(s);
    // Оптика, нижние решётки, диффузор, четыре выпускных патрубка.
    const flip=points=>points.map(([x,y,z])=>[s*x,y,z]);
    if(!m){
      tube(flip([[.882,1.028,-1.31],[.849,1.096,-1.13],[.794,1.25,-1.21],[.731,1.371,-1.2]]),.021,paint);
      tube(flip([[.979,.804,1.03],[.979,.787,.829],[.973,.69,.881]]),.021,black);
      for(const [j,color] of [0x4fb5ff,0x294b9e,0xd12739].entries())block(.991*s,.807,.901+j*.025,.024,.044,.025,metal(color));
    }else{
      tube(flip([[.964,.39,-.94],[.943,.349,-.17],[.962,.374,.998]]),.015,chrome);
      tube(flip([[.334,.982,1.122],[.268,.931,1.8],[.217,.818,2.382]]),.022,paint);
    }
    const front=m?flip([[.435,.732,2.51],[.682,.792,2.472],[.894,.83,2.294],[.93,.723,2.242],[.842,.614,2.403],[.547,.596,2.501]]):flip([[.426,.739,2.498],[.788,.774,2.486],[.946,.794,2.203],[.93,.672,2.253],[.76,.618,2.495],[.471,.605,2.5]]);
    patch(front,black);tube(front,.012,dark,true);
    if(m){
      patch(flip([[.669,.789,2.519],[.847,.814,2.427],[.935,.75,2.272],[.86,.626,2.443],[.734,.604,2.518]]),black);
      tube(flip([[.766,.748,2.502],[.838,.748,2.445],[.915,.769,2.32]]),.013,led);
    }
    if(!m)tube(front.slice(0,3),.011,led);
    patch(flip([[.79,.477,2.507],[.93,.435,2.361],[.899,.246,2.406],[.819,.215,2.511]]),black);
    for(const k of [.514,.665]){
      add(new T.CylinderGeometry(.048,.048,.024,16).rotateX(Math.PI/2).translate(s*(k+.036),.697,2.503),glass);
      if(!m)tube(flip([[k-.034,.697,2.52],[k,.646,2.52],[k+.065,.65,2.52],[k+.105,.71,2.52]]),.012,led);
    }
    if(m)for(let i=0;i<2;i++)tube(flip([[.522+i*.049,.648,2.526],[.506+i*.048,.731-i*.018,2.529],[.664,.77-i*.032,2.511],[.815,.791-i*.032,2.406],[.895,.795-i*.032,2.329]]),.012,led);
    const vent=m?flip([[.545,.424,2.507],[.812,.496,2.475],[.932,.423,2.331],[.842,.252,2.457],[.623,.202,2.509]]):flip([[.553,.44,2.502],[.826,.49,2.498],[.917,.421,2.37],[.849,.21,2.499],[.515,.212,2.502]]);
    patch(vent,black);tube(vent,.014,dark,true);
    for(let j=0;j<4;j++)block(.688*s,.253+j*.045,2.506,.28,.011,.017,dark);
    const rear=m?flip([[.238,.855,-2.504],[.722,.966,-2.491],[.941,.889,-2.189],[.91,.773,-2.254],[.652,.759,-2.501],[.351,.779,-2.51]]):flip([[.292,.925,-2.49],[.735,.982,-2.49],[.953,.933,-2.146],[.944,.81,-2.19],[.741,.763,-2.49],[.302,.796,-2.49]]);
    patch(rear,m?brake:dark);tube(rear,.012,dark,true);
    if(m){
      for(const y of [.801,.852])tube(flip([[.31,y,-2.523],[.676,y+.026,-2.536],[.84,y+.04,-2.434],[.919,y,-2.282]]),.013,lampsRed);
      for(let j=0;j<9;j++)block(s*(.421+j*.037),.888+j*.005,-2.513,.014,.035,.011,lampsRed);
    }else{
      tube(flip([[.328,.836,-2.523],[.705,.858,-2.526],[.861,.862,-2.436],[.906,.936,-2.364],[.752,.942,-2.512],[.493,.928,-2.52]]),.022,lampsRed);
      block(s*.557,.889,-2.515,.349,.026,.015,chrome);
    }
    block(s*.717,.417,-2.49,.21,.03,.021,lampsRed);
    if(!t.exhaust)for(let i=0;i<2;i++){
      const x=s*(.567+i*.144);
      if(m){block(x,.24,-2.506,.139,.108,.1,chrome);block(x,.24,-2.524,.116,.084,.085,black)}
      else for(const [r,offset,mat] of [[.064,0,chrome],[.052,-.007,black]])add(new T.CylinderGeometry(r,r,.128,22).rotateX(Math.PI/2).translate(x,.24,-2.495+offset),mat);
    }
    if(!m){
      const kidney=flip([[.041,.754,2.5],[.183,.79,2.5],[.41,.757,2.5],[.437,.659,2.5],[.381,.527,2.5],[.084,.52,2.5],[.038,.584,2.5]]);
      patch(kidney,black);tube(kidney,.018,dark,true);
      for(let i=0;i<6;i++)for(const side of [-1,1])block(s*(.083+i*.059+side*.011),.651,2.518,.008,.213,.026,dark);
    }
  }
  if(m){
    const shape=[[-.451,.737,2.503],[0,.792,2.51],[.451,.737,2.503],[.522,.529,2.502],[0,.469,2.508],[-.522,.529,2.502]];
    patch(shape,black);tube(shape,.019,chrome,true);
    for(let j=-8;j<=8;j++)block(j*.055,.63,2.519,.017,.284-.009*Math.abs(j),.024,chrome);
    add(new T.CylinderGeometry(.127,.127,.03,32).rotateX(Math.PI/2).translate(0,.645,2.536),dark);
    add(new T.TorusGeometry(.117,.012,8,36).translate(0,.645,2.554),chrome);
    for(let i=0;i<3;i++)add(new T.ConeGeometry(.019,.13,6).translate(0,.057,0).rotateZ(i*2.0944).translate(0,.645,2.56),chrome);
  }else{
    add(new T.CylinderGeometry(.047,.047,.01,24).rotateX(.21).translate(0,.812,2.382),chrome);
    for(let i=0;i<4;i++)add(new T.CircleGeometry(.039,10,i*Math.PI/2,Math.PI/2).rotateX(-1.36).translate(0,.821,2.382),i%2?led:metal(0x2084d1));
  }
  block(0,.278,2.489,.962,.201,.045,black);
  for(let j=0;j<5;j++)block(0,.193+j*.039,2.518,.953,.012,.013,dark);
  block(0,.456,2.517,.526,.126,.04,dark);block(0,.132,2.435,1.775,.045,.217,dark);
  for(const s of [-1,1]){
    block(s*.75,.34,-2.481,.24,.048,.045,dark);
    tube([[0,.763,-2.499],[s*.50,.763,-2.499],[s*.725,.739,-2.5],[s*.763,.525,-2.50],[s*.642,.462,-2.50],[0,.462,-2.50]],.006,dark);
    block(s*.642,.912,-2.512,.095,.023,.013,chrome);
    block(s*.714,.299,-2.488,.336,.035,.068,dark);
  }
  add(new T.TorusGeometry(.051,.009,6,26).translate(0,.875,-2.499),chrome);
  if(m)for(let i=0;i<3;i++)add(new T.ConeGeometry(.009,.058,6).translate(0,.025,0).rotateZ(i*2.0944).translate(0,.875,-2.511),chrome);
  else for(let i=0;i<4;i++)add(new T.CircleGeometry(.046,8,i*Math.PI/2,Math.PI/2).translate(0,.875,-2.504),i%2?led:metal(0x2084d1));
  block(0,.215,-2.466,1.66,.196,.098,dark);block(0,.635,-2.492,.51,.119,.021,chrome);
  if(m)tube([[-.736,1.014,-2.402],[0,1.075,-2.495],[.736,1.014,-2.402]],.021,chrome);
  else block(0,1.081,-2.414,1.558,.042,.164,dark);
  }
  for(const [group,list] of buckets)for(const [mat,geos] of list){
    const mesh=new T.Mesh(mergeGeometries(geos),mat);
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  root.userData.wheels=root.children.filter(g=>g.userData.radius);
  return root;
}
