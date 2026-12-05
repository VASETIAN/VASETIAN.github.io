(()=>{
'use strict';
const API='https://tian-blog-community.quirky-seal-7554.chatgpt.site';
const VERSION='studio1';
const SESSION='tian-studio-session-v1',HANDOFF='tian-studio-handoff-v1';
const BODY_LIMITS={article:24000,diary:4000}, TITLE_LIMIT=100, IMAGE_LIMIT=120000;
const OPAQUE=/^[A-Za-z0-9_-]{32,192}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const hash=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e;};
const button=(label,cls='studio-button')=>{const b=node('button',label,cls);b.type='button';return b;};
function read(key){try{return sessionStorage.getItem(key)}catch{return null}}
function stash(key,value){try{sessionStorage.setItem(key,value);return true}catch{return false}}
function remove(key){try{sessionStorage.removeItem(key)}catch{}}
let token=read(SESSION),owner=false,checking=null,dialog,editing=null,dialogTitle,form,fieldTitle,fieldBody,file,imageView,removeImage,preview,status,actions;
let generation=0,saving=false,loadingImage=false;
function notice(message){
 const target=document.querySelector('main')||document.body;
 let el=target.querySelector('.studio-notice');
 if(!el){el=node('p',null,'studio-notice');el.setAttribute('role','status');target.prepend(el);}
 el.textContent=message;
}
async function api(path,{data,auth=true,method=data?'POST':'GET'}={}){
 const headers={};
 if(data)headers['Content-Type']='application/json';
 if(auth&&token)headers.Authorization='Bearer '+token;
 const response=await fetch(API+path,{method,headers,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),...(data?{body:JSON.stringify(data)}:{})});
 const d=await response.json().catch(()=>null);
 if(!response.ok){const e=new Error(d?.error||'暂时无法连接发布服务。');e.status=response.status;throw e;}
 return d;
}
function clearOwner(){
 owner=false;token=null;remove(SESSION);generation++;
 document.querySelectorAll('[data-studio-control]').forEach(e=>e.remove());
 if(dialog?.open){saveDraft();dialog.close();}
}
function setControls(){
 if(!owner)return;
 const home=document.querySelector('body.page-home #writing');
 const space=document.querySelector('.space-layout .space-heading');
 const host=home||space;
 if(host&&!host.querySelector('.studio-write')){
  const wrap=node('div',null,'studio-write');wrap.dataset.studioControl='';
  const write=button(home?'写文章':'发日记','studio-button studio-primary');
  write.addEventListener('click',()=>open({type:home?'article':'diary'}));
  wrap.append(write);const heading=home?.querySelector('.section-heading');if(heading)heading.after(wrap);else host.append(wrap);
 }
 const top=document.querySelector('.topbar .top-actions');
 if(top&&!top.querySelector('.studio-logout')){
  const logout=button('退出博主模式','studio-button studio-logout');logout.dataset.studioControl='';
  logout.addEventListener('click',async()=>{
   if(logout.disabled)return;
   logout.disabled=true;
   try{await api('/api/studio/logout',{method:'POST'});clearOwner();}
   catch(error){
    if(error.status===401||error.status===403){clearOwner();return;}
    notice('未能退出博主模式，请稍后重试。');logout.disabled=false;
   }
  });top.prepend(logout);
 }
 document.querySelectorAll('[data-studio-edit][data-studio-type]').forEach(entry=>{
  if(entry.querySelector('.studio-edit-control'))return;
  const id=entry.dataset.studioEdit,type=entry.dataset.studioType;
  if(!id||!['article','diary'].includes(type))return;
  const edit=button('编辑','studio-button studio-edit-control');edit.dataset.studioControl='';
  edit.addEventListener('click',()=>{
   const img=entry.querySelector('.studio-entry-image');
   const value=img?.getAttribute('src')||img?.querySelector('img')?.getAttribute('src');
   const body=entry.querySelector('.studio-entry-body');
   open({id,type,title:entry.dataset.studioTitle||entry.querySelector('h1,h2,h3')?.textContent||'',body:body?.innerText||'',image:validImage(value)?value:undefined});
  });
  (entry.querySelector('[data-studio-edit-target]')||entry).append(edit);
 });
}
window.BlogStudio=Object.freeze({refresh:setControls});
async function verify(){
 if(checking)return checking;
 if(!OPAQUE.test(token||'')){clearOwner();return false;}
 const run=generation;
 checking=(async()=>{
  try{
   const d=await api('/api/studio/me');
   if(run!==generation)return false;
   if(d?.owner!==true){clearOwner();return false;}
   owner=true;setControls();return true;
  }catch(e){
   if(run===generation&&(e.status===401||e.status===403))clearOwner();
   return false;
  }finally{checking=null;}
 })();
 return checking;
}
async function signIn(url){
 const state=random(16),verifier=random(32),dest=url.pathname==='/space/'?'space':'home';
 const value=JSON.stringify({state,verifier,dest});
 if(!stash(HANDOFF,value))throw Error('浏览器无法保存登录状态，请允许站点数据后重试。');
 url.searchParams.delete('studio');history.replaceState(history.state,'',url.href);
 location.assign(API+'/studio?'+new URLSearchParams({challenge:await hash(verifier),state,dest}));
}
async function initiate(){
 const url=new URL(location.href);
 if(url.hash.startsWith('#studio=')){
  const response=new URLSearchParams(url.hash.slice(1));
  let saved;try{saved=JSON.parse(read(HANDOFF)||'null')}catch{}
  remove(HANDOFF);
  url.hash='';url.searchParams.delete('studio');history.replaceState(history.state,'',url.href);
  const code=response.get('studio'),state=response.get('state');
  const dest=url.pathname==='/space/'?'space':url.pathname==='/'?'home':'';
  if(!/^[a-f0-9]{64}$/.test(code||'')||!saved||saved.state!==state||saved.dest!==dest||!/^[a-f0-9]{64}$/.test(saved.verifier||'')){
   notice('登录链接已失效。请用原来的浏览器标签页重新进入博主模式。');return;
  }
  try{
   const d=await api('/api/studio/exchange',{auth:false,data:{code,verifier:saved.verifier}});
   if(!OPAQUE.test(d?.token||'')||!stash(SESSION,d.token))throw Error('登录未完成，请重新进入博主模式。');
   token=d.token;
   if(!await verify())notice('暂时无法确认博主身份，请刷新一次或重新登录。');
  }catch(e){notice(e.message||'登录未完成，请重新进入博主模式。');}
  return;
 }
 if(url.searchParams.get('studio')==='1'&&['/','/space/'].includes(url.pathname)){
  if(await verify()){url.searchParams.delete('studio');history.replaceState(history.state,'',url.href);return;}
  try{await signIn(url)}catch(e){notice(e.message||'无法开始登录，请重试。');}
  return;
 }
 await verify();
}
const validImage=value=>typeof value==='string'&&value.length<=IMAGE_LIMIT&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
function draftKey(){return 'tian-studio-draft-v1:'+editing.type+':'+(editing.id||'new');}
function saveDraft(){
 if(!editing||!fieldTitle)return;
 stash(draftKey(),JSON.stringify({title:fieldTitle.value,body:fieldBody.value,image:editing.image,changed:editing.imageChanged}));
}
function patchImage(){
 if(editing.image){imageView.src=editing.image;imageView.hidden=false;}
 else{imageView.removeAttribute('src');imageView.hidden=true;}
 removeImage.hidden=!editing.image;
}
async function jpeg(source){
 if(!source||source.size>15*1024*1024||!['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif','image/gif'].includes(source.type))throw Error('请选择 15 MB 以内的图片。');
 const url=URL.createObjectURL(source);
 try{
  const image=new Image();image.src=url;
  await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)return null;
  const canvas=document.createElement('canvas'),draw=canvas.getContext('2d',{alpha:false});
  if(!draw)throw Error('浏览器暂时无法处理这张图片。');
  for(const max of [1300,960,720,540,400]){
   const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
   draw.fillStyle='#fff';draw.fillRect(0,0,canvas.width,canvas.height);draw.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.82,.68,.52]){
    const converted=canvas.toDataURL('image/jpeg',quality);
    if(validImage(converted))return converted;
   }
  }
  throw Error('图片压缩后仍然过大，请选一张小一点的图。');
 }finally{URL.revokeObjectURL(url);}
}
function setSaving(value){
 saving=value;
 fieldTitle.disabled=fieldBody.disabled=file.disabled=removeImage.disabled=value;
 actions.querySelectorAll('button').forEach(b=>b.disabled=value);
}
function showPreview(){
 if(!form.reportValidity())return;
 const t=fieldTitle.value.trim(),b=fieldBody.value.trim();
 if(!t||!b){status.textContent='请填写标题和正文。';return;}
 preview.replaceChildren(node('h3',t),node('p',b));
 if(editing.image){const photo=node('img');photo.alt='预览配图';photo.src=editing.image;preview.append(photo);}
 preview.hidden=false;preview.focus();
}
function createDialog(){
 dialog=node('dialog',null,'studio-dialog');dialog.setAttribute('aria-labelledby','studio-heading');
 dialogTitle=node('h2');dialogTitle.id='studio-heading';
 form=node('form');
 fieldTitle=node('input');fieldTitle.type='text';fieldTitle.required=true;fieldTitle.maxLength=TITLE_LIMIT;fieldTitle.autocomplete='off';
 fieldBody=node('textarea');fieldBody.required=true;fieldBody.rows=8;
 file=node('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif';
 imageView=node('img');imageView.alt='当前配图';imageView.hidden=true;
 removeImage=button('移除图片');
 const titleLabel=node('label','标题','studio-field');titleLabel.append(fieldTitle);
 const bodyLabel=node('label','正文','studio-field');bodyLabel.append(fieldBody);
 const photoLabel=node('label','配图（选填）','studio-field');photoLabel.append(file);
 const imageGroup=node('div',null,'studio-photo');imageGroup.append(imageView,removeImage);
 preview=node('section',null,'studio-preview');preview.tabIndex=-1;preview.setAttribute('aria-label','内容预览');preview.hidden=true;
 status=node('p',null,'studio-status');status.setAttribute('role','status');
 actions=node('div',null,'studio-actions');const close=button('关闭'),see=button('预览'),submit=button('发布','studio-button studio-primary');submit.type='submit';
 close.onclick=()=>{if(saving||loadingImage)return;saveDraft();dialog.close()};
 see.onclick=showPreview;
 actions.append(close,see,submit);
 form.append(titleLabel,bodyLabel,photoLabel,imageGroup,preview,status,actions);
 dialog.append(dialogTitle,node('p','草稿只保存在当前标签页，发布后读者才能看到。','studio-help'),form);
 document.body.append(dialog);
 [fieldTitle,fieldBody].forEach(f=>f.oninput=()=>{saveDraft();preview.hidden=true;status.textContent='';});
 removeImage.onclick=()=>{editing.image='';editing.imageChanged=true;file.value='';preview.hidden=true;patchImage();saveDraft();};
 file.onchange=async()=>{
  if(!file.files?.length||loadingImage)return;
  loadingImage=true;submit.disabled=true;status.textContent='正在压缩图片…';
  try{
   const encoded=await jpeg(file.files[0]);if(!encoded)throw Error('读不出这张图片。');
   editing.image=encoded;editing.imageChanged=true;patchImage();preview.hidden=true;saveDraft();status.textContent='';
  }catch(e){status.textContent=e.message||'图片暂时无法读取。';}
  finally{loadingImage=false;submit.disabled=false;file.value='';}
 };
 dialog.addEventListener('cancel',ev=>{if(saving||loadingImage)ev.preventDefault();else saveDraft();});
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(saving||loadingImage||!owner)return;
  const title=fieldTitle.value.trim(),body=fieldBody.value.trim();
  if(!title||!body){status.textContent='请填写标题和正文。';return;}
  saveDraft();status.textContent='正在保存…';setSaving(true);
  const payload={type:editing.type,title,body,...(editing.id?{id:editing.id}:{}),...(editing.imageChanged?{image:editing.image||''}:{})};
  try{
   const result=await api('/api/studio/save',{data:payload});
   if(!result||typeof result.id!=='string'||!result.id)throw Error('暂未确认保存结果。请先在列表检查是否已经发布。');
   remove(draftKey());dialog.close();
   if(editing.type==='diary'){location.assign('/space/?v='+VERSION);return;}
   if(editing.id?.startsWith('legacy:')){location.reload();return;}
   location.assign('/read/?'+new URLSearchParams({v:VERSION,id:result.id}));
  }catch(e){
   if(e.status===401||e.status===403){clearOwner();notice('博主身份已失效，草稿已保留。请重新登录后继续。');}
   else status.textContent=e.message||'暂未确认保存结果。请先在列表检查是否已经发布。';
  }finally{setSaving(false);}
 };
}
function open(record){
 if(!owner)return;
 if(!dialog)createDialog();
 editing={...record,image:record.image||'',imageChanged:false};
 const limit=BODY_LIMITS[record.type];fieldBody.maxLength=limit;
 let draft;try{draft=JSON.parse(read(draftKey())||'null')}catch{}
 if(draft){
  editing.title=typeof draft.title==='string'?draft.title.slice(0,TITLE_LIMIT):editing.title;
  editing.body=typeof draft.body==='string'?draft.body.slice(0,limit):editing.body;
  if(draft.changed){editing.image=validImage(draft.image)?draft.image:'';editing.imageChanged=true;}
 }
 const label=record.type==='article'?'文章':'日记';
 dialogTitle.textContent=(record.id?'编辑':'写')+label;
 actions.querySelector('button[type="submit"]').textContent=record.id?'保存修改':'发布'+label;
 form.reset();
 fieldTitle.value=editing.title||'';fieldBody.value=editing.body||'';
 preview.hidden=true;preview.replaceChildren();
 patchImage();status.textContent=draft?'已恢复草稿。':'';setSaving(false);
 dialog.showModal();fieldTitle.focus();
}
addEventListener('pageshow',e=>{if(e.persisted)verify();});
initiate();
})();
