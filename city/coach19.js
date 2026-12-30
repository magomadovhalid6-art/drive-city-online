import * as T from '../vendor/three.js';
import {catalog} from './profile.js?v=1.9';

// Координаты в метрах. Крылья, панели и проёмы сходятся в общих сечениях.
export function coach19(id,root,k){
  const {t,add,block,paint,black,dark,chrome,glass,led,lampsRed:red,wheels}=k;
  const c=catalog[id],{i,v,roof,back,front,wheelbase}=c.frame;
  const boxy=[4,10,13,15].includes(i),tall=roof>1.65,low=roof<1.36,pickup=i===10;
  const classic=i===15,sport=i===19,wide=c.width/2,L=c.length/2,axle=L*wheelbase;
  const backZ=back*c.length,frontZ=front*c.length;
  const frontGlass=Math.min(axle-.30,frontZ+(boxy?.36:low?.89:.75));
  const aft=Math.max(-L+.12,backZ-(boxy?.37:low?.86:.69));
  const belt=classic?.915:tall?1.12:low?.849:.973;
  const edge=wide*(boxy?.91:.824),outer=wide*.962,R=tall?.401:low?.338:.346;
  const fender=R+.038,floor=tall?.255:low?.115:.157;
  const glassTop=roof-.063,sill=wide-.046;
  const roofPaint=t.roofCarbon||v===5?dark:paint;
  const panels=root.userData.panels={};
  function pivot(name,x,y,z,parent=root){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);panels[name]=g;
    g.userData.origin=new T.Vector3(x,y,z).add(parent.userData.origin||new T.Vector3());
    return g;
  }
  function put(g,m,parent=root){
    const a=parent.userData.origin;
    if(a)g.translate(-a.x,-a.y,-a.z);
    add(g,m,parent);
  }
  function slab(x,y,z,w,h,d,m,parent=root,rot=0){
    put(new T.BoxGeometry(w,h,d).rotateX(rot).translate(x,y,z),m,parent);
  }
  function skin(rows,m,parent=root){
    const pos=[],idx=[],n=rows[0].length;
    rows.forEach((row,j)=>row.forEach((a,b)=>{
      pos.push(...a);
      const h=j*n+b;
      if(j&&b)idx.push(h-n-1,h-n,h,h-n-1,h,h-1);
    }));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();put(g,m,parent);
  }
  function line(points,r,m,parent=root,loop=false){
    const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)),loop,'catmullrom',.23);
    put(new T.TubeGeometry(path,points.length*3,r,6,loop),m,parent);
  }
  const along=(a,b,n,fn)=>Array.from({length:n+1},(_,j)=>fn(a+(b-a)*j/n,j/n));
  const zWidth=z=>wide-(boxy?.048:sport?.178:.138)*Math.pow(Math.max(0,(Math.abs(z)/L-.79)/.21),2)
    +Math.exp(-((Math.abs(z)-axle)**2)/.085)*(.018+.002*v);
  const height=z=>belt-(boxy?.018:.059)*z/L-(z>0?(low?.159:boxy?.024:.1):.017)*Math.pow(z/L,4);
  const noseCurve=z=>Math.pow(Math.max(0,(Math.abs(z)/L-.78)/.22),2);
  const sculpt=(x,y,z)=>[x,y+(sport?.098:boxy?0:.027)*Math.pow(Math.abs(x)/wide,2)*noseCurve(z),z];
  const arc=z=>Math.abs(Math.abs(z)-axle);
  const base=z=>arc(z)<fender?R+Math.sqrt(fender**2-arc(z)**2):floor;
  const cut=(z)=>zWidth(z)*.70;
  const top=z=>height(z)+.031;
  const bonnet=pivot('bonnet',0,top(frontGlass),frontGlass),boot=pivot('boot',0,top(aft),aft);
  function lid(z){
    const y=top(z),w=cut(z)-.004;
    return [[-w,y,z],[-.93*w,y+.004,z],[-.87*w,y+.014,z],[0,y+.024,z],[.87*w,y+.014,z],[.93*w,y+.004,z],[w,y,z]].map(p=>sculpt(...p));
  }
  skin(along(frontGlass,L,22,lid),paint,bonnet);
  if(!pickup)skin(along(aft,-L,12,lid),paint,boot);
  else{
    slab(0,.79,(aft-L)/2,wide*1.36,.08,L+aft,dark);
    slab(0,belt-.14,-L,.92,.35,.035,paint,boot);
  }
  // Несущая рама, моторный щит, два ряда сидений и впуск.
  slab(0,floor+.069,0,wide*1.44,.151,c.length-.21,black);
  slab(0,.44,frontGlass-.092,wide*1.62,.592,.19,dark);
  slab(0,.505,(frontGlass+L)/2,wide*1.24,.23,L-frontGlass,black);
  const blockZ=(frontGlass+L)/2;
  slab(0,belt-.208,blockZ,.579,.174,.67,dark);
  slab(0,belt-.112,blockZ,.24,.036,.65,chrome);
  for(let j=0;j<(t.engine===3?6:t.engine===2?4:3);j++)for(const s of [-1,1]){
    const z=blockZ-.26+.101*j;
    line([[.1*s,belt-.113,z],[s*.28,belt-.136,z],[s*.325,belt-.22,z],[s*.36,belt-.27,z]],.035,chrome);
  }
  slab(0,.57,(-L+aft)/2,wide*1.37,.105,L+aft,dark);
  for(const z of [frontGlass-.844,backZ+.122]){
    if(z<backZ||z>frontGlass||z===backZ+.122&&frontGlass-backZ<1.55)continue;
    for(const s of [-1,1]){
      const x=.41*s;
      slab(x,.431,z,.461,.165,.49,black);
      slab(x,.726,z-.18,.455,.66,.136,dark,root,.145);
      slab(x,1.083,z-.226,.282,.182,.118,black);
    }
  }
  slab(0,belt-.175,frontGlass-.113,wide*1.67,.269,.306,dark);
  put(new T.TorusGeometry(.164,.019,6,24).rotateX(.32).translate(.38,belt-.045,frontGlass-.35),black);
  // Крыша и выпуклые лобовое и заднее стёкла.
  const bow=(z,y,w,sag)=>along(-1,1,12,a=>[a*w,y+sag*(1-a*a),z]);
  skin(along(backZ,frontZ,16,(z,u)=>bow(z,glassTop+.025*Math.sin(Math.PI*u),edge,.044)),roofPaint);
  for(const front of [true,false]){
    const from=front?frontGlass:aft,to=front?frontZ:backZ;
    const points=along(from,to,10,(z,u)=>bow(z,height(from)+(glassTop-height(from))*u+.026*Math.sin(Math.PI*u),sill+(edge-sill)*u,.054));
    skin(points,glass);
    line(points[0],.014,black);
    for(const j of [0,12])line(points.map(r=>r[j]),front?.031:.055,paint);
  }
  const divider=Math.max(backZ+.06,Math.min(frontZ-.14,-.27));
  for(const s of [-1,1]){
    const fw=axle-fender-.025,rw=-fw;
    const single=low||i===2||pickup;
    const sections=[[ -L,rw,null],[rw,single?fw:divider,single?'F':'R'],...(single?[]:[[divider,fw,'F']]),[fw,L,null]];
    const suffix=s===1?'L':'R';
    for(const [a,b,door] of sections){
      const target=door?pivot('door'+suffix+door,s*outer,0,b):root;
      const rows=along(a+.003,b-.003,door?12:65,z=>{
        const w=zWidth(z),h=height(z),h0=base(z);
        const points=[[w-.06,h0],[w-.018,h0+.015],[w-.011,Math.max(h0+.017,h*.46)],[w-.017,Math.max(h0+.019,h*.712)],
          [w,Math.max(h0+.023,h-.12)],[w+.002,h-.084],[w-.015,h-.026],[w-.043,h],[cut(z),top(z)]];
        return points.map(([x,y])=>sculpt(x*s,y,z));
      });
      skin(rows,paint,target);
      line(rows.map(r=>r[5]),.004,chrome,target);
      if(!door)continue;
      line(rows[0].slice(0,8),.0055,black,target);
      line(rows.at(-1).slice(0,8),.005,black,target);
      const handle=a+.159;
      slab(s*(wide+.004),height(handle)-.16,handle,.038,.03,.164,classic?chrome:dark,target);
      const g1=door==='F'?(single?Math.max(backZ,a):divider):backZ,g2=door==='F'?frontZ:divider;
      const z1=single?Math.max(a,aft):door==='R'?aft:divider,z2=door==='F'?frontGlass:divider;
      const sideRows=along(0,1,14,u=>{
        const z=z1+(z2-z1)*u;
        const upperZ=g1+(g2-g1)*u;
        return [[s*sill,height(z),z],[s*edge,glassTop,upperZ]];

      });
      if(single&&aft<a){
        skin([[[s*sill,height(aft),aft],[s*edge,glassTop,backZ]],sideRows[0]],paint);
      }
      const pane=pivot('glass'+suffix+door,0,0,0,target);
      const m=glass.clone();
      m.transparent=true;m.opacity=t.tints[(s>0?0:1)+(door==='F'?0:2)]??(t.glass==='dark'?.97:.72);
      m.depthWrite=false;
      skin(sideRows,m,pane);
      line(sideRows.map(r=>r[0]),.016,classic||i===16?chrome:dark,target);
      line(sideRows.map(r=>r[1]),.023,paint,target);
      line(sideRows[0],.035,door==='R'?paint:black,target);
      line(sideRows.at(-1),.024,dark,target);
      if(door==='F'){
        const mirror=pivot('mirror'+suffix,s*(outer-wide+.04),height(b)+.068,-.19,target);
        const {x,y,z}=mirror.userData.origin;
        slab(x+s*.045,y,z,.191,.04,.05,dark,mirror);
        put(new T.SphereGeometry(1,16,10).scale(.142,.073,.102).translate(x+s*.16,y+.036,z),paint,mirror);
        slab(x+s*.16,y+.037,z-.082,.187,.076,.008,chrome,mirror);
        slab(x+s*.16,y+.043,z+.091,.132,.011,.006,led,mirror);
      }
    }
    slab(s*(wide-.061),floor+.031,0,.148,.085,2*fw,v>2?dark:paint);
    for(const z of [-axle,axle]){
      const path=along(0,Math.PI,28,a=>[s*(zWidth(z+Math.cos(a)*fender)+.002),R+Math.sin(a)*fender,z+Math.cos(a)*fender]);
      line(path,tall?.035:.013,tall?dark:paint);
    }
    wheels(s,{axle,radius:R,x:wide-.122});
  }
  // Торцы и оптика. Профили меняются у седанов, купе и внедорожников.
  for(const dir of [-1,1]){
    const z=dir*L,w=zWidth(z),y=height(z);
    const edgeZ=(x)=>z+dir*.025*(1-x*x);
    skin(along(-1,1,24,x=>[[x*(w-.036),floor,edgeZ(x)],[x*w,.385,edgeZ(x)],
      [x*w,y-.096,edgeZ(x)],[x*(w-.042),y,edgeZ(x)],[x*cut(z),top(z)+.021*(1-x*x),z]]),paint);
    if(t.bumper){
      const shape=along(-1,1,28,q=>{
        const x=q*w,wrap=Math.max(0,(Math.abs(q)-.84)/.16);
        const j=z+dir*(.06-.039*q*q-.09*wrap*wrap);
        return [[x,floor,j],[x,floor+.06,j],[x,floor+.082,j-dir*.024]];
      });
      skin(shape,classic?chrome:dark);
      if(!classic)line(shape.map(r=>r[2]),.009,chrome);
      for(const s of [-1,1]){
        line([[s*.15,top(z)+.017,z],[s*.50,height(z)+.043,z*.924],[s*.57,height(z*.7)+.043,z*.7]],.006,paint);
      }
    }
  }
  const nose=L+.032,tail=-L-.036,fy=height(L)-.141,ry=height(-L)-.143;
  const twin=i===17,wing=i===16,round=classic||i===13||i===4;
  const grille=wing?.53:classic?.399:twin?.423:low?.404:.43+.034*(i%3);
  const face=wing?.422:boxy?.242:twin?.192:.169;
  const gy=fy-.046;
  if(!sport){
    for(const s of twin?[-1,1]:[0]){
      const x=s*grille*.52,w=twin?grille*.462:grille,h=face/2;
      const outline=[[x-w,gy+h*.84],[x-w*.77,gy+h],[x,gy+h*1.04],[x+w*.74,gy+h],[x+w,gy+h*.8],[x+w*.84,gy-h*.69],[x,gy-h*(wing?1.38:1)],[x-w*.84,gy-h*.69]];
      const ring=outline.map(([x,y])=>[x,y,nose+.009]);
      skin([...ring,ring[0]].map(p=>[[x,gy,nose],p]),black);
      line(ring,.015,v>3?dark:chrome,root,true);
      if(twin||wing)for(let j=-5;j<=5;j++)slab(x+j*w/6,gy,nose+.01,.011,face*.84,.01,dark);
      else for(let j=-2;j<=2;j++)slab(x,gy+h*j*.32,nose+.01,w*1.72,.012,.014,classic?chrome:dark);
    }
  }
  if(t.bumper&&!classic){
    const intW=low?.367:.434;
    skin(along(-1,1,24,q=>[[q*intW,.214,nose],[q*intW*.873,.416-.038*q*q,nose+.007]]),black);
    for(let n=0;n<5;n++)slab(0,.236+n*.033,nose+.017,(1.93-.057*n)*intW,.009,.012,dark);
    if(!low&&!wing)slab(0,.467,nose+.036,.476,.106,.019,chrome);
  }
  if(classic){
    slab(0,.417,nose+.017,1.56,.092,.116,chrome);
    slab(0,.407,nose+.081,1.574,.046,.017,black);
    slab(0,.312,nose+.032,.48,.108,.013,chrome);
    for(const s of [-1,1])slab(s*.52,.419,nose+.071,.059,.148,.096,black);
  }
  if(i===20)slab(0,roof+.052,0,.403,.105,.177,led);
  const w=zWidth(L);
  for(const s of [-1,1]){
    if(sport){
      const z=L-.264;
      put(new T.SphereGeometry(1,20,12).scale(.146,.093,.239).rotateX(.257).translate(.625*s,height(z)+.058,z),glass);
      put(new T.TorusGeometry(.107,.012,6,28).scale(1,1.4,1).rotateX(1.84).translate(.625*s,height(z)+.128,z),led);
      for(const a of [-1,1])for(const b of [-1,1])put(new T.SphereGeometry(.023,10,6).translate(.624*s+a*.053,height(z)+.144-b*.024,z+b*.075),led);
      line([[s*.87,.669,-.341],[s*.91,.441,-.589],[s*.918,.551,-.784],[s*.901,.719,-.769]],.036,black,root,true);
    }else if(round){
      if(classic){
        slab(.556*s,fy,nose,.307,.205,.048,chrome);slab(.556*s,fy,nose+.026,.278,.176,.025,led);
        slab(.706*s,fy,nose+.039,.065,.187,.026,new T.MeshBasicMaterial({color:0xfd7f15}));
      }else{
        put(new T.CylinderGeometry(.139,.139,.043,28).rotateX(1.571).translate(.663*s,fy,nose),dark);
        put(new T.TorusGeometry(.113,.018,8,32).translate(.663*s,fy,nose+.024),led);
      }
    }else{
      const head=[[grille+.026,fy+.072,nose],[w-.042,fy+.097,nose],[wide-.005,fy+.147,L-.231],[w-.052,fy-.05,nose],[grille+.047,fy-.074,nose]].map(([x,y,z])=>[s*x,y,z]);
      skin([...head,head[0]].map(pt=>[[s*(w+grille)*.5,fy,nose+.013],pt]),glass);
      if(wing)for(const y of [fy-.034,fy+.048])line([[s*.54,y,nose+.023],[s*(w-.02),y+.025,nose+.014],[s*wide,y+.121,L-.241]],.016,led);
      else if(twin)for(const x of [.518,.669])line([[s*(x-.066),fy,nose+.017],[s*(x-.038),fy-.038,nose+.019],[s*(x+.04),fy-.038,nose+.017],[s*(x+.05),fy,nose+.019]],.014,led);
      else line(head.slice(0,3),v%2?.02:.014,led);
    }
    const tx=wide*.693;
    if(t.bumper&&!classic){
      skin([[[s*(tx-.138),.218,nose],[s*(tx-.169),.445,nose]],[[s*(tx+.112),.212,nose-.015],[s*(tx+.099),.391,nose-.014]]],black);
      line([[s*(tx-.129),.214,nose+.011],[s*(tx+.1),.213,nose],[s*(tx+.16),.31,nose-.029],[s*(wide-.015),.439,L-.282]],.019,dark);
      for(let j=0;j<3;j++)slab(s*tx,.283+j*.045,nose+.019,.229,.011,.013,dark);
    }
    if(!classic&&!round&&!sport){
      for(let j=0;j<2;j++){
        const x=(grille+.06+.105*j)*s;
        put(new T.CylinderGeometry(.043,.043,.021,20).rotateX(1.571).translate(x,fy+.01,nose+.02),dark);
        put(new T.TorusGeometry(.039,.006,6,18).translate(x,fy+.01,nose+.032),chrome);
      }
    }
    const band=i%3===0&&!classic;
    slab(tx*s,ry,tail,.36,.158,.036,black);
    for(let j=0;j<(wing||twin||classic?2:1);j++){
      const y=ry+j*.061;
      const path=[[s*(band?0:tx-.16),y-.015,tail-.026],[s*(tx+.074),y,tail-.025],[s*(wide-.124),y+.047,tail],[s*wide,y+.078,-L+.266]];
      if(classic)slab(s*tx,y,tail-.024,.325,.059,.014,j?red:led);
      else line(path,j?.015:.027,red);
    }
    if(!t.exhaust){
      for(const [r,m] of [[.057,chrome],[.044,black]])put(new T.CylinderGeometry(r,r,.189,24).rotateX(1.571).translate(s*.591,.227,m===chrome?-L:-L-.005),m);
    }
  }
  if((i===14||v>=4)&&!t.spoiler)slab(0,top(-L)+.043,-L,wide*1.65,.046,.138,dark);
}
