import {binStart,collector,socketURL,step,graceSeconds} from './stream.mjs?v=4';

export function connect(report){
  const start=binStart(Date.now()/1000)-20*60-step;
  const feed=collector(start);
  let socket,retries=0,stopped=false,watchdog,reconnect,updated=0;
  function open(){
    const opened=Date.now();
    let last=opened,live=false;
    let ws;
    try{ws=socket=new WebSocket(socketURL(Math.max(start*1e6,feed.cursor-2e6)))}
    catch{queueMicrotask(()=>{if(!stopped)report({status:'Disconnected'})});return}
    report({status:retries?'Reconnecting':'Catching up'});
    ws.onmessage=e=>{
      if(stopped||ws!==socket)return;
      try{feed.accept(JSON.parse(e.data))}catch{ws.close();return}
      last=Date.now();
    };
    watchdog=setInterval(()=>{
      const lag=Date.now()-feed.cursor/1000;
      if(Date.now()-last>12000||lag>10000&&(live||Date.now()-opened>30000)){
        fail();return;
      }
      if(lag>10000||feed.cursor<updated+1e6)return;
      updated=feed.cursor;
      live=true;
      retries=0;
      const end=binStart(feed.cursor/1e6-graceSeconds);
      report({status:'Live',bins:feed.snapshot(end),lag,quality:feed.quality});
    },1000);
    function fail(){
      if(stopped||socket!==ws)return;
      clearInterval(watchdog);
      socket=null;
      ws.close();
      if(retries===3){report({status:'Disconnected'});return}
      report({status:'Reconnecting'});
      reconnect=setTimeout(open,1000*2**retries++);
    }
    ws.onclose=fail;
  }
  open();
  return ()=>{
    stopped=true;
    clearInterval(watchdog);
    clearTimeout(reconnect);
    socket?.close();
  };
}
