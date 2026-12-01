// Rebuild rich text from allowed elements instead of inserting CMS HTML verbatim.
function cmsRich(value){
 const input=new DOMParser().parseFromString(String(value??''),'text/html');
 const output=document.createElement('div');
 const allowed=new Set('P DIV SECTION BR STRONG B EM I U SPAN UL OL LI H2 H3 H4 BLOCKQUOTE TABLE THEAD TBODY TR TH TD IMG A'.split(' '));
 function copy(node,parent){
  if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return}
  if(node.nodeType!==1||['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','SVG','MATH'].includes(node.tagName))return;
  if(!allowed.has(node.tagName)){node.childNodes.forEach(n=>copy(n,parent));return}
  const el=document.createElement(node.tagName);
  if(node.tagName==='IMG'){
   const src=cmsUrl(node.getAttribute('src'));if(!src)return;
   el.src=src;el.alt=node.getAttribute('alt')||'お知らせの画像';el.loading='lazy';
   if(src.endsWith('/1ff94950-2017-4e08-a833-1e0e2f6f20a6.jpeg'))el.alt='初回限定割引 ご新規様2,000円OFF';
  }
  if(node.tagName==='A'){const href=cmsUrl(node.getAttribute('href'));if(href){el.href=cmsPublicLink(href);el.target='_blank';el.rel='noopener noreferrer'}}
  node.childNodes.forEach(n=>copy(n,el));parent.append(el);
 }
 input.body.childNodes.forEach(n=>copy(n,output));return output.innerHTML;
}
function cmsUrl(value){try{const u=new URL(value);if(u.protocol!=='https:')return '';
 if(u.hostname==='3days-cms-bucket-prod.s3.amazonaws.com'){
  const p=u.pathname,file=p.split('/').pop();
  if(p.startsWith('/cms-content/1052/img/'))return 'media/'+file;
  if(p.startsWith('/cms-content/1052/blog-img/')||p.includes('/django-summernote/'))return 'https://kazuki-shiga.github.io/miel-spa-blog/images/'+file;
  if(file==='1ff94950-2017-4e08-a833-1e0e2f6f20a6.jpeg')return 'media/'+file;
 }
 return u.href}catch{return ''}}
function cmsPlain(html){
 const doc=new DOMParser().parseFromString(String(html??''),'text/html');
 doc.querySelectorAll('script,style,template').forEach(el=>el.remove());
 doc.querySelectorAll('p,div,li,br,h2,h3,h4').forEach(el=>el.append('\n'));
 return doc.body.textContent.trim().replace(/\n{3,}/g,'\n\n');
}
function cmsDate(value){
 const m=/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:$|\s|T)/.exec(String(value??''));
 return m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):'';
}
function cmsMinutes(value){
 const m=/^(\d{1,2}):([0-5]\d)$/.exec(String(value??''));
 return m?Number(m[1])*60+Number(m[2]):NaN;
}
function cmsBusinessDay(now=Date.now()){return new Date(now+4*3600000).toISOString().slice(0,10)}
function cmsFees(data){
 const courses=[],options=[],seen=new Set();
 const add=(groups,force=false)=>{for(const group of groups??[]){
  const isOption=force||/オプション|指名|延長/.test(group.title);
  for(const row of group.menu??[]){
   const name=String(row.title??'').replace(/\s*min\b/gi,'分').trim();
   const fee=String(row.fee??'').replace(/\s*yen/gi,'円').replace(/~/g,'〜').trim();
   const dest=isOption||/延長|指名|オプション/.test(name)?options:courses;
   const key=name.replace(/\s/g,'')+'|'+fee.replace(/\s/g,'');
   if(name&&fee&&!seen.has(key)){seen.add(key);dest.push({name,fee})}
  }
 }};
 add(data.courses);add(data.reservation_options,true);return {courses,options};
}
function cmsShifts(data){
 return (data.schedules??[]).filter(s=>!s.scheduleType||s.scheduleType==='出勤').flatMap(s=>{
  const day=cmsDate(s.workDate),start=cmsMinutes(s.startTime);let end=cmsMinutes(s.endTime);
  if(!day||!Number.isFinite(start)||!Number.isFinite(end)||!s.therapistId||!s.roomName)return [];
  if(end<start)end+=1440;
  return [{day,start,end,pid:String(s.therapistId),room:String(s.roomName),name:String(s.therapistName??''),photo:cmsUrl(s.img1)}];
 }).sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start);
}
function cmsLine(name=''){
 return 'https://line.me/R/oaMessage/@532kabka/?text='+encodeURIComponent('【予約希望】\n希望店舗：\n希望日時：\nコース：\n希望セラピスト：'+name);
}

// Public LINE links use the same destination and editable reservation template.
function cmsPublicLink(href){
 const url=cmsUrl(href);
 if(!url)return href;
 return ['line.me','lin.ee','www.line.me','www.lin.ee'].includes(new URL(url).hostname)?cmsLine():href;
}

const PUBLIC_BLOG_URL='https://kazuki-shiga.github.io/miel-spa-blog/blog.json';
function normalizeBlog(data){
 if(!Array.isArray(data))throw new TypeError('Invalid blog feed');
 const ids=new Set();
 return data.flatMap(row=>{
  if(!row||!row.id||ids.has(String(row.id))||!Number.isFinite(Date.parse(row.postedAt)))return [];
  const id=String(row.id);ids.add(id);
  return [{id,pid:String(row.therapistsId??row.therapistName??''),name:String(row.therapistName??''),title:String(row.title??''),
    photo:cmsUrl(row.photo1),content:String(row.content??''),postedAt:new Date(row.postedAt).toISOString()}];
 }).sort((a,b)=>b.postedAt.localeCompare(a.postedAt));
}
const blogDateFormatter=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric'});
function blogDate(value){return blogDateFormatter.format(new Date(value))}
