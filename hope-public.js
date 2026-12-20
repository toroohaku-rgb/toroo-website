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

function enhanceExperience(){
  const main=document.querySelector('main'),nav=document.querySelector('.nav'),links=document.querySelector('.navlinks'),hero=document.querySelector('.hero'),moments=document.querySelector('#moments'),letter=document.querySelector('#letters'),footer=document.querySelector('footer'),quote=document.querySelector('.quote');
  if(!main||!nav||!links||!hero||!moments||!letter||!footer||!quote)return;
  const oldContact=document.querySelector('#contact');if(oldContact)oldContact.removeAttribute('id');footer.id='contact';hero.id='home';
  const routes=[['home','Нүүр'],['moments','Дурсамж'],['about','Миний түүх'],['words','Урам өгөх үгс'],['letters','Захиа'],['contact','Холбоо']];
  links.replaceChildren();links.id='hope-nav';links.setAttribute('aria-label','Үндсэн цэс');
  for(const [id,label] of routes){const a=make('a',label);a.href='#'+id;a.dataset.route=id;links.append(a)}
  const menu=make('button','Цэс','hope-menu');menu.type='button';menu.setAttribute('aria-controls','hope-nav');menu.setAttribute('aria-expanded','false');nav.insertBefore(menu,links);
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));links.classList.toggle('open',open)});
  document.querySelector('.brand').href='#home';
  const homeCards=make('div',undefined,'hope-home-links');
  for(const [id,title,desc] of [['moments','Дурсамж','Хайр шингэсэн зураг, түүхүүд'],['words','Урам өгөх үгс','Хүнд үед унших үгс'],['letters','Захиа бичих','Сэтгэлээ хуваалцах']]){
    const a=make('a',undefined,'hope-home-card');a.href='#'+id;a.append(make('strong',title),make('span',desc),make('b','↗'));homeCards.append(a);
  }
  hero.after(homeCards);
  const about=make('section',undefined,'hope-view');about.id='about';const story=make('div',undefined,'container hope-story');
  story.append(make('h2','Миний түүх'),
    make('p','Намайг Б.Төрмөнх гэдэг. Би нэг бяцхан охины аав.'),
    make('p','Амьдрал миний төсөөлж байснаас өөрөөр өрнөсөн. Зарим зүйл хүний хүсэл зоригоос үл хамааран өөрчлөгддөг юм билээ. Тэр цагаас хойш амьдралын үнэ цэнэ, хайр, цаг хугацааны талаар өөрөөр боддог болсон.'),
    make('p','Би төгс аав биш. Алдаж, онож, ядарч, шантардаг ч охиныхоо төлөө, бас өөрийнхөө ирээдүйн төлөө өдөр бүр хичээж яваа энгийн нэгэн.'),
    make('p','HOPE сайтыг бүтээсэн шалтгаан минь охиндоо дурсамж үлдээх. Бас надтай адил амьдралын хүнд үеийг туулж байгаа хэн нэгэнд бага ч гэсэн итгэл найдвар өгөх юм.'));
  const ending=make('p','Амьдрал үргэлж амархан байх албагүй.');
  ending.append(make('br'),make('span','Харин урагшлах шалтгаан бидэнд байж л байдаг.'));
  ending.style.cssText='color:var(--gold2);font-size:clamp(28px,4vw,52px);line-height:1.25;text-wrap:balance';
  const sign=make('div','— Б.Төрмөнх');sign.style.cssText='margin-top:24px;font:italic 20px Georgia,serif';
  quote.replaceChildren(ending,sign);
  about.append(story,quote);main.append(about);
  const words=make('section',undefined,'hope-view');words.id='words';const wordContainer=make('div',undefined,'container'),wordHeading=make('div',undefined,'hope-page-heading');wordHeading.append(make('h2','Урам өгөх үгс'),make('p','Нэргүйгээр нийтэлсэн, бусдад урам өгөх үгс.'));const wordFeed=make('div',undefined,'hope-word-feed');wordFeed.id='word-feed';wordFeed.setAttribute('aria-live','polite');wordContainer.append(wordHeading,wordFeed);words.append(wordContainer);main.insertBefore(words,letter);
  const layout=letter.querySelector('.letters');const intro=layout.children[0];const formBox=layout.children[1];intro.classList.add('hope-letter-intro');intro.classList.remove('box');intro.classList.add('container');layout.before(intro);
  const title=intro.querySelector('h2');if(title)title.textContent='Захиа бичих';
  const heading=intro.querySelector('.eyebrow');if(heading)heading.remove();
  const side=make('aside',undefined,'hope-letter-side');side.append(make('h3','Сэтгэлд хүрэх үгс'));const sideFeed=make('div',undefined,'hope-word-feed');sideFeed.id='word-feed-side';side.append(sideFeed);const all=make('a','Бүх үгийг унших →','hope-link');all.href='#words';side.append(all);layout.append(side);formBox.classList.add('hope-letter-form');
  const privacy=letter.querySelector('#letter-privacy');if(privacy)privacy.textContent='Чиний захиа нийтэд харагдахгүй. Нийтэд зориулсан үгсийг тусад нь бичдэг.';
  const momentsDesc=moments.querySelector('.section-head > p');if(momentsDesc)momentsDesc.textContent='Охиндоо үлдээж буй зураг, түүх, хамт өнгөрүүлсэн нандин мөчүүд.';
  const mh=moments.querySelector('.section-head h2');if(mh)mh.textContent='Дурсамж';const eyebrow=moments.querySelector('.section-head .eyebrow');if(eyebrow)eyebrow.remove();
  const views={home:[hero,homeCards],moments:[moments],about:[about],words:[words],letters:[letter]};
  let current='home';
  function showRoute(initial=false){
    const hash=location.hash.slice(1);let route=Object.hasOwn(views,hash)?hash:hash.startsWith('comments-')?'moments':hash==='contact'?current:'home';
    for(const [id,els] of Object.entries(views))for(const el of els)el.hidden=id!==route;
    for(const a of links.querySelectorAll('a')){if(a.dataset.route===(hash==='contact'?'contact':route))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
    current=route;links.classList.remove('open');menu.setAttribute('aria-expanded','false');
    if(hash==='contact'){requestAnimationFrame(()=>footer.scrollIntoView({behavior:'auto'}))}
    else if(hash.startsWith('comments-')){requestAnimationFrame(()=>document.getElementById(hash)?.scrollIntoView({behavior:'auto'}))}
    else if(!initial){window.scrollTo({top:0,behavior:'instant'});const el=views[route][0];el.classList.remove('hope-enter');requestAnimationFrame(()=>el.classList.add('hope-enter'))}
  }
  window.addEventListener('hashchange',()=>showRoute());showRoute(true);
  const style=make('style');style.textContent=`
body{position:relative;isolation:isolate;min-height:100vh;background:#08090e;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--text)}
body::before{content:"";position:fixed;z-index:-2;inset:0;pointer-events:none;background:
radial-gradient(ellipse at 94% 15%,rgba(236,172,104,.31),transparent 38%),
radial-gradient(ellipse at 70% 62%,rgba(127,79,45,.22),transparent 45%),
radial-gradient(ellipse at 9% 91%,rgba(44,77,105,.39),transparent 47%),
radial-gradient(ellipse at 96% 62%,transparent 0 38%,rgba(233,189,126,.12) 38.3%,rgba(229,179,111,.035) 39%,transparent 43%),
linear-gradient(125deg,#08090e 12%,#11111b 53%,#211927 83%,#100f16 100%);background-repeat:no-repeat}
body::after{content:"";position:fixed;z-index:-1;inset:0;pointer-events:none;opacity:.75;background:
radial-gradient(circle at 88% 13%,rgba(250,218,159,.66) 0 1px,transparent 2px),
radial-gradient(circle at 72% 8%,rgba(250,218,159,.46) 0 1px,transparent 2px),
radial-gradient(circle at 93% 49%,rgba(250,218,159,.45) 0 1px,transparent 2px),
radial-gradient(circle at 66% 70%,rgba(250,218,159,.38) 0 1px,transparent 3px),
radial-gradient(circle at 90% 87%,rgba(250,218,159,.55) 0 1px,transparent 2px),
radial-gradient(circle at 47% 18%,rgba(250,218,159,.28) 0 1px,transparent 2px),
radial-gradient(circle at 10% 83%,rgba(139,180,216,.54) 0 1px,transparent 2px),
radial-gradient(circle at 29% 90%,rgba(198,214,233,.37) 0 1px,transparent 2px),
radial-gradient(circle at 7% 22%,rgba(250,218,159,.29) 0 1px,transparent 2px);
animation:hopeStarlight 7s ease-in-out alternate infinite}
@keyframes hopeStarlight{from{opacity:.35}to{opacity:.88}}
[hidden]{display:none!important}.container{width:min(1240px,92vw)}header{background:rgba(8,12,17,.88);border-color:rgba(255,255,255,.1);backdrop-filter:blur(20px)}
.nav{height:78px;gap:28px}.brand{color:var(--text);font-size:18px}.mark{color:var(--gold2);border-radius:10px;width:42px;height:42px;font-size:22px}.navlinks{display:flex;align-items:center;gap:8px}.navlinks a{display:block;padding:10px 12px;font-size:14px;letter-spacing:0;text-transform:none;border-radius:9px;white-space:nowrap;color:#c8cdd0;transition:background .2s,color .2s}.navlinks a[aria-current],.navlinks a:hover{color:var(--gold2);background:rgba(217,179,106,.085)}.hope-menu{display:none}
.hero{position:relative;isolation:isolate;min-height:calc(100svh - 180px);padding:64px 0 46px;gap:clamp(40px,6vw,94px);grid-template-columns:1.02fr .98fr;perspective:1100px}.hero:before{content:"";position:absolute;inset:5% -2% 0;z-index:-1;background:radial-gradient(ellipse at 76% 43%,rgba(255,195,120,.29),transparent 58%),radial-gradient(ellipse at 37% 76%,rgba(55,91,133,.16),transparent 50%);filter:blur(45px);pointer-events:none}
.hero h1{font-family:Georgia,serif;letter-spacing:.035em;font-size:clamp(86px,13vw,164px);font-weight:500;line-height:.88;color:#f5e7c9;margin-bottom:30px;text-shadow:0 12px 45px rgba(217,179,106,.14)}.hero .eyebrow{font-size:12px;font-weight:600;letter-spacing:.14em}.hero .lead{font-size:clamp(27px,3vw,46px);line-height:1.16;font-weight:500}.hero .intro{font-size:16px;line-height:1.8;max-width:510px}.hero-photo{position:relative;border-radius:28px;overflow:hidden;transform:rotateY(var(--ry,-3deg)) rotateX(var(--rx,2deg));transition:transform .45s cubic-bezier(.2,.7,.2,1);box-shadow:0 34px 95px #0009,0 0 0 5px #ffe1af10,0 0 75px #d4a26420;max-width:560px;justify-self:end;width:100%}.hero-photo img{height:clamp(420px,56vw,660px);filter:brightness(.96) saturate(.94)}.hero-photo:after{content:"";position:absolute;inset:0;pointer-events:none;border:1px solid rgba(255,230,180,.25);border-radius:inherit;background:linear-gradient(130deg,#ffe3a411,transparent 45%)}.hero .btn{background:var(--gold2);color:#15130d;transition:transform .2s;min-height:52px}.hero .btn:hover{transform:translateY(-3px)}.hero .icon{color:var(--text)}.hero:before{animation:hopeAmbient 10s ease-in-out infinite alternate}@keyframes hopeAmbient{from{transform:translate(-2%,0) scale(.95);opacity:.65}to{transform:translate(2%,-1%) scale(1.04);opacity:1}}
.hope-home-links{width:min(1240px,92vw);margin:16px auto 64px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.hope-home-card{display:grid;grid-template-columns:1fr auto;gap:8px 16px;text-decoration:none;padding:24px;border:1px solid #ffffff1b;border-radius:18px;background:linear-gradient(140deg,#ffffff0d,#ffffff04);transition:transform .25s,border .25s;color:var(--text)}.hope-home-card:hover{transform:translateY(-5px);border-color:#d9b36a88}.hope-home-card strong{font-size:19px;font-weight:650}.hope-home-card span{grid-row:2;font-size:14px;color:var(--muted)}.hope-home-card b{grid-row:1/3;grid-column:2;color:var(--gold2);align-self:center;font-size:25px;font-weight:400}
section{padding:64px 0 70px}.section-head h2,.hope-page-heading h2,.hope-story h2,.hope-letter-intro h2{font-family:Georgia,serif;font-size:clamp(42px,6vw,76px);font-weight:500;letter-spacing:-.045em;color:#f4e7ce;line-height:1.04;margin-bottom:16px}.hope-page-heading{margin-bottom:30px}.hope-page-heading p,.hope-story p{font-size:18px;color:var(--muted);line-height:1.8;max-width:740px}.hope-story p{margin-bottom:20px}.hope-story{padding:50px 0}.quote{padding:38px 0 80px}
.memory-list{gap:26px}.memory{border-radius:24px;background:#101923;border-color:#ffffff1a;box-shadow:0 24px 56px #0005}.memory h3{font-weight:500;font-size:clamp(30px,3.6vw,51px)}.memory-image{min-width:0}.memory-image img{filter:none}.memory-text{padding:clamp(24px,4vw,48px)}.memory p{font-size:16px;line-height:1.85}
.hope-letter-intro{margin-bottom:30px;max-width:min(1240px,92vw)}.hope-letter-intro>p{max-width:760px;color:var(--muted);line-height:1.75;margin-bottom:12px}.hope-letter-intro .note{max-width:760px;font-size:13px;padding:12px 16px;margin-top:12px;border-radius:12px}.letters{grid-template-columns:1.1fr .9fr;align-items:start;gap:24px}.hope-letter-form{padding:28px;border-radius:24px;background:#101820}.hope-letter-side{padding:28px;border:1px solid #ffffff1b;border-radius:24px;background:#0e151d;min-width:0}.hope-letter-side h3{font-family:Georgia,serif;font-weight:500;font-size:32px;color:#eedbb6;margin-bottom:20px}.hope-word-feed{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.hope-letter-side .hope-word-feed{grid-template-columns:1fr;gap:12px}.hope-word{padding:26px;border-radius:18px;border:1px solid #ffffff19;background:linear-gradient(145deg,#18232c,#0f161e);min-width:0;overflow-wrap:anywhere}.hope-word h3{font-family:Georgia,serif;font-size:25px;font-weight:500;color:var(--gold2);margin-bottom:12px}.hope-word p{font-size:16px;line-height:1.8;color:var(--text);white-space:pre-wrap}.hope-empty{color:var(--muted);line-height:1.7;padding:13px 0}.hope-link{color:var(--gold2);font-weight:600;text-decoration:none;display:inline-block;margin-top:20px}.hope-enter{animation:hopeEnter .45s cubic-bezier(.2,.7,.2,1) both}@keyframes hopeEnter{from{opacity:.25;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
footer{margin-top:0;background:#0c151d;border-color:#ffffff17;padding:40px 0;scroll-margin-top:80px}.footer-brand{font-weight:500;font-size:36px}.footer-text p{font-size:16px}.copy{font-size:13px}
@media(max-width:1000px){.nav{gap:12px}.navlinks a{padding:9px 8px;font-size:13px}.hero{gap:35px}.hero h1{font-size:clamp(79px,12vw,130px)}}
@media(max-width:780px){.nav{height:68px;position:relative}.hope-menu{display:block;min-height:40px;padding:0 17px;border:1px solid #ffffff2a;border-radius:10px;color:var(--text);background:#101a23;font-weight:600}.navlinks{display:none;position:absolute;top:62px;left:0;right:0;padding:12px;flex-direction:column;align-items:stretch;gap:4px;background:#101a23;border:1px solid #ffffff20;border-radius:16px;box-shadow:0 18px 40px #0008}.navlinks.open{display:flex}.navlinks a{font-size:15px;padding:12px 14px}.hero{grid-template-columns:1fr;gap:28px;padding:35px 0 28px;min-height:0}.hero-photo{order:initial;max-width:none;justify-self:center;transform:none}.hero-photo img{height:clamp(320px,96vw,520px)}.hero h1{font-size:90px}.hero .lead{font-size:32px}.hero .intro{font-size:15px}.hope-home-links{grid-template-columns:1fr;margin-bottom:40px}.hope-home-card{padding:18px}.letters,.hope-word-feed{grid-template-columns:1fr}.hope-letter-side,.hope-letter-form{padding:20px}.hope-word{padding:20px}.hope-story{padding:16px 0}.memory-list{display:grid;overflow:visible;scroll-snap-type:none}.memory{min-width:0;grid-template-columns:1fr}.memory.reverse{grid-template-columns:1fr}.memory-image,.memory-image img{min-height:0}.memory-image:not(.hope-album) img{height:clamp(300px,95vw,520px);object-fit:contain}.memory-text{padding:22px}.section-head{gap:12px}section{padding:42px 0}.hope-letter-intro{margin-bottom:22px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation:none!important;transition:none!important}.hero-photo{transform:none!important}}
`;document.head.append(style);
  const photo=hero.querySelector('.hero-photo');if(photo&&matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)').matches){hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();photo.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*9+'deg');photo.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*7+'deg')});hero.addEventListener('pointerleave',()=>{photo.style.removeProperty('--ry');photo.style.removeProperty('--rx')})}
  async function loadWordFeed(){
    try{const rows=await api('/rest/v1/hope_words?select=title,body&published=eq.true&order=created_at.desc&limit=100');
      const fill=(el,items)=>{el.replaceChildren();if(!items.length){el.append(make('p','Шинэ үгс нийтлэгдэхээр энд харагдана.','hope-empty'));return}for(const w of items){const card=make('article',undefined,'hope-word');card.append(make('h3',w.title),make('p',w.body));el.append(card)}};
      fill(wordFeed,rows);fill(sideFeed,rows.slice(0,3));
    }catch{for(const el of [wordFeed,sideFeed])el.replaceChildren(make('p','Үгсийг ачаалж чадсангүй. Дахин оролдоорой.','hope-empty'))}
  }
  loadWordFeed();
}
enhanceExperience();

function film(){
 const h=document.querySelector('#home'),copy=h.firstElementChild;
 const photos=[h.querySelector('img'),...document.querySelectorAll('.memory-image img')].slice(0,5);
 const screen=make('div',undefined,'film'),deck=make('div',undefined,'deck'),bar=make('div',undefined,'filmbar');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let index=0,paused=reduce.matches,timer;
 function button(label,value){const b=make('button',value);b.type='button';b.setAttribute('aria-label',label);return b}
 const stop=button('Зогсоох','Ⅱ'),prev=button('Өмнөх зураг','←'),next=button('Дараагийн зураг','→'),num=make('span');
 bar.append(prev,num,next,stop);
 const shots=photos.map((p,i)=>{
  const img=make('img');img.alt=i?p.alt:'Аав, охин хоёр';img.src=p.src;
  screen.append(img);const card=button('Зураг '+(i+1),'');card.append(img.cloneNode());deck.append(card);
  card.onclick=()=>go(i);return {img,card}
 });
 const css=make('style');css.textContent=`
#home{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;width:100%;padding:6vh max(5vw,calc((100vw - 1290px)/2)) 128px;min-height:calc(100svh - 78px);overflow:hidden;perspective:none;background:#100d0d;gap:0}
#home:before,#home .hero-photo,#home .socials,#home .intro,#home .rule{display:none}
.film{position:absolute;inset:0;overflow:hidden;perspective:1200px;touch-action:pan-y pinch-zoom}
.film>img{position:absolute;right:0;top:0;width:68%;height:100%;object-fit:cover;object-position:50% 38%;opacity:0;transform:translateZ(-160px) rotateY(-8deg);transition:opacity 1.35s,transform 1.7s ease;transform-origin:65% 45%}
.film>img.live{opacity:1;transform:none;animation:dolly 10s ease-out both}
@keyframes dolly{from{scale:1.01;translate:0 0}to{scale:1.115;translate:-1.6% 1%}}
.film:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#0c0c10 0%,#0c0c10 32%,#0c0c10e8 37%,#0c0c1070 51%,transparent 68%),linear-gradient(0deg,#07080cf7,transparent 32%,transparent 85%,#100c0c38)}
#home .filmcopy{position:relative;z-index:1;max-width:43vw;animation:filmIn 1.25s both}
@keyframes filmIn{from{opacity:0;transform:translateY(24px);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}
#home h1{font-size:clamp(92px,12vw,182px);letter-spacing:.06em;margin:20px 0 30px}
#home .lead{font-size:clamp(22px,2.3vw,36px);line-height:1.32;margin-bottom:32px;text-wrap:balance}
#home .btn{font-weight:600;padding:0 26px}#home .btn:after{content:'↗';margin-left:22px}
.deck{z-index:3;position:absolute;right:5%;bottom:5%;width:36%;height:clamp(100px,16vh,155px);perspective:850px;transform-style:preserve-3d;pointer-events:none}
.deck button{position:absolute;left:0;bottom:0;height:100%;aspect-ratio:4/5;padding:4px;border-radius:3px;background:#f7ebd6;box-shadow:0 10px 25px #0009;transition:transform 1.1s,opacity .6s;pointer-events:auto;transform:translate3d(var(--x),0,var(--z)) rotateY(-18deg) rotateZ(var(--r));transform-origin:center}
.deck button img{width:100%;height:100%;object-fit:cover;display:block;animation:glide 5s ease-in-out infinite alternate;animation-delay:var(--delay)}
.deck button{animation:glide 5s ease-in-out infinite alternate;animation-delay:var(--delay)}.deck button img{animation:none}
@keyframes glide{to{translate:0 -10px}}
.deck button:hover,.deck button:focus-visible{outline:2px solid #edc47e;outline-offset:4px;z-index:8;scale:1.08}
.filmbar{z-index:3;position:absolute;bottom:6%;left:max(5vw,calc((100vw - 1290px)/2));display:flex;align-items:center;gap:13px;color:#fff4df;letter-spacing:.12em;font-size:13px;font-variant-numeric:tabular-nums}
.filmbar button{background:#1010145c;border:1px solid #ffffff55;border-radius:50%;color:inherit;min-height:44px;width:44px;font-size:19px;font-weight:400}.filmbar button:last-child{margin-left:10px;font-size:15px}.filmbar button:hover{background:#ffffff25}
#home.still *{animation-play-state:paused!important}#home.still .filmcopy{animation:none}
@media(max-width:780px){#home{min-height:max(730px,calc(100svh - 68px));justify-content:flex-end;padding:0 6vw 90px}.film>img{width:100%;height:67%;object-position:50% 38%}.film:after{background:linear-gradient(0deg,#0c0c10 0%,#0c0c10 33%,#0c0c10b8 45%,transparent 67%)}#home .filmcopy{max-width:100%}#home h1{font-size:clamp(58px,16vw,92px);margin:10px 0 14px}#home .eyebrow{font-size:10px;margin-bottom:0}#home .lead{font-size:clamp(18px,4.6vw,25px);margin-bottom:18px}#home .btn{min-height:44px;font-size:14px}.filmbar{left:6vw;bottom:24px;gap:8px}.deck{right:5%;bottom:92px;width:32%;height:62px}.deck button{padding:2px}.deck button:nth-child(n){min-height:0}.deck button[data-depth="4"]{visibility:hidden}}
@media(max-width:380px){.deck{height:52px;width:29%;right:6%}#home .btn{padding:0 14px}}
@media(prefers-reduced-motion:reduce){.filmbar button:last-child{display:none}}
`;document.head.append(css);
 copy.classList.add('filmcopy');h.prepend(screen);h.append(deck,bar);
 const small=matchMedia('(max-width:780px)');
 function schedule(){clearTimeout(timer);if(!paused&&!document.hidden&&!h.hidden&&!reduce.matches)timer=setTimeout(()=>go(index+1),8500)}
 function go(n){
  index=(n+shots.length)%shots.length;
  shots.forEach(({img,card},i)=>{const d=(i-index+shots.length)%shots.length;
   img.classList.toggle('live',!d);img.setAttribute('aria-hidden',String(!!d));
   card.dataset.depth=d;card.style.opacity=d?'1':'0';card.inert=!d;card.style.pointerEvents=d?'auto':'none';
   card.style.setProperty('--x',((d-1)*(small.matches?70:85))+'%');card.style.setProperty('--z',(-45*(d-1))+'px');card.style.setProperty('--r',(d*4-9)+'deg');card.style.setProperty('--delay',(-i*1.2)+'s')
  });num.textContent=String(index+1).padStart(2,'0')+' / 0'+shots.length;schedule()
 }
 function sync(){h.classList.toggle('still',paused);stop.textContent=paused?'▶':'Ⅱ';stop.setAttribute('aria-label',paused?'Үргэлжлүүлэх':'Зогсоох');schedule()}
 stop.onclick=()=>{paused=!paused;sync()};next.onclick=()=>go(index+1);prev.onclick=()=>go(index-1);
 let x,y;screen.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};screen.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-y))go(index+(dx<0?1:-1))};
 small.onchange=()=>go(index);reduce.onchange=()=>{paused=reduce.matches;sync()};document.addEventListener('visibilitychange',schedule);new MutationObserver(schedule).observe(h,{attributes:true,attributeFilter:['hidden']});go(0);sync();
}
film();