import {catalog} from './profile.js?v=1.9';
import * as T from '../vendor/three.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

// Размеры взяты по сечениям игровых кузовов. Перед направлен вдоль +Z.
// Надпись, уровень номера, задний бампер, эмблема, фонарь, передняя облицовка.
const plates={
  priora:['PRIORA',.591,2.234], g63:['G 63',.351,2.58], bmw:['M5',.639,2.512],
  benz:['E 63 S',.639,2.512],m4:['M4',.58,2.406],rs7:['RS 7',.58,2.523],
  camry:['CAMRY',.58,2.46],vesta:['VESTA',.58,2.23],granta:['GRANTA',.58,2.155],
  niva:['NIVA',.749,1.888],
  camry80:['2107',.759,2.158,.954,2.14,.765,2.16,2.091],
  blackSedan:['G80',.661,2.39,.938,2.293,.861,2.267,2.341],
  silverSedan:['330i',.637,2.388,.927,2.31,.832,2.287,2.37],
  familySedan:['CIVIC',.425,2.25,.826,2.186,.803,2.162,2.21],
  sport:['718',.436,2.243,.817,2.214,.79,2.155,2.244],
  taxi:['JETTA',.633,2.29,.922,2.21,.859,2.179,2.265]
};
const decals=new Map();
function lettering(text,plate){
  const key=String(plate)+text;
  if(!decals.has(key)){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=88;
    const ctx=canvas.getContext('2d');
    if(plate){
      ctx.fillStyle='#111921';ctx.fillRect(0,0,384,88);
      ctx.fillStyle='#e5eee9';ctx.fillRect(6,6,372,76);
    }
    ctx.fillStyle=plate?'#0a1821':'#e9f4ff';
    ctx.textAlign='center';ctx.font='bold 63px Arial';
    if(!plate){ctx.lineWidth=6;ctx.strokeStyle='#132134';ctx.strokeText(text,192,67,342)}
    ctx.fillText(text,192,67,342);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    decals.set(key,map);
  }
  return decals.get(key);
}
export function identity(id,root,t){
  const [text,y,z,hy,hz,ly,lz,nose]=catalog[id].frame?[catalog[id].name,.572,catalog[id].length/2+.065]:id==='g90'?['M5',.812,2.447]:plates[id];
  const label=(name,x,Y,Z,w,h,plate=false)=>{
    const mat=new T.MeshBasicMaterial({map:lettering(name,plate),transparent:!plate,alphaTest:.2,toneMapped:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    mesh.rotation.y=Math.PI;mesh.position.set(x,Y,-Z);root.add(mesh);
  };
  label(t.plate?t.plate+' | '+t.region:text,0,y,z,.508,.119,true);
  if(['granta','vesta','niva'].includes(id))label('L A D A',0,.935,z,.492,.083);
  if(id==='g63')label('AMG',.648,1.037,2.419,.264,.071);
  if(!nose)return;
  const geo=[],silver=0xcfd9dd,dark=0x0c1218,red=0xd41528,white=0xe8f8ff;
  function add(g,c){
    if(g.index)g=g.toNonIndexed();
    const rgb=new T.Color(c),n=g.attributes.position.count;
    const data=new Float32Array(n*3);
    for(let i=0;i<n;i++)rgb.toArray(data,i*3);
    g.setAttribute('color',new T.BufferAttribute(data,3));geo.push(g);
  }
  const bar=(x,Y,Z,w,h,d,c,r=0)=>add(new T.BoxGeometry(w,h,d).rotateZ(r).translate(x,Y,Z),c);
  const ring=(x,Y,Z,r,c)=>add(new T.TorusGeometry(r,.008,6,26).translate(x,Y,Z),c);
  const bmw=id==='silverSedan',classic=id==='camry80',gt=id==='sport',lux=id==='blackSedan';
  const honda=id==='familySedan';
  for(const s of [-1,1]){
    if(classic){
      const x=s*.617;
      bar(x,ly,-lz,.393,.158,.058,dark);
      bar(x,ly+.012,-lz-.011,.373,.115,.051,red);
      bar(x,ly-.01,-lz-.039,.253,.025,.012,white);
      bar(x+s*.125,ly,-lz-.042,.083,.121,.014,0xf49319);
      bar(.605*s,.735,2.041,.407,.162,.135,dark);
      bar(.605*s,.739,2.109,.371,.129,.019,white);
    }else{
      // Фонари огибают углы багажника. Отдельные полосы рассеивателя и габарита.
      const edge=honda?.762:gt?.898:lux?.826:.808;
      const step=gt?.365:bmw?.316:.339;
      const path=[[step,ly-.008,-lz-.077],[.534,ly,-lz-.032],[edge-.074,ly+.028,-lz+.018],[edge,ly+.022,-lz+.126]];
      const strip=(offset,thickness,c,depth=0)=>{
        const rows=path.map(([x,Y,Z],i)=>[s*x,Y+offset,Z+depth,i===0?.61:i===3?.68:1]);
        for(let i=1;i<rows.length;i++){
          const [ax,ay,az,aw]=rows[i-1],[bx,by,bz,bw]=rows[i];
          const verts=[ax,ay-aw*thickness,az,bx,by-bw*thickness,bz,bx,by+bw*thickness,bz,
            ax,ay-aw*thickness,az,bx,by+bw*thickness,bz,ax,ay+aw*thickness,az];
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();add(g,c);
        }
      };
      strip(0,gt?.069:.089,dark);
      strip(.004,gt?.048:.068,red,-.007);
      strip(-.012,.009,gt?dark:white,-.012);
      if(bmw||lux)strip(-.045,.013,red,-.014);
    }
    if(bmw){
      bar(.202*s,.695,2.313,.385,.202,.146,silver);
      bar(.201*s,.696,2.388,.354,.177,.019,dark);
      for(let i=0;i<7;i++)bar(s*(.066+i*.044),.701,2.403,.011,.151,.012,silver);
      for(let j=0;j<2;j++)ring(s*(.506+j*.145),.713,2.255-j*.046,.053,white);
    }
    if(lux)for(const Z of [nose,-hz]){
      for(let j=0;j<3;j++)bar(.105*s,Z>0?.81+j*.018:hy+j*.018,Z,.158-j*.019,.012,.051,silver,s*.21);
    }
  }
  if(gt){
    bar(0,ly,-2.212,.836,.118,.062,dark);
    label('P O R S C H E',0,hy,2.251,.711,.083);
    bar(0,.634,2.055,.061,.027,.078,0xffbb30);
  }else if(classic||lux){
    bar(0,.685,nose-.026,classic?.81:.853,classic?.276:.33,.123,silver);
    for(let j=0;j<6;j++)bar(0,.575+j*.045,nose+.041,.765-j*.012,.031,.012,dark);
    if(classic)bar(0,.699,nose+.054,.098,.144,.015,silver);
    if(lux)label('GENESIS',0,.841,hz+.022,.429,.063);
  }else{
    for(const Z of [nose,-hz]){
      const Y=Z>0?(bmw?.841:honda?.689:.696):hy;
      if(honda){
        for(const s of [-1,1])bar(s*.04,Y,Z,.012,.07,.021,silver);
        bar(0,Y,Z,.08,.012,.021,silver);
      }else{
        const radius=bmw?.047:.075;
        ring(0,Y,Z,radius,silver);
        if(bmw)for(let j=0;j<4;j++)add(new T.CircleGeometry(.044,9,j*Math.PI/2,Math.PI/2).translate(0,Y,Z),j%2?white:0x177cdb);
        else for(const s of [-1,1])for(const k of [-1,1])bar(s*(k>0?.024:.041),Y+k*.029,Z,.012,.085,.015,silver,-s*.451);
      }
    }
  }
  const mesh=new T.Mesh(mergeGeometries(geo),new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.25,side:T.DoubleSide}));
  root.add(mesh);
}
