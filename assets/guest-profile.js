(()=>{
'use strict';
const key='tian-guest-profile-v1';
const presets=['🌿','🌙','🐈','☕','🏔️','🎨'];
let current={name:'',avatar:''};
const controls=new Set();
const node=(tag,txt,cls)=>{
 const x=document.createElement(tag);
 if(txt)x.textContent=txt;
 if(cls)x.className=cls;
 return x;
};
const reserved=t=>/^(博主|楼主|站长|管理员|作者|owner|admin|moderator)$/iu.test(t.normalize('NFKC').replace(/[\s\p{Cf}]/gu,''));
const rawName=t=>typeof t==='string'?t.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,20).replace(/[\uD800-\uDBFF]$/u,''):'';
const safeName=t=>{const s=rawName(t);return reserved(s)?'':s};
const safeAvatar=t=>typeof t==='string'&&(/^(preset:[1-6])$/.test(t)||(t.length<=12000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(t)))?t:'';
const parse=raw=>{
 try{const p=JSON.parse(raw);return {name:safeName(p?.name),avatar:safeAvatar(p?.avatar)}}
 catch{return {name:'',avatar:''}}
};
try{current=parse(localStorage.getItem(key))}catch{}
function persist(p,source){
 current={name:safeName(p.name),avatar:safeAvatar(p.avatar)};
 try{localStorage.setItem(key,JSON.stringify(current))}catch{}
 for(const c of controls)c.redraw(c===source);
}
window.addEventListener('storage',event=>{
 if(event.key!==key)return;
 current=parse(event.newValue);
 for(const c of controls)c.redraw();
});
function avatarView(value){
 const a=safeAvatar(value);
 if(!a)return null;
 if(a.startsWith('preset:')){
  const i=Number(a.slice(7))-1;
  const chip=node('span',presets[i],'guest-avatar guest-avatar--preset');
  chip.dataset.preset=String(i+1);chip.setAttribute('aria-hidden','true');return chip;
 }
 const img=node('img',null,'guest-avatar');
 img.src=a;img.alt='';img.width=24;img.height=24;img.decoding='async';
 img.addEventListener('error',()=>img.remove(),{once:true});
 return img;
}
function identity(who,avatar){
 const x=node('span',null,'guest-identity'),pic=avatarView(avatar);
 if(pic)x.append(pic);
 x.append(node('strong',typeof who==='string'&&who?who:'匿名网友'));
 return x;
}
function makeAvatar(file){
 return new Promise((resolve,reject)=>{
  if(!file||file.size>8*1024*1024||!/^image\/(?:jpeg|png|gif|webp|avif|heic|heif)$/i.test(file.type)){
   reject(new Error('请选择不超过 8 MB 的照片。'));return;
  }
  const url=URL.createObjectURL(file),img=new Image();
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('暂时读不了这张图片，请换一张。'))};
  img.onload=()=>{
   try{
    const size=Math.min(img.naturalWidth,img.naturalHeight);
    if(!size)throw Error();
    const cvs=document.createElement('canvas');cvs.width=cvs.height=64;
    const ctx=cvs.getContext('2d');ctx.fillStyle='#f6f3ee';ctx.fillRect(0,0,64,64);
    ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,64,64);
    const jpg=cvs.toDataURL('image/jpeg',.75);
    if(!safeAvatar(jpg))throw Error();
    resolve(jpg);
   }catch{reject(new Error('没能生成头像，请换一张。'))}
   finally{URL.revokeObjectURL(url)}
  };
  img.src=url;
 });
}
function mount(form){
 if(form.querySelector('.guest-profile'))return form.querySelector('.guest-profile');
 const wrap=node('details',null,'guest-profile');
 const summary=node('summary',null,'guest-profile-summary');
 const hint=node('span',null,'guest-profile-current');
 summary.append(node('span','昵称与头像（选填）'),hint);
 const row=node('div',null,'guest-profile-fields');
 const preview=node('div',null,'guest-profile-preview');
 const note=node('p','设置保存在此浏览器，发送后会随这条留言公开。','guest-profile-note');
 const err=node('p',null,'guest-profile-error');err.setAttribute('role','status');
 const label=node('label','昵称','guest-profile-nickname');
 const name=node('input');name.type='text';name.maxLength=20;name.placeholder='不填就显示匿名网友';name.autocomplete='off';label.append(name);
 const group=node('div',null,'guest-profile-avatars');group.setAttribute('role','group');group.setAttribute('aria-label','头像预设');
 const choices=presets.map((icon,i)=>{
  const b=node('button',icon,'guest-profile-preset');b.type='button';b.setAttribute('aria-label',['绿叶','月亮','猫','咖啡','山峰','调色盘'][i]+'头像');
  b.onclick=()=>{++revision;err.textContent='';persist({...current,avatar:current.avatar===('preset:'+(i+1))?'':'preset:'+(i+1)},ctl)};
  group.append(b);return b;
 });
 const actions=node('div',null,'guest-profile-actions');
 const upload=node('label','上传照片','guest-profile-upload');
 const photo=node('input');photo.type='file';photo.accept='image/jpeg,image/png,image/gif,image/webp,image/avif,image/heic,image/heif';upload.append(photo);
 const reset=node('button','清除名片','guest-profile-reset');reset.type='button';
 actions.append(upload,reset);
 let revision=0;
 const redraw=keep=>{
  if(!keep)name.value=current.name;
  preview.replaceChildren(identity(current.name||'匿名网友',current.avatar));
  hint.textContent=current.name|| (current.avatar?'已设头像':'默认匿名');
  for(let i=0;i<choices.length;i++)choices[i].setAttribute('aria-pressed',String(current.avatar==='preset:'+(i+1)));
  reset.hidden=!current.name&&!current.avatar;
 };
 const ctl={redraw};
 name.oninput=()=>{
  const invalid=reserved(rawName(name.value));
  err.textContent=invalid?'此称呼留给站方，请换个昵称。':'';
  persist({...current,name:invalid?'':name.value},ctl);
 };
 reset.onclick=()=>{++revision;err.textContent='';persist({name:'',avatar:''});name.focus()};
 photo.onchange=async()=>{
  const file=photo.files?.[0];photo.value='';if(!file)return;
  const mine=++revision;
  err.textContent='正在处理照片…';
  try{
   const avatar=await makeAvatar(file);
   if(mine===revision){persist({...current,avatar},ctl);err.textContent='头像已保存在此浏览器。'}
  }catch(e){if(mine===revision)err.textContent=e.message}
 };
 row.append(label,group,actions,preview,note,err);wrap.append(summary,row);
 const anchor=form.querySelector('.comment-controls');
 if(anchor)anchor.before(wrap);else form.append(wrap);
 controls.add(ctl);redraw();return wrap;
}
window.BlogGuestProfile=Object.freeze({mount,read:()=>({...current}),identity});
})();
