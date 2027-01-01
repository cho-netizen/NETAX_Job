// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음 흉내 시험 — job 서버에 실제로 올라가는 파일만 실은 「가」와
//  원본 파일을 모두 실은 「나」(직결·시험과 같음)를 나란히 띄워, 같은 일을 시키면 결과가 글자까지 같은지 본다.
//  가: 받아오기(가짜 job.netax.kr = app/lazy/)·지문 맞대기·6시간 캐시·대리·엔진 판정 서버 길(가짜 판정 서버 = 원본 엔진)
//  돌리기: node tools/lazy-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), GS = path.join(ROOT, 'gs-backend');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const J = (x) => JSON.stringify(x);

// job 서버에 올라가는 파일(clasp 판단 그대로)
const push = JSON.parse(cp.execSync('clasp status --json', { cwd: GS }).toString()).filesToPush.map((f) => f.replace(/\\/g, '/'));
const pushJs = push.filter((f) => /\.js$/.test(f) && f !== 'appsscript.json');
const allTop = fs.readdirSync(GS).filter((f) => /\.js$/.test(f));
const engineSrc = fs.readFileSync(path.join(GS, 'manage', 'taxcalc-engine.html'), 'utf8');

function makeCtx(files, lazy) {
  const stats = { fetch: 0, judge: 0, tamper: null, down: false, by: {} };
  const cache = {};
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, Date, Math, JSON,
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      formatDate: (d) => new Date(d).toISOString().slice(0, 10), sleep() {}, newBlob: (d) => ({ getDataAsString: () => d })
    },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), getAll: (ks) => { const o = {}; ks.forEach((k) => { if (k in cache) o[k] = cache[k]; }); return o; }, put: (k, v) => { cache[k] = v; }, putAll: (o) => Object.assign(cache, o), remove: (k) => delete cache[k] }) },
    UrlFetchApp: {
      fetch: (u, opt) => {
        if (/job\.netax\.kr\/app\/lazy\//.test(u)) {
          stats.fetch++; const mk = u.split('/').pop().split('.')[0]; stats.by[mk] = (stats.by[mk] || 0) + 1;
          if (stats.down) return { getResponseCode: () => 404, getContentText: () => '' };
          let t = fs.readFileSync(path.join(ROOT, 'app', 'lazy', u.split('/').pop()), 'utf8');
          if (stats.tamper && u.indexOf(stats.tamper) >= 0) t = t.replace('window.', 'window .');
          return { getResponseCode: () => 200, getContentText: () => t };
        }
        if (/script\.google\.com/.test(u) && opt && opt.payload) {
          const b = JSON.parse(opt.payload);
          if (typeof b.eng === 'string') { stats.judge++; const w = {}; new Function('window', engineSrc.replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(w); return { getResponseCode: () => 200, getContentText: () => J({ r: JSON.parse(J(w[b.eng].apply(null, b.a) === undefined ? null : w[b.eng].apply(null, b.a))) }) }; }
        }
        throw new Error('시험에서 막은 바깥 호출: ' + u);
      }
    },
    HtmlService: { createHtmlOutputFromFile: (n) => { if (lazy && push.indexOf(n + '.html') < 0) throw new Error('No HTML file named ' + n); return { getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, getProperties: () => ({}) }), getUserProperties: () => ({ getProperty: () => null }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => [] }, Session: { getScriptTimeZone: () => 'Asia/Seoul', getActiveUser: () => ({ getEmail: () => '' }) },
    ContentService: { createTextOutput: (s) => ({ setMimeType() { return this; }, getContent: () => s }), MimeType: { JSON: 'json' } },
    Logger: { log() {} }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  files.forEach((f) => vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }));
  ctx.__stats = stats; ctx.__cache = cache;
  return ctx;
}

const A = makeCtx(pushJs, true);   // job 서버(받아오기)
const B = makeCtx(allTop, false);  // 원본 그대로(직결·시험)
// 다: 나누기 전 job 서버 — 올라가는 파일 그대로에 대리 대신 묶음 원본(점검표 거르기 등 job 서버만의 길까지 같게 견줌)
const modFiles = ['KnowHow.js', 'EnvWatch.js', 'SysAudit.js', 'SelfImprove.js', 'NexJudge.js', 'SelfInnov.js', 'CommSeams.js', 'DocRead.js'];
const C = makeCtx(pushJs.filter((f) => f !== 'lazy-stubs/LazyStubs.js').concat(modFiles.filter((f) => pushJs.indexOf(f) < 0)), false);
const NR = (x) => String(x).replace(/\r/g, '');
ok(typeof A.LAZY_MODS_ === 'object' && Object.keys(A.LAZY_MODS_).length >= 1, '가: 켠 묶음 ' + Object.keys(A.LAZY_MODS_ || {}).join('·'));
ok(typeof B.LAZY_MODS_ === 'undefined', '나: 받아오기 장치 안 씀(원본 그대로)');
const ON = A.LAZY_MODS_ || {};
ok(pushJs.indexOf('DocRead.js') < 0 === !!ON.docread && pushJs.indexOf('CommSeams.js') < 0 === !!ON.night, '켠 묶음 원본은 job 서버에 안 올라감');

// ① 넥스 도구 설명표
if (ON.nextools) {
  ok(A.DRIVE_TOOLS.length === B.DRIVE_TOOLS.length && A.DRIVE_TOOLS.length > 50, '① 도구 설명표 수 ' + A.DRIVE_TOOLS.length + ' = ' + B.DRIVE_TOOLS.length);
  ok(J(A.DRIVE_TOOLS.map((t) => t.name)) === J(B.DRIVE_TOOLS.map((t) => t.name)), '① 도구 이름 차례까지 같음');
  ok(J(A.DRIVE_TOOLS.find((t) => t.name === 'judge_tax_relief')) === J(B.DRIVE_TOOLS.find((t) => t.name === 'judge_tax_relief')), '① 손질(판정 칸 설명 떼기)까지 같음');
}
// ② 세액 엔진 — 넥스 계산 도구 길과 직접 부르는 길
const calls = [
  ['calculate_transfer_tax', { transferDate: '2026-03-02', acquisitionDate: '2015-05-10', transferPrice: 900000000, acquisitionPrice: 400000000, assetType: 'land', isRegistered: true }],
  ['calculate_gift_tax', { giftDate: '2026-04-01', giftAmount: 300000000, relation: '직계존속' }],
  ['calculate_inheritance_tax', { inheritanceDate: '2026-01-15', taxableEstateAmount: 2000000000, hasSpouse: true, childrenCount: 2 }],
  ['check_major_shareholder', { marketType: 'kospi', shareRatio: 0.02, marketValue: 6000000000, transferDate: '2026-05-01' }]
];
if (ON.engine) {
  calls.forEach(([n, i]) => { const a = A.runUiEngineCalcTool_(n, i), b = B.runUiEngineCalcTool_(n, i); ok(J(a) === J(b) && a != null, '② ' + n + ' 같음'); });
  ok(J(A.refundInterestRateAt_('2025-07-01')) === J(B.refundInterestRateAt_('2025-07-01')), '② 환급가산금 이율 같음');
  ok(J(A.getUiCalcEngine_().listBuildingPriceTablesByYearJS(2020)) === J(B.getUiCalcEngine_().listBuildingPriceTablesByYearJS(2020)), '② 건물 기준시가 표 같음');
  ok(A.__stats.by.engine === 1 && A.__stats.judge === 0, '② 엔진은 한 번만 받아옴(판정 서버 안 부름) — 받기 ' + J(A.__stats.by));
  // 다음 실행 — 캐시에서(받아오지 않음)
  const A2 = makeCtx(pushJs, true); Object.assign(A2.__cache, A.__cache);
  const r2 = A2.runUiEngineCalcTool_(calls[0][0], calls[0][1]);
  ok(J(r2) === J(B.runUiEngineCalcTool_(calls[0][0], calls[0][1])) && !A2.__stats.by.engine, '② 다음 실행은 캐시에서(받기 ' + J(A2.__stats.by) + ')');
  // 바꿔치기한 글 → 실행 안 하고 판정 서버 길로, 결과 같음
  const A3 = makeCtx(pushJs, true); A3.__stats.tamper = 'engine.';
  const r3 = A3.runUiEngineCalcTool_(calls[0][0], calls[0][1]);
  ok(A3.getUiCalcEngine_().__remote === true && /지문/.test(A3.getUiCalcEngine_().__why), '② 지문 다른 글은 실행 안 함 → 판정 서버 길');
  ok(J(r3) === J(B.runUiEngineCalcTool_(calls[0][0], calls[0][1])) && A3.__stats.judge >= 1, '② 판정 서버 길 결과 같음(부름 ' + A3.__stats.judge + ')');
  // 페이지가 멈춤 → 판정 서버 길
  const A4 = makeCtx(pushJs, true); A4.__stats.down = true;
  { const x = J(A4.runUiEngineCalcTool_(calls[1][0], calls[1][1])), y = J(B.runUiEngineCalcTool_(calls[1][0], calls[1][1])); ok(x === y && A4.getUiCalcEngine_().__remote, '② 받아오지 못하면 판정 서버 길로 같은 결과 — ' + (x === y ? '' : x.slice(0, 160) + ' / ' + y.slice(0, 160))); }
  ok(typeof A.getUiCalcEngine_().judgeTaxReliefJS === 'function' && typeof A4.getUiCalcEngine_().judgeTaxReliefJS === 'function', '② 두 길 모두 이름 그대로(판정 함수 있음)');
}
// ③ 밤 점검·이음매 점검표
if (ON.night) {
  const la = A.commSeamList_(), lb = C.commSeamList_();
  ok(la.length === lb.length && la.length > 200, '③ 이음매 점검표 줄 수 ' + la.length + ' = ' + lb.length);
  ok(J(la.map((x) => x.길)) === J(lb.map((x) => x.길)), '③ 점검표 줄 이름 같음');
  ok(NR(A.knhDispatch_).indexOf('knh') >= 0 && NR(A.knhDispatch_) === NR(B.knhDispatch_) && NR(A.docDetectType_) === NR(B.docDetectType_), '③④ 대리의 글은 진짜 함수 글(이음매 점검이 함수 글을 봄)');
  ok(A.knhDispatch_.name === 'knhDispatch_', '③ 대리 이름 그대로');
  ok(A.lazyText_('night').indexOf('var SYS_AUDIT_PROBE_') < 0 && typeof A.SYS_AUDIT_PROBE_ === 'object', '③ 같은 것이어야 하는 값(SYS_AUDIT_PROBE_)은 하나만 — 묶음에서 빼고 job 서버에');
  const seamLazy = la.find((x) => /쓸 때 받아오는 코드 묶음/.test(x.길));
  ok(seamLazy && seamLazy.fn() === '', '③ 배포 직후 점검 「쓸 때 받아오는 코드 묶음」 통과 — ' + (seamLazy ? seamLazy.fn() : '줄 없음'));
}
// ④ 서류 읽기
if (ON.docread) {
  const samples = ['부동산 매매계약서\n매도인 홍길동 매수인 김영희\n소재지 경기도 안양시 동안구\n매매대금 금 오억원정(₩500,000,000)\n계약금 50,000,000원 2025년 3월 2일\n잔금 450,000,000원 2025년 5월 30일',
    '등기사항전부증명서(말소사항 포함) - 토지\n【 갑 구 】\n1 소유권이전 2015년5월10일 제12345호 2015년4월1일 매매 소유자 홍길동 600101-*******',
    '가족관계증명서\n본인 홍길동 1960년 01월 01일\n가족사항\n부 홍아버지 1930년\n자녀 홍자녀 1990년 02월 02일'];
  ['docDetectType_', 'ctParseContract_', 'registryParse', 'docParseFamily_', 'ldDetect_', 'ihDetect_'].forEach((fn) => {
    if (typeof B[fn] !== 'function') { ok(false, '④ 원본에 ' + fn + ' 없음'); return; }
    samples.forEach((s, k) => { let a, b; try { a = J(A[fn](s)); } catch (e) { a = 'E:' + e.message; } try { b = J(B[fn](s)); } catch (e) { b = 'E:' + e.message; } ok(a === b, '④ ' + fn + ' 견본' + (k + 1) + ' 같음'); });
  });
  ok(typeof A.docDetectType_ === 'function' && A.LAZY_EXPORTS_.docread, '④ 서류 읽기 묶음은 부를 때 풀림');
}
// ⑤ 사건처리·교차검증(Code.js에서 뺀 것 + CrossCheck 등) · ⑥ 가끔 쓰는 것 — [12-17 묶음 셋째 판]
if (ON.caseproc || ON.rare) {
  const A0 = makeCtx(pushJs, true);
  ok(!A0.LAZY_EXPORTS_.caseproc && !A0.LAZY_EXPORTS_.rare && !A0.LAZY_EXPORTS_.desk && !A0.LAZY_EXPORTS_.ledger && !A0.LAZY_EXPORTS_.nex && !A0.__stats.fetch, '⑤⑥ 서버를 열기만 해서는 묶음을 안 받음(올림 파일 차례대로 실음 — 받기 ' + A0.__stats.fetch + ')');
  ok(pushJs.indexOf('Code.js') < 0 === !!ON.caseproc && (!ON.caseproc || pushJs.indexOf('code-core/CodeCore.js') === pushJs.indexOf('CiteCheck.js') + 1), '⑤ 원본 Code.js 대신 올림 사본이 Code.js 자리(CiteCheck.js 다음)에');
  ['caseproc', 'rare', 'desk', 'ledger', 'nex'].filter((m) => ON[m]).forEach((m) => {
    const names = A.LAZY_NAMES_[m] || [], bad = names.filter((n) => typeof B[n] !== 'function' || NR(A[n]) !== NR(B[n]));
    ok(names.length > 20 && !bad.length, ({ caseproc: '⑤', rare: '⑥', desk: '⑧', ledger: '⑨', nex: '⑩' })[m] + ' 대리 ' + names.length + '개 모두 원본 함수 글과 같음' + (bad.length ? ' — 다름 ' + bad.slice(0, 5).join(',') : ''));
  });
}
if (ON.caseproc) {
  const docs = ['부동산 매매계약서\n매도인 홍길동 매수인 김영희\n소재지 경기도 안양시 동안구 평촌동 100\n매매대금 금 오억원정(₩500,000,000)\n계약금 50,000,000원 2025년 3월 2일 지급\n잔금 450,000,000원 2025년 5월 31일',
    '취득세 영수필 확인서\n납세자 홍길동\n과세표준 400,000,000\n취득세 4,000,000 지방교육세 400,000\n납부일 2015-05-10'];
  docs.forEach((d, k) => { let a, b; try { a = J(A.cpfCommon_(d, {}, {}, null)); } catch (e) { a = 'E:' + e.message; } try { b = J(B.cpfCommon_(d, {}, {}, null)); } catch (e) { b = 'E:' + e.message; } ok(a === b && !/^E:/.test(a), '⑤ 서류 글에서 칸 뽑기(cpfCommon_) 견본' + (k + 1) + ' 같음'); });
  ['KakaoTalk_20251201_120000.jpg', '스캔_0001.pdf', '매매계약서_홍길동.pdf'].forEach((n) => ok(J(A.tcBlandName_(n)) === J(B.tcBlandName_(n)), '⑤ 뜻 없는 이름 가름 ' + n + ' 같음'));
  ok(J(A.caseProcValueText_({ v: 500000000, src: '계약서' })) === J(B.caseProcValueText_({ v: 500000000, src: '계약서' })), '⑤ 값 글로 적기 같음');
  ok(A.LAZY_EXPORTS_.caseproc && A.__stats.by.caseproc === 1, '⑤ 사건처리 묶음은 부를 때 한 번만 받아 풂(받기 ' + J(A.__stats.by) + ')');
  ok(A.lazyText_('caseproc').indexOf('var AK_IN_SANDBOX_') < 0 && A.AK_IN_SANDBOX_ === false, '⑤ 밖에서도 쓰는 값(AK_IN_SANDBOX_)은 묶음에서 빼고 job 서버에 하나만');
  // 남긴 1분 틱 길은 job 서버에 그대로(대리 아님)
  ok(['cpPrereadTick', 'cpWatchTick_', 'cpFlowQueueRun_', 'caseProcLoad_', 'caseProcNow_'].every((n) => typeof A[n] === 'function' && (A.LAZY_NAMES_.caseproc || []).indexOf(n) < 0), '⑤ 1분 틱이 매번 부르는 함수·작은 도우미는 job 서버에 그대로');
}
// [12-17 배포 직후 점검에서 찾음] 묶음 안에만 있는 값을 묶음 밖(올림 파일)·다른 묶음이 쓰면 그 자리에서 「is not defined」 —
//  묶음끼리는 서로의 이름을 못 봄(이음매 점검표(③)가 ⑥의 YDK_SERVER_URL_·TXR_FORMS_를 못 찾았음). 한 줄에 여럿 선언한 값까지 본다.
{
  const jsMods = Object.keys(ON).filter((m) => m !== 'engine');
  const T = {}; jsMods.forEach((m) => { T[m] = A.lazyText_(m); });
  const pushTxt = pushJs.map((f) => fs.readFileSync(path.join(GS, f), 'utf8')).join('\n');
  const esc = (n) => n.replace(/\$/g, '\\$');
  const valNames = (t) => { const out = new Set(); t.split('\n').forEach((l) => { const m = /^(var|const|let)\s+(.*)/.exec(l); if (!m) return; const re = /(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g; let x; while ((x = re.exec(m[2].split(';')[0]))) out.add(x[1]); }); return out; };
  jsMods.forEach((m) => {
    const outside = pushTxt + '\n' + jsMods.filter((o) => o !== m).map((o) => T[o]).join('\n');
    const bad = [...valNames(T[m])].filter((n) => new RegExp('(^|[^\\w$.])' + esc(n) + '(?![\\w$])').test(outside));
    ok(!bad.length, '묶음 「' + m + '」 안에만 있는 값을 밖·다른 묶음이 쓰지 않음' + (bad.length ? ' — ' + bad.join(', ') : ''));
  });
}
// ⑧ 가끔 부르는 것 — [2027-01-01 성능정비 01]
if (ON.desk) {
  ['경기도 안양시 동안구 평촌동 100', '서울특별시 강남구 역삼동 1', '부산광역시 해운대구 우동 2', '없는 곳'].forEach((a) => ok(J(A.taxOfficeFromAddress_(a)) === J(B.taxOfficeFromAddress_(a)), '⑧ 관할 세무서 찾기 「' + a + '」 같음'));
  ok(!!B.taxOfficeFromAddress_('서울특별시 강남구 역삼동 1'), '⑧ 관할 세무서가 실제로 나옴');
  ok(J(A.nxfGate_('위임장', '# 위임장')) === J(B.nxfGate_('위임장', '# 위임장')), '⑧ 서식 흉내 막기 같음');
  ok(J(A.ntfTokens_('일시적 2주택 비과세 중복보유 기간')) === J(B.ntfTokens_('일시적 2주택 비과세 중복보유 기간')), '⑧ 예규 찾기 낱말 가르기 같음');
  ok(['receiptSms_trackTick_', 'og_tick_', 'ntxToolGate_'].every((n) => typeof A[n] === 'function' && (A.LAZY_NAMES_.desk || []).indexOf(n) < 0), '⑧ 1분 틱·도구마다 거치는 것은 job 서버에 그대로');
}
// ⑨ 사건 장부 · ⑩ 넥스 대화 — [2027-01-02 성능정비 01 ③]
if (ON.ledger && ON.nex) {
  const T = makeCtx(pushJs, true), T2 = makeCtx(pushJs, true); let te = '';
  try { T.cpWatchTick_({}, Date.now(), 270000); } catch (e) { te = e.message; }
  ok(!te && !T.LAZY_EXPORTS_.ledger && !T.LAZY_EXPORTS_.nex, '⑨⑩ 할 일 없는 1분 틱은 장부·넥스 묶음을 안 풂' + (te ? ' — ' + te : ''));
  ['양도소득세', '증여세', '상속세', '자문'].forEach((t) => ok(J(T2.ledgerTaxCode_(t)) === J(B.ledgerTaxCode_(t)), '⑨ 세목 가르기 「' + t + '」 같음'));
  ok(T2.LAZY_EXPORTS_.ledger && !T2.LAZY_EXPORTS_.nex, '⑨ 장부만 쓰면 넥스 묶음은 안 풂');
  ok(['or_tick_', 'nfRun_', 'nfEumScan_', 'or_actor_', 'vw_tick_'].every((n) => typeof A[n] === 'function' && (A.LAZY_NAMES_.ledger || []).concat(A.LAZY_NAMES_.nex || []).indexOf(n) < 0), '⑩ 1분 틱이 매번 부르는 것은 job 서버에 그대로');
  const body = { context: { aiPanel: true, menu: 'case' }, messages: [{ role: 'user', content: '이 사건 처리하자' }] };
  const sp = (X) => { try { return J(X.buildContextSystemPrompt('바탕 지시문', JSON.parse(J(body)))); } catch (e) { return 'E:' + e.message; } };
  const a = sp(A), b = sp(B); ok(a === b && a.length > 200 && !/^E:/.test(a), '⑩ 넥스 지시문 짓기 같음' + (a === b ? '(' + a.length + '자) ' + a.slice(0, 60) : ' — ' + a.slice(0, 120) + ' / ' + b.slice(0, 120)));
  const pr = (X) => { try { return J(X.callClaude({ __probe: X.SYS_AUDIT_PROBE_, context: { aiPanel: true }, messages: [{ role: 'user', content: 'x' }] }, X.eval ? undefined : 'claude-opus-5-6', {}, {}, 1000, { static: '', dynamic: '' }, 'x')); } catch (e) { return 'E:' + e.message; } };
  const c = pr(A), d = pr(B); ok(c === d && c.length > 1000 && !/^E:/.test(c), '⑩ 넥스에게 보낼 짐(도구 목록까지) 같음 — ' + (c === d ? c.length + '자 ' + c.slice(0, 80) : c.slice(0, 160) + ' / ' + d.slice(0, 160)));
}
// 모든 묶음 — 받아와 풀리고 대리 이름이 모두 진짜 함수로 있음
const chk = A.lazyCheck_();
ok(chk.length === Object.keys(ON).length && chk.every((x) => x.ok), '모든 묶음 점검 ' + J(chk.map((x) => x.mod + (x.ok ? '✓' : '✗' + (x.오류 || x.없는이름)))));
// 다른 곳에 같은 이름 대리가 겹치지 않음(올라가는 파일과)
console.log((fail ? '✗' : '✓') + ' 코드 묶음 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
