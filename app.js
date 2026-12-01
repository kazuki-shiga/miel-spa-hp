const $=s=>document.querySelector(s);const app=$('#app');let announcements=[];let shop=null;let banners=[],bannerTimer=null,bannerEvents=null;let liveData=false;let shifts=[],scheduleDay=cmsBusinessDay(),scheduleLoaded=false,scheduleError=false;const H=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let people=[],blogPeople=new Map(),legacyIds=new Map();
let posts=[],blogState="loading",blogLimit=30;
const threads='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 7c-1-4-10-7-14-1-3 5-1 14 5 15 8 1 12-6 8-10-3-3-10-2-9 2 1 4 7 2 7-3 0-5-5-5-7-3"/></svg>';
const insta='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".7"/></svg>';
function person(id){return people.find(p=>p.id===(legacyIds.get(id)||id))||blogPeople.get(id)||{id:'',name:'セラピスト',room:''}}
function social(p){return p.social?'<div class="socials"><a class="social" href="'+H(p.social)+'" target="_blank" rel="noopener noreferrer" aria-label="'+H(p.name)+'のSNS">'+(p.social.includes('instagram.com')?insta:p.social.includes('threads.')?threads:'<span aria-hidden="true">SNS</span>')+'</a></div>':''}
function tags(p){return (p.tags||[]).map(t=>'<span class="tag">'+H(t)+'</span>').join('')}
function stats(p){return [p.age&&p.age+'歳',p.height&&p.height+'cm',p.bloodType&&p.bloodType+'型'].filter(Boolean).join(' / ')}
function portrait(p){return `<div class="portrait tone${p.color||0}">${p.photo?`<img class="profile-photo" src="${H(p.photo)}" alt="${H(p.name)}" loading="lazy">`:''}<a class="portrait-name ${p.photo?'with-photo':''}" href="#/therapist/${H(p.id)}" aria-label="${H(p.name)}のプロフィール">${H(p.name)}</a>${p.room?`<span class="room">${H(p.room)}</span>`:''}${social(p)}${p.photo?'':'<span class="photo-label">写真準備中</span>'}</div>`}
function card(p){return `<article class="card luxe-card shift-card">${portrait(p)}<div class="card-body"><div class="name-row"><h3><a href="#/therapist/${H(p.id)}">${H(p.name)}</a></h3>${tags(p)}</div><div class="time"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><span>${H(p.shiftTime)}</span></div><a class="button" href="#/reserve?person=${H(p.id)}">予約・空き確認</a><div class="card-links"><a href="#/therapist/${H(p.id)}">プロフィール</a><a href="#/blog?person=${H(p.id)}">ブログ</a></div></div></article>`}
function scheduleDate(i){return new Date(Date.parse(scheduleDay+'T00:00:00Z')+i*86400000).toISOString().slice(0,10)}
function clock(m){return (m>=1440?'翌':'')+String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function scheduledPeople(i=0,pid=null){return shifts.filter(s=>s.day===scheduleDate(i)&&(!pid||s.pid===(legacyIds.get(pid)||pid))).map(s=>({...person(s.pid),id:s.pid,name:person(s.pid).id?person(s.pid).name:s.name,photo:person(s.pid).photo||s.photo,room:s.room,shiftTime:clock(s.start)+'〜'+clock(s.end)}))}
function shiftEmpty(){return `<p class="empty">${scheduleError?'出勤情報を読み込めませんでした。LINE・電話でお問い合わせください。':!scheduleLoaded?'出勤情報を読み込んでいます…':'この条件の出勤はまだ掲載されていません。'}</p>`}
function blogCard(b,filter=''){
 const link='#/article/'+encodeURIComponent(b.id)+(filter?'?'+new URLSearchParams({person:filter}):'');
 return `<a class="blog-card" href="${H(link)}"><div class="blog-art">${b.photo?`<img src="${H(b.photo)}" alt="" loading="lazy">`:'<span class="blog-placeholder">MIEL SPA <small>BLOG</small></span>'}</div><div class="blog-meta"><span>${H(b.name)}</span><time datetime="${H(b.postedAt)}">${H(blogDate(b.postedAt))}</time></div><h3>${H(b.title)}</h3></a>`;
}
function blogEmpty(message='まだ投稿はありません。'){
 return `<p class="empty" role="status">${blogState==='loading'?'ブログを読み込んでいます…':blogState==='error'?'ブログを読み込めませんでした。時間をおいて再度お試しください。':H(message)}</p>${blogState==='error'?'<button type="button" class="button light" data-retry-blog>再読み込み</button>':''}`;
}
function latestBlog(){return `<section class="soft" id="latest-blog"><div class="wrap">${head('BLOG','最新ブログ','<a class="text-link" href="#/blog">ブログ一覧を見る</a>')}<div class="blog-grid">${posts.slice(0,3).map(b=>blogCard(b)).join('')||blogEmpty()}</div></div></section>`}
function profileBlog(p){return `<section class="wrap" id="profile-blog" data-profile-blog="${H(p.id)}">${head('PERSONAL BLOG',H(p.name)+'のブログ')}<div class="blog-grid">${posts.filter(b=>b.pid===p.id).slice(0,6).map(b=>blogCard(b,p.id)).join('')||blogEmpty()}</div>${posts.some(b=>b.pid===p.id)?`<p><a class="button light" href="#/blog?person=${encodeURIComponent(p.id)}">このセラピストのブログ一覧</a></p>`:''}</section>`}
function head(en,jp,link=''){return `<div class="section-head"><div><div class="eyebrow">${en}</div><h2>${jp}</h2></div>${link}</div>`}
function roomTabs(){return `<div class="tabs" aria-label="ルームで絞り込み">${['すべて',...(shop?.rooms.map(r=>r.name)||['草津ルーム','大津ルーム'])].map((r,i)=>`<button data-room="${r}" class="${i===0?'active':''}" aria-pressed="${i===0}">${r}</button>`).join('')}</div>`}
function newFace(){const p=people.find(p=>p.tags.some(t=>/新人|new/i.test(t)));return p?`<section class="wrap">${head('NEW FACE','新しいセラピスト')}<div class="profile"><div>${portrait(p)}</div><div><span class="tag">NEW FACE</span><h2>${H(p.name)}</h2><p>${H(p.intro.slice(0,150))}</p><a class="button light" href="#/therapist/${p.id}">プロフィールを見る →</a></div></div></section>`:''}
function home(){return `<section class="approved-hero" aria-label="MIEL SPA 草津・大津 メンズエステ"><h1 class="hero-accessible-title">MIEL SPA｜草津・大津 メンズエステ</h1><img src="assets/miel-hero-approved.jpeg" alt="MIEL SPA — MEN’S RELAXATION。何も考えられなくなるその瞬間まで" width="1536" height="1024" fetchpriority="high"></section><nav class="home-quick" aria-label="セラピストを探す"><a href="#/schedule">本日の出勤を見る <span>→</span></a><a href="#/therapists">セラピスト一覧 <span>→</span></a></nav>${homeHours()}${homeBanners()}<section class="wrap today-section">${head('TODAY’S THERAPIST','本日の出勤','<span class="muted">空き状況はお問い合わせ</span>')}${roomTabs()}<div id="people-grid" class="grid">${scheduledPeople().map(p=>card(p)).join('')||shiftEmpty()}</div><div class="center"><a class="button light" href="#/schedule">週間スケジュールを見る →</a> <a class="button light" href="#/therapists">セラピスト一覧を見る →</a></div></section>${homeAnnouncements()}${latestBlog()}${newFace()}<section class="wrap no-margin">${head('SYSTEM','料金のご案内','<a class="text-link" href="#/system">詳しく見る →</a>')}${shop?`<div class="price-row">${shop.courses.slice(0,3).map(c=>`<div>${H(c.name)}<strong>${H(c.fee)}</strong></div>`).join('')}</div>`:storeLoading()}</section>`}
function schedule(params){const pid=params.get('person');return `<section class="wrap"><div class="page-title"><div class="eyebrow">SCHEDULE</div><h1>出勤スケジュール</h1><p class="muted">${pid?H(person(pid).name)+'の出勤予定':'場所と日付から選べます。'}</p></div><p class="note">掲載時間は出勤予定です。予約の空き状況はLINE・電話でお問い合わせください。深夜は営業開始日の出勤表に掲載しています。</p><div class="day-row">${Array.from({length:Math.max(7,...shifts.map(s=>Math.min(31,Math.round((Date.parse(s.day)-Date.parse(scheduleDay))/86400000)+1)))},(_,i)=>{const d=scheduleDate(i);const label=Number(d.slice(5,7))+'/'+Number(d.slice(8));return `<button data-day="${i}" aria-pressed="${i===0}" class="${i===0?'active':''}">${label}<small>(${new Date(d+'T00:00:00Z').toLocaleDateString('ja-JP',{weekday:'short',timeZone:'Asia/Tokyo'})})</small></button>`}).join('')}</div>${roomTabs()}<div class="grid" id="people-grid">${scheduledPeople(0,pid).map(p=>card(p)).join('')||shiftEmpty()}</div><div class="center"><a class="button light" href="#/reserve">電話・LINEで予約する →</a></div></section>`}
function therapistCard(p){return `<article class="card directory-card luxe-card">${portrait(p)}<div class="card-body"><div class="name-row"><h2><a href="#/therapist/${H(p.id)}">${H(p.name)}</a></h2>${tags(p)}</div>${stats(p)?`<p class="cms-stats">${H(stats(p))}</p>`:''}${p.goodAt?`<p class="cms-stats">得意な施術　${H(p.goodAt)}</p>`:''}<a class="button light" href="#/therapist/${H(p.id)}">プロフィール</a><div class="card-links"><a href="#/schedule?person=${H(p.id)}">出勤予定</a><a href="#/blog?person=${H(p.id)}">ブログ</a></div></div></article>`}
function therapists(){return `<section class="wrap directory"><div class="page-title"><div class="eyebrow">OUR THERAPISTS</div><h1>セラピスト一覧</h1><p class="muted">気になるセラピストの写真から、プロフィールへ。</p></div><p class="directory-count" id="directory-count" role="status">${people.length}名のセラピスト</p><div class="grid" id="people-grid">${people.map(therapistCard).join('')||'<p class="empty">セラピスト情報が表示されません。時間をおいて再読み込みしてください。</p>'}</div><div class="directory-footer"><p>日時から選びたい方はこちら</p><a class="button" href="#/schedule">出勤スケジュールを見る</a></div></section>`}
function profileGallery(p){const photos=p.photos?.length?p.photos:(p.photo?[p.photo]:[]);if(!photos.length)return portrait(p);return `<div class="therapist-gallery"><div class="gallery-stage"><div class="gallery-track" id="gallery-track" tabindex="0" role="region" aria-label="${H(p.name)}の写真。左右にスワイプ、または下の写真を選択">${photos.map((id,i)=>`<div class="gallery-slide"><img src="${H(id)}" alt="${H(p.name)}の写真 ${i+1}" ${i?'loading="lazy"':''}></div>`).join('')}</div>${p.room?`<span class="room">${H(p.room)}</span>`:''}${social(p)}<span class="gallery-counter" id="gallery-counter">1 / ${photos.length}</span></div>${photos.length>1?`<p class="gallery-hint">横にスワイプして写真を見る</p><div class="gallery-thumbs" aria-label="写真を選ぶ">${photos.map((id,i)=>`<button type="button" data-gallery-index="${i}" aria-label="写真${i+1}を見る" aria-pressed="${i===0}"><img src="${H(id)}" alt="" loading="lazy"></button>`).join('')}</div>`:''}</div>`}
function profile(id){
 if(!liveData)return storeLoading();
 const p=people.find(p=>p.id===(legacyIds.get(id)||id));
 if(!p)return '<section class="wrap"><h1>プロフィールは公開されていません</h1><a href="#/therapists">一覧に戻る</a></section>';
 const fields=[['年齢',p.age&&p.age+'歳'],['身長',p.height&&p.height+'cm'],['血液型',p.bloodType&&p.bloodType+'型'],['得意な施術',p.goodAt]];
 return `<section class="wrap"><a class="back" href="#/therapists">← セラピスト一覧</a><div class="profile">${profileGallery(p)}<div><div class="eyebrow">THERAPIST PROFILE</div><h1>${H(p.name)}</h1>${tags(p)}<dl>${fields.filter(([,value])=>value).map(([label,value])=>`<dt>${label}</dt><dd>${H(value)}</dd>`).join('')}</dl><div class="cms-rich">${p.comment}</div><div class="status">空き状況はLINE・電話でご確認ください</div><a class="button" href="#/reserve?person=${H(p.id)}">このセラピストを予約</a> <a class="button light" href="#/schedule?person=${H(p.id)}">週間スケジュールを見る</a></div></div></section>${profileBlog(p)}`;
}
function blogItems(params){
 const pid=params.get('person')||'',key=legacyIds.get(pid)||pid;
 return posts.filter(b=>!key||b.pid===key);
}
function blogMore(count){
 return blogLimit<count?`<button type="button" class="button light" data-blog-more aria-controls="blog-results">もっと見る</button>`:'';
}
function blog(params){
 const pid=params.get('person')||'',selected=legacyIds.get(pid)||pid,items=blogItems(params);
 const authors=[...new Map(posts.map(b=>[b.pid,b.name])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'ja'));
 return `<section class="wrap public-blog"><div class="page-title"><div class="eyebrow">THERAPIST BLOG</div><h1>ブログ</h1></div><div class="blog-filter"><label for="blog-person">セラピストで絞り込み</label><select id="blog-person"><option value="">すべてのセラピスト</option>${authors.map(([id,name])=>`<option value="${H(id)}" ${id===selected?'selected':''}>${H(name)}</option>`).join('')}</select></div><p id="blog-count" role="status">${blogState==='ready'?`${items.length}件中 ${Math.min(blogLimit,items.length)}件を表示`:''}</p><div class="blog-grid" id="blog-results">${items.slice(0,blogLimit).map(b=>blogCard(b,selected)).join('')||blogEmpty('該当する記事はありません。')}</div><div class="center" id="blog-more">${blogMore(items.length)}</div></section>`;
}
function article(id,params){
 let decoded='';try{decoded=decodeURIComponent(id||'')}catch{}
 const b=posts.find(b=>b.id===decoded);
 const filter=params.get('person');const back='#/blog'+(filter?'?'+new URLSearchParams({person:filter}):'');
 const goBack=`<a class="back" href="${H(back)}">← ブログ一覧へ戻る</a>`;
 if(!b)return `<section class="wrap">${goBack}${blogEmpty('記事が見つかりません。')}</section>`;
 const p=people.find(p=>p.id===b.pid);
 return `<section class="wrap"><article class="article blog-article">${goBack}<div class="eyebrow">THERAPIST BLOG</div><h1>${H(b.title)}</h1><p class="blog-byline">${p?`<a class="text-link" href="#/therapist/${encodeURIComponent(p.id)}">${H(b.name)}</a>`:H(b.name)} <time datetime="${H(b.postedAt)}">${H(blogDate(b.postedAt))}</time></p>${b.photo?`<img class="blog-cover" src="${H(b.photo)}" alt="">`:''}<div class="article-body cms-rich">${cmsRich(b.content)}</div>${p?nextShiftNote(p):''}<div class="center"><a class="button light" href="${H(back)}">ブログ一覧へ戻る</a></div></article></section>`;
}
function reserve(params){const contact=shop||{phone:"070-5538-6706",reception:"10:00〜翌3:30"};const pid=params.get('person')||'',p=people.find(p=>p.id===(legacyIds.get(pid)||pid));return `<section class="wrap"><div class="booking booking-contact"><div class="page-title"><div class="eyebrow">RESERVATION</div><h1>ご予約・空き状況</h1><p>お電話、またはLINEからお問い合わせください。</p></div>${p?`<div class="booking-person"><strong>${H(p.name)}をご希望のお客様へ</strong><p>ご連絡の際に「${H(p.name)}希望」とお伝えください。</p></div>`:''}<div class="contact-options"><section class="contact-option"><h2>電話で予約</h2><p>お急ぎのご予約・空き状況の確認はこちら。</p><a class="contact-action contact-phone" href="tel:${contact.phone.replace(/[^0-9]/g,'')}">電話する</a><a class="contact-number" href="tel:${contact.phone.replace(/[^0-9]/g,'')}">${H(contact.phone)}</a><p class="muted">受付 ${H(contact.reception)}</p></section><section class="contact-option"><h2>LINEで予約</h2><p>ご希望をメッセージでお送りください。</p><a class="contact-action contact-line" href="${H(cmsLine(p?.name))}" target="_blank" rel="noopener noreferrer">LINEで予約</a><p class="muted">店舗のLINEが開きます。</p></section></div><div class="booking-guide"><h2>ご予約時にお伝えください</h2><p>ご希望の日付・時間、草津／大津、コース、セラピスト名をお知らせいただくとスムーズです。</p><p>ご予約は受付からのご案内・確認後に確定します。</p></div><a class="text-link" href="#/schedule${p?'?person='+p.id:''}">出勤スケジュールを確認する →</a></div></section>`}
function storeLoading(){return `<section class="wrap"><p class="note">${scheduleError?'店舗情報を読み込めませんでした。ページを再読み込みしてください。':'店舗情報を読み込んでいます…'}</p>${scheduleError?'<a class="button light" href="https://miel-spa.site/reservation.html" target="_blank" rel="noopener">現在の公式HPで問い合わせる</a>':''}</section>`}
function menuRows(rows){return '<div class="menu-list">'+rows.map(r=>`<div class="menu-item"><strong>${H(r.name)}</strong><span>${H(r.fee)}</span></div>`).join('')+'</div>'}
function system(){if(!shop)return storeLoading();return `<section class="wrap store-public"><div class="page-title"><div class="eyebrow">SYSTEM</div><h1>料金のご案内</h1><p>営業時間 ${H(shop.hours)}</p></div><section><h2>コース料金</h2>${shop.courses.length?menuRows(shop.courses):'<p class="empty">コース料金はお問い合わせください。</p>'}</section>${shop.options.length?`<section><h2>延長・指名・オプション料金</h2>${menuRows(shop.options)}</section>`:''}<div class="center"><a class="button" href="#/reserve">電話・LINEで予約する</a> <a class="button light" href="#/policy">利用規約を見る</a></div></section>`}
function policy(){if(!shop)return storeLoading();return `<section class="wrap store-public"><div class="page-title"><div class="eyebrow">POLICY</div><h1>利用規約</h1></div><article class="cms-rich">${shop.policy||'<p>利用規約については店舗へお問い合わせください。</p>'}</article></section>`}
function access(){if(!shop)return storeLoading();return `<section class="wrap store-public"><div class="page-title"><div class="eyebrow">ACCESS</div><h1>アクセス・ルーム案内</h1><p>草津・大津のプライベート空間で、ゆっくりと。</p></div><div class="access-grid">${shop.rooms.map((r,i)=>`<article class="room-guide"><span class="eyebrow">ROOM ${String(i+1).padStart(2,'0')}</span><h2>${H(r.name)}</h2><p class="store-text">詳しい場所はご予約時にご案内します。</p>${r.map?`<iframe class="room-map" src="${H(r.map)}" title="${H(r.name)}のGoogleマップ" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><p><a class="text-link" href="${H(r.map)}" target="_blank" rel="noopener noreferrer">地図を別画面で見る</a></p>`:''}<a class="button" href="#/schedule">出勤情報を見る</a></article>`).join('')}</div><section class="visit-guide"><h2>ご来店までの流れ</h2><ol><li>出勤情報から、ご希望のセラピストをお選びください。</li><li>電話・LINEで、ご希望の日時・コース・ルームをお伝えください。</li><li>受付の案内をご確認のうえ、ご予約のお時間にお越しください。</li></ol><p>営業時間 ${H(shop.hours)}<br>電話受付 ${H(shop.reception)}</p><a class="button" href="#/reserve">電話・LINEで予約する</a></section></section>`}
let legacyRecruit=null,siteExtrasLoaded=false;
function recruitSection(value,index){
 if(typeof value==='string')return {title:'募集要項 '+(index+1),html:cmsRich(value)};
 if(!value||typeof value!=='object')return null;
 const title=value.title||value.name||value.label||'募集要項 '+(index+1);
 const raw=value.body||value.detail||value.value||value.description||value.content||value.text||value.answer;
 return raw?{title,html:cmsRich(raw)}:null;
}
function recruit(){
 if(!shop)return storeLoading();
 const r=shop.recruit||{}, legacy=legacyRecruit?.published?legacyRecruit:null;
 const requirements=(Array.isArray(r.requirements)?r.requirements:[]).map(recruitSection).filter(Boolean);
 const fallback=legacy?.body?.split(/\n\s*\n/).filter(Boolean).map(text=>{
  const [line,...rest]=text.split('\n');
  return {title:line.replace(/^【|】$/g,''),html:H(rest.join('\n'))};
 })||[];
 const income=[r.monthlyIncome,r.incomeExample,r.salaryExample].filter(Boolean).map(raw=>({title:'月収例',html:cmsRich(raw)}));
 const qa=(r.qa||r.faq||[]);const questions=Array.isArray(qa)?qa.map((q,i)=>recruitSection(typeof q==='object'&&q?{...q,title:q.question||q.title}:q,i)).filter(Boolean):[];
 const sections=requirements.length?[...requirements,...income,...questions]:[...fallback,...income,...questions];
 const monthExample=!requirements.length&&legacy&&!income.length?`<section class="recruit-text"><h2>月収例</h2><p>月8日勤務で約28.8万円。既存の勤務例（6時間・接客3件で受取36,000円、オプション報酬込み）を月8日に換算した目安です。</p><p class="muted">実際の収入は勤務時間・施術件数・オプションなどで変動します。</p></section>`:'';
 return `<article class="wrap store-public recruit-public"><div class="page-title"><div class="eyebrow">RECRUIT</div><h1>セラピスト募集</h1><p>草津・大津で、あなたに合う働き方を。</p></div><h2>募集要項</h2>${sections.map(x=>`<section class="recruit-text"><h3>${H(x.title)}</h3><div class="cms-rich store-text">${x.html}</div></section>`).join('')||`<p class="empty">${siteExtrasLoaded?'募集条件は店舗へお問い合わせください。':'求人情報を読み込んでいます…'}</p>`}${monthExample}<a class="button" href="${H(cmsLine())}" target="_blank" rel="noopener noreferrer">LINEで問い合わせる</a></article>`;
}
function syncStoreChrome(){
 const info=$('#footer-store-info');if(shop&&info)info.textContent='草津・大津 ｜ '+shop.hours;
 document.querySelectorAll('[data-recruit-link]').forEach(a=>a.hidden=false);
 const [,query='']=(location.hash.slice(1)||'/').split('?');
 const id=new URLSearchParams(query).get('person')||(/^#\/therapist\//.test(location.hash)?location.hash.split('/')[2]:'');
 const p=people.find(p=>p.id===(legacyIds.get(id)||id));
 const line=$('.booking-dock .contact-line');if(line)line.href=cmsLine(p?.name);
}
let currentRoom='すべて',currentDay=0;
function filterPeople(){const [path,q='']=(location.hash.slice(1)||'/').split('?');const pid=new URLSearchParams(q).get('person');const isSchedule=path==='/'||path==='/schedule';let list=isSchedule?scheduledPeople(path==='/'?0:currentDay,pid):people;list=list.filter(p=>currentRoom==='すべて'||p.room===currentRoom);if($('#people-grid'))$('#people-grid').innerHTML=list.map(p=>path==='/therapists'?therapistCard(p):card(p)).join('')||(isSchedule?shiftEmpty():'<p class="empty">このルームのセラピストはまだ掲載されていません。</p>');if($('#directory-count'))$('#directory-count').textContent=(currentRoom==='すべて'?'':currentRoom+' · ')+list.length+'名のセラピスト'}
function render(){clearInterval(bannerTimer);bannerEvents?.abort();let [path,q='']=(location.hash.slice(1)||'/').split('?');let params=new URLSearchParams(q);currentRoom='すべて';currentDay=0;let parts=path.split('/');app.innerHTML=path==='/'?home():path==='/schedule'?schedule(params):path==='/therapists'?therapists():parts[1]==='therapist'?profile(parts[2]):path==='/blog'?blog(params):parts[1]==='article'?article(parts[2],params):path==='/reserve'?reserve(params):path==='/system'?system():path==='/access'?access():path==='/policy'?policy():path==='/recruit'?recruit():path==='/news'?newsPage(params):parts[1]==='news'?newsDetail(parts[2]):`<section class="wrap"><h1>ページが見つかりません</h1><a href="#/">ホームへ戻る</a></section>`;app.className='reveal';document.querySelectorAll('.mobile-menu').forEach(m=>m.open=false);document.querySelectorAll('.site-shortcuts a').forEach(a=>{if(a.getAttribute('href')==='#'+path)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});document.body.classList.toggle('is-recruit',path==='/recruit');document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('active',path==='/'?a.dataset.nav==='home':path.includes(a.dataset.nav)||(parts[1]==='article'&&a.dataset.nav==='blog')));document.title=(path==='/policy'?'利用規約｜':path==='/access'?'アクセス｜':path==='/recruit'?'求人・採用｜':path==='/system'?'料金｜':parts[1]==='news'?'お知らせ・クーポン｜':path==='/therapists'?'セラピスト一覧｜':(path==='/blog'||parts[1]==='article')?'ブログ｜':path==='/reserve'?'ご予約｜':parts[1]==='therapist'?person(parts[2]).name+'｜':'')+'MIEL SPA';syncStoreChrome();initBanners();window.scrollTo(0,0)}
document.addEventListener('click',e=>{const room=e.target.closest('[data-room]');if(room){currentRoom=room.dataset.room;document.querySelectorAll('[data-room]').forEach(b=>{b.classList.toggle('active',b===room);b.setAttribute('aria-pressed',b===room)});filterPeople()}const day=e.target.closest('[data-day]');if(day){currentDay=Number(day.dataset.day);document.querySelectorAll('[data-day]').forEach(b=>{b.classList.toggle('active',b===day);b.setAttribute('aria-pressed',b===day)});filterPeople()}if(e.target.closest('.close,.close-action'))$('#notice').close()});
document.addEventListener('change',e=>{if(e.target.id==='blog-person')location.hash='#/blog'+(e.target.value?'?person='+e.target.value:'')});
function loadCms(data){
 if(!data||!Array.isArray(data.therapists)||!Array.isArray(data.schedules))throw new Error('CMS unavailable');
 shifts=cmsShifts(data);
 const clockRange=(start,end)=>[start,end&&(end<start?'翌':'')+end].filter(Boolean).join('〜');
 shop={name:'MIEL SPA',phone:'070-5538-6706',hours:clockRange(data.openTimeStart,data.openTimeEnd),reception:clockRange(data.receptionTimeStart,data.receptionTimeEnd),...cmsFees(data),rooms:(data.rooms||[]).map(r=>({name:String(r.name),map:cmsUrl(r.mapUrl)})),policy:cmsRich(data.policy),recruit:data.recruit};
 people=data.therapists.map((p,i)=>{
  const photos=Array.from({length:6},(_,n)=>cmsUrl(p['img'+(n+1)])).filter(Boolean);
  return {id:String(p.id),name:String(p.therapistName),age:p.age,height:p.height,bloodType:p.bloodType,goodAt:p.goodAt,photos,photo:photos[0],social:cmsPublicLink(cmsUrl(p.xUrl)),tags:(p.tags||[]).map(t=>String(t.tag??t)).filter(Boolean),comment:cmsRich(p.comment),intro:cmsPlain(p.comment),color:i%3};
 });
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 announcements=(data.notices||[]).map(n=>{
  const body=cmsPlain(n.detail),html=cmsRich(n.detail),date=cmsDate(n.noticeAt);
  const known=html.includes('/1ff94950-2017-4e08-a833-1e0e2f6f20a6.jpeg');
  return {id:String(n.id),title:String(n.title),body,html,date,starts:cmsDate(n.starts||n.startAt),ends:cmsDate(n.ends||n.endAt),kind:n.kind==='coupon'||known||/クーポン|割引/.test(n.title)?'coupon':'news',benefit:n.benefit||(known?'ご新規様 2,000円OFF':'')};
 }).filter(n=>(!n.starts||n.starts<=today)&&(!n.ends||n.ends>=today)).sort((a,b)=>b.date.localeCompare(a.date));
 liveData=true;scheduleLoaded=true;
}
try{loadCms(window.shopData)}catch(error){scheduleError=true;console.error('MIEL SPA CMS',error)}
banners=[{photo:'slide-1.jpg',title:'公式LINEリニューアル',link:'https://lin.ee/sqiyl3R'},{photo:'slide-2.jpg',title:'大人の女性による極上のリラクゼーション',link:''},{photo:'slide-3.jpg',title:'初回限定割引 ご新規様2,000円OFF',link:''},{photo:'slide-4.jpg',title:'新人割引 2000円OFF',link:''}];
window.addEventListener('hashchange',()=>{blogLimit=30;render()});render();loadPublicBlog();
fetch('/api/data').then(r=>{if(!r.ok)throw new Error('unavailable');return r.json()}).then(d=>{
 banners=(d.banners||[]).filter(b=>!/(クーポン|割引|円\s*OFF)/i.test(b.title)&&!String(b.link||'').startsWith('#/news/'));banners=banners.map(b=>({...b,link:/公式LINE/.test(b.title)?cmsLine():cmsPublicLink(b.link)}));legacyRecruit=d.store?.recruit;
 for(const p of d.people||[]){
  blogPeople.set(p.id,{id:p.id,name:p.name,room:p.room});
  const match=people.find(t=>t.name.normalize('NFKC').trim()===p.name.normalize('NFKC').trim());
  if(match)legacyIds.set(p.id,match.id);
 }
}).catch(error=>console.error('MIEL SPA site extras',error)).finally(()=>{
 siteExtrasLoaded=true;
 const path=(location.hash.slice(1)||'/').split('?')[0];
 if(path==='/schedule'||path==='/therapists'||path.startsWith('/article/'))return;
 if(path==='/blog'){const pid=new URLSearchParams(location.hash.split('?')[1]||'').get('person');if(pid&&legacyIds.has(pid))refreshBlog();return}
 const y=window.scrollY;render();window.scrollTo(0,y);
});
async function loadPublicBlog(){
 blogState='loading';refreshBlog();
 try{
  const response=await fetch(PUBLIC_BLOG_URL,{cache:'no-cache',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('Blog feed unavailable');
  posts=normalizeBlog(await response.json());blogState='ready';
 }catch(error){blogState='error';console.error('MIEL SPA blog',error)}
 refreshBlog();
}
function refreshBlog(){
 const [path,q='']=(location.hash.slice(1)||'/').split('?');
 if(path==='/'){const section=$('#latest-blog');if(section)section.outerHTML=latestBlog()}
 else if(path==='/blog'||path.startsWith('/article/'))app.innerHTML=path==='/blog'?blog(new URLSearchParams(q)):article(path.split('/')[2],new URLSearchParams(q));
 else if(path.startsWith('/therapist/')){
  const section=$('#profile-blog'),p=people.find(p=>p.id===section?.dataset.profileBlog);if(p)section.outerHTML=profileBlog(p);
 }
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-retry-blog]')){loadPublicBlog();return}
 const more=e.target.closest('[data-blog-more]');if(!more)return;
 const params=new URLSearchParams(location.hash.split('?')[1]||''),items=blogItems(params),old=blogLimit;
 blogLimit+=30;
 const results=$('#blog-results');results.insertAdjacentHTML('beforeend',items.slice(old,blogLimit).map(b=>blogCard(b,params.get('person')||'')).join(''));
 $('#blog-count').textContent=`${items.length}件中 ${Math.min(blogLimit,items.length)}件を表示`;
 $('#blog-more').innerHTML=blogMore(items.length);results.children[old]?.focus({preventScroll:true});
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-gallery-index]');if(!b)return;const track=$('#gallery-track');const slide=track?.children[Number(b.dataset.galleryIndex)];if(slide)track.scrollTo({left:slide.offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
document.addEventListener('scroll',e=>{if(e.target.id!=='gallery-track')return;const track=e.target,index=Math.max(0,Math.min(track.children.length-1,Math.round(track.scrollLeft/track.clientWidth)));$('#gallery-counter').textContent=(index+1)+' / '+track.children.length;document.querySelectorAll('[data-gallery-index]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.galleryIndex)===index))},true);

function noticePeriod(n){return n.starts&&n.ends?n.starts.replaceAll('-','/')+'〜'+n.ends.replaceAll('-','/'):n.ends?n.ends.replaceAll('-','/')+'まで':n.starts?n.starts.replaceAll('-','/')+'から':n.date?n.date.replaceAll('-','/'):'期間の指定なし'}
function noticeCard(n){return `<a class="notice-card ${n.kind==='coupon'?'coupon-card':''}" href="#/news/${H(n.id)}"><div class="notice-meta"><span class="notice-kind">${n.kind==='coupon'?'クーポン':'お知らせ'}</span><span>${H(noticePeriod(n))}</span></div><h3>${H(n.title)}</h3>${n.kind==='coupon'?`<p class="coupon-benefit">${H(n.benefit)}</p>`:`<p class="notice-excerpt">${H(n.body)}</p>`}<span class="notice-more">${n.kind==='coupon'?'ご利用条件を見る':'詳しく見る'} →</span></a>`}
function homeAnnouncements(){return announcements.length?`<section class="wrap">${head('NEWS & COUPONS','お知らせ・クーポン','<a class="text-link" href="#/news">すべて見る →</a>')}<div class="notice-grid">${announcements.slice(0,3).map(noticeCard).join('')}</div></section>`:''}
function newsPage(params){const kind=params.get('kind')||'all';const items=announcements.filter(n=>kind==='all'||n.kind===kind||(kind==='news'&&n.kind==='coupon'));return `<section class="wrap"><div class="page-title"><div class="eyebrow">NEWS & COUPONS</div><h1>お知らせ・クーポン</h1></div><div class="tabs notice-tabs">${[['all','すべて'],['news','お知らせ'],['coupon','クーポン']].map(([k,t])=>`<a class="button ${kind===k?'':'light'}" href="#/news${k==='all'?'':'?kind='+k}" ${kind===k?'aria-current="page"':''}>${t}</a>`).join('')}</div><div class="notice-grid">${items.map(noticeCard).join('')||`<p class="empty">${scheduleError?'読み込めませんでした。ページを再読み込みしてください。':liveData?'現在、掲載中の記事はありません。':'読み込んでいます…'}</p>`}</div></section>`}
function newsDetail(id){const n=announcements.find(n=>n.id===id);if(!n)return `<section class="wrap"><h1>${liveData?'現在、このお知らせは掲載されていません':'読み込み中です'}</h1><p>${liveData?'掲載終了、または非公開になっている場合があります。':''}</p><a class="button light" href="#/news">一覧に戻る</a></section>`;return `<section class="wrap"><article class="article news-detail"><a class="back" href="#/news">← お知らせ・クーポン一覧</a><span class="notice-kind">${n.kind==='coupon'?'クーポン':'お知らせ'}</span><h1>${H(n.title)}</h1>${n.kind==='coupon'?`<p class="coupon-benefit">${H(n.benefit)}</p>`:''}<p class="muted">${n.starts||n.ends?'有効期間':'掲載日'}：${H(noticePeriod(n))}</p>${n.kind==='coupon'?'<h2>ご利用条件・詳細</h2>':''}<div class="article-body">${n.html}</div>${n.kind==='coupon'?'<p class="note">ご利用条件をご確認のうえ、電話・LINEでお問い合わせください。</p>':''}<a class="button" href="#/reserve">電話・LINEで問い合わせる</a></article></section>`}
// Remove expired items from an already-open page without waiting for navigation.
setInterval(()=>{if(!liveData)return;const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);const active=announcements.filter(n=>!n.ends||n.ends>=today);const nextDay=cmsBusinessDay();const dateChanged=scheduleDay!==nextDay;if(active.length===announcements.length&&!dateChanged)return;announcements=active;scheduleDay=nextDay;const path=(location.hash.slice(1)||'/').split('?')[0];if(path==='/'||path==='/schedule'||path.startsWith('/news')){const y=window.scrollY;render();window.scrollTo(0,y)}},60000);

function homeHours(){return shop?`<div class="hero-hours"><p>受付時間 <span>${H(shop.reception)}</span></p><p>営業時間 <span>${H(shop.hours)}</span></p></div>`:''}
function homeBanners(){if(!banners.length)return '';return `<section class="promo-carousel" aria-label="店舗からのご案内" aria-roledescription="カルーセル"><div id="promo-track" class="promo-track" tabindex="0" aria-label="バナー。左右にスワイプできます">${banners.map((b,i)=>`<div class="promo-slide" role="group" aria-label="${i+1} / ${banners.length}">${b.link?`<a href="${H(b.link)}" ${b.link.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':''}>`:''}<img src="banner-media/${H(b.photo)}" alt="${H(b.title)}" ${i?'loading="lazy"':''}>${b.link?'</a>':''}</div>`).join('')}</div>${banners.length>1?`<button class="promo-arrow prev" data-promo-step="-1" aria-label="前のバナー">‹</button><button class="promo-arrow next" data-promo-step="1" aria-label="次のバナー">›</button><div class="promo-controls"><div class="promo-dots">${banners.map((_,i)=>`<button data-promo-index="${i}" aria-label="バナー${i+1}を見る" aria-pressed="${i===0}"></button>`).join('')}</div><button class="promo-play" id="promo-play" type="button" aria-label="自動切替を停止"><span aria-hidden="true">Ⅱ</span></button></div>`:''}</section>`}
function initBanners(){const track=$('#promo-track');if(!track||banners.length<2)return;const area=track.closest('.promo-carousel'),reduced=matchMedia('(prefers-reduced-motion: reduce)');bannerEvents=new AbortController();const signal=bannerEvents.signal;let index=0,paused=reduced.matches;const play=$('#promo-play');const update=()=>{play.innerHTML=paused?'<span aria-hidden="true">▶</span>':'<span aria-hidden="true">Ⅱ</span>';play.setAttribute('aria-label',paused?'自動切替を再生':'自動切替を停止')};const pause=()=>{paused=true;update()};const go=i=>{index=(i+banners.length)%banners.length;track.scrollTo({left:track.children[index].offsetLeft,behavior:reduced.matches?'instant':'smooth'})};
 area.addEventListener('click',e=>{const step=e.target.closest('[data-promo-step]'),dot=e.target.closest('[data-promo-index]');if(step){pause();go(index+Number(step.dataset.promoStep))}if(dot){pause();go(Number(dot.dataset.promoIndex))}if(play.contains(e.target)){paused=!paused;update()}},{signal});
 track.addEventListener('scroll',()=>{const slides=[...track.children];index=slides.reduce((best,el,i)=>Math.abs(el.offsetLeft-track.scrollLeft)<Math.abs(slides[best].offsetLeft-track.scrollLeft)?i:best,0);area.querySelectorAll('[data-promo-index]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))},{signal,passive:true});
 track.addEventListener('pointerdown',pause,{signal,passive:true});track.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pause();go(index+(e.key==='ArrowRight'?1:-1))}},{signal});area.addEventListener('focusin',e=>{if(e.target!==play)pause()},{signal});reduced.addEventListener('change',()=>{if(reduced.matches)pause()},{signal});
 bannerTimer=setInterval(()=>{if(!paused&&!document.hidden&&!area.matches(':hover')&&!track.contains(document.activeElement))go(index+1)},6000);update()}

function nextShiftNote(p){const next=shifts.filter(s=>s.pid===p.id&&s.day>=scheduleDay).sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start)[0];return next?`<div class="article-shift"><strong>${H(p.name)}の掲載中の出勤予定</strong><p>${H(next.day)} · ${H(next.room)} · ${clock(next.start)}〜${clock(next.end)}</p><small>出勤予定です。予約の空き状況はお問い合わせください。</small></div>`:''}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.mobile-menu').forEach(m=>m.open=false)});
document.addEventListener('click',e=>{if(!e.target.closest('.mobile-menu'))document.querySelectorAll('.mobile-menu').forEach(m=>m.open=false)});
