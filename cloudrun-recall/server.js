'use strict';
// netax-nex-recall — 물음 한 줄을 숫자로 바꿔 돌려준다. 색인도 고객 글도 여기에는 없고, 받은 물음은 저장하지도 기록에 남기지도 않는다.
// 부르는 것은 job 서버(gs-backend/NexTalk.js rclVec_)뿐 — 구글 ID 토큰의 받는 이와 이메일을 본다(cloudrun/server.js와 같은 방식).
const http = require('http');
const { MODEL_TAG, embed } = require('./embed.js');
const PORT = Number(process.env.PORT || 8080);
const EMAILS = String(process.env.ALLOWED_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const AUDIENCE = String(process.env.ID_AUDIENCE || '');
let verifier = null;
async function who(req) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.authorization || '');
  if (!m || !EMAILS.length || !AUDIENCE) return false; // 설정이 비면 아무도 못 들어온다
  try {
    if (!verifier) verifier = process.env.FAKE_VERIFY ? require(process.env.FAKE_VERIFY) : new (require('google-auth-library').OAuth2Client)();
    const p = (await verifier.verifyIdToken({ idToken: m[1], audience: AUDIENCE })).getPayload() || {};
    return /^(https:\/\/)?accounts\.google\.com$/.test(String(p.iss || '')) && p.email_verified === true && EMAILS.includes(String(p.email || '').toLowerCase());
  } catch (e) { return false; }
}
function body(req) {
  return new Promise((ok, no) => { let s = ''; req.setEncoding('utf8'); req.on('data', (d) => { s += d; if (s.length > 8000) { no(new Error('너무 큼')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } }); req.on('error', no); });
}
const server = http.createServer(async (req, res) => {
  const send = (c, o) => { if (res.destroyed) return; res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, model: MODEL_TAG });
    if (req.method !== 'POST' || req.url !== '/embed') return send(404, { error: '없는 주소' });
    if (!(await who(req))) return send(401, { error: '인증 실패' });
    const q = String((await body(req)).q || '').trim().slice(0, 1000);
    if (!q) return send(400, { error: '물음이 비었음' });
    return send(200, { model: MODEL_TAG, v: await embed(q) });
  } catch (e) { console.error(JSON.stringify({ error: String(e && e.message || e).slice(0, 200) })); send(500, { error: '처리 실패' }); }
});
if (require.main === module) server.listen(PORT, () => console.log(JSON.stringify({ listening: PORT })));
module.exports = { server };
