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
  if (body && body.peek) return { ok: true, pending: bkwt_pending_() }; // 넥스 창이 넥스가 일하는 동안 묻는 것 — 걸린 일감만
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
  var res = null, end = Date.now() + 75000;
  while (Date.now() < end) { Utilities.sleep(1500); var t = cache.get('bkwt_r_' + req.id); if (t) { try { res = JSON.parse(t); } catch (e) { res = { ok: false, error: '답을 읽지 못함' }; } break; } }
  try { cache.remove(BKWT_Q_); } catch (e) {}
  if (!res) return { ok: false, error: '위하고를 부리지 못했습니다 — 넥스 화면(job.netax.kr/app/)이 위하고를 켜 둔 PC 크롬에 열려 있고 NX 커넥터 1.6.0 이상이 깔려 있어야 합니다(텔레그램·휴대폰에서 시킨 일은 그 PC의 넥스 창이 열려 있을 때만 됨). 세무사님께 그대로 전한다.' };
  if (action === 'clients' && res.ok && res.rows) { var sv = bkwt_save_({ rows: res.rows, who: '넥스' }); return { ok: true, at: sv.at, rows: sv.rows, matched: sv.matched, unmatched: sv.unmatched }; }
  bkwt_log_(null, '넥스', action, res.client || req.name, (res.screen || '') || (res.read && res.read.title) || req.code, res.ok ? '읽음' : (res.error || '실패'));
  return bkwt_trim_(res, max);
}
