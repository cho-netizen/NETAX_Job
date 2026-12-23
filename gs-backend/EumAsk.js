// ===== netax.kr 창구 「자문 의뢰」 =====
// [2026-12-23 차례 2] 계획서 총괄관리자/_기록/이음챗_자문예약_자료창구_계획서_20261217.html(여섯째 판) 2-다·2-아·2-자·2-차·㉳·㉸·㊌.
//  세무사님 「완전 자동모드로 만들고 커푸배하라」.
//  고객(본인 확인한 기기표가 있는 분)이 창구에서 「자문 의뢰」를 보내면:
//   · 「검토 뒤 세무사가 정해 드립니다」(기본) → 예약 시트(Applications)에 날짜 없는 「의뢰」 줄 — 달력 일정은 날짜가 정해질 때(차례 3)
//   · 「먼저 뵙고 싶습니다」 → 지금 예약 접수 길(booking_createCore_)과 같이 달력 대기 일정 + 「신청」 줄(출처 「창구」)
//   · 방에 고객이 보낸 의뢰 내용 한 장(고객 글 — 기계가 답하는 것이 아님), 이음챗 봇으로 「새 자문 의뢰」 한 통
//   · 방 메모 ask = 착수금 입금 대기(고객 화면 방 머리 띠). 의뢰 글·함께 보낸 자료는 사건에 잇지 않고 받은 자리에 둔다 —
//     입금 전엔 넥스가 읽지 않는다(사건 표시 없음·hold·표시 ask → 사건 잇기 맞추기·넥스 사건 시계 모두 건너뜀).
//  막는 것: 확인 네 줄·개인정보 동의 없이 / 적는 길(가~마) 하나도 없이 / 차단한 분(정중한 한 줄만, 서버에 안 남김) /
//   양도 「팔 예정 + 비과세 여부 확인」(안내 화면으로 끝 — ㉾) / 하루 세 번 넘게.
var EUM_ASK_FIELDS_ = ['양도', '증여', '상속', '세무조사', '불복·경정청구', '가족법인·가업승계', '기장·세무조정', '그 밖'];
var EUM_ASK_PURPOSE_ = ['신고', '절세 설계', '비과세 여부 확인', '그 밖'];
var EUM_ASK_DEP_DEFAULT_ = 100000; // ㉺ 기본 착수금(12-18 「권장대로」) — 스크립트 속성 EUM_ASK_DEPOSIT로 바꿈
var EUM_ASK_ACCT_DEFAULT_ = '신한은행 110-604-687068 · 예금주 조종호(이음 세무컨설팅)'; // 사무소 수임계약서 양식의 받을 계좌 — 스크립트 속성 EUM_ASK_ACCOUNT로 바꿈
var EUM_ASK_BLOCK_MSG_ = '지금은 새 의뢰를 받지 않습니다. 필요하시면 사무실로 전화 주십시오.';
var EUM_ASK_NONTAX_MSG_ = '저희 사무소는 양도 전 비과세 여부만 판단하는 자문은 맡지 않습니다. 양도 뒤 신고는 도와 드립니다.';

function eumAskCfg_() {
  var p = PropertiesService.getScriptProperties();
  var amt = Math.round(Number(String(p.getProperty('EUM_ASK_DEPOSIT') || '').replace(/[^0-9]/g, '')) || 0) || EUM_ASK_DEP_DEFAULT_;
  var acct = String(p.getProperty('EUM_ASK_ACCOUNT') || '').trim() || EUM_ASK_ACCT_DEFAULT_;
  return { amt: amt, acct: acct };
}
// 차단(㉵) — 세무사님 손으로만: 방 메모 block(차례 3 단추) 또는 스크립트 속성 EUM_BLOCK_PHONES(쉼표로 번호). 고객에겐 「차단」 낱말 안 씀
function eumAskBlocked_(room) {
  var m = eumRoomMemo_(room); if (m.block) return true;
  var list = String(PropertiesService.getScriptProperties().getProperty('EUM_BLOCK_PHONES') || '').split(',').map(eumDigits_).filter(String);
  if (!list.length) return false;
  return eumRoomPhones_(room).some(function (d) { return list.indexOf(d) !== -1; });
}
function eumAskClip_(s, n) { return String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n); }

// 의뢰 창을 열 때 — 착수금·계좌(보낸 직후 화면과 방 머리 띠), 기존 고객이면 사건 이름(「어느 사건에 대한 의뢰」 미리 채움), 처리 전 의뢰
function eumAskInfo_(au) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  var cfg = eumAskCfg_(), memo = eumRoomMemo_(rr.room), cases = [];
  if (rr.room.고객ID) { try { cases = eumCasesOf_(rr.room.고객ID).own.map(function (c) { return eumCaseLabel_(c); }).filter(String).slice(0, 8); } catch (e) { cases = []; } }
  var a = memo.ask && memo.ask.state && memo.ask.state !== '끝' ? memo.ask : null;
  var ns = eumNoShow_(rr.room, memo); if (ns !== Number(memo.ns || 0)) { try { eumMemoSet_(au.pid, function (m) { if (ns) m.ns = ns; else delete m.ns; }); } catch (e) {} } // [차례 3] 노쇼 번호는 검토 뒤만
  return { ok: true, noMeet: ns ? 1 : undefined, amt: cfg.amt, acct: cfg.acct, cases: cases, blocked: eumAskBlocked_(rr.room) ? 1 : 0,
    ask: a ? { at: Number(a.at || 0), mode: a.mode || '', state: a.state || '', amt: Number(a.amt || cfg.amt), acct: a.acct || cfg.acct, date: a.date || '', time: a.time || '', fin: a.fin && !a.fin.paidAt ? Number(a.fin.amt || 0) : undefined } : undefined };
}

function eumAsk_(au, b) {
  var rr = eumRoom_(au.pid); if (!rr) return { ok: false, auth: false, message: '다시 확인이 필요합니다.' };
  if (eumAskBlocked_(rr.room)) return { ok: false, blocked: 1, message: EUM_ASK_BLOCK_MSG_ }; // 서버에 아무것도 남기지 않는다
  var field = String(b.field || ''); if (EUM_ASK_FIELDS_.indexOf(field) === -1) return { ok: false, message: '분야를 골라 주세요.' };
  var sale = '', purpose = '';
  if (field === '양도') {
    sale = String(b.sale || ''); purpose = String(b.purpose || '');
    if (['팔았음', '팔 예정'].indexOf(sale) === -1) return { ok: false, message: '이미 파셨는지, 팔 예정인지 골라 주세요.' };
    if (EUM_ASK_PURPOSE_.indexOf(purpose) === -1) return { ok: false, message: '의뢰 목적을 골라 주세요.' };
    if (sale === '팔 예정' && purpose === '비과세 여부 확인') return { ok: false, nontax: 1, message: EUM_ASK_NONTAX_MSG_ }; // ㉾ — 방·착수금 안내 없이 끝
  }
  var ok4 = Array.isArray(b.ok4) ? b.ok4 : [];
  if (ok4.length !== 4 || !ok4.every(function (x) { return x === true; })) return { ok: false, message: '확인 네 줄에 모두 체크해 주세요.' };
  if (b.consent !== true) return { ok: false, message: '개인정보 수집·이용에 동의해 주셔야 의뢰를 받을 수 있습니다.' };
  // 적는 길(㉸) — 가 의뢰서 칸 · 나 적은 것 올리기 · 다 말로 남기기 · 라 서류 찍기 · 마 전화로 말씀하기 · 바 가족이 대신
  var text = eumAskClip_(b.text, EUM_MAX_TEXT_), form = [];
  if (Array.isArray(b.form)) b.form.slice(0, 12).forEach(function (r) { var k = eumAskClip_(r && r.k, 40), v = eumAskClip_(r && r.v, 200); if (k && v) form.push({ k: k, v: v }); });
  var files = Math.max(0, Math.min(20, Number(b.files) || 0)), voice = b.voice === true;
  var call = b.call && b.call.want === true ? { when: eumAskClip_(b.call.when, 60) } : null;
  if (!text && !form.length && !files && !voice && !call) return { ok: false, message: '의뢰 내용을 적거나, 자료·녹음을 붙이거나, 전화를 청해 주세요(하나 이상).' };
  var proxy = b.proxy && eumAskClip_(b.proxy.name, 20) ? { name: eumAskClip_(b.proxy.name, 20), rel: eumAskClip_(b.proxy.rel, 20) } : null;
  var mode = b.mode === 'meet' ? 'meet' : 'review';
  if (mode === 'meet' && eumNoShow_(rr.room)) return { ok: false, noMeet: 1, message: '방문 일정은 자료를 검토한 뒤 안내드립니다. 「자료를 검토한 뒤」로 골라 주세요.' }; // [차례 3] 화면에서 가려도 서버가 한 번 더
  var date = '', time = '', hope = eumAskClip_(b.hope, 60);
  if (mode === 'meet') {
    date = String(b.date || ''); time = String(b.time || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { ok: false, message: '희망 날짜와 시간을 골라 주세요.' };
    var se = booking_validateSlot_(date, time); if (se) return { ok: false, message: se };
  }
  var type = eumAskClip_(b.type, 20), statuses = Array.isArray(b.statuses) ? b.statuses.slice(0, 5).map(function (s) { return eumAskClip_(s, 20); }).filter(String) : [];
  var caseRef = eumAskClip_(b.caseRef, 80);
  if (eumDayBump_('ask', au.pid) > 3) return { ok: false, message: '오늘은 더 보낼 수 없습니다. 내일 다시 보내 주시거나 사무실로 전화 주십시오.' };

  var room = rr.room, name = String(room.이름 || '').trim() || '고객', phone = eumPhoneFmt_(eumRoomCur_(room)), cfg = eumAskCfg_();
  var modeLabel = mode === 'meet' ? '먼저 뵙고 싶습니다 — ' + date + ' ' + time : '검토 뒤 세무사가 일정을 정함' + (hope ? '(희망 시기: ' + hope + ')' : '');
  var L = ['[자문 의뢰] ' + field + (sale ? ' · ' + sale : '') + (purpose ? ' · 목적 ' + purpose : '')];
  if (caseRef) L.push('관련: ' + caseRef);
  if (type || statuses.length) L.push('고객 유형: ' + (type || '-') + (statuses.length ? ' · 지금 세무처리: ' + statuses.join(', ') : ''));
  form.forEach(function (r) { L.push(r.k + ': ' + r.v); });
  if (text) L.push('내용: ' + text);
  var extra = []; if (files) extra.push('자료 ' + files + '개'); if (voice) extra.push('녹음 1개'); if (extra.length) L.push('함께 보냄: ' + extra.join(' · '));
  if (call) L.push('전화로 말씀드리고 싶습니다' + (call.when ? ' — 편한 시간 ' + call.when : ''));
  if (proxy) L.push('대신 적는 분: ' + proxy.name + (proxy.rel ? '(' + proxy.rel + ')' : ''));
  L.push('방문 일정: ' + modeLabel);
  var card = L.join('\n').slice(0, 3500);
  var situation = L.slice(1).join(' / ').slice(0, 1500);

  // 예약 시트 줄 — 「먼저 뵙고 싶습니다」는 지금 접수 길(달력 대기 일정·같은 시간 막기), 「검토 뒤」는 날짜 없는 「의뢰」 줄
  var row = 0, eventId = '';
  if (mode === 'meet') {
    var r = booking_createCore_({ date: date, time: time, name: name, phone: phone, type: type || '창구 의뢰', situation: situation, statuses: statuses, field: field }, { source: '창구', quiet: true });
    if (!r || !r.success) return { ok: false, message: (r && r.error) || '예약을 받지 못했습니다. 다른 시간을 골라 주세요.' };
    row = Number(r.row || 0); eventId = String(r.eventId || '');
  } else {
    row = withLockStrict_(8000, function () {
      var sh = SpreadsheetApp.openById(BOOKING_SHEET_ID), sheet = sh.getSheetByName('Applications') || sh.insertSheet('Applications');
      if (sheet.getLastRow() === 0) sheet.appendRow(['신청일시', '성함', '전화', '고객유형', '현재 세무처리', '상황', '예약일', '예약시간', '출처', '상태', '확정일', '이벤트ID', '연결사건ID', '관련분야']);
      var at = sheet.getLastRow() + 1;
      sheet.getRange(at, 3).setNumberFormat('@');
      sheet.getRange(at, 1, 1, 14).setValues([[new Date(), sanitizeForSheetCell_(name), phone, sanitizeForSheetCell_(type || '창구 의뢰'), sanitizeForSheetCell_(statuses.join(', ')), sanitizeForSheetCell_(situation), '', '', '창구', '의뢰', '', '', '', sanitizeForSheetCell_(field)]]);
      return at;
    });
  }
  try {
    var bs = SpreadsheetApp.openById(BOOKING_SHEET_ID).getSheetByName('Applications');
    booking_ensureExtraHeaders_(bs);
    if (row) bs.getRange(row, 20, 1, 4).setValues([[au.pid, mode === 'meet' ? '먼저 방문' : '검토 뒤', cfg.amt, '입금 대기']]);
  } catch (e) { try { console.error('자문 의뢰 예약 시트 칸: ' + (e && e.message || e)); } catch (e2) {} }

  // 방에 의뢰 내용 한 장(고객 글) — 사건 표시 없이·표시 ask(넥스 사건 시계·사건 잇기 맞추기가 건너뜀)
  var now = eumNow_();
  var msg = withLockStrict_(10000, function () {
    var x = eumRoom_(au.pid); if (!x) throw new Error('방 없음');
    var m0 = { mid: eumId_('m'), pid: au.pid, 때: now, 누가: 'c', 글: card, 파일: '[]', 사건ID: '', 봇글: '', 표시: 'ask' };
    eumAdd_(eumSheet_(EUM_M_, EUM_MH_), EUM_MH_, m0);
    var m = eumRoomMemo_(x.room);
    m.ask = { at: now, mode: mode, state: '입금 대기', amt: cfg.amt, acct: cfg.acct, row: row, field: field, date: date, time: time, ev: eventId ? 1 : 0 };
    m.last = { w: 'c', t: '[자문 의뢰] ' + field }; m.seen = now;
    if (!m.wait) { m.wait = now; delete m.waitTold; }
    x.room.메모 = JSON.stringify(m); x.room.마지막때 = now; x.room.세무사안읽음 = Number(x.room.세무사안읽음 || 0) + 1;
    eumPut_(x.sh, EUM_RH_, x.room);
    return m0;
  });
  try { eumCount_('in'); } catch (e) {}
  // 이음챗 봇 「새 자문 의뢰」(㉮) — 묶지 않고 한 통. 맨 위에 그 번호의 지난 기록 한 줄(2-아 ③ — GAS, 판단은 세무사님)
  try {
    var own = room.고객ID ? eumCasesOf_(room.고객ID).own : [];
    eumTgSend_(room, own, '🆕 새 자문 의뢰 — ' + name + ' 님 (' + (mode === 'meet' ? '먼저 방문 ' + date + ' ' + time : '검토 뒤') + ')', eumGuardLine_(room) + eumAskPast_(phone, row) + '\n' + L.slice(0).join('\n').slice(0, 1800) + '\n착수금 입금 대기', { merge: false, buttons: [[{ text: '입금 확인', data: 'ep|d|' + au.pid }], [eumOpenBtn_(room, own)]] });
  } catch (e) { try { console.error('자문 의뢰 봇 알림: ' + (e && e.message || e)); } catch (e2) {} }
  return { ok: true, id: msg.mid, at: now, mode: mode, date: date, time: time, amt: cfg.amt, acct: cfg.acct };
}
// 그 번호의 지난 기록 한 줄 — 예약 시트에서 같은 번호 줄 수·노쇼·고객취소(이번 줄 빼고). 글로 사람을 판정하지 않음
function eumAskPast_(phone, thisRow) {
  try {
    var d = eumDigits_(phone); if (!d) return '지난 기록: 없음';
    var data = SpreadsheetApp.openById(BOOKING_SHEET_ID).getSheetByName('Applications').getDataRange().getValues();
    var n = 0, noshow = 0, cancel = 0;
    for (var i = 1; i < data.length; i++) {
      if (i + 1 === Number(thisRow) || eumDigits_(data[i][2]) !== d) continue;
      n++; var r = String(data[i][14] || ''); if (r === '노쇼') noshow++; if (r === '고객취소') cancel++;
    }
    return '지난 기록: ' + (n ? '예약·의뢰 ' + n + '건' + (noshow ? ' · 노쇼 ' + noshow + '번' : '') + (cancel ? ' · 고객취소 ' + cancel + '번' : '') : '처음 오신 번호');
  } catch (e) { return '지난 기록: 읽지 못함'; }
}
