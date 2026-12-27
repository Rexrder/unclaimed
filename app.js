'use strict';
{
const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const KEY='unclaimed',app=window.Porter||null; // Porter: the Android side, when there is one
let store={};try{store=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch{}};
const TEXT={
 en:{name:'Unclaimed',other:'Español',shelf:'Shelf',claim:'Claim',claimed:'Claimed',play:'Play',stop:'Stop',slow:'Slow',notes:'Notes',giveup:'Give up',sure:'Really give up?',close:'Close',share:'Share',copy:'Copy',copied:'Copied',nocopy:'Could not copy',no:'No.',anywhere:'Look anywhere you like.',shut:'The office is shut. Try again when you’re online.',wheel:'Cipher wheel',won:', claimed',object:'Object',queue:'Queue',inside:'Everything is in the question.',answer:'Answer',next:'Next!',answered:', answered',bragq:n=>n===1?'answered at once':`answered in ${n} tries`,running:n=>`${n} days running`,brag:n=>n===1?'claimed at once':`claimed in ${n} tries`},
 es:{name:'Sin dueño',other:'English',shelf:'Estante',claim:'Reclamar',claimed:'Reclamado',play:'Oír',stop:'Parar',slow:'Lento',notes:'Notas',giveup:'Me rindo',sure:'¿De verdad te rindes?',close:'Cerrar',share:'Compartir',copy:'Copiar',copied:'Copiado',nocopy:'No se pudo copiar',no:'No.',anywhere:'Busca donde quieras.',shut:'La oficina está cerrada. Vuelve a probar cuando tengas conexión.',wheel:'Rueda de cifrado',won:', reclamado',object:'Objeto',queue:'Fila',inside:'Todo está en la pregunta.',answer:'Responder',next:'¡Siguiente!',answered:', respondida',bragq:n=>n===1?'respondida a la primera':`respondida en ${n} intentos`,running:n=>`${n} días seguidos`,brag:n=>n===1?'reclamado a la primera':`reclamado en ${n} intentos`}};
let lang=store.lang||(/^es/i.test(navigator.language||'')?'es':'en'),L=TEXT[lang];
let mode=store.mode==='q'?'q':''; // '' = the object of the day, 'q' = the queue: everything needed is in the question
const file=(d,q=mode)=>d+(q?'.q':'')+(lang==='es'?'.es':''),mine=d=>store[file(d)]??={tries:0},name=(x,q)=>q?x[lang==='es'?'qes':'q']:x[lang]||x.thing; // each language is a riddle of its own
const pad=n=>String(n).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,at=s=>{const[y,m,d]=s.split('-');return new Date(+y,m-1,+d,12)};
const today=()=>iso(new Date()),long=s=>at(s).toLocaleDateString(lang==='es'?'es-419':'en-GB',{weekday:'long',day:'numeric',month:'long'});
let days=[],now=null,busy=false;

/* ---- answers: the tidied words are the key to the locked solution */
const tidy=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9 ]+/g,' ').trim().replace(/^(the|an?|el|la|los|las|un|unas?|unos) +(?=.)/,'').replace(/ /g,'');
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function tryKey(words,r){
 const enc=new TextEncoder,base=await crypto.subtle.importKey('raw',enc.encode(tidy(words)),'PBKDF2',false,['deriveKey']);
 const k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('unclaimed '+r.date+(r.mode?' q':'')),iterations:r.rounds},base,{name:'AES-GCM',length:256},false,['decrypt']);
 for(const l of r.locks){const b=bytes(l);try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},k,b.slice(12))))}catch{}}
 return null}

/* ---- sound */
let ac=null,stopSound=()=>{};
function strike(voice,f,t,d,out){
 const parts=voice==='bell'?[[1,.5,1],[2,.3,.6],[2.4,.2,.45],[3,.12,.35],[.5,.22,1]]:voice==='box'?[[1,.6,1],[3.01,.18,.35],[6.2,.07,.12]]:[[1,.4,1]];
 for(const[m,g,l]of parts){const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=f*m;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g*.32,t+.006);
  if(voice==='tone'){v.gain.setValueAtTime(g*.32,t+d-.01);v.gain.linearRampToValueAtTime(0,t+d)}else v.gain.exponentialRampToValueAtTime(.0001,t+d*l+.02);
  o.connect(v).connect(out);o.start(t);o.stop(t+d+.05)}}
function sound(p){
 const box=el('div','sound'),lights=el('div','lights'),bar=el('div','bar'),play=el('button','play',L.play),slow=el('button','slow',L.slow);
 play.type=slow.type='button';slow.setAttribute('aria-pressed','false');
 const lanes=p.lanes.map(n=>{const c=el('div','lane'),i=el('i');c.append(i,el('span','',n));lights.append(c);return i});bar.append(play,slow);box.append(lights,bar);
 let on=null,rate=1;const dark=()=>lanes.forEach(i=>i.style.setProperty('--on',0));
 const stop=()=>{if(!on)return;cancelAnimationFrame(on.raf);clearInterval(on.feed);on.out.gain.setTargetAtTime(0,ac.currentTime,.03);on=null;dark();play.textContent=L.play};
 const start=()=>{stopSound();stopSound=stop;try{ac??=new(window.AudioContext||webkitAudioContext)()}catch{return}ac.resume();
  const out=ac.createGain();out.gain.value=.8;out.connect(ac.destination);const t0=ac.currentTime+.08,s=1/rate,me={out,lit:0},end=Math.max(...p.notes.map(n=>n.t*s+n.d));let next=0;
  const feed=()=>{while(next<p.notes.length&&t0+p.notes[next].t*s<ac.currentTime+1.2){const n=p.notes[next++];for(const f of n.f)strike(p.voice,f,Math.max(t0+n.t*s,ac.currentTime),p.voice==='tone'?n.d*s:n.d,out)}};
  feed();me.feed=setInterval(feed,300);on=me;play.textContent=L.stop;
  const glow=()=>{if(on!==me)return;const t=ac.currentTime-t0;if(t>end+.2)return stop();const v=lanes.map(()=>0);
   for(let i=0;i<p.notes.length;i++){const n=p.notes[i],a=t-n.t*s;if(a<0)break;const L=p.voice==='tone'?n.d*s:.42,late=i>=me.lit;if(late)me.lit=i+1; // a slow frame may be late, but never hides a strike
     if(late||a<L)for(const l of n.l)v[l]=Math.max(v[l],late||p.voice==='tone'?1:1-a/L)}
   v.forEach((x,i)=>lanes[i].style.setProperty('--on',x.toFixed(2)));me.raf=requestAnimationFrame(glow)};glow()};
 play.onclick=()=>on?stop():start();slow.onclick=()=>{rate=rate===1?.4:1;slow.setAttribute('aria-pressed',rate!==1);if(on)start()};
 return box}

/* ---- cipher wheel: drag the inner ring */
function wheel(){
 const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),A='ABCDEFGHIJKLMNOPQRSTUVWXYZ';s.setAttribute('viewBox','-200 -200 400 400');s.setAttribute('class','wheel');s.setAttribute('tabindex','0');s.setAttribute('role','slider');s.setAttribute('aria-label',L.wheel);s.setAttribute('aria-valuemin','0');s.setAttribute('aria-valuemax','25');
 const ring=(r,size,fill)=>[...A].map((c,i)=>`<g transform="rotate(${i*360/26})"><text y="${-r}" text-anchor="middle" font-size="${size}" fill="${fill}">${c}</text></g>`).join('');
 s.innerHTML=`<circle r="196" fill="#fff" stroke="#0002"/><g font-family="Hewitt,Arial" font-weight="800">${ring(160,27,'#141414')}</g><g class="in"><circle r="142" fill="#141414"/><g font-family="Hewitt,Arial" font-weight="800">${ring(108,25,'#fff')}</g><circle r="86" fill="#2a2a2a"/><path d="M0-82l11 20h-22z" fill="#fff"/></g>`;
 const inner=s.querySelector('.in');let k=0,from=null;const step=360/26,show=a=>{inner.setAttribute('transform',`rotate(${a})`);const i=((Math.round(a/step)%26)+26)%26;s.setAttribute('aria-valuenow',i);s.setAttribute('aria-valuetext','A = '+A[i])};
 const ang=e=>{const b=s.getBoundingClientRect();return Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI};
 s.onpointerdown=e=>{from=ang(e)-k*step;s.setPointerCapture(e.pointerId)};s.onpointermove=e=>{if(from!==null)show(ang(e)-from)};
 s.onpointerup=s.onpointercancel=e=>{if(from===null)return;k=Math.round((ang(e)-from)/step);from=null;show(k*step)};
 s.onkeydown=e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(d){e.preventDefault();k+=d;show(k*step)}};show(0);return s}

/* ---- pieces */
const img=p=>{const i=new Image;i.alt=p.alt;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(p.svg);return i};
const make={
 picture(p){const b=el('button','picture');b.type='button';b.append(img(p));b.onclick=()=>{const i=img(p);$('zoomIn').replaceChildren(i);$('zoom').showModal()};return b},
 verse(p){if(!p.lines)return el('div','verse',p.text.replace(/([^\n])\n(?!\n)/g,'$1 '));const b=el('div','verse list');for(const x of p.text.split('\n'))b.append(el('div','',x));return b},sound,wheel,
 grid(p){const g=el('div','grid'),o=el('ol');p.rows.forEach((r,i)=>{const l=el('li');l.append(el('b','',i+1),el('span','',r));o.append(l)});const c=el('button','',L.copy);c.type='button';c.onclick=()=>copy(p.rows.join('\n'),c);g.append(o,c);return g}};
async function copy(t,b){const w=b.textContent;try{if(app)app.copy(t);else await navigator.clipboard.writeText(t);b.textContent=L.copied}catch{b.textContent=L.nocopy}setTimeout(()=>b.textContent=w,1500)}
$('zoomOut').onclick=()=>$('zoom').close();$('zoomIn').onclick=e=>{if(e.target.id==='zoomIn')$('zoom').close()};

function bars(){const g=getComputedStyle(document.body),c=g.getPropertyValue('--bg').trim();document.querySelector('meta[name=theme-color]').content=c;if(app)app.bars(c,g.getPropertyValue('--ink').trim()!=='#fff')}
/* ---- one object on the counter */
async function open(d,q=mode){
 stopSound();if(q&&!days.find(x=>x.d===d)?.q)q='';let r;try{const f=await fetch('r/'+file(d,q)+'.json');if(!f.ok)throw 0;r=await f.json()}catch{return trouble()}
 mode=q;if(store.mode!==q){store.mode=q;save()}now=r;const m=mine(d);document.body.dataset.mode=q;$('modes').hidden=!days.find(x=>x.d===d)?.q;$('mObject').setAttribute('aria-pressed',!q);$('mQueue').setAttribute('aria-pressed',!!q);$('claim').textContent=q?L.answer:L.claim;document.body.removeAttribute('data-room');document.body.dataset.belt=at(d).getDay();
 bars();
 $('shelf').hidden=true;$('counter').hidden=false;$('shelfBtn').setAttribute('aria-expanded','false');$('thing').textContent=r.thing;
 $('pieces').replaceChildren();$('words').replaceChildren();$('tools').replaceChildren();for(const p of r.pieces)$({verse:'words',grid:'tools',wheel:'tools'}[p.type]||'pieces').append(make[p.type](p));
 $('ask').textContent=r.ask;$('answer').value=m.won?m.word:m.draft||'';$('notes').value=m.notes||'';$('notesBox').open=!!m.notes;$('say').textContent=m.won?'':mode?(store.queued?'':L.inside):store.opened?'':L.anywhere;
 $('tag').classList.remove('hit');settle();window.scrollTo(0,0)}
function settle(){const m=mine(now.date),end=m.won||m.gave;$('tag').classList.toggle('done',!!m.won);$('answer').readOnly=!!m.won;$('stamp').hidden=!m.won;$('stamp').textContent=mode?L.next:L.claimed;
 $('tries').replaceChildren(...Array.from({length:Math.min(m.tries,60)},()=>el('i')));$('giveup').hidden=!!end||!now.open;const a=$('after');a.hidden=!end;if(!end)return;
 a.replaceChildren(el('h2','',end.real));const o=el('ol');end.how.forEach(h=>o.append(el('li','',h)));a.append(o);
 for(const s of end.sources||[]){const l=el('a','',s.t);l.href=s.u;l.target='_blank';l.rel='noopener';a.append(l)}
 if(m.won){const b=el('button','',L.share);b.type='button';b.onclick=()=>{const t=`${L.name}, ${long(now.date)}\n${now.thing}: ${(mode?L.bragq:L.brag)(m.tries)}`;if(app)app.share(t);else copy(t,b)};a.append(el('br'),b)}}
$('tag').onsubmit=async e=>{e.preventDefault();const r=now,m=mine(r.date),w=$('answer').value;if(busy||m.won||!tidy(w))return;busy=true;$('claim').disabled=true;$('tag').classList.remove('no');let hit=null;
 try{hit=await tryKey(w,r)}finally{busy=false;$('claim').disabled=false}
 if(r!==now)return;store[mode?'queued':'opened']=1;if(tidy(w)!==m.last){m.tries++;m.last=tidy(w)}
 if(hit?.ok){m.won=hit;m.word=w.trim();m.on=today();delete m.draft;$('say').textContent='';$('answer').blur();settle();$('tag').classList.add('hit');if(app)app.won()}
 else{$('say').textContent=hit?hit.say:L.no;settle();if(!hit){void $('tag').offsetWidth;$('tag').classList.add('no')}}save()};
$('answer').oninput=()=>{const m=mine(now.date);if(!m.won){m.draft=$('answer').value;save()}};$('notes').oninput=()=>{mine(now.date).notes=$('notes').value;save()};
$('giveup').onclick=()=>{const b=$('giveup');if(b.dataset.sure!==file(now.date)){b.dataset.sure=file(now.date);b.textContent=L.sure;setTimeout(()=>{b.textContent=L.giveup;delete b.dataset.sure},3000);return}mine(now.date).gave=now.open;b.textContent=L.giveup;delete b.dataset.sure;save();settle()};

/* ---- the shelf */
function shelf(){stopSound();document.body.dataset.room='';delete document.body.dataset.belt;bars();$('counter').hidden=true;const s=$('shelf');s.hidden=false;s.replaceChildren();$('shelfBtn').setAttribute('aria-expanded','true');
 const seen=shown(),by=new Map(seen.map(x=>[x.d,x]));if(!seen.length)return;const mon=d=>{const x=at(d);x.setDate(x.getDate()-(x.getDay()+6)%7);return x};
 const w=mon(seen.at(-1).d),first=mon(seen[0].d);
 while(w>=first){const row=el('div','week');for(let i=0;i<7;i++){const x=new Date(w);x.setDate(x.getDate()+i);const d=iso(x),g=by.get(d);if(!g){row.append(el('span'));continue}
   const c=el('div','day');for(const q of g.q?['','q']:['']){const m=store[file(d,q)]||{},b=el('button',(q?'stub':'label')+(m.won?' got':''),q?'':x.getDate());b.dataset.belt=x.getDay();b.setAttribute('aria-label',`${long(d)}, ${q?L.queue:L.object}: ${name(g,q)}${m.won?(q?L.answered:L.won):''}`);b.onclick=()=>open(d,q);c.append(b)}row.append(c)}s.append(row);w.setDate(w.getDate()-7)}
 let n=0;for(const x of[...seen].reverse()){if([x.d,x.d+'.es',x.d+'.q',x.d+'.q.es'].some(k=>store[k]?.won&&store[k].on===x.d))n++;else if(x.d!==today())break}if(n>1)s.append(el('p','',L.running(n))),s.lastChild.id='streak';window.scrollTo(0,0)}
const shown=()=>days.filter(x=>x.d<=today());
$('shelfBtn').onclick=()=>$('shelf').hidden?shelf():now&&open(now.date);$('home').onclick=()=>shown().length&&open(shown().at(-1).d);
for(const[b,q]of[['mObject',''],['mQueue','q']])$(b).onclick=()=>{if(now&&!busy&&mode!==q)open(now.date,q)};
window.goBack=()=>{if($('zoom').open){$('zoom').close();return true}if(!$('shelf').hidden&&now){open(now.date);return true}return false};
function trouble(){if(!now){$('modes').hidden=true;$('thing').textContent=L.shut;$('words').replaceChildren();$('tag').hidden=true;$('notesBox').hidden=true}}
let feedDay='';
async function load(first){try{const f=await(await fetch('feed.json',{cache:'no-store'})).json(),before=shown().at(-1)?.d;days=f.days;feedDay=today();const last=shown().at(-1)?.d;if(!last)return trouble();$('tag').hidden=$('notesBox').hidden=false;
  if(first||!now||(before&&before!==last&&now.date===before&&(mine(before).won||!$('answer').value)))await open(last)}catch{trouble()}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(feedDay!==today()||!now))load();if(document.hidden)stopSound()});
function words(){L=TEXT[lang];document.documentElement.lang=lang==='es'?'es-419':'en';document.title=$('home').textContent=L.name;$('langBtn').textContent=L.other;$('langBtn').lang=lang==='es'?'en':'es';$('shelfBtn').textContent=L.shelf;$('claim').textContent=mode?L.answer:L.claim;$('mObject').textContent=L.object;$('mQueue').textContent=L.queue;$('notesName').textContent=L.notes;$('giveup').textContent=L.giveup;$('zoomOut').textContent=L.close;if(app)app.lang(lang)}
$('langBtn').onclick=async()=>{if(busy)return;lang=lang==='es'?'en':'es';store.lang=lang;save();words();if(!$('shelf').hidden)shelf();else if(now)await open(now.date);else load(true)};
words();load(true);
}
