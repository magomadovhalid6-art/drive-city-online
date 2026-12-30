// Интерьеры собраны в масштабе игрового мира. Локальная ось +Z смотрит вперёд.
import * as T from '../vendor/three.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import {catalog} from './profile.js?v=1.9';
import {painted} from './materials.js?v=1.9';

export const cabins={
  // Логотип, приборы, консоль, дефлекторы, цвет подсветки, отделка, радиус обода
  g90:['M5','m','wide',2,'#63dcff',0x663333,.188],
  m4:['M4','m','wide',2,'#81c9ff',0x28303a,.184],
  bmw:['M5','m','tablet',2,'#ff7356',0x465163,.192],
  silverSedan:['BMW','analog','tablet',2,'#ff8524',0x855a38,.199],
  g63:['AMG','digital','wide',3,'#ffbf56',0x5f2829,.206],
  benz:['AMG','digital','wide',4,'#65ddff',0x765847,.194],
  rs7:['RS 7','sport','dual',2,'#ff5056',0x373e46,.181],
  camry:['TOYOTA','analog','sweep',2,'#69bfff',0x774836,.2],
  vesta:['LADA','triple','media',2,'#ff9728',0x815032,.184],
  priora:['LADA','analog','radio',2,'#92f78a',0x535a5d,.197],
  granta:['LADA','analog','media',2,'#b4ff7b',0x737882,.192],
  niva:['4 × 4','classic','radio',2,'#e49e42',0x404247,.213],
  camry80:['ВАЗ','classic','classic',2,'#ffd297',0x724a2f,.219],
  blackSedan:['GENESIS','analog','lux',3,'#eec394',0x8c5232,.206],
  familySedan:['HONDA','classic','radio',3,'#ff8053',0x414750,.193],
  sport:['718','triple','sport',2,'#ffca40',0x705044,.176],
  taxi:['VW','analog','media',2,'#e9efff',0x454b58,.202]
};
for(const [id,c] of Object.entries(catalog)){
  if(!c.frame||cabins[id])continue;
  const {v,i}=c.frame;
  const ref=cabins[['vesta','niva','bmw','rs7','g63','m4'][(i+v)%6]];
  cabins[id]=[c.name.split(' ')[1],ref[1],ref[2],2+i%3,ref[4],c.paint,.214-v*.006];
}
export function interior(id,paint){
  const [brand,dials,layout,count,accent,insert,r]=cabins[id];
  const cabin=new T.Group(),wheel=new T.Group();
  const suv=id==='g63'||id==='niva'||catalog[id].frame?.roof>1.65,classic=dials==='classic',amg=brand==='AMG',wide=layout==='wide';
  const premium=wide||dials==='m'||layout==='dual',height=suv?.276:id==='sport'?-.074:0;
  cabin.position.y=height;
  const textures=[],batches=new Map();
  const leather=0x151a22,black=0x080e15,chrome=0x9aabbc;
  const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.18});
  function add(g,c,parent=cabin){
    if(g.index)g=g.toNonIndexed();
    const n=g.attributes.position.count,color=new T.Color(c),colors=new Float32Array(3*n);
    for(let i=0;i<n;i++)color.toArray(colors,3*i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    if(!batches.has(parent))batches.set(parent,[]);
    batches.get(parent).push(g);
  }
  const box=(x,y,z,w,h,d,c,rot=0,parent=cabin)=>add(new T.BoxGeometry(w,h,d).rotateZ(rot).translate(x,y,z),c,parent);
  const circle=(x,y,z,r,w,c,parent=cabin)=>add(new T.TorusGeometry(r,w,8,44).translate(x,y,z),c,parent);
  const round=(x,y,z,r,d,c,parent=cabin)=>add(new T.CylinderGeometry(r,r,d,36).rotateX(Math.PI/2).translate(x,y,z),c,parent);
  function display(parent,x,y,z,w,h,draw){
    const map=painted(512,Math.round(512*h/w),draw);
    textures.push(map);
    const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
    screen.position.set(x,y,z);screen.rotation.y=Math.PI;parent.add(screen);return map;
  }
  // Боковые панели, стойки, кромка крыши, капот и спинки кресел.
  box(0,.71,1.026,1.922,.709,.49,leather);
  box(0,.886,.773,1.87,.128,.082,insert);
  box(0,.945,.723,1.859,.008,.008,premium?accent:chrome);
  box(0,.261,-.23,1.895,.176,3.87,black);
  box(0,1.742,0,1.865,.124,1.415,leather);
  box(0,.933,1.637,1.789,.09,1.29,paint??0x414851);
  box(0,1.552,.652,.301,.083,.035,black);
  box(0,1.552,.63,.278,.064,.013,0x758899);
  box(0,1.636,.665,.023,.107,.018,black);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(.073,.949,.096).rotateX(suv?-.17:-.507).translate(s*.91,1.361,.833),0x343b43);
    box(s*.97,.647,-.37,.125,.693,2.95,leather);
    box(s*.905,.924,-.111,.024,.047,1.856,insert);
    box(s*.901,.917,.244,.041,.026,.176,chrome);
    box(s*.929,1.343,-.629,.092,.708,.143,black);
    box(s*.42,.758,-.57,.61,.879,.19,insert);
    box(s*.42,1.336,-.588,.328,.275,.18,leather);
    box(s*.42,.538,-.13,.611,.146,.743,leather);
    box(s*1.045,1.092,.755,.24,.136,.132,leather);
    box(s*1.045,1.092,.683,.211,.113,.018,0x96b7cc);
  }
  box(0,.785,.682,.418,.483,.22,leather);
  box(0,.59,.236,.364,.172,.768,insert);
  round(.025,.704,.453,.045,.081,chrome);
  if(layout==='sweep')box(-.287,.888,.711,.556,.032,.026,chrome,.544);
  const roundVent=amg||id==='granta'||id==='niva'||id==='sport';
  function vent(x,y){
    if(roundVent){
      round(x,y,.663,.051,.056,black);circle(x,y,.628,.052,.006,chrome);
      for(let i=0;i<4;i++)box(x,y,.625,.09,.004,.01,insert,i*.7854);
    }else{
      box(x,y,.678,.127,.068,.04,black);
      for(let j=-1;j<=1;j++)box(x,y+j*.016,.653,.117,.005,.017,chrome);
    }
  }
  for(const s of [-1,1])vent(s*.756,.98);
  for(let j=0;j<count;j++)vent((j-(count-1)/2)*(roundVent?.117:.139),wide||layout==='tablet'?.935:1.019);
  // Комбинация приборов и центральный экран.
  const gaugeY=classic?1.066:1.086;
  box(.391,gaugeY,.751,wide?.57:.465,.219,.089,black);
  if(!wide)box(.39,gaugeY+.105,.724,.484,.027,.157,leather);
  const dash=display(cabin,.39,gaugeY,.701,.438,.185,()=>{});
  if(!['radio','classic'].includes(layout)){
    const width=wide?.454:layout==='lux'?.384:.304;
    const cy=wide||layout==='tablet'?1.078:.86;
    box(-.025,cy,.679,width+.033,.209,.084,black);
    display(cabin,-.025,cy,.632,width,.167,(ctx,w,h)=>{
      ctx.fillStyle='#0e1d2b';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#344758';ctx.lineWidth=5;
      for(let k=-2;k<10;k++){
        ctx.beginPath();ctx.moveTo(k*62,0);ctx.lineTo(k*62+104,h);ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,k*38);ctx.lineTo(w,k*38-122);ctx.stroke();
      }
      ctx.lineWidth=10;ctx.strokeStyle=accent;ctx.beginPath();ctx.moveTo(w*.72,h);ctx.lineTo(w*.62,h*.52);ctx.lineTo(w,h*.24);ctx.stroke();
      ctx.fillStyle='#061119ed';ctx.fillRect(0,0,w*.445,h);ctx.fillStyle=accent;ctx.font='bold 31px Arial';ctx.fillText(brand,18,h*.41,185);
      ctx.fillStyle='white';ctx.font='bold 22px Arial';ctx.fillText('DRIVE CITY',18,h*.64);
    });
    if(layout==='dual')box(-.025,.697,.63,.296,.121,.042,black);
  }else{
    box(0,.849,.638,.32,.106,.064,black);
    for(let j=-2;j<=2;j++)box(j*.035,.827,.593,.029,.022,.03,chrome);
    box(0,.869,.599,.218,.026,.026,accent);
  }
  for(const s of [-1,1])round(.132*s,.752,.576,.034,.059,chrome);
  if(id==='g63'){
    box(-.514,.984,.657,.387,.036,.051,chrome);
    for(const x of [-.695,-.337])box(x,.984,.705,.046,.062,.13,black);
  }
  if(premium){
    box(-.43,.911,.72,.409,.008,.022,accent);
    box(0,.796,.542,.317,.068,.108,black);
    for(const x of [-.105,-.035,.035,.105])box(x,.803,.484,.053,.018,.017,chrome);
  }
  if(id==='m4'||id==='bmw'){
    for(const s of [-1,1])box(s*.108,.056,-.012,.034,.024,.028,0xc41e18,0,wheel);
  }
  wheel.position.set(.39,1.138-r,.472);cabin.add(wheel);
  circle(0,0,0,r,classic?.014:.019,leather,wheel);
  circle(0,0,-.003,r-.015,.0025,premium?accent:insert,wheel);
  for(const s of [-1,1]){
    box(s*r*.594,-.023,0,r*.89,classic?.036:.05,.032,chrome,-s*.155,wheel);
    box(s*r*.597,-.024,-.014,r*.714,.035,.024,leather,-s*.155,wheel);
    if(premium)box(s*.132,.019,.032,.022,.097,.024,chrome,0,wheel);
  }
  if(!classic)box(0,-.112,0,.047,.139,.03,insert,0,wheel);
  if(classic)box(0,0,0,.194,.089,.052,black,0,wheel);
  else round(0,0,0,.074,.052,leather,wheel);
  display(wheel,0,0,-.03,.097,.047,(ctx,w,h)=>{
    ctx.fillStyle='#111820';ctx.fillRect(0,0,w,h);ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 104px Arial';ctx.fillText(brand,w/2,h*.66,w*.94);
  });
  for(const [parent,geos] of batches)parent.add(new T.Mesh(mergeGeometries(geos),solid));
  let prev='';
  function update(kmh,gear,steer,rpm=820,angle=900){
    wheel.rotation.z=steer*angle*Math.PI/360;
    const key=gear+kmh+"-"+Math.round(rpm/100);if(key===prev)return;
    prev=key;
    const ctx=dash.image.getContext('2d');
    ctx.fillStyle='#080e15';ctx.fillRect(0,0,512,220);ctx.textAlign='center';
    const dial=(x,r,value,scale=8)=>{
      ctx.save();ctx.translate(x,106);
      for(let i=0;i<=32;i++){
        const a=2.39+4.64*i/32;
        ctx.strokeStyle=i>26?'#f2482d':i%4?'#818e99':accent;
        if(!(i%8)&&r>65){
          ctx.font='bold 15px Arial';ctx.fillStyle='#e4eff7';
          ctx.fillText(Math.round(i*scale/32),Math.cos(a)*(r-26),Math.sin(a)*(r-26)+5);
        }
        ctx.lineWidth=i%4?2:5;
        ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);
        ctx.lineTo(Math.cos(a)*(r-(i%4?6:15)),Math.sin(a)*(r-(i%4?6:15)));ctx.stroke();
      }
      const rad=2.39+4.64*Math.min(1,value);
      ctx.strokeStyle='#ff533b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(rad)*r*.81,Math.sin(rad)*r*.81);ctx.stroke();
      ctx.fillStyle=accent;ctx.beginPath();ctx.arc(0,0,6,0,6.29);ctx.fill();ctx.restore();
    };
    const value=kmh/catalog[id].max;
    if(dials==='triple'){dial(93,61,value);dial(256,97,rpm/9000);dial(419,61,.64)}
    else{dial(106,88,value,catalog[id].max);dial(406,88,rpm/9000)}
    ctx.fillStyle='#080e15';ctx.fillRect(192,9,128,64);
    ctx.font='bold 28px Arial';ctx.fillStyle=accent;ctx.fillText(gear,256,149);
    ctx.fillStyle='white';ctx.font='bold 54px Arial';ctx.fillText(kmh,256,55);
    ctx.font='bold 18px Arial';ctx.fillText('km/h',256,176);dash.needsUpdate=true;
  }
  update(0,'D',0);
  return {cabin,height,update,dispose(){
    for(const texture of textures)texture.dispose();
    cabin.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material!==solid)o.material.dispose()}});
    solid.dispose();cabin.removeFromParent();
  }};
}
