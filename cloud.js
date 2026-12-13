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
 ADMIN=OWNER||(await doc('admins',ME.uid).get()).exists;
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
window.accountCard=()=>`<div class="fld acc"><div class="row"><img src="${q(ME&&ME.photoURL)}" alt="" referrerpolicy="no-referrer"><div><b>${q(ME&&ME.displayName)}</b><br><small class="mu">${q(ME&&ME.email)}${ADMIN?' · অ্যাডমিন':''}</small></div><button class="btn" data-adm="logout" style="margin-left:auto">লগ আউট</button></div></div>`;

/* ================= অ্যাডমিন ================= */
let TAB='plan',DATA=null,FIND='',DRAFT=null,HIST=[];
async function load(){const[u,a,b,h]=await Promise.all(['users','admins','blocked','history'].map(c=>c=='history'?db.collection(c).orderBy('at','desc').limit(10).get():db.collection(c).get()));
 DATA={users:u.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>(y.lastSeen||0)-(x.lastSeen||0)),admins:new Set(a.docs.map(d=>d.id)),blocked:new Set(b.docs.map(d=>d.id))};
 HIST=h.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>y.at-x.at).slice(0,10)}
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
 return`<div class="adm"><h1>অ্যাডমিন</h1><div class="row" style="margin-bottom:12px">${tab('plan','✏ সিলেবাস এডিটর')}${tab('users','ইউজার')}${tab('perm',' অনুমতি')}${tab('syl','সিলেবাস CSV')}${tab('set','সেটিংস')}<button class="btn" data-adm="reload">↻</button></div>${
 TAB=='users'?`<div class="fld"><p>মোট ${bn(DATA.users.length)} · আজ সক্রিয় ${bn(DATA.users.filter(u=>now()-u.lastSeen<864e5).length)} · ব্লক ${bn(DATA.blocked.size)}</p><input type="search" id="afind" placeholder="নাম বা email খোঁজো" value="${q(FIND)}"><div id="alist">${userList()}</div><div class="row"><button class="btn" data-adm="csvusers">ইউজার লিস্ট CSV</button></div></div>`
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
 useSyllabus({text,seq,plan,at,by});build();SEL=null;DRAFT=null;PE=null;PDIRTY=false;PERR=[];OPENW=new Set();toast(' সিলেবাস publish হয়েছে');await again()}

/* ================= সিলেবাস এডিটর: সপ্তাহ → দিন → বিষয়/টপিক/পৃষ্ঠা ================= */
let PE=null,PDIRTY=false,PERR=[],OPENW=new Set();
const DAYN=['শনি','রবি','সোম','মঙ্গল','বুধ','বৃহ','শুক্র'],DTY=[['','অটো (ইউজারের সেটিং)'],['s','পড়ার দিন'],['x','এক্সাম দিন'],['f','ছুটি (Free)']],PGRE=/^\d+(-\d+)?(,\d+(-\d+)?)*$/,rid=()=>Math.random().toString(36).slice(2,7);
const peFrom=d=>{if(d.plan){try{const o=JSON.parse(d.plan);if(o&&Array.isArray(o.w))return o}catch(e){}}
 const rows={};d.text.trim().split('\n').forEach(r=>{const f=r.split('|');rows[f[0]]=f});
 return{w:d.seq.trim().split(/\s+/).map((k,x)=>{if(k=='R'||k=='M')return{k,id:x};const f=rows[k]||[],it=[];BK.forEach((s,j)=>{const[t,p]=(f[j+1]||'').split('~');if(t)it.push({s,t,p:p||'',d:-1})});return{k:'C',n:+k,it}})}};
const peLegacy=o=>{const seq=[],lines=[],cl=v=>String(v||'').replace(/[|~\r\n]/g,' ').trim();o.w.forEach(w=>{if(w.k=='C'){seq.push(String(w.n));const f=[String(w.n)];BK.forEach(s=>{const i=w.it.find(i=>i.s==s);f.push(i?cl(i.t)+(i.p?'~'+i.p:''):'')});lines.push(f.join('|'))}else seq.push(w.k)});return{text:lines.join('\n'),seq:seq.join(' ')}};
const peName=w=>w.lb||(w.k=='C'?'Cycle '+bn(w.n):w.k=='R'?'রিভিশন সপ্তাহ':'মডেল টেস্ট সপ্তাহ');
const peSum=x=>{const w=PE.w[x],c=w.k=='C'?w.it.filter(i=>String(i.t||i.bk||'').trim()).length:0;return`<b>সপ্তাহ ${bn(x+1)}</b><span>${q(peName(w))}</span>${c?`<small>${bn(c)}টি পড়া</small>`:''}${(w.dt&&w.dt.some(v=>v))?'<small>দিন সেট করা</small>':''}`};
const peItem=(x,j,it)=>`<div class="pit" style="--c:var(${(SUB[it.s]||SUB.b)[0]})"><select data-pf="${x}|${j}|s" aria-label="বিষয়">${BK.map(s=>`<option value="${s}" ${it.s==s?'selected':''}>${q(sn(s))}</option>`).join('')}</select><input data-pf="${x}|${j}|bk" placeholder="বইয়ের নাম" value="${q(it.bk||'')}" maxlength="100"><input data-pf="${x}|${j}|t" placeholder="টপিক / অধ্যায়" value="${q(it.t)}" maxlength="300"><input data-pf="${x}|${j}|p" placeholder="পৃষ্ঠা  3-12,298-304" value="${q(it.p)}" inputmode="text"><select data-pf="${x}|${j}|d" aria-label="দিন"><option value="-1" ${it.d<0||it.d>6?'selected':''}>দিন: অটো</option>${DAYN.map((n,i)=>`<option value="${i}" ${it.d==i?'selected':''}>দিন ${bn(i+1)} (${n})</option>`).join('')}</select><button class="btn" data-adm="irm|${x}.${j}" aria-label="মুছো">✕</button></div>`;
function weekEd(x){const w=PE.w[x],dt=w.dt||[],C=w.k=='C',bad=pg=>pg&&!PGRE.test(String(pg).replace(/\s/g,''));
 const tools=`<div class="row pwt"><button class="btn" data-adm="wup|${x}">↑ উপরে</button><button class="btn" data-adm="wdn|${x}">↓ নিচে</button><button class="btn" data-adm="wnew|${x}">＋ এর পরে নতুন Cycle</button>${C?`<button class="btn" data-adm="wcp|${x}">কপি করো</button><button class="btn" data-adm="autol|${x}">অটো দিন সাজাও</button>`:''}<button class="btn" data-adm="wrm|${x}" style="color:#d33">সপ্তাহ মুছো</button></div>`;
 const meta=`<div class="pm"><label>সপ্তাহের নাম (ফাঁকা = ডিফল্ট)<input data-pf="${x}|lb" value="${q(w.lb||'')}" maxlength="60" placeholder="${q(peName({k:w.k,n:w.n}))}"></label>${C?`<span class="mu">Cycle নম্বর ${bn(w.n)} (বদলানো যায় না)</span>`:`<span class="mu">${w.k=='R'?'আগের ৪টি Cycle থেকে রিভিশন নিজে তৈরি হয়।':'এই সপ্তাহে মডেল টেস্ট এক্সাম দিনে বসে।'}</span>`}</div>`;
 const days=[...Array(7)].map((_,i)=>{const its=C?w.it.map((it,j)=>[it,j]).filter(([it])=>it.d==i):[];
  return`<div class="ped"><div class="ph"><b>দিন ${bn(i+1)}</b><small>${DAYN[i]}</small><select data-pf="${x}|dt|${i}" aria-label="দিনের ধরন">${DTY.map(([v,l])=>`<option value="${v}" ${(dt[i]||'')==v?'selected':''}>${l}</option>`).join('')}</select></div>${its.map(([it,j])=>peItem(x,j,it)).join('')}${its.some(([it])=>bad(it.p))?'<p class="warn">পৃষ্ঠার format ঠিক নয়। যেমন: 3-12,298-304</p>':''}${C?`<button class="btn" data-adm="iadd|${x}.${i}">＋ পড়া যোগ করো</button>`:''}${dt[i]=='f'&&its.length?'<p class="warn">এই দিন ছুটি, কিন্তু পড়া বসানো আছে।</p>':''}</div>`}).join('');
 const au=C?w.it.map((it,j)=>[it,j]).filter(([it])=>!(it.d>=0&&it.d<7)):[];
 const auto=C?`<div class="ped pea"><div class="ph"><b>দিন ঠিক করা নেই (অটো)</b><small>ইউজারের সেটিং অনুযায়ী নিজে দিনে বসবে</small></div>${au.map(([it,j])=>peItem(x,j,it)).join('')}${au.some(([it])=>bad(it.p))?'<p class="warn">পৃষ্ঠার format ঠিক নয়। যেমন: 3-12,298-304</p>':''}<button class="btn" data-adm="iadd|${x}.-1">＋ পড়া যোগ করো</button></div>`:'';
 return tools+meta+auto+days}
const weekCard=(w,x)=>`<details class="pw" data-pw="${x}" ${OPENW.has(x)?'open':''}><summary>${peSum(x)}</summary><div class="pwb">${OPENW.has(x)?weekEd(x):''}</div></details>`;
function planTab(){if(!PE)PE=peFrom(SYL||DEF_SYL);
 return`<div class="fld"><h3>সিলেবাস এডিটর</h3><p>সপ্তাহ খুলে প্রতিটা দিনে বিষয়, টপিক ও পৃষ্ঠা বসাও। দিনকে পড়ার দিন / এক্সাম / ছুটি করো, নতুন সপ্তাহ যোগ করো, সরাও বা ক্রম বদলাও। শেষে <b>Publish</b> চাপলে সবার routine বদলাবে।</p><p class="mu">দিন ১ = সপ্তাহের প্রথম দিন (ডিফল্টে শনিবার)। যে পড়ায় দিন ঠিক করা নেই, সেটা ইউজারের নিজের সেটিং অনুযায়ী বসে।</p>
 ${PERR.length?`<div class="warn">${PERR.slice(0,8).map(q).join('<br>')}</div>`:''}
 <div class="row"><button class="btn" data-adm="addC">＋ নতুন Cycle সপ্তাহ</button><button class="btn" data-adm="addR">＋ রিভিশন সপ্তাহ</button><button class="btn" data-adm="addM">＋ মডেল টেস্ট সপ্তাহ</button></div>
 <div class="row" style="margin-top:8px"><button class="btn pri" data-adm="ppub">Publish (${bn(PE.w.length)}টি সপ্তাহ)</button><button class="btn" data-adm="pdisc">বাতিল / আবার লোড</button>${PDIRTY?'<span class="mu" style="margin:0">● সেভ করা হয়নি</span>':''}</div></div><div class="pe">${PE.w.map(weekCard).join('')}</div>`}
const peRefresh=x=>{const d=document.querySelector(`details[data-pw="${x}"]`);if(!d)return;d.querySelector('.pwb').innerHTML=weekEd(x);d.querySelector('summary').innerHTML=peSum(x)};
const peSet=(pf,val,commit)=>{if(!PE)return;const a=pf.split('|'),x=+a[0],w=PE.w[x];if(!w)return;PDIRTY=true;
 if(a[1]=='lb'){w.lb=val.slice(0,60);if(!w.lb)delete w.lb;if(commit){const s=document.querySelector(`details[data-pw="${x}"] summary`);s&&(s.innerHTML=peSum(x))}return}
 if(a[1]=='dt'){const i=+a[2];w.dt=w.dt||Array(7).fill('');w.dt[i]=val;if(w.dt.every(v=>!v))delete w.dt;if(commit)peRefresh(x);return}
 const it=w.it&&w.it[+a[1]];if(!it)return;if(a[2]=='d')it.d=+val;else it[a[2]]=val;if(commit&&(a[2]=='d'||a[2]=='s'))peRefresh(x);else if(commit&&a[2]=='t'){const s=document.querySelector(`details[data-pw="${x}"] summary`);s&&(s.innerHTML=peSum(x))}};
const newC=at=>{const n=Math.max(0,...PE.w.filter(w=>w.k=='C').map(w=>w.n))+1;return{k:'C',n,it:BK.map(s=>({s,t:'',p:'',d:-1,id:rid()}))}};
const peOpen=i=>{OPENW=new Set(i==null?[]:[i]);PDIRTY=true;redraw()};
document.addEventListener('input',e=>{const f=e.target.dataset&&e.target.dataset.pf;if(f)peSet(f,e.target.value,false)});
document.addEventListener('change',e=>{const f=e.target.dataset&&e.target.dataset.pf;if(f)peSet(f,e.target.value,true)});
document.addEventListener('toggle',e=>{const d=e.target;if(!d.dataset||d.dataset.pw==null||!PE)return;const x=+d.dataset.pw;if(d.open){OPENW.add(x);if(!d.querySelector('.pwb').children.length)d.querySelector('.pwb').innerHTML=weekEd(x)}else OPENW.delete(x)},true);
addEventListener('beforeunload',e=>{if(PDIRTY){e.preventDefault();e.returnValue=''}});

const ACT={
 logout:out,reload:again,tab:k=>{TAB=k;if(k=='perm')PD=null;redraw()},
 view:id=>{if(!ROWS.some(r=>r.id==id)&&id!=ME.uid)return toast('এই ইউজারের board data নেই');PROF=id;PF='all';PFN=12;V='lb';render()},
 block:async id=>{if(!confirm('ইউজারকে block করবে?'))return;const b=db.batch();b.set(doc('blocked',id),{at:now()});b.delete(doc('board',id));await b.commit();again()},
 unblock:async id=>{await doc('blocked',id).delete();const p=(await doc('progress',id).get()).data();if(p)await doc('board',id).set({n:p.state.name||'User',done:p.state.done||{},log:p.state.log||{},at:now()});again()},
 mkadmin:async id=>{if(!confirm('এই ইউজারকে admin বানাবে?'))return;await doc('admins',id).set({at:now()});again()},
 unadmin:async id=>{await doc('admins',id).delete();again()},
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
 addC:()=>{PE.w.push(newC());peOpen(PE.w.length-1)},
 addR:()=>{PE.w.push({k:'R',id:'n'+rid()});peOpen(PE.w.length-1)},
 addM:()=>{PE.w.push({k:'M',id:'n'+rid()});peOpen(PE.w.length-1)},
 wnew:x=>{x=+x;PE.w.splice(x+1,0,newC());peOpen(x+1)},
 wcp:x=>{x=+x;const w=JSON.parse(JSON.stringify(PE.w[x]));w.n=newC().n;w.it.forEach(i=>i.id=rid());delete w.lb;PE.w.splice(x+1,0,w);peOpen(x+1)},
 wup:x=>{x=+x;if(x<1)return;[PE.w[x-1],PE.w[x]]=[PE.w[x],PE.w[x-1]];peOpen(x-1)},
 wdn:x=>{x=+x;if(x>=PE.w.length-1)return;[PE.w[x+1],PE.w[x]]=[PE.w[x],PE.w[x+1]];peOpen(x+1)},
 wrm:x=>{x=+x;const w=PE.w[x];if(PE.w.length<2)return toast(' অন্তত একটি সপ্তাহ রাখতে হবে');if(!confirm(peName(w)+' মুছবে? এই সপ্তাহের পড়া সবার routine থেকে সরে যাবে।'))return;PE.w.splice(x,1);peOpen(Math.min(x,PE.w.length-1))},
 iadd:a=>{const[x,d]=a.split('.').map(Number),w=PE.w[x];w.it.push({s:BK.find(s=>!w.it.some(i=>i.s==s))||'b',t:'',p:'',d,id:rid()});PDIRTY=true;peRefresh(x)},
 irm:a=>{const[x,j]=a.split('.').map(Number),it=PE.w[x].it[j];if(it&&(it.t||it.p||it.bk)&&!confirm('এই পড়াটা মুছবে?'))return;PE.w[x].it.splice(j,1);PDIRTY=true;peRefresh(x)},
 autol:x=>{x=+x;const w=PE.w[x],dt=w.dt||[],fr=i=>dt[i]=='f'||(!dt[i]&&i==6),st=[0,1,2,3,4,5,6].filter(i=>!fr(i)),xi=dt.indexOf('x'),ex=xi>=0?xi:st[st.length-1],wk=st.filter(i=>i!=ex),wd=wk.length?wk:st;if(!wd.length||!w.it.length)return;w.it.forEach((it,j)=>it.d=wd[Math.floor(j*wd.length/w.it.length)]);PDIRTY=true;peRefresh(x)},
 pdisc:()=>{if(PDIRTY&&!confirm('সব অসেভ পরিবর্তন বাদ যাবে। নিশ্চিত?'))return;PE=null;PDIRTY=false;PERR=[];OPENW=new Set();redraw()},
 ppub:async()=>{const o=JSON.parse(JSON.stringify(PE)),er=[],ns=new Set();let cyc=0,drop=0;
  o.w.forEach((w,x)=>{const nm='সপ্তাহ '+bn(x+1)+' ('+peName(w)+')';
   if(w.k=='C'){cyc++;if(ns.has(w.n))er.push(nm+': Cycle নম্বর দুইবার আছে');ns.add(w.n);const n0=w.it.length;w.it.forEach(i=>{i.bk=String(i.bk||'').trim().slice(0,100);if(!String(i.t||'').trim())i.t=i.bk});w.it=w.it.filter(i=>String(i.t||'').trim());drop+=n0-w.it.length;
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
(()=>{const s=document.createElement('style');s.textContent=`.pe .pw{border:1px solid var(--ln);border-radius:14px;background:var(--card);margin:8px 0;overflow:hidden}.pw>summary{padding:12px 14px;cursor:pointer;list-style:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.pw>summary::-webkit-details-marker{display:none}.pw>summary small{color:var(--mu);font-size:12px;background:var(--chip);padding:2px 8px;border-radius:99px}.pw[open]>summary{border-bottom:1px solid var(--ln)}.pwb{padding:6px 12px 14px}.pwt{margin:8px 0}.pwt .btn,.ped .btn{padding:6px 11px;font-size:13px}.pm{display:flex;gap:12px;align-items:end;flex-wrap:wrap;margin:6px 0 10px}.pm label{display:grid;gap:4px;font-size:13px;color:var(--mu);flex:1;min-width:200px}.ped{border-top:1px dashed var(--ln);padding:10px 0}.pea{background:var(--chip);border-radius:12px;padding:10px;border-top:0;margin-bottom:6px}.ph{display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap}.ph small{color:var(--mu)}.ph select{margin-left:auto;width:auto!important}.pit{display:grid;grid-template-columns:140px 1fr 1.4fr 140px 140px auto;gap:6px;margin:6px 0;border-left:4px solid var(--c,var(--br));padding-left:8px}.pe input,.pe select{padding:8px 10px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);min-width:0;width:100%}@media(max-width:760px){.pit{grid-template-columns:1fr 1fr}.pit input[data-pf$="|t"]{grid-column:1/-1}}`;document.head.appendChild(s)})();
document.addEventListener('click',e=>{const b=e.target.closest('[data-adm]');if(!b)return;const[a,id]=b.dataset.adm.split('|');Promise.resolve(ACT[a](id)).catch(x=>toast(' '+(x.code||x.message)))});
document.addEventListener('input',e=>{if(e.target.id=='afind'){FIND=e.target.value;$('#alist').innerHTML=userList()}});
document.addEventListener('change',async e=>{if(e.target.id!='sylfile'||!e.target.files[0])return;DRAFT=parseSyllabus(await e.target.files[0].text());e.target.blur();redraw()});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset&&t.dataset.perm){const[w,k]=t.dataset.perm.split('|');if(w=='d')PD[k]=t.value=='1';else{PU=PU||{};if(t.value==='')delete PU[k];else PU[k]=t.value=='1'}return}
 if(t.id=='pusr'){if(t.value)loadPerm(t.value);else{PUID='';PU=null;redraw()}return}
 if(t.id=='pdbulk'&&t.value){PERMS.forEach(([k])=>PD[k]=t.value=='1');redraw();return}
 if(t.id=='pubulk'&&t.value){PU=PU||{};PERMS.forEach(([k])=>{if(t.value=='x')delete PU[k];else PU[k]=t.value=='1'});redraw();return}
 if(t.id=='cfgfile'&&t.files[0]){try{const o=JSON.parse(await t.files[0].text());if(!o.app||typeof o.app!='object')throw 0;if(!confirm('ব্যাকআপ থেকে সেটিংস ফিরিয়ে আনবে?'))return;const b=db.batch();b.set(doc('config','app'),o.app);Object.entries(o.perms||{}).forEach(([id,v])=>b.set(doc('perms',id),v));await b.commit();Object.assign(CFG,o.app);toast(' ফিরিয়ে আনা হয়েছে');redraw()}catch(x){toast(' ফাইলটা ঠিক নেই')}}});
window._syl=parseSyllabus;
})();
