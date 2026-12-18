import {api,imageUrl,eq} from './hope-api.js';
const $=id=>document.getElementById(id);
let token='', moments=[], timer=0;
function node(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n}
function say(id,text){$(id).textContent=text}
function busy(form,on){form.querySelectorAll('button').forEach(b=>b.disabled=on)}
function action(text,fn){const b=node('button',text,'secondary');b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){say('comments-status','Үйлдэл амжилтгүй: '+e.message)}finally{b.disabled=false}});return b}
async function load(){
  moments=await api('/rest/v1/hope_moments?select=id,title,story,image_path,legacy,published,created_at&order=created_at.desc',{token});
  const list=$('posts');list.replaceChildren();
  let managed=moments.filter(p=>!p.legacy);if(!managed.length)list.append(node('p','Шинэ нийтлэл байхгүй.','muted'));
  for(const p of managed){
    const card=node('div',undefined,'entry');const src=imageUrl(p.image_path);if(src){const img=node('img');img.src=src;img.alt=p.title;img.loading='lazy';card.append(img)}
    card.append(node('span',p.published?'Нийтэлсэн':'Нуусан','pill'));
    const t=node('input');t.value=p.title;t.maxLength=100;t.setAttribute('aria-label','Гарчиг');
    const s=node('textarea');s.value=p.story;s.maxLength=8000;s.setAttribute('aria-label','Түүх');
    const controls=node('div',undefined,'actions');
    controls.append(action('Хадгалах',async()=>{if(!t.value.trim())return;await api('/rest/v1/hope_moments?id='+eq(p.id),{token,method:'PATCH',body:{title:t.value.trim(),story:s.value.trim()}});await load()}));
    controls.append(action(p.published?'Нуух':'Дахин нийтлэх',async()=>{await api('/rest/v1/hope_moments?id='+eq(p.id),{token,method:'PATCH',body:{published:!p.published}});await load()}));
    card.append(t,s,controls);list.append(card);
  }
  await loadComments();
}
async function loadComments(){
  const filter=$('filter').value;const rows=await api('/rest/v1/hope_comments?select=id,moment_id,name,body,status,created_at&order=created_at.desc&limit=200'+(filter==='all'?'':'&status='+eq(filter)),{token});
  const list=$('comments');list.replaceChildren();say('comments-status',rows.length+' сэтгэгдэл');
  for(const c of rows){
    const card=node('div',undefined,'entry');card.append(node('span',(moments.find(p=>p.id===c.moment_id)?.title||c.moment_id)+' · '+({pending:'Шинэ',approved:'Нийтэлсэн',rejected:'Нуусан'}[c.status]),'pill'),node('h3',c.name||'Зочин'),node('p',c.body));
    const controls=node('div',undefined,'actions');
    if(c.status!=='approved')controls.append(action('Нийтлэх',async()=>{await api('/rest/v1/hope_comments?id='+eq(c.id),{token,method:'PATCH',body:{status:'approved'}});await loadComments()}));
    if(c.status!=='rejected')controls.append(action('Нуух',async()=>{await api('/rest/v1/hope_comments?id='+eq(c.id),{token,method:'PATCH',body:{status:'rejected'}});await loadComments()}));
    controls.append(action('Устгах',async()=>{if(!confirm('Энэ сэтгэгдлийг бүр мөсөн устгах уу?'))return;await api('/rest/v1/hope_comments?id='+eq(c.id),{token,method:'DELETE'});await loadComments()}));card.append(controls);list.append(card)
  }
}
function signOut(){token='';clearTimeout(timer);$('dashboard').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;$('posts').replaceChildren();$('comments').replaceChildren();moments=[]}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;busy(form,true);say('login-status','Нэвтэрч байна...');try{
  const result=await api('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('email').value.trim(),password:$('password').value}});
  $('password').value='';token=result.access_token;if(!token)throw Error('Нэвтэрч чадсангүй.');
  const allowed=await api('/rest/v1/hope_admins?select=user_id',{token});if(!allowed.length){signOut();throw Error('Админ эрх хараахан тохируулаагүй байна.')}
  $('login-panel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;timer=setTimeout(()=>{signOut();say('login-status','Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.')},Math.max(60,(result.expires_in||3600)-30)*1000);await load();say('login-status','');
}catch(e){signOut();say('login-status',e.message)}finally{$('password').value='';busy(form,false)}});
$('logout').addEventListener('click',async()=>{try{if(token)await api('/auth/v1/logout',{token,method:'POST'})}catch(e){}finally{signOut()}});
async function resize(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG, PNG эсвэл WEBP зураг сонгоно уу.');const bmp=await createImageBitmap(file);const scale=Math.min(1,1800/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);bmp.close();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));if(!blob||blob.size>3145728)throw Error('Зураг хэт том байна.');return blob}
$('post-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;busy(f,true);say('post-status','Зургийг бэлдэж байна...');try{const blob=await resize($('photo').files[0]);const id=crypto.randomUUID();const path=id+'.jpg';say('post-status','Нийтэлж байна...');await api('/storage/v1/object/hope-photos/'+encodeURIComponent(path),{token,method:'POST',body:blob,headers:{'Content-Type':'image/jpeg','x-upsert':'false'}});try{await api('/rest/v1/hope_moments',{token,method:'POST',body:{id,title:$('title').value.trim(),story:$('story').value.trim(),image_path:path}})}catch(err){try{await api('/storage/v1/object/hope-photos/'+encodeURIComponent(path),{token,method:'DELETE'})}catch{}throw err}f.reset();say('post-status','Нийтлэгдлээ.');await load()}catch(e){say('post-status','Нийтэлж чадсангүй: '+e.message)}finally{busy(f,false)}});
$('refresh').addEventListener('click',()=>load().catch(e=>say('comments-status',e.message)));
$('filter').addEventListener('change',()=>loadComments().catch(e=>say('comments-status',e.message)));
