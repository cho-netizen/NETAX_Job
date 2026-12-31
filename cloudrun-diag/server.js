'use strict';
// 진단 부르기 — 구글 예약(Cloud Scheduler)이 새벽에 한 번 부르면 job 서버(gs-backend/Diag.js)의 diag_run을 「다 봤다」고 할 때까지 이어 부른다.
// 여기에는 드라이브 권한도, 저장하는 것도, 열쇠도 없다. 받은 답의 수만 기록에 남긴다. AI를 부르지 않는다.
// 구글 예약만 부를 수 있게 올린다(--no-allow-unauthenticated). 끄기: job 서버 스크립트 속성 DIAG_OFF = 1
//
// [2026-12-31 3차례] 예약 하나가 30분마다 /tick을 부르고 이 서버가 시계를 보고 할 일을 고른다(예약을 더 만들지 않음).
//  06:30 밤 점검(우리 화면·홈페이지를 먼저 열어 봄) · 9·12·15·18시 급한 다섯 가지 · 그 30분·2시간 뒤 답 없는 알림 다시 · 그 밖의 때는 아무도 부르지 않고 끝낸다.
const http = require('http');
const sites = require('./sites.js');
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
async function gas(action, more) {
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action }, more, { _idt: await idToken() })), redirect: 'follow', signal: AbortSignal.timeout(6 * 60000) });
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('job 서버 답 해석 실패(' + r.status + ')'); }
}
let running = false;
async function run(pick) {
  if (running) return { ok: false, busy: true };
  running = true;
  const t0 = Date.now(), out = { ok: false, pick: pick, calls: 0, why: '' };
  let bad = 0;
  try {
    while (out.calls < MAX && Date.now() - t0 < LIMIT_MS) {
      out.calls++;
      let j;
      try { j = await gas('diag_run', { pick: pick }); } catch (e) { j = { error: String(e && e.message || e).slice(0, 200) }; }
      if (j && j.stop) { out.ok = true; out.why = j.why || '꺼짐'; return out; }
      if (!j || !j.ok) {
        out.why = String(j && j.error || '빈 답').slice(0, 200);
        if (out.why === '인증 실패' || ++bad >= 3) return out; // 답이 끊겨도 앞 부름이 돌고 있을 수 있어 쉬었다 이어 부른다
        await sleep(j && j.wait ? WAIT * 2 : WAIT); continue;
      }
      bad = 0;
      ['round', 'done', 'total', 'n', 'changed', 'alertErr'].forEach(k => { if (j[k] !== undefined) out[k] = j[k]; });
      if (j.alert) { out.alert = out.alert || {}; Object.keys(j.alert).forEach(k => { out.alert[k] = (out.alert[k] || 0) + (Number(j.alert[k]) || 0); }); }
      if (!j.more) { out.ok = true; out.why = j.why || '끝'; return out; }
    }
    out.why = '다 못 보고 멈춤(' + out.calls + '번 부름)';
    return out;
  } finally { running = false; out.sec = Math.round((Date.now() - t0) / 1000); console.log(JSON.stringify(Object.assign({ severity: out.ok && !out.alertErr ? 'INFO' : 'ERROR' }, out))); }
}
// 한 번으로 끝나는 부름 — 바쁘거나 끊기면 두 번 더
async function once(action, more) {
  let j = null;
  for (let i = 0; i < 3; i++) {
    try { j = await gas(action, more); } catch (e) { j = { error: String(e && e.message || e).slice(0, 200) }; }
    if (j && (j.ok || j.stop) || j && j.error === '인증 실패' || action === 'diag_test') break; // 시험 경보는 두 번 울리지 않게 한 번만
    await sleep(WAIT);
  }
  const ok = !!(j && (j.ok || j.stop)), out = { ok: ok, action: action, why: ok ? j.why || '' : String(j && j.error || '빈 답').slice(0, 200) };
  ['기다림', '다시', '못보냄'].forEach(k => { if (j && j[k] !== undefined) out[k] = j[k]; });
  console.log(JSON.stringify(Object.assign({ severity: ok ? 'INFO' : 'ERROR' }, out))); return out;
}
async function look() { // 못 열어 봐도 밤 점검은 그대로 한다 — 묵은 결과는 job 서버가 「못 봄」으로 가른다
  try { const s = await sites.screens(), l = await sites.links(); return await once('diag_put', { screens: s, links: l }); } catch (e) { const out = { ok: false, action: 'look', why: String(e && e.message || e).slice(0, 200) }; console.log(JSON.stringify(Object.assign({ severity: 'ERROR' }, out))); return out; }
}
async function night() { if (running) return { ok: false, busy: true }; const w = await look(), o = await run('auto'); o.web = w.ok; return o; }
const DAY = [900, 1200, 1500, 1800], AGAIN = [700, 830, 930, 1100, 1230, 1400, 1530, 1700, 1830, 2000];
function plan(ms) { // 한국 시각의 30분 칸(앞뒤 몇 분 늦게 불려도 그 칸)
  const d = new Date(ms + 9 * 3600000), slot = d.getUTCHours() * 100 + (d.getUTCMinutes() < 30 ? 0 : 30);
  return slot === 630 ? 'night' : DAY.includes(slot) ? 'urgent' : AGAIN.includes(slot) ? 'remind' : '';
}
async function tick(ms = Date.now()) {
  const p = plan(ms); if (p === 'night') return night(); if (p === 'remind') return once('diag_remind');
  if (p !== 'urgent') return { ok: true, why: '할 때가 아님' };
  const o = await run('urgent'), r = await once('diag_remind'); if (!r.ok) { o.ok = false; o.why += ' · 다시 알림 실패'; } return o; // 못 보낸 알림도 이때 다시
}
const server = http.createServer(async (req, res) => {
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json;charset=utf-8' }); res.end(JSON.stringify(o)); };
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, uptimeSec: Math.round((Date.now() - STARTED) / 1000) });
  if (req.method === 'POST' && req.url === '/night') { req.resume(); const o = await night(); return send(o.ok ? 200 : 500, o); } // 못 끝내면 예약 기록에 실패로 남는다
  if (req.method === 'POST' && (req.url === '/tick' || req.url === '/test')) { req.resume(); const o = req.url === '/tick' ? await tick() : await once('diag_test'); return send(o.ok ? 200 : 500, o); }
  send(404, { error: '없는 주소' });
});
server.requestTimeout = 0;
if (require.main === module) server.listen(PORT, () => console.log('진단 부르기 서버 ' + PORT));
module.exports = { server, night, tick, plan, run };
