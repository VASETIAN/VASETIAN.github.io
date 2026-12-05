(()=>{
const root=document.documentElement, theme=document.getElementById('site-theme'), medium=matchMedia('(prefers-color-scheme:dark)');
function syncTheme(){
 const dark=root.dataset.theme==='dark',txt=dark?'切换到浅色模式':'切换到深色模式';
 theme.setAttribute('aria-label',txt);theme.title=txt;theme.setAttribute('aria-pressed',dark?'true':'false');
 document.querySelector('meta[name="theme-color"]').content=dark?'#121212':'#fbfaf8';
}
function remember(value){try{localStorage.setItem('tian-theme-v2',value)}catch{}}
syncTheme();
theme.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';root.dataset.themeExplicit='1';remember(root.dataset.theme);syncTheme()});
medium.addEventListener?.('change',e=>{if(!root.dataset.themeExplicit){root.dataset.theme=e.matches?'dark':'light';syncTheme()}});
addEventListener('pageshow',()=>{try{const value=localStorage.getItem('tian-theme-v2');if(['dark','light'].includes(value)){root.dataset.theme=value;root.dataset.themeExplicit='1'}}catch{}syncTheme()});
addEventListener('storage',e=>{if(e.key==='tian-theme-v2'&&['dark','light'].includes(e.newValue)){root.dataset.theme=e.newValue;root.dataset.themeExplicit='1';syncTheme()}});
const dock=document.querySelector('.glass-dock'), links=Array.from(dock.querySelectorAll('.dock-link'));
const original=Number(dock.dataset.active);let gesture=null, ignoreClick=0, leaving=false;
function bounds(){const a=links[0].getBoundingClientRect();return {left:a.left,w:a.width};}
function select(index){dock.style.setProperty('--dock-index',String(index));dock.style.removeProperty('--dock-x');links.forEach(x=>x.classList.remove('drag-target'));}
function reset(){gesture=null;dock.classList.remove('is-dragging');select(original);}
function choose(x){const b=bounds();return Math.max(0,Math.min(links.length-1,Math.floor((x-b.left)/b.w)));}
dock.addEventListener('dragstart',e=>e.preventDefault());
dock.addEventListener('pointerdown',e=>{if(!e.isPrimary||leaving||(e.pointerType==='mouse'&&e.button!==0))return;const a=e.target.closest('.dock-link');if(!a)return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
dock.addEventListener('pointermove',e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
 if(!gesture.moved){if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*.9)return;gesture.moved=true;dock.setPointerCapture(e.pointerId);dock.classList.add('is-dragging');}
 const b=bounds(),x=Math.max(0,Math.min(b.w*(links.length-1),e.clientX-b.left-b.w/2));dock.style.setProperty('--dock-x',x+'px');
 const i=choose(e.clientX);links.forEach((a,j)=>a.classList.toggle('drag-target',j===i));
});
dock.addEventListener('pointerup',e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const moved=gesture.moved;gesture=null;
 if(!moved)return;
 ignoreClick=performance.now()+360;dock.classList.remove('is-dragging');const i=choose(e.clientX);select(i);
 if(dock.hasPointerCapture(e.pointerId))dock.releasePointerCapture(e.pointerId);
 if(i!==original){leaving=true;let delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:135;setTimeout(()=>location.assign(links[i].href),delay);}
});
dock.addEventListener('pointercancel',reset);dock.addEventListener('lostpointercapture',e=>{if(e.target===dock&&gesture?.id===e.pointerId)reset()});
dock.addEventListener('pointerleave',()=>{if(gesture&&!gesture.moved)reset()});
dock.addEventListener('click',e=>{if(e.detail!==0&&(leaving||performance.now()<ignoreClick)){e.preventDefault();e.stopImmediatePropagation();}},true);
dock.addEventListener('keydown',e=>{
 const p=links.indexOf(e.target);if(p<0)return;let i;
 if(e.key==='ArrowRight')i=(p+1)%links.length;else if(e.key==='ArrowLeft')i=(p+links.length-1)%links.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=links.length-1;else return;
 e.preventDefault();links[i].focus();
});
addEventListener('pageshow',()=>{leaving=false;ignoreClick=0;reset()});
const out=document.getElementById('search-results'),info=document.getElementById('search-info'),input=document.querySelector('.local-search input[type=search]');if(!out||!input)return;
const service='https://tian-blog-community.quirky-seal-7554.chatgpt.site';
const PIN=/^\d{18}$/;
const search=input.form;
let unlocking=false;
search.addEventListener('submit',e=>{
 const value=input.value.trim();if(!PIN.test(value))return;
 e.preventDefault();if(unlocking)return;unlocking=true;
 // A top-level POST starts the session on the service's own domain. Never put the password in a URL.
 const f=document.createElement('form');f.method='post';f.action=service+'/unlock';f.hidden=true;f.autocomplete='off';
 const field=document.createElement('input');field.type='hidden';field.name='pin';field.value=value;f.append(field);
 input.value='';document.body.append(f);
 HTMLFormElement.prototype.submit.call(f);
});
const u=new URL(location.href);let q=u.searchParams.get('s')?.trim()||'';
if(PIN.test(q)){u.searchParams.delete('s');history.replaceState(null,'',u.href);q=''}
input.value=q;if(!q){info.textContent='输入关键词，搜索已发布的文章。';return}
fetch(service+'/api/search?s='+encodeURIComponent(q.slice(0,80)),{credentials:'omit',signal:AbortSignal.timeout(11000)}).then(r=>{if(!r.ok)throw Error('search');return r.json()}).then(({results:found})=>{
 info.textContent=found.length?'找到 '+found.length+' 篇文章。':'没有找到文章，试试别的关键词。';
 for(const x of found){const li=document.createElement('li'),a=document.createElement('a'),h=document.createElement('strong'),d=document.createElement('time'),p=document.createElement('p');const target=new URL(x.url,location.origin);if(target.origin!==location.origin)continue;target.searchParams.set('v','reading1');a.href=target.href;h.textContent=x.title;d.dateTime=new Date(x.created).toISOString();d.textContent=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeZone:'Asia/Shanghai'}).format(new Date(x.created));p.textContent=x.summary;a.append(h,d);if(x.summary)a.append(p);li.append(a);out.append(li)}
}).catch(()=>{info.textContent='搜索暂不可用，可以回首页浏览文章。'});
})();
