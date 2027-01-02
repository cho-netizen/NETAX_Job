#!/usr/bin/env node
// [2026-12-31] 사건 담당자 — 담당 정하기 · 매뉴얼 한 쪽 · 검토서 심사 · 맡긴 일 돌려받기. AI는 가짜 답(0원), 이름은 모두 가상
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8');
let bad = 0, good = 0; const ok = (c, t) => { if (c) good++; else { bad++; console.log('✗ ' + t); } };
let CASE = {}, SV = {}, FILES = [], RV = '', SAID = [], BRIEF = '', ans = null, sent = [], notes = [], cache = {}, LED = { rows: {} };
const TEAMS = ['양도팀', '상속증여팀', '자문팀', '조사불복팀', '심사팀', '재산평가팀', '기장팀'].map(n => ({ name: n, ai: '클AP', ready: n !== '기장팀' }));
const MAN = '# 양도팀 매뉴얼\n\n## 1. 맡는 일\n- 가\n\n## 2. 일하는 차례\n1. 긴차례\n\n## 3. 지킬 기준\n- 기준글\n\n## 4. 하면 안 되는 것\n- 금지글\n\n## 5. 대표께 여쭐 때\n- 여쭘글\n\n## 7. 내놓는 것과 끝난 것으로 보는 때\n- 끝글\n\n## 8. 모든 자리가 지킬 것\n- 공통글';
const ctx = vm.createContext({ console, DEFAULT_MODEL: 'S', HIGH_MODEL: 'O', CASEPROC_AI_LIGHT_MODEL_: 'H', FILE: null,
  CacheService: { getScriptCache: () => ({ get: k => cache[k] === undefined ? null : cache[k], put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  akReadCase_: id => CASE.id === id ? CASE : null, caseProcLoad_: () => JSON.parse(JSON.stringify(SV)), caseProcPatch_: (id, fn) => fn(SV), caseProcNow_: () => '2026-12-31 10:00', caseProcLogTo_: () => {}, caseProcAiMask_: s => String(s),
  caseProcNexAllFiles_: () => FILES, tc_docText_: f => f.id === 'b' ? BRIEF : '', ledgerLoad_: () => LED, ledgerLabel_: p => p, caseProcAiText_: j => j, nfc_: s => String(s == null ? '' : s).normalize('NFC'),
  caseProcAiCall_: (m, s, t, msgs, mx, ef, cm) => { sent.push({ m, t, q: msgs[0].content, cm }); return ans(); }, cpNexChatNote_: (c, t, tag) => notes.push([t, tag]),
  toolLoadBusinessManager: n => /양도팀$/.test(n) ? { content: MAN } : { error: '없음' }, DriveApp: { getFileById: () => ({ getBlob: () => ({ getDataAsString: () => RV }) }) } });
require('./org-seat-fix.js').put(ctx); ['OrgSync.js', 'NexFollow.js', 'NexOrderWays.js', 'GemHow.js', 'GemList.js', 'GemDesk.js', 'NexJob.js', 'OrgClock.js', 'NexOrders.js'].forEach(f => vm.runInContext(src(f), ctx));
ctx.or_teams_ = () => TEAMS; ctx.nfOwnerSaid_ = () => SAID.slice(); ctx.or_teamByName_ = n => TEAMS.filter(t => t.name === String(n).replace(/\s/g, ''))[0] || null;

// ① 담당
const A = (세목, 업무유형, 사건명) => ctx.cs_auto_({ 세목, 업무유형, 사건명: 사건명 || '' });
[['transfer', '신고', '', '양도팀'], ['gift', '신고', '', '상속증여팀'], ['inheritance', '신고', '', '상속증여팀'], ['inheritance', '세무조사', '', '조사불복팀'], ['transfer', '경정청구', '', '조사불복팀'], ['transfer', '자문', '가상_양도_자문', '양도팀'],
  ['gift', '자문', '가상_증여양도비교_자문', '자문팀'], ['', '자문', '', '자문팀'], ['', '가족법인·가업승계', '', '자문팀'], ['', '신고', '', ''], ['jong', '신고', '', '취득보유팀'], ['', '신고', '가상_취득세_신고', '취득보유팀'], ['income', '신고', '', '기장팀'], ['vat', '신고', '', '기장팀'], ['corp', '신고', '', '기장팀'], ['jong', '경정청구', '', '조사불복팀'], ['transfer', '신고', '가상조사_양도_신고', '양도팀']].forEach(x => ok(A(x[0], x[1], x[2]) === x[3], '담당 ' + x + ' → ' + A(x[0], x[1], x[2])));
CASE = { id: 'c1', 세목: 'transfer', 업무유형: '신고', 사건명: '가상_양도_신고' };
ok(ctx.cs_teamOf_('c1') === '양도팀' && ctx.cs_teamOf_('') === '' && ctx.cs_teamOf_('없음') === '', '담당 읽기');
let n = ctx.cs_note_('c1'); ok(/기준글/.test(n) && /금지글/.test(n) && /여쭘글/.test(n) && /끝글/.test(n) && !/긴차례|공통글/.test(n), '매뉴얼 한 쪽이 아님');
ok(ctx.cs_page_('제목이 없는 글'.repeat(900)).length === 2500, '제목이 없을 때');
const T = (i, lc) => ctx.or_tool_(i, { context: { linkedCase: lc === undefined ? { id: 'c1' } : lc } });
ok(/담당자가 바로 너/.test(T({ do: 'create', text: '검토', team: '양도팀' }).안내), '제 팀에 다시 맡김');
ok(!T({ do: 'seat', team: '기장팀' }).ok && !T({ do: 'seat', team: '없는팀' }).ok && !T({ do: 'seat', team: '자문팀' }, null).ok, '담당이 될 수 없는 팀');
ok(T({ do: 'seat', team: '자문팀' }).ok && ctx.cs_teamOf_('c1') === '자문팀', '세무사님이 바꾸신 담당'); SV = {}; cache = {};

// ② 심사
const R = '보고서', rv = { id: 'r', name: '종합검토서.md', dir: R, modified: 2000, size: 9 }, use = nm => ({ role: 'assistant', content: [{ type: 'tool_use', id: 'x', name: nm, input: {} }] });
const job = o => Object.assign({ kind: 'chat', q: '딸은 국내에 산다고 했다', createdMs: 1000, round: 3, maxRounds: 40, base: { context: { linkedCase: { id: 'c1' } } }, messages: [use('save_file_to_folder')] }, o);
const J = x => () => ({ won: 1, json: '```json\n' + JSON.stringify({ 짚음: x }) + '\n```' });
FILES = [rv, { id: 'b', name: '의뢰서.txt', dir: '', modified: 1 }]; BRIEF = '취득가액은 계약서대로 삼억원입니다. 거주기간도 확인 부탁'; SAID = ['생숙 쟁점도 다루어라 반드시'];
RV = '# 검토서\n딸은 **비거주자**로 본다.\n취득가액은 확인 필요하다.\n결론은 비과세로 본다.\n따라서 과세 대상이다.\n' + '긴 설명 문단입니다. '.repeat(60);
ans = J([{ 갈래: '사실', 검토서: '딸은 비거주자로 본다', 자료: '딸은 국내에 산다고 했다', 까닭: '말씀과 다름' }, { 갈래: '이미있음', 검토서: '취득가액은 확인 필요하다', 자료: '취득가액은 계약서대로 삼억원', 까닭: '의뢰서에 있음' },
  { 갈래: '빠짐', 검토서: '', 자료: '생숙 쟁점도 다루어라', 까닭: '없음' }, { 갈래: '논리', 검토서: '결론은 비과세로 본다', 자료: '따라서 과세 대상이다', 까닭: '어긋남' }, { 갈래: '사실', 검토서: '검토서에 없는 글이다', 자료: '딸은 국내에 산다고 했다', 까닭: '지어냄' }, { 갈래: '취향', 검토서: '딸은 비거주자로 본다', 자료: '딸은 국내에 산다고 했다' }]);
let j = job(), b = ctx.cs_review_(j);
ok(sent.length === 1 && !sent[0].t && sent[0].cm.team === '심사팀' && sent[0].m === 'S', '심사는 도구 없이 한 번, 심사팀 몫으로');
ok(/의뢰서/.test(sent[0].q) && /생숙 쟁점/.test(sent[0].q) && /국내에 산다/.test(sent[0].q), '맞댈 자료가 빠짐');
ok(j.csr.n === 4 && j.csr.cut === 2 && !/지어냄|취향/.test(b) && /edit_drive_file/.test(b), '대조 ' + JSON.stringify(j.csr));
ok(ctx.cs_review_(j) === '' && sent.length === 1, '한 일감에 두 번 심사'); ok(/4가지를 담당자가 다시/.test(ctx.cs_line_(j)), '한 줄');
RV = RV.replace('딸은 **비거주자**로 본다.', '딸은 거주자로 본다.'); j = job(); ok(ctx.cs_review_(j) === '' && j.csr.skip && sent.length === 1 && !ctx.cs_line_(j), '조금 고친 것을 또 심사');
RV += '\n새로운 쟁점을 길게 적는다. '.repeat(1) + '다른 내용의 문단 '.repeat(80); ans = J([]); j = job(); ctx.cs_review_(j); ok(sent.length === 2 && j.csr.n === 0 && /어긋난 것 없음/.test(ctx.cs_line_(j)), '크게 고친 것은 다시');
SV.csr = {}; ans = () => ({ error: '529' }); j = job(); ok(ctx.cs_review_(j) === '' && /심사 못 함\(529\)/.test(ctx.cs_line_(j)) && !SV.csr.r, '못 한 심사를 숨김');
ans = J([{ 갈래: '빠짐', 자료: '생숙 쟁점도 다루어라', 까닭: '생숙 쟁점 없음' }]); j = job({ round: 13, maxRounds: 16 }); ok(ctx.cs_review_(j) === '' && /고치지 못함: 생숙 쟁점 없음/.test(ctx.cs_line_(j)), '단계가 모자랄 때');
SV.csr = {}; const k = sent.length; ctx.cs_review_(job({ messages: [use('file_read')] })); ctx.cs_review_(job({ createdMs: 5000 })); ctx.cs_review_(job({ base: { context: {} } })); ok(sent.length === k, '검토서를 쓰지 않은 일·사건 없는 일을 심사');
j = job({ kind: 'order' }); ok(/do=report/.test(ctx.cs_review_(j)), '업무지시는 다시 보고');

// ③ 끝맺음 길 — 일감 한 단계에 실제로 끼어 있는지
SV.csr = {}; j = job({ actions: [], did: {} }); ok(ctx.nxJob_applyRes_(j, { done: true, reply: '저장했습니다', assistantContent: [{ type: 'text', text: '저장했습니다' }] }) === 'continue' && /심사팀/.test(JSON.stringify(j.messages.slice(-1))), '끝내기 전에 심사로 가지 않음');
ok(ctx.nxJob_applyRes_(j, { done: true, reply: '고쳤습니다' }) === 'done' && j.reply === '고쳤습니다', '두 번째에는 끝나야');
// ④ 맡긴 일 돌려받기
ctx.cs_back_({ id: '지시-1', team: '재산평가팀', status: '확인 기다림', result: '시가 5억', files: '', caseId: 'c1' }); ctx.cs_back_({ id: '지시-2', team: '재산평가팀', status: '확인 기다림', result: '가', caseId: '' });
ok(notes.length === 1 && /시가 5억/.test(notes[0][0]) && /재산평가팀 보고 지시-1/.test(notes[0][1]), '결과가 사건 대화로 안 옴');
ok(/!body\.order && typeof cs_note_/.test(src('Code.js')) && /team = cs_teamOf_\(nxCaseId_\)/.test(src('Code.js')), '담당자 자리·비용 팀 연결');
// ⑤ 사건 담당 일지 · 주간 통계 · 사흘 점검 · 혼자 이어 하는 자리 — 세무사님 「사건팀의 주간보고에 통계가 들어가야 하잖아」
{
  const mk = () => { const g = []; return { g, getLastRow: () => g.length, setFrozenRows() {}, appendRow: r => g.push(r.slice()), getRange: (r, c, n, w) => ({ getDisplayValues: () => g.slice(r - 1, r - 1 + n).map(x => x.slice(c - 1, c - 1 + w)), setValues: v => v.forEach((x, i) => x.forEach((y, j) => { g[r - 1 + i][c - 1 + j] = y; })) }) }; };
  const tabs = {}; let broken = false, at = '2026-12-30 10:00'; ctx.or_book_ = () => { if (broken) throw new Error('시트 막힘'); return { ss: { getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = mk()) } }; };
  ctx.or_now_ = () => at; ctx.or_ms_ = s => Date.parse(String(s).replace(' ', 'T') + ':00+09:00'); ctx.Utilities = { formatDate: d => new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 10) }; ctx.CASEPROC_AI_KRW_ = 1400;
  const warn = []; ctx.awNoticeAdd_ = (k, t) => warn.push(t); cache = {}; SV = {};
  let L = [{ id: 'c1', 세목: 'transfer', 업무유형: '신고', 상태: '진행', 의뢰일: '2026-12-29', 법정일: '2027-01-08' }, { id: 'c2', 세목: 'transfer', 업무유형: '신고', 상태: '완료', 의뢰일: '2026-11-01', 법정일: '2026-12-31' }, { id: 'c3', 세목: 'gift', 업무유형: '신고', 상태: '진행', 의뢰일: '2026-10-01', 법정일: '' },
    { id: 'c4', 세목: '', 업무유형: '신고', 상태: '진행' }, { id: 'c5', 세목: 'transfer', 업무유형: '신고', 상태: '취소', 의뢰일: '2026-12-29' }, { id: 'v', 세목: 'transfer', 업무유형: '신고', 상태: '진행', 가상: 1 }];
  ctx.work_getCases = () => ({ cases: L }); ctx.awVirtual_ = c => !!c.가상;
  const E = o => { const x = Object.assign({ kind: 'chat', q: '말씀', status: 'done', reply: '했습니다.', usage: { usd: 0.5 }, base: { context: { linkedCase: { id: 'c1', name: '가상고객_양도' } } } }, o); ctx.cs_log_(x); return x; };
  const j1 = E({ did: { save: 1 }, csr: { n: 2, file: '검토서.md' } }); ctx.cs_log_(j1); E({}); E({ kind: 'follow', alert: { k: '여쭘' } }); E({ did: { work: 1 }, csr: { err: '529', file: '' } }); E({ kind: 'order' }); E({ base: { context: {} } }); E({ status: 'stopped' });
  at = '2026-12-20 10:00'; E({ status: 'error', error: '시간 넘김' }); at = '2026-12-31 09:00'; E({ status: 'error', error: '529' });
  ok(tabs.사건담당.g.length === 1 + 7, '일지 줄 수 ' + tabs.사건담당.g.length);
  const w = ctx.cs_week_('2026-12-28', '2027-01-03'), y = w.by.양도팀;
  ok([y.cases, y.isNew, y.closed, y.due, y.moved, y.direct, y.ask, y.follow].join() === '1,1,1,1,1,3,2,1', '양도팀 통계 ' + JSON.stringify(y));
  ok([y.docs, y.rev, y.hits, y.noRev, y.wait, y.stuck].join() === '1,1,2,1,1,1' && y.items.length === 4 && y.items[0].won === 700, '심사·여쭘·멈춤 ' + JSON.stringify(y));
  ok(w.by.상속증여팀.cases === 1 && w.none === 1 && w.all.cases === 2 && !w.err, '담당 없는 사건·합계');
  const txt = ctx.cs_weekText_({ cs: { all: w.all, none: w.none, err: '' } }, [{ name: '양도팀', cs: y }]).join('\n'); ok(/양도팀: 맡은 사건 1\(새로 1\) · 움직인 사건 1 · 직접 지시 3/.test(txt) && !/가상고객|말씀/.test(txt), '요약에 이름이 나감 ' + txt);
  ctx.cs_set_('c3', '양도팀'); ok(ctx.cs_week_('2026-12-28', '2027-01-03').by.양도팀.cases === 2 && !ctx.cs_week_('2026-12-28', '2027-01-03').by.상속증여팀, '바꾸신 담당이 통계에 없음');
  const RN = Date.now; Date.now = () => Date.parse('2027-01-04T10:00:00+09:00'); vm.runInContext('Date.now = () => ' + Date.now(), ctx);
  let s = ctx.cs_stale_(); ok(s.length === 1 && s[0].note === '529', '사흘 멈춘 일 ' + s.length); ctx.cs_staleMark_(s, '지시-9'); ok(!ctx.cs_stale_().length, '같은 일을 두 번 올림');
  at = '2027-01-01 09:00'; E({ status: 'error' }); at = '2027-01-01 10:00'; E({}); ok(!ctx.cs_stale_().length, '그 뒤 풀린 일을 올림'); Date.now = RN;
  ctx.work_getCases = () => ({ error: '막힘' }); ok(/작업관리를 읽지 못함/.test(ctx.cs_week_('2026-12-28', '2027-01-03').err), '못 읽은 것을 0건으로 보임');
  broken = true; E({}); ok(warn.length === 1 && /일지를 읽지 못함/.test(ctx.cs_week_('2026-12-28', '2027-01-03').err), '못 적은 것을 숨김'); broken = false;
  vm.runInContext(src('NexOrderGuard.js'), ctx); const lc = { linkedCase: { id: 'c1' } }, g = b => ctx.or_guard_('delete_work_case', {}, b); cache = {}; SV = {};
  ok(/알림: \[여쭘\]/.test(g({ solo: true, context: lc })) && !g({ context: lc }) && !g({ solo: false, context: lc }) && /work_order/.test(g({ order: { id: 'a' } })), '혼자 이어 하는 자리만 막기');
  ctx.or_actOn_({ solo: true, context: lc }); ok(ctx.or_actor_().team === '양도팀' && /대표만 닫습니다/.test(ctx.or_actNoDecide_('done', true)) && !ctx.or_actNoDecide_('done', false), '대표께 여쭌 질문'); ctx.or_actOff_();
  ok(ctx.nxJob_body_({ kind: 'follow', base: {}, messages: [] }).solo === true && ctx.nxJob_body_({ kind: 'chat', base: { solo: true }, messages: [] }).solo === false, '이어 하기에만 표시');
}
console.log((bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + good); process.exit(bad ? 1 : 0);
