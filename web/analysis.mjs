import {step,topics,counts,capacity} from './stream.mjs?v=4';
export const time=seconds=>new Date(seconds*1000).toISOString().slice(11,19);

export function checkRecording(r){
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const valid=g=>g&&integer(g.posts)&&integer(g.matched)&&g.matched<=g.posts&&
    g.pairs&&g.terms&&Array.isArray(g.topics)&&g.topics.reduce((a,b)=>a+b,0)>=g.matched&&
    g.topics?.length===topics.length&&g.topics.every(n=>integer(n)&&n<=g.matched)&&
    Object.entries(g.pairs).every(([key,n])=>/^[0-9]-[0-9]$/.test(key)&&key[0]<key[2]&&integer(n)&&n<=Math.min(g.topics[key[0]],g.topics[key[2]]))&&
    Object.entries(g.terms).every(([key,n])=>integer(n)&&topics.some((t,i)=>t.words.includes(key)&&n<=g.topics[i]));
  if(!integer(r.start)||r.start%step||r.end!==r.start+capacity*step||r.step!==step||
     r.topics?.join()!==topics.map(t=>t.name).join()||r.bins?.length!==capacity||
     !r.bins.every((b,i)=>b.time===r.start+i*step&&integer(b.total)&&valid(b.threads)&&valid(b.replies)&&
       b.total>=b.threads.posts+b.replies.posts))throw Error('Invalid recording');
  return r.bins;
}

function combine(groups){
  const result=counts();
  for(const g of groups){
    result.posts+=g.posts;
    result.matched+=g.matched;
    g.topics.forEach((n,i)=>result.topics[i]+=n);
    for(const k of ['terms','pairs'])for(const [id,n] of Object.entries(g[k]))result[k][id]=(result[k][id]??0)+n;
  }
  return result;
}

export function analyze(bins,end,minutes,filter){
  const size=minutes*60/step;
  const rows=bins.slice(Math.max(0,end-size*2),end).map(b=>b.missing?null:{
    time:b.time,...(filter==='all'?combine([b.threads,b.replies]):b[filter])
  });
  const series=rows.slice(-size);
  const gaps=series.filter(b=>!b).length;
  const now=combine(series.filter(Boolean));
  const before=rows.length===size*2&&rows.every(Boolean)?combine(rows.slice(0,size)):null;
  const ranking=topics.map((topic,id)=>({
    ...topic,id,count:now.topics[id],change:before?now.topics[id]-before.topics[id]:null,
    terms:topic.words.map(word=>[word,now.terms[word]??0]).sort((a,b)=>b[1]-a[1])
  }));
  const links=Object.entries(now.pairs).map(([pair,count])=>{
    const [a,b]=pair.split('-').map(Number);
    return {a,b,count};
  }).sort((a,b)=>b.count-a.count);
  const finish=bins[end-1].time+step;
  return {series,now,before,ranking,links,gaps,finish,begin:finish-series.length*step};
}

export function csv(report){
  const names=topics.map(t=>t.name);
  const header=['time_utc','posts','matched',...names].join(',');
  return [header,...report.series.map((row,i)=>[
    new Date(1000*(report.begin+i*step)).toISOString(),...(row?[row.posts,row.matched,...row.topics]:Array(names.length+2).fill(''))
  ].join(','))].join('\r\n')+'\r\n';
}

export function strongest(report,id){
  const link=report.links.find(l=>l.a===id||l.b===id);
  const n=report.ranking[id].count;
  if(!link||!n)return null;
  return {peer:link.a===id?link.b:link.a,shared:link.count,overlap:link.count/n};
}
