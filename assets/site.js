const btn=document.querySelector('[data-theme-button]');
const isDark=()=>document.documentElement.dataset.theme ? document.documentElement.dataset.theme==='dark' : matchMedia('(prefers-color-scheme: dark)').matches;
function sync(){const d=isDark();btn.setAttribute('aria-pressed',String(d));btn.title=d?'切换到浅色':'切换到深色';btn.setAttribute('aria-label',btn.title);document.querySelector('meta[name=theme-color]').content=d?'#111220':'#f1f2f8'}
btn?.addEventListener('click',()=>{const t=isDark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('tian-theme',t)}catch{}sync()});if(btn){sync();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',sync)}
const filters=[...document.querySelectorAll('[data-filter]')],q=document.querySelector('[data-search]'),rows=[...document.querySelectorAll('[data-post]')],empty=document.querySelector('[data-empty]');let active='全部';
function refresh(){let count=0;let query=q.value.trim().toLocaleLowerCase();for(const r of rows){const show=(active==='全部'||r.dataset.kind===active)&&(!query||r.dataset.title.toLocaleLowerCase().includes(query));r.hidden=!show;if(show)count++}empty.hidden=count!==0}
for(const f of filters)f.addEventListener('click',()=>{active=f.dataset.filter;for(const b of filters)b.setAttribute('aria-pressed',String(b===f));refresh()});q?.addEventListener('input',refresh);
