// [2026-12-24 빠른 자리] GAS 쪽 흉내 시험 — node tools/fastmirror-check.js
//  gs-backend/FastMirror.js를 그대로 싣고 시트·속성·바깥 호출을 흉내 낸다: 저장한 줄만 바로 · 안 바뀌면 안 읽음 · 바뀐 때만 전부 맞댐 · 3분 간격 · 새벽 어긋남 · 끄기 · 실패 뒤 다시
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '../gs-backend/FastMirror.js'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
let now = Date.parse('2026-12-24T10:00:00+09:00');
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
const props = {}, cache = {}, sent = []; let reads = 0, lu = now - 60000, reply = null, tokens = 0;
const cases = [{ id: '1', 고객명: '가나다', 사건명: '가나다_양도', 상태: '진행', 수정일: 'x', 사건개요: { 비밀: '속' } }, { id: '2', 고객명: '라마바', 사건명: '라마바_증여', 상태: '진행', 수정일: 'y' }];
const ctx = { JSON, Math, Number, String, Object, Array, RegExp, Error, Date: D, console: { log() {} }, WORK_SHEET_ID: 'W', CLIENT_SHEET_ID: 'C', EUMFS_URL_DEFAULT_: 'http://m',
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  ScriptApp: { getIdentityToken: () => 'T' + (++tokens) }, DriveApp: { getFileById: () => ({ getLastUpdated: () => new Date(lu) }) },
  Utilities: { DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => require('crypto').createHash('md5').update(s).digest(), base64Encode: b => Buffer.from(b).toString('base64'), formatDate: d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') },
  UrlFetchApp: { fetch: (u, o) => { const q = JSON.parse(o.payload); sent.push(q); const r = reply ? reply(q, o) : { code: 200, v: { ok: true, n: (q.rows || []).length, diff: { chg: 0, add: 0, del: 0 } } }; return { getResponseCode: () => r.code, getContentText: () => (typeof r.v === 'string' ? r.v : JSON.stringify(r.v)) }; } },
  work_getCases: () => { reads++; return { success: true, cases }; }, client_getClients: () => { reads++; return { success: true, clients: [{ id: 'k1', 성명: '가나다', 전화번호: '0', 메모: '속' }] }; } };
ctx.manageApp_call = function () { 'fmAfter_'; }; ctx.cpPrereadTick = function () { 'fmTick_'; };
vm.createContext(ctx); vm.runInContext(SRC, ctx);
const ops = () => sent.splice(0).map(q => q.op + (q.list ? ':' + q.list : ''));

ctx.fmTick_(); let s = sent.slice(); let o = ops();
ok(o.join() === 'full:cases,full:clients,beat', '처음엔 둘 다 전부 넣고 살아 있음 표시 ' + o);
ok(!JSON.stringify(s).includes('속') && s[0].rows[0]._h.length === 24, '목록 밖의 칸은 보내지 않음');
reads = 0; now += 60000; ctx.fmTick_(); ok(ops().length === 0 && reads === 0, '안 바뀌면 읽지도 보내지도 않음');
ctx.fmAfter_('work_update_case', { id: '1' }, { success: true, case: cases[0] }); s = sent.slice(); ok(ops().join() === 'rows:cases' && s[0].rows.length === 1 && !JSON.stringify(s).includes('속'), '저장한 그 줄만');
ctx.fmAfter_('client_delete_client', { id: 'k1' }, { success: true }); s = sent.slice(); ops(); ok(s[0].del[0] === 'k1', '지운 고객');
ctx.fmAfter_('work_update_case', { id: '1' }, { success: false, conflict: true }); ctx.fmAfter_('work_get_cases', {}, { success: true, cases }); ok(ops().length === 0, '실패한 저장·읽기는 안 보냄');
ctx.fmSeen_('W'); ctx.fmSeen_('다른파일'); now += 60000; ctx.fmTick_(); ok(ops().length === 0, '3분 안이면 미룸'); now += 120000; ctx.fmTick_(); o = ops(); ok(o.join() === 'full:cases', '바뀐 시트만 전부 맞댐 ' + o);
now += 600000; ctx.fmTick_(); o = ops(); ok(o.join() === 'beat', '10분마다 살아 있음만 ' + o);
lu = now + 1000; now += 600000; ctx.fmTick_(); o = ops(); ok(o.join() === 'full:cases,full:clients,beat', '표시를 놓쳐도 10분 확인이 잡음 ' + o);
reply = () => ({ code: 500, v: '<html>' }); ctx.fmSeen_('W'); now += 200000; const r = ctx.fmTick_(); ops(); ok(r.error && /멈춤/.test((now += 2500000, ctx.fm_briefLine_())), '멈추면 브리핑에 한 줄');
reply = null; ctx.fmTick_(); ops(); ok(ctx.fm_briefLine_() === '' && !JSON.parse(props.FM_STAT).err, '되살아나면 줄 없음');
let n403 = 0; reply = (q, x) => (x.headers.Authorization === 'Bearer ' + cache.t6_idtoken_v1 && n403++ === 0 ? { code: 403, v: { ok: false } } : { code: 200, v: { ok: true, n: 1, diff: {} } }); ok(ctx.fmPut_({ op: 'beat' }).ok && ops().length === 2, '낡은 신분 토큰이면 새로 받아 한 번 더');
now = Date.parse('2026-12-25T04:05:00+09:00'); reply = q => ({ code: 200, v: { ok: true, n: 1, diff: { chg: q.list === 'cases' ? 2 : 0, add: 0, del: 0 } } }); ctx.fmTick_(); ops(); ok(/2줄/.test(ctx.fm_briefLine_()), '새벽 어긋난 줄 수'); now += 60000; ctx.fmTick_(); ok(ops().length === 0, '새벽 맞대기는 하루 한 번');
reply = null; ok(ctx.fmSeam_() === '', '이음매 줄 정상'); ops();
props.FM_OFF = '1'; ctx.fmTick_(); s = sent.slice(); ops(); ctx.fmTick_(); ctx.fmAfter_('work_update_case', { id: '1' }, { success: true, case: cases[0] }); ok(s[0].off === true && ops().length === 0, '끄면 화면에 알리고 멈춤');
props.FM_OFF = ''; ctx.fmTick_(); s = sent.slice(); ops(); ok(s.some(q => q.op === 'beat' && q.off === false), '다시 켜면 되살림');
console.log(fail ? '실패 ' + fail + ' / 통과 ' + pass : '모두 통과 ' + pass); process.exit(fail ? 1 : 0);
