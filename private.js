// 日記的前端加密：日記以 PBKDF2-SHA256 + AES-256-GCM 加密存放在 content/private/。
// 未解鎖時看不到日記；在右下角「Aa」按「解鎖日記」輸入密碼後才會併入畫面。密碼只存在這支手機的 localStorage（diaryPass）。
(function () {
  const PASS_KEY = 'diaryPass';
  const INDEX = 'content/private/index.enc.json';
  const encPath = id => 'content/private/' + encodeURIComponent(id) + '.enc.json';
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const PUBLIC = (window.LIBRARY || []).slice();
  let unlocked = false;
  let diaries = [];          // 解密後的日記項目（和 library.js 的格式相同）
  let pass = null;           // 目前使用中的密碼（只在記憶體與 localStorage）
  let holding = false;       // 正在用記住的密碼靜默解鎖
  const texts = {};          // id -> 解密後的 markdown
  const listeners = [];

  const te = new TextEncoder(), td = new TextDecoder();
  function b64ToBytes(b) { const s = atob(String(b).replace(/\s/g, '')); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function bytesToB64(a) { let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }

  async function keyFor(pw, salt, iter, usage) {
    const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }
  async function decryptBlob(blob, pw) {
    const o = typeof blob === 'string' ? JSON.parse(blob) : blob;
    const salt = b64ToBytes(o.salt), iv = b64ToBytes(o.iv), ct = b64ToBytes(o.ct);
    const key = await keyFor(pw, salt, o.iter || 200000, 'decrypt');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return td.decode(pt);
  }
  async function encryptText(text, pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFor(pw, salt, 200000, 'encrypt');
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(text)));
    return JSON.stringify({ v: 1, alg: 'PBKDF2-SHA256-AES-256-GCM', iter: 200000, salt: bytesToB64(salt), iv: bytesToB64(iv), ct: bytesToB64(ct) }, null, 1) + '\n';
  }

  async function fetchText(url) {
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) { const e = new Error('http ' + r.status); e.status = r.status; throw e; }
    return r.text();
  }

  function isDiaryItem(x) { return x && String(x.category || '').trim() === '日記'; }
  function isDiaryId(id) { return /^diary-/.test(id) || diaries.some(d => d.id === id); }

  function sortLib(list) {
    return list.slice().sort((a, b) => {
      const ad = a.added || '', bd = b.added || '';
      if (ad !== bd) return ad < bd ? 1 : -1;
      return (b.addedOrder || 0) - (a.addedOrder || 0);
    });
  }
  function merge() { LIB = sortLib(PUBLIC.concat(diaries)); }
  function unmerge() { LIB = PUBLIC.slice(); }

  function reroute() {
    if (typeof route === 'function') route();
  }

  // 用密碼解開索引。密碼錯誤時丟出 wrong；網路或其他錯誤丟出原本的錯誤。
  async function unlockWith(pw, remember) {
    const blob = await fetchText(INDEX);
    let plain;
    try { plain = await decryptBlob(blob, pw); } catch { const e = new Error('wrong'); e.code = 'wrong'; throw e; }
    const list = JSON.parse(plain).filter(isDiaryItem);
    diaries = list;
    pass = pw;
    unlocked = true;
    for (const k of Object.keys(texts)) delete texts[k];
    if (remember) ls.set(PASS_KEY, pw);
    merge();
    updateButtons();
    return list;
  }

  function lock() {
    unlocked = false; pass = null; diaries = [];
    for (const k of Object.keys(texts)) delete texts[k];
    ls.del(PASS_KEY);
    // 日記的本機暫存也一起清掉
    try { Object.keys(localStorage).filter(k => /^mdpend:diary-/.test(k)).forEach(k => localStorage.removeItem(k)); } catch {}
    unmerge();
    if (typeof filter !== 'undefined' && filter === '日記') filter = '全部';
    updateButtons();
    const m = (location.hash || '').match(/^#\/item\/([^/]+)/);
    if (m && isDiaryId(decodeURIComponent(m[1]))) { reroute(); return; }
    if (typeof curId === 'string' && curId && isDiaryId(curId)) { location.hash = '#/'; return; }
    reroute();
  }

  async function diaryText(id) {
    if (!unlocked) throw new Error('locked');
    const blob = await fetchText(encPath(id));
    const t = await decryptBlob(blob, pass);
    texts[id] = t;
    return t;
  }

  function isLockedDiary(id) { return !unlocked && /^diary-/.test(id); }

  function renderLocked() {
    stop(); curId = null; hidePop();
    app.classList.remove('reader');
    app.innerHTML = `<a class="back" href="#/">‹ 回清單</a>
      <div class="locked"><p>這篇需要密碼才能閱讀。</p><button type="button" id="locked-unlock">輸入密碼解鎖</button></div>`;
    document.getElementById('locked-unlock').onclick = () => askPass();
  }

  // ---------- 密碼輸入框 ----------
  function askPass() {
    return new Promise(resolve => {
      const old = document.getElementById('pwbox'); if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'pwbox';
      box.innerHTML = `<div class="tok-title">輸入密碼解鎖日記</div>
        <input class="tok-in" type="password" autocomplete="current-password" aria-label="日記密碼">
        <div class="ed-bar"><button type="button" class="ed-save pw-ok">解鎖</button><button type="button" class="ed-cancel pw-no">取消</button></div>
        <div class="ed-msg" role="status"></div>`;
      document.body.appendChild(box);
      const inp = box.querySelector('.tok-in'), msg = box.querySelector('.ed-msg');
      const ok = box.querySelector('.pw-ok');
      const done = v => { box.remove(); resolve(v); };
      const go = async () => {
        const v = inp.value;
        if (!v) { msg.textContent = '請先輸入密碼'; return; }
        ok.disabled = true; msg.classList.remove('err'); msg.textContent = '解鎖中…';
        try {
          await unlockWith(v, true);
          done(true);
          reroute();
        } catch (e) {
          ok.disabled = false;
          msg.classList.add('err');
          msg.textContent = e && e.code === 'wrong' ? '密碼錯誤' : '目前無法解鎖，可能沒有網路，請稍後再試。';
        }
      };
      ok.onclick = go;
      inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      box.querySelector('.pw-no').onclick = () => done(false);
      setTimeout(() => inp.focus(), 50);
    });
  }

  function updateButtons() {
    document.querySelectorAll('#tb-diary').forEach(b => { b.textContent = unlocked ? '鎖定日記' : '解鎖日記'; });
  }
  function onRender() {
    const b = document.getElementById('tb-diary');
    if (!b) return;
    b.textContent = unlocked ? '鎖定日記' : '解鎖日記';
    b.onclick = () => { if (unlocked) lock(); else askPass(); };
  }
  // 清單頁沒有 Aa，解鎖入口只在閱讀頁；清單頁若要解鎖，可先開任一篇。鎖定畫面另有按鈕。

  function holdRoute() { return holding; }

  window.DiaryPrivate = {
    unlocked: () => unlocked,
    isDiaryId, isLockedDiary, renderLocked, diaryText, holdRoute, onRender,
    decryptBlob, encryptText, encPath,
    pass: () => pass,
    lock, askPass,
  };

  // 啟動：如果這支手機記住了密碼，先靜默解鎖再畫畫面
  const saved = ls.get(PASS_KEY);
  if (saved) {
    holding = true;
    unlockWith(saved, false).catch(e => {
      if (e && e.code === 'wrong') ls.del(PASS_KEY);
    }).then(() => {
      holding = false;
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reroute); else reroute();
    });
  }
})();
