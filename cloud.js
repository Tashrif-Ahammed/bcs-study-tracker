'use strict';
(()=>{
const gate=h=>{let g=$('#gate');if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g)}g.innerHTML=`<div class="box">${h}</div>`},ungate=()=>{const g=$('#gate');g&&g.remove()};
const q=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
if(!window.FB||!window.firebase){gate('<h2>Firebase লোড হয়নি</h2><p>ইন্টারনেট চেক করে reload দাও। প্রথমবার হলে setup BAT ফাইলটা চালাও।</p>');return}
firebase.initializeApp(window.FB);
const auth=firebase.auth(),db=firebase.firestore(),now=()=>Date.now(),doc=(c,id)=>db.collection(c).doc(id);
db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
let ME=null,OWNER=false,ADMIN=false,READY=false,CFG={notice:'',signups:true,start:'2026-06-12'},timer=0,dirty=false,SENT=0,SEEN=0,ROWS=[],SYL=null,unsub=[],PERM_ME={},NBO=false,NSHOW='',NSEENT=0,KT=0;
const defaults=()=>({id:ME.uid,log:{},name:(ME.displayName||'').slice(0,40),start:CFG.start,weekend:(CFG.dweekend&&CFG.dweekend.length?CFG.dweekend.slice():[5]),off:{},done:{},theme:S.theme||'',sc:S.sc||false,dm:{},lang:S.lang||LANG,goal:S.goal||10,focus:S.focus||{}});
const applyState=st=>{Object.assign(S,defaults(),st||{},{id:ME.uid});build();applyTheme();syncLang();scx()};
const typing=()=>/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName);
const refresh=()=>{if(READY&&!typing()&&V!='admin')redraw()};

/* ---- লেখা: progress (private) + board (leaderboard) ---- */
function flush(){clearTimeout(timer);if(!dirty||!ME||!READY)return Promise.resolve();dirty=false;
 const st=JSON.parse(JSON.stringify(S)),b=db.batch();SENT=now();
 b.set(doc('progress',ME.uid),{state:st,summary:summary(),at:SENT});
 b.set(doc('board',ME.uid),{n:(st.name||ME.displayName||'User').slice(0,40),done:st.done,log:st.log,at:now()});
 return b.commit().catch(e=>{console.error(e);toast(' সেভ হয়নি: '+e.code)})}
window.onProgressChange=()=>{if(!READY)return;dirty=true;clearTimeout(timer);timer=setTimeout(flush,1200)};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

/* অন্য ইউজারের data সবসময় পরিষ্কার করে নেওয়া হয় */
const clean=(id,d)=>{const done={},log={};for(const[k,v]of Object.entries(d.done||{}))if(Array.isArray(v))done[k]=v.map(Number).filter(Number.isFinite).slice(0,2000);
 for(const[k,v]of Object.entries(d.log||{}))if(/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(+v))log[k]=+v;
 return{id,n:String(d.n||'User').slice(0,40),done,log}};

/* ---- সিলেবাস ---- */
function useSyllabus(d){SYL=d;try{d?setSyllabus(d.text,d.seq,d.plan):setSyllabus(DEF_SYL.text,DEF_SYL.seq)}catch(e){setSyllabus(DEF_SYL.text,DEF_SYL.seq)}}

/* ---- লগইন ---- */
const inApp=/FBAN|FBAV|Instagram|; wv\)/.test(navigator.userAgent);
function loginScreen(msg){gate(`<div class="lg">${ic('logo')}<h1>${t('lt')}</h1><p class="mu">${t('lsub')}</p>${inApp?`<p class="warn">${t('inapp')}</p>`:''}${msg?`<p class="warn">${q(msg)}</p>`:''}<button class="btn pri" id="glogin">${ic('user')}${t('lbtn')}</button><div class="seg"><button data-lang="bn" class="${LANG=='bn'?'on':''}">বাংলা</button><button data-lang="en" class="${LANG=='en'?'on':''}">English</button></div></div>`);
 $('#glogin').onclick=()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});auth.signInWithPopup(p).catch(e=>loginScreen(e.code=='auth/unauthorized-domain'?'Unauthorized domain - run setup again.':e.message))}}
window.relogin=()=>loginScreen();
const out=()=>flush().then(()=>auth.signOut()).then(()=>db.terminate()).then(()=>db.clearPersistence()).catch(()=>{}).then(()=>location.reload());
const stop=(h)=>{READY=false;dirty=false;unsub.forEach(f=>f());unsub=[];gate(h+'<button class="btn" id="gout">লগ আউট</button>');$('#gout').onclick=()=>auth.signOut().then(()=>location.reload())};

auth.onAuthStateChanged(u=>{if(!u){ME=null;return loginScreen()}ME=u;start().catch(e=>{console.error(e);stop(e.code=='permission-denied'?'<h2>প্রবেশ করা যাচ্ছে না</h2><p>নতুন রেজিস্ট্রেশন বন্ধ অথবা তোমার অনুমতি নেই। অ্যাডমিনকে জানাও।</p>':`<h2>লোড হয়নি</h2><p>${q(e.message)}</p><p>ইন্টারনেট চেক করে reload দাও।</p>`)})});

async function start(){
 gate('<p>তোমার data আনা হচ্ছে…</p>');
 const bl=await doc('blocked',ME.uid).get();if(bl.exists)return stop('<h2> অ্যাকাউন্ট ব্লক করা হয়েছে</h2><p>অ্যাডমিনের সাথে যোগাযোগ করো।</p>');
 const ur=doc('users',ME.uid),prof={name:(ME.displayName||'').slice(0,60),email:ME.email||'',photo:ME.photoURL||'',lastSeen:now()};
 const us=await ur.get();if(us.exists)await ur.update(prof);else await ur.set({...prof,createdAt:now()});
 OWNER=await doc('config','owner').get().then(()=>true,()=>false);
 ADMIN=OWNER||(await doc('admins',ME.uid).get()).exists||await doc('adminEmails',(ME.email||'-').toLowerCase()).get().then(s=>s.exists,()=>false);
 const[app,syl]=await Promise.all([doc('config','app').get(),doc('config','syllabus').get()]);
 Object.assign(CFG,app.data()||{});useSyllabus(syl.data());
 try{const kd=await doc('keys',ME.uid).get();if(kd.exists){const k=kd.data();GM={...GM,k:k.k||GM.k,gn:k.gn||GM.gn,m:k.m||GM.m,ms:(k.ms&&k.ms.length?k.ms.map(m=>({n:m.n,d:m.d,l:m.l})):GM.ms)};sv('bcsGem',GM)}else if(GM.k||GM.gn)keysSave(GM)}catch(e){}
 try{PERM_ME=(await doc('perms',ME.uid).get()).data()||{}}catch(e){}
 await new Promise((ok,no)=>{let first=true;unsub.push(doc('progress',ME.uid).onSnapshot({includeMetadataChanges:true},s=>{
   if(s.metadata.hasPendingWrites)return;
   if(!s.exists){if(s.metadata.fromCache)return;applyState();READY=true;dirty=true;flush()}
   else{const d=s.data();if(first){if(s.metadata.fromCache&&navigator.onLine)return}else if(s.metadata.fromCache||dirty||d.at==SENT||d.at==SEEN)return;SEEN=d.at;applyState(d.state)}
   if(first){first=false;ok()}else refresh()},no))});
 READY=true;
 unsub.push(db.collection('board').onSnapshot(s=>{ROWS=s.docs.map(d=>clean(d.id,d.data()));BOARD={rows:ROWS};if(V=='dash'||V=='lb')refresh()},()=>{}));
 unsub.push(doc('blocked',ME.uid).onSnapshot(s=>{if(s.exists)stop('<h2> অ্যাকাউন্ট ব্লক করা হয়েছে</h2>')},()=>{}));
 unsub.push(ur.onSnapshot(s=>{if(!s.exists&&!s.metadata.fromCache)out()},()=>{}));
 unsub.push(doc('config','app').onSnapshot(s=>{Object.assign(CFG,s.data()||{});refresh()},()=>{}));
 unsub.push(doc('perms',ME.uid).onSnapshot(s=>{PERM_ME=s.data()||{};applyPerms();refresh()},()=>{}));
 unsub.push(db.collection('stars').orderBy('at','desc').limit(150).onSnapshot(s=>{const m={},ok=u=>/^https?:\/\//i.test(u||'')?u:'';s.docs.forEach(d=>{const v=d.data(),x=v.x||{};m[d.id]={...x,id:d.id,u:ok(x.u),im:ok(x.im),ai:1,sv:v.at||0,by:v.by,bn:String(v.n||'')}});Object.keys(NSV).forEach(k=>delete NSV[k]);Object.assign(NSV,m);if(V=='news')refresh()},()=>{}));
 unsub.push(doc('config','syllabus').onSnapshot(s=>{if(s.metadata.fromCache)return;const d=s.data();if((d&&d.at)!=(SYL&&SYL.at)){useSyllabus(d);build();SEL=null;refresh()}},()=>{}));
 $('#navadm').hidden=!ADMIN;applyPerms();ungate();build();render()}

window.topBar=()=>'';
const can=k=>ADMIN||(PERM_ME&&PERM_ME[k]!==undefined?!!PERM_ME[k]:(CFG.perm&&CFG.perm[k]!==undefined?!!CFG.perm[k]:true));window.can=can;
const applyPerms=()=>{[['news','news'],['lb','lb']].forEach(([k,v])=>{const b=document.querySelector('.nv[data-v="'+v+'"]');if(b)b.hidden=!can(k)})};

/* ---- নোটিশ: শুধু ড্যাশবোর্ডে, শুরুর কার্ডের নিচে এক লাইনে ---- */
window.nbseen=()=>{const id=String(CFG.nid||'');if(CFG.nmode=='once'&&S.nseen!=id){S.nseen=id;save()}NSHOW=''};
window.noticeBar=()=>{const t=String(CFG.notice||'').trim();if(!t||V!='dash')return'';if(CFG.nexp&&now()>CFG.nexp)return'';
 const once=CFG.nmode=='once',id=String(CFG.nid||'');
 if(once){if(S.nseen==id&&NSHOW!=id)return'';NSHOW=id;if(!NSEENT)NSEENT=setTimeout(()=>{NSEENT=0;if(NSHOW==id&&S.nseen!=id){S.nseen=id;save()}},12000)}
 return`<div class="nbar rise${NBO?' open':''}"><span class="ni"></span><div class="nm"><span>${q(t)}</span></div>${once?'<button class="nx" data-nbx="1" aria-label="বুঝেছি"></button>':'<span class="ncv">⌄</span>'}</div>`};
window.nbfit=()=>{document.querySelectorAll('.nbar .nm').forEach(n=>{const sp=n.firstElementChild;if(!sp)return;sp.classList.remove('mq');if(n.parentElement.classList.contains('open'))return;const w=sp.scrollWidth,c=n.clientWidth;if(w>c+2){sp.classList.add('mq');sp.style.setProperty('--nd',Math.max(10,Math.round((w+c)/60))+'s')}})};
document.addEventListener('click',e=>{const x=e.target.closest('[data-nbx]');if(x){S.nseen=String(CFG.nid||'');NSHOW='';save();redraw();return}const b=e.target.closest('.nbar');if(b){NBO=!NBO;b.classList.toggle('open',NBO);nbfit()}});

/* ---- API key: শুধু নিজের অ্যাকাউন্টে (rules: শুধু ওই ইউজারই পড়তে পারে) ---- */
const keysSave=g=>{clearTimeout(KT);KT=setTimeout(()=>{if(!ME||!READY)return;doc('keys',ME.uid).set({k:g.k||'',gn:g.gn||'',m:g.m||'',ms:(g.ms||[]).slice(0,40).map(m=>({n:m.n,d:m.d,l:m.l})),at:now()}).catch(()=>{})},800)};window.keysSave=keysSave;

/* ---- অ্যাকাউন্ট ডিলিট (Google দিয়ে আবার নিশ্চিত করে) ---- */
window.deleteAccount=async()=>{
 if(!confirm('তোমার অ্যাকাউন্ট, অগ্রগতি ও key সব চিরতরে মুছে যাবে। আর ফেরানো যাবে না। এগোবে?'))return;
 const u=auth.currentUser;if(!u)return;
 try{await u.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider())}catch(e){return toast(' Google দিয়ে নিশ্চিত করা হয়নি')}
 if(!confirm('শেষবার জিজ্ঞেস করছি — সত্যিই ডিলিট করবে?'))return;
 READY=false;dirty=false;clearTimeout(timer);unsub.forEach(f=>f());unsub=[];
 try{const b=db.batch();['progress','board','keys','users'].forEach(c=>b.delete(doc(c,u.uid)));await b.commit();await u.delete()}
 catch(e){console.error(e);gate('<h2>ডিলিট শেষ হয়নি</h2><p>'+q(e.code||e.message)+'</p><button class="btn" onclick="location.reload()">আবার চেষ্টা করো</button>');return}
 ['bcsGem','bcsSave','bcsAI','bcsNews2','bcsImg','bcsImg3'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
 gate('<h2>অ্যাকাউন্ট ডিলিট হয়ে গেছে</h2><p class="mu">তোমার সব তথ্য মুছে ফেলা হয়েছে।</p>');
 db.terminate().then(()=>db.clearPersistence()).catch(()=>{});
};

/* ---- সবার জন্য শেয়ার করা নিউজ ক্যাশ ও গুরুত্বপূর্ণ তারা ---- */
window.NSH={
 async getMany(ids){return Promise.all(ids.slice(0,40).map(id=>doc('newsai',id).get().then(s=>[id,s.exists?s.data():null],()=>[id,null])))},
 async get(id){try{const s=await doc('newsai',id).get();return s.exists?s.data():null}catch(e){return null}},
 put(id,o){if(!READY||!ME||!o||!o.h||o.tr)return;const t=(v,n)=>String(v||'').slice(0,n),d={h:t(o.h,300),c:t(o.c,600),cat:t(o.cat,40),q:t(o.q,80),bcs:t(o.bcs,300),lf:o.lf?1:0,imp:Math.min(3,+o.imp||0),m:t(o.m,3000),why:t(o.why,400),at:now(),by:ME.uid},r=doc('newsai',id);
  return r.get().then(s=>s.exists?(o.m&&!s.data().m?r.update({m:d.m,why:d.why,q:d.q,bcs:d.bcs}):0):r.set(d)).catch(()=>{})},
 async star(id,x,on){if(!READY||!ME)return false;const r=doc('stars',id);
  try{if(!on){const cur=NSV[id];if(cur&&cur.by!=ME.uid&&!ADMIN){toast('এটা অন্য কেউ গুরুত্বপূর্ণ করেছেন — তুমি তুলে নিতে পারবে না');return false}await r.delete();toast(' গুরুত্বপূর্ণ মার্ক সরানো হয়েছে');return true}
   if(!x)return false;const o={};['id','h','c','cat','q','bcs','u','src','d','m','why'].forEach(k=>{if(x[k]!=null&&x[k]!=='')o[k]=String(x[k]).slice(0,k=='m'?3000:600)});if(x.im&&String(x.im).length<500)o.im=String(x.im);
   await r.set({x:o,by:ME.uid,n:String(S.name||ME.displayName||'').slice(0,40),at:now()});toast(' সবার জন্য গুরুত্বপূর্ণ মার্ক হলো');return true}
  catch(e){toast(' '+(e.code||e.message));return false}}};
window.accountCard=()=>`<p class="mu">${Lg('ভার্সন','Version')} ${window.APPV||'-'}</p><div class="fld acc"><div class="row"><img src="${q(ME&&ME.photoURL)}" alt="" referrerpolicy="no-referrer"><div><b>${q(ME&&ME.displayName)}</b><br><small class="mu">${q(ME&&ME.email)}${ADMIN?' · অ্যাডমিন':''}</small></div><button class="btn" data-adm="logout" style="margin-left:auto">লগ আউট</button></div></div>`;

/* ================= অ্যাডমিন ================= */
let TAB='plan',DATA=null,FIND='',DRAFT=null,HIST=[],BKS=[],BKALL=false;
async function load(){const[u,a,b,h,k]=await Promise.all([...['users','admins','blocked'].map(c=>db.collection(c).get()),db.collection('history').orderBy('at','desc').limit(40).get(),db.collection('history').where('kind','==','backup').get().catch(()=>({docs:[]}))]);
 DATA={users:u.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>(y.lastSeen||0)-(x.lastSeen||0)),admins:new Set(a.docs.map(d=>d.id)),blocked:new Set(b.docs.map(d=>d.id))};
 DATA.mails=OWNER?(await db.collection('adminEmails').get()).docs.map(d=>d.id):[];DATA.users.forEach(u=>{if(DATA.mails.includes(String(u.email).toLowerCase()))DATA.admins.add(u.id)});
  HIST=h.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.kind!='backup').sort((x,y)=>y.at-x.at).slice(0,10);BKS=k.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>y.at-x.at)}
const again=()=>load().then(()=>{if(V=='admin')redraw()}).catch(e=>toast(' '+e.message));
const day=t=>t?new Date(t).toLocaleString(LOC(),{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';
const pagesOf=id=>{const r=ROWS.find(x=>x.id==id);return r?Object.values(r.done).reduce((a,v)=>a+v.filter(Boolean).length,0):0};
function userList(){const f=FIND.toLowerCase(),L=DATA.users.filter(u=>(u.name+' '+u.email).toLowerCase().includes(f));
 return L.map(u=>{const bl=DATA.blocked.has(u.id),ad=DATA.admins.has(u.id),me=u.id==ME.uid,locked=me||(ad&&!OWNER),b=(a,l)=>`<button class="btn" data-adm="${a}|${q(u.id)}">${l}</button>`;
  return`<div class="au"><img src="${q(u.photo)}" alt="" referrerpolicy="no-referrer"><div class="nm"><b>${q(u.name||'—')}</b> ${ad?'<span class="pill ok">admin</span>':''}${bl?'<span class="pill no">blocked</span>':''}<br><small class="mu">${q(u.email)}<br>শেষ এসেছে ${day(u.lastSeen)} · ${bn(pagesOf(u.id))} পৃষ্ঠা</small></div><div class="row">${b('view','বিস্তারিত')}${b('perm','অনুমতি')}${locked?'':(ad?'':b(bl?'unblock':'block',bl?'Unblock':'Block'))+(OWNER&&!bl?b(ad?'unadmin':'mkadmin',ad?'Admin সরাও':'Admin বানাও'):'')+(ad?'':b('reset','Progress reset')+b('del','Delete'))}</div></div>`}).join('')||'<div class="empty">কোনো ইউজার নেই</div>'}
const lessons=t=>t.trim().split('\n').length;
function sylTab(){const d=DRAFT;return`<div class="fld"><h3>বর্তমান সিলেবাস</h3><p>${SYL?'আপডেট: '+day(SYL.at)+' · '+q(SYL.by):'বিল্ট-ইন সিলেবাস'} · ${bn(Object.keys(L).length)}টি Cycle</p><div class="row"><button class="btn" data-adm="dl">CSV ডাউনলোড</button></div></div>
 <div class="fld"><h3>নতুন সিলেবাস আপলোড</h3><p>ওপরের CSV ডাউনলোড করে Excel-এ এডিট করো, তারপর "CSV UTF-8" হিসেবে সেভ করে এখানে দাও। পৃষ্ঠা [3-12,298-304] এভাবে bracket-এর ভেতরে রাখো।</p><input type="file" id="sylfile" accept=".csv,.txt">
 ${d?(d.errors.length?`<p> ${d.errors.slice(0,8).map(q).join('<br> ')}</p>`:`<p> ${bn(lessons(d.text))}টি Cycle পাওয়া গেছে।</p><p>সপ্তাহের ক্রম (R = রিভিশন, M = মডেল টেস্ট)</p><textarea id="sylseq" rows="3">${q(d.seq)}</textarea><pre>${q(d.text.split('\n').slice(0,3).join('\n'))}</pre><button class="btn" data-adm="publish">সবার জন্য Publish করো</button>`):''}</div>
 <div class="fld"><h3>আগের ভার্সন</h3>${HIST.map(h=>`<div class="au"><div class="nm">${day(h.at)} · ${bn(lessons(h.text))} Cycle</div><button class="btn" data-adm="restore|${q(h.id)}">ফিরিয়ে আনো</button></div>`).join('')||'<p>এখনো কিছু নেই</p>'}</div>`}
window.adminView=()=>{if(!ADMIN)return'';if(!DATA){again();return'<div class="empty">লোড হচ্ছে…</div>'}
 const tab=(k,l)=>`<button class="btn" data-adm="tab|${k}" style="${TAB==k?'border-color:var(--ac);color:var(--ac)':''}">${l}</button>`;
 return`<div class="adm"><h1>অ্যাডমিন</h1><div class="row" style="margin-bottom:12px">${tab('plan','✏ '+Lg('রুটিন এডিটর','Routine Editor'))}${tab('users','ইউজার')}${tab('perm',' অনুমতি')}${tab('syl','সিলেবাস CSV')}${tab('set','সেটিংস')}<button class="btn" data-adm="reload">↻</button></div>${
 TAB=='users'?`${OWNER?`<div class="fld"><h3>${Lg('ইমেইল দিয়ে অ্যাডমিন','Admin by email')}</h3><div class="row"><input type="email" id="amail" placeholder="name@gmail.com"><button class="btn pri" data-adm="addmail">${Lg('অ্যাডমিন বানাও','Make admin')}</button></div>${(DATA.mails||[]).map(m=>`<div class="au"><div class="nm">${q(m)}</div><button class="btn" data-adm="rmmail|${q(m)}">${Lg('সরাও','Remove')}</button></div>`).join('')}</div>`:''}<div class="fld"><p>মোট ${bn(DATA.users.length)} · আজ সক্রিয় ${bn(DATA.users.filter(u=>now()-u.lastSeen<864e5).length)} · ব্লক ${bn(DATA.blocked.size)}</p><input type="search" id="afind" placeholder="নাম বা email খোঁজো" value="${q(FIND)}"><div id="alist">${userList()}</div><div class="row"><button class="btn" data-adm="csvusers">ইউজার লিস্ট CSV</button></div></div>`
 :TAB=='perm'?permTab()
 :TAB=='plan'?planTab():TAB=='syl'?sylTab()
 :setTab()}</div>`};

/* ---- অনুমতি ও সেটিংস ট্যাব ---- */
const PERMS=[['start',' শুরুর তারিখ বদলানো'],['weekend',' সাপ্তাহিক ছুটি বদলানো'],['dm',' কোন দিন কোন বিষয় — সাজানো'],['name',' নাম বদলানো'],['export',' ব্যাকআপ নামানো'],['reset',' নিজের অগ্রগতি মুছে ফেলা'],['del',' নিজের অ্যাকাউন্ট ডিলিট'],['keys',' নিজের API key বসানো'],['news',' নিউজ কর্নার দেখা'],['star',' খবর গুরুত্বপূর্ণ মার্ক করা'],['lb',' লিডারবোর্ড দেখা']];
let PD=null,PUID='',PU=null;
const pdef=k=>(CFG.perm&&CFG.perm[k]!==undefined)?!!CFG.perm[k]:true;
async function loadPerm(id){PUID=id;PU=null;redraw();try{PU=(await doc('perms',id).get()).data()||{}}catch(e){PU={};toast(' '+e.code)}redraw()}
function permTab(){const D=PD||(PD=Object.fromEntries(PERMS.map(([k])=>[k,pdef(k)]))),us=DATA.users;
 const defs=PERMS.map(([k,l])=>`<div class="prm"><span>${l}</span><select class="dd" data-perm="d|${k}"><option value="1"${D[k]?' selected':''}>অনুমতি আছে</option><option value="0"${D[k]?'':' selected'}>বন্ধ</option></select></div>`).join('');
 const ov=PERMS.map(([k,l])=>{const v=PU&&PU[k]!==undefined?(PU[k]?'1':'0'):'';return`<div class="prm"><span>${l}</span><select class="dd" data-perm="u|${k}"><option value=""${v===''?' selected':''}>ডিফল্ট (${pdef(k)?'আছে':'বন্ধ'})</option><option value="1"${v==='1'?' selected':''}>অনুমতি আছে</option><option value="0"${v==='0'?' selected':''}>বন্ধ</option></select></div>`}).join('');
 return`<div class="fld"><h3> সবার জন্য ডিফল্ট</h3><p>যার আলাদা অনুমতি দেওয়া নেই, সে এটাই মানবে। অ্যাডমিনদের কিছুই আটকায় না।</p>${defs}<div class="row" style="margin-top:10px"><select id="pdbulk" class="dd"><option value="">সবগুলো একসাথে…</option><option value="1">সব অনুমতি দাও</option><option value="0">সব বন্ধ করো</option></select><button class="btn" data-adm="pdsave">ডিফল্ট সেভ করো</button></div></div>
 <div class="fld"><h3> আলাদা ইউজার</h3><p>একজনের জন্য আলাদা করে অনুমতি দাও বা আটকাও।</p><select id="pusr" class="dd" style="width:100%"><option value="">ইউজার বাছো…</option>${us.map(u=>`<option value="${q(u.id)}"${u.id==PUID?' selected':''}>${q(u.name||u.email)} — ${q(u.email)}</option>`).join('')}</select>${PUID?(PU?`<div style="margin-top:10px">${ov}</div><div class="row" style="margin-top:10px"><select id="pubulk" class="dd"><option value="">সবগুলো একসাথে…</option><option value="1">সব অনুমতি দাও</option><option value="0">সব বন্ধ করো</option><option value="x">সব ডিফল্টে ফেরাও</option></select><button class="btn" data-adm="pusave">এই ইউজারের জন্য সেভ করো</button></div>`:'<p style="margin-top:10px">লোড হচ্ছে…</p>'):''}</div>
 <div class="fld"><h3> সবার আলাদা অনুমতি মুছে ফেলো</h3><p>সবার ব্যক্তিগত বদল মুছে সবাইকে ডিফল্টে আনবে।</p><button class="btn" data-adm="pallreset">সবাইকে ডিফল্টে আনো</button></div>`}
function setTab(){const c=CFG,act=c.nexp&&c.nexp>now(),dw=c.dweekend&&c.dweekend.length?c.dweekend:[5];
 return`<div class="fld"><h3> নোটিশ (শুধু ড্যাশবোর্ডে)</h3><p>ছোট হলে এক লাইনে দেখাবে, বড় হলে নিউজ বারের মতো স্ক্রল করবে — ট্যাপ করলে পুরোটা খুলে যাবে।</p><textarea id="anotice" rows="3" placeholder="নোটিশ লেখো (খালি রাখলে কিছু দেখাবে না)">${q(c.notice)}</textarea>
 <div class="row" style="margin-top:10px"><label>কতদিন দেখাবে<br><select id="anexp" class="dd">${act?'<option value="-1">আগের মেয়াদই থাকুক</option>':''}<option value="0">যতক্ষণ না মুছি</option>${[1,3,7,14,30].map(d=>`<option value="${d}">${bn(d)} দিন</option>`).join('')}</select></label><label>কীভাবে দেখাবে<br><select id="anmode" class="dd"><option value="always"${c.nmode!='once'?' selected':''}>চালু থাকা পর্যন্ত প্রতিবার</option><option value="once"${c.nmode=='once'?' selected':''}>প্রত্যেককে একবার</option></select></label></div>
 <p style="margin-top:8px">এখন: ${c.notice?(act?'চালু, শেষ হবে '+day(c.nexp):(c.nexp?'মেয়াদ শেষ':'চালু, মেয়াদ নেই')):'কোনো নোটিশ নেই'}${c.nmode=='once'?' · একবার-মোড':''}</p>
 <label style="font-size:13px"><input type="checkbox" id="anrenew"> সবাইকে আবার নতুন করে দেখাও</label>
 <div class="row" style="margin-top:8px"><button class="btn" data-adm="savenotice">নোটিশ সেভ করো</button><button class="btn" data-adm="clrnotice">নোটিশ মুছে দাও</button></div></div>
 <div class="fld"><h3> নতুন ইউজারের ডিফল্ট</h3><p>শুধু যারা নতুন যোগ দেবে তাদের জন্য। যারা আগে থেকে আছে তাদের সেটিং বদলাবে না।</p><label>শুরুর তারিখ<br><input type="date" id="astart" value="${q(c.start)}"></label><p style="margin:12px 0 4px">সাপ্তাহিক ছুটি</p><div class="row">${WD.map((n,i)=>`<label style="font-size:14px"><input type="checkbox" class="adw" value="${i}"${dw.includes(i)?' checked':''}> ${n}</label>`).join('')}</div><p style="margin-top:12px"><label><input type="checkbox" id="asign"${c.signups!==false?' checked':''}> নতুন রেজিস্ট্রেশন চালু</label></p><button class="btn" data-adm="savedef">ডিফল্ট সেভ করো</button></div>
 <div class="fld"><h3> সব সেটিংস ব্যাকআপ</h3><p>নোটিশ, ডিফল্ট ও সবার অনুমতি একটা ফাইলে নামাও; পরে আবার ফিরিয়ে আনা যাবে।</p><div class="row"><button class="btn" data-adm="cfgdl">ব্যাকআপ নামাও (JSON)</button><label class="btn" style="cursor:pointer">রিস্টোর করো<input type="file" id="cfgfile" accept=".json" hidden></label></div></div>`}

/* ---- CSV ---- */
const HEAD=['cycle','bangla','bangla_pages','grammar','grammar_pages','literature','literature_pages','bangladesh','bangladesh_pages','international','international_pages'];
const cell=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
function save_(name,rows){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));a.download=name;a.click()}
function parseCSV(t){const R=[[]];let c='',inq=false;for(let i=0;i<t.length;i++){const x=t[i];if(inq){if(x=='"'){if(t[i+1]=='"'){c+='"';i++}else inq=false}else c+=x}else if(x=='"')inq=true;else if(x==','||x==';'&&/^cycle;/i.test(t)){R[R.length-1].push(c);c=''}else if(x=='\n'){R[R.length-1].push(c);c='';R.push([])}else if(x!='\r')c+=x}R[R.length-1].push(c);return R.filter(r=>r.some(v=>v.trim()))}
const autoSeq=ids=>{const o=[];ids.forEach((n,i)=>{o.push(n);if((i+1)%4==0||i==ids.length-1)o.push('R');if((i+1)%8==0||i==ids.length-1)o.push('M')});return o.join(' ')};
function parseSyllabus(raw){raw=raw.replace(/^\ufeff/,'');const errors=[],lines=[],ids=[];let rows;
 if(/^\s*\d+\|/.test(raw))rows=raw.trim().split(/\r?\n/).map(l=>{const f=l.split('|'),r=[f[0]];for(let j=1;j<6;j++){const[t,p]=(f[j]||'').split('~');r.push(t||'',p||'')}return r});
 else{rows=parseCSV(raw);if((rows[0]||[])[0]?.trim().toLowerCase()!='cycle')errors.push('প্রথম লাইনে header (cycle,bangla,...) নেই');rows=rows.slice(1)}
 rows.forEach((r,i)=>{const n=+r[0],at='লাইন '+(i+2)+': ';if(!Number.isInteger(n)||n<1||ids.includes(n))return errors.push(at+'cycle নম্বর ভুল বা দুইবার আছে');let any=false;
  const parts=[0,1,2,3,4].map(j=>{const t=(r[1+j*2]||'').replace(/[|~\r\n]/g,' ').trim(),p=(r[2+j*2]||'').replace(/[\[\]\s]/g,'');if(!t)return'';any=true;
   if(p&&!p.split(',').every(x=>{const m=x.match(/^(\d+)(?:-(\d+))?$/);return m&&(!m[2]||(+m[2]>=+m[1]&&m[2]-m[1]<500))}))errors.push(at+'পৃষ্ঠা ভুল: '+p);return p?t+'~'+p:t});
  if(!any)errors.push(at+'কোনো বিষয় নেই');ids.push(n);lines.push(n+'|'+parts.join('|'))});
 if(!lines.length)errors.push('কোনো Cycle পাওয়া যায়নি');
 const old=(SYL?SYL.seq:DEF_SYL.seq).split(' '),same=old.filter(x=>+x).join()==ids.join();
 return{text:lines.join('\n'),seq:same?old.join(' '):autoSeq(ids),errors}}
async function publish(text,seq,plan){const by=ME.email,cur=SYL||DEF_SYL,b=db.batch(),at=now();plan=plan||'';
 b.set(db.collection('history').doc(),{text:cur.text,seq:cur.seq,plan:cur.plan||'',at,by});b.set(doc('config','syllabus'),{text,seq,plan,at,by});await b.commit();
 useSyllabus({text,seq,plan,at,by});build();SEL=null;DRAFT=null;PE=null;PDIRTY=false;PERR=[];OPENW=new Set();EDW=new Set();toast(' সিলেবাস publish হয়েছে');await again()}

/* ================= Routine Editor ================= */
let PE=null,PDIRTY=false,PERR=[],OPENW=new Set(),EDW=new Set();
const Lg=(b,e)=>LANG=='bn'?b:e,PGRE=/^\d+(-\d+)?(,\d+(-\d+)?)*$/,rid=()=>Math.random().toString(36).slice(2,7);
const peFrom=d=>{let o=null;if(d.plan){try{const p=JSON.parse(d.plan);if(p&&Array.isArray(p.w))o=p}catch(e){}}
 if(!o){const rows={};d.text.trim().split('\n').forEach(r=>{const f=r.split('|');rows[f[0]]=f});
  o={w:d.seq.trim().split(/\s+/).map((k,x)=>{if(k=='R'||k=='M')return{k,id:x};const f=rows[k]||[],it=[];BK.forEach((s,j)=>{const[t,p]=(f[j+1]||'').split('~');if(t)it.push({s,t,p:p||'',d:-1})});return{k:'C',n:+k,it}})}}
 /* অটো আইটেম রুটিনে যে দিনে দেখায়, এডিটরেও সেখানেই */
 o.w.forEach((w,x)=>(w.it||[]).forEach((it,j)=>{const t=W[x]&&W[x].tasks[j];it._a=t?Math.round((t.day-W[x].st)/864e5):0}));return o};
const peLegacy=o=>{const seq=[],lines=[],cl=v=>String(v||'').replace(/[|~\r\n]/g,' ').trim();o.w.forEach(w=>{if(w.k=='C'){seq.push(String(w.n));const f=[String(w.n)];BK.forEach(s=>{const i=w.it.find(i=>i.s==s);f.push(i?cl(i.t)+(i.p?'~'+i.p:''):'')});lines.push(f.join('|'))}else seq.push(w.k)});return{text:lines.join('\n'),seq:seq.join(' ')}};
const peName=w=>w.lb||(w.k=='C'?t('cycle',bn(w.n)):w.k=='R'?t('revw'):t('mtw'));
const dayOf=it=>it.d>=0&&it.d<7?it.d:(it._a||0);
const ranges=it=>it._r||(it._r=String(it.p||'').split(',').map(r=>{const[a,b]=r.split('-');return[a||'',b||a||'']}));
const opt=(v,l,c)=>`<option value="${v}"${v==c?' selected':''}>${q(l)}</option>`;
function viewItem(it){const c=SUB[it.s]||SUB.b,r=ranges(it).filter(r=>r[0]||r[1]);
 return`<article class="tk" style="--c:var(${c[0]})"><div class="tk-h"><div class="ico">${ic(c[1])}</div><div class="tk-t"><small>${sn(it.s)}${it.bk?' · '+q(it.bk):''}</small>${q(it.t||'—')}</div></div>${r.length?`<div class="rg">${r.map(([a,b])=>`<span>${a==b?bn(a):bn(a)+'–'+bn(b)}</span>`).join('')}</div>`:''}</article>`}
const DEFS=[['b','--b','book'],['eg','--eg','pen'],['el','--el','feather'],['g','--g','flag'],['i','--i','globe']];
const PK=()=>PE.subs.map(x=>x.k),ps=s=>{const x=PE.subs.find(x=>x.k==s);return x?[x.c,x.ic]:['--b','book']},pn=s=>{const x=PE.subs.find(x=>x.k==s);return(x&&x.n)||t('s_'+s)};
/* বই: বিষয়প্রতি এক তাক। একটা বই থাকলে সব সাইকেলে নিজে বসে, একাধিক হলে dropdown */
const allIt=s=>PE.w.flatMap(w=>w.it||[]).filter(i=>i.s==s);
const fill=()=>PK().forEach(s=>{const b=PE.books[s];allIt(s).forEach(i=>{if(i.bk&&!b.includes(i.bk))b.push(i.bk)});if(b.length==1)allIt(s).forEach(i=>i.bk=b[0])});
const initBooks=()=>{if(!PE.subs||!PE.subs.length)PE.subs=DEFS.map(([k,c,ic])=>({k,c,ic}));PE.subs=PE.subs.map(x=>({...x}));const o=PE.books||{};PE.books={};PK().forEach(s=>PE.books[s]=[...(o[s]||[])]);fill()};
const q2=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const askBook=s=>{const v=(prompt(Lg('বইয়ের নাম','Book name')+' — '+pn(s))||'').trim().slice(0,100);if(v){if(!PE.books[s].includes(v))PE.books[s].push(v);PDIRTY=true}return v};
const COL=[['--b','লাল','Red'],['--eg','নীল','Blue'],['--el','বেগুনি','Purple'],['--g','সবুজ','Green'],['--i','কমলা','Orange']];
const shelf=()=>`<div class="shelf"><b>📚 ${Lg('বিষয় ও বই','Subjects & books')}</b>${PE.subs.map(x=>{const s=x.k;return`<div class="sf" style="--c:var(${x.c})"><div class="sn"><input data-ef="S|${s}|sn" value="${q2(pn(s))}" maxlength="40"><select data-ef="S|${s}|c" title="${Lg('রং','Colour')}">${COL.map(([v,b,e])=>opt(v,Lg(b,e),x.c)).join('')}</select><button class="x" data-adm="sdel|${s}" title="${Lg('বিষয় মুছো','Delete subject')}">✕</button></div><div>${PE.books[s].map((b,n)=>`<span class="chip"><button data-adm="bren|${s}.${n}">${q2(b)}</button><button data-adm="bdel|${s}.${n}">✕</button></span>`).join('')}<input data-bk="${s}" maxlength="100" placeholder="${Lg('নতুন বইয়ের নাম','New book name')}"><button class="chip add" data-adm="badd|${s}">＋ ${Lg('বই','Book')}</button></div></div>`}).join('')}<div class="sf new"><div class="sn"><input data-bk="_new" maxlength="40" placeholder="${Lg('নতুন বিষয়ের নাম','New subject name')}"><button class="chip add" data-adm="sadd">＋ ${Lg('বিষয়','Subject')}</button></div></div></div>`;
function viewItem(it){const c=ps(it.s),r=ranges(it).filter(r=>r[0]||r[1]);
 return`<article class="tk" style="--c:var(${c[0]})"><div class="tk-h"><div class="ico">${ic(c[1])}</div><div class="tk-t"><small>${pn(it.s)}${it.bk?' · '+q2(it.bk):''}</small>${q2(it.t||'—')}</div></div>${r.length?`<div class="rg">${r.map(([a,b])=>`<span>${a==b?bn(a):bn(a)+'–'+bn(b)}</span>`).join('')}</div>`:''}</article>`}
function editItem(x,j,it){const c=ps(it.s),k=`${x}|${j}`;
 return`<article class="tk ed" style="--c:var(${c[0]})"><div class="tk-h"><div class="ico">${ic(c[1])}</div><div class="sel"><select data-ef="${k}|s">${PK().map(s=>opt(s,pn(s),it.s)).join('')}</select><select data-ef="${k}|bk">${opt('',Lg('বই বাছো','Book'),it.bk||'')}${PE.books[it.s].map(v=>opt(q2(v),v,q2(it.bk||''))).join('')}${opt('__new',Lg('＋ নতুন বই','＋ New book'),'')}</select><select data-ef="${k}|d">${[0,1,2,3,4,5,6].map(i=>opt(i,wdn(ad(W[0].st,i)),dayOf(it))).join('')}</select></div><button class="x" data-adm="irm|${x}.${j}" aria-label="✕">✕</button></div>
 <input class="tp" data-ef="${k}|t" value="${q2(it.t)}" maxlength="300" placeholder="${Lg('টপিক লেখো','Write the topic')}">
 <div class="rg">${ranges(it).map((r,n)=>`<span class="pr"><input inputmode="numeric" data-ef="${k}|r|${n}|0" value="${q2(r[0])}" placeholder="${Lg('থেকে','from')}">–<input inputmode="numeric" data-ef="${k}|r|${n}|1" value="${q2(r[1])}" placeholder="${Lg('পর্যন্ত','to')}"></span>`).join('')}<button class="chip add" data-adm="radd|${x}.${j}">＋ ${Lg('পৃষ্ঠা','Pages')}</button></div></article>`}
function weekHtml(w,x){const st=ad(W[0].st,7*x),ed=EDW.has(x),C=w.k=='C',dt=w.dt||[],days=[0,1,2,3,4,5,6].map(i=>ad(st,i)),
 free=days.map((d,i)=>dt[i]=='f'||(!dt[i]&&S.weekend.includes(d.getDay()))),study=[0,1,2,3,4,5,6].filter(i=>!free[i]),exam=dt.indexOf('x')>=0?dt.indexOf('x'):study[study.length-1],
 pg=C?w.it.reduce((n,i)=>n+ranges(i).reduce((m,[a,b])=>m+(+b>=+a&&+a?b-a+1:0),0),0):0,miss=C?w.it.filter(i=>!String(i.t||'').trim()).length:0;
 const body=days.map((d,i)=>{const its=C?w.it.map((it,j)=>[it,j]).filter(([it])=>dayOf(it)==i):[];
  return`<div class="dr"><div class="dl"><b>${bn(d.getDate())}</b><small>${wdn(d)}</small></div><div class="dc">${ed?`<div class="dbar"><select data-ef="${x}|dt|${i}">${[['',Lg('অটো দিন','Auto')],['s',Lg('পড়ার দিন','Study day')],['x',Lg('এক্সাম দিন','Exam day')],['f',Lg('ছুটি','Free day')]].map(([v,l])=>opt(v,l,dt[i]||'')).join('')}</select>${C?`<button class="chip add" data-adm="iadd|${x}.${i}">＋ ${Lg('পড়া','Lesson')}</button>`:''}</div>`:''}${free[i]?`<div class="empty">${ic('leaf')} ${t('rest').split(' —')[0]}</div>`:''}${C&&i==exam?`<div class="empty ex">${ic('test')} ${q2(peName(w))}</div>`:''}${its.map(([it,j])=>ed?editItem(x,j,it):viewItem(it)).join('')}${!ed&&!its.length&&!free[i]&&!(C&&i==exam)?'<div class="empty">—</div>':''}</div></div>`}).join('');
 return`<details class="wkc${st<=T0()&&T0()<=days[6]?' now':''}" data-pw="${x}" ${OPENW.has(x)?'open':''}><summary><span class="wn">${bn(x+1)}</span><span class="wt"><b>${q2(peName(w))}</b><small>${fd(st)} – ${fd(days[6])}${pg?' · '+bn(pg)+' '+Lg('পৃষ্ঠা','pages'):''}${miss?' · ⚠ '+bn(miss)+' '+Lg('টপিক বাকি','topics missing'):''}</small></span></summary><div class="wb"><div class="er"><button class="btn${ed?' pri':''}" data-adm="wed|${x}">${ed?Lg('✓ হয়ে গেছে','✓ Done'):Lg('✎ এডিট','✎ Edit')}</button>${ed?`${C?`<button class="btn" data-adm="wcp|${x}">${Lg('⧉ কপি','⧉ Copy')}</button>`:''}<button class="btn del" data-adm="wrm|${x}">${Lg('মুছো','Delete')}</button>`:''}</div>${ed?`<div class="er">${C?`<label>${Lg('সাইকেল নং','Cycle no.')}<input type="number" min="1" data-ef="${x}|n" value="${w.n}"></label>`:''}<label class="grow">${Lg('সপ্তাহের নাম (ঐচ্ছিক)','Week name (optional)')}<input data-ef="${x}|lb" value="${q2(w.lb||'')}" maxlength="60"></label></div>`:''}${body}</div></details>`}
function planTab(){if(!PE){PE=peFrom(SYL||DEF_SYL);initBooks()}
 return`<div class="redit"><div class="pbar"><h2>${Lg('রুটিন এডিটর','Routine Editor')} <small>v${window.APPV||''}</small></h2><span class="st${PDIRTY?' on':''}">${PDIRTY?Lg('● অসেভ পরিবর্তন','● Unsaved changes'):Lg('✓ সব সেভ আছে','✓ All saved')}</span><button class="btn" data-adm="bknow">💾 Backup</button><button class="btn" data-adm="pdisc">${Lg('বাতিল','Discard')}</button><button class="btn pri" data-adm="ppub">Publish</button></div>${PERR.length?`<div class="warn">${PERR.slice(0,8).map(q2).join('<br>')}</div>`:''}${bkCard()}${shelf()}${PE.w.map(weekHtml).join('')}
 <button class="btn pri plus" data-adm="addC">＋ ${Lg('নতুন সাইকেল','New cycle')}</button><div class="er"><button class="btn" data-adm="addR">＋ ${Lg('রিভিশন সপ্তাহ','Revision week')}</button><button class="btn" data-adm="addM">＋ ${Lg('মডেল টেস্ট','Model test')}</button></div></div>`}
/* টাইপ করার সময় redraw হয় না, তাই পরের বাটনে click হারায় না */
const mark=()=>{PDIRTY=true;const e=document.querySelector('.pbar .st');if(e){e.className='st on';e.textContent=Lg('● অসেভ পরিবর্তন','● Unsaved changes')}};
const peSet=(pf,val,commit)=>{if(!PE)return;const a=pf.split('|');
 if(a[0]=='S'){const u=PE.subs.find(u=>u.k==a[1]);if(!u)return;mark();if(a[2]=='c'){u.c=val;if(commit)redraw()}else u.n=val.trim().slice(0,40);return}
 const x=+a[0],w=PE.w[x];if(!w)return;mark();
 if(a[1]=='lb')w.lb=val.slice(0,60);else if(a[1]=='n')w.n=Math.max(1,Math.floor(+val)||1);
 else if(a[1]=='dt'){w.dt=w.dt||Array(7).fill('');w.dt[+a[2]]=val;if(commit)redraw()}
 else{const it=w.it&&w.it[+a[1]];if(!it)return;
  if(a[2]=='t')it.t=val;
  else if(a[2]=='r'){const r=ranges(it);r[+a[3]][+a[4]]=val.replace(/\D/g,'');it.p=r.map(([f,o])=>f&&o&&f!=o?f+'-'+o:f||o).filter(Boolean).join(',')}
  else if(commit){if(a[2]=='d')it.d=+val;else if(a[2]=='s'){it.s=val;it.bk='';fill()}else{it.bk=val=='__new'?askBook(it.s)||it.bk||'':val;fill()}redraw()}}};
/* নতুন সাইকেল: আগের সাইকেলের বিষয়, বই ও দিন; টপিক-পৃষ্ঠা ফাঁকা */
const newC=()=>{const cs=PE.w.filter(w=>w.k=='C'),last=cs[cs.length-1],n=Math.max(0,...cs.map(w=>w.n))+1;
 return{k:'C',n,it:(last?last.it:PK().map(s=>({s}))).map((i,j)=>({s:i.s,bk:i.bk||'',t:'',p:'',d:last?dayOf(i):j,id:rid()})),dt:last&&last.dt?last.dt.slice():undefined}};
const addW=w=>{PE.w.push(w);fill();const x=PE.w.length-1;OPENW.add(x);EDW.add(x);PDIRTY=true;redraw()};
document.addEventListener('input',e=>{const f=e.target.dataset&&e.target.dataset.ef;if(f)peSet(f,e.target.value,false)});
document.addEventListener('change',e=>{const f=e.target.dataset&&e.target.dataset.ef;if(f)peSet(f,e.target.value,true)});
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.pw!=null)d.open?OPENW.add(+d.dataset.pw):OPENW.delete(+d.dataset.pw)},true);
addEventListener('beforeunload',e=>{if(PDIRTY){e.preventDefault();e.returnValue=''}});


/* ================= ব্যাকআপ (Firestore: history, kind='backup') ================= */
const bkDay=t=>t?new Date(t).toLocaleString(LOC(),{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const bkAgo=t=>{const m=Math.round((now()-t)/6e4);if(m<1)return Lg('এইমাত্র','just now');if(m<60)return Lg(bn(m)+' মিনিট আগে',m+' min ago');const h=Math.round(m/60);if(h<48)return Lg(bn(h)+' ঘণ্টা আগে',h+' h ago');return Lg(bn(Math.round(h/24))+' দিন আগে',Math.round(h/24)+' days ago')};
const bkInfo=h=>{let w=0,c=0;try{const p=JSON.parse(h.plan||'null');if(p&&Array.isArray(p.w)){w=p.w.length;c=p.w.filter(x=>x.k=='C').length}}catch(e){}if(!w){const z=String(h.seq||'').trim();w=z?z.split(/\s+/).length:0;c=h.text?lessons(h.text):0}return Lg(bn(c)+' সাইকেল · '+bn(w)+' সপ্তাহ',c+' cycles · '+w+' weeks')};
function bkCard(){const cur=SYL||DEF_SYL,L=BKALL?BKS:BKS.slice(0,5);
 return`<div class="bkc"><div class="bkh"><h3>💾 ${Lg('ব্যাকআপ','Backups')} <small>(${bn(BKS.length)})</small></h3><button class="btn pri" data-adm="bknow">💾 ${Lg('এখনকার অবস্থা ব্যাকআপ করো','Back up current state')}</button></div>
 <p class="mu">${Lg('এখন সবার কাছে যে routine live আছে (শেষ আপডেট: ','Routine currently live for everyone (last update: ')}${SYL?bkDay(SYL.at):Lg('বিল্ট-ইন','built-in')}${SYL&&SYL.by?' · '+q(SYL.by):''}${Lg(') — সেটাই Firestore-এ সেভ হবে। অসেভ এডিট এতে যায় না।',') is what gets saved to Firestore. Unsaved edits are not included.')}</p>
 ${L.map(h=>`<div class="au bki"><div class="nm"><b>${q(h.label||Lg('ব্যাকআপ','Backup'))}</b><br><small class="mu">${bkDay(h.at)} · ${bkAgo(h.at)} · ${q(h.by||'')}<br>${bkInfo(h)}</small></div><div class="row"><button class="btn" data-adm="bkrestore|${q(h.id)}">↩ ${Lg('ফিরিয়ে আনো','Restore')}</button><button class="btn" data-adm="bkren|${q(h.id)}" title="${Lg('নাম বদলাও','Rename')}">✎</button><button class="btn del" data-adm="bkdel|${q(h.id)}" title="${Lg('মুছো','Delete')}">🗑</button></div></div>`).join('')||`<p class="mu">${Lg('এখনো কোনো ব্যাকআপ নেই। উপরের বাটনে চাপলেই প্রথমটা তৈরি হবে।','No backups yet. Press the button above to create the first one.')}</p>`}
 ${BKS.length>5?`<button class="btn" data-adm="bkall">${BKALL?Lg('কম দেখাও','Show less'):Lg('সব '+bn(BKS.length)+'টি দেখো','Show all '+BKS.length)}</button>`:''}</div>`}
(()=>{const s=document.createElement('style');s.textContent=`.bkc{border:1px solid var(--ln);background:var(--card);border-radius:14px;padding:12px;margin:10px 0}.bkh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}.bkh h3{margin:0}.bkc .bki{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--ln)}.bkc .bki .row{display:flex;gap:6px;align-items:center}.bkc .bki .del{margin-left:0}`;document.head.appendChild(s)})();

const ACT={
 logout:out,reload:again,tab:k=>{TAB=k;if(k=='perm')PD=null;redraw()},
 view:id=>{if(!ROWS.some(r=>r.id==id)&&id!=ME.uid)return toast('এই ইউজারের board data নেই');PROF=id;PF='all';PFN=12;V='lb';render()},
 block:async id=>{if(!confirm('ইউজারকে block করবে?'))return;const b=db.batch();b.set(doc('blocked',id),{at:now()});b.delete(doc('board',id));await b.commit();again()},
 unblock:async id=>{await doc('blocked',id).delete();const p=(await doc('progress',id).get()).data();if(p)await doc('board',id).set({n:p.state.name||'User',done:p.state.done||{},log:p.state.log||{},at:now()});again()},
 mkadmin:async id=>{if(!confirm('এই ইউজারকে admin বানাবে?'))return;await doc('admins',id).set({at:now()});again()},
 addmail:async()=>{const m=$('#amail').value.trim().toLowerCase();if(!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(m))return toast(Lg('সঠিক email দাও','Enter a valid email'));await doc('adminEmails',m).set({at:now()});toast(Lg('অ্যাডমিন যোগ হয়েছে','Admin added'));again()},
  rmmail:async m=>{if(!confirm(Lg('এই অ্যাডমিন সরাবে?','Remove this admin?')))return;const b=db.batch();b.delete(doc('adminEmails',m));DATA.users.filter(u=>String(u.email).toLowerCase()==m).forEach(u=>b.delete(doc('admins',u.id)));await b.commit();again()},
  unadmin:async id=>{await doc('admins',id).delete();const u=DATA.users.find(u=>u.id==id);if(u&&u.email)await doc('adminEmails',u.email.toLowerCase()).delete();again()},
 reset:async id=>{if(!confirm('এই ইউজারের সব progress মুছবে?'))return;const b=db.batch();b.delete(doc('progress',id));b.delete(doc('board',id));await b.commit();again()},
 del:async id=>{if(!confirm('ইউজারের সব data মুছবে? (আবার ঢোকা বন্ধ করতে আগে Block করো)'))return;const b=db.batch();['users','progress','board'].forEach(c=>b.delete(doc(c,id)));await b.commit();again()},
 csvusers:()=>save_('users.csv',[['name','email','joined','last_seen','pages','admin','blocked'],...DATA.users.map(u=>[u.name,u.email,u.createdAt?new Date(u.createdAt).toISOString():'',new Date(u.lastSeen).toISOString(),pagesOf(u.id),DATA.admins.has(u.id),DATA.blocked.has(u.id)])]),
 dl:()=>save_('syllabus.csv',[HEAD,...(SYL||DEF_SYL).text.trim().split('\n').map(l=>{const f=l.split('|'),r=[f[0]];for(let j=1;j<6;j++){const[t,p]=(f[j]||'').split('~');r.push(t||'',p?'['+p+']':'')}return r})]),
 publish:async()=>{const seq=$('#sylseq').value.trim().split(/\s+/),ids=DRAFT.text.split('\n').map(l=>l.split('|')[0]);
  const bad=seq.filter(x=>x!='R'&&x!='M'&&!ids.includes(x)),miss=ids.filter(x=>!seq.includes(x));
  if(bad.length||miss.length)return toast(' ক্রম ঠিক করো — '+(bad.length?'অচেনা: '+bad.join(','):'বাদ পড়েছে: '+miss.join(',')));
  if(confirm('সব ইউজারের routine বদলে যাবে'+((SYL&&SYL.plan)?' এবং এডিটরে করা দিন-ভিত্তিক প্ল্যান মুছে যাবে (History থেকে ফেরানো যাবে)':'')+'। Publish করবে?'))await publish(DRAFT.text,seq.join(' '))},
 restore:async id=>{const h=HIST.find(x=>x.id==id);if(h&&confirm('এই ভার্সন ফিরিয়ে আনবে?'))await publish(h.text,h.seq,h.plan||'')},
 savenotice:async()=>{const txt=$('#anotice').value.trim().slice(0,600),dv=+$('#anexp').value,c={notice:txt,nmode:$('#anmode').value,nid:(txt!=(CFG.notice||'')||$('#anrenew').checked||!CFG.nid)?now():CFG.nid};if(dv>=0)c.nexp=dv?now()+dv*864e5:0;await doc('config','app').set(c,{merge:true});Object.assign(CFG,c);toast(' নোটিশ সেভ হয়েছে');redraw()},
 clrnotice:async()=>{if(!confirm('নোটিশ মুছে দেবে?'))return;const c={notice:'',nexp:0,nid:now()};await doc('config','app').set(c,{merge:true});Object.assign(CFG,c);toast('নোটিশ মুছে গেছে');redraw()},
 savedef:async()=>{const c={start:$('#astart').value||CFG.start,signups:$('#asign').checked,dweekend:[...document.querySelectorAll('.adw:checked')].map(x=>+x.value)};if(c.dweekend.length>6)return toast(' ৬টির বেশি ছুটি হয় না');await doc('config','app').set(c,{merge:true});Object.assign(CFG,c);toast(' সেভ হয়েছে')},
 pdsave:async()=>{await doc('config','app').set({perm:PD},{merge:true});CFG.perm={...PD};toast(' ডিফল্ট অনুমতি সেভ হয়েছে')},
 pusave:async()=>{if(!PUID)return;await doc('perms',PUID).set(PU||{});toast(' সেভ হয়েছে');if(PUID==ME.uid){PERM_ME={...PU};applyPerms()}},
 pallreset:async()=>{if(!confirm('সবার আলাদা অনুমতি মুছে যাবে। নিশ্চিত?'))return;const sn=await db.collection('perms').get();for(let i=0;i<sn.docs.length;i+=400){const b=db.batch();sn.docs.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}PU={};toast(' সবাই এখন ডিফল্টে');redraw()},
 perm:id=>{TAB='perm';PD=null;loadPerm(id)},
 cfgdl:async()=>{const ps=await db.collection('perms').get();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:CFG,perms:Object.fromEntries(ps.docs.map(d=>[d.id,d.data()])),at:now()},null,1)],{type:'application/json'}));a.download='bcs-settings-backup.json';a.click()}};
Object.assign(ACT,{
   addC:()=>addW(newC()),addR:()=>addW({k:'R',id:'n'+rid()}),addM:()=>addW({k:'M',id:'n'+rid()}),
  wed:x=>{x=+x;EDW.has(x)?EDW.delete(x):EDW.add(x);OPENW.add(x);redraw()},
  wrm:x=>{x=+x;if(PE.w.length<2||!confirm(Lg('এই সপ্তাহ মুছবে?','Delete this week?')))return;PE.w.splice(x,1);EDW.clear();OPENW.clear();PDIRTY=true;redraw()},
  iadd:a=>{const[x,d]=a.split('.').map(Number),w=PE.w[x];w.it.push({s:PK().find(s=>!w.it.some(i=>i.s==s))||PK()[0],t:'',p:'',bk:'',d,id:rid()});fill();PDIRTY=true;redraw()},
  radd:a=>{const[x,j]=a.split('.').map(Number);ranges(PE.w[x].it[j]).push(['','']);redraw()},
  irm:a=>{const[x,j]=a.split('.').map(Number),it=PE.w[x].it[j];if((it.t||it.p)&&!confirm(Lg('এই পড়াটা মুছবে?','Delete this lesson?')))return;PE.w[x].it.splice(j,1);PDIRTY=true;redraw()},
  sadd:()=>{const v=(document.querySelector('input[data-bk="_new"]').value||'').trim().slice(0,40);if(!v)return;const k='s'+rid();PE.subs.push({k,n:v,c:COL[PE.subs.length%COL.length][0],ic:'book'});PE.books[k]=[];PDIRTY=true;redraw()},
  sdel:s=>{if(PE.subs.length<2)return;const n=allIt(s).length;if(!confirm(Lg('"'+pn(s)+'" বিষয় আর এর '+n+'টি পড়া মুছে যাবে। করবে?','Delete "'+pn(s)+'" and its '+n+' lessons?')))return;PE.w.forEach(w=>{if(w.it)w.it=w.it.filter(i=>i.s!=s)});PE.subs=PE.subs.filter(x=>x.k!=s);delete PE.books[s];PDIRTY=true;redraw()},
  badd:s=>{const v=(document.querySelector(`input[data-bk="${s}"]`).value||'').trim().slice(0,100);if(!v)return;if(!PE.books[s].includes(v))PE.books[s].push(v);PDIRTY=true;fill();redraw()},
  bren:a=>{const[s,n]=a.split('.'),old=PE.books[s][+n],v=(prompt(Lg('নতুন নাম (সব সাইকেলে বদলাবে)','New name (changes in all cycles)'),old)||'').trim().slice(0,100);if(!v||v==old)return;allIt(s).forEach(i=>{if(i.bk==old)i.bk=v});PE.books[s]=[...new Set(PE.books[s].map(b=>b==old?v:b))];PDIRTY=true;redraw()},
  bdel:a=>{const[s,n]=a.split('.'),old=PE.books[s][+n];if(!confirm(Lg('এই বই সব সাইকেল থেকে সরাবে?','Remove this book from all cycles?')))return;PE.books[s].splice(+n,1);allIt(s).forEach(i=>{if(i.bk==old)i.bk=''});fill();PDIRTY=true;redraw()},
  wcp:x=>{x=+x;const w=JSON.parse(JSON.stringify(PE.w[x]));w.n=Math.max(0,...PE.w.filter(w=>w.k=='C').map(w=>w.n))+1;w.it.forEach(i=>{i.d=dayOf(i);i.id=rid()});delete w.lb;addW(w)},
  pdisc:()=>{if(PDIRTY&&!confirm(Lg('সব অসেভ পরিবর্তন বাদ যাবে?','Discard all unsaved changes?')))return;PE=null;PDIRTY=false;PERR=[];OPENW=new Set();EDW=new Set();redraw()},
ppub:async()=>{const o=JSON.parse(JSON.stringify(PE)),er=[],ns=new Set();let cyc=0,drop=0;
  o.w.forEach((w,x)=>{const nm='সপ্তাহ '+bn(x+1)+' ('+peName(w)+')';
   if(w.k=='C'){cyc++;if(ns.has(w.n))er.push(nm+': Cycle নম্বর দুইবার আছে');ns.add(w.n);const n0=w.it.length;w.it.forEach(i=>{delete i._a;delete i._r;delete i._o;i.bk=String(i.bk||'').trim().slice(0,100);if(!String(i.t||'').trim()&&i.p)i.t=i.bk||pn(i.s)});w.it=w.it.filter(i=>String(i.t||'').trim());drop+=n0-w.it.length;
    if(!w.it.length)er.push(nm+': অন্তত একটি পড়া (টপিক সহ) দাও, অথবা সপ্তাহটা মুছে দাও');
    w.it.forEach(i=>{i.t=String(i.t).trim().slice(0,300);i.p=String(i.p||'').replace(/\s/g,'');i.d=Number.isInteger(+i.d)&&+i.d>=0&&+i.d<7?+i.d:-1;
     if(i.p&&!PGRE.test(i.p))er.push(nm+': পৃষ্ঠার format ঠিক নয় — '+i.p);else if(i.p&&i.p.split(',').some(r=>{const[a,b]=r.split('-').map(Number);return b<a}))er.push(nm+': পৃষ্ঠার রেঞ্জ উল্টো — '+i.p)})}
   else if(!cyc)er.push(nm+': এর আগে অন্তত একটি Cycle সপ্তাহ লাগবে');
   if(w.dt)w.dt=w.dt.map(v=>v||'')});
  if(!cyc)er.push('কমপক্ষে একটি Cycle সপ্তাহ লাগবে');
  PERR=er;if(er.length){redraw();return toast(' '+er[0])}
  const leg=peLegacy(o),js=JSON.stringify(o);if(js.length>700000)return toast(' সিলেবাস অনেক বড় হয়ে গেছে');
  if(confirm('সব ইউজারের routine বদলে যাবে'+(drop?' ('+bn(drop)+'টি ফাঁকা পড়া বাদ যাবে)':'')+'। Publish করবে?'))await publish(leg.text,leg.seq,js)}
});

Object.assign(ACT,{
 bknow:async()=>{const cur=SYL||DEF_SYL,lb=prompt(Lg('এই ব্যাকআপের নাম/নোট (ঐচ্ছিক, যেমন: "পরীক্ষার আগে"):','Name / note for this backup (optional):'),'');if(lb===null)return;
  if(PDIRTY&&!confirm(Lg('এডিটরের অসেভ পরিবর্তন ব্যাকআপে যাবে না — শুধু এখন যা live আছে সেটা সেভ হবে। চালিয়ে যাবে?','Unsaved editor changes are not included — only the currently live routine is saved. Continue?')))return;
  await db.collection('history').add({kind:'backup',label:lb.trim().slice(0,80),text:cur.text,seq:cur.seq,plan:cur.plan||'',at:now(),by:ME.email});toast(Lg('✅ ব্যাকআপ সেভ হয়েছে','✅ Backup saved'));await again()},
 bkall:()=>{BKALL=!BKALL;redraw()},
 bkren:async id=>{const h=BKS.find(x=>x.id==id);if(!h)return;const v=prompt(Lg('নতুন নাম:','New name:'),h.label||'');if(v===null)return;await db.collection('history').doc(id).update({label:v.trim().slice(0,80)});await again()},
 bkdel:async id=>{const h=BKS.find(x=>x.id==id);if(!h||!confirm(Lg('এই ব্যাকআপ ('+bkDay(h.at)+') মুছে ফেলবে? আর ফেরানো যাবে না।','Delete this backup ('+bkDay(h.at)+')? This cannot be undone.')))return;await db.collection('history').doc(id).delete();toast(Lg('মুছে গেছে','Deleted'));await again()},
 bkrestore:async id=>{const h=BKS.find(x=>x.id==id);if(!h)return;
  if(!confirm(Lg('"'+(h.label||'ব্যাকআপ')+'" ('+bkDay(h.at)+') ফিরিয়ে আনবে? সব ইউজারের routine এই ভার্সনে বদলে যাবে। এখনকার অবস্থা আগে অটো-ব্যাকআপ হয়ে থাকবে।','Restore "'+(h.label||'Backup')+'" ('+bkDay(h.at)+')? Everyone\'s routine will change to this version. The current state is auto-backed-up first.')))return;
  if(PDIRTY&&!confirm(Lg('এডিটরের অসেভ পরিবর্তন বাদ যাবে। চালিয়ে যাবে?','Unsaved editor changes will be lost. Continue?')))return;
  const cur=SYL||DEF_SYL;await db.collection('history').add({kind:'backup',label:Lg('↩ Restore-এর আগের অবস্থা (অটো)','↩ Before restore (auto)'),text:cur.text,seq:cur.seq,plan:cur.plan||'',at:now(),by:ME.email});
  await publish(h.text,h.seq,h.plan||'')}
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-adm]');if(!b)return;const[a,id]=b.dataset.adm.split('|');Promise.resolve(ACT[a](id)).catch(x=>toast(' '+(x.code||x.message)))});
document.addEventListener('input',e=>{if(e.target.id=='afind'){FIND=e.target.value;$('#alist').innerHTML=userList()}});
document.addEventListener('change',async e=>{if(e.target.id!='sylfile'||!e.target.files[0])return;DRAFT=parseSyllabus(await e.target.files[0].text());e.target.blur();redraw()});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset&&t.dataset.perm){const[w,k]=t.dataset.perm.split('|');if(w=='d')PD[k]=t.value=='1';else{PU=PU||{};if(t.value==='')delete PU[k];else PU[k]=t.value=='1'}return}
 if(t.id=='pusr'){if(t.value)loadPerm(t.value);else{PUID='';PU=null;redraw()}return}
 if(t.id=='pdbulk'&&t.value){PERMS.forEach(([k])=>PD[k]=t.value=='1');redraw();return}
 if(t.id=='pubulk'&&t.value){PU=PU||{};PERMS.forEach(([k])=>{if(t.value=='x')delete PU[k];else PU[k]=t.value=='1'});redraw();return}
 if(t.id=='cfgfile'&&t.files[0]){try{const o=JSON.parse(await t.files[0].text());if(!o.app||typeof o.app!='object')throw 0;if(!confirm('ব্যাকআপ থেকে সেটিংস ফিরিয়ে আনবে?'))return;const b=db.batch();b.set(doc('config','app'),o.app);Object.entries(o.perms||{}).forEach(([id,v])=>b.set(doc('perms',id),v));await b.commit();Object.assign(CFG,o.app);toast(' ফিরিয়ে আনা হয়েছে');redraw()}catch(x){toast(' ফাইলটা ঠিক নেই')}}});
(()=>{const s=document.createElement('style');s.textContent=`.redit input,.redit select{padding:8px 10px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);color:inherit;width:100%;min-width:0}.redit .er{display:flex;gap:8px;margin:8px 0;align-items:end;flex-wrap:wrap}.redit label{display:grid;gap:4px;font-size:12px;color:var(--mu);width:110px}.redit label.grow{flex:1}.redit .del{color:#d33;margin-left:auto}.redit .dc{min-width:0}.redit .plus{width:100%;margin:12px 0 0;justify-content:center}.pbar{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--bg);padding:8px 0;border-bottom:1px solid var(--ln)}.pbar h2{margin:0;flex:1}.pbar .st{font-size:12px;color:var(--mu)}.pbar .st.on{color:var(--gold)}.shelf{border:1px solid var(--ln);background:var(--card);border-radius:14px;padding:12px;margin:10px 0}.sf{display:grid;grid-template-columns:160px 1fr;gap:8px;align-items:center;margin-top:8px}.sf>span{color:var(--c);font-weight:600;font-size:13px}.sf>div{display:flex;gap:6px;flex-wrap:wrap}.redit .chip{display:inline-flex;align-items:center;background:var(--chip);border:0;border-radius:99px;font-size:13px;color:inherit}.redit .chip button{background:none;border:0;color:inherit;padding:5px 9px;cursor:pointer}.redit button.chip{padding:5px 11px;cursor:pointer}.redit .chip.add{background:none;border:1px dashed var(--ln)}.dbar{display:flex;gap:8px;align-items:center;margin-bottom:8px}.redit .dbar select{width:150px}.redit .tk.ed .tk-h{align-items:center}.redit .sel{flex:1;display:grid;grid-template-columns:1fr 1fr 90px;gap:6px;min-width:0}.redit .sel select:first-child{color:var(--c);font-weight:600}.redit .x{background:none;border:0;color:var(--mu);cursor:pointer;padding:8px}.redit .tp{margin-top:8px;font-weight:600;font-size:15px}.rg{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center}.rg>span{background:var(--chip);border-radius:8px;padding:3px 9px;font-size:13px}.redit .pr{display:inline-flex;align-items:center;gap:4px;padding:3px}.redit .pr input{width:64px;padding:4px 6px;text-align:center}@media(max-width:640px){.redit .sel{grid-template-columns:1fr}.sf{grid-template-columns:1fr}}`;document.head.appendChild(s)})();
/* ---- English মোডে অ্যাডমিন/লগইন লেখা ---- */
const EN=Object.entries(Object.fromEntries(`লোড হয়নি=failed to load
ইন্টারনেট চেক করে reload দাও। প্রথমবার হলে setup BAT ফাইলটা চালাও।=Check the internet and reload. On first use, run the setup BAT file.
সেভ হয়নি:=Not saved:
লগ আউট=Log out
প্রবেশ করা যাচ্ছে না=Cannot sign in
নতুন রেজিস্ট্রেশন বন্ধ অথবা তোমার অনুমতি নেই। অ্যাডমিনকে জানাও।=Sign-up is closed or you lack permission. Contact the admin.
ইন্টারনেট চেক করে reload দাও।=Check the internet and reload.
তোমার data আনা হচ্ছে…=Loading your data…
অ্যাকাউন্ট ব্লক করা হয়েছে=Account blocked
অ্যাডমিনের সাথে যোগাযোগ করো।=Contact the admin.
বুঝেছি=Got it
তোমার অ্যাকাউন্ট, অগ্রগতি ও key সব চিরতরে মুছে যাবে। আর ফেরানো যাবে না। এগোবে?=Your account, progress and keys will be deleted forever. Continue?
দিয়ে নিশ্চিত করা হয়নি=: not confirmed
শেষবার জিজ্ঞেস করছি — সত্যিই ডিলিট করবে?=Last check: really delete?
ডিলিট শেষ হয়নি=Deletion not finished
আবার চেষ্টা করো=Try again
অ্যাকাউন্ট ডিলিট হয়ে গেছে=Account deleted
তোমার সব তথ্য মুছে ফেলা হয়েছে।=All your data was removed.
এটা অন্য কেউ গুরুত্বপূর্ণ করেছেন — তুমি তুলে নিতে পারবে না=Someone else marked this; you cannot remove it
গুরুত্বপূর্ণ মার্ক সরানো হয়েছে=Important mark removed
সবার জন্য গুরুত্বপূর্ণ মার্ক হলো=Marked important for everyone
অ্যাডমিন=Admin
শেষ এসেছে=last seen
পৃষ্ঠা=pages
বিস্তারিত=Details
অনুমতি=Permissions
সরাও=Remove
বানাও=Make
কোনো ইউজার নেই=No users
বর্তমান সিলেবাস=Current syllabus
আপডেট:=Updated:
বিল্ট-ইন সিলেবাস=Built-in syllabus
টি Cycle পাওয়া গেছে।= cycles found.
টি Cycle= cycles
ডাউনলোড=Download
নতুন সিলেবাস আপলোড=Upload new syllabus
ওপরের CSV ডাউনলোড করে Excel-এ এডিট করো, তারপর=Download the CSV above, edit it in Excel, save as
হিসেবে সেভ করে এখানে দাও। পৃষ্ঠা [3-12,298-304] এভাবে bracket-এর ভেতরে রাখো।=and upload it here. Keep pages in brackets like [3-12,298-304].
সপ্তাহের ক্রম (R = রিভিশন, M = মডেল টেস্ট)=Week order (R = revision, M = model test)
সবার জন্য Publish করো=Publish for everyone
আগের ভার্সন=Previous versions
ফিরিয়ে আনো=Restore
এখনো কিছু নেই=Nothing yet
লোড হচ্ছে…=Loading…
সিলেবাস CSV=Syllabus CSV
সেটিংস=Settings
ইউজার=Users
মোট=Total
আজ সক্রিয়=Active today
ব্লক=Blocked
নাম বা email খোঁজো=Search name or email
ইউজার লিস্ট CSV=User list CSV
শুরুর তারিখ বদলানো=Change start date
সাপ্তাহিক ছুটি বদলানো=Change weekly holiday
কোন দিন কোন বিষয় — সাজানো=Arrange subjects by day
নাম বদলানো=Change name
ব্যাকআপ নামানো=Download backup
নিজের অগ্রগতি মুছে ফেলা=Reset own progress
নিজের অ্যাকাউন্ট ডিলিট=Delete own account
নিজের API key বসানো=Set own API key
নিউজ কর্নার দেখা=View news corner
খবর গুরুত্বপূর্ণ মার্ক করা=Mark news important
লিডারবোর্ড দেখা=View leaderboard
অনুমতি আছে=Allowed
বন্ধ=Off
ডিফল্ট (=Default (
আছে=on
সবার জন্য ডিফল্ট=Default for everyone
যার আলাদা অনুমতি দেওয়া নেই, সে এটাই মানবে। অ্যাডমিনদের কিছুই আটকায় না।=Applies to users without their own setting. Admins are never restricted.
সবগুলো একসাথে…=All at once…
সব অনুমতি দাও=Allow all
সব বন্ধ করো=Turn all off
ডিফল্ট সেভ করো=Save defaults
আলাদা ইউজার=Individual user
একজনের জন্য আলাদা করে অনুমতি দাও বা আটকাও।=Allow or block for one user.
ইউজার বাছো…=Choose a user…
সব ডিফল্টে ফেরাও=Reset all to default
এই ইউজারের জন্য সেভ করো=Save for this user
সবার আলাদা অনুমতি মুছে ফেলো=Clear all individual permissions
সবার ব্যক্তিগত বদল মুছে সবাইকে ডিফল্টে আনবে।=Puts everyone back on the defaults.
সবাইকে ডিফল্টে আনো=Reset everyone
নোটিশ (শুধু ড্যাশবোর্ডে)=Notice (dashboard only)
ছোট হলে এক লাইনে দেখাবে, বড় হলে নিউজ বারের মতো স্ক্রল করবে — ট্যাপ করলে পুরোটা খুলে যাবে।=Short notices show on one line; long ones scroll. Tap to expand.
নোটিশ লেখো (খালি রাখলে কিছু দেখাবে না)=Write a notice (empty shows nothing)
কতদিন দেখাবে=Show for
আগের মেয়াদই থাকুক=Keep current expiry
যতক্ষণ না মুছি=Until removed
দিন= days
কীভাবে দেখাবে=Display mode
চালু থাকা পর্যন্ত প্রতিবার=Every time while active
প্রত্যেককে একবার=Once per user
এখন:=Now:
চালু, শেষ হবে=Active, ends
মেয়াদ শেষ=Expired
চালু, মেয়াদ নেই=Active, no expiry
কোনো নোটিশ নেই=No notice
একবার-মোড=once mode
সবাইকে আবার নতুন করে দেখাও=Show again to everyone
নোটিশ সেভ করো=Save notice
নোটিশ মুছে দাও=Delete notice
নতুন ইউজারের ডিফল্ট=New user defaults
শুধু যারা নতুন যোগ দেবে তাদের জন্য। যারা আগে থেকে আছে তাদের সেটিং বদলাবে না।=Only for new users. Existing users are unchanged.
শুরুর তারিখ=Start date
সাপ্তাহিক ছুটি=Weekly holiday
নতুন রেজিস্ট্রেশন চালু=New sign-ups open
সব সেটিংস ব্যাকআপ=Back up all settings
নোটিশ, ডিফল্ট ও সবার অনুমতি একটা ফাইলে নামাও; পরে আবার ফিরিয়ে আনা যাবে।=Download notice, defaults and permissions in one file to restore later.
ব্যাকআপ নামাও (JSON)=Download backup (JSON)
রিস্টোর করো=Restore
প্রথম লাইনে header (cycle,bangla,...) নেই=Header row (cycle,bangla,...) is missing
লাইন=Line
নম্বর ভুল বা দুইবার আছে=number is wrong or repeated
পৃষ্ঠা ভুল:=Bad pages:
কোনো বিষয় নেই=No subject
কোনো Cycle পাওয়া যায়নি=No cycle found
সিলেবাস publish হয়েছে=Syllabus published
এই ইউজারের board data নেই=No board data for this user
ইউজারকে block করবে?=Block this user?
এই ইউজারকে admin বানাবে?=Make this user an admin?
এই ইউজারের সব progress মুছবে?=Delete all progress of this user?
ইউজারের সব data মুছবে? (আবার ঢোকা বন্ধ করতে আগে Block করো)=Delete all data of this user? (Block first to stop re-entry)
ক্রম ঠিক করো —=Fix the order:
অচেনা:=Unknown:
বাদ পড়েছে:=Missing:
সব ইউজারের routine বদলে যাবে=Every user's routine will change
এবং এডিটরে করা দিন-ভিত্তিক প্ল্যান মুছে যাবে (History থেকে ফেরানো যাবে)=and the day plan from the editor will be removed (restorable from history)
করবে?=Continue?
এই ভার্সন ফিরিয়ে আনবে?=Restore this version?
নোটিশ সেভ হয়েছে=Notice saved
নোটিশ মুছে দেবে?=Delete the notice?
নোটিশ মুছে গেছে=Notice deleted
৬টির বেশি ছুটি হয় না=At most 6 holidays
ডিফল্ট অনুমতি সেভ হয়েছে=Default permissions saved
সেভ হয়েছে=Saved
সবার আলাদা অনুমতি মুছে যাবে। নিশ্চিত?=All individual permissions will be cleared. Sure?
সবাই এখন ডিফল্টে=Everyone is on defaults
ব্যাকআপ থেকে সেটিংস ফিরিয়ে আনবে?=Restore settings from backup?
ফিরিয়ে আনা হয়েছে=Restored
ফাইলটা ঠিক নেই=Invalid file
সপ্তাহ=Week
Cycle নম্বর দুইবার আছে=Duplicate cycle number
অন্তত একটি পড়া (টপিক সহ) দাও, অথবা সপ্তাহটা মুছে দাও=add at least one lesson with a topic, or delete the week
পৃষ্ঠার format ঠিক নয়=Bad page format
পৃষ্ঠার রেঞ্জ উল্টো=Page range is reversed
এর আগে অন্তত একটি Cycle সপ্তাহ লাগবে=needs a cycle week before it
কমপক্ষে একটি Cycle সপ্তাহ লাগবে=At least one cycle week is needed
সিলেবাস অনেক বড় হয়ে গেছে=The syllabus is too large
টি ফাঁকা পড়া বাদ যাবে= empty lessons will be dropped`.split('\n').map(l=>l.split('=')))).sort((a,b)=>b[0].length-a[0].length);
const tr=s=>LANG!='en'||!/[\u0980-\u09ff]/.test(s)?s:EN.reduce((r,[b,e])=>r.split(b).join(e),String(s));
const fix=n=>{if(n.nodeType==3){const v=tr(n.data);if(v!==n.data)n.data=v;return}if(n.nodeType!=1||n.matches('textarea,.redit'))return;if(n.placeholder){const v=tr(n.placeholder);if(v!==n.placeholder)n.placeholder=v}n.childNodes.forEach(fix)};
new MutationObserver(ms=>{if(LANG!='en')return;ms.forEach(m=>{const el=m.target.nodeType==3?m.target.parentElement:m.target;if(!el||!(el.closest('#gate,#toast')||V=='admin'||el.id=='gate'||m.target===document.body))return;m.type=='childList'?m.addedNodes.forEach(n=>{if(m.target!==document.body||n.id=='gate')fix(n)}):fix(m.target)})}).observe(document.body,{childList:true,subtree:true,characterData:true});
const ask=window.confirm.bind(window);window.confirm=m=>ask(tr(m));
window._syl=parseSyllabus;
})();
