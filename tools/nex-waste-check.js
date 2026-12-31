#!/usr/bin/env node
// [2026-12-30] 넥스 헛일 줄이기 — 사건 받은함 한 길(12-31 「한 길로 합치기」): 서류·글·물음을 한 번에, 물음은 한 번씩, 밤에는 AI 0번. AI는 가짜 답(0원)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8');
let bad = 0, good = 0; const ok = (c, t) => { if (c) good++; else { bad++; console.log('✗ ' + t); } };
const pick = (s, n) => { const i = s.indexOf('\nfunction ' + n + '('); if (i < 0) return ''; const line = s.slice(i + 1, s.indexOf('\n', i + 1)); return (line.match(/\{/g) || []).length === (line.match(/\}/g) || []).length ? line : s.slice(i + 1, s.indexOf('\n}', i) + 2); };
let NOW = Date.parse('2026-12-30T01:10:00+09:00'); const RD = Date; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const kst = (d, f) => { const k = new RD(+d + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'H' ? String(+k.slice(11, 13)) : f === 'MM-dd HH:mm' ? k.slice(5, 16).replace('T', ' ') : k.slice(0, 16).replace('T', ' '); };
const list = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; }, F = {}; let seq = 0;
const dir = () => { const d = { kids: [], getFoldersByName: () => list(d.sub ? [d.sub] : []), createFolder: () => (d.sub = dir()), getFilesByName: n => list(d.kids.filter(x => x.name === n && !x.trash)), createFile: b => file(b.n, b.t, d) }; return d; };
const file = (name, text, d) => { const f = { id: 'f' + (++seq), name, text, m: NOW, getId: () => f.id, getName: () => f.name, isTrashed: () => !!f.trash, setTrashed: v => { f.trash = v; }, getLastUpdated: () => new RD(f.m), getBlob: () => ({ getDataAsString: () => f.text }), setContent: t => { f.text = t; f.m = NOW; }, getParents: () => list([d]) }; F[f.id] = f; d.kids.push(f); return f; };
const sv = {}, led = {}, said = [], alerts = [], logs = [], tg = [], cache = {}, files = []; let nFF = 0, ai = null, nAI = 0, tools = [], bodies = [], props = {};
const ctx = vm.createContext({ console, JSON, Math, String, Number, Object, Array, RegExp, isNaN, Date: FD, HIGH_MODEL: 'O', DEFAULT_MODEL: 'S', LEDGER_DOC_ROLES_: ['기타'], caseProcAiCut_: (s, n) => String(s || '').slice(0, n), CASEPROC_TAX_LABEL_: {},
  Utilities: { formatDate: (d, z, f) => kst(d, f), newBlob: (t, m, n) => ({ t, n }) }, DriveApp: { getFileById: id => F[id] }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
  nrLockRead_: () => [], caseProcToday_: () => kst(NOW, 'yyyy-MM-dd'), awToday_: () => kst(NOW, 'yyyy-MM-dd'), caseProcNow_: () => kst(NOW), caseProcLoad_: id => JSON.parse(JSON.stringify(sv[id] || {})), caseProcPatch_: (id, fn) => { fn(sv[id] = sv[id] || {}); }, caseProcLogTo_: (o, e) => { (o.log = o.log || []).push(e); }, caseProcAlertTo_: (o, k, t) => { alerts.push([k, t]); },
  ledgerLoad_: id => JSON.parse(JSON.stringify(led[id] || { rows: {}, log: [] })), ledgerMutate_: (id, fn) => fn(led[id] = led[id] || { rows: {}, log: [] }), ledgerNexBrief_: () => ({ 요약: 'ㄱ' }),
  caseProcAiNexBase_: () => '바탕', caseProcAiMask_: s => s, caseProcAiCacheMark_: m => m, caseProcAiLiveTools_: () => ['case_status', 'file_read', 'case_files', 'ledger_read', 'case_ledger', 'close_question', 'job_lookup'].map(name => ({ name })), caseProcAiLiveExec_: (id, n, i) => { tools.push(n); return { text: '읽은 글' }; },
  caseProcAiCall_: (m, s, t, msgs, mx, ef, cm) => { if (!t) { nFF++; return { won: 5, json: '[]' }; } nAI++; bodies.push({ s, cm, t: t.map(x => x.name), q: String(msgs[0].content) }); return ai(msgs); }, caseProcAiText_: () => '', nfBgTail_: () => '', nexScreenSpec_: () => ['c', ''], awVirtual_: () => false, awCases_: () => [C], awNoticeAdd_: (...a) => { notices.push(a); }, withLockStrict_: (ms, f) => f(), CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) }, nxJob_openList_: () => [], atOn_: () => false, caseProcNexAllFiles_: () => files, tc_docText_: f => TXT[f.id] || '', docParseText_: () => null, nfc_: s => String(s), cs_teamOf_: () => '양도팀', cs_note_: (id, b) => b ? '담당자 기준' : '큰 자리', cs_logAdd_: v => { logs.push(v); }, tg_quiet_: () => false, tg_nightNote_() {}, tg_autoHead_: h => h, tg_openBtn_: () => ({}), tg_send_: t => { tg.push(t); }, work_updateCaseMust_() {}, nxJob_create_: b => { jobs.push(b); return { id: b.jobId }; }, tg_convIdFor_: () => 'v', tg_jobsAdd_() {}, tg_kickSoon_() {}, ledgerObjList_: () => ({ 물건: [] }), cpNexChatNote_: (c, t) => { said.push(t); }, aiSaveBackupPrev_() {}, cpNexWroteMark_() {}, my_getOrCreateSubfolder_: d => (d.sub = d.sub || dir()), caseProcNexFindFile_: () => null, caseProcAiSlimItems_: x => x, getAiHtmlFolder_: () => null, akReadCase_: () => C, cpPrereadAtMs_: at => RD.parse(String(at).replace(' ', 'T') + ':00+09:00') });
const TXT = {}, jobs = [], notices = [];
const C = { id: 'c1', 사건명: '가상사건', 상태: '진행', 세목: 'transfer' }, use = (name, input) => ({ type: 'tool_use', id: 'u' + (++seq), name, input }), say = (...b) => ({ json: { content: b }, won: 10 });
const aw = src('AutoWatch.js'), a = aw.indexOf('var NR_STATE_PROP_'); vm.runInContext(aw.slice(a, aw.indexOf('\nfunction nrEnsureTrigger_')), ctx);
['NexFollow.js', 'NexOrderGuard.js'].forEach(f => vm.runInContext(src(f), ctx));
const code = src('Code.js'); code.split('\n').filter(l => /^var CP_PREREAD_NEX_/.test(l)).forEach(l => vm.runInContext(l, ctx));
['cpNexQHand_', 'cpNexPrereadWake_', 'cpWatchPending_', 'cpPrereadGasSplit_', 'cpPrereadGasMark_'].forEach(n => vm.runInContext(pick(code, n), ctx));
const put = (id, name, o) => { o = Object.assign({ dir: '제출자료', text: '짧은 글 ' + id }, o); TXT[id] = o.text; files.push({ id, name, dir: o.dir, modified: NOW, size: 1000 + files.length }); sv.c1.fileChanges.push({ id, name, dir: o.dir, kind: '새', at: kst(NOW), m: NOW }); ctx.nfNote_(C, [sv.c1.fileChanges[sv.c1.fileChanges.length - 1]]); };
const Q = () => { led.c1.rows.p1 = { state: '물어볼것', turn: '넥스' }; sv.c1.remaining = [{ id: 'ledger:p1', path: 'p1', text: '취득가액', turn: '넥스', group: '서류 대조' }]; }, ask = () => { Q(); ctx.nfNoteQ_('c1'); };
const min = n => { NOW += n * 60000; }, run = () => ctx.nfRun_(NOW, 360000), box = () => JSON.parse(props.NF_FOLLOW || '{}').c1, day = d => { NOW = Date.parse(d + ':00+09:00'); };
const done = (o) => () => say(use('preread_done', Object.assign({ impact: false }, o)));
sv.c1 = { fileChanges: [], eumIn: [] }; led.c1 = { rows: {}, log: [] };

// ① 서류와 물음과 글이 함께 — AI는 한 번 깨어 모두 끝낸다
day('2026-12-30T10:00'); put('m1', '의뢰인 메모.txt'); ask(); sv.c1.eumIn.push({ mid: 'x', at: NOW, t: '배우자 명의 주택이 하나 있습니다', v: '관련' });
run(); ok(!nAI && box(), '20분을 기다리지 않음'); min(21);
{ let k = 0; ai = () => k++ ? done({ impact: true, line: '새 주택이 있습니다' })() : say(use('case_ledger', { do: 'set', path: 'p1', value: '5억', quote: 'ㄱ' }), use('close_question', { itemIds: ['ledger:p1'], decision: 'done' })); }
let r = run(); ok(nAI === 2 && bodies[0].q.includes('의뢰인 메모') && bodies[0].q.includes('짧은 글 m1') && bodies[0].q.includes('ledger:p1') && bodies[0].q.includes('배우자 명의 주택'), '한 번에 싣지 않음 ' + nAI + ' ' + r);
ok(!box() && sv.c1.fileChanges[0].nexSeen && sv.c1.eumIn[0].seen && sv.c1.nexRead.m1, '본 것으로 적지 않음');
ok(logs.length === 1 && logs[0].team === '양도팀' && logs[0].end === '여쭘' && logs[0].work === '일' && logs[0].won === 20, '주간 통계에 적지 않음 ' + JSON.stringify(logs)); ok(bodies[0].cm.team === '양도팀' && /담당자 기준/.test(bodies[0].s), '담당 팀 비용·기준이 아님');
ok(tg.length === 1 && said.length === 1 && alerts.length === 1, '알림 한 줄이 아님'); ok(!bodies[0].t.some(t => /case_status|ledger_read|job_lookup/.test(t)) && bodies[0].t.includes('case_ledger'), '도구: ' + bodies[0].t);

// ② 같은 물음은 새 서류가 없으면 다시 풀지 않고 세무사님 차례로 · 3시간·하루 두 번
nAI = 0; ai = done(); min(200); ask(); min(21); run(); ok(nAI === 0 && led.c1.rows.p1.turn === '세무사님' && !box(), '같은 물음을 새 서류 없이 다시 풂');
put('m2', '메모2.txt'); ask(); min(21); run(); ok(nAI === 1 && bodies[bodies.length - 1].q.includes('ledger:p1') && led.c1.rows.p1.turn === '세무사님', '새 서류가 왔는데 물음을 다시 보지 않거나, 못 푼 것이 세무사님 차례로 가지 않음');
sv.c1.remaining = []; min(200); put('m3', '메모3.txt'); min(21); run(); ok(nAI === 1 && box(), '하루 두 번을 넘김');
put('h1', '양도소득세 과세예고통지서.pdf'); min(4); run(); ok(nAI === 2 && bodies[bodies.length - 1].q.includes('메모3'), '급한 서류를 바로 보지 않거나 쌓인 것을 함께 보지 않음');
ok(!bodies[bodies.length - 1].t.includes('case_ledger'), '물음이 없는데 장부에 적는 도구가 열림');

// ③ 막는 장치 — 대표만 하실 일
day('2026-12-31T09:00'); tools = []; put('m4', '메모4.txt'); min(21); { let k = 0; ai = () => k++ ? done()() : say(use('job_lookup', { action: 'x' }), use('work_order', { do: 'x' }), use('screen_action', { action: 'eum_send' })); } let was = nAI; run();
ok(nAI === was + 2 && !tools.includes('screen_action'), '대표만 하실 일을 막지 않음 ' + tools);

// ④ AI 회사 오류 — 한 시간 뒤 다시, 세 번까지. 못 본 서류는 ⚠로 남는다
min(200); put('m5', '메모5.txt'); min(21); ai = () => ({ error: '529' }); nAI = 0; logs.length = 0; for (let i = 0; i < 8; i++) { run(); min(61); }
ok(nAI === 3 && !box() && sv.c1.nexRead.m5.unread && logs.length === 1 && logs[0].end === '멈춤', '오류 뒤 되풀이 ' + nAI + JSON.stringify(logs));

// ⑤ 밤 — AI 0번, 받은함에 넣기만
files.push({ id: 'rv', name: '종합검토서.md', dir: '보고서', modified: NOW - 86400000, size: 5 }); sv.c1.fileFp = { rv: { n: '종합검토서.md', d: '보고서', m: NOW - 86400000 } }; F.rv = { getBlob: () => ({ getDataAsString: () => '# 검토서\n\n결론.' }), getParents: () => list([]) };
day('2027-01-01T02:00'); led.c1.log.push({ by: '세무사님', what: '값 정함', path: 'price', detail: '5억', at: kst(NOW - 7200000) }); nAI = nFF = 0; jobs.length = 0;
props.nx_last_use = String(NOW - 600000); ctx.nrNightTickBody_(); ok(!box(), '쓰시는 중인데 돎'); props.nx_last_use = String(NOW - 3600000); ctx.nrNightTickBody_();
ok(box() && box().set === 1 && !nAI && !nFF && !jobs.length, '밤 모으기: ' + JSON.stringify(box()) + nAI); const st = ctx.nrStatus_; ok(JSON.parse(props.nr_state).end && !notices.length, '하룻밤 한 바퀴가 끝나지 않음');
min(21); run(); ok(jobs.length === 1 && /price — 5억/.test(jobs[0].messages[0].content) && !nAI, '정하신 값이 검토서 일감 하나로 가지 않음 ' + jobs.length);
delete props.nr_state; ctx.nrNightTickBody_(); ok(!box(), '넘긴 값을 다시 넣음');
led.c1.log.push({ by: '세무사님', what: '값 정함', path: 'date', at: kst(NOW + 60000) }); sv.c1.fileFp.p = { n: '납부서_가상.pdf', d: '' }; delete props.nr_state; ctx.nrNightTickBody_(); ok(!box(), '신고를 이미 낸 사건을 정하신 값만으로 다시 고침');

// ⑥ 일감이 끝나면 함께 맡긴 물음은 세무사님 차례로
Q(); sv.c1.nexFollow = { runs: [{ job: 'J', qs: [{ id: 'ledger:p1', path: 'p1' }] }] }; ctx.nfQDone_('c1', { id: 'J', status: 'error' }); ok(led.c1.rows.p1.turn === '넥스', '멈춘 일의 물음을 넘김'); ctx.nfQDone_('c1', { id: 'J', status: 'done' }); ok(led.c1.rows.p1.turn === '세무사님', '남은 물음이 세무사님 차례로 가지 않음');
// ⑦ 「지금 맡기기」
delete props.NF_FOLLOW; delete props.NF_FOLLOW_LAST; sv.c1.remaining = []; files.length = 0; let nw = ctx.nfNow_('c1'); ok(nw.ok && !nw.started && !nw.read && nw.why && !box(), '볼 것이 없는데 맡김 ' + JSON.stringify(nw)); put('m6', '메모6.txt'); ai = done(); nAI = 0; for (const k in cache) delete cache[k]; nw = ctx.nfNow_('c1'); ok(nw.read && nAI === 1, '지금 맡기기 ' + JSON.stringify(nw));
console.log('\n' + (bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + good); process.exit(bad ? 1 : 0);
