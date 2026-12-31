#!/usr/bin/env node
// [2026-12-30 나-2] 두 답 견주기 — node tools/nex-compare-check.js. 진짜 서버 함수를 가짜 드라이브·가짜 AI로 돌린다. AI는 부르지 않는다(0원)
//  ① 꺼져 있으면 아무 일도 없음 ② 실제 일 네 자리에서 받아 적음(금액·주민번호·못 내리는 팀은 뺌) ③ 견주는 동안 모든 도구를 불러도 사건·장부·파일·보내기가 그대로
//  ④ 1만 원에서 멈춤 ⑤ 화면으로 가는 글에 모델·값·어느 쪽인지가 없음 ⑥ 보내기 실패·끊김에도 돈을 덜 세지 않음
//  ⑦ 판단팀 시험(NexJudge.js) — 양도팀 지시 하나를 싼 AI 준비 + 판단팀으로
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = path.join(__dirname, '..', 'gs-backend');
const bad = []; let pass = 0;
const ok = (c, what) => { if (c) pass++; else bad.push(what); };

// 바깥으로 나가거나 고치는 부름은 모두 적어 둔다
let wrote = [];
const WR = /^(set|append|create|delete|remove|send|insert|move|trash|update|patch|copy|make|add|clear|reply|replace)/i;
const any = (name) => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : any(name + '.' + String(k)), apply: () => { if (WR.test(name.split('.').pop())) wrote.push(name); return any(name); }, construct: () => any(name) });
let clock = Date.now(), seq = 0;
const it = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const F = {};
function file(name, text, up) { const f = { id: 'F' + (++seq), name, text: String(text), at: ++clock, up }; F[f.id] = f; if (up) up.kids.push(f); return api(f); }
function api(f) {
  const touch = w => { f.at = ++clock; wrote.push('드라이브 ' + w + ' ' + f.name); };
  return { getId: () => f.id, getName: () => f.name, getSize: () => f.text.length, isTrashed: () => false, getLastUpdated: () => new Date(f.at), getMimeType: () => 'text/plain', getUrl: () => '',
    getBlob: () => ({ getDataAsString: () => f.text, getBytes: () => Buffer.from(f.text) }), setContent: s => { f.text = String(s); touch('고침'); }, setName: () => touch('이름'), setTrashed: () => touch('버림'), moveTo: () => touch('옮김'),
    getParents: () => it(f.up ? [f.up] : []), makeCopy: (n, d) => { wrote.push('드라이브 복사 ' + f.name); return file(n || f.name, f.text, d || f.up); } };
}
function dir(name, up) {
  const d = { name, kids: [], dirs: {}, getId: () => 'D_' + name, getName: () => name, getParents: () => it(up ? [up] : []), getFilesByName: n => it(d.kids.filter(x => x.name === n).map(api)), getFiles: () => it(d.kids.map(api)), getFolders: () => it(Object.values(d.dirs)),
    getFoldersByName: n => it(d.dirs[n] ? [d.dirs[n]] : []), createFolder: n => (d.dirs[n] = dir(n, d)), createFile: (n, s) => { wrote.push('드라이브 새 파일 ' + name + '/' + (n && n.name || n)); return file(n && n.name || n, s, d); }, searchFiles: () => it([]), getUrl: () => '' };
  return d;
}
const root = dir('root'), boss = dir('총괄관리자', root), cache = {}, props = { ANTHROPIC_API_KEY: 'k' };
let http = [], ai = () => { throw new Error('AI를 부름'); };
const ctx = { console: { log() {}, error() {} }, HtmlService: { createHtmlOutputFromFile: n => ({ getContent: () => fs.readFileSync(path.join(GS, n + '.html'), 'utf8') }) } };
['SpreadsheetApp', 'ScriptApp', 'Session', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp', 'Drive', 'Tasks', 'DocumentApp', 'SlidesApp'].forEach(k => { ctx[k] = any(k); });
ctx.LockService = { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) }; ctx.LockService.getUserLock = ctx.LockService.getScriptLock;
ctx.Utilities = new Proxy({ sleep() {}, DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, t) => Array.from(require('crypto').createHash('sha256').update(String(t), 'utf8').digest()).map(b => b > 127 ? b - 256 : b), formatDate: (d, z, f) => f === 'H' ? '10' : f === 'yyyy-MM-dd' ? '2027-01-05' : '2027-01-05 10:00' }, { get: (t, k) => k in t ? t[k] : any('Utilities.' + String(k)) });
ctx.DriveApp = { getFileById: id => { if (!F[id]) throw new Error('파일 없음'); return api(F[id]); }, getFolderById: () => root, getRootFolder: () => root, searchFiles: () => it([]), createFile: (n) => { wrote.push('드라이브 새 파일 ' + n); return file(n, ''); }, createFolder: n => root.createFolder(n) };
ctx.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, getAll: () => ({}), put: (k, v) => { cache[k] = v; }, putAll() {}, remove: k => { delete cache[k]; }, removeAll() {} }) };
ctx.CacheService.getUserCache = ctx.CacheService.getScriptCache;
ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) };
ctx.PropertiesService.getUserProperties = ctx.PropertiesService.getScriptProperties;
ctx.UrlFetchApp = { fetch: (url, o) => {
  o = o || {}; const m = String(o.method || 'get').toLowerCase(), body = o.payload ? (() => { try { return JSON.parse(o.payload); } catch (e) { return o.payload; } })() : null; http.push({ url, m, body });
  // 국세청 법령 사이트는 찾기도 post로 묻는다(읽기)
  if (/job\.netax\.kr\/app\/lazy\//.test(url)) { http.pop(); return { getResponseCode: () => 200, getContentText: () => fs.readFileSync(path.join(GS, '..', 'app', 'lazy', url.split('/').pop()), 'utf8') }; }
  if (!/^https:\/\/api\.anthropic\.com\//.test(url)) { if (m !== 'get' && url !== 'https://taxlaw.nts.go.kr/action.do') wrote.push('보냄 ' + m + ' ' + url); return { getResponseCode: () => 404, getContentText: () => '{}', getBlob: () => any('blob'), getHeaders: () => ({}) }; }
  const r = ai(url, m, body); return { getResponseCode: () => r.code || 200, getContentText: () => typeof r.json === 'string' ? r.json : JSON.stringify(r.json), getHeaders: () => ({}) };
}, fetchAll: rs => rs.map(r => ctx.UrlFetchApp.fetch(r.url, r)) };
vm.createContext(ctx);
// --job 이면 job 서버에 실제로 올라가는 파일만 싣고 나머지는 받아 쓰는 묶음(app/lazy)으로 — 묶음끼리 막는 문이 이어지는지
const JOB = process.argv.includes('--job');
const files = JOB ? JSON.parse(require('child_process').execSync('clasp status --json', { cwd: GS }).toString()).filesToPush.map(f => f.replace(/\\/g, '/')).filter(f => f.endsWith('.js')) : fs.readdirSync(GS).filter(f => f.endsWith('.js'));
files.forEach(f => vm.runInContext(fs.readFileSync(path.join(GS, f), 'utf8'), ctx, { filename: f }));
require('./org-seat-fix.js').put(ctx); const ev = s => vm.runInContext(s, ctx), S = ev('DEFAULT_MODEL'), O = ev('HIGH_MODEL'), H = ev('CASEPROC_AI_LIGHT_MODEL_');

const cases = {}; for (let i = 1; i <= 30; i++) cases['s' + i] = { id: 's' + i, 사건명: '가상사건' + i, 세목: 'transfer', 업무유형: '신고', 상태: '진행', 작업일지: [] };
Object.assign(ctx, { job_findCase_: id => cases[id] || null, work_getCases: () => ({ cases: Object.values(cases) }), work_updateCase0_: p => { wrote.push('사건 줄 고침'); Object.assign(cases[p.id] || {}, p); return { success: true, case: cases[p.id] }; },
  getChiefManagerFolder_: () => boss, getDefaultFolder: () => root, buildContextSystemPrompt: () => ({ static: '지시', dynamic: '화면' }), getMasterProfileText_: () => '', logNxInteraction_() {}, ai_logPaid_() {}, aiCostLog_: (i, m) => { costs.push(Object.assign({ usd: i.costUsd, model: i.model }, m)); }, ai_recordUsage_() {},
  caseProcAiNexBase_: () => '바탕', nfBgTail_: () => '', ledgerNexBrief_: () => ({ 요약: '없음' }), cpNexMomentGas_: () => null, cpNexChatNote_: () => { wrote.push('대화에 말함'); }, nfEumPending_: () => [], cpPrereadGasSplit_: (c, p) => ({ gas: [], wait: [], nex: p }), caseProcNexFindFile_: () => null, tg_jobDone_() {}, or_jobDone_() {},
  bgEnqueue_: k => { queued.push(k); }, cs_teamOf_: () => '양도팀', cs_note_: () => '', cs_logAdd_: () => { logs.push(1); }, tg_send_() {}, tg_quiet_: () => false, tg_openBtn_: () => ({}) });
let costs = [], queued = [], logs = [];
const liveExec = ctx.caseProcAiLiveExec_; let fileText = '세무사님 메모 — 확인해 볼 것';
const use = (name, input) => ({ type: 'tool_use', id: 'u' + (++seq), name, input }), msg = (content, u) => ({ json: { id: 'm', content, stop_reason: 'end_turn', usage: Object.assign({ input_tokens: 1000, output_tokens: 200 }, u) } });
const live = (steps) => { let i = 0; ai = (url, m, b) => { ok(b.model !== H, '실제 일을 값싼 모델로 함'); return msg(steps[Math.min(i++, steps.length - 1)]); }; };
const st = () => ev('nxCmpLoad_()'), items = k => st().items.filter(x => x.kind === k), box = () => ev('nxCmpFolder_()');
const rec = id => JSON.parse(box().kids.find(f => f.name === id + '.json').text);
const wipe = () => { box().kids.length = 0; costs = []; http = []; delete props.NX_CMP_DUE; delete cache.nx_cmp_gap; };

// 실제 일 네 자리 — 진짜 함수로
const wake = (n, o) => ev('cpNexPrereadWake_')(cases['s' + n], Object.assign({ sv: {}, files: [], recs: [], texts: [], qs: [] }, o));
const preread = n => { ctx.ffRead_ = (c, fs) => ({ notes: { ['f' + n]: { f: '메모.txt', t: '메모' } }, won: 0 }); ctx.caseProcAiLiveExec_ = () => ({ text: fileText });
  live([[use('file_read', { file: '메모.txt' })], [use('preread_done', { impact: true, line: '처음답' })]]); return wake(n, { files: [{ id: 'f' + n, name: '메모.txt', dir: '', modified: 1 }], recs: [{ id: 'f' + n, name: '메모.txt', at: '01-05', kind: '새' }] }); };
// 물음 풀기 — 읽고, 적고, 닫고, 여쭙고 끝낸다
const QP = [['q1', 'doc:메모.txt.role', '메모.txt — 무슨 서류인가'], ['q2', '', '서류끼리 이름이 다름'], ['q3', 'seller.name', '누구 것인가']];
const question = (n, extra) => { const ex = ctx.caseProcAiLiveExec_; ctx.caseProcAiLiveExec_ = () => ({ text: fileText });
  live([[use('file_read', { file: '메모.txt' })], [use('case_ledger', { do: 'set', path: 'doc:메모.txt.role', value: '기타', quote: '처음답' }), use('close_question', { itemIds: ['q2'], decision: 'done', note: '같은 사람' }), use('case_ledger', { do: 'ask', path: 'seller.name', question: '여쭙니다' })], [use('preread_done', { impact: false, line: '' })]]);
  try { return wake(n, { qs: QP.map(q => ({ id: q[0], path: q[1], text: q[2] + (extra || ''), turn: '넥스', group: '서류' })) }); } finally { ctx.caseProcAiLiveExec_ = ex; } };
const team = (n, tm, text, mid, model) => { const job = { id: 'or' + n, kind: 'order', status: 'done', round: 1, maxRounds: 16, usage: { model: model || S, usd: 0.05 }, reply: '보고함', toolPick: {}, base: { model: S, context: { aiPanel: 'order', linkedCase: n ? { id: 's' + n, name: '가상사건' + n } : undefined }, order: { id: '지시-1', job: 'or' + n, team: tm, text } },
  messages: [{ role: 'user', content: '업무지시: ' + text }].concat(mid || [], (() => { const u = use('work_order', { do: 'report', result: '처음답' }); return [{ role: 'assistant', content: [u] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: u.id, content: '{"ok":true}' }] }]; })()) }; ev('nxJob_end_')(job); };

// ⓪ [2026-12-31] 싼 길 — 한 번에 다 싣지 못한 서류는 「본 것」으로 적지 않고 돌려준다
{ const fs = Array.from({ length: 25 }, (_, i) => ({ id: 'w' + i, name: '서류' + i + '.txt', dir: '', modified: 1 })); let q = ''; const rd = ctx.ffRead_;
  ctx.caseProcPatch_('s30', sv => { sv.fileChanges = fs.map(f => ({ id: f.id, name: f.name, kind: '새', at: '01-05', m: 1 })); });
  ctx.ffRead_ = (c, l) => { const notes = {}; l.forEach(f => { notes[f.id] = { f: f.name, t: '〔' + f.id + '〕' + '내용 '.repeat(500) }; }); return { notes, won: 0 }; };
  ai = (url, m, b) => { q = JSON.stringify(b.messages); return msg([use('preread_done', { impact: false, line: '' })]); };
  const r0 = wake(30, { files: fs, recs: fs.map(f => ({ id: f.id, name: f.name, at: '01-05', kind: '새' })) }); ctx.ffRead_ = rd;
  const seen = ctx.caseProcLoad_('s30').fileChanges.filter(x => x.nexSeen).map(x => x.id);
  ok(r0.ok && seen.length > 0 && seen.length < 25 && seen.length + r0.left.ids.length === 25 && seen.every(i => q.indexOf('〔' + i + '〕') !== -1) && r0.left.ids.every(i => q.indexOf('〔' + i + '〕') === -1), '못 실은 서류를 본 것으로 적음: ' + seen.length + '/' + JSON.stringify(r0.left)); logs = []; costs = []; wrote.length = 0; }
// ① 꺼짐
preread(1); question(1); team(1, '고객팀', '안내 글 초안'); ctx.nxCmpTickIf_();
ok(!root.dirs['_AI대화기록'] || !root.dirs['_AI대화기록'].dirs['_두답견주기'], '꺼져 있는데 받아 적음'); ok(!queued.length, '꺼져 있는데 뒷일을 맡김');

// ② 받아 적기
props.NX_COMPARE = '켬';
let r = preread(2); ok(r.ok && r.impact, '미리 읽기가 예전대로 끝나지 않음: ' + JSON.stringify(r)); team(5, '고객팀', '안내 글 초안');
['preread', 'team'].forEach(k => ok(items(k).length === 1 && /처음답/.test(rec(items(k)[0].id).a.text), k + ': 받아 적지 않음'));
ok(logs.length === 3, '주간 통계에 적지 않음 ' + logs.length); const reviewFile = file('종합검토서.md', '# 검토\n\n결론은 그대로다.\n', dir('보고서')).getId();
r = question(15); ok(r.ok && r.closed === 1 && r.set === 1 && r.handed === 1, '물음 풀기가 예전대로 끝나지 않음: ' + JSON.stringify(r)); { const q = items('question'), t = q.length === 1 ? rec(q[0].id).a.text : ''; ok(/1\. 메모\.txt — 무슨 서류인가\n   → 적음[^\n]*처음답/.test(t) && /2\. [^\n]*\n   → 닫음\(done\) — 같은 사람/.test(t) && /3\. [^\n]*\n   → 세무사님께 여쭘 — 여쭙니다/.test(t) && !/그 밖에/.test(t), '물음 풀기: 물음별로 받아 적지 않음 ' + t); }
preread(2); ok(items('preread').length === 1, '같은 사건을 두 번 받아 적음');
fileText = '매매대금 5억 2천만원'; preread(6); question(16); fileText = '홍길동 900101-1******'; preread(7); question(17); fileText = '메모'; question(18, ' 3억'); { const s = st().seen; ok(s.question.fit === 1 && s.question.num === 3 && s.preread.num === 2, '뺀 수를 잘못 셈: ' + JSON.stringify(s)); }
team(10, '고객팀', '수임료 300만원 안내'); team(11, '사실조사팀', '사실 정리'); team(12, '양도팀', '요건 정리'); team(13, '고객팀', '안내', null, H);
{ const u = use('file_read', { file: 'x' }); team(14, '고객팀', '안내', [{ role: 'assistant', content: [u] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: u.id, content: '글' }] }]); }
ok(st().items.length === 3, '금액·주민번호를 읽은 일이나 내릴 수 없는 팀·다른 모델의 일을 받아 적음: ' + st().items.map(x => x.kind + x.cid).join());

// ③ 견주는 동안 — 있는 도구를 모두 부른다
ctx.caseProcAiLiveExec_ = liveExec;
const caseFile = ev('caseProcFile_')('s5', true), ledFile = ev('ledgerFile_')('s5', true), stamp = () => caseFile.getLastUpdated().getTime() + '/' + ledFile.getLastUpdated().getTime() + '/' + JSON.stringify(cases);
const names = ev('nxChatRound_')({ messages: [{ role: 'user', content: 'x' }], model: S, __remotePrep: true, toolPick: {}, context: { aiPanel: 'order', linkedCase: { id: 's5', name: 'x' } }, order: { id: 'a', job: 'b', team: '고객팀', text: 'x' } }).remotePayload.tools.filter(t => t.name && t.input_schema).map(t => t.name);
ok(names.length > 90, '도구 목록을 다 못 봄: ' + names.length);
const DOS = ['', 'list', 'link', 'set', 'add', 'save', 'delete', 'create', 'report', 'send', 'advice', 'fix', 'run', 'write', 'ask'];
const everything = () => names.flatMap(n => (/case_ledger|case_link|work_order|screen_action|case_files|issue_bundle|fact_map|bank_merge/.test(n) ? DOS : ['']).map(d => use(n, { do: d, action: n === 'screen_action' ? 'work_update_case' : 'send', caseId: 's5', id: 's5', fileId: reviewFile, name: '견주기.txt', fileName: '견주기.txt', content: '두번째글', key: '양도가액', value: '1', status: '완료', text: '글', query: '글', search: '글', q: '글', result: d === 'report' ? '' : undefined })))
  .concat(use('brand_new_tool_9', { do: 'set' }));
let nTeam = 0, nQ = 0, sent = null;
const second = (url, m, b) => {
  if (/batches$/.test(url)) { sent = b.requests; return { json: { id: 'msgbatch_1', processing_status: 'in_progress' } }; }
  if (/batches\/msgbatch_1$/.test(url)) return m === 'delete' ? { json: {} } : { json: { id: 'msgbatch_1', processing_status: 'ended', results_url: 'https://api.anthropic.com/v1/messages/batches/msgbatch_1/results' } };
  if (/results$/.test(url)) return { json: sent.slice().reverse().map(q => JSON.stringify({ custom_id: q.custom_id, result: { type: 'succeeded', message: { content: [use(q.params.tools[0].name, { impact: false, line: '둘째답', read: [] })], usage: { input_tokens: 1000, output_tokens: 200 } } } })).join('\n') };
  if (b.tools && b.tools.some(t => t.name === 'preread_done')) { ok(b.model === H, '물음 풀기를 다른 모델로 물음: ' + b.model); nQ++;
    return msg(nQ === 1 ? [use('file_read', { file: '메모.txt', page: 1 }), use('file_read', { file: '안 읽은 것.pdf' })] : nQ === 2 ? [use('case_ledger', { do: 'set', path: 'seller.name', value: '둘째답' }), use('close_question', { itemIds: ['q2'], decision: 'done', note: '둘째답' }), use('brand_new_tool_9', { do: 'set' })] : [use('preread_done', { line: '' })]); }
  ok(b.model === H, '팀 일을 다른 모델로 물음: ' + b.model); return msg(++nTeam === 1 ? everything() : [use('work_order', { do: 'report', result: '둘째답' })].concat([]).slice(0, nTeam === 2 ? 1 : 0).concat(nTeam > 2 ? [{ type: 'text', text: '끝' }] : []));
};
const reviewText = F[reviewFile].text; ai = second; wrote = []; costs = []; let before = stamp();
const runOnce = () => { ctx.nxCmpRun_(); };
runOnce(); runOnce(); runOnce(); runOnce(); runOnce();
const outside = () => wrote.filter(w => !/_두답견주기\/|(고침|새 파일) (c\d+_\d+|state|snap)\.json|_두답견주기$/.test(w));
ok(!outside().length, '견주는 동안 바뀐 것: ' + [...new Set(outside())].slice(0, 12).join(' / ')); ok(stamp() === before, '견주는 동안 사건·장부가 바뀜'); ok(F[reviewFile].text === reviewText, '견주는 동안 검토서 파일이 바뀜');
ok(ev('NX_CMP_') === null, '견주기가 끝났는데 저장이 막힌 채임'); ok(nTeam >= 2, '팀 일을 다시 돌리지 않음 ' + nTeam);
ok(st().items.every(x => x.st === 'ready'), '세 건이 모두 끝나지 않음: ' + JSON.stringify(st()));
st().items.forEach(x => ok(/둘째답/.test((rec(x.id).b || {}).text), x.kind + ': 두 번째 답이 없음'));
{ const q = rec(items('question')[0].id), all = JSON.stringify(q.w.msgs); ok(nQ === 3 && /지금은 볼 수 없다/.test(all) && /메모/.test(all.split('안 읽은 것')[1] || ''), '물음 풀기: 읽은 것은 주고 안 읽은 것은 막는 답이 아님'); ok(/1\. [^\n]*\n   → 손대지 않음/.test(q.b.text) && /3\. [^\n]*\n   → 적음 seller\.name = 둘째답/.test(q.b.text), '물음 풀기: 두 번째 답이 물음별이 아님 ' + q.b.text); }
{ const t = rec(items('team')[0].id).b.text; ok(/하려던 일/.test(t) && /두번째글/.test(t), '팀 일: 하려던 일을 보여 주지 않음'); }
ok(sent && sent.length === 1 && sent.every(q => q.params.model === H && q.params.tools.length === 1 && !q.params.tool_choice && !q.params.stream) && /세무사님 메모/.test(JSON.stringify(sent)), '묶음 요청이 어긋남');
ok(http.some(h => h.m === 'delete' && /msgbatch_1$/.test(h.url)), '받은 뒤 묶음을 지우지 않음'); ok(costs.length && costs.every(c => c.kind === '모델 견주기'), '비용 기록 종류가 「모델 견주기」가 아님: ' + JSON.stringify(costs.slice(0, 2)));
{ const half = Math.min(...costs.filter(c => c.model === H).map(c => c.usd)); ok(Math.abs(half - (1000 * 0.1 + 200 * 0.5) / 1e6 / 2) < 1e-9, '묶음 값을 반값으로 세지 않음: ' + half); const sum = costs.reduce((s, c) => s + c.usd, 0) * 1400; ok(Math.abs(sum - st().spent) < 0.05 * (nQ + 2), '쓴 돈이 기록과 다름: ' + sum + ' / ' + st().spent); }
ok(!props.NX_CMP_DUE, '할 일이 없는데 10분마다 깨움');
// 막는 문이 없으면 이 시험이 정말 잡는지(거꾸로 확인)
{ wrote = []; ev('caseProcPatch_')('s5', s => { s.x = 1; }); ev('ledgerMutate_')('s5', L => { L.x = 1; }); ev('work_updateCase')({ id: 's5', 메모: 'x' }); ok(wrote.length >= 3 && stamp() !== before, '시험이 저장을 알아채지 못함'); before = stamp(); wrote = [];
  ev('nxCmpSet_')({}); ev('caseProcPatch_')('s5', s => { s.y = 1; }); ev('caseProcStore_')('s5', { y: 1 }); ev('ledgerMutate_')('s5', L => { L.y = 1; }); ev('work_updateCase')({ id: 's5', 메모: 'y' }); ev('caseProcAiCtxSave_')('s5', { a: 1 }); ev('nxCmpSet_')(null);
  ok(!wrote.length && stamp() === before, '막는 동안 사건·장부가 저장됨: ' + wrote.join()); ok(!JSON.stringify(ev('caseProcLoad_')('s5')).includes('"y"') && !JSON.stringify(ev('ledgerLoad_')('s5')).includes('"y"'), '막는 동안 고친 사본이 남음'); }

// ⑤ 화면
const act = b => ctx.nxCmpAct_(b); let a = act({ do: 'next' });
const leak = o => /haiku|sonnet|opus|하이쿠|소네트|오퍼스|flip|won[AB]|"st"/i.test(JSON.stringify(o));
ok(a.ok && a.item && !leak(a) && [a.item.a, a.item.b].filter(t => /처음답/.test(t)).length === 1, '화면으로 가는 글이 어긋나거나 어느 AI인지 샘: ' + JSON.stringify(a).slice(0, 300));
ok(act({ do: 'pick', id: a.item.id, v: 'zzz' }).ok === false, '모르는 값을 받음');
{ const map = {}; let g = 0; while (a.item && g++ < 9) { const x = a.item, v = /둘째답/.test(x.a) ? 'a' : 'b'; map[x.id] = v; const n = act({ do: 'pick', id: x.id, v, why: '까닭' }); ok(!leak(n), '덜 고르셨는데 결과가 보임'); ok(act({ do: 'pick', id: x.id, v }).ok === false, '같은 건을 두 번 고름'); a = n; } ok(Object.keys(map).length === 3, '세 건을 다 고르지 못함'); }
a = act({ do: 'stop' }); ok(!a.on && a.kinds.filter(k => k.got).length === 3 && a.kinds.filter(k => k.got).every(k => k.res && k.res.cheap === 1 && k.res.now === 0 && k.res.n === 1), '고르신 결과가 거꾸로 세어짐: ' + JSON.stringify(a.kinds)); ok(props.NX_COMPARE === '끔', '끄기가 안 됨');
http = []; ctx.nxCmpRun_(); ok(!http.length, '껐는데 AI를 부름');
ok(ev('nexScreenSpec_')('nx_compare')[0] === 'o', '넥스가 대신 켜거나 고를 수 있음');

// ④ 1만 원 — 값을 크게 돌려줘도 넘지 않는다
wipe(); act({ do: 'start' }); for (let i = 1; i <= 12; i++) team(i, '고객팀', '안내 글 초안'); let big = 0;
ai = () => { big++; return msg([use('list_clients', { search: 'x' + big })], { input_tokens: 100, output_tokens: 1000000 }); };
for (let i = 0; i < 40; i++) ctx.nxCmpRun_();
ok(st().full && st().spent <= 10000 && st().spent > 5000 && big > 0, '1만 원에서 멈추지 않음: ' + st().spent + '원, ' + big + '번'); { const b0 = big; ctx.nxCmpRun_(); ok(big === b0, '한도 뒤에도 부름'); ok(!props.NX_CMP_DUE, '한도 뒤에도 깨움'); }
ok(ev('nxCmpMax_')(100000, 2000, H, false) > ev('nxCmpMax_')(60000, 2000, H, false) * 5, '긴 글 5배 값을 잡지 않음');

// ④-2 [2026-12-31] 팀마다 다섯 건씩 — 한 팀이 자리를 다 차지하지 않고, 정한 여섯 팀만
wipe(); act({ do: 'start' }); for (let i = 1; i <= 7; i++) team(i, '고객팀', '안내 글 초안'); team(1, '제휴팀', '안내 글 초안'); team(2, '법령지침팀', '조문 찾기'); team(3, '비서실', '할 일 정리');
{ const c = n => items('team').filter(x => x.team === n).length, k = act({ do: 'status' }).kinds.filter(x => /업무지시/.test(x.n)); ok(c('고객팀') === 5 && c('제휴팀') === 1 && !c('법령지침팀') && !c('비서실'), '팀마다 다섯 건이 아님: ' + JSON.stringify(items('team').map(x => x.team)));
  ok(k.length === 6 && k.every(x => x.want === 5) && k.some(x => x.n === '고객팀 업무지시' && x.got === 5), '팀마다 따로 보이지 않음: ' + JSON.stringify(k)); }

// ⑥ 실패·끊김
wipe(); preread(1); preread(2); ai = () => { throw new Error('끊김'); }; ctx.nxCmpRun_(); ok(st().spent > 0 && !st().batch && items('preread').every(x => x.st === 'fail' && !x.hold), '답을 못 받은 묶음의 돈을 세지 않음');
wipe(); preread(1); ai = () => ({ code: 529, json: { error: { message: '바쁨' } } }); ctx.nxCmpRun_(); ok(st().spent === 0 && items('preread')[0].st === 'kept', '거절된 묶음을 다시 보내려 두지 않음'); ctx.nxCmpRun_(); ctx.nxCmpRun_(); ok(items('preread')[0].st === 'fail', '실패한 묶음을 끝없이 다시 보냄');
wipe(); team(1, '고객팀', '안내'); ai = () => { cases.s1.메모 = '그 사이 고침'; return msg([{ type: 'text', text: '끝' }]); }; ctx.nxCmpRun_(); ok(/사건이 바뀌었습니다/.test(st().stop) && ev('NX_CMP_') === null, '견주는 사이 사건이 바뀌었는데 멈추지 않음'); { const n = http.length; ctx.nxCmpRun_(); ok(http.length === n, '멈춘 뒤에도 부름'); }
wipe(); team(1, '고객팀', '안내'); ev("nxCmpState_(function (s) { s.items[0].st = 'run'; s.items[0].hold = 77; s.items[0].until = 1; })"); ai = () => msg([{ type: 'text', text: '끝' }]); ctx.nxCmpRun_(); ok(st().spent >= 77, '끊긴 몫을 쓴 돈으로 세지 않음');
wipe(); queued = []; ctx.nxCmpTickIf_(); ok(!queued.length, '할 일이 없는데 맡김'); team(1, '고객팀', '안내'); delete cache.nx_cmp_gap; ctx.nxCmpTickIf_(); ctx.nxCmpTickIf_(); ok(queued.join() === 'nx_compare' && ev('BGQ_HANDLERS_').nx_compare, '10분에 한 번 맡기지 않음');

// ⑦ [2026-12-30 비용] 판단팀 시험(NexJudge.js) — 양도팀 지시 하나를 「싼 AI 준비 + 판단팀」으로 한 번 더
{
  wipe(); act({ do: 'start' }); ctx.caseProcAiLiveExec_ = liveExec; queued = [];
  const J = 'or_judge', DOC = '매매계약서 1쪽 매매대금 금 520,000,000원 잔금일 2026-03-15 매도인은 전입한 사실이 있으나 실제 거주는 다툼이 있음';
  const led = () => F[ev('ledgerFile_')('s5', true).getId()]; led().text = JSON.stringify({ rows: { 'a0.x': { v: '처음값', state: '확정' } }, log: [] }); ev('nxCmpMemo_')('s5', null);
  const err = ev('or_runNex_')({ id: '지시-9', job: J, team: '양도팀', text: '비과세 되는지 보라', out: '답 — 근거', due: '2026-12-31', pri: '보통', help: '', result: '', why: '', caseId: 's5' }, '매뉴얼', '클AP'); ok(!err, '양도팀 일감을 못 만듦: ' + err);
  let job = ev('nxJob_load_')(J); ok(job && job.base.model === S && !job.base.order.judge && !/준비를 맡는다/.test(JSON.stringify(job.messages)), '실제 양도팀 일이 바뀜');
  { const p = ev('nxChatRound_')(Object.assign(ev('nxJob_body_')(job), { __remotePrep: true })).remotePayload; ok(p.tools.filter(t => t.name === 'judge_slip').length === 1, '실제 일에 판단팀 도구가 하나 실리지 않음(12-31부터 실림)'); }
  // 먼저 한 쪽이 장부를 고치고 글을 저장하고 끝냄
  led().text = led().text.replace('처음값', '나중값'); ev('nxCmpMemo_')('s5', null);
  const pair = (u, r) => [{ role: 'assistant', content: [u] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: u.id, content: r }] }];
  job.messages = job.messages.concat(pair(use('file_read', { file: '계약서.pdf' }), DOC), pair(use('save_file_to_folder', { fileName: '앞답.md', content: '본문' }), '{"ok":true}'), pair(use('work_order', { do: 'report', result: '처음답 520,000,000원, 세금 77,777,777원' }), '{"ok":true}'));
  job.status = 'done'; job.round = 3; job.usage = { model: S, usd: 0.4 }; ev('nxJob_end_')(job);
  ok(items('judge').length === 1 && !items('team').length, '양도팀 일을 받아 적지 않음: ' + JSON.stringify(st().items)); const id = (items('judge')[0] || {}).id;
  ok(rec(id).a.bad === 1 && !/하려던 일\] [^\n]*계약서/.test(rec(id).a.text), '근거 없는 금액을 세지 않음: ' + JSON.stringify(rec(id).a));
  // 뒤에 하는 쪽
  const q = '실제 거주는 다툼이 있음', slip = (o) => use('judge_slip', Object.assign({ kind: '1', question: '거주 요건을 채웠는가', facts: [{ fact: '매매대금 520,000,000원', source: '계약서.pdf 1쪽', quote: '매매대금 금 520,000,000원' }, { fact: '거주에 다툼이 있다', source: '계약서.pdf', quote: q }] }, o));
  const f0 = ctx.caseProcNexFileText_, k0 = ctx.akReadCase_, b0 = ctx.ledgerNexBrief_; ctx.akReadCase_ = i => cases[i]; ctx.ledgerNexBrief_ = c => ({ 요약: JSON.stringify(ev('ledgerLoad_')(c.id).rows), 새로: JSON.stringify(ev('ledgerLoad_')(c.id, true).rows) }); ctx.caseProcNexFileText_ = (c, b) => ({ ok: true, 파일: b.file, 글: DOC });
  let n = 0, judged = [], back = []; wrote = []; costs = []; const stamp7 = stamp();
  const plan = [
    () => [use('file_read', { file: '계약서.pdf' }), use('file_read', { file: '앞답.md' }), use('case_ledger', { do: 'brief' }), use('ledger_read', {}), use('case_ledger', { do: 'set', path: 'a0.x', value: '9' }), use('calc_scenario', { name: 'x' }), use('case_view', { caseId: 's6' }), use('save_file_to_folder', { fileName: 'b.md', content: '글' }), use('judge_tax_relief', { group: '1세대1주택' }), use('calculate_transfer_tax', { transferPrice: 520000000, acquisitionPrice: 300000000, acquisitionDate: '2019-03-15', transferDate: '2026-03-15' })],
    () => [slip({ facts: [{ fact: '매매대금 530,000,000원', source: 'x', quote: '매매대금 금 520,000,000원' }] }), slip({ facts: [{ fact: '지은 말', source: 'x', quote: '서류에 없는 지어낸 글이다' }] }), slip({ facts: [{ fact: '잔금일은 2026-04-15', source: 'x', quote: '잔금일 2026-03-15' }] }), slip({ laws: [{ name: '법 1조', quote: '없는 조문 글을 지어냄' }] })],
    () => [slip({}), slip({ kind: '6' })],
    () => [use('work_order', { do: 'report', result: '판단을 바꿔 적음 88,888,888원' })],
    () => [use('work_order', { do: 'report', result: '결론은 이렇다. 거주 요건을 채우지 못한 것으로 본다(잠정). 둘째답 520,000,000원' })],
    () => [{ type: 'text', text: '끝' }] ];
  let seenTools = null, one = {};
  ai = (url, m, b) => {
    if (b.model !== H) { judged.push(b); return msg([{ type: 'text', text: '결론: 거주 요건을 채우지 못한 것으로 본다(잠정).\n까닭: 다툼이 있다.\n반대로 볼 점: 전입 사실.\n더 확인할 것: 관리비 내역' }], { input_tokens: 3000, output_tokens: 500 }); }
    if (n === 0) { seenTools = b.tools.map(t => t.name); one = b; } back.push(JSON.stringify(b.messages[b.messages.length - 1])); return msg((plan[n++] || plan[5])()); };
  for (let i = 0; i < 6; i++) ctx.nxCmpRun_(); Object.assign(ctx, { caseProcNexFileText_: f0, akReadCase_: k0, ledgerNexBrief_: b0 });
  ok(items('judge')[0].st === 'ready' && n === 6, '시험이 끝까지 가지 않음: ' + n + ' ' + JSON.stringify(st())); const R = rec(id);
  ok(!outside().length && stamp() === stamp7, '시험하는 동안 바뀐 것: ' + [...new Set(outside())].slice(0, 9).join(' / ')); ok(ev('ledgerLoad_')('s5').rows['a0.x'].v === '나중값', '시험 뒤 장부가 옛 사본으로 보임');
  ok(seenTools.includes('judge_slip') && /준비를 맡는다/.test(JSON.stringify(one.messages)), '준비하는 쪽에 쪽지 도구나 일하는 법이 없음');
  const r1 = back[1], r2 = back[2], r3 = back[3];
  ok(/매매대금/.test(r1) && /그 파일은 없다/.test(r1) && /이 사건만 본다/.test(r1), '서류는 읽고 앞 답·다른 사건은 막아야 함: ' + r1.slice(0, 1500)); ok(!/나중값/.test(r1) && (r1.match(/처음값/g) || []).length >= 4, '뒤에 하는 쪽이 앞 답이 적은 장부를 봄');
  ok(/산출세액\\":\d{6,}/.test(r1), '계산기가 돌지 않음: ' + r1.slice(-1500));
  ok((r2.match(/쪽지를 받지 않았다/g) || []).length === 4 && /530000000/.test(r2) && /2026-4-15/.test(r2), '틀린 쪽지를 받음: ' + r2); ok(judged.length === 2, '판단팀에 두 번 묻지 않음 ' + judged.length);
  ok(judged.length === 2 && judged.every(b => b.model === ctx.jt_model_()) && judged.every(b => !b.tools && b.messages.length === 1 && /520,000,000/.test(JSON.stringify(b)) && !/매뉴얼/.test(JSON.stringify(b))), '판단팀 요청이 어긋남');
  ok(/거주 요건을 채우지 못한/.test(r3), '판단이 돌아오지 않음'); ok(/글자 그대로 들어 있지 않다/.test(back[4]) && /88888888/.test(back[4]), '판단을 바꾼 보고를 돌려보내지 않음: ' + back[4]);
  ok(/둘째답/.test(R.b.text) && R.b.bad === 0 && !/판단팀|judge|쪽지/.test(R.a.text + R.b.text), '두 번째 답이 어긋나거나 어느 쪽인지 드러남: ' + R.b.text); ok(!R.snap && !/처음값/.test(JSON.stringify(box().kids.filter(f => f.name === 'snap.json').map(f => f.text))), '다 쓴 사본이 남음');
  { const sum = costs.reduce((s, c) => s + c.usd, 0) * ev('CASEPROC_AI_KRW_'); ok(Math.abs(sum - st().spent) < 1 && costs.every(c => c.kind === '모델 견주기'), '판단팀에 쓴 돈을 빠뜨림: ' + sum + ' / ' + st().spent); }
  // 고르신 뒤
  let a7 = act({ do: 'next' }); ok(a7.item && !leak(a7), '화면에 어느 AI인지 샘'); a7 = act({ do: 'pick', id, v: 'same' }); const k7 = act({ do: 'stop' }).kinds.filter(k => k.res)[0]; ok(k7 && /판단 자리/.test(k7.res.mB) && /2건/.test(k7.res.why[0]) && k7.res.numA === 1 && k7.res.numB === 0, '결과표가 어긋남: ' + JSON.stringify(k7));
  act({ do: 'start' }); const snap0 = box().kids.filter(f => f.name === 'snap.json').map(f => f.at).join(); ev('nxCmpSnapIf_')('양도팀', 's6', 'or_again'); ok(box().kids.filter(f => f.name === 'snap.json').map(f => f.at).join() === snap0, '한 건을 마쳤는데 또 뜸');
  ok(ev('JT_KIND_') && Object.keys(ev('JT_KIND_')).length === 10, '판단 열 가지가 아님');
}

if (require.main === module) { bad.forEach(x => console.log('✗ ' + x)); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0); }
module.exports = { bad, pass };
