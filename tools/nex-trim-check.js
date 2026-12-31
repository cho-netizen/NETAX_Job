// [2026-12-30] 넥스가 한 물음 안에서 앞 단계 결과를 잃지 않는지 — node tools/nex-trim-check.js [Code.js 자리]
//  진짜 서버 코드를 이어 돌린다: 일감 한 단계(NexJob.js nxJob_applyRes_, 되새김은 NexGate.js) → 보내기 전 다듬기(Code.js 가림·줄이기·캐시 경계). AI는 부르지 않는다(0원).
//  12-08에 결과 뒤에 되새김 한 줄을 붙이자 줄이기 장치가 단계마다 새 말씀으로 잘못 알고 앞 결과를 지웠다 → 넥스가 읽은 서류를 잃고 대화를 제값에 다시 올림.
//  앞 단계에 보낸 글이 다음 단계에 한 글자라도 바뀌면 틀림(여섯 단계마다 한 번 모아 줄일 때만 바뀔 수 있다).
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = f => fs.readFileSync(path.join(__dirname, '..', 'gs-backend', f), 'utf8');
const code = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'gs-backend', 'Code.js'), 'utf8');
const pick = (s, n, need) => { const i = s.search(new RegExp('^function ' + n + '\\(', 'm')); if (i < 0) { if (need === false) return ''; throw new Error(n + ' 없음'); } return s.slice(i, s.indexOf('\n}', i) + 3); };
let pass = 0; const bad = []; const ok = (c, m) => { if (c) pass++; else bad.push(m); };
const ctx = { console: { log() {}, error() {} }, JSON, Math, Number, String, Object, Array, RegExp, Date, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
vm.createContext(ctx);
vm.runInContext(G('NexGate.js') + '\n' + G('NexJob.js') + '\n' + pick(G('CrossCheck.js'), 'cxMask_') + '\nconst OLD_TOOL_RESULT_TRIM_THRESHOLD = 800;\n'
  + ['isStepMsg_', 'nxSeenRead_', 'trimOldToolResults_', 'aiMaskMessages_', 'aiPlainMessages_', 'aiPairServerTools_', 'withMessagesCacheBreakpoint_'].map(n => pick(code, n, n !== 'isStepMsg_')).join('\n'), ctx);
const fn = n => vm.runInContext(n, ctx);
const send = ms => fn('withMessagesCacheBreakpoint_')(fn('aiPairServerTools_')(fn('trimOldToolResults_')(fn('aiMaskMessages_')(fn('aiPlainMessages_')(ms))), true));
// 캐시 경계 표시와 글·블록 모양 차이는 AI 서버에서 같은 글이다
const norm = m => JSON.stringify({ r: m.role, c: (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content).map(b => { const x = Object.assign({}, b); delete x.cache_control; return x; }) });
const gone = s => (s.join('').match(/자\)은 생략됨/g) || []).length;

function run(len, steps, opt) {
  opt = opt || {};
  const job = { id: 'j', kind: opt.kind || 'chat', status: 'run', round: 0, maxRounds: 40, toolN: 0, base: { context: { aiPanel: 'case', linkedCase: { id: 'C1', name: '가상사건' } } }, messages: (opt.before || []).concat([{ role: 'user', content: '이 사건 처리하자' }]) };
  let prev = null; const broke = []; let last = [];
  for (let s = 1; s <= steps; s++) {
    last = send(JSON.parse(JSON.stringify(job.messages))).map(norm);
    if (prev && prev.some((x, i) => x !== last[i])) broke.push(s);
    prev = last;
    fn('nxJob_applyRes_')(job, { done: false, assistantContent: [{ type: 'text', text: s + '번째' }, { type: 'tool_use', id: 't' + s, name: 'read_drive_file', input: {} }], toolResults: [{ type: 'tool_result', tool_use_id: 't' + s, content: s + '번 서류 ' + '가'.repeat(len) }] });
  }
  return { broke, last, job, noted: JSON.stringify(job.messages).indexOf('되새김') > 0 };
}
const a = run(5000, 10);
ok(a.noted, '시험이 되새김 줄을 붙이지 않음 — 시험이 진짜 흐름과 다름');
ok(!a.broke.length, '앞 단계 글이 바뀜(5천 자 결과): ' + a.broke.join(', ') + '단계'); ok(gone(a.last) === 0, '이번 물음에서 읽은 결과가 지워짐(5천 자): ' + gone(a.last) + '개');
const b = run(9000, 20); // 결과 n개를 싣는 것은 n+1단계 — 12개·18개째에 한 번씩 모아 줄인다
ok(b.broke.join() === '13,19', '긴 결과(9천 자)를 여섯 단계마다 한 번 줄이지 않음 — 바뀐 단계: ' + b.broke.join(', ')); ok(gone(b.last) === 12, '20단계에서 줄인 결과가 12개가 아님: ' + gone(b.last));
// 새 말씀이 오면 지난 물음의 긴 결과는 예전처럼 줄인다
const c = run(5000, 2, { before: a.job.messages.concat([{ role: 'assistant', content: '마쳤습니다' }]) });
ok(gone(c.last) === 10, '새 말씀이 왔는데 지난 물음의 결과가 남음(줄인 것 ' + gone(c.last) + '/10)');
// GAS가 끝내기 전에 돌려보낸 글은 새 말씀이 아니다 — 보내는 글은 진짜 코드에서 뽑는다
const texts = (G('NexJob.js') + G('NexOrders.js')).match(/return '\[[^\]']*GAS 자동[^\]']*\]/g) || [];
ok(texts.length >= 4, 'GAS가 돌려보내는 글을 못 찾음: ' + texts.length);
texts.forEach(t => { const ms = a.job.messages.concat([{ role: 'assistant', content: '답' }, { role: 'user', content: [{ type: 'text', text: t.slice(8) + ' …' }] }]); ok(gone(send(ms).map(norm)) === 0, '돌려보낸 글을 새 말씀으로 앎: ' + t.slice(8, 40)); });
// [2026-12-31] 돈 한도 — 1.5달러면 세 단계, 2달러면 한 단계 안에 마무리하고 넥스에게 알린다
const spend = (usds, max) => { const j = { id: 'j', kind: 'chat', status: 'run', round: 0, maxRounds: max || 40, base: {}, messages: [{ role: 'user', content: '일' }] }; let tools = 0;
  for (const u of usds) { if (fn('nxJob_body_')(j).forceWrapUp) break; tools++; fn('nxJob_applyRes_')(j, { done: false, usage: { costUsd: u, model: 'O' }, assistantContent: [{ type: 'tool_use', id: 't' + tools, name: 'x', input: {} }], toolResults: [{ type: 'tool_result', tool_use_id: 't' + tools, content: '결과' }] }); }
  return { tools, wrap: fn('nxJob_body_')(j).forceWrapUp, notes: (JSON.stringify(j.messages).match(/돈 한도/g) || []).length, j }; };
let q = spend(Array(30).fill(0.04)); ok(q.tools === 30 && !q.wrap && !q.notes, '적게 쓴 일이 돈 한도에 걸림 ' + JSON.stringify([q.tools, q.notes]));
q = spend([0.8, 0.8].concat(Array(20).fill(0.02))); ok(q.tools === 5 && q.wrap && q.notes === 1, '1.5달러 뒤 세 단계가 아님 ' + JSON.stringify([q.tools, q.notes]));
q = spend([2.4].concat(Array(20).fill(0.5))); ok(q.tools === 2 && q.wrap && q.notes === 1, '2달러 뒤 한 단계가 아님 ' + JSON.stringify([q.tools, q.notes]));
q = spend([0.8, 0.8, 0.8, 0.8, 0.8]); ok(q.tools === 4 && q.wrap, '마무리하다 2달러를 넘으면 더 당김 ' + q.tools);
q = spend([3, 0.1, 0.1], 2); ok(q.j.maxRounds === 2, '원래 한도를 늘림');
// [2026-12-31] 되풀이 읽기 — 그대로 남은 글만 막는다
const RD = (id, input, name) => ({ type: 'tool_use', id, name: name || 'job_lookup', input: Object.assign({ kind: 'file_read', caseId: 'C1' }, input) }), U = t => ({ role: 'user', content: t }), A = b => ({ role: 'assistant', content: [b] }), R = (id, t, e) => ({ role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: t, is_error: e }] });
const long = '가'.repeat(900), seen = (ms, b) => !!fn('nxSeenRead_')(b, ms), F1 = { file: '계약서.pdf' }, base = [U('일'), A(RD('a', F1)), R('a', long)];
ok(seen(base, RD('z', F1)), '같은 자리를 또 읽는데 안 막음');
ok(!seen(base, RD('z', { file: '계약서.pdf', page: '2' })) && !seen(base, RD('z', { file: '등기부.pdf' })), '다른 자리·다른 서류를 막음');
ok(!seen([U('일'), A(RD('a', F1)), R('a', long, true)], RD('z', F1)) && !seen([U('일'), A(RD('a', F1)), R('a', '[이전 턴에서 도구 실행 결과 — ' + long)], RD('z', F1)), '실패했거나 지워진 결과를 보라고 함');
ok(!seen(base.concat([A({ type: 'tool_use', id: 'b', name: 'edit_drive_file', input: {} }), R('b', 'ok')]), RD('z', F1)), '고친 뒤 다시 읽기를 막음');
ok(!seen(base.concat([A({ type: 'text', text: '답' }), U('다시 봐라')]), RD('z', F1)), '새 말씀 뒤 다시 읽기를 막음');
ok(!seen(base, { type: 'tool_use', id: 'z', name: 'job_lookup', input: { kind: 'ledger', caseId: 'C1' } }), '바뀌는 장부 읽기를 막음');
if (require.main === module) { bad.forEach(x => console.log('✗ ' + x)); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0); }
module.exports = { bad, pass };
