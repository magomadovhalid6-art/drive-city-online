export function roomKey(url){
  const city=url.searchParams.get('map'),room=url.searchParams.get('room')||'public';
  if(!['moscow','grozny','dubai'].includes(city)||!/^[a-zA-Z0-9_-]{1,20}$/.test(room))return null;
  return city+'/'+room;
}
export class Room {
  players=new Map();
  connect(ws,id){
    if(this.players.size>=12){ws.close(1008,'full');return}
    const slot=Array.from({length:12},(_,i)=>i).find(i=>![...this.players.values()].some(p=>p.slot===i));
    const player={id,slot,state:null,last:-Infinity};this.players.set(ws,player);
    ws.send(JSON.stringify({type:'welcome',id,slot}));
    this.snapshot(ws);
    const remove=()=>{
      if(!this.players.delete(ws))return;
      this.snapshot();
    };
    ws.addEventListener('close',remove);ws.addEventListener('error',remove);
    ws.addEventListener('message',e=>{
      if(!this.players.has(ws)||typeof e.data!=='string'||e.data.length>900||Date.now()-player.last<55)return;
      player.last=Date.now();
      let s;try{s=JSON.parse(e.data)}catch{return}
      if(s?.type!=='state'||![s.x,s.z,s.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<2000))return;
      player.state={id,x:s.x,z:s.z,yaw:s.yaw,name:String(s.name||'Driver').slice(0,18),driver:String(s.driver||'').slice(0,8),
        car:String(s.car||'').slice(0,18),paint:Number.isInteger(s.paint)?s.paint:null,vinyl:s.vinyl|0,ink:s.ink|0};
      this.snapshot(null,ws);
    });
  }
  snapshot(only,except){
    const packet=JSON.stringify({type:'world',players:[...this.players.values()].map(p=>p.state).filter(Boolean)});
    for(const ws of this.players.keys()){
      if(ws===except||only&&ws!==only||ws.bufferedAmount>32768)continue;
      try{ws.send(packet)}catch{this.players.delete(ws)}
    }
  }
}
