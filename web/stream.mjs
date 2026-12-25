export const step=10;
export const capacity=180;
export const graceSeconds=3;
export const topics=[
  ['Music','#948aff','music song songs album albums playlist guitar concert band concerts vinyl singer lyrics'],
  ['Film & TV','#6edfff','movie movies film films cinema screening episode episodes netflix series television tv trailer'],
  ['Games','#ff83c2','gaming game games gamer gameplay steam nintendo xbox playstation videogames minecraft pokemon rpg'],
  ['Sport','#ff8c62','football soccer basketball baseball hockey nfl nba mlb nhl league match playoffs teams'],
  ['Food','#ffd078','food dinner breakfast cooking lunch cook recipe baking pizza chocolate cheese restaurant coffee tea'],
  ['Animals','#d0ec79','cat cats kitten kittens dog dogs puppy puppies pets pet birds bird wildlife animals'],
  ['Nature','#57eeaf','nature trees forest garden flowers sky outdoors snow sunset sunrise mountains weather winter ocean beach'],
  ['Art & photos','#61e2db','art artists artist drawing draw sketch illustration paintings painting photo photos photography artwork portrait'],
  ['Books','#699cff','book books reading read novel novels library author fiction poetry poem writing writer'],
  ['Technology','#d39eff','technology software computer coding code github linux programming tech developer apple android iphone laptop ai']
].map(([name,color,words])=>({name,color,words:words.split(' ')}));
const lookup=new Map(topics.flatMap(({words},i)=>words.map(term=>[term,i])));
export const socketURL=us=>'wss://jetstream2.us-east.bsky.network/subscribe?wantedCollections=app.bsky.feed.post&cursor='+us;
export const binStart=sec=>Math.floor(sec/step)*step;

export function classify(text){
  const clean=text.normalize('NFKC').toLowerCase().replace(/(?:https?:\/\/|www\.|@)\S+/gu,' ');
  const terms=new Set(),ids=new Set();
  for(const token of clean.match(/[\p{L}\p{N}_]+/gu)??[]){
    if(!lookup.has(token))continue;
    terms.add(token);ids.add(lookup.get(token));
  }
  return {terms,ids:[...ids].sort((a,b)=>a-b)};
}

export function counts(){
  return {posts:0,matched:0,topics:topics.map(()=>0),pairs:{},terms:{}};
}
const increment=(obj,key)=>obj[key]=(obj[key]??0)+1;
function record(group,text){
  const {terms,ids}=classify(text);
  group.posts++;
  if(ids.length)group.matched++;
  for(const term of terms)increment(group.terms,term);
  ids.forEach((id,i)=>{
    group.topics[id]++;
    for(let j=0;j<i;j++)increment(group.pairs,ids[j]+'-'+id);
  });
}

export function collector(start){
  let cursor=start*1e6,duplicates=0,discarded=0;
  const bins=new Map(),recent=new Map();
  let oldest=start;
  function accept(event){
    const us=event?.time_us,c=event?.commit;
    if(!Number.isSafeInteger(us)||us> (Date.now()+30000)*1000||us<start*1e6||
        event.kind!=='commit'||c?.collection!=='app.bsky.feed.post')return;
    if(c.operation!=='create'||typeof c.record?.text!=='string'||typeof c.cid!=='string'||
       typeof event.did!=='string'||typeof c.rkey!=='string')return;
    const time=binStart(us/1e6);
    if(us<cursor-graceSeconds*1e6){discarded++;return}
    if(us>cursor){
      cursor=us;
      const cutoff=binStart(us/1e6-graceSeconds)-capacity*step;
      if(oldest<cutoff){
        for(const t of bins.keys())if(t<cutoff)bins.delete(t);
        oldest=cutoff;
      }
      for(const t of recent.keys())if(t<Math.floor(us/1e6)-graceSeconds)recent.delete(t);
    }
    const second=Math.floor(us/1e6);
    if(!recent.has(second))recent.set(second,new Set());
    const seen=recent.get(second);
    const key=event.did+'|'+c.rkey;
    for(const bucket of recent.values())if(bucket.has(key)){duplicates++;return}
    if(seen.size>=10000){discarded++;return}
    seen.add(key);
    if(!bins.has(time))bins.set(time,{time,total:0,threads:counts(),replies:counts()});
    const bin=bins.get(time);
    bin.total++;
    const {langs,text,reply}=c.record;
    if(Array.isArray(langs)&&langs.some(l=>typeof l==='string'&&/^en($|-)/i.test(l)))
      record(reply?bin.replies:bin.threads,text);
  }
  return {accept,get cursor(){return cursor},get quality(){return {duplicates,discarded}},
    snapshot(end=binStart(cursor/1e6)){
      const result=[];
      for(let t=Math.max(start,end-capacity*step);t<end;t+=step)result.push(bins.get(t)??{time:t,missing:true});
      return result;
    }
  };
}
