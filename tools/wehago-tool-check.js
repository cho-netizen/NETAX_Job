// [2026-12-08] 넥스 도구 「위하고」 1단계 — 서버 쪽(gs-backend/WehagoTool.js) 흉내 시험. node tools/wehago-tool-check.js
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
    BK_KEYS_: ['id', 'name', 'ceo', 'bno', 'wehagoPending'],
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
  const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8'), nj = fs.readFileSync(path.join(G, 'NexJob.js'), 'utf8'), fed = fs.readFileSync(path.join(G, 'Federation.js'), 'utf8');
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
  const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8'), scr = fs.readFileSync(path.join(G, 'manage', 'bookkeep.html'), 'utf8');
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
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '같은 차례는 한 번만');
  w.hooks.hour = 13; const p2 = c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }); ok(p2.job && p2.job.id !== p.job.id, '13시 차례는 새로 내줌', p2);
  let sent = []; c.tg_ready_ = () => true; c.tg_send_ = (t) => { sent.push(t); };
  c.bkwt_conn_({ ckey: k, op: 'done', id: p2.job.id, result: { ok: false, need: 'login', error: '로그인 풀림' } }); delete w.cache.bkwt_auto_try;
  ok(sent.length === 1 && /로그인/.test(sent[0]) && c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '로그인이 풀려 있으면 그 차례는 접고 한 번만 알림', sent);
  const b = c.bkwt_brief_();
  ok(b.n === 1 && b.lines[0] === '가나상사 — 통장 80 · 현금 2' && !b.quiet, '브리핑 묶음: 건수 있는 곳만', b);
  // 넥스가 건 일감이 있으면 그것이 먼저
  w.hooks.hour = 18; w.cache.bkwt_q = JSON.stringify({ id: 'whnex', op: 'read' });
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job.id === 'whnex', '넥스가 건 일감이 저절로 읽기보다 먼저');
  w.props.BKWT_AUTO_OFF = '1'; delete w.cache.bkwt_q; delete w.cache.bkwt_auto_try;
  ok(c.bkwt_conn_({ ckey: k, op: 'poll', quick: 1 }).job === null, '끄면 안 돎');
  ok(fs.readFileSync(path.join(G, 'Briefing.js'), 'utf8').includes('bkwt_brief_()'), '아침 브리핑에 이음');
}
console.log(fail ? '실패 ' + fail + ' / 통과 ' + pass : '위하고 도구 서버 시험 ' + pass + ' 통과');
process.exit(fail ? 1 : 0);
