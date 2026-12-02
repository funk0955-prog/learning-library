// 學習庫：清單頁（#/）與內容頁（#/item/<id>），內容在 library.js（由 scripts/build.py 產生）
const LIB = window.LIBRARY || [];
const app = document.getElementById('app');
const synth = window.speechSynthesis;
let rate = parseFloat(localStorage.getItem('rate') || '1');
let filter = '全部';
let queue = [], idx = 0, playing = false, paused = false, curId = null;

function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function pickVoice(){
  const vs = synth ? synth.getVoices() : [];
  return vs.find(v=>v.lang==='zh-TW') || vs.find(v=>/zh[-_]TW|Hant/i.test(v.lang)) || vs.find(v=>/^zh/i.test(v.lang)) || null;
}
function stop(){ if(synth) synth.cancel(); playing=false; paused=false; mark(-1); updateBtn(); }
function mark(i){ document.querySelectorAll('[data-p]').forEach(el=>{ el.classList.toggle('reading', +el.dataset.p===i); if(i>=0) el.classList.remove('lastpos'); }); }
function speakFrom(i){
  if(!synth){ alert('這個瀏覽器不支援語音朗讀'); return; }
  synth.cancel(); idx=i; playing=true; paused=false; updateBtn(); next();
}
function next(){
  if(!playing) return;
  if(idx>=queue.length){ stop(); return; }
  const u = new SpeechSynthesisUtterance(queue[idx].text);
  const v = pickVoice(); if(v) u.voice=v;
  u.lang='zh-TW'; u.rate=rate;
  const me = idx; mark(me);
  if(curId) localStorage.setItem('pos:'+curId, me);
  const el = document.querySelector(`[data-p="${me}"]`); if(el) el.scrollIntoView({block:'center',behavior:'smooth'});
  u.onend=()=>{ if(playing && !paused && idx===me){ idx++; next(); } };
  synth.speak(u);
}
// 找畫面上的起點：目前段落還在畫面內就用它，不然用畫面最上面那一段
function visibleStart(){
  const h = window.innerHeight;
  const inView = el => { const r=el.getBoundingClientRect(); return r.bottom>60 && r.top<h-120; };
  const cur = document.querySelector(`[data-p="${idx}"]`);
  if(cur && idx<queue.length && inView(cur)) return idx;
  const els=[...document.querySelectorAll('[data-p]')];
  const first = els.find(el=>{ const r=el.getBoundingClientRect(); return r.top>=40 && r.top<h-120; }) || els.find(inView);
  return first ? +first.dataset.p : 0;
}
function toggle(){
  if(!playing || paused){ // iOS 的 resume 不穩，一律從畫面上的段落重念
    speakFrom(visibleStart()); return;
  } else { paused=true; synth.cancel(); updateBtn(); }
}
function setRate(r){ rate=r; localStorage.setItem('rate',r); document.querySelectorAll('[data-rate]').forEach(b=>b.classList.toggle('on',+b.dataset.rate===r)); if(playing && !paused) speakFrom(idx); }
function updateBtn(){ const b=document.getElementById('play'); if(b) b.textContent = (playing&&!paused)?'暫停':(paused?'繼續':'播放'); }

function renderList(){
  stop(); curId=null;
  const cats = ['全部', ...new Set(LIB.map(x=>x.category))];
  const items = LIB.filter(x=>filter==='全部'||x.category===filter);
  app.innerHTML = `<h1>小詹的學習庫</h1><div class="muted">${LIB.length} 份筆記，書與短影片</div>
  <div class="filters">${cats.map(c=>`<button class="${c===filter?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  ${items.map(x=>`<a class="item" href="#/item/${x.id}">${x.cover?`<img src="${x.cover}" alt="">`:''}<div><div class="t">${esc(x.title)}</div><div class="muted">${esc(x.type==='video'?'短影片':'書')} · ${esc(x.author||'')} · ${esc(x.category)}</div>${x.blurb?`<div class="muted">${esc(x.blurb)}</div>`:''}</div></a>`).join('')}`;
  app.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;renderList();});
}
function renderItem(id){
  stop(); curId=id;
  const x = LIB.find(i=>i.id===id); if(!x){ location.hash='#/'; return; }
  queue=[]; idx=0;
  const add = (tag,text)=>{ const i=queue.length; queue.push({text}); return `<${tag} data-p="${i}">${esc(text)}</${tag}>`; };
  let html = `<a class="back" href="#/">‹ 回清單</a>`;
  if(x.cover) html += `<div><img class="cover" src="${x.cover}" alt="${esc(x.title)} 封面"></div>`;
  html += add('h1', x.title) + `<div class="muted">${esc(x.author||'')}${x.source?' · '+esc(x.source):''}</div>`;
  for(const s of x.sections){ if(s.heading) html += add('h2', s.heading); for(const p of s.paragraphs) html += add('p', p); }
  html += `<div class="player"><button id="play" class="main">播放</button>${[1,1.25,1.5,1.75,2].map(r=>`<button data-rate="${r}" class="${r===rate?'on':''}">${r}x</button>`).join('')}<button id="restart">從頭</button></div>`;
  app.innerHTML = html; window.scrollTo(0,0);
  const saved = parseInt(localStorage.getItem('pos:'+id)||'0',10);
  if(saved>0 && saved<queue.length){ // 回到上次聽到的位置
    idx=saved; const el=document.querySelector(`[data-p="${saved}"]`);
    if(el){ el.classList.add('lastpos'); setTimeout(()=>el.scrollIntoView({block:'center'}),50); }
  }
  document.getElementById('play').onclick=toggle;
  document.getElementById('restart').onclick=()=>speakFrom(0);
  app.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>setRate(+b.dataset.rate));
  app.querySelectorAll('[data-p]').forEach(el=>el.ondblclick=()=>speakFrom(+el.dataset.p)); // 點兩下從這段開始念
}
function route(){ const m=location.hash.match(/^#\/item\/(.+)$/); m?renderItem(decodeURIComponent(m[1])):renderList(); }
if(synth) synth.onvoiceschanged=()=>{};
window.addEventListener('hashchange',route); route();
