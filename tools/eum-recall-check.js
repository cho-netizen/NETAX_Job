// [2026-12-17] 이음챗 잘못 보낸 글 회수·고객 글 숨기기 시험 — 세무사님 「어라 이음챗에서 실수로 보낸 메시지를 회수하는 기능이 없다」 /
//  「회수든 삭제든 정리하고 싶다」 / 「읽은 글도 흔적없이 없애는 것이 깔끔하지 않나?」 → 「권커푸배」
//  진짜 서버 코드(EumChat.js·EumWork.js 전체)를 흉내 시트 위에서 돌린다(실제 고객 이름·번호는 넣지 않는다).
//  ① 세무사님 글 회수 → 글 탭에서 빠지고 「이음챗_지운글」에 「회수 …」로 옮겨짐·방 메모 gone·마지막 글·고객 안 읽음 수
//  ② 고객 읽기 답에서 사라지고 gone 목록이 실림(읽었든 안 읽었든 흔적 없이) ③ 고객 글 숨김 → 고객 읽기엔 그대로·세무사님 방·넥스·처리일지엔 빠짐
//  ④ 숨긴 글 보기(hid:1)·다시 보이기 ⑤ 아직 안 나간 알림 문자 고침/취소 ⑥ 서명 요청 글(요청 → 거둠, 서명함 → 회수 안 함)
//  ⑦ 이미 처리일지에 들어간 글 → 회수 한 줄 ⑧ 방금 들어온 고객 글(fast)은 숨기지 않음 ⑨ 엉뚱한 방 번호·빈 번호
//  쓰는 법: node tools/eum-recall-check.js   (고치기 전 판으로: EUM_SRC_DIR=옛 gs-backend — 그러면 실패해야 맞다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.EUM_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const read = (f) => { try { return fs.readFileSync(path.join(G, f), 'utf8'); } catch (e) { return ''; } };

const NOW0 = new Date('2026-12-17T15:00:00+09:00').getTime(); let NOW = NOW0;
const props = {}, cache = {};
let ROOMS = [], MSGS = [], DROPPED = [], SIGNS = [], CANCELLED = [], UPD = [];
const CASES = [{ id: 'case-a', 사건명: '홍시험_양도_신고', 고객명: '홍시험', 고객ID: 'cl-a', 상태: '진행', 폴더ID: 'F1', 사건개요: {}, 작업일지: [] }];
function sheetOf(arr) { return { deleteRow: (r) => { const i = arr.findIndex(x => x._r === r); if (i !== -1) arr.splice(i, 1); }, getRange: () => ({ setValues: () => {}, setValue: () => {} }), getLastRow: () => arr.length + 1 }; }
const dropSheet = { getLastRow: () => DROPPED.length + 1, getRange: () => ({ setValues: (v) => { v.forEach(r => DROPPED.push(r)); } }), appendRow: (r) => DROPPED.push(r) };
const msg = (mid, who, text, at, extra) => Object.assign({ mid, pid: 'r1', 때: at, 누가: who, 글: text, 파일: '[]', 사건ID: 'case-a', 봇글: '', 표시: '' }, extra || {});
function reset() {
  NOW = NOW0;
  ROOMS = [{ _r: 2, pid: 'r1', 이름: '홍시험', 휴대폰: '010-0000-0001', 고객ID: 'cl-a', 만든때: NOW - 86400000, 마지막때: NOW - 60000, 고객안읽음: 3, 세무사안읽음: 0, 상태: '고객', 메모: JSON.stringify({ cur: '01000000001', smsDue: NOW, smsText: '셋째 글', smsAt: NOW - 60000, last: { w: 't', t: '셋째 글' } }) }];
  MSGS = [
    msg('mc1aaaaaaaa', 'c', '자료 보냅니다', NOW - 3600000, { 표시: '|lg' }),
    msg('mt0aaaaaaaa', 't', '받았습니다', NOW - 3500000, { 표시: '|lg' }),
    msg('mc2aaaaaaaa', 'c', '시험 글', NOW - 600000),
    msg('mt1aaaaaaaa', 't', '첫째 글', NOW - 180000),
    msg('mt2aaaaaaaa', 't', '둘째 글', NOW - 120000),
    msg('mt3aaaaaaaa', 't', '셋째 글', NOW - 60000),
    msg('msgaaaaaaaa', 't', '서명할 문서', NOW - 3000000, { 표시: 'sign:S1' }),
    msg('msgbbbbbbbb', 't', '서명할 문서2', NOW - 2900000, { 표시: 'sign:S2' }),
    msg('mfastaaaaaa', 'c', '방금 글', NOW - 150000, { 표시: 'fast' }),
  ];
  MSGS.forEach((m, i) => { m._r = i + 2; });
  DROPPED = []; CANCELLED = []; UPD = [];
  SIGNS = [{ sid: 'S1', pid: 'r1', 상태: '요청', 문서: 'a.md' }, { sid: 'S2', pid: 'r1', 상태: '서명함', 문서: 'b.md' }];
  CASES[0].작업일지 = [];
  for (const k in cache) delete cache[k];
}
const ctx = {
  JSON, Math, Object, Array, String, Number, RegExp, console, Date,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, putAll: (o) => Object.assign(cache, o), remove: k => { delete cache[k]; } }) },
  Utilities: { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'MM-dd HH:mm' ? k.slice(5, 16).replace('T', ' ') : k.slice(0, 16).replace('T', ' '); } },
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  caseClosed_: c => /완료|취소/.test(String(c.상태 || '')),
  work_getCases: () => ({ cases: CASES }),
  work_updateCase: (p) => { UPD.push(p); const c = CASES.find(x => x.id === p.id); if (c) c.작업일지 = p.작업일지; return { success: true, case: c }; },
  MY_SHEET_ID: 'x', SpreadsheetApp: { openById: () => { throw new Error('시트를 열면 안 됨'); } },
};
vm.createContext(ctx);
const eumSrc = read('EumChat.js'), workSrc = read('EumWork.js'), signSrc = read('EumSign.js');
ok(!!eumSrc && !!workSrc, 'EumChat.js·EumWork.js가 있다');
try { vm.runInContext(eumSrc, ctx); } catch (e) { ok(false, 'EumChat.js 싣기: ' + e.message); }
try { vm.runInContext(workSrc, ctx); } catch (e) { ok(false, 'EumWork.js 싣기: ' + e.message); }
try { vm.runInContext(signSrc, ctx); } catch (e) { ok(false, 'EumSign.js 싣기: ' + e.message); }
try { ['EumAsk.js', 'EumDesk.js', 'EumDocs.js', 'EumReport.js'].forEach(f => vm.runInContext(read(f), ctx)); } catch (e) { ok(false, '창구 파일 싣기: ' + e.message); }
ctx.eumNow_ = () => NOW;
ctx.eumRows_ = (name) => name === ctx.EUM_R_ ? { sh: sheetOf(ROOMS), rows: ROOMS } : name === ctx.EUM_M_ ? { sh: sheetOf(MSGS), rows: MSGS.slice() } : name === ctx.EUM_S_ ? { sh: sheetOf(SIGNS), rows: SIGNS } : { sh: sheetOf([]), rows: [] };
ctx.eumSheet_ = (name) => name === ctx.EUM_DROPM_ ? dropSheet : sheetOf([]);
ctx.eumPut_ = () => {}; ctx.eumAdd_ = () => {};
ctx.eumSignStates_ = (pid) => { const o = {}; SIGNS.forEach(s => { if (s.pid === pid) o[s.sid] = { state: s.상태 }; }); return o; };
ctx.eumAdmSignCancel_ = (b) => { CANCELLED.push(b.sid); const s = SIGNS.find(x => x.sid === b.sid); if (s) s.상태 = '거둠'; return { success: true }; };
ctx.getConsultSharedFolder_ = () => ({ getId: () => 'CF' });
if (typeof ctx.eumAdmRecall_ !== 'function') { ok(false, '회수 입구(eumAdmRecall_)가 없다'); console.log('실패 ' + fail); process.exit(1); }
const memo = () => JSON.parse(ROOMS[0].메모 || '{}');
const ids = () => MSGS.map(m => m.mid);
const au = { pid: 'r1', hash: 'h1' };

// ① 세무사님 글 회수(셋째 — 알림 문자 기다리는 중)
reset();
let r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mt3aaaaaaaa'] });
ok(r.success && r.gone.length === 1 && r.gone[0] === 'mt3aaaaaaaa', '① 회수 답 ' + JSON.stringify(r));
ok(ids().indexOf('mt3aaaaaaaa') === -1, '① 글 탭에서 빠짐');
ok(DROPPED.length === 1 && /^회수 2026-12-17 15:00$/.test(DROPPED[0][0]) && DROPPED[0][1] === 'mt3aaaaaaaa', '① 「이음챗_지운글」에 「회수 …」로 옮김 ' + JSON.stringify(DROPPED[0] && DROPPED[0].slice(0, 3)));
let m = memo();
ok(Array.isArray(m.gone) && m.gone.some(g => g.id === 'mt3aaaaaaaa'), '① 방 메모 gone에 번호');
ok(m.last && m.last.t === '둘째 글', '① 마지막 글이 남은 글로 ' + JSON.stringify(m.last));
ok(Number(ROOMS[0].고객안읽음) === 2, '① 고객 안 읽음 수 3 → 2');
ok(m.smsDue && m.smsText === '둘째 글' && r.sms === 'fix', '⑤ 알림 문자가 남은 글로 고쳐짐 ' + m.smsText);
ok(!!cache['eum_v_r1'], '① 기다리는 고객 화면을 깨움');
// ② 고객 읽기 답
let rd = ctx.eumRead_(au, { after: 0 });
ok(rd.ok && !rd.list.some(x => x.id === 'mt3aaaaaaaa'), '② 고객 읽기에서 사라짐');
ok(Array.isArray(rd.gone) && rd.gone.indexOf('mt3aaaaaaaa') !== -1, '② 읽기 답에 gone 목록(이미 그린 말풍선 걷기)');
rd = ctx.eumRead_(au, { after: NOW - 10000 });
ok(rd.gone && rd.gone.indexOf('mt3aaaaaaaa') !== -1, '② 새 글만 묻는 읽기에도 gone 실림');
NOW = NOW0 + 8 * 86400000; rd = ctx.eumRead_(au, { after: 0 }); ok(!rd.gone, '② 7일 지나면 gone에서 빠짐'); NOW = NOW0;
// ⑤ 기다리는 문자의 글을 다 거두면 문자 취소
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mt2aaaaaaaa', 'mt1aaaaaaaa'] });
m = memo();
ok(r.gone.length === 2 && !m.smsDue && !m.smsText && r.sms === 'cancel', '⑤ 남은 글이 없으면 알림 문자 취소 ' + JSON.stringify({ sms: r.sms, due: m.smsDue }));
ok(Number(ROOMS[0].고객안읽음) === 0, '⑤ 고객 안 읽음 수 0 아래로 안 내려감');
ok(m.gone.length === 3, '⑤ gone 셋 쌓임');

// ③ 고객 글 숨김
reset();
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mc2aaaaaaaa'] });
ok(r.success && r.hid.length === 1 && !r.gone.length, '③ 고객 글은 숨김 ' + JSON.stringify(r));
ok(ids().indexOf('mc2aaaaaaaa') !== -1 && /\|hid/.test(MSGS.find(x => x.mid === 'mc2aaaaaaaa').표시), '③ 글 탭엔 남고 표시 |hid');
rd = ctx.eumRead_(au, { after: 0 });
ok(rd.list.some(x => x.id === 'mc2aaaaaaaa') && !rd.gone, '③ 고객 화면엔 그대로');
let room = ctx.eumAdmRoomCore_({ pid: 'r1' });
ok(room.success && !room.list.some(x => x.id === 'mc2aaaaaaaa') && room.hidN === 1, '③ 세무사님 방에서 빠짐·숨긴 수 1');
room = ctx.eumAdmRoomCore_({ pid: 'r1', hid: 1 });
const hm = room.list.find(x => x.id === 'mc2aaaaaaaa');
ok(hm && hm.hid === 1 && hm.mark === '', '④ 숨긴 글 보기(hid:1)에선 흐린 표시로');
const nx = ctx.eumNexLookup_({ pid: 'r1' });
ok(nx.방 && nx.방[0] && !nx.방[0].대화.some(x => x.글 === '시험 글'), '③ 넥스가 읽는 대화에서 빠짐');
// 처리일지: 30분 넘게 조용하면 옮기는데 숨긴 글은 안 옮김
NOW = NOW0 + 3 * 3600000; UPD.length = 0;
ctx.eumLogTick_();
const logText = UPD.map(u => (u.작업일지 || []).map(x => x.text).join(' ')).join(' ');
ok(UPD.length && logText.indexOf('시험 글') === -1 && logText.indexOf('첫째 글') !== -1, '③ 처리일지에 숨긴 고객 글은 안 옮김 ' + logText.slice(0, 120));
NOW = NOW0;
// ④ 다시 보이기
let u = ctx.eumAdmUnhide_({ pid: 'r1', ids: ['mc2aaaaaaaa'] });
ok(u.success && u.shown === 1 && !/\|hid/.test(MSGS.find(x => x.mid === 'mc2aaaaaaaa').표시), '④ 다시 보이기');
ok(ctx.eumAdmRoomCore_({ pid: 'r1' }).list.some(x => x.id === 'mc2aaaaaaaa'), '④ 세무사님 방에 다시 보임');

// ⑥ 서명 요청 글
reset();
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['msgaaaaaaaa', 'msgbbbbbbbb'] });
ok(r.gone.length === 1 && r.gone[0] === 'msgaaaaaaaa' && CANCELLED.join() === 'S1' && r.signCancelled === 1, '⑥ 「요청」 서명 글은 회수하며 서명 요청도 거둠');
ok(r.skip.length === 1 && r.skip[0].id === 'msgbbbbbbbb' && /서명/.test(r.skip[0].why) && ids().indexOf('msgbbbbbbbb') !== -1, '⑥ 이미 서명한 요청 글은 회수 안 함');

// ⑦ 이미 처리일지에 들어간 글
reset();
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mt0aaaaaaaa'] });
const t7 = UPD.map(u => (u.작업일지 || []).map(x => x.text).join(' ')).join(' ');
ok(r.logLines === 1 && /\[이음챗 회수\].*받았습니다/.test(t7), '⑦ 처리일지에 회수 한 줄 ' + t7);
// 처리일지에 안 들어간 글은 한 줄 없음
UPD.length = 0; r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mt1aaaaaaaa'] }); ok(r.logLines === 0 && !UPD.length, '⑦ 아직 처리일지에 없던 글은 한 줄 안 남김');

// ⑧ 방금 들어온 고객 글
reset();
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mfastaaaaaa'] });
ok(r.skip.length === 1 && !r.hid.length && MSGS.find(x => x.mid === 'mfastaaaaaa').표시 === 'fast', '⑧ fast 글은 숨기지 않고 까닭');

// ⑨ 엉뚱한 요청
reset();
r = ctx.eumAdmRecall_({ pid: 'r1', ids: [] }); ok(r.success === false, '⑨ 번호 없으면 거절');
let threw = false; try { ctx.eumAdmRecall_({ pid: 'zz', ids: ['mt1aaaaaaaa'] }); } catch (e) { threw = true; } ok(threw, '⑨ 없는 방이면 오류');
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['mnotthereaa'] }); ok(r.success && !r.gone.length && MSGS.length === 9, '⑨ 없는 번호면 아무것도 안 바뀜');
// 다른 방 글은 안 건드림
MSGS.push(Object.assign(msg('motherroom1', 't', '다른 방', NOW - 1000), { pid: 'r2', _r: 99 }));
r = ctx.eumAdmRecall_({ pid: 'r1', ids: ['motherroom1'] }); ok(!r.gone.length && ids().indexOf('motherroom1') !== -1, '⑨ 다른 방 글은 회수 안 됨');

// 입구가 화면 길(eum_admin op)에 걸려 있다
ok(/op === 'recall'\) return eumAdmRecall_/.test(eumSrc) && /op === 'unhide'\) return eumAdmUnhide_/.test(eumSrc), '입구 eum_admin op recall·unhide');
console.log(fail ? '실패 ' + fail : '모두 통과');
process.exit(fail ? 1 : 0);
