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
  night: { k: 'js', files: ['KnowHow.js', 'EnvWatch.js', 'SysAudit.js', 'SelfImprove.js', 'NexJudge.js', 'SelfInnov.js', 'CommSeams.js', 'Diag.js'], label: '③ 밤 점검·이음매 점검표' },
  docread: { k: 'js', files: ['DocRead.js'], label: '④ 서류 읽기' },
  // [2026-12-17 job 서버 묶음 셋째 판] 세무사님 「합치기는 보류하고 JOB서버를 분리하거나 묶음처리하는 것을 보다 상세하게 검토하라」 → 「권커푸배」
  //  (docs/_기록/서버_최고속도_분리병합묶음_검토서_20261217.html 셋째 판 — 나누기 안 함·묶음으로만·0→1→2단계·예비 사본)
  // ⑤ 사건처리·교차검증 — Code.js 안의 사건처리 함수(이름으로 가름)는 원본을 그대로 두고 job 서버에 올리는 사본(code-core/CodeCore.js)에서만 뺀다.
  caseproc: { k: 'js', files: ['CrossCheck.js', 'CrossCheckGraph.js', 'CrossCheckBind.js', 'CrossCheckMoneyTime.js', 'CrossCheckAsk.js', 'FamilyMap.js', 'AnswerKey.js'], carve: true, label: '⑤ 사건처리·교차검증' },
  // ⑥ 가끔 쓰는 것 — 양도코리아 일감·조정지역·상담 녹음·위임장·판정 서식·국세 신고서·건전세정·납세자 고침·예산 지켜보기(2027-01-01)
  rare: { k: 'js', files: ['YdkJob.js', 'AdjArea.js', 'Consult.js', 'Poa.js', 'JudgeForm.js', 'NexTaxReturn.js', 'TaxGap.js', 'TaxpayerFix.js', 'HomePage.js', 'HomePost.js', 'TopicBox.js', 'BudgetWatch.js'], label: '⑥ 가끔 쓰는 것' },
  // [2026-12-24] ⑦ 무료 제미나이로 나가는 글의 가림 검사·이름이 될 수 없는 낱말 — 못 받으면 보내지 않는다(aiFreeGate_)
  gate: { k: 'js', files: ['NameWords.js', 'FreeGate.js', 'FreeAi.js', 'GemHow.js', 'GemMask.js', 'GemDesk.js'], label: '⑦ 가림 검사·제미나이에게 맡기는 법' },
  // [2027-01-01 성능정비 01] ⑧ 화면·넥스가 가끔 부르는 것 — 영수증 문자 목록·보내기, 압축 풀기·메일·달력, 예규 찾기, 신고 차례표, 서식 채우기, 관할 세무서, 오피스텔 시가, 지침 파일 목록.
  //  1분 틱이 매번 부르는 것(ReceiptSmsTrack·OrgSync)과 넥스가 도구를 쓸 때마다 거치는 것(NtsSets의 ntxToolGate_)은 넣지 않는다 — 넣으면 그때마다 묶음을 푼다.
  desk: { k: 'js', files: ['ReceiptSms.js', 'Standalone.js', 'NtsFind.js', 'FilingChain.js', 'SformFill.js', 'NexForm.js', 'TaxOffice.js', 'OfficetelPrice.js', 'SysAdmin.js'], label: '⑧ 화면·넥스가 가끔 부르는 것' },
  // [2027-01-02 성능정비 01 ③] 세무사님 「넥스 장부묶음도 진행하라」 — ⑨ 사건 장부 · ⑩ 넥스 대화·사건 지휘(Code.js의 pick 두 함수까지). 장부만 쓸 때 넥스 것을 풀지 않게 둘로 나눔.
  //  1분 틱이 조건 없이 매번 부르는 NexOrders(or_tick_)·NexFollow(nfRun_)와 저장 때마다 거치는 NexOrderGuard(or_actor_)는 넣지 않는다.
  ledger: { k: 'js', files: ['CaseLedger.js'], label: '⑨ 사건 장부' },
  nex: { k: 'js', files: ['AiLead.js', 'AiLeadLive.js', 'AiLeadTiers.js'], pick: ['callClaude', 'buildContextSystemPrompt'], label: '⑩ 넥스 대화·사건 지휘' }
};
// ⑤에서 Code.js의 어느 선언을 빼나 — 사건처리 이름이면 빼되, 1분 틱이 매번 부르는 것·묶음 밖에서 부르는 작은 도우미(4KB 아래)·
//  묶음 밖에서 이름이 나오는 값(상수)은 남긴다(남긴 작은 도우미가 큰 함수를 부르면 그때만 묶음을 받음).
//  원본 Code.js는 그대로 — 화면 조립·직결 서버·판정/기장/관리 서버 사본·시험 도구는 원본을 읽는다. job 서버에는 code-core/CodeCore.js가
//  Code.js 자리(clasp 차례: CiteCheck.js 다음)에 올라간다.
const CARVE_RE = /^(caseProc|CASEPROC|cp[A-Z_]|cpf|tc[A-Z_]|tc_|trc|TRC|TC_|ocrb|cx[A-Z]|CX_|ak[A-Z]|AK_|SELF_CHECK|selfCheck)/;
const CARVE_KEEP = /^(cpPreread|cpWatch|cpOcrBatchTick|tcPdfConvPendingTick|caseProcNow_|caseProcToday_|cpLedgerStaleRun_|cpFirstPassScan_|cpFirstPassOne_|cpFlowQueueRun_|cpNexMomentRun_)/; // 1분 틱이 매번 부르는 것은 남김
const CORE = path.join(GS, 'code-core', 'CodeCore.js');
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
// [2027-01-01 성능정비 01] 올림 사본(CodeCore.js)에서 설명글 줄(줄 전체가 //인 것)만 뺀다 — 원본 Code.js에는 그대로 있다. 구글 서버는 부를 때마다 올린 글 전체를 읽는다.
//  코드 줄은 한 글자도 안 건드린다. 줄이 글 안쪽일 수 있는 덩어리(백틱이 든 함수)와 여러 줄 설명(/* */) 끝 줄·이어 쓰는 줄(\) 다음은 그대로 둔다.
//  뺀 뒤에도 같은 코드인지는 tools/core-notes-check.js가 낱말 단위로 맞대 본다.
function dropNotes(src) {
  const { L, st } = chunks(src), out = L.slice(0, st.length ? st[0].s : L.length);
  st.forEach((c) => {
    const a = L.slice(c.s, c.e), isNote = (l) => /^\s*\/\//.test(l);
    if (a.some((l) => !isNote(l) && l.indexOf('`') >= 0)) { a.forEach((l) => out.push(l)); return; }
    a.forEach((l, i) => { if (isNote(l) && l.indexOf('*/') < 0 && !(i > 0 && /\\$/.test(a[i - 1]))) return; out.push(l); });
  });
  return out.join('\n');
}
// job 서버에 올라가는 .js(켠 묶음 원본 빼고) — 묶음 밖에서 어떤 이름을 쓰는지 보려고
const onFiles = new Set([].concat.apply([], ON.map((m) => MODS[m].files)));
const ignored = new Set(fs.readFileSync(IGN, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
function pushedJs() {
  const out = [];
  fs.readdirSync(GS).forEach((f) => { if (/\.js$/.test(f) && !onFiles.has(f) && (!ignored.has(f) || (f === 'Code.js' && CARVE_ON))) out.push(f); });
  ['judge-remote', 'bk-remote'].forEach((d) => { const p = path.join(GS, d); if (fs.existsSync(p)) fs.readdirSync(p).forEach((f) => { if (/\.js$/.test(f)) out.push(d + '/' + f); }); });
  return out;
}
// ⑤ 켰으면 Code.js를 둘로 — 남는 것(job 서버에 올라가는 code-core/CodeCore.js)과 빼는 것(묶음 맨 앞에 붙임)
const CARVE_ON = ON.indexOf('caseproc') >= 0;
const esc = (n) => n.replace(/\$/g, '\\$');
let carve = null;
if (CARVE_ON) {
  const code = rd('Code.js'), { L, st } = chunks(code);
  // 남는 글 = 다른 올림 파일 + ⑤ 말고 다른 묶음 파일(묶음끼리 서로의 값은 못 보므로 거기서 쓰는 값도 남김)
  const others = pushedJs().filter((f) => f !== 'Code.js').map((f) => rd(f))
    .concat(ON.filter((m) => m !== 'caseproc' && MODS[m].k === 'js').map((m) => MODS[m].files.map((f) => rd(f)).join('\n'))).join('\n');
  const cand = new Set(st.filter((c) => CARVE_RE.test(c.name) && !CARVE_KEEP.test(c.name)).map((c) => c.name));
  const byName = {}; st.forEach((c) => { byName[c.name] = c; });
  const refRe = (n) => new RegExp('(^|[^\\w$.])' + esc(n) + '(?![\\w$])');
  // 남길 것이 더 안 생길 때까지 — 남는 글(다른 올림 파일 + Code.js 남는 덩어리)에서 이름이 나오는 상수·작은 함수는 남김
  let changed = true;
  while (changed) {
    changed = false;
    const kept = others + '\n' + st.filter((c) => !cand.has(c.name)).map((c) => c.text).join('\n');
    [...cand].forEach((n) => {
      const c = byName[n];
      if (!refRe(n).test(kept)) return;
      if (!c.fn || Buffer.byteLength(c.text) < 4000) { cand.delete(n); changed = true; }
    });
  }
  // pick — 이름을 적어 둔 Code.js 함수를 그 묶음으로(⑩). 못 찾으면 멈춤(이름이 바뀐 것)
  const pickText = {}, picked = new Set();
  ON.filter((m) => MODS[m].pick).forEach((m) => {
    pickText[m] = MODS[m].pick.map((n) => { const c = byName[n]; if (!c || !c.fn) throw new Error('묶음 「' + m + '」에 넣을 Code.js 함수 ' + n + '을(를) 못 찾음'); picked.add(n); return c.text; }).join('\n');
  });
  const keep = new Array(L.length).fill(true);
  st.forEach((c) => { if (cand.has(c.name) || picked.has(c.name)) for (let i = c.s; i < c.e; i++) keep[i] = false; });
  const coreFull = '// 자동 생성 — 직접 고치지 말 것. 원본 gs-backend/Code.js에서 사건처리 함수(쓸 때 받아오는 묶음 ⑤)를 뺀 job 서버 올림 사본. 생성: tools/build-lazy.js\n' +
    L.filter((_, i) => keep[i]).join('\n');
  const coreText = dropNotes(coreFull);
  const carvedText = '// ── Code.js(사건처리) ──\n' + st.filter((c) => cand.has(c.name)).map((c) => c.text).join('\n');
  // 남긴 값의 첫 줄(초기값)이 뺀 함수를 부르면 서버를 열 때마다 묶음을 받게 됨 — 알림
  const fnCand = [...cand].filter((n) => byName[n].fn);
  const loadWarn = st.filter((c) => !cand.has(c.name) && !c.fn && fnCand.some((n) => new RegExp('\\b' + esc(n) + '\\s*\\(').test(c.text.split('\n').filter((l) => !/^\/\//.test(l))[0] || ''))).map((c) => c.name);
  carve = { coreText, carvedText, pickText, names: [...cand], fnNames: fnCand, loadWarn, bytes: Buffer.byteLength(carvedText), coreBytes: Buffer.byteLength(coreText) };
}
const rdPushed = (f) => (f === 'Code.js' && carve ? carve.coreText : rd(f));
const outsideText = pushedJs().map((f) => rdPushed(f)).join('\n');
const outsideDecl = new Set();
pushedJs().forEach((f) => chunks(rdPushed(f)).st.forEach((c) => outsideDecl.add(c.name)));

const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const meta = {}, names = {}, shared = [], warn = [];
let engineNames = [];
// [12-17] 다른 묶음 안에서 쓰는 값도 「밖에서 쓰는 값」 — 묶음끼리는 서로의 이름을 못 봄
//  (배포 직후 점검: 이음매 점검표(③ 밤 묶음)가 ⑥의 YDK_SERVER_URL_·TXR_FORMS_를 못 찾음)
const otherModText = (mod) => ON.filter((m) => m !== mod && MODS[m].k === 'js')
  .map((m) => MODS[m].files.map((f) => rd(f)).join('\n') + (MODS[m].carve && carve ? '\n' + carve.carvedText : '') + (carve && carve.pickText[m] ? '\n' + carve.pickText[m] : '')).join('\n');
ON.forEach((mod) => {
  const M = MODS[mod];
  let text;
  if (M.k === 'text') {
    text = rd(M.files[0]);
    if (mod === 'engine') { const re = /window\.([A-Za-z_$][\w$]*)\s*=/g; let m; const s = new Set(); while ((m = re.exec(text))) s.add(m[1]); engineNames = [...s].sort(); }
  } else {
    const parts = [], fns = new Set(), skip = new Set();
    if (M.carve && carve) { parts.push(carve.carvedText); carve.fnNames.forEach((n) => fns.add(n)); }
    if (M.pick && !carve) throw new Error('묶음 「' + mod + '」은 ⑤(caseproc)와 함께 켜야 함');
    if (M.pick) { parts.push('// ── Code.js(' + M.pick.join('·') + ') ──\n' + carve.pickText[mod]); M.pick.forEach((n) => fns.add(n)); }
    M.files.forEach((f) => {
      const { st } = chunks(rd(f));
      // 묶음 밖(올라가는 파일)에서 쓰는 값은 묶음에서 빼서 대리 파일로 — 같은 것이 하나여야 함(SYS_AUDIT_PROBE_처럼 같은지 맞대는 값)
      st.forEach((c) => {
        if (c.fn) return;
        if (new RegExp('\\b' + c.name.replace(/\$/g, '\\$') + '\\b').test(outsideText + '\n' + otherModText(mod))) { shared.push({ mod, name: c.name, text: c.text }); skip.add(c.name); }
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
// ⑤를 켜면 원본 Code.js 대신 code-core/CodeCore.js가 올라간다(끄면 Code.js를 다시 올림)
if (CARVE_ON) { if (ignNew.indexOf('Code.js') < 0) ignNew.push('Code.js'); } else ignNew = ignNew.filter((l) => l.trim() !== 'Code.js');
const ignText = ignNew.join('\n') + '\n';

if (CHECK) {
  const bad = [];
  if (!fs.existsSync(STUB) || fs.readFileSync(STUB, 'utf8').replace(/\r\n/g, '\n') !== stub) bad.push('대리 파일(gs-backend/lazy-stubs/LazyStubs.js)이 원본과 다름 — node tools/build-lazy.js');
  ON.forEach((m) => { const p = path.join(LZ, meta[m].f); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== meta[m].text) bad.push('받아올 파일 app/lazy/' + meta[m].f + '이(가) 없거나 다름'); });
  if (fs.readFileSync(IGN, 'utf8').replace(/\r\n/g, '\n').split('\n').filter(Boolean).sort().join('|') !== ignNew.slice().sort().join('|')) bad.push('.claspignore가 켠 묶음과 다름');
  if (carve && (!fs.existsSync(CORE) || fs.readFileSync(CORE, 'utf8').replace(/\r\n/g, '\n') !== carve.coreText)) bad.push('job 서버 올림 사본(gs-backend/code-core/CodeCore.js)이 Code.js와 다름 — node tools/build-lazy.js');
  if (!carve && fs.existsSync(CORE)) bad.push('묶음 ⑤를 껐는데 code-core/CodeCore.js가 남아 있음 — node tools/build-lazy.js');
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
if (carve) { fs.mkdirSync(path.dirname(CORE), { recursive: true }); fs.writeFileSync(CORE, carve.coreText); }
else if (fs.existsSync(CORE)) fs.unlinkSync(CORE);
ON.forEach((m) => console.log(MODS[m].label + ': ' + (meta[m].b / 1024).toFixed(0) + 'KB → app/lazy/' + meta[m].f + (names[m] ? ' · 대리 ' + names[m].length + '개' : '')));
if (shared.length) console.log('묶음 밖에서도 쓰는 값: ' + shared.map((s) => s.name).join(', '));
if (engineNames.length) console.log('엔진 이름 ' + engineNames.length + '개');
warn.forEach((w) => console.log('⚠ ' + w));
console.log('대리 파일 ' + (Buffer.byteLength(stub) / 1024).toFixed(0) + 'KB');
if (carve) {
  console.log('⑤ Code.js에서 뺀 것 ' + carve.names.length + '개 ' + (carve.bytes / 1e6).toFixed(2) + 'MB · job 서버 올림 사본 ' + (carve.coreBytes / 1e6).toFixed(2) + 'MB');
  if (carve.loadWarn.length) console.log('⚠ 남긴 값의 초기값이 뺀 함수를 부름(서버 열 때마다 묶음을 받음): ' + carve.loadWarn.join(', '));
}
