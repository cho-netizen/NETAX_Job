'use strict';
// 진단 부르기 — 구글 예약(Cloud Scheduler)이 새벽에 한 번 부르면 job 서버(gs-backend/Diag.js)의 diag_run을 「다 봤다」고 할 때까지 이어 부른다.
// 여기에는 드라이브 권한도, 저장하는 것도, 열쇠도 없다. 받은 답의 수만 기록에 남긴다. AI를 부르지 않는다.
// 구글 예약만 부를 수 있게 올린다(--no-allow-unauthenticated). 끄기: job 서버 스크립트 속성 DIAG_OFF = 1
const http = require('http');
const PORT = Number(process.env.PORT || 8080);
const GAS_URL = String(process.env.GAS_URL || '').trim();
const AUD = String(process.env.ID_AUDIENCE || 'https://job.netax.kr/diag');
const LIMIT_MS = Number(process.env.LIMIT_MS || 40 * 60000); // 한 번 부르면 이 안에서 끝낸다
const MAX = Number(process.env.MAX_CALLS || 8);              // 끝나지 않는 되부름 막기(한 번이 job 서버 4분까지)
const WAIT = Number(process.env.WAIT_MS || 30000);
const STARTED = Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function idToken() {
  if (process.env.FAKE_ID_TOKEN) return process.env.FAKE_ID_TOKEN; // 시험 때만
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=' + encodeURIComponent(AUD), { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('ID 토큰 못 받음 ' + r.status);
  return (await r.text()).trim();
}
async function gas(pick) {
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'diag_run', pick: pick, _idt: await idToken() }), redirect: 'follow', signal: AbortSignal.timeout(6 * 60000) });
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('job 서버 답 해석 실패(' + r.status + ')'); }
}
let running = false;
async function night() {
  if (running) return { ok: false, busy: true };
  running = true;
  const t0 = Date.now(), out = { ok: false, calls: 0, why: '' };
  let bad = 0;
  try {
    while (out.calls < MAX && Date.now() - t0 < LIMIT_MS) {
      out.calls++;
      let j;
      try { j = await gas('auto'); } catch (e) { j = { error: String(e && e.message || e).slice(0, 200) }; }
      if (j && j.stop) { out.ok = true; out.why = j.why || '꺼짐'; return out; }
      if (!j || !j.ok) {
        out.why = String(j && j.error || '빈 답').slice(0, 200);
        if (out.why === '인증 실패' || ++bad >= 3) return out; // 답이 끊겨도 앞 부름이 돌고 있을 수 있어 쉬었다 이어 부른다
        await sleep(j && j.wait ? WAIT * 2 : WAIT); continue;
      }
      bad = 0;
      ['round', 'done', 'total', 'n', 'changed'].forEach(k => { if (j[k] !== undefined) out[k] = j[k]; });
      if (!j.more) { out.ok = true; out.why = j.why || '끝'; return out; }
    }
    out.why = '다 못 보고 멈춤(' + out.calls + '번 부름)';
    return out;
  } finally { running = false; out.sec = Math.round((Date.now() - t0) / 1000); console.log(JSON.stringify(Object.assign({ severity: out.ok ? 'INFO' : 'ERROR' }, out))); }
}
const server = http.createServer(async (req, res) => {
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json;charset=utf-8' }); res.end(JSON.stringify(o)); };
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, uptimeSec: Math.round((Date.now() - STARTED) / 1000) });
  if (req.method === 'POST' && req.url === '/night') { req.resume(); const o = await night(); return send(o.ok ? 200 : 500, o); } // 못 끝내면 예약 기록에 실패로 남는다
  send(404, { error: '없는 주소' });
});
server.requestTimeout = 0;
if (require.main === module) server.listen(PORT, () => console.log('진단 부르기 서버 ' + PORT));
module.exports = { server, night };
