// ============================================================
// netax-nex-talk — 넥스 대화 Cloud Run (2026-12-02, 세무사님 「나로 하자」·「권장대로 만들고 커푸배하라」)
//  계획서: 총괄관리자/_기록/넥스대화_CloudRun_계획서_20261202.html
//  하는 일은 하나: job 서버가 꾸린 짐(요청)을 Claude에 보내고, 받는 글자를 화면에 흘려보내고, 다 받은 답을 job 서버에 넘긴다.
//  도구 실행·장부·드라이브·저장은 모두 job 서버(GAS)가 한다 — 이 서비스는 고객 서류를 직접 열지 않는다(드라이브 권한 없음).
//  Claude 열쇠는 job 서버 입구(nxtalk_begin)에서 받아 메모리에만 둔다 — 그 입구는 이 서비스 계정의 구글 ID 토큰을 보여야 준다.
//  무료 몫: 요청마다 걸린 초·보낸 데이터를 세어 job 서버에 알린다(단계마다·/health). 무료 몫 90%에서 job 서버가 새 길을 닫는다.
//  안 되면(시작 거절·통신 끊김·오류) 화면에 fallback을 보내고 일감을 놓는다 — 화면이 지금 길(넥스 일감)로 그 단계부터 이어 간다.
// ============================================================
'use strict';
const http = require('http');
const Anthropic = require('@anthropic-ai/sdk');

const PORT = Number(process.env.PORT || 8080);
const GAS_URL = String(process.env.GAS_URL || '').trim();
const AUD = String(process.env.ID_AUDIENCE || 'https://job.netax.kr/nxtalk');
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || 'https://job.netax.kr').split(',').map(s => s.trim()).filter(Boolean);
const ANTHROPIC_BASE_URL = process.env.ANTHROPIC_BASE_URL || undefined; // 시험 때만(가짜 Claude 서버)
const MAX_AGAIN = 3;           // 같은 단계 다시 보내기(pause_turn·잘린 내용) 상한
const MAX_ROUNDS = 90;         // 단계 상한(job 서버 상한 80보다 넉넉히 — 거기서 마무리시킨다)
const STARTED = Date.now();

// ---- 쓴 몫 세기(이 인스턴스가 지난번 알린 뒤) ----
const use = { sec: 0, n: 0, bytes: 0 };
function takeUse() { const u = { sec: Math.round(use.sec * 10) / 10, n: use.n, bytes: use.bytes }; use.sec = 0; use.n = 0; use.bytes = 0; return u; }
function countRequest(t0) { use.sec += (Date.now() - t0) / 1000; use.n += 1; }

// ---- 이 서비스 계정의 구글 ID 토큰(메타데이터 서버) ----
let idTok = { v: '', until: 0 };
async function idToken() {
  if (process.env.FAKE_ID_TOKEN) return process.env.FAKE_ID_TOKEN; // 시험 때만
  if (idTok.v && Date.now() < idTok.until) return idTok.v;
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=' + encodeURIComponent(AUD), { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('ID 토큰 못 받음 ' + r.status);
  idTok = { v: (await r.text()).trim(), until: Date.now() + 45 * 60000 };
  return idTok.v;
}

// ---- job 서버 부르기(구글 웹앱 — 302 뒤 결과 주소로 따라감) ----
async function gas(action, body, extra) {
  const t = await idToken();
  const payload = Object.assign({ action: action, _idt: t, use: takeUse() }, body || {}, extra || {});
  let last = null;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' });
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (e) { last = new Error('job 서버 답 해석 실패(' + r.status + '): ' + txt.slice(0, 120)); }
    } catch (e) { last = e; }
    const more = takeUse(); payload.use = { sec: payload.use.sec + more.sec, n: payload.use.n + more.n, bytes: payload.use.bytes + more.bytes }; // 못 보낸 몫은 다시 보낼 때 함께(잃지 않게)
    await new Promise(res => setTimeout(res, 800 * (i + 1)));
  }
  throw last || new Error('job 서버에 닿지 못함');
}

// ---- Claude ----
let client = null, clientKey = '';
function claude(key) {
  if (!client || clientKey !== key) { client = new Anthropic({ apiKey: key, baseURL: ANTHROPIC_BASE_URL, maxRetries: 2, timeout: 15 * 60000 }); clientKey = key; }
  return client;
}

function cors(req) {
  const o = req.headers.origin || '';
  const ok = ALLOWED_ORIGINS.indexOf(o) !== -1 || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return ok ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' } : {};
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = ''; req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > 20000) { reject(new Error('너무 큼')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

// 넥스 대화 한 차례 — 화면에 한 줄씩(JSON) 흘려보낸다: text · round · snap · done · fallback
async function talk(req, res, body) {
  const id = String(body.id || '').replace(/[^\w-]/g, '').slice(0, 40), ticket = String(body.ticket || '').slice(0, 64);
  const send = o => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n'); };
  let closed = false, stream = null;
  res.on('close', () => { if (!res.writableEnded) { closed = true; try { if (stream) stream.abort(); } catch (e) {} } });
  const giveUp = async (why, snap) => {
    send({ t: 'fallback', why: why, snap: snap || null });
    try { await gas('nxtalk_release', { id: id, ticket: ticket }); } catch (e) {}
  };
  if (!id || !ticket) return send({ t: 'fallback', why: '일감 번호·표 없음' });
  let b;
  try { b = await gas('nxtalk_begin', { id: id, ticket: ticket }); } catch (e) { return send({ t: 'fallback', why: 'job 서버에 닿지 못함' }); }
  if (b && b.done) return send({ t: 'done', snap: b.snap });
  if (!b || !b.ok) return send({ t: 'fallback', why: (b && (b.why || b.error)) || '시작 거절', snap: b && b.snap });
  const key = b.key; let payload = b.payload, beta = b.beta || '', again = 0;
  send({ t: 'snap', snap: b.snap });
  for (let round = 0; round < MAX_ROUNDS; round++) {
    if (closed) return giveUp('화면 연결 끊김');
    send({ t: 'round', r: round });
    let status = 200, json = null;
    use.bytes += Buffer.byteLength(JSON.stringify(payload));
    try {
      const headers = { 'anthropic-version': '2023-06-01' }; // job 서버가 부르던 것과 같은 판
      if (beta) headers['anthropic-beta'] = beta;
      stream = claude(key).messages.stream(payload, { headers: headers });
      stream.on('text', d => send({ t: 'text', d: d }));
      json = await stream.finalMessage();
    } catch (e) {
      if (closed) return giveUp('화면 연결 끊김');
      if (e instanceof Anthropic.APIError && e.status) { status = e.status; json = e.error || { error: { message: String(e.message || '') } }; }
      else return giveUp('Claude에 닿지 못함: ' + String(e && e.message || e).slice(0, 80));
    } finally { stream = null; }
    let s;
    try { s = await gas('nxtalk_step', { id: id, ticket: ticket, result: { status: status, json: json } }); } catch (e) { return giveUp('job 서버에 닿지 못함(단계 저장)'); }
    if (s && s.done) return send({ t: 'done', snap: s.snap });
    if (!s || !s.payload) return send({ t: 'fallback', why: (s && (s.why || s.error)) || '단계 처리 실패', snap: s && s.snap }); // job 서버가 이미 놓았거나 남이 쥠
    if (s.again) { if (++again > MAX_AGAIN) return giveUp('같은 단계를 여러 번 다시 보냄'); round--; } else again = 0;
    if (s.snap) send({ t: 'snap', snap: s.snap });
    payload = s.payload; beta = s.beta || '';
  }
  return giveUp('단계가 너무 많음');
}

const server = http.createServer(async (req, res) => {
  const t0 = Date.now(), h = cors(req);
  res.on('finish', () => countRequest(t0));
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, h); return res.end(); }
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, h));
      return res.end(JSON.stringify({ ok: true, uptimeSec: Math.round((Date.now() - STARTED) / 1000), use: takeUse() }));
    }
    if (req.method === 'POST' && req.url === '/talk') {
      if (!GAS_URL) { res.writeHead(500, h); return res.end('GAS_URL 없음'); }
      const body = await readBody(req);
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }, h));
      await talk(req, res, body);
      return res.end();
    }
    res.writeHead(404, h); res.end();
  } catch (e) {
    try { if (!res.headersSent) res.writeHead(500, h); res.end(JSON.stringify({ t: 'fallback', why: '서비스 오류' }) + '\n'); } catch (e2) {}
  }
});
server.requestTimeout = 0; server.headersTimeout = 60000;
if (require.main === module) server.listen(PORT, () => console.log(JSON.stringify({ listening: PORT })));
module.exports = { server, takeUse };
