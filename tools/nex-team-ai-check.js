#!/usr/bin/env node
// [2026-12-30 나-1] 팀마다 AI와 도구 — node tools/nex-team-ai-check.js (--table 이면 팀별 표도). 진짜 서버 함수로 업무지시 일감을 꾸려 본다. AI는 부르지 않는다(0원)
//  ① 세 표시 → 모델 ② 세액·금액을 다루는 팀은 클AP저를 막음 ③ 팀 도구가 실림 ④ 일하는 도중 모델·도구가 그대로 ⑤ 끄면 예전대로
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = path.join(__dirname, '..', 'gs-backend');
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : any, apply: () => any, construct: () => any });
const cache = {}, props = { ANTHROPIC_API_KEY: 'k' };
const ctx = { console: { log() {}, error() {} }, HtmlService: { createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }) } };
['LockService', 'DriveApp', 'SpreadsheetApp', 'UrlFetchApp', 'Utilities', 'ScriptApp', 'Session', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp'].forEach(k => { ctx[k] = any; });
ctx.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) };
ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) };
vm.createContext(ctx);
fs.readdirSync(GS).filter(f => f.endsWith('.js')).forEach(f => vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }));
require('./org-seat-fix.js').put(ctx); const ev = s => vm.runInContext(s, ctx);
const bad = []; let pass = 0;
const ok = (c, what) => { if (c) pass++; else bad.push(what); };

const cases = { y: { id: 'y', 사건명: '가상양도', 세목: 'transfer', 업무유형: '신고' }, s: { id: 's', 사건명: '가상상속', 세목: 'inheritance', 업무유형: '신고' } }, jobs = {};
Object.assign(ctx, { job_findCase_: id => cases[id] || null, withLock_: (ms, fn) => fn(), nxJob_file_: () => null, nxJob_save_: j => { jobs[j.id] = JSON.parse(JSON.stringify(j)); }, nxJob_openSet_() {}, caseProcAiMask_: s => s,
  buildContextSystemPrompt: () => ({ static: '지시', dynamic: '화면' }), getMasterProfileText_: () => '' });
const S = ev('DEFAULT_MODEL'), O = ev('HIGH_MODEL'), H = ev('CASEPROC_AI_LIGHT_MODEL_'), T = ev('OR_TEAM_TOOLS_'), LATER = ev('NX_TOOL_LATER_'), C = ev('MODEL_CONFIG');
let n = 0;
const order = (team, ai, text, caseId) => { const id = 'or1_' + (++n), err = ev('or_runNex_')({ id: '지시-0001', job: id, team, text, out: '답 — 근거', due: '2026-12-31', pri: '보통', help: '', result: '', why: '', caseId: caseId || '' }, '매뉴얼', ai); if (err) throw new Error(err); return jobs[id]; };
const send = (job, more) => { const r = ev('nxChatRound_')(Object.assign(ev('nxJob_body_')(job), { __remotePrep: true }, more)); if (!r.remotePayload) throw new Error('요청을 못 꾸림: ' + JSON.stringify(r).slice(0, 300)); return r.remotePayload; };
const on = p => p.tools.filter(t => !t.defer_loading), names = p => on(p).map(t => t.name), size = p => on(p).reduce((s, t) => s + JSON.stringify(t).length, 0);
const w = s => s.split(' ').filter(Boolean);

// ① 표시 → 모델 (일감에 적히고, 실제 요청에 실린다)
ok(C[H] && /haiku-5-5/.test(H) && /sonnet-5-6/.test(S) && /opus-5-6/.test(O), '세 모델: ' + [H, S, O]);
[['클AP저', H], ['클AP', S], ['클AP고', O], ['클AP 고', O], ['', S], ['클AP중', S], ['클AP저+클AP고', S], ['젬웤', S]].forEach(([m, want]) => ok(send(order('고객팀', m, '답 초안 써라')).model === want, '고객팀 [' + m + '] → ' + want + '이 아님'));
ok(!('model' in order('고객팀', '', 'x').base) || order('고객팀', '', 'x').base.model === undefined, '표시가 없는데 모델을 적음');
ok(['클내저', '클내중', '클내고', '클AP중', '클AP'].map(m => ev('or_markOf_')(m)).join() === 'low,mid,high,mid,mid', '클내 표시를 못 읽음'); ok(['젬내무', '젬외고', '젬AP', '젬앱', '젬웤', '클내고'].map(m => ev('or_viaOf_')(m)).join() === 'free,hand,free,hand,flow,nex', '내·외 표시의 길이 틀림'); ['클AP저', '클AP', '클AP중', '클AP고', ''].forEach(m => ok(ev('or_viaOf_')(m) === 'nex', m + '가 넥스로 가지 않음')); ['클저', '클중', '클고', '클앱저', '클앱중', '클앱고', '클외저', '클외중', '클외고'].forEach(m => ok(ev('or_viaOf_')(m) === 'app', m + '가 앱으로 가지 않음'));
{ // 업무분장표 글에서 그대로 읽히는지
  delete cache.or_teams3; Object.assign(ctx, { toolLoadBusinessManager: () => ({ content: '| 가팀 [GAS+클AP저] | 일 | 답 | x |\n| 나팀 [GAS+클AP고] | 일 | 답 | x |\n| 다팀 [GAS] | 일 | 답 | x |' }), getBusinessManagerFolder_: () => ({ getFiles: () => ({ hasNext: () => false }) }) });
  ok(ev('or_teams_')().map(t => t.name + ':' + ev('or_markOf_')(t.ai)).join() === '가팀:low,나팀:high,다팀:', '업무분장표의 표시를 읽지 못함');
}

// ② 막는 규칙
const NUM = '취득보유팀 양도팀 상속증여팀 비상장주식평가팀 자문팀 조사불복팀 심사팀 세액팀 신고팀 기장팀 급여팀 계약수금팀 서류팀 사실조사팀 금융분석팀 재산평가팀 보고서팀 조정팀';
ok(ev('or_aiFor_')('총괄실장', '클AP저').model === H, '총괄실장이 클AP저를 못 받음'); // [2026-12-31] 접수와 전달만
w(NUM).concat('새로만든팀').forEach(t => { const a = ev('or_aiFor_')(t, '클AP저'); ok(a.model === S && /클내중으로 함/.test(a.note) && send(order(t, '클AP저', '보라')).model === S, t + '이 클AP저로 내려감'); ok(ev('or_aiFor_')(t, '클AP고').model === O && !ev('or_aiFor_')(t, '클AP').note, t + ' 클AP·클AP고'); });
const NM = require('./org-seat-fix.js').ids;
Object.keys(T).filter(t => T[t].low).forEach(t => ok(!T[t].own && !/calculate_|biz_|bank_|yangdo|tax_relief/.test(T[t].t), t + ': 클AP저를 받는 팀의 도구에 계산기·통장이 있음'));

ok(['review', 'appeal', 'advice'].every(t => names(send(order(NM[t], '클AP', '검토하라', 'y'))).includes('gemini_ask')), '업무지시를 맡은 팀에 제미나이 묻기가 없음');
// ③ 팀 도구 — 표의 이름이 진짜이고, 실리고, 늘 싣는 도구가 빠지지 않는다
const ALWAYS = 'work_order case_ledger case_files file_read case_status doc_facts calc_scenario case_link read_drive_file save_file_to_folder edit_drive_file law_lookup search_tax_precedent lookup_nts_ruling job_lookup screen_action load_business_manager tool_search_tool_bm25 web_search', table = [];
const all = new Set(send(order('고객팀', '', 'x')).tools.map(t => t.name));
Object.keys(T).forEach(t => ['', 'y'].forEach(cid => {
  const p = send(order(NM[t], '클AP', '맡은 일을 하라', cid)), h = names(p), miss = w(ALWAYS + ' ' + T[t].t).filter(x => !h.includes(x)), k = size(p);
  ok(!miss.length, t + (cid ? '(사건)' : '') + ': 빠진 도구 ' + miss.join(', '));
  ok(new Set(p.tools.map(x => x.name)).size === p.tools.length && p.tools.filter(x => x.name !== 'judge_slip').length === all.size && p.tools.some(x => x.name === 'judge_slip') === !!(T[t].own || /^(coord|review|stock|value|book|bank)$/.test(t)), t + ': 같은 도구가 둘이거나 이름조차 없어진 도구가 있음');
  ok(w(T[t].t).every(x => LATER[x] || /^(calculate|check)_/.test(x)), t + ': 늘 싣는 도구를 표에 적음');
  ok(p.tools.filter(x => x.defer_loading && LATER[x.name]).every(x => JSON.stringify(p.system).includes(x.name + '(')), t + ': 이름만 둔 도구가 지시문에 없음');
  ok((JSON.stringify(p).match(/"cache_control"/g) || []).length <= 4, t + ': 받아 둘 경계가 넷을 넘음');
  if (T[t].low) ok(k < 72000, t + ': 클AP저를 받는 팀인데 도구 설명 ' + k + '자'); // 72,000자 × 0.88 + 1만 6천 = 약 8만 토큰(어림)
  table.push([t + (cid ? ' +양도 사건' : ''), h.length, k, h.filter(x => LATER[x] || /^(calculate|check)_/.test(x))]);
}));
const has = (team, text, cid, yes, no) => { const h = names(send(order(team, '클AP', text, cid))), a = w(yes).filter(x => !h.includes(x)), b = w(no).filter(x => h.includes(x)); ok(!a.length && !b.length, team + ' 「' + text + '」 빠짐 ' + a + ' / 필요 없음 ' + b); };
has('양도팀', '비과세 되는지 보라', 'y', 'calculate_transfer_tax judge_tax_relief lookup_official_price', 'wehago bank_merge list_clients yangdo_korea');
has('양도팀', '신고서까지 준비하라', 'y', 'calculate_transfer_tax yangdo_korea hometax office_form', 'wehago');
has('양도팀', '중과 요건을 정리하라', '', 'calculate_transfer_tax judge_tax_relief', 'calculate_inheritance_tax wehago');
has('법령지침팀', '일시적 2주택 예규를 찾아라', '', 'search_tax_precedent lookup_nts_ruling find_judgment office_form', 'calculate_transfer_tax wehago yangdo_korea judge_tax_relief');
has('법령지침팀', '일시적 2주택 예규를 찾아라', 'y', 'search_tax_precedent', 'calculate_transfer_tax wehago yangdo_korea');
has('고객팀', '진행 상황 알리는 글 초안을 써라', 'y', 'list_clients list_consult_logs lookup_calendar_events', 'calculate_transfer_tax wehago judge_tax_relief');
has('고객팀', '메일로 온 문의에 답 초안', '', 'search_emails', '');
has('상속증여팀', '증여세 공제를 보라', '', 'calculate_gift_tax', 'calculate_inheritance_tax'); has('상속증여팀', '공제를 보라', 's', 'calculate_inheritance_tax bank_merge', 'calculate_gift_tax');
has('세액팀', '가산세를 셈하라', 's', 'calculate_inheritance_tax calculate_filing_penalty_reduction', '');
{ const h = names(send(order('새로만든팀', '클AP', '보라', 'y'))); ok(h.includes('calculate_transfer_tax') && !h.includes('wehago'), '표에 없는 팀은 사건으로 정해야 함'); ok(names(send(order('새로만든팀', '클AP', '보라'))).includes('wehago'), '표에 없는 팀·사건 없음은 모두 실어야 함'); }
{ // 늘 싣는 앞부분은 어느 팀이나, 사건이 있든 없든 같다(받아 둔 몫을 나눠 씀)
  const head = (t, c) => { const p = on(send(order(t, '클AP', '보라', c))); return JSON.stringify(p.slice(0, p.findIndex(x => x.cache_control) + 1)); };
  ok(head('고객팀', '') === head('양도팀', 'y') && head('법령지침팀', '') === head('급여팀', 's'), '팀마다 앞부분이 달라 받아 둔 몫을 나눠 쓰지 못함');
}

// ④ 일하는 도중 그대로 — 사건을 잇고, 표시·도구 표가 바뀌어도
const strip = p => JSON.stringify([p.model, p.tools, p.system], (k, v) => k === 'cache_control' ? undefined : v);
const step = (job, name, act) => { ev('nxJob_applyRes_')(job, { done: false, clientActions: act ? [act] : [], assistantContent: [{ type: 'tool_use', id: 't' + job.round, name, input: {} }], toolResults: [{ type: 'tool_result', tool_use_id: 't' + job.round, content: '위하고 홈택스 상속 결과' }] }); return JSON.parse(JSON.stringify(job)); };
[['고객팀', '클AP저', H], ['양도팀', '클AP', S], ['법령지침팀', '클AP고', O]].forEach(([t, m, want]) => {
  let j = order(t, m, '보라'); const a = strip(send(j)); let b;
  j = step(JSON.parse(JSON.stringify(j)), 'case_link', { type: 'case_link', case: { id: 's', 사건명: '가상상속' } }); b = send(j);
  ok(strip(b) === a && b.model === want, t + ': 사건을 이은 뒤 모델이나 도구가 바뀜');
  for (let i = 0; i < 4; i++) j = step(j, 'case_files'); ok(strip(send(j)) === a, t + ': 여섯째 단계에 모델이나 도구가 바뀜');
});
{ // 사건을 잇기 전에 사건 도구를 부르면 까닭을 돌려준다
  const j = order('고객팀', '클AP', '보라'), run = nm => { const r = ev('nxChatRound_')(Object.assign(ev('nxJob_body_')(j), { __remoteResult: { status: 200, json: { content: [{ type: 'tool_use', id: 'a', name: nm, input: {} }], stop_reason: 'tool_use', usage: {} } } })); return JSON.stringify(r.toolResults || r); };
  ok(/case_link/.test(run('case_files')), '사건 없이 사건 도구를 불렀을 때 안내가 없음: ' + run('case_files').slice(0, 200));
  ok(/대표만 합니다/.test(run('delete_work_case')), '대표만 하는 일이 막히지 않음');
}

// ⑤ 끄기
props.NX_TOOL_PICK = '끄기'; { const h = names(send(order('고객팀', '클AP고', '보라'))); ok(h.includes('wehago') && h.includes('biz_vat_calc') && !h.includes('case_files'), '끄기를 했는데 예전처럼 모두 싣지 않음'); } delete props.NX_TOOL_PICK;

if (require.main === module) {
  if (process.argv.includes('--table')) table.forEach(r => console.log(r[0] + ' · 도구 ' + r[1] + '개 · ' + r[2] + '자 · 약 ' + (Math.round((r[2] * 0.88 + 16000) / 1000) / 10).toFixed(1) + '만 토큰 · ' + r[3].join(' ')));
  bad.forEach(x => console.log('✗ ' + x)); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0);
}
module.exports = { bad, pass, table };
