(()=>{
'use strict';
const section=document.querySelector('.writing'),collection=section?.querySelector('.article-collection');
if(!collection)return;
const storageKey='tian-blog-article-mode';
const selector='#studio-articles li,.post-list > li[data-legacy-card]';
const group=document.createElement('div');group.className='article-mode-switch';group.setAttribute('role','group');group.setAttribute('aria-label','文章显示方式');
const modes=[['list','列表'],['cards','卡片']];
const svgNS='http://www.w3.org/2000/svg';
const glyphs={list:'M5 6h14M5 12h14M5 18h14',cards:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'};
function viewIcon(mode){
 const svg=document.createElementNS(svgNS,'svg');const path=document.createElementNS(svgNS,'path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.55',
  'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 path.setAttribute('d',glyphs[mode]);svg.append(path);return svg;
}
const buttons=modes.map(([mode,label])=>{
 const b=document.createElement('button');b.type='button';b.dataset.articleView=mode;b.setAttribute('aria-label',label);b.title=label+'视图';b.append(viewIcon(mode));
 b.addEventListener('click',()=>choose(mode));group.append(b);return b;
});
const rail=document.createElement('div');rail.className='article-view-tools';rail.append(group);collection.before(rail);
let current='list',pending=false,changing;
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const enriched=new WeakMap();
function coverSource(v){
 if(!v)return '';
 if(v.length<=120023&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/u.test(v))return v;
 try{
  const url=new URL(v,location.origin);
  if(url.username||url.password||!(url.protocol==='https:'||url.origin===location.origin&&url.protocol===location.protocol))return '';
  return url.href;
 }catch{return ''}
}
function remove(row){
 const previous=enriched.get(row);
 if(previous){previous.nodes.forEach(x=>x.remove());enriched.delete(row)}
}
function enhance(row){
 if(row.closest('[hidden]')||row.closest('[aria-hidden="true"]')){remove(row);return}
 const a=row.querySelector(':scope > a');
 if(!a){remove(row);return}
 const summary=(row.dataset.summary||'').replace(/\s+/gu,' ').trim().slice(0,240);
 const cover=coverSource(row.dataset.cover);
 const previous=enriched.get(row);
 if(previous?.a===a&&previous.summary===summary&&previous.cover===cover&&previous.nodes.every(x=>x.parentNode===a))return;
 remove(row);
 const nodes=[];
 if(cover){
  const media=document.createElement('span');media.className='article-card-cover';media.hidden=true;media.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  img.addEventListener('load',()=>{media.hidden=false},{once:true});
  img.addEventListener('error',()=>{media.hidden=true},{once:true});
  // Keep the cover wrapper in the layout while a lazy image is approaching the viewport.
  media.hidden=false;media.append(img);a.prepend(media);img.src=cover;nodes.push(media);
 }
 if(summary){
  const excerpt=document.createElement('span');excerpt.className='article-card-summary';excerpt.textContent=summary;
  a.append(excerpt);nodes.push(excerpt);
 }
 enriched.set(row,{a,summary,cover,nodes});
}
function sync(){
 pending=false;
 section.querySelectorAll(selector).forEach(row=>{if(current==='cards')enhance(row);else remove(row)});
}
function schedule(){
 if(pending)return;pending=true;queueMicrotask(sync);
}
function choose(mode,save=true){
 const next=mode==='cards'?'cards':'list';
 const animate=save&&next!==current&&!calm.matches;
 current=next;
 section.dataset.articleMode=current;
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.articleView===current)));
 if(save){try{localStorage.setItem(storageKey,current)}catch{}}
 sync();
 if(animate&&collection?.animate){
  changing?.cancel();
  changing=collection.animate([{opacity:.54,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
   {duration:210,easing:'cubic-bezier(.22,.75,.22,1)'});
 }
}
group.addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 e.preventDefault();
 const index=buttons.indexOf(document.activeElement);
 const next=buttons[(index+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length];
 choose(next.dataset.articleView);next.focus();
});
let initial;
try{initial=localStorage.getItem(storageKey)}catch{}
choose(initial,false);
window.addEventListener('storage',e=>{if(e.key===storageKey)choose(e.newValue,false)});
new MutationObserver(records=>{
 // Excerpts and cover previews are presentation only, so their own mutations must not reschedule the work.
 if(current==='cards'&&records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.article-card-cover,.article-card-summary'))))schedule();
}).observe(section,{subtree:true,childList:true,attributes:true,attributeFilter:['data-summary','data-cover','hidden','aria-hidden']});
})();
