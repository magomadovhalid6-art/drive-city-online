import * as T from '../vendor/three.js';

export const choices={
  sex:['Телосложение','Мужское','Женское'],
  face:['Лицо','Овальное','Круглое','Узкое'],
  beard:['Борода','Нет','Щетина','Борода'],
  extra:['Аксессуары','Нет','Очки','Наушники'],
  skin:['Тон кожи',0xf0c4a2,0xc78f68,0x975839,0x6b402c,0x442921],
  style:['Причёска','Короткая','Каре','Кепка','Пучок'],
  hair:['Волосы',0x23191b,0x543528,0xc3985f,0x9c462b,0xb6bac2],
  top:['Верх','Футболка','Худи','Куртка'],
  color:['Цвет верха',0xf25020,0x326bbd,0xe6e6dc,0x142136,0x1e7457,0x8d56bc],
  jeans:['Брюки',0x27364b,0x15161a,0x846247,0x415449,0x678fb4],
  shoes:['Кроссовки',0xeeeeea,0x181921,0xc02b22,0xf1bc37,0x4289db]
};
const order=['skin','style','hair','top','color','jeans','shoes','sex','face','beard','extra'];
export const encodeAvatar=a=>order.map(k=>a[k]??0).join('');
export function decodeAvatar(code){
  return Object.fromEntries(order.map((k,i)=>{
    const n=Number(String(code)[i]);
    return [k,Number.isInteger(n)&&n>=0&&n<choices[k].length-1?n:0];
  }));
}
export function driver(){
  const person=new T.Group(),rig={},materials={};
  for(const key of ['skin','hair','color','jeans','shoes','dark','light']){
    materials[key]=new T.MeshStandardMaterial({color:key==='dark'?0x1a1a20:0xeae9e6,roughness:.78});
  }
  function part(parent,key,x,y,z,w,h,d,box=false){
    const g=box?new T.BoxGeometry(1,1,1):new T.SphereGeometry(.5,14,10);
    const mesh=new T.Mesh(g,materials[key]);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;parent.add(mesh);
    return mesh;
  }
  const group=(parent=person)=>{const g=new T.Group();parent.add(g);return g};
  const body=part(person,'color',0,1.096,0,.537,.767,.339);
  part(person,'jeans',0,.831,0,.476,.302,.314);
  part(person,'skin',0,1.466,0,.176,.234,.187);
  const face=part(person,'skin',0,1.64,.024,.345,.421,.358);
  part(person,'skin',0,1.602,.197,.054,.064,.044);
  part(person,'hair',0,1.55,.177,.071,.011,.013,true);
  part(person,'hair',0,1.772,-.012,.374,.215,.376);
  part(person,'hair',0,1.662,-.109,.348,.293,.181);
  const cap=group(),long=group(),bun=group(),hood=group(),jacket=group();
  part(cap,'color',0,1.813,0,.406,.205,.411);
  part(cap,'dark',0,1.786,.19,.35,.031,.311);
  part(long,'hair',0,1.56,-.122,.374,.415,.188);
  part(bun,'hair',0,1.85,-.142,.214,.197,.196);
  part(hood,'color',0,1.378,-.119,.498,.262,.319);
  part(hood,'color',0,.957,.11,.329,.18,.128);
  part(jacket,'dark',0,1.144,.157,.126,.54,.029,true);
  part(jacket,'light',0,1.144,.176,.013,.54,.014,true);
  const beard=part(person,'hair',0,1.513,.093,.26,.17,.178);
  const glasses=group(),phones=group();
  part(glasses,'dark',0,1.649,.198,.32,.067,.022,true);
  for(const s of [-1,1])part(phones,'dark',s*.193,1.64,0,.089,.148,.135);
  const sleeves=[];
  for(const sign of [-1,1]){
    part(person,'skin',.161*sign,1.62,.001,.067,.096,.058);
    part(person,'dark',.069*sign,1.657,.185,.028,.038,.018);
    part(person,'hair',.07*sign,1.697,.183,.059,.01,.012,true);
    part(long,'hair',.154*sign,1.581,-.002,.084,.37,.199);
    part(hood,'light',.077*sign,1.318,.134,.011,.154,.013,true);
    part(jacket,'light',.153*sign,1.242,.13,.111,.028,.022,true);
    const side=sign<0?'left':'right';
    const arm=rig[side+'Arm']=group(),leg=rig[side+'Leg']=group();
    arm.position.set(.252*sign,1.353,0);arm.rotation.z=.11*sign;
    leg.position.set(.118*sign,.814,0);
    part(arm,'color',0,-.102,0,.186,.351,.203);
    sleeves.push(part(arm,'color',0,-.362,.019,.143,.39,.155));
    part(arm,'skin',0,-.573,.042,.124,.162,.136);
    part(leg,'jeans',0,-.192,0,.213,.51,.24);
    part(leg,'jeans',0,-.515,0,.178,.493,.191);
    part(leg,'shoes',0,-.715,.054,.197,.168,.339);
    part(leg,'dark',0,-.776,.055,.192,.047,.316,true);
  }
  function dress(a){
    for(const key of ['skin','hair','color','jeans','shoes'])materials[key].color.setHex(choices[key][a[key]+1]);
    long.visible=a.style===1;cap.visible=a.style===2;bun.visible=a.style===3;
    hood.visible=a.top===1;jacket.visible=a.top===2;
        body.scale.x=(a.top===0?.5:.553)*(a.sex?.84:1);
    person.scale.y=a.sex?.947:1;
    face.scale.x=[.345,.385,.314][a.face]||.345;
    beard.visible=!!a.beard;beard.scale.y=a.beard===1?.097:.181;
    glasses.visible=a.extra===1;phones.visible=a.extra===2;
    for(const sleeve of sleeves)sleeve.material=a.top===0?materials.skin:materials.color;
  }
  function walk(swing,wave=0){
    rig.leftArm.rotation.x=swing;rig.rightArm.rotation.x=-swing;rig.rightArm.rotation.z=wave?2.45+.36*Math.sin(wave*13):.11;
    rig.leftLeg.rotation.x=-swing;rig.rightLeg.rotation.x=swing;
  }
  return {person,dress,walk};
}
