// ============================================================
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음 짓기
// ------------------------------------------------------------
// 세무사님 12-17 「권장대로 4가지 모두 나누자」 → 「권커푸배」(docs/_기록/세액계산엔진_분리_계획서_20261217.html 셋째 판).
// tools/lazy-mods.json의 enabled에 켠 묶음마다:
//  1) app/lazy/<묶음>.<지문16>.txt — job 서버가 쓸 때 받아올 글(깃허브 페이지 job.netax.kr/app/lazy/)
//     · 글 묶음(넥스 도구 설명표·엔진): 원본 파일 글 그대로
//     · 코드 묶음(밤 점검·서류 읽기): 「(function () { 원본들 … return {함수 이름: 함수…}; })」
//  2) gs-backend/lazy-stubs/LazyStubs.js — job 서버에만 올라가는 파일: 지문·받아올 파일 이름·함수마다 대리·
//     묶음 밖에서 쓰는 값(그대로 옮겨 묶음에서는 뺌 — 같은 것 하나만)·대리의 글(toString)은 진짜 함수 글로
//  3) gs-backend/.claspignore — 켠 묶음의 원본 파일을 job 서버 올리기에서 뺀다(끈 묶음은 다시 올림)
// 원본 파일은 그대로 저장소에 있다 — 화면 조립·판정 서버 사본·직결 서버·시험 도구는 원본을 그대로 읽는다.
// 실행: node tools/build-lazy.js            (묶음 원본을 고쳤으면 매번 — tools/build-app.js가 함께 돌린다)
//       node tools/build-lazy.js --check    (만든 것이 원본과 같은지만 — 올리기 전 검문)
// ============================================================
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), GS = path.join(ROOT, 'gs-backend'), LZ = path.join(ROOT, 'app', 'lazy');
const STUB = path.join(GS, 'lazy-stubs', 'LazyStubs.js'), IGN = path.join(GS, '.claspignore');
const BASE = 'https://job.netax.kr/app/lazy/';
const MODS = {
  nextools: { k: 'text', files: ['NexTools.html'], label: '① 넥스 도구 설명표' },
  engine: { k: 'text', files: ['manage/taxcalc-engine.html'], label: '② 세액계산 엔진' },
  night: { k: 'js', files: ['KnowHow.js', 'EnvWatch.js', 'SysAudit.js', 'SelfImprove.js', 'SelfInnov.js', 'CommSeams.js'], label: '③ 밤 점검·이음매 점검표' },
  docread: { k: 'js', files: ['DocRead.js'], label: '④ 서류 읽기' }
};
const CHECK = process.argv.indexOf('--check') >= 0;
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'lazy-mods.json'), 'utf8'));
const ON = (cfg.enabled || []).filter((m) => MODS[m]);
const rd = (f) => fs.readFileSync(path.join(GS, f), 'utf8').replace(/\r\n/g, '\n');
const DECL_RE = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/;

// 최상위 선언 덩어리(앞 주석 포함) — 이 저장소 코드는 최상위 선언이 늘 줄 맨 앞에서 시작한다
function chunks(src) {
  const L = src.split('\n'), st = [];
  L.forEach((l, i) => { const m = DECL_RE.exec(l); if (m) st.push({ i, name: m[1] || m[2], fn: !!m[1] }); });
  st.forEach((c, k) => { let s = c.i; while (s > 0 && /^\/\//.test(L[s - 1]) && (k === 0 || s - 1 > st[k - 1].i)) s--; c.s = s; });
  st.forEach((c, k) => { c.e = k + 1 < st.length ? st[k + 1].s : L.length; c.text = L.slice(c.s, c.e).join('\n'); });
  return { L, st };
}
// job 서버에 올라가는 .js(켠 묶음 원본 빼고) — 묶음 밖에서 어떤 이름을 쓰는지 보려고
const onFiles = new Set([].concat.apply([], ON.map((m) => MODS[m].files)));
const ignored = new Set(fs.readFileSync(IGN, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
function pushedJs() {
  const out = [];
  fs.readdirSync(GS).forEach((f) => { if (/\.js$/.test(f) && !onFiles.has(f) && !ignored.has(f)) out.push(f); });
  ['judge-remote', 'bk-remote'].forEach((d) => { const p = path.join(GS, d); if (fs.existsSync(p)) fs.readdirSync(p).forEach((f) => { if (/\.js$/.test(f)) out.push(d + '/' + f); }); });
  return out;
}
const outsideText = pushedJs().map((f) => rd(f)).join('\n');
const outsideDecl = new Set();
pushedJs().forEach((f) => chunks(rd(f)).st.forEach((c) => outsideDecl.add(c.name)));

const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const meta = {}, names = {}, shared = [], warn = [];
let engineNames = [];
ON.forEach((mod) => {
  const M = MODS[mod];
  let text;
  if (M.k === 'text') {
    text = rd(M.files[0]);
    if (mod === 'engine') { const re = /window\.([A-Za-z_$][\w$]*)\s*=/g; let m; const s = new Set(); while ((m = re.exec(text))) s.add(m[1]); engineNames = [...s].sort(); }
  } else {
    const parts = [], fns = new Set(), skip = new Set();
    M.files.forEach((f) => {
      const { st } = chunks(rd(f));
      // 묶음 밖(올라가는 파일)에서 쓰는 값은 묶음에서 빼서 대리 파일로 — 같은 것이 하나여야 함(SYS_AUDIT_PROBE_처럼 같은지 맞대는 값)
      st.forEach((c) => {
        if (c.fn) return;
        if (new RegExp('\\b' + c.name.replace(/\$/g, '\\$') + '\\b').test(outsideText)) { shared.push({ mod, name: c.name, text: c.text }); skip.add(c.name); }
      });
      const src = rd(f);
      const { L, st: st2 } = chunks(src);
      const keep = new Array(L.length).fill(true);
      st2.forEach((c) => { if (skip.has(c.name)) for (let i = c.s; i < c.e; i++) keep[i] = false; });
      parts.push('// ── ' + f + ' ──\n' + L.filter((_, i) => keep[i]).join('\n'));
      st2.forEach((c) => { if (c.fn) fns.add(c.name); });
    });
    const list = [...fns].filter((n) => { if (outsideDecl.has(n)) { warn.push(mod + ': ' + n + '이(가) 올라가는 파일에도 있어 대리를 만들지 않음'); return false; } return true; }).sort();
    names[mod] = list;
    text = '(function () {\n' + parts.join('\n') + '\nreturn {\n' + list.map((n) => '  ' + JSON.stringify(n) + ': ' + n).join(',\n') + '\n};\n})';
  }
  const h = sha(text);
  meta[mod] = { k: M.k, h, f: mod + '.' + h.slice(0, 16) + '.txt', c: text.length, b: Buffer.byteLength(text, 'utf8'), text };
});

// 대리 파일
const J = JSON.stringify;
let stub = '// 자동 생성 — 직접 고치지 말 것. 생성: tools/build-lazy.js (켠 묶음: tools/lazy-mods.json)\n' +
  '// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음의 지문·받아올 파일·대리. 장치 설명은 gs-backend/Lazy.js\n' +
  '// 이 파일은 job 서버에만 올라간다(하위 폴더라 직결 서버·시험 도구는 읽지 않고 원본 파일을 그대로 쓴다).\n' +
  'var LAZY_BASE_ = ' + J(BASE) + ';\n' +
  'var LAZY_MODS_ = {\n' + ON.map((m) => '  ' + m + ': ' + J({ k: meta[m].k, h: meta[m].h, f: meta[m].f, c: meta[m].c })).join(',\n') + '\n};\n' +
  'var LAZY_NAMES_ = {\n' + Object.keys(names).map((m) => '  ' + m + ': ' + J(names[m])).join(',\n') + '\n};\n' +
  'var LAZY_ENGINE_NAMES_ = ' + J(engineNames) + ';\n';
Object.keys(names).forEach((m) => {
  stub += '// ── ' + MODS[m].label + ' 대리 ' + names[m].length + '개 ──\n';
  names[m].forEach((n) => { stub += 'function ' + n + '() { return lazyCall_(' + J(m) + ', ' + J(n) + ', this, arguments); }\n'; });
});
if (shared.length) {
  stub += '// ── 묶음 밖에서도 쓰는 값(묶음에서 빼고 여기 하나만) ──\n';
  shared.forEach((s) => { stub += s.text.replace(/^(const|let)\s/m, 'var ') + '\n'; });
}
stub += '// 대리의 글(String(함수))은 진짜 함수 글로 — 이음매 점검이 함수 글 속 낱말을 본다\n' +
  '(function () { var g = typeof globalThis !== "undefined" ? globalThis : this; Object.keys(LAZY_NAMES_).forEach(function (m) { LAZY_NAMES_[m].forEach(function (n) { var f = g[n]; if (typeof f === "function") f.toString = function () { return lazyFn_(m, n).toString(); }; }); }); })();\n';

// .claspignore — 켠 묶음 원본은 빼고, 끈 묶음 원본은 다시 올림
const ignLines = fs.readFileSync(IGN, 'utf8').split(/\r?\n/).filter((s) => s.trim());
const all = new Set([].concat.apply([], Object.keys(MODS).map((m) => MODS[m].files)));
let ignNew = ignLines.filter((l) => !all.has(l.trim()) || onFiles.has(l.trim()));
onFiles.forEach((f) => { if (ignNew.indexOf(f) < 0) ignNew.push(f); });
const ignText = ignNew.join('\n') + '\n';

if (CHECK) {
  const bad = [];
  if (!fs.existsSync(STUB) || fs.readFileSync(STUB, 'utf8').replace(/\r\n/g, '\n') !== stub) bad.push('대리 파일(gs-backend/lazy-stubs/LazyStubs.js)이 원본과 다름 — node tools/build-lazy.js');
  ON.forEach((m) => { const p = path.join(LZ, meta[m].f); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== meta[m].text) bad.push('받아올 파일 app/lazy/' + meta[m].f + '이(가) 없거나 다름'); });
  if (fs.readFileSync(IGN, 'utf8').replace(/\r\n/g, '\n').split('\n').filter(Boolean).sort().join('|') !== ignNew.slice().sort().join('|')) bad.push('.claspignore가 켠 묶음과 다름');
  if (bad.length) { console.log('🚫 ' + bad.join('\n🚫 ')); process.exit(1); }
  console.log('코드 묶음 그대로(' + ON.join('·') + ')');
  process.exit(0);
}
fs.mkdirSync(LZ, { recursive: true }); fs.mkdirSync(path.dirname(STUB), { recursive: true });
// 지난 판 파일은 바로 앞 판 하나만 남김(옛 서버로 되돌려도 돌아가게)
const prevStub = fs.existsSync(STUB) ? fs.readFileSync(STUB, 'utf8') : '';
ON.forEach((m) => {
  fs.writeFileSync(path.join(LZ, meta[m].f), meta[m].text);
  const prev = (prevStub.match(new RegExp(m + '\\.[0-9a-f]{16}\\.txt', 'g')) || [])[0];
  fs.readdirSync(LZ).forEach((f) => { if (f.indexOf(m + '.') === 0 && f !== meta[m].f && f !== prev) fs.unlinkSync(path.join(LZ, f)); });
});
Object.keys(MODS).filter((m) => ON.indexOf(m) < 0).forEach((m) => fs.readdirSync(LZ).forEach((f) => { if (f.indexOf(m + '.') === 0) fs.unlinkSync(path.join(LZ, f)); }));
fs.writeFileSync(STUB, stub);
fs.writeFileSync(IGN, ignText);
ON.forEach((m) => console.log(MODS[m].label + ': ' + (meta[m].b / 1024).toFixed(0) + 'KB → app/lazy/' + meta[m].f + (names[m] ? ' · 대리 ' + names[m].length + '개' : '')));
if (shared.length) console.log('묶음 밖에서도 쓰는 값: ' + shared.map((s) => s.name).join(', '));
if (engineNames.length) console.log('엔진 이름 ' + engineNames.length + '개');
warn.forEach((w) => console.log('⚠ ' + w));
console.log('대리 파일 ' + (Buffer.byteLength(stub) / 1024).toFixed(0) + 'KB');
