// [2026-12-11] 양도코리아 도구 흉내 시험 — 양도코리아 서버(gs-ydk/Ydk.js)·job 쪽 대리(gs-backend/YdkJob.js)를 가짜 구글 서비스로 돌린다.
// 세무사님 12-11 「별도서버에 구축하라」 — 세무관청 서버(gs-gov)와 따로 선 서버가 혼자 맞물리는지.
// 실행: node tools/ydk-check.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };

function mkGas() {
  const cache = new Map(), props = new Map();
  const ctx = {
    console, JSON, Date, Math, String, Number, Array, Object, RegExp, Error, isFinite,
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, String(v)), remove: (k) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)), deleteProperty: (k) => props.delete(k) }) },
    Utilities: {
      sleep: () => { if (ctx.__onSleep) ctx.__onSleep(); },
      formatDate: () => '2026-12-11 18:00:00',
      computeDigest: (alg, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (a) => { const u = Buffer.from(a.map((b) => (b + 256) % 256)).toString('base64url'); return u + '='.repeat((4 - u.length % 4) % 4); }, // 진짜 Apps Script처럼 끝 「=」를 붙임
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }
    },
    UrlFetchApp: { fetch: (u, o) => ctx.__fetch(u, o) },
    ContentService: { createTextOutput: (s) => ({ setMimeType: () => ({ s }) }), MimeType: { JSON: 1 } },
    __cache: cache, __props: props
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  return ctx;
}

// ---- 양도코리아 서버 ----
const ydk = mkGas();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-ydk', 'Ydk.js'), 'utf8'), ydk, { filename: 'Ydk.js' });
const LK = 'L'.repeat(64);
const HKEY = 'hand_' + 'k'.repeat(60);
ydk.__props.set('YDK_HAND_HASH', crypto.createHash('sha256').update(HKEY).digest('base64url'));
let verifyCalls = 0;
ydk.__fetch = (u, o) => { // job 서버 흉내 — 연결 열쇠 확인만
  const b = JSON.parse(o.payload);
  if (b.action === '__ydklink' && b.op === 'verify') { verifyCalls++; return { getContentText: () => JSON.stringify(b.lk === LK ? { ok: true } : { error: '인증 실패' }) }; }
  return { getContentText: () => '{"error":"?"}' };
};
const post = (body) => JSON.parse(ydk.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const link = (fn, a, lk) => post({ __ydklink: { lk: lk || LK, fn, a: a || [] } });
const hand = (body) => post(Object.assign({ key: HKEY }, body));

ok(JSON.parse(ydk.doGet({}).s).server === 'job-ydk', 'doGet 이 양도코리아 서버라 답함');
ok(post({ action: 'htx_conn' }).error === '허용되지 않은 요청입니다.', '홈택스 입구 같은 다른 요청은 받지 않음');
ok(link('__ver', [], 'X'.repeat(64)).error === '인증 실패', '틀린 연결 열쇠 거절');
ok(link('__ver').r === ydk.YDK_VERSION_, '맞는 연결 열쇠 통과');
const vc = verifyCalls; link('__ver'); ok(verifyCalls === vc, '두 번째부터는 job에 다시 묻지 않음(지문 기억)');
ok(/없는 함수/.test(link('ydk_hand_', [{}]).error || ''), '목록 밖 함수(손 입구)를 연결 길로 못 부름');
ok(link('ydk_put_', [{ op: 'click', hwnd: 1 }]).r.ok === false, '누르기 일감 거절');
ok(link('ydk_put_', [{ op: 'keys', hwnd: 1 }]).r.ok === false, '글쇠 일감 거절');
ok(link('ydk_put_', [{ op: 'read' }]).r.ok === false, '창 번호 없는 읽기 거절');
ok(link('ydk_put_', [{ op: 'read', hwnd: -3 }]).r.ok === false, '음수 창 번호 거절');
// 손 입구
ok(hand({ action: 'ydk_take', key: 'short' }).error === '열쇠가 없음', '모양 틀린 손 열쇠 거절');
ok(hand({ action: 'ydk_take', key: 'hand_' + 'z'.repeat(60) }).error === '열쇠가 맞지 않음', '틀린 손 열쇠 거절');
const e0 = hand({ action: 'ydk_take', pc: 'PC1', ver: '2026-12-11b', ydk: 1 });
ok(e0.ok && e0.jobs.length === 0, '일감 없으면 빈 목록');
const st = link('ydk_status_').r;
ok(st.handRecent === true && st.last.pc === 'PC1' && st.keyed === true, '상태에 손 프로그램 다녀감·PC 이름');
const p1 = link('ydk_put_', [{ op: 'read', hwnd: 1234, x0: 10, y0: 20, x1: 300, y1: 400, lines: true, scale: 2, evil: 'x' }]).r;
ok(p1.ok && p1.id && p1.handSeen === true, '읽기 일감 걸기');
const t1 = hand({ action: 'ydk_take' });
const j1 = t1.jobs[0] || {};
ok(t1.jobs.length === 1 && j1.id === p1.id && j1.op === 'read' && j1.hwnd === 1234 && j1.x1 === 300 && j1.lines === true && j1.scale === 2, '손 프로그램이 일감 받음(' + JSON.stringify(j1) + ')');
ok(!('evil' in j1) && !('at' in j1), '모르는 칸·내부 칸은 안 넘김');
ok(hand({ action: 'ydk_take' }).jobs.length === 0, '같은 일감 두 번 안 줌');
ok(hand({ action: 'ydk_give', id: p1.id, result: { id: p1.id, ok: true, text: '양도소득세 신고서' } }).ok, '답 돌려줌');
const w1 = link('ydk_wait_', [p1.id]).r;
ok(w1.ok && w1.text === '양도소득세 신고서', '넥스가 답 받음');
ok(!ydk.__cache.has('ydk_r_' + p1.id), '받아 간 답은 캐시에서 지움');
ok(hand({ action: 'ydk_give', id: '../x', result: {} }).ok === false, '이상한 id 거절');
// 큰 결과 — 줄을 덜고 「잘림」
const p2 = link('ydk_put_', [{ op: 'uia', hwnd: 5 }]).r; hand({ action: 'ydk_take' });
const big = { id: p2.id, ok: true, lines: new Array(500).fill({ x: 1, y: 1, text: 'a'.repeat(100) }), items: new Array(2000).fill({ name: 'b'.repeat(60) }) };
hand({ action: 'ydk_give', id: p2.id, result: big });
const w2 = link('ydk_wait_', [p2.id]).r;
ok(w2.ok && w2.cut === true && !w2.lines && w2.items.length < 2000 && JSON.stringify(w2).length <= 95000, '큰 결과는 줄을 덜고 잘림 표시(' + (w2.items || []).length + '개)');
// 손 프로그램이 안 올 때
ydk.__cache.delete('ydk_seen');
const p3 = link('ydk_put_', [{ op: 'windows' }]).r;
ok(p3.handSeen === false, '손 프로그램이 안 왔다고 알림');
const realNow = Date.now; let fake = realNow();
ydk.Date = Object.assign(function () { return new Date(); }, Date, { now: () => (fake += 5000) });
const w3 = link('ydk_wait_', [p3.id]).r;
ok(w3.need === 'hand', '손 프로그램이 안 오면 need:hand(' + JSON.stringify(w3).slice(0, 60) + ')');
ydk.Date = Date;
// 틀린 손 열쇠 30번이면 잠깐 막음
for (let i = 0; i < 30; i++) hand({ action: 'ydk_take', key: 'hand_' + 'q'.repeat(60) });
ok(hand({ action: 'ydk_take' }).error === '잠시 뒤 다시', '틀린 손 열쇠가 쌓이면 맞는 열쇠도 잠시 막음');
ydk.__cache.delete('ydk_key_bad');

// ---- job 쪽 대리(YdkJob.js) ----
const job = mkGas();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend', 'YdkJob.js'), 'utf8'), job, { filename: 'YdkJob.js' });
vm.runInContext("YDK_SERVER_URL_ = '';", job);
ok(/열리지 않았/.test(job.ydk_nex_({ action: 'status' }).error || ''), '서버 주소가 없으면 쉬운 알림');
ok(job.ydk_nex_({ action: 'click' }).ok === false, 'job 쪽도 누르기 거절');
vm.runInContext("YDK_SERVER_URL_ = 'https://script.google.com/macros/s/TEST/exec';", job);
// job → 양도코리아 서버를 흉내 서버(위 ydk)로 잇고, 손 프로그램이 같은 차례에 일감을 해 주는 흉내
const JLK = job.ydkLinkKey_();
ok(JLK.length === 64 && job.ydkLinkEntry_({ lk: JLK, op: 'verify' }).ok === true, 'job 연결 열쇠 확인');
ok(job.ydkLinkEntry_({ lk: 'x', op: 'verify' }).error === '인증 실패', 'job 쪽 틀린 연결 열쇠 거절');
ok(job.ydkLinkEntry_({ lk: JLK, op: 'call' }).error === '모르는 요청', 'job 쪽은 확인 말고는 받지 않음');
ydk.__fetch = (u, o) => { const b = JSON.parse(o.payload); return { getContentText: () => JSON.stringify(b.lk === JLK ? { ok: true } : { error: '인증 실패' }) }; };
let ydkOff = false, started = 0; // 꺼져 있음 흉내 — start 일감이 오면 켜짐
const handDo = () => { // 손 프로그램 흉내: 걸린 일감을 받아 결과를 돌려줌
  const t = hand({ action: 'ydk_take' });
  (t.jobs || []).forEach((j) => {
    let r;
    if (j.op === 'start') { if (ydkOff) { ydkOff = false; started++; } r = { id: j.id, ok: true, msg: '켬' }; }
    else if (j.op === 'windows') r = { id: j.id, ok: true, windows: ydkOff ? [] : [{ hwnd: 111, title: '양도소득세 신고서 작성', exe: 'yk_yd14', w: 800, h: 600 }, { hwnd: 222, title: '증여세', exe: 'yk_sj14', w: 800, h: 600 }] };
    else r = { id: j.id, ok: true, hwnd: j.hwnd, lines: [{ x: 1, y: 2, text: '과세표준', words: [{ x: 1 }] }] };
    hand({ action: 'ydk_give', id: j.id, result: r });
  });
};
ydk.__onSleep = handDo;
job.__fetch = (u, o) => ({ getContentText: () => ydk.doPost({ postData: { contents: o.payload } }).s, getResponseCode: () => 200 });
const s = job.ydk_nex_({ action: 'status' });
ok(s && s.ok === true && s.version === ydk.YDK_VERSION_, 'job → 양도코리아 서버 status');
const wl = job.ydk_nex_({ action: 'windows' });
ok(wl.ok && wl.windows.length === 2 && wl.windows[0].prog === 'yk_yd14', 'windows — 손 프로그램이 가져가 답함');
const rd = job.ydk_nex_({ action: 'read', win: '증여', lines: true });
ok(rd.ok && rd.hwnd === 222 && rd.window.title === '증여세' && rd.lines[0].text === '과세표준' && !rd.lines[0].words, 'read — 제목 일부로 창 고르고 낱말 자리는 덜어 냄');
ok(job.ydk_nex_({ action: 'read', win: '없는창' }).ok === false, '없는 창 이름이면 알림');
let calls = 0; const f0 = job.__fetch; job.__fetch = (u, o) => { calls++; return f0(u, o); };
const ck = job.ydk_nex_({ action: 'click', hwnd: 111 });
ok(ck.ok === false && /모르는 action/.test(ck.error || '') && calls === 0, '서버가 열려 있어도 job 쪽이 누르기를 서버에 안 보냄');
job.__fetch = f0;
ydkOff = true;
const wOff = job.ydk_nex_({ action: 'windows' });
ok(wOff.ok && wOff.windows.length === 0 && /start/.test(wOff.note || '') && started === 0, '꺼져 있으면 windows 는 켜지 않고 start 를 알려 줌');
const rOff = job.ydk_nex_({ action: 'read', win: '증여' });
ok(rOff.ok && rOff.hwnd === 222 && started === 1, '꺼져 있을 때 read 는 저절로 켜고 읽음');
ydkOff = true;
const stOn = job.ydk_nex_({ action: 'start' });
ok(stOn.ok && started === 2, 'start 로 켬');

// ---- Code.js·Federation.js 맞물림 ----
const code = fs.readFileSync(path.join(ROOT, 'gs-backend', 'Code.js'), 'utf8');
ok(/body\.action === '__ydklink'[^\n]*ydkLinkEntry_/.test(code), 'job doPost 에 __ydklink 입구');
ok(/name: 'yangdo_korea'/.test(code) && /block\.name === 'yangdo_korea'/.test(code), '넥스 도구 정의·처리부');
ok(/넥스 도구 「양도코리아」/.test(fs.readFileSync(path.join(ROOT, 'gs-backend', 'Federation.js'), 'utf8')), '소통 이음매 줄');
ok(!/hometax|htx_/.test(fs.readFileSync(path.join(ROOT, 'gs-ydk', 'Ydk.js'), 'utf8').replace(/\/\/[^\n]*/g, '')), '양도코리아 서버 코드에 홈택스 코드가 섞이지 않음');

console.log((fail ? '✗' : '✓') + ' 양도코리아 도구 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
