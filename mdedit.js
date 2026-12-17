// 把一則筆記的 md 拆成畫面上的區塊，並能替換／刪除其中一塊。
// 規則和 scripts/build.py、scripts/mdblocks.py 完全一樣，三邊要一起改。
(function (root) {
  const LIST_RE = /^(\d+[.．、]\s*|[-*•]\s+)/;
  const ITEM_RE = /^(?:(\d+)[.．、]\s*|[-*•]\s+)(.*)$/;
  const isSpace = c => /\s/.test(c) || c === '\u3000' || c === '\ufeff' || c === '\u0085' || (c >= '\u001c' && c <= '\u001f');
  function strip(s) { let a = 0, b = s.length; while (a < b && isSpace(s[a])) a++; while (b > a && isSpace(s[b - 1])) b--; return s.slice(a, b); }
  function lstripLen(s) { let a = 0; while (a < s.length && isSpace(s[a])) a++; return a; }
  function rstripLen(s) { let b = s.length; while (b > 0 && isSpace(s[b - 1])) b--; return s.length - b; }

  function splitFront(text) {
    const i = text.indexOf('\n\n');
    if (i < 0) return [text, text.length];
    return [text.slice(0, i + 2), i + 2];
  }

  function addPara(blocks, lines) {
    const ms = lines.map(l => ITEM_RE.exec(l[2]));
    if (lines.length > 1 && ms.every(Boolean)) {
      lines.forEach((l, k) => {
        const [s, e] = l;
        const cs = s + ms[k][0].length - ms[k][2].length;
        blocks.push({ kind: 'li', parts: [[cs, e]], span: [s, e], line: [s, e] });
      });
      return;
    }
    blocks.push({ kind: 'p', parts: lines.map(l => [l[0], l[1]]), span: [lines[0][0], lines[lines.length - 1][1]] });
  }

  function blocksOf(text) {
    const bstart = splitFront(text)[1];
    const body = text.slice(bstart);
    const blocks = [];
    let pos = bstart;
    const rawBlocks = [];
    for (const piece of body.split(/(\n\n)/)) {
      if (piece === '\n\n') { pos += 2; continue; }
      if (piece) rawBlocks.push([pos, pos + piece.length]);
      pos += piece.length;
    }
    for (const [bs, be] of rawBlocks) {
      const chunk = text.slice(bs, be);
      if (!strip(chunk)) continue;
      let lines = [];
      let lp = bs;
      for (const ln of chunk.split('\n')) {
        const s = lp + lstripLen(ln);
        const e = lp + ln.length - rstripLen(ln);
        lines.push([s, e, strip(ln)]);
        lp += ln.length + 1;
      }
      lines = lines.filter(l => l[2]);
      const first = lines[0];
      const cs = strip(chunk);
      if (cs.startsWith('## ')) {
        let fs = first[0] + 3;
        while (fs < first[1] && isSpace(text[fs])) fs++;
        blocks.push({ kind: 'h2', parts: [[fs, first[1]]], span: [first[0], first[1]], line: [first[0], first[1]] });
        const rest = lines.slice(1);
        if (rest.length) addPara(blocks, rest);
        continue;
      }
      if (cs.startsWith('### ') || cs.startsWith('#### ')) {
        const n = cs.startsWith('#### ') ? 4 : 3;
        let fs = first[0] + n;
        while (fs < first[1] && isSpace(text[fs])) fs++;
        blocks.push({ kind: 'h' + n, parts: [[fs, first[1]]], span: [first[0], first[1]], line: [first[0], first[1]] });
        const rest = lines.slice(1);
        if (rest.length && strip(rest.map(l => l[2]).join(''))) addPara(blocks, rest);
        continue;
      }
      addPara(blocks, lines);
    }
    for (const b of blocks) {
      b.raw = b.parts.map(p => text.slice(p[0], p[1])).join('');
      // 可編輯的文字：標題、清單項目不含記號；段落是原文範圍
      b.edit = (b.kind === 'p') ? text.slice(b.span[0], b.span[1]) : b.raw;
    }
    return blocks;
  }

  function isListLine(t) { return ITEM_RE.test(strip(t)); }

  function dropLines(text, s, e, mergeLists) {
    const ls = text.lastIndexOf('\n', s - 1) + 1;
    const le = text.indexOf('\n', e);
    if (le < 0) {
      const before = text.slice(0, ls).replace(/\n+$/, '');
      return before ? before + '\n' : '';
    }
    const before = text.slice(0, ls);
    const after = text.slice(le + 1);
    if (mergeLists && before && after) {
      const pb0 = before.replace(/\n+$/, '');
      const pl = pb0.slice(pb0.lastIndexOf('\n') + 1);
      const nl = after.split('\n', 1)[0];
      if (isListLine(pl) && isListLine(nl)) return before + after;
    }
    if (!strip(before)) return after.replace(/^\n+/, '');
    if (!strip(after)) return before.replace(/\n+$/, '') + '\n';
    return before.replace(/\n+$/, '') + '\n\n' + after.replace(/^\n+/, '');
  }


  function fixListsAfterDelete(before, after, deleted) {
    const up = before.endsWith('\n');
    const bl = (up ? before.slice(0, -1) : before).split('\n');
    if (!before) bl.length = 0;
    let skip = 0;
    while (after[skip] === '\n') skip++;
    const al = after.slice(skip).split('\n');
    const prev = [], nxt = [];
    let j = bl.length - 1;
    while (j >= 0 && strip(bl[j]) && isListLine(bl[j])) { prev.unshift(j); j--; }
    let k = 0;
    while (k < al.length && strip(al[k]) && isListLine(al[k])) { nxt.push(k); k++; }
    const run = prev.map(j => ['b', j]).concat(nxt.map(j => ['a', j]));
    const joinB = () => bl.join('\n') + (up ? '\n' : '');
    if (!run.length) return [before, after];
    const ms = run.map(([side, j]) => {
      const line = side === 'b' ? bl[j] : al[j];
      return { side, j, line, m: ITEM_RE.exec(strip(line)), ind: lstripLen(line) };
    });
    const put = (x, v) => { if (x.side === 'b') bl[x.j] = v; else al[x.j] = v; };
    if (run.length === 1) {
      const x = ms[0];
      put(x, x.line.slice(0, x.ind) + x.m[2]);
    } else if (ms[0].m[1]) {
      let start = parseInt(ms[0].m[1], 10);
      const dm = ITEM_RE.exec(strip(deleted));
      if (!prev.length && dm && dm[1]) start = parseInt(dm[1], 10);
      ms.forEach((x, n) => {
        if (!x.m[1]) return;
        const mk = x.m[0].slice(0, x.m[0].length - x.m[2].length);
        const sep = mk.slice(x.m[1].length);
        put(x, x.line.slice(0, x.ind) + String(start + n) + sep + x.m[2]);
      });
    }
    return [joinB(), after.slice(0, skip) + al.join('\n')];
  }

  function normNew(kind, text) {
    const lines = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').map(strip);
    if (kind === 'li') return lines.filter(Boolean).join('\n');
    const out = []; let blank = false;
    for (const l of lines) {
      if (!l) { if (out.length && !blank) out.push(''); blank = true; }
      else { out.push(l); blank = false; }
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  function applyEdit(text, bi, neu, del) {
    const b = blocksOf(text)[bi];
    const kind = b.kind;
    if (del || !strip(String(neu))) {
      if (kind === 'li') {
        const ls = b.line[0], le = b.line[1];
        const out = dropLines(text, ls, le, true);
        const cut = Math.min(ls, out.length);
        const r = fixListsAfterDelete(out.slice(0, cut), out.slice(cut), text.slice(ls, le));
        return r[0] + r[1];
      }
      if (kind === 'h2' || kind === 'h3' || kind === 'h4') return dropLines(text, b.line[0], b.line[1], false);
      return dropLines(text, b.span[0], b.span[1], false);
    }
    neu = normNew(kind, neu);
    if (kind === 'p') return text.slice(0, b.span[0]) + neu + text.slice(b.span[1]);
    const s = b.parts[0][0], e = b.parts[b.parts.length - 1][1];
    if (kind === 'li') neu = neu.replace(/\n/g, ' ');
    return text.slice(0, s) + neu + text.slice(e);
  }

  // 把 md 轉成和 build.py 一樣的 sections（給網頁立即重畫用）
  function flow(block) {
    const lines = block.split('\n').map(strip).filter(Boolean);
    if (lines.length > 1 && lines.every(l => LIST_RE.test(l))) return lines.join('\n');
    return block.split('\n').join('');
  }
  function sectionsOf(text) {
    const body = text.slice(splitFront(text)[1]);
    const sections = []; let cur = { heading: '', paragraphs: [] };
    for (let block of body.split('\n\n')) {
      block = strip(block);
      if (!block) continue;
      if (block.startsWith('## ')) {
        if (cur.heading || cur.paragraphs.length) sections.push(cur);
        const k = block.indexOf('\n');
        const first = k < 0 ? block : block.slice(0, k);
        const rest = k < 0 ? '' : block.slice(k + 1);
        cur = { heading: strip(first.slice(3)), paragraphs: [] };
        if (strip(rest)) cur.paragraphs.push(flow(rest));
      } else if (block.startsWith('### ') || block.startsWith('#### ')) {
        const k = block.indexOf('\n');
        const first = k < 0 ? block : block.slice(0, k);
        const rest = k < 0 ? '' : block.slice(k + 1);
        cur.paragraphs.push(strip(first));
        if (strip(rest)) cur.paragraphs.push(flow(rest));
      } else cur.paragraphs.push(flow(block));
    }
    if (cur.heading || cur.paragraphs.length) sections.push(cur);
    return sections;
  }

  const api = { blocksOf, applyEdit, sectionsOf, splitFront };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MDEdit = api;
})(typeof window !== 'undefined' ? window : globalThis);
