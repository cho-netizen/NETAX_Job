// [2026-12-08] 넥스 도구 「위하고」 — 서버 쪽. 계획서 총괄관리자/_기록/위하고_완전자동화_계획서_20261208.html(다섯째 판, 세무사님 「권커푸배」)
//  세무사님 12-08 「위하고를 넥스시스템의 도구로 사용하도록 하라는 것이다. 별도로 구축하지 않고 도구로서 시스템에 흡수하라는 것이다」
//                 「위하고를 도구로 사용하라는 것은 그 기능을 넥스시스템에 직접 구현하지 않으니 위하고를 항상켜두고 넥스시스템이 원하는대로 위하고를 제어하여 원하는 작업을 하도록 하여 원하는 결과를 도출하는 것이다」
//  가름(같은 날 「그래 맞다」): ① 일반 서비스(기장과 관련 없는 것) ② 기장관련 서비스(위하고에 빠진 기능 — 넥스 「기장대행」) ③ 위하고에 있는 기능(위하고가 함·넥스는 도구로 부림 — 이 파일)
//  도구의 손은 PC 크롬 확장프로그램 「NX 커넥터」 1.6.0(wehago-bg.js·wehago-page.js). 서버는 위하고에 직접 닿지 않는다(위하고 서버를 두드리지 않음 — 화면만).
//  길 둘:
//   · 세무사님·GAS: 진행판 「위하고 읽기」·「열기」 → 화면이 커넥터에 시킴 → 읽은 것을 bkwt_save로 대장 「위하고 미처리」 칸에
//   · 넥스: 도구 wehago → bkwt_nex_가 일감을 캐시에 걸어 두고 기다림 → 넥스 창이 일감 진행을 물을 때(nexjob_poll) 같이 받아 커넥터에 시키고 bkwt_done으로 돌려줌
//  1단계는 읽기만(수임처·미처리 건수·차림표·화면 열기·화면 읽기). 위하고에 쓰는 동작은 2단계(시험 거래처)부터.
//  쓰는 곳: Code.js 입구 bkwt_*·넥스 도구 wehago · NexJob.js nxJob_poll_ · 화면 bookkeep.html · 이음매 점검 Federation.js
var BKWT_Q_ = 'bkwt_q';            // 넥스가 건 일감 하나(캐시 120초)
var BKWT_SNAP_PROP_ = 'BKWT_SNAP'; // 마지막으로 읽은 수임처 목록(이름·사업자번호·미처리 건수 — 주민등록번호는 받지 않음)
var BKWT_OPS_ = ['clients', 'open', 'menu', 'screen', 'read', 'dash', 'agent', 'acctPlan', 'vat', 'wht', 'pay', 'inc', 'corp', 'efstat', 'efrep']; // [2026-12-09 7단계] efstat = 부가가치세전자신고 목록의 그 거래처 신고상태(읽기만 — 제작·제출은 안 누름) // [2026-12-09 4단계] vat = 부가가치세신고서 화면에서 기간 골라 조회한 신고서 칸(읽기만 — 저장·마감·불러오기 안 누름)
 // 모두 읽기 — [2026-12-09 2단계] acctPlan = 통장 미추천 줄과 넣을 계정 안(읽기만). 위하고에 적기는 넥스가 job_propose_action wehago_acct 카드로만(세무사님 [실행])
function bkwt_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function bkwt_n_(v) { return String(v == null ? '' : v).replace(/[^0-9+]/g, '').slice(0, 5); }
function bkwt_nm_(v) { return String(v == null ? '' : v).replace(/\s+/g, ''); }
function bkwt_pendText_(r) { return '통장 ' + (r.bank || 0) + ' · 계산서 ' + (r.bill || 0) + ' · 카드 ' + (r.card || 0) + ' · 현금 ' + (r.cash || 0); }
function bkwt_logTab_(book) { return bk_tab_(book.ss, '위하고 기록', ['시각', '거래처', '동작', '화면', '결과', '시킨 이'], [120, 140, 80, 180, 320, 80]); }
function bkwt_log_(book, who, op, client, screen, result) {
  try { bkwt_logTab_(book || bk_book_()).appendRow([bkwt_now_(), bk_safe_(bk_str_(client, 60)), bk_str_(op, 20), bk_safe_(bk_str_(screen, 80)), bk_safe_(bk_str_(result, 300)), bk_str_(who, 20)]); } catch (e) {}
}

// 화면이 커넥터로 읽어 온 수임처 목록을 받아 거래처 대장 「위하고 미처리」 칸에 적는다(사업자등록번호 → 없으면 상호·대표자 이름으로 짝)
function bkwt_save_(body) {
  var inRows = (body && body.rows) || []; if (!inRows.length) return { ok: false, error: '읽어 온 수임처가 없습니다' };
  var rows = inRows.slice(0, 300).map(function (r) {
    var bno = String(r.bno || ''); bno = /^\d{3}-\d{2}-\d{5}$/.test(bno) ? bno : '';
    return { name: bk_str_(r.name, 60), bno: bno, person: !bno, adjust: bk_str_(r.adjust, 10), bank: bkwt_n_(r.bank), bill: bkwt_n_(r.bill), card: bkwt_n_(r.card), cash: bkwt_n_(r.cash) };
  }).filter(function (r) { return r.name; });
  var book = bk_book_(), list = bk_rows_(book), at = bkwt_now_(), col = BK_KEYS_.indexOf('wehagoPending') + 1, matched = 0, unmatched = [];
  rows.forEach(function (r) {
    var hit = r.bno ? list.filter(function (o) { return bk_bno_(o.bno) === r.bno; }) : [];
    if (!hit.length) hit = list.filter(function (o) { return bkwt_nm_(o.name) === bkwt_nm_(r.name) || (r.person && bkwt_nm_(o.ceo) === bkwt_nm_(r.name)); });
    if (hit.length === 1) { r.bid = hit[0].id; matched++; if (col > 0) try { book.sh.getRange(hit[0]._row, col).setValue(bkwt_pendText_(r) + ' (' + at + ')'); } catch (e) {} }
    else unmatched.push(r.name + (hit.length > 1 ? '(대장에 ' + hit.length + '곳)' : ''));
  });
  try { PropertiesService.getScriptProperties().setProperty(BKWT_SNAP_PROP_, JSON.stringify({ at: at, rows: rows }).slice(0, 8500)); } catch (e) {}
  bkwt_log_(book, body.who || '세무사님', '수임처 읽기', '', '', '수임처 ' + rows.length + '곳 · 대장과 짝 ' + matched + (unmatched.length ? ' · 못 맞춤 ' + unmatched.length : ''));
  return { ok: true, at: at, rows: rows, matched: matched, unmatched: unmatched, message: '위하고 수임처 ' + rows.length + '곳을 읽었습니다 — 거래처 대장과 짝 ' + matched + '곳' + (unmatched.length ? ', 대장에 없는 곳 ' + unmatched.length : '') };
}
function bkwt_status_(body) {
  if (body && body.peek) return { ok: true, pending: bkwt_pendingForScreen_() }; // 넥스 창이 넥스가 일하는 동안 묻는 것 — 걸린 일감만
  var s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(BKWT_SNAP_PROP_) || 'null'); } catch (e) {}
  return s ? { ok: true, at: s.at, rows: s.rows || [] } : { ok: true, at: '', rows: [], message: '아직 위하고를 읽은 적이 없습니다 — 진행판 「위하고 읽기」 또는 도구 action=clients' };
}
// 화면이 한 동작을 기록으로(세무사님이 진행판에서 누른 것)
function bkwt_note_(body) { bkwt_log_(null, '세무사님', bk_str_(body.op, 20), body.client, body.screen, body.result); return { ok: true }; }

// ---- 넥스 일감: 걸기 → 넥스 창이 받아 감 → 돌려받기 ----
function bkwt_pending_() { try { var t = CacheService.getScriptCache().get(BKWT_Q_); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function bkwt_done_(body) {
  var id = String((body && body.id) || '').replace(/[^\w-]/g, '').slice(0, 40); if (!id) return { ok: false, error: 'id 없음' };
  var cache = CacheService.getScriptCache(), q = bkwt_pending_();
  try { cache.put('bkwt_r_' + id, bkwt_fit_(body.result || { ok: false, error: '빈 답' }), 300); } catch (e) { return { ok: false, error: '답이 너무 큼' }; }
  if (q && q.id === id) try { cache.remove(BKWT_Q_); } catch (e) {}
  return { ok: true };
}
// 캐시 한 칸(100KB)에 들어가게 — 넘치면 표 줄을 반씩 줄이고(줄였다고 cut에 적음), 그래도 넘치면 화면 글을 줄인다. 글자를 중간에서 자르지 않는다(JSON이 깨짐).
function bkwt_fit_(r) {
  var t = JSON.stringify(r); if (t.length <= 90000) return t;
  var o = JSON.parse(t), rd = o.read || {}, gs = rd.grids || [];
  for (var i = 0; i < 12 && t.length > 90000; i++) {
    var big = gs.filter(function (g) { return g.rows && g.rows.length > 5; });
    if (big.length) big.forEach(function (g) { g.rows = g.rows.slice(0, Math.ceil(g.rows.length / 2)); g.cut = true; });
    else if (rd.text && rd.text.length > 2000) rd.text = String(rd.text).slice(0, Math.ceil(rd.text.length / 2));
    else if (rd.tables && rd.tables.length) rd.tables = rd.tables.slice(0, Math.floor(rd.tables.length / 2));
    else break;
    t = JSON.stringify(o);
  }
  return t.length <= 95000 ? t : JSON.stringify({ ok: false, error: '화면이 너무 커서 한 번에 받지 못했습니다' });
}
// 넥스에게 넘길 때 줄임 — 화면 글은 max 글자, 표는 앞 8개·줄 40, 표 속 줄(grids)은 rows 줄까지
function bkwt_trim_(r, max, rows) {
  if (!r || typeof r !== 'object') return r;
  var o = JSON.parse(JSON.stringify(r)); var rd = o.read;
  if (rd) { if (rd.text) rd.text = String(rd.text).slice(0, max); if (rd.tables) rd.tables = rd.tables.slice(0, 8); if (rd.buttons) rd.buttons = rd.buttons.slice(0, 60);
    if (rd.grids) rd.grids = rd.grids.slice(0, 6).map(function (g) { var n = (g.rows || []).length, keep = Math.max(1, rows || 60); return { cols: g.cols, total: g.total || n, shown: Math.min(n, keep), rows: (g.rows || []).slice(0, keep) }; });
    if (rd.fn) rd.fn = rd.fn.slice(0, 40).map(function (x) { return x.name + (x.key ? '(' + x.key + ')' : '') + '~' + x.grade; }); // 기능 차림표 — 이름(글쇠)~등급
    if (rd.head) rd.head = rd.head.slice(0, 20).map(function (x) { return x.name + '~' + x.grade; });
    if (rd.tabs) rd.tabs = rd.tabs.slice(0, 20).map(function (x) { return (x.on ? '▶' : '') + x.name; });
    delete rd.canvas; delete rd.hidden; if (rd.closed && !rd.closed.length) delete rd.closed; if (rd.note && !rd.note.length) delete rd.note; if (rd.filters && !rd.filters.length) delete rd.filters; }
  return o;
}
// ---- [2026-12-08 밤] 커넥터 직통 — 세무사님 「커넥터가 넥스화면을 거치지 않도록 하라」 ----
//  넥스 화면이 떠 있지 않아도(닫힘·로그인 풀림·뒤에 가림) 커넥터가 일감을 직접 받아 가고 답도 직접 돌려준다. 무엇을 할지는 여전히 서버(넥스·GAS)가 정한다.
//  · 열쇠: 넥스 화면(로그인한 세무사님)이 bkwt_key로 한 번 받아 커넥터에 심는다. 서버에는 열쇠의 지문(SHA-256)만 둔다(PC 3대까지, 오래된 것부터 밀려남).
//  · 입구: bkwt_conn — 로그인 없이 닿지만 열쇠 지문이 맞을 때만 열리고, 할 수 있는 일은 poll(일감 받기)·done(답 돌려주기) 둘뿐.
//  · 커넥터가 최근 90초 안에 물으러 왔으면 넥스 화면에는 일감을 주지 않는다(같은 일을 두 번 하지 않게). 커넥터가 안 오면 예전처럼 넥스 화면이 받아 간다.
var BKWT_CONN_PROP_ = 'BKWT_CONN';
function bkwt_hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join(''); }
function bkwt_keys_() { try { var a = JSON.parse(PropertiesService.getScriptProperties().getProperty(BKWT_CONN_PROP_) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// 넥스 화면(로그인 뒤)만 부른다 — 새 열쇠를 만들어 한 번 돌려준다. off:1이면 모든 열쇠를 없앤다(직통 끄기)
function bkwt_key_(body) {
  var p = PropertiesService.getScriptProperties();
  if (body && body.off) { p.deleteProperty(BKWT_CONN_PROP_); bkwt_log_(null, '세무사님', '직통 끄기', '', '', '커넥터 열쇠 모두 없앰'); return { ok: true, off: true }; }
  var key = 'whk_' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var list = bkwt_keys_(); list.push({ h: bkwt_hash_(key), at: bkwt_now_() }); list = list.slice(-3);
  p.setProperty(BKWT_CONN_PROP_, JSON.stringify(list));
  bkwt_log_(null, '세무사님', '직통 열쇠', '', '', '커넥터에 열쇠를 심음(등록 ' + list.length + '대)');
  return { ok: true, key: key };
}
// [2026-12-11 홈택스] 세무관청 서버가 커넥터 열쇠 지문을 확인할 때(job HtxJob.js htx_keyHas_ 를 거쳐) — 있다/없다만 돌려줌
function bkwt_keyHas_(h) { h = String(h || ''); return /^[0-9a-f]{64}$/.test(h) && bkwt_keys_().some(function (k) { return k.h === h; }); }
function bkwt_connSeen_() { try { return !!CacheService.getScriptCache().get('bkwt_conn_seen'); } catch (e) { return false; } }
// 넥스 화면에 줄 일감 — 커넥터가 직접 받아 가는 중이면 주지 않는다
function bkwt_pendingForScreen_() { return bkwt_connSeen_() ? null : bkwt_pending_(); }
function bkwt_conn_(body) {
  var ck = String((body && body.ckey) || ''); if (ck.length < 40 || ck.length > 100) return { ok: false, error: '열쇠 없음' };
  var h = bkwt_hash_(ck); if (!bkwt_keys_().some(function (k) { return k.h === h; })) return { ok: false, error: '열쇠가 맞지 않음', rekey: true };
  var cache = CacheService.getScriptCache(), op = String(body.op || 'poll');
  try { cache.put('bkwt_conn_seen', String(Date.now()), 90); } catch (e) {}
  if (op === 'done') { var did = String(body.id || ''); if (/^whautodash/.test(did)) { var dr = body.result || {}; return dr.ok && dr.dash ? bkwt_dashSave_({ dash: dr.dash, who: 'GAS(저절로)' }) : { ok: true, skipped: true }; } return /^whauto/.test(did) ? bkwt_autoDone_(body) : bkwt_done_({ id: body.id, result: body.result }); }
  if (op === 'apv') return typeof bkap_claim_ === 'function' ? bkap_claim_(body.id, String(body.what || ''), body.name) : { ok: false, error: '승인 표 길 없음' }; // [12-09 7단계 뒤쪽] 커넥터가 누르기 직전 승인 표를 받아 감(한 번만)
  if (op === 'efres') return typeof bkfile_result_ === 'function' ? bkfile_result_(body.result || {}) : { ok: false };
  if (op === 'clres') return typeof bkclose_result_ === 'function' ? bkclose_result_(body.result || {}) : { ok: false };
  if (op !== 'poll') return { ok: false, error: '모르는 동작' };
  if (!bkwt_pending_()) { var auto = bkwt_autoDue_(); if (auto) return { ok: true, job: auto }; if (cache.get('bkwt_auto_dash')) { try { cache.remove('bkwt_auto_dash'); } catch (e) {} return { ok: true, job: { id: 'whautodash' + Date.now(), op: 'dash', auto: 1 } }; } } // 걸린 일감이 없을 때만 저절로 읽기 차례를 본다
  // 낮(7~23시)에는 일감이 걸릴 때까지 15초까지 기다렸다 답한다(넥스가 시킨 일을 몇 초 안에 받게). 밤에는 바로 답한다.
  var hour = parseInt(Utilities.formatDate(new Date(), 'Asia/Seoul', 'H'), 10), end = Date.now() + ((hour >= 7 && hour < 23 && !body.quick) ? 15000 : 0);
  while (true) {
    var q = bkwt_pending_();
    if (q && !cache.get('bkwt_t_' + q.id)) { try { cache.put('bkwt_t_' + q.id, '1', 180); } catch (e) {} return { ok: true, job: q }; } // 한 번만 내준다
    if (Date.now() >= end) return { ok: true, job: null };
    Utilities.sleep(1000);
  }
}

// ---- [2026-12-08 밤] 저절로 읽기 — 세무사님 「하여튼 조기에 완성하자」(1단계 읽기의 남은 조각: 시키지 않아도 정해진 때에) ----
//  하루 세 번(8시·13시·18시 뒤 커넥터가 처음 물으러 올 때) 수임처 목록·미처리 건수를 읽어 대장에 적는다. GAS만·0원·읽기만. 넥스 화면이 꺼져 있어도 돈다(커넥터 직통).
//  위하고 로그인이 풀려 있으면 그 차례는 건너뛰고 텔레그램으로 한 번 알린다(비밀번호는 넣지 않음). 끄려면 스크립트 속성 BKWT_AUTO_OFF=1.
var BKWT_AUTO_SLOTS_ = [8, 13, 18];
function bkwt_autoSlot_() {
  var now = new Date(), hour = parseInt(Utilities.formatDate(now, 'Asia/Seoul', 'H'), 10), slot = -1;
  BKWT_AUTO_SLOTS_.forEach(function (h) { if (hour >= h) slot = h; });
  return slot < 0 ? '' : Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd') + '_' + slot;
}
function bkwt_autoDue_() {
  var p = PropertiesService.getScriptProperties(); if (p.getProperty('BKWT_AUTO_OFF') === '1') return null;
  var slot = bkwt_autoSlot_(); if (!slot || p.getProperty('BKWT_AUTO_LAST') === slot) return null;
  var cache = CacheService.getScriptCache(); if (cache.get('bkwt_auto_try')) return null; // 내준 뒤 5분은 다시 내주지 않는다(하는 중)
  try { cache.put('bkwt_auto_try', slot, 300); } catch (e) {}
  return { id: 'whauto' + slot.replace(/[^0-9]/g, ''), op: 'clients', auto: 1 };
}
function bkwt_autoDone_(body) {
  var p = PropertiesService.getScriptProperties(), slot = bkwt_autoSlot_(), res = (body && body.result) || {};
  if (res.ok && res.rows && res.rows.length) {
    var sv = bkwt_save_({ rows: res.rows, who: 'GAS(저절로)' });
    if (slot) p.setProperty('BKWT_AUTO_LAST', slot);
    p.deleteProperty('BKWT_LOGIN_TOLD'); // 다시 읽혔으니 다음에 풀리면 또 알린다
    try { CacheService.getScriptCache().put('bkwt_auto_dash', '1', 600); } catch (e) {} // 이어서 대시보드(신고현황·오늘할일)도 한 번
    return { ok: !!(sv && sv.ok) };
  }
  if (res.need === 'login') { // 이 차례는 접고 한 번만 알림
    if (slot) p.setProperty('BKWT_AUTO_LAST', slot);
    bkwt_log_(null, 'GAS(저절로)', '수임처 읽기', '', '', '위하고 로그인이 풀려 있어 건너뜀');
    // [2026-12-17 봇 글 줄이기 ⑥] 8·13·18시 읽기마다 같은 글이 갔다(17일 16통) — 홈택스(HTX_LOGIN_TOLD)처럼 다시 읽힐 때까지 한 번만
    if (!p.getProperty('BKWT_LOGIN_TOLD')) { p.setProperty('BKWT_LOGIN_TOLD', new Date().toISOString());
      try { if (typeof tg_ready_ === 'function' && tg_ready_()) tg_send_('🖥 위하고 로그인이 풀려 있어 미처리 건수를 읽지 못했습니다. 사무실 PC의 위하고 창에서 로그인해 주세요.', { silent: true }); } catch (e) {} }
    return { ok: true, skipped: 'login' };
  }
  bkwt_log_(null, 'GAS(저절로)', '수임처 읽기', '', '', '못 읽음: ' + bk_str_(res.error || '빈 답', 200)); // 다음에 물으러 올 때(5분 뒤) 다시
  return { ok: true, retry: true };
}
// 아침 브리핑 한 묶음 — 마지막으로 읽은 미처리 건수(건수가 있는 수임처만)
function bkwt_brief_() {
  var s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(BKWT_SNAP_PROP_) || 'null'); } catch (e) {}
  var head = '🖥 위하고 미처리', rows = ((s && s.rows) || []).filter(function (r) { return [r.bank, r.bill, r.card, r.cash].some(function (v) { return v && v !== '0'; }); });
  // [2026-12-23 넥스 봇 글 재검토 ⑦] 하루 넘게 지난 숫자는 지금 숫자처럼 보이므로 싣지 않는다(위하고 로그인이 풀려 며칠째 같은 건수가 나갔음)
  var dayAgo = Utilities.formatDate(new Date(Date.now() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  if (s && s.at && String(s.at).slice(0, 16) < dayAgo) rows = [];
  var dl = bkwt_dashLine_(), dg = bkwt_dashGet_(); if (dl && dg && dg.at && String(dg.at).slice(0, 16) < dayAgo) dl = '';
  if (!s || !rows.length) return dl ? { head: '🖥 위하고', lines: [dl], n: 1, quiet: false } : { head: head, lines: [], n: 0, quiet: true };
  var part = function (r) { return [['통장', r.bank], ['계산서', r.bill], ['카드', r.card], ['현금', r.cash]].filter(function (x) { return x[1] && x[1] !== '0'; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(' · '); };
  var lines = rows.slice(0, 8).map(function (r) { return r.name + ' — ' + part(r); }); if (rows.length > 8) lines.push('그 밖 ' + (rows.length - 8) + '곳');
  if (dl) lines.unshift(dl);
  return { head: head + '(읽은 때 ' + String(s.at || '').slice(5) + ')', lines: lines, n: rows.length, quiet: false };
}

// ---- [2026-12-09] 1단계 남은 것 — 세무사님 「1단계에 할수있는것이 더 없나 확인하라」 → 「나머지는 만들자」 ----
//  ① 표 속 줄: Smart A의 표는 그림(RealGrid)이라 화면 글에 없다 — 커넥터 1.8.0이 표 부품에서 칸 이름·줄을 꺼내 read.grids로 준다(실제 통장 화면 59줄로 확인)
//  ② 꺼내기: 읽은 표를 거래처 폴더 「위하고 꺼낸 것」에 CSV(엑셀로 열림)로 — bkwt_export_
//  ③ 화면 찾기: 차림표를 읽을 때마다 「위하고 화면」 탭에 적어 두고(bkwt_menuSave_) 이름으로 코드를 찾는다(find) — 위하고를 건드리지 않음
//  ④ 대장에 없는 수임처를 대장에 올리기 — bkwt_adopt_
// 자주 쓰는 화면 — 2026-12-08·09 실제 위하고 차림표에서 읽은 코드(회계·급여). 조정은 묶음이 많아 차림표(menu)로 찾는다.
var BKWT_SCREENS_ = [
  ['회계', 'SAAC0107', '통장'], ['회계', 'SAAC0105', '신용카드'], ['회계', 'SABK0102', '일반전표'], ['회계', 'SACL0104', '합계잔액시산표'], ['회계', 'SAVF0101', '부가가치세신고서'],
  ['급여', 'SWSA0101', '급여자료입력'], ['급여', 'SWTA0101', '원천징수이행상황신고서'], ['급여', 'SWTA0105', '소득세납부서'], ['급여', 'SWHM0101', '근로소득간이지급명세서'], ['급여', 'SWHM0103', '거주자 사업소득간이지급명세서'],
  ['급여', 'SWYM0101', '연말정산 근로소득원천징수영수증'], ['급여', 'SWBU0102', '사업소득자료입력'], ['급여', 'SWRE0102', '퇴직소득자료입력'], ['급여', 'SWSM0105', '사업장가입자자격취득신고서'], ['급여', 'SWSM0207', '사업장가입자자격상실신고서'],
  ['급여', 'SWSM0121', '고용.산재보험 보수총액신고서'], ['급여', 'SWSM0118', '건강보험 직장가입자보수총액통보서'], ['급여', 'SWSM0111', '사회보험공제현황'], ['급여', 'SWER0101', '원천징수 전자신고']
];
function bkwt_menuTab_(book) { return bk_tab_(book.ss, '위하고 화면', ['갈래', '묶음', '화면 코드', '화면 이름', '읽은 때'], [60, 220, 100, 260, 120]); }
function bkwt_menuSave_(part, menu) {
  try {
    part = bk_str_(part, 4) || '회계'; var groups = (menu && menu.groups) || [], at = bkwt_now_(), add = [];
    groups.forEach(function (g) { (g.items || []).forEach(function (it) { if (it && /^[A-Za-z0-9_]{4,20}$/.test(String(it.code || '')) && it.name && !/새창으로 열기/.test(it.name)) add.push([part, bk_str_(g.group, 80), String(it.code), bk_str_(it.name, 80), at]); }); });
    if (add.length < 5) return 0; // 덜 읽힌 차림표로 덮지 않는다
    var sh = bkwt_menuTab_(bk_book_()), last = sh.getLastRow();
    var keep = last > 1 ? sh.getRange(2, 1, last - 1, 5).getValues().filter(function (r) { return String(r[0]) !== part; }) : [];
    var all = keep.concat(add);
    if (last > 1) sh.getRange(2, 1, last - 1, 5).clearContent();
    sh.getRange(2, 1, all.length, 5).setValues(all);
    return add.length;
  } catch (e) { return 0; }
}
function bkwt_find_(q) {
  var want = bkwt_nm_(q).toLowerCase(); if (!want) return { ok: false, error: 'find에는 q(화면 이름의 일부 또는 화면 코드)가 필요' };
  var viaDict = bkwt_findDict_(want); if (viaDict) return viaDict; // 화면 사전(891화면)이 읽히면 그것으로 — 못 읽으면 아래 예전 길(적어 둔 차림표)
  var rows = BKWT_SCREENS_.map(function (r) { return { part: r[0], group: '자주 쓰는 화면', code: r[1], name: r[2] }; }), seen = {};
  try { var sh = bkwt_menuTab_(bk_book_()), last = sh.getLastRow(); if (last > 1) sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (r) { rows.push({ part: String(r[0]), group: String(r[1]), code: String(r[2]), name: String(r[3]) }); }); } catch (e) {}
  var hits = rows.filter(function (r) { var k = r.part + r.code; if (seen[k]) return false; var ok = bkwt_nm_(r.name).toLowerCase().indexOf(want) >= 0 || r.code.toLowerCase() === want; if (ok) seen[k] = 1; return ok; }).slice(0, 20);
  return { ok: true, screens: hits, message: hits.length ? '' : '적어 둔 화면 가운데 없음 — 그 수임처 창을 open한 뒤 action=menu로 차림표를 읽으면 「위하고 화면」 탭에 적힌다' };
}
function bkwt_menuIn_(body) { return { ok: true, saved: bkwt_menuSave_(body && body.part, body && body.menu) }; } // 화면이 읽은 차림표
function bkwt_findIn_(body) { return bkwt_find_(body && body.q); }
// 대장에서 위하고 수임처 이름·사업자번호로 거래처 찾기(짝은 하나일 때만)
function bkwt_client_(book, name, bno) {
  var list = bk_rows_(book), b = /^\d{3}-\d{2}-\d{5}$/.test(String(bno || '')) ? String(bno) : '', n = bkwt_nm_(name);
  var hit = b ? list.filter(function (o) { return bk_bno_(o.bno) === b; }) : [];
  if (!hit.length && n) hit = list.filter(function (o) { return bkwt_nm_(o.name) === n || bkwt_nm_(o.ceo) === n; });
  return hit.length === 1 ? hit[0] : null;
}
function bkwt_csv_(cols, rows) {
  var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v) && !/^-?[\d,.]+$/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; // 수식으로 읽힐 글은 글자로
  return '﻿' + [cols].concat(rows).map(function (r) { return r.map(q).join(','); }).join('\r\n');
}
// 꺼내기 — 읽은 표를 거래처 폴더 「위하고 꺼낸 것」에 CSV로(화면·넥스 같은 길)
function bkwt_export_(body) {
  var grids = ((body && body.grids) || []).filter(function (g) { return g && g.cols && g.cols.length && g.rows && g.rows.length; }).slice(0, 6);
  if (!grids.length) return { ok: false, error: '꺼낼 표가 없습니다(이 화면에 줄이 든 표가 없음)' };
  var book = bk_book_(), o = bkwt_client_(book, body.name, body.bno);
  if (!o) return { ok: false, error: '거래처 대장에서 「' + bk_str_(body.name, 40) + '」을 하나로 찾지 못했습니다 — 대장에 올린 뒤 다시(「위하고 읽기」 표의 「대장에 올리기」)' };
  var folder = getOrCreateSubfolder_(bkcal_clientFolder_(book, o), '위하고 꺼낸 것');
  var title = bk_str_(String(body.title || '위하고 화면').replace(/\s*-\s*[^-]*$/, ''), 40).replace(/[\\/:*?"<>|]/g, '_'), stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmm'), files = [];
  grids.forEach(function (g, i) {
    var cols = g.cols.slice(0, 40).map(function (c) { return bk_str_(c, 30); }), rows = g.rows.slice(0, 3000).map(function (r) { return (r || []).slice(0, 40).map(function (v) { return bk_str_(v, 80); }); });
    var meta = body.meta || {}, mrow = ['# 위하고 화면', title, meta.tab ? '탭 ' + bk_str_(meta.tab, 30) : '', bk_str_((meta.conds || []).map(function (c) { return c.label + '=' + c.value; }).join(' · '), 300), '읽은 때 ' + bkwt_now_(), '전체 ' + (g.total || rows.length) + '줄 중 ' + rows.length + '줄'];
    var f = folder.createFile('위하고_' + title + (meta.tab ? '_' + bk_str_(meta.tab, 12).replace(/[\\/:*?"<>|]/g, '_') : '') + '_' + stamp + (grids.length > 1 ? '_' + (i + 1) : '') + '.csv', bkwt_csv_(mrow, [[]].concat([cols], rows)), 'text/csv');
    files.push({ name: f.getName(), url: f.getUrl(), rows: rows.length, total: g.total || rows.length, cols: cols.length });
  });
  bkwt_log_(book, body.who || '세무사님', '꺼내기', o.name, title, '표 ' + files.length + '개 · ' + files.map(function (f) { return f.rows + '줄'; }).join('·'));
  return { ok: true, client: o.name, files: files, folderUrl: folder.getUrl(), message: o.name + ' 폴더 「위하고 꺼낸 것」에 표 ' + files.length + '개를 저장했습니다' };
}
// 위하고에는 있는데 대장에 없는 수임처를 대장에 올린다(이름·사업자번호만 — 나머지 칸은 세무사님이 채우심)
function bkwt_adopt_(body) {
  var name = bk_str_(body && body.name, 60), bno = /^\d{3}-\d{2}-\d{5}$/.test(String((body && body.bno) || '')) ? String(body.bno) : '';
  if (!name) return { ok: false, error: '수임처 이름이 없습니다' };
  var book = bk_book_(); if (bkwt_client_(book, name, bno)) return { ok: false, error: '이미 대장에 있는 거래처입니다' };
  var row = { name: name, memo: '위하고 수임처 목록에서 올림(' + bkwt_now_() + ')' }; if (bno) row.bno = bno;
  var r = bk_save_({ row: row }); if (!r || !r.ok) return r || { ok: false, error: '대장에 올리지 못했습니다' };
  bkwt_log_(book, '세무사님', '대장에 올리기', name, '', (r.row && r.row.id) || '');
  return { ok: true, id: (r.row && r.row.id) || '', name: name, message: name + '을(를) 거래처 대장에 올렸습니다 — 갈래·과세유형 같은 나머지 칸은 「거래처」 탭에서 채우세요' };
}

function bkwt_nex_(input) {
  input = input || {}; var action = String(input.action || 'status');
  if (action === 'status') return bkwt_status_();
  if (action === 'find') return bkwt_find_(input.q || input.name || input.code);
  if (action === 'flow') return bkwt_flow_(input.q);       // 일의 흐름(어느 화면을 어떤 차례로) — 위하고를 건드리지 않음
  if (action === 'account') return bkwt_acct_(input.q);    // 계정과목 이름 ↔ 코드 — 위하고를 건드리지 않음
  if (action === 'filecheck') return bkfile_check_({ key: input.key }); // [2026-12-09 7단계] 신고 점검 — 위하고를 건드리지 않음, 전자신고는 세무사님 손
  var saveAfter = action === 'save'; if (saveAfter) action = 'read';
  if (BKWT_OPS_.indexOf(action) < 0) return { ok: false, error: 'action은 status·find·flow·account·clients·dash·agent·open·menu·screen·read·save·acctPlan·vat·wht·pay·efstat·efrep 가운데 하나 — 이 도구는 읽기만. 통장 줄에 계정을 넣는 것은 job_propose_action wehago_acct 카드, 전표전송은 wehago_send 카드, 직접 전표는 wehago_jnl 카드(세무사님 [실행]), 전표전송·마감·신고는 아직 세무사님 손으로' };
  var max = Math.max(500, Math.min(12000, parseInt(input.max, 10) || 5000));
  var req = { id: 'wh' + Utilities.getUuid().replace(/-/g, '').slice(0, 16), op: action, name: bk_str_(input.name, 60), bno: bk_str_(input.bno, 14), part: bk_str_(input.part, 4), code: String(input.code || '').replace(/[^\w]/g, '').slice(0, 20), max: max, rows: saveAfter ? 600 : Math.max(20, Math.min(400, parseInt(input.rows, 10) || 60)), tab: bk_str_(input.tab, 30), conds: bkwt_conds_(input.conds), from: String(input.from || '').replace(/[^\d-]/g, '').slice(0, 10), to: String(input.to || '').replace(/[^\d-]/g, '').slice(0, 10), pay: String(input.pay || '').replace(/\D/g, '').slice(0, 6), ym: String(input.ym || '').replace(/\D/g, '').slice(0, 6), kind: bk_str_(input.kind, 10), period: String(input.period || '').replace(/[^\d-]/g, '').slice(0, 7), at: Date.now() };
  if (action === 'open' && !req.name && !req.bno) return { ok: false, error: 'open에는 name(수임처 이름) 또는 bno(사업자등록번호)가 필요' };
  if (action === 'screen' && !req.code) return { ok: false, error: 'screen에는 code(화면 코드 — action=menu 결과의 code)가 필요' };
  var cache = CacheService.getScriptCache();
  if (bkwt_pending_()) return { ok: false, error: '앞서 건 위하고 일감이 아직 안 끝났습니다 — 잠시 뒤 다시' };
  cache.put(BKWT_Q_, JSON.stringify(req), 120);
  var st = { action: action, saveAfter: saveAfter, req: req, max: max, input: input, until: Date.now() + 90000 };
  return bkwt_nexWait_(st);
}
// [2026-12-10 기장 서버 나누기] 기다리기·뒤처리를 떼어 냄 — job 서버는 바깥 호출 한 번에 60초까지만 기다릴 수 있어, 기장 서버에서는 한 번에
//  BKWT_WAIT_CAP_ 밀리초만 기다리고 { __bkwait } 를 돌려준다(대리 함수가 bkwt_nexResume_ 로 이어 기다림). 0이면 예전처럼 90초를 한 번에.
var BKWT_WAIT_CAP_ = 0;
function bkwt_nexResume_(id) {
  id = String(id || '').replace(/[^\w-]/g, '').slice(0, 40);
  var t = null; try { t = CacheService.getScriptCache().get('bkwt_st_' + id); } catch (e) {}
  if (!t) return { ok: false, error: '기다리던 위하고 일감을 찾지 못했습니다 — 다시 시켜 주세요' };
  return bkwt_nexWait_(JSON.parse(t));
}
function bkwt_nexWait_(st) {
  var cache = CacheService.getScriptCache(), req = st.req, action = st.action, saveAfter = st.saveAfter, max = st.max, input = st.input;
  var res = null, end = Math.min(st.until, BKWT_WAIT_CAP_ ? Date.now() + BKWT_WAIT_CAP_ : st.until);
  while (Date.now() < end) { Utilities.sleep(1500); var t = cache.get('bkwt_r_' + req.id); if (t) { try { res = JSON.parse(t); } catch (e) { res = { ok: false, error: '답을 읽지 못함' }; } break; } }
  if (!res && BKWT_WAIT_CAP_ && Date.now() < st.until - 1500) { try { cache.put('bkwt_st_' + req.id, JSON.stringify(st), 300); } catch (e) {} return { __bkwait: req.id }; }
  try { cache.remove(BKWT_Q_); } catch (e) {}
  if (!res) return { ok: false, error: '위하고를 부리지 못했습니다 — 위하고에 로그인해 둔 PC의 크롬이 켜져 있고 NX 커넥터 1.8.0 이상이 깔려 있어야 합니다(커넥터에 열쇠가 심겨 있으면 넥스 화면은 없어도 됨 — 열쇠는 그 PC에서 넥스 화면을 한 번 열면 저절로 심김). 세무사님께 그대로 전한다.' };
  if (action === 'clients' && res.ok && res.rows) { var sv = bkwt_save_({ rows: res.rows, who: '넥스' }); return { ok: true, at: sv.at, rows: sv.rows, matched: sv.matched, unmatched: sv.unmatched }; }
  if (action === 'dash') { if (!res.ok || !res.dash) return { ok: false, error: res.error || '대시보드를 읽지 못했습니다', need: res.need }; return bkwt_dashSave_({ dash: res.dash, who: '넥스' }); }
  if (action === 'agent') { if (!res.ok) return { ok: false, error: res.error || '수임처관리를 읽지 못했습니다', need: res.need }; if (!req.name) return { ok: true, list: res.list || [] }; return bkwt_agentSave_({ name: res.client || req.name, bno: req.bno, info: res.agent, fill: !!input.fill, who: '넥스' }); }
  if (action === 'acctPlan') { bkwt_log_(null, '넥스', '계정 넣을 안', res.client || req.name, '통장', res.ok ? '미추천 ' + ((res.rows || []).length) + '줄' : (res.error || '실패')); if (!res.ok) return { ok: false, error: (res.error || '통장 화면을 읽지 못했습니다') + ' — 먼저 open(name, part=회계) → screen(code=SAAC0107) 뒤 다시', need: res.need }; return { ok: true, client: res.client || '', canWrite: !!res.canWrite, rows: (res.rows || []).slice(0, 200), 안내: '안(sug)이 든 줄은 같은 적요로 이미 들어간 계정 하나뿐인 것 — 넣으려면 job_propose_action wehago_acct{client, rows:[{sq,date,title,amt,code}]}로 카드를 띄운다(세무사님 [실행]). 안 없는 줄은 짐작으로 채우지 말고 무슨 거래인지 여쭌다. canWrite=false면 쓰기 시험 거래처가 아니라 넣을 수 없다.' }; }
  if (action === 'vat') { bkwt_log_(null, '넥스', '부가세신고서 읽기', res.client || req.name, 'SAVF0101', res.ok ? (res.period || '') + (res.closed ? ' 마감' : '') : (res.error || '실패')); if (!res.ok) return { ok: false, error: res.error || '신고서를 읽지 못했습니다', need: res.need }; return input.key ? bkvat_fromWh_({ key: input.key, wh: res, by: '넥스' }) : { ok: true, period: res.period, closed: res.closed, lines: bkvat_whLines_(res.rows) }; }
  if (action === 'pay') { bkwt_log_(null, '넥스', '급여자료 읽기', res.client || req.name, 'SWSA0101', res.ok ? req.ym + (res.none ? ' 급여 없음' : ' ' + ((res.emps || []).length) + '명') : (res.error || '실패')); if (!res.ok) return { ok: false, error: (res.error || '급여자료를 읽지 못했습니다') + ' — 먼저 open(name, part=급여) → screen(code=SWSA0101) 뒤 다시', need: res.need }; if (input.key) { var mo = {}; mo[req.ym] = res; return bkpay_fromWh_({ key: input.key, wh: { months: mo }, by: '넥스' }); } return { ok: true, client: res.client, ym: req.ym, kind: res.kind, payDate: res.payDate, none: !!res.none, emps: res.emps || [] }; } // [2026-12-09 위하고 5단계 급여] 급여자료입력 귀속연월 사원별 급여·공제(읽기만), key면 진행판 원천세 줄 넥스 계산과 맞대기
  if (action === 'corp') { bkwt_log_(null, '넥스', '법인세 세액조정계산서 읽기', res.client || req.name, 'SCTP0102', res.ok ? (res.period || '') + (res.closed ? ' 마감' : '') : (res.error || '실패')); if (!res.ok) return { ok: false, error: (res.error || '계산서를 읽지 못했습니다') + ' — 먼저 open(name, part=조정) → screen(code=SCTP0102) 뒤 다시', need: res.need }; return input.key ? bkcorp_fromWh_({ key: input.key, wh: res, by: '넥스' }) : { ok: true, period: res.period, closed: !!res.closed, lines: bkcorp_whLines_(res.rows) }; } // [2026-12-09 6단계 조정 법인]
  if (action === 'inc') { bkwt_log_(null, '넥스', '종합소득세신고서 읽기', res.client || req.name, 'SRTP0102', res.ok ? (res.period || '') + (res.closed ? ' 마감' : '') : (res.error || '실패')); if (!res.ok) return { ok: false, error: (res.error || '신고서를 읽지 못했습니다') + ' — 먼저 open(name, part=조정) → screen(code=SRTP0102) 뒤 다시', need: res.need }; return input.key ? bkinc_fromWh_({ key: input.key, wh: res, by: '넥스' }) : { ok: true, period: res.period, closed: !!res.closed, lines: bkinc_whLines_(res.rows) }; } // [2026-12-09 6단계 조정]
  if (action === 'wht') { bkwt_log_(null, '넥스', '원천세신고서 읽기', res.client || req.name, 'SWTA0101', res.ok ? (res.picked ? res.picked.지급 + (res.closed ? ' 마감' : '') : '그 지급연월 신고서 없음') : (res.error || '실패')); if (!res.ok) return { ok: false, error: (res.error || '신고서를 읽지 못했습니다') + ' — 먼저 open(name, part=급여) → screen(code=SWTA0101) 뒤 다시', need: res.need }; return input.key ? bkwht_fromWh_({ key: input.key, wh: res, by: '넥스' }) : { ok: true, list: res.list || [], picked: res.picked || null, closed: !!res.closed, rows: res.rows || [], none: !!res.none }; }
  if (action === 'menu' && res.ok && res.menu) res.saved = bkwt_menuSave_(req.part || res.part, res.menu); // 화면 목록을 「위하고 화면」 탭에 — 다음부터 find로 바로 찾는다
  bkwt_log_(null, '넥스', action, res.client || req.name, (res.screen || '') || (res.read && res.read.title) || req.code, res.ok ? '읽음' : (res.error || '실패'));
  if (saveAfter) { // 지금 떠 있는 화면의 표를 거래처 폴더에 CSV로
    if (!res.ok || !res.read) return { ok: false, error: res.error || '화면을 읽지 못했습니다' };
    var ex = bkwt_export_({ name: input.name || res.client, bno: input.bno, title: res.read.title || req.code, grids: res.read.grids, meta: { tab: bkwt_tabOn_(res.read), conds: res.read.conds }, who: '넥스' });
    if (ex.ok) ex.grids = bkwt_trim_(res, 500, 5).read.grids; // 넥스가 무엇을 저장했는지 알게 앞 5줄만
    return ex;
  }
  return bkwt_trim_(res, max, req.rows);
}

// ============================================================
// [2026-12-09] 1.9.0 — 세무사님 「위하고를 통쪄로 넥스의 도구로 흡수하려면 100%분석해야 제대로 사용할수 있게 된다」 → 「만커푸배」
//  위하고 전 화면 891개를 읽은 분석(총괄관리자/_기록/위하고_완벽분석_20261209.html)의 「1단계에 더 할 일」:
//  ① 화면 사전(app/wehago-screens.json — 화면마다 조회 조건·안쪽 탭·머리 단추·기능 차림표·표의 칸, 단추 등급)을 넥스가 find로 받음
//  ② 일의 흐름(flow) — 어느 일에 어느 화면을 어떤 차례로 ③ 계정과목 코드(account) ④ 대시보드 신고현황·오늘할일(dash) ⑤ 수임처관리 칸(agent) → 대장 빈칸
//  ⑥ read·screen에 tab(안쪽 탭)·conds(조회 조건 — 고르기 칸·글 칸. 날짜 칸은 위하고가 진짜 자판만 받아 넣지 못함) ⑦ 꺼낸 파일 머리줄에 화면·탭·조건
//  화면 사전에는 화면의 생김새만 있다(자료·상호 없음). 모두 읽기 — 위하고에 저장되는 동작은 여전히 없다.
// ============================================================
var BKWT_DICT_URL_ = 'https://job.netax.kr/app/wehago-screens.json';
var BKWT_DICT_ = null;
function bkwt_dict_() {
  if (BKWT_DICT_) return BKWT_DICT_;
  var r = UrlFetchApp.fetch(BKWT_DICT_URL_ + '?t=' + Math.floor(Date.now() / 3600000), { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) throw new Error('위하고 화면 사전을 읽지 못했습니다(' + r.getResponseCode() + ')');
  BKWT_DICT_ = JSON.parse(r.getContentText('UTF-8')); return BKWT_DICT_;
}
var BKWT_GRADE_ = { r: '읽기', w: '쓰기', a: '승인' };
function bkwt_gr_(x) { var m = /^(.*)~([rwa])$/.exec(String(x)); return m ? m[1] + '〔' + BKWT_GRADE_[m[2]] + '〕' : String(x); }
// 화면 한 개를 넥스가 읽기 좋게 — detail이면 조건·탭·단추·표의 칸까지
function bkwt_screenOut_(x, detail) {
  var o = { part: x.p === '개인조정' || x.p === '법인조정' ? '조정' : x.p, area: x.p, group: x.g, code: x.c, name: x.n, kind: x.k };
  if (!x.o) { o.opened = false; o.note = x.x || '열리지 않음'; return o; }
  if (!detail) return o;
  if (x.cd) o.conds = x.cd; if (x.sl) o.options = x.sl; if (x.tb) o.tabs = x.tb;
  if (x.hd) o.head = x.hd.map(bkwt_gr_); if (x.fn) o.fn = x.fn.map(bkwt_gr_); if (x.gr) o.grids = x.gr; if (x.dl) o.dialog = '열 때 알림창이 뜰 수 있음(커넥터가 「취소」·「닫기」로 닫고 읽음)';
  return o;
}
function bkwt_findDict_(want) {
  var d; try { d = bkwt_dict_(); } catch (e) { return null; }
  var list = (d && d.screens) || []; if (!list.length) return null;
  var exact = [], starts = [], has = [];
  list.forEach(function (x) { var n = bkwt_nm_(x.n).toLowerCase(), c = String(x.c).toLowerCase(); if (c === want || n === want) exact.push(x); else if (n.indexOf(want) === 0) starts.push(x); else if (n.indexOf(want) >= 0) has.push(x); });
  var hits = exact.concat(starts, has).slice(0, 20);
  return { ok: true, screens: hits.map(function (x, i) { return bkwt_screenOut_(x, i < 4); }), total: exact.length + starts.length + has.length,
    message: hits.length ? '앞 4개는 조회 조건·안쪽 탭·단추(등급)·표의 칸까지 — 〔읽기〕만 지금 쓸 수 있고 〔쓰기〕·〔승인〕은 아직 손으로. screen에 tab·conds를 주면 그 탭·조건으로 읽는다.' : '화면 사전(' + list.length + '화면)에 없음 — 낱말을 줄여 다시' };
}
function bkwt_flow_(q) {
  var d; try { d = bkwt_dict_(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  var flows = (d && d.flows) || [], want = bkwt_nm_(q);
  if (!want) return { ok: true, flows: flows.map(function (f) { return f.name; }), message: 'q에 일 이름의 일부(예: 부가가치세·원천세·4대보험·연말정산·결산·장부)를 주면 그 일의 화면 차례를 돌려준다' };
  var hit = flows.filter(function (f) { return bkwt_nm_(f.name).indexOf(want) >= 0; }); if (!hit.length) hit = flows.filter(function (f) { return f.steps.some(function (s) { return bkwt_nm_(s.s).indexOf(want) >= 0; }); });
  return { ok: true, flows: hit.slice(0, 3).map(function (f) { return { name: f.name, note: f.note, steps: f.steps.map(function (s, i) { return { 차례: i + 1, 화면: s.s, 코드: s.c, 하는일: s.d, 등급: s.g }; }) }; }),
    message: hit.length ? '등급이 읽기인 단계만 지금 넥스가 한다(screen으로 열어 읽기). 쓰기·승인 단계는 세무사님께 「위하고에서 손으로」라고 차례와 함께 알린다.' : '그런 흐름 없음 — q 없이 부르면 흐름 이름 목록' };
}
function bkwt_acct_(q) {
  var d; try { d = bkwt_dict_(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  var want = bkwt_nm_(q); if (!want) return { ok: false, error: 'account에는 q(계정과목 이름의 일부 또는 코드)가 필요' };
  var hit = ((d && d.accounts) || []).filter(function (a) { return a[0] === want || bkwt_nm_(a[1]).indexOf(want) >= 0; }).slice(0, 30);
  return { ok: true, accounts: hit.map(function (a) { return { code: a[0], name: a[1] }; }), message: hit.length ? '위하고 기본 계정과목표(거래처가 고쳐 쓴 계정은 그 거래처의 계정과목 화면에서 확인)' : '기본 계정과목표에 없음' };
}
// 조회 조건 — 이름 여덟 개까지·값 60자까지
function bkwt_conds_(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  var o = {}, n = 0; Object.keys(c).forEach(function (k) { if (n >= 8) return; var kk = bk_str_(k, 20), v = bk_str_(c[k], 60); if (kk && v) { o[kk] = v; n++; } });
  return n ? o : null;
}
function bkwt_tabOn_(rd) { var t = ((rd && rd.tabs) || []).filter(function (x) { return x && x.on; })[0]; return t ? t.name : ''; }

// ---- 대시보드 「신고현황·오늘할일」 — 위하고가 이미 세어 둔 것 ----
var BKWT_DASH_PROP_ = 'BKWT_DASH';
function bkwt_dashSave_(body) {
  var d = (body && body.dash) || {}, status = (d.status || []).slice(0, 30).map(function (s) { return bk_str_(s, 120); }).filter(Boolean);
  // [1.9.1] 실제 크롬 첫 결과(12-09 11:19): 오늘할일 22건이 날짜 뒤섞임·같은 줄 되풀이·단추 글자 「완료 체크」 섞임 → 날짜 없는 단추 글자 빼고, 같은 제목·날짜·수임처는 한 줄(n건), 날짜순, 기한 지난 것 표시
  var today = bkwt_now_().slice(0, 10).replace(/-/g, '.'), seen = {}, todo = [];
  (d.todo || []).slice(0, 80).forEach(function (t) {
    var title = bk_str_(t.title, 100), date = /^\d{4}\.\d{2}\.\d{2}$/.test(String(t.date || '')) ? String(t.date) : '', who = bk_str_(t.who, 60);
    if (!title || (!date && /^(완료 ?체크|완료|삭제|더보기|내 할 일)$/.test(title))) return;
    var k = title + '|' + date + '|' + who; if (seen[k]) { seen[k].n++; return; }
    seen[k] = { title: title, tax: !!t.tax, date: date, who: who, n: 1, late: !!(date && date < today) }; todo.push(seen[k]);
  });
  todo.sort(function (a, b) { return (a.date || '9999') < (b.date || '9999') ? -1 : (a.date || '9999') > (b.date || '9999') ? 1 : 0; });
  if (!status.length && !todo.length) return { ok: false, error: '대시보드에서 읽은 것이 없습니다' };
  // 신고현황은 「D-1[…] 신고 이름 / 완료수임처 / 0/7」 세 줄이 한 건 — 한 줄로 묶는다
  var lines = [], cur = '';
  status.forEach(function (s) { if (/^D[-+]?\d*|^D-DAY/i.test(s) && cur) { lines.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s; }); if (cur) lines.push(cur);
  var at = bkwt_now_(), keep = { at: at, status: lines.slice(0, 12), todo: todo };
  try { PropertiesService.getScriptProperties().setProperty(BKWT_DASH_PROP_, JSON.stringify(keep).slice(0, 8500)); } catch (e) {}
  // [1.9.4] 커넥터가 보낸 오늘할일 앞 몇 건의 생김새(주민번호 모양 가린 글·풍선 글) — 수임처 이름이 칸 어디에 있는지 개발자가 열쇠로 본다(bkwt_dash_peek)
  try { if (d.raw) PropertiesService.getScriptProperties().setProperty('BKWT_DASH_RAW', JSON.stringify({ at: at, raw: d.raw }).replace(/(\d{6})-?[1-8]\d{6}/g, '$1-*******').slice(0, 8000)); } catch (e) {}
  var noWho = todo.length && !todo.some(function (t) { return t.who; });
  var late = todo.filter(function (t) { return t.late; }).length;
  bkwt_log_(null, body.who || '세무사님', '대시보드', '', '신고현황·오늘할일', '신고현황 ' + keep.status.length + '건 · 오늘할일 ' + todo.length + '건' + (late ? '(기한 지남 ' + late + ')' : ''));
  return { ok: true, at: at, status: keep.status, todo: todo, late: late, noWho: !!noWho, message: '위하고 대시보드 — 신고현황 ' + keep.status.length + '건 · 오늘할일 ' + todo.length + '건' + (late ? '(기한 지남 ' + late + ')' : '') };
}
function bkwt_dashPeek_() { var p = PropertiesService.getScriptProperties(); return { ok: true, dash: bkwt_dashGet_(), raw: (function () { try { return JSON.parse(p.getProperty('BKWT_DASH_RAW') || 'null'); } catch (e) { return null; } })() }; }
function bkwt_dashGet_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(BKWT_DASH_PROP_) || 'null'); } catch (e) { return null; } }
function bkwt_dashLine_() { var d = bkwt_dashGet_(); return d && d.status && d.status.length ? '신고현황(위하고, ' + String(d.at || '').slice(5) + ') ' + d.status.slice(0, 3).join(' / ') : ''; }

// ---- 수임처관리 칸 → 거래처 대장 빈칸(잠정) ----
//  위하고 수임처관리의 「기본정보·수임정보관리」에서 읽은 것 가운데 대장과 같은 칸만, 대장이 비어 있을 때만 채운다(세무사님이 적으신 값은 안 건드림).
//  고르는 칸(과세유형·원천세 신고 주기 등)은 위하고 말과 대장 말이 달라 채우지 않고 돌려주기만 한다. 주민등록번호·대표자 주소는 커넥터가 처음부터 받지 않는다.
function bkwt_agentMap_(info) {
  var all = {}; ['기본정보', '수임정보관리'].forEach(function (k) { ((info && info[k]) || []).forEach(function (p) { if (p && p[0]) all[String(p[0]).replace(/\s+/g, '')] = bk_str_(p[1], 80); }); });
  var date = function (v) { var m = /(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/.exec(String(v || '')); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; };
  var money = function (v) { var n = String(v || '').replace(/[^0-9]/g, ''); return n && +n > 0 ? String(+n) : ''; };
  var ub = String(all['업태/업종'] || '').split('/'), out = {};
  var put = function (k, v) { v = bk_str_(v, 80); if (v && v !== '-') out[k] = v; };
  put('ceo', all['대표자이름']); put('industryCode', (all['업종코드'] || '').replace(/[^0-9]/g, '')); put('bizType', (ub[0] || '').trim()); put('bizItem', (ub.slice(1).join('/') || '').trim());
  put('addr', all['사업장주소']); put('openDate', date(all['개업/폐업년월일'])); put('startDate', date(all['수임일자']) || date(all['수임보고일'])); put('endDate', date(all['해임보고일']));
  put('feeMonthly', money(all['기장대행료'])); put('feeAdjust', money(all['세무조정료'])); put('staff', money(all['직원수']));
  return { fill: out, seen: all };
}
function bkwt_agentSave_(body) {
  var name = bk_str_(body && body.name, 60); if (!name || !body.info) return { ok: false, error: '수임처관리에서 읽은 것이 없습니다' };
  var m = bkwt_agentMap_(body.info), book = bk_book_(), o = bkwt_client_(book, name, body.bno);
  var view = {}; Object.keys(m.seen).slice(0, 60).forEach(function (k) { view[k] = m.seen[k]; });
  if (!o) return { ok: true, client: name, info: view, filled: [], message: '거래처 대장에서 「' + name + '」을 하나로 찾지 못해 대장에는 적지 않았습니다 — 읽은 칸만 돌려줍니다' };
  var filled = [], skipped = [];
  if (body.fill) Object.keys(m.fill).forEach(function (k) {
    var col = BK_KEYS_.indexOf(k) + 1; if (col < 1) return;
    if (String(o[k] == null ? '' : o[k]).trim()) { if (String(o[k]).trim() !== m.fill[k]) skipped.push(BK_HEAD_[col - 1] + '(대장 ' + bk_str_(o[k], 30) + ' ↔ 위하고 ' + m.fill[k] + ')'); return; }
    try { book.sh.getRange(o._row, col).setValue(bk_safe_(m.fill[k])); filled.push(BK_HEAD_[col - 1] + '=' + m.fill[k]); } catch (e) {}
  });
  bkwt_log_(book, body.who || '세무사님', '수임처관리', o.name, '기본정보·수임정보관리', body.fill ? ('대장 빈칸 ' + filled.length + '칸 채움' + (skipped.length ? ' · 다른 값 ' + skipped.length : '')) : '읽음');
  return { ok: true, client: o.name, id: o.id, info: view, filled: filled, differ: skipped, canFill: Object.keys(m.fill).filter(function (k) { return BK_KEYS_.indexOf(k) >= 0 && !String(o[k] == null ? '' : o[k]).trim(); }).map(function (k) { return BK_HEAD_[BK_KEYS_.indexOf(k)] + '=' + m.fill[k]; }),
    message: body.fill ? (o.name + ' — 대장 빈칸 ' + filled.length + '칸을 위하고 수임처관리 값으로 채웠습니다(잠정)' + (skipped.length ? ' · 대장과 다른 값 ' + skipped.length + '칸은 그대로 둠' : '')) : (o.name + ' — 위하고 수임처관리 칸을 읽었습니다') };
}
function bkwt_dashIn_(body) { return bkwt_dashSave_(body); }
function bkwt_agentIn_(body) { return bkwt_agentSave_(body); }
