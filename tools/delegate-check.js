// 위임전결규정(NexOrderGuard.js·NexOrders.js와 저장 함수들) 흉내 시험 — node tools/delegate-check.js  (이름·주소는 모두 가짜)
// 진짜 서버 코드를 가짜 장부로 돌린다: 팀이 정할 수 없는 것은 저장 함수 안에서 막히고, 스스로 정한 것은 기록되어 주간 업무보고에 나온다
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = f => fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8').replace(/\r/g, '');
const REAL = Date, day = 86400000; let now = REAL.parse('2027-01-06T10:00:00+09:00');
class D extends REAL { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
const fmt = (d, f) => { const s = new REAL(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 10) + ' ' + s.slice(11, 16); };
const chain = o => new Proxy(o, { get: (t, k) => (k in t ? t[k] : () => chain(o)) });
const mkSheet = () => { const grid = []; return { grid, setName() {}, setFrozenRows() {}, setColumnWidth() {}, getLastRow: () => grid.length, appendRow: r => { if (failDele) throw new Error('시트 막힘'); grid.push(r.map(x => String(x).replace(/^'/, ''))); },
  getRange: (r, c, n, w) => chain({ setValues: v => { v.forEach((row, i) => { while (grid.length < r + i) grid.push([]); row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = String(x).replace(/^'/, ''); }); }); return chain({}); }, getDisplayValues: () => grid.slice(r - 1, r - 1 + n).map(x => Array.from({ length: w }, (_, j) => x[c - 1 + j] || '')) }) }; };
let failDele = false; const sheets = { 장부: mkSheet() }, notices = [];
const book = { getId: () => 'B', getUrl: () => 'u', getSheetByName: n => sheets[n] || null, getSheets: () => [sheets.장부], insertSheet: n => (sheets[n] = mkSheet()) };
const props = { NEXORD_SHEET_ID: 'B' }, cache = {}, jobs = {};
const R4 = '|---|---|---|---|\n', H4 = '| 자리 | 맡는 일 | 내놓는 것 | 넘길 곳 |\n' + R4;
const TABLE = '## 대표 직속\n' + H4 + '| 혁신실 [GAS+클고] | 불편 찾기 | 목록 | 없음 |\n| 인사실 [GAS+클중] | 배치 | 안 | 없음 |\n## 총괄실장\n' + H4 + '| 총괄실장 [GAS+클AP] | 말씀 받기 | 답 | 없음 |\n## 재산세부 [GAS]\n' + H4 + '| 양도팀 [GAS+클AP] | 양도 판정 | 판정 | 없음 |\n| 자문팀 [GAS+클AP] | 절세 자문 | 의견 | 없음 |\n';
const ctx = { console: { log() {}, error() {} }, Date: D, Utilities: { formatDate: (d, z, f) => fmt(d, f) }, DEFAULT_MODEL: 'S', HIGH_MODEL: 'O', CASEPROC_AI_LIGHT_MODEL_: 'H',
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  SpreadsheetApp: { flush() {}, openById: () => book, newDataValidation: () => chain({}) }, DriveApp: { getFileById: id => FILES[id] },
  getBusinessManagerFolder_: () => ({ getFiles: () => { const l = ['혁신실', '인사실', '총괄실장', '양도팀', '자문팀'].map(x => '넥스_팀매뉴얼_' + x + '.md'); let i = 0; return { hasNext: () => i < l.length, next: () => ({ getName: () => l[i++] }) }; } }),
  toolLoadBusinessManager: n => (n === '넥스_업무분장표' ? { content: TABLE } : { content: '# 매뉴얼' }), withLock_: (ms, fn) => { if (locked) throw new Error('잠금 안에서 또 잠금'); locked = true; try { return fn(); } finally { locked = false; } },
  caseProcAiMask_: s => s, tg_jobsAdd_() {}, tg_kickSoon_() {}, tg_openBtn_: () => ({}), tg_send_() {}, job_findCase_: () => ({ 사건명: '가상' }), awNoticeAdd_: (k, t) => notices.push(k + ' ' + t), uwUsd_: w => w,
  nxJob_create_: b => { jobs[b.jobId] = { id: b.jobId, status: 'run', createdMs: now, base: { order: b.order }, _b: b, actions: [] }; return { success: true }; }, nxJob_load_: id => jobs[id] || null, nxJob_stop_() {}, nexScreenSpec_: () => null };
let locked = false; const FILES = {};
vm.createContext(ctx); require('./org-seat-fix.js').put(ctx); const run = s => vm.runInContext(s, ctx);
['OrgSync.js', 'OrgClock.js', 'NexOrders.js', 'NexOrderWays.js', 'GemHow.js', 'GemList.js', 'GemDesk.js', 'NexOrderGuard.js'].forEach(f => run(GS(f)));
const code = GS('Code.js'), led = GS('CaseLedger.js'), si = GS('SelfImprove.js'), brf = GS('Briefing.js');
const fn = (src, n) => { const i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('함수 없음: ' + n); const one = src.slice(i + 1, src.indexOf('\n', i + 1)); return /\}\s*(\/\/.*)?$/.test(one) ? one : src.slice(i + 1, src.indexOf('\n}', i) + 2); };
let ok = 0; const bad = [], t = (n, c, x) => { c ? ok++ : (bad.push(n), require.main === module && console.log('✗ ' + n + (x === undefined ? '' : ' — ' + JSON.stringify(x).slice(0, 400)))); };
const dele = () => (sheets.전결 ? ctx.or_deleRead_() : []), as = (team, f) => { ctx.or_actOn_(team ? { order: { id: '지시-0100', team } } : {}); try { return f(); } finally { ctx.or_actOff_(); } };

// 1. 장부 질문 — 진짜 ledgerDecide_
const LED = { rows: {} };
Object.assign(ctx, { ledgerMutate_: (id, f) => f(LED), ledgerLoad_: () => LED, ledgerLabel_: p => p, caseProcNow_: () => fmt(new D()), ledgerLogTo_() {}, ledgerRowOut_: (p, r) => r });
[['ledgerDecide_', led], ['ledgerQOpenState_', led], ['ledgerQTurnOf_', led], ['ledgerQAutoTurn_', led]].forEach(([n, s]) => run(fn(s, n)));
const reset = () => { LED.rows = { nex: { v: '1', state: '물어볼것', turn: '넥스', label: '취득일', src: { who: '넥스' } }, own: { v: '1', state: '물어볼것', turn: '세무사님', label: '특수관계', src: { who: '넥스' } }, doc: { v: '1', state: '증빙받을것', turn: '세무사님', label: '등본' }, set: { v: '1', state: '추정', label: '값' } }; };
const dec = (team, p, d, by) => as(team, () => ctx.ledgerDecide_('K1', { path: p, decision: d, note: '등기부 1쪽', by }));
reset(); t('팀 — 서류로 푼 질문 확인', dec('양도팀', 'nex', '확인').ok && LED.rows.nex.state === '확정');
t('기록에 넥스와 팀 이름(세무사님 아님)', LED.rows.nex.src.kind === '넥스' && /^\[양도팀\]/.test(LED.rows.nex.note), LED.rows.nex);
t('전결 기록 — 팀장·질문 닫기', dele().length === 1 && dele()[0].step === '팀장' && dele()[0].seat === '양도팀' && dele()[0].order === '지시-0100' && dele()[0].caseId === 'K1', dele());
reset(); t('대표께 여쭌 질문은 팀도 총괄실장도 못 닫음', !dec('양도팀', 'own', '확인').ok && !dec('총괄실장', 'own', '확인').ok && LED.rows.own.state === '물어볼것');
t('받을 서류가 온 줄은 닫음', dec('양도팀', 'doc', '확인').ok);
t('무시는 아무 자리도 못 함', !dec('양도팀', 'nex', '무시').ok && !dec('총괄실장', 'nex', '무시').ok && LED.rows.nex.state === '물어볼것');
t('보류 — 팀은 못 하고 총괄실장은 함', !dec('양도팀', 'nex', '보류').ok && dec('총괄실장', 'nex', '보류').ok && dele().slice(-1)[0].step === '총괄실장' && dele().slice(-1)[0].kind === '질문 보류');
let c0 = dele().length; dec('양도팀', 'set', '확인'); t('질문이 아닌 줄은 세지 않음', dele().length === c0);
reset(); t('세무사님·대화·밤 점검은 그대로', dec('', 'own', '무시').ok && dec('', 'nex', '보류', '넥스').ok && dec('', 'doc', '확인').ok && LED.rows.doc.src.kind === '세무사님' && dele().length === c0);

// 2. 사건처리 질문 — 진짜 caseProcDecide_
let S; Object.assign(ctx, { caseProcPatch_: (id, f) => f(S), caseProcToday_: () => fmt(new D(), 'yyyy-MM-dd'), caseProcLogTo_: (s, x) => (s.log = s.log || []).push(x), caseProcWho_: (a, b) => (b === '넥스' ? '넥스' : '세무사님') });
run(fn(code, 'caseProcDecide_'));
const S0 = () => { reset(); S = { remaining: [{ id: 'a', text: '가', path: 'nex', turn: '세무사님' }, { id: 'b', text: '나', path: 'own', turn: '세무사님' }, { id: 'c', text: '다', turn: '세무사님' }, { id: 'd', text: '라', turn: '넥스' }] }; };
const cd = (team, q, d, by) => as(team, () => ctx.caseProcDecide_({ id: 'K1' }, { qids: q, d, by, note: '근거' }));
S0(); let r = cd('양도팀', ['a', 'b', 'c', 'd'], 'done');
t('여럿 가운데 닫을 수 있는 것만', r.ok && r.closed.join() === 'a,d' && r.refused.length === 2, r);
t('사건 기록도 넥스와 팀 이름으로', S.log.every(x => x.by === '넥스' && /\[양도팀\]/.test(x.detail)), S.log);
t('한 번에 닫은 수가 건수로', dele().slice(-1)[0].n === 2);
S0(); r = cd('양도팀', ['b'], 'done'); t('못 닫으면 까닭을 돌려줌', !r.ok && /대표만/.test(r.error) && !Object.keys(S.decisions).length, r);
S0(); t('무시·예정은 막힘', !cd('양도팀', ['a'], '무시').ok && !cd('양도팀', ['a'], '예정').ok);
S0(); t('화면에서 세무사님이 하시면 그대로', cd('', ['b', 'c'], '무시').closed.length === 2 && S.log[0].by === '세무사님' && S.log[0].detail.indexOf('[') < 0);
t('없는 질문은 예전 안내', /목록에 없습니다/.test(cd('양도팀', ['zz'], 'done').error));

// 3. 파일 이름 — 진짜 caseProcRenameApply_
const file = (id, n) => { FILES[id] = { n, getName: () => FILES[id].n, setName: x => { FILES[id].n = x; }, getId: () => id, getLastUpdated: () => new D(), getParents: () => ({ hasNext: () => false }) }; };
Object.assign(ctx, { tcMemCarry_: () => 0 }); [['caseProcRenameApply_', code], ['tcBlandName_', code], ['caseProcScanBase_', code], ['caseProcScanSerial_', code]].forEach(([n, s]) => run(fn(s, n)));
S = {}; file('f1', 'IMG_0001.jpg'); file('f2', '매매계약서_가상.pdf');
r = as('서류팀', () => ctx.caseProcRenameApply_({ id: 'K1' }, { items: [{ id: 'f1', newName: '등기부.jpg' }, { id: 'f2', newName: '딴이름.pdf' }], by: '넥스' }));
t('뜻 없는 이름만 바꾸고 뜻 있는 이름은 막음', FILES.f1.n === '등기부.jpg' && FILES.f2.n === '매매계약서_가상.pdf' && /승인/.test(r.errors[0].why), r);
as('', () => ctx.caseProcRenameApply_({ id: 'K1' }, { items: [{ id: 'f2', newName: '딴이름.pdf' }] })); t('세무사님이 하시면 바뀜', FILES.f2.n === '딴이름.pdf');

// 4. 사건 상태 — work_updateCase0_ 안의 막는 줄을 그대로 떼어 돌림
const a1 = code.indexOf('    if (params.상태 !== undefined && or_actor_()) {'), a2 = code.indexOf('    const oldStatus = String(row[col.상태]', a1);
t('막는 줄이 상태를 덮어쓰기 전에 있음', a1 > 0 && a2 > a1 && a2 - a1 < 900 && code.indexOf("if (params[key] !== undefined) row[col[key]]", a1) > a2);
run(fn(code, 'caseClosed_') + '\nfunction stGate(row, col, params) {' + code.slice(a1, a2) + ' return null; }');
const st = (team, a, b) => as(team, () => ctx.stGate([a], { 상태: 0 }, { 상태: b }));
t('팀은 완료·취소도, 되돌리기도 못 함', [['진행', '완료'], ['진행', '취소'], ['완료', '진행'], ['취소', '보류'], ['완료', '취소']].every(([a, b]) => { const x = st('사건관리팀', a, b); return x && x.success === false; }));
t('진행↔보류와 같은 상태는 됨', st('사건관리팀', '진행', '보류') === null && st('사건관리팀', '완료', '완료') === null);
t('세무사님은 완료하심', st('', '진행', '완료') === null);
t('완료·취소 때 닫은 이를 「세무사님」으로 박아 두지 않음', !/ledgerCloseAllOpen_\([^;]*'세무사님'\)/.test(code));
t('도구 앞뒤로 켜고 끔(오류가 나도)', /let r; try \{ or_actOn_\(body\); r = runToolBlock_\(block\); \} finally \{ or_actOff_\(\); \}/.test(code) && code.split('runToolBlock_(block)').length === 2);
t('자리 없는 일감·배열은 자리로 안 봄', [{}, null, { order: [] }, { order: { team: '양도팀' } }].every(b => { ctx.or_actOn_(b); return ctx.or_actor_() === null; }));

// 5. 총괄실장 자리
const row = id => ctx.or_read_(sheets.장부).find(o => o.id === id), tool = (i, team) => ctx.or_tool_(i, { order: { id: '지시-0100', job: (row('지시-0100') || {}).job || '', team }, context: {} });
const add = (text, o) => ctx.or_add_(Object.assign({ text, from: 'nex' }, o)).row.id;
c0 = dele().length; const A = add('쿠쿠쿠 봐라', { team: '양도팀' });
t('GAS가 못 가른 팀을 넥스가 정하면 총괄실장 전결', dele().length === c0 + 1 && dele().slice(-1)[0].kind === '주관팀 정하기' && dele().slice(-1)[0].order === A, dele().slice(-1));
const B = add('양도 판정 봐라'), C = add('쿠쿠쿠 법정기한 2027-01-20 까지', { team: '양도팀' }), E1 = add('쿠쿠쿠 둘째 12월 3일까지', { team: '양도팀' }), F1 = ctx.or_add_({ text: '쿠쿠쿠 셋째', team: '양도팀', from: 'screen' }).row.id;
const n1 = dele().length; t('GAS가 가른 팀은 전결이 아님', !dele().some(x => x.order === B));
t('화면에서 고르신 팀은 전결이 아님', !dele().some(x => x.order === F1));
t('다른 팀은 기한·팀을 못 바꿈', !tool({ do: 'due', id: A, due: '2027-01-12', why: '자료' }, '양도팀').ok && !tool({ do: 'move', id: A, team: '자문팀', why: '자료' }, '양도팀').ok);
t('까닭 없으면 안 됨', !tool({ do: 'due', id: A, due: '2027-01-12' }, '총괄실장').ok);
t('GAS가 매긴 기한은 바꿈', tool({ do: 'due', id: A, due: '2027-01-12', why: '자료 기다림' }, '총괄실장').ok && row(A).due === '2027-01-12' && dele().slice(-1)[0].kind === '중간 기한');
t('한 번 바꾼 기한은 또 바꿀 수 있음', tool({ do: 'due', id: A, due: '2027-01-13', why: '하루 더' }, '총괄실장').ok);
t('법정기한·대표 기한은 못 바꿈', [C, E1].every(i => /대표/.test(tool({ do: 'due', id: i, due: '2027-01-12', why: 'x' }, '총괄실장').error)), [row(C), row(E1)]);
t('지난 날·없는 날·먼 날은 안 됨', ['2027-01-01', '2027-02-30', '2027-05-01', '내일'].every(d => !tool({ do: 'due', id: A, due: d, why: 'x' }, '총괄실장').ok));
t('대표가 고르신 팀·GAS가 가른 팀은 못 옮김', !tool({ do: 'move', id: F1, team: '자문팀', why: 'x' }, '총괄실장').ok && !tool({ do: 'move', id: B, team: '자문팀', why: 'x' }, '총괄실장').ok && row(B).team === '양도팀');
t('GAS가 못 가른 지시는 옮김', tool({ do: 'move', id: A, team: '자문팀', why: '자문 일' }, '총괄실장').ok && row(A).team === '자문팀' && /양도팀 → 자문팀/.test(dele().slice(-1)[0].what));
t('대화에서는 due를 쓰지 않음', !ctx.or_tool_({ do: 'due', id: A, due: '2027-01-12', why: 'x' }, {}).ok);

// 6. 스스로 정한 것 보고(decided)
sheets.장부.grid.push(['지시-0100', fmt(new D()), '매뉴얼 봐라', '인사실', '', '답 — 답', '2027-01-09', '보통', '하는 중', '', '', '', '', 'J1', fmt(new D()), ' 시작']);
const rep = (d, team) => tool({ do: 'report', result: '다 보았습니다 이상 없음', decided: d }, team || '인사실'); c0 = dele().length;
t('규정에 없는 결정은 거절', !rep([{ kind: '팀 새로 만들기', what: '가팀', why: 'x' }]).ok && !rep([{ kind: '매뉴얼 바로잡기', what: '오타' }]).ok && !rep([{ kind: '매뉴얼 바로잡기', what: '오타', why: 'x' }], '양도팀').ok && dele().length === c0);
const rr = rep([{ kind: '매뉴얼 바로잡기', what: '오타 하나', why: '읽기 어려움' }]); t('할 수 있는 것은 직속실장 전결로', rr.ok && dele().slice(-1)[0].step === '직속실장' && dele().slice(-1)[0].seat === '인사실', rr);
rep([{ kind: '매뉴얼 바로잡기', what: '오타  하나', why: '읽기 어려움' }]); t('두 번 보고해도 한 번만', dele().length === c0 + 1, dele().slice(c0));
t('없이 보고하면 예전 그대로', rep(undefined).ok);

// 7. 사흘 넘은 지시 → 총괄실장
sheets.장부.grid.length = 1; Object.keys(jobs).forEach(k => delete jobs[k]);
const put = (id, team, s, upd, due, pri, log) => sheets.장부.grid.push(['지시-' + id, fmt(new D(now - 9 * day)), '가상 일', team, '', '답 — 답', due, pri || '보통', s, '', '', s === '막힘' ? '값 없음' : '', '', '', fmt(new D(now - upd * day)), log || '']);
put('0201', '양도팀', '막힘', 4, '2027-01-20', '법정기한'); put('0202', '양도팀', '막힘', 1, '2027-01-20'); put('0203', '자문팀', '받음', 9, '2027-01-01'); put('0204', '총괄실장', '막힘', 9, '2027-01-01'); put('0205', '자문팀', '확인 기다림', 9, '2027-01-01'); put('0206', '자문팀', '끝', 9, '2027-01-01');
t('법정기한 막힌 일 — 번호와 기한', ctx.or_lawStuck_().join() === '지시-0201 양도팀(기한 01-20)', ctx.or_lawStuck_());
const up = ctx.or_escalate_(), G = ctx.or_read_(sheets.장부).slice(-1)[0];
t('넘은 것 둘만 한 통으로', up === 2 && G.team === '총괄실장' && /지시-0201/.test(G.text) && /지시-0203/.test(G.text) && !/지시-020[2456]/.test(G.text), [up, G.text]);
t('급함·법정기한으로 올리지 않음', G.pri === '보통');
const pr = ctx.or_prompt_(G, '매뉴얼'); t('대표 말씀으로 적지 않음', /대표의 말씀이 아님/.test(pr) && !/대표의 말씀\(그대로\)/.test(pr) && /do=due/.test(pr));
t('같은 날 또 올리지 않음', ctx.or_escalate_() === 0); now += day; t('다음 날도 올린 것은 다시 안 올림', ctx.or_escalate_() === 0 || !/지시-020[13]/.test(ctx.or_read_(sheets.장부).slice(-1)[0].text));
now -= day;

// 8. 주간 업무보고 「전결」
sheets.전결.grid.length = 1; const da = (x, d) => { sheets.전결.grid.push(ctx.OR_DELE_KEYS_.map(k => String(Object.assign({ at: d + ' 09:00', n: 1 }, x)[k] || ''))); };
da({ step: '총괄실장', seat: '총괄실장', kind: '주관팀 정하기', what: '홍길동 건', why: 'x', order: '지시-0301' }, '2026-12-29'); da({ step: '팀장', seat: '양도팀', kind: '질문 닫기', n: 3 }, '2026-12-28'); da({ step: '팀장', seat: '양도팀', kind: '질문 닫기', n: 2 }, '2027-01-03'); da({ step: '팀장', seat: '자문팀', kind: '질문 닫기' }, '2027-01-04'); da({ step: '자동', seat: 'GAS', n: 4 }, '2026-12-30');
let SI = [{ id: 'S-0007', text: '느림', status: '닫음', why: '밤 작업: 고침 @1', changed: '2026-12-30' }, { id: 'S-0008', text: 'x', status: '닫음', why: '세무사님이 닫으심', changed: '2026-12-30' }, { id: 'S-0009', text: 'x', status: '닫음', why: '혁신실: 까닭', changed: '2026-12-20' }], siFail = false;
Object.assign(ctx, { si_book_: () => { if (siFail) throw new Error('못 엶'); return {}; }, si_read_: () => SI }); run(fn(si, 'si_closedBy_')); props.SELFIMP_SHEET_ID = 'x';
const wk = () => ctx.or_week_({ from: '2026-12-28', to: '2027-01-03', teams: [] }), W = { from: '2026-12-28', to: '2027-01-03' };
let w = wk(), x = ctx.or_weekText_(w, null);
t('총괄실장·직속실장·팀장·자동이 모두 나옴', /■ 전결\n· 총괄실장 1건: 주관팀 정하기 1\(지시-0301\)\n· 직속실장 1건: 혁신실 개선 줄 닫기 1\(S-0007\)\n· 팀장이 닫은 질문 5건: 양도팀 5\n· 완료 사건의 남은 질문 4건 저절로 닫힘/.test(x), x);
t('텔레그램 글에 정한 내용(고객 이름)은 안 실림', !/홍길동/.test(x) && /홍길동/.test(JSON.stringify(w.dele.rows)));
siFail = true; t('못 읽으면 못 읽었다고', /⚠ 셀프개선 장부를 읽지 못함/.test(ctx.or_weekText_(wk(), null))); siFail = false;
sheets.전결.grid.length = 1; SI = []; t('없으면 「없음」', /■ 전결\n· 없음/.test(ctx.or_weekText_(wk(), null)));
delete sheets.전결; t('전결 시트가 아직 없어도 됨', /■ 전결\n· 없음/.test(ctx.or_weekText_(wk(), null)));
failDele = true; t('못 적으면 알림', ctx.or_deleAdd_({ step: '팀장', seat: '양도팀', kind: '질문 닫기' }) === false && /전결 기록/.test(notices.join())); failDele = false;

// 9. 개선 줄 닫기 — 진짜 si_set_
let SR; Object.assign(ctx, { SI_STATUS_: ['새로', '닫음', '넘김'], si_today_: () => '2027-01-06', si_read_: () => SR, si_write_() {}, si_summarize_: () => ({}), si_writeTop_() {} }); run(fn(si, 'si_set_'));
const ss = (team, id) => as(team, () => ctx.si_set_({ id, status: '닫음', why: '고쳤음 @1' }));
const sr = () => { SR = [{ id: 'S-1', fp: 'x', pri: 2, status: '새로' }, { id: 'S-2', fp: 'x', pri: 1, status: '새로' }, { id: 'S-3', fp: 'req:1', pri: 2, status: '새로' }]; }; sr();
t('혁신실은 보통 줄만 닫음', ss('혁신실', 'S-1').ok && /^전결: /.test(SR[0].why) && !ss('혁신실', 'S-2').ok && !ss('혁신실', 'S-3').ok); sr();
t('다른 팀은 못 닫고 세무사님은 닫으심', !ss('양도팀', 'S-1').ok && ss('', 'S-2').ok && SR[1].why === '고쳤음 @1');

// 10. 아침 브리핑 마감
Object.assign(ctx, { awDeadlineLines_: () => [] }); ['brfYmd_', 'brfErr_', 'brfDeadline_'].forEach(n => run(fn(brf, n)));
const K = (n, s, d) => ({ 사건명: n, 상태: s, 법정일: d });
let d = ctx.brfDeadline_('2027-01-06', [K('가', '보류', '2027-01-08'), K('나', '진행', '2027-01-07'), K('다', '보류', '2026-12-01'), K('라', '완료', '2027-01-07'), K('마', '진행', '2027-01-02')]);
t('보류 사건도 3일 안이면, 지난 보류·완료는 빼고', d.soon.join('|') === '01-07 나|01-08 가(보류)' && d.overdue.join() === '01-02 마', d);
t('막힌 법정기한 일이 마감에', d.law.length === 1 && d.n === 4 && !d.quiet);
const ols = ctx.or_list_; ctx.or_list_ = () => { throw new Error('못 엶'); }; t('장부를 못 읽으면 숨기지 않음', /읽지 못함/.test(ctx.brfDeadline_('2027-01-06', []).law[0])); ctx.or_list_ = ols;

// 11. 값 주인 — 팀은 어느 길로도 「세무사님」 값을 적지 못한다(장부 적기 case_ledger · 금융거래 bank_note)
let got = null, fin = [];
Object.assign(ctx, { job_findCase_: () => ({ id: 'K1', 사건명: '가상' }), ledgerSet_: (id, x) => { got = { fn: 'set', kind: x.kind }; return { ok: true }; }, ledgerAsk_: () => { got.ask = true; return { ok: true }; }, ledgerNexGate_: () => ({ ok: true, kind: '넥스', why: '' }), ledgerNexSetBasis_: () => ({}),
  ledgerDocNamed_: () => null, ledgerQuestions_: () => [], ledgerGiftOvSync_: () => null, famPersonSet_: (c, x, who) => { got = { fn: 'person', kind: who }; return { ok: true }; }, ledgerObjSet_: (c, x, who) => { got = { fn: 'object', kind: who }; return { ok: true }; },
  finProxyCall_: (a, b) => { fin.push({ a, b }); return { ok: true }; } });
run(led.split('\n').find(l => l.indexOf('var LEDGER_USER_ONLY_RE_') === 0)); run(fn(led, 'ledgerToolRun_'));
const fp = GS('FinProxy.js'); run(fp.slice(fp.indexOf('var FIN_NEX_FIX_ = {'), fp.indexOf('\n};', fp.indexOf('var FIN_NEX_FIX_ = {')) + 3)); ['finProxyNexNote_', 'finProxyNexFix_'].forEach(n => run(fn(fp, n)));
const L = (team, x) => { got = null; const r = as(team, () => ctx.ledgerToolRun_(Object.assign({ caseId: 'K1', kind: '세무사님' }, x), '넥스')); return { r, got }; };
let v = L('양도팀', { do: 'set', path: 'a1.취득일', value: '2020-01-02' }); t('팀이 적은 「세무사님」 값은 넥스 값으로', v.got.kind === '넥스' && /위임전결/.test(v.r.값주인), v);
v = L('양도팀', { do: 'set', path: 'g1.시가', value: '5억' }); t('전용 칸은 잠정으로 적고 여쭘', v.got.kind === '추정' && v.got.ask === true, v);
v = L('', { do: 'set', path: 'a1.취득일', value: '2020-01-02' }); t('세무사님과 하는 대화에서는 예전대로 세무사님 값', v.got.kind === '세무사님' && !v.r.값주인, v);
t('물건·가족 줄도 같음', L('양도팀', { do: 'object' }).got.kind === '넥스' && L('양도팀', { do: 'person' }).got.kind === '넥스' && L('', { do: 'person' }).got.kind === '세무사님');
got = null; ctx.or_actOn_({ solo: true, context: {} }); try { ctx.ledgerToolRun_({ caseId: 'K1', kind: '세무사님', do: 'set', path: 'a1.취득일', value: '2020-01-02' }, '넥스'); } finally { ctx.or_actOff_(); } t('혼자 이어 하는 담당자도 같음', got.kind === '넥스', got);
const F = (team, x) => { fin = []; return as(team, () => ctx.finProxyNexNote_('K1', x)); };
t('금융거래 확정 — 팀은 못 함', !!F('자산평가팀', { confirm: ['q1'], said: true }).error && fin.length === 0);
t('금융거래 확정 — 세무사님 말씀이면 됨', !F('', { confirm: ['q1'], said: true }).error && fin.length === 1 && fin[0].b.말씀 === true, fin);
F('자산평가팀', { undo: ['f1'], said: true }); t('거래장 고침 — 팀은 넥스 이름으로', fin.length === 1 && fin[0].b.by === '넥스', fin);
F('', { undo: ['f1'], said: true }); t('거래장 고침 — 세무사님 말씀은 세무사님 이름으로', fin.length === 1 && fin[0].b.by === '세무사님', fin);

module.exports = { bad };
if (require.main === module) { console.log((bad.length ? '실패 ' + bad.length + ' / ' : '✓ 위임전결 흉내 시험 ') + '통과 ' + ok); process.exit(bad.length ? 1 : 0); }
