
/* After hosting, put the page's https address here so every visitor gets working QR codes. */
const PUBLIC_URL='';
let custodyQR=null;
const usable=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol)&&!/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(x.hostname)?x.href.split('#')[0]:''}catch(e){return ''}};
let typed='';try{typed=localStorage.getItem('sl_public')||''}catch(e){}
const siteURL=()=>usable(PUBLIC_URL)||usable(location.href)||usable(typed);
const qrSVG=t=>{const q=qrcode(0,'M');q.addData(t);q.make();return q.createSvgTag({scalable:true,margin:4})};
function drawCustodyQR(){if(!custodyQR)return;const u=siteURL(),box=document.querySelector('#qr'),p=custodyQR[1].split('.');
 box.innerHTML=qrSVG(u?u+'#v='+custodyQR[1]:'Sankshya Ledger record\nFile SHA-256: '+p[0]+'\nChain head: '+p[1]+'\nBlocks: '+p[2]+'\nStatus: '+p[3]);
 document.querySelector('#qrnote').textContent=u?'Scan to open this page on a phone with the file digest, chain head and status. It is a record to compare, not a signature.':'This page has no public web address yet, so the QR holds plain text only. Host it, or enter its address in the companion card at the bottom.'}
function drawSiteQR(){const u=siteURL(),$q=s=>document.querySelector(s);$q('#cqr').innerHTML=u?qrSVG(u):'';$q('#curl').textContent=u;
 $q('#cmsg').textContent=u?'Scan to open on your phone.':'A phone cannot open a file stored on this computer. Host this folder online, then paste its https address here.';
 $q('#purlbox').hidden=!!(usable(PUBLIC_URL)||usable(location.href))}

;

'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const enc=t=>new TextEncoder().encode(t),hx=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hx(await crypto.subtle.digest('SHA-256',b));
const mem={},get=k=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):mem[k]}catch(e){return mem[k]}},set=(k,v)=>{mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const save=(name,text)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const go=id=>document.getElementById(id).scrollIntoView();
let killed=false,me=null,ex=null,exBytes=null;
$('#selftest').textContent=window.crypto&&crypto.subtle?'Web Crypto available · processing stays on this device':'Web Crypto unavailable: open this page over https or localhost';

/* ---------- login ---------- */
const ID={'Lawyer':['Bar Council enrolment no., e.g. P/1234/2020',/^[A-Z]{1,5}\/\d{1,6}[A-Z]?\/(19|20)\d\d$/i],'Student Fellow':['Student enrolment ID (6 to 20 characters)',/^(?=.*\d)[A-Z0-9\/-]{6,20}$/i]};
const kdf=async(p,s)=>{const k=await crypto.subtle.importKey('raw',enc(p),'PBKDF2',false,['deriveBits']);return [...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc(s),iterations:100000},k,256))].join('.')};
let up=false;
const idf=()=>{const x=ID[$('#ar').value],on=up&&!!x,i=$('#aid');i.hidden=!on;i.required=on;i.placeholder=on?x[0]:''};
const mode=v=>{up=v;$('#at').textContent=v?'Sign up':'Log in';$('#sw').textContent=v?'I have an account':'Create account';$('#an').hidden=$('#ar').hidden=!v;$('#an').required=v;idf();$('#am').textContent=''};
const who=u=>{me=u||null;$('#acct').textContent=me?'Log out ('+me.role+')':'Log in';$('#who').readOnly=!!me;$('#who').value=me?me.name+' ('+me.role+(me.idEnd?', ID ending '+me.idEnd+', unverified':'')+')':''};
$('#ar').onchange=idf;$('#sw').onclick=()=>mode(!up);$('#gu').onclick=()=>$('#auth').close();
$('#acct').onclick=()=>{if(me){set('sl_now',null);who(null)}else{mode(false);$('#auth').showModal()}};
$('#af').onsubmit=async e=>{e.preventDefault();if(!crypto.subtle)return $('#am').textContent='Open this page over https or localhost to log in.';const m=$('#ae').value.trim().toLowerCase(),p=$('#ap').value,users=get('sl_users')||{},say=t=>$('#am').textContent=t;
 if(up){if(users[m])return say('This email already has an account. Log in.');const x=ID[$('#ar').value],no=$('#aid').value.trim();if(x&&!x[1].test(no))return say('Check the ID format: '+x[0]);if(!$('#an').value.trim())return say('Enter your name.');users[m]={name:$('#an').value.trim(),role:$('#ar').value,idEnd:x?no.slice(-4):'',hash:await kdf(p,m)};set('sl_users',users)}
 else if(!users[m]||users[m].hash!==await kdf(p,m))return say('Email or password does not match. New here? Create an account.');
 if(ID[users[m].role]&&!users[m].idEnd)return say('This old account has no ID. Sign up again with another email.');
 set('sl_now',m);who(users[m]);$('#af').reset();$('#auth').close()};
{const n=get('sl_now'),u=n&&(get('sl_users')||{})[n];if(u&&!(ID[u.role]&&!u.idEnd))who(u)}

/* ---------- ledger ---------- */
let L=[],backup=null,queue=Promise.resolve();
const ZERO='0'.repeat(64),digest=b=>sha(enc(JSON.stringify([b.prevHash,b.timestamp,b.actor,b.event,b.evidence])));
const msg=(t,c)=>{$('#msg').textContent=t;$('#msg').className=c||''};
async function broken(){let p=ZERO;for(let i=0;i<L.length;i++){const b=L[i];if(b.prevHash!==p||await digest(b)!==b.blockHash)return i;p=b.blockHash}return -1}
async function render(){const bad=await broken(),head=L.length?L[L.length-1].blockHash:'none';
 $('#log').replaceChildren(...L.map((b,i)=>{const li=el('li',undefined,bad>=0&&i>=bad?'bad':'');li.append(el('b','Block '+(i+1)+(i===bad?' · hash does not match':bad>=0&&i>bad?' · follows a broken block':' · valid')),el('div',b.timestamp+' · '+b.actor),el('div',b.event),el('div','prev '+b.prevHash.slice(0,16)+'… → block '+b.blockHash.slice(0,16)+'…'));return li}));
 $('#head').textContent=head;const s=$('#state');s.textContent=!L.length?'Ledger is empty.':bad<0?'✔ Chain valid: '+L.length+' blocks verified':'✖ Chain broken at block '+(bad+1);s.className=bad<0?'Green':'Red';
 const data=JSON.stringify({app:'Sankshya Ledger (student prototype)',sha256:ex?ex.hash:null,head,blocks:L.length,status:bad<0?'valid':'broken'});$('#url').textContent=data;
 custodyQR=[data,[ex?ex.hash:'none',head,L.length,bad<0?'valid':'broken'].join('.')];drawCustodyQR();return bad}
const append=(actor,action,reason)=>queue=queue.then(async()=>{const b={prevHash:L.length?L[L.length-1].blockHash:ZERO,timestamp:new Date().toISOString(),actor,event:action+': '+reason,evidence:ex?ex.hash:null};b.blockHash=await digest(b);L.push(b);if(backup)backup.push({...b});await render()});
const actorName=()=>me?me.name+' ('+me.role+')':'Guest (unverified)';
$('#sign').onclick=async()=>{const a=$('#dec').value,r=$('#reason').value.trim(),w=$('#who').value.trim()||actorName();
 const no=backup?'Turn tamper simulation off first.':me&&me.role==='Citizen'&&a!=='Received'?'A citizen account can only record Received.':a==='Accept'&&(!me||me.role!=='Lawyer')?'Only a logged-in lawyer account can Accept.':!r?'Enter a reason.':'';
 if(no)return msg(no,'Amber');$('#reason').value='';await append(w,a,r);msg('Entry added.','Green')};
$('#check').onclick=async()=>{await queue;const bad=await render();msg(!L.length?'Load evidence first.':bad<0?'Verified: every block matches its hash and its predecessor.':'Verification failed at block '+(bad+1)+'. Freeze the record and escalate.',bad<0?'Green':'Red')};
$('#attack').onclick=async()=>{const t=$('#attack');if(t.dataset.busy)return;t.dataset.busy=1;try{await queue;
 if(backup){L=backup;backup=null;t.setAttribute('aria-pressed','false');t.textContent='Simulate tamper';await render();msg('Original ledger restored.','Green');return}
 while(L.length<3)await append('SYSTEM (demo)','Received','sample custody event '+(L.length+1));
 backup=L.map(x=>({...x}));const i=L.length-2;L[i]={...L[i],event:L[i].event+' (edited later)'};t.setAttribute('aria-pressed','true');t.textContent='Undo tamper';await render();msg('Block '+(i+1)+' was edited without updating its hash.','Amber')}finally{delete t.dataset.busy}};
$('#exp').onclick=()=>save('ledger.json',JSON.stringify({altered_for_demo:!!backup,head:L.length?L[L.length-1].blockHash:null,blocks:L},null,2));
render();

/* ---------- triage engine ---------- */
const MAX=50*1024*1024;
const starts=(u,a)=>a.every((v,i)=>u[i]===v);
const sniff=u=>starts(u,[255,216,255])?'jpg':starts(u,[37,80,68,70,45])?'pdf':starts(u,[137,80,78,71,13,10,26,10])?'png':starts(u,[80,75,3,4])?'zip':starts(u,[31,139])?'gz':starts(u,[77,90])||starts(u,[127,69,76,70])?'executable':'other';
function rules(name,u){const type=sniff(u),ext=(name.includes('.')?name.split('.').pop():'').toLowerCase().replace('jpeg','jpg'),bad=[];
 if(!u.length)bad.push('R-EMPTY: the file is empty.');
 if(type==='zip'||type==='gz')bad.push('R-ARCHIVE: archive or zip-based container; not accepted at intake and never unpacked.');
 if(type==='executable')bad.push('R-EXEC: executable content; not accepted.');
 if(['jpg','pdf','png'].includes(ext)&&ext!==type)bad.push('R-TYPE: extension .'+ext+' does not match the file content ('+type+').');
 if(bad.length)return{type,band:'Red',why:bad.join(' ')};
 const why=[];
 if(type==='jpg'&&!new TextDecoder('latin1').decode(u.subarray(0,131072)).includes('Exif\0\0'))why.push('R-META: no camera metadata found. It may be a forwarded or re-saved copy; ask for the original.');
 if(/screenshot|whatsapp/i.test(name))why.push('R-SOURCE: the name suggests a screenshot or forwarded copy; keep the source device.');
 return why.length?{type,band:'Amber',why:why.join(' ')}:{type,band:'Green',why:'No defect found in the checks run. This does not show the content is true.'}}
let run=0;
async function analyze(file){const id=++run,box=$('#res');
 if(file.size>MAX){ex=exBytes=null;box.replaceChildren(el('p','R-SIZE: file exceeds the 50 MB demo limit and was not read.','Red'));dashboard();return}
 const u=new Uint8Array(await file.arrayBuffer()),hash=await sha(u);if(id!==run)return;
 exBytes=u;ex={name:file.name,size:u.length,modified:new Date(file.lastModified).toISOString(),hash,...rules(file.name,u)};
 $('#match').textContent='';showResult();dashboard();$('#ev').textContent=ex.name+' | '+ex.size+' bytes | SHA-256 '+hash;await append(actorName(),'Ingested',ex.name)}
function showResult(){if(!ex)return;const p=el('p');
 p.append(el('span',killed?'MANUAL HUMAN-ONLY MODE':ex.band,'badge '+(killed?'Manual':ex.band)),' ',el('span',killed?'Automated flag locked. A person must assess this file.':ex.why));
 $('#res').replaceChildren(p,el('p',ex.name+' | '+ex.size+' bytes | detected: '+ex.type+' | modified '+ex.modified,'hash'),el('p','SHA-256 '+ex.hash,'hash'))}
$('#pick').onchange=e=>{const f=e.target.files[0];if(f)analyze(f)};$('#quick').onclick=()=>sample('pdf');
$('#file').onchange=e=>{const f=e.target.files[0];if(f)analyze(f)};
const sample=async kind=>{
 if(kind==='pdf')return analyze(new File(['%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'],'sample_agreement.pdf'));
 if(kind==='zip')return analyze(new File([new Uint8Array([80,75,3,4,20,0,0,0,8,0,0,0,0,0])],'sample_evidence.pdf'));
 const c=el('canvas');c.width=320;c.height=180;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,320,180);g.fillStyle='#111';g.font='18px sans-serif';g.fillText('SAMPLE chat screenshot',40,60);g.fillText('[ILLUSTRATIVE]',80,100);
 const type=kind==='shot'?'image/jpeg':'image/png',blob=await new Promise(r=>c.toBlob(r,type,.85));
 return analyze(new File([blob],kind==='shot'?'Screenshot_sample_forwarded.jpg':'sample_statement.pdf'))};
$$('[data-sample]').forEach(b=>b.onclick=()=>sample(b.dataset.sample));
$$('[data-sim]').forEach(b=>b.onclick=async()=>{const k=b.dataset.sim;if(k==='chain'){go('custody');if(!backup)$('#attack').click();return}await sample(k);go('triage')});
const compare=async u=>{if(!ex)return $('#match').textContent='Load or choose the exhibit first.';const h=await sha(u),ok=h===ex.hash;$('#match').textContent=ok?'MATCH: the bytes are identical.':'MISMATCH: this copy differs from the exhibit. '+h.slice(0,16)+'…';$('#match').className=ok?'Green':'Red'};
$('#copy').onchange=async e=>{const f=e.target.files[0];if(f){if(f.size>MAX)return $('#match').textContent='Copy exceeds the 50 MB demo limit.';compare(await f.arrayBuffer())}};
$('#c-same').onclick=()=>compare(exBytes&&exBytes.slice());
$('#c-alt').onclick=()=>{if(!exBytes||!exBytes.length)return compare(new Uint8Array(1));const c=exBytes.slice();c[c.length>>1]^=1;compare(c)};

/* ---------- checklist, worksheet, dashboard ---------- */
const C=['Original device or source file is preserved','Device was in regular use for this activity','Information was fed in during ordinary use','Device was working properly, or faults did not affect the record','Record and how it was produced are identified','Device particulars are noted','Hash value and algorithm are recorded','Person in charge is ready to sign Part A','Expert is identified for Part B'];
C.forEach(c=>{const l=el('label'),i=el('input');i.type='checkbox';l.style.display='block';l.append(i,' '+c);$('#list').append(l)});
const ticks=()=>$$('#list input');
function score(){const n=ticks().filter(x=>x.checked).length;$('#score').textContent=killed?'MANUAL HUMAN-ONLY MODE: cross-check locked; '+n+' items ticked by a person.':n+' of '+C.length+' items ready.';$('#v-arc').setAttribute('stroke-dasharray',n/C.length*100+' 100');$('#v-pct').textContent=n+' / '+C.length}
$('#list').onchange=score;score();
$('#dl').onclick=()=>save('sankshya_worksheet.txt',['SANKSHYA LEDGER: PREPARATION WORKSHEET','DRAFT. NOT A SECTION 63(4) CERTIFICATE. NO FINDING ON ADMISSIBILITY.','',
 ex?'File: '+ex.name+'\nSize: '+ex.size+' bytes\nDetected type: '+ex.type+'\nSHA-256: '+ex.hash+'\nFlag: '+(killed?'MANUAL HUMAN-ONLY MODE':ex.band+' - '+ex.why):'No file checked','',
 ...ticks().map((x,i)=>(x.checked?'[x] ':'[ ] ')+C[i]),'','DRAFT PART A (to be verified and signed by the person in charge)','Name: ________  Device particulars: ________','Signature and date: ________','',
 'DRAFT PART B (to be independently examined and signed by the expert)','Name and expertise: ________  Hash confirmed by expert: ________','Signature and date: ________'].join('\n'));
function dashboard(){const u=exBytes;if(!u){$('#v-hist').innerHTML='';$('#v-meta').textContent='No file loaded.';check();return}
 const c=new Array(256).fill(0);for(const b of u)c[b]++;const max=c.reduce((a,b)=>Math.max(a,b),1),ent=u.length?c.reduce((s,n)=>n?s-n/u.length*Math.log2(n/u.length):s,0):0;
 $('#v-hist').innerHTML=c.map((n,i)=>'<rect x="'+i+'" width=".85" y="'+(100-n/max*100)+'" height="'+n/max*100+'" fill="'+(i%2?'#38BDF8':'#C8A45D')+'"><title>byte '+i+': '+n+'</title></rect>').join('');
 $('#v-meta').textContent=ex.name+' | '+u.length+' bytes | entropy '+ent.toFixed(3)+' bits per byte';check()}
function check(){const v=$('#v-exp').value.trim().toLowerCase();$('#v-res').textContent=!v?'':!ex?'Load a file first.':v===ex.hash?'MATCH: the hash is identical.':'MISMATCH: the hash differs.';$('#v-res').className=ex&&v===ex.hash?'Green':'Amber'}
$('#v-exp').oninput=check;

/* ---------- mesh and kill-switch ---------- */
const N=[['Intake','Uploaded copy','Hash and file facts','Alter the original'],['Provenance','Hash and hand-overs','New chain entries','Rewrite old entries'],['Redaction','Text for sharing','Masked draft','Release unchecked'],['Statutory cross-check','Facts and approved checklist','Present / missing list','State admissibility']];
const mesh=()=>$('#nodes').replaceChildren(...N.map(([n,r,w,x])=>{const d=el('div',undefined,'tile');d.append(el('b',n),el('p','Reads: '+r,'small'),el('p','Writes: '+w,'small'),el('p','Never: '+x,'small'),el('span',killed?'MANUAL HUMAN-ONLY MODE':'ACTIVE · RULE BASED','badge '+(killed?'Manual':'Green')));return d}));
mesh();
$('#kill').onclick=async()=>{killed=!killed;document.body.classList.toggle('killed',killed);$('#kill').setAttribute('aria-pressed',killed);$('#kill').textContent='Manual kill-switch: '+(killed?'ON':'OFF');mesh();score();showResult();mask();
 await append(me?me.name+' ('+me.role+')':'Guest (unauthenticated)','Override',killed?'Kill-switch ON: manual human-only mode':'Kill-switch OFF: rule engines resumed')};

/* ---------- redaction ---------- */
function mask(){let t=$('#raw').value,n=0;const sub=(re,tag)=>t=t.replace(re,()=>(n++,tag));
 if(killed){$('#pii').textContent='Automated masking locked. A person must redact manually.';$('#piin').textContent='';return}
 if($('#red').checked){sub(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g,'[EMAIL]');sub(/\b[A-Z]{5}\d{4}[A-Z]\b/gi,'[PAN]');sub(/(\+91[ -]?|\b0)?\b[6-9]\d{4}[ -]?\d{5}\b/g,'[PHONE]');sub(/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g,'[ID]')}
 $('#pii').textContent=t;$('#piin').textContent=$('#red').checked?n+' pattern match(es) masked.':'Masking is off: do not share this view.'}
$('#red').onchange=mask;$('#raw').oninput=mask;mask();

/* ---------- signing ---------- */
const A={name:'ECDSA',hash:'SHA-256'};let keyP;
const keys=()=>keyP=keyP||crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
let nsig;
$('#sg').onclick=async()=>{nsig=await crypto.subtle.sign(A,(await keys()).privateKey,enc($('#note').value));$('#nm').textContent='Signed. Check code: '+(await sha(nsig)).slice(0,12);$('#nm').className='mono'};
$('#vf').onclick=async()=>{if(!nsig)return $('#nm').textContent='Sign the notice first.';const ok=await crypto.subtle.verify(A,(await keys()).publicKey,nsig,enc($('#note').value));$('#nm').textContent=ok?'Verified: the text is unchanged.':'FAILED: the text was changed after signing.';$('#nm').className='mono '+(ok?'Green':'Red')};

/* ---------- rail ---------- */
const SRC='Summary [ILLUSTRATIVE] of Periyammal v. V. Rajamani, 2025 INSC 329: execution petitions should be decided within 6 months.';
const CARD={en:'Court order won but not yet carried out? The Supreme Court says execution petitions should be decided within 6 months.',pa:'ਅਦਾਲਤੀ ਹੁਕਮ ਜਿੱਤਿਆ ਪਰ ਲਾਗੂ ਨਹੀਂ ਹੋਇਆ? ਸੁਪਰੀਮ ਕੋਰਟ ਅਨੁਸਾਰ ਅਮਲ ਦੀ ਅਰਜ਼ੀ ਦਾ ਫ਼ੈਸਲਾ 6 ਮਹੀਨਿਆਂ ਵਿੱਚ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।',mr:'न्यायालयाचा आदेश मिळाला पण अंमलबजावणी झाली नाही? सर्वोच्च न्यायालयानुसार अंमलबजावणी अर्जावर 6 महिन्यांत निर्णय व्हावा.',hi:'अदालत का आदेश मिला पर लागू नहीं हुआ? सुप्रीम कोर्ट के अनुसार निष्पादन याचिका का निर्णय 6 महीने में होना चाहिए।'};
const STEPS=[['1. Official source',()=>SRC],['2. Hash + verifier signature',()=>R?'SHA-256 '+R.hash+' · ECDSA signature made':'Press “Sign source and cards”.'],['3. Vernacular card',()=>'A person compares the card with the source before approval.'],['4. Clinic kiosk',()=>R?'Kiosk shows the card with check code '+R.code+'.':'Nothing can be published until signed.'],['5. Village mobile alert',()=>R?'Phone receives the card and code '+R.code+'; a changed message fails verification.':'Nothing can be sent until signed.']];
let R=null,step=0,lang='en',fake=false;
const payload=cards=>enc(JSON.stringify({source:SRC,state:lang,card:cards[lang]}));
function rail(){[...$('#steps').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===step));$('#stage').replaceChildren(el('p',STEPS[step][1](),'small'));$('#card-text').textContent=(fake?CARD[lang].replace('6','3'):CARD[lang]);$('#card-text').lang=lang}
STEPS.forEach(([n],i)=>{const b=el('button',n);b.onclick=()=>{step=i;rail()};$('#steps').append(b)});
$('#r-state').onchange=e=>{lang=e.target.value;R=null;fake=false;step=0;rsay('State changed. Sign this card again.','Amber');rail()};
const rsay=(t,c)=>{$('#r-res').textContent=t;$('#r-res').className=c||''};
$('#r-sign').onclick=async()=>{const sig=await crypto.subtle.sign(A,(await keys()).privateKey,payload(CARD));R={sig,hash:await sha(enc(SRC)),code:(await sha(sig)).slice(0,8).toUpperCase()};fake=false;step=1;rail();rsay('Signed. Check code '+R.code,'Green')};
const rverify=async()=>{if(!R)return rsay('Sign first.','Amber');const got={...CARD};if(fake)got[lang]=got[lang].replace('6','3');const ok=await crypto.subtle.verify(A,(await keys()).publicKey,R.sig,payload(got));step=4;rail();rsay(ok?'VERIFIED: matches the signed record '+R.code+'.':'REJECTED: this message does not match the signed record. Do not forward.',ok?'Green':'Red')};
$('#r-ok').onclick=()=>{fake=false;rverify()};
$('#r-fake').onclick=()=>{if(!R)return rsay('Sign first.','Amber');fake=true;rverify()};
rail();

/* ---------- law search, jump bar ---------- */
$('#find').oninput=e=>{const v=e.target.value.toLowerCase();$$('#law details').forEach(d=>{d.hidden=!d.textContent.toLowerCase().includes(v);if(v)d.open=!d.hidden})};
$$('[data-jump]').forEach(a=>a.onclick=()=>{const k=a.dataset.jump;if(k==='hash')sample('pdf');if(k==='chain'&&!backup)$('#attack').click();if(k==='kill')$('#kill').click();if(k==='sign')$('#sg').click()});

;
(()=>{
const input=$('#h-in'),faces=$$('.f');let last='',n=0;
const draw=async()=>{const id=++n,h=await sha(enc(input.value));if(id!==n)return;
 faces.forEach((f,i)=>f.textContent=h.slice(i*11,i*11+11).replace(/(.{4})/g,'$1\n').trim());
 document.querySelector('#h-out').textContent='SHA-256 '+h;if(last&&last!==h)document.querySelector('#h-diff').textContent=[...h].filter((c,i)=>c!==last[i]).length+' of 64 characters changed after your edit.';last=h};
input.addEventListener('input',draw);draw()})();
;
(()=>{const t=$('#tour'),b=$$('#stops button'),info=$('#info'),head=$('header');let cur=-1;
let sl=0;const slides=$$('.slide'),slide=k=>{sl=(k+slides.length)%slides.length;slides.forEach((s,j)=>s.classList.toggle('on',j===sl));$('#scount').textContent=(sl+1)+' / '+slides.length};
const show=i=>{if(i===cur)return;cur=i;slide(i%7);b.forEach((x,k)=>x.setAttribute('aria-pressed',k===i));info.replaceChildren(el('h3',b[i].dataset.t),el('p',b[i].dataset.d));b[0].parentNode.scrollTo({left:b[i].offsetLeft-40})};
const span=()=>t.offsetHeight-$('#hero').offsetHeight,start=()=>t.offsetTop-head.offsetHeight;
addEventListener('scroll',()=>{if(span()>50&&scrollY<=start()+span())show(Math.max(0,Math.min(b.length-1,Math.round((scrollY-start())/span()*(b.length-1)))))},{passive:true});
b.forEach((x,i)=>x.onclick=()=>{show(i);if(span()>50)scrollTo({top:start()+span()*i/(b.length-1)})});
const f=()=>{const c=document.documentElement.style;c.setProperty('--hh',head.offsetHeight+'px');c.setProperty('--top',head.offsetHeight+$('.util').offsetHeight+'px')};f();addEventListener('resize',f);show(0);
const pb=$('#play');let paused=false,seen=true,timer;const label=()=>pb.textContent=paused?'Play slides':'Pause slides';
const restart=()=>{clearInterval(timer);timer=setInterval(()=>{if(!paused&&seen&&!document.hidden&&!$('dialog[open]'))slide(sl+1)},4000)};
if('IntersectionObserver' in window)new IntersectionObserver(e=>seen=e[0].isIntersecting).observe($('#hero'));
pb.onclick=()=>{paused=!paused;label()};$('#sprev').onclick=()=>{slide(sl-1);restart()};$('#snext').onclick=()=>{slide(sl+1);restart()};label();restart()})();
;
(()=>{
const F={
'Bombay High Court':['From exhibit to packet',['Consent and intake: a copy is hashed first','Provenance: file signature, metadata and hand-overs recorded','Redaction, checklist and a Green, Amber or Red flag','Fellow reviews, Advocate approves; the court decides admissibility'],'triage','hash'],
'Law library':['Section 63 checklist',['A rule checklist shows what is present and missing','Draft certificate fields are only a worksheet, not a certificate','Part A and Part B are signed by people','Check the legal sources before relying on them'],'law'],
'Forensic laboratory':['Triage flags',['Green: no defect found in the checks run','Amber: information is missing, such as camera metadata','Red: for example, content contradicts the file extension','Red goes to a human expert; there is no deepfake detector'],'triage','hash'],
'AI with human control':['Agents and kill-switch',['Rule engines do the demo checks; no language model','Each agent has limited permissions','Kill-switch stops automated triage and drafting','A person approves every output'],'mesh','kill'],
'Law, AI and DPDP':['Redaction desk',['Patterns mask phone, email, PAN and ID-like text','A person checks names, addresses and images','Purpose-bound consent and data minimisation are the design rules'],'redact'],
'Digital fingerprint':['Hash and custody ledger',['SHA-256 is computed in your browser','Changing one byte changes the hash','Each ledger entry links to the previous one','Tampering with the chain shows as a mismatch'],'custody','chain'],
'Human judgment':['Human sign-off',['Accept, override or escalate, with a mandatory reason','Each decision is logged','Red cases go to a forensic expert','No agent approves its own output; the court decides'],'custody'],
'Analytics concept':['File dashboard',['Load a sample or choose a file','See its byte histogram and entropy','Entropy describes byte spread; it does not detect forgery'],'dash','hash']};
const other=['Policy-to-Village rail',['An official notice is hashed and signed (ECDSA)','A vernacular card is approved by a person','A check code exposes an altered forward','Live kiosk and mobile alerts are not built yet'],'rail','sign'];
const d=document.createElement('dialog');d.id='feat';document.body.append(d);
const add=(p,t,x,c)=>{const e=document.createElement(t);e.textContent=x||'';if(c)e.className=c;p.append(e);return e};
const titles=Object.keys(F),seen={};
const tool=(box,t)=>{const out=()=>add(box,'output');
 if(t==='Law, AI and DPDP'){add(box,'h4','Try it: hide personal details');const i=add(box,'textarea');i.placeholder='Type a phone number, email or PAN';const o=out();i.oninput=()=>o.textContent=i.value.replace(/\S+@\S+\.\w+/g,'[EMAIL]').replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g,'[PAN]').replace(/\b\d{4} ?\d{4} ?\d{4}\b/g,'[ID]').replace(/\b\d{10}\b/g,'[PHONE]')}
 else if(t==='Law library'||t==='Human judgment'||t==='Bombay High Court'){add(box,'h4','Try it: decree date reminders');const i=add(box,'input');i.type='date';i.setAttribute('aria-label','Decree date');const o=out();i.onchange=()=>{const x=new Date(i.value);if(isNaN(x))return o.textContent='';const m=new Date(x);m.setDate(m.getDate()+30);const y=new Date(x);y.setFullYear(y.getFullYear()+12);o.textContent='30 days end: '+m.toLocaleDateString('en-IN')+' (asset affidavit step, money decree)\n12 years end: '+y.toLocaleDateString('en-IN')+' (limitation)\nAn advocate must confirm both dates.'}}
 else{add(box,'h4','Try it: fingerprint a file or text');const i=add(box,'input');i.placeholder='Type text';const f=add(box,'input');f.type='file';f.setAttribute('aria-label','Choose a file');const o=out();i.oninput=async()=>o.textContent=await sha(enc(i.value));f.onchange=async()=>{const x=f.files[0];if(x)o.textContent=x.name+' | '+x.size+' bytes\nSHA-256 '+await sha(await x.arrayBuffer())}}};
const hush=()=>window.speechSynthesis&&speechSynthesis.cancel();d.addEventListener('close',hush);
const open=t=>{const [name,steps,sec,jump]=F[t]||other,order=[...titles,''],n=order.indexOf(F[t]?t:'');hush();d.replaceChildren();
 const fig=[...document.querySelectorAll('#gallery figure')].find(f=>f.querySelector('b').textContent===t);
 const head=add(d,'div','','fh');if(fig)head.style.backgroundImage='linear-gradient(#0b204755,#0b2047ee),'+getComputedStyle(fig.querySelector('.ph')).backgroundImage;
 const close=add(head,'button','✕','x');close.type='button';close.setAttribute('aria-label','Close');close.onclick=()=>d.close();add(head,'h3',name).id='feat-t';d.setAttribute('aria-labelledby','feat-t');
 const body=add(d,'div','','fb'),done=seen[name]=seen[name]||new Set(),count=add(body,'p'),bar=add(body,'progress');bar.max=steps.length;
 const upd=()=>{bar.value=done.size;count.textContent=done.size+' of '+steps.length+' steps checked. Tap a step to tick it.'};
 steps.forEach((x,i)=>{const c=add(body,'button',x,'st');c.setAttribute('aria-pressed',done.has(i));c.onclick=()=>{done.has(i)?done.delete(i):done.add(i);c.setAttribute('aria-pressed',done.has(i));upd()}});upd();
 tool(add(body,'div','','tl'),t);
 const act=add(body,'div','','row'),text=name+'. '+steps.join('. ');
 const go=add(act,'button','Try it live','go');go.onclick=()=>{d.close();const a=jump&&document.querySelector('[data-jump="'+jump+'"]');if(a)a.click();document.getElementById(sec).scrollIntoView()};
 if(window.speechSynthesis)add(act,'button','Listen').onclick=()=>{hush();const u=new SpeechSynthesisUtterance(text);u.lang='en-IN';speechSynthesis.speak(u)};
 const cp=add(act,'button','Copy');cp.onclick=async()=>{try{await navigator.clipboard.writeText(text);cp.textContent='Copied'}catch(e){cp.textContent='Copy blocked'}};
 add(act,'button','Download').onclick=()=>save('feature_note.txt',name+'\n\n- '+steps.join('\n- '));
 const nav=add(body,'div','','row');[['‹ Previous',-1],['Next ›',1]].forEach(([l,k])=>add(nav,'button',l).onclick=()=>open(order[(n+k+order.length)%order.length]));
 if(!d.open)d.showModal();close.focus();d.scrollTop=0};
document.querySelectorAll('#gallery figure').forEach(f=>{const t=f.querySelector('b').textContent;f.tabIndex=0;f.setAttribute('role','button');f.style.cursor='pointer';
 add(f.querySelector('figcaption'),'small','Click to see how it works');
 f.onclick=()=>open(t);f.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(t)}}});
d.onclick=e=>{if(e.target===d)d.close()};

})();

;
(async()=>{
const SAMPLES=[['sample_agreement.pdf',enc('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')],
['forwarded_photo_sample.jpg',new Uint8Array([255,216,255,224,0,16,74,70,73,70,0,1,1,0,0,1,0,1,0,0,255,217])],
['sample_statement.pdf',new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])],
['empty_note.txt',new Uint8Array(0)]];
const make=(p,t,x)=>{const e=document.createElement(t);if(x!==undefined)e.textContent=x;p.append(e);return e};
const box=document.createElement('div');box.className='card';box.id='sdata';document.querySelector('#dash .card').before(box);
make(box,'h3','Synthetic sample data (computed live by the same rules)');
const wrap=make(box,'div');wrap.style.overflowX='auto';const tb=make(wrap,'table');tb.style.cssText='width:100%;border-collapse:collapse;text-align:left';
const head=make(tb,'tr');['File','Bytes','Flag','SHA-256 (start)',''].forEach(x=>make(head,'th',x));
const results=[];
for(const [n,u] of SAMPLES){const r={n,u,hash:await sha(u),...rules(n,u)};results.push(r);const tr=make(tb,'tr');
 [n,u.length,r.band,r.hash.slice(0,16)+'…'].forEach((x,i)=>{const d=make(tr,'td',x);if(i===2)d.className=r.band});
 make(make(tr,'td'),'button','Show').onclick=()=>analyze(new File([u],n))}
const chart=(title,rows)=>{make(box,'h4',title);const max=Math.max(1,...rows.map(r=>r[1]));
 rows.forEach(([l,v,c])=>{const line=make(box,'div');line.style.cssText='display:grid;grid-template-columns:minmax(70px,35%) 1fr 3rem;gap:.5rem;align-items:center;margin:.3rem 0';
 make(line,'span',l).style.overflowWrap='anywhere';const bar=make(make(line,'div'),'div');bar.style.cssText='height:14px;border-radius:3px;background:'+c+';width:'+v/max*100+'%';make(line,'span',v)})};
chart('Files per flag',[['Green','#22a06b'],['Amber','#d99a1b'],['Red','#c9372c']].map(([b,c])=>[b,results.filter(r=>r.band===b).length,c]));
chart('File size in bytes',results.map(r=>[r.n,r.u.length,'#C8A45D']));
if(!exBytes)analyze(new File([SAMPLES[0][1]],SAMPLES[0][0]));
})();

;

(()=>{
const s=document.createElement('section');s.id='pro';
s.innerHTML=`<h2>Matter desk and two-person publish</h2>
<div class="card"><h3>1. Check a whole matter at once</h3><p>Choose several files. Each is flagged, exact duplicates are marked, and the list is signed so later edits show.</p>
<input type="file" id="m-f" multiple> <div style="overflow-x:auto"><table id="m-t"></table></div><button id="m-dl" disabled>Download signed packet</button>
<p>Check a saved packet: <input type="file" id="m-v" accept=".json"></p><p id="m-r" aria-live="polite"></p></div>
<div class="card" style="margin-top:1rem"><h3>2. Village notice needs two verifiers</h3><textarea id="p-n" rows="2" style="width:100%">Legal-aid help desk: Monday, 10 am.</textarea>
<input id="p-a" placeholder="Verifier 1 name"> <button id="p-1">Sign</button><br><input id="p-b" placeholder="Verifier 2 name"> <button id="p-2">Sign</button><br><button id="p-c">Publish / verify</button><ul id="p-k" class="mono"></ul><p id="p-r" aria-live="polite"></p>
<small>Demo: names are not verified and each verifier gets a separate key that stays the same until this tab is closed or reloaded.</small></div>`;
(document.getElementById('dash')).after(s);
const byId=i=>document.getElementById(i),A={name:'ECDSA',hash:'SHA-256'},G={name:'ECDSA',namedCurve:'P-256'};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const print16=async jwk=>(await sha(enc(jwk.x+'.'+jwk.y))).slice(0,16).toUpperCase().match(/.{4}/g).join(' ');
let K,packet;const key=async()=>K||(K=await crypto.subtle.generateKey(G,false,['sign','verify']));
const say=(id,x,c)=>{byId(id).textContent=x;byId(id).className=c||''};
byId('m-f').onchange=async e=>{const rows=[],seen={};for(const f of e.target.files){if(f.size>5e7){rows.push({name:f.name,flag:'Red',why:'Over 50 MB, not read',hash:''});continue}
 const u=new Uint8Array(await f.arrayBuffer()),hash=await sha(u),r=rules(f.name,u);rows.push({name:f.name,flag:r.band,why:r.why+(seen[hash]?' Duplicate of '+seen[hash]+'.':''),hash});seen[hash]=seen[hash]||f.name}
 byId('m-t').replaceChildren(...rows.map(r=>{const tr=document.createElement('tr');[r.name,r.flag,r.why,r.hash.slice(0,12)].forEach((x,i)=>{const d=document.createElement('td');d.textContent=x;if(i===1)d.className=x;tr.append(d)});return tr}));
 const k=await key(),body=JSON.stringify(rows);packet={note:'DRAFT. Not a Section 63(4) certificate.',body,sig:b64(await crypto.subtle.sign(A,k.privateKey,enc(body))),pub:await crypto.subtle.exportKey('jwk',k.publicKey)};byId('m-dl').disabled=!rows.length};
byId('m-dl').onclick=()=>save('sankshya_packet.json',JSON.stringify(packet,null,1));
byId('m-v').onchange=async e=>{try{const p=JSON.parse(await e.target.files[0].text()),k=await crypto.subtle.importKey('jwk',p.pub,G,false,['verify']);
 const ok=await crypto.subtle.verify(A,k,un(p.sig),enc(p.body));const fp=await print16(p.pub),mine=K&&fp===await print16(await crypto.subtle.exportKey('jwk',(await K).publicKey));say('m-r',ok?'Signature matches: the list is unchanged since signing. Key '+fp+(mine?' (this tab).':' (not this tab’s key).')+' This does not prove who signed.':'FAILED: the packet was changed.',ok?'Green':'Red')}catch{say('m-r','Not a readable packet file.','Amber')}e.target.value=''};
const vkeys=new Map(),sigs=[null,null];
const keyFor=id=>{if(!vkeys.has(id))vkeys.set(id,(async()=>{const k=await crypto.subtle.generateKey(G,false,['sign','verify']);return{k,fp:await print16(await crypto.subtle.exportKey('jwk',k.publicKey))}})());return vkeys.get(id)};
const show=()=>byId('p-k').replaceChildren(...sigs.map((s,i)=>{const li=document.createElement('li');li.textContent='Verifier '+(i+1)+': '+(s?s.name+' · demo key '+s.fp:'not signed');return li}));
const sign=async(n,i)=>{const name=byId(n).value.trim();if(!name)return say('p-r','Enter a name.','Amber');const other=sigs[1-i];if(other&&other.name.toLowerCase()===name.toLowerCase())return say('p-r','The second verifier must be a different person.','Red');
 const {k,fp}=await keyFor(i+':'+name.toLowerCase()),text=byId('p-n').value;sigs[i]={name,fp,k,sig:await crypto.subtle.sign(A,k.privateKey,enc(text))};show();say('p-r','Signed by '+name+'.','Green')};
byId('p-1').onclick=()=>sign('p-a',0);byId('p-2').onclick=()=>sign('p-b',1);
['p-a','p-b'].forEach((n,i)=>byId(n).oninput=()=>{if(sigs[i]){sigs[i]=null;show();say('p-r','Name changed: sign again.','Amber')}});
byId('p-c').onclick=async()=>{if(!sigs[0]||!sigs[1])return say('p-r','Blocked: two signatures are needed.','Amber');for(const x of sigs)if(!await crypto.subtle.verify(A,x.k.publicKey,x.sig,enc(byId('p-n').value)))return say('p-r','Blocked: the text changed after '+x.name+' signed.','Red');say('p-r','Ready to publish: both signatures match.','Green')};
show();
})();

;

(()=>{const g=i=>document.getElementById(i),algo={40:'SHA-1',64:'SHA-256'};
g('cxgo').onclick=async()=>{const out=g('cxout'),a=g('cxa').value.replace(/\s/g,'').toLowerCase(),b=g('cxb').value.replace(/\s/g,'').toLowerCase(),f=g('cxf').files[0],q=[];
if(typeof killed!=='undefined'&&killed){out.textContent='Human-only mode is on. Compare the values by hand.';return}
if(!a||!b||!f){out.textContent='Enter both hashes and choose the file.';return}
for(const[n,h]of[['Part A',a],['Part B',b]]){if(!/^[0-9a-f]+$/.test(h))q.push(n+' has characters that cannot be part of a hash. Was it retyped wrongly?');
else if(h.length===32)q.push(n+' looks like MD5, which this page cannot recompute. Verify it with a forensic tool.');
else if(!algo[h.length])q.push(n+' is not the length of a SHA-1 or SHA-256 value. Which algorithm was used, and is the value complete?')}
if(a!==b)q.push('Part A and Part B differ. Did both signatories examine the same file?');
const buf=await f.arrayBuffer();
for(const[n,h]of[['Part A',a],['Part B',b]])if(algo[h.length]){const x=[...new Uint8Array(await crypto.subtle.digest(algo[h.length],buf))].map(v=>v.toString(16).padStart(2,'0')).join('');
if(x!==h)q.push('The chosen file does not match the '+n+' hash. Is this a re-saved, forwarded or edited copy? Where is the hashed original?')}
const h=document.createElement('h3');h.textContent=q.length?'Questions to resolve before filing ('+q.length+')':'All three values match. This shows the bytes are the same, not that the content is true.';
const ul=document.createElement('ul');q.forEach(t=>{const li=document.createElement('li');li.textContent=t;ul.append(li)});out.replaceChildren(h,ul)}})();

;
{let reviewed=false,annex=false,codes=null;
const q=i=>document.getElementById(i),say=(t,c)=>{q('a-res').textContent=t;q('a-res').className=c||''};
q('m-ok').addEventListener('click',()=>reviewed=q('red').checked);q('raw').addEventListener('input',()=>reviewed=false);q('red').addEventListener('change',()=>reviewed=false);q('dl').addEventListener('click',()=>annex=true);
setInterval(()=>[!!ex,reviewed,!!(R||nsig),annex].forEach((v,i)=>q('ready').children[i].classList.toggle('done',v)),500);
const reset=()=>{codes=null;q('a-out').replaceChildren();say('')};document.querySelectorAll('.agrid input,.agrid select').forEach(x=>x.addEventListener('change',reset));
q('a-run').onclick=()=>{const v=k=>q('a-'+k).value,dd=new Date(v('dd')),now=new Date(),out=[],unk=[];
 const need=(...k)=>k.every(x=>v(x))||(unk.push(...k.filter(x=>!v(x))),false);
 const ago=(d,m)=>{const t=new Date(d);t.setMonth(t.getMonth()+m);return t<now};
 if(need('filed')){if(v('filed')==='y'){if(need('fd')&&ago(v('fd'),6))out.push('S-AGE: place the Periyammal six-month timeline before the court.');if(need('served')&&v('served')==='n')out.push('S-NOTICE: seek fresh or substituted service.')}
  else if(need('dd')&&ago(dd,132))out.push('S-LIMIT: urgent advocate review of the 12-year limit (Limitation Act, Art. 136).')}
 if(need('money','paid')&&v('money')==='y'&&v('paid')==='n'&&need('dd','aff')&&v('aff')==='n'&&now-dd>30*864e5)out.push('S-ASSET: consider an application under CPC Order XXI Rule 41.');
 if(need('stay')&&v('stay')==='y'&&need('order')&&v('order')==='n')out.push('S-STAY: ask for the stay order and its validity.');
 if(unk.length)out.push('UNKNOWN: confirm '+[...new Set(unk)].map(k=>q('a-'+k).closest('label').firstChild.textContent).join(', '));
 codes=out.map(x=>x.split(':')[0]);q('a-out').replaceChildren(...(out.length?out:['No stall rule matched. This does not mean nothing is pending.']).map(t=>el('li',t)))};
const log=async(action,why)=>{if(!me||me.role!=='Lawyer')return say('Log in as a Lawyer to record this.','Amber');if(backup)return say('Restore the ledger first.','Amber');await append(q('who').value.trim()||actorName(),action,why);say('Recorded in the Custody Ledger.','Green')};
q('a-acc').onclick=()=>{const w=q('a-why').value.trim();if(!codes||!w)return say('Run the rules and write a reason.','Amber');log('Amal review '+(codes.join(', ')||'no match'),w)};
q('a-got').onclick=async()=>{const f=q('a-proof').files[0];if(!f)return say('Attach proof first.','Amber');log('Relief received','proof SHA-256 '+await sha(await f.arrayBuffer()))};}
;
{const dlg=$('#psum'),box=$('#psbody');
const build=()=>{box.replaceChildren(el('h2','Sankshya Ledger: prototype summary'),el('p','Team Agentic Verse, NFSU · LEXATRON India 2027, Theme V'),el('p','Generated from this page on '+new Date().toLocaleString('en-IN')+'. It is not the proposal document or a Section 63(4) certificate.','small'),
el('p','A pre-admissibility readiness and provenance console. It runs in the browser and uploads nothing. It does not decide admissibility.'),
el('h3','Current session'),el('p','File: '+(ex?ex.name:'none loaded')),el('p','SHA-256: '+(ex?ex.hash:'none'),'hash'),el('p','Ledger blocks: '+L.length+(backup?' (altered for tamper demo)':'')),el('p','Chain head: '+$('#head').textContent,'hash'),
el('h3','What is real and what is simulated'),$('#custody .tw').cloneNode(true))};
$$('[data-print]').forEach(b=>b.onclick=()=>{build();dlg.showModal()});$('#psx').onclick=()=>dlg.close();
$('#psgo').onclick=()=>{$('#psheet').replaceChildren(...[...box.childNodes].map(n=>n.cloneNode(true)));dlg.close();document.body.classList.add('printing');window.print()};
addEventListener('afterprint',()=>document.body.classList.remove('printing'))}
;
(()=>{const i=document.querySelector('#purl');i.value=typed;
const go=()=>{typed=i.value.trim();if(typed&&!/^https?:/i.test(typed))typed='https://'+typed;i.value=typed;try{localStorage.setItem('sl_public',typed)}catch(e){}drawSiteQR();drawCustodyQR()};
document.querySelector('#pgo').onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()};drawSiteQR();
const scanned=()=>{const m=location.hash.match(/^#v=([0-9a-f]{64}|none)\.([0-9a-f]{64}|none)\.(\d{1,4})\.(valid|broken)$/);if(!m)return;document.querySelector('#scan')?.remove();
const d=document.createElement('div');d.id='scan';const add=(t,x,c)=>{const e=document.createElement(t);e.textContent=x;if(c)e.className=c;d.append(e);return e};
add('h2','Record from the scanned QR');add('p','File SHA-256: '+m[1],'hash');add('p','Chain head: '+m[2],'hash');add('p','Blocks: '+m[3]+' · Status at time of scan: '+m[4]);add('p','These values came in the link and are not verified. Compare them with the original ledger.','small').style.color='#b4c0d8';
const b=add('button','Close');b.type='button';b.onclick=()=>d.remove();document.querySelector('header').after(d);scrollTo(0,0)};
addEventListener('hashchange',scanned);scanned()})();
