// [2026-12-11] 위택스 도구 흉내 시험 — 세무관청 서버(gs-gov WetaxGov.js)·job 대리(HtxJob.js wtx_*)·커넥터(wetax-bg.js)를 가짜로 돌린다.
// 실행: node tools/wtx-check.js [커넥터 폴더, 기본 C:/NX-extension]
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const EXT = process.argv[2] || 'C:/NX-extension';
if (!require('fs').existsSync(require('path').join(EXT, 'hometax-bg.js'))) { console.log('건너뜀 — ' + EXT + '에 홈택스 손이 든 커넥터(1.10.0 이상)가 없음'); process.exit(0); }
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };

function mkGas() {
  const cache = new Map(), props = new Map(), sent = [];
  const ctx = {
    console, JSON, Date, Math, String, Number, Array, Object, RegExp, Error, Promise,
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, String(v)), remove: (k) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)), setProperties: (o) => Object.keys(o).forEach((k) => props.set(k, String(o[k]))), deleteProperty: (k) => props.delete(k) }) },
    Utilities: {
      sleep: () => {}, formatDate: () => '2026-12-11 16:00:00',
      computeDigest: (alg, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (a) => Buffer.from(a.map((b) => (b + 256) % 256)).toString('base64url'),
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }
    },
    UrlFetchApp: { fetch: (u, o) => ctx.__fetch(u, o) },
    ContentService: { createTextOutput: (s) => ({ setMimeType: () => ({ s }) }), MimeType: { JSON: 1 } },
    __cache: cache, __props: props, __sent: sent
  };
  ctx.globalThis = ctx; vm.createContext(ctx); return ctx;
}

// ---- 화면 사전 ----
const dict = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'wetax-screens.json'), 'utf8'));
ok(dict.screens.length >= 140, '화면 사전 140화면 넘음(' + dict.screens.length + ')');
ok(dict.screens.every((s) => /^\/(etr|etq|tcp)\/[A-Za-z0-9\/]+\.do$/.test(s.url) && s.name && s.grade), '모든 화면에 주소·이름·등급');
ok(!/\d{6}-?[1-8]\d{6}/.test(JSON.stringify(dict)), '사전에 주민번호 모양 없음');
const byName = (n) => dict.screens.find((s) => s.name === n);
ok(byName('위임자 조회').grade === '가' && byName('양도소득분 신고내역').grade === '가', '조회·신고내역은 가');
ok(byName('양도소득분 신고').grade === '나' && byName('위임자 등록').grade === '나', '신고·등록 화면은 나(단추는 다)');
ok(byName('회원정보변경').grade === '안 함' && byName('환급계좌 신고').grade === '안 함', '설정 바꾸기 화면은 안 함');

// ---- 세무관청 서버 ----
const gov = mkGas();
['Gov.js', 'HometaxGov.js', 'WetaxGov.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-gov', f), 'utf8'), gov, { filename: f }));
const KEY = 'whk_' + 'a'.repeat(64), H = crypto.createHash('sha256').update(KEY).digest('hex');
let dictFetch = 0;
gov.__fetch = (u, o) => {
  if (/wetax-screens\.json/.test(u)) { dictFetch++; return { getContentText: () => JSON.stringify(dict) }; }
  const b = JSON.parse(o.payload);
  if (b.op === 'verify') return { getContentText: () => JSON.stringify(b.lk === 'L'.repeat(64) ? { ok: true } : { error: '인증 실패' }) };
  if (b.fn === 'htx_keyHas_') return { getContentText: () => JSON.stringify({ r: b.a[0] === H }) };
  if (b.fn === 'tg_ready_') return { getContentText: () => JSON.stringify({ r: true }) };
  if (b.fn === 'tg_send_') { gov.__sent.push(b.a[0]); return { getContentText: () => JSON.stringify({ r: { ok: true } }) }; }
  return { getContentText: () => '{"error":"?"}' };
};
const post = (body) => JSON.parse(gov.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const link = (fn, a) => post({ __govlink: { lk: 'L'.repeat(64), fn, a: a || [] } });
const W = (fn, a) => link(fn, a).r;

ok(link('wtx_put_', [{ op: 'status' }]).r.ok === true, '연결 열쇠로 wtx_put_ 부름');
ok(W('wtx_find_', ['양도소득분']).count >= 3, 'find 양도소득분');
ok(W('wtx_menus_', ['위임']).menus['위임'].length >= 5, 'menus 위임');
ok(/화면 사전에 없는/.test(W('wtx_put_', [{ op: 'open', url: '/etq/zzz/X999999M01.do' }]).error), '사전에 없는 주소 거절');
ok(/모양이 아님/.test(W('wtx_put_', [{ op: 'open', url: 'https://evil/x.do' }]).error), '바깥 주소 거절');
ok(/설정을 바꾸는/.test(W('wtx_put_', [{ op: 'open', url: byName('회원정보변경').url }]).error), '안 함 화면 거절');
ok(W('wtx_put_', [{ op: 'delete' }]).ok === false, '모르는 동작 거절');
ok(/승인 표/.test(W('wtx_put_', [{ op: 'press', url: byName('위임자 등록').url, button: '등록' }]).error), '승인 표 없이 누르기 거절');
ok(/승인 표를 만들지/.test(W('wtx_approve_', [{ url: byName('지방세 납부대상').url, button: '납부하기' }]).error), '납부 단추 승인 표 거절');
const ap = W('wtx_approve_', [{ url: byName('위임자 등록').url, button: '등록', what: '시험' }]);
ok(ap.ok && ap.ap.site === 'wetax', '승인 표 만듦');
ok(/다릅니다/.test(W('wtx_put_', [{ op: 'press', url: byName('위임자 등록').url, button: '해지', ticket: ap.ticket }]).error), '표와 단추가 다르면 거절');
// 표는 한 번 쓰면 없어짐(다른 단추로 시도해도 소모됨)
const ap2 = W('wtx_approve_', [{ url: byName('위임자 등록').url, button: '등록', what: '시험' }]);
const put = W('wtx_put_', [{ op: 'press', url: byName('위임자 등록').url, button: '등록', ticket: ap2.ticket }]);
ok(put.ok, '승인 표로 누르기 일감 걸림');
ok(/승인 표가 없거나/.test(W('wtx_put_', [{ op: 'press', url: byName('위임자 등록').url, button: '등록', ticket: ap2.ticket }]).error), '같은 표 두 번 못 씀');
// 홈택스 승인 표로는 위택스 단추를 못 누름
const hap = W('htx_approve_', [{ menu: '0104010100', button: '등록' }]);
ok(/다릅니다/.test(W('wtx_put_', [{ op: 'press', url: byName('위임자 등록').url, button: '등록', ticket: hap.ticket }]).error), '홈택스 표로 위택스 못 누름');
// 커넥터 poll이 위택스 일감을 받음(site:wetax, url)
const op = W('wtx_put_', [{ op: 'open', url: byName('위임자 조회').url, cond: { dlgpNm: '' } }]);
let got = null; for (let i = 0; i < 5 && !(got && got.site === 'wetax' && got.op === 'open'); i++) got = post({ action: 'htx_conn', ckey: KEY, op: 'poll' }).job;
ok(got && got.site === 'wetax' && got.url === byName('위임자 조회').url && got.id === op.id, 'poll이 위택스 일감(site·url) 돌려줌');
const apv = post({ action: 'htx_conn', ckey: KEY, op: 'apv', ticket: ap2.ticket });
ok(apv.ok && apv.ap.menu === byName('위임자 등록').url && apv.ap.site === 'wetax', '커넥터 apv가 위택스 표(주소) 확인');
// 답 돌려주기 → wtx_wait_
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: op.id, result: { site: 'wetax', ok: true, read: { title: '위임자 조회' } } });
ok(W('wtx_wait_', [op.id]).read.title === '위임자 조회', 'wtx_wait_가 답 받음');
// 로그인 풀림 → 텔레그램 한 번(위택스 글), 두 번째는 안 보냄, 홈택스 알림 표시는 안 건드림
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: 'w1', result: { site: 'wetax', ok: false, need: 'login' } });
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: 'w2', result: { site: 'wetax', ok: false, need: 'login' } });
ok(gov.__sent.length === 1 && /위택스 로그인/.test(gov.__sent[0]), '위택스 로그인 풀림 알림 한 번');
ok(!gov.__props.get('HTX_LOGIN_TOLD'), '홈택스 알림 표시는 그대로');
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: 'h1', result: { ok: false, need: 'login' } });
ok(gov.__sent.length === 2 && /홈택스 로그인/.test(gov.__sent[1]), '홈택스 답은 홈택스 알림으로');
ok(W('wtx_status_', []).loginTold, 'wtx_status_ 로그인 풀림 표시');

// ---- job 대리 ----
const job = mkGas();
job.bkwt_keyHas_ = () => true;
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend', 'HtxJob.js'), 'utf8'), job, { filename: 'HtxJob.js' });
job.__fetch = (u, o) => { const b = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(post(b)) }; };
gov.__props.delete('GOV_LINK_HASH'); job.__props.set('GOV_LINK_KEY', 'L'.repeat(64));
ok(job.wtx_nex_({ action: 'press' }).ok === false, '넥스 도구로 바로 누르기 거절');
ok(/url/.test(job.wtx_nex_({ action: 'open' }).error), 'open에 url 없으면 거절');
ok(job.wtx_nex_({ action: 'find', q: '위임자' }).count >= 2, 'job find');
ok(job.HTX_ACTIONS_.indexOf('wtx_press') >= 0, '카드 입구 wtx_press');
const code = fs.readFileSync(path.join(ROOT, 'gs-backend', 'Code.js'), 'utf8');
ok(/wetax_press: \{ gas: 'wtx_press'/.test(code) && /name: 'wetax',/.test(code) && /block\.name === 'wetax'/.test(code), 'Code.js 도구·카드·실행 길');
ok(/JOB_PROPOSE_ACTIONS_\.wetax_press/.test(fs.readFileSync(path.join(ROOT, 'gs-backend', 'CommSeams.js'), 'utf8')), '이음매 점검 줄');

// ---- 커넥터 ----
(async () => {
  const man = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
  ok(/^1\.(1[1-9]|[2-9][0-9])\.\d+$/.test(man.version) && man.host_permissions.indexOf('https://www.wetax.go.kr/*') >= 0, '커넥터 1.11 이상·위택스 권한');
  ok(/importScripts\('wetax-bg\.js'\)/.test(fs.readFileSync(path.join(EXT, 'background.js'), 'utf8')), 'background가 wetax-bg.js 실음');
  ok(/job\.site === 'wetax'/.test(fs.readFileSync(path.join(EXT, 'hometax-bg.js'), 'utf8')), 'hometax-bg가 위택스 일감을 넘김');
  const src = fs.readFileSync(path.join(EXT, 'wetax-bg.js'), 'utf8');
  const mk = (tabs, page) => {
    const calls = { upd: [], exec: [] };
    const api = { runtime: { getManifest: () => ({ version: '1.11.0' }) }, tabs: { query: async () => tabs, update: async (id, o) => { calls.upd.push(o.url); }, get: async () => ({ status: 'complete' }) },
      scripting: { executeScript: async (o) => { calls.exec.push(o); if (o.files || (o.args && o.args.length === 1)) return [{}]; return [{ result: await page(o.target.tabId, o.args[0], o.args[1]) }]; } } };
    const ctx = { api, console, setTimeout: (f, ms) => setTimeout(f, ms >= 60000 ? ms : Math.min(ms, 5)), clearTimeout, Promise, JSON, Date, Math, String, Number, Array, Object, RegExp, Error };
    vm.createContext(ctx); vm.runInContext(src, ctx); return { ctx, calls };
  };
  const run = (e, m) => new Promise((res) => e.ctx.handleNxWt_(m, res));
  let e = mk([], async () => null);
  let r = await run(e, { op: 'status' }); ok(r.need === 'login' && r.site === 'wetax', '위택스 탭 없으면 로그인 필요');
  e = mk([{ id: 3, url: 'https://www.wetax.go.kr/main.do' }], async (id, n) => (n === 'status' ? { login: false } : {}));
  r = await run(e, { op: 'open', url: '/etq/taf/tai/i0201/I020101M01.do' }); ok(r.need === 'login' && e.calls.upd.length === 0, '로그인 풀리면 화면 안 옮김');
  e = mk([{ id: 3, url: 'https://www.wetax.go.kr/main.do' }], async (id, n, a) => { if (n === 'status') return { login: true, path: '/etq/taf/tai/i0201/I020102M01.do' }; if (n === 'read') return { title: '위임자 조회', args: a }; if (n === 'press') return { pressed: a[0] }; if (n === 'fill') return { note: ['x: 넣음'] }; return {}; });
  r = await run(e, { op: 'open', url: '/etq/taf/tai/i0201/I020101M01.do', cond: { dlgpNm: '홍' }, rows: 999 });
  ok(r.ok && e.calls.upd[0] === 'https://www.wetax.go.kr/etq/taf/tai/i0201/I020101M01.do' && r.read.args[2] === 300, 'open이 위택스 주소로 옮기고 읽음(줄 300까지)');
  r = await run(e, { op: 'open', url: 'https://evil.com/x.do' }); ok(!r.ok && /모양이 아님/.test(r.error), '바깥 주소 거절');
  r = await run(e, { op: 'delete' }); ok(!r.ok, '모르는 동작 거절');
  r = await run(e, { op: 'press', menu: '/etq/taf/tai/i0201/I020102M01.do', button: '등록' }); ok(!r.ok && /승인 표/.test(r.error), '승인 표 없이 누르기 거절');
  r = await run(e, { op: 'press', menu: '/etq/taf/tai/i0201/I020102M01.do', button: '등록', apOk: { ap: { menu: '/etq/taf/tai/i0201/I020102M01.do', button: '해지' } } }); ok(!r.ok, '표와 단추 다르면 거절');
  r = await run(e, { op: 'press', menu: '/etr/lit/b0703/B070301M01.do', button: '신고', apOk: { ap: { menu: '/etr/lit/b0703/B070301M01.do', button: '신고' } } }); ok(!r.ok && /화면/.test(r.error), '탭이 승인한 화면이 아니면 거절');
  r = await run(e, { op: 'press', menu: '/etq/taf/tai/i0201/I020102M01.do', button: '등록', apOk: { ap: { menu: '/etq/taf/tai/i0201/I020102M01.do', button: '등록' } } }); ok(r.ok && r.read.pressed === '등록', '표·화면·단추 맞으면 한 번 누름');
  // 홈택스 직통 줄이 위택스 일감을 위택스 손으로 넘기는지
  const hsrc = fs.readFileSync(path.join(EXT, 'hometax-bg.js'), 'utf8');
  ok(/handleNxWt_ : handleNxHt_/.test(hsrc) && /url: job\.url/.test(hsrc), 'htPoll_ 갈래(site·url 넘김)');
  // 읽개 금지 규칙
  const page = fs.readFileSync(path.join(EXT, 'wetax-page.js'), 'utf8');
  ok(/BAD_FIELD = \/주민/.test(page) && /NoEnc/.test(page) && /납부하기\|\^납부\$\|결제/.test(page), '읽개: 주민번호 칸 안 넣음·납부 결제 안 누름');
  console.log('위택스 도구 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})();
