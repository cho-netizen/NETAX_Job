// ============================================================
// [2026-12-01] 이음챗 출입증 서버(netax-eum-token, Cloud Run)
//  세무사님 「이 본 세션에서는 일단 권장대로 구현하고 커푸배하라」 — 계획서 이음챗_파이어베이스_실시간_계획서_20261201 ㉡ ①.
//  화면(고객 netax.kr 고객 창구 · 세무사님 job.netax.kr/app/ 이음챗)이 파이어베이스(Firestore)에 들어갈 출입증을 받는 곳.
//  여기는 아무것도 기억하지 않는다 — 들어온 표가 맞는지는 작은 관리 서버(gs-light)에 묻는다:
//   고객: 기기표 → gs-light eum_fbok → { ok, pid, fb } — fb 1인 방만 출입증(그 방 하나만 읽고 쓰게 pid를 출입증에 새김)
//   세무사님: 로그인 표 → gs-light __eumAdm op fbok → { success, mode } — 끔('')이 아니면 출입증(adm)
//  출입증 서명은 열쇠 파일 없이 구글이 한다(서비스 계정이 자기 이름으로 서명 — IAM signBlob).
//  방마다 글은 최근 EUM_KEEP개만 둔다(㉢) — 고객 출입증을 내줄 때 넘친 것을 지운다. 장부는 시트 그대로.
// ============================================================
const http = require('http');
// 시험(test.js)만 FAKE_FS=1 — 가짜 저장소(fake-admin.js, 이미지에 안 들어감). 운영은 진짜 firebase-admin
const admin = process.env.FAKE_FS === '1' ? require('./fake-admin') : require('firebase-admin');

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

// ── [2026-12-02 파이어베이스 무료 몫 지킴이] 세무사님 「권장대로 만들고 커푸배」(검토 ㉠ 만든다 ㉡ 하루 90% ㉢ 열린 화면도 옮김) ──
//  파이어베이스 무료 몫은 하루 단위(읽기 5만·쓰기 2만·지우기 2만, 미국 서부 자정 = 서울 저녁 5시(여름 4시)에 다시 채움).
//  읽기는 고객 휴대폰이 구글에 직접 하므로 job 서버가 셀 수 없다 → 이 서버가 구글 사용량 기록(Cloud Monitoring)을 읽는다
//  (서비스 계정에 「모니터링 보기」 권한 하나 — roles/monitoring.viewer). job 서버 1분 틱이 10분마다 GET /fsuse를 부른다.
//  90%에 닿으면 스위치 문서 ctl/fb에 off를 쓴다 → 새 출입증은 fb:0(지금 길), 이미 열린 화면은 ctl/fb를 듣다가 실시간 듣기를 멈춘다.
//  다음 날(미국 서부 날짜가 바뀜) 숫자가 줄면 다시 연다. 이 서버가 Cloud Run에서 쓴 시간도 /fsuse 답에 실어 넥스 대화 지킴이 칸에 더한다.
const FS_QUOTA = { reads: 50000, writes: 20000, deletes: 20000 };
const FS_GUARD = Number(process.env.FS_GUARD || 0.9);
const CACHE_MS = Number(process.env.FS_CACHE_MS || 60000); // 스위치·숫자를 다시 읽기까지(시험만 줄임)
const MON_URL = process.env.MON_URL || 'https://monitoring.googleapis.com/v3/projects/' + PROJECT + '/timeSeries';
// 같은 몫을 두 이름으로 내는 기록이 있어(옛 firestore_instance · 새 Database) 둘 다 읽어 큰 값을 쓴다
const FS_METRICS = {
  reads: ['firestore.googleapis.com/document/read_count', 'firestore.googleapis.com/document/read_ops_count'],
  writes: ['firestore.googleapis.com/document/write_count', 'firestore.googleapis.com/document/write_ops_count'],
  deletes: ['firestore.googleapis.com/document/delete_count', 'firestore.googleapis.com/document/delete_ops_count']
};
const USE_ = { sec: 0, n: 0 };
function takeUse_() { const u = { sec: Math.round(USE_.sec * 10) / 10, n: USE_.n }; USE_.sec = 0; USE_.n = 0; return u; }
// 미국 서부 오늘 0시(UTC 시각)와 그 날짜 — 파이어베이스 하루 몫이 다시 채워지는 때
function pacificDay(now) {
  now = now || new Date();
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).forEach(function (x) { p[x.type] = x.value; });
  const sinceMidnight = ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000 + now.getUTCMilliseconds();
  return { day: p.year + '-' + p.month + '-' + p.day, start: new Date(now.getTime() - sinceMidnight) };
}
async function gToken() {
  if (process.env.FAKE_GTOKEN) return process.env.FAKE_GTOKEN;
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('토큰 ' + r.status);
  return (await r.json()).access_token;
}
// 오늘(미국 서부 날짜) 읽기·쓰기·지우기 수 — 기록 이름마다 하루 합
async function fsCount(now) {
  const pd = pacificDay(now), end = now || new Date();
  const sec = Math.max(60, Math.ceil((end - pd.start) / 1000));
  const all = [].concat(FS_METRICS.reads, FS_METRICS.writes, FS_METRICS.deletes);
  // [2026-12-17] 구글 사용량 기록은 한 번에 기록 이름 하나만 받는다(여럿이면 400 「filter matches more than one metric」) —
  //  12-02엔 여섯을 one_of로 한 번에 물어, 권한을 준 뒤에도 늘 400이었다(가짜 기록 서버가 여럿을 받아 줘 시험이 못 잡음). 이름마다 따로 묻는다.
  const tok = await gToken(), by = {};
  await Promise.all(all.map(async function (m) {
    const q = new URLSearchParams({
      filter: 'metric.type = "' + m + '"',
      'interval.startTime': pd.start.toISOString(), 'interval.endTime': end.toISOString(),
      'aggregation.alignmentPeriod': sec + 's', 'aggregation.perSeriesAligner': 'ALIGN_SUM',
      'aggregation.crossSeriesReducer': 'REDUCE_SUM'
    });
    const r = await fetch(MON_URL + '?' + q.toString(), { headers: { Authorization: 'Bearer ' + tok } });
    const t = await r.text();
    if (!r.ok) { const e = new Error(r.status === 403 ? '사용량 기록을 볼 권한 없음(모니터링 보기)' : '사용량 기록 ' + r.status + ' ' + t.replace(/\s+/g, ' ').slice(0, 120)); e.code = r.status; throw e; }
    const j = JSON.parse(t || '{}');
    (j.timeSeries || []).forEach(function (ts) {
      let s = 0; (ts.points || []).forEach(function (pt) { s += Number(pt.value && (pt.value.int64Value || pt.value.doubleValue) || 0); });
      by[m] = (by[m] || 0) + s;
    });
  }));
  const pick = function (k) { return Math.max.apply(null, [0].concat(FS_METRICS[k].map(function (m) { return by[m] || 0; }))); };
  return { day: pd.day, reads: pick('reads'), writes: pick('writes'), deletes: pick('deletes') };
}
// 스위치 문서 — 이 서버만 쓴다(관리자 권한), 화면은 읽기만(보안 규칙 ctl)
const CTL = function () { return db.collection('ctl').doc('fb'); };
let GUARD_ = { off: false, t: 0, day: '', why: '' };
async function guardNow(force) {
  if (!force && Date.now() - GUARD_.t < CACHE_MS) return GUARD_;
  try { const s = await CTL().get(), d = s.exists ? s.data() : {}; GUARD_ = { off: d.off === true, day: d.day || '', why: d.why || '', t: Date.now() }; }
  catch (e) { GUARD_.t = Date.now(); } // 못 읽으면 지난 값 그대로(처음이면 열림)
  return GUARD_;
}
// [2026-12-24 서버·속도 점검] 이번 달 Cloud Run 요청 수(서비스 셋 합) — 「무료 몫」 카드가 12-01에 적어 둔 글 대신 잰 값을 보이게. 6시간에 한 번만 묻고, 못 재면 null(지킴이 일은 그대로)
//  이미지 저장소 크기 기록(repository/size)은 겹친 층을 거듭 세어 실제 저장(약 1GB)보다 크게 나와 쓰지 않는다
const CLOUD_MS = Number(process.env.CLOUD_CACHE_MS || 6 * 3600000);
let CLOUD_ = { t: 0, v: null };
async function cloudUse() {
  if (Date.now() - CLOUD_.t < CLOUD_MS) return CLOUD_.v;
  CLOUD_.t = Date.now();
  try {
    const end = new Date(), start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1)), sec = Math.max(60, Math.ceil((end - start) / 1000));
    const q = new URLSearchParams({ filter: 'metric.type = "run.googleapis.com/request_count"', 'interval.startTime': start.toISOString(), 'interval.endTime': end.toISOString(),
      'aggregation.alignmentPeriod': sec + 's', 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM', 'aggregation.groupByFields': 'resource.labels.service_name' });
    const r = await fetch(MON_URL + '?' + q.toString(), { headers: { Authorization: 'Bearer ' + await gToken() } });
    if (!r.ok) throw new Error('사용량 기록 ' + r.status);
    const by = {}; let sum = 0;
    ((await r.json()).timeSeries || []).forEach(function (ts) {
      const n = (ts.resource && ts.resource.labels || {}).service_name || '?';
      (ts.points || []).forEach(function (pt) { const v = Number(pt.value && (pt.value.int64Value || pt.value.doubleValue) || 0); by[n] = (by[n] || 0) + v; sum += v; });
    });
    CLOUD_.v = { ym: start.toISOString().slice(0, 7), run: sum, by: by, at: Date.now() };
  } catch (e) { console.error('Cloud Run 요청 수 못 잼 ' + (e && e.message)); }
  return CLOUD_.v;
}
let FSUSE_ = { t: 0, v: null };
async function fsUse() {
  if (FSUSE_.v && Date.now() - FSUSE_.t < CACHE_MS) return Object.assign({}, FSUSE_.v, { cached: true });
  const c = await fsCount();
  const pct = Math.round(Math.max(c.reads / FS_QUOTA.reads, c.writes / FS_QUOTA.writes, c.deletes / FS_QUOTA.deletes) * 1000) / 10;
  const want = pct >= FS_GUARD * 100;
  const g = await guardNow(true);
  let changed = false;
  if (want !== g.off || (want && g.day !== c.day)) {
    const why = want ? '파이어베이스 하루 무료 몫 ' + pct + '% — 서울 저녁 5시쯤 다시 채워질 때까지 지금 길로' : '';
    await CTL().set({ off: want, day: c.day, why: why, pct: pct, at: Date.now() });
    changed = want !== g.off;
    GUARD_ = { off: want, day: c.day, why: why, t: Date.now() };
  }
  FSUSE_ = { t: Date.now(), v: { ok: true, day: c.day, reads: c.reads, writes: c.writes, deletes: c.deletes, quota: FS_QUOTA, pct: pct, off: want, changed: changed } };
  return FSUSE_.v;
}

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
    if ((await guardNow()).off) return send(res, 200, { ok: true, fb: 0, guard: 1 }, origin); // 무료 몫 지킴이가 닫음 — 지금 길로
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
    if ((await guardNow()).off) return send(res, 200, { ok: true, fb: 0, guard: 1 }, origin);
    const token = await admin.auth().createCustomToken('nx-admin', { adm: true });
    return send(res, 200, { ok: true, fb: 1, mode: r.mode, token: token, config: WEB }, origin);
  }
  // [2026-12-17] 이음챗 글 회수 — 세무사님 화면이 job 서버에서 회수한 뒤, 같은 글의 실시간 사본을 지우라고 부른다(저장소 규칙은 그대로: 화면은 못 지움).
  //  세무사님 로그인 표를 관리 서버(fbok)로 확인한 뒤 그 방·그 번호 문서만 지운다. 고객 화면·세무사님 다른 창은 「removed」를 받아 곧바로 걷는다.
  if (q.kind === 'drop') {
    if (typeof q.s !== 'string' || q.s.length < 10 || q.s.length > 200) return send(res, 200, { ok: false }, origin);
    const pid = String(q.pid || ''), ids = Array.isArray(q.ids) ? q.ids.filter(function (x) { return typeof x === 'string' && /^m[a-z0-9]{8,20}$/.test(x); }).slice(0, 100) : [];
    if (!/^[A-Za-z0-9_-]{4,60}$/.test(pid) || !ids.length) return send(res, 200, { ok: false }, origin);
    const r = await light({ __eumAdm: { op: 'fbok', token: q.s } });
    if (!r || r.success !== true) return send(res, 200, { ok: false }, origin);
    const col = db.collection('rooms').doc(pid).collection('msgs'), b = db.batch();
    ids.forEach(function (id) { b.delete(col.doc(id)); });
    await b.commit();
    return send(res, 200, { ok: true, n: ids.length }, origin);
  }
  return send(res, 400, { ok: false }, origin);
}

const mirror = require('./mirror')(db, light, guardNow); // [2026-12-24 속도 근본 개선 1단계] 사건·고객 목록 사본
http.createServer(function (req, res) {
  const origin = req.headers.origin || '', t0 = Date.now();
  res.on('finish', function () { USE_.sec += (Date.now() - t0) / 1000; USE_.n += 1; });
  // job 서버 1분 틱(10분마다)이 부른다 — 숫자만 돌려주고(60초 안 되풀이는 지난 값), 스위치는 이 서버가 스스로 정한다
  if (req.method === 'GET' && req.url === '/fsuse') {
    return fsUse().then(async function (v) { const cl = await cloudUse(); send(res, 200, Object.assign({}, v, { cloud: cl, use: takeUse_() }), ''); })
      .catch(function (e) { send(res, 200, { ok: false, error: String(e && e.message || e).slice(0, 120), code: e && e.code || 0, use: takeUse_() }, ''); });
  }
  if (req.method === 'OPTIONS') {
    if (!allowOrigin(origin)) { res.writeHead(403); return res.end(); }
    res.writeHead(204, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
    return res.end();
  }
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, server: 'netax-eum-token' }, origin);
  if (mirror(req, res, origin, origin === 'https://job.netax.kr' || (allowOrigin(origin) && LOCAL.test(origin)))) return; // [2026-12-24] 빠른 자리 — /mir·/mirput
  if (req.method !== 'POST' || req.url !== '/token') { res.writeHead(404); return res.end(); }
  if (origin && !allowOrigin(origin)) return send(res, 403, { ok: false }, '');
  let body = '';
  req.on('data', function (c) { body += c; if (body.length > 4000) req.destroy(); });
  req.on('end', function () {
    handle(req, res, body).catch(function (e) { console.error('출입증 오류 ' + (e && e.message)); send(res, 200, { ok: false, error: 'server' }, origin); });
  });
}).listen(Number(process.env.PORT || 8080));
