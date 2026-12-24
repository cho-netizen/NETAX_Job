'use strict';
// 작은 서버를 가짜 job 서버·가짜 제미니로 돌려 본다: node cloudrun-free/test.js
const http = require('http');
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x)); };
let jobs = [], gives = [], takes = [], plan = [], heads = [], waitOnce = false;
const read = (q) => new Promise((r) => { let s = ''; q.on('data', (d) => { s += d; }); q.on('end', () => r(s)); });
const S = http.createServer(async (q, r) => {
  const b = await read(q), out = (c, o) => { r.writeHead(c); r.end(typeof o === 'string' ? o : JSON.stringify(o)); };
  if (q.url === '/gas') { const j = JSON.parse(b); if (j.action === 'free_take') { takes.push(j); if (waitOnce) { waitOnce = false; return out(200, { error: '잠금 바쁨', wait: 1 }); } return out(200, jobs.shift() || { stop: true, why: '물을 것이 없음' }); } gives.push(j); return out(200, { ok: true, stop: /PerDay/.test(j.error) ? '하루 한도' : '' }); }
  heads.push(q.headers['x-goog-api-key'] + '|' + q.url); const p = plan.shift() || { c: 200, o: ok('답') }; out(p.c, p.o);
});
const ok = (x, f) => ({ candidates: [{ finishReason: f || 'STOP', content: { parts: [{ thought: true, text: '속생각' }, { text: x }] } }] });
S.listen(0, async () => {
  const base = 'http://127.0.0.1:' + S.address().port + '/';
  Object.assign(process.env, { GAS_URL: base + 'gas', GEMINI_HOST: base, FAKE_ID_TOKEN: '표', WAIT_MS: '20', LIMIT_MS: '5000' });
  const logs = [], L = console.log; const M = require('./server.js');
  const run = async (j, p) => { jobs = j; plan = p || []; gives = []; takes = []; heads = []; console.log = (x) => logs.push(String(x)); const o = await M.night(); console.log = L; return o; };
  const J = (i) => ({ id: 'i' + i, url: base + 'm', key: 'SECRET', payload: '{}' });
  let o = await run([J(1), J(2)]); t('둘 묻고 끝', o.asked === 2 && o.ok === 2 && /없음/.test(o.why), o); t('속생각은 빼고 답만', gives[0].text === '답', gives[0]); t('열쇠는 머리글로만', heads[0] === 'SECRET|/m', heads); t('표를 붙임', takes[0]._idt === '표'); t('쓴 시간을 알림', gives[0].use && gives[0].use.n === 1 && gives[1].use.n === 1, gives);
  o = await run([J(1)], [{ c: 503, o: { error: { status: 'UNAVAILABLE', message: 'x' } } }, { c: 200, o: ok('둘째') }]); t('붐비면 다시', gives[0].ok && gives[0].tries === 2, gives[0]);
  o = await run([J(1), J(2)], [{ c: 429, o: { error: { status: 'RESOURCE_EXHAUSTED', message: 'q', details: [{ quotaId: 'GenerateRequestsPerDayPerProject' }] } } }]); t('하루 한도면 곧바로 멈춤', o.asked === 1 && heads.length === 1 && o.why === '하루 한도', o);
  o = await run([J(1), J(2), J(3), J(4)], Array(9).fill({ c: 400, o: { error: { message: 'bad' } } })); t('세 번 잇달아 못 하면 멈춤', o.asked === 3, o);
  o = await run([J(1)], [{ c: 200, o: ok('끊긴 답', 'MAX_TOKENS') }]); t('끊긴 답은 실패로', gives[0].ok === false && /끊김/.test(gives[0].error));
  o = await run([Object.assign(J(1), { url: 'http://127.0.0.1:1/evil' })]); t('다른 주소로는 안 보냄', !heads.length && gives[0].ok === false);
  waitOnce = true; o = await run([J(1)]); t('잠금이 바쁘면 기다렸다 다시', o.asked === 1, o);
  o = await run([{ error: '인증 실패' }]); t('인증 실패면 끝', o.asked === 0 && o.why === '인증 실패'); t('기록에 열쇠 없음', !/SECRET/.test(logs.join()));
  console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
});
