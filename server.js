const http=require('node:http');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {WebSocketServer}=require('ws');

async function serve(port=process.env.PORT||3000){
  const {Room,roomKey}=await import('./server/room.mjs');
  const rooms=new Map();
  const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp',
    '.glb':'model/gltf-binary','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
  const server=http.createServer((req,res)=>{
    const file=req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0];
    if(file==='/health'){
      res.writeHead(200,{'Content-Type':'application/json'});
      return res.end(JSON.stringify({ok:true,rooms:rooms.size}));
    }
    const allowed=/^\/(?:index\.html|style\.css|game\.js|priora-(?:city|v3)\.glb|(?:city|vendor)\/[a-zA-Z0-9_/.\-]+)$/.test(file);
    const type=types[path.extname(file)];
    if(!allowed||!type||file.includes('..')){res.writeHead(404);res.end();return}
    const stream=fs.createReadStream(path.join(__dirname,file));
    stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()});
    res.setHeader('Content-Type',type);stream.pipe(res);
  });
  const wss=new WebSocketServer({noServer:true,maxPayload:1024});
  server.on('upgrade',(req,socket,head)=>{
    let url;try{url=new URL(req.url,'http://localhost')}catch{return socket.destroy()}
    const key=roomKey(url);
    if(url.pathname!=='/ws'||!key)return socket.destroy();
    wss.handleUpgrade(req,socket,head,ws=>{
      if(!rooms.has(key))rooms.set(key,new Room());
      const room=rooms.get(key);
      room.connect(ws,randomUUID());
      ws.on('close',()=>{if(!room.players.size)rooms.delete(key)});
      ws.isAlive=true;ws.on('pong',()=>ws.isAlive=true);
    });
  });
  const timer=setInterval(()=>{
    for(const client of wss.clients){
      if(!client.isAlive)client.terminate();else{client.isAlive=false;client.ping()}
    }
  },30000);
  timer.unref();server.on('close',()=>clearInterval(timer));
  server.listen(port,'0.0.0.0',()=>console.log('Drive City 1.9 · http://localhost:'+server.address().port));
  return server;
}
module.exports=serve;
if(require.main===module)serve();
