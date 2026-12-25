import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify,collector,capacity,topics,step} from './web/stream.mjs';
import {analyze,checkRecording,csv} from './web/analysis.mjs';
import {graph,spark,stream} from './web/charts.mjs';
import {connect} from './web/live.mjs';

const archive=JSON.parse(readFileSync(new URL('./web/recording.json',import.meta.url)));
const bins=checkRecording(archive);
function event(sec,key,record={}){
  return {time_us:sec*1e6,kind:'commit',did:'test',commit:{
    collection:'app.bsky.feed.post',operation:'create',cid:'test',rkey:key,
    record:{text:'Music MUSIC album and film',langs:['en-US'],...record}
  }};
}

test('NFKC, hashtags, links, handles and whole tokens',()=>{
  const match=classify('ＭＵＳＩＣ #Music photo photos @dog.bsky.social https://test/cat www.game.test bookseller');
  assert.deepEqual([...match.terms],['music','photo','photos']);
  assert.deepEqual(match.ids,[0,7]);
});

test('one match per post and topic, one count per term and pair',()=>{
  const feed=collector(0);
  feed.accept(event(1,'a'));
  feed.accept(event(2,'b',{reply:{},langs:['fr','en']}));
  feed.accept(event(3,'c',{langs:['eng']}));
  feed.accept(event(4,'d',{langs:undefined}));
  const [bin]=feed.snapshot(10);
  assert.equal(bin.total,4);
  assert.deepEqual(bin.replies,bin.threads);
  assert.deepEqual(bin.threads.terms,{music:1,album:1,film:1});
  assert.deepEqual(bin.threads.pairs,{'0-1':1});
  assert.equal(bin.threads.matched,1);
  assert.equal(bin.threads.topics[0],1);
});

test('malformed events, edits and wrong collections cannot advance the cursor',()=>{
  const feed=collector(10);
  for(const patch of [{operation:'update'},{operation:'delete'},{collection:'other'},{record:{text:3}},{cid:null}]){
    const e=event(50,'a');
    Object.assign(e.commit,patch);
    feed.accept(e);
  }
  for(const e of [null,{},event(9,'early'),event(Date.now(),'future')])feed.accept(e);
  assert.equal(feed.cursor,10e6);
  assert.deepEqual(feed.snapshot(),[]);
});

test('a replayed post is counted once, late events accepted for three seconds',()=>{
  const feed=collector(0);
  for(const args of [[9,'a'],[10,'a'],[11,'b'],[8,'c'],[7,'d']])feed.accept(event(...args));
  assert.deepEqual(feed.quality,{duplicates:1,discarded:1});
  assert.deepEqual(feed.snapshot(20).map(b=>b.total),[2,1]);
});

test('retention excludes the current bin and flags holes',()=>{
  const feed=collector(0);
  feed.accept(event(1,'a'));
  feed.accept(event(10,'b'));
  feed.accept(event(1810,'c'));
  const rows=feed.snapshot();
  assert.equal(rows.length,capacity);
  assert.equal(rows[0].time,10);
  assert.equal(rows[0].total,1);
  assert.deepEqual(rows.at(-1),{time:1800,missing:true});
});

test('recording is aggregate only and every count has a valid denominator',()=>{
  assert.equal(bins.length,capacity);
  assert.equal(archive.end-archive.start,1800);
  for(const b of bins){
    assert.deepEqual(Object.keys(b).sort(),['replies','threads','time','total']);
    for(const group of [b.replies,b.threads]){
      assert.deepEqual(Object.keys(group).sort(),['matched','pairs','posts','terms','topics']);
      assert.equal(group.topics.length,topics.length);
    }
  }
  for(const mutate of [b=>b.time++,b=>b.total=0,b=>b.threads.pairs['0-0']=1,b=>b.replies.terms.invalid=1]){
    const b=structuredClone(bins[0]);
    mutate(b);
    assert.throws(()=>checkRecording({...archive,bins:[b,...bins.slice(1)]}),/Invalid/);
  }
});

test('adjacent non-overlapping windows agree with independent sums',()=>{
  const report=analyze(bins,180,10,'all');
  const sum=rows=>rows.reduce((n,b)=>n+b.threads.posts+b.replies.posts,0);
  assert.equal(report.now.posts,sum(bins.slice(120)));
  assert.equal(report.before.posts,sum(bins.slice(60,120)));
  assert.equal(report.finish,archive.end);
  assert.equal(report.begin,archive.end-600);
  for(const row of report.ranking)assert.equal(row.change,row.count-report.before.topics[row.id]);
  assert.equal(analyze(bins,119,10,'threads').before,null);
});

test('missing data disables comparison and exports blanks instead of zero',()=>{
  const copy=bins.slice();
  copy[179]={missing:true,time:bins.at(-1).time};
  const report=analyze(copy,180,1,'replies');
  assert.equal(report.gaps,1);
  assert.equal(report.before,null);
  assert.ok(report.ranking.every(r=>r.change===null));
  const lines=csv(report).trimEnd().split('\r\n');
  assert.equal(lines.length,7);
  assert.deepEqual(lines.at(-1).split(',').slice(1),Array(topics.length+2).fill(''));
  const series=[...report.series, ...report.series];
  assert.equal(spark(series,report.ranking[0]).match(/M\d/g).length,2);
});

test('CSV preserves each visible interval, declared filter, and topic order',()=>{
  const report=analyze(bins,180,10,'replies');
  const [header,...rows]=csv(report).trimEnd().split('\r\n');
  assert.deepEqual(header.split(',').slice(3),topics.map(t=>t.name));
  assert.equal(rows.length,600/step);
  rows.forEach((row,i)=>{
    const [date,...values]=row.split(',');
    const {time,replies}=bins[120+i];
    assert.equal(Date.parse(date),time*1000);
    assert.deepEqual(values.map(Number),[replies.posts,replies.matched,...replies.topics]);
  });
});

test('charts render finite paths on mobile and desktop, including empty intervals',()=>{
  for(const series of [bins,bins.map(b=>({time:b.time,missing:true}))]){
    const report=analyze(series,180,5,'threads');
    for(const w of [288,918]){
      const ribbons=stream(report,1,w,340),network=graph(report,1,w,340);
      assert.equal(ribbons.match(/class="ribbon"/g).length,topics.length);
      assert.equal(network.match(/<g data-topic=/g).length,topics.length);
      assert.doesNotMatch(network+ribbons+spark(report.series,report.ranking[0]),/NaN|undefined|Infinity/);
    }
  }
});

function session(t){
  const sockets=[],reports=[];
  t.mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:2000000});
  const original=globalThis.WebSocket;
  globalThis.WebSocket=class {
    constructor(url){this.url=url;sockets.push(this)}
    close(){this.onclose?.()}
    sendPost(sec,key){this.onmessage({data:JSON.stringify(event(sec,key))})}
  };
  const stop=connect(result=>reports.push(result));
  t.after(()=>{stop();globalThis.WebSocket=original});
  return {sockets,reports,stop,tick:n=>t.mock.timers.tick(n)};
}

test('live reconnect rewinds two seconds, ignores stale sockets and deduplicates',t=>{
  const {sockets,reports,tick,stop}=session(t);
  sockets[0].sendPost(1999,'a');
  tick(1000);
  assert.equal(reports.at(-1).status,'Live');
  sockets[0].close();
  tick(1000);
  assert.equal(new URL(sockets[1].url).searchParams.get('cursor'),'1997000000');
  sockets[0].sendPost(2001,'old');
  sockets[1].sendPost(1999,'a');
  sockets[1].sendPost(2003,'b');
  tick(1000);
  assert.equal(reports.at(-1).quality.duplicates,1);
  assert.equal(reports.at(-1).bins.at(-1).total,1);
  stop();
  tick(60000);
  assert.equal(sockets.length,2);
});

test('a silent connection times out and retries are bounded',t=>{
  const {sockets,reports,tick}=session(t);
  tick(13000);
  assert.equal(reports.at(-1).status,'Reconnecting');
  for(const wait of [1000,2000,4000]){
    tick(wait);
    sockets.at(-1).close();
  }
  assert.equal(reports.at(-1).status,'Disconnected');
  tick(60000);
  assert.equal(sockets.length,4);
});

test('manual stop cancels the scheduled reconnect after invalid JSON',t=>{
  const {sockets,tick,stop}=session(t);
  sockets[0].onmessage({data:'{'});
  stop();
  tick(60000);
  assert.equal(sockets.length,1);
});

test('settling a new interval preserves the oldest complete interval for replay',()=>{
  const feed=collector(0);
  feed.accept(event(1,'first'));
  feed.accept(event(1811,'last'));
  assert.equal(feed.snapshot(1800)[0].total,1);
});

test('a connected stream stuck 15 seconds behind does not stay live',t=>{
  const {sockets,reports,tick}=session(t);
  sockets[0].sendPost(1999,'first');
  tick(1000);
  assert.equal(reports.at(-1).status,'Live');
  for(let i=1;i<=34&&sockets.length===1;i++){
    sockets[0].sendPost(1985+i,String(i));
    tick(1000);
  }
  assert.equal(reports.at(-1).status,'Reconnecting');
});

test('overlap uses the selected topic total and preserves shared counts in either direction',async()=>{
  const {strongest}=await import('./web/analysis.mjs');
  const report=analyze(bins,180,5,'all');
  const p=strongest(report,2);
  assert.equal(p.peer,1);
  assert.equal(p.shared,15);
  assert.equal(p.overlap,15/report.now.topics[2]);
  assert.equal(strongest({...report,links:[]},1),null);
});
