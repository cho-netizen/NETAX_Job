#!/usr/bin/env node
// 총괄실장 접수 → 팀 → 지시하신 자리 → 답 흉내 시험 — node tools/nex-desk-check.js  (이름은 모두 가짜, AI는 부르지 않는다 — 0원)
//  진짜 서버 파일을 모두 올리고 시트·대화·일감·텔레그램만 가짜로 둔다. 넥스가 할 말은 시험이 대신 넣는다(도구 실행은 진짜 or_tool_).
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), GS = path.join(__dirname, '..', 'gs-backend');
const REAL = Date; let now = REAL.parse('2027-01-06T10:00:00+09:00'); // 수요일
class D extends REAL { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
const fmt = (d, f) => { const s = new REAL(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : f === 'H' ? String(+s.slice(11, 13)) : s.slice(0, 10) + ' ' + s.slice(11, f === 'yyyy-MM-dd HH:mm:ss' ? 19 : 16); };
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : any, apply: () => any, construct: () => any });
const cache = {}, props = { ANTHROPIC_API_KEY: 'k', TG_CHAT_ID: '77', TG_BOT_TOKEN: 't' };
const ctx = { Date: D, console: { log() {}, error: m => errs.push(String(m)) }, HtmlService: { createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }) } }, errs = [];
['LockService', 'DriveApp', 'SpreadsheetApp', 'UrlFetchApp', 'ScriptApp', 'Session', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp'].forEach(k => { ctx[k] = any; });
ctx.Utilities = { formatDate: (d, z, f) => fmt(d, f), sleep() {} };
ctx.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) };
ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) };
vm.createContext(ctx);
fs.readdirSync(GS).filter(f => f.endsWith('.js')).forEach(f => vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }));
require('./org-seat-fix.js').put(ctx); const ev = s => vm.runInContext(s, ctx);
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : (bad++, console.log('✗ ' + n + (x === undefined ? '' : ' — ' + JSON.stringify(x).slice(0, 500)))); };

// ── 가짜 바깥
let grid = [], locked = false; const chain = o => new Proxy(o, { get: (z, k) => (k in z ? z[k] : () => chain(o)) });
const sheet = { getLastRow: () => grid.length, getRange: (r, c, n, w) => chain({ setValues: v => { v.forEach((row, i) => { while (grid.length < r + i) grid.push([]); row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = String(x).replace(/^'/, ''); }); }); return chain({}); }, getDisplayValues: () => grid.slice(r - 1, r - 1 + n).map(x => Array.from({ length: w }, (_, j) => x[c - 1 + j] || '')) }) };
const TABLE = '| 자리 | 맡는 일 | 내놓는 것 | 넘길 곳 |\n|---|---|---|---|\n' + [['총괄실장', '클AP저', '접수와 전달'], ['조정팀', '클AP', '나누기, 풀 방법 정하기'], ['판단팀', '클AP고', '세법 쟁점'], ['양도팀', '클AP', '양도 판정'], ['상속증여팀', '클AP', '상속 판정'], ['법령지침팀', '클AP', '예규 찾기'], ['보고서팀', '클AP', '보고서'], ['혁신실', '클AP', '도구 고치기'], ['고객팀', '클AP저', '답 초안']].map(x => `| ${x[0]} [GAS+${x[1]}] | ${x[2]} | 답 | 없음 |`).join('\n');
let manuals = '총괄실장 조정팀 양도팀 상속증여팀 법령지침팀 보고서팀 혁신실 고객팀'.split(' ');
const convs = {}, jobs = {}, sent = [], tasks = [], cal = [], deles = [], od = []; let cid = 0, mid = 100, stateCell = '', busyCase = '';
const CASES = [{ id: 'k1', 고객명: '가상갑', 사건명: '가상갑_양도', 상태: '진행' }, { id: 'k2', 고객명: '가상을', 사건명: '가상을_상속', 상태: '진행' }, { id: 'k3', 고객명: '가상을', 사건명: '가상을_양도', 상태: '진행' }];
const clone = o => JSON.parse(JSON.stringify(o));
Object.assign(ctx, {
  or_book_: make => (grid.length || make ? (grid.length || grid.push(ev('OR_HEAD_').slice()), { sh: sheet, ss: {}, url: 'u' }) : null),
  or_openCount_: ctx.or_openCount_, toolLoadBusinessManager: n => ({ content: n === '넥스_업무분장표' ? TABLE : '# 매뉴얼' }),
  getBusinessManagerFolder_: () => ({ getFiles: () => { let i = 0; return { hasNext: () => i < manuals.length, next: () => ({ getName: () => '넥스_팀매뉴얼_' + manuals[i++] + '.md' }) }; } }),
  withLock_: (ms, fn) => { if (locked) throw new Error('잠금 안에서 또 잠금'); locked = true; try { return fn(); } finally { locked = false; } }, withLockStrict_: (ms, fn) => { if (locked) throw new Error('잠금 안에서 또 잠금'); locked = true; try { return fn(); } finally { locked = false; } },
  or_deleAdd_: a => { deles.push(a); return true; }, or_teamOff_: undefined,
  glCases_: () => CASES, glCasesNamed_: (cs, s) => cs.filter(c => s.indexOf(c.고객명) >= 0), tg_cases_: () => CASES, job_findCase_: id => CASES.find(c => c.id === id), akReadCase_: id => CASES.find(c => c.id === id),
  cs_teamOf_: id => ({ k1: '양도팀', k2: '상속증여팀', k3: '양도팀' }[id] || ''), nfChatBusy_: id => id === busyCase, cs_stale_: () => [], cs_staleMark_() {}, cs_log_() {}, nxCmpKeepIf_() {}, ai_logPaid_() {},
  nxJob_file_: id => jobs[id] || null, nxJob_load_: id => (jobs[id] ? clone(jobs[id]) : null), nxJob_save_: j => { jobs[j.id] = clone(j); }, nxJob_openSet_() {}, nxJob_openList_: () => Object.keys(jobs),
  ai_convFolder_: () => ({}), ai_convReadIndex_: () => ({ list: Object.values(convs).map(c => ({ id: c.id, caseId: c.caseId || '', updatedAt: c.updatedAt, fileId: 'f' })) }),
  ai_convLoad: ({ id }) => ({ conversation: convs[id] ? clone(convs[id]) : null }), ai_convSave: ({ conversation: c }) => { const id = c.id || 'c' + (++cid); convs[id] = Object.assign(clone(c), { id, updatedAt: fmt(new REAL(now + cid++), 'yyyy-MM-dd HH:mm:ss') }); return { success: true, id }; },
  cpNexChatNote_: (c, text, tag) => { const v = Object.values(convs).filter(x => x.caseId === c.id).sort((a, b) => a.updatedAt < b.updatedAt ? 1 : -1)[0] || (ctx.ai_convSave({ conversation: { caseId: c.id, messages: [] } }), Object.values(convs).find(x => x.caseId === c.id)); v.messages.push({ role: 'assistant', content: '🤖 ' + tag + ' — ' + text, preread: true }); return { ok: true }; },
  tg_api_: (m, p) => { if (m === 'sendMessage') sent.push(Object.assign({ mid: ++mid }, p)); return { ok: true, result: { message_id: mid } }; }, tg_kickSoon_() {}, tg_convNote_() {}, eumTgReply_: () => null, tg_openBtn_: () => ({ text: '열기', url: 'https://x' }),
  tg_cur_: () => null, toolLookupCalendarEvents: (a, b) => ({ 일정: cal.filter(x => x.시작.slice(0, 10) >= a && x.시작.slice(0, 10) <= b) }), toolAddGoogleTask: (title, n, due) => { tasks.push({ title, due }); return { success: true }; }, sfCalAdd_: b => { cal.push({ 시작: b.date + ' ' + b.start, 종료: b.date + ' ' + b.end, 제목: b.title }); return { ok: true }; },
  caseProcAiMask_: s => s, nxGateApply_: undefined, nfPut_: (id, fn) => { const e = {}; fn(e, now); od.push([id, e.od]); }, or_appWrite_() {}
});
const H = ev('CASEPROC_AI_LIGHT_MODEL_'), S = ev('DEFAULT_MODEL'), O = ev('HIGH_MODEL');
const rows = () => (grid.length > 1 ? ctx.or_read_(sheet) : []), row = id => rows().find(o => o.id === id), last = () => rows().slice(-1)[0];
let n = 0;
const win = (text, conv, opt) => { // 넥스 창에서 보내기 — 화면이 하듯 대화에 적고 일감을 만든다
  const c = convs[conv]; if (c) c.messages.push({ role: 'user', content: text });
  const id = 'j' + (++n); const r = ctx.nxJob_create_(Object.assign({ jobId: id, convId: conv, q: text, messages: c ? clone(c.messages) : [{ role: 'user', content: text }], desk: true, model: S, effort: 'high', context: { aiPanel: 'chat', linkedCase: c && c.caseId ? { id: c.caseId } : null } }, opt));
  if (r.error) throw new Error(r.error); const j = jobs[id]; if (j.status === 'done' && c) c.messages.push({ role: 'assistant', content: j.reply }); return j;
};
const tgj = () => Object.values(jobs).filter(x => /^tg/.test(x.id));
const bot = (text, reply) => { now += 1000; const k = sent.length, before = tgj().length; ctx.tg_handleUpdate_({ message: { message_id: ++mid, chat: { id: 77 }, from: { id: 77 }, text, reply_to_message: reply ? { message_id: 1, from: { is_bot: true }, text: reply } : undefined } }); return { out: sent.slice(k).map(x => x.text), job: tgj().length > before ? tgj().slice(-1)[0] : null }; };
const work = id => jobs[row(id).job]; // 그 팀의 일감
const rep = (id, i) => ctx.or_tool_(Object.assign({ do: 'report' }, i, i.result && { result: i.result + ' (여기까지 확인함)' }), Object.assign({ messages: work(id).messages }, work(id).base));
const fin = (id, st) => { const j = clone(work(id)); j.status = st || 'done'; ctx.nxJob_end_(j); return row(id); };
const did = (id, i) => { now += 1000; const r = rep(id, i); if (!r.ok) throw new Error(id + ' ' + r.error); return fin(id); };
const conv = (o) => ctx.ai_convSave({ conversation: Object.assign({ messages: [] }, o) }).id, said = c => convs[c].messages.slice(-1)[0];

// ① 총괄실장 접수 — 사건 없는 말씀은 싼 넥스, 원문 그대로
const A = conv({ title: '일반' });
let j = win('요즘 우리 일이 어디까지 갔는지 묶어서 말해 봐', A);
t('사건 없는 말씀 → 총괄실장(싼 넥스)', j.base.model === H && j.base.desk && j.status === 'run', j.base);
let r = ctx.or_tool_({ do: 'create', team: '고객팀', text: '일을 요약해서 알려 드리기' }, Object.assign({ costMeta: { convId: A } }, j.base));
t('원문 그대로 장부에', r.ok !== false && last().text === '요즘 우리 일이 어디까지 갔는지 묶어서 말해 봐' && last().team === '고객팀', last());
t('지시한 곳이 적힘', last().src === 'conv:' + A); ctx.or_drop_(last().id);
t('세법 물음은 중간 넥스에 바로', win('1세대 1주택 비과세 되나?', A).base.model === S && !win('1세대 1주택 비과세 되나?', A).base.desk);
t('세법 물음에 이어진 짧은 말씀도', win('그럼 2년만 살면?', A).base.model === S);
{ const c2 = conv({}); convs[c2].messages.push({ role: 'user', content: '양도소득세 비과세 되나?' }, { role: 'assistant', content: '됩니다' }); j = win('안녕하세요', c2); t('세법 이야기 뒤의 인사말은 0원', j.status === 'done' && /안녕/.test(j.reply)); t('다른 일은 총괄실장', win('이번 달 들어온 메일 가운데 급한 것 골라 봐', c2).base.model === H); }
t('사건 대화는 담당자(지금과 같음)', win('등기부 확인해', conv({ caseId: 'k1' })).base.model === S);
t('모델을 고정하시면 그 넥스', win('요즘 어디까지 갔나 봐라', A, { desk: 'lock', model: O }).base.model === O);
props.NX_DESK = '끄기'; t('스위치 하나로 끔', win('요즘 어디까지 갔나 봐라', A).base.model === S); delete props.NX_DESK;
manuals = manuals.filter(x => x !== '총괄실장'); Object.keys(cache).forEach(k => delete cache[k]); t('총괄실장 매뉴얼이 없으면 예전대로', win('요즘 어디까지 갔나 봐라', A).base.model === S); manuals.push('총괄실장'); Object.keys(cache).forEach(k => delete cache[k]);
{ const b = win('어려운 것 하나 봐라', A), r1 = ctx.or_tool_({ do: 'up', why: '판단' }, b.base), st = ctx.nxJob_applyRes_(b, { done: false, assistantContent: [], toolResults: [], clientActions: [{ type: 'desk_up' }] }); t('놓친 판단은 넘기면 중간 넥스가 처음부터', r1.up && st === 'continue' && b.base.model === S && !b.base.desk && b.messages.length === b.n0, b.base); t('다른 자리에서는 넘기기 못 함', !ctx.or_tool_({ do: 'up' }, { context: {} }).ok); }
t('접수 지시문에 팀이 실림', /고객팀/.test(ctx.or_deskNote_({})) && /조정팀/.test(ctx.or_deskNote_({})));
{ // 총괄실장 도구 묶음
  const b = win('메일 온 것 봐라', A), p = ctx.nxChatRound_(Object.assign(ctx.nxJob_body_(b), { __remotePrep: true })); const nm = ((p.remotePayload || {}).tools || []).map(x => x.name);
  t('총괄실장 도구는 스물다섯 개 안', nm.length > 8 && nm.length <= 25 && nm.includes('work_order') && nm.includes('search_emails') && !nm.some(x => /^calculate_/.test(x)), p.error || nm); t('접수 요청이 싼 넥스로', p.remotePayload && p.remotePayload.model === H); t('접수 글이 실림', /총괄실장 접수/.test(JSON.stringify(p.remotePayload || {})));
  const c = win('이 사건 비과세 판단해 봐', conv({ caseId: 'k1' })), q = ctx.nxChatRound_(Object.assign(ctx.nxJob_body_(c), { __remotePrep: true })), qn = ((q.remotePayload || {}).tools || []).map(x => x.name); t('사건 담당자는 판단팀 쪽지를 쓸 수 있음', qn.includes('judge_slip') && !nm.includes('judge_slip'), q.error || qn.length);
}

// ② 팀 이름 + 시키는 말 = 0원
const t2 = '법령지침팀이 새 예규를 찾아서 정리해라'; j = win(t2, A); const a1 = last();
t('바로 맡김(0원)', j.status === 'done' && a1.team === '법령지침팀' && a1.text === t2 && a1.src === 'conv:' + A && !j.usage.usd && a1.status === '하는 중', [j.reply, a1]);
t('팀에 대해 묻는 말은 총괄실장이', win('법령지침팀은 무슨 일을 하나?', A).base.desk && win('양도팀 일은 어떻게 되고 있어?', A).base.desk);
t('팀 이름이 든 세법 낱말은 세법 물음이 아님', win('양도팀 일은 어떻게 되고 있어?', A).base.model === H);
j = win('양도팀은 가상갑 건 다시 봐라', A); t('이름 난 사건이면 그 사건에 이어 맡김', last().caseId === 'k1' && last().team === '양도팀', last()); ctx.or_drop_(last().id);
j = win('가상갑 서류 확인해라', A); t('팀 이름이 없으면 사건 담당에게', j.status === 'done' && last().team === '양도팀' && last().caseId === 'k1', [j.reply, last()]); ctx.or_drop_(last().id);
j = win('가상을 서류 확인해라', A); t('같은 고객의 사건이 둘이면 여쭘', j.status === 'done' && /어느 사건/.test(j.reply), j.reply);
j = win('양도팀하고 상속증여팀이 같이 견줘 봐라', A); t('두 팀이면 조정팀', last().team === '조정팀', last()); ctx.or_drop_(last().id);

// ③④ 결과가 지시하신 자리로
did(a1.id, { result: '예규 둘을 찾았습니다.', files: '' });
t('결과가 맡기신 대화로', said(A).order === a1.id && /예규 둘을/.test(said(A).content) && /새 예규를 찾아서/.test(said(A).content), said(A)); t('목록에도 남음', row(a1.id).status === '확인 기다림');
let b = bot('법령지침팀이 다른 예규도 찾아라'); const a2 = last(); t('봇에서도 0원으로', /맡겼습니다/.test(b.out.join()) && /^tg:/.test(a2.src), [b.out, a2]);
let k = sent.length; did(a2.id, { result: '세액은 12,345,678원이고 전화는 ' + '010-' + '1234-5678' + '입니다.' }); const m2 = sent.slice(k).map(x => x.text).join();
t('결과가 봇으로', /✅ 법령지침팀 결과/.test(m2), m2); t('물으신 답의 금액은 보이고 전화는 가림', /12,345,678원/.test(m2) && !/010-1234/.test(m2), m2); t('저절로 오는 알림은 금액을 가림', !/12,345/.test(ctx.tg_filter_('세액 12,345,678원')));
t('봇 대화에도 결과가 실림', Object.values(convs).some(c => c.messages.some(m => m.order === a2.id)));

// ⑤ 여쭐 것 → 답
win('보고서팀이 분기 결과 추려서 정리해라', A); const a3 = last(); did(a3.id, { blocked: '어느 분기인지 정해 주셔야 합니다', blocked_kind: '답' });
t('여쭐 것이 맡기신 대화로', /^❓/.test(said(A).content) && said(A).order === a3.id && !/\[답\]/.test(said(A).content), said(A));
r = ctx.or_({ action: 'order_answer', id: a3.id, text: '4분기' }); t('답하기 → 그 팀이 이어서', r.success && row(a3.id).status === '하는 중' && /4분기/.test(row(a3.id).text), r); t('일감에 답이 실림', /4분기/.test(JSON.stringify(work(a3.id).messages)));
t('빈 답은 안 감', !ctx.or_({ action: 'order_answer', id: a3.id, text: ' ' }).success); did(a3.id, { result: '추렸습니다' }); j = win('응', A); t('결과에 「응」이면 봤음(0원)', j.status === 'done' && row(a3.id).status === '끝', [j.reply, row(a3.id)]);
b = bot('고객팀이 안내문 써라'); const a4 = last(); k = sent.length; did(a4.id, { blocked: '받는 분을 정해 주셔야 합니다', blocked_kind: '답' }); const ask = sent.slice(k).map(x => x.text).join('\n'); t('봇에 여쭘', /^❓ 고객팀/.test(ask) && /답장/.test(ask), ask);
b = bot('기존 고객 모두', ask); t('봇 「답장」이 그 팀에(넥스를 안 부름)', !b.job && /전했습니다/.test(b.out.join()) && row(a4.id).status === '하는 중' && /기존 고객 모두/.test(row(a4.id).text), b.out); ctx.or_drop_(a4.id);

// ⑥⑦ 봇 — 단계·그만·차례·답이 대화에 바로
b = bot('가상갑 서류 다 읽고 정리한 것 있나'); t('봇의 사건 일은 80단계', b.job && b.job.maxRounds === 80 && b.job.caseId === 'k1', b.job && b.job.maxRounds);
const b2 = bot('가상갑 등기부도 봐'); t('같은 사건 일은 앞 것이 끝난 뒤', ctx.tg_waitPrev_(b2.job.id) === true && !ctx.tg_waitPrev_(b.job.id));
{ const x = clone(jobs[b.job.id]); x.status = 'done'; x.reply = '정리했습니다'; k = sent.length; ctx.nxJob_end_(x); t('답에 사건 이름', /\(가상갑_양도\)/.test(sent[k].text), sent[k]); t('답이 대화에 바로', convs[x.convId].messages.slice(-1)[0].content === '정리했습니다'); t('차례가 오면 앞 답까지 실어 시작', ctx.tg_waitPrev_(b2.job.id) === false && /정리했습니다/.test(JSON.stringify(jobs[b2.job.id].messages))); }
let stopped = []; const st0 = ctx.nxJob_stop_; ctx.nxJob_stop_ = id => { stopped.push(id); jobs[id].status = 'stopped'; }; b = bot('그만'); t('「그만」이면 멈춤', stopped.includes(b2.job.id) && /멈췄습니다/.test(b.out.join()), b.out); t('멈출 것이 없으면 없다고', /없습니다/.test(bot('그만').out.join())); ctx.nxJob_stop_ = st0;
k = sent.length; let nj = Object.keys(jobs).length; ctx.tg_handleUpdate_({ edited_message: { message_id: 9, chat: { id: 77 }, from: { id: 77 }, text: '고친 글' } }); t('고친 글로 다시 일하지 않음', Object.keys(jobs).length === nj && /새 글로/.test(sent[k].text));
k = sent.length; ctx.tg_handleUpdate_({ message: { message_id: 9, chat: { id: 77 }, from: { id: 77 }, photo: [{}] } }); t('사진만이면 못 받는다고', /받지 못합니다/.test(sent[k].text));

// ⑧⑨ 나누기·한 장으로
win('조정팀이 이 큰일을 나눠서 진행해라', A); const p1 = last(); t('조정팀이 받음(중간 넥스)', p1.team === '조정팀' && (!work(p1.id).base.model || work(p1.id).base.model === S), work(p1.id).base.model);
t('다른 팀은 못 나눔', !!ctx.or_splitBad_([{ team: '양도팀', text: '가나다라마' }, { team: '보고서팀', text: '가나다라마' }], { id: 'x', team: '양도팀' })); t('모르는 팀·앞뒤 바뀐 차례는 거절', !rep(p1.id, { result: 'x', split: [{ team: '없는팀', text: '가나다라마' }, { team: '양도팀', text: '가나다라마' }] }).ok && !rep(p1.id, { result: 'x', split: [{ team: '양도팀', text: '가나다라마', after: ['법령지침팀'] }, { team: '법령지침팀', text: '가나다라마' }] }).ok);
did(p1.id, { result: '둘로 나눕니다', split: [{ team: '법령지침팀', text: '조문을 찾는다' }, { team: '양도팀', text: '판정을 한다', lead: true, after: ['법령지침팀'] }] });
let kids = rows().filter(o => o.par === p1.id); t('나눈 대로 맡김', kids.length === 2 && row(p1.id).status === '하는 중' && kids[0].status === '하는 중' && kids[1].status === '받음', kids.map(x => [x.team, x.status])); t('큰일의 말씀도 실림', /큰일을 나눠서/.test(JSON.stringify(work(kids[0].id).messages)));
const cn = convs[A].messages.length; did(kids[0].id, { result: '조문 셋' }); t('중간 결과는 세무사님께 안 감', convs[A].messages.length === cn && row(kids[0].id).status === '끝'); ctx.or_startNext_(); t('앞일이 끝나야 다음', row(kids[1].id).status === '하는 중' && /조문 셋/.test(JSON.stringify(work(kids[1].id).messages)), row(kids[1].id));
t('마지막인 이끄는 팀에게 네가 한 장으로 내라고', /네가 이끄는 팀이고 마지막이다/.test(JSON.stringify(work(kids[1].id).messages))); const n0 = rows().length; did(kids[1].id, { result: '판정: 해당' }); t('이끄는 팀이 모두 받아 마지막에 했으면 또 묶지 않음', rows().length === n0 && row(p1.id).status === '확인 기다림', row(p1.id)); t('한 장이 맡기신 대화로', said(A).order === p1.id && /판정: 해당/.test(said(A).content), said(A)); ctx.or_seen_(p1.id);
win('조정팀이 따로 할 큰일을 나눠서 진행해라', A); const p3 = last(); did(p3.id, { result: '둘로 나눕니다', split: [{ team: '법령지침팀', text: '조문을 찾는다' }, { team: '양도팀', text: '판정을 한다', lead: true }] }); ctx.or_startNext_(); kids = rows().filter(o => o.par === p3.id); did(kids[0].id, { result: '조문 셋' }); did(kids[1].id, { result: '판정: 해당' });
const sum = last(); t('나란히 한 일은 이끄는 팀이 한 장으로', sum.par === p3.id && kids.every(x => x.id !== sum.id) && sum.team === '양도팀' && /한 장/.test(sum.out), sum); ctx.or_startNext_(); t('두 결과가 함께 감', /조문 셋/.test(JSON.stringify(work(sum.id).messages)) && /판정: 해당/.test(JSON.stringify(work(sum.id).messages)));
did(sum.id, { result: '묶은 답입니다' }); t('묶은 한 장도 맡기신 대화로', said(A).order === p3.id && /묶은 답/.test(said(A).content) && row(p3.id).status === '확인 기다림' && row(sum.id).status === '끝', said(A)); ctx.or_seen_(p3.id);
// 12월 31일 유료 시험에서 새던 돈 — 덧붙인 말, 법령 정리, 급함, 파일을 낼 큰일 나누기
{ const q = (x, d) => ctx.or_desk_({ desk: d || true, q: x, messages: [{ role: 'user', content: x }], context: { aiPanel: 'side' } }) || {};
  let r = q('고객팀이 휴무 안내문 초안을 세 줄로 써라. 보내지는 마라'); t('「보내지는 마라」가 붙어도 0원', /고객팀에 맡겼/.test(r.reply) && /보내지는 마라/.test(last().text), r); ctx.or_drop_(last().id); r = q('고객팀이 휴무 안내문 초안을 세 줄로 써라. 보내지는 마라', 'lock'); t('모델을 고정하셔도 팀을 짚으시면 0원', /고객팀에 맡겼/.test(r.reply), r); ctx.or_drop_(last().id);
  r = q('일시적 2주택 처분기한이 언제부터 어떻게 바뀌었는지 법령 원문을 찾아 정리해라'); t('법령을 찾아 정리하라는 일은 법령지침팀(0원)', /법령지침팀에 맡겼/.test(r.reply), r); ctx.or_drop_(last().id); t('법령을 물으신 것은 중간 넥스', q('일시적 2주택 처분기한이 언제부터 바뀌었나?').model === S && q('일시적 2주택 조문 내용을 알려줘').model === S); t('모델을 고정하신 세법 말씀은 고르신 넥스', !q('일시적 2주택 법령 원문을 찾아 정리해라', 'lock').reply);
  const c0 = rows().length; t('먼저 물어보라 하시면 넥스가 여쭘', q('고객팀이 인사 글을 써라. 받는 분을 나에게 먼저 물어보고 써라. 보내지는 마라').model === H && rows().length === c0); t('하지 말라고만 하신 말씀은 안 맡김', !q('고객팀이 문자 보내지 마라').reply && rows().length === c0); t('팀이 뭐 하는지 물으신 것은 안 맡김', !q('고객팀이 뭐 하고 있는지 봐라').reply);
  t('기한을 다루는 글은 법정기한 아님', ctx.or_pri_('상속세 신고기한 홍보 글을 준비해라') === '보통'); t('날짜가 있거나 사건이면 법정기한', ctx.or_pri_('신고기한이 1월 31일이다 준비해라') === '법정기한' && ctx.or_pri_('신고기한 안에 준비해라', false, 'k1') === '법정기한' && ctx.or_pri_('내일이 납부기한이다') === '법정기한'); }
win('조정팀이 홍보 보고서를 만들도록 일을 나눠서 진행해라', A); const p4 = last(); if (!/^파일/.test(p4.out)) ctx.or_set_(p4.id, null, o => { o.out = '파일 — 묶은 글'; }); t('파일을 낼 큰일도 파일 없이 나눌 수 있음', rep(p4.id, { result: '둘로', split: [{ team: '법령지침팀', text: '조문을 찾는다' }, { team: '보고서팀', text: '글을 묶는다', lead: true, after: ['법령지침팀'] }] }).ok && fin(p4.id).status === '하는 중' && rows().filter(o => o.par === p4.id).length === 2, row(p4.id)); ctx.or_drop_(p4.id);
// 시간 초과 — 열쇠가 장부·대화에 적히지 않고, 다시 묻기를 탄다
{ const u0 = ctx.UrlFetchApp, key = 'AQ.' + 'x'.repeat(40); ctx.UrlFetchApp = { fetchAll() { throw new Error('시간 초과: https://generativelanguage.googleapis.com/v1beta/models/m:generateContent?key=' + key); } }; const E0 = { id: 'g', name: '제', provider: 'gemini', model: 'm', keyProp: 'ANTHROPIC_API_KEY' };
  const q = ctx.aiBuildRequest_(E0, '물음'), r = ctx.aiAskMany_([E0], '물음', 10, {})[0]; t('열쇠를 주소에 싣지 않음', !/key=/.test(q.url) && q.headers['x-goog-api-key'] === 'k', q.url); t('시간 초과는 예외가 아니라 다시 물을 답', r && r.ok === false && ctx.sysAuditAiTransient_(r.error) && r.error.indexOf(key) < 0, r); ctx.UrlFetchApp = u0;
  win('고객팀이 인사 글을 하나 써라', A); const o = last(); ctx.or_wayStuck_(o, '시간 초과: https://x/y?key=' + key); t('막힌 까닭에 열쇠가 없음', row(o.id).status === '막힘' && !JSON.stringify([grid, convs]).includes(key), row(o.id).why); ctx.or_drop_(o.id); }
// 묶기가 겹쳐 막힌 큰일(지시-0038 꼴) — 겹친 것을 거두시면 이끄는 팀 결과로 끝난다
{ win('조정팀이 겹친 큰일을 나눠서 진행해라', A); const p = last(); did(p.id, { result: '둘로', split: [{ team: '법령지침팀', text: '조문을 찾는다' }, { team: '양도팀', text: '판정을 한다', lead: true, after: ['법령지침팀'] }] }); const k2 = rows().filter(o => o.par === p.id); did(k2[0].id, { result: '조문 셋' }); ctx.or_startNext_(); const od0 = ctx.or_join_; ctx.or_join_ = () => {}; did(k2[1].id, { result: '묶은 판정' }); ctx.or_join_ = od0;
  const x = Object.assign({}, row(k2[1].id), { id: '지시-0900', status: '막힘', result: '', job: '', log: '01-06 10:00 받음 — 한 장으로 묶은 답 만들기' }); delete x._r; ctx.or_put_(sheet, x); ctx.or_drop_('지시-0900'); t('겹친 묶기를 거두면 큰일이 끝남', row(p.id).status === '확인 기다림' && /묶은 판정/.test(row(p.id).result), row(p.id)); ctx.or_seen_(p.id); }
win('조정팀이 아주 큰일을 나눠서 진행해라', A); const p2 = last(); did(p2.id, { result: '넷', split: ['법령지침팀', '양도팀', '상속증여팀', '보고서팀'].map(x => ({ team: x, text: x + ' 몫입니다' })) });
t('네 팀이면 표를 먼저 보여 드림', row(p2.id).status === '막힘' && !rows().some(o => o.par === p2.id) && /4팀에/.test(said(A).content) && /그대로/.test(said(A).content), said(A)); j = win('그대로', A); t('「그대로」면 맡김(0원)', j.status === 'done' && rows().filter(o => o.par === p2.id).length === 4 && row(p2.id).status === '하는 중', j.reply);
ctx.or_drop_(p2.id); t('큰일을 거두시면 나눈 일도', rows().filter(o => o.par === p2.id).every(o => o.status === '거둠'));

// ⑩⑪ 막힌 일이 맞는 자리로 → 정한 것이 이어짐
const run = () => { for (let i = 0; i < 5; i++) ctx.or_startNext_(); };
win('급하다 상속증여팀이 서로 견줘서 정리해라', A); const x1 = last(); did(x1.id, { blocked: '법령지침팀 결과와 등기부 날짜가 엇갈립니다', blocked_kind: '엇갈림', result: '여기까지 했습니다' }); const u1 = last();
t('급한 엇갈림은 바로 조정팀', u1.team === '조정팀' && u1.text.indexOf(x1.id) >= 0 && /에 올림/.test(row(x1.id).log), u1); run(); t('GAS가 막힌 까닭과 하던 것을 챙겨 줌', /엇갈립니다/.test(JSON.stringify(work(u1.id).messages)) && /여기까지/.test(JSON.stringify(work(u1.id).messages)) && /대표의 말씀이 아님/.test(JSON.stringify(work(u1.id).messages)));
r = rep(u1.id, { result: '정했습니다', settle: [{ id: x1.id, how: '이어하기', text: '등기부 날짜로 한다', why: '등기부등본' }] }); t('정함 → 그 팀이 이어 함', r.ok && /등기부 날짜로/.test(row(x1.id).text) && deles.some(d => d.kind === '막힌 일 풀기'), [r, row(x1.id)]); fin(u1.id); t('조정팀 일은 조용히 닫힘', row(u1.id).status === '끝'); run();
did(x1.id, { blocked: '또 엇갈립니다', blocked_kind: '엇갈림' }); t('같은 일이 또 막히면 세무사님께', !rows().some(o => o.team === '조정팀' && ['받음', '하는 중'].includes(o.status)) && /^❓/.test(said(A).content) && said(A).order === x1.id, said(A)); ctx.or_drop_(x1.id);
win('보고서팀이 월간 수를 정리해라', A); const x2 = last(); did(x2.id, { blocked: '표 도구가 열리지 않습니다', blocked_kind: '도구' }); win('양도팀이 정산 내용 정리해라', A); const x3 = last(); did(x3.id, { blocked: '누가 먼저 할지 정해야 합니다', blocked_kind: '정함' });
t('급하지 않으면 모아 둠', !rows().some(o => ['혁신실', '조정팀'].includes(o.team) && ['받음', '하는 중'].includes(o.status))); delete props[ev('OR_ESC_PROP_')]; const up = ctx.or_escalate_(); const F = rows().filter(o => o.team === '혁신실').pop(), G = rows().filter(o => o.team === '조정팀').pop();
t('하루 한 번 — 도구는 혁신실, 정함은 조정팀', up === 2 && F && F.text.indexOf(x2.id) >= 0 && F.text.indexOf(x3.id) < 0 && G.text.indexOf(x3.id) >= 0 && G.text.indexOf(x2.id) < 0, [up, F, G]); t('같은 날 또 안 올림', ctx.or_escalate_() === 0); run();
did(F.id, { result: '원인을 찾지 못했습니다' }); t('못 풀면 의견을 붙여 세무사님께', /^\[답\]/.test(row(x2.id).why) && /혁신실 의견/.test(row(x2.id).why) && said(A).order === x2.id, row(x2.id).why);
rep(G.id, { result: '여쭙니다', settle: [{ id: x3.id, how: '여쭘', text: '갑안과 을안이 있습니다', why: '돈이 걸림' }] }); fin(G.id); t('조정팀이 못 정하면 후보를 붙여 여쭘', /갑안과 을안/.test(said(A).content), said(A)); [x2, x3, F, G].forEach(o => ctx.or_drop_(o.id));
// [2026-12-31] 막힌 것 없이 기한만 넘긴 지시는 총괄실장(값싼 모델)에게, 막힌 일은 그대로 조정팀에
{ win('양도팀이 늦은 일을 정리해라', A); const y1 = last(); const o1 = Object.assign({}, row(y1.id), { status: '받음', job: '', due: '2020-01-02' }); delete o1._r; ctx.or_put_(sheet, Object.assign(row(y1.id), o1)); delete props[ev('OR_ESC_PROP_')]; const n = ctx.or_escalate_(), L = rows().filter(o => o.team === '총괄실장').pop();
  t('기한만 넘긴 지시는 총괄실장에게', n === 1 && L && L.text.indexOf(y1.id) >= 0 && /do=due/.test(L.text) && !/settle/.test(L.text) && !rows().some(o => o.team === '조정팀' && o.text.indexOf(y1.id) >= 0), [n, L]);
  t('기한은 총괄실장만 바꿈', ev('or_dueCan_')('총괄실장') === true && ev('or_dueCan_')('조정팀') === false); t('총괄실장 글에는 기한 도구, 조정팀 글에는 없음', /do=due/.test(ctx.or_prompt_(L, 'm')) && !/do=due/.test(ctx.or_prompt_(Object.assign({}, L, { team: '조정팀', text: '나눠라' }), 'm')));
  [y1, L].forEach(o => o && ctx.or_drop_(o.id)); }
win('양도팀이 서류 목록 정리해라', A); const x4 = last(); did(x4.id, { blocked: '등기부가 필요합니다', blocked_kind: '서류' }); t('서류 기다림은 바로 세무사님께', said(A).order === x4.id && !/에 올림/.test(row(x4.id).log)); ctx.or_drop_(x4.id);
manuals = manuals.filter(x => x !== '조정팀'); Object.keys(cache).forEach(z => delete cache[z]); t('조정팀 매뉴얼이 아직 없으면 총괄실장이', ctx.or_coord_() === '총괄실장'); manuals.push('조정팀'); Object.keys(cache).forEach(z => delete cache[z]);
t('엇갈림 줄도 조정팀으로', /team 조정팀/.test(String(ctx.cs_noteText_ ? ctx.or_coord_() && 'team ' + ctx.or_coord_() : '')));
// 담당자가 맡긴 일
const K = conv({ caseId: 'k1' }); r = ctx.or_tool_({ do: 'create', team: '법령지침팀', text: '이월과세 조문을 찾는다' }, { costMeta: { convId: K }, context: { aiPanel: 'chat', linkedCase: { id: 'k1' } } }); const s1 = last(); run(); did(s1.id, { result: '조문입니다' });
t('담당자가 맡긴 일 → 담당자를 깨움', od.some(x => x[0] === 'k1' && x[1].includes(s1.id)), od); t('사건 대화에는 한 번만', convs[K].messages.filter(m => m.content.indexOf(s1.id) >= 0).length === 1, convs[K].messages);
{ const nf = ctx.nfOrders_(CASES[0], '가상갑', { od: [s1.id], ids: ['f1'] }), job = jobs[nf.job]; t('담당자가 결과를 받아 이어 함', job && job.kind === 'follow' && /조문입니다/.test(JSON.stringify(job.messages)) && job.caseId === 'k1' && !job.base.desk, nf); }

// ⑫ 판단팀
t('판단팀 도구를 주는 자리', ctx.jt_on_({ order: { team: '조정팀' } }) && ctx.jt_on_({ order: { team: '양도팀' } }) && !ctx.jt_on_({ order: { team: '고객팀' } }) && !ctx.jt_on_({ desk: {}, context: {} })); props.NX_JUDGE = '끄기'; t('판단팀도 스위치로 끔', !ctx.jt_on_({ order: { team: '양도팀' } })); delete props.NX_JUDGE;

// ⑬ 예산실 셈
t('쓴 돈은 실제 일한 자리로', ctx.uwTeamOf_({ kind: '넥스 대화', team: '' }) === '세무사님 직접' && ctx.uwTeamOf_({ kind: '넥스 대화', team: '총괄실장' }) === '총괄실장' && ctx.uwTeamOf_({ kind: '판단 쪽지', team: '' }) === '판단팀');

// 0원 답·기한
cal.push({ 시작: '2027-01-07 14:00', 종료: '2027-01-07 15:00', 제목: '가상 상담' }, { 시작: '2027-01-12 10:00', 종료: '2027-01-12 11:00', 제목: '다음 주 일' });
const z = s => { const q = win(s, A); return q.status === 'done' ? q.reply : ''; };
t('이번 주 일정', /가상 상담/.test(z('이번 주 일정 알려줘')) && !/다음 주 일/.test(z('이번 주 일정?')), z('이번 주 일정?')); t('다음 주 일정', /1월 12일\(화\)/.test(z('다음 주 일정')), z('다음 주 일정')); t('할 일 추가', /적었습니다/.test(z('할 일 추가: 내일 등기소 가기')) && tasks[0].due === '2027-01-07' && tasks[0].title === '등기소 가기', tasks);
t('일정 등록', /1월 8일\(금\) 15:00/.test(z('1월 8일 오후 3시 가상갑 상담 일정 등록해줘')), z('1월 9일 3시 가상 회의 일정 잡아줘')); t('없는 날짜는 안 넣음', !/넣었/.test(z('2월 31일 3시 회의 일정 등록해'))); t('일정 물음에 다른 말이 섞이면 넥스가', !z('이번 주 일정 가운데 옮길 것 골라 봐'));
const due = s => ctx.or_due_(s, '보통'); t('기한은 「까지」 붙은 날만', due('2023-05-01 취득한 집을 봐라') === '2027-01-09' && due('2027-02-03까지 봐라') === '2027-02-03' && due('오늘 온 메일 정리') === '2027-01-09', [due('2023-05-01 취득한 집을 봐라'), due('2027-02-03까지 봐라')]);
t('요일·날만', due('금요일까지 해라') === '2027-01-08' && due('다음 주 화요일까지') === '2027-01-12' && due('15일까지 내라') === '2027-01-15' && due('5일까지 내라') === '2027-02-05' && due('이번 주까지') === '2027-01-08' && due('내일까지') === '2027-01-07', ['금요일까지', '다음 주 화요일까지', '15일까지', '5일까지', '이번 주까지'].map(due));
t('숨은 실패 없음', !errs.length, errs);
console.log((bad ? '실패 ' + bad + ' / ' : '') + '통과 ' + ok); process.exit(bad ? 1 : 0);
