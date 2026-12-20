import {api,imageUrl,eq} from './hope-api.js';
const $=id=>document.getElementById(id);
let token='', moments=[], timer=0;
function node(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n}
function say(id,text){$(id).textContent=text}
function busy(form,on){form.querySelectorAll('button').forEach(b=>b.disabled=on)}
function action(text,fn){const b=node('button',text,'secondary');b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){say('comments-status','Үйлдэл амжилтгүй: '+e.message)}finally{b.disabled=false}});return b}
async function load(){
  moments=await api('/rest/v1/hope_moments?select=id,title,story,image_path,additional_image_paths,legacy,published,created_at&order=created_at.desc',{token});
  const list=$('posts');list.replaceChildren();
  let managed=moments.filter(p=>!p.legacy);if(!managed.length)list.append(node('p','Шинэ нийтлэл байхгүй.','muted'));
  for(const p of managed){
    const card=node('div',undefined,'entry');const pics=node('div',undefined,'photo-grid');const allPaths=[p.image_path,...(p.additional_image_paths||[])];for(const path of allPaths.slice(0,4)){const src=imageUrl(path);if(src){const img=node('img');img.src=src;img.alt=p.title;img.loading='lazy';pics.append(img)}}if(pics.children.length)card.append(pics);if(allPaths.length>4)card.append(node('span',allPaths.length+' зураг','muted'));
    card.append(node('span',p.published?'Нийтэлсэн':'Нуусан','pill'));
    const t=node('input');t.value=p.title;t.maxLength=100;t.setAttribute('aria-label','Гарчиг');
    const s=node('textarea');s.value=p.story;s.maxLength=8000;s.setAttribute('aria-label','Түүх');
    const controls=node('div',undefined,'actions');
    controls.append(action('Хадгалах',async()=>{if(!t.value.trim())return;await api('/rest/v1/hope_moments?id='+eq(p.id),{token,method:'PATCH',body:{title:t.value.trim(),story:s.value.trim()}});await load()}));
    controls.append(action(p.published?'Нуух':'Дахин нийтлэх',async()=>{await api('/rest/v1/hope_moments?id='+eq(p.id),{token,method:'PATCH',body:{published:!p.published}});await load()}));
    card.append(t,s,controls);list.append(card);
  }
  await loadComments();
  await loadWords().catch(e=>say('word-status','Үгсийг ачаалж чадсангүй.'));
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
function signOut(){token='';clearTimeout(timer);$('dashboard').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;$('posts').replaceChildren();$('comments').replaceChildren();$('word-list').replaceChildren();moments=[]}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;busy(form,true);say('login-status','Нэвтэрч байна...');try{
  const result=await api('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('email').value.trim(),password:$('password').value}});
  $('password').value='';token=result.access_token;if(!token)throw Error('Нэвтэрч чадсангүй.');
  const allowed=await api('/rest/v1/hope_admins?select=user_id',{token});if(!allowed.length){signOut();throw Error('Админ эрх хараахан тохируулаагүй байна.')}
  $('login-panel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;timer=setTimeout(()=>{signOut();say('login-status','Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.')},Math.max(60,(result.expires_in||3600)-30)*1000);await load();say('login-status','');
}catch(e){signOut();say('login-status',e.message)}finally{$('password').value='';busy(form,false)}});
$('logout').addEventListener('click',async()=>{try{if(token)await api('/auth/v1/logout',{token,method:'POST'})}catch(e){}finally{signOut()}});
async function resize(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG, PNG эсвэл WEBP зураг сонгоно уу.');const bmp=await createImageBitmap(file);const scale=Math.min(1,1800/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);bmp.close();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));if(!blob||blob.size>3145728)throw Error('Зураг хэт том байна.');return blob}
const MAX_PHOTOS=50;
let photoUrls=[];
function clearPreview(){for(const url of photoUrls)URL.revokeObjectURL(url);photoUrls=[];$('photo-preview').replaceChildren()}
$('photo').addEventListener('change',()=>{
  clearPreview();const files=Array.from($('photo').files);
  $('photo').setCustomValidity(files.length>MAX_PHOTOS?'50 хүртэл зураг сонгоорой.':'');
  if(files.length>MAX_PHOTOS){say('photo-count','50 хүртэл зураг сонгоорой.');return}
  files.forEach((file,i)=>{const img=node('img');const url=URL.createObjectURL(file);photoUrls.push(url);img.src=url;img.loading='lazy';img.decoding='async';img.alt='Зураг '+(i+1);$('photo-preview').append(img)});
  say('photo-count',files.length?files.length+' зураг сонгосон. Эхний зураг цомгийн нүүр болно.':'Эхний зураг цомгийн нүүр болно.');
});
$('post-form').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.currentTarget;const files=Array.from($('photo').files);const title=$('title').value.trim(),story=$('story').value.trim();
  if(!title||files.length<1||files.length>MAX_PHOTOS){say('post-status','Гарчиг болон 1–50 зураг сонгоно уу.');return}
  busy(f,true);$('photo').disabled=true;const currentToken=token;const id=crypto.randomUUID();const paths=[];
  let writingPost=false,posted=false;
  try{
    for(let i=0;i<files.length;i++){
      say('post-status','Зураг '+(i+1)+' / '+files.length+' бэлдэж байна...');
      const blob=await resize(files[i]);const path=id+'-'+(i+1)+'.jpg';
      await api('/storage/v1/object/hope-photos/'+encodeURIComponent(path),{token:currentToken,method:'POST',body:blob,headers:{'Content-Type':'image/jpeg','x-upsert':'false'}});
      paths.push(path);
    }
    writingPost=true;say('post-status','Цомгийг нийтэлж байна...');
    await api('/rest/v1/hope_moments',{token:currentToken,method:'POST',body:{id,title,story,image_path:paths[0],additional_image_paths:paths.slice(1)}});
    posted=true;f.reset();clearPreview();$('photo').setCustomValidity('');say('photo-count','Эхний зураг цомгийн нүүр болно.');say('post-status','Нийтлэгдлээ.');
    try{await load()}catch{say('post-status','Нийтлэгдлээ. Жагсаалтыг шинэчилж хараарай.')}
  }catch(err){
    if(!posted&&(!writingPost||err.status&&err.status<500))for(const path of paths){try{await api('/storage/v1/object/hope-photos/'+encodeURIComponent(path),{token:currentToken,method:'DELETE'})}catch{}}
    say('post-status',writingPost&&(!err.status||err.status>=500)?'Холболт тасарсан байж магадгүй. Дахин нийтлэхээс өмнө жагсаалтыг шинэчлээрэй.':'Нийтэлж чадсангүй: '+err.message);
  }finally{busy(f,false);$('photo').disabled=false}
});
$('refresh').addEventListener('click',()=>load().catch(e=>say('comments-status',e.message)));
$('filter').addEventListener('change',()=>loadComments().catch(e=>say('comments-status',e.message)));

async function loadWords(){
  const rows=await api('/rest/v1/hope_words?select=id,title,body,published,created_at&order=created_at.desc&limit=200',{token});
  const list=$('word-list');list.replaceChildren();
  if(!rows.length)list.append(node('p','Одоогоор нийтлэх үг байхгүй.','muted'));
  for(const w of rows){
    const card=node('div',undefined,'entry'),title=node('input'),body=node('textarea');
    title.value=w.title;title.maxLength=120;title.setAttribute('aria-label','Гарчиг');
    body.value=w.body;body.maxLength=3000;body.setAttribute('aria-label','Нийтлэх үг');
    card.append(node('span',w.published?'Нийтэд харагдаж байна':'Ноорог / нуусан','pill'),title,body);
    const buttons=node('div',undefined,'actions');
    function wordAction(label,fn){const b=node('button',label,'secondary');b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn();await loadWords()}catch(e){say('word-status','Үйлдэл амжилтгүй: '+e.message)}finally{b.disabled=false}});return b}
    const values=()=>{const t=title.value.trim(),v=body.value.trim();if(!t||!v)throw Error('Гарчиг, үгээ бичнэ үү.');return {title:t,body:v}};
    buttons.append(wordAction('Хадгалах',async()=>{if(w.published&&!confirm('Өөрчилсөн үг нийтэд шууд харагдана. Хувийн мэдээлэл агуулаагүй юу?'))return;await api('/rest/v1/hope_words?id='+eq(w.id),{method:'PATCH',token,body:values()});say('word-status','Хадгаллаа.')}));
    buttons.append(wordAction(w.published?'Нуух':'Нийтлэх',async()=>{if(!w.published&&!confirm('Энэ үгийг нийтэд харуулна. Нэр, и-мэйл, таньж болох хувийн мэдээлэл болон захианы эх бичвэр оруулаагүй гэдгээ шалгасан уу?'))return;await api('/rest/v1/hope_words?id='+eq(w.id),{method:'PATCH',token,body:w.published?{published:false}:{...values(),published:true}});say('word-status',w.published?'Нуусан.':'Нийтлэгдлээ.')}));
    card.append(buttons);list.append(card);
  }
}
$('word-form').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget;const title=$('word-title').value.trim(),body=$('word-body').value.trim();
  if(!title||!body){say('word-status','Гарчиг, үгээ бичнэ үү.');return}
  busy(form,true);try{await api('/rest/v1/hope_words',{method:'POST',token,body:{title,body,published:false}});form.reset();say('word-status','Ноорог хадгаллаа. Хянаад нийтлээрэй.');await loadWords()}catch(err){say('word-status','Хадгалж чадсангүй: '+err.message)}finally{busy(form,false)}
});
