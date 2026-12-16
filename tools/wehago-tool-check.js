// [2026-12-08] 넥스 도구 「위하고」 1단계 — 서버 쪽(gs-backend/WehagoTool.js) 흉내 시험. node tools/wehago-tool-check.js
// [2026-12-10 기장 서버 나누기] 기장 입구는 Code.js에서 BookkeepRoutes.js(BK_ROUTES_)로 옮김 — 둘을 합쳐 「이 입구가 있나」를 본다
function codeWithBkRoutes_() { const fs = require('fs'), path = require('path'), G = path.join(__dirname, '..', 'gs-backend'); return fs.readFileSync(path.join(G, 'Code.js'), 'utf8') + '\n' + fs.readFileSync(path.join(G, 'BookkeepRoutes.js'), 'utf8').replace(/^  (bk[a-z_]+): function/gm, "body.action === '$1'"); }
//  진짜 WehagoTool.js를 가짜 캐시·속성·시트 위에서 돌린다(바깥 호출 없음). 가짜 시계: Utilities.sleep이 시간을 흘리고, 그 사이 「넥스 창」이 답을 넣는 흉내.
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend');
let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; } else { fail++; console.log('✗', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } }

function world() {
  let now = 1800000000000; const cache = {}, props = { BKWT_AUTO_OFF: '1' }, sheet = [], log = [];
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const hooks = { onSleep: null, hour: 14 };
  const ctx = {
    Date: FakeDate, JSON, Math, String, Number, Object, Array, parseInt, console,
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { formatDate: (d, tz, fmt) => (fmt === 'H' ? String(hooks.hour) : '2026-12-08 21:00'), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, t) => Array.from(require('crypto').createHash('sha256').update(String(t), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)), getUuid: () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', sleep: ms => { now += ms; if (hooks.onSleep) hooks.onSleep(cache); } },
    // 대장 흉내 — Bookkeep.js의 것 가운데 이 파일이 쓰는 것만
    BK_KEYS_: ['id', 'name', 'ceo', 'bno', 'wehagoPending'], BK_HEAD_: ['번호', '상호', '대표자', '사업자등록번호', '위하고 미처리'],
    bk_str_: (v, n) => String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim().slice(0, n || 300),
    bk_safe_: v => v,
    bk_bno_: v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5) : String(v || '').trim(); },
    bk_book_: () => ({ ss: {}, sh: { getRange: (r, c) => ({ setValue: v => { sheet.push([r, c, v]); } }) } }),
    bk_rows_: () => [{ _row: 2, id: 'B-0001', name: '가나 상사', ceo: '홍길동', bno: '1234567890' }, { _row: 3, id: 'B-0002', name: '(주)다라테크', ceo: '김법인', bno: '211-87-65432' }, { _row: 4, id: 'B-0003', name: '마바식당', ceo: '임시인', bno: '' }, { _row: 5, id: 'B-0004', name: '같은이름', ceo: '', bno: '' }, { _row: 6, id: 'B-0005', name: '같은이름', ceo: '', bno: '' }],
    bk_tab_: () => ({ appendRow: r => { log.push(r); } })
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(G, 'WehagoTool.js'), 'utf8'), ctx, { filename: 'WehagoTool.js' });
  return { ctx, cache, props, sheet, log, hooks };
}

// 1. 수임처 읽은 것 적기 — 사업자번호·상호·대표자 이름으로 짝, 주민번호 모양은 받지 않음
{
  const w = world();
  const r = w.ctx.bkwt_save_({ rows: [
    { name: '가나상사', bno: '123-45-67890', bank: '80', bill: '0', card: '0', cash: '2' },
    { name: '다라테크 주식회사', bno: '211-87-65432', bank: '0', bill: '99+', card: '63', cash: '22' },
    { name: '임시인', bno: '720215-2******', bank: '0', bill: '0', card: '1', cash: '0' },
    { name: '같은이름', bno: '', bank: '3', bill: '0', card: '0', cash: '0' },
    { name: '대장에없는곳', bno: '999-99-99999', bank: '1', bill: '0', card: '0', cash: '0' }
  ] });
  ok(r.ok && r.rows.length === 5, '다섯 곳 받음', r);
  ok(r.matched === 3, '짝 셋(사업자번호 둘·개인은 대표자 이름 하나)', r.matched);
  ok(r.unmatched.length === 2 && /같은이름\(대장에 2곳\)/.test(r.unmatched.join()), '같은 이름 둘은 짝 안 지음·없는 곳은 못 맞춤', r.unmatched);
  ok(w.sheet.length === 3 && w.sheet.every(x => x[1] === 5), '대장 「위하고 미처리」 칸에만 세 줄 적음', w.sheet);
  ok(/통장 80 · 계산서 0 · 카드 0 · 현금 2 \(2026-12-08 21:00\)/.test(w.sheet[0][2]), '적은 글 모양', w.sheet[0]);
  ok(/99\+/.test(w.sheet[1][2]), '99+ 그대로', w.sheet[1]);
  ok(r.rows[2].bno === '' && r.rows[2].person === true && !/720215/.test(JSON.stringify(r) + w.props.BKWT_SNAP), '주민등록번호 모양은 받지도 남기지도 않음');
  ok(w.log.length === 1 && w.log[0][2] === '수임처 읽기' && /수임처 5곳/.test(w.log[0][4]) && w.log[0][5] === '세무사님', '기록 한 줄(칸 차례 맞음)', w.log[0]);
  const st = w.ctx.bkwt_status_();
  ok(st.ok && st.rows.length === 5 && st.at, '읽어 둔 것 다시 보기', st);
  ok(w.ctx.bkwt_save_({ rows: [] }).ok === false, '빈 목록은 거절');
}
// 2. 넥스 도구 — 읽기 아닌 동작·빠진 칸은 거절, status는 위하고를 건드리지 않음
{
  const w = world();
  ok(w.ctx.bkwt_nex_({ action: 'status' }).ok === true && !w.cache.bkwt_q, 'status는 일감을 걸지 않음');
  let queued = false; w.hooks.onSleep = (cache) => { if (cache.bkwt_q) queued = true; };
  const bad = w.ctx.bkwt_nex_({ action: '전표전송' });
  ok(bad.ok === false && /action은/.test(bad.error || '') && !queued, '1단계에 없는 동작은 거절·일감 안 걸림', bad);
  ok(w.ctx.bkwt_nex_({ action: 'open' }).ok === false, 'open에 이름이 없으면 거절');
  ok(w.ctx.bkwt_nex_({ action: 'screen' }).ok === false, 'screen에 코드가 없으면 거절');
}
// 3. 넥스 도구 — 일감을 걸고, 넥스 창이 답을 넣으면 받아 돌려줌
{
  const w = world(); let seen = null, n = 0;
  w.hooks.onSleep = (cache) => { n++; if (n === 3 && cache.bkwt_q) { seen = JSON.parse(cache.bkwt_q); const pk = w.ctx.bkwt_status_({ peek: 1 }); ok(pk.pending && pk.pending.id === seen.id, '넥스 창이 묻는 입구가 걸린 일감을 줌', pk);
    w.ctx.bkwt_done_({ id: seen.id, result: { ok: true, client: '가나상사', screen: '통장', read: { title: '통장(2기)', text: '가'.repeat(9000), tables: new Array(12).fill([['a']]), buttons: [], dialogs: [] } } }); } };
  const r = w.ctx.bkwt_nex_({ action: 'screen', code: 'SAAC0107', max: 3000 });
  ok(seen && seen.op === 'screen' && seen.code === 'SAAC0107' && seen.max === 3000, '걸린 일감 모양', seen);
  ok(r.ok && r.screen === '통장' && r.read.text.length === 3000 && r.read.tables.length === 8, '답을 받아 줄여 돌려줌', { ok: r.ok, t: r.read && r.read.text.length, tb: r.read && r.read.tables.length });
  ok(!w.cache.bkwt_q, '끝나면 일감이 지워짐');
  ok(w.log.length === 1 && w.log[0][5] === '넥스' && w.log[0][2] === 'screen', '넥스가 시킨 것으로 기록', w.log[0]);
}
// 4. 넥스 도구 — clients 답은 대장에 적고 돌려줌
{
  const w = world(); let n = 0;
  w.hooks.onSleep = (cache) => { n++; if (n === 1) { const q = JSON.parse(cache.bkwt_q); w.ctx.bkwt_done_({ id: q.id, result: { ok: true, rows: [{ name: '가나상사', bno: '123-45-67890', bank: '5', bill: '0', card: '0', cash: '0' }] } }); } };
  const r = w.ctx.bkwt_nex_({ action: 'clients' });
  ok(r.ok && r.matched === 1 && w.sheet.length === 1 && w.log[0][5] === '넥스', 'clients — 대장에 적고 넥스 이름으로 기록', r);
}
// 5. 넥스 도구 — 넥스 창이 없으면(답 없음) 기다리다 안내를 돌려주고 일감을 거둠
{
  const w = world();
  const r = w.ctx.bkwt_nex_({ action: 'read' });
  ok(r.ok === false && /넥스 화면/.test(r.error) && /커넥터/.test(r.error), '답이 없으면 까닭 안내', r);
  ok(!w.cache.bkwt_q, '기다리다 끝나면 일감을 거둠');
}
// 6. 넥스 도구 — 로그인이 풀렸다는 답은 그대로 전함, 앞 일감이 남아 있으면 겹쳐 걸지 않음
{
  const w = world(); let n = 0;
  w.hooks.onSleep = (cache) => { n++; if (n === 1) { const q = JSON.parse(cache.bkwt_q); w.ctx.bkwt_done_({ id: q.id, result: { ok: false, need: 'login', error: '위하고 로그인이 풀려 있습니다' } }); } };
  const r = w.ctx.bkwt_nex_({ action: 'open', name: '가나상사' });
  ok(r.ok === false && r.need === 'login', '로그인 풀림 그대로 전함', r);
  w.cache.bkwt_q = JSON.stringify({ id: 'whOLD', op: 'read' });
  ok(w.ctx.bkwt_nex_({ action: 'read' }).ok === false && JSON.parse(w.cache.bkwt_q).id === 'whOLD', '앞 일감이 있으면 겹쳐 걸지 않음');
  ok(w.ctx.bkwt_done_({ id: '' }).ok === false, '번호 없는 답은 거절');
}
// 7. 다른 파일에 이어진 줄 — 입구·넥스 도구·진행 답·이음매·화면
{
  const code = codeWithBkRoutes_(), nj = fs.readFileSync(path.join(G, 'NexJob.js'), 'utf8'), fed = fs.readFileSync(path.join(G, 'Federation.js'), 'utf8') + fs.readFileSync(path.join(G, 'CommSeams.js'), 'utf8'); // 12-17 이음매 점검표는 CommSeams.js로
  const bk = fs.readFileSync(path.join(G, 'Bookkeep.js'), 'utf8'), scr = fs.readFileSync(path.join(G, 'manage', 'bookkeep.html'), 'utf8'), chat = fs.readFileSync(path.join(G, 'manage', 'aichat.html'), 'utf8');
  ['bkwt_save', 'bkwt_status', 'bkwt_note', 'bkwt_done'].forEach(a => ok(code.includes("body.action === '" + a + "'"), '서버 입구 ' + a));
  ok(/name: 'wehago',/.test(code) && code.includes("block.name === 'wehago'"), '넥스 도구 wehago 정의·실행');
  ok(!/enum: \[[^\]]*'(write|click|type|upload|send)'/.test(code.slice(code.indexOf("name: 'wehago'"), code.indexOf("name: 'wehago'") + 3000)), '1단계 도구에 쓰는 동작이 없음');
  ok(nj.includes('bkwt_pendingForScreen_') && nj.includes("wehago: '위하고 보기'"), '넥스 일감 진행 답에 위하고 일감·도구 이름표');
  ok(fed.includes('넥스 도구 「위하고」 1단계'), '이음매 점검 줄');
  ok(bk.includes("['위하고 미처리', 'wehagoPending']") && bk.indexOf("'wehagoPending']") > bk.indexOf("'autoGuide']"), '대장 칸은 맨 끝에 더함(예전 시트 칸 차례 그대로)');
  ok(scr.includes('id="bkbWhBtn"') && scr.includes("type: 'NX_WH'") && scr.includes('window.nxWhRunQueued_') && scr.includes("sessionStorage.getItem('nxManageSessionToken')"), '진행판 단추·커넥터 통로·넥스 일감 받기(로그인 뒤에만)');
  ok(chat.includes('window.nxWhRunQueued_(s.wh)') && chat.includes('window.nxWhWatch_(!!busy)'), '넥스 창 고리 둘');
}

// [2026-12-08 밤] 커넥터 직통 — 세무사님 「커넥터가 넥스화면을 거치지 않도록 하라」
{
  const w = world(), c = w.ctx;
  ok(c.bkwt_conn_({ ckey: '', op: 'poll' }).ok === false, '열쇠 없이는 닫힘');
  ok(c.bkwt_conn_({ ckey: 'whk_' + 'x'.repeat(64), op: 'poll', quick: 1 }).rekey === true, '등록 안 된 열쇠는 거절·다시 받으라고');
  const k = c.bkwt_key_({});
  ok(k.ok && /^whk_[0-9a-f]{64}$/.test(k.key), '열쇠 모양', k);
  ok(w.props.BKWT_CONN && w.props.BKWT_CONN.indexOf(k.key) < 0 && JSON.parse(w.props.BKWT_CONN)[0].h.length === 64, '서버에는 열쇠 지문만 둠');
  ok(c.bkwt_pendingForScreen_() === null, '일감 없으면 넥스 화면에 줄 것 없음');
  // 넥스가 일감을 걸고 기다리는 사이 커넥터가 직접 받아 가서 답을 돌려줌(넥스 화면 없음)
  let got = null, screenSaw = 'x';
  w.hooks.onSleep = () => {
    if (got) return; w.hooks.onSleep = null; // 안쪽 호출이 다시 들어오지 않게
    const p = c.bkwt_conn_({ ckey: k.key, op: 'poll', quick: 1 });
    got = p.job; screenSaw = c.bkwt_pendingForScreen_();
    const again = c.bkwt_conn_({ ckey: k.key, op: 'poll', quick: 1 });
    ok(again.ok && again.job === null, '같은 일감은 한 번만 내줌', again);
    c.bkwt_conn_({ ckey: k.key, op: 'done', id: got.id, result: { ok: true, client: '가나상사', read: { title: '통장', text: '미처리 28' } } });
  };
  const r = c.bkwt_nex_({ action: 'read' });
  ok(got && got.op === 'read', '커넥터가 일감을 직접 받음', got);
  ok(screenSaw === null, '커넥터가 받아 가는 동안 넥스 화면에는 안 줌', screenSaw);
  ok(r && r.ok && r.read && r.read.text === '미처리 28', '넥스가 답을 받음(넥스 화면 없이)', r);
  ok(!w.cache.bkwt_q, '끝난 일감은 걷힘');
  // 낮에는 일감이 걸릴 때까지 기다렸다 답함 · 밤에는 바로
  const w2 = world(), c2 = w2.ctx, k2 = c2.bkwt_key_({}); let slept = 0;
  w2.hooks.onSleep = () => { slept++; if (slept === 3) w2.cache.bkwt_q = JSON.stringify({ id: 'whlate', op: 'clients' }); };
  const p2 = c2.bkwt_conn_({ ckey: k2.key, op: 'poll' });
  ok(p2.job && p2.job.id === 'whlate' && slept === 3, '낮: 기다리는 사이 걸린 일감을 바로 받음', [p2, slept]);
  w2.hooks.hour = 2; slept = 0; delete w2.cache.bkwt_q; delete w2.cache.bkwt_t_whlate;
  ok(c2.bkwt_conn_({ ckey: k2.key, op: 'poll' }).job === null && slept === 0, '밤: 기다리지 않고 바로 답함', slept);
  // 커넥터가 90초 넘게 안 오면 예전처럼 넥스 화면이 받아 감
  const w3 = world(), c3 = w3.ctx; w3.cache.bkwt_q = JSON.stringify({ id: 'whs', op: 'read' });
  ok(c3.bkwt_pendingForScreen_() && c3.bkwt_status_({ peek: 1 }).pending.id === 'whs', '커넥터가 안 오면 넥스 화면이 받음');
  // 열쇠는 3대까지 · 끄기
  const w4 = world(), c4 = w4.ctx; let n = 0; c4.Utilities.getUuid = () => ('0000000' + (++n)).slice(-8) + '-bbbb-cccc-dddd-eeeeeeeeeeee';
  const ks = [1, 2, 3, 4].map(() => c4.bkwt_key_({}).key);
  ok(JSON.parse(w4.props.BKWT_CONN).length === 3 && c4.bkwt_conn_({ ckey: ks[0], op: 'poll', quick: 1 }).ok === false && c4.bkwt_conn_({ ckey: ks[3], op: 'poll', quick: 1 }).ok === true, '열쇠는 3대까지(오래된 것부터 밀려남)');
  c4.bkwt_key_({ off: 1 });
  ok(c4.bkwt_conn_({ ckey: ks[3], op: 'poll', quick: 1 }).ok === false, '직통 끄기 뒤에는 닫힘');
  ok(c4.bkwt_conn_({ ckey: ks[3], op: 'setkey' }).ok === false, '입구로 할 수 있는 일은 받기·돌려주기뿐');
  // 정적: 입구 자리·화면·커넥터
  const code = codeWithBkRoutes_(), scr = fs.readFileSync(path.join(G, 'manage', 'bookkeep.html'), 'utf8');
  ok(code.indexOf("body.action === 'bkwt_conn'") > 0 && code.indexOf("body.action === 'bkwt_conn'") < code.indexOf("const expectedKey = props_.getProperty('API_SECRET')"), '커넥터 입구는 로그인 검사 앞(자기 열쇠로 검사)');
  ok(code.indexOf("body.action === 'bkwt_key'") > 0 && code.indexOf('PUBLIC_ACTIONS_ = [') > 0 && code.slice(code.indexOf('PUBLIC_ACTIONS_ = ['), code.indexOf('];', code.indexOf('PUBLIC_ACTIONS_ = ['))).indexOf('bkwt_') < 0, '열쇠 받기는 로그인 뒤 입구에만(공개 목록에 없음)');
  ok(scr.includes("callGas('bkwt_key'") && scr.includes("bkWh_('setkey'") && scr.includes('p.direct !== false'), '넥스 화면이 열쇠를 한 번 심음(직통 없는 1.7.0 커넥터에만)');
}

// [2026-12-08 밤] 저절로 읽기 — 하루 세 번, 커넥터 직통으로
{
  const w = world(), c = w.ctx; delete w.props.BKWT_AUTO_OFF; const k = c.bkwt_key_({}).key;
  w.hooks.hour = 7; ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '8시 전에는 저절로 읽지 않음');
  w.hooks.hour = 9; const p = c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 });
  ok(p.job && /^whauto/.test(p.job.id) && p.job.op === 'clients', '8시 뒤 처음 물으러 오면 수임처 읽기를 내줌', p);
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '하는 중에는 다시 내주지 않음');
  const d = c.bkwt_conn_({ ckey: k, op: 'done', id: p.job.id, result: { ok: true, rows: [{ name: '가나상사', bno: '123-45-67890', bank: '80', bill: '0', card: '0', cash: '2' }, { name: '조용한곳', bno: '111-11-11111', bank: '0', bill: '0', card: '0', cash: '0' }] } });
  ok(d.ok && w.sheet.length === 1 && /통장 80/.test(w.sheet[0][2]) && w.log.some(r => r[5] === 'GAS(저절로)'), '읽은 것을 대장·기록에 적음(시킨 이 GAS)', [d, w.sheet, w.log]);
  delete w.cache.bkwt_auto_try;
  const pd = c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 });
  ok(pd.job && /^whautodash/.test(pd.job.id) && pd.job.op === 'dash', '[1.9.0] 수임처 읽은 뒤 같은 차례에 대시보드도 한 번', pd);
  const dd = c.bkwt_conn_({ ckey: k, op: 'done', id: pd.job.id, result: { ok: true, dash: { status: ['D-1[12.10]', '원천세 정기 신고', '완료수임처', '0/7'], todo: [{ title: '원천세 신고', tax: true, date: '2026.12.10' }] } } });
  ok(dd.ok && JSON.parse(w.props.BKWT_DASH).status[0] === 'D-1[12.10] 원천세 정기 신고 완료수임처 0/7', '대시보드 신고현황을 한 줄로 묶어 적음', [dd, w.props.BKWT_DASH]);
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '같은 차례는 한 번만');
  w.hooks.hour = 13; const p2 = c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }); ok(p2.job && p2.job.id !== p.job.id, '13시 차례는 새로 내줌', p2);
  let sent = []; c.tg_ready_ = () => true; c.tg_send_ = (t) => { sent.push(t); };
  c.bkwt_conn_({ ckey: k, op: 'done', id: p2.job.id, result: { ok: false, need: 'login', error: '로그인 풀림' } }); delete w.cache.bkwt_auto_try;
  ok(sent.length === 1 && /로그인/.test(sent[0]) && c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '로그인이 풀려 있으면 그 차례는 접고 한 번만 알림', sent);
  const b = c.bkwt_brief_();
  ok(b.n === 1 && /^신고현황/.test(b.lines[0]) && b.lines[1] === '가나상사 — 통장 80 · 현금 2' && b.lines.length === 2 && !b.quiet, '브리핑 묶음: 신고현황 한 줄 + 건수 있는 곳만', b);
  // 넥스가 건 일감이 있으면 그것이 먼저
  w.hooks.hour = 18; w.cache.bkwt_q = JSON.stringify({ id: 'whnex', op: 'read' });
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job.id === 'whnex', '넥스가 건 일감이 저절로 읽기보다 먼저');
  w.props.BKWT_AUTO_OFF = '1'; delete w.cache.bkwt_q; delete w.cache.bkwt_auto_try;
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '끄면 안 돎');
  ok(fs.readFileSync(path.join(G, 'Briefing.js'), 'utf8').includes('bkwt_brief_()'), '아침 브리핑에 이음');
}
// [2026-12-09] 1단계 남은 것 — 표 속 줄·꺼내기·화면 찾기·대장에 올리기
{
  const w = world(), c = w.ctx;
  // 「위하고 화면」 탭·폴더·대장 저장 흉내
  const menuRows = []; const files = []; const saved = [];
  c.bk_tab_ = (ss, name) => name === '위하고 화면' ? {
    getLastRow: () => menuRows.length + 1,
    getRange: (r, col, n, wd) => ({ getValues: () => menuRows.slice(r - 2, r - 2 + n).map(x => x.slice(0, wd)), clearContent: () => { menuRows.length = 0; }, setValues: v => { v.forEach((x, i) => { menuRows[r - 2 + i] = x; }); } })
  } : { appendRow: r => { w.log.push(r); } };
  c.bkcal_clientFolder_ = (book, o) => ({ id: 'F-' + o.id });
  c.getOrCreateSubfolder_ = (f, name) => ({ getUrl: () => 'https://drive/' + f.id + '/' + name, createFile: (n, body, mime) => { files.push({ n, body, mime, in: f.id + '/' + name }); return { getName: () => n, getUrl: () => 'https://drive/file/' + files.length }; } });
  c.bk_save_ = (b) => { saved.push(b.row); return { ok: true, row: { id: 'B-0099' } }; };

  // 화면 찾기 — 자주 쓰는 화면은 위하고를 읽지 않아도 나옴
  const f1 = c.bkwt_nex_({ action: 'find', q: '통장' });
  ok(f1.ok && f1.screens.some(s => s.code === 'SAAC0107' && s.part === '회계') && !w.cache.bkwt_q, 'find: 통장 → 회계 SAAC0107(일감 안 걸림)', f1);
  ok(c.bkwt_find_('').ok === false, 'find: 빈 말은 거절');
  // 차림표 적어 두기 — 덜 읽힌 것(5줄 미만)은 덮지 않음, 갈래마다 갈아 끼움
  const groups = [{ group: '세무조정', items: [1, 2, 3, 4, 5, 6].map(i => ({ code: 'SRNE010' + i, name: '조정 화면 ' + i })).concat([{ code: 'x', name: '짧은 코드' }, { code: 'SRNE0199', name: '새창으로 열기' }]) }];
  ok(c.bkwt_menuSave_('조정', { groups: [{ group: 'g', items: [{ code: 'AAAA0001', name: '하나' }] }] }) === 0 && menuRows.length === 0, '덜 읽힌 차림표는 안 적음');
  ok(c.bkwt_menuSave_('조정', { groups }) === 6 && menuRows.length === 6, '차림표 여섯 줄 적음(모양 안 맞는 코드·새창 줄은 뺌)', menuRows.length);
  c.bkwt_menuSave_('급여', { groups: [{ group: '급여', items: [1, 2, 3, 4, 5].map(i => ({ code: 'SWZZ000' + i, name: '급여 화면 ' + i })) }] });
  c.bkwt_menuSave_('조정', { groups });
  ok(menuRows.length === 11, '같은 갈래를 다시 읽으면 갈아 끼움(겹쳐 쌓지 않음)', menuRows.length);
  const f2 = c.bkwt_find_('조정 화면 3');
  ok(f2.ok && f2.screens.length === 1 && f2.screens[0].code === 'SRNE0103' && f2.screens[0].part === '조정', 'find: 적어 둔 화면에서 찾음', f2);
  ok(c.bkwt_find_('없는화면이름').screens.length === 0 && /menu/.test(c.bkwt_find_('없는화면이름').message), 'find: 없으면 menu로 읽으라고 안내');

  // 넥스 read — 표 속 줄은 rows 줄까지, 전체 줄 수는 그대로 알려 줌
  const grid = { cols: ['월/일', '적요', '입금액', '출금액', '잔액'], total: 300, rows: Array.from({ length: 300 }, (_, i) => ['12/0' + (i % 9 + 1), '적요 ' + i, String(i * 1000), '', String(i * 5000)]) };
  const answer = (res) => { w.hooks.onSleep = (cache) => { if (cache.bkwt_q) { const q = JSON.parse(cache.bkwt_q); w.ctx.bkwt_done_({ id: q.id, result: res(q) }); } }; };
  let seenQ = null;
  answer(q => { seenQ = q; return { ok: true, client: '가나상사', read: { title: '통장 - Smart A', text: '화면 글', grids: [grid] } }; });
  const r1 = c.bkwt_nex_({ action: 'read' });
  ok(r1.ok && r1.read.grids[0].rows.length === 60 && r1.read.grids[0].total === 300 && r1.read.grids[0].shown === 60 && seenQ.rows === 60, 'read: 표 속 줄 기본 60줄·전체 300줄이라고 알려 줌', r1.read && r1.read.grids[0] && [r1.read.grids[0].rows.length, r1.read.grids[0].total]);
  const r2 = c.bkwt_nex_({ action: 'read', rows: 9999 });
  ok(seenQ.rows === 400 && r2.read.grids[0].rows.length === 300, 'read: rows는 400까지', seenQ.rows);
  // 큰 답은 표 줄을 줄여 캐시에 담는다(글자를 중간에서 자르지 않음)
  const big = { ok: true, read: { title: 't', text: 'x', grids: [{ cols: ['가', '나'], total: 3000, rows: Array.from({ length: 3000 }, (_, i) => ['줄 ' + i + ' 가나다라마바사아자차카타파하', '123,456,789']) }] } };
  const fit = c.bkwt_fit_(big), back = JSON.parse(fit);
  ok(fit.length <= 95000 && back.ok && back.read.grids[0].rows.length < 3000 && back.read.grids[0].rows.length > 100 && back.read.grids[0].cut === true && back.read.grids[0].total === 3000, '큰 답은 표 줄을 줄여 담음(깨지지 않음)', [fit.length, back.read && back.read.grids[0].rows.length]);
  ok(c.bkwt_fit_({ ok: true, read: { text: '짧음' } }) === JSON.stringify({ ok: true, read: { text: '짧음' } }), '작은 답은 그대로');

  // 꺼내기 — 거래처 폴더 「위하고 꺼낸 것」에 CSV
  const ex = c.bkwt_export_({ name: '가나상사', bno: '123-45-67890', title: '통장 - Smart A', grids: [{ cols: ['적요', '금액'], total: 3, rows: [['이자, 입금', '1,000'], ['=SUM(A1)', '-500'], ['"따옴"', '0']] }, { cols: [], rows: [] }] });
  ok(ex.ok && ex.client === '가나 상사' && files.length === 1 && files[0].in === 'F-B-0001/위하고 꺼낸 것' && /^위하고_통장_\d|^위하고_통장_/.test(files[0].n) && /\.csv$/.test(files[0].n), '꺼내기: 그 거래처 폴더 「위하고 꺼낸 것」에 파일 하나(빈 표는 뺌)', [ex, files.map(f => f.n)]);
  ok(files[0].body.charCodeAt(0) === 0xFEFF && files[0].body.includes('"이자, 입금","1,000"') && files[0].body.includes("'=SUM(A1),-500") && files[0].body.includes('"""따옴""",0'), '꺼내기: 엑셀이 한글·쉼표·따옴표를 바로 읽고 수식 글은 글자로', files[0].body);
  ok(w.log.some(r => r[2] === '꺼내기' && r[1] === '가나 상사'), '꺼내기 기록 한 줄');
  ok(c.bkwt_export_({ name: '대장에없는곳', grids: [grid] }).ok === false && c.bkwt_export_({ name: '같은이름', grids: [grid] }).ok === false && files.length === 1, '꺼내기: 대장에 없거나 둘이면 저장 안 함');
  ok(c.bkwt_export_({ name: '가나상사', grids: [] }).ok === false, '꺼내기: 표가 없으면 거절');
  // 넥스 save — 지금 화면을 읽어 바로 저장, 넥스에게는 앞 5줄만
  answer(q => ({ ok: true, client: '가나상사', read: { title: '통장 - Smart A', grids: [grid] } }));
  const sv = c.bkwt_nex_({ action: 'save', name: '가나상사' });
  ok(sv.ok && files.length === 2 && sv.files[0].rows === 300 && sv.grids[0].rows.length === 5 && seenQ === seenQ, 'save: 300줄 모두 파일로·넥스에게는 앞 5줄', sv);
  answer(q => ({ ok: false, need: 'login', error: '로그인 풀림' }));
  ok(c.bkwt_nex_({ action: 'save', name: '가나상사' }).ok === false && files.length === 2, 'save: 못 읽으면 저장 안 함');
  // menu — 읽으면 저절로 적어 둠
  menuRows.length = 0;
  answer(q => ({ ok: true, part: '조정', menu: { groups } }));
  const mn = c.bkwt_nex_({ action: 'menu' });
  ok(mn.ok && mn.saved === 6 && menuRows.length === 6, 'menu: 읽은 차림표를 저절로 적어 둠', mn.saved);

  // 대장에 올리기
  const ad = c.bkwt_adopt_({ name: '대장에없는곳', bno: '999-99-99999' });
  ok(ad.ok && saved.length === 1 && saved[0].name === '대장에없는곳' && saved[0].bno === '999-99-99999' && ad.id === 'B-0099', '대장에 올리기: 이름·사업자번호만', [ad, saved]);
  ok(c.bkwt_adopt_({ name: '가나상사', bno: '123-45-67890' }).ok === false && saved.length === 1, '이미 있는 곳은 다시 올리지 않음');
  const ad2 = c.bkwt_adopt_({ name: '개인수임처', bno: '720215-2******' });
  ok(ad2.ok && !('bno' in saved[1]) && !/720215/.test(JSON.stringify(saved)), '주민등록번호 모양은 대장에 안 올림', saved[1]);
  ok(c.bkwt_adopt_({ name: '' }).ok === false, '이름 없으면 거절');

  // 입구·도구 정의
  const code = codeWithBkRoutes_();
  ok(['bkwt_export', 'bkwt_adopt', 'bkwt_menu', 'bkwt_find'].every(a => code.includes("body.action === '" + a + "'")), '서버 입구 넷');
  ok(/enum: \['status', 'find', 'flow', 'account', 'clients', 'dash', 'agent', 'open', 'menu', 'screen', 'read', 'save', 'acctPlan', 'vat', 'wht', 'pay', 'efstat', 'efrep', 'inc', 'corp', 'filecheck']/.test(code), '넥스 도구에 find·flow·account·dash·agent·save·acctPlan·vat·wht·pay·inc·corp·filecheck·efstat·efrep');
  ok(['bkwt_dash', 'bkwt_agent', 'bkwt_flow'].every(a => code.includes("body.action === '" + a + "'")) && !/bkwt_dash|bkwt_agent|bkwt_flow/.test(code.slice(code.indexOf('PUBLIC_ACTIONS_'), code.indexOf('];', code.indexOf('PUBLIC_ACTIONS_')))), '[1.9.0] 입구 셋은 로그인 뒤에만');
  const pub = code.slice(code.indexOf('PUBLIC_ACTIONS_'), code.indexOf('];', code.indexOf('PUBLIC_ACTIONS_')));
  ok(!/bkwt_export|bkwt_adopt|bkwt_menu|bkwt_find/.test(pub), '새 입구는 로그인 없이 못 부름');
}
// [2026-12-09 1.9.0] 화면 사전·흐름·계정과목·조건·수임처관리
{
  const w = world(), c = w.ctx;
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'wehago-screens.json'), 'utf8'));
  c.BKWT_DICT_ = dict;
  const fd = c.bkwt_find_('통장');
  ok(fd.ok && fd.screens[0].code === 'SAAC0107' && fd.screens[0].conds && fd.screens[0].fn.some(x => /전표전송〔쓰기〕/.test(x)) && fd.screens[0].fn.some(x => /엑셀서식 불러오기〔쓰기〕/.test(x)), 'find가 사전에서 통장 화면·조건·단추 등급', fd.screens[0]);
  ok(c.bkwt_find_('SWTA0101').screens[0].part === '급여', '화면 코드로도 찾음');
  ok(c.bkwt_find_('없는화면이름xyz').screens.length === 0, '없는 화면');
  const fl = c.bkwt_flow_('원천세'); ok(fl.ok && fl.flows.length && fl.flows[0].steps.length >= 3 && fl.flows[0].steps.every(x => x.차례), '일의 흐름 차례', fl);
  ok(c.bkwt_flow_('').flows.length === dict.flows.length, '흐름 이름 목록');
  const ac = c.bkwt_acct_('보통예금'); ok(ac.ok && ac.accounts.some(a => a.code === '10300'), '계정과목 이름 → 코드', ac);
  ok(c.bkwt_acct_('10100').accounts[0].name === '현금', '계정과목 코드 → 이름');
  const cd = c.bkwt_conds_({ 전표상태: '미추천', 빈칸: '', a1: 1, a2: 2, a3: 3, a4: 4, a5: 5, a6: 6, a7: 7, a8: 8 });
  ok(cd.전표상태 === '미추천' && !('빈칸' in cd) && Object.keys(cd).length === 8, '조건은 여덟 개까지·빈 값 뺌', cd);
  ok(c.bkwt_conds_(['x']) === null && c.bkwt_conds_(null) === null, '조건 꼴이 아니면 없음');
  const m = c.bkwt_agentMap_({ 기본정보: [['대표자 이름', '홍길동'], ['업태/업종', '서비스 / 세무 자문'], ['개업/폐업년월일', '2020.03.05 / -'], ['업종코드', '741201']], 수임정보관리: [['기장대행료', '110,000 원'], ['세무조정료', '0 원'], ['수임 일자', '2026.01.02']] }).fill;
  ok(m.ceo === '홍길동' && m.bizType === '서비스' && m.bizItem === '세무 자문' && m.openDate === '2020-03-05' && m.feeMonthly === '110000' && !('feeAdjust' in m) && m.startDate === '2026-01-02' && m.industryCode === '741201', '수임처관리 칸 → 대장 칸', m);
  // 대장 빈칸만 채움
  const sv = c.bkwt_agentSave_({ name: '가나상사', bno: '123-45-67890', fill: true, info: { 기본정보: [['대표자 이름', '홍길동'], ['업종코드', '741201']], 수임정보관리: [['기장대행료', '110,000 원']] } });
  ok(sv.ok && sv.id === 'B-0001' && w.sheet.every(x => x[2] !== '홍길동') && sv.filled.length === 0 && !sv.differ.length, '[대장 흉내에 칸이 없으면] 아무것도 안 적음 — 대표자는 이미 같은 값', [sv, w.sheet]);
  c.BK_KEYS_.push('industryCode', 'feeMonthly'); c.BK_HEAD_ = ['번호', '상호', '대표자', '사업자등록번호', '위하고 미처리', '업종코드', '기장료(월)'];
  const sv2 = c.bkwt_agentSave_({ name: '가나상사', bno: '123-45-67890', fill: true, info: { 기본정보: [['대표자 이름', '홍길순'], ['업종코드', '741201']], 수임정보관리: [['기장대행료', '110,000 원']] } });
  ok(sv2.filled.length === 2 && w.sheet.some(x => x[1] === 6 && x[2] === '741201') && w.sheet.some(x => x[1] === 7 && x[2] === '110000') && sv2.differ.length === 1 && !w.sheet.some(x => x[2] === '홍길순'), '빈칸만 채우고 적어 둔 값(대표자)은 그대로·다름 알림', [sv2, w.sheet]);
  const sv3 = c.bkwt_agentSave_({ name: '가나상사', bno: '123-45-67890', info: { 기본정보: [['업종코드', '741201']] } });
  ok(sv3.ok && !sv3.filled.length && w.sheet.length === 2, 'fill 없으면 읽기만');
  ok(c.bkwt_agentSave_({ name: '없는곳', info: { 기본정보: [['업종코드', '1']] } }).filled.length === 0, '대장에 없으면 적지 않음');
  // [1.9.1] 실제 크롬 첫 결과 꼴 — 날짜 뒤섞임·되풀이·단추 글자
  const dz = c.bkwt_dashSave_({ dash: { status: ['D-1[2026.11월 지급분] 원천징수이행상황신고', '완료수임처', '0/7'], todo: [{ title: '2026년 10월 귀속분 원천징수이행상황신고', date: '2026.11.10' }, { title: '2026년 1기확정 부가가치세신고', date: '2026.07.27' }, { title: '2026년 10월 귀속분 원천징수이행상황신고', date: '2026.11.10' }, { title: '완료 체크', date: '' }, { title: '2027년 지급명세서', date: '2027.01.31', who: '가나상사' }] } });
  ok(dz.todo.length === 3 && dz.todo[0].date === '2026.07.27' && dz.todo[1].n === 2 && dz.todo[2].who === '가나상사' && !dz.todo.some(t => /완료 체크/.test(t.title)), '오늘할일 날짜순·같은 일 한 줄·단추 글자 뺌', dz.todo);
  // 줄임 — 넥스에게 넘길 때 뼈대
  const t = c.bkwt_trim_({ read: { title: 'x', text: 'y', grids: [], fn: [{ name: '전표전송', key: 'F3', grade: '쓰기' }], head: [{ name: '조회', grade: '읽기' }], tabs: [{ name: '계정별', on: false }, { name: '부서별', on: true }], canvas: 1, hidden: false, conds: [{ label: '기간', kind: '날짜', value: '2026.01.01 ~ 2026.12.09' }], closed: [], note: [] } }, 5000, 60);
  const rd = (t && t.read) || t;
  ok(rd.fn[0] === '전표전송(F3)~쓰기' && rd.tabs[1] === '▶부서별' && !('canvas' in rd) && !('closed' in rd) && rd.conds.length === 1, '넥스에게 넘길 때 단추 등급·켜진 탭', rd);
  // 브리핑에 신고현황
  w.props.BKWT_DASH = JSON.stringify({ at: '2026-12-09 08:00', status: ['D-1[12.10] 원천세 정기 신고 완료수임처 0/7'], todo: [] });
  const b = c.bkwt_brief_(); ok(b.lines.length && /신고현황/.test(b.lines[0]), '아침 브리핑에 신고현황 한 줄', b);
}
// [2026-12-09 2단계] acctPlan — 넥스가 통장 미추천 줄과 넣을 안을 읽음(읽기만), 안내에 wehago_acct 카드
{
  const w = world(); let seen = null, n = 0;
  w.hooks.onSleep = (cache) => { n++; if (n === 1 && cache.bkwt_q) { seen = JSON.parse(cache.bkwt_q); w.ctx.bkwt_done_({ id: seen.id, result: { ok: true, client: '송원 세무컨설팅', canWrite: true, rows: [{ sq: '7', date: '20260408', title: '가나', out: 1444000, sug: null }, { sq: '9', date: '20260210', title: '다라', inn: 150000, sug: { cd: '412', nm: '용역수익', why: '같은 적요 2줄' } }] } }); } };
  const r = w.ctx.bkwt_nex_({ action: 'acctPlan' });
  ok(seen && seen.op === 'acctPlan', 'acctPlan 일감이 걸림', seen);
  ok(r.ok && r.canWrite === true && r.rows.length === 2 && /wehago_acct/.test(r.안내 || ''), 'acctPlan 답 — 줄·쓰기 가능·카드 안내', r);
  ok(w.log.length === 1 && w.log[0][2] === '계정 넣을 안' && /미추천 2줄/.test(w.log[0][4]), 'acctPlan 기록 한 줄', w.log[0]);
  const w2 = world(); w2.hooks.onSleep = (cache) => { if (cache.bkwt_q) { const q = JSON.parse(cache.bkwt_q); w2.ctx.bkwt_done_({ id: q.id, result: { ok: false, error: '통장 화면이 아님' } }); } };
  const r2 = w2.ctx.bkwt_nex_({ action: 'acctPlan' });
  ok(r2.ok === false && /open\(name, part=회계\)/.test(r2.error), '통장 화면이 아니면 열 차례를 알려 줌', r2);
  const bad = world().ctx.bkwt_nex_({ action: 'acct', code: '817' });
  ok(bad.ok === false && /wehago_acct/.test(bad.error), '도구로 바로 쓰기(acct)는 거절 — 카드로만', bad);
  const bs = world().ctx.bkwt_nex_({ action: 'send', sq: ['31'] });
  ok(bs.ok === false && /wehago_send/.test(bs.error), '도구로 바로 전표전송은 거절 — wehago_send 카드로만', bs);
  const bj = world().ctx.bkwt_nex_({ action: 'jnl', day: 30 });
  ok(bj.ok === false && /wehago_jnl/.test(bj.error), '도구로 바로 직접 전표는 거절 — wehago_jnl 카드로만', bj);
}
console.log(fail ? '실패 ' + fail + ' / 통과 ' + pass : '위하고 도구 서버 시험 ' + pass + ' 통과');
process.exit(fail ? 1 : 0);
