// [2026-12-30 가-3] 넥스 모델 5.6 — node tools/nex-model-check.js   (AI는 부르지 않는다, 0원)
//  ① 모델 이름이 한곳에만 있는지(서버 Code.js, 화면 aichat.html이 서버와 같은지) ② 비용 셈 ③ 저장된 옛 모델 바꾸기
//  ④ 여러 단계를 진짜 서버 코드로 이어 돌려, 앞 단계에 보낸 대화·지시문·도구가 다음 단계에 그대로인지.
//    5.6은 생각 블록 앞의 대화가 바뀐 채 되보내면 400으로 멈춘다 — 예전엔 화면 상태 글이 단계마다 맨 끝으로 옮겨 다녀 두 번째 단계부터 멈출 모양이었다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const GS = path.join(__dirname, '..', 'gs-backend'), G = f => fs.readFileSync(path.join(GS, f), 'utf8');
let pass = 0; const bad = []; const ok = (c, m) => { if (c) pass++; else bad.push(m); };
const code = G('Code.js'), html = G('manage/aichat.html');

const ctx = { console: { log() {}, error() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  Utilities: { formatDate: () => '2026-12-30', sleep() {} } };
vm.createContext(ctx);
[code, G('NexGate.js'), G('NexJob.js'), G('CrossCheck.js')].forEach(s => vm.runInContext(s, ctx));
vm.runInContext("DRIVE_TOOLS = [{ name: 'read_drive_file', description: 'x', input_schema: { type: 'object' } }]; ai_recordUsage_ = aiCostLog_ = function () {}; nxGateStep_ = function () { return '[되새김]'; }; job_findCase_ = function () { return null; }; getClientActionTools_ = function () { return []; };", ctx);
const ev = s => vm.runInContext(s, ctx);
const M = ev('MODEL_CONFIG'), MID = ev('DEFAULT_MODEL'), HIGH = ev('HIGH_MODEL');

// ① 이름
ok(M[MID] && M[HIGH], '서버가 쓰는 모델이 비용표에 없음: ' + MID + ' · ' + HIGH);
fs.readdirSync(GS).filter(f => /\.js$/.test(f)).forEach(f => {
  let s = G(f); if (f === 'Code.js') s = s.replace(/const MODEL_CONFIG = \{[\s\S]*?\n\};/, '').replace(/^const (DEFAULT|HIGH|LIGHT)_MODEL = .*$/gm, '');
  s.split('\n').forEach((l, i) => { if (/['"]claude-(sonnet|opus)-\d[\d-]*['"]/.test(l.replace(/\/\/.*$/, ''))) bad.push(f + ' ' + (i + 1) + '줄에 모델 이름이 따로 적혀 있음 — Code.js DEFAULT_MODEL·HIGH_MODEL을 쓸 것'); });
});
const hv = n => (new RegExp(n + " = '([^']+)'").exec(html) || [])[1];
ok(hv('NXAI_MID_MODEL') === MID && hv('NXAI_HIGH_MODEL') === HIGH, '화면 모델(' + hv('NXAI_MID_MODEL') + ' · ' + hv('NXAI_HIGH_MODEL') + ')이 서버(' + MID + ' · ' + HIGH + ')와 다름');
[MID, HIGH].forEach(m => ok(html.indexOf('<option value="' + m + '">') !== -1, '화면 모델 목록에 없음: ' + m));

// ② 비용 — 100만 토큰씩, 공식 가격표(달러)
const cost = (m, u) => Math.round(ev('buildClaudeUsageInfo_')({ content: [], usage: u }, M[m], m, null, { noLog: true }).costUsd * 1e4) / 1e4;
const U = { input_tokens: 1e6, output_tokens: 1e6, cache_read_input_tokens: 1e6, cache_creation_input_tokens: 2e6, cache_creation: { ephemeral_1h_input_tokens: 1e6 } };
ok(cost('claude-sonnet-5-6', U) === 2 + 10 + 0.1 + 2.5 + 4, 'Sonnet 5.6 비용: ' + cost('claude-sonnet-5-6', U));
ok(cost('claude-opus-5-6', U) === 4 + 20 + 0.2 + 5 + 8, 'Opus 5.6 비용: ' + cost('claude-opus-5-6', U));
ok(cost('claude-sonnet-5-5', { cache_read_input_tokens: 1e6 }) === 0.1, 'Sonnet 5.5 받아 둔 글 값');
ok(cost('claude-haiku-5-5', { input_tokens: 1e5, output_tokens: 1e5 }) === 0.06 && cost('claude-haiku-5-5', { input_tokens: 1e5, output_tokens: 1e5, cache_read_input_tokens: 1e5 }) === 0.305, 'Haiku 5.5 10만 토큰 넘을 때 5배');

// ③ 저장된 옛 모델
const h0 = html.indexOf('var NXAI_MID_MODEL'), h1 = html.indexOf('var NXAI_DEFAULT_SETTINGS'), sc = {};
vm.createContext(sc); vm.runInContext(html.slice(h0, h1), sc);
const mv = p => sc.nxAiNewModels_(p);
ok(mv({ model: 'claude-sonnet-5', advisorModel: 'claude-opus-4-8' }).model === MID && mv({ advisorModel: 'claude-opus-4-8' }).advisorModel === HIGH, '저장된 옛 모델을 새 모델로 바꾸지 않음');
ok(mv({ model: 'auto' }).model === 'auto' && mv({ model: 'claude-haiku-5-5' }).model === 'claude-haiku-5-5', '자동·하이쿠 고정까지 바꿈');
ok(mv({ model: 'claude-sonnet-5', m56: 1 }).model === 'claude-sonnet-5', '바꾼 뒤 직접 고르신 것까지 덮음');

// ④ 여러 단계
const eff = Object.assign({ key: 'medium' }, ev('EFFORT_MAP').medium);
const norm = m => JSON.stringify({ r: m.role, c: (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content).map(b => { const x = Object.assign({}, b); delete x.cache_control; return x; }) });
const strip = a => JSON.stringify(a, (k, v) => k === 'cache_control' ? undefined : v);
function run(model, steps, o) {
  o = o || {};
  const job = { id: 'j', kind: 'chat', status: 'run', round: 0, maxRounds: 40, toolN: 0, base: { context: { aiPanel: 'tab' } }, messages: (o.before || []).concat([{ role: 'user', content: '이 사건 처리하자' }]) };
  let prev = null, last = null; const broke = [], sent = [];
  for (let s = 1; s <= steps; s++) {
    const body = JSON.parse(JSON.stringify(ev('nxJob_body_')(job))); body.dynLog = job.dynLog; body.__remotePrep = true;
    if (o.wrapAt === s) body.forceWrapUp = true;
    const r = ev('callClaude')(body, model, M[model], eff, 8000, { static: '지시', dynamic: o.dyn ? o.dyn(s) : '화면 상태' }, 'k');
    last = r; sent.push(r);
    const now = r.remotePayload.messages.map(norm);
    if (prev && (prev.m.some((x, i) => x !== now[i]) || prev.s !== strip(r.remotePayload.system) || prev.t !== strip(r.remotePayload.tools))) broke.push(s);
    prev = { m: now, s: strip(r.remotePayload.system), t: strip(r.remotePayload.tools) };
    const ms = r.remotePayload.messages; // 대화 중간 지시의 자리 규칙 — 어기면 400
    ms.forEach((m, i) => { if (m.role === 'system' && (i === 0 || ms[i - 1].role !== 'user' || (i + 1 < ms.length && ms[i + 1].role !== 'assistant'))) bad.push(model + ' ' + s + '단계: 대화 중간 지시 자리가 틀림'); });
    job.dynLog = JSON.parse(JSON.stringify(job.dynLog)); // 일감 파일에 저장했다 다시 읽는 것과 같게
    ev('nxJob_applyRes_')(job, { done: false, assistantContent: [{ type: 'thinking', thinking: '', signature: 's' + s }, { type: 'tool_use', id: 't' + s, name: 'read_drive_file', input: {} }], toolResults: [{ type: 'tool_result', tool_use_id: 't' + s, content: s + '번 결과' }] });
  }
  return { broke, last, sent };
}
const has = (r, t) => JSON.stringify(r.last.remotePayload.messages).split(t).length - 1;
['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-sonnet-5-5', 'claude-haiku-5-5'].forEach(m => {
  const a = run(m, 8);
  ok(!a.broke.length, m + ': 앞 단계에 보낸 것이 바뀜 — ' + a.broke.join(', ') + '단계'); ok(has(a, '화면 상태 — 참고') === 1, m + ': 화면 상태 글이 하나가 아님');
  const b = run(m, 8, { dyn: s => s < 4 ? '처음 화면' : '사건을 이은 뒤' });
  ok(!b.broke.length, m + ': 화면 상태가 바뀔 때 앞 글까지 바뀜 — ' + b.broke.join(', ') + '단계'); ok(has(b, '처음 화면') === 1 && has(b, '사건을 이은 뒤') === 1, m + ': 바뀐 화면 상태를 한 번 덧붙이지 않음');
  const c = run(m, 3, { before: [{ role: 'user', content: '앞 물음' }, { role: 'assistant', content: '앞 답' }] });
  ok(!c.broke.length && !/화면 상태/.test(JSON.stringify(c.last.remotePayload.messages.slice(0, 2))), m + ': 화면 상태 글이 지난 물음에 붙음');
  const bind = !!M[m].bind, p = c.last.remotePayload.thinking, h = /thinking-binding-controls-2026-08-01/.test(c.last.remoteBeta);
  ok(bind === !!(p && p.block_binding && p.block_binding.prefix_mismatch_behavior === 'drop_block') && bind === h, m + ': 멈춤 막는 장치가 ' + (bind ? '빠짐' : '필요 없는데 붙음'));
});
ok(/5-6$/.test(MID) ? M[MID].bind && M[HIGH].bind : true, '5.6인데 비용표에 bind가 없음');
{ // Sonnet 5.6 — 화면 상태 글은 말씀 앞에
  const q = run('claude-sonnet-5-6', 1).last.remotePayload.messages[0];
  ok(q.role === 'user' && /화면 상태/.test(q.content[0].text) && /이 사건 처리하자$/.test(q.content[1].text), 'Sonnet 5.6: 화면 상태 글이 말씀 앞에 없음');
}
{ // 단계 한도 마무리·조언 모델 짝
  const w = run('claude-sonnet-5-6', 3, { wrapAt: 3 });
  ok(w.last.remotePayload.tools.length === 0 && !!w.last.remotePayload.thinking.block_binding, '마무리 단계에 멈춤 막는 장치가 빠짐');
  const adv = (m, a) => ev('callClaude')({ messages: [{ role: 'user', content: 'x' }], enableAdvisor: true, advisorModel: a, __remotePrep: true }, m, M[m], eff, 8000, { static: '지', dynamic: '' }, 'k').remotePayload.tools.filter(t => t.name === 'advisor')[0].model;
  ok(adv(MID, 'claude-opus-4-8') === HIGH && adv(HIGH, 'claude-sonnet-5-6') === HIGH && adv(MID, undefined) === HIGH && adv(MID, 'claude-fable-5') === 'claude-fable-5', '조언 모델 짝이 맞지 않음(400)');
}
if (require.main === module) { bad.forEach(x => console.log('✗ ' + x)); console.log((bad.length ? '실패 ' + bad.length + ' · ' : '') + '통과 ' + pass); process.exit(bad.length ? 1 : 0); }
module.exports = { bad, pass };
