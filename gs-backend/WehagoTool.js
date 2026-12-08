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
var BKWT_OPS_ = ['clients', 'open', 'menu', 'screen', 'read'];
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
  try { cache.put('bkwt_r_' + id, JSON.stringify(body.result || { ok: false, error: '빈 답' }).slice(0, 95000), 300); } catch (e) { return { ok: false, error: '답이 너무 큼' }; }
  if (q && q.id === id) try { cache.remove(BKWT_Q_); } catch (e) {}
  return { ok: true };
}
// 넥스에게 넘길 때 줄임 — 화면 글은 max 글자, 표는 앞 8개·줄 40
function bkwt_trim_(r, max) {
  if (!r || typeof r !== 'object') return r;
  var o = JSON.parse(JSON.stringify(r)); var rd = o.read;
  if (rd) { if (rd.text) rd.text = String(rd.text).slice(0, max); if (rd.tables) rd.tables = rd.tables.slice(0, 8); if (rd.buttons) rd.buttons = rd.buttons.slice(0, 60); }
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
function bkwt_connSeen_() { try { return !!CacheService.getScriptCache().get('bkwt_conn_seen'); } catch (e) { return false; } }
// 넥스 화면에 줄 일감 — 커넥터가 직접 받아 가는 중이면 주지 않는다
function bkwt_pendingForScreen_() { return bkwt_connSeen_() ? null : bkwt_pending_(); }
function bkwt_conn_(body) {
  var ck = String((body && body.ckey) || ''); if (ck.length < 40 || ck.length > 100) return { ok: false, error: '열쇠 없음' };
  var h = bkwt_hash_(ck); if (!bkwt_keys_().some(function (k) { return k.h === h; })) return { ok: false, error: '열쇠가 맞지 않음', rekey: true };
  var cache = CacheService.getScriptCache(), op = String(body.op || 'poll');
  try { cache.put('bkwt_conn_seen', String(Date.now()), 90); } catch (e) {}
  if (op === 'done') return /^whauto/.test(String(body.id || '')) ? bkwt_autoDone_(body) : bkwt_done_({ id: body.id, result: body.result });
  if (op !== 'poll') return { ok: false, error: '모르는 동작' };
  if (!bkwt_pending_()) { var auto = bkwt_autoDue_(); if (auto) return { ok: true, job: auto }; } // 걸린 일감이 없을 때만 저절로 읽기 차례를 본다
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
    return { ok: !!(sv && sv.ok) };
  }
  if (res.need === 'login') { // 이 차례는 접고 한 번만 알림
    if (slot) p.setProperty('BKWT_AUTO_LAST', slot);
    bkwt_log_(null, 'GAS(저절로)', '수임처 읽기', '', '', '위하고 로그인이 풀려 있어 건너뜀');
    try { if (typeof tg_ready_ === 'function' && tg_ready_()) tg_send_('🖥 위하고 로그인이 풀려 있어 미처리 건수를 읽지 못했습니다. 사무실 PC의 위하고 창에서 로그인해 주세요.', { silent: true }); } catch (e) {}
    return { ok: true, skipped: 'login' };
  }
  bkwt_log_(null, 'GAS(저절로)', '수임처 읽기', '', '', '못 읽음: ' + bk_str_(res.error || '빈 답', 200)); // 다음에 물으러 올 때(5분 뒤) 다시
  return { ok: true, retry: true };
}
// 아침 브리핑 한 묶음 — 마지막으로 읽은 미처리 건수(건수가 있는 수임처만)
function bkwt_brief_() {
  var s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(BKWT_SNAP_PROP_) || 'null'); } catch (e) {}
  var head = '🖥 위하고 미처리', rows = ((s && s.rows) || []).filter(function (r) { return [r.bank, r.bill, r.card, r.cash].some(function (v) { return v && v !== '0'; }); });
  if (!s || !rows.length) return { head: head, lines: [], n: 0, quiet: true };
  var part = function (r) { return [['통장', r.bank], ['계산서', r.bill], ['카드', r.card], ['현금', r.cash]].filter(function (x) { return x[1] && x[1] !== '0'; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(' · '); };
  var lines = rows.slice(0, 8).map(function (r) { return r.name + ' — ' + part(r); }); if (rows.length > 8) lines.push('그 밖 ' + (rows.length - 8) + '곳');
  return { head: head + '(읽은 때 ' + String(s.at || '').slice(5) + ')', lines: lines, n: rows.length, quiet: false };
}

function bkwt_nex_(input) {
  input = input || {}; var action = String(input.action || 'status');
  if (action === 'status') return bkwt_status_();
  if (BKWT_OPS_.indexOf(action) < 0) return { ok: false, error: 'action은 status·clients·open·menu·screen·read 가운데 하나(1단계는 읽기만 — 위하고에 쓰는 동작은 아직 없음)' };
  var max = Math.max(500, Math.min(12000, parseInt(input.max, 10) || 5000));
  var req = { id: 'wh' + Utilities.getUuid().replace(/-/g, '').slice(0, 16), op: action, name: bk_str_(input.name, 60), bno: bk_str_(input.bno, 14), part: bk_str_(input.part, 4), code: String(input.code || '').replace(/[^\w]/g, '').slice(0, 20), max: max, at: Date.now() };
  if (action === 'open' && !req.name && !req.bno) return { ok: false, error: 'open에는 name(수임처 이름) 또는 bno(사업자등록번호)가 필요' };
  if (action === 'screen' && !req.code) return { ok: false, error: 'screen에는 code(화면 코드 — action=menu 결과의 code)가 필요' };
  var cache = CacheService.getScriptCache();
  if (bkwt_pending_()) return { ok: false, error: '앞서 건 위하고 일감이 아직 안 끝났습니다 — 잠시 뒤 다시' };
  cache.put(BKWT_Q_, JSON.stringify(req), 120);
  var res = null, end = Date.now() + 90000;
  while (Date.now() < end) { Utilities.sleep(1500); var t = cache.get('bkwt_r_' + req.id); if (t) { try { res = JSON.parse(t); } catch (e) { res = { ok: false, error: '답을 읽지 못함' }; } break; } }
  try { cache.remove(BKWT_Q_); } catch (e) {}
  if (!res) return { ok: false, error: '위하고를 부리지 못했습니다 — 위하고에 로그인해 둔 PC의 크롬이 켜져 있고 NX 커넥터 1.7.0 이상이 깔려 있어야 합니다(커넥터에 열쇠가 심겨 있으면 넥스 화면은 없어도 됨 — 열쇠는 그 PC에서 넥스 화면을 한 번 열면 저절로 심김). 세무사님께 그대로 전한다.' };
  if (action === 'clients' && res.ok && res.rows) { var sv = bkwt_save_({ rows: res.rows, who: '넥스' }); return { ok: true, at: sv.at, rows: sv.rows, matched: sv.matched, unmatched: sv.unmatched }; }
  bkwt_log_(null, '넥스', action, res.client || req.name, (res.screen || '') || (res.read && res.read.title) || req.code, res.ok ? '읽음' : (res.error || '실패'));
  return bkwt_trim_(res, max);
}
