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
 const d=await r.json();if(!r.ok){const err=Error(d.error||'暂时无法连接留言服务，请稍后重试。');err.status=r.status;throw err}return d;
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
 const photo=thread.startsWith('photo:');
 const root=el('section',null,photo?'post-interaction photo-interaction':'post-interaction');
 root.setAttribute('aria-label','浏览、点赞和留言');
 const actions=el('div',null,'interaction-actions'),views=el('span','浏览量加载中','views-count'),like=el('button','赞','simple-like'),toggle=el('button','留言','comment-toggle');
 like.type=toggle.type='button';like.setAttribute('aria-pressed','false');toggle.setAttribute('aria-expanded','false');
 const status=el('p',null,'interaction-status');status.setAttribute('role','status');
 const panel=el('div',null,'comment-panel');panel.hidden=true;
 const compose=el('form',null,'comment-form'),input=el('textarea'),honey=el('input'),send=el('button','发送','send-comment'),inline=el('p',null,'comment-status');
 input.placeholder='写下你的留言';input.setAttribute('aria-label','留言内容');input.maxLength=500;input.required=true;input.rows=3;
 honey.type='text';honey.name='website';honey.hidden=true;honey.tabIndex=-1;honey.autocomplete='off';send.type='submit';inline.setAttribute('role','status');
 const controls=el('div',null,'comment-controls');controls.append(el('span','不设置昵称时显示「匿名网友」'),send);
 compose.append(input,honey,controls,inline);window.BlogGuestProfile?.mount(compose);
 const list=el('div',null,'comment-list'),more=el('button','更早的留言','social-retry');more.hidden=true;more.type='button';
 panel.append(compose,list,more);
 if(photo){actions.append(toggle);}else{actions.append(views,like,toggle);}root.append(actions,status,panel);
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
 function message(who,body,avatar,isOwner=false){
  const block=el('div',null,isOwner?'owner-comment':'guest-comment');
  block.append(window.BlogGuestProfile?.identity(who,avatar)||el('strong',who),el('p',body));return block;
 }
 async function load(after=false){
  if(loading)return;
  loading=true;more.disabled=true;
  if(!after)list.replaceChildren(el('p','正在加载留言…','comment-placeholder'));
  try{
   const d=await request('/api/read?thread='+encodeURIComponent(thread)+(after&&cursor?'&before='+cursor:''));
   if(!after)list.replaceChildren();
   for(const c of d.comments){
    const item=el('article',null,'visitor-comment');item.append(message(c.name||'匿名网友',c.body,c.avatar));
    for(const r of c.replies)item.append(message('博主',r.body,null,true));list.append(item);
   }
   if(!after&&!d.comments.length)list.append(el('p','还没有留言','comment-placeholder'));
   cursor=d.next;more.hidden=!cursor;more.textContent='更早的留言';
   loaded=true;
  }catch{if(!after)list.replaceChildren(el('p','暂时无法加载留言','comment-placeholder'));more.hidden=false;more.textContent='重试'}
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
   await request('/api/comment',{thread,body,id,website:honey.value,...(window.BlogGuestProfile?.read()||{})});
   input.value='';id=undefined;inline.textContent='留言已发送';await load();
  }catch(e){inline.textContent=e.message||'未能发送，请稍后重试。'}
  finally{sending=false;send.disabled=input.disabled=false}
 };
 const mark=()=>{if(shown.has(thread))return;shown.add(thread);queue(thread,paint,true)};
 if(photo)return root;
 queue(thread,paint,false);
 if(observer){const target=visibleElement||root;target.addEventListener('count-visit',mark,{once:true});observer.observe(target);}
 else if(document.visibilityState==='visible'){mark();}
 return root;
}
window.BlogPhotoComments=id=>/^(?:legacy-album|[a-f0-9]{32})$/.test(id||'')?interaction('photo:'+id):null;
const scope=document.querySelector('meta[name="community-thread"]')?.content;
const stamp=(time,millis)=>{const dt=new Date(millis);time.dateTime=dt.toISOString();time.textContent=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeZone:'Asia/Shanghai'}).format(dt);};
const validPhoto=u=>typeof u==='string'&&u.length<=120023&&/^data:image\/jpeg;base64,\/[A-Za-z0-9+/]+=*$/u.test(u);
function notifyStudio(){window.BlogStudio?.refresh();}
const richElements=new Set(['P','DIV','BR','H2','H3','STRONG','B','EM','I','U','S','UL','OL','LI','BLOCKQUOTE','SPAN','IMG','SUB','SUP','STRIKE']);
const richStyles=['font-family','font-size','font-weight','font-style','text-decoration','text-align','text-indent','line-height'];
function concealed(node){
 const secret=el('span',null,'veil-secret');
 while(node.firstChild)secret.append(node.firstChild);
 secret.setAttribute('aria-hidden','true');node.append(secret);
 node.classList.add('veil');node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-expanded','false');node.setAttribute('aria-label','已遮住的内容。向左或向右滑动揭开，也可按回车。');
 let start=null;
 function expose(){
  if(node.classList.contains('veil-open'))return;
  node.classList.add('veil-open');secret.removeAttribute('aria-hidden');
  node.removeAttribute('role');node.removeAttribute('aria-label');node.removeAttribute('aria-expanded');node.removeAttribute('tabindex');
 }
 node.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||node.classList.contains('veil-open')||(e.pointerType==='mouse'&&e.button!==0))return;
  start={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{node.setPointerCapture(e.pointerId);}catch{}
 });
 node.addEventListener('pointermove',e=>{
  if(start?.id!==e.pointerId)return;
  const dx=Math.abs(e.clientX-start.x),dy=Math.abs(e.clientY-start.y);
  if(dx>=22&&dx>dy*1.2){start=null;expose();}
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(ev,()=>{start=null;});
 node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();expose();}});
}
function richView(rich){
 const tmpl=document.createElement('template');tmpl.innerHTML=rich;
 const out=document.createDocumentFragment();
 function add(target,item){
  if(item.nodeType===Node.TEXT_NODE){target.append(document.createTextNode(item.data));return}
  if(item.nodeType!==Node.ELEMENT_NODE||!richElements.has(item.tagName))return;
  const node=document.createElement(item.tagName);
  if(item.tagName==='IMG'){
   const src=item.getAttribute('src');if(!validPhoto(src))return;
   node.src=src;node.alt=item.getAttribute('alt')||'配图';node.loading='lazy';node.decoding='async';
   const flow=item.style.getPropertyValue('float'),width=item.style.getPropertyValue('width');
   if(['left','right','none'].includes(flow)){node.style.cssFloat=flow;node.classList.add('photo-flow-'+flow);}
   if(['35%','50%','75%','100%'].includes(width))node.style.width=width;
  }else{
   for(const k of richStyles){const v=item.style.getPropertyValue(k);if(v&&!/[()<>]/.test(v))node.style.setProperty(k,v);}
   for(const c of item.childNodes)add(node,c);
   if(item.tagName==='SPAN'&&item.classList.contains('veil'))concealed(node);
  }
  target.append(node);
 }
 for(const item of tmpl.content.childNodes)add(out,item);
 return out;
}
function paintEntry(root,entry,replace){
 const heading=root.querySelector('h1,h2'),body=root.querySelector('.studio-entry-body');
 if(heading)heading.textContent=entry.title;
 root.dataset.studioTitle=entry.title;
 if(body){
  if(replace){
   const originalMedia=entry.id.startsWith('legacy:')&&entry.image===null?[...body.querySelectorAll('img,video,iframe')]:[];
   body.replaceChildren(document.createTextNode(entry.body),...originalMedia);
  }
  body.classList.toggle('studio-text',!entry.rich);
  if(typeof entry.rich==='string'&&entry.rich){body.replaceChildren(richView(entry.rich));body.classList.add('entry-rich');}
  if(validPhoto(entry.image)){const pic=el('img',null,'studio-entry-image');pic.src=entry.image;pic.alt='配图';pic.loading='lazy';body.append(pic);}
 }
 if(entry.created&&root.querySelector('time')&&!entry.id.startsWith('legacy:'))stamp(root.querySelector('time'),entry.created);
}
function articleInteraction(article,thread){
 const box=interaction(thread);article.after(box);
 if(document.visibilityState==='visible')box.dispatchEvent(new Event('count-visit'));
 else document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')box.dispatchEvent(new Event('count-visit'));});
}
const staticArticle=document.querySelector('.reader article[data-legacy-article]');
if(staticArticle&&scope){
 const status=document.querySelector('#legacy-article-status');
 request('/api/content?veil=1&id='+encodeURIComponent(staticArticle.dataset.legacyArticle)).then(({entry})=>{
  if(!entry)return;
  document.title=entry.title+' · 田师傅的小世界';paintEntry(staticArticle,entry,true);
  const body=staticArticle.querySelector('.studio-entry-body');
  if(!entry.rich&&typeof entry.originalHtml==='string'){
   // This legacy-only field was cleaned from the original blog, independent of user input.
   const t=document.createElement('template');t.innerHTML=entry.originalHtml;body.replaceChildren(t.content);body.classList.remove('studio-text');
  }
  stamp(staticArticle.querySelector('time'),entry.created);
  staticArticle.hidden=false;status.hidden=true;
  const historyList=document.querySelector('.public-comments');if(historyList)historyList.hidden=false;
  articleInteraction(staticArticle,scope);
 }).catch(e=>{status.textContent=e.status===404?'这篇文章已下架或不存在。':'文章暂时无法读取，请稍后重试。'});
}
const cards=[...document.querySelectorAll('[data-legacy-card]')];
if(cards.length){
 const msg=document.querySelector('#legacy-catalog-status'),retry=document.querySelector('#retry-legacy-articles');
 let busy=false;
 async function loadCatalog(){
  if(busy)return;busy=true;
  if(msg)msg.textContent='';
  if(retry)retry.disabled=true;
  try{
   const {entries}=await request('/api/catalog');
   if(!Array.isArray(entries))throw Error('catalog');
   const rows=new Map(entries.map(x=>[x.id,x]));
   for(const card of cards){
    const row=rows.get(card.dataset.legacyCard);if(!row)continue;
    const title=card.querySelector('strong,h3');
    if(title&&(card.dataset.legacyCard!=='legacy:why-blog'||row.updated!==row.created))title.textContent=row.title;
    if(typeof row.summary==='string')card.dataset.summary=row.summary.trim();
    if(typeof row.cover==='string'&&row.cover)card.dataset.cover=row.cover;
    card.hidden=false;
   }
   if(retry?.contains(document.activeElement))document.querySelector('.writing h2')?.focus({preventScroll:true});
   if(retry)retry.hidden=true;
  }catch{
   if(msg)msg.textContent='旧文章暂时无法加载';
   if(retry)retry.hidden=false;
  }finally{busy=false;if(retry)retry.disabled=false}
 }
 retry?.addEventListener('click',loadCatalog);loadCatalog();
}
const remoteArticle=document.querySelector('#studio-article');
if(remoteArticle){
 const id=new URLSearchParams(location.search).get('id'),status=document.querySelector('#studio-article-status');
 if(!/^[a-f0-9]{32}$/.test(id||''))status.textContent='没有找到这篇文章。';
 else request('/api/content?veil=1&id='+encodeURIComponent(id)).then(({entry})=>{
  if(entry?.type!=='article'){status.textContent='没有找到这篇文章。';return;}
  remoteArticle.dataset.studioEdit=entry.id;paintEntry(remoteArticle,entry,true);remoteArticle.hidden=false;status.hidden=true;
  document.title=entry.title+' · 田师傅的小世界';articleInteraction(remoteArticle,'post:studio-'+entry.id);notifyStudio();
 }).catch(()=>{status.textContent='文章暂时无法读取，请稍后重试。'});
}
const newArticles=document.querySelector('#studio-articles'),articleMore=document.querySelector('#more-studio-articles');
if(newArticles){
 const listStatus=document.querySelector('#studio-article-status');
 const listDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
 let listPage=0,fetching=false;
 async function loadArticleList(){
  if(fetching)return;fetching=true;if(articleMore)articleMore.disabled=true;if(listStatus)listStatus.textContent='';
  try{
   const d=await request('/api/content?type=article&page='+listPage);
   if(d.entries.length){
    const list=newArticles.querySelector('ul')||el('ul',null,'post-list');
    for(const p of d.entries){
     if(!/^[a-f0-9]{32}$/.test(p.id))continue;
     const item=el('li'),link=el('a'),time=el('time');
     item.dataset.summary=typeof p.summary==='string'?p.summary.trim():'';
     if(typeof p.cover==='string'&&p.cover)item.dataset.cover=p.cover;
     link.href='/read/?v=review1&id='+p.id;stamp(time,p.created);
     const parts=Object.fromEntries(listDate.formatToParts(new Date(p.created)).map(x=>[x.type,x.value]));
     time.textContent=[parts.year,parts.month,parts.day].join('.');
     const arrow=el('span','↗','link-arrow');arrow.setAttribute('aria-hidden','true');
     link.append(el('strong',p.title),time,arrow);item.append(link);list.append(item);
    }
    if(!list.isConnected)newArticles.append(list);
   }
   articleMore.hidden=!d.more;articleMore.textContent='更多文章';listPage++;
  }catch{
   if(listStatus)listStatus.textContent='新文章暂时无法加载';
   articleMore.hidden=false;articleMore.textContent='重试加载新文章';
  }
  finally{fetching=false;articleMore.disabled=false;}
 }
 articleMore?.addEventListener('click',loadArticleList);loadArticleList();
}
const feed=document.querySelector('#diary-feed');
if(!feed)return;
const status=document.querySelector('#diary-status'),more=document.querySelector('#diary-more');
const create=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
const seen=new Set();
let oldPage=1,newPage=0,oldHas=true,newHas=true,working=false;
const format=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Shanghai'});
function render(entry){
 const card=create('article',null,'diary-entry');
 const isNative=Boolean(entry.id);
 const key=isNative?'studio-'+entry.id:String(entry.number);card.id='diary-'+key;
 const header=create('header');
 const title=create('h2',entry.title);
 const date=new Date(isNative?entry.created:entry.created_at);card.dataset.sort=String(date.valueOf());
 const time=create('time',format.format(date)); time.dateTime=date.toISOString();
 const body=create('div',null,'diary-body studio-entry-body');
 if(isNative){card.dataset.studioEdit=entry.id;card.dataset.studioType='diary';card.dataset.studioTitle=entry.title;}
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
 if(isNative&&typeof entry.rich==='string'&&entry.rich){body.replaceChildren(richView(entry.rich));body.classList.add('entry-rich');}
 if(isNative&&validPhoto(entry.image)){const pic=create('img',null,'studio-entry-image');pic.src=entry.image;pic.alt='日记配图';pic.loading='lazy';body.append(pic);}
 header.append(time,title);card.append(header,body);
 card.append(interaction('diary:'+key,card));
 feed.append(card);notifyStudio();
}
function valid(x){
 return x?.user?.login?.toLowerCase()==='vasetian'&&!x.pull_request&&x.state==='open'
   &&x.labels?.some(l=>l.name==='diary')&&Number.isInteger(x.number)&&x.number>0
   &&typeof x.title==='string'&&typeof x.body==='string'&&Number.isFinite(Date.parse(x.created_at));
}
async function loadOld(){
 const r=await fetch('https://api.github.com/repos/'+repository+'/issues?state=open&creator=VASETIAN&labels=diary&sort=created&direction=desc&per_page=20&page='+oldPage,{headers:{Accept:'application/vnd.github+json'}, signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('feed');const entries=await r.json();if(!Array.isArray(entries))throw Error('feed');
 for(const x of entries.filter(valid)){const k='old:'+x.number;if(!seen.has(k)){seen.add(k);render(x)}}
 oldPage++;oldHas=entries.length>=20;
}
async function loadNative(){
 const d=await request('/api/content?type=diary&veil=1&page='+newPage);
 for(const x of d.entries){const k='new:'+x.id;if(/^[a-f0-9]{32}$/.test(x.id)&&!seen.has(k)){seen.add(k);render(x)}}
 newPage++;newHas=d.more;
}
async function load(){
 if(working)return;working=true;more.hidden=true;status.textContent='正在加载日记…';
 const results=await Promise.allSettled([...(oldHas?[loadOld()]:[]),...(newHas?[loadNative()]:[])]);
 const failed=results.some(x=>x.status==='rejected');
 const ordered=[...feed.children].sort((a,b)=>Number(b.dataset.sort)-Number(a.dataset.sort));
 ordered.forEach((child,i)=>{if(feed.children[i]!==child)feed.insertBefore(child,feed.children[i]||null);});
 status.textContent=seen.size?(failed?'部分日记暂时无法加载':''):(failed?'暂时无法读取日记':'还没有发布日记');
 more.hidden=!(failed||oldHas||newHas);more.textContent=failed?'重试':'更多日记';working=false;
}
more.addEventListener('click',load);
load();
})();
