'use strict';
// netax-stt-kick — job 서버가 「받아쓰기 시작」을 누르는 작은 문. 하는 일은 하나: 받아쓰기 작업(netax-stt)을 한 번 돌린다.
//  job 서버(앱스스크립트)에는 구글 클라우드를 부릴 권한이 없고, 주려면 세무사님 권한을 넓혀야 한다. 그래서 이 문이 대신 부른다.
//  신분 확인은 cloudrun/server.js와 같다 — 구글 ID 토큰의 서명·발급자·받는 이·이메일을 본다. 받는 값이 없으니 다른 일을 시킬 수도 없다.
const http = require('http');
const PORT = Number(process.env.PORT || 8080), JOB = String(process.env.JOB || ''); // projects/…/locations/…/jobs/netax-stt
const AUDIENCE = process.env.T6_AUDIENCE || '638504746086-826uq73k9hj7ikingvmuub8o240ddfjt.apps.googleusercontent.com';
const EMAILS = String(process.env.T6_ALLOWED_EMAILS || 'cho@netax.kr').split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
const META = process.env.META_HOST || 'http://metadata.google.internal', RUN = process.env.RUN_HOST || 'https://run.googleapis.com';
let verifier = null;
const deps = {
  verify: async t => { if (!verifier) verifier = new (require('google-auth-library').OAuth2Client)(); return (await verifier.verifyIdToken({ idToken: t, audience: AUDIENCE })).getPayload(); }
};
async function allowed(req) {
  const m = /^Bearer\s+(\S+)$/i.exec(String(req.headers.authorization || '')); if (!m) return false;
  try {
    const p = await deps.verify(m[1]) || {};
    return /^(https:\/\/)?accounts\.google\.com$/.test(String(p.iss || '')) && p.email_verified !== false && EMAILS.indexOf(String(p.email || '').toLowerCase()) !== -1;
  } catch (e) { return false; }
}
async function start() {
  const t = await fetch(META + '/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' } });
  if (!t.ok) throw new Error('서비스 계정 표를 못 받음 ' + t.status);
  const r = await fetch(RUN + '/v2/' + JOB + ':run', { method: 'POST', headers: { Authorization: 'Bearer ' + (await t.json()).access_token, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw new Error('작업을 못 돌림 ' + r.status);
}
const server = http.createServer(async (req, res) => {
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json;charset=utf-8' }); res.end(JSON.stringify(o)); };
  req.resume();
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true });
  if (req.method !== 'POST' || req.url !== '/start') return send(404, { error: '없는 주소' });
  if (!(await allowed(req))) return send(401, { error: '인증 실패' });
  try { await start(); send(200, { ok: true }); } catch (e) { console.error(JSON.stringify({ error: String(e.message || e).slice(0, 200) })); send(502, { error: String(e.message || e).slice(0, 200) }); }
});
if (require.main === module) server.listen(PORT, () => console.log('받아쓰기 시작 문 ' + PORT));
module.exports = { server, deps };
