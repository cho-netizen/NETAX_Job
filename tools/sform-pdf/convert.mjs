// 원본 서식 PDF(법제처) → md 서식표(서식표 그리개 짜임). 칸은 원본 선으로 짓고, 글자는 원본 그대로 칸에 넣는다.
import { extract } from './extract.mjs';

const TOL = 1.6;
function cluster(vals, tol) {
  const s = vals.slice().sort((a, b) => a - b); const out = [];
  for (const v of s) { const L = out[out.length - 1]; if (L && v - L.max <= tol) { L.max = v; L.sum += v; L.n++; } else out.push({ min: v, max: v, sum: v, n: 1 }); }
  return out.map(c => c.sum / c.n);
}
function mergeSegs(segs, o) {
  const S = segs.filter(s => s.o === o).sort((a, b) => a.c - b.c || a.a - b.a);
  const groups = []; for (const s of S) { const g = groups[groups.length - 1]; if (g && Math.abs(s.c - g.c) <= 0.9) g.items.push(s); else groups.push({ c: s.c, items: [s] }); }
  const out = [];
  for (const g of groups) {
    const it = g.items.sort((a, b) => a.a - b.a); let cur = null;
    for (const s of it) { if (cur && s.a <= cur.b + 1.8) cur.b = Math.max(cur.b, s.b); else { if (cur) out.push(cur); cur = { o, a: s.a, b: s.b, c: g.c }; } }
    if (cur) out.push(cur);
  }
  return out;
}
const esc = t => String(t).replace(/\|/g, '│').replace(/\*\*/g, '＊＊');
const norm = t => String(t).replace(/□/g, '[ ]').replace(/\s+/g, ' ').trim();

// 글자 조각들을 줄로 묶어 글로(같은 줄은 사이가 벌면 띄어 씀)
function joinLines(items) {
  if (!items.length) return [];
  const it = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const t of it) {
    const mid = t.y + t.h / 2;
    const L = lines.find(l => Math.abs(l.mid - mid) < Math.max(3, Math.min(l.h, t.h) * 0.5));
    if (L) { L.items.push(t); } else lines.push({ mid, h: t.h, items: [t] });
  }
  lines.sort((a, b) => a.mid - b.mid);
  return lines.map(l => {
    const its = l.items.sort((a, b) => a.x - b.x); let s = ''; let end = null;
    for (const t of its) { if (end !== null && t.x - end > t.fs * 0.22) s += ' '; s += t.s; end = t.x + t.w; }
    return { s: norm(s), x: its[0].x, x2: end, y: Math.min(...its.map(t => t.y)), fs: Math.max(...its.map(t => t.fs)) };
  }).filter(l => l.s);
}

function buildTables(page) {
  const segs = page.segs;
  let H = mergeSegs(segs, 'h').filter(s => s.b - s.a >= 9);
  let V = mergeSegs(segs, 'v').filter(s => s.b - s.a >= 7);
  // 작은 네모(체크 칸) 걸러 내기 — 가로·세로 모두 12pt 안쪽으로 닫힌 것
  const small = (s) => s.b - s.a < 13;
  const boxes = [];
  for (const h of H.filter(small)) {
    const h2 = H.find(o => o !== h && small(o) && Math.abs(o.a - h.a) < 1.5 && Math.abs(o.b - h.b) < 1.5 && o.c > h.c && o.c - h.c < 13);
    if (h2) boxes.push({ x: h.a, y: h.c, w: h.b - h.a, h: h2.c - h.c });
  }
  const inBox = (s) => boxes.some(b => (s.o === 'h' ? (s.a >= b.x - 1.5 && s.b <= b.x + b.w + 1.5 && s.c >= b.y - 1.5 && s.c <= b.y + b.h + 1.5) : (s.c >= b.x - 1.5 && s.c <= b.x + b.w + 1.5 && s.a >= b.y - 1.5 && s.b <= b.y + b.h + 1.5)));
  H = H.filter(s => !inBox(s)); V = V.filter(s => !inBox(s));
  // 이어진 선 묶음 = 표 하나
  const all = H.concat(V); const par = all.map((_, i) => i); const f = i => par[i] === i ? i : (par[i] = f(par[i]));
  const U = (i, j) => { par[f(i)] = f(j); };
  for (let i = 0; i < H.length; i++) for (let j = 0; j < V.length; j++) {
    const h = H[i], v = V[j];
    if (v.c >= h.a - 2.2 && v.c <= h.b + 2.2 && h.c >= v.a - 2.2 && h.c <= v.b + 2.2) U(i, H.length + j);
  }
  // 세로선 없이 가로선만 위아래로 겹쳐 놓인 표(바깥 세로선이 없는 서식) — 같은 너비로 겹친 가로선끼리도 잇는다
  for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) {
    const a = H[i], b = H[j];
    if (Math.abs(a.a - b.a) < 3 && Math.abs(a.b - b.b) < 3 && Math.abs(a.c - b.c) < 60) U(i, j);
  }
  const comps = {}; all.forEach((s, i) => { (comps[f(i)] = comps[f(i)] || []).push(s); });
  const tables = [];
  for (const k of Object.keys(comps)) {
    const cs = comps[k]; const ch = cs.filter(s => s.o === 'h'), cv = cs.filter(s => s.o === 'v');
    if (ch.length < 2) continue;
    const x0 = Math.min(...cs.map(s => s.o === 'h' ? s.a : s.c)), x1 = Math.max(...cs.map(s => s.o === 'h' ? s.b : s.c));
    const y0 = Math.min(...cs.map(s => s.o === 'v' ? s.a : s.c)), y1 = Math.max(...cs.map(s => s.o === 'v' ? s.b : s.c));
    if (x1 - x0 < 30 || y1 - y0 < 8) continue;
    const xs = cluster(cv.map(s => s.c).concat([x0, x1]), TOL).filter((x, i, a) => i === 0 || x - a[i - 1] > 2.5);
    const ys = cluster(ch.map(s => s.c).concat([y0, y1]), TOL).filter((y, i, a) => i === 0 || y - a[i - 1] > 2.5);
    if (xs.length < 2 || ys.length < 2) continue;
    tables.push({ xs, ys, H: ch, V: cv, x0, x1, y0, y1 });
  }
  return { tables, boxes };
}
// 칸 이름인가(회색 이름 칸으로 그림) — 고르기 네모·날짜 틀·금액 단위·서명 자리·긴 안내 글은 이름이 아님
function isLabel(t, nLines) {
  if (!t) return false;
  if (/\[ \]|\[√\]|^\(?\s*(년|월|일)\b|^\s*년\s|원\s*\)?$|^[0-9,.\-%\s]+$|^\(?\s*인\s*\)?$|서명|\(인\)/.test(t)) return false;
  if (t.replace(/\s/g, '').length > 40) return false;
  if (nLines >= 2 && /(^|\s)(\d+|[가-하])\.\s/.test(t)) return false;
  return true;
}
function cover(lines, c, lo, hi) { // c 자리 선들이 lo~hi를 얼마나 덮나
  let tot = 0; for (const s of lines) { if (Math.abs(s.c - c) > TOL + 0.6) continue; const a = Math.max(lo, s.a), b = Math.min(hi, s.b); if (b > a) tot += b - a; }
  return tot / Math.max(0.1, hi - lo);
}
function tableMd(T, texts) {
  const { xs, ys } = T; const R = ys.length - 1, C = xs.length - 1;
  const id = (i, j) => i * C + j; const par = []; for (let k = 0; k < R * C; k++) par.push(k);
  const f = k => par[k] === k ? k : (par[k] = f(par[k])); const U = (a, b) => { const ra = f(a), rb = f(b); if (ra !== rb) par[Math.max(ra, rb)] = Math.min(ra, rb); };
  for (let i = 0; i < R; i++) for (let j = 0; j < C - 1; j++) if (cover(T.V, xs[j + 1], ys[i], ys[i + 1]) < 0.5) U(id(i, j), id(i, j + 1));
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C; j++) if (cover(T.H, ys[i + 1], xs[j], xs[j + 1]) < 0.5) U(id(i, j), id(i + 1, j));
  // 합친 칸이 네모가 아니면(ㄱ자 등) 바깥 네모로 넓힌다
  let changed = true;
  while (changed) {
    changed = false; const box = {};
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const r = f(id(i, j)); const b = box[r] || (box[r] = { i0: i, i1: i, j0: j, j1: j }); b.i0 = Math.min(b.i0, i); b.i1 = Math.max(b.i1, i); b.j0 = Math.min(b.j0, j); b.j1 = Math.max(b.j1, j); }
    for (const r of Object.keys(box)) { const b = box[r]; for (let i = b.i0; i <= b.i1; i++) for (let j = b.j0; j <= b.j1; j++) if (f(id(i, j)) !== f(+r)) { U(id(i, j), +r); changed = true; } }
  }
  const cellOf = (x, y) => { let j = -1, i = -1; for (let k = 0; k < C; k++) if (x >= xs[k] - 0.5 && x < xs[k + 1] + 0.5) { j = k; break; } for (let k = 0; k < R; k++) if (y >= ys[k] - 0.5 && y < ys[k + 1] + 0.5) { i = k; break; } return i < 0 || j < 0 ? -1 : f(id(i, j)); };
  const bucket = {}; const used = new Set();
  texts.forEach((t, n) => { const cx = t.x + Math.min(t.w, t.fs * 2) / 2, cy = t.y + t.h / 2; if (cx < T.x0 - 1 || cx > T.x1 + 1 || cy < T.y0 - 1 || cy > T.y1 + 1) return; const r = cellOf(cx, cy); if (r < 0) return; (bucket[r] = bucket[r] || []).push(t); used.add(n); });
  // 칸 이름이 왼쪽에 있고 오른쪽이 비어 있는 넓은 칸(「①성 명 ______」) — 오른쪽을 값 칸으로 떼어 낸다
  const boxOf = {}; for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const r = f(id(i, j)); const b = boxOf[r] || (boxOf[r] = { i0: i, i1: i, j0: j, j1: j }); b.i1 = Math.max(b.i1, i); b.j1 = Math.max(b.j1, j); }
  const splitAt = {};
  for (const r of Object.keys(boxOf)) {
    const b = boxOf[r], its = bucket[r]; if (!its || !its.length || b.j1 === b.j0) continue;
    const t = joinLines(its).map(l => l.s).join(' ');
    if (!isLabel(t)) continue;
    const minx = Math.min(...its.map(q => q.x)), x2 = Math.max(...its.map(q => q.x + q.w));
    const L = xs[b.j0], Rr = xs[b.j1 + 1];
    if (minx - L > 0.25 * (Rr - L)) continue; // 가운데 놓인 이름(넓은 머리 칸)은 그대로
    for (let j = b.j0 + 1; j <= b.j1; j++) if (xs[j] >= x2 + 2.5 && Rr - xs[j] >= 30) { splitAt[r] = j; break; }
  }
  // 빈 줄·빈 열(폭이 너무 좁은 것)은 그대로 둔다 — 합침이 깨지지 않게
  const W = xs[C] - xs[0]; const widths = []; for (let j = 0; j < C; j++) widths.push(Math.max(0.5, Math.round((xs[j + 1] - xs[j]) / W * 1000) / 10));
  const rows = ['| ' + widths.map(w => '%' + w).join(' | ') + ' |'];
  for (let i = 0; i < R; i++) {
    const cells = [];
    for (let j = 0; j < C; j++) {
      const r = f(id(i, j)); const b = boxOf[r];
      const sp = splitAt[r] != null && j >= splitAt[r];
      const ai = b.i0, aj = sp ? splitAt[r] : b.j0;
      if (ai === i && aj === j) {
        if (sp) { cells.push(''); continue; }
        const ls = joinLines(bucket[r] || []); let txt = ls.map(l => esc(l.s)).join('<br>');
        cells.push(txt ? (isLabel(txt.replace(/<br>/g, ' '), ls.length) ? '**' + txt + '**' : txt) : '');
      } else if (ai < i) cells.push('^');
      else cells.push('<');
    }
    rows.push('| ' + cells.join(' | ') + ' |');
  }
  return { md: rows.join('\n'), used };
}

export async function convert(file) {
  const doc = await extract(file);
  const pagesMd = [];
  let allText = '';
  for (const pg of doc.pages) {
    const texts = pg.texts.map(t => Object.assign({}, t));
    allText += texts.map(t => t.s).join('');
    const { tables, boxes } = buildTables(pg);
    // 그림 네모(체크 칸)를 글자 [ ]로
    for (const b of boxes) texts.push({ s: '[ ]', x: b.x, y: b.y, w: b.w, h: b.h, fs: Math.max(6, b.h) });
    const blocks = []; const usedAll = new Set();
    tables.sort((a, b) => a.y0 - b.y0);
    for (const T of tables) { const r = tableMd(T, texts); r.used.forEach(n => usedAll.add(n)); blocks.push({ y: T.y0, md: r.md, table: true }); }
    const free = texts.filter((_, n) => !usedAll.has(n));
    const maxFs = Math.max(0, ...free.map(t => t.fs));
    for (const l of joinLines(free)) {
      let s = esc(l.s), md;
      if (/^(■\s*)?[^\[]{0,40}\[(별지|별표|서식)[^\]]*\]/.test(s) && l.y < pg.H * 0.15) md = '> ' + s;
      else if (l.fs >= 13 && l.fs >= maxFs * 0.92) md = '# ' + s;
      else if (/귀\s*하\s*$/.test(s)) md = '### ' + s;
      else if (/^※/.test(s)) md = s;
      else if ((pg.rects || []).some(R => R.x2 - R.x1 > pg.W * 0.5 && R.x1 <= l.x + 1 && R.x2 >= l.x2 - 1 && R.y1 <= l.y + 1 && R.y2 >= l.y + l.fs * 0.7)) md = '## ' + s;
      else if (/^\(?\s*(앞|뒤)\s*쪽\s*\)?$|^\(\s*\d+\s*쪽\s*중/.test(s)) md = '>> ' + s;
      else if (l.x > pg.W * 0.5) md = '>> ' + s;
      else md = s;
      blocks.push({ y: l.y, md });
    }
    blocks.sort((a, b) => a.y - b.y);
    const WHO = /^(>>\s*)?(신\s*청\s*인|신\s*고\s*인|청\s*구\s*인|제\s*출\s*인|신\s*청\s*자|신\s*고\s*자|제\s*출\s*자|납\s*세\s*자|양\s*도\s*인|수\s*증\s*자|상\s*속\s*인|대\s*표\s*자|위\s*임\s*자|동\s*의\s*자|세\s*무\s*대\s*리\s*인)(\s.*|)$/;
    // 서명 자리: 고객(신청인 등)은 「⚠ 고객 성명 {서명}」(이음챗 서명 받기 자리), 세무대리인은 「(서명 또는 인)」 그대로(손 서식과 같은 약속)
    const SIGN = function(role, rest){ return /세\s*무\s*대\s*리\s*인/.test(role) ? '>> ' + role + ' (서명 또는 인)' : '>> ' + role + (rest ? ' ' + rest : '') + ' ⚠[확인필요: 고객 성명] {서명}'; };
    for (let k = 0; k < blocks.length; k++) { const b = blocks[k]; if (b.table) continue; const m = WHO.exec(b.md); if (!m) continue;
      const tail = m[3].trim();
      if (/\(서명\s*또는\s*인\)\s*$/.test(tail)) { b.md = SIGN(m[2], tail.replace(/\(서명\s*또는\s*인\)\s*$/, '').trim()); continue; }
      const nx = blocks[k + 1]; if (!tail && nx && !nx.table && /^(>>\s*)?\(서명\s*또는\s*인\)\s*$/.test(nx.md)) { b.md = SIGN(m[2], ''); nx.md = null; } }
    for (let k = blocks.length - 1; k >= 0; k--) if (blocks[k].md === null) blocks.splice(k, 1);
    const out = []; let prevTable = false;
    for (const b of blocks) { if (b.table || prevTable) out.push(''); out.push(b.md); prevTable = !!b.table; }
    pagesMd.push((pg.W > pg.H ? '=== 가로\n' : (pagesMd.length ? '===\n' : '')) + out.join('\n').replace(/\n{3,}/g, '\n\n').trim());
  }
  const md = pagesMd.join('\n').replace(/(신\s*청\s*인|신\s*고\s*인|청\s*구\s*인|제\s*출\s*인|신\s*청\s*자|신\s*고\s*자|제\s*출\s*자|납\s*세\s*자|위\s*임\s*자|동\s*의\s*자)((?:<br>|[ \t])*)\(서명\s*또는\s*인\)/g, '$1 {서명}');
  return { md, pages: doc.pages.length, allText };
}

if (process.argv[2] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const fs = await import('fs');
  const r = await convert(process.argv[2]);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], r.md); else console.log(r.md);
}
