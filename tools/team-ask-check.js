// 팀끼리 부탁하기·판단 자리의 AI·값이 바뀌면 알림 흉내 시험 — node tools/team-ask-check.js  (AI를 부르지 않음, 이름과 값은 모두 가짜)
const fs = require('fs'), vm = require('vm'), path = require('path'), S = require('./org-seat-fix.js');
const GS = f => fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8'), bad = []; let ok = 0;
const t = (n, c, x) => { c ? ok++ : (bad.push(n), require.main === module && console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 700))); };
const REAL = Date; let now = REAL.parse('2027-01-06T10:00:00+09:00'); class D extends REAL { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
const fmt = (d, f) => { const s = new REAL(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 10) + ' ' + s.slice(11, 16); };
const chain = o => new Proxy(o, { get: (x, k) => (k in x ? x[k] : () => chain(o)) }), grid = [];
const sh = { grid, setName() {}, setFrozenRows() {}, setColumnWidth() {}, getLastRow: () => grid.length, appendRow: r => grid.push(r.map(String)), getRange: (r, c, n, w) => chain({ setValues: v => { v.forEach((row, i) => { while (grid.length < r + i) grid.push([]); row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = String(x).replace(/^'/, ''); }); }); return chain({}); }, getDisplayValues: () => grid.slice(r - 1, r - 1 + n).map(x => Array.from({ length: w }, (_, j) => x[j] || '')) }) };
const TEAMS = ['양도팀', '재산평가팀', '금융분석팀', '보고서팀', '조정팀', '판단팀', '총괄실장'], props = { NEXORD_SHEET_ID: 'B' }, cache = {}, jobs = {}, notes = [], alarms = [], FILES = {}; let judgeAi = '클AP고', cs = null, L = null;
const table = () => '## 재산부\n| 자리 | 일 | 답 | 곳 |\n|---|---|---|---|\n' + TEAMS.map(x => '| ' + x + ' [GAS+' + (x === '판단팀' ? judgeAi : '클AP') + '] | ' + x + ' 일 | 답 | x |').join('\n');
const ctx = vm.createContext({ console: { log() {}, error() {} }, Date: D, Utilities: { formatDate: (d, z, f) => fmt(d, f) }, DEFAULT_MODEL: 'S', HIGH_MODEL: 'O', CASEPROC_AI_LIGHT_MODEL_: 'H',
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) }, CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  SpreadsheetApp: { openById: () => ({ getUrl: () => 'u', getSheetByName: n => (n === '장부' ? sh : null), getSheets: () => [sh] }), newDataValidation: () => chain({}) }, DriveApp: { getFileById: id => FILES[id] },
  getBusinessManagerFolder_: () => ({ getFiles: () => { let i = 0; return { hasNext: () => i < TEAMS.length, next: () => ({ getName: () => '넥스_팀매뉴얼_' + TEAMS[i++] + '.md' }) }; } }), toolLoadBusinessManager: n => ({ content: n === '넥스_업무분장표' ? table() : '# 매뉴얼' }), withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  caseProcAiMask_: s => s, tg_jobsAdd_() {}, tg_kickSoon_() {}, tg_send_() {}, tg_openBtn_: () => ({}), job_findCase_: () => ({ 사건명: '가상' }), nfChatBusy_: () => false, nfPut_() {}, akReadCase_: () => cs, caseProcLoad_: () => ({ csr: { f1: 1 } }), caseProcPatch_() {},
  cpNexChatNote_: (c, x, g) => notes.push(g + '|' + x), awNoticeAdd_: (k, x) => alarms.push(k + '|' + x), ledgerLoad_: () => L, ledgerLabel_: p => p, ledgerValueText_: (p, v) => (typeof v === 'number' ? v.toLocaleString('en-US') + '원' : String(v)),
  nxJob_create_: b => { jobs[b.jobId] = { id: b.jobId, status: 'run', createdMs: now, base: { order: b.order }, text: b.messages[0].content, actions: [] }; return { success: true }; }, nxJob_load_: id => jobs[id] || null, nxJob_stop_() {} });
S.put(ctx); ['OrgSync.js', 'NexOrders.js', 'NexOrderWays.js', 'NexJudge.js', 'ValueWatch.js'].forEach(f => vm.runInContext(GS(f), ctx));
const rows = () => ctx.or_read_(sh), at = id => rows().filter(o => o.id === id)[0], run = () => { let x, n = 0; while ((x = ctx.or_startNext_()) && n++ < 9); }, body = id => ({ order: { id, job: at(id).job, team: at(id).team, text: at(id).text } });
const end = (id, res, more) => { const b = body(id), r = ctx.or_tool_(Object.assign({ do: 'report', result: res }, more), b); jobs[b.order.job].status = 'done'; ctx.or_jobDone_(jobs[b.order.job]); return r; };
const ask = (id, o) => ctx.or_tool_(Object.assign({ do: 'ask', team: '재산평가팀', text: '가상 토지의 증여일 시가를 표로 내 달라', why: '평가는 그 팀 일' }, o), body(id));
// ---------- 부탁 ----------
const A = ctx.or_add_({ text: '가상 사건의 세액을 견주어라', team: '양도팀', from: 'screen', caseId: 'c1' }).row.id; run(); t('일이 시작됨', at(A).status === '하는 중');
t('부탁할 수 없는 곳', ['양도팀', '조정팀', '판단팀', '없는팀'].every(x => !ask(A, { team: x }).ok) && !ask(A, { why: '' }).ok && rows().length === 1);
const a1 = ask(A); t('부탁이 장부에', a1.ok && at('지시-0002').team === '재산평가팀' && at('지시-0002').par === A && at('지시-0002').caseId === 'c1' && at('지시-0002').due === at(A).due, a1);
t('같은 부탁은 한 번만', ask(A).ok && rows().length === 2); t('둘째 부탁', ask(A, { team: '금융분석팀', text: '가상 통장의 입금을 갈라 달라' }).ok); t('셋째는 안 됨', !ask(A, { team: '보고서팀', text: '가상 글을 다듬어 달라' }).ok);
end(A, '여기까지 한 것: 양도차익 표'); t('부탁한 일은 결과를 기다림', at(A).status === '받음' && at(A).result.includes('양도차익 표') && at(A).wait === '지시-0002 지시-0003', at(A));
run(); t('부탁받은 팀이 시작, 부탁한 일은 아직', at('지시-0002').status === '하는 중' && at(A).status === '받음'); const p2 = jobs[at('지시-0002').job].text; t('부탁받은 팀이 읽는 글', p2.includes('다른 팀의 부탁') && p2.includes('까닭: 평가는') && !p2.includes('do=ask'), p2.slice(0, 500));
t('부탁받은 일에서는 또 부탁 못 함', !ask('지시-0002', { team: '보고서팀' }).ok); end('지시-0002', '시가 5억 1천만원, 감정서 3쪽'); run(); t('하나가 남으면 아직', at(A).status === '받음' && at('지시-0002').status === '끝');
end('지시-0003', '입금 세 줄을 모두 갈랐음'); run(); const pa = jobs[at(A).job] ? jobs[at(A).job].text : ''; t('다 오면 저절로 이어짐', at(A).status === '하는 중' && pa.includes('시가 5억 1천만원') && pa.includes('입금 세 줄') && pa.includes('양도차익 표') && pa.includes('부탁하기 전까지'), [pa.includes('시가 5억 1천만원'), pa.includes('입금 세 줄'), pa.includes('양도차익 표'), pa.includes('부탁하기 전까지')]);
end(A, '모두 합친 결과'); t('끝나면 확인 기다림', at(A).status === '확인 기다림' && at(A).result === '모두 합친 결과', at(A)); run(); t('또 시작하지 않음', at(A).status === '확인 기다림');
const B = ctx.or_add_({ text: '다른 가상 사건을 보아라', team: '양도팀', from: 'screen' }).row.id; run(); ask(B); end(B, '여기까지'); run(); const kb = rows().filter(o => o.par === B)[0]; end(kb.id, '', { blocked: '감정서가 없습니다', blocked_kind: '서류' }); run(); t('부탁이 막히면 부탁한 일은 기다림', at(kb.id).status === '막힘' && at(B).status === '받음', [at(kb.id), at(B)]);
ctx.or_drop_(kb.id); run(); t('부탁을 거두시면 이어짐', at(B).status === '하는 중'); ctx.or_drop_(B); t('거두면 끝', at(B).status === '거둠'); t('대화에서는 부탁 대신 맡기기', !ctx.or_tool_({ do: 'ask', team: '재산평가팀', text: '가상 토지를 보아 달라', why: '가' }, {}).ok);
// ---------- 판단 자리의 AI ----------
const jm = a => { judgeAi = a; delete cache.or_teams3; return Object.keys(ctx.JT_KIND_).map(k => ctx.jt_model_(k)).join(''); }; t('판단 열 가지 모두 표의 AI로', jm('클AP고') === 'O'.repeat(10) && jm('클AP') === 'S'.repeat(10)); jm('클AP고');
// ---------- 값이 바뀜 ----------
const row = (v, s) => ({ v, state: s || '확정', label: '취득가액' }), save = (was, L1) => { const b = ctx.vw_snap_({ rows: was }); L = { rows: L1 }; ctx.vw_diff_('c1', b, L); };
ctx.or_set_(A, null, o => { o.result = '취득가액 123,456,000원으로 셈함'; }); cs = { id: 'c1', 사건명: '가상 사건', 세액계산결과: [{ id: 'tc_' + (now - 9e5) }] }; FILES.f1 = { isTrashed: () => false, getName: () => '가상 검토서', getBlob: () => ({ getDataAsString: () => '취득가액은 123,456,000원이다' }) };
now += 60000; save({ 'a0.acquisitionPrice': row(123456000) }, { 'a0.acquisitionPrice': row(150000000) }); t('10분 조용해야 봄', ctx.vw_tick_().done === 0 && !notes.length); now += 11 * 60000; const w = ctx.vw_tick_();
t('쓴 곳 셋을 찾아 알림', w.told === 1 && notes.length === 1 && /세액계산 저장본 1개/.test(notes[0]) && notes[0].includes(A) && /가상 검토서/.test(notes[0]) && /123,456,000원 → 150,000,000원/.test(notes[0]) && alarms.length === 1 && /^\[값이 바뀜\]/.test(at(A).result), [w, notes]); t('줄이 비워짐', props.VW_Q === '[]' && !props.VW_c1 && ctx.vw_tick_() === null);
save({ 'a0.acquisitionPrice': row(150000000) }, { 'a0.acquisitionPrice': row(160000000) }); { const b = ctx.vw_snap_(L); L = { rows: { 'a0.acquisitionPrice': row(150000000) } }; ctx.vw_diff_('c1', b, L); } now += 11 * 60000; ctx.vw_tick_(); t('되돌린 값은 알리지 않음', notes.length === 1);
cs.세액계산결과 = []; FILES.f1.isTrashed = () => true; save({ 'x.memo': row('가나다라마') }, { 'x.memo': row('바사아자차') }); now += 11 * 60000; ctx.vw_tick_(); t('쓴 곳이 없으면 알리지 않음', notes.length === 1); save({ 'q:1': row(1), 'b': row(5, '물어볼것') }, { 'q:1': row(2), b: row(6) }); t('질문·처음 적는 값은 바뀜이 아님', ctx.vw_tick_() === null);
t('짧은 값과 다른 숫자의 토막은 맞다고 보지 않음', !ctx.vw_has_('1,234,560원', '23,456원') && !ctx.vw_has_('3명', '3') && ctx.vw_has_('2010-01-05에 취득', '2010-01-05'));
module.exports = { bad };
if (require.main === module) { console.log((bad.length ? '실패 ' + bad.length + ' / ' : '✓ 부탁·판단·값 바뀜 시험 ') + '통과 ' + ok); process.exit(bad.length ? 1 : 0); }
