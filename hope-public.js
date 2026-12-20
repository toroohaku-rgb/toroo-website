import {api,imageUrl} from './hope-api.js';
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function attachForm(form,moment){
  if(!form||form.dataset.connected)return;
  form.dataset.connected='true';
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!form.reportValidity())return;
    if(form.elements.namedItem('bot-field')?.value)return;
    const button=form.querySelector('button[type=submit]');const hint=form.querySelector('.comment-hint');button.disabled=true;
    try{
      const name=(form.elements.namedItem('name')?.value||'').trim();
      const body=(form.elements.namedItem('comment')?.value||'').trim();
      if(!body){hint.textContent='Сэтгэгдлээ бичээрэй.';return}
      await api('/rest/v1/hope_comments',{method:'POST',headers:{Prefer:'return=minimal'},body:{moment_id:moment,name,body}});
      form.reset();hint.textContent='Сэтгэгдлийг чинь хүлээн авлаа.';
    }catch(err){hint.textContent='Сэтгэгдэл илгээж чадсангүй. Дахин оролдоорой.'}
    finally{button.disabled=false}
  })
}
function newMoment(p){
  const image=imageUrl(p.image_path);if(!image)return null;
  const a=make('article',undefined,'memory');
  const im=make('div',undefined,'memory-image');const pictures=[image,...(p.additional_image_paths||[]).map(imageUrl).filter(Boolean)];if(pictures.length>1)renderAlbum(im,pictures,p.title);else{const pic=make('img');pic.src=image;pic.alt=p.title;pic.loading='lazy';im.append(pic);}
  const t=make('div',undefined,'memory-text');t.append(make('h3',p.title));
  for(const line of (p.story||'').split('\n'))if(line.trim())t.append(make('p',line));
  const c=make('div',undefined,'moment-comments');c.id='comments-'+p.id;
  const published=make('div',undefined,'published-comments');published.dataset.moment=p.id;published.hidden=true;c.append(published);
  const d=make('details',undefined,'comment-box');d.append(make('summary','Сэтгэгдэл үлдээх'));
  const f=make('form');const name=make('input');name.name='name';name.placeholder='Нэр / хоч (заавал биш)';name.maxLength=60;name.setAttribute('aria-label','Нэр / хоч');
  const message=make('textarea');message.name='comment';message.placeholder='Сэтгэгдлээ бичээрэй...';message.required=true;message.maxLength=1000;message.setAttribute('aria-label','Сэтгэгдэл');
  const hint=make('p','Хянаж зөвшөөрсөн сэтгэгдэл нийтэд харагдана.','comment-hint');hint.setAttribute('role','status');const b=make('button','Илгээх');b.type='submit';
  f.append(name,message,hint,b);d.append(f);c.append(d);t.append(c);a.append(im,t);attachForm(f,p.id);return a
}
async function init(){
  let posts;try{posts=await api('/rest/v1/hope_moments?select=id,title,story,image_path,additional_image_paths,legacy&published=eq.true&order=created_at.desc&limit=100')}catch{return}
  const list=document.querySelector('.memory-list');if(!list)return;
  for(const p of posts){if(p.legacy)attachForm(document.querySelector('#comments-'+p.id+' form'),p.id);else{const a=newMoment(p);if(a)list.append(a)}}
  try{const comments=await api('/rest/v1/hope_comments?select=moment_id,name,body&status=eq.approved&order=created_at.asc&limit=500');
    for(const c of comments){const target=document.querySelector('.published-comments[data-moment="'+CSS.escape(c.moment_id)+'"]');if(!target)continue;target.hidden=false;const row=make('div',undefined,'approved-comment');row.append(make('strong',c.name||'Зочин'),make('p',c.body));target.append(row)}
  }catch{}
}

function renderAlbum(container,pictures,title){
  container.classList.add('hope-album');
  const rail=make('div',undefined,'hope-album-rail');rail.tabIndex=0;rail.setAttribute('aria-label',title+' — зургийн цомог');
  pictures.forEach((src,i)=>{const frame=make('div',undefined,'hope-album-frame');const img=make('img');img.src=src;img.alt=title+' — зураг '+(i+1);img.loading='lazy';frame.append(img);rail.append(frame)});
  const controls=make('div',undefined,'hope-album-controls');
  const prev=make('button','←');prev.type='button';prev.setAttribute('aria-label','Өмнөх зураг');
  const next=make('button','→');next.type='button';next.setAttribute('aria-label','Дараагийн зураг');
  const count=make('span','1 / '+pictures.length);count.setAttribute('aria-live','polite');
  const position=()=>Math.max(0,Math.min(pictures.length-1,Math.round(rail.scrollLeft/Math.max(rail.clientWidth,1))));
  const update=()=>{const i=position();count.textContent=(i+1)+' / '+pictures.length;prev.disabled=i===0;next.disabled=i===pictures.length-1};
  const move=delta=>{rail.scrollTo({left:Math.max(0,Math.min(pictures.length-1,position()+delta))*rail.clientWidth,behavior:'smooth'})};
  prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));rail.addEventListener('scroll',update,{passive:true});
  rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}});
  controls.append(prev,count,next);container.append(rail,controls);update();
}
const albumStyle=make('style');
albumStyle.textContent='.memory-image.hope-album{min-height:0;min-width:0;align-self:center;background:#080d11}.hope-album-rail{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none;width:100%;align-items:center}.hope-album-rail::-webkit-scrollbar{display:none}.hope-album-frame{flex:0 0 100%;min-width:0;scroll-snap-align:start;aspect-ratio:4/5;display:grid;place-items:center}.memory-image.hope-album img{width:100%;height:100%;min-height:0;max-height:650px;object-fit:contain;filter:none}.hope-album-controls{display:flex;align-items:center;justify-content:space-between;padding:12px 18px;gap:12px;color:var(--text);font-size:14px}.hope-album-controls button{padding:7px 14px;min-height:42px;min-width:44px;cursor:pointer;border:1px solid var(--line);background:rgba(255,255,255,.06);color:var(--text);border-radius:20px;font-size:20px}.hope-album-controls button:disabled{opacity:.35;cursor:default}.hope-album-controls button:focus-visible,.hope-album-rail:focus-visible{outline:2px solid var(--gold2);outline-offset:-2px}';
document.head.append(albumStyle);

init();

function improveSocialLinks(){
  const socials=document.querySelector('#contact .socials');
  if(!socials)return;
  const links=Array.from(socials.querySelectorAll('a')).filter(a=>['Instagram','Facebook'].includes(a.getAttribute('aria-label')));
  if(!links.length)return;
  for(const link of links){
    const label=link.getAttribute('aria-label');
    link.classList.add('hope-social-link');
    if(!link.querySelector('span'))link.append(make('span',label));
    if(label==='Instagram')link.href='https://www.instagram.com/trmnkh0618/';
    link.rel='noopener noreferrer';
  }
  const footer=document.querySelector('footer .footer-text');
  if(footer&&!footer.querySelector('.footer-socials,.hope-footer-socials')){
    const group=make('div',undefined,'socials hope-footer-socials');
    for(const link of links)group.append(link.cloneNode(true));
    footer.insertBefore(group,footer.querySelector('.copy'));
  }
  const style=make('style');
  style.textContent='.socials{flex-wrap:wrap;align-items:center}.icon.hope-social-link{width:auto;height:auto;min-height:48px;display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:24px;color:var(--text);font-size:14px;font-weight:600;white-space:nowrap}.hope-social-link svg{flex-shrink:0}.hope-footer-socials{margin:14px 0 20px}';
  document.head.append(style);
}
improveSocialLinks();
