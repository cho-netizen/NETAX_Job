// [2026-12-10 기장 서버 나누기] job 서버(대리 파일 bk-remote/BkRemote.js) ↔ 기장 서버(gs-bk 전체)를 이 컴퓨터에서 둘 다 띄워 맞물려 돌리는 흉내 시험.
//  node tools/build-bk.js 뒤 node tools/bk-split-check.js — 바깥 호출 없음(두 서버 사이 UrlFetchApp은 서로의 doPost를 바로 부름).
//  보는 것: 기장 서버가 통째로 실리는지(맨 위에서 터지는 이름 없음) · 처음 연결(열쇠 확인·속성 옮기기·예약) · job → 기장 함수(대리) · 기장 → job 되묻기(허락한 것만)
//          · 틀린 열쇠·없는 함수 거절 · 화면 길(로그인 표 확인·bk 요청만) · 이음매 점검이 기장 서버 답을 받음 · 기장 서버에 못 닿으면 BK_SOFT_는 null, 나머지는 오류.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), GS = path.join(ROOT, 'gs-backend'), GB = path.join(ROOT, 'gs-bk');
let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) pass++; else { fail++; console.log('✗', name, extra === undefined ? '' : String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 400)); } }
const BK_URL = 'https://bk.example/exec', JOB_URL = 'https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec';

function gasEnv(name, props, fetchTo) {
  const cache = {}, triggers = [];
  const P = { getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => { Object.keys(o).forEach((k) => { props[k] = String(o[k]); }); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => Object.assign({}, props) };
  const env = {
    console: { log() {}, warn() {}, error() {}, info() {} }, Date, JSON, Math, String, Number, Object, Array, RegExp, Error, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent, Boolean, Set, Map, Promise, Symbol, Buffer: undefined,
    PropertiesService: { getScriptProperties: () => P },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; }, getAll: () => ({}), putAll: () => {} }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {}, hasLock: () => true }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (a, t) => Array.from(crypto.createHash(a).update(String(t), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (b) => Buffer.from(Array.isArray(b) ? b.map((x) => x & 255) : String(b)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      getUuid: () => crypto.randomUUID(), sleep: () => {}, formatDate: (d) => new Date(d).toISOString().slice(0, 10)
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ s, setMimeType() { return this; }, getContent() { return this.s; } }) },
    ScriptApp: { getProjectTriggers: () => triggers.map((h) => ({ getHandlerFunction: () => h })), newTrigger: (h) => { const b = { timeBased: () => b, everyMinutes: () => b, atHour: () => b, everyDays: () => b, inTimezone: () => b, create: () => { triggers.push(h); } }; return b; }, getOAuthToken: () => 'x' },
    UrlFetchApp: { fetch: (url, opt) => fetchTo(url, opt) },
    Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    DriveApp: new Proxy({}, { get: () => () => { throw new Error('흉내: 드라이브 없음'); } }),
    SpreadsheetApp: new Proxy({}, { get: () => () => { throw new Error('흉내: 시트 없음'); } }),
    Drive: new Proxy({}, { get: () => new Proxy({}, { get: () => () => { throw new Error('흉내: 드라이브 없음'); } }) }),
    DocumentApp: {}, SlidesApp: {}
  };
  env.globalThis = env;
  vm.createContext(env);
  env.__triggers = triggers; env.__cache = cache; env.__name = name;
  return env;
}
const res = (o) => ({ getContentText: () => JSON.stringify(o), getResponseCode: () => 200 });

// ---- 두 서버 ----
let bkDown = false, jobCalls = [], bkCalls = [];
const jobProps = { BK_SHEET_ID: 'sheet-1', BKWT_CONN: '["h1"]', bke_q: '[]', BUSINESS_MANAGER_FOLDER_ID: 'bm-1', CHIEF_MANAGER_FOLDER_ID: 'cm-1', OCR_STORE_FOLDER_ID: 'ocr-1', API_SECRET: '비밀', TELEGRAM_TOKEN: '비밀2' };
const bkProps = {};
const J = gasEnv('job', jobProps, (url, opt) => {
  if (url !== BK_URL) throw new Error('job → 모르는 주소 ' + url);
  if (bkDown) throw new Error('Address unavailable');
  const body = opt.payload; bkCalls.push(JSON.parse(body));
  return res(JSON.parse(B.doPost({ postData: { contents: body } }).getContent()));
});
const B = gasEnv('bk', bkProps, (url, opt) => {
  if (String(url).indexOf(JOB_URL) !== 0) return res({ error: '흉내 밖 주소' });
  const body = JSON.parse(opt.payload); jobCalls.push(body);
  if (body.__manage && body.__manage.fn === 'manageApp_checkToken') return res({ __result: { ok: body.__manage.args[0] === GOOD_TOKEN } });
  if (body.action === '__bklink') return res(J.bkLinkEntry_(body));
  return res({ error: '흉내: job 서버 다른 입구' });
});
const GOOD_TOKEN = String(Date.now() + 3600000) + '.abc';

// job 쪽: 대리 파일 + 되묻기에 열어 둔 job 함수 흉내
const remote = fs.readFileSync(path.join(GS, 'bk-remote', 'BkRemote.js'), 'utf8').replace(/var BK_SERVER_URL_ = "[^"]*";/, 'var BK_SERVER_URL_ = ' + JSON.stringify(BK_URL) + ';');
vm.runInContext(remote, J, { filename: 'BkRemote.js' });
let updated = null;
vm.runInContext('function work_updateCase(c) { globalThis.__upd = c; return { ok: true, id: c && c.id }; } function tg_ready_() { return true; } function secretJobFn() { return "새면 안 됨"; } function jsonResponse(o) { return o; }', J);

// 기장 쪽: 서버 통째로(Generated·Seams·src·Bk.js)
let loadErr = '';
try {
  vm.runInContext(fs.readFileSync(path.join(GB, 'Generated.js'), 'utf8'), B, { filename: 'Generated.js' });
  fs.readdirSync(path.join(GB, 'src')).filter((f) => /\.js$/.test(f)).sort().forEach((f) => vm.runInContext(fs.readFileSync(path.join(GB, 'src', f), 'utf8'), B, { filename: 'src/' + f }));
  vm.runInContext(fs.readFileSync(path.join(GB, 'Seams.js'), 'utf8'), B, { filename: 'Seams.js' });
  vm.runInContext(fs.readFileSync(path.join(GB, 'Bk.js'), 'utf8'), B, { filename: 'Bk.js' });
} catch (e) { loadErr = e.stack; }
ok(!loadErr, '기장 서버가 통째로 실림', loadErr);
ok(typeof B.bkDispatch_ === 'function' && typeof B.bkTick_ === 'function' && typeof B.bkJob_ === 'function' && Array.isArray(B.BK_SEAMS_) && B.BK_SEAMS_.length > 0, '기장 서버 입구·예약·이음매 줄이 있음');
ok(typeof J.bkDispatch_ === 'function' && typeof J.bkcal_roll_ === 'function' && J.bkcal_roll_('2026-01-25').ymd === '2026-01-26', 'job 쪽 대리·남는 사본(기한 날짜 옮기기)');
// 기장 원본 함수가 job 서버 대리 파일 밖에 남지 않는지(job 서버 올리기에서 빠지는 파일)
const ign = fs.readFileSync(path.join(GS, '.claspignore'), 'utf8').split(/\r?\n/).map((s) => s.trim());
['BizVatJob.js', 'BookkeepRoutes.js', 'WehagoTool.js', 'WehagoFile.js', 'WehagoKb.js', 'Bookkeep.js', 'BookkeepCal.js', 'BookkeepClose.js', 'BookkeepDocs.js', 'BookkeepEum.js', 'BookkeepMore.js', 'BookkeepPay.js', 'BookkeepWehago.js']
  .forEach((f) => ok(ign.indexOf(f) !== -1, 'job 서버 올리기에서 뺌: ' + f));

// 1) 처음 연결 — job → 기장(순수 함수 하나)
const g = J.bkcert_guess_('신보 기한연장 제출 서류가 필요해요');
ok(g === '보증기관(신용보증기금 기한연장)', '대리 함수가 기장 서버 답을 그대로', g);
ok(bkProps.BK_LINK_HASH && bkProps.BK_LINK_KEY === jobProps.BK_LINK_KEY, '처음 본 열쇠를 job 서버에 물어 기억');
ok(jobCalls.some((c) => c.op === 'verify'), '열쇠 확인 물음 갔음');
ok(bkProps.BK_SHEET_ID === 'sheet-1' && bkProps.BKWT_CONN === '["h1"]' && bkProps.BUSINESS_MANAGER_FOLDER_ID === 'bm-1' && bkProps.OCR_STORE_FOLDER_ID === 'ocr-1', '기장 속성 옮겨 옴', bkProps);
ok(!('API_SECRET' in bkProps) && !('TELEGRAM_TOKEN' in bkProps), 'job 비밀값은 안 옮김');
ok(/개$/.test(bkProps.BK_MIGRATED || ''), '옮김 표시');
ok(B.__triggers.indexOf('bkTickRun_') !== -1 && B.__triggers.indexOf('bkNightRun_') !== -1, '5분·새벽 예약 걸림', B.__triggers);
// 두 번째부터는 열쇠 확인·속성 옮기기를 다시 안 함
const nv = jobCalls.length; J.bkcert_guess_('안녕하세요'); ok(jobCalls.length === nv, '두 번째 호출엔 job 서버에 다시 안 물음', jobCalls.slice(nv));

// 2) 기장 → job 되묻기
const u = B.bkJob_('work_updateCase', [{ id: 'C-1', 메모: 'x' }]);
ok(u && u.ok === true && u.id === 'C-1' && J.__upd && J.__upd.id === 'C-1', '기장 서버가 job 함수를 되물음', u);
let denied = ''; try { B.bkJob_('secretJobFn', []); } catch (e) { denied = e.message; }
ok(/열지 않은 함수/.test(denied), '허락 안 한 job 함수는 거절', denied);
// 기장 원본 파일 안의 job 함수 부름이 대리로 가는지(Generated.js 대리)
ok(String(B.work_updateCase).indexOf('bkJob_') !== -1, '기장 서버의 work_updateCase는 대리');

// 3) 틀린 열쇠·없는 함수
const bad = JSON.parse(B.doPost({ postData: { contents: JSON.stringify({ __bklink: { lk: 'x'.repeat(64), fn: 'bkcert_guess_', a: ['신보'] } }) } }).getContent());
ok(bad.error === '인증 실패', '틀린 열쇠 거절', bad);
const bad2 = JSON.parse(B.doPost({ postData: { contents: JSON.stringify({ __bklink: { lk: jobProps.BK_LINK_KEY, fn: 'bkJob_', a: ['work_updateCase', []] } }) } }).getContent());
ok(/없는 함수/.test(bad2.error || ''), '목록 밖 함수(bkJob_) 거절', bad2);
const bad3 = J.bkLinkEntry_({ action: '__bklink', op: 'props', lk: 'y'.repeat(64) });
ok(bad3.error === '인증 실패', 'job 쪽도 틀린 열쇠로 속성 안 줌', bad3);
// 열쇠 확인 물음을 마구 보내도 10번에서 멈춤
const before = jobCalls.length; for (let i = 0; i < 15; i++) B.doPost({ postData: { contents: JSON.stringify({ __bklink: { lk: 'z' + i + 'q'.repeat(60), fn: '__ver' } }) } });
ok(jobCalls.length - before <= 10, '열쇠 확인 물음은 10분에 10번까지', jobCalls.length - before);

// 4) 화면 길
const scr = (args) => JSON.parse(B.doPost({ postData: { contents: JSON.stringify({ __manageBatch: [{ fn: 'manageApp_call', args }] }) } }).getContent()).__results[0];
const s1 = scr(['bkwt_flow', { q: '부가세' }, 'bad.tok']);
ok(s1.__result && s1.__result.error === 'AUTH_REQUIRED', '로그인 표 틀리면 AUTH_REQUIRED', s1);
const s2 = scr(['client_get_clients', {}, GOOD_TOKEN]);
ok(/받지 않는 요청/.test(s2.error || ''), 'bk 아닌 요청은 안 받음', s2);
const s3 = scr(['bkwt_flow', { q: '부가세' }, GOOD_TOKEN]);
ok(s3 && ('__result' in s3 || s3.error), '로그인 표 맞으면 기장 처리로 감', s3);
ok(jobCalls.filter((c) => c.__manage).length === 1 && (scr(['bkwt_flow', { q: '원천' }, GOOD_TOKEN]), jobCalls.filter((c) => c.__manage).length === 1), '로그인 표 확인은 한 번만(기억)');

// 5) 이음매 점검
const list = J.bkSeamFilter_([{ 길: B.BK_SEAMS_[0].길, fn: () => '' }, { 길: 'job 줄', fn: () => '' }]);
ok(list.length === 4 && /기장 서버/.test(list[0].길) && /5분 예약/.test(list[1].길) && /\(기장 서버\)$/.test(list[2].길) && list[3].길 === 'job 줄', '이음매 줄 모양', list.map((x) => x.길));
ok(list[0].fn() === '', '같은 판', list[0].fn());
ok(/20분/.test(list[1].fn()), '5분 예약이 안 돌면 배포 직후 점검 줄에 뜸', list[1].fn());
const m = list[2].fn(); ok(typeof m === 'string', '기장 서버 줄 답을 받음', m);
const tickLine = J.bkRemote_('__seams', []).find((x) => /5분 예약/.test(x.길));
ok(tickLine && /20분/.test(tickLine.msg), '5분 예약 점검 줄(아직 안 돎)', tickLine);
B.bkTickRun_(); ok(/초/.test(bkProps.BK_TICK_LAST || ''), '5분 예약이 돌고 적음', bkProps.BK_TICK_LAST);

// 6) 기장 서버에 못 닿을 때
bkDown = true;
ok(J.bke_eumTarget_({ x: 1 }) === null, '이음챗 받기 쪽(BK_SOFT_)은 null로 넘김');
let hard = ''; try { J.bkvat_save_({}); } catch (e) { hard = e.message; }
ok(/기장 서버에 닿지 못함/.test(hard), '그 밖은 오류로 드러냄', hard);
bkDown = false;
// 묻어 둔 답(방 이름표 5분)
const c0 = bkCalls.length; try { J.bke_roomLabels_(); J.bke_roomLabels_(); } catch (e) {} ok(bkCalls.length - c0 <= 1, '방 이름표는 5분 기억', bkCalls.length - c0);

// 7) 넥스 위하고 기다림 — 기장 서버가 40초에 끊고 표를 돌려주면 job 쪽이 이어 묻는다
let resumeN = 0; const origNexWait = B.bkwt_nexWait_;
B.bkwt_nex_ = function () { return { __bkwait: 'w1' }; };
B.bkwt_nexResume_ = function (id) { resumeN++; return resumeN < 2 ? { __bkwait: id } : { ok: true, 받음: id }; };
const nx = J.bkwt_nex_({ action: 'read' });
ok(nx && nx.ok === true && nx.받음 === 'w1' && resumeN === 2, '넥스 위하고 일감 나눠 기다리기 이어 묻기', nx);
void origNexWait;

console.log((fail ? '✗ ' : '✓ ') + '기장 서버 나누기 맞물림 ' + pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
