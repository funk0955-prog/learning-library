// 點三下修改文字：把一段變成可編輯的文字框，儲存時用 GitHub contents API 把修改 commit 到
// 網站 repo 的 content/items/<id>.md（原稿副本）。權杖只存在這支手機的 localStorage，不會寫進程式。
(function () {
  const REPO = 'funk0955-prog/learning-library';
  const BRANCH = 'main';
  // 在本機測試時改用測試伺服器；正式網站（github.io）一律用 GitHub
  const LOCAL = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  const API = (LOCAL ? location.origin + '/api' : 'https://api.github.com') + '/repos/' + REPO + '/contents/';
  const TOKEN_KEY = 'ghEditToken';
  const pendKey = id => 'mdpend:' + id;
  const MD = window.MDEdit;

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const getToken = () => (ls.get(TOKEN_KEY) || '').trim();

  // ---------- 本機暫存的修改後原稿 ----------
  const pending = {};   // id -> {text, base}
  const remote = {};    // id -> 網站上的原稿（這次開啟時抓到的）
  function loadPending(id) {
    if (pending[id] !== undefined) return pending[id];
    let v = null;
    try { v = JSON.parse(ls.get(pendKey(id)) || 'null'); } catch { v = null; }
    if (v && v.enc) return null; // 日記的暫存是加密的，要等解密（見 loadPendingAsync）
    pending[id] = v && typeof v.text === 'string' ? v : null;
    return pending[id];
  }
  async function loadPendingAsync(id) {
    let v = null;
    try { v = JSON.parse(ls.get(pendKey(id)) || 'null'); } catch { v = null; }
    if (v && v.enc && DP() && DP().unlocked()) {
      try {
        const pw = DP().pass();
        pending[id] = { text: await DP().decryptBlob(v.text, pw), base: await DP().decryptBlob(v.base, pw) };
      } catch { pending[id] = null; ls.del(pendKey(id)); }
    }
    return pending[id];
  }
  function savePending(id, text, base) {
    pending[id] = { text, base };
    if (isDiary(id) && DP() && DP().unlocked()) {
      const pw = DP().pass();
      Promise.all([DP().encryptText(text, pw), DP().encryptText(base, pw)]).then(([t, b]) => {
        if (pending[id] && pending[id].text === text) ls.set(pendKey(id), JSON.stringify({ enc: true, text: t, base: b }));
      });
      return;
    }
    ls.set(pendKey(id), JSON.stringify(pending[id]));
  }
  function clearPending(id) { pending[id] = null; ls.del(pendKey(id)); }

  // 畫面上要用的原稿：手機剛存的版本優先；否則用網站上的原稿（library.js 要等重新產生才會更新）
  function currentText(id) {
    const p = loadPending(id);
    const r = remote[id];
    if (p && (r == null || r === p.base || r === p.text)) return p.text;
    return r || null;
  }
  function sectionsFor(id) {
    const t = currentText(id);
    if (!t) return null;
    try { return MD.sectionsOf(t); } catch { return null; }
  }

  const DP = () => window.DiaryPrivate;
  const isDiary = id => !!(DP() && DP().isDiaryId(id));
  async function fetchRemote(id) {
    if (isDiary(id)) return await DP().diaryText(id); // 日記：抓加密檔並解密
    const r = await fetch('content/items/' + encodeURIComponent(id) + '.md?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.text();
  }

  // 打開一篇時，背景抓網站上的原稿，決定本機暫存還要不要留
  async function refreshRemote(id) {
    if (isDiary(id)) {
      if (!(DP() && DP().unlocked())) return;
      const before = pending[id];
      await loadPendingAsync(id);
      if (pending[id] && pending[id] !== before && curId === id) rerender(id);
    }
    let text;
    try { text = await fetchRemote(id); } catch { return; }
    if (curId !== id) { remote[id] = text; return; }
    remote[id] = text;
    const p = loadPending(id);
    if (p) {
      if (text === p.text) clearPending(id);                       // 網站已經是修改後的版本
      else if (text !== p.base) clearPending(id);                  // 網站上的原稿又被別處改過：以網站為準
    }
    const want = currentText(id);
    const shown = shownText[id];
    if ((want || null) !== (shown || null)) rerender(id);
  }

  function keepScrollRender(id) {
    const y = window.scrollY;
    renderItem(id, true);
    window.scrollTo(0, y);
    setTimeout(() => { if (curId === id) window.scrollTo(0, y); }, 80); // renderItem 會延遲捲到上次位置，這裡蓋回去
  }
  const shownText = {};
  function rerender(id) {
    if (curId !== id || editing) return;
    keepScrollRender(id);
  }

  // ---------- 點三下 ----------
  let taps = [], editing = null, tokenWaiter = null;
  // 點兩下之後等一下，看會不會有第三下；有第三下就改成開編輯框，不開始朗讀
  let speakTimer = null, lastTapAt = 0;
  function busy() { return !!editing || !!tokenWaiter; }
  function scheduleSpeak(p) {
    clearTimeout(speakTimer);
    speakTimer = setTimeout(() => { speakTimer = null; if (!editing && !tokenWaiter && taps.length < 3) speakFrom(p); }, 320);
  }

  function blockAt(target) {
    if (!target || !target.closest) return null;
    if (target.closest('.player, #tb, #fab, .back, .chnav, #ed, #tok, a, button')) return null;
    const el = target.closest('[data-b]');
    if (!el || !app.contains(el)) return null;
    const bi = +el.dataset.b;
    if (!blocks[bi] || blocks[bi].tag === 'h1') return null; // 標題不在這裡改
    return el;
  }

  app.addEventListener('click', e => {
    if (!curId || editing || tokenWaiter) return;
    const el = blockAt(e.target);
    const now = Date.now();
    if (!el) { taps = []; return; }
    const bi = +el.dataset.b;
    taps = taps.filter(t => now - t.t < 600 && t.bi === bi && Math.hypot(t.x - e.clientX, t.y - e.clientY) < 40);
    taps.push({ t: now, bi, x: e.clientX, y: e.clientY });
    lastTapAt = now;
    if (taps.length >= 3) {
      taps = [];
      clearTimeout(speakTimer); speakTimer = null;
      e.preventDefault();
      openEditor(bi, el);
    }
  }, true);
  // 捲動就不算點
  let tsY = 0, tsX = 0;
  app.addEventListener('touchstart', e => { if (e.touches[0]) { tsX = e.touches[0].clientX; tsY = e.touches[0].clientY; } }, { passive: true });
  app.addEventListener('touchmove', e => {
    if (e.touches[0] && Math.hypot(e.touches[0].clientX - tsX, e.touches[0].clientY - tsY) > 12) taps = [];
  }, { passive: true });

  // ---------- 編輯框 ----------
  function autosize(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 4) + 'px'; }

  async function openEditor(bi, el) {
    const id = curId;
    stop();
    const sel = window.getSelection(); if (sel) sel.removeAllRanges();
    hidePop();
    // 取得這篇目前的原稿：先用畫面上正在顯示的版本，再盡量抓網站上最新的
    const p = loadPending(id);
    let text = p ? p.text : (remote[id] || null);
    try {
      const t = await fetchRemote(id);
      remote[id] = t;
      if (p && t !== p.text && t !== p.base) { clearPending(id); text = t; rerender(id); toast('這篇在別處更新過，已換成最新內容，請再點三下。'); return; }
      if (!p) text = t;
    } catch (err) {
      if (text == null) { toast('目前拿不到這篇的原稿，可能沒有網路，或網站還沒更新。'); return; }
    }
    if (curId !== id) return;
    const src = MD.blocksOf(text);
    const k = bi - 1; // blocks[0] 是標題
    if (k < 0 || k >= src.length) { toast('這一段目前不能修改，請重新整理頁面後再試。'); return; }
    // 確認對得上畫面上的文字
    const shown = blocks[bi].text.replace(/\s+/g, '');
    const mine = src[k].raw.replace(/\*\*/g, '').replace(/^#{3,4}\s+/, '').replace(/\s+/g, '');
    if (shown !== mine) { toast('這一段和原稿對不上，請重新整理頁面後再試。'); return; }

    const holder = document.createElement('div');
    holder.id = 'ed';
    holder.className = 'ed ed-' + el.tagName.toLowerCase();
    holder.innerHTML = `<textarea class="ed-ta" aria-label="修改這一段"></textarea>
      <div class="ed-bar"><button type="button" class="ed-save">儲存</button><button type="button" class="ed-cancel">取消</button><button type="button" class="ed-del">刪除這段</button></div>
      <div class="ed-msg" role="status"></div>`;
    const tag = el.tagName.toLowerCase();
    if (tag === 'li') {
      const list = el.parentElement;
      const only = list.children.length === 1;
      if (only) list.replaceWith(holder); else el.replaceWith(holder);
      holder._list = only ? null : list;
    } else el.replaceWith(holder);
    const ta = holder.querySelector('.ed-ta');
    ta.value = src[k].edit;
    autosize(ta);
    ta.addEventListener('input', () => autosize(ta));
    editing = { id, bi, k, text, kind: src[k].kind, orig: src[k].edit, holder, ta };
    holder.querySelector('.ed-save').onclick = () => save(false);
    holder.querySelector('.ed-cancel').onclick = () => closeEditor();
    holder.querySelector('.ed-del').onclick = () => { if (confirm('刪除這一段？')) save(true); };
    ta.focus({ preventScroll: true });
    holder.scrollIntoView({ block: 'nearest' });
  }

  function closeEditor() {
    if (!editing) return;
    const id = editing.id;
    editing = null;
    rerenderForce(id);
  }
  function rerenderForce(id) { keepScrollRender(id); }

  function msg(t, isErr) {
    if (!editing) return;
    const m = editing.holder.querySelector('.ed-msg');
    m.textContent = t || '';
    m.classList.toggle('err', !!isErr);
  }

  async function save(del) {
    if (!editing) return;
    const ed = editing;
    const val = ed.ta.value;
    if (!del && val === ed.orig) { closeEditor(); return; }
    if (!del && !val.trim()) del = true;
    let token = getToken();
    if (!token) {
      token = await askToken(false);
      if (!token) { msg('沒有設定權杖，這次沒有儲存。'); return; }
    }
    const btns = ed.holder.querySelectorAll('button');
    btns.forEach(b => b.disabled = true);
    msg('儲存中…');
    try {
      const res = await commit(ed, val, del, token);
      if (editing === ed) {
        savePending(ed.id, res.text, res.base);
        editing = null;
        rerenderForce(ed.id);
        toast('已儲存');
      }
    } catch (err) {
      btns.forEach(b => b.disabled = false);
      msg(errText(err), true);
    }
  }

  function errText(err) {
    if (err && err.code === 'auth') return '權杖無效或沒有權限。請到右下角「Aa」重新設定權杖，修改的文字還在這裡。';
    if (err && err.code === 'conflict') return '這篇剛剛在別處被改過，這一段的位置對不上了。請複製你改的文字，按取消，重新整理後再改。';
    if (err && err.code === 'decrypt') return '這篇日記解不開，請重新整理頁面後再試。';
    if (err && err.code === 'missing') return '網站上找不到這篇的原稿，暫時不能儲存。';
    if (err && err.code === 'limit') return 'GitHub 暫時限制了請求次數，請稍後再試。修改的文字還在這裡。';
    return '沒有儲存成功，可能是網路不通。修改的文字還在這裡，可以再按一次儲存。';
  }

  const E = code => Object.assign(new Error(code), { code });

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64decode(b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  async function api(path, token, opts) {
    opts = opts || {};
    let r;
    try {
      r = await fetch(API + path, {
        method: opts.method || 'GET',
        cache: 'no-store',
        headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token }, opts.body ? { 'Content-Type': 'application/json' } : {}),
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
    } catch { throw E('net'); }
    return r;
  }

  const repoPath = id => isDiary(id) ? 'content/private/' + encodeURIComponent(id) + '.enc.json' : 'content/items/' + encodeURIComponent(id) + '.md';
  async function getFile(id, token) {
    const r = await api(repoPath(id) + '?ref=' + BRANCH + '&t=' + Date.now(), token);
    if (r.status === 401) throw E('auth');
    if (r.status === 403) throw E(r.headers.get('x-ratelimit-remaining') === '0' ? 'limit' : 'auth');
    if (r.status === 404) throw E('missing');
    if (!r.ok) throw E('net');
    const j = await r.json();
    let text = b64decode(j.content);
    if (isDiary(id)) {
      try { text = await DP().decryptBlob(text, DP().pass()); } catch { throw E('decrypt'); }
    }
    return { text, sha: j.sha };
  }

  // 找出要改的區塊：優先用原本的位置，位置對不上時，全文只出現一次的相同內容也可以
  function locate(text, ed) {
    const bs = MD.blocksOf(text);
    if (bs[ed.k] && bs[ed.k].kind === ed.kind && bs[ed.k].edit === ed.orig) return ed.k;
    const hits = bs.map((b, i) => (b.kind === ed.kind && b.edit === ed.orig) ? i : -1).filter(i => i >= 0);
    return hits.length === 1 ? hits[0] : -1;
  }

  async function commit(ed, val, del, token) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const f = await getFile(ed.id, token);
      let k = locate(f.text, ed);
      if (k < 0) {
        // 也許這次修改其實已經存進去了（上次回應途中斷線）
        throw E('conflict');
      }
      const next = MD.applyEdit(f.text, k, val, del);
      if (next === f.text) return { text: next, base: f.text };
      const payload = isDiary(ed.id) ? await DP().encryptText(next, DP().pass()) : next; // 日記重新加密後再寫回
      const r = await api(repoPath(ed.id), token, {
        method: 'PUT',
        body: { message: '手機修改：' + ed.id, content: b64encode(payload), sha: f.sha, branch: BRANCH },
      });
      if (r.ok) return { text: next, base: f.text };
      if (r.status === 401) throw E('auth');
      if (r.status === 403) throw E(r.headers.get('x-ratelimit-remaining') === '0' ? 'limit' : 'auth');
      if (r.status === 404) throw E('auth');
      if (r.status === 409 || r.status === 422) continue; // 版本剛好被別人更新，重讀再存
      throw E('net');
    }
    throw E('conflict');
  }

  // ---------- 權杖 ----------
  function askToken(manage) {
    return new Promise(resolve => {
      const old = document.getElementById('tok'); if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'tok';
      const has = !!getToken();
      box.innerHTML = `<div class="tok-title">${has ? '更換 GitHub 權杖' : '第一次儲存，請貼上 GitHub 權杖'}</div>
        <div class="tok-note">權杖只存在這支手機，用來把你的修改存回網站。${has ? '目前已設定權杖。' : ''}</div>
        <input class="tok-in" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="貼上權杖">
        <div class="ed-bar"><button type="button" class="ed-save tok-ok">儲存權杖</button><button type="button" class="ed-cancel tok-no">取消</button>${has && manage ? '<button type="button" class="ed-del tok-clear">清除權杖</button>' : ''}</div>
        <div class="ed-msg" role="status"></div>`;
      document.body.appendChild(box);
      tokenWaiter = true;
      const inp = box.querySelector('.tok-in');
      const done = v => { box.remove(); tokenWaiter = null; updateTokenLab(); resolve(v); };
      box.querySelector('.tok-ok').onclick = () => {
        const v = inp.value.trim();
        if (!v) { box.querySelector('.ed-msg').textContent = '請先貼上權杖'; return; }
        ls.set(TOKEN_KEY, v);
        done(v);
      };
      box.querySelector('.tok-no').onclick = () => done(null);
      const c = box.querySelector('.tok-clear');
      if (c) c.onclick = () => { ls.del(TOKEN_KEY); done(null); toast('已清除權杖'); };
      setTimeout(() => inp.focus(), 50);
    });
  }

  function updateTokenLab() {
    const b = document.getElementById('tb-token');
    if (b) b.textContent = getToken() ? '更換或清除權杖' : '設定權杖';
  }

  let toastT = null;
  function toast(t) {
    let el = document.getElementById('edtoast');
    if (!el) { el = document.createElement('div'); el.id = 'edtoast'; document.body.appendChild(el); }
    el.textContent = t;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function onRender(id) {
    editing = null;
    shownText[id] = currentText(id);
    updateTokenLab();
    const b = document.getElementById('tb-token');
    if (b) b.onclick = () => askToken(true);
    refreshRemote(id);
  }

  window.KBEdit = { sectionsFor, onRender, busy, scheduleSpeak };
  // app.js 第一次畫頁面時這個檔案還沒載入，載入後如果正在看某一篇，就補抓原稿並重畫
  if (typeof curId === 'string' && curId) { const id = curId; onRender(id); rerender(id); }
})();
