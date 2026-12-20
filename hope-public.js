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

function cinematicHome(){
  const hero=document.querySelector('.hero'),photo=hero?.querySelector('.hero-photo'),source=photo?.querySelector('img');if(!hero||!photo||!source)return;
  const copy=hero.firstElementChild;copy.classList.add('hope-cine-copy');hero.classList.add('hope-cine');
  const stage=make('div',undefined,'hope-cine-stage');stage.setAttribute('aria-hidden','true');
  const backdrop=make('img');backdrop.alt='';backdrop.src=source.src;backdrop.className='hope-cine-backdrop';
  const halo=make('div',undefined,'hope-cine-halo');
  const canvas=make('canvas',undefined,'hope-cine-canvas');
  const veil=make('div',undefined,'hope-cine-veil');
  stage.append(backdrop,halo,canvas,veil);hero.prepend(stage);
  const motion=make('button','Ⅱ  Хөдөлгөөн зогсоох','hope-cine-motion');motion.type='button';motion.setAttribute('aria-pressed','false');copy.append(motion);
  const style=make('style');style.textContent=`
.hero.hope-cine{min-height:calc(100svh - 78px);padding:45px 0 56px;gap:clamp(40px,6vw,88px);overflow:visible;isolation:isolate;perspective:1250px}
.hope-cine:before{display:none}.hope-cine-stage{position:absolute;left:50%;top:0;bottom:0;width:100vw;transform:translateX(-50%);z-index:-1;overflow:hidden;pointer-events:none;background:#0a090e}
.hope-cine-backdrop{position:absolute;inset:-20%;width:140%;height:140%;object-fit:cover;object-position:65% 48%;opacity:.29;filter:blur(27px) saturate(.67);animation:hopeCamera 24s ease-in-out infinite alternate;transform-origin:72% 48%}
.hope-cine-halo{position:absolute;inset:-22%;background:radial-gradient(ellipse at 73% 49%,#e6af714a,transparent 34%),radial-gradient(ellipse at 75% 25%,#edc58948,transparent 37%),radial-gradient(ellipse at 25% 85%,#264e6857,transparent 42%),conic-gradient(from 212deg at 80% 43%,transparent 0deg,#f3c78a20 29deg,#ffdf9e35 47deg,transparent 77deg,transparent 360deg);filter:blur(24px);animation:hopeHalo 18s ease-in-out infinite alternate}
.hope-cine-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.hope-cine-veil{position:absolute;inset:0;background:linear-gradient(90deg,#07090dea 0%,#090b10d6 27%,#0a0b105c 55%,#0b0a1010 78%,#090a1029 100%),linear-gradient(0deg,#08090e 0%,transparent 21%,transparent 79%,#08090e55 100%)}
.hope-cine-copy{position:relative;z-index:2}.hope-cine .hero-photo{z-index:1;position:relative;overflow:hidden;width:100%;max-width:none;justify-self:end;border-radius:6px 32px 6px 32px;transform:translateZ(26px) rotateY(var(--ry,-3deg)) rotateX(var(--rx,1deg));box-shadow:0 28px 90px #000b,0 0 48px #cb945b30;border:1px solid #e7c39355}
.hope-cine .hero-photo img{height:clamp(440px,56vw,680px);animation:hopePhotoCamera 22s ease-in-out infinite alternate;transform-origin:55% 49%;object-fit:cover}
.hope-cine .hero-photo:after{background:linear-gradient(145deg,#fff0cc16,transparent 50%,#f1c87c0d);border:1px solid #f7dfaf38;border-radius:inherit}
.hope-cine .eyebrow,.hope-cine h1,.hope-cine .rule,.hope-cine .lead,.hope-cine .intro,.hope-cine .actions{animation:hopeTitleIn 1s cubic-bezier(.2,.7,.2,1) both}
.hope-cine h1{animation-delay:.08s;text-shadow:0 0 50px #e6b87922,0 10px 32px #0008}.hope-cine .rule{animation-delay:.14s}.hope-cine .lead{animation-delay:.2s}.hope-cine .intro{animation-delay:.28s}.hope-cine .actions{animation-delay:.34s}
.hope-cine-motion{display:inline-flex;min-height:38px;align-items:center;margin-top:20px;background:#ffffff08;color:#e1d4bf;border:1px solid #ffffff21;border-radius:999px;padding:0 14px;font-size:12px;font-weight:500}.hope-cine-motion:hover{border-color:#e4b97877;color:#fff}.hope-cine-motion:focus-visible{outline:2px solid var(--gold2);outline-offset:3px}
.hope-cine.paused .hope-cine-backdrop,.hope-cine.paused .hope-cine-halo,.hope-cine.paused .hero-photo img{animation-play-state:paused}.hope-cine.paused .hero-photo{transform:none}
@keyframes hopeCamera{0%{transform:translate3d(-2%,1%,0) scale(1.04)}100%{transform:translate3d(4%,-2%,0) scale(1.14)}}
@keyframes hopeHalo{0%{transform:translate3d(-4%,2%,0) rotate(-6deg)}100%{transform:translate3d(3%,-1%,0) rotate(7deg)}}
@keyframes hopePhotoCamera{0%{transform:scale(1.005) translate3d(0,0,0)}100%{transform:scale(1.055) translate3d(-.8%,.4%,0)}}
@keyframes hopeTitleIn{from{opacity:0;transform:translate3d(0,17px,-10px);filter:blur(3px)}to{opacity:1;transform:translate3d(0,0,0);filter:blur(0)}}
@media(max-width:780px){.hero.hope-cine{padding:24px 0 40px;min-height:calc(100svh - 68px);display:flex;flex-direction:column;gap:23px}.hope-cine-copy{order:1;width:100%}.hope-cine .hero-photo{order:0;max-width:min(100%,520px);transform:none;border-radius:20px}.hope-cine .hero-photo img{height:clamp(300px,47svh,480px);object-fit:contain;background:rgba(12,10,13,.35)}.hope-cine h1{font-size:clamp(64px,17vw,94px);margin-bottom:18px}.hope-cine .eyebrow{margin-bottom:10px}.hope-cine .lead{font-size:29px;margin-bottom:15px}.hope-cine .intro{margin-bottom:18px}.hope-cine .rule{margin-bottom:20px}.hope-cine-veil{background:linear-gradient(0deg,#08090e 0%,#090a10c7 38%,#090a1035 79%,#090a103d 100%)}.hope-cine-motion{margin-top:14px}}
@media(prefers-reduced-motion:reduce){.hope-cine-motion{display:none}.hope-cine .hero-photo{transform:none!important}.hope-cine-backdrop,.hope-cine-halo,.hope-cine .hero-photo img{animation:none!important}}
`;document.head.append(style);
  const ctx=canvas.getContext('2d',{alpha:true});const reduce=matchMedia('(prefers-reduced-motion: reduce)');if(!ctx||reduce.matches){motion.hidden=true;return}
  let width=0,height=0,dpr=1,raf=0,visible=true,paused=false,last=0,clock=0,px=0,py=0,mx=0,my=0;
  const dots=Array.from({length:96},(_,i)=>({x:(Math.random()-.5)*2.7,y:(Math.random()-.5)*1.8,z:.15+Math.random()*.85,phase:Math.random()*Math.PI*2,speed:.035+Math.random()*.045,r:.45+Math.random()*1.8,c:i%5===0?'151,184,206':'239,195,129'}));
  function resize(){const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;width=r.width;height=r.height;dpr=Math.min(1.5,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(!paused)draw(clock)}
  function draw(t){
    if(!width||!height)return;ctx.clearRect(0,0,width,height);const mobile=width<780;const cx=width*(mobile?.66:.72),cy=height*.43;const scale=Math.min(width,height)*.58;
    for(const d of dots){const depth=.48+d.z,orbit=t*d.speed+d.phase;const x=cx+(d.x+Math.sin(orbit)*.13+px*.10)*scale/depth;const y=cy+(d.y+Math.cos(orbit*.8)*.12+py*.08)*scale/depth;
      if(x<-15||x>width+15||y<-15||y>height+15)continue;
      const radius=Math.min(6,d.r/depth),alpha=(.12+.33*(.5+.5*Math.sin(t*.7+d.phase)))*(1.2-d.z*.4);
      if(radius>2.2){const g=ctx.createRadialGradient(x,y,0,x,y,radius*4);g.addColorStop(0,'rgba('+d.c+','+(alpha*.47)+')');g.addColorStop(1,'rgba('+d.c+',0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,radius*4,0,Math.PI*2);ctx.fill()}
      ctx.fillStyle='rgba('+d.c+','+alpha+')';ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    }
  }
  function frame(now){raf=0;if(paused||!visible||document.hidden||reduce.matches||hero.hidden)return;const dt=last?Math.min(.06,(now-last)/1000):0;last=now;clock+=dt;px+=(mx-px)*.032;py+=(my-py)*.032;draw(clock);raf=requestAnimationFrame(frame)}
  function start(){if(!raf&&!paused&&visible&&!document.hidden&&!reduce.matches&&!hero.hidden){last=0;raf=requestAnimationFrame(frame)}}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0}
  function update(){if(paused||!visible||document.hidden||reduce.matches||hero.hidden)stop();else start()}
  motion.addEventListener('click',()=>{paused=!paused;hero.classList.toggle('paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'▶  Хөдөлгөөн үргэлжлүүлэх':'Ⅱ  Хөдөлгөөн зогсоох';update()});
  if(matchMedia('(pointer:fine)').matches){hero.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5});hero.addEventListener('pointerleave',()=>{mx=0;my=0})}
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{resize();update()}).observe(stage);else window.addEventListener('resize',resize);
  if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update()},{threshold:.02}).observe(hero);
  new MutationObserver(update).observe(hero,{attributes:true,attributeFilter:['hidden']});document.addEventListener('visibilitychange',update);reduce.addEventListener('change',update);
  resize();start();
}
cinematicHome();
