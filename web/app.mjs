import {checkRecording,analyze,strongest,csv,time} from './analysis.mjs?v=4';
import {step,topics} from './stream.mjs?v=4';
import {connect} from './live.mjs?v=4';
import {graph,stream,spark} from './charts.mjs?v=23';

const $=id=>document.getElementById(id);
const number=n=>n.toLocaleString('en-US');
const dot=color=>`<i class="dot" style="background:${color}"></i>`;
const change=n=>n===null?'N/A':(n>0?'+':'')+number(n);
const tone=n=>n>0?'up':n<0?'down':'';
let saved,bins,end,report,selected=1,minutes=5,mode='graph',timer,stop;
let live=false,following=true,sortBy='count';
const rows=topics.map(()=>{
  const button=document.createElement('button');
  button.className='rank';
  $('ranks').append(button);
  return button;
});

function plot(){
  const box=$('plot');
  if(!report||!box.clientWidth)return;
  if(!report.now.matched){
    box.innerHTML='<p>No topic matches in this interval. Try a longer window.</p>';return;
  }
  const w=box.clientWidth,h=box.clientHeight;
  const draw=mode==='stream'?stream:graph;
  box.innerHTML=`<svg role="img" aria-label="Topic ${mode}. Exact totals are in the topic ranking." viewBox="0 0 ${w} ${h}">${draw(report,selected,w,h)}</svg>`;
}
new ResizeObserver(plot).observe($('plot'));

function render(){
  report=analyze(bins,end,minutes,$('type').value);
  const {now,series,links,before,ranking,begin,finish,gaps}=report;
  if(mode==='graph')for(const row of ranking)row.color=row.id===selected?'#71e3ff':'#9badc4';
  const current=ranking[selected],key=before?sortBy:'count';
  $('sort').value=key;
  const sorted=[...ranking].sort((a,b)=>b[key]-a[key]||b.count-a.count);
  const date=t=>new Date(t*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  const nextDay=date(begin)===date(finish)?'':date(finish)+' · ';
  $('stamp').textContent=date(begin)+' · '+time(begin)+' – '+nextDay+time(finish)+' UTC';
  $('position').max=bins.length;
  $('position').min=Math.min(bins.length,minutes*60/step);
  $('position').value=end;
  $('position').setAttribute('aria-valuetext',time(finish)+' UTC');
  $('clock').textContent=time(finish);
  $('subtitle').textContent=number(now.matched)+' of '+number(now.posts)+' posts matched a topic';
  const pair=strongest(report,selected);
  $('insight').innerHTML=pair?
    `<span>Strongest overlap</span><button data-topic="${pair.peer}">${pair.shared} of ${number(current.count)} ${current.name} posts also mention ${topics[pair.peer].name} <b>${(100*pair.overlap).toFixed(1)}%</b></button>`:
    '<span>No shared posts in this selection</span>';
  $('caption').textContent=mode==='stream'?'Ribbon thickness shows matching posts every 10 seconds':'Each light is a topic match, up to 600. Lines connect shared posts.';
  $('interval').textContent=gaps?gaps+' missing interval'+(gaps===1?'':'s'):(finish-begin)/60+' min window';
  $('comparison').textContent=before?'Change vs. previous '+minutes+' min · Posts may overlap':'Previous complete window unavailable';
  $('sort').disabled=!before;
  const ranks=$('ranks'),focus=document.activeElement;
  sorted.forEach((row,i)=>{
    const button=rows[row.id];
    if(ranks.children[i]!==button)ranks.insertBefore(button,ranks.children[i]);
    button.dataset.topic=row.id;
    button.style.setProperty('--topic',row.color);
    button.setAttribute('aria-pressed',selected===row.id);
    button.innerHTML=`<span>${dot(row.color)}${row.name}</span>${spark(series,row)}<span>${number(row.count)}</span><span class="${tone(row.change)}">${change(row.change)}</span>`;
  });
  if(ranks.contains(focus)&&document.activeElement!==focus)focus.focus({preventScroll:true});
  $('selection').innerHTML=dot(current.color)+current.name;
  $('selection').closest('.detail').style.setProperty('--topic',current.color);
  $('csv').disabled=false;
  $('csv').setAttribute('aria-description',$('type').selectedOptions[0].textContent+' · '+time(begin)+' to '+time(finish)+' UTC');
  $('share').textContent=now.posts?(100*current.count/now.posts).toFixed(1)+'%':'N/A';
  $('words').innerHTML=current.terms.filter(t=>t[1]).slice(0,3).map(([word,n])=>
    `<div class="word"><span>${word}</span><i style="--pct:${100*n/current.count}%"></i><b>${number(n)}</b></div>`).join('')||'<p>No matching words.</p>';
  $('related').innerHTML=links.filter(l=>l.a===selected||l.b===selected).slice(0,3).map(({a,b,count})=>{
    const id=a===selected?b:a;
    return `<button class="related" data-topic="${id}"><span>${dot(ranking[id].color)}${topics[id].name}</span><b>${number(count)} posts</b></button>`;
  }).join('')||'<p>No shared posts.</p>';
  plot();
}
function pause(){
  clearInterval(timer);timer=null;
  $('play').setAttribute('aria-label','Replay recording');
  $('play').innerHTML='<svg width="15" height="16" viewBox="0 0 15 16"><path d="M3 1L14 8L3 15Z" fill="currentColor"/></svg>';
}
$('play').onclick=()=>{
  if(timer){pause();return}
  if(end===bins.length)end=minutes*60/step;
  $('play').setAttribute('aria-label','Pause replay');
  $('play').innerHTML='<svg width="15" height="16"><path d="M4 1V15 M11 1V15" stroke="currentColor" stroke-width="4"/></svg>';
  render();
  timer=setInterval(()=>{end++;render();if(end>=bins.length)pause()},200);
};
function seek(value){
  pause();end=value;following=end===bins.length;
  if(live&&$('badge').textContent!=='Paused'){
    $('badge').textContent=following?'Live':'Exploring';
    $('badge').className=following?'live':'';
    notice(following?'':'Viewing earlier live activity. Select Latest to follow the stream.');
  }
  render();
}
$('position').oninput=e=>seek(+e.target.value);
$('latest').onclick=()=>seek(bins.length);
$('type').onchange=render;
$('sort').onchange=e=>{
  sortBy=e.target.value;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return render();
  const tops=rows.map(row=>row.getBoundingClientRect().top);
  render();
  rows.forEach((row,i)=>{
    const dy=tops[i]-row.getBoundingClientRect().top;
    if(dy)row.animate({translate:['0 '+dy+'px','0 0']},{duration:320,easing:'cubic-bezier(.22,.82,.3,1)'});
  });
};
$('dashboard').onclick=e=>{
  const target=e.target.closest('[data-topic]');
  if(!target)return;
  const changed=selected!==Number(target.dataset.topic);
  selected=Number(target.dataset.topic);
  render();
  if((changed||mode==='graph')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const chosen=$('plot').querySelector('[data-topic="'+selected+'"]');
    if(mode==='graph')chosen?.classList.add('unfold');
    else chosen?.animate({opacity:[.35,1]},{duration:280});
  }
  if(!target.isConnected&&e.detail===0)rows[selected].focus({preventScroll:true});
};
function tabs(id,apply){
  for(const button of $(id).children)button.onclick=()=>{
    for(const item of $(id).children)item.setAttribute('aria-pressed',button===item);
    apply(button.value);render();
  };
}
tabs('window',value=>{pause();minutes=+value;end=Math.max(end,minutes*60/step)});
tabs('mode',value=>{
  if(value!==mode&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const box=$('plot');
    box.getAnimations().forEach(a=>a.cancel());
    box.animate({opacity:[.3,1],scale:[.975,1]},{duration:370,easing:'cubic-bezier(.2,.78,.3,1)'});
  }
  mode=value;
});
$('about').onclick=()=>$('notes').showModal();
$('close').onclick=()=>$('notes').close();
$('csv').onclick=()=>{
  const a=document.createElement('a');
  a.download='current-'+$('type').value+'-'+report.finish+'.csv';
  a.href=URL.createObjectURL(new Blob([csv(report)],{type:'text/csv'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
function notice(text){
  $('message').textContent=text;
  $('message').hidden=!text;
}
function present(data,isLive){
  if(timer)pause();
  bins=data;live=isLive;
  end=bins.length;
  $('play').hidden=live;
  $('badge').textContent=live?'Live':'Recording';
  $('badge').className=live?'live':'';
  $('dashboard').hidden=false;
  render();
}
function recording(){
  stop?.();stop=null;following=true;
  $('play').disabled=false;
  $('live').textContent='Go live';
  $('quality').textContent='Saved replay · 30 minutes of aggregate counts.';
  if(saved){notice('');present(saved,false)}
  else{
    live=false;
    $('quality').textContent='No recording available.';
    notice('Recording unavailable. Start the live stream or reload.');
    $('dashboard').hidden=true;
  }
}
$('live').onclick=()=>{
  pause();
  if(stop){recording();return}
  following=true;
  $('play').disabled=true;
  $('live').textContent=saved?'Use recording':'Stop live';
  stop=connect(({status,bins:data,lag,quality})=>{
    if(status!=='Live'){
      if(live){
        $('badge').textContent='Paused';
        $('badge').className='';
        $('quality').textContent=status+' · The last live counts are frozen.';
      }
      if(status==='Disconnected'){
        if(!live||!saved){
          stop=null;
          $('play').disabled=false;
          $('live').textContent='Retry live';
        }
        notice(live&&saved?'Disconnected. Select Use recording to return to the saved data.':'Stream unavailable. Try connecting again.');
      }else notice(status+' · Waiting for current events…');
      return;
    }
    const last=live?report.finish:0;
    const same=last===data.at(-1).time+step;
    $('quality').textContent='Live · '+(lag/1000).toFixed(1)+' s feed lag · '+quality.duplicates+' duplicate events · '+quality.discarded+' late or excess events.';
    if(!following&&live){
      const i=data.findIndex(b=>b.time+step===last);
      if(i+1>=minutes*60/step){
        bins=data;end=i+1;
        $('position').value=end;$('position').max=bins.length;
        $('badge').textContent='Exploring';$('badge').className='';
        notice('Viewing earlier live activity. Select Latest to follow the stream.');
        return;
      }
      following=true;
    }
    notice('');
    if(!same||$('badge').textContent!=='Live')present(data,true);
  });
};
window.addEventListener('pagehide',()=>{stop?.();pause()});
window.addEventListener('pageshow',e=>{if(e.persisted)recording()});
$('live').disabled=true;
pause();
try{
  const response=await fetch('recording.json');
  if(!response.ok)throw Error('Recording unavailable');
  saved=checkRecording(await response.json());
}catch(error){console.error(error)}
recording();
$('live').disabled=false;
