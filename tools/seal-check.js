#!/usr/bin/env node
// [2027-01-02 성능정비 09] 보안 검문 — 올리기 전 점검(change-check.js)이 저절로 돌린다. 세무사님 「1,2번외에 나머지는 지금 조치하자」
//  ① 주민번호 잠그기(같은 번호도 늘 다른 값·변조 거절·옛 값 읽기·옛 값 바꾸기·열쇠 사라지면 멈춤) ② 아는 기기는 잠김을 따로 셈
//  ③ 비밀번호를 바꾸면 옛 표 거절·곁 서버도 거절 ④ 바깥 부품마다 변조 확인값
//  돌리기: node tools/seal-check.js  (실패하면 종료코드 1)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cr = require('crypto');
const R = path.join(__dirname, '..'), rd = (f) => fs.readFileSync(path.join(R, f), 'utf8').replace(/\r\n/g, '\n');
const bad = []; let n = 0; const ok = (c, m) => { n++; if (!c) bad.push(m); };
const code = rd('gs-backend/Code.js');
const cut = (src, name) => { const m = new RegExp('^function ' + name + '\\(', 'm').exec(src); if (!m) throw new Error('함수를 못 찾음: ' + name); return src.slice(m.index, src.indexOf('\n}', m.index) + 2); };
const sg = (b) => Array.from(b).map((x) => (x > 127 ? x - 256 : x)), un = (a) => Buffer.from(a.map((x) => x & 255));
const U = { base64Encode: (b) => un(b).toString('base64'), base64Decode: (s) => { if (!/^[A-Za-z0-9+/=]*$/.test(s)) throw new Error('bad'); return sg(Buffer.from(s, 'base64')); }, base64EncodeWebSafe: (b) => un(b).toString('base64url'),
  computeHmacSha256Signature: (v, k) => sg(cr.createHmac('sha256', k).update(v).digest()), computeDigest: (a, v) => sg(cr.createHash('sha256').update(v).digest()), DigestAlgorithm: { SHA_256: 1 },
  getUuid: () => cr.randomUUID(), newBlob: (x) => ({ getBytes: () => sg(Buffer.from(x)), getDataAsString: () => un(x).toString() }), sleep() {} };
const env = (props, cache) => ({ console, Utilities: U, Date, JSON, Math, Object, String, Number,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => Object.assign(props, o) }) },
  CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) } });

// ① 주민번호 — 시험용 지어낸 번호
const A = '900101-' + '1234567', props = {}, cache = {}, notes = [], jobs = [], HEAD = ['id', '성명', '주민등록번호암호화'];
let rows = [HEAD.slice()];
const sheet = { getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }), getRange: (r, c) => ({ getValues: () => [rows[r - 1].slice()], setNumberFormat() { return this; }, setValue(v) { rows[r - 1][c - 1] = v; return this; } }) };
const C = vm.createContext(Object.assign(env(props, cache), { CLIENT_HEADERS: HEAD, client_getSheets_: () => ({ clients: sheet }), client_colMap_: (h) => Object.fromEntries(h.map((x, i) => [x, i])), SpreadsheetApp: { flush() {} },
  lrNow_: () => 'now', awNoticeAdd_: (...a) => notes.push(a), bgEnqueue_: (k) => jobs.push(k) }));
vm.runInContext([rd('gs-backend/RrnSeal.js')].concat(['client_getRRNEncKey_', 'client_xorWithKey_', 'client_encryptRRN_', 'client_decryptRRN_', 'deviceTokenSign_', 'manageApp_sessionSignKey_', 'manageApp_issueSessionToken_', 'manageApp_verifySessionToken_',
  'loginKnownMake_', 'loginKnownId_', 'manageApp_checkPasswordThrottled_', 'manageApp_checkPasswordRaw_', 'manageApp_changePassword', 'sessRevokeAll_', 'sessRevokedAt_'].map((f) => cut(code, f)), ['const MANAGE_APP_SESSION_TTL_MS_ = 43200000;']).join('\n'), C);
const old1 = C.client_encryptRRN_(A), old2 = C.client_encryptRRN_(A);
ok(old1 === old2 && !/^v2/.test(old1) && C.client_decryptRRN_(old1) === A, '열쇠가 없을 때 옛 방식이 안 됨');
rows.push(['c1', '가', old1], ['c2', '나', ''], ['c3', '다', '깨진값'], ['c4', '라', C.client_encryptRRN_('880202-' + '2345678')]); props.TAX_AGENT_RRN_ENC = C.client_encryptRRN_('9001011234567');
const r1 = C.rrnReseal_();
ok(r1.새로 === 2 && r1.못읽음 === 1 && r1.대리인 === 1, '옛 값 바꾸기 건수가 다름: ' + JSON.stringify(r1));
ok(C.client_decryptRRN_(rows[1][2]) === A && /^v2\./.test(rows[1][2]) && rows[2][2] === '' && rows[3][2] === '깨진값', '바꾼 값이 안 풀리거나 다른 칸을 건드림');
ok(C.client_decryptRRN_(props.TAX_AGENT_RRN_ENC) === '9001011234567', '대리인 번호가 안 풀림');
const r2 = C.rrnReseal_(); ok(r2.새로 === 0 && r2.이미 === 2, '다시 돌면 달라짐');
const a = C.client_encryptRRN_(A), b = C.client_encryptRRN_(A);
ok(a !== b && a.split('.')[2] !== b.split('.')[2] && C.client_decryptRRN_(a) === A, '같은 번호가 같은 값으로 잠김');
ok(!a.includes(A) && C.client_decryptRRN_(a.replace(/^(v2\.)(.)/, (m, x, y) => x + (y === 'a' ? 'b' : 'a'))) === '', '고쳐진 값을 받아들임');
const pt = A + A + A; ok(C.client_decryptRRN_(C.client_encryptRRN_(pt)) === pt, '32바이트 넘는 글이 안 풀림');
ok(C.rrnSeam_().indexOf('풀리지 않는') === 0, '못 읽은 것을 점검이 알리지 않음');
const k2 = props.CLIENT_RRN_KEY2; delete props.CLIENT_RRN_KEY2; let stop = ''; try { C.rrnReseal_(); } catch (e) { stop = e.message; }
ok(/사라졌/.test(stop) && !props.CLIENT_RRN_KEY2, '열쇠가 사라졌는데 새로 만듦'); props.CLIENT_RRN_KEY2 = k2;

// ② 로그인 잠김
props.MANAGE_APP_PASSWORD = 'test-only-1';
const first = C.manageApp_checkPasswordThrottled_('test-only-1'); ok(first.ok && /^k/.test(first.known), '아는 기기 표를 안 줌');
for (let i = 0; i < 30; i++) C.manageApp_checkPasswordThrottled_('x');
ok(C.manageApp_checkPasswordThrottled_('test-only-1').locked, '모르는 기기가 잠기지 않음');
ok(C.manageApp_checkPasswordThrottled_('test-only-1', first.known).ok, '아는 기기까지 잠김');
ok(C.manageApp_checkPasswordThrottled_('test-only-1', first.known.replace(/.$/, (c) => (c === '0' ? '1' : '0'))).locked, '지어낸 표를 받아들임');
ok(!C.manageApp_checkPasswordThrottled_('x', first.known).ok, '표만으로 들어와짐');
for (let i = 0; i < 30; i++) C.manageApp_checkPasswordThrottled_('x', first.known);
ok(C.manageApp_checkPasswordThrottled_('test-only-1', first.known).locked, '아는 기기에서 끝없이 맞춰 볼 수 있음');
Object.keys(cache).forEach((k) => delete cache[k]);

// ③ 비밀번호 바꾸면 옛 표 거절 — job 서버와 곁 서버 넷(진짜 코드)
const tick = Date.now; let skew = 0; class D extends Date { static now() { return tick() + skew; } } C.Date = D;
const sides = [['gs-light/Light.js', 'light_tokenOk_'], ['gs-fin/Fin.js', 'fin_tokenOk_'], ['gs-bk/Bk.js', 'bkTokenOk_'], ['gs-extra/Extra.js', 'extra_ready_']].map(([f, fn]) => {
  const ans = (t) => ({ ok: C.manageApp_verifySessionToken_(t), revokedAt: C.sessRevokedAt_(), props: { D: 'x' } }), x = vm.createContext(Object.assign(env({}, {}), { Date: D, LIGHT_MAIN_URL_: '', FIN_MAIN_URL_: '', EXTRA_MAIN_URL_: '', DEFAULT_FOLDER_ID_PROPERTY: 'D', extra_propKeys_: () => ['D'], bkHash_: (t) => cr.createHash('sha256').update(t).digest('hex'),
    bkJobPost_: (b) => ({ __result: ans(b.__manage.args[0]) }), UrlFetchApp: { fetch: (u, o) => ({ getContentText: () => JSON.stringify({ __result: ans(JSON.parse(o.payload).__manage.args[0]) }) }) } }));
  vm.runInContext(cut(rd(f), fn), x); return { f, ok: (t) => x[fn](t) };
});
const t1 = C.manageApp_issueSessionToken_(); sides.forEach((s) => ok(s.ok(t1), s.f + ' 맞는 표를 거절'));
skew = 5; const ch = C.manageApp_changePassword('test-only-1', 'test-only-22'); skew = 9;
ok(ch.success && ch.token && C.manageApp_verifySessionToken_(ch.token) && !C.manageApp_verifySessionToken_(t1), '비밀번호를 바꿔도 옛 표가 살아 있거나 새 표가 안 됨');
ok(jobs.includes('sess_tell'), '곁 서버에 알리는 뒷일이 없음');
sides.forEach((s) => { ok(s.ok(ch.token), s.f + ' 새 표를 거절'); ok(!s.ok(t1), s.f + ' 끊은 뒤에도 옛 표를 받음'); ok(/bk_sess_ping/.test(rd(s.f)), s.f + ' 알림 받는 줄 없음'); });

// ④ 바깥 부품 — 태그마다 변조 확인값. 코드가 만드는 것은 주소 가까이에 값이 있어야 한다
['gs-backend/manage', 'm'].forEach((d) => fs.readdirSync(path.join(R, d)).filter((f) => /\.(html|js)$/.test(f)).forEach((f) => {
  const s = rd(d + '/' + f); (s.match(/<(script|link)[^>]*(cdnjs\.cloudflare|cdn\.jsdelivr|cdn\.sheetjs|unpkg)[^>]*>/g) || []).forEach((t) => ok(/integrity=\\?"sha(384|512)-/.test(t) && /crossorigin/.test(t), d + '/' + f + ' 변조 확인값 없는 부품: ' + t.slice(0, 120)));
  (s.match(/['"]https:\/\/(cdnjs\.cloudflare|cdn\.jsdelivr|cdn\.sheetjs|unpkg)[^'"]*['"]/g) || []).forEach((u) => { const i = s.indexOf(u); if (/<(script|link)[^>]*$/.test(s.slice(Math.max(0, i - 300), i))) return; ok(/sha384-/.test(s.slice(i, i + 2500)), d + '/' + f + ' 변조 확인 없이 받는 부품: ' + u); });
}));
console.log(bad.length ? '실패 ' + bad.length + '/' + n + '\n - ' + bad.join('\n - ') : '보안 검문 통과 ' + n + '개'); process.exit(bad.length ? 1 : 0);
