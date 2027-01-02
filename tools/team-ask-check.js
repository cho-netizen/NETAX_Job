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
  SpreadsheetApp: { flush() {}, openById: () => ({ getUrl: () => 'u', getSheetByName: n => (n === '장부' ? sh : null), getSheets: () => [sh] }), newDataValidation: () => chain({}) }, DriveApp: { getFileById: id => FILES[id] },
  getBusinessManagerFolder_: () => ({ getFiles: () => { let i = 0; return { hasNext: () => i < TEAMS.length, next: () => ({ getName: () => '넥스_팀매뉴얼_' + TEAMS[i++] + '.md' }) }; } }), toolLoadBusinessManager: n => ({ content: n === '넥스_업무분장표' ? table() : '# 매뉴얼' }), withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(),
  caseProcAiMask_: s => s, tg_jobsAdd_() {}, tg_kickSoon_() {}, tg_send_() {}, tg_openBtn_: () => ({}), job_findCase_: () => ({ 사건명: '가상' }), nfChatBusy_: () => false, nfPut_() {}, akReadCase_: () => cs, caseProcLoad_: () => ({ csr: { f1: 1 } }), caseProcPatch_() {},
  cpNexChatNote_: (c, x, g) => notes.push(g + '|' + x), awNoticeAdd_: (k, x) => alarms.push(k + '|' + x), ledgerLoad_: () => L, ledgerLabel_: p => p, ledgerValueText_: (p, v) => (typeof v === 'number' ? v.toLocaleString('en-US') + '원' : String(v)),
  nxJob_create_: b => { jobs[b.jobId] = { id: b.jobId, status: 'run', createdMs: now, base: { order: b.order }, text: b.messages[0].content, actions: [] }; return { success: true }; }, nxJob_load_: id => jobs[id] || null, nxJob_stop_() {} });
S.put(ctx); ['OrgSync.js', 'OrgClock.js', 'NexOrders.js', 'NexOrderWays.js', 'GemHow.js', 'GemList.js', 'GemDesk.js', 'NexJudge.js', 'ValueWatch.js'].forEach(f => vm.runInContext(GS(f), ctx));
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
// ---------- [2026-12-31] 운영 시험에서 나온 흠 ----------
const out = (x, o) => ctx.or_out_(x, o).slice(0, 2);
t('만들지 말라는 파일은 내놓을 것이 아님', ['실제 고객·사건·파일·설정은 고치거나 만들지 말고, 결과는 보고 글로만 내라', '파일은 만들지 마라. 답만 다오', '보고서를 작성하지 말고 세액만 알려 달라', '문서는 필요 없다. 쓰던 대로 답하라'].every(x => out(x) === '답 '), 0);
t('만들라는 파일은 그대로 파일', ['검토서를 작성하라', '보고서를 만들어라. 고객 파일은 고치지 마라', '파일은 만들지 말고 보고서를 써라', '표로 만들어 달라'].every(x => out(x) === '파일') && out('세액을 알려 달라', '파일 — 계산표') === '파일', 0);
const F1 = ctx.or_add_({ text: '가상 검토서를 작성하라', team: '양도팀', from: 'screen' }).row.id; run(); end(F1, '글로만 적었습니다. 파일은 없습니다', { blocked: '파일 주소가 없습니다', blocked_kind: '도구' }); ctx.or_answer_(F1, '파일은 필요 없다. 글로 끝내라'); run();
t('파일이 필요 없다고 답하시면 글로 끝남', /^답/.test(at(F1).out) && end(F1, '글로 낸 결과 전체').ok && at(F1).status === '확인 기다림', at(F1));
{ let n = 0; const keep = ctx.toolLoadBusinessManager; ctx.Utilities.sleep = () => {}; ctx.toolLoadBusinessManager = x => (/팀매뉴얼/.test(x) && ++n < 3 ? { error: '드라이브가 잠깐 바쁨' } : keep(x)); const G = ctx.or_add_({ text: '가상 토지를 보아라', team: '양도팀', from: 'screen' }).row.id; run(); t('매뉴얼을 잠깐 못 읽으면 다시 읽음', at(G).status === '하는 중' && n === 3, [at(G).status, n]); ctx.or_drop_(G);
  ctx.toolLoadBusinessManager = x => (/팀매뉴얼/.test(x) ? { error: '드라이브가 잠깐 바쁨' } : keep(x)); const H = ctx.or_add_({ text: '가상 상가를 보아라', team: '양도팀', from: 'screen' }).row.id; run(); t('끝내 못 읽으면 까닭이 남음', at(H).status === '막힘' && /읽지 못했습니다 — 드라이브가 잠깐 바쁨/.test(at(H).why), at(H)); ctx.toolLoadBusinessManager = keep; ctx.or_drop_(H); }
// 값을 되돌리면 처음 값으로 만든 계산은 다시 맞다 / 근거 서류와 글귀도 돌아온다
{ const cl = GS('CaseLedger.js').replace(/\r\n/g, '\n'), cut = n => { const i = cl.indexOf('\nfunction ' + n + '('), j = cl.indexOf('\nfunction ', i + 5), k = cl.indexOf('\n//', i + 5); return cl.slice(i, Math.min(j < 0 ? 1e9 : j, k < 0 ? 1e9 : k)); };
  let R0 = null; const M = vm.createContext({ ledgerMutate_: (id, fn) => fn(R0), ledgerLogTo_() {}, ledgerValueText_: (p, v) => String(v), ledgerRowOut_: (p, r) => r, caseProcNow_: () => fmt(new D(), 'yyyy-MM-dd HH:mm'), ledgerBlurClose_() {}, LEDGER_RANK_: { 넥스: 2, 세무사님: 3 } }); ['ledgerHistTrim_', 'ledgerUndo_', 'ledgerSetInner_'].forEach(n => vm.runInContext(cut(n), M));
  const S0 = (v, kind, src) => M.ledgerSetInner_(R0, { path: 'a0.acquisitionPrice', kind, sure: '확실', by: kind, hasValue: true, norm: { v }, label: '취득가액', src: Object.assign({ kind, who: kind }, src) });
  R0 = { rows: {} }; S0(620, '넥스', { file: '가상 계약서.pdf', quote: '금 620' }); const t0 = now + 5 * 60000; now += 60 * 60000; S0(621, '세무사님', { why: '시험' }); const chg = now; now += 20 * 60000; const mid = now; now += 5 * 60000; M.ledgerUndo_('c', { path: 'a0.acquisitionPrice' }); const r1 = R0.rows['a0.acquisitionPrice'];
  t('되돌리면 출처도 돌아옴', r1.v === 620 && r1.src.file === '가상 계약서.pdf' && r1.src.quote === '금 620' && r1.src.kind === '넥스', r1.src);
  t('처음 값으로 만든 계산은 알리지 않음', ctx.vw_calcSame_({ id: 'tc_' + t0 }, r1) && !ctx.vw_calcSame_({ id: 'tc_' + mid }, r1) && !ctx.vw_calcSame_({ id: 'tc_' + (chg + 1000) }, r1) && !ctx.vw_calcSame_({ id: 'tc_' + t0 }, { v: 620 }));
  for (let i = 0; i < 9; i++) { now += 60000; S0(700 + i, '세무사님', { why: 'x' }); } t('앞 출처는 마지막 세 줄만', R0.rows['a0.acquisitionPrice'].hist.filter(h => h.prev && h.prev.src).length === 3); }
// ---------- [2027-01-02] 인사실의 점검 지시 ----------
{ TEAMS.push('인사실', '서류팀'); delete cache.or_teams3; rows().filter(o => ctx.or_isOpen_(o)).forEach(o => ctx.or_drop_(o.id)); const aud = () => rows().filter(o => ctx.or_isAudit_(o));
  const hr = res => { const id = ctx.or_add_({ text: '가상 점검 ' + rows().length, team: '인사실', from: 'screen' }).row.id; ctx.or_set_(id, null, o => { o.status = '확인 기다림'; o.result = res; }); ctx.or_after_(at(id)); return at(id); };
  hr('점검할 팀이 없음'); t('그 줄이 없으면 내지 않음', aud().length === 0);
  const h1 = hr('결론\n[점검 지시] 양도팀, 서류팀, 판단팀, 없는팀, 인사실'); t('적은 팀에만', aud().map(o => o.team).join() === '양도팀,서류팀' && /점검 지시 2곳.*판단팀, 없는팀, 인사실/.test(h1.log), h1.log);
  const o1 = aud()[0], pr = ctx.or_prompt_(o1, '# 매뉴얼'); t('정해진 글로만, 대표 말씀이 아님', o1.text === ctx.OR_AUDIT_TEXT_ && /^답/.test(o1.out) && !o1.src && pr.includes('인사실의 점검 지시') && !pr.includes('■ 대표의 말씀') && ctx.or_from_(o1) === '인사실', o1);
  hr('[점검 지시] 모든 팀'); t('모든 팀은 이미 낸 곳·인사실·판단팀을 빼고 한 번씩', aud().length === TEAMS.length - 2 && new Set(aud().map(o => o.team)).size === aud().length && !aud().some(o => /인사실|판단팀/.test(o.team)), aud().map(o => o.team));
  aud().forEach(o => ctx.or_set_(o.id, null, x => { x.status = '끝'; })); const n = aud().length; hr('[점검 지시] 모든 팀'); t('이레 안에는 다시 내지 않음', aud().length === n); now += 8 * 86400000; hr('**[점검 지시] 양도팀**'); t('이레가 지나면 다시', aud().length === n + 1);
  const x = ctx.or_add_({ text: '가상 세액을 견주어라', team: '양도팀', from: 'screen' }).row.id; ctx.or_set_(x, null, o => { o.status = '확인 기다림'; o.result = '[점검 지시] 모든 팀'; }); ctx.or_after_(at(x)); t('다른 팀은 못 냄', aud().length === n + 1); }
// ---------- [2027-01-02] 때가 되면 스스로 시작하기(OrgClock.js) ----------
{ const P = ctx.oc_parse_, man = {}, keep = ctx.toolLoadBusinessManager, clock = () => rows().filter(o => ctx.oc_isClock_(o)), day = d => { now = REAL.parse(d); delete cache.oc_try; };
  ctx.awNoticeAdd_ = (k, x) => alarms.push(k + '|' + x);
  const p1 = P('시작하는 때: 한 달에 한 번.\n저절로 시작: 매달 1일 — 성적표를 내라\n저절로 시작: 9월 1일, 12월 1일 — 보유세를 챙겨라'); t('줄을 읽음', p1.list.length === 2 && p1.list[1].when.length === 2 && !p1.gap && !p1.bad.length, p1);
  t('없는 날과 모르는 말은 못 읽은 줄', P('저절로 시작: 매달 31일 — 가나다라마').bad.length === 1 && P('저절로 시작: 2월 30일 — 가나다라마').bad.length === 1 && P('저절로 시작: 가끔 — 가나다라마').bad.length === 1);
  t('때만 적힌 팀을 찾음', P('시작하는 때: 달마다 급여 때').gap && P('시작하는 때: 12월 종부세 때').gap && !P('시작하는 때: 의뢰가 들어올 때').gap && !P('시작하는 때: 아침 6시 브리핑\n프로그램이 시작: 아침 브리핑').gap);
  ctx.toolLoadBusinessManager = n => (/팀매뉴얼_/.test(n) && man[n.replace('넥스_팀매뉴얼_', '')] ? { content: man[n.replace('넥스_팀매뉴얼_', '')] } : keep(n));
  man['인사실'] = '# 매뉴얼\n시작하는 때: 한 달에 한 번.\n저절로 시작: 매달 1일 — 지난달 팀별 성적표를 올려라\n저절로 시작: 매주 월요일 — 대화법 성적을 세어 올려라'; man['서류팀'] = '시작하는 때: 달마다 한 번';
  day('2027-02-01T05:30:00+09:00'); t('아침 6시 전에는 안 함', ctx.oc_tick_() === null && !clock().length); day('2027-02-01T06:10:00+09:00'); const a = ctx.oc_tick_();
  t('월요일이자 1일이면 둘 다 시작', a.made.length === 2 && clock().length === 2 && a.gap.join() === '서류팀' && alarms.some(x => /저절로 시작되지 않는 팀: 서류팀/.test(x)), a); t('하루 한 번만', ctx.oc_tick_() === null);
  delete props.NEXORG_CLOCK_DAY; delete cache.oc_try; ctx.oc_tick_(); t('다시 돌아도 겹치지 않음', clock().length === 2); const pr = ctx.or_prompt_(clock()[0], '# 매뉴얼'); t('대표 말씀이 아님 + 장부 숫자가 붙음', pr.includes('매뉴얼에 적힌 때가 되어') && !pr.includes('■ 대표의 말씀') && /\| 양도팀 \| \d+ \|/.test(pr) && ctx.or_from_(clock()[0]) === '매뉴얼의 때', pr.slice(0, 500));
  t('다른 팀에는 장부 숫자를 붙이지 않음', ctx.or_factsFor_({ team: '양도팀' }) === ''); clock().forEach(o => ctx.or_set_(o.id, null, x => { x.status = '끝'; }));
  day('2027-02-10T07:00:00+09:00'); const b = ctx.oc_tick_(); t('멈췄던 사이의 월요일을 한 번 챙김', b.made.length === 1 && clock().length === 3 && /2027-02-08/.test(clock()[2].log), b); day('2027-02-15T07:00:00+09:00'); t('앞 일이 아직 열려 있으면 또 내지 않음', ctx.oc_tick_().skip.length === 1 && clock().length === 3);
  ctx.toolLoadBusinessManager = n => (/서류팀/.test(n) ? { error: '바쁨' } : keep(n)); day('2027-02-22T07:00:00+09:00'); t('매뉴얼을 못 읽으면 그날을 닫지 않음', !!ctx.oc_tick_().error && props.NEXORG_CLOCK_DAY === '2027-02-15'); ctx.toolLoadBusinessManager = keep;
  // 저절로 시작한 점검은 다섯 곳까지
  const n0 = rows().filter(o => ctx.or_isAudit_(o)).length, hc = clock()[2]; TEAMS.push('고객팀', '홍보팀'); delete cache.or_teams3; now += 20 * 86400000; rows().filter(o => ctx.or_isAudit_(o)).forEach(o => ctx.or_set_(o.id, null, x => { x.status = '끝'; })); ctx.or_set_(hc.id, null, o => { o.status = '확인 기다림'; o.result = '[점검 지시] 모든 팀'; }); ctx.or_after_(at(hc.id)); t('저절로 시작한 점검은 다섯 곳까지', rows().filter(o => ctx.or_isAudit_(o)).length === n0 + 5);
  // 번호 겹침
  const u = ctx.or_add_({ text: '가상 계약을 보아라', team: '고객팀', from: 'screen' }).row.id, v = ctx.or_add_({ text: '가상 예산을 보아라', team: '홍보팀', from: 'screen' }).row.id; ctx.or_edit_(false, (rs, b) => { const x = rs.filter(o => o.id === u)[0], y = rs.filter(o => o.id === v)[0]; x.status = '받음'; x.job = ''; ctx.or_put_(b.sh, x); y.id = u; y.status = '하는 중'; y.job = 'app_1'; y.par = '지시-0001'; ctx.or_put_(b.sh, y); return {}; });
  ctx.or_edit_(false, (rs, b) => ctx.or_twin_(rs, b)); const tw = rows().filter(o => o.id === u), nw = rows().filter(o => o.text === '가상 계약을 보아라')[0]; t('겹친 번호는 시작 안 한 줄만 바꿈', tw.length === 1 && tw[0].team === '홍보팀' && nw.id !== u && /겹쳐/.test(nw.log) && new Set(rows().map(o => o.id)).size === rows().length, tw); }
// ---------- [2027-01-02] 죽는 일감이 줄을 막지 않게(NexJob.js) ----------
{ const nj = GS('NexJob.js').replace(/\r\n/g, '\n'), cut = n => { const i = nj.indexOf('\nfunction ' + n + '('); return nj.slice(i, nj.indexOf('\n}', i) + 2); }, J = {}, ord = []; let die = { a: 1 }, tnow = 1e12;
  const M = vm.createContext({ console: { log() {}, error() {} }, Date: class extends REAL { static now() { return tnow; } }, NXJOB_LEASE_MS_: 380000, NXJOB_APPEND_AFTER_MS_: 1e9, CacheService: { getScriptCache: () => ({ get: () => null }) }, nxJob_cleanId_: x => x, withLock_: (w, f) => f(), nxJob_load_: id => (J[id] ? JSON.parse(JSON.stringify(J[id])) : null), nxJob_save_: j => { j.updated = String(tnow); J[j.id] = JSON.parse(JSON.stringify(j)); }, nxJob_snap_: j => ({ id: j.id, status: j.status }), nxJob_now_: () => '', nxJob_openList_: () => Object.keys(J), nxJob_openSet_() {},
    nxJob_body_: j => j, nxJob_end_: j => { j.lease = null; M.nxJob_save_(j); }, nxChatRound_: b => b, nxJob_applyRes_: j => { ord.push(j.id); if (die[j.id]) { throw new Error('죽음'); } j.round++; j.status = 'done'; return 'done'; } });
  vm.runInContext('var NXJOB_DIE_MAX_ = 3, NXJOB_TOOLS_MS_ = 120000;' + ['nxJob_sig_', 'nxJob_mark_', 'nxJob_died_', 'nxJob_run_', 'nxJob_tick_'].map(cut).join('\n'), M);
  const mk = (id, up) => { J[id] = { id, status: 'run', round: 0, toolN: 0, messages: [1], lease: null, updated: up, createdMs: tnow }; }; mk('a', '1');
  const kill = () => { J.a.lease = { until: tnow - 1 }; J.a.updated = String(tnow); }; // 말없이 죽은 자리
  J.a.lease = { until: tnow - 1 }; const j1 = M.nxJob_load_('a'); t('한 번 죽은 것은 다시 해 봄', !M.nxJob_died_(j1) && j1.status === 'run'); J.a = j1; J.a.lease = { until: 1 }; const j2 = M.nxJob_load_('a'); M.nxJob_died_(j2); J.a = j2; J.a.lease = { until: 1 }; die = {}; const r = M.nxJob_run_('a', 'tick', 1e5); t('같은 자리에서 세 번 죽으면 멈춤', r.status === 'error' && /세 번|3번/.test(J.a.error) && !ord.length, J.a);
  const j3 = { round: 2, toolN: 5, messages: [1, 2], lease: { until: 1 }, died: { at: '1:3:1', n: 2 }, status: 'run' }; t('한 걸음이라도 나갔으면 새로 셈', !M.nxJob_died_(j3) && j3.died.n === 1); t('제대로 쉰 것은 세지 않음', !M.nxJob_died_({ lease: null, status: 'run' }));
  delete J.a; mk('b', '5'); mk('c', '2'); M.nxJob_tick_(1e5); t('오래 못 돈 것부터', ord.join() === 'c,b', ord);
  // 죽은 자리 남기기
  const kc = {}; M.CacheService = { getScriptCache: () => ({ get: k => kc[k] || null, put: (k, v) => { kc[k] = v; } }) }; M.nxJob_toolLabel_ = b => '이름 ' + b.name;
  const jb = { id: 'z', round: 0, toolN: 0, messages: [1], status: 'run' }, mail = { name: 'job_lookup', input: { kind: 'recent_work' } }; let mk1 = M.nxJob_mark_(jb); t('도구를 부르기 직전에 적음', mk1('AI 답 기다리기') === '' && mk1(mail) === '' && JSON.parse(kc.nxjob_at_z).sig === 'job_lookup:recent_work');
  jb.lease = { until: 1 }; M.nxJob_died_(jb); mk1 = M.nxJob_mark_(jb); t('죽은 도구는 다음번에 건너뜀(같은 도구의 다른 갈래는 됨)', /끊겼다/.test(mk1(mail)) && mk1({ name: 'job_lookup', input: { kind: 'todo' } }) === '' && jb.died.where === '이름 job_lookup', jb);
  tnow += 121000; t('한 단계 도구가 2분을 넘기면 나머지는 다음 단계로', /시간이 차서/.test(mk1({ name: 'memo', input: {} }))); mk1('AI 답 기다리기'); jb.lease = { until: 1 }; M.nxJob_died_(jb); M.nxJob_died_(jb); t('AI를 기다리다 죽으면 도구를 탓하지 않고 까닭에 적음', jb.slow.length === 1 && /AI 답 기다리기/.test(jb.error), jb); }
module.exports = { bad };
if (require.main === module) { console.log((bad.length ? '실패 ' + bad.length + ' / ' : '✓ 부탁·판단·값 바뀜 시험 ') + '통과 ' + ok); process.exit(bad.length ? 1 : 0); }
