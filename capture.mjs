import {writeFile,rename} from 'node:fs/promises';
import {collector,socketURL,binStart,capacity,step,topics,graceSeconds} from './web/stream.mjs';
const end=binStart(Date.now()/1000)-step;
const start=end-capacity*step;
const feed=collector(start);
const socket=new WebSocket(socketURL(start*1e6));
const timeout=setTimeout(()=>socket.close(),90000);
let complete=false;
socket.onmessage=({data})=>{
  if(complete)return;
  feed.accept(JSON.parse(data));
  if(feed.cursor>=(end+graceSeconds)*1e6){complete=true;socket.close()}
};
socket.onerror=e=>console.error(e.message);
socket.onclose=async()=>{
  clearTimeout(timeout);
  const bins=feed.snapshot(end);
  if(!complete||bins.some(b=>b.missing)||feed.quality.discarded)throw Error('Incomplete recording. Prior capture unchanged.');
  const archive={source:'Bluesky Jetstream',start,end,step,topics:topics.map(t=>t.name),bins};
  await writeFile('web/recording.tmp',JSON.stringify(archive));
  await rename('web/recording.tmp','web/recording.json');
  console.log({start,end,...feed.quality,posts:bins.reduce((s,b)=>s+b.total,0)});
};
