'use strict';
// 무료 제미니 밤일 — job 서버(gs-backend/FreeAi.js)가 꾸리고 가림 검사까지 마친 물음을 받아 제미니에 보내고 답을 돌려준다.
// 여기에는 드라이브 권한도, 저장하는 것도 없다. 열쇠는 물음마다 받아 쓰고 기록에 남기지 않는다.
// 구글 예약(Cloud Scheduler)만 부를 수 있게 올린다(--no-allow-unauthenticated).
const http = require('http');
const PORT = Number(process.env.PORT || 8080);
const GAS_URL = String(process.env.GAS_URL || '').trim();
const AUD = String(process.env.ID_AUDIENCE || 'https://job.netax.kr/free');
const LIMIT_MS = Number(process.env.LIMIT_MS || 50 * 60000); // 한 번 부르면 이 안에서 끝낸다(Cloud Run 요청 한도 60분)
const WAIT = Number(process.env.WAIT_MS || 30000);           // 붐빌 때 쉬는 시간
const HOST = process.env.GEMINI_HOST || 'https://generativelanguage.googleapis.com/'; // 이 주소로만 보낸다(시험 때만 바꿈)
const STARTED = Date.now();
const use = { sec: 0, n: 0, bytes: 0 };
const takeUse = () => { const u = { sec: Math.round(use.sec * 10) / 10, n: use.n, bytes: use.bytes }; use.sec = 0; use.n = 0; use.bytes = 0; return u; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

let tok = { v: '', until: 0 };
async function idToken() {
  if (process.env.FAKE_ID_TOKEN) return process.env.FAKE_ID_TOKEN; // 시험 때만
  if (tok.v && Date.now() < tok.until) return tok.v;
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=' + encodeURIComponent(AUD), { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('ID 토큰 못 받음 ' + r.status);
  tok = { v: (await r.text()).trim(), until: Date.now() + 45 * 60000 };
  return tok.v;
}
async function gas(action, body) {
  let last = null;
  const p = Object.assign({ action: action, _idt: await idToken(), use: takeUse() }, body || {});
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p), redirect: 'follow' });
      const t = await r.text();
      let j; try { j = JSON.parse(t); } catch (e) { throw new Error('job 서버 답 해석 실패(' + r.status + ')'); }
      if (j && j.wait && i < 2) { p.use = null; await sleep(Math.min(60, +j.wait) * (WAIT / 30)); continue; }
      return j;
    } catch (e) { last = e; await sleep(WAIT / 30 * (i + 1)); }
  }
  throw last || new Error('job 서버에 닿지 못함');
}
// 붐빔(503·분당 한도)은 쉬고 다시 세 번까지. 하루 한도·그 밖 오류는 그대로 돌려준다
async function gemini(job) {
  if (String(job.url).indexOf(HOST) !== 0) return { ok: false, error: '제미니 주소가 아님', tries: 0 };
  let error = '', tries = 0;
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(WAIT * i);
    tries++;
    try {
      const r = await fetch(job.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': job.key }, body: job.payload, signal: AbortSignal.timeout(5 * 60000) });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      if (r.ok && j) {
        const c = (j.candidates || [])[0] || {}, text = ((c.content || {}).parts || []).filter(x => !x.thought).map(x => x.text || '').join('');
        if (text && c.finishReason !== 'MAX_TOKENS') return { ok: true, text: text, tries: tries };
        return { ok: false, error: c.finishReason === 'MAX_TOKENS' ? '답이 길어 끊김' : '빈 답 ' + (c.finishReason || ''), tries: tries };
      }
      const er = (j && j.error) || {}, d = JSON.stringify(er.details || '').match(/[A-Za-z]*PerDay[A-Za-z]*/);
      error = r.status + ' ' + (er.status || '') + ' ' + String(er.message || t).slice(0, 200) + (d ? ' ' + d[0] : '');
      if (d || (r.status !== 429 && r.status < 500)) return { ok: false, error: error, tries: tries };
    } catch (e) { error = String(e && e.message || e).slice(0, 200); }
  }
  return { ok: false, error: error, tries: tries };
}
let running = false;
async function night() {
  if (running) return { busy: true };
  running = true;
  const t0 = Date.now(), out = { asked: 0, ok: 0, fail: 0, why: '' };
  let mark = t0, bad = 0;
  const count = () => { use.sec += (Date.now() - mark) / 1000; mark = Date.now(); };
  try {
    while (Date.now() - t0 < LIMIT_MS) {
      count();
      const job = await gas('free_take');
      if (!job || job.error) { out.why = job && job.error || '빈 답'; break; }
      if (job.stop) { out.why = job.why || '끝'; break; }
      const r = await gemini(job);
      out.asked++; use.n++; r.ok ? (out.ok++, bad = 0) : (out.fail++, bad++);
      count();
      const g = await gas('free_give', { id: job.id, ok: r.ok, text: r.text || '', error: r.error || '', tries: r.tries });
      if (g && g.stop) { out.why = g.stop; break; }
      if (bad >= 3) { out.why = '세 번 잇달아 못 함: ' + r.error; break; }
    }
  } catch (e) { out.why = String(e && e.message || e).slice(0, 200); }
  finally { count(); running = false; }
  console.log(JSON.stringify(out));
  return out;
}
const server = http.createServer(async (req, res) => {
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json;charset=utf-8' }); res.end(JSON.stringify(o)); };
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, uptimeSec: Math.round((Date.now() - STARTED) / 1000) });
  if (req.method === 'POST' && req.url === '/night') { req.resume(); return send(200, await night()); }
  send(404, { error: '없는 주소' });
});
server.requestTimeout = 0;
if (require.main === module) server.listen(PORT, () => console.log('무료 밤일 서버 ' + PORT));
module.exports = { server, night, gemini };
