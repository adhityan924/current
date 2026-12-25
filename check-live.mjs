import {connect} from './web/live.mjs';
const timer=setTimeout(()=>{stop();process.exitCode=1},45000);
const stop=connect(({status,bins,lag,quality})=>{
  console.log(status);
  if(!bins)return;
  const posts=bins.reduce((n,b)=>n+(b.total??0),0);
  console.log({intervals:bins.length,posts,lagMs:Math.round(lag),...quality});
  if(!posts||bins.length<120||bins.some(b=>b.missing))process.exitCode=1;
  clearTimeout(timer);stop();
});
