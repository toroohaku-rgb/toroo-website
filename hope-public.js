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
  const im=make('div',undefined,'memory-image');const pic=make('img');pic.src=image;pic.alt=p.title;pic.loading='lazy';im.append(pic);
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
  let posts;try{posts=await api('/rest/v1/hope_moments?select=id,title,story,image_path,legacy&published=eq.true&order=created_at.desc&limit=100')}catch{return}
  const list=document.querySelector('.memory-list');if(!list)return;
  for(const p of posts){if(p.legacy)attachForm(document.querySelector('#comments-'+p.id+' form'),p.id);else{const a=newMoment(p);if(a)list.append(a)}}
  try{const comments=await api('/rest/v1/hope_comments?select=moment_id,name,body&status=eq.approved&order=created_at.asc&limit=500');
    for(const c of comments){const target=document.querySelector('.published-comments[data-moment="'+CSS.escape(c.moment_id)+'"]');if(!target)continue;target.hidden=false;const row=make('div',undefined,'approved-comment');row.append(make('strong',c.name||'Зочин'),make('p',c.body));target.append(row)}
  }catch{}
}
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
