(()=>{
'use strict';
const repository='VASETIAN/VASETIAN.github.io';
const api='https://tian-blog-community.quirky-seal-7554.chatgpt.site';
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value)n.textContent=value;if(cls)n.className=cls;return n};
const unique=()=>crypto.randomUUID().replaceAll('-','');
let visitor;
try{visitor=localStorage.getItem('tian-community-visitor');if(!/^[a-f0-9]{32}$/.test(visitor||'')){visitor=unique();localStorage.setItem('tian-community-visitor',visitor)}}catch{visitor||=unique()}
async function request(path,data){
 const r=await fetch(api+path,{...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,visitor})}:{}),credentials:'omit',signal:AbortSignal.timeout(10500)});
 const d=await r.json();if(!r.ok)throw Error(d.error||'暂时无法连接留言服务，请稍后重试。');return d;
}
const fmt=new Intl.NumberFormat('zh-CN');
const shown=new Set(),pending=new Map();
let timer;
function queue(thread,update,increment){
 pending.set(thread,{update,increment:increment||pending.get(thread)?.increment||false});clearTimeout(timer);
 timer=setTimeout(flush,90);
}
async function flush(){
 const batch=[...pending];pending.clear();
 for(const mode of [true,false]){
  const list=batch.filter(([,d])=>d.increment===mode);
  for(let i=0;i<list.length;i+=20){
   const chunk=list.slice(i,i+20);
   try{const r=await request('/api/views',{threads:chunk.map(([t])=>t),increment:mode});for(const [t,s] of chunk)if(r.stats[t])s.update(r.stats[t]);}
   catch{for(const [,s] of chunk)s.update(null)}
  }
 }
}
const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting&&document.visibilityState==='visible'){
  observer.unobserve(e.target);
  e.target.dispatchEvent(new Event('count-visit'));
 }
},{threshold:0.12,rootMargin:'0px 0px -65px 0px'}):null;
function interaction(thread,visibleElement){
 const root=el('section',null,'post-interaction');
 root.setAttribute('aria-label','浏览、点赞和留言');
 const actions=el('div',null,'interaction-actions'),views=el('span','浏览量加载中','views-count'),like=el('button','赞','simple-like'),toggle=el('button','留言','comment-toggle');
 like.type=toggle.type='button';like.setAttribute('aria-pressed','false');toggle.setAttribute('aria-expanded','false');
 const status=el('p',null,'interaction-status');status.setAttribute('role','status');
 const panel=el('div',null,'comment-panel');panel.hidden=true;
 const compose=el('form',null,'comment-form'),input=el('textarea'),honey=el('input'),send=el('button','发送','send-comment'),inline=el('p',null,'comment-status');
 input.placeholder='写下你的留言';input.setAttribute('aria-label','留言内容');input.maxLength=500;input.required=true;input.rows=3;
 honey.type='text';honey.name='website';honey.hidden=true;honey.tabIndex=-1;honey.autocomplete='off';send.type='submit';inline.setAttribute('role','status');
 const controls=el('div',null,'comment-controls');controls.append(el('span','将显示为「匿名网友」'),send);
 compose.append(input,honey,controls,inline);
 const list=el('div',null,'comment-list'),more=el('button','更早的留言','social-retry');more.hidden=true;more.type='button';
 panel.append(compose,list,more);
 actions.append(views,like,toggle);root.append(actions,status,panel);
 let liked=false,liking=false,loaded=false,cursor=null,loading=false,sending=false,id;
 function paint(counts){
  if(!counts){if(views.textContent==='浏览量加载中')views.textContent='浏览量暂不可用';return;}
  liked=Boolean(counts.liked);
  like.setAttribute('aria-pressed',String(liked));
  like.textContent=(liked?'已赞':'赞')+(counts.likes?' '+fmt.format(counts.likes):'');
  views.textContent=fmt.format(counts.views)+' 人浏览';
  views.title='同一浏览器对同一条内容只计一次';
 }
 like.onclick=async()=>{
  if(liking)return;liking=true;like.disabled=true;status.textContent='';
  try{paint(await request('/api/like',{thread,liked:!liked}));}
  catch(e){status.textContent=e.message||'点赞未保存，请稍后重试。'}finally{liking=false;like.disabled=false}
 };
 function message(who,body){
  const block=el('div',null,who==='博主'?'owner-comment':'guest-comment');
  block.append(el('strong',who),el('p',body));return block;
 }
 async function load(after=false){
  if(loading)return;
  loading=true;more.disabled=true;
  if(!after)list.replaceChildren(el('p','正在加载留言…','comment-placeholder'));
  try{
   const d=await request('/api/read?thread='+encodeURIComponent(thread)+(after&&cursor?'&before='+cursor:''));
   if(!after)list.replaceChildren();
   for(const c of d.comments){
    const item=el('article',null,'visitor-comment');item.append(message('匿名网友',c.body));
    for(const r of c.replies)item.append(message('博主',r.body));list.append(item);
   }
   if(!after&&!d.comments.length)list.append(el('p','还没有留言。','comment-placeholder'));
   cursor=d.next;more.hidden=!cursor;more.textContent='更早的留言';
   loaded=true;
  }catch{if(!after)list.replaceChildren(el('p','暂时无法加载留言。','comment-placeholder'));more.hidden=false;more.textContent='重试'}
  finally{loading=false;more.disabled=false}
 }
 toggle.onclick=()=>{
  panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));
  if(!panel.hidden&&!loaded)load();
 };
 more.onclick=()=>load(more.textContent!=='重试'||Boolean(cursor));
 input.oninput=()=>{id=undefined};
 compose.onsubmit=async ev=>{
  ev.preventDefault();if(sending)return;const body=input.value.trim();if(!body)return;
  sending=true;send.disabled=input.disabled=true;inline.textContent='';id||=unique();
  try{
   await request('/api/comment',{thread,body,id,website:honey.value});
   input.value='';id=undefined;inline.textContent='已发送。';await load();
  }catch(e){inline.textContent=e.message||'未能发送，请稍后重试。'}
  finally{sending=false;send.disabled=input.disabled=false}
 };
 const mark=()=>{if(shown.has(thread))return;shown.add(thread);queue(thread,paint,true)};
 queue(thread,paint,false);
 if(observer){const target=visibleElement||root;target.addEventListener('count-visit',mark,{once:true});observer.observe(target);}
 else if(document.visibilityState==='visible'){mark();}
 return root;
}
const article=document.querySelector('.reader article');
const scope=document.querySelector('meta[name="community-thread"]')?.content;
if(article&&scope){
 const box=interaction(scope);article.after(box);
 // The article itself counts as a visit; a visitor need not scroll to its footer.
 if(document.visibilityState==='visible')box.dispatchEvent(new Event('count-visit'));
 else document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')box.dispatchEvent(new Event('count-visit'));});
}
const feed=document.querySelector('#diary-feed');
if(!feed)return;
const status=document.querySelector('#diary-status'),more=document.querySelector('#diary-more');
const create=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
const seen=new Set();
let page=1,working=false;
const format=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Shanghai'});
function render(entry){
 const card=create('article',null,'diary-entry');
 card.id='diary-'+entry.number;
 const header=create('header');
 const title=create('h2',entry.title);
 const date=new Date(entry.created_at);
 const time=create('time',format.format(date)); time.dateTime=date.toISOString();
 const body=create('div',null,'diary-body');
 // Only render owner-uploaded GitHub attachments; leave all other Markdown as text.
 const pattern=/!\[([^\]\n]*)\]\((https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f-]+)\)/gi;
 let start=0,n;
 while((n=pattern.exec(entry.body))){
  body.append(document.createTextNode(entry.body.slice(start,n.index)));
  const pic=create('img');pic.src=n[2];pic.alt=n[1]||'日记配图';pic.loading='lazy';pic.decoding='async';
  pic.addEventListener('error',()=>{const link=create('a','打开日记配图');link.href=pic.src;pic.replaceWith(link);},{once:true});
  body.append(pic);start=pattern.lastIndex;
 }
 body.append(document.createTextNode(entry.body.slice(start)));
 header.append(time,title);card.append(header,body);
 card.append(interaction('diary:'+entry.number,card));
 feed.append(card);
}
function valid(x){
 return x?.user?.login?.toLowerCase()==='vasetian'&&!x.pull_request&&x.state==='open'
   &&x.labels?.some(l=>l.name==='diary')&&Number.isInteger(x.number)&&x.number>0
   &&typeof x.title==='string'&&typeof x.body==='string'&&Number.isFinite(Date.parse(x.created_at));
}
async function load(){
 if(working)return;working=true;more.hidden=true;status.textContent='正在加载日记…';
 try{
  const r=await fetch('https://api.github.com/repos/'+repository+'/issues?state=open&creator=VASETIAN&labels=diary&sort=created&direction=desc&per_page=20&page='+page,{headers:{Accept:'application/vnd.github+json'}, signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('feed');
  const entries=await r.json();if(!Array.isArray(entries))throw Error('feed');
  for(const x of entries.filter(valid))if(!seen.has(x.number)){seen.add(x.number);render(x);}
  status.textContent=seen.size?'':'还没有发布日记。';
  more.hidden=entries.length<20;more.textContent='更多日记';page++;
 }catch{
  status.textContent='暂时读取不到日记。';more.hidden=false;more.textContent='重试';
 }finally{working=false;}
}
more.addEventListener('click',load);
load();
})();
