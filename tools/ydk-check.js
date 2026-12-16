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
// [12-15] 넥스가 부리는 동작 — 문(원격·결제·비밀번호는 늘 안 누름 / 마감·전자신고 파일·지우기는 [실행] 표가 있어야)
const putR = (j) => link('ydk_put_', [j]).r;
ok(putR({ op: 'open', hwnd: 5, text: '원격접속' }).ok === false, '원격접속은 누르지 않음');
ok(putR({ op: 'open', hwnd: 5, text: '마감저장' }).need === 'approval', '마감저장은 [실행] 표 없으면 멈춤');
ok(putR({ op: 'open', hwnd: 5, text: '전자신고 파일 작성하기' }).need === 'approval', '전자신고 파일 만들기는 [실행] 표 없으면 멈춤');
ok(putR({ op: 'open', hwnd: 5, text: '삭제' }).need === 'approval', '지우기는 [실행] 표 없으면 멈춤');
ok(putR({ op: 'open', hwnd: 5, text: '양도세 신고서' }).ok === true, '탭 누르기는 넥스가 바로');
ok(putR({ op: 'open', hwnd: 5, text: '저장' }).ok === true, '저장은 넥스가 바로(계산·저장은 넥스 몫)');
ok(putR({ op: 'fill', hwnd: 5, label: '비밀번호', value: '1' }).ok === false, '비밀번호 칸에는 넣지 않음');
ok(putR({ op: 'fill', hwnd: 5, value: '1' }).ok === false, '칸 이름 없는 fill 거절');
ok(putR({ op: 'tap', hwnd: 5, x: 3 }).ok === false, '자리 하나 빠진 tap 거절');
ok(putR({ op: 'key', hwnd: 5, key: 'F4' }).ok === false, '정해진 글쇠 밖 거절');
ok(putR({ op: 'pick', hwnd: 5, option: '해당없음' }).ok === false, '칸·자리 없는 pick 거절');
ok(putR({ op: 'open', hwnd: 5, text: '마감저장', ticket: 'ya' + '0'.repeat(20) }).ok === false, '없는 [실행] 표 거절');
const ap = link('ydk_approve_', [{ text: '마감저장', what: '시험' }]).r;
ok(ap.ok && /^ya[0-9a-f]{20}$/.test(ap.ticket), '[실행] 표 만들기');
ok(link('ydk_approve_', [{ text: '원격접속' }]).r.ok === false, '원격접속은 [실행] 표도 안 만듦');
ok(putR({ op: 'open', hwnd: 5, text: '마감저장', ticket: ap.ticket }).ok === true, '[실행] 표가 있으면 마감저장 일감 걸림');
ok(putR({ op: 'open', hwnd: 5, text: '마감저장', ticket: ap.ticket }).ok === false, '[실행] 표는 한 번만');
const tq = hand({ action: 'ydk_take' }).jobs; const tm = tq.filter((j) => j.text === '마감저장')[0];
ok(tm && tm.approved === true && tm.aptext === '마감저장' && !('ticket' in tm), '손에는 approved·aptext 만 넘기고 표 번호는 안 넘김');
const tf = tq.filter((j) => j.op === 'fill')[0];
ok(!tf, '거절된 fill 은 일감에 안 들어감');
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
const fl = job.ydk_nex_({ action: 'fill', win: '양도', label: '양도가액', value: '600000000', tab: true });
ok(fl.ok && fl.window.hwnd === 111, 'fill — 칸 이름·값을 손에 넘김');
const nd = job.ydk_nex_({ action: 'open', win: '양도', text: '마감저장' });
ok(nd.ok === false && nd.need === 'approval', '넥스 도구로 마감저장은 멈추고 카드로 보냄');
const pa = job.ydk_pressApproved_({ text: '마감저장', what: '시험', win: '양도' });
ok(pa && pa.ok === true && pa.hwnd === 111, '세무사님 [실행] → 표 만들고 그 누르기 한 번');
ok(job.ydk_dispatch_({ action: 'ydk_press', text: '마감저장', win: '없는창' }).ok === false, '[실행] 때 창이 없으면 알림');

// ---- 홈택스 파일 올리기(htx_upload) — 경로 만들기·세무관청 서버 일감 ----
{
  const calls = [];
  job.govRemote_ = function (fn, a) { calls.push([fn, a]); if (fn === 'htx_put_') return { ok: true, id: 'h1' }; if (fn === 'htx_wait_') return { ok: true, read: { uploaded: ['a.enc'] } }; };
  const u = job.ydk_htxUpload_({ files: [{ enc: '양도_윤길동.enc' }], near: '파일선택', menu: '0405050000' });
  ok(u.ok === true && calls[0][0] === 'htx_put_' && calls[0][1][0].files[0] === 'C:\\ERSDATA\\양도_윤길동.enc' && calls[0][1][0].op === 'upload', '전자신고 파일 → C:\\ERSDATA 경로로 일감');
  ok(job.ydk_htxUpload_({ files: [{ enc: '..\\x' }] }).ok === false || calls[calls.length - 2][1][0].files[0] === 'C:\\ERSDATA\\x', '경로 넘기 못 함(이름만 씀)');
  ok(job.ydk_htxUpload_({ files: [] }).ok === false, '파일 없으면 거절');
  const gov = fs.readFileSync(path.join(ROOT, 'gs-gov', 'HometaxGov.js'), 'utf8');
  const m = /var HTX_UP_OK_ = (\/.*\/);/.exec(gov); const re = m && eval(m[1]);
  ok(re && re.test('C:\\ERSDATA\\a.enc') && re.test('J:\\내 드라이브\\고객사건\\홍길동_양도\\보고서\\검토서.pdf') && !re.test('C:\\Windows\\x.dll') && !re.test('C:\\ERSDATA\\..\\x'), '세무관청 서버가 올릴 수 있는 파일 자리만 받음');
  ok(/upload: '나'/.test(gov), '세무관청 서버 동작에 upload');
}

// 주소 찾기·납세자 선택·취득가액 상세 창 흉내 — 누르면 새 창이 뜨고 확인·두 번 누름·저장이면 닫힘
global.__dlg = (inner) => { const extra = []; const ROAD = { hwnd: 51, title: '양도코리아2.0', w: 640, h: 720, exe: 'yk_yd14' }, SEL = { hwnd: 52, title: '양도코리아 2.0', w: 795, h: 496, exe: 'yk_yd14' }, ACQ = { hwnd: 53, title: '양도코리아 2.0', w: 642, h: 601, exe: 'yk_yd14' };
  const rm = (h) => { const i = extra.findIndex(w => w.hwnd === h); if (i >= 0) extra.splice(i, 1); };
  const fn = (j) => { (global.__dc = global.__dc || []).push(j); if (j.op === 'tap' && j.x === 676 && j.y === 249) extra.push(ROAD); if (j.op === 'tap' && j.x === 822 && j.y === 63) extra.push(SEL); if (j.op === 'tap' && j.x === 292 && j.y === 432) extra.push(ACQ);
    if (j.hwnd === 51 && j.op === 'tap' && j.x === 626) { fn.road = (fn.road || 0) + 1; rm(51); return { ok: true }; }
    if (j.hwnd === 52 && j.op === 'read') return { ok: true, lines: [{ text: '00028 홍길동', y: 160, h: 14 }, { text: '00029 ' + (fn.nm || '을지문덕'), y: 175, h: 14 }] };
    if (j.hwnd === 52 && j.op === 'tap' && j.double) { fn.selY = j.y; rm(52); return { ok: true }; }
    if (j.hwnd === 53 && j.op === 'keys') { (fn.acq = fn.acq || []).push(j.keys); return { ok: true }; }
    if (j.hwnd === 53 && j.op === 'tap' && j.x === 521) { rm(53); return { ok: true }; }
    if ([51, 52, 53].indexOf(j.hwnd) >= 0) return { ok: true };
    const o = inner(j); if (j.op === 'windows' && o && o.windows) return Object.assign({}, o, { windows: o.windows.concat(extra) }); return o; };
  return fn; };

// ---- 장부 → 칸 짝 표(plan) ----
{
  job.ledgerLoad_ = () => ({ rows: { 'seller.name': { v: '을지문덕', state: '확정', src: { kind: '서류', file: '등본.pdf' } }, 'seller.regNo': { v: '주민번호-시험값', state: '추정', src: { kind: '넥스' } }, 'seller.address': { v: '서울 종로구 세종대로 209', state: '확정', src: { kind: '서류' } }, 'c0.date': { v: '2026-08-27', state: '확정', src: { kind: '서류' } } } });
  job.ledgerCalcState_ = () => ({ state: { transferSellers: [{ name: '을지문덕', regNo: '주민번호-시험값', address: '서울 종로구 세종대로 209' }], transferContracts: [{ id: 'trc_c1', date: '2026-08-27', totalPrice: 600000000, totalExpenseItems: [{ label: '중개수수료', amount: 3000000 }] }], transferAssets: [{ id: 'a', transferContractId: 'trc_c1', assetType: 'house', assetKind: 'land_building', assetLocation: '서울 종로구 세종로 1 ○○아파트', acquisitionDate: '2019-03-20', acquisitionPrice: 400000000, acquisitionExpenseItems: [{ label: '취득세', amount: 4000000 }] }] }, gaps: [] });
  const p = job.ydk_plan_('C1');
  const f = (n) => p.steps.find(s => s.field === n);
  ok(p.ok && f('양도가액').value === 600000000 && f('취득일자').value === '2019-03-20' && f('자산 단추').value === '아파트' && f('자산 단추').sil === '쌍방실가', '장부 → 양도코리아 칸(양도가액·취득일자·자산 단추·쌍방실가)');
  ok(!f('필요경비') && f('취득가액 상세').how === 'acqdetail' && f('취득가액 상세').value === 404000000 && f('취득가액 상세').rows.취득세 === 4000000 && f('필요경비 상세').value === 3000000 && f('필요경비 상세').items[0].side === '양도', '필요경비 칸에 바로 넣지 않음(실제 창에서 0으로 남음) — 취득세는 취득가액 상세 창, 중개수수료는 필요경비 상세(손으로)');
  ok(f('주소').how === 'road' && f('주소').key === '세종대로 209', '납세자 주소는 도로명 주소 창 검색어(도로명+건물번호)로');
  ok(f('소재지').how !== 'jibun' && /지번/.test(f('소재지').note || ''), '소재지 지번을 못 찾으면(주소 검색 열쇠·공부 조회 없음) 손으로 남김');
  ok(!f('비과세주택여부'), '과세면 비과세주택여부 「…」 창을 건드리지 않음');
  ok(job.ydkRoadKey_('서울특별시 종로구 세종대로 209 가상아파트') === '세종대로 209' && job.ydkRoadKey_('경기도 안양시 동안구 시민대로 180번길 23') === '시민대로 180' && job.ydkRoadKey_('') === '', '도로명 검색어 뽑기');
  const pj = job.ydkParseJibun_('서울특별시 종로구 세종로 77-6');
  ok(pj && pj.gu === '종로구' && pj.dong === '세종로' && pj.bon === '77' && pj.bu === '6' && !pj.san && job.ydkParseJibun_('경기도 양평군 양서면 산 12').san === true, '지번 주소 나누기(구·동·번지·호·산)');
  if (typeof job.ledgerPubKey_ !== 'function') job.ledgerPubKey_ = (loc) => 'pub.' + String(loc || '').replace(/\s+/g, '').slice(0, 100); // CaseLedger.js 와 같은 열쇠
  job.ledgerLoad_ = () => ({ rows: {}, pub: { [job.ledgerPubKey_('서울 종로구 세종로 1 ○○아파트')]: { v: { jibun: '서울특별시 종로구 세종로 77-6' } } } });
  const pjp = job.ydk_plan_('C1'); const pjb = (pjp.steps || []).find(s => s.field === '소재지') || {};
  ok(pjb.how === 'jibun' && pjb.jibun.dong === '세종로' && pjb.jibun.bon === '77' && pjb.jibun.bu === '6' && pjb.jibun.apt === '○○아파트' && pjb.jibun.adong === '', '장부 공부 조회 지번이 있으면 지번 주소 창 일감');
  ok(!f('주민등록번호') && p.missing.some(m => m.field === '주민등록번호' && /서류로 확정되지 않은/.test(m.why)), '서류로 확정 안 된 주민번호는 넣지 않고 여쭐 것으로');
  job.ledgerLoad_ = () => ({ rows: { 'seller.regNo': { v: '주민번호-시험값', state: '확정', src: { kind: '서류', file: '등본.pdf' } } } });
  ok(job.ydk_plan_('C1').steps.some(s => s.field === '주민등록번호'), '서류로 확정된 주민번호는 넣음');
  ok(job.ydk_plan_('').ok === false, '사건 ID 없으면 거절');
}

// ---- GAS 차례표 실행기(autorun) — 12-16 「양코를 부리는것은 gas만으로도 대부분 가능할 것으로 보인다」 ----
{
  const keep = job.ydkRun_;
  job.ledgerLoad_ = () => ({ rows: { 'seller.name': { v: '을지문덕', state: '확정', src: { kind: '서류', file: '등본.pdf' } }, 'seller.regNo': { v: '주민번호-시험값', state: '추정', src: { kind: '넥스' } } } });
  const m = job.ydk_autorun_('C1', {});
  ok(m.ok === false && m.need === 'missing' && m.missing.length, '빈 값이 있으면 시작하지 않고 여쭐 것을 돌려줌');
  let calls = []; job.ydkRun_ = (j) => { calls.push(j); return { ok: true }; };
  const d = job.ydk_autorun_('C1', { partial: true });
  ok(d.dryRun && calls.length === 0 && d.jobs.some(j => j.op === 'open' && j.text === '납세자 관리') && d.jobs.some(j => j.op === 'put' && j.map === '신고서(양도)' && /양도가액/.test(j.why) && j.at.x === 549 && j.at.y === 198) && d.jobs.some(j => j.op === 'open' && j.text === '아파트') && !d.jobs.some(j => j.text === '저장'), 'dryRun은 일감 목록만(손에 안 보냄·저장 없음)');
  const WINS = [{ hwnd: 1, title: '양도코리아 2.0 - 양도소득세', w: 1023, h: 767 }, { hwnd: 2, title: '양도코리아 2.0', w: 963, h: 691 }];
  let typed = ''; // 자리로 넣은 칸(납세자 관리)은 type 뒤 read 로 다시 읽어 맞댐 — 흉내 손은 마지막에 넣은 글을 그 자리 글자로 돌려줌
  const readBack = (j) => ({ ok: true, lines: [{ words: [221, 384, 549, 624, 864].map(x => ({ x: x - 30, y: (j.y0 || 0) + 16, t: typed })) }] });
  let bad = '', sheetOpen = false; // 신고서 창(1020×772)은 자산 단추를 누른 뒤에 뜸
  const SHEET = { hwnd: 3, title: '【양도코리아】 을지문덕 ▶ 아파트 ▶ 쌍방실가', w: 1020, h: 772 };
  const winsNow = () => sheetOpen ? WINS.concat([SHEET]) : WINS;
  job.ydkRun_ = __dlg((j) => { calls.push(j); if (j.op === 'windows') return { ok: true, windows: winsNow() }; if (j.op === 'open' && j.text === '아파트') sheetOpen = true; if (j.op === 'type') { typed = (bad === '양도가액' && j.x === 549 && j.y === 198) ? '엉뚱' : j.text; return { ok: true }; } if (j.op === 'read') return readBack(j); return { ok: true, msg: '누름' }; });
  calls = []; sheetOpen = false; const r = job.ydk_autorun_('C1', { partial: true, dryRun: false });
  ok(r.paused === true && r.done.length >= 2 && r.done.every(x => x.ok) && !calls.some(c => c.text === '저장'), '저장 없이 부르면 납세자 칸만 넣고 멈춤(저장 안 누름)');
  calls = []; global.__dc = []; sheetOpen = false; const rs = job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true });
  const sheetTypes = calls.filter(c => c.op === 'type' && c.hwnd === 3), tabI = calls.findIndex(c => c.op === 'tap' && c.hwnd === 3 && c.x === 298 && c.y === 63);
  const rdx = rs.jobs.findIndex(j => j.op === 'addr' && j.kind === 'road'), sdx = rs.jobs.findIndex(j => j.op === 'select'), adx = rs.jobs.findIndex(j => j.op === 'open' && j.text === '아파트'), cdx = rs.jobs.findIndex(j => j.op === 'open' && j.text === '쌍방실가'), qdx = rs.jobs.findIndex(j => j.op === 'acq');
  ok(rdx > 0 && rs.jobs[rdx + 1].text === '저장' && rs.jobs[rdx + 2].text === '닫기' && sdx === rdx + 3 && adx === sdx + 1 && cdx === adx + 1 && qdx > cdx, '납세자: 주소 찾기 → 저장 → 닫기 → 납세자 선택 → 자산 단추 → 쌍방실가 → … 취득가액 상세');
  ok(rs.ok && __dc.some(c => c.op === 'type' && c.hwnd === 51 && c.text === '세종대로 209') && __dc.some(c => c.hwnd === 52 && c.double && c.y === 182) && __dc.some(c => c.hwnd === 53 && /\{DEL\}4000000\{ENTER\}/.test(c.keys)), '도로명 창에 검색어·납세자 선택 창 이름 줄 두 번 누름·취득가액 상세 창에 취득세 — ' + (rs.error || ''));
  ok(rs.ok && rs.done.length === rs.jobs.length && rs.done.every(x => x.ok) && sheetTypes.length >= 3 && sheetTypes.every(c => c.x && c.y) && tabI > calls.lastIndexOf(sheetTypes[sheetTypes.length - 1]) && calls.filter(c => c.text === '저장').length === 1 && calls.filter(c => c.op === 'tap' && c.hwnd === 3 && c.x === 298 && c.y === 63).length === 2, 'save:true면 끝까지 — 신고서 칸은 자리 지도로 눌러 넣고 다시 읽어 맞댐·끝에 「양도계산명세」 탭으로 넘겨 남김·「저장」은 납세자 창만');
  bad = '양도가액'; calls = []; sheetOpen = false; const r2 = job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true });
  ok(r2.ok === false && /양도가액/.test(r2.error) && /마감/.test(r2.error) && r2.done[r2.done.length - 1].ok === false && r2.stopAt != null, '넣은 칸 글이 다르면 거기서 멈춤');
  sheetOpen = true; bad = ''; ok(job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true, from: r2.stopAt }).done[0].i === r2.stopAt, '멈춘 곳부터 이어서(from)');
  bad = ''; job.ydkRun_ = __dlg((j) => j.op === 'windows' ? { ok: true, windows: WINS } : (j.text === '저장' ? { ok: false, need: 'approval', what: '저장' } : (j.op === 'type' ? (typed = j.text, { ok: true }) : (j.op === 'read' ? readBack(j) : { ok: true, got: j.value }))));
  const r3 = job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true });
  ok(r3.ok === false && r3.need === 'approval', '[실행]이 필요한 단추를 만나면 멈추고 알림');
  // 납세자 관리 칸 이름이 그림이라 자리 지도로 — 신규등록 → 안내 창 「확인」 → 칸 눌러 넣고 다시 읽어 맞댐(12-16 실제 창에서 잰 자리)
  calls = []; job.ydkRun_ = __dlg((j) => { calls.push(j); if (j.op === 'windows') return { ok: true, windows: WINS }; if (j.op === 'tap' && j.x === 743) return { ok: true, popup: { hwnd: 9, text: '동일 양도인이 여러번 양도하는 경우 하나의 납세자 코드를 … 확인' } }; if (j.op === 'type') { typed = j.text; return { ok: true }; } if (j.op === 'read') return readBack(j); return { ok: true, got: j.value }; });
  const rm = job.ydk_autorun_('C1', { partial: true, dryRun: false });
  const ti = calls.findIndex(c => c.op === 'tap' && c.x === 743);
  ok(rm.paused && ti > 0 && calls[ti + 1].op === 'open' && calls[ti + 1].hwnd === 9 && calls[ti + 1].text === '확인' && calls.some(c => c.op === 'tap' && c.x === 384 && c.y === 210) && calls.some(c => c.op === 'type' && c.text === '을지문덕' && c.clear) && rm.done.every(x => x.ok), '납세자 관리 — 신규등록·안내 창 확인·성명 칸 자리로 넣고 다시 읽어 맞댐');
  typed = ''; job.ydkRun_ = (j) => j.op === 'windows' ? { ok: true, windows: WINS } : (j.op === 'type' ? { ok: true } : (j.op === 'read' ? { ok: true, lines: [{ words: [{ x: 384, y: 205, t: '엉뚱한값' }] }] } : { ok: true }));
  const rw = job.ydk_autorun_('C1', { partial: true, dryRun: false });
  ok(rw.ok === false && /성명/.test(rw.error) && /다시 읽은 글이 다름/.test(rw.error), '자리로 넣은 칸을 다시 읽어 다르면 멈춤');
  // [12-16 가상사건] 글자 읽기가 한글 이름을 틀리게 읽어도(「O기L」) 그 자리 글 칸의 글이 맞으면 넘어감 — 칸 글까지 다르면 멈춤
  const W2 = [WINS[0], Object.assign({}, WINS[1], { x: 478, y: 194 })];
  const runEx = (fieldText) => (j) => j.op === 'windows' ? { ok: true, windows: W2 } : j.op === 'read' ? { ok: true, lines: [{ words: [{ x: 384, y: 205, t: 'O기L' }] }] } : j.op === 'children' ? { ok: true, children: [{ hwnd: 77, cls: 'ThunderRT6TextBox', x: 478 + 322, y: 194 + 202, w: 124, h: 17 }, { hwnd: 78, cls: 'ThunderRT6TextBox', x: 478 + 562, y: 194 + 202, w: 124, h: 17 }] } : j.op === 'gettext' ? { ok: true, text: j.hwnd === 77 ? fieldText : '남의 칸' } : { ok: true, msg: '누름' };
  job.ydkRun_ = __dlg(runEx('을지문덕')); const rx = job.ydk_autorun_('C1', { partial: true, dryRun: false });
  ok(rx.paused && rx.done.every(x => x.ok), '글자 읽기가 틀려도 성명 칸 글이 맞으면 넘어감(' + JSON.stringify(rx.done.map(x => x.msg)) + ')');
  job.ydkRun_ = __dlg(runEx('을지문')); const ry = job.ydk_autorun_('C1', { partial: true, dryRun: false });
  ok(ry.ok === false && /다시 읽은 글이 다름/.test(ry.error), '칸 글까지 다르면 멈춤');
  job.ydkRun_ = (j) => j.op === 'windows' ? { ok: true, windows: [WINS[0], { hwnd: 2, title: '양도코리아 2.0', w: 800, h: 600 }] } : { ok: true };
  ok(/자리 지도/.test(job.ydk_autorun_('C1', { partial: true, dryRun: false }).error || ''), '창 크기가 자리 지도와 다르면 자리로 누르지 않고 멈춤');
  ok(job.ydkLooseMatch_('010-0000℃00이', '010-0000-0000').ok && !job.ydkLooseMatch_('김', '을지문덕').ok, '다시 읽은 글 대강 맞댐(글자 읽기 한두 자 틀림 허용)');
  job.ydkRun_ = (j) => j.op === 'windows' ? { ok: true, windows: [] } : { ok: true };
  ok(/창이 없음/.test(job.ydk_autorun_('C1', { partial: true, dryRun: false }).error || ''), '창이 없으면 멈춤');
  ok(job.ydk_nex_({ action: 'autorun', caseId: 'C1', partial: true }).dryRun === true, '넥스 도구 autorun은 기본 dryRun');
  job.ydkRun_ = keep;
}

// ---- 신고 구분·신고일자·가산세 감면(12-16 세무사님 「양코가 자동이 아니면 넥스에 반영해야지」) — 넥스 계산기로 정해 양도코리아에 넣음 ----
{
  const keep = job.ydkRun_;
  const W = { NX_HOLIDAY_DATES_: (() => { const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend', 'HolidayDates.js'), 'utf8') + ';this.H=NX_HOLIDAY_DATES_;', c); return c.H; })() };
  new Function('window', fs.readFileSync(path.join(ROOT, 'gs-backend', 'manage', 'taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, ''))(W);
  job.getUiCalcEngine_ = () => W;
  job.ledgerLoad_ = () => ({ rows: { 'seller.name': { v: '을지문덕', state: '확정', src: { kind: '서류', file: '등본.pdf' } } } });
  job.ledgerCalcState_ = () => ({ state: { transferSellers: [{ name: '을지문덕' }], transferContracts: [{ id: 'trc_c1', date: '2026-06-15', totalPrice: 600000000, totalExpenseItems: [] }], transferAssets: [{ id: 'a1', transferContractId: 'trc_c1', assetType: 'house', assetKind: 'land_building', assetLocation: '서울 종로구 세종로 1 ○○아파트', acquisitionDate: '2019-03-20', acquisitionPrice: 400000000, acquisitionExpenseItems: [] }] }, gaps: [] });
  const f = (pl, n) => pl.steps.find(s => s.field === n);
  const p1 = job.ydk_plan_('C1', { filingDate: '2026-12-11' });
  ok(f(p1, '신고구분').value === '예정기한후신고' && f(p1, '신고일자').value === '2026-12-11' && /^6\./.test(f(p1, '가산세 감면').value) && f(p1, '가산세 감면').감면율 === 0.5 && /3호라목/.test(f(p1, '가산세 감면').적용조문) && f(p1, '납부일').value === '2026-12-10', '예정신고기한 지나 확정신고기한 안 기한후신고 → 양코 감면 「6」(§48②3호라목 50%)·납부일');
  const p2 = job.ydk_plan_('C1', { filingDate: '2026-08-20' });
  ok(f(p1, '납부일').value === '2026-12-10' && f(p1, '납부일').실제납부일 === '2026-12-11', '납부일 칸은 실제 납부일 전날(국세기본법 §47의4①1호 납부일 전날까지 — 양코는 칸의 날까지 셈)');
  ok(f(p2, '신고구분').value === '예정신고' && !f(p2, '가산세 감면') && !f(p2, '납부일'), '예정신고기한 안이면 예정신고·가산세 칸 안 건드림');
  const p3 = job.ydk_plan_('C1', { filingDate: '2027-07-20' });
  ok(f(p3, '신고구분').value === '확정기한후신고' && /^7\./.test(f(p3, '가산세 감면').value) && f(p3, '가산세 감면').감면율 === 0.3, '확정신고기한 지나 1~3개월 → 「7」 30%');
  ok(/^5\./.test(f(job.ydk_plan_('C1', { filingDate: '2027-12-31' }), '가산세 감면').value), '6개월 넘으면 「5.감면없음」');
  ok(f(job.ydk_plan_('C1', {}), '신고일자').value === '2026-12-11', '신고일을 안 주면 오늘');
  const d = job.ydk_autorun_('C1', { partial: true, filingDate: '2026-12-11' });
  const ji = (pred) => d.jobs.findIndex(pred);
  const iTab = ji(j => j.op === 'tap' && j.x === 382 && j.y === 63), iRad = ji(j => j.op === 'tap' && j.x === 303 && j.y === 144), iDate = ji(j => j.op === 'put' && j.at.x === 892 && j.value === '2026-12-11'), iPen = ji(j => j.op === 'penalty'), iPay = ji(j => j.op === 'paylate');
  ok(iTab >= 0 && iTab < iRad && iRad < iDate && iDate < iPen && iPen < iPay && /^6\./.test(d.jobs[iPen].option), '차례: 「양도세 신고서」 탭 → 예정기한후신고 → 신고일자 → 신고불성실 감면 → 납부지연 납부일');
  // 실제로 돌리기(흉내 손) — 가산세 창은 크기로 찾음
  const WINS = [{ hwnd: 1, title: '양도코리아 2.0 - 양도소득세', w: 1023, h: 767 }, { hwnd: 2, title: '양도코리아 2.0', w: 963, h: 691 }], SHEET = { hwnd: 3, title: '【양도코리아】 을지문덕 ▶ 아파트 ▶ 쌍방실가', w: 1020, h: 772 };
  const PEN = { hwnd: 7, title: '양도코리아 2.0', w: 622, h: 570 }, BASE = { hwnd: 8, title: '양도코리아2.0', w: 698, h: 500 }, PAY = { hwnd: 9, title: '양도코리아 2.0', w: 622, h: 507 };
  let open = { sheet: false, pen: false, base: false, pay: false }, typed = '', picked = '', calls = [], payTaps = 0;
  job.ydkRun_ = __dlg((j) => { calls.push(j);
    if (j.op === 'windows') return { ok: true, windows: WINS.concat(open.sheet ? [SHEET] : [], open.pen ? [PEN] : [], open.base ? [BASE] : [], open.pay ? [PAY] : []) };
    if (j.op === 'open' && j.text === '아파트') open.sheet = true;
    if (j.op === 'tap' && j.hwnd === 3 && j.x === 485 && j.y === 522) open.pen = true;
    if (j.op === 'tap' && j.hwnd === 3 && j.x === 485 && j.y === 549 && ++payTaps >= 3) open.pay = true; // 실제 창처럼 세 번째 누름에 열림
    if (j.op === 'tap' && j.hwnd === 7 && j.x === 228) open.base = true;
    if (j.op === 'tap' && j.hwnd === 8) open.base = false;
    if (j.op === 'tap' && (j.hwnd === 7 && j.x === 515 || j.hwnd === 9 && j.x === 499)) { open.pen = open.pay = false; }
    if (j.op === 'pick') picked = j.option;
    if (j.op === 'type') typed = j.text;
    if (j.op === 'read') return j.hwnd === 7 ? { ok: true, lines: [{ text: '④ 가산세 감면 ' + picked }] } : (j.hwnd === 9 ? { ok: true, lines: [{ text: '납부일 ' + typed }] } : { ok: true, lines: [{ words: [221, 384, 549, 624, 864, 892].map(x => ({ x: x - 30, y: (j.y0 || 0) + 16, t: typed })) }] });
    return { ok: true }; });
  const r = job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true, filingDate: '2026-12-11' });
  ok(r.ok && calls.some(c => c.op === 'pick' && c.hwnd === 7 && c.x === 600 && c.y === 447 && /^6\./.test(c.option)) && calls.some(c => c.op === 'tap' && c.hwnd === 8 && c.x === 578) && calls.some(c => c.op === 'type' && c.hwnd === 9 && c.text === '20261210') && payTaps === 3 && !open.pen && !open.pay, '신고불성실 창: 계산입력 → 기준금액 저장 → 감면 「6」 → 확인 / 납부불성실 창: ▼ 세 번째에 열림 → 납부일 칸에 신고일 전날(법: 납부일 전날까지) 숫자 8자리 → 확인 — ' + (r.error || ''));
  picked = 'x'; job.ydkRun_ = ((inner) => (j) => { const o = inner(j); if (j.op === 'pick') picked = '5.감면없음'; return o; })(job.ydkRun_);
  open = { sheet: false, pen: false, base: false, pay: false };
  const r2 = job.ydk_autorun_('C1', { partial: true, dryRun: false, save: true, filingDate: '2026-12-11' });
  ok(r2.ok === false && /감면 칸/.test(r2.error) && open.pen, '감면 칸이 다른 값이면 「확인」 안 누르고 창을 연 채 멈춤');
  job.ydkRun_ = keep; delete job.getUiCalcEngine_;
}

// ---- Code.js·Federation.js 맞물림 ----
const code = fs.readFileSync(path.join(ROOT, 'gs-backend', 'Code.js'), 'utf8');
ok(/body\.action === '__ydklink'[^\n]*ydkLinkEntry_/.test(code), 'job doPost 에 __ydklink 입구');
ok(/name: 'yangdo_korea'/.test(code) && /block\.name === 'yangdo_korea'/.test(code), '넥스 도구 정의·처리부');
ok(/넥스 도구 「양도코리아」/.test(fs.readFileSync(path.join(ROOT, 'gs-backend', 'Federation.js'), 'utf8')), '소통 이음매 줄');
ok(/yangdo_press: \{ gas: 'ydk_press'/.test(code) && /YDK_ACTIONS_\.indexOf\(body\.action\)[^\n]*\n[^\n]*ydk_dispatch_/.test(code.replace(/\r/g, '')), 'Code.js 카드·[실행] 입구');
ok(!/hometax|htx_/.test(fs.readFileSync(path.join(ROOT, 'gs-ydk', 'Ydk.js'), 'utf8').replace(/\/\/[^\n]*/g, '')), '양도코리아 서버 코드에 홈택스 코드가 섞이지 않음');

console.log((fail ? '✗' : '✓') + ' 양도코리아 도구 흉내 시험 — 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
