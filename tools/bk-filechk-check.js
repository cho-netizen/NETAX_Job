// 위하고 7단계 신고 점검(gs-backend/BizVatJob.js bkfile_check_)·납부서 파일 없을 때 위하고 신고서 세액으로 납부 안내 글(BookkeepDocs.js bkdoc_whPayText_·bkdoc_payPrep_) — node tools/bk-filechk-check.js
// 거래처 이름은 가짜. 서버 코드를 그대로 읽어 돌린다.
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
const rows = [
  { key: 'v1', bid: 'B1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026년 1기', due: '2026-12-25', stage: '검토', amt: '631299', calc: '631299', check: '', read: '위하고 신고서(마감) 631,299원', fid: 'F1' },
  { key: 'v2', bid: 'B1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026년 2기', due: '2026-12-25', stage: '', amt: '', calc: '', check: '', read: '', fid: 'F1' },
  { key: 'w1', bid: 'B2', name: '다라식당', tax: '원천세 신고·납부', period: '2026-11월 지급분', due: '2026-12-10', stage: '위하고 입력', amt: '185000', calc: '180000', check: '세액 다름', read: '위하고 원천세 신고서(작성 중) 185,000원 · 2명 5,000,000원', fid: '' },
  { key: 'c1', bid: 'B2', name: '다라식당', tax: '법인세 신고', period: '2025년 사업연도', due: '2026-03-31', stage: '신고', amt: '-16940', calc: '', check: '', read: '위하고 법인세 세액조정계산서(마감) -16,940원', fid: '' },
  { key: 'x1', bid: 'B1', name: '가나상사', tax: '민원증명', period: '', due: '', stage: '', amt: '', read: '' }
];
const book = [{ id: 'B1', name: '가나상사', ceo: '홍길동', clientId: 'C1' }, { id: 'B2', name: '다라식당', clientId: '' }];
const ctx = { console, bk_str_: (v, n) => String(v == null ? '' : v).slice(0, n), bk_book_: () => ({}), bk_today_: () => '2026-12-09',
  bkcal_rows_: () => rows.map((r, i) => Object.assign({ _row: i + 2 }, r)), bk_rows_: () => book,
  BKCAL_STAGES_: ['', '자료 요청', '자료 받음', '위하고 입력', '검토', '신고', '납부서 전달', '끝', '해당 없음'], BKCAL_DONE_: ['끝', '해당 없음'],
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), DriveApp: {}, MimeType: {}, PropertiesService: {}, CacheService: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BizVatJob.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepDocs.js'), 'utf8'), ctx);
ctx.bkdoc_read_ = () => ({ docs: [] }); // 기간 폴더에 납부서 파일 없음

// ① 납부 안내 글
let t = ctx.bkdoc_whPayText_(book[0], rows[0]);
eq('안내 글 ok', t.ok, true);
eq('대표님·세액·기한', /홍길동 대표님, 2026년 1기 부가가치세 확정신고 신고를 마쳤습니다\.\n- 부가가치세 확정신고 631,299원 \(납부기한 12월 25일까지\)/.test(t.text), true);
eq('부가세엔 지방소득세 말 없음', /지방소득세/.test(t.text), false);
eq('신고서 안 읽었으면 거절', /위하고 신고서도 아직 읽지 않았습니다/.test(ctx.bkdoc_whPayText_(book[0], rows[1]).error), true);
eq('마감 전이면 거절', /마감 전/.test(ctx.bkdoc_whPayText_(book[1], rows[2]).error), true);
eq('환급이면 거절', /환급·0원/.test(ctx.bkdoc_whPayText_(book[1], rows[3]).error), true);
const w2 = Object.assign({}, rows[2], { read: '위하고 원천세 신고서(마감) 185,000원' });
eq('원천세엔 지방소득세 말', /위택스에서 따로/.test(ctx.bkdoc_whPayText_(book[1], w2).text), true);
eq('담당자님(대표자 없음)', /다라식당 담당자님/.test(ctx.bkdoc_whPayText_(book[1], w2).text), true);
let p = ctx.bkdoc_payPrep_({ key: 'v1' });
eq('납부서 없으면 신고서 세액 글', [p.ok, p.fromWh, p.files.length, p.clientId], [true, true, 0, 'C1']);
p = ctx.bkdoc_payPrep_({ key: 'v2' });
eq('신고서도 없으면 거절 글 둘 다', p.ok === false && /납부서를 찾지 못했고, 위하고 신고서도/.test(p.error), true);
ctx.bkdoc_read_ = () => ({ none: true }); // 기간 폴더가 아예 없을 때(진짜 시험 서버에서 찾은 결함)
p = ctx.bkdoc_payPrep_({ key: 'v1' });
eq('기간 폴더 없어도 신고서 세액 글', [p.ok, p.fromWh], [true, true]);
ctx.bkdoc_read_ = () => ({ docs: [] });

// ③ 신고 점검
let r = ctx.bkfile_check_({ key: 'v1' });
eq('부가세 다 맞음 → ready', [r.ok, r.ready, r.code, r.part], [true, true, 'SAVQ0101', '회계']);
eq('맞춘 줄 모두 ✓', r.checks.every((c) => c.ok === 1), true);
eq('안내: 세무사님이 직접', /「신고 준비」를 누르면 위하고 「부가가치세전자신고」 제작 창까지.*인증서 암호는 세무사님이 직접/.test(r.안내), true);
r = ctx.bkfile_check_({ key: 'w1' });
eq('원천세 마감 전·계산 다름·검토 칸 → 안 됨', [r.ready, r.code], [false, 'SWER0101']);
eq('빨간 줄 셋', r.checks.filter((c) => c.ok === -1).length, 3);
r = ctx.bkfile_check_({ key: 'c1' });
eq('법인 기한 지남 → 안 됨', r.ready, false);
eq('기한후신고 말', r.checks.some((c) => /기한후신고/.test(c.t)), true);
eq('이미 신고 단계 △', r.checks.some((c) => c.ok === 0 && /이미 신고했는지/.test(c.t)), true);
eq('넥스 계산 없음은 △', r.checks.some((c) => c.ok === 0 && /넥스 계산이 없어/.test(c.t)), true);
eq('법인 화면 코드', r.code, 'SCIH0101');
const w3 = Object.assign({}, rows[2], { read: '위하고 원천세 신고서(마감) 185,000원', calc: '185000', check: '', stage: '위하고 입력', due: '2026-12-10' }); rows.push(Object.assign({}, w3, { key: 'w3' }));
r = ctx.bkfile_check_({ key: 'w3' });
eq('원천세 다 맞음 → ready·안내 변환파일 비밀번호', [r.ready, r.code, /변환파일 비밀번호·파일 제작·홈택스 제출/.test(r.안내)], [true, 'SWER0101', true]);
rows.pop();
const WPx = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/bookkeep.html'), 'utf8');
eq('화면 신고 준비가 네 화면 모두', ['SAVQ0101', 'SWER0101', 'SRER0101', 'SCIH0101'].every((c) => new RegExp(c + "\\s*:\\s*\\{\\s*kind").test(WPx)), true);
eq('신고 줄 아니면 거절', ctx.bkfile_check_({ key: 'x1' }).ok, false);
eq('없는 줄 거절', ctx.bkfile_check_({ key: 'zz' }).ok, false);
const before = JSON.stringify(rows); ctx.bkfile_check_({ key: 'v1' }); eq('점검은 아무것도 안 바꿈', JSON.stringify(rows), before);

// ④ 신고상태 적기(bkfile_state_ — 커넥터가 읽은 위하고 전자신고 신고상태)
const put = []; ctx.bkcal_tab_ = () => ({}); ctx.bkcal_put_ = (sh, at, y) => put.push([at, JSON.parse(JSON.stringify(y))]); ctx.bkwt_log_ = () => {};
eq('글자가 아니면 거절', ctx.bkfile_state_({ key: 'v2', state: '아무글' }).ok, false);
eq('부가세 줄만', ctx.bkfile_state_({ key: 'w1', state: '제작완료' }).ok, false);
let s = ctx.bkfile_state_({ key: 'v2', state: '제작완료' });
eq('제작완료 — 단계 그대로·글 남김', [s.ok, s.staged, s.row.stage, /^위하고 전자신고 제작완료/.test(s.row.read)], [true, false, '', true]);
s = ctx.bkfile_state_({ key: 'v2', state: '제출확인' });
eq('제출확인 — 단계 신고', [s.ok, s.staged, s.row.stage], [true, true, '신고']);
eq('적힌 자리는 그 줄', put[put.length - 1][0], 3);
let w = ctx.bkfile_state_({ key: 'w1', state: '미신고' });
eq('[12-10 6번] 원천 줄 미신고 — 글만', [w.ok, w.staged, /^위하고 신고현황표 미신고/.test(w.row.read)], [true, false, true]);
w = ctx.bkfile_state_({ key: 'w1', state: '신고완료', date: '2026-12-10', receipt: '접수증인쇄' });
eq('[12-10 6번] 원천 줄 신고완료 — 단계 신고·신고일 글', [w.ok, w.staged, w.row.stage, /신고일 2026-12-10 · 접수증 있음/.test(w.row.read), (w.row.read.match(/위하고 신고현황표/g) || []).length], [true, true, '신고', true, 1]);
const r1 = Object.assign({}, rows[0], { read: '위하고 전자신고 제작완료 12-08 / 위하고 신고서(마감) 631,299원' }); rows[0] = r1;
s = ctx.bkfile_state_({ key: 'v1', state: '검증완료' });
eq('앞 상태 글은 바꾸고 신고서 글은 남김', s.row.read, '위하고 전자신고 검증완료 12-09 / 위하고 신고서(마감) 631,299원');
const rD = Object.assign({}, rows[1], { stage: '끝' }); rows[1] = rD;
eq('끝난 줄은 단계 안 바꿈', ctx.bkfile_state_({ key: 'v2', state: '제출확인' }).row.stage, '끝');
const WP = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/bookkeep.html'), 'utf8');
eq('화면에 제출·검증 누르는 코드 없음', /전자파일 제출'|전자파일 검증'|홈택스 자동 전자신고'\)/.test(WP.replace(/title="[^"]*"/g, '')), false);

// ⑤ [12-09 7단계 뒤쪽·6단계 결산] 승인 표·제출 결과·결산 읽기(gs-backend/WehagoFile.js) — 가짜 캐시·가짜 텔레그램
const store = {}, sent = [], logs = [];
ctx.CacheService = { getScriptCache: () => ({ get: (k) => (k in store ? store[k] : null), put: (k, v) => { store[k] = v; }, remove: (k) => { delete store[k]; } }) };
ctx.Utilities = { getUuid: () => 'aaaabbbb-cccc-dddd-eeee-' + String(Object.keys(store).length).padStart(12, '0') };
ctx.tg_send_ = (t, o) => { sent.push({ t, o }); return { ok: true }; };
ctx.bkwt_log_ = (b, who, op) => logs.push(op); ctx.bkwt_now_ = () => '2026-12-10 09:00'; ctx.bkwt_nm_ = (v) => String(v == null ? '' : v).replace(/\s+/g, '');
const put5 = [];
ctx.bkcal_tab_ = () => ({}); ctx.bkcal_put_ = (sh, at, y) => put5.push(y);
ctx.BKWT_Q_ = 'bkwt_q'; ctx.bkwt_pending_ = () => (store.bkwt_q ? JSON.parse(store.bkwt_q) : null);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/WehagoFile.js'), 'utf8'), ctx);
let ap = ctx.bkfile_approve_({ key: 'w1' });
eq('빨간 줄 있으면 승인 표 안 만듦', [ap.ok, /빨간 줄/.test(ap.error)], [false, true]);
ap = ctx.bkfile_approve_({ key: 'v1' });
eq('다 맞으면 승인 표', [ap.ok, ap.kind, /^ap/.test(ap.apv)], [true, 'vat', true]);
eq('없는 표는 안 내줌', ctx.bkap_claim_('apNONE', 'efsubmit', '가나상사').ok, false);
eq('다른 일로는 안 내줌', ctx.bkap_claim_(ap.apv, 'closeadd', '가나상사').ok, false);
eq('다른 거래처면 안 내줌', /다릅니다/.test(ctx.bkap_claim_(ap.apv, 'efsubmit', '다라식당').error), true);
let cl = ctx.bkap_claim_(ap.apv, 'efsubmit', '가나 상사');
eq('맞는 표는 한 번 내줌', [cl.ok, cl.rec.key], [true, 'v1']);
eq('두 번째는 없음(한 번만)', ctx.bkap_claim_(ap.apv, 'efsubmit', '가나상사').ok, false);
// 텔레그램 카드 → [신고]
let cd = ctx.bkfile_card_({ key: 'v1' });
eq('카드 보냄', [cd.ok, sent.length, /fl\|ok\|/.test(JSON.stringify(sent[0].o))], [true, 1, true]);
const sid = JSON.stringify(sent[0].o).match(/fl\|ok\|(\w+)/)[1];
eq('보류는 제출 안 함', [ctx.bkfile_tgButton_(['fl', 'no', sid]).ok, !!store.bkwt_q], [true, false]);
ctx.bkfile_card_({ key: 'v1' }); const sid2 = JSON.stringify(sent[sent.length - 1].o).match(/fl\|ok\|(\w+)/)[1];
let tb = ctx.bkfile_tgButton_(['fl', 'ok', sid2]);
const job = JSON.parse(store.bkwt_q || 'null');
eq('[신고] → 커넥터 일감 efsubmit·승인 표', [tb.ok, job && job.op, job && /^ap/.test(job.apv)], [true, 'efsubmit', true]);
eq('같은 카드 두 번은 안 됨', ctx.bkfile_tgButton_(['fl', 'ok', sid2]).ok, false);
// 제출 결과
eq('모르는 단계 거절', ctx.bkfile_result_({ key: 'v1', step: 'x' }).ok, false);
let rr = ctx.bkfile_result_({ key: 'v1', step: 'submitted', text: '제출 완료', name: '가나상사' });
eq('제출 결과 진행판 줄에', [rr.ok, /위하고 제출 제출 누름/.test(put5[put5.length - 1].read)], [true, true]);
// 결산자료입력 읽기
const grids = [{ cols: ['과목', '결산분개', '결산정리사항', '결산금액(합계)'], rows: [['감가상각비', '0', '0', '0'], ['퇴직급여', '0', '3,000,000', '3,000,000'], ['상품매출원가', '1,000', '0', '1,000']] }];
let cw = ctx.bkclose_wh_({ key: 'c1', grids });
eq('결산 읽음·빈 과목 감가상각비', [cw.ok, cw.adj.length, cw.sumAdj, cw.miss.join()], [true, 1, 3000000, '감가상각비']);
eq('표 없으면 거절', ctx.bkclose_wh_({ key: 'c1', grids: [] }).ok, false);
eq('결산 읽기 전엔 승인 안 함', ctx.bkclose_approve_({ key: 'v1', op: 'closeadd' }).ok, false);
rows[3].read = '위하고 결산자료입력 읽음 12-10';
eq('마감후이월은 전표추가 뒤에만', /전표추가를 마친 뒤/.test(ctx.bkclose_approve_({ key: 'c1', op: 'yearclose' }).error), true);
let ca = ctx.bkclose_approve_({ key: 'c1', op: 'closeadd' });
eq('결산 전표추가 승인 표', [ca.ok, ctx.bkap_claim_(ca.apv, 'closeadd', '다라식당').ok], [true, true]);
eq('결산 승인은 제출을 안 받음', ctx.bkclose_approve_({ key: 'c1', op: 'efsubmit' }).ok, false);

// ⑥ 커넥터(C:\NX-extension\wehago-bg.js)의 제출·결산 — 가짜 위하고 화면·가짜 서버. 실제 위하고에는 돌리지 않음
const BG = 'C:/NX-extension/wehago-bg.js';
if (fs.existsSync(BG)) {
  const clicks = [], posts = [];
  const bctx = { console, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Promise, JSON, Date, String, Number, Object, Array, RegExp, Math,
    api: { storage: { local: { get: async (k) => ({ [k]: { key: 'K' } }) } }, debugger: { attach: async () => {}, detach: async () => {}, sendCommand: async (t, m, q) => { if (m === 'Input.dispatchMouseEvent' && q.type === 'mousePressed') clicks.push(q.x + ',' + q.y); } }, runtime: { getManifest: () => ({ version: 't' }) } },
    fetch: async () => ({ text: async () => '{}' }) };
  vm.createContext(bctx);
  vm.runInContext(fs.readFileSync(BG, 'utf8'), bctx);
  let apvOk = true; bctx.whPost_ = async (b) => { posts.push(b); if (b.op === 'apv') return apvOk ? { ok: true, rec: { key: 'v1' } } : { ok: false, error: '승인 표 없음' }; return { ok: true }; };
  let screen = { pw: { make: true, pw: 1, filled: true }, auto: { at: { x: 10, y: 10 } }, verify: { at: { x: 20, y: 20 } }, submit: { at: { x: 30, y: 30 } }, ok: {}, texts: '' }, tick = 0;
  bctx.whExec_ = async (id, fn, args) => { const w = args[0]; if (w === 'texts') { tick++; return { texts: tick < 3 ? '' : (tick < 6 ? '검증 완료 오류 0건' : '제출 완료') }; } return screen[w]; };
  const W = { id: 1, url: 'https://smarta.wehago.com/#/SAVQ0101' }, ST = { workName: '가나상사' };
  (async () => {
    let r = await bctx.whEfsubmit_(W, ST, { kind: 'vat', apv: 'apX', key: 'v1' });
    eq('승인 표 받고 시작', [r.ok, r.started, posts.some((p) => p.op === 'apv' && p.id === 'apX' && p.what === 'efsubmit')], [true, true, true]);
    for (let i = 0; i < 50 && !posts.some((p) => p.op === 'efres' && p.result.step === 'submitted'); i++) await new Promise((s) => setImmediate(s));
    eq('자동 전자신고 → 검증 → 제출 차례로 누름', clicks.join(' '), '10,10 20,20 30,30');
    eq('결과 보고 cert·verified·submitted', posts.filter((p) => p.op === 'efres').map((p) => p.result.step).join(','), 'cert,verified,submitted');
    clicks.length = 0; posts.length = 0; apvOk = false;
    r = await bctx.whEfsubmit_(W, ST, { kind: 'vat', apv: 'apY' });
    eq('승인 표 없으면 하나도 안 누름', [r.ok, clicks.length], [false, 0]);
    apvOk = true; posts.length = 0; screen.pw = { make: true, pw: 1, filled: false };
    r = await bctx.whEfsubmit_(W, ST, { kind: 'vat', apv: 'apZ' });
    eq('비밀번호 안 넣었으면 승인 표도 안 받음', [r.ok, posts.some((p) => p.op === 'apv'), clicks.length], [false, false, 0]);
    r = await bctx.whEfsubmit_({ id: 1, url: 'https://smarta.wehago.com/#/SACL0101' }, ST, { kind: 'vat', apv: 'apZ' });
    eq('다른 화면이면 거절', r.ok, false);
    screen.pw = { make: true, pw: 1, filled: true }; screen.auto = { at: null };
    r = await bctx.whEfsubmit_({ id: 1, url: 'x/SWER0101' }, ST, { kind: 'wht', apv: 'apW' });
    eq('자동 제출 단추 없는 화면(원천)은 안 누름', [r.ok, clicks.length], [false, 0]);
    // 결산 전표추가
    const cscreen = { add: { at: { x: 5, y: 5 } }, confirm: { at: { x: 6, y: 6 }, ask: '결산분개를 추가하시겠습니까?' } };
    let ct = 0; bctx.whExec_ = async (id, fn, args) => { const w = args[0]; if (w === 'texts') return { texts: ++ct > 1 ? '전표가 추가되었습니다' : '' }; return cscreen[w]; };
    r = await bctx.whCloseAct_({ id: 1, url: 'x/SACL0101' }, ST, { op: 'closeadd', apv: 'apC' });
    eq('전표추가 → 확인 누름·보고', [r.ok, r.step, clicks.join(' '), posts.some((p) => p.op === 'clres' && p.result.step === 'added')], [true, 'added', '5,5 6,6', true]);
    clicks.length = 0; apvOk = false;
    r = await bctx.whCloseAct_({ id: 1, url: 'x/SACL0101' }, ST, { op: 'closeadd', apv: 'apD' });
    eq('결산도 승인 표 없으면 안 누름', [r.ok, clicks.length], [false, 0]);
    console.log((bad ? '✗ ' : '✓ ') + ok + ' 맞음' + (bad ? ', ' + bad + ' 틀림' : ''));
    process.exit(bad ? 1 : 0);
  })().catch((e) => { console.log('✗ 커넥터 시험 멈춤', e); process.exit(1); });
} else {
  console.log((bad ? '✗ ' : '✓ ') + ok + ' 맞음(커넥터 폴더 없음 — 커넥터 시험 건너뜀)' + (bad ? ', ' + bad + ' 틀림' : ''));
  process.exit(bad ? 1 : 0);
}

