// 넥스 대화 Cloud Run 흉내 시험 — node test.js
//  가짜 Claude(흘려보내기 SSE)·가짜 job 서버를 이 컴퓨터에 띄우고 /talk 을 실제로 불러 본다.
'use strict';
const http = require('http');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));

// ---- 가짜 Claude ----
let claudeMode = 'ok', claudeCalls = [];
function sse(res, events) { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); for (const [ev, d] of events) res.write('event: ' + ev + '\ndata: ' + JSON.stringify(d) + '\n\n'); res.end(); }
function msgEvents(blocks, stop) {
  const ev = [['message_start', { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0, cache_read_input_tokens: 5 } } }]];
  blocks.forEach((b, i) => {
    if (b.type === 'text') {
      ev.push(['content_block_start', { type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }]);
      for (const piece of b.pieces) ev.push(['content_block_delta', { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: piece } }]);
    } else {
      ev.push(['content_block_start', { type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } }]);
      ev.push(['content_block_delta', { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }]);
    }
    ev.push(['content_block_stop', { type: 'content_block_stop', index: i }]);
  });
  ev.push(['message_delta', { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 7 } }]);
  ev.push(['message_stop', { type: 'message_stop' }]);
  return ev;
}
const fakeClaude = http.createServer((req, res) => {
  let s = ''; req.on('data', d => s += d); req.on('end', () => {
    const body = JSON.parse(s);
    claudeCalls.push({ headers: req.headers, body: body });
    if (claudeMode === 'bad') { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: '나쁜 요청' } })); }
    if (claudeMode === 'slow') { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write('event: message_start\ndata: ' + JSON.stringify(msgEvents([], 'end_turn')[0][1]) + '\n\n'); return; } // 끝나지 않음
    const n = body.messages.length;
    if (n === 1) sse(res, msgEvents([{ type: 'text', pieces: ['장부를 ', '보겠습니다.'] }, { type: 'tool_use', id: 'tu1', name: 'case_ledger', input: { do: 'brief' } }], 'tool_use'));
    else sse(res, msgEvents([{ type: 'text', pieces: ['답은 ', '이렇습니다.'] }], 'end_turn'));
  });
});

// ---- 가짜 job 서버 ----
let gasMode = 'ok', gasLog = [], stepN = 0, againOnce = false;
const basePayload = { model: 'claude-sonnet-5', max_tokens: 1000, system: [{ type: 'text', text: '지시' }], tools: [{ name: 'case_ledger', description: 'x', input_schema: { type: 'object' } }], messages: [{ role: 'user', content: '물음' }] };
const fakeGas = http.createServer((req, res) => {
  let s = ''; req.on('data', d => s += d); req.on('end', () => {
    const b = JSON.parse(s); gasLog.push(b);
    const out = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (b._idt !== 'TOKEN') return out({ error: '인증 실패' });
    if (b.action === 'nxtalk_begin') {
      if (gasMode === 'closed') return out({ fallback: true, why: '이번 달 무료 몫 90%' });
      stepN = 0; return out({ ok: true, payload: basePayload, beta: 'web-fetch-2025-09-10', key: 'sk-test', snap: { id: b.id, status: 'run', round: 0 } });
    }
    if (b.action === 'nxtalk_step') {
      if (againOnce) { againOnce = false; return out({ payload: basePayload, again: true }); }
      stepN++;
      if (b.result.status !== 200) return out({ done: true, snap: { status: 'error', error: b.result.json.error.message } });
      if (stepN === 1) return out({ payload: Object.assign({}, basePayload, { messages: basePayload.messages.concat([{ role: 'assistant', content: b.result.json.content }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu1', content: '{}' }] }]) }), snap: { status: 'run', round: 1, doing: '장부 보기' } });
      return out({ done: true, snap: { status: 'done', round: 2, reply: b.result.json.content[0].text } });
    }
    if (b.action === 'nxtalk_release') return out({ ok: true });
    out({ error: '모름' });
  });
});

async function talk(port, body, abortAfterMs) {
  const ac = new AbortController();
  if (abortAfterMs) setTimeout(() => ac.abort(), abortAfterMs);
  const lines = [];
  try {
    const r = await fetch('http://127.0.0.1:' + port + '/talk', { method: 'POST', body: JSON.stringify(body), headers: { Origin: 'https://job.netax.kr' }, signal: ac.signal });
    const txt = await r.text();
    txt.split('\n').filter(Boolean).forEach(l => lines.push(JSON.parse(l)));
    return { status: r.status, lines, cors: r.headers.get('access-control-allow-origin') };
  } catch (e) { return { aborted: true, lines }; }
}

(async () => {
  const cp = await listen(fakeClaude), gp = await listen(fakeGas);
  process.env.GAS_URL = 'http://127.0.0.1:' + gp + '/exec';
  process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:' + cp;
  process.env.FAKE_ID_TOKEN = 'TOKEN';
  const { server } = require('./server.js');
  const sp = await listen(server);

  // 1) 보통 — 두 단계, 글자가 흘러나오고 끝에 done
  let r = await talk(sp, { id: 'j1', ticket: 'T1' });
  const text = r.lines.filter(l => l.t === 'text').map(l => l.d).join('');
  ok(r.status === 200 && r.cors === 'https://job.netax.kr', '보통: 200·출처 허용');
  ok(text === '장부를 보겠습니다.답은 이렇습니다.', '보통: 흘러나온 글자 ' + text);
  ok(r.lines[r.lines.length - 1].t === 'done' && r.lines[r.lines.length - 1].snap.reply === '답은 이렇습니다.', '보통: 끝은 done·답');
  ok(r.lines.some(l => l.t === 'snap' && l.snap.doing === '장부 보기'), '보통: 단계 사이 진행(snap)');
  const st1 = gasLog.filter(g => g.action === 'nxtalk_step')[0];
  ok(st1 && st1.result.status === 200 && st1.result.json.content[1].type === 'tool_use' && st1.result.json.content[1].input.do === 'brief', '보통: 다 받은 답(도구 포함)을 job 서버에 넘김');
  ok(claudeCalls[0].headers['anthropic-beta'] === 'web-fetch-2025-09-10' && claudeCalls[0].headers['anthropic-version'] === '2023-06-01' && claudeCalls[0].headers.authorization === 'Bearer sk-test', 'Claude 머리: 베타·판·열쇠');
  ok(claudeCalls[0].body.stream === true && claudeCalls[0].body.system[0].text === '지시', 'Claude 몸: 흘려받기·짐 그대로');

  // 2) 같은 단계 다시(pause_turn·잘림) — 한 번 다시 보내고 이어 감
  gasLog = []; claudeCalls = []; againOnce = true;
  r = await talk(sp, { id: 'j2', ticket: 'T2' });
  ok(claudeCalls.length === 3 && r.lines[r.lines.length - 1].t === 'done', '다시 보내기: Claude 세 번·끝 done (' + claudeCalls.length + ')');

  // 3) 새 길 닫힘(무료 몫) — 곧바로 fallback, Claude 안 부름
  gasLog = []; claudeCalls = []; gasMode = 'closed';
  r = await talk(sp, { id: 'j3', ticket: 'T3' });
  ok(r.lines.length === 1 && r.lines[0].t === 'fallback' && /90%/.test(r.lines[0].why) && claudeCalls.length === 0, '닫힘: fallback·Claude 안 부름');
  gasMode = 'ok';

  // 4) Claude 400 — 상태와 오류 몸을 job 서버에 넘기고 그 판정(done·error)을 따름
  gasLog = []; claudeCalls = []; claudeMode = 'bad';
  r = await talk(sp, { id: 'j4', ticket: 'T4' });
  const st4 = gasLog.find(g => g.action === 'nxtalk_step');
  ok(st4 && st4.result.status === 400 && st4.result.json.error.message === '나쁜 요청', '400: 상태·오류 넘김');
  ok(r.lines[r.lines.length - 1].t === 'done' && r.lines[r.lines.length - 1].snap.status === 'error', '400: job 서버 판정대로 끝');
  claudeMode = 'ok';

  // 5) 화면이 끊으면 — 흘려받기를 멈추고 일감을 놓는다(지금 길이 이어 가게)
  gasLog = []; claudeCalls = []; claudeMode = 'slow';
  r = await talk(sp, { id: 'j5', ticket: 'T5' }, 700);
  await new Promise(res => setTimeout(res, 800));
  ok(r.aborted && gasLog.some(g => g.action === 'nxtalk_release' && g.id === 'j5'), '끊김: 일감 놓기(release) 보냄');
  claudeMode = 'ok';

  // 6) 번호·표 없음 — 아무것도 안 부름
  gasLog = [];
  r = await talk(sp, {});
  ok(r.lines[0].t === 'fallback' && gasLog.length === 0, '표 없음: fallback·job 서버 안 부름');

  // 7) 쓴 몫 — /health 가 지난번 뒤 쓴 초·요청·보낸 바이트를 주고 비운다, job 서버 부를 때도 함께 실림
  const anyUse = gasLog.concat([]).length; void anyUse;
  const h1 = await (await fetch('http://127.0.0.1:' + sp + '/health')).json();
  const h2 = await (await fetch('http://127.0.0.1:' + sp + '/health')).json();
  ok(h1.ok && h1.use && typeof h1.use.sec === 'number', '/health 쓴 몫 있음');
  ok(h2.use.n <= 1 && h2.use.bytes === 0, '/health 다음 번엔 비워짐 (' + JSON.stringify(h2.use) + ')');
  // 처음 /talk 들이 보낸 짐 바이트가 어딘가(job 서버 부르기 또는 /health)에 실렸는지
  const reported = gasLogAllUse.reduce((a, u) => a + (u.bytes || 0), 0) + (h1.use.bytes || 0);
  ok(reported > 0, '보낸 데이터 양이 job 서버·/health 로 알려짐 (' + reported + ')');

  console.log('넥스 대화 Cloud Run 흉내 시험: 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})();
const gasLogAllUse = [];
const _push = Array.prototype.push;
// 모든 job 서버 부르기의 use 를 모아 둠
fakeGas.on('request', (req) => { let s = ''; req.on('data', d => s += d); req.on('end', () => { try { const b = JSON.parse(s); if (b.use) gasLogAllUse.push(b.use); } catch (e) {} }); });
void _push;
