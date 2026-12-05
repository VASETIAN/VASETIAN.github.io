(()=>{const r=document.documentElement,q=matchMedia('(prefers-color-scheme:dark)'),btn=document.getElementById('site-theme');if(!btn)return;
function sync(){const dark=r.dataset.theme==='dark';document.body.classList.toggle('light-mode',!dark);const title=dark?'切换到浅色模式':'切换到深色模式';btn.setAttribute('aria-label',title);btn.setAttribute('title',title);btn.setAttribute('aria-pressed',String(dark));const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=dark?'#10131a':'#eff2f6'}
sync();
btn.addEventListener('click',()=>{const t=r.dataset.theme==='dark'?'light':'dark';r.dataset.theme=t;r.dataset.themeExplicit='1';try{localStorage.setItem('tian-theme-v2',t)}catch{}sync()});
q.addEventListener?.('change',e=>{if(!r.dataset.themeExplicit){r.dataset.theme=e.matches?'dark':'light';sync()}});
addEventListener('storage',e=>{if(e.key==='tian-theme-v2'&&['light','dark'].includes(e.newValue)){r.dataset.theme=e.newValue;r.dataset.themeExplicit='1';sync()}});
addEventListener('pageshow',()=>{try{const t=localStorage.getItem('tian-theme-v2');if(t==='dark'||t==='light')r.dataset.theme=t}catch{}sync()});
})();
