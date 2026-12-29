import {Room,roomKey} from './room.mjs';
export class CityRoom {
  constructor(){this.room=new Room()}
  async fetch(){
    const [client,server]=Object.values(new WebSocketPair());
    server.accept();this.room.connect(server,crypto.randomUUID());
    return new Response(null,{status:101,webSocket:client});
  }
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/health')return Response.json({status:'ok'});
    const key=roomKey(url);
    if(url.pathname!=='/ws'||!key||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response('WebSocket with map and room required',{status:400});
    return env.CITY_ROOMS.get(env.CITY_ROOMS.idFromName(key)).fetch(request);
  }
};
