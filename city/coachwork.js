import * as T from '../vendor/three.js';

// Продольные сечения от багажника к капоту [z, высота крыши, полуширина].
const cabins={
  granta:[[-1.72,1.04,.8],[-1.47,1.24,.763],[-1.23,1.416,.719],[-1.01,1.48,.71],[-.68,1.5,.707],[-.09,1.492,.715],[.22,1.46,.729],[.73,1.17,.816],[1.17,.93,.869]],
  m4:[[-2.02,1.06,.82],[-1.64,1.16,.79],[-1.32,1.29,.73],[-.94,1.38,.692],[-.55,1.414,.68],[-.25,1.405,.68],[.14,1.37,.688],[.56,1.21,.74],[1.10,.94,.85]],
  rs7:[[-2.34,1.06,.816],[-1.84,1.19,.787],[-1.38,1.326,.73],[-.91,1.401,.701],[-.57,1.43,.691],[-.05,1.43,.70],[.36,1.376,.723],[.8,1.17,.794],[1.22,.94,.86]],
  camry:[[-1.90,1.06,.83],[-1.55,1.23,.769],[-1.32,1.38,.742],[-.98,1.45,.715],[-.63,1.475,.704],[-.1,1.47,.708],[.29,1.42,.734],[.78,1.19,.78],[1.17,.94,.866]],
  vesta:[[-1.79,1.06,.8],[-1.53,1.27,.76],[-1.21,1.425,.727],[-.88,1.49,.719],[-.52,1.506,.715],[-.09,1.49,.726],[.32,1.45,.746],[.68,1.23,.798],[1.07,.94,.86]]
};
export function coachwork(id,kit){
  const {add,skin,patch,block,tube,paint,glass,black,dark,chrome,led,lampsRed:red,rubber,rim,wheels}=kit;
  const niva=id==='niva',granta=id==='granta',suv=id==='g63'||niva,coupe=id==='m4',audi=id==='rs7',lada=id==='vesta'||granta;
  const holes=suv?.465:.417;
  const shape=[];
  for(let k=-62;k<=62;k++){
    const z=k*.04, tip=Math.max(0,(Math.abs(z)-2.04)/.44);
    const w=suv?.93:.944-.145*tip*tip+.017*Math.sin(z*2)**2;
    const h=niva?1.026-.036*z:suv?1.185:.972-.041*z-.089*Math.max(z/2.48,0)**3;
    const dz=Math.abs(Math.abs(z)-1.49);
    const arch=dz<holes?.36+Math.sqrt(holes**2-dz**2):suv?.27:.161;
    const side=[[w-.036,arch,z],[w,Math.max(arch,.365),z],[w+.006,Math.max(arch+.021,h-.11),z],
      [w-.018,h-.018,z],[w-.087,h+.013,z],[w*.57,h+.028,z]];
    shape.push([...side.map(([x,y,z])=>[-x,y,z]),[0,h+.039,z],...side.reverse()]);
  }
  skin(shape,paint);
  patch(shape[0],paint);patch(shape.at(-1),paint);
  block(0,suv?.48:.34,0,1.55,.32,4.62,black);
  if(niva){
    const roof=[[-2.469,1.103,.892],[-2.221,1.601,.83],[-1.84,1.647,.818],[-.524,1.659,.805],[.439,1.628,.819],[1.241,.994,.893]];
    const rows=roof.map(([z,y,w])=>[[-w,y,z],[0,y+.029,z],[w,y,z]]);
    skin(rows.slice(0,2),glass);skin(rows.slice(1,5),paint);skin(rows.slice(4),glass);
    block(0,.716,2.485,1.743,.291,.061,black);
    for(let j=0;j<5;j++)block(0,.61+j*.049,2.521,1.078,.016,.026,dark);
    for(const z of [-2.528,2.528]){
      block(0,.425,z,1.944,.159,.145,black);block(0,.458,z,1.953,.059,.152,chrome);
    }
    for(const s of [-1,1]){
      const win=roof.map(([z,y,w])=>[[s*w,y,z],[s*.932,1.036-.036*z,z]]);
      skin(win,glass);tube(win.map(a=>a[0]),.038,paint);tube(win.map(a=>a[1]),.027,black);
      for(const idx of [1,3,4])tube(win[idx],idx===4?.017:.05,paint);
      tube([win[3][1],[s*.943,.306,-.55],[s*.943,.303,1.01],[s*.943,1.00,1.021]],.009,dark);
      block(s*.948,.951,-.297,.03,.042,.203,black);
      add(new T.CylinderGeometry(.132,.132,.041,28).rotateX(Math.PI/2).translate(s*.711,.709,2.534),led);
      add(new T.TorusGeometry(.131,.011,6,32).translate(s*.711,.709,2.559),chrome);
      block(s*.706,.902,2.498,.278,.061,.061,rim);
      block(s*.81,.903,2.533,.089,.054,.018,new T.MeshBasicMaterial({color:0xff932e}));
      block(s*.766,.826,-2.492,.185,.433,.038,black);
      for(let j=0;j<3;j++)block(s*.766,.689+j*.136,-2.517,.159,.102,.019,j===1?led:red);
    }
  }else if(suv){
    block(0,1.53,-.656,1.788,.781,3.5,paint);
    block(0,1.949,-.666,1.84,.08,3.59,paint);
    block(0,1.54,1.109,1.693,.604,.034,glass);
    block(0,1.556,-2.416,1.67,.552,.037,glass);
    block(0,1.236,1.674,1.38,.135,1.18,paint);
    block(0,.80,2.502,1.16,.626,.095,black);
    for(let i=-6;i<=6;i++)block(i*.082,.80,2.556,.021,.555,.032,chrome);
    for(const [r,z,mat] of [[.45,-2.51,rubber],[.417,-2.597,chrome],[.399,-2.613,paint]])
      add(new T.CylinderGeometry(r,r,.226,40).rotateX(Math.PI/2).translate(0,1.01,z),mat);
    for(const z of [-2.48,2.49])block(0,.336,z,1.92,.236,.164,dark);
    for(const z of [-2.743,2.59]){
      add(new T.TorusGeometry(.14,.012,6,32).translate(0,z>0?.8:1.01,z),chrome);
      for(let k=0;k<3;k++)add(new T.ConeGeometry(.018,.149,5).translate(0,.067,0).rotateZ(k*2.0944).translate(0,z>0?.8:1.01,z),chrome);
    }
  }else{
    const cab=cabins[id];
    const roof=cab.map(([z,y,w])=>[[-w,y-.037,z],[-w*.76,y,z],[0,y+.016,z],[w*.76,y,z],[w,y-.037,z]]);
    skin(roof.slice(0,4),glass);skin(roof.slice(3,7),coupe?dark:paint);skin(roof.slice(6),glass);
    const grille=(pts,r,edge=chrome)=>{
      const points=pts.map(([x,y])=>[x,y,2.501]);
      patch(points,black);tube(points,r,edge,true);
    };
    if(audi){
      grille([[-.46,.765],[.46,.765],[.62,.56],[.52,.242],[-.52,.242],[-.62,.56]],.021,dark);
      for(let i=0;i<4;i++)add(new T.TorusGeometry(.049,.008,6,20).translate((i-1.5)*.083,.988,-2.53),chrome);
      for(let i=0;i<4;i++)add(new T.TorusGeometry(.056,.008,6,20).translate((i-1.5)*.096,.635,2.546),chrome);
      block(0,.904,-2.502,1.52,.042,.024,red);
      block(0,1.11,-2.36,1.52,.033,.24,dark);
    }else if(!coupe){
      grille([[-.395,.724],[.395,.724],[.679,.23],[-.679,.23]],.015,lada?dark:chrome);
      block(0,.728,2.514,1.25,.118,.038,dark);
      if(!lada){
        for(const z of [2.558,-2.54]){
          const y=z>0?.722:.926;
          for(const [w,h,dy] of [[.054,.094,0],[.114,.042,.022],[.16,.099,0]])add(new T.TorusGeometry(.5,.042,6,28).scale(w,h,.13).translate(0,y+dy,z),chrome);
        }
      }
      add(new T.TorusGeometry(.059,.008,6,24).scale(1.49,.85,1).translate(0,.721,2.546),chrome);
      if(!lada)block(0,.831,-2.5,1.41,.036,.044,chrome);
    }
    if(coupe){
      const blue=new T.MeshBasicMaterial({color:0x137cca});
      for(const z of [2.522,-2.521]){
        const y=z>0?.797:.904;
        add(new T.TorusGeometry(.047,.008,6,26).translate(0,y,z),chrome);
        for(let k=0;k<4;k++)add(new T.CircleGeometry(.045,9,k*Math.PI/2,Math.PI/2).translate(0,y,z),k%2?led:blue);
      }
    }
    if(!coupe)for(let k=0;k<8;k++)block(0,.265+k*.053,2.519,1.128-k*.052,.014,.021,dark);
    block(0,.169,2.429,1.741,.045,.229,dark);
    block(0,.225,-2.421,1.706,.154,.169,black);
    block(0,.58,-2.495,.523,.117,.028,chrome);
  }
  for(const s of [-1,1]){
    wheels(s);
    const path=points=>points.map(([x,y,z])=>[s*x,y,z]);
    const line=(pts,r,mat,closed=false)=>tube(path(pts),r,mat,closed);
    if(niva){
      for(const z of [-1.49,1.49])line(Array.from({length:15},(_,i)=>[.94,.375+.474*Math.sin(i*Math.PI/14),z+.478*Math.cos(i*Math.PI/14)]),.032,black);
    }else if(suv){
      for(const [z,d] of [[-.99,1.07],[.32,1.22],[-1.958,.706]]){
        block(.901*s,1.547,z,.035,.566,d,glass);
        for(const k of [-1,1]){
          block(.924*s,1.546+.281*k,z,.012,.018,d,chrome);
          block(.923*s,1.547,z+k*d/2,.023,.566,.035,dark);
        }
        for(const y of [.597,1.006])block(s*.959,y,z+d*.47,.071,.093,.088,paint);
        block(.952*s,1.118,z-.24,.054,.05,.211,dark);
      }
      for(const z of [-1.52,-.369,1])block(s*.939,.751,z,.022,.875,.012,dark);
      block(s*.947,.889,-.72,.063,.085,3.47,dark);
      block(s*.963,.257,0,.211,.091,2.014,chrome);
      block(s*.751,.82,2.497,.394,.541,.102,paint);
      add(new T.CylinderGeometry(.171,.171,.049,32).rotateX(Math.PI/2).translate(s*.751,.821,2.563),glass);
      add(new T.TorusGeometry(.147,.016,6,32).translate(s*.751,.821,2.591),led);
      block(s*.946,1.971,-.651,.056,.052,3.588,chrome);
      block(s*.747,.354,2.581,.356,.132,.036,black);
      block(s*.938,.999,1.617,.026,.111,.396,black);
      for(let j=0;j<3;j++)block(s*.958,.962+.038*j,1.617,.033,.008,.327,chrome);
      for(let j=0;j<2;j++)add(new T.CylinderGeometry(.069,.069,.26,20).rotateZ(Math.PI/2).translate(s*.953,.178,-.729+.155*j),chrome);
      block(s*.749,1.241,2.15,.171,.098,.179,led);
      block(s*.709,.526,-2.502,.338,.123,.075,black);
      block(s*.709,.536,-2.546,.298,.081,.029,red);
      block(s*.709,.523,-2.566,.19,.014,.011,led);
      for(const y of [.768,1.107])block(s*.869,y,-2.492,.096,.055,.067,paint);
      for(const z of [-1.49,1.49]){
        block(s*.953,.883,z,.229,.112,.924,paint);
        for(const k of [-1,1])block(s*.955,.587,z+.504*k,.204,.543,.092,paint);
      }
    }else{
      const cab=cabins[id],win=cab.map(([z,y,w])=>[[s*w,y-.037,z],[s*.887,.978-.041*z,z]]);
      skin(win,glass);
      tube(win.map(v=>v[0]),.035,paint);tube(win.map(v=>v[1]),.017,coupe||audi?black:chrome);
      tube(win[coupe?4:5],.044,dark);
      patch([win[0][0],win[2][0],win[2][1],win[0][1]],paint);
      for(const z of (coupe?[-.58,.988]:[-1.065,-.09,.988])){
        line([[.941,.934-z*.041,z],[.962,.80,z-.014],[.951,.58,z-.032],[.939,.227,z-.041]],.006,dark);
        if(z<.5)block(s*.964,.796-z*.04,z+.149,.036,.034,.17,coupe?dark:chrome);
      }
      if(lada&&!granta)for(const dir of [-1,1])line([[.96,.778,.93*dir],[.966,.558,.487*dir],[.96,.352,.93*dir]],.017,paint);
      if(coupe)line([[.957,.715,.955],[.957,.437,.954],[.951,.35,.7]],.039,dark);
      block(.942*s,.176,0,.091,.084,2.15,coupe||audi?dark:paint);
      const front=path([[.402,.755,2.509],[.795,.788,2.505],[.913,.808,2.322],[.839,.626,2.466],[.517,.611,2.507]]);
      patch(front,glass);tube(front.slice(0,3),.016,led);
      if(coupe){
        line([[.049,.749,2.511],[.344,.739,2.511],[.393,.409,2.511],[.315,.234,2.511],[.041,.25,2.511]],.021,dark,true);
        block(.197*s,.487,2.497,.326,.491,.052,black);
        for(let i=0;i<7;i++)block(.198*s,.28+i*.068,2.53,.318,.013,.02,dark);
        for(const x of [.494,.655])line([[x,.723,2.536],[x+.041,.662,2.536],[x+.115,.673,2.536]],.016,led);
      }else if(lada)line([[.813,.711,2.511],[.43,.542,2.535],[.778,.232,2.512]],.029,chrome);
      else if(audi)for(let i=0;i<5;i++)block(s*(.58+.043*i),.683+i*.009,2.53,.018,.064,.025,led);
      patch(path([[.646,.5,2.504],[.829,.449,2.492],[.807,.242,2.506],[.706,.243,2.512]]),dark);
      if(granta){
        const lamp=path([[.541,.991,-2.499],[.787,1.015,-2.486],[.911,.978,-2.272],[.778,.733,-2.499],[.593,.803,-2.498]]);
        patch(lamp,red);tube(lamp,.014,dark,true);
        block(s*.692,.901,-2.518,.222,.053,.014,led);
        block(s*.707,.68,2.525,.291,.107,.036,led);
      }else{
      const tail=path([[.361,.946,-2.496],[.737,.974,-2.496],[.951,.963,-2.16],[.931,.848,-2.195],[.728,.799,-2.497],[.384,.795,-2.497]]);
      patch(tail,dark);tube(tail.slice(0,3),.023,red);
      line([[.407,.862,-2.522],[.746,.864,-2.52],[.919,.891,-2.33]],audi?.024:.018,red);
      if(audi)for(let i=0;i<6;i++)block(s*(.409+.054*i),.899,-2.519,.022,.096,.015,red);
      }
      if(coupe){
        line([[.393,.919,-2.545],[.724,.919,-2.546],[.854,.943,-2.401]],.018,red);
        line([[.336,.816,-2.522],[.69,.832,-2.549],[.846,.892,-2.434]],.018,red);
        line([[.363,.786,-2.516],[.454,.749,-2.519],[.499,.548,-2.519],[.474,.461,-2.519],[.384,.448,-2.519],[.003,.441,-2.519]],.005,dark);
        block(s*.37,1.092,-2.388,.749,.031,.211,dark);
        block(.71*s,.38,-2.495,.202,.04,.038,red);
        if(!kit.t.exhaust)for(const x of [.513,.673])for(const [r,c] of [[.072,chrome],[.055,black]])
          add(new T.CylinderGeometry(r,r,.159,24).rotateX(Math.PI/2).translate(s*x,.234,c===chrome?-2.492:-2.499),c);
      }
      if(!coupe&&!lada&&!kit.t.exhaust)block(.643*s,.241,-2.522,audi?.312:.196,.095,.062,chrome);
      if(!coupe&&!lada&&!kit.t.exhaust)block(.643*s,.241,-2.538,audi?.279:.169,.067,.052,black);
    }
    const y=niva?1.125:suv?1.32:1.04;
    line([[.82,y,.81],[1.014,y+.04,.78]],.035,black);
    add(new T.SphereGeometry(1,13,9).scale(.134,suv?.13:.066,.102).translate(1.026*s,y+.056,.764),suv?dark:paint);
    block(s*1.03,y+.061,.682,.175,.078,.017,chrome);
  }
}
