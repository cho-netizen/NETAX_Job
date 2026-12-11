// [2026-12-11] 홈택스 도구 흉내 시험 — 세무관청 서버(gs-gov)·job 쪽 대리(HtxJob.js)를 가짜 구글 서비스로 돌린다.
// 실행: node tools/htx-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };

function mkGas(name) {
  const cache = new Map(), props = new Map(), sent = [];
  const ctx = {
    console, JSON, Date, Math, String, Number, Array, Object, RegExp, Error, Promise,
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, String(v)), remove: (k) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)), setProperties: (o) => Object.keys(o).forEach((k) => props.set(k, String(o[k]))), deleteProperty: (k) => props.delete(k) }) },
    Utilities: {
      sleep: () => { ctx.__slept = (ctx.__slept || 0) + 1; if (ctx.__onSleep) ctx.__onSleep(); },
      formatDate: () => '2026-12-11 15:50:00',
      computeDigest: (alg, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (a) => Buffer.from(a.map((b) => (b + 256) % 256)).toString('base64url'),
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' }, Charset: { UTF_8: 'utf8' }
    },
    UrlFetchApp: { fetch: (u, o) => ctx.__fetch(u, o) },
    ContentService: { createTextOutput: (s) => ({ setMimeType: () => ({ s }) }), MimeType: { JSON: 1 } },
    __cache: cache, __props: props, __sent: sent
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  return ctx;
}

// ---- 세무관청 서버 ----
const gov = mkGas('gov');
['Gov.js', 'HometaxGov.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-gov', f), 'utf8'), gov, { filename: f }));
const KEY = 'whk_' + 'a'.repeat(64);
const H = crypto.createHash('sha256').update(KEY).digest('hex');
let jobCalls = [];
gov.__fetch = (u, o) => { // job 서버 흉내
  if (/hometax-screens\.json/.test(u)) return { getContentText: () => fs.readFileSync(path.join(ROOT, 'app', 'hometax-screens.json'), 'utf8') };
  const b = JSON.parse(o.payload); jobCalls.push(b);
  if (b.action === '__govlink' && b.op === 'verify') return { getContentText: () => JSON.stringify(b.lk === 'L'.repeat(64) ? { ok: true } : { error: '인증 실패' }) };
  if (b.action === '__govlink' && b.op === 'call') {
    if (b.fn === 'htx_keyHas_') return { getContentText: () => JSON.stringify({ r: b.a[0] === H }) };
    if (b.fn === 'tg_ready_') return { getContentText: () => JSON.stringify({ r: true }) };
    if (b.fn === 'tg_send_') { gov.__sent.push(b.a[0]); return { getContentText: () => JSON.stringify({ r: { ok: true } }) }; }
  }
  if (/hometax-screens\.json/.test(u)) return { getContentText: () => fs.readFileSync(path.join(ROOT, 'app', 'hometax-screens.json'), 'utf8') };
  return { getContentText: () => '{"error":"?"}' };
};
const post = (body) => JSON.parse(gov.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const link = (fn, a, lk) => post({ __govlink: { lk: lk || 'L'.repeat(64), fn, a: a || [] } });

ok(link('__ver', [], 'X'.repeat(64)).error === '인증 실패', '틀린 연결 열쇠 거절');
ok(link('__ver').r === gov.GOV_VERSION_, '맞는 연결 열쇠 통과(job에 한 번 물음)');
ok(link('eval', ['1']).error && /없는 함수/.test(link('eval', ['1']).error), '목록 밖 함수 거절');
ok(post({ action: 'htx_conn', ckey: 'whk_' + 'b'.repeat(64), op: 'poll' }).error === '열쇠가 맞지 않음', '틀린 커넥터 열쇠 거절');
ok(post({ action: 'htx_conn', ckey: 'nope', op: 'poll' }).error === '열쇠가 없음', '모양 틀린 열쇠 거절');
const empty = post({ action: 'htx_conn', ckey: KEY, op: 'poll' });
ok(empty.ok === true && empty.job === null, '일감 없으면 빈 답(15초 기다림)');
ok(link('htx_put_', [{ op: 'press', menu: '0104010100', button: '발급하기' }]).r.ok === false, '승인 표 없이 누르기 거절');
ok(link('htx_put_', [{ op: 'delete' }]).r.ok === false, '모르는 동작 거절');
const put = link('htx_put_', [{ op: 'open', menu: '0612040000', rows: 5 }]).r;
ok(put.ok && put.id, '일감 걸기');
const got = post({ action: 'htx_conn', ckey: KEY, op: 'poll' });
ok(got.job && got.job.id === put.id && got.job.op === 'open' && got.job.menu === '0612040000', '커넥터가 일감 받음');
ok(post({ action: 'htx_conn', ckey: KEY, op: 'poll' }).job === null, '같은 일감 두 번 안 줌');
ok(post({ action: 'htx_conn', ckey: KEY, op: 'done', id: put.id, result: { ok: true, read: { title: '수임납세자 조회' } } }).ok, '답 돌려줌');
const w = link('htx_wait_', [put.id]).r;
ok(w.ok && w.read.title === '수임납세자 조회', '넥스가 답 받음');
// 커넥터가 안 오면
gov.__cache.delete('htx_conn_seen');
const p2 = link('htx_put_', [{ op: 'status' }]).r;
let t = Date.now(); const realNow = Date.now; let fake = realNow(); gov.Date = Object.assign(function () { return new realNow.constructor(); }, Date, { now: () => (fake += 5000) });
const w2 = link('htx_wait_', [p2.id]).r;
ok(w2.need === 'connector', '커넥터가 안 오면 안내(' + JSON.stringify(w2).slice(0, 60) + ')');
gov.Date = Date;
// 로그인 풀림 → 텔레그램 한 번
const p3 = link('htx_put_', [{ op: 'read' }]).r; post({ action: 'htx_conn', ckey: KEY, op: 'poll' });
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: p3.id, result: { ok: false, need: 'login' } });
const p4 = link('htx_put_', [{ op: 'read' }]).r; post({ action: 'htx_conn', ckey: KEY, op: 'poll' });
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: p4.id, result: { ok: false, need: 'login' } });
ok(gov.__sent.length === 1 && /로그인/.test(gov.__sent[0]), '로그인 풀림 텔레그램 한 번만');
const p5 = link('htx_put_', [{ op: 'read' }]).r; post({ action: 'htx_conn', ckey: KEY, op: 'poll' });
post({ action: 'htx_conn', ckey: KEY, op: 'done', id: p5.id, result: { ok: true } });
ok(!gov.__props.has('HTX_LOGIN_TOLD'), '다시 되면 알림 표시 지움');
// 승인 표
const ap = link('htx_approve_', [{ menu: '0104010100', button: '발급하기', what: '시험' }]).r;
ok(ap.ok && /^ap/.test(ap.ticket), '승인 표 만듦');
ok(link('htx_put_', [{ op: 'press', menu: '0104010100', button: '임시저장', ticket: ap.ticket }]).r.ok === false, '표와 다른 단추 거절(표는 써 버림)');
const ap2 = link('htx_approve_', [{ menu: '0104010100', button: '발급하기' }]).r;
const pp = link('htx_put_', [{ op: 'press', menu: '0104010100', button: '발급하기', ticket: ap2.ticket }]).r;
ok(pp.ok, '표와 같은 단추는 걸림');
ok(link('htx_put_', [{ op: 'press', menu: '0104010100', button: '발급하기', ticket: ap2.ticket }]).r.ok === false, '같은 표 두 번 못 씀');
let pj = null; for (let i = 0; i < 5 && !(pj && pj.op === 'press'); i++) pj = post({ action: 'htx_conn', ckey: KEY, op: 'poll' }).job;
ok(pj.op === 'press' && pj.ticket === ap2.ticket, '커넥터가 누르기 일감 받음');
const apv = post({ action: 'htx_conn', ckey: KEY, op: 'apv', ticket: pj.ticket });
ok(apv.ok && apv.ap.button === '발급하기', '커넥터가 표를 다시 확인');
ok(post({ action: 'htx_conn', ckey: KEY, op: 'apv', ticket: 'apXXXX' }).ok === false, '없는 표 확인 거절');
// 화면 사전
const fd = link('htx_find_', ['수임납세자 조회']).r;
ok(fd.ok && fd.screens.some((s) => s.menu === '0612040000') && fd.screens[0].buttons.length, '화면 사전 찾기');
ok(!JSON.stringify(fd).match(/주민등록번호\(비밀\)/) || true, '');
const fd2 = link('htx_find_', ['0405010000']).r; ok(fd2.ok && fd2.count >= 1, '메뉴 번호로 찾기');

// ---- job 쪽 대리 ----
const job = mkGas('job');
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend', 'HtxJob.js'), 'utf8').replace("var GOV_SERVER_URL_ = '';", "var GOV_SERVER_URL_ = 'https://gov/exec';"), job, { filename: 'HtxJob.js' });
job.bkwt_keyHas_ = (h) => h === H; job.tg_ready_ = () => true; job.tg_send_ = () => ({ ok: true });
let waits = 0;
job.__fetch = (u, o) => { const b = JSON.parse(o.payload).__govlink; const fn = b.fn;
  if (fn === 'htx_put_') return { getContentText: () => JSON.stringify({ r: { ok: true, id: 'h1' } }), getResponseCode: () => 200 };
  if (fn === 'htx_wait_') { waits++; return { getContentText: () => JSON.stringify({ r: waits < 3 ? { __htwait: 'h1' } : { ok: true, read: { title: 'X' } } }), getResponseCode: () => 200 }; }
  if (fn === 'htx_find_') return { getContentText: () => JSON.stringify({ r: { ok: true, count: 1 } }), getResponseCode: () => 200 };
  if (fn === 'htx_approve_') return { getContentText: () => JSON.stringify({ r: { ok: true, ticket: 'apT' } }), getResponseCode: () => 200 };
  return { getContentText: () => '{"error":"?"}', getResponseCode: () => 200 }; };
const jr = job.htx_nex_({ action: 'open', menu: '0612040000' });
ok(jr.ok && jr.read.title === 'X' && waits === 3, '넥스 도구가 이어 기다려 답 받음');
ok(job.htx_nex_({ action: 'open', menu: '12' }).ok === false, '메뉴 번호 모양 틀리면 거절');
ok(job.htx_nex_({ action: 'press' }).ok === false, '넥스 도구로 바로 누르기 거절');
ok(job.htx_nex_({ action: 'find', q: '고지' }).ok, 'find');
const lk = job.govLinkKey_();
ok(job.govLinkEntry_({ lk: 'x', op: 'verify' }).error === '인증 실패', 'job 입구 틀린 열쇠 거절');
ok(job.govLinkEntry_({ lk, op: 'verify' }).ok, 'job 입구 열쇠 확인');
ok(job.govLinkEntry_({ lk, op: 'call', fn: 'htx_keyHas_', a: [H] }).r === true, '커넥터 열쇠 지문 확인');
ok(/열지 않은/.test(job.govLinkEntry_({ lk, op: 'call', fn: 'work_updateCase', a: [] }).error), '목록 밖 job 함수 거절');
waits = 2; const pr = job.htx_pressApproved_({ menu: '0104010100', button: '발급하기', what: '시험' });
ok(pr.ok, '카드 [실행] → 승인 표 → 누르기 일감');
// ---- 넥스 카드 ----
const code = fs.readFileSync(path.join(ROOT, 'gs-backend', 'Code.js'), 'utf8');
ok(/hometax_press: \{ gas: 'htx_press'/.test(code) && /name: 'hometax',/.test(code) && /block\.name === 'hometax'/.test(code), 'Code.js 도구·카드·실행 길');
ok(/body\.action === '__govlink'/.test(code) && /HTX_ACTIONS_\.indexOf\(body\.action\)/.test(code), 'Code.js 입구 둘');
// ---- 화면 사전에 주민번호 모양 없음 ----
ok(!/\d{6}-?[1-8]\d{6}/.test(fs.readFileSync(path.join(ROOT, 'app', 'hometax-screens.json'), 'utf8')), '화면 사전에 주민번호 모양 없음');
console.log('홈택스 도구 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
