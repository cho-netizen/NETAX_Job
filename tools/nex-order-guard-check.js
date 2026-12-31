// 업무지시 일감에서 대표만 하는 일 막기(NexOrderGuard.js) 점검 — node tools/nex-order-guard-check.js
// 서버 코드를 모두 올려 넥스 도구·선택지·화면 입구를 실제로 뽑고, 가드 표와 하나하나 맞댄다.
// 가르지 않은 새 도구·새 do/action·새 화면 쓰기 입구가 있으면 실패한다. 바깥은 부르지 않는다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = path.join(__dirname, '..', 'gs-backend');

const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : any, apply: () => any, construct: () => any });
const ctx = { console, HtmlService: { createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }) } };
['PropertiesService', 'CacheService', 'LockService', 'DriveApp', 'SpreadsheetApp', 'UrlFetchApp', 'Utilities', 'ScriptApp', 'Session', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp'].forEach(k => { ctx[k] = any; });
vm.createContext(ctx);
const run = s => vm.runInContext(s, ctx);

let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('  ✗ ' + what); } };

const bad = [];
fs.readdirSync(GS).filter(f => f.endsWith('.js')).forEach(f => {
  try { vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }); } catch (e) { bad.push(f + ': ' + e.message); }
});
ok(!bad.length, '서버 코드 올리기 오류: ' + bad.join(' / '));

// ── 넥스 도구 전체
const tools = {};
[run('DRIVE_TOOLS.slice()'), run("getClientActionTools_({aiPanel:true,openFile:{liveContent:'x'},openDiagram:{}})"), run('caseProcAiLiveTools_()')]
  .forEach(l => l.forEach(t => { if (t && t.name && !tools[t.name]) tools[t.name] = t; }));
['web_search', 'web_fetch', 'code_execution', 'advisor', 'tool_search_tool_bm25'].forEach(n => { tools[n] = tools[n] || { name: n }; });
tools.judge_slip = run('jt_tool_()'); // 판단팀 쪽지는 업무지시·사건 자리에만 붙는다
const names = Object.keys(tools);
ok(names.length > 200, '도구를 제대로 못 뽑음: ' + names.length + '개');

const words = s => String(s).split(' ').filter(Boolean);
const T = run('({ deny: OR_GUARD_DENY_, part: OR_GUARD_PART_, keepDo: OR_GUARD_KEEP_DO_, keep: OR_GUARD_KEEP_, wDeny: OR_GUARD_W_DENY_, wKeep: OR_GUARD_W_KEEP_ })');
const choices = t => {
  const p = ((t.input_schema || {}).properties) || {};
  const k = ['do', 'action'].find(x => p[x]);
  return k ? { by: k, list: (p[k].enum || []).slice() } : null;
};

// 표에 안 적힌 것 찾기 — tb를 바꿔 넣어 점검기 스스로도 시험한다
function unsorted(tb, list) {
  const out = [], keep = words(tb.keep);
  list.forEach(n => {
    if (/^calculate_/.test(n) || n === 'screen_action' || tb.deny[n] || keep.includes(n)) {
      const c = choices(tools[n] || {});
      if (keep.includes(n) && c && c.list.length) out.push(n + '(선택지 ' + c.by + '가 생김)');
      return;
    }
    const known = tb.part[n] ? Object.keys(tb.part[n].deny).concat(words(tb.part[n].keep)) : tb.keepDo[n] ? words(tb.keepDo[n]) : null;
    if (!known) { out.push(n); return; }
    const c = choices(tools[n] || {});
    if (!c || !c.list.length) { out.push(n + '(선택지를 못 뽑음)'); return; }
    if (tb.part[n] && tb.part[n].by !== c.by) out.push(n + '(동작 칸 이름이 다름: ' + c.by + ')');
    c.list.filter(x => !known.includes(x)).forEach(x => out.push(n + ' ' + x));
  });
  return out;
}
const un = unsorted(T, names);
ok(!un.length, '가르지 않은 도구·선택지: ' + un.join(', ') + ' → NexOrderGuard.js 표에 막음/둠을 적으세요');

// 표에만 있고 이제 없는 것(이름이 바뀌면 막음이 헛돈다)
const gone = [];
Object.keys(T.deny).concat(Object.keys(T.part), Object.keys(T.keepDo), words(T.keep)).forEach(n => { if (!tools[n]) gone.push(n); });
Object.keys(T.part).forEach(n => { const c = tools[n] && choices(tools[n]); if (c) Object.keys(T.part[n].deny).forEach(a => { if (!c.list.includes(a)) gone.push(n + ' ' + a); }); });
ok(!gone.length, '표에 있으나 서버에 없는 이름: ' + gone.join(', '));

// ── 화면 입구(screen_action)
const acts = run('Object.keys(Object.assign({}, nexScreenGen_(), NEX_SCREEN_ACTS_)).map(function (a) { var s = nexScreenSpec_(a); return [a, s && s[0]]; })');
const by = k => acts.filter(a => a[1] === k).map(a => a[0]);
const wUn = by('w').filter(a => !T.wDeny[a] && !words(T.wKeep).includes(a));
ok(by('w').length > 50 && by('c').length > 20, '화면 입구를 제대로 못 뽑음');
ok(!wUn.length, '가르지 않은 화면 쓰기 입구: ' + wUn.join(', ') + ' → OR_GUARD_W_DENY_ 또는 OR_GUARD_W_KEEP_에 적으세요');
const wGone = Object.keys(T.wDeny).filter(a => !by('w').includes(a) && !by('c').includes(a));
ok(!wGone.length, '막음 표에 있으나 없는 화면 입구: ' + wGone.join(', '));

// ── 실제로 막히나·지나가나
const ORDER = { order: { id: 'W-1', job: 'j', team: '법령지침팀', text: '시험' } };
const g = (n, i, b) => ctx.or_guard_(n, i || {}, b === undefined ? ORDER : b);
let blocked = 0;
const must = (n, i) => {
  const r = g(n, i), act = i.action || i.do || '';
  if (r) blocked++;
  ok(r && r.includes(n) && r.includes(act) && r.includes('막힘으로 보고하라'), '막아야 하는데 지나감: ' + n + ' ' + act);
  ok(g(n, i, {}) === null && g(n, i, { order: [ORDER.order] }) === null && g(n, i, { order: { job: 'j' } }) === null && g(n, i, null) === null, '업무지시가 아닌데 막힘: ' + n + ' ' + act);
};
const pass_ = (n, i) => ok(g(n, i) === null, '두어야 하는데 막힘: ' + n + ' ' + JSON.stringify(i));

Object.keys(T.deny).forEach(n => must(n, {}));
Object.keys(T.part).forEach(n => {
  const b = T.part[n].by;
  Object.keys(T.part[n].deny).forEach(a => must(n, { [b]: a }));
  ok(g(n, { [b]: ' ' + Object.keys(T.part[n].deny)[0] + ' ' }), '앞뒤 빈칸을 붙이면 지나감: ' + n);
  words(T.part[n].keep).forEach(a => pass_(n, { [b]: a }));
});
names.filter(n => !T.deny[n] && !T.part[n] && n !== 'screen_action').forEach(n => {
  const c = choices(tools[n]);
  (c && c.list.length ? c.list : ['']).forEach(a => pass_(n, a ? { [c.by]: a } : {}));
});
pass_('case_ledger', { do: 'asset_drop', undo: true });
pass_('case_ledger', { do: 'asset_drop', undo: 'true' });

by('c').forEach(a => must('screen_action', { action: a, payload: {} }));
Object.keys(T.wDeny).forEach(a => must('screen_action', { action: a }));
must('screen_action', { action: 'btn:아무 단추' });
must('screen_action', { action: 'eum_admin', payload: { op: 'send' } });
must('screen_action', { action: 'eum_admin', payload: '{"op":"room"}' });
words(run('OR_GUARD_EUM_READ_')).forEach(op => pass_('screen_action', { action: 'eum_admin', payload: { op } }));
by('r').concat(words(T.wKeep)).forEach(a => pass_('screen_action', { action: a }));
pass_('screen_action', { find: '문자 보내기' });
pass_('screen_action', { action: '?' });

// ── 사건 취소 — 상태를 「취소」로 바꾸는 길만 막고, 다른 사건 고치기는 둔다
const CANCEL = [
  ['update_work_case_status', s => ({ caseId: 'K1', status: s })],
  ['job_propose_action', s => ({ action: 'case_update', params: { id: 'K1', 상태: s } })],
  ['screen_action', s => ({ action: 'work_update_case', payload: { id: 'K1', 상태: s } })],
  ['screen_action', s => ({ action: 'work_create_case', payload: { 고객명: '갑', 상태: s } })]
];
CANCEL.forEach(([n, mk]) => {
  must(n, mk('취소')); must(n, mk(' 취소 '));
  ok(/사건 취소/.test(g(n, mk('취소')) || ''), '취소를 막은 까닭이 안 적힘: ' + n);
  must(n, mk('완료')); ok(/사건 완료/.test(g(n, mk('완료')) || ''), '완료를 막은 까닭이 안 적힘: ' + n); // [2026-12-31 위임전결규정]
  ['진행', '보류', '', null, undefined].forEach(s => pass_(n, mk(s)));
});
pass_('job_propose_action', { action: 'case_update', params: { id: 'K1', 개요: '고객이 취소를 문의함' } });
pass_('screen_action', { action: 'work_update_case', payload: { id: 'K1', 개요: '취소', 법정일: '2027-01-31' } });
pass_('screen_action', { action: 'work_update_subtask', payload: { caseId: 'K1', 상태: '취소' } });
pass_('list_work_cases', { status: '취소' });
// 상태 칸을 받는 넥스 도구가 새로 생기면 알린다(취소가 새는 길이 되는지 사람이 봄)
const stTools = names.filter(n => { const p = ((tools[n].input_schema || {}).properties || {}).status; return p && Array.isArray(p.enum) && p.enum.includes('취소'); }).sort().join();
ok(/^(list_work_cases,)?update_work_case_status$/.test(stTools), '상태 「취소」를 받는 도구가 달라짐: ' + stTools + ' → or_guardCaseStatus_에 적을지 보세요');

// 이음챗 읽기 목록이 도구 쪽(NexScreen.js)과 같은가
const eum = (fs.readFileSync(path.join(GS, 'NexScreen.js'), 'utf8').match(/action === 'eum_admin' && \/\^\(([^)]+)\)\$\//) || [])[1] || '';
ok(eum && eum.split('|').sort().join() === words(run('OR_GUARD_EUM_READ_')).sort().join(), '이음챗 읽기 목록이 NexScreen.js와 다름');

// ── 이어 붙인 자리 — 도구 실행 함수의 첫 일이고, 함수는 하나뿐
const code = fs.readFileSync(path.join(GS, 'Code.js'), 'utf8').replace(/\r/g, '');
const at = code.indexOf('const runToolBlock_ = function (block) {');
const body = code.slice(at + 40, at + 2500).split('\n').filter(l => l.trim() && !/^\s*\/\//.test(l));
ok(at > 0 && code.split('runToolBlock_ = ').length === 2, '도구 실행 자리가 하나가 아님');
ok(/if \(body && body\.order\) \{/.test(body[0]) && /or_guard_\(block\.name, block\.input/.test(body[1]) && /if \(og\) return .*is_error: true/.test(body[2]), 'Code.js 도구 실행 맨 앞에 막는 줄이 없음');

// ── 점검기 스스로 — 표에서 하나 빼거나 새 도구가 생기면 잡나
ok(unsorted(Object.assign({}, T, { keep: T.keep.replace('send_email', '') }), names).includes('send_email'), '자기 시험: 뺀 도구를 못 잡음');
ok(unsorted(Object.assign({}, T, { keepDo: Object.assign({}, T.keepDo, { wetax: 'status' }) }), names).includes('wetax fill'), '자기 시험: 뺀 선택지를 못 잡음');
ok(unsorted(T, names.concat('brand_new_tool')).includes('brand_new_tool'), '자기 시험: 새 도구를 못 잡음');

console.log((fail ? '실패 ' + fail : '통과') + ' — 확인 ' + (pass + fail) + '가지 · 도구 ' + names.length + '개 · 화면 입구 ' + acts.length + '개 · 막음 ' + blocked + '가지');
process.exit(fail ? 1 : 0);
