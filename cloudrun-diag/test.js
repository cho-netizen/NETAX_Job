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
  // 바깥 열어 보기는 가짜로(시험에서 밖으로 나가지 않게)
  const sites = require('./sites.js'), realS = sites.screens, realL = sites.links; sites.screens = async () => [{ n: 'a', r: '열림', c: 200, ms: 1 }]; sites.links = async () => [];
  const night = M.night; M.night = () => M.run('auto');
  let o = await run([{ ok: true, more: true, done: 8 }, end]); t('이어 불러 끝냄', o.ok && o.calls === 2 && o.done === 36, o); t('부름 모양', got[0].action === 'diag_run' && got[0].pick === 'auto' && got[0]._idt, got[0]);
  o = await run([{ error: '인증 실패' }]); t('인증 실패면 바로 끝', !o.ok && o.calls === 1, o);
  o = await run([{ stop: true, why: '꺼져 있음' }]); t('꺼져 있으면 조용히 끝', o.ok && o.calls === 1, o);
  o = await run(['<html>오류', end]); t('깨진 답 뒤 이어 부름', o.ok && o.calls === 2, o);
  o = await run([{ error: '다른 진단이 도는 중', wait: 60 }, end]); t('도는 중이면 기다림', o.ok && o.calls === 2, o);
  o = await run([{ error: '진단 오류' }]); t('세 번 잇달아 못 하면 실패', !o.ok && o.calls === 3, o);
  o = await run([{ ok: true, more: true }]); t('끝없이 부르지 않음', !o.ok && o.calls === 5, o);
  { const at = s => Date.parse('2027-01-01T' + s + ':00+09:00'), p = s => M.plan(at(s)); t('때 고르기', p('06:30') === 'night' && p('06:41') === 'night' && ['09:00', '12:03', '15:00', '18:29'].every(x => p(x) === 'urgent') && ['07:00', '08:30', '09:30', '11:00', '12:30', '14:00', '15:30', '17:00', '18:30', '20:00'].every(x => p(x) === 'remind') && ['06:00', '10:00', '13:00', '20:30', '03:00'].every(x => p(x) === ''));
    const tk = async (s, pl) => { plan = pl; got = []; console.log = x => logs.push(String(x)); const r = await M.tick(at(s)); console.log = L; return r; };
    M.night = night; o = await tk('06:30', [{ ok: true }, end]); t('밤: 바깥 결과를 넘기고 밤 회차', o.ok && got.map(x => x.action + (x.pick || '')).join() === 'diag_put,diag_runauto' && got[0].screens.length === 1, got.map(x => x.action));
    o = await tk('09:00', [end, { ok: true, 기다림: 1, 다시: 0 }]); t('낮: 급한 것과 다시 알림', o.ok && got.map(x => x.action + (x.pick || '')).join() === 'diag_runurgent,diag_remind', got);
    o = await tk('09:30', [{ error: '바쁨' }, { ok: true, 다시: 1 }]); t('다시 알림은 끊기면 또', o.ok && o.다시 === 1 && got.length === 2, o); o = await tk('10:00', [end]); t('할 때가 아니면 job 서버를 안 부름', o.ok && !got.length);
    sites.screens = async () => { throw new Error('끊김'); }; o = await tk('06:30', [end]); t('바깥을 못 열어 봐도 밤 점검은 함', o.ok && o.web === false && got.length === 1, o); sites.screens = async () => []; M.night = () => M.run('auto'); }
  { const R = (map) => async u => { const x = map[u]; if (!x) throw new Error('끊김'); return { status: x[0], url: u, headers: { get: () => 'text/html' }, text: async () => x[1] || '' }; };
    const H = '<html><section hidden><div><section>x</section><a href="/hid">숨음</a></div></section><a href="/a">1</a><a class="b" href="https://x.test/b">2</a><a href="tel:1">3</a><img src="i.png"><script src="/s.js"></script><script>var q = \'<a href="/no">\';</script><!-- <a href="/old"> --><a href="/a#z">4</a></html>', l = await realL(R({ 'https://netax.kr/': [200, H], 'https://netax.kr/a': [404], 'https://x.test/b': [403], 'https://netax.kr/i.png': [200], 'https://netax.kr/s.js': [200] })), v = Object.fromEntries(l.map(x => [x.n, x.r]));
    t('링크: 보이는 것만, 우리 404는 안 열림, 남의 403은 못 봄', l.length === 5 && v['https://netax.kr/a'] === '안 열림' && v['https://x.test/b'] === '못 봄' && v['https://netax.kr/i.png'] === '열림', l);
    const s = await realS(R({ 'https://job.netax.kr/app/': [200, '<title>NETAX 빈 화면'] })); t('빈 화면은 열렸다고 하지 않음', s.length === sites.SCREENS.length && s.every(x => x.r === '안 열림'), s); }
  t('기록에 표 없음', !/SECRET/.test(logs.join()), logs.length); t('실패는 오류로 기록', logs.some(x => /"severity":"ERROR"/.test(x)));
  M.server.listen(0, async () => {
    const u = 'http://127.0.0.1:' + M.server.address().port; console.log = () => {};
    plan = [{ error: '인증 실패' }]; const a = await fetch(u + '/night', { method: 'POST' }); plan = [end]; const b = await fetch(u + '/night', { method: 'POST' }), c = await fetch(u + '/x'); console.log = L;
    t('실패 500·성공 200·없는 주소 404', a.status === 500 && b.status === 200 && c.status === 404, [a.status, b.status, c.status]);
    console.log((fail ? '실패 ' + fail + ' · ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
  });
});
