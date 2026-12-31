'use strict';
// 가짜 job 서버로 돌려 본다: node cloudrun-diag/test.js
const http = require('http');
let pass = 0, fail = 0, plan = [], got = [];
const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n, JSON.stringify(x)); };
const S = http.createServer((q, r) => { let s = ''; q.on('data', d => { s += d; }); q.on('end', () => { got.push(JSON.parse(s)); const p = plan.length > 1 ? plan.shift() : plan[0]; r.end(typeof p === 'string' ? p : JSON.stringify(p)); }); });
S.listen(0, async () => {
  Object.assign(process.env, { GAS_URL: 'http://127.0.0.1:' + S.address().port + '/gas', FAKE_ID_TOKEN: 'SECRET', WAIT_MS: '5', MAX_CALLS: '5' });
  const M = require('./server.js'), L = console.log, logs = [];
  const run = async p => { plan = p; got = []; console.log = x => logs.push(String(x)); const o = await M.night(); console.log = L; return o; };
  const end = { ok: true, more: false, done: 36, total: 36, n: { 고장: 1 } };
  let o = await run([{ ok: true, more: true, done: 8 }, end]); t('이어 불러 끝냄', o.ok && o.calls === 2 && o.done === 36, o); t('부름 모양', got[0].action === 'diag_run' && got[0].pick === 'auto' && got[0]._idt, got[0]);
  o = await run([{ error: '인증 실패' }]); t('인증 실패면 바로 끝', !o.ok && o.calls === 1, o);
  o = await run([{ stop: true, why: '꺼져 있음' }]); t('꺼져 있으면 조용히 끝', o.ok && o.calls === 1, o);
  o = await run(['<html>오류', end]); t('깨진 답 뒤 이어 부름', o.ok && o.calls === 2, o);
  o = await run([{ error: '다른 진단이 도는 중', wait: 60 }, end]); t('도는 중이면 기다림', o.ok && o.calls === 2, o);
  o = await run([{ error: '진단 오류' }]); t('세 번 잇달아 못 하면 실패', !o.ok && o.calls === 3, o);
  o = await run([{ ok: true, more: true }]); t('끝없이 부르지 않음', !o.ok && o.calls === 5, o);
  t('기록에 표 없음', !/SECRET/.test(logs.join()), logs.length); t('실패는 오류로 기록', logs.some(x => /"severity":"ERROR"/.test(x)));
  M.server.listen(0, async () => {
    const u = 'http://127.0.0.1:' + M.server.address().port; console.log = () => {};
    plan = [{ error: '인증 실패' }]; const a = await fetch(u + '/night', { method: 'POST' }); plan = [end]; const b = await fetch(u + '/night', { method: 'POST' }), c = await fetch(u + '/x'); console.log = L;
    t('실패 500·성공 200·없는 주소 404', a.status === 500 && b.status === 200 && c.status === 404, [a.status, b.status, c.status]);
    console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
  });
});
