(()=>{
'use strict';
const icon=document.querySelector('.top-icon[href^="/search/"]');
if(!icon)return;
const bar=icon.closest('.topbar-inner');
if(!bar)return;
const api='https://tian-blog-community.quirky-seal-7554.chatgpt.site';
const unlock=api+'/unlock';
const ver='motion1';
const pause=230;
const dateFmt=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'});
const node=(tag,txt,cls)=>{
 const n=document.createElement(tag);
 if(txt)n.textContent=txt;
 if(cls)n.className=cls;
 return n;
};
const slot=node('div',null,'quick-search-slot');
const panel=node('div',null,'quick-search-panel');
panel.id='quick-search-panel';
const results=node('section',null,'quick-search-dropdown');results.hidden=true;results.setAttribute('aria-label','搜索反馈');
const form=node('form',null,'quick-search-form');
form.setAttribute('role','search');
const input=node('input');input.type='search';input.placeholder='搜索文章';input.setAttribute('aria-label','搜索关键词');
input.autocomplete='off';input.spellcheck=false;input.enterKeyHint='search';input.setAttribute('autocapitalize','off');input.maxLength=100;
input.setAttribute('role','combobox');input.setAttribute('aria-controls','quick-search-results');input.setAttribute('aria-expanded','false');input.setAttribute('aria-autocomplete','list');
const submit=node('button','↵','quick-search-submit');submit.type='submit';submit.setAttribute('aria-label','提交搜索');
form.append(input,submit);form.inert=true;form.setAttribute('aria-hidden','true');
const message=node('p',null,'quick-search-message');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
const list=node('ul',null,'quick-search-results');list.id='quick-search-results';list.setAttribute('role','listbox');list.setAttribute('aria-label','搜索结果');list.hidden=true;
results.append(message,list);
const closeGlyph=node('span','×','quick-search-close');closeGlyph.setAttribute('aria-hidden','true');icon.append(closeGlyph);
icon.before(slot);slot.append(panel);panel.append(form,results,icon);icon.classList.add('quick-search-toggle');
icon.setAttribute('role','button');icon.setAttribute('aria-controls',panel.id);icon.setAttribute('aria-expanded','false');
let request=null, seq=0, timer=null, rendered='', active=-1, links=[], composing=false;
const trim=v=>v.trim();
const pinLike=v=>/^[\p{Nd}\p{Cf}\s-]+$/u.test(v)||/[0-9]{18}/.test(v);
function reset(){
 active=-1;rendered='';links=[];list.replaceChildren();list.hidden=true;
 input.removeAttribute('aria-activedescendant');input.setAttribute('aria-expanded','false');
}
function invalidate(){
 clearTimeout(timer);timer=null;++seq;
 if(request){request.abort();request=null}
 panel.removeAttribute('aria-busy');
}
let opened=false;
function status(text){
 message.textContent=text;message.hidden=!text;
 results.hidden=!text&&list.hidden;
}
function place(){
 if(!opened)return;
 const anchor=slot.getBoundingClientRect(),frame=bar.getBoundingClientRect();
 const v=window.visualViewport, bottom=v?v.offsetTop+v.height:window.innerHeight;
 slot.style.setProperty('--search-available',Math.max(44,anchor.right-frame.left)+'px');
 slot.style.setProperty('--search-results-height',Math.max(84,bottom-anchor.bottom-21)+'px');
}
function toggleLabel(value){
 icon.setAttribute('aria-expanded',String(value));
 const label=value?'关闭搜索':'搜索文章';icon.setAttribute('aria-label',label);icon.title=label;
}
function open(){
 if(opened)return;
 opened=true;place();slot.classList.add('is-open');bar.classList.add('is-searching');
 toggleLabel(true);form.inert=false;form.removeAttribute('aria-hidden');input.focus({preventScroll:true});
 status('');
}
function close(restore){
 if(!opened)return;
 opened=false;invalidate();reset();status('');
 slot.classList.remove('is-open');bar.classList.remove('is-searching');toggleLabel(false);
 if(restore)icon.focus({preventScroll:true});
 else if(form.contains(document.activeElement))document.activeElement.blur();
 form.inert=true;form.setAttribute('aria-hidden','true');input.value='';
}
function safeLink(raw){
 if(typeof raw!=='string')return null;
 try{
  const u=new URL(raw,location.origin);
  if(u.origin!==location.origin||u.protocol!==location.protocol||u.username||u.password)return null;
  u.searchParams.set('v',ver);return u.pathname+u.search+u.hash;
 }catch{return null}
}
function formattedDate(value){
 if(value==null||value==='')return '';
 let ts=value;
 if(typeof value==='number'&&value>0&&value<1e11)ts*=1000;
 const parsed=new Date(ts);
 return Number.isFinite(parsed.valueOf())?dateFmt.format(parsed):'';
}
function render(rows,q){
 reset();
 for(const row of rows.slice(0,12)){
  const href=safeLink(row?.url);
  if(!href||typeof row.title!=='string'||!row.title.trim())continue;
  const item=node('li');item.setAttribute('role','presentation');
  const a=node('a',null,'quick-search-result');a.href=href;a.tabIndex=-1;
  a.id='quick-search-option-'+links.length;a.setAttribute('role','option');a.setAttribute('aria-selected','false');
  const heading=node('span',null,'quick-search-result-heading');
  const created=formattedDate(row.created);
  heading.append(node('strong',row.title.trim().slice(0,120)));
  if(created)heading.append(node('span',created,'quick-search-result-date'));
  a.append(heading);
  if(typeof row.summary==='string'&&row.summary.trim())a.append(node('span',row.summary.trim().slice(0,190),'quick-search-result-summary'));
  item.append(a);list.append(item);links.push(a);
 }
 rendered=q;
 if(!links.length){status('没找到匹配内容。');return}
 list.hidden=false;input.setAttribute('aria-expanded','true');status('找到 '+links.length+' 条结果');
}
function select(index){
 if(!links.length)return;
 active=(index+links.length)%links.length;
 links.forEach((a,i)=>a.setAttribute('aria-selected',String(i===active)));
 input.setAttribute('aria-activedescendant',links[active].id);
 links[active].scrollIntoView({block:'nearest'});
}
async function search(q){
 if(!opened||!q||pinLike(q))return;
 invalidate();
 const generation=seq, ctrl=new AbortController();
 request=ctrl;panel.setAttribute('aria-busy','true');status('正在搜索…');
 const deadline=setTimeout(()=>ctrl.abort(),8500);
 try{
  const res=await fetch(api+'/api/search?s='+encodeURIComponent(q),{
   credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal
  });
  if(!res.ok)throw Error('unavailable');
  const payload=await res.json();
  if(generation!==seq||trim(input.value)!==q||!opened)return;
  if(!Array.isArray(payload.results))throw Error('unavailable');
  render(payload.results,q);
 }catch{
  if(generation===seq&&opened){reset();status('搜索暂时不可用，请重试。')}
 }finally{
  clearTimeout(deadline);
  if(generation===seq){request=null;panel.removeAttribute('aria-busy')}
 }
}
function queue(){
 invalidate();reset();
 const q=trim(input.value);
 if(!q||pinLike(q)){status('');return}
 status('');
 timer=setTimeout(()=>search(q),pause);
}
function submitUnlock(pin){
 close(false);
 const gate=document.createElement('form');gate.method='POST';gate.action=unlock;gate.enctype='application/x-www-form-urlencoded';gate.target='_top';gate.hidden=true;
 const field=document.createElement('input');field.type='hidden';field.name='pin';field.value=pin;
 gate.append(field);document.body.append(gate);
 try{HTMLFormElement.prototype.submit.call(gate)}finally{field.value='';gate.remove()}
}
form.addEventListener('submit',e=>{
 e.preventDefault();if(composing)return;
 const q=trim(input.value);
 if(/^[0-9]{18}$/.test(q)){input.value='';submitUnlock(q);return;}
 if(!q){status('请输入搜索关键词。');input.focus();return}
 if(pinLike(q)){status('请输入包含文字的关键词。');return}
 if(active>=0&&rendered===q&&links[active]){location.assign(links[active].href);return}
 reset();search(q);
});
input.addEventListener('input',()=>{if(!composing)queue()});
input.addEventListener('compositionstart',()=>{composing=true;invalidate();reset()});
input.addEventListener('compositionend',()=>{composing=false;queue()});
input.addEventListener('keydown',e=>{
 if(composing||e.isComposing||e.keyCode===229)return;
 if(e.key==='ArrowDown'&&links.length){e.preventDefault();select(active+1)}
 if(e.key==='ArrowUp'&&links.length){e.preventDefault();select(active<0?links.length-1:active-1)}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&opened&&!composing&&!e.isComposing){e.preventDefault();close(true)}
},true);
icon.addEventListener('click',e=>{
 if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();if(!opened)open();else close(true);
});
icon.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();if(opened)close(true);else open()}});
document.addEventListener('pointerdown',e=>{
 if(opened&&!panel.contains(e.target)&&!icon.contains(e.target))close(false);
});
document.addEventListener('focusin',e=>{
 if(opened&&!panel.contains(e.target)&&!icon.contains(e.target))close(false);
});
window.addEventListener('resize',place,{passive:true});
window.addEventListener('scroll',place,{passive:true});
window.visualViewport?.addEventListener('resize',place,{passive:true});
window.visualViewport?.addEventListener('scroll',place,{passive:true});
window.addEventListener('pagehide',()=>close(false));
})();
