#!/usr/bin/env node
// [2026-12-30 가-4] 사건 일에 싣는 도구 점검 — node tools/nex-tool-load-check.js (--table 이면 사건별 표도)
//  진짜 서버 함수(callClaude·nxJob_body_)로 요청을 꾸려 본다. AI는 부르지 않는다.
//  ① 사건마다 써야 할 도구가 빠지지 않나 ② 한 일감 안에서 도구 목록이 바뀌지 않나 ③ 짐이 다시 늘지 않나 ④ 끄면 예전 그대로인가
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = path.join(__dirname, '..', 'gs-backend');
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : any, apply: () => any, construct: () => any });
const cache = {}, props = {};
const ctx = { console: { log() {} }, HtmlService: { createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }) } };
['LockService', 'DriveApp', 'SpreadsheetApp', 'UrlFetchApp', 'Utilities', 'ScriptApp', 'Session', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp'].forEach(k => { ctx[k] = any; });
ctx.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) };
ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) };
vm.createContext(ctx);
fs.readdirSync(GS).filter(f => f.endsWith('.js')).forEach(f => vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }));
require('./org-seat-fix.js').put(ctx); const ev = s => vm.runInContext(s, ctx);
const bad = []; let pass = 0;
const ok = (c, what) => { if (c) pass++; else bad.push(what); };

const cases = {}; ctx.job_findCase_ = id => cases[id] || null;
const M = ev('MODEL_CONFIG'), MID = ev('DEFAULT_MODEL'), eff = Object.assign({ key: 'medium' }, ev('EFFORT_MAP').medium);
const newJob = (cid, q, base) => ({ id: 'j', kind: 'chat', status: 'run', round: 0, maxRounds: 40, toolN: 0, base: Object.assign({ context: Object.assign({ aiPanel: 'tab' }, cid ? { linkedCase: { id: cid, name: '가상' } } : {}) }, base || {}), messages: [].concat(q).map((t, i) => ({ role: i % 2 ? 'assistant' : 'user', content: t })) });
const send = (job, more) => {
  const b = Object.assign(ev('nxJob_body_')(job), { __remotePrep: true }, more || {});
  const r = ev('callClaude')(b, MID, M[MID], eff, 8000, { static: '지시', dynamic: '화면' }, 'k');
  if (!r.remotePayload) throw new Error('요청을 못 꾸림: ' + JSON.stringify(r).slice(0, 200));
  return r.remotePayload;
};
const on = p => p.tools.filter(t => !t.defer_loading), names = p => on(p).map(t => t.name), len = l => l.reduce((s, t) => s + JSON.stringify(t).length, 0);
const LATER = ev('NX_TOOL_LATER_');

{ // 배포 직후 이음매 점검의 「금융분석 의뢰」 줄이 여기서도 통과하나 [2027-01-02 — 점검 줄이 도구 표를 잘못 짚어 배포 뒤에야 걸렸다]
  const cs = fs.readFileSync(path.join(GS, 'CommSeams.js'), 'utf8').split('\n').find(l => l.includes("길: '사건 담당자 → 금융분석 의뢰"));
  const r = ev('(' + cs.trim().replace(/,$/, '') + ').fn()'); ok(r === '', '금융분석 의뢰 이음매: ' + r);
}
// ── ① 가상 사건마다 꼭 있어야 할 도구 · 이름만 둬야 할 도구
const ALWAYS = 'case_ledger case_files file_read ledger_read case_status case_view case_read doc_facts calc_fill calc_scenario case_link read_drive_file list_drive_folder search_drive_text save_file_to_folder edit_drive_file export_to_google_doc report_parts lookup_statute_article law_lookup search_tax_precedent find_tax_cases lookup_nts_ruling find_judgment job_lookup job_propose_action screen_action filing_chain report_capability_gap browse_tax_calculators load_business_manager close_question update_work_case_status tool_search_tool_bm25 web_search'.split(' ');
const LAND = 'judge_tax_relief lookup_official_price lookup_real_estate_price lookup_building_register lookup_land_info lookup_adjusted_area', FILE = 'yangdo_korea hometax wetax office_form', BANK = 'bank_merge bank_note', /* [2027-01-02] 통장을 보는 사건 — 읽기와 의뢰만, 답 적기는 맡은 팀 */ ASK = 'bank_merge work_order', BIZ = 'biz_vat_calc biz_inc_calc biz_corp_calc biz_adj_calc biz_wht_calc biz_ye_calc biz_ins_calc biz_pay_collect wehago';
const rows = [
  // 이름, 세목, 업무유형, 말씀, 있어야, 없어야, 글자 한도
  ['양도 신고', 'transfer', '신고', '이 사건 처리하자', 'calculate_transfer_tax ' + LAND + ' ' + FILE, BIZ + ' ' + BANK, 105000],
  ['양도 신고(물음)', '양도', '신고', '취득가액 근거가 뭐냐', 'calculate_transfer_tax ' + LAND, BIZ + ' ' + BANK + ' yangdo_korea', 95000],
  ['상속 신고', 'inheritance', '신고', '이 사건 처리하자', 'calculate_inheritance_tax ' + LAND + ' ' + FILE + ' ' + ASK, BIZ + ' bank_note', 110000],
  ['증여 신고', 'gift', '신고', '이 사건 처리하자', 'calculate_gift_tax ' + LAND + ' ' + FILE, BIZ + ' ' + BANK, 90000],
  ['기장 종소', 'income', '신고', '이 사건 처리하자', BIZ + ' hometax wetax office_form', 'yangdo_korea calculate_transfer_tax ' + BANK, 82000],
  ['기장 사업', '사업', '', '이번 달 급여 봐라', BIZ + ' hometax', 'yangdo_korea ' + BANK, 82000],
  ['양도 자문', 'transfer', '자문', '이 사건 검토하자', 'calculate_transfer_tax calculate_tax_plan_compare ' + LAND, BIZ + ' yangdo_korea gemini_ask', 98000],
  ['양도 세무조사', 'transfer', '세무조사', '이 사건 검토하자', 'calculate_transfer_tax poa_form office_form ' + LAND + ' ' + ASK, BIZ + ' yangdo_korea bank_note', 104000],
  ['불복', '불복', '이의신청', '이 사건 검토하자', 'poa_form office_form ' + LAND + ' ' + ASK, BIZ + ' yangdo_korea gemini_ask bank_note', 78000],
  ['종부', '종부', '신고', '이 사건 처리하자', 'biz_jong_calc hometax office_form ' + LAND, 'wehago biz_vat_calc yangdo_korea ' + BANK, 75000],
  // 말씀으로 꺼내기 — 실제 쓰임(12월)에서 나온 것
  ['양도 + 위하고', 'transfer', '자문', '위하고에서 전표 찾아 봐라', 'wehago', '', 0],
  ['양도 + 부가세', 'transfer', '신고', '오피스텔 건물분 부가가치세를 검토하라', 'biz_vat_calc hometax', '', 0],
  ['양도 + 통장', 'transfer', '신고', '통장에서 잔금 받은 날을 찾아라', BANK + ' work_order', '', 0],
  ['증여 + 양코', 'gift', '상담', '양코 입력해라', 'yangdo_korea', '', 0],
  ['상속 + 메일', 'inheritance', '신고', '메일에서 받은 서류 찾아라', 'search_emails', '', 0]
];
const table = [];
rows.forEach(r => {
  const [nm, tax, up, q, must, mustNot, max] = r; cases.c = { id: 'c', 세목: tax, 업무유형: up };
  const p = send(newJob('c', q)), h = names(p), w = s => s.split(' ').filter(Boolean);
  const miss = ALWAYS.concat(w(must)).filter(n => !h.includes(n)), extra = w(mustNot).filter(n => h.includes(n)), n = len(on(p));
  ok(!miss.length, nm + ': 빠진 도구 ' + miss.join(', ')); ok(!extra.length, nm + ': 필요 없는데 실은 도구 ' + extra.join(', '));
  ok(!max || n <= max, nm + ': 도구 설명 ' + n + '자 — 한도 ' + max + '자를 넘음');
  const hid = p.tools.filter(t => t.defer_loading), txt = JSON.stringify(p.system);
  ok(hid.every(t => !t.cache_control) && new Set(p.tools.map(t => t.name)).size === p.tools.length, nm + ': 이름만 둔 도구에 받아 둘 표시가 있거나 같은 도구가 둘');
  ok(hid.filter(t => LATER[t.name]).every(t => txt.includes(t.name + '(')), nm + ': 이름만 둔 도구가 지시문 목록에 없음 — 넥스가 있는 줄 모름');
  ok((JSON.stringify(p).match(/"cache_control"/g) || []).length <= 4, nm + ': 받아 둘 경계가 넷을 넘음(거절됨)');
  if (max) table.push([nm, q, h.length, n, h]);
});

// 표의 이름이 진짜 도구인가 · 지키는 도구가 표에 들어가지 않았나
{
  cases.c = { id: 'c', 세목: 'transfer', 업무유형: '신고' }; props.NX_TOOL_PICK = '끄기';
  const full = send(newJob('c', '이 사건 처리하자')); delete props.NX_TOOL_PICK;
  const fn = names(full), gone = Object.keys(LATER).filter(n => n !== 'gemini_ask' && !fn.includes(n)); // 제미나이는 업무지시 팀에만(2027-01-01 「끊어라」)
  ok(!full.tools.concat(send(newJob('c', '제미나이에게 반박을 물어봐라')).tools, send(newJob('', '제미나이에게 물어봐라')).tools).some(t => t.name === 'gemini_ask'), '넥스창에 제미나이 묻기가 남아 있음');
  ok(!gone.length, '표에 있으나 없는 도구: ' + gone.join(', ')); ok(!ALWAYS.some(n => LATER[n]), '늘 실을 도구가 표에 들어감');
  ok(fn.length > 110 && !JSON.stringify(full.system).includes('이름만 둔 도구'), '끄기를 했는데 예전처럼 모두 싣지 않음: ' + fn.length + '개');
  const now = send(newJob('c', '이 사건 처리하자')), all = new Set(now.tools.map(t => t.name)), lost = full.tools.filter(t => !all.has(t.name));
  ok(!lost.length, '이름조차 없어진 도구: ' + lost.map(t => t.name).join(', '));
  cache.nx_toolsearch_off = 'x'; const off = send(newJob('c', '이 사건 처리하자')); delete cache.nx_toolsearch_off;
  ok(names(off).includes('wehago') && !off.tools.some(t => t.defer_loading || /^tool_search/.test(t.name)), '도구 찾기가 거절됐을 때 모두 싣지 않음');
}

// ── ② 한 일감 안에서 앞 짐(도구·지시문)이 그대로인가 — 계산기 분야를 열고, 세목이 바뀌고, 업무지시로 시작해도
const strip = p => JSON.stringify([p.tools, p.system], (k, v) => k === 'cache_control' ? undefined : v);
const step = (job, name, input, act) => { ev('nxJob_applyRes_')(job, { done: false, clientActions: act ? [act] : [], assistantContent: [{ type: 'tool_use', id: 't' + job.round, name, input: input || {} }], toolResults: [{ type: 'tool_result', tool_use_id: 't' + job.round, content: '위하고 홈택스 통장 결과' }] }); const j = JSON.parse(JSON.stringify(job)); Object.keys(job).forEach(k => delete job[k]); Object.assign(job, j); };
{
  cases.c = { id: 'c', 세목: 'transfer', 업무유형: '신고' };
  const job = newJob('c', '취득가액 근거가 뭐냐'), first = strip(send(job));
  step(job, 'browse_tax_calculators', { category: 'gift_basic' }); ok(strip(send(job)) === first, '계산기 분야를 열자 앞 짐이 바뀜');
  cases.c = { id: 'c', 세목: 'gift', 업무유형: '자문' }; step(job, 'case_ledger'); ok(strip(send(job)) === first, '도중에 세목이 바뀌자 앞 짐이 바뀜');
  // 다른 사건으로 바꾸면 더하기만
  const had = names(send(job)); cases.d = { id: 'd', 세목: 'inheritance', 업무유형: '신고' };
  step(job, 'case_link', {}, { type: 'case_link', case: { id: 'd', 사건명: '가상2' } });
  const h2 = names(send(job)); ok(had.every(n => h2.includes(n)) && h2.includes('calculate_inheritance_tax') && h2.includes('bank_merge'), '사건을 바꾼 뒤 도구가 빠지거나 안 더해짐');
  const s2 = strip(send(job)); step(job, 'case_files'); ok(strip(send(job)) === s2, '사건을 바꾼 다음 단계에 앞 짐이 또 바뀜');
}
{ // 사건 없이 시작 → 모두 싣고, 이은 뒤에도 그대로
  cases.c = { id: 'c', 세목: 'transfer', 업무유형: '신고' };
  const job = newJob('', '안녕'), h = names(send(job)); ok(h.includes('wehago') && h.includes('lookup_calendar_events'), '사건 없는 일의 도구가 줄어듦');
  step(job, 'case_link', {}, { type: 'case_link', case: { id: 'c', 사건명: '가상' } });
  const h2 = names(send(job)); ok(h.every(n => h2.includes(n)) && h2.includes('case_ledger') && h2.includes('calculate_transfer_tax'), '사건을 이은 뒤 도구가 빠짐');
}
{ // 다음 물음 — 지난 말씀에 꺼낸 도구는 그대로
  cases.c = { id: 'c', 세목: 'transfer', 업무유형: '신고' };
  const a = strip(send(newJob('c', ['위하고에서 매출 봐라', '봤습니다', '고맙다']))), b = strip(send(newJob('c', '위하고에서 매출 봐라'))); ok(a === b, '다음 물음에서 도구 목록이 달라짐');
}
{ // 업무지시 — 보고 도구가 있고, 매뉴얼 글이 도구를 불러내지 않음
  cases.c = { id: 'c', 세목: 'transfer', 업무유형: '신고' };
  const h = names(send(newJob('c', '[업무지시] 매뉴얼: 위하고 기장 급여 메일', { order: { id: 'W-1', team: '양도팀', text: '비과세 되는지 보라' } })));
  ok(h.includes('work_order'), '업무지시 일감에 보고 도구가 없음'); ok(!h.includes('wehago'), '매뉴얼 글 때문에 위하고가 실림');
}
{ // 사건을 못 찾으면 모두 싣는다
  delete cases.x; ok(names(send(newJob('x', '이 사건 처리하자'))).includes('wehago'), '사건을 못 찾았는데 도구를 줄임');
  // 늘 싣는 앞부분은 어느 사건이나 같다(받아 둔 몫을 나눠 씀)
  const head = t => { cases.c = { id: 'c', 세목: t, 업무유형: '신고' }; const p = on(send(newJob('c', '이 사건 처리하자'))); return JSON.stringify(p.slice(0, p.findIndex(x => x.cache_control) + 1)); };
  ok(head('transfer') === head('inheritance') && head('gift') === head('vat'), '사건마다 앞부분이 달라 받아 둔 몫을 나눠 쓰지 못함');
}

if (require.main === module) {
  if (process.argv.includes('--table')) table.forEach(r => console.log(r[0] + ' 「' + r[1] + '」 도구 ' + r[2] + '개 · ' + r[3] + '자 · 꺼낸 것: ' + r[4].filter(n => LATER[n] || /^calculate_(transfer|gift|inheritance)_tax$/.test(n)).join(' ')));
  bad.forEach(x => console.log('✗ ' + x)); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0);
}
module.exports = { bad, pass, table };
