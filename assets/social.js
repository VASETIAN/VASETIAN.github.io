(()=>{
'use strict';
const repository='VASETIAN/VASETIAN.github.io';
const configuration=document.querySelector('meta[name="blog-discussion-category"]')?.content;
const configured=configuration && /^[A-Za-z0-9_-]+$/.test(configuration);
const theme=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
let active=null;
const callback=new URLSearchParams(location.search).has('giscus');
const callbackId=callback?location.hash.slice(1):'';
function discussion(term){
 const details=document.createElement('details');
 details.className='entry-discussion';
 const summary=document.createElement('summary');
 summary.textContent='点赞与评论';
 const target=document.createElement('div');
 target.id=term.startsWith('diary:')?'feedback-diary-'+term.slice(6):'feedback-article';
 function unmount(){
  target.classList.remove('giscus');target.replaceChildren();
  if (active?.target===target) active=null;
 }
 details.append(summary,target);
 details.addEventListener('toggle',()=>{
  if(!details.open){unmount();return;}
  if(target.hasChildNodes())return;
  if(active && active.target!==target){active.details.open=false;active.unmount();}
  active={target,details,unmount};
  if(!configured){target.textContent='互动暂未开放。';return;}
  const script=document.createElement('script');
  script.src='https://giscus.app/client.js';
  Object.assign(script.dataset,{repo:repository,repoId:'R_kgDORr32MA',category:'Announcements',categoryId:configuration,mapping:'specific',term,strict:'1',reactionsEnabled:'1',emitMetadata:'0',inputPosition:'top',theme:theme(),lang:'zh-CN'});
  script.crossOrigin='anonymous';script.async=true;
  script.addEventListener('error',()=>{
   target.replaceChildren();
   const retry=document.createElement('button');retry.className='social-retry';retry.textContent='互动加载失败，重试';
   retry.addEventListener('click',()=>{target.replaceChildren();details.dispatchEvent(new Event('toggle'))},{once:true});
   target.append(retry);
  });
  target.classList.add('giscus');
  target.append(script);
 });
 if(callbackId===target.id||(callback&&!callbackId&&!term.startsWith('diary:'))){details.open=true;}
 return details;
}
new MutationObserver(()=>{
 const frame=active?.target.querySelector('iframe.giscus-frame');
 frame?.contentWindow?.postMessage({giscus:{setConfig:{theme:theme()}}},'https://giscus.app');
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
const article=document.querySelector('.reader article');
if(article&&configured)article.after(discussion('post:'+decodeURI(location.pathname).replace(/index\.html$/,'')));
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
 if(configured)card.append(discussion('diary:'+entry.number));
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
