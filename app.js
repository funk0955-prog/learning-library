// 學習庫：清單頁（#/）與內容頁（#/item/<id>），內容在 library.js（由 scripts/build.py 產生）
let LIB = window.LIBRARY || []; // 解鎖日記後，private.js 會把日記併進來
const app = document.getElementById('app');
const synth = window.speechSynthesis;
let rate = parseFloat(localStorage.getItem('rate') || '1');
let filter = '全部';
let sortMode = 'newest';
let queue = [], idx = 0, playing = false, paused = false, curId = null;
let viewedThisOpen = null;
let nowReading = -1;
let curChapter = null, curSection = null;
// 舊連結：同一本書曾經被拆成另一則時，導向原書的對應章節
const ALIASES = {
  'tsai-lan-art-creativity': { id: 'tsai-lan-art-of-money', ch: '第四章 藝術與創意' },
  'book-zhuanqian-huaqian-dream': { id: 'tsai-lan-art-of-money', ch: '第四章 藝術與創意', section: '花錢專家的夢' }
};

function chapterSlug(h){
  const m = String(h).match(/^第([一二三四五六七八九十百零〇\d]+)章/);
  if(m) return 'ch-' + m[1];
  return String(h).replace(/\s+/g, '-');
}
function itemHeadings(x){ return (x.sections || []).filter(s => s.heading).map(s => s.heading); }
function useChapterNav(x){
  const n = itemHeadings(x).length;
  const flag = x.chapters === 'true' || x.chapters === true;
  return (flag || x.type === 'book') && n >= 2;
}
function findChapterIndex(headings, q){
  if(!q) return 0;
  const exact = headings.findIndex(h => h === q || chapterSlug(h) === q);
  if(exact >= 0) return exact;
  const loose = headings.findIndex(h => h.includes(q) || q.includes(h));
  return loose >= 0 ? loose : 0;
}
function chapterHash(id, ch, section){
  let h = '#/item/' + encodeURIComponent(id);
  if(ch) h += '/' + encodeURIComponent(ch);
  if(section) h += '/' + encodeURIComponent(section);
  return h;
}
function aliasesFor(id){ return Object.keys(ALIASES).filter(k => ALIASES[k].id === id); }
function parsePos(id){
  const raw = localStorage.getItem('pos:' + id);
  if(!raw) return null;
  try {
    const o = JSON.parse(raw);
    if(o && typeof o === 'object' && ('ch' in o || 'p' in o)) return o;
  } catch {}
  const n = parseInt(raw, 10);
  return isNaN(n) ? null : { p: n };
}
function savePos(id, ch, p){
  if(ch) localStorage.setItem('pos:' + id, JSON.stringify({ ch, p: p || 0 }));
  else localStorage.setItem('pos:' + id, String(p || 0));
}

function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function pickVoice(){
  const vs = synth ? synth.getVoices() : [];
  return vs.find(v=>v.lang==='zh-TW') || vs.find(v=>/zh[-_]TW|Hant/i.test(v.lang)) || vs.find(v=>/^zh/i.test(v.lang)) || null;
}
function stop(){ if(synth) synth.cancel(); playing=false; paused=false; mark(-1); updateBtn(); }
function mark(i){ nowReading=i; document.querySelectorAll('[data-p]').forEach(el=>{ el.classList.toggle('reading', +el.dataset.p===i); if(i>=0) el.classList.remove('lastpos'); }); }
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
  if(curId) savePos(curId, curChapter, me);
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

function formatAdded(iso){
  if(!iso) return '';
  const p = String(iso).slice(0,10).split('-');
  if(p.length!==3) return '';
  const y=+p[0], m=+p[1], d=+p[2];
  if(!y||!m||!d) return '';
  return `${y}年${m}月${d}日收錄`;
}
function getViews(){
  try { return JSON.parse(localStorage.getItem('views')||'{}'); }
  catch { return {}; }
}
function viewCount(id){ return getViews()[id]||0; }
function viewLabel(n){ return n>0 ? `看過 ${n} 次` : '還沒看過'; }
function bumpView(id){
  const v = getViews();
  v[id] = (v[id]||0)+1;
  localStorage.setItem('views', JSON.stringify(v));
}
function itemMeta(x){
  const bits = [formatAdded(x.added), viewLabel(viewCount(x.id))].filter(Boolean);
  return bits.length ? `<div class="meta">${bits.map(esc).join(' · ')}</div>` : '';
}
function sortedItems(list){
  const copy = list.slice();
  if(sortMode==='least'){
    copy.sort((a,b)=>{
      const d = viewCount(a.id)-viewCount(b.id);
      if(d) return d;
      const ad = a.added||'', bd = b.added||'';
      if(ad!==bd) return ad<bd ? -1 : 1; // 看過次數相同時，較早收錄的在前
      return (a.addedOrder||0)-(b.addedOrder||0);
    });
  }
  // 「最新」沿用 library.js 已排好的收錄日期新到舊
  return copy;
}

function renderList(){
  stop(); curId=null; curChapter=null; curSection=null; viewedThisOpen=null; hidePop(); app.classList.remove('reader');
  const cats = ['全部', ...new Set(LIB.map(x=>x.category))];
  const items = sortedItems(LIB.filter(x=>filter==='全部'||x.category===filter));
  const heading = sortMode==='least' ? '最少看過' : '最新';
  app.innerHTML = `<h1>小詹的學習庫</h1><div class="muted">${LIB.length} 份筆記，書與短影片</div>
  <div class="filters">${cats.map(c=>`<button class="${c===filter?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div class="filters sorts">${['newest','least'].map(s=>`<button class="${s===sortMode?'on':''}" data-sort="${s}">${s==='newest'?'最新':'最少看過'}</button>`).join('')}</div>
  <h2 class="listhead">${heading}</h2>
  ${items.map(x=>`<a class="item" href="#/item/${x.id}">${x.cover?`<img src="${x.cover}" alt="">`:''}<div><div class="t">${esc(x.title)}</div><div class="muted">${esc(x.type==='video'?'短影片':'書')} · ${esc(x.author||'')} · ${esc(x.category)}</div>${itemMeta(x)}${x.blurb?`<div class="muted">${esc(x.blurb)}</div>`:''}</div></a>`).join('')}`;
  app.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;renderList();});
  app.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{sortMode=b.dataset.sort;renderList();});
}
// ===== 閱讀頁：分段、粗體、朗讀單元、紅線、字級 =====
let MAXU = 120, HARDU = 150; // 每個朗讀／反白單元的字數上限（句子盡量不拆）；字放大時會自動縮短，讓一個單元不超過半個畫面
function limitsFor(t){ MAXU = Math.max(40, Math.round(120 / Math.pow(Math.max(1, t), 1.8))); HARDU = Math.round(MAXU * 1.25); }
let blocks = [];              // 每個區塊：{tag, text, bolds, units, hlable}
let hls = {};                 // 區塊編號 -> [[起, 迄, 文字], ...]（紅線）
let ts = parseFloat(localStorage.getItem('ts') || '1');
let drawClickAt = 0, drawMode = false, lastSel = [], selTimer = null, popTarget = null;

function parseInline(raw){
  let text = '', bolds = [], last = 0, m;
  const re = /\*\*([^*]+?)\*\*/g;
  while((m = re.exec(raw))){
    text += raw.slice(last, m.index).replace(/\*\*/g, ''); // 落單的 ** 拿掉
    const s = text.length; text += m[1]; bolds.push([s, text.length]);
    last = re.lastIndex;
  }
  text += raw.slice(last).replace(/\*\*/g, '');
  return {text, bolds};
}
// 把一段文字切成朗讀單元 [[s,e],...]，涵蓋整段；先依 。！？； 斷句，再把短句併到約 MAXU 字，太長的句子在逗號處再切
function splitUnits(t){
  const sents = []; let s = 0;
  for(let i = 0; i < t.length; i++){
    if('。！？；\n'.includes(t[i])){
      while(i + 1 < t.length && '」』）)”"。！？'.includes(t[i+1])) i++;
      sents.push([s, i+1]); s = i+1;
    }
  }
  if(s < t.length) sents.push([s, t.length]);
  const pieces = [];
  for(const [a, e] of sents){
    if(e - a <= HARDU){ pieces.push([a, e]); continue; }
    let ps = a;
    for(let i = a; i < e; i++){
      const c = t[i];
      if(('，、：,'.includes(c) && i + 1 - ps >= MAXU * 0.6 && i + 1 - ps <= HARDU) || i + 1 - ps >= HARDU){
        pieces.push([ps, i+1]); ps = i+1;
      }
    }
    if(ps < e) pieces.push([ps, e]);
  }
  const units = []; let cs = null, ce = null;
  for(const [a, e] of pieces){
    if(cs !== null && e - cs > MAXU){ units.push([cs, ce]); cs = null; }
    if(cs === null) cs = a;
    ce = e;
  }
  if(cs !== null) units.push([cs, ce]);
  return units;
}
function runsHTML(b, s, e, hl){
  const cuts = new Set([s, e]);
  for(const [x, y] of b.bolds){ if(x > s && x < e) cuts.add(x); if(y > s && y < e) cuts.add(y); }
  for(const h of hl){ if(h[0] > s && h[0] < e) cuts.add(h[0]); if(h[1] > s && h[1] < e) cuts.add(h[1]); }
  const pts = [...cuts].sort((x, y) => x - y);
  let html = '';
  for(let i = 0; i < pts.length - 1; i++){
    const a = pts[i], z = pts[i+1];
    let seg = esc(b.text.slice(a, z));
    if(b.bolds.some(([x, y]) => x <= a && z <= y)) seg = `<strong>${seg}</strong>`;
    const h = hl.find(h => h[0] <= a && z <= h[1]);
    if(h) seg = `<mark class="hl" data-h="${h[0]}">${seg}</mark>`;
    html += seg;
  }
  return html;
}
function blockHTML(b, hl){
  hl = hl || [];
  return b.units.map(u => {
    const inner = runsHTML(b, u.s, u.e, hl);
    return u.p >= 0 ? `<span class="u" data-p="${u.p}">${inner}</span>` : inner;
  }).join('');
}
function addBlock(tag, raw, opts){
  opts = opts || {};
  const bi = blocks.length;
  const {text, bolds} = parseInline(raw);
  const units = splitUnits(text).map(([s, e]) => ({s, e, p: -1}));
  blocks.push({tag, text, bolds, units, hlable: opts.hlable !== false, ch: opts.ch});
  return bi;
}
function rebuildQueue(visibleCh){
  queue = [];
  for(const b of blocks){
    const vis = visibleCh == null || b.ch === 'meta' || b.ch === visibleCh;
    for(const u of b.units){
      const t = b.text.slice(u.s, u.e);
      if(vis && t.trim()){ u.p = queue.length; queue.push({text: t.replace(/\s+/g, ' ').trim()}); }
      else u.p = -1;
    }
  }
}
function applyHLBag(raw){
  let added = false;
  for(const k of Object.keys(raw || {})){
    for(const trip of raw[k]){
      const s = trip[0], e = trip[1], t = trip[2];
      if(t == null) continue;
      let placed = false;
      let bi = +k, b = blocks[bi];
      if(b && b.text.slice(s, e) === t){ (hls[bi] = hls[bi] || []).push([s, e, t]); placed = true; }
      else {
        for(let j = 0; j < blocks.length; j++){
          const at = blocks[j].hlable ? blocks[j].text.indexOf(t) : -1;
          if(at >= 0){ (hls[j] = hls[j] || []).push([at, at + t.length, t]); placed = true; break; }
        }
      }
      if(placed) added = true;
    }
  }
  return added;
}
function loadHL(id, alsoIds){
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem('hl:' + id) || '{}') || {}; } catch { raw = {}; }
  hls = {};
  applyHLBag(raw);
  let merged = false;
  (alsoIds || []).forEach(oid => {
    let extra = null;
    try { extra = JSON.parse(localStorage.getItem('hl:' + oid) || 'null'); } catch { extra = null; }
    if(extra && typeof extra === 'object') merged = applyHLBag(extra) || merged;
  });
  if(merged) saveHL(); // 把舊則的紅線併進這本書
}
function saveHL(){
  const out = {};
  for(const k of Object.keys(hls)) if(hls[k].length) out[k] = hls[k];
  if(Object.keys(out).length) localStorage.setItem('hl:' + curId, JSON.stringify(out));
  else localStorage.removeItem('hl:' + curId);
}
function refreshBlock(bi){
  const el = app.querySelector(`[data-b="${bi}"]`); if(!el) return;
  el.innerHTML = blockHTML(blocks[bi], hls[bi]);
  bindUnits(el);
  if(nowReading >= 0) mark(nowReading);
}
function addHL(bi, s, e){
  const b = blocks[bi]; if(!b || !b.hlable) return;
  while(s < e && /\s/.test(b.text[s])) s++;
  while(e > s && /\s/.test(b.text[e-1])) e--;
  if(e <= s) return;
  const list = (hls[bi] || []).map(h => [h[0], h[1]]); list.push([s, e]);
  list.sort((x, y) => x[0] - y[0]);
  const merged = [];
  for(const r of list){
    const l = merged[merged.length - 1];
    if(l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice());
  }
  hls[bi] = merged.map(([x, y]) => [x, y, b.text.slice(x, y)]);
  saveHL(); refreshBlock(bi);
}
function removeHL(bi, s){
  hls[bi] = (hls[bi] || []).filter(h => h[0] !== s);
  saveHL(); refreshBlock(bi);
}
function offsetIn(el, node, off){
  const r = document.createRange(); r.selectNodeContents(el); r.setEnd(node, off); return r.toString().length;
}
function selToRanges(){
  const sel = window.getSelection();
  if(!sel || sel.rangeCount === 0 || sel.isCollapsed) return [];
  const r = sel.getRangeAt(0), out = [];
  app.querySelectorAll('[data-b]').forEach(el => {
    if(!r.intersectsNode(el)) return;
    const bi = +el.dataset.b, b = blocks[bi]; if(!b || !b.hlable) return;
    const s = el.contains(r.startContainer) ? offsetIn(el, r.startContainer, r.startOffset) : 0;
    const e = el.contains(r.endContainer) ? offsetIn(el, r.endContainer, r.endOffset) : b.text.length;
    if(e > s) out.push([bi, s, e]);
  });
  return out;
}
function sentenceAt(text, off){
  const stops = '。！？；\n';
  let s = off; while(s > 0 && !stops.includes(text[s-1])) s--;
  let e = off; while(e < text.length && !stops.includes(text[e])) e++;
  if(e < text.length) e++;
  while(e < text.length && '」』）)”"'.includes(text[e])) e++;
  return [s, e];
}
function caretAt(x, y){
  if(document.caretRangeFromPoint){ const r = document.caretRangeFromPoint(x, y); return r ? {node: r.startContainer, off: r.startOffset} : null; }
  if(document.caretPositionFromPoint){ const p = document.caretPositionFromPoint(x, y); return p ? {node: p.offsetNode, off: p.offset} : null; }
  return null;
}
function hint(msg){
  const h = document.getElementById('tb-hint'); if(!h) return;
  h.textContent = msg; h.classList.add('flash'); clearTimeout(hint.t);
  hint.t = setTimeout(() => { h.classList.remove('flash'); setHint(); }, 2200);
}
function setHint(){
  const h = document.getElementById('tb-hint'); if(!h) return;
  h.textContent = drawMode ? '畫線模式：點一下文字，整句畫紅線；或長按選字，再按「畫紅線」。點紅線可移除。' : '長按選字後按「畫紅線」；或開啟畫線模式，點一句就畫。點紅線可移除。';
}
function showPop(markEl){
  hidePop();
  const pop = document.createElement('div'); pop.id = 'pop';
  pop.innerHTML = '<button data-act="rm">移除紅線</button><button data-act="no">取消</button>';
  document.body.appendChild(pop);
  const r = markEl.getBoundingClientRect();
  const w = pop.offsetWidth, vw = window.innerWidth;
  let left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
  let top = r.top - pop.offsetHeight - 8; if(top < 8) top = r.bottom + 8;
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  popTarget = {bi: +markEl.closest('[data-b]').dataset.b, s: +markEl.dataset.h};
}
function hidePop(){ const p = document.getElementById('pop'); if(p) p.remove(); popTarget = null; }
function applyTextSize(keepAnchor){
  ts = Math.min(1.7, Math.max(0.8, Math.round(ts * 100) / 100));
  localStorage.setItem('ts', ts);
  app.style.setProperty('--ts', ts);
  const lab = document.getElementById('tb-size'); if(lab) lab.textContent = Math.round(ts * 100) + '%';
  if(keepAnchor){
    const before = MAXU; limitsFor(ts);
    if(MAXU !== before){ renderItem(curId, true); return; } // 單元長度要跟著字級改，重排一次（紅線與位置保留）
    const el = document.querySelector(`[data-p="${nowReading >= 0 ? nowReading : visibleStart()}"]`);
    if(el) el.scrollIntoView({block: 'center'});
  }
  setPlayerH();
}
function setPlayerH(){ const pl = document.querySelector('.player'); if(pl) document.documentElement.style.setProperty('--ph', pl.offsetHeight + 'px'); }
function bindUnits(root){
  root.querySelectorAll('[data-p]').forEach(el => el.ondblclick = () => { if(drawMode || (window.KBEdit && KBEdit.busy())) return; if(window.KBEdit && KBEdit.scheduleSpeak) KBEdit.scheduleSpeak(+el.dataset.p); else speakFrom(+el.dataset.p); }); // 點兩下從這段開始念
}
function renderItem(id, keep, opts){
  opts = opts || {};
  const wasOpen = keep && !document.getElementById('tb').hidden, wasDraw = keep && drawMode;
  const anchor = keep ? (nowReading >= 0 ? nowReading : visibleStart()) : -1;
  if(keep) savePos(id, curChapter, anchor);
  limitsFor(ts);
  stop(); curId = id; hidePop(); drawMode = false; lastSel = [];
  let x = LIB.find(i => i.id === id);
  if(!x && window.DiaryPrivate && DiaryPrivate.isLockedDiary(id)){ DiaryPrivate.renderLocked(id); return; }
  if(!x){ location.hash = '#/'; return; }
  const editedSecs = window.KBEdit && KBEdit.sectionsFor(id);
  if(editedSecs) x = Object.assign({}, x, {sections: editedSecs}); // 手機上改過、網站還沒重新產生的版本
  if(viewedThisOpen !== id){ viewedThisOpen = id; bumpView(id); }
  const headings = itemHeadings(x);
  const nav = useChapterNav(x);
  let chName = opts.chapter;
  const savedPos = parsePos(id);
  if(!chName && keep && curChapter) chName = curChapter;
  if(!chName && nav && savedPos && savedPos.ch) chName = savedPos.ch;
  if(!chName && nav) chName = headings[0];
  const chIndex = nav ? findChapterIndex(headings, chName) : null;
  curChapter = nav ? headings[chIndex] : null;
  curSection = opts.section || null;
  if(nav && curChapter && !opts.chapter && !keep){
    history.replaceState(null, '', location.pathname + location.search + chapterHash(id, curChapter));
  }
  queue = []; idx = 0; blocks = []; nowReading = -1;
  const parts = [];
  let list = null; // {ordered, start, items:[html], ch}
  const visible = (ci) => !nav || ci === 'meta' || ci === chIndex;
  const flush = () => {
    if(!list) return;
    if(visible(list.ch)) parts.push(`<${list.ordered ? 'ol' : 'ul'}${list.ordered && list.start > 1 ? ` start="${list.start}"` : ''}>${list.items.join('')}</${list.ordered ? 'ol' : 'ul'}>`);
    list = null;
  };
  const emit = (tag, raw, ci) => {
    flush();
    const bi = addBlock(tag, raw, {ch: ci});
    if(visible(ci)) parts.push(`<${tag} data-b="${bi}">@@${bi}@@</${tag}>`);
  };
  let html = `<a class="back" href="#/">‹ 回清單</a>`;
  if(x.cover) html += `<div><img class="cover" src="${x.cover}" alt="${esc(x.title)} 封面"></div>`;
  const tb = addBlock('h1', x.title, {hlable: false, ch: 'meta'});
  html += `<h1 data-b="${tb}">@@${tb}@@</h1><div class="muted">${esc(x.author || '')}${x.source ? ' · ' + esc(x.source) : ''}</div>` + itemMeta(x);
  if(nav){
    html += `<nav class="chnav" aria-label="章節"><div class="chnav-track">${
      headings.map((h, i) => `<button type="button" data-ch="${esc(h)}" class="${i === chIndex ? 'on' : ''}">${esc(h)}</button>`).join('')
    }<span class="chnav-end" aria-hidden="true"></span></div></nav>`;
  }
  x.sections.forEach((sec, si) => {
    const ci = nav ? si : null;
    if(sec.heading) emit('h2', sec.heading, ci);
    for(const p of sec.paragraphs){
      let m;
      if((m = p.match(/^(#{3,4})\s+(.+)$/))) { emit(m[1].length === 3 ? 'h3' : 'h4', m[2], ci); continue; }
      const lines = p.split('\n');
      const lm = lines.map(l => l.match(/^(?:(\d+)[.．、]\s*|[-*•]\s+)(.*)$/));
      if(lines.length > 1 && lm.every(Boolean)){
        const ordered = !!lm[0][1];
        flush(); list = {ordered, start: ordered ? +lm[0][1] : 1, items: [], ch: ci};
        for(const mm of lm){
          const bi = addBlock('li', mm[2], {ch: ci});
          list.items.push(`<li data-b="${bi}">@@${bi}@@</li>`);
        }
        flush(); continue;
      }
      emit('p', p, ci);
    }
  });
  flush();
  rebuildQueue(nav ? chIndex : null);
  loadHL(id, aliasesFor(id));
  html += parts.join('');
  html = html.replace(/@@(\d+)@@/g, (_, bi) => blockHTML(blocks[+bi], hls[+bi]));
  html += `<div class="player"><button id="play" class="main">播放</button>${[1, 1.25, 1.5, 1.75, 2].map(r => `<button data-rate="${r}" class="${r === rate ? 'on' : ''}">${r}x</button>`).join('')}<button id="restart">從頭</button></div>`;
  const clearLab = nav ? '清除本章紅線' : '清除本篇紅線';
  html += `<button id="fab" aria-label="閱讀工具">Aa</button>
<div id="tb" hidden>
  <div class="tbrow"><span class="tbl">字大小</span><button id="tb-minus" aria-label="縮小字">A−</button><span id="tb-size">100%</span><button id="tb-plus" aria-label="放大字">A＋</button></div>
  <div class="tbrow"><button id="tb-mode">畫線模式：關</button><button id="tb-draw" class="red">畫紅線</button></div>
  <div id="tb-hint" class="tbhint"></div>
  <div class="tbrow"><button id="tb-clear" class="quiet">${clearLab}</button><button id="tb-close" class="quiet">收起</button></div>
  <div class="tbrow tbedit"><span class="tbl" id="tb-token-lab">修改文字：點三下段落</span><button id="tb-token" class="quiet">設定權杖</button></div>
  <div class="tbrow tbdiary"><button id="tb-diary" class="quiet">解鎖日記</button></div>
</div>`;
  app.classList.add('reader');
  app.innerHTML = html; window.scrollTo(0, 0);
  bindUnits(app); applyTextSize(false); setHint();
  if(!keep){
    if(curSection){
      const el = [...app.querySelectorAll('h2,h3,h4')].find(h => h.textContent.trim() === curSection);
      if(el) setTimeout(() => el.scrollIntoView({block: 'start'}), 50);
    } else if(savedPos && savedPos.p > 0 && savedPos.p < queue.length && (!nav || savedPos.ch === curChapter)){
      idx = savedPos.p;
      const el = document.querySelector(`[data-p="${idx}"]`);
      if(el){ el.classList.add('lastpos'); setTimeout(() => el.scrollIntoView({block: 'center'}), 50); }
    }
  }
  document.getElementById('play').onclick = toggle;
  document.getElementById('restart').onclick = () => speakFrom(0);
  app.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => setRate(+b.dataset.rate));
  if(nav){
    app.querySelectorAll('.chnav button').forEach(b => {
      b.onclick = () => {
        if(b.dataset.ch === curChapter) return;
        location.hash = chapterHash(id, b.dataset.ch);
      };
    });
    const on = app.querySelector('.chnav button.on');
    const track = app.querySelector('.chnav-track');
    if(on && track){
      const tr = track.getBoundingClientRect();
      const br = on.getBoundingClientRect();
      const pad = 12;
      if(br.right > tr.right - pad) track.scrollLeft += br.right - (tr.right - pad);
      else if(br.left < tr.left + pad) track.scrollLeft -= (tr.left + pad) - br.left;
    }
  }
  // 閱讀工具
  const fab = document.getElementById('fab'), box = document.getElementById('tb');
  const noFocus = b => { b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('touchstart', e => { if(e.cancelable){ e.preventDefault(); drawClickAt = Date.now(); b.click(); } }, {passive: false}); };
  fab.onclick = () => { box.hidden = !box.hidden; fab.classList.toggle('open', !box.hidden); setPlayerH(); };
  document.getElementById('tb-close').onclick = () => { box.hidden = true; fab.classList.remove('open'); };
  document.getElementById('tb-minus').onclick = () => { ts -= 0.1; applyTextSize(true); };
  document.getElementById('tb-plus').onclick = () => { ts += 0.1; applyTextSize(true); };
  document.getElementById('tb-mode').onclick = () => {
    drawMode = !drawMode; app.classList.toggle('drawing', drawMode);
    document.getElementById('tb-mode').textContent = '畫線模式：' + (drawMode ? '開' : '關');
    document.getElementById('tb-mode').classList.toggle('on', drawMode); setHint();
  };
  document.getElementById('tb-draw').onclick = ev => {
    if(ev && ev.isTrusted && Date.now() - drawClickAt < 700) return; // 已由 touchstart 處理過，後面補來的原生 click 略過
    const rs = selToRanges(); const use = rs.length ? rs : lastSel;
    if(!use.length){ hint('請先長按選取要畫線的文字'); return; }
    use.forEach(([bi, s, e]) => addHL(bi, s, e));
    lastSel = []; const sel = window.getSelection(); if(sel) sel.removeAllRanges();
    hint('已畫紅線');
  };
  document.getElementById('tb-clear').onclick = () => {
    const keys = Object.keys(hls).filter(k => hls[k].length && (!nav || blocks[+k].ch === chIndex));
    if(!keys.length){ hint(nav ? '本章還沒有紅線' : '這篇還沒有紅線'); return; }
    if(!confirm(nav ? '清除本章所有紅線？' : '清除這篇所有紅線？')) return;
    keys.forEach(k => { delete hls[k]; refreshBlock(+k); });
    saveHL(); hint('已清除');
  };
  noFocus(document.getElementById('tb-draw')); // 只有「畫紅線」要保住選取範圍
  if(window.KBEdit) KBEdit.onRender(id);
  if(window.DiaryPrivate) DiaryPrivate.onRender();
  if(keep){
    if(wasOpen) fab.click();
    if(wasDraw) document.getElementById('tb-mode').click();
    document.querySelectorAll('.lastpos').forEach(e => e.classList.remove('lastpos'));
    const el = document.querySelector(`[data-p="${anchor}"]`); if(el) setTimeout(() => el.scrollIntoView({block: 'center'}), 30);
  }
}
// 全頁共用事件：點紅線→移除；畫線模式下點一句→整句畫線；選字時記住選取範圍
document.addEventListener('click', e => {
  if(!curId) return;
  const t = e.target;
  const pop = t.closest && t.closest('#pop');
  if(pop){
    const act = t.dataset && t.dataset.act;
    if(act === 'rm' && popTarget) removeHL(popTarget.bi, popTarget.s);
    hidePop(); return;
  }
  const had = !!popTarget; hidePop();
  if(t.closest && t.closest('#tb, #fab, .player, .back, .chnav')) return;
  const sel = window.getSelection();
  if(sel && !sel.isCollapsed) return; // 正在選字，不處理
  const mk = t.closest && t.closest('mark.hl');
  if(mk){ if(!had) showPop(mk); return; }
  if(!drawMode) return;
  const blk = t.closest && t.closest('[data-b]'); if(!blk) return;
  const bi = +blk.dataset.b; if(!blocks[bi] || !blocks[bi].hlable) return;
  const c = caretAt(e.clientX, e.clientY);
  if(!c || !blk.contains(c.node)) return;
  const off = offsetIn(blk, c.node, c.off);
  const [s, e2] = sentenceAt(blocks[bi].text, Math.min(off, blocks[bi].text.length - 1));
  addHL(bi, s, e2);
});
document.addEventListener('selectionchange', () => {
  if(!curId) return;
  const rs = selToRanges();
  if(rs.length){ lastSel = rs; clearTimeout(selTimer); }
  else { clearTimeout(selTimer); selTimer = setTimeout(() => { lastSel = []; }, 1500); } // iOS 點按鈕時選取會先被取消，留一小段時間給按鈕用
});
window.addEventListener('resize', setPlayerH);

function route(){
  const m = (location.hash || '').match(/^#\/item\/(.+)$/);
  if(!m){ renderList(); return; }
  if(window.DiaryPrivate && DiaryPrivate.holdRoute()) return; // 正在靜默解鎖日記，等一下再畫
  const segs = m[1].split('/').map(seg => { try { return decodeURIComponent(seg); } catch { return seg; } });
  const alias = ALIASES[segs[0]];
  if(alias){ location.replace(chapterHash(alias.id, alias.ch, alias.section)); return; }
  renderItem(segs[0], false, { chapter: segs[1], section: segs[2] });
}
if(synth) synth.onvoiceschanged=()=>{};
window.addEventListener('hashchange',route); route();
