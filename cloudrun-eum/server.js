// ============================================================
// [2026-12-01] 이음챗 출입증 서버(netax-eum-token, Cloud Run)
//  세무사님 「이 본 세션에서는 일단 권장대로 구현하고 커푸배하라」 — 계획서 이음챗_파이어베이스_실시간_계획서_20261201 ㉡ ①.
//  화면(고객 netax.kr/chat/ · 세무사님 job.netax.kr/app/ 이음챗)이 파이어베이스(Firestore)에 들어갈 출입증을 받는 곳.
//  여기는 아무것도 기억하지 않는다 — 들어온 표가 맞는지는 작은 관리 서버(gs-light)에 묻는다:
//   고객: 기기표 → gs-light eum_fbok → { ok, pid, fb } — fb 1인 방만 출입증(그 방 하나만 읽고 쓰게 pid를 출입증에 새김)
//   세무사님: 로그인 표 → gs-light __eumAdm op fbok → { success, mode } — 끔('')이 아니면 출입증(adm)
//  출입증 서명은 열쇠 파일 없이 구글이 한다(서비스 계정이 자기 이름으로 서명 — IAM signBlob).
//  방마다 글은 최근 EUM_KEEP개만 둔다(㉢) — 고객 출입증을 내줄 때 넘친 것을 지운다. 장부는 시트 그대로.
// ============================================================
const http = require('http');
const admin = require('firebase-admin');

const PROJECT = process.env.FB_PROJECT || 'netax-job';
const SA = process.env.SA_EMAIL || 'eum-token@netax-job.iam.gserviceaccount.com';
const LIGHT_URL = process.env.LIGHT_URL || '';
const KEEP = Number(process.env.EUM_KEEP || 200);
// 화면이 파이어베이스에 붙을 때 쓰는 연결 설정 — 공개 값이지만 코드 저장소에 두지 않고 배포 때 환경변수로 넣는다(FB_API_KEY·FB_APP_ID)
const WEB = { apiKey: process.env.FB_API_KEY || '', authDomain: PROJECT + '.firebaseapp.com', projectId: PROJECT, appId: process.env.FB_APP_ID || '' };
const ORIGINS = ['https://netax.kr', 'https://www.netax.kr', 'https://job.netax.kr'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

admin.initializeApp({ projectId: PROJECT, serviceAccountId: SA });
const db = admin.firestore();

function allowOrigin(o) { return ORIGINS.indexOf(o) !== -1 || (process.env.ALLOW_LOCAL === '1' && LOCAL.test(o)); }
function send(res, code, obj, origin) {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin && allowOrigin(origin)) { h['Access-Control-Allow-Origin'] = origin; h.Vary = 'Origin'; }
  res.writeHead(code, h); res.end(JSON.stringify(obj));
}
async function light(payload) {
  if (!LIGHT_URL) throw new Error('LIGHT_URL 없음');
  const r = await fetch(LIGHT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' });
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('관리 서버 답을 읽지 못함 ' + r.status); }
}
// 방 글을 최근 KEEP개만 — 넘칠 때만 지운다(count 집계는 1,000개에 읽기 1번 값)
async function prune(pid) {
  const col = db.collection('rooms').doc(pid).collection('msgs');
  const n = (await col.count().get()).data().count;
  if (n <= KEEP + 10) return 0;
  const old = await col.orderBy('at', 'desc').offset(KEEP).limit(200).select().get();
  const b = db.batch(); old.docs.forEach(function (d) { b.delete(d.ref); });
  await b.commit();
  return old.size;
}

async function handle(req, res, body) {
  const origin = req.headers.origin || '';
  let q = {}; try { q = JSON.parse(body || '{}'); } catch (e) { return send(res, 400, { ok: false }, origin); }
  if (q.kind === 'c') {
    if (typeof q.token !== 'string' || q.token.length < 40 || q.token.length > 100) return send(res, 200, { ok: false }, origin);
    const r = await light({ action: 'eum_fbok', token: q.token });
    if (!r || r.ok !== true || !r.pid) return send(res, 200, { ok: false, auth: r && r.auth === false ? false : undefined }, origin);
    if (!r.fb) return send(res, 200, { ok: true, fb: 0 }, origin);
    const pid = String(r.pid);
    const token = await admin.auth().createCustomToken('c-' + pid, { pid: pid });
    prune(pid).catch(function (e) { console.error('지우기 실패 ' + (e && e.message)); });
    return send(res, 200, { ok: true, fb: 1, pid: pid, token: token, config: WEB }, origin);
  }
  if (q.kind === 't') {
    if (typeof q.s !== 'string' || q.s.length < 10 || q.s.length > 200) return send(res, 200, { ok: false }, origin);
    const r = await light({ __eumAdm: { op: 'fbok', token: q.s } });
    if (!r || r.success !== true) return send(res, 200, { ok: false }, origin);
    if (!r.mode) return send(res, 200, { ok: true, fb: 0 }, origin);
    const token = await admin.auth().createCustomToken('nx-admin', { adm: true });
    return send(res, 200, { ok: true, fb: 1, mode: r.mode, token: token, config: WEB }, origin);
  }
  return send(res, 400, { ok: false }, origin);
}

http.createServer(function (req, res) {
  const origin = req.headers.origin || '';
  if (req.method === 'OPTIONS') {
    if (!allowOrigin(origin)) { res.writeHead(403); return res.end(); }
    res.writeHead(204, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
    return res.end();
  }
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, server: 'netax-eum-token' }, origin);
  if (req.method !== 'POST' || req.url !== '/token') { res.writeHead(404); return res.end(); }
  if (origin && !allowOrigin(origin)) return send(res, 403, { ok: false }, '');
  let body = '';
  req.on('data', function (c) { body += c; if (body.length > 4000) req.destroy(); });
  req.on('end', function () {
    handle(req, res, body).catch(function (e) { console.error('출입증 오류 ' + (e && e.message)); send(res, 200, { ok: false, error: 'server' }, origin); });
  });
}).listen(Number(process.env.PORT || 8080));
