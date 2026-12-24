// ===== netax.kr 창구 — 세무사님 쪽 의뢰 처리 =====
// [2026-12-23 차례 3] 계획서 총괄관리자/_기록/이음챗_자문예약_자료창구_계획서_20261217.html(여섯째 판) 2-다·2-아·2-자·㉳~㊎.
//  세무사님 「완전 자동모드로 만들고 커푸배하라」.
//  · 입금 확인(착수금·정산) — 세무사님 단추(방 머리·이음챗 봇) 또는 휴대폰 은행 알림(eum_deposit, 열쇠). 누르면 의뢰가 「검토 대기」로,
//    수금 기록 한 줄, 현금영수증 발급 일감(탭 「창구_수금」 — 영수증 칸이 빌 동안 「영수증 대기」)이 함께 생긴다. 영수증 없이 입금만 끝나는 길은 없다.
//    뒤에 그 영수증이 수금 자동 인식·홈택스 가져오기로 들어오면(client_addConsultLog) 새 줄을 더하지 않고 이 일감을 닫는다 — 같은 돈을 두 번 세지 않음.
//  · 방문 일정 제안 — 빈 시간 두세 개를 달력에 48시간 붙잡고 방에 글 하나(표시 visit:번호). 고객이 하나 고르면 확정, 48시간 지나면 1분 틱이 푼다.
//  · 먼저 방문 — 승인(입금 뒤에만)/자료부터 · 거절(글은 세무사님이 고르고 고침) · 환불 · 정산 안내(총보수 − 착수금)
//  · 주의·차단 — 세무사님 손으로만. 진행 사건이 있으면 차단하지 못한다(주의만). 고객 화면에는 그 낱말이 안 나간다.
//  · 현장 접수 · 전화로 온 분께 착수금 안내 문자
//  기계는 고객의 말에 답하지 않는다 — 방에 나가는 글은 모두 세무사님이 누르신 것(이중구조).
var EUM_P_ = '창구_수금';
var EUM_PH_ = ['id', '때', 'pid', '이름', '전화', '갈래', '금액', '수단', '의뢰줄', '고객ID', '사건ID', '영수증', '영수증때', '누가', '메모'];
var EUM_VISIT_HOLD_H_ = 48;
var EUM_DAY_MAX_ = 50; // ㉷ 한 방 하루 글
var EUM_LIMIT_MSG_ = '오늘은 더 보내실 수 없습니다. 내일 이어서 보내 주세요.';
var EUM_PAY_KINDS_ = ['착수금', '정산'];
var EUM_PAY_HOWS_ = ['계좌이체', '현금', '카드'];

function eumWon_(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원'; }
function eumAmt_(v) { return Math.max(0, Math.round(Number(String(v == null ? '' : v).replace(/[^0-9]/g, '')) || 0)); }
function eumDayKey_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyy-MM-dd'); }
function eumDayLabel_(d, t) { var x = new Date(d + 'T00:00:00+09:00'); return Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8, 10)) + '일(' + '일월화수목금토'.charAt(Number(Utilities.formatDate(x, 'Asia/Seoul', 'u')) % 7) + ') ' + t; }
function eumMemoSet_(pid, fn) { // 방 메모만 고침(잠금 안에서 새로 읽어)
  return withLockStrict_(10000, function () {
    var x = eumRoom_(pid); if (!x) throw new Error('그 대화방을 찾지 못했습니다.');
    var m = eumRoomMemo_(x.room), r = fn(m, x.room);
    x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room);
    return { memo: m, room: x.room, ret: r };
  });
}

// ── 고객 글 보내기 문(차단·하루 한도) ─────────────────────
function eumGate_(room) {
  if (eumAskBlocked_(room)) return { ok: false, blocked: 1, message: EUM_ASK_BLOCK_MSG_ };
  if (eumDayOver_(room.pid)) return { ok: false, limit: 1, message: EUM_LIMIT_MSG_ };
  return null;
}
// 오늘 이 방의 고객 글이 한도에 닿았나 — 시트 끝 500줄만 센다(job 서버·작은 서버가 같은 시트라 둘로 나뉘어 와도 맞음). 오늘 몇 통 안 되면 세지 않는다
function eumDayOver_(pid) {
  var day = eumDayKey_(eumNow_()), c = CacheService.getScriptCache(), k = 'eum_dc_' + pid + day, n = Number(c.get(k) || 0) + 1; c.put(k, String(n), 21600);
  if (n < 8) return false;
  var sh = eumSheet_(EUM_M_, EUM_MH_), last = sh.getLastRow(); if (last < 2) return false;
  var q = Math.min(500, last - 1), from = new Date(day + 'T00:00:00+09:00').getTime(), v = sh.getRange(last - q + 1, 1, q, 4).getValues();
  return v.filter(function (r) { return String(r[1]) === pid && r[3] === 'c' && Number(r[2]) >= from; }).length >= EUM_DAY_MAX_;
}
// 한도에 닿은 방을 세무사님께 한 번(그날) — 빠른 길 마무리·고객 글 뒤에 부른다
function eumLimitTell_(pid) {
  try {
    var day = eumDayKey_(eumNow_()), c = CacheService.getScriptCache(), k = 'eum_lim_' + pid + day; if (c.get(k)) return;
    var from = new Date(day + 'T00:00:00+09:00').getTime();
    var n = eumRows_(EUM_M_, EUM_MH_).rows.filter(function (m) { return m.pid === pid && m.누가 === 'c' && Number(m.때) >= from; }).length;
    if (n < EUM_DAY_MAX_) return;
    c.put(k, '1', 21600);
    var x = eumRoom_(pid); if (x) eumTgSend_(x.room, [], '✋ ' + x.room.이름 + ' 님 — 오늘 글 ' + n + '개', '하루 ' + EUM_DAY_MAX_ + '개를 넘어 내일까지 더 보내지 못합니다.', { merge: false });
  } catch (e) { try { console.error('이음챗 글 한도 알림: ' + (e && e.message || e)); } catch (e2) {} }
}

// ── 예약 시트의 그 의뢰 줄 ─────────────────────────────
function eumBookSheet_() { var sh = SpreadsheetApp.openById(BOOKING_SHEET_ID).getSheetByName('Applications'); if (sh) booking_ensureExtraHeaders_(sh); return sh; }
function eumBookRow_(sh, pid, row) { // 줄이 밀렸을 수 있으니 방번호로 다시 맞춘다
  if (!sh) return 0; var n = sh.getLastRow(); if (n < 2) return 0;
  row = Number(row || 0);
  if (row >= 2 && row <= n && String(sh.getRange(row, 20).getValue()) === pid) return row;
  var v = sh.getRange(2, 20, n - 1, 1).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === pid) return i + 2;
  return 0;
}
function eumBookSet_(pid, ask, set) { // set: {열번호: 값}
  try { var sh = eumBookSheet_(), r = eumBookRow_(sh, pid, ask && ask.row); if (!r) return 0; Object.keys(set).forEach(function (c) { sh.getRange(r, Number(c)).setValue(set[c]); }); return r; }
  catch (e) { try { console.error('창구 예약 시트 칸: ' + (e && e.message || e)); } catch (e2) {} return 0; }
}
function eumBookAdd_(o) { // 날짜 없는(또는 정해진) 줄 하나 더하기 — 돌려주는 값은 줄 번호
  return withLockStrict_(8000, function () {
    var sh = eumBookSheet_(), at = sh.getLastRow() + 1;
    sh.getRange(at, 3).setNumberFormat('@');
    sh.getRange(at, 1, 1, 14).setValues([[new Date(), sanitizeForSheetCell_(o.name), o.phone || '', sanitizeForSheetCell_(o.type || ''), '', sanitizeForSheetCell_(o.situation || ''), o.date || '', o.time || '', o.source || '창구', o.status || '의뢰', o.status === '확정' ? new Date() : '', o.ev || '', '', sanitizeForSheetCell_(o.field || '')]]);
    sh.getRange(at, 20, 1, 4).setValues([[o.pid || '', o.mode || '검토 뒤', o.amt || '', o.pay || '']]);
    return at;
  });
}

// ── 방 머리에 보일 것(방 읽기 답의 desk) — 쓰기·달력 없이(작은 서버도 같은 함수) ──
function eumDeskOf_(room, memo) {
  var m = memo || eumRoomMemo_(room), a = m.ask || null, g = m.guard || null, v = m.visit || null, cfg = eumAskCfg_(), o = { amt: cfg.amt, acct: cfg.acct };
  if (a) o.ask = { at: Number(a.at || 0), mode: a.mode || '', state: a.state || '', amt: Number(a.amt || 0), field: a.field || '', date: a.date || '', time: a.time || '', paidAt: Number(a.paidAt || 0), revAt: Number(a.revAt || 0), fin: a.fin || null, src: a.src || '' };
  if (g) o.guard = { t: String(g.t || ''), at: Number(g.at || 0) };
  if (m.block) o.block = 1;
  if (m.ns) o.noshow = Number(m.ns);
  if (v) o.visit = eumVisitPub_(v);
  try { o.pays = eumRows_(EUM_P_, EUM_PH_).rows.filter(function (p) { return p.pid === room.pid; }).slice(-6).map(eumPayPub_); } catch (e) { o.pays = []; }
  return o;
}
function eumPayPub_(p) { return { id: String(p.id), at: Number(p.때), name: String(p.이름 || ''), pid: String(p.pid || ''), kind: String(p.갈래 || ''), amt: Number(p.금액 || 0), how: String(p.수단 || ''), rc: String(p.영수증 || ''), phone: String(p.전화 || ''), memo: String(p.메모 || '') }; }
// 목록 줄 꼬리표
function eumDeskTag_(m) { var a = m.ask; if (m.block) return '차단'; if (a && a.state && a.state !== '끝') return a.state; return m.guard ? '주의' : ''; }

// ── 입금 확인 ─────────────────────────────────────────
function eumPay_(pid, b) {
  var kind = EUM_PAY_KINDS_.indexOf(String(b.kind)) !== -1 ? String(b.kind) : '착수금', how = EUM_PAY_HOWS_.indexOf(String(b.how)) !== -1 ? String(b.how) : '계좌이체';
  var x0 = eumRoom_(pid); if (!x0) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var a0 = eumRoomMemo_(x0.room).ask || null, name = String(x0.room.이름 || ''), phone = eumPhoneFmt_(eumRoomCur_(x0.room));
  if (kind === '착수금' && a0 && a0.paidAt) return { success: false, error: '이미 착수금 입금을 확인하셨습니다.' };
  if (kind === '정산' && !(a0 && a0.fin)) return { success: false, error: '먼저 정산 안내를 보내세요(총보수를 적어야 정산 금액이 정해집니다).' };
  if (kind === '정산' && a0.fin.paidAt) return { success: false, error: '이미 정산 입금을 확인하셨습니다.' };
  var amt = eumAmt_(b.amt) || (kind === '정산' ? Number(a0.fin.amt || 0) : Number(a0 && a0.amt || 0) || eumAskCfg_().amt);
  if (!amt) return { success: false, error: '받은 금액을 적어 주세요.' };
  var clientId = String(x0.room.고객ID || ''); // 고객 올리기는 제 잠금을 따로 쥐므로 먼저
  if (!clientId) { try { var mk = client_findOrCreateByName_(name, phone); clientId = String(mk && mk.id || ''); } catch (e) {} }
  var own = eumCasesOf_(String(x0.room.고객ID || '')).own, caseId = String(b.caseId || '') || (own.length === 1 ? String(own[0].id) : '');
  var now = eumNow_(), id = eumId_('p'), dup = false;
  var out = withLockStrict_(12000, function () {
    var x = eumRoom_(pid), m = eumRoomMemo_(x.room);
    if (!m.ask) m.ask = { at: now, mode: 'review', state: '', amt: amt, field: '', src: '손' };
    if (kind === '착수금' ? m.ask.paidAt : (m.ask.fin && m.ask.fin.paidAt)) { dup = true; return m; } // 단추 두 번(화면·봇)
    if (kind === '착수금') { m.ask.paidAt = now; m.ask.paidAmt = amt; m.ask.state = m.ask.mode === 'meet' ? '방문 확정 대기' : '검토 대기'; }
    else { m.ask.fin.paidAt = now; m.ask.state = '정산 완료'; }
    x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room);
    eumAdd_(eumSheet_(EUM_P_, EUM_PH_), EUM_PH_, { id: id, 때: now, pid: pid, 이름: name, 전화: phone, 갈래: kind, 금액: amt, 수단: how, 의뢰줄: m.ask.row || '', 고객ID: clientId, 사건ID: caseId, 영수증: '', 영수증때: '', 누가: String(b.by || '세무사님'), 메모: String(b.note || '').slice(0, 120) });
    return m;
  });
  if (dup) return { success: false, error: '이미 입금을 확인하셨습니다.' };
  eumBookSet_(pid, out.ask, { 22: Number(out.ask.amt || amt), 23: kind === '정산' ? '정산 완료' : '입금 확인' });
  var lg = null;
  try { lg = client_addConsultLog({ desk: 1, id: 'eumpay-' + id, 고객ID: clientId, 고객명: name, 사건ID: caseId, 날짜: eumDayKey_(now), 유형: '수금', 내용: kind + ' 입금 확인(' + how + ') — netax.kr 창구', 금액: amt, 수취증빙: '현금영수증' }); } catch (e) { lg = { success: false, message: String(e && e.message || e) }; }
  return { success: true, id: id, amt: amt, kind: kind, state: out.ask.state, needCase: kind === '착수금' && !own.length, field: out.ask.field || '', logged: !!(lg && lg.success), logError: lg && lg.success ? undefined : (lg && (lg.message || lg.error)) || '수금 기록을 적지 못함' };
}
// 수금 자동 인식·홈택스 가져오기가 이 창구 입금의 영수증을 가져왔을 때 — 새 줄 대신 일감을 닫는다(client_addConsultLog 첫 줄에서 부름)
function eumPayReceiptIn_(p) {
  if (!p || p.desk || String(p.수취증빙 || '') !== '현금영수증') return null;
  var amt = eumAmt_(p.금액); if (!amt) return null;
  var R; try { R = eumRows_(EUM_P_, EUM_PH_); } catch (e) { return null; }
  var nk = eumNameKey_(p.고객명), day = String(p.날짜 || '').slice(0, 10);
  var hit = R.rows.filter(function (r) {
    if (String(r.영수증 || '') || Number(r.금액) !== amt) return false;
    if (day && /^\d{4}-/.test(day)) { var d0 = eumDayKey_(Number(r.때)); if (day < d0 || new Date(day).getTime() - new Date(d0).getTime() > 31 * 86400000) return false; } // 입금보다 앞선 영수증·한 달 넘은 것은 다른 일
    return (p.고객ID && String(r.고객ID) === String(p.고객ID)) || (nk && eumNameKey_(r.이름) === nk);
  })[0];
  if (!hit) return null;
  hit.영수증 = String(p.승인번호 || '').trim() || '발급'; hit.영수증때 = eumNow_(); eumPut_(R.sh, EUM_PH_, hit);
  return { success: true, already: true, desk: String(hit.id) };
}
function eumAdmReceipts_() { return { success: true, list: eumRows_(EUM_P_, EUM_PH_).rows.filter(function (p) { return !String(p.영수증 || ''); }).map(eumPayPub_) }; }
// 손으로 「발급했습니다」 — 홈택스에서 발급하신 뒤(파일이 폴더에 들어오면 위 길로 저절로도 닫힌다)
function eumAdmReceiptDone_(b) {
  var R = eumRows_(EUM_P_, EUM_PH_), p = R.rows.filter(function (r) { return String(r.id) === String(b.id); })[0];
  if (!p) return { success: false, error: '그 입금 줄을 찾지 못했습니다.' };
  p.영수증 = b.undo ? '' : (String(b.no || '').trim().slice(0, 30) || '발급'); p.영수증때 = b.undo ? '' : eumNow_(); eumPut_(R.sh, EUM_PH_, p);
  return { success: true, pay: eumPayPub_(p) };
}
// 홈택스 「현금영수증 건별 발급」 칸 채우기 — 발급요청은 누르지 않는다(세무사님이 홈택스 화면에서 [발급요청])
function eumAdmReceiptFill_(b) {
  var p = eumRows_(EUM_P_, EUM_PH_).rows.filter(function (r) { return String(r.id) === String(b.id); })[0];
  if (!p) return { success: false, error: '그 입금 줄을 찾지 못했습니다.' };
  var biz = eumDigits_(b.biz || ''), num = biz.length === 10 ? biz : eumDigits_(p.전화);
  if (!num) return { success: false, error: '발급받을 번호(휴대폰 또는 사업자번호)가 없습니다.' };
  var r = htx_nex_({ action: 'fill', menu: '0105080100', fields: { 용도구분: biz.length === 10 ? '지출증빙' : '소득공제', 발급수단번호: num, '총 거래금액': String(p.금액), 메모: p.갈래 } });
  if (!r || !r.ok) return { success: false, login: r && r.need === 'login' ? 1 : 0, error: (r && (r.say || r.error)) || '홈택스 화면에 채우지 못했습니다.' };
  return { success: true, message: '홈택스 화면에 채웠습니다. 확인하시고 [발급요청]을 누르세요.' };
}
function eumAdmRefund_(b) {
  var pid = String(b.pid || ''), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var a = eumRoomMemo_(x.room).ask; if (!a || !a.paidAt) return { success: false, error: '입금을 확인한 착수금이 없습니다.' };
  if (a.refAt) return { success: false, error: '이미 환불로 적으셨습니다.' };
  if (a.revAt && !b.office) return { success: false, review: 1, error: '검토를 시작한 뒤입니다(' + eumDayKey_(a.revAt) + '). 사무소 사정으로 맡지 않으실 때만 돌려드립니다.' };
  var amt = Number(a.paidAmt || a.amt || 0), now = eumNow_();
  var R = eumRows_(EUM_P_, EUM_PH_), p = R.rows.filter(function (r) { return r.pid === pid && r.갈래 === '착수금'; }).slice(-1)[0];
  if (p) { p.메모 = ((p.메모 ? p.메모 + ' · ' : '') + '환불 ' + eumDayKey_(now) + (String(p.영수증 || '') ? ' — 현금영수증 취소 발급 필요' : '')).slice(0, 160); if (!String(p.영수증 || '')) { p.영수증 = '발급 안 함(환불)'; p.영수증때 = now; } eumPut_(R.sh, EUM_PH_, p); }
  eumMemoSet_(pid, function (m) { m.ask.refAt = now; m.ask.state = '끝'; });
  eumBookSet_(pid, a, { 10: '취소', 23: '환불' });
  try { client_addConsultLog({ desk: 1, id: 'eumref-' + (p ? p.id : now), 고객ID: p ? String(p.고객ID || '') : '', 고객명: String(x.room.이름 || ''), 날짜: eumDayKey_(now), 유형: '수금', 내용: '착수금 환불 — netax.kr 창구', 금액: -amt, 수취증빙: '' }); } catch (e) {}
  return { success: true, amt: amt, cancelReceipt: !!(p && String(p.영수증) !== '발급 안 함(환불)') };
}

// ── 검토 시작·착수금 바꾸기·정산 안내·끝내기 ─────────────────
function eumAdmAskSet_(b) {
  var pid = String(b.pid || ''), act = String(b.act || ''), now = eumNow_();
  if (act === 'amt') { var n = eumAmt_(b.amt); if (!n) return { success: false, error: '착수금을 적어 주세요.' };
    var r = eumMemoSet_(pid, function (m) { if (!m.ask || m.ask.paidAt) return false; m.ask.amt = n; return true; });
    if (!r.ret) return { success: false, error: '입금 대기 중인 의뢰가 없습니다.' };
    eumBookSet_(pid, r.memo.ask, { 22: n }); return { success: true, amt: n }; }
  if (act === 'review') { var r2 = eumMemoSet_(pid, function (m) { if (!m.ask || !m.ask.paidAt) return false; if (!m.ask.revAt) m.ask.revAt = now; if (/대기$/.test(m.ask.state) && m.ask.state !== '정산 대기') m.ask.state = '검토 중'; return true; });
    if (!r2.ret) return { success: false, error: '착수금 입금을 확인한 뒤에 검토를 시작합니다.' };
    eumBookSet_(pid, r2.memo.ask, { 23: '검토 중' }); return { success: true, at: r2.memo.ask.revAt }; }
  if (act === 'end') { var r3 = eumMemoSet_(pid, function (m) { if (!m.ask) return false; m.ask.state = '끝'; m.ask.endAt = now; return true; }); return r3.ret ? { success: true } : { success: false, error: '처리할 의뢰가 없습니다.' }; }
  return { success: false, error: '알 수 없는 요청입니다.' };
}
function eumFinText_(total, dep, acct) {
  var bal = total - dep;
  return '검토가 끝났습니다.\n총보수 ' + eumWon_(total) + ' − 착수금 ' + eumWon_(dep) + ' = 정산 ' + eumWon_(bal) + '\n' + (bal > 0 ? '입금 계좌: ' + acct + '\n성함으로 보내 주시면 확인이 빠릅니다.' : '더 내실 금액은 없습니다.');
}
function eumAdmFin_(b) {
  var pid = String(b.pid || ''), total = eumAmt_(b.total), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var a = eumRoomMemo_(x.room).ask; if (!a || !a.paidAt) return { success: false, error: '착수금 입금을 확인한 의뢰가 없습니다.' };
  if (a.fin && a.fin.paidAt) return { success: false, error: '정산 입금까지 끝난 의뢰입니다.' };
  var dep = Number(a.paidAmt || a.amt || 0), acct = a.acct || eumAskCfg_().acct;
  if (total < dep) return { success: false, error: '총보수가 착수금(' + eumWon_(dep) + ')보다 적습니다.' };
  if (b.preview) return { success: true, preview: 1, total: total, dep: dep, bal: total - dep, text: eumFinText_(total, dep, acct) };
  var rp = eumAdmReply_({ pid: pid, text: String(b.text || '').trim() || eumFinText_(total, dep, acct), via: 'fin' }); if (!rp.success) return rp;
  var bal = total - dep, r = eumMemoSet_(pid, function (m) { m.ask.fin = { total: total, dep: dep, amt: bal, at: eumNow_() }; m.ask.state = bal > 0 ? '정산 대기' : '정산 완료'; if (!bal) m.ask.fin.paidAt = eumNow_(); });
  eumBookSet_(pid, r.memo.ask, { 23: r.memo.ask.state });
  return { success: true, total: total, dep: dep, bal: bal };
}

// ── 방문 일정 제안 ─────────────────────────────────────
function eumVisitPub_(v) { return { id: v.id, state: v.state, exp: Number(v.exp || 0), slots: (v.slots || []).map(function (s) { return { d: s.d, t: s.t }; }), pick: v.pick === undefined ? -1 : Number(v.pick), note: v.note || '', mode: v.mode || '', meet: v.state === '확정' ? v.meet || '' : '' }; }
// 앞으로 열흘(평일)의 빈 시간 — 달력은 한 번만 읽는다
function eumAdmSlots_(b) {
  var cal = CalendarApp.getCalendarById(BOOKING_CALENDAR_ID), H = 3600000, days = [], from = eumNow_() + 24 * H, cur = new Date(eumDayKey_(from) + 'T00:00:00+09:00').getTime(), lim = Math.max(5, Math.min(20, Number(b.days) || 10));
  while (days.length < lim) { var dow = Number(Utilities.formatDate(new Date(cur), 'Asia/Seoul', 'u')); if (dow < 6 && !booking_isHoliday_(eumDayKey_(cur))) days.push(eumDayKey_(cur)); cur += 24 * H; }
  var evs = cal.getEvents(new Date(days[0] + 'T00:00:00+09:00'), new Date(cur)).filter(function (e) { return e.getTransparency() !== CalendarApp.EventTransparency.TRANSPARENT; }).map(function (e) { return [e.getStartTime().getTime(), e.getEndTime().getTime()]; });
  return { success: true, days: days.map(function (d) {
    return { d: d, times: BOOKING_ALLOWED_HOURS_.filter(function (h) { var s = new Date(d + 'T' + (h < 10 ? '0' : '') + h + ':00:00+09:00').getTime(), e = s + BOOKING_CONSULT_DURATION_MIN * 60000; return s > from && !evs.some(function (v) { return v[0] < e && v[1] > s; }); }).map(function (h) { return (h < 10 ? '0' : '') + h + ':00'; }) };
  }) };
}
function eumEvDel_(id) { try { var ev = id && CalendarApp.getCalendarById(BOOKING_CALENDAR_ID).getEventById(String(id)); if (ev) ev.deleteEvent(); return true; } catch (e) { return false; } }
// [2026-12-24] 화상 상담 — 이미 있는 달력 일정에 구글 미트 방을 붙이고 참여 주소를 돌려준다. 일정을 지우면 방도 없어진다. 못 만들면 빈 글('')
function eumMeetMake_(evId) {
  try {
    var id = String(evId || '').replace(/@google\.com$/, ''); if (!id) return '';
    var r = Calendar.Events.patch({ conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } } }, BOOKING_CALENDAR_ID, id, { conferenceDataVersion: 1 });
    for (var i = 0; i < 3 && !(r && r.hangoutLink); i++) { Utilities.sleep(700); r = Calendar.Events.get(BOOKING_CALENDAR_ID, id); } // 구글이 방을 조금 뒤에 만들어 줄 때
    var u = String(r && r.hangoutLink || ''); return /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(u) ? u : '';
  } catch (e) { try { console.error('화상 상담 주소: ' + (e && e.message || e)); } catch (e2) {} return ''; }
}
// 화상 주소를 못 만든 채 확정된 일정 — 「화상 주소 만들기」 단추. 만들면 방에 글로도 보낸다
function eumAdmMeetUrl_(b) {
  var pid = String(b.pid || ''), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var v = eumRoomMemo_(x.room).visit, s = v && v.state === '확정' && v.mode === 'video' ? v.slots[v.pick] : null;
  if (!s) return { success: false, error: '확정한 화상 상담이 없습니다.' };
  if (v.meet) return { success: true, meet: v.meet, already: 1 };
  var u = eumMeetMake_(s.ev); if (!u) return { success: false, error: '구글이 화상 상담 방을 만들어 주지 않았습니다. 달력에서 그 일정을 열어 「Google Meet 화상 회의 추가」를 누르시거나 잠시 뒤 다시 눌러 주세요.' };
  eumMemoSet_(pid, function (m) { if (m.visit && m.visit.id === v.id) m.visit.meet = u; });
  var rp; try { rp = eumAdmReply_({ pid: pid, text: '화상 상담 주소입니다. ' + eumDayLabel_(s.d, s.t) + '에 아래 주소로 들어오시면 됩니다.\n' + u }); } catch (e) { rp = { success: false, error: String(e && e.message || e) }; }
  return { success: true, meet: u, sent: !!rp.success, sendError: rp.success ? '' : rp.error };
}
function eumAdmPropose_(b) {
  var pid = String(b.pid || ''), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var a = eumRoomMemo_(x.room).ask, name = String(x.room.이름 || '');
  if (a && a.state === '입금 대기' && !b.force) return { success: false, unpaid: 1, error: '착수금 입금 전입니다. 입금을 확인한 뒤 제안하세요.' };
  var seen = {}, slots = (Array.isArray(b.slots) ? b.slots : []).filter(function (s) { var k = s && s.d + ' ' + s.t; if (!s || seen[k]) return false; seen[k] = 1; return true; }).slice(0, 3);
  if (!slots.length) return { success: false, error: '제안할 시간을 하나 이상 고르세요(셋까지).' };
  for (var i = 0; i < slots.length; i++) { if (!/^\d{4}-\d{2}-\d{2}$/.test(slots[i].d) || !/^\d{2}:\d{2}$/.test(slots[i].t)) return { success: false, error: '시간을 다시 골라 주세요.' }; var se = booking_validateSlot_(slots[i].d, slots[i].t); if (se) return { success: false, error: eumDayLabel_(slots[i].d, slots[i].t) + ' — ' + se }; }
  slots.sort(function (p, q) { return (p.d + p.t).localeCompare(q.d + q.t); });
  eumVisitFree_(pid, '새 제안'); // 앞서 보낸 제안이 살아 있으면 붙잡은 시간을 먼저 푼다
  var vid = eumId_('v'), made = [], video = b.mode === 'video'; // 방문인지 화상인지는 세무사님이 정하신다
  var held = withLockStrict_(15000, function () { // 공개 예약 접수와 같은 잠금 — 같은 시간 이중 예약 막기
    var cal = CalendarApp.getCalendarById(BOOKING_CALENDAR_ID);
    for (var j = 0; j < slots.length; j++) {
      var s = new Date(slots[j].d + 'T' + slots[j].t + ':00+09:00'), e = new Date(s.getTime() + BOOKING_CONSULT_DURATION_MIN * 60000);
      if (booking_isSlotBusy_(cal, s, e)) { made.forEach(function (k) { eumEvDel_(k.ev); }); return eumDayLabel_(slots[j].d, slots[j].t); }
      var ev = cal.createEvent('[일정 제안] ' + name, s, e, { description: '이음챗에서 제안한 ' + (video ? '화상 상담' : '방문') + ' 시간 — 고객이 고르면 확정, ' + EUM_VISIT_HOLD_H_ + '시간 지나면 저절로 풀림' }); ev.setColor(BOOKING_COLOR_PENDING);
      made.push({ d: slots[j].d, t: slots[j].t, ev: ev.getId() });
    }
    return '';
  });
  if (held) return { success: false, error: held + ' 시간에 방금 다른 일정이 들어왔습니다. 다시 골라 주세요.' };
  var text = String(b.text || '').trim() || (video ? '화상으로 상담하실 수 있는 시간을 골라 주십시오.' : '방문하실 수 있는 시간을 골라 주십시오.');
  var rp; try { rp = eumAdmReply_({ pid: pid, text: text, via: 'visit:' + vid }); } catch (e2) { rp = { success: false, error: String(e2 && e2.message || e2) }; }
  if (!rp.success) { made.forEach(function (k) { eumEvDel_(k.ev); }); return rp; }
  eumMemoSet_(pid, function (m) { m.visit = { id: vid, at: eumNow_(), exp: eumNow_() + EUM_VISIT_HOLD_H_ * 3600000, state: '고르는 중', mode: video ? 'video' : '', slots: made }; });
  return { success: true, id: vid, slots: slots };
}
// 붙잡은 시간 풀기 — keep: 남길 번호. 상태가 「고르는 중」일 때만
function eumVisitFree_(pid, why) {
  var evs = [], r = eumMemoSet_(pid, function (m) { var v = m.visit; if (!v || v.state !== '고르는 중') return false; evs = v.slots.map(function (s) { return s.ev; }); v.state = why === '때 지남' ? '때 지남' : why === '다른 시간' ? '다른 시간' : '거둠'; return true; });
  if (r.ret) evs.forEach(eumEvDel_);
  return r.ret ? evs.length : 0;
}
function eumVisitSweep_(rooms) { // 1분 틱 — 방 줄은 이미 읽은 것을 받는다
  var now = eumNow_(), n = 0;
  rooms.forEach(function (r) { var v = eumRoomMemo_(r).visit; if (!v || v.state !== '고르는 중' || now < Number(v.exp)) return;
    try { if (eumVisitFree_(r.pid, '때 지남')) { n++; eumTgSend_(r, [], '⌛ ' + r.이름 + ' 님 — ' + (v.mode === 'video' ? '화상 상담' : '방문') + ' 시간 제안이 풀렸습니다', EUM_VISIT_HOLD_H_ + '시간 동안 고르지 않으셔서 붙잡아 둔 시간을 풀었습니다.', { merge: false }); } } catch (e) { try { console.error('방문 제안 풀기: ' + (e && e.message || e)); } catch (e2) {} } });
  return n;
}
// 고객이 고름(eum_visit_pick) — vid, i(고른 번호) 또는 other(다른 시간이 필요합니다)
function eumVisitPick_(au, b) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var vid = String(b.vid || ''), v0 = eumRoomMemo_(rr.room).visit;
  if (!v0 || v0.id !== vid) return { ok: false, message: '지난 제안입니다. 새로 보내 드린 시간에서 골라 주세요.', visit: v0 ? eumVisitPub_(v0) : undefined };
  if (v0.state === '고르는 중' && eumNow_() >= Number(v0.exp)) { eumVisitFree_(au.pid, '때 지남'); v0.state = '때 지남'; }
  if (v0.state !== '고르는 중') return { ok: false, message: v0.state === '확정' ? '이미 시간을 고르셨습니다.' : '고르실 수 있는 때가 지났습니다. 원하시는 시간을 글로 남겨 주시면 다시 안내드리겠습니다.', visit: eumVisitPub_(v0) };
  var name = String(rr.room.이름 || ''), phone = eumPhoneFmt_(eumRoomCur_(rr.room)), txt = '', video = v0.mode === 'video', head = video ? '[화상 상담 일정] ' : '[방문 일정] ';
  if (b.other !== undefined) {
    var want = eumAskClip_(b.other, 200); eumVisitFree_(au.pid, '다른 시간');
    txt = head + '다른 시간이 필요합니다' + (want ? ' — ' + want : '');
    eumVisitSay_(au.pid, txt); eumTgSend_(rr.room, [], '📅 ' + name + ' 님 — 다른 시간이 필요합니다', want || '(적으신 말 없음)', { merge: false });
    return { ok: true, visit: eumVisitPub_(eumRoomMemo_(eumRoom_(au.pid).room).visit) };
  }
  var i = Number(b.i); if (!(i >= 0 && i < v0.slots.length)) return { ok: false, message: '시간을 골라 주세요.' };
  var r = eumMemoSet_(au.pid, function (m) { var v = m.visit; if (!v || v.id !== vid || v.state !== '고르는 중') return null; v.state = '확정'; v.pick = i; if (m.ask && m.ask.state !== '끝') { m.ask.date = v.slots[i].d; m.ask.time = v.slots[i].t; } return v; });
  if (!r.ret) return { ok: false, message: '이미 처리된 제안입니다.' };
  var s = r.ret.slots[i]; r.ret.slots.forEach(function (q, k) { if (k !== i) eumEvDel_(q.ev); });
  try { var ev = CalendarApp.getCalendarById(BOOKING_CALENDAR_ID).getEventById(s.ev); if (ev) { ev.setTitle(name); ev.setDescription('연락처: ' + phone + '\n출처: 이음챗 ' + (video ? '화상 상담' : '방문') + ' 일정 제안 — 고객이 고름'); ev.setColor(BOOKING_COLOR_CONFIRMED); try { ev.addPopupReminder(10); } catch (e) {} } } catch (e) { try { console.error('방문 확정 달력: ' + (e && e.message || e)); } catch (e2) {} }
  // 화상이면 그 일정에 미트 방을 붙인다 — 못 만들어도 확정은 그대로 두고 세무사님께 알린다
  var meet = video ? eumMeetMake_(s.ev) : '';
  if (meet) { r.ret.meet = meet; eumMemoSet_(au.pid, function (m) { if (m.visit && m.visit.id === vid) m.visit.meet = meet; }); }
  var a = r.memo.ask, live = a && a.state !== '끝', row = live ? eumBookSet_(au.pid, a, { 7: s.d, 8: s.t, 12: s.ev }) : 0;
  if (!row) { row = eumBookAdd_({ name: name, phone: phone, type: '이음챗', situation: '이음챗 ' + (video ? '화상 상담' : '방문') + ' 일정 제안에서 고름', date: s.d, time: s.t, source: '이음챗', status: '신청', ev: s.ev, pid: au.pid, mode: '제안', field: a && a.field || '' }); }
  booking_finalizeApproval(row, '', phone, s.d, s.t, video ? { meet: meet } : null); // 상태 「확정」·확정 문자·세무사님 [확정] 알림 — 지금 승인 길 그대로(달력 색은 위에서 이미)
  eumVisitSay_(au.pid, head + eumDayLabel_(s.d, s.t) + '로 하겠습니다.');
  if (video && !meet) eumTgSend_(rr.room, [], '⚠ ' + name + ' 님 — 화상 상담 주소를 만들지 못했습니다', eumDayLabel_(s.d, s.t) + ' 확정은 되었습니다. 이음챗 그 방의 「화상 주소 만들기」를 눌러 주세요.', { merge: false });
  return { ok: true, visit: eumVisitPub_(r.ret) };
}
function eumVisitSay_(pid, text) { // 고객이 누른 것을 고객 글 한 줄로 방에 남김
  withLockStrict_(10000, function () {
    var x = eumRoom_(pid), now = eumNow_(); if (!x) return;
    eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, { mid: eumId_('m'), pid: pid, 때: now, 누가: 'c', 글: text, 파일: '[]', 사건ID: '', 봇글: '', 표시: 'pick' });
    var m = eumRoomMemo_(x.room); m.last = { w: 'c', t: text.slice(0, 60) }; m.seen = now; x.room.메모 = JSON.stringify(m); x.room.마지막때 = now; x.room.세무사안읽음 = Number(x.room.세무사안읽음 || 0) + 1; eumPut_(x.sh, EUM_RH_, x.room);
  });
}

// ── 먼저 방문 승인·자료부터·거절 ───────────────────────────
function eumAdmMeet_(b) {
  var pid = String(b.pid || ''), act = String(b.act || ''), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var a = eumRoomMemo_(x.room).ask; if (!a || a.state === '끝') return { success: false, error: '처리할 의뢰가 없습니다.' };
  var sh = eumBookSheet_(), row = eumBookRow_(sh, pid, a.row), phone = eumPhoneFmt_(eumRoomCur_(x.room)), text = String(b.text || '').trim();
  if (act === 'ok') {
    if (a.mode !== 'meet' || !a.date) return { success: false, error: '방문을 먼저 청한 의뢰가 아닙니다. 「상담 일정 제안」으로 시간을 보내세요.' };
    if (!a.paidAt) return { success: false, unpaid: 1, error: '예약 방문은 착수금 입금을 확인한 뒤에 확정합니다.' };
    if (!row) return { success: false, error: '예약 시트에서 이 의뢰의 줄을 찾지 못했습니다.' };
    if (String(sh.getRange(row, 10).getValue()) === '확정') return { success: false, error: '이미 확정한 방문입니다.' };
    booking_finalizeApproval(row, String(sh.getRange(row, 12).getValue() || ''), phone, a.date, a.time);
    eumMemoSet_(pid, function (m) { m.ask.state = m.ask.revAt ? '검토 중' : '검토 대기'; m.ask.meetOk = eumNow_(); });
    eumAdmReply_({ pid: pid, text: text || '방문 상담이 확정되었습니다 — ' + eumDayLabel_(a.date, a.time) + '. 그 전에 자료를 이 방으로 보내 주시면 미리 살펴보겠습니다.\n오시는 길: ' + BOOKING_WAY_URL_, via: 'visitok' });
    return { success: true };
  }
  if (act === 'later') { // 「자료부터 보고 잡겠습니다」 — 달력 대기를 지우고 검토 뒤로
    if (row) { booking_deleteEventByRow_(sh, row); sh.getRange(row, 7, 1, 2).setValues([['', '']]); sh.getRange(row, 10).setValue('의뢰'); sh.getRange(row, 12).setValue(''); sh.getRange(row, 21).setValue('검토 뒤'); }
    eumMemoSet_(pid, function (m) { m.ask.mode = 'review'; m.ask.date = ''; m.ask.time = ''; m.ask.ev = 0; if (m.ask.state === '방문 확정 대기') m.ask.state = '검토 대기'; });
    return Object.assign({ success: true }, { sent: eumAdmReply_({ pid: pid, text: text || '자료를 먼저 살펴본 뒤 방문하실 시간을 안내드리겠습니다. 가지고 계신 자료를 이 방으로 보내 주십시오.' }).success });
  }
  if (act === 'no') {
    if (!text) return { success: false, error: '보낼 글을 골라 주세요.' };
    var rp = eumAdmReply_({ pid: pid, text: text }); if (!rp.success) return rp;
    eumVisitFree_(pid, '거절');
    if (row) { booking_deleteEventByRow_(sh, row); sh.getRange(row, 10).setValue('거절'); if (!a.paidAt) sh.getRange(row, 23).setValue('거절'); }
    eumMemoSet_(pid, function (m) { m.ask.noAt = eumNow_(); if (!m.ask.paidAt) m.ask.state = '끝'; });
    return { success: true, refund: !!a.paidAt }; // 착수금을 받은 뒤 거절이면 화면이 「환불」을 잇는다
  }
  return { success: false, error: '알 수 없는 요청입니다.' };
}

// ── 주의·차단 ─────────────────────────────────────────
function eumAdmGuard_(b) {
  var pid = String(b.pid || ''), lv = String(b.level || ''), t = String(b.memo || '').trim().slice(0, 120), x = eumRoom_(pid); if (!x) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  if (lv === '차단' && eumCasesOf_(x.room.고객ID).own.length) return { success: false, active: 1, error: '진행 중인 사건이 있는 분은 차단할 수 없습니다 — 「주의」로 두세요.' };
  var r = eumMemoSet_(pid, function (m) { if (lv === '') { delete m.guard; delete m.block; m.guardLog = (m.guardLog || []).concat([{ at: eumNow_(), v: '풂' }]).slice(-10); return; }
    m.guard = { t: t || (m.guard && m.guard.t) || '', at: eumNow_() }; if (lv === '차단') m.block = 1; else delete m.block; m.guardLog = (m.guardLog || []).concat([{ at: eumNow_(), v: lv, t: t }]).slice(-10); });
  try { eumVerBump_(pid); } catch (e) {}
  return { success: true, desk: eumDeskOf_(r.room, r.memo) };
}
// 노쇼 — 예약 시트 「결과」가 노쇼인 번호는 「먼저 뵙고 싶습니다」가 안 보인다(검토 뒤만). 세무사님이 푸신 때(nsOk) 앞의 것은 세지 않는다
function eumNoShow_(room, memo) {
  try {
    var m = memo || eumRoomMemo_(room), ph = eumRoomPhones_(room), v = eumBookSheet_().getDataRange().getValues(), n = 0;
    for (var i = 1; i < v.length; i++) if (String(v[i][14] || '') === '노쇼' && ph.indexOf(eumDigits_(v[i][2])) !== -1) { var t = new Date(v[i][15] || v[i][0]).getTime() || 0; if (!m.nsOk || t > Number(m.nsOk)) n++; }
    return n;
  } catch (e) { return 0; }
}
function eumAdmNoShowOk_(b) { eumMemoSet_(String(b.pid || ''), function (m) { m.nsOk = eumNow_(); delete m.ns; }); return { success: true }; }
// 새 의뢰 알림 맨 위 — 이 방·같은 이름 다른 방의 주의 표시(이름 전체가 같을 때만, 판단은 세무사님)
function eumGuardLine_(room) {
  try {
    var m = eumRoomMemo_(room), k = eumNameKey_(room.이름), L = [];
    if (m.guard) L.push('⚠ 주의로 두신 분' + (m.guard.t ? ' — ' + m.guard.t : ''));
    if (eumRows_(EUM_R_, EUM_RH_).rows.some(function (r) { if (r.pid === room.pid || eumNameKey_(r.이름) !== k) return false; var q = eumRoomMemo_(r); return !!(q.guard || q.block); })) L.push('⚠ 같은 이름으로 주의에 두신 다른 번호의 방이 있음');
    if (m.ask && m.ask.state === '정산 대기') L.push('⚠ 정산 입금 전');
    return L.length ? L.join('\n') + '\n' : '';
  } catch (e) { return ''; }
}

// ── 방 이름 고치기 · 전화로 온 분 안내 · 현장 접수 ──────────────
function eumAdmName_(b) {
  var pid = String(b.pid || ''), name = String(b.name || '').trim().slice(0, 20); if (eumNameKey_(name).length < 2) return { success: false, error: '이름을 적어 주세요(두 글자부터).' };
  var was = '', r = eumMemoSet_(pid, function (m, room) { was = String(room.이름 || ''); if (was && eumNameKey_(was) !== eumNameKey_(name)) { m.aka = Array.isArray(m.aka) ? m.aka : []; if (!m.aka.some(function (n) { return eumNameKey_(n) === eumNameKey_(was); })) m.aka.push(was); } room.이름 = name; }); // 옛 이름으로 들어오셔도 같은 방
  var out = { success: true, name: name, was: was };
  if (b.client && r.room.고객ID) { var c = client_updateClient({ id: String(r.room.고객ID), 성명: name }); out.client = !!(c && c.success !== false && !c.error); if (!out.client) out.clientError = (c && (c.message || c.error)) || '고객관리 이름은 고치지 못했습니다.'; }
  try { eumVerBump_(pid); } catch (e) {}
  return out;
}
// 예약·상담 줄에서 「방 열기」 — 그 줄의 이름·번호로 방을 열고(이미 있으면 그 방) 줄에 방번호를 적는다
function eumAdmOpenRow_(b) {
  var sh = eumBookSheet_(), r = Number(b.row || 0); if (!sh || !(r >= 2 && r <= sh.getLastRow())) return { success: false, error: '예약 줄을 찾지 못했습니다.' };
  var v = sh.getRange(r, 1, 1, 20).getValues()[0]; if (String(v[19] || '')) { var x = eumRoom_(String(v[19])); if (x) return { success: true, pid: String(v[19]), was: 1 }; }
  if (b.name && eumNameKey_(b.name) !== eumNameKey_(v[1])) return { success: false, error: '목록이 바뀌었습니다. 새로 고침한 뒤 다시 눌러 주세요.' };
  var o = eumAdmOpen_({ name: String(v[1] || ''), phone: String(v[2] || ''), clientId: b.clientId || '', noLink: b.noLink });
  if (o && o.success && o.pid) sh.getRange(r, 20).setValue(o.pid);
  return o;
}
// [2026-12-24] 예약 줄 「명함」 — 그 줄 번호로 전자명함 주소를 문자로(고객관리 「명함」·이음챗 「명함보내기」와 같은 글)
var EUM_CARD_SMS_ = '이음세무컨설팅 조종호 세무사 명함입니다. 연락처 저장·길찾기: netax.kr/card/?t=sms';
function eumAdmCardSms_(b) {
  var sh = eumBookSheet_(), r = Number(b.row || 0); if (!sh || !(r >= 2 && r <= sh.getLastRow())) return { success: false, error: '예약 줄을 찾지 못했습니다.' };
  var v = sh.getRange(r, 1, 1, 3).getValues()[0], d = eumDigits_(v[2] || '');
  if (!b.name || eumNameKey_(b.name) !== eumNameKey_(v[1])) return { success: false, error: '목록이 바뀌었습니다. 새로 고침한 뒤 다시 눌러 주세요.' };
  if (!eumPhoneOk_(d)) return { success: false, error: '휴대폰 번호가 아니어서 문자를 보낼 수 없습니다.' };
  var s = booking_sendSMS(eumPhoneFmt_(d), EUM_CARD_SMS_);
  return s && s.success ? { success: true } : { success: false, error: '문자를 보내지 못했습니다' + (s && s.message ? ': ' + s.message : '') + '.' };
}
function eumDepText_(amt, acct) { return '[이음세무컨설팅] 착수금 ' + eumWon_(amt) + ' · 계좌 ' + acct + ' · 입금하시면 검토를 시작합니다. 자료는 netax.kr 고객 창구로 보내 주십시오'; }
function eumAdmDepSms_(b) {
  var cfg = eumAskCfg_(), d = eumDigits_(b.phone || ''), amt = eumAmt_(b.amt) || cfg.amt, name = String(b.name || '').trim().slice(0, 20), text = eumDepText_(amt, cfg.acct);
  if (b.preview) return { success: true, text: text, amt: amt };
  if (!eumPhoneOk_(d)) return { success: false, error: '휴대폰 번호를 다시 확인해 주세요.' };
  if (!booking_smsLater_(eumPhoneFmt_(d), text, (name ? name + '님 ' : '') + '착수금 안내 문자')) return { success: false, error: '문자를 보내지 못했습니다.' };
  if (name) { // 방이 있으면 「입금 대기」로 — 은행 알림·입금 확인이 이 줄과 맞는다
    var hit = eumRows_(EUM_R_, EUM_RH_).rows.filter(function (r) { return eumRoomPhones_(r).indexOf(d) !== -1 && eumRoomNamed_(r, eumNameKey_(name)); })[0];
    if (hit) eumMemoSet_(hit.pid, function (m) { if (!m.ask || m.ask.state === '끝') m.ask = { at: eumNow_(), mode: 'review', state: '입금 대기', amt: amt, acct: cfg.acct, row: 0, field: '', src: '전화' }; else if (!m.ask.paidAt) m.ask.amt = amt; });
    return { success: true, text: text, pid: hit ? hit.pid : '' };
  }
  return { success: true, text: text };
}
function eumAdmWalkIn_(b) {
  var name = String(b.name || '').trim().slice(0, 20), d = eumDigits_(b.phone || ''), cfg = eumAskCfg_(), amt = eumAmt_(b.amt) || cfg.amt, field = EUM_ASK_FIELDS_.indexOf(String(b.field)) !== -1 ? String(b.field) : '그 밖';
  if (eumNameKey_(name).length < 2) return { success: false, error: '이름을 적어 주세요.' };
  if (!eumPhoneOk_(d)) return { success: false, error: '휴대폰 번호를 다시 확인해 주세요.' };
  var phone = eumPhoneFmt_(d), cl = client_findOrCreateByName_(name, phone), cid = String(cl && cl.id || ''); if (!cid) return { success: false, error: (cl && cl.error) || '고객으로 올리지 못했습니다.' };
  var op = eumAdmOpen_({ clientId: cid, phone: d }); if (!op || !op.success || !op.pid) return { success: false, error: (op && op.error) || '대화방을 열지 못했습니다.', clientId: cid };
  var x = eumRoom_(op.pid), a0 = x && eumRoomMemo_(x.room).ask; if (a0 && a0.state && a0.state !== '끝') return { success: false, pid: op.pid, error: name + ' 님은 처리 중인 의뢰가 이미 있습니다(' + a0.state + ').' };
  var now = eumNow_(), sit = eumAskClip_(b.situation, 1000);
  var row = eumBookAdd_({ name: name, phone: phone, type: eumAskClip_(b.type, 20) || '현장 접수', situation: sit, date: eumDayKey_(now), time: Utilities.formatDate(new Date(now), 'Asia/Seoul', 'HH:mm'), source: '현장', status: '확정', field: field, pid: op.pid, mode: '현장', amt: amt, pay: '입금 대기' });
  eumMemoSet_(op.pid, function (m) { m.ask = { at: now, mode: 'review', state: '입금 대기', amt: amt, acct: cfg.acct, row: row, field: field, src: '현장' }; });
  var out = { success: true, pid: op.pid, clientId: cid, row: row, name: name, amt: amt, field: field, situation: sit };
  if (b.paid) { var p = eumPay_(op.pid, { kind: '착수금', amt: amt, how: b.how, by: '현장' }); out.paid = p.success; out.needCase = p.needCase; if (!p.success) out.payError = p.error; }
  return out;
}

// ── 휴대폰 은행 알림 → 입금 확인(㉻) ────────────────────────
//  로그인 없는 입구지만 열쇠(속성 EUM_DEP_KEY에는 지문만)가 맞을 때만 받는다. 열쇠가 없으면 늘 거절(넘김 앱을 쓰시기 전까지 닫힌 상태).
function eumDepHash_(k) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'eumdep:' + String(k))); }
function eumAdmDepKey_(b) {
  var p = PropertiesService.getScriptProperties();
  if (b.off) { p.deleteProperty('EUM_DEP_KEY'); return { success: true, off: 1 }; }
  if (!b.make) return { success: true, on: !!p.getProperty('EUM_DEP_KEY'), last: Number(p.getProperty('EUM_DEP_LAST') || 0) };
  var k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); p.setProperty('EUM_DEP_KEY', eumDepHash_(k)); return { success: true, key: k };
}
// 은행 알림 글에서 입금액·입금자명 — 출금 글은 버림. 이름은 의뢰하신 분들 이름이 글에 들어 있는지로 찾는다(은행마다 차례가 달라)
function eumDepParse_(text) {
  var t = String(text || '').replace(/\s+/g, ' ').trim(); if (!/입금/.test(t) || /출금|이체출금/.test(t)) return null;
  var m = /입금\s*[:：]?\s*(?:액\s*)?(\d{1,3}(?:,\d{3})+|\d{4,})\s*원?/.exec(t) || /(\d{1,3}(?:,\d{3})+|\d{4,})\s*원?\s*입금/.exec(t); // 잔액은 「입금」 곁에 없어 안 잡힌다
  return m ? { amt: eumAmt_(m[1]), text: t.slice(0, 200) } : null;
}
function eumDeposit_(b) {
  var p = PropertiesService.getScriptProperties(), h = String(p.getProperty('EUM_DEP_KEY') || '');
  if (!h || eumDepHash_(b.key || '') !== h) return { ok: false, message: '받지 않음' };
  p.setProperty('EUM_DEP_LAST', String(eumNow_()));
  var d = eumDepParse_(b.text); if (!d) return { ok: true, skip: 1 };
  var c = CacheService.getScriptCache(), k = 'eumdep_' + eumDepHash_(d.text + '|' + String(b.at || '')).slice(0, 40); if (c.get(k)) return { ok: true, dup: 1 }; c.put(k, '1', 21600);
  var key = eumNameKey_(d.text), wait = [];
  eumRows_(EUM_R_, EUM_RH_).rows.forEach(function (r) { var a = eumRoomMemo_(r).ask; if (!a) return;
    if (a.state === '입금 대기') wait.push({ r: r, kind: '착수금', amt: Number(a.amt) }); else if (a.state === '정산 대기' && a.fin) wait.push({ r: r, kind: '정산', amt: Number(a.fin.amt) }); });
  var same = wait.filter(function (w) { return w.amt === d.amt; }), hit = same.filter(function (w) { return eumNameKey_(w.r.이름).length >= 2 && key.indexOf(eumNameKey_(w.r.이름)) !== -1; });
  if (hit.length === 1) {
    var o = eumPay_(hit[0].r.pid, { kind: hit[0].kind, amt: d.amt, how: '계좌이체', by: '은행 알림' });
    if (o.success) { eumTgSend_(hit[0].r, [], '💰 ' + hit[0].r.이름 + ' 님 ' + hit[0].kind + ' 입금 확인', '은행 알림과 금액·이름이 맞아 저절로 확인했습니다. 현금영수증 발급이 남았습니다.', { merge: false }); return { ok: true, paid: 1 }; }
  }
  var cand = hit.length ? hit : same;
  if (!cand.length) return { ok: true, none: 1 };
  tg_send_('💰 은행 입금 알림이 왔습니다 — 누구 건가요?\n(금액이 같은 의뢰)', { bot: 'eum', topic: 'work', buttons: cand.slice(0, 6).map(function (w) { return [{ text: w.r.이름 + ' · ' + w.kind, data: 'ep|' + (w.kind === '정산' ? 'f' : 'd') + '|' + w.r.pid }]; }) });
  return { ok: true, asked: cand.length };
}
// 이음챗 봇 단추 「입금 확인」(ep|d·f|방) — 두 봇 받는 길에서 부름
function eumTgPay_(k, pid) {
  try { var r = eumPay_(String(pid || ''), { kind: k === 'f' ? '정산' : '착수금', by: '텔레그램' }); return r.success ? { ok: true, text: r.kind + ' 입금 확인 — 현금영수증 발급이 남았습니다' + (r.needCase ? ' · 사건 만들기는 넥스에서' : '') } : { ok: false, text: r.error }; }
  catch (e) { return { ok: false, text: String(e && e.message || e).slice(0, 150) }; }
}
// 아침 브리핑 한 줄(Briefing.js) — 입금 대기·정산 대기·영수증 대기
function eumDeskBrief_() {
  var w = 0, f = 0, rv = 0; eumRows_(EUM_R_, EUM_RH_).rows.forEach(function (r) { var a = eumRoomMemo_(r).ask; if (!a) return; if (a.state === '입금 대기') w++; if (a.state === '정산 대기') f++; if (a.state === '검토 대기' || a.state === '방문 확정 대기') rv++; });
  var rc = eumAdmReceipts_().list.length, L = [];
  if (rc) L.push('🔴 현금영수증 발급 대기 ' + rc + '건'); if (rv) L.push('검토·방문 확정 기다림 ' + rv + '건'); if (w) L.push('착수금 입금 대기 ' + w + '건'); if (f) L.push('정산 대기 ' + f + '건');
  return L;
}
// 하루 한 번 — 드라이브에서 폴더 이름만 바꾸신 사건 알림(사건 줄·방 이름은 옛 이름 그대로라 어긋남). 저절로 고치지는 않는다
function eumFolderNameTick_() {
  var p = PropertiesService.getScriptProperties(), day = eumDayKey_(eumNow_()), h = Number(Utilities.formatDate(new Date(eumNow_()), 'Asia/Seoul', 'H'));
  if (h !== 7 || p.getProperty('EUM_FN_DAY') === day) return 0; p.setProperty('EUM_FN_DAY', day);
  var told = eumJson_(p.getProperty('EUM_FN_TOLD'), {}), keep = {}, n = 0, t0 = Date.now();
  eumCases_().forEach(function (c) {
    if (!c.폴더ID || Date.now() - t0 > 60000) return; var id = String(c.id);
    try { var fn = DriveApp.getFolderById(String(c.폴더ID)).getName(), who = eumNameKey_(c.고객명); if (!who || eumNameKey_(fn).indexOf(who) !== -1) return;
      keep[id] = fn; if (told[id] === fn) return; n++;
      notifyOwner_('normal', '사건 폴더 이름이 바뀌었습니다 — 폴더 「' + fn + '」 / 사건 「' + eumCaseLabel_(c) + '」. 고객 이름을 바꾸신 것이면 이음챗 방 「이름」과 사건 카드도 고쳐 주세요.', id); } catch (e) {}
  });
  p.setProperty('EUM_FN_TOLD', JSON.stringify(keep)); return n;
}
// 세무사님 화면 입구(eum_admin의 desk* — 로그인 뒤)
function eumDeskOp_(op, b) {
  if (op === 'deskPay') return eumPay_(String(b.pid || ''), b);
  if (op === 'deskAsk') return eumAdmAskSet_(b);
  if (op === 'deskFin') return eumAdmFin_(b);
  if (op === 'deskRefund') return eumAdmRefund_(b);
  if (op === 'deskReceipts') return eumAdmReceipts_();
  if (op === 'deskReceiptDone') return eumAdmReceiptDone_(b);
  if (op === 'deskReceiptFill') return eumAdmReceiptFill_(b);
  if (op === 'deskSlots') return eumAdmSlots_(b);
  if (op === 'deskPropose') return eumAdmPropose_(b);
  if (op === 'deskMeetUrl') return eumAdmMeetUrl_(b);
  if (op === 'deskUnpropose') { var n = eumVisitFree_(String(b.pid || ''), '거둠'); return { success: true, freed: n }; }
  if (op === 'deskMeet') return eumAdmMeet_(b);
  if (op === 'deskGuard') return eumAdmGuard_(b);
  if (op === 'deskNoShowOk') return eumAdmNoShowOk_(b);
  if (op === 'deskName') return eumAdmName_(b);
  if (op === 'deskOpenRow') return eumAdmOpenRow_(b);
  if (op === 'deskCardSms') return eumAdmCardSms_(b);
  if (op === 'deskSms') return eumAdmDepSms_(b);
  if (op === 'deskWalkIn') return eumAdmWalkIn_(b);
  if (op === 'deskDepKey') return eumAdmDepKey_(b);
  return { success: false, error: '알 수 없는 요청입니다.' };
}
