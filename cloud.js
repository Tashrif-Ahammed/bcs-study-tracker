'use strict';
(()=>{
const gate=h=>{let g=$('#gate');if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g)}g.innerHTML=`<div class="box">${h}</div>`},ungate=()=>{const g=$('#gate');g&&g.remove()};
const q=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
if(!window.FB||!window.firebase){gate('<h2>Firebase লোড হয়নি</h2><p>ইন্টারনেট চেক করে reload দাও। প্রথমবার হলে setup BAT ফাইলটা চালাও।</p>');return}
firebase.initializeApp(window.FB);
const auth=firebase.auth(),db=firebase.firestore(),now=()=>Date.now(),doc=(c,id)=>db.collection(c).doc(id);
db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
let ME=null,OWNER=false,ADMIN=false,READY=false,CFG={notice:'',signups:true,start:'2026-06-12'},timer=0,dirty=false,SENT=0,SEEN=0,ROWS=[],SYL=null,unsub=[];
const defaults=()=>({id:ME.uid,log:{},name:(ME.displayName||'').slice(0,40),start:CFG.start,weekend:[5],off:{},done:{},theme:S.theme||'',sc:S.sc||false,dm:{}});
const applyState=st=>{Object.assign(S,defaults(),st||{},{id:ME.uid});build();document.documentElement.dataset.theme=S.theme;scx()};
const typing=()=>/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName);
const refresh=()=>{if(READY&&!typing()&&V!='admin')redraw()};

/* ---- লেখা: progress (private) + board (leaderboard) ---- */
function flush(){clearTimeout(timer);if(!dirty||!ME||!READY)return Promise.resolve();dirty=false;
 const st=JSON.parse(JSON.stringify(S)),b=db.batch();SENT=now();
 b.set(doc('progress',ME.uid),{state:st,summary:summary(),at:SENT});
 b.set(doc('board',ME.uid),{n:(st.name||ME.displayName||'User').slice(0,40),done:st.done,log:st.log,at:now()});
 return b.commit().catch(e=>{console.error(e);toast('⚠️ সেভ হয়নি: '+e.code)})}
window.onProgressChange=()=>{if(!READY)return;dirty=true;clearTimeout(timer);timer=setTimeout(flush,1200)};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

/* অন্য ইউজারের data সবসময় পরিষ্কার করে নেওয়া হয় */
const clean=(id,d)=>{const done={},log={};for(const[k,v]of Object.entries(d.done||{}))if(Array.isArray(v))done[k]=v.map(Number).filter(Number.isFinite).slice(0,2000);
 for(const[k,v]of Object.entries(d.log||{}))if(/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(+v))log[k]=+v;
 return{id,n:String(d.n||'User').slice(0,40),done,log}};

/* ---- সিলেবাস ---- */
function useSyllabus(d){SYL=d;try{d?setSyllabus(d.text,d.seq):setSyllabus(DEF_SYL.text,DEF_SYL.seq)}catch(e){setSyllabus(DEF_SYL.text,DEF_SYL.seq)}}

/* ---- লগইন ---- */
const inApp=/FBAN|FBAV|Instagram|; wv\)/.test(navigator.userAgent);
function loginScreen(msg){gate(`<h1>📚 BCS ট্র্যাকার</h1><p class="mu">তোমার পড়ার অগ্রগতি সেভ রাখতে Google দিয়ে লগ ইন করো।</p>${inApp?'<p>⚠️ অ্যাপের ভেতরের browser-এ Google login চলে না। Chrome-এ খোলো।</p>':''}${msg?`<p>⚠️ ${q(msg)}</p>`:''}<button class="btn" id="glogin">Google দিয়ে লগ ইন</button>`);
 $('#glogin').onclick=()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});auth.signInWithPopup(p).catch(e=>loginScreen(e.code=='auth/unauthorized-domain'?'এই domain টা Firebase-এ authorized না। setup আবার চালাও।':e.message))}}
const out=()=>flush().then(()=>auth.signOut()).then(()=>db.terminate()).then(()=>db.clearPersistence()).catch(()=>{}).then(()=>location.reload());
const stop=(h)=>{READY=false;dirty=false;unsub.forEach(f=>f());unsub=[];gate(h+'<button class="btn" id="gout">লগ আউট</button>');$('#gout').onclick=()=>auth.signOut().then(()=>location.reload())};

auth.onAuthStateChanged(u=>{if(!u){ME=null;return loginScreen()}ME=u;start().catch(e=>{console.error(e);stop(e.code=='permission-denied'?'<h2>প্রবেশ করা যাচ্ছে না</h2><p>নতুন রেজিস্ট্রেশন বন্ধ অথবা তোমার অনুমতি নেই। অ্যাডমিনকে জানাও।</p>':`<h2>লোড হয়নি</h2><p>${q(e.message)}</p><p>ইন্টারনেট চেক করে reload দাও।</p>`)})});

async function start(){
 gate('<p>তোমার data আনা হচ্ছে…</p>');
 const bl=await doc('blocked',ME.uid).get();if(bl.exists)return stop('<h2>🚫 অ্যাকাউন্ট ব্লক করা হয়েছে</h2><p>অ্যাডমিনের সাথে যোগাযোগ করো।</p>');
 const ur=doc('users',ME.uid),prof={name:(ME.displayName||'').slice(0,60),email:ME.email||'',photo:ME.photoURL||'',lastSeen:now()};
 const us=await ur.get();if(us.exists)await ur.update(prof);else await ur.set({...prof,createdAt:now()});
 OWNER=await doc('config','owner').get().then(()=>true,()=>false);
 ADMIN=OWNER||(await doc('admins',ME.uid).get()).exists;
 const[app,syl]=await Promise.all([doc('config','app').get(),doc('config','syllabus').get()]);
 Object.assign(CFG,app.data()||{});useSyllabus(syl.data());
 await new Promise((ok,no)=>{let first=true;unsub.push(doc('progress',ME.uid).onSnapshot({includeMetadataChanges:true},s=>{
   if(s.metadata.hasPendingWrites)return;
   if(!s.exists){if(s.metadata.fromCache)return;applyState();READY=true;dirty=true;flush()}
   else{const d=s.data();if(first){if(s.metadata.fromCache&&navigator.onLine)return}else if(s.metadata.fromCache||dirty||d.at==SENT||d.at==SEEN)return;SEEN=d.at;applyState(d.state)}
   if(first){first=false;ok()}else refresh()},no))});
 READY=true;
 unsub.push(db.collection('board').onSnapshot(s=>{ROWS=s.docs.map(d=>clean(d.id,d.data()));BOARD={rows:ROWS};if(V=='dash'||V=='lb')refresh()},()=>{}));
 unsub.push(doc('blocked',ME.uid).onSnapshot(s=>{if(s.exists)stop('<h2>🚫 অ্যাকাউন্ট ব্লক করা হয়েছে</h2>')},()=>{}));
 unsub.push(ur.onSnapshot(s=>{if(!s.exists&&!s.metadata.fromCache)out()},()=>{}));
 unsub.push(doc('config','app').onSnapshot(s=>{Object.assign(CFG,s.data()||{});refresh()},()=>{}));
 unsub.push(doc('config','syllabus').onSnapshot(s=>{if(s.metadata.fromCache)return;const d=s.data();if((d&&d.at)!=(SYL&&SYL.at)){useSyllabus(d);build();SEL=null;refresh()}},()=>{}));
 $('#navadm').hidden=!ADMIN;ungate();build();render()}

window.topBar=()=>CFG.notice&&V!='admin'?`<div class="notice">📢 ${q(CFG.notice)}</div>`:'';
window.accountCard=()=>`<div class="fld acc"><div class="row"><img src="${q(ME&&ME.photoURL)}" alt="" referrerpolicy="no-referrer"><div><b>${q(ME&&ME.displayName)}</b><br><small class="mu">${q(ME&&ME.email)}${ADMIN?' · অ্যাডমিন':''}</small></div><button class="btn" data-adm="logout" style="margin-left:auto">লগ আউট</button></div></div>`;

/* ================= অ্যাডমিন ================= */
let TAB='users',DATA=null,FIND='',DRAFT=null,HIST=[];
async function load(){const[u,a,b,h]=await Promise.all(['users','admins','blocked','history'].map(c=>db.collection(c).get()));
 DATA={users:u.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>(y.lastSeen||0)-(x.lastSeen||0)),admins:new Set(a.docs.map(d=>d.id)),blocked:new Set(b.docs.map(d=>d.id))};
 HIST=h.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>y.at-x.at).slice(0,10)}
const again=()=>load().then(()=>{if(V=='admin')redraw()}).catch(e=>toast('⚠️ '+e.message));
const day=t=>t?new Date(t).toLocaleString('bn-BD',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';
const pagesOf=id=>{const r=ROWS.find(x=>x.id==id);return r?Object.values(r.done).reduce((a,v)=>a+v.filter(Boolean).length,0):0};
function userList(){const f=FIND.toLowerCase(),L=DATA.users.filter(u=>(u.name+' '+u.email).toLowerCase().includes(f));
 return L.map(u=>{const bl=DATA.blocked.has(u.id),ad=DATA.admins.has(u.id),me=u.id==ME.uid,locked=me||(ad&&!OWNER),b=(a,l)=>`<button class="btn" data-adm="${a}|${q(u.id)}">${l}</button>`;
  return`<div class="au"><img src="${q(u.photo)}" alt="" referrerpolicy="no-referrer"><div class="nm"><b>${q(u.name||'—')}</b> ${ad?'<span class="pill ok">admin</span>':''}${bl?'<span class="pill no">blocked</span>':''}<br><small class="mu">${q(u.email)}<br>শেষ এসেছে ${day(u.lastSeen)} · ${bn(pagesOf(u.id))} পৃষ্ঠা</small></div><div class="row">${b('view','বিস্তারিত')}${locked?'':(ad?'':b(bl?'unblock':'block',bl?'Unblock':'Block'))+(OWNER&&!bl?b(ad?'unadmin':'mkadmin',ad?'Admin সরাও':'Admin বানাও'):'')+(ad?'':b('reset','Progress reset')+b('del','Delete'))}</div></div>`}).join('')||'<div class="empty">কোনো ইউজার নেই</div>'}
const lessons=t=>t.trim().split('\n').length;
function sylTab(){const d=DRAFT;return`<div class="fld"><h3>বর্তমান সিলেবাস</h3><p>${SYL?'আপডেট: '+day(SYL.at)+' · '+q(SYL.by):'বিল্ট-ইন সিলেবাস'} · ${bn(Object.keys(L).length)}টি Cycle</p><div class="row"><button class="btn" data-adm="dl">CSV ডাউনলোড</button></div></div>
 <div class="fld"><h3>নতুন সিলেবাস আপলোড</h3><p>ওপরের CSV ডাউনলোড করে Excel-এ এডিট করো, তারপর "CSV UTF-8" হিসেবে সেভ করে এখানে দাও। পৃষ্ঠা [3-12,298-304] এভাবে bracket-এর ভেতরে রাখো।</p><input type="file" id="sylfile" accept=".csv,.txt">
 ${d?(d.errors.length?`<p>⚠️ ${d.errors.slice(0,8).map(q).join('<br>⚠️ ')}</p>`:`<p>✅ ${bn(lessons(d.text))}টি Cycle পাওয়া গেছে।</p><p>সপ্তাহের ক্রম (R = রিভিশন, M = মডেল টেস্ট)</p><textarea id="sylseq" rows="3">${q(d.seq)}</textarea><pre>${q(d.text.split('\n').slice(0,3).join('\n'))}</pre><button class="btn" data-adm="publish">সবার জন্য Publish করো</button>`):''}</div>
 <div class="fld"><h3>আগের ভার্সন</h3>${HIST.map(h=>`<div class="au"><div class="nm">${day(h.at)} · ${bn(lessons(h.text))} Cycle</div><button class="btn" data-adm="restore|${q(h.id)}">ফিরিয়ে আনো</button></div>`).join('')||'<p>এখনো কিছু নেই</p>'}</div>`}
window.adminView=()=>{if(!ADMIN)return'';if(!DATA){again();return'<div class="empty">লোড হচ্ছে…</div>'}
 const tab=(k,l)=>`<button class="btn" data-adm="tab|${k}" style="${TAB==k?'border-color:var(--ac);color:var(--ac)':''}">${l}</button>`;
 return`<div class="adm"><h1>🛡️ অ্যাডমিন</h1><div class="row" style="margin-bottom:12px">${tab('users','ইউজার')}${tab('syl','সিলেবাস')}${tab('set','সেটিংস')}<button class="btn" data-adm="reload">↻</button></div>${
 TAB=='users'?`<div class="fld"><p>মোট ${bn(DATA.users.length)} · আজ সক্রিয় ${bn(DATA.users.filter(u=>now()-u.lastSeen<864e5).length)} · ব্লক ${bn(DATA.blocked.size)}</p><input type="search" id="afind" placeholder="নাম বা email খোঁজো" value="${q(FIND)}"><div id="alist">${userList()}</div><div class="row"><button class="btn" data-adm="csvusers">ইউজার লিস্ট CSV</button></div></div>`
 :TAB=='syl'?sylTab()
 :`<div class="fld"><h3>📢 নোটিশ</h3><textarea id="anotice" rows="3">${q(CFG.notice)}</textarea><h3>নতুন ইউজারের শুরুর তারিখ</h3><input type="date" id="astart" value="${q(CFG.start)}"><p style="margin-top:12px"><label><input type="checkbox" id="asign"${CFG.signups!==false?' checked':''}> নতুন রেজিস্ট্রেশন চালু</label></p><button class="btn" data-adm="savecfg">সেভ করো</button></div>`}</div>`};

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
async function publish(text,seq){const by=ME.email,cur=SYL||DEF_SYL,b=db.batch(),at=now();
 b.set(db.collection('history').doc(),{text:cur.text,seq:cur.seq,at,by});b.set(doc('config','syllabus'),{text,seq,at,by});await b.commit();
 useSyllabus({text,seq,at,by});build();SEL=null;DRAFT=null;toast('✅ সিলেবাস publish হয়েছে');await again()}

const ACT={
 logout:out,reload:again,tab:k=>{TAB=k;redraw()},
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
  if(bad.length||miss.length)return toast('⚠️ ক্রম ঠিক করো — '+(bad.length?'অচেনা: '+bad.join(','):'বাদ পড়েছে: '+miss.join(',')));
  if(confirm('সব ইউজারের routine বদলে যাবে। Publish করবে?'))await publish(DRAFT.text,seq.join(' '))},
 restore:async id=>{const h=HIST.find(x=>x.id==id);if(h&&confirm('এই ভার্সন ফিরিয়ে আনবে?'))await publish(h.text,h.seq)},
 savecfg:async()=>{const c={notice:$('#anotice').value.trim().slice(0,500),start:$('#astart').value||CFG.start,signups:$('#asign').checked};await doc('config','app').set(c);Object.assign(CFG,c);toast('✅ সেভ হয়েছে')}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-adm]');if(!b)return;const[a,id]=b.dataset.adm.split('|');Promise.resolve(ACT[a](id)).catch(x=>toast('⚠️ '+(x.code||x.message)))});
document.addEventListener('input',e=>{if(e.target.id=='afind'){FIND=e.target.value;$('#alist').innerHTML=userList()}});
document.addEventListener('change',async e=>{if(e.target.id!='sylfile'||!e.target.files[0])return;DRAFT=parseSyllabus(await e.target.files[0].text());e.target.blur();redraw()});
window._syl=parseSyllabus;
})();
