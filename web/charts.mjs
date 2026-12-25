import {topics} from './stream.mjs?v=4';
import {time} from './analysis.mjs?v=4';

const path=points=>points.map((point,i)=>{
  if(!point)return '';
  const [x,y]=point;
  if(!points[i-1])return 'M'+x+' '+y;
  const [a,b]=points[i-1],mid=(a+x)/2;
  return 'C'+mid+' '+b+' '+mid+' '+y+' '+x+' '+y;
}).join(' ');

export function spark(series,row){
  const values=series.map(s=>s?.topics[row.id]??0);
  const max=Math.max(...values,1);
  const points=values.map((v,i)=>series[i]?[i*100/Math.max(1,values.length-1),22-v/max*18]:null);
  return `<svg viewBox="0 0 100 25" preserveAspectRatio="none" aria-hidden="true"><path stroke="${row.color}" fill="none" stroke-width="1.6" vector-effect="non-scaling-stroke" d="${path(points)}"/></svg>`;
}

export function stream({series,begin,finish},selected,w,h){
  const n=series.length;
  const total=series.map(s=>s?s.topics.reduce((a,b)=>a+b,0):0);
  const scale=(h-40)/Math.max(1,...total);
  const mid=(h-20)/2;
  const lower=total.map(v=>mid+v*scale/2);
  const ticks=w<480?3:5;
  let svg='';
  for(let i=0;i<ticks;i++){
    const p=i/(ticks-1),x=p*w,anchor=i===0?'start':i===ticks-1?'end':'middle';
    svg+=`<path d="M${x} 4 V${h-26}" stroke="#29344a" stroke-dasharray="3 4"/>
      <text x="${x}" y="${h-4}" fill="#abbddd" font-size="11" text-anchor="${anchor}">${time(Math.round(begin+(finish-begin)*p))}</text>`;
  }
  for(const id of [9,8,7,6,5,4,3,2,1,0]){
    const points=ys=>[[0,ys[0]],...ys.map((v,i)=>[(i+.5)*w/n,v]),[w,ys.at(-1)]];
    const bottom=points(lower);
    lower.forEach((v,i)=>lower[i]=v-(series[i]?.topics[id]??0)*scale);
    const top=points(lower).reverse();
    const {color,name}=topics[id];
    svg+=`<path class="ribbon" data-topic="${id}" fill="${color}" fill-opacity="${selected===id?1:.84}" stroke="#0a1021" stroke-width="1" d="${path(bottom)} ${path(top).replace('M','L')} Z"><title>${name}</title></path>`;
  }
  series.forEach((bin,i)=>{
    if(!bin)svg+='<rect x="'+i*w/n+'" y="0" width="'+w/n+'" height="'+(h-25)+'" fill="#edf0f7"><title>No data</title></rect>';
  });
  return svg;
}

const positions=[[.21,.22],[.48,.46],[.78,.28],[.89,.62],[.64,.77],[.37,.84],[.15,.69],[.28,.46],[.48,.12],[.73,.55]];
const compact=[[.18,.09],[.5,.38],[.82,.14],[.85,.53],[.68,.85],[.23,.85],[.17,.64],[.16,.34],[.51,.09],[.51,.64]];

function cluster(id,count,r){
  const trails=['','',''];
  const n=Math.min(600,count);
  for(let i=0;i<n;i++){
    const d=Math.sqrt((i+.5)/n);
    const a=2.4*i+id+Math.sin(i*173)*.56;
    const x=r*d*Math.cos(a),y=r*d*Math.sin(a);
    const curl=d*2.8+id*2;
    const px=x*Math.cos(curl)-y*.65*Math.sin(curl);
    const py=y*.65*Math.cos(curl)+x*Math.sin(curl);
    trails[i%3]+='M'+px.toFixed(1)+' '+py.toFixed(1)+'h.1';
  }
  return trails.map((d,i)=>d?`<path d="${d}" fill="none" stroke="${i===2?'#fff':'currentColor'}" stroke-linecap="round" stroke-width="${1.35+i*.72}" opacity="${i===2?.82:.98}"/>`:'').join('');
}
export function graph({links,ranking},selected,w,h){
  const small=w<705;
  const size=small?Math.min(h*.115,w*.145):Math.min(h*.21,w*.12);
  const peak=Math.max(1,...ranking.map(t=>t.count));
  const nodes=ranking.map(({id,count})=>{
    const [u,v]=(small?compact:positions)[id];
    const r=Math.max(6,size*Math.sqrt(count/peak));
    const pad=small?43:62;
    const x=Math.min(w-pad,Math.max(pad,u*(w-16)+8));
    return {x,y:Math.max(r+4,v*(h-24)),r};
  });
  let svg='<defs>'+ranking.map(({id,color})=>`<radialGradient id="halo${id}"><stop stop-color="${color}" stop-opacity=".7"/><stop offset=".45" stop-color="${color}" stop-opacity=".29"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`).join('')+'</defs>';
  const max=links[0]?.count||1;
  for(const {a,b,count} of links){
    const u=nodes[a],v=nodes[b],hot=a===selected||b===selected;
    const x=(u.x+v.x)/2+(v.y-u.y)*.22,y=(u.y+v.y)/2+(u.x-v.x)*.22;
    const path=`M${u.x} ${u.y} Q${x} ${y} ${v.x} ${v.y}`;
    const color=hot?ranking[selected].color:'#859ad6';
    svg+=`<path d="${path}" fill="none" stroke="${color}" stroke-width="${.45+count/max*2.8}" opacity="${hot?.69:.23}"><title>${topics[a].name} + ${topics[b].name} · ${count} posts</title></path>`;
    if(hot)svg+=`<path class="pulse" d="${path}" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="1 100" pointer-events="none"/>`;
  }
  nodes.forEach(({x,y,r},id)=>{
    const {name,count,color}=ranking[id],focus=id===selected;
    const label=Math.min(h-y-13,r+9);
    svg+=`<g data-topic="${id}" transform="translate(${x} ${y})" color="${color}"><title>${name} · ${count} posts</title>
      <circle r="${r*1.4}" opacity="${focus?1:.18}" fill="url(#halo${id})" pointer-events="none"/>
      <circle r="${Math.max(19,r)}" fill="transparent"/>
      <g class="dust">${cluster(id,count,r)}</g>
      ${focus?`<circle r="${r+2}" stroke="${color}" fill="none" opacity=".6" stroke-dasharray="1 4"/><circle r="${r+7}" stroke="${color}" fill="none" stroke-width=".6" opacity=".5"/>`:''}
      <g transform="translate(0 ${label})"><rect x="${small?-42:-48}" y="-11" width="${small?84:96}" height="24" rx="12" fill="${focus?color:'#0c1528'}" stroke="${color}" stroke-opacity=".45"/>
      <text y="5" text-anchor="middle" font-weight="600" font-size="${small?10:12}" fill="${focus?'#0b1528':'white'}">${name}</text></g></g>`;
  });
  return svg;
}
