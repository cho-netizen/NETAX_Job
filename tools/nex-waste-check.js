#!/usr/bin/env node
// [2026-12-30] 넥스 헛일 줄이기 — 밤 검토서 이어 하기·바뀐 것 거르기, 물음 풀기 한 번씩. AI는 가짜 답(0원)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), src = f => fs.readFileSync(path.join(G, f), 'utf8');
let bad = 0, good = 0; const ok = (c, t) => { if (c) good++; else { bad++; console.log('✗ ' + t); } };
const pick = (s, n) => { const i = s.indexOf('\nfunction ' + n + '('); if (i < 0) return ''; const line = s.slice(i + 1, s.indexOf('\n', i + 1)); return (line.match(/\{/g) || []).length === (line.match(/\}/g) || []).length ? line : s.slice(i + 1, s.indexOf('\n}', i) + 2); };
let NOW = Date.parse('2026-12-30T01:10:00+09:00'); const RD = Date; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const kst = (d, f) => { const k = new RD(+d + 9 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? k.slice(0, 10) : f === 'H' ? String(+k.slice(11, 13)) : f === 'MM-dd HH:mm' ? k.slice(5, 16).replace('T', ' ') : k.slice(0, 16).replace('T', ' '); };
const list = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; }, F = {}; let seq = 0;
const dir = () => { const d = { kids: [], getFoldersByName: () => list(d.sub ? [d.sub] : []), createFolder: () => (d.sub = dir()), getFilesByName: n => list(d.kids.filter(x => x.name === n && !x.trash)), createFile: b => file(b.n, b.t, d) }; return d; };
const file = (name, text, d) => { const f = { id: 'f' + (++seq), name, text, m: NOW, getId: () => f.id, getName: () => f.name, isTrashed: () => !!f.trash, setTrashed: v => { f.trash = v; }, getLastUpdated: () => new RD(f.m), getBlob: () => ({ getDataAsString: () => f.text }), setContent: t => { f.text = t; f.m = NOW; }, getParents: () => list([d]) }; F[f.id] = f; d.kids.push(f); return f; };
const sv = {}, led = {}, said = []; let ai = null, nAI = 0, tools = [], bodies = [], props = {};
const ctx = vm.createContext({ console, JSON, Math, String, Number, Object, Array, RegExp, isNaN, Date: FD, HIGH_MODEL: 'O', DEFAULT_MODEL: 'S', LEDGER_DOC_ROLES_: ['기타'], caseProcAiCut_: (s, n) => String(s || '').slice(0, n), CASEPROC_TAX_LABEL_: {},
  Utilities: { formatDate: (d, z, f) => kst(d, f), newBlob: (t, m, n) => ({ t, n }) }, DriveApp: { getFileById: id => F[id] }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
  nrLockRead_: () => [], caseProcToday_: () => kst(NOW, 'yyyy-MM-dd'), awToday_: () => kst(NOW, 'yyyy-MM-dd'), caseProcNow_: () => kst(NOW), caseProcLoad_: id => JSON.parse(JSON.stringify(sv[id] || {})), caseProcPatch_: (id, fn) => { fn(sv[id] = sv[id] || {}); }, caseProcLogTo_: (o, e) => { (o.log = o.log || []).push(e); }, caseProcAlertTo_() {},
  ledgerLoad_: id => JSON.parse(JSON.stringify(led[id] || { rows: {}, log: [] })), ledgerMutate_: (id, fn) => fn(led[id] = led[id] || { rows: {}, log: [] }), ledgerNexBrief_: () => ({ 요약: 'ㄱ' }),
  caseProcAiNexBase_: () => '바탕', caseProcAiMask_: s => s, caseProcAiCacheMark_: m => m, caseProcAiLiveTools_: () => ['case_status', 'file_read', 'ledger_read', 'case_ledger'].map(name => ({ name })), caseProcAiLiveExec_: (id, n, i) => { tools.push(n + ':' + (i.file || (i.files || []).join(','))); return { text: '읽은 글' }; },
  caseProcAiCall_: (m, s, t, msgs) => { nAI++; bodies.push({ t: t.map(x => x.name), msgs: JSON.parse(JSON.stringify(msgs)) }); return ai(msgs); }, caseProcAiText_: () => '', nfBgTail_: () => '', awVirtual_: () => false, cpNexChatNote_: (c, t) => { said.push(t); }, aiSaveBackupPrev_() {}, cpNexWroteMark_() {}, my_getOrCreateSubfolder_: d => (d.sub = d.sub || dir()), caseProcNexFindFile_: () => null, caseProcAiSlimItems_: x => x, getAiHtmlFolder_: () => null, akReadCase_: () => C, cpPrereadAtMs_: at => RD.parse(String(at).replace(' ', 'T') + ':00+09:00') });
const all = src('AutoWatch.js'), a = all.indexOf('var NR_READ_TOOLS_'), nr = all.slice(a, all.indexOf('\nfunction ', all.indexOf('\nfunction nrTick_') + 10));
vm.runInContext(src('NexFollow.js'), ctx); vm.runInContext(nr, ctx);
['cpNexQHand_', 'cpNexQuestionWake_'].forEach(n => vm.runInContext(pick(src('Code.js'), n), ctx));
const C = { id: 'c1', 사건명: '가상사건', 상태: '진행', 세목: 'transfer' }, use = (name, input) => ({ json: { content: [{ type: 'tool_use', id: 'u' + (++seq), name, input }] }, won: 10 });
const D = dir(), rv = file('종합검토서.md', '# 검토서\n\n결론은 조건부.\n\n끝.', D); rv.m = NOW - 86400000;
const snap = ctx.nrSnapRead_; const run = ms => ctx.nrReviewCase_(C, [rv.id], NOW + ms);
const chg = (name, d, o) => Object.assign({ id: 'x' + (++seq), name, dir: d, kind: '새', at: kst(NOW - 3600000), m: 1 }, o);

// ① 바뀐 것 — 결론을 바꿀 만한 셋만
sv.c1 = { fileChanges: [chg('건축물대장_1.pdf', '확보자료'), chg('설명서.pdf', '보고서_외부')], eumIn: [{ mid: 1, at: NOW - 1000, t: '내일 방문하겠습니다' }] };
led.c1 = { rows: {}, log: [{ by: '넥스', what: '값 정함', path: 'a', at: kst(NOW) }, { by: '계산', what: '값 정함', path: 'b', at: kst(NOW) }, { by: 'GAS', what: '법령 개정 영향', at: kst(NOW) }] };
let r = run(400000); ok(r.skipped && nAI === 0, '넥스 기록·계산·법령·대장·방문 글만으로 비싼 AI를 부름 ' + JSON.stringify(r));
sv.c1.fileChanges.push(chg('취득계약서.pdf', '제출자료')); led.c1.log.push({ by: '세무사님', what: '값 정함', path: 'price', detail: '5억', at: kst(NOW) }); sv.c1.eumIn.push({ mid: 2, at: NOW - 900, t: '다른 가구원이 소유한 주택은 없습니다' });
ok(ctx.nrChanges_(C, [rv.id], NOW - 86400000).length === 3, '새 서류·세무사님 값·사실 글을 바뀐 것으로 세지 않음');
{ const x = sv.c1.fileChanges[2]; sv.c1.nexFollow = { runs: [{ ids: [x.id + '@1'] }] }; ok(ctx.nrChanges_(C, [], NOW - 86400000).length === 2, '낮에 이미 이어 한 서류를 밤에 또 봄'); delete sv.c1.nexFollow; }
sv.c1.fileFp = { p: { n: '납부서_가상.pdf', d: '' } }; r = run(400000); ok(/신고를 이미/.test(r.skipped || '') && nAI === 0, '신고를 낸 사건을 밤에 봄'); sv.c1.fileFp = { p: { n: '납부서_취득세.pdf', d: '제출자료' } };

// ② 시간이 모자라면 하던 자리에서 잇는다
ai = msgs => { NOW += 60000; return use('ledger_read', {}); };
r = run(150000); ok(r.more && nAI === 2, '첫 틱: ' + JSON.stringify(r) + nAI); ok(tools.some(t => /file_read:.*취득계약서/.test(t)) && /GAS가 미리 읽어 둔 것/.test(bodies[0].msgs[0].content), '새 서류를 GAS가 먼저 읽어 싣지 않음'); ok(!bodies[0].t.includes('case_status'), '느린 현황 도구가 남음');
ok(!(sv.c1.nightReview || {})[rv.id], '끝나지 않았는데 끝낸 것으로 적음');
NOW += 1800000; const n1 = nAI, had = bodies[n1 - 1].msgs.length; ai = () => use('review_edit', { fileId: rv.id, edits: [{ find: '결론은 조건부.', replace: '결론은 비과세. (2026-12-30 밤 갱신: 전 조건부 → 지금 비과세)' }], summary: '비과세로' });
let step = 0; const first = ai; ai = m => (step++ ? use('review_edit', { fileId: rv.id, edits: [{ find: '결론은 조건부.', replace: '결론은 비과세.' }], summary: '조건부 → 비과세' }) : first(m));
r = run(400000); ok(r.saved === 1 && nAI === n1 + 2 && bodies[n1].msgs.length > had, '둘째 틱이 앞에서 이어지지 않음 ' + JSON.stringify(r));
ok(/결론은 비과세\.\n/.test(rv.text) && !/밤 갱신/.test(rv.text), '검토서에 고친 흔적이 남음: ' + rv.text); ok(said.length === 1 && /조건부 → 비과세/.test(said[0]), '무엇이 바뀌었는지 대화에 없음');
ok(!D.sub.kids.some(x => /밤이어하기/.test(x.name) && !x.trash), '끝난 뒤 이어 하기 기록이 남음'); NOW += 86400000; r = run(400000); ok(r.skipped && nAI === n1 + 2, '고친 뒤 같은 것으로 다시 봄');

// ③ 세 번 나눠도 안 끝나면 그만두고 알린다 · AI 회사 오류도 잇는다
NOW += 60000; sv.c1.fileChanges.push(chg('등기부.pdf', '제출자료', { at: kst(NOW) })); ai = () => ({ error: '529' }); r = run(400000); ok(r.more, '오류에 하던 것을 버림');
ai = () => { NOW += 200000; return use('ledger_read', {}); }; for (let i = 0; i < 2; i++) { NOW += 1800000; r = run(200000); ok(r.more, i + ' 이어지지 않음'); }
const n3 = nAI; NOW += 1800000; r = run(400000); ok(/그만둠/.test(r.error || '') && nAI === n3, '세 번을 넘겨 또 부름 ' + JSON.stringify(r)); NOW += 1800000; r = run(400000); ok(r.skipped && nAI === n3, '그만둔 뒤 같은 것으로 다시 부름');

// ④ 물음 풀기 — 한 번, 새 서류가 오면 한 번 더, 못 풀면 세무사님 차례
nAI = 0; const Q = () => { led.c1.rows = { p1: { state: '물어볼것', turn: '넥스' } }; sv.c1.remaining = [{ id: 'ledger:p1', path: 'p1', text: '취득가액', turn: '넥스', group: '서류 대조' }]; };
Q(); ai = () => use('questions_done', { closed: 0, set: 0, handed: 1, line: '' }); r = ctx.cpNexQuestionWake_(C, {}); ok(r.ok && nAI === 1 && led.c1.rows.p1.turn === '세무사님', '못 푼 물음이 세무사님 차례로 가지 않음 ' + JSON.stringify(r));
Q(); r = ctx.cpNexQuestionWake_(C, {}); ok(nAI === 1 && r.skipped && led.c1.rows.p1.turn === '세무사님', '같은 물음을 새 서류 없이 다시 풂');
NOW += 600000; sv.c1.fileChanges.push(chg('계약서2.pdf', '제출자료', { at: kst(NOW) })); Q(); ctx.cpNexQuestionWake_(C, {}); ok(nAI === 2, '새 서류가 왔는데 다시 풀지 않음');
Q(); ctx.cpNexQuestionWake_(C, { force: true }); ok(nAI === 3, '세무사님이 시키신 물음 풀기가 막힘');
console.log('\n' + (bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + good); process.exit(bad ? 1 : 0);
