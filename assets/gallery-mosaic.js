(()=>{
'use strict';
const mosaic=document.querySelector('#gallery-mosaic'), status=document.querySelector('#gallery-status');
if(!mosaic||!status)return;
const api='https://tian-blog-community.quirky-seal-7554.chatgpt.site';
const reactions=[['👍','赞'],['❤️','喜欢'],['🔥','火热'],['😄','开心']];
const visitorKey='tian-community-visitor';
const number=new Intl.NumberFormat('zh-CN');
const el=(name,text,cls)=>{
 const n=document.createElement(name);
 if(text)n.textContent=text;
 if(cls)n.className=cls;
 return n;
};
const button=(text,cls,label)=>{
 const b=el('button',text,cls);
 b.type='button';
 if(label)b.setAttribute('aria-label',label);
 return b;
};
function identity(){
 const make=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),e=>e.toString(16).padStart(2,'0')).join('');
 try{
  const known=localStorage.getItem(visitorKey);
  if(/^[a-f0-9]{32}$/.test(known||''))return known;
  const id=make();localStorage.setItem(visitorKey,id);return id;
 }catch{return make()}
}
const visitor=identity();
const request=async(path,data)=>{
 const r=await fetch(api+path,{
  ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{}),
  credentials:'omit',signal:AbortSignal.timeout(12000)
 });
 if(!r.ok)throw Error('unavailable');
 return r.json();
};
function validPhoto(row){
 if(!row||typeof row!=='object')return null;
 const id=typeof row.id==='string'?row.id:Number.isInteger(row.id)?String(row.id):'';
 if(!/^[0-9a-z][a-z0-9:_-]{0,99}$/i.test(id)||typeof row.image!=='string')return null;
 let image;
 try{image=new URL(row.image);if(image.protocol!=='https:'||image.username||image.password)return null}catch{return null}
 const span=row.span;
 const col=Number(span?.columns??span?.cols??String(span??'').split('x')[0])===2?2:1;
 const line=Number(span?.rows??String(span??'').split('x').at(-1))===2?2:1;
 return {...row,id,image:image.href,title:typeof row.title==='string'?row.title.trim().slice(0,150):'',col,line};
}
let photos=[], opened=-1, opener=null, dialogSeq=0, didLoad=false;
const dialog=el('dialog',null,'gallery-photo-dialog');
dialog.setAttribute('aria-labelledby','gallery-dialog-title');
const box=el('div',null,'gallery-dialog-box'), nav=el('header',null,'gallery-dialog-toolbar');
const position=el('span',null,'gallery-dialog-position');
const prev=button('‹','gallery-dialog-control','上一张照片');
const next=button('›','gallery-dialog-control','下一张照片');
const close=button('×','gallery-dialog-control gallery-dialog-close','关闭照片');
const buttons=el('div',null,'gallery-dialog-nav');
buttons.append(prev,next,close);nav.append(position,buttons);
const frame=el('div',null,'gallery-dialog-media');
const details=el('div',null,'gallery-dialog-details');
const title=el('h2',null,'gallery-dialog-title');title.id='gallery-dialog-title';
const emojis=el('div',null,'gallery-photo-reactions');emojis.setAttribute('role','group');emojis.setAttribute('aria-label','给这张照片表态');
const feedback=el('p',null,'gallery-reaction-status');feedback.setAttribute('role','status');
const comment=el('div',null,'gallery-photo-comments');
details.append(title,emojis,feedback,comment);box.append(nav,frame,details);dialog.append(box);document.body.append(dialog);
let lastEmoji=null, busy=false, waiting=false, counts={};
const controls=reactions.map(([emoji,label])=>{
 const b=button(null,'gallery-reaction-button',label),face=el('span',emoji),total=el('span',null,'gallery-reaction-count');
 face.setAttribute('aria-hidden','true');b.setAttribute('aria-pressed','false');
 b.append(face,total);emojis.append(b);
 b.onclick=()=>react(emoji);
 return {emoji,label,b,total};
});
function paint(){
 for(const {emoji,label,b,total} of controls){
  const count=Number.isSafeInteger(counts[emoji])&&counts[emoji]>=0?counts[emoji]:0;
  total.textContent=number.format(count);
  b.setAttribute('aria-pressed',String(lastEmoji===emoji));
  b.setAttribute('aria-disabled',String(busy||waiting));
  b.setAttribute('aria-label',label+'，'+number.format(count));
 }
}
async function refreshReactions(id,seq){
 waiting=true;paint();
 try{
  const x=await request('/api/gallery/reactions',{id,visitor});
  if(seq!==dialogSeq)return;
  counts=x.reactions||{};lastEmoji=x.selected??null;
 }catch{
  if(seq===dialogSeq)feedback.textContent='暂时无法读取表态。';
 }finally{
  if(seq===dialogSeq){waiting=false;paint()}
 }
}
async function react(emoji){
 if(opened<0||busy||waiting)return;
 const photo=photos[opened],seq=dialogSeq;
 busy=true;paint();feedback.textContent='';
 try{
  const x=await request('/api/gallery/reactions',{id:photo.id,visitor,emoji:lastEmoji===emoji?null:emoji});
  if(seq!==dialogSeq)return;
  counts=x.reactions||{};lastEmoji=x.selected??null;
 }catch{
  if(seq===dialogSeq)feedback.textContent='表态没有保存，请重试。';
 }finally{
  if(seq===dialogSeq){busy=false;paint()}
 }
}
function media(parent,photo,eager){
 const fallback=el('span','照片加载中…','gallery-image-placeholder');fallback.setAttribute('aria-hidden','true');
 const img=el('img',null,'gallery-image');
 img.alt=eager?(photo.title||'相册照片'):'';
 img.loading=eager?'eager':'lazy';img.decoding='async';img.referrerPolicy='no-referrer';
 img.addEventListener('load',()=>{img.classList.add('is-ready');fallback.hidden=true},{once:true});
 img.addEventListener('error',()=>{img.hidden=true;fallback.textContent='照片暂时无法显示';fallback.classList.add('is-error')},{once:true});
 parent.append(fallback,img);img.src=photo.image;
}
function setHash(id){
 const u=new URL(location.href);
 if(id)u.hash='photo='+encodeURIComponent(id);
 else if(u.hash.startsWith('#photo='))u.hash='';
 else return;
 history.replaceState(history.state,'',u);
}
function fromHash(){
 if(!location.hash.startsWith('#photo='))return;
 let id;
 try{id=decodeURIComponent(location.hash.slice(7))}catch{return}
 const i=photos.findIndex(p=>p.id===id);
 if(i>=0)show(i);
}
function show(i,from){
 const photo=photos[i];if(!photo)return;
 if(!dialog.open&&from)opener=from;
 const seq=++dialogSeq;opened=i;busy=false;waiting=false;counts={};lastEmoji=null;
 title.textContent=photo.title||'相册照片';
 position.textContent=(i+1)+' / '+photos.length;
 position.setAttribute('aria-label','第 '+(i+1)+' 张，共 '+photos.length+' 张');
 prev.setAttribute('aria-disabled',String(i===0));
 next.setAttribute('aria-disabled',String(i===photos.length-1));
 frame.replaceChildren();media(frame,photo,true);
 feedback.textContent='';comment.replaceChildren();paint();setHash(photo.id);
 const hook=window.BlogPhotoComments;
 if(typeof hook==='function'){
  try{const node=hook(photo.id);if(node instanceof Node)comment.append(node)}
  catch{comment.append(el('p','暂时无法加载留言。','gallery-reaction-status'))}
 }
 if(!dialog.open){dialog.showModal();close.focus({preventScroll:true})}
 box.scrollTop=0;
 refreshReactions(photo.id,seq);
}
prev.onclick=()=>{if(opened>0)show(opened-1)};
next.onclick=()=>{if(opened<photos.length-1)show(opened+1)};
close.onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{
 ++dialogSeq;opened=-1;frame.replaceChildren();comment.replaceChildren();setHash(null);
 if(opener?.isConnected)opener.focus({preventScroll:true});
 opener=null;
});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('textarea,input,select,[contenteditable]'))return;
 if(e.key==='ArrowLeft'&&opened>0){e.preventDefault();show(opened-1)}
 if(e.key==='ArrowRight'&&opened<photos.length-1){e.preventDefault();show(opened+1)}
});
window.addEventListener('hashchange',()=>{if(didLoad){if(location.hash.startsWith('#photo='))fromHash();else if(dialog.open)dialog.close()}});
function tile(photo,index){
 const n=button(null,'gallery-mosaic-tile',photo.title?'打开照片：'+photo.title:'打开第 '+(index+1)+' 张照片');
 n.dataset.cols=String(photo.col);n.dataset.rows=String(photo.line);
 const matte=el('div',null,'gallery-tile-media');media(matte,photo,false);n.append(matte);
 if(photo.title)n.append(el('span',photo.title,'gallery-tile-title'));
 n.onclick=()=>show(index,n);
 return n;
}
async function load(){
 status.className='gallery-state';status.textContent='相册加载中…';mosaic.setAttribute('aria-busy','true');
 try{
  const data=await request('/api/gallery');
  if(!Array.isArray(data.photos))throw Error();
  const used=new Set();
  photos=data.photos.map(validPhoto).filter(p=>p&&!used.has(p.id)&&used.add(p.id));
  if(photos.every(p=>p.position!==null&&p.position!==''&&Number.isFinite(Number(p.position))))photos.sort((a,b)=>Number(a.position)-Number(b.position));
  if(photos.length){
   mosaic.replaceChildren(...photos.map(tile));
   status.textContent='';mosaic.hidden=false;
  }else{
   mosaic.hidden=true;status.textContent='相册里还没有照片。';
  }
  didLoad=true;fromHash();
 }catch{
  status.className='gallery-state gallery-state--error';
  status.replaceChildren(el('span','暂时打不开相册。'),button('重试','gallery-state-retry'));
  status.querySelector('button').onclick=load;
 }finally{mosaic.setAttribute('aria-busy','false')}
}
load();
})();
