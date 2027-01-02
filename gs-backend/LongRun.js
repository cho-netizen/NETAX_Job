// LongRun.js — [2027-01-02 성능정비 08] 오래 써도 고장 나지 않게. 세무사님 「재발방지대책이 시스템내에서 돌아가도록 하는 것까지 반영해서 고치고 커푸배」
//  ① 밤마다 원본 시트 사본(lrBackupRun_) ② 지운 사건 보관함·되살리기(lrBin…) ③ 밤마다 오래 쓰기 점검(lrCheck_ — 칸 글자 수·긴 글 온전한지·사본·공휴일 표·화면 헛돌기)
//  모두 토큰 0원. 결과는 설정 › 점검·쓰임 「어젯밤 점검」 카드, 새로 생긴 문제만 아침 「답하실 것」에 한 줄(awNoticeAdd_).
//  긴 글을 시트 「긴글보관」 탭으로 나눠 담는 일은 사건 행 쓰기·읽기 옆(Code.js work_cellStore_·work_cellRead_)에 있다.

var LR_STATE_PROP_ = 'LR_STATE', LR_BACKUP_PROP_ = 'LR_BACKUP', LR_SCREEN_PROP_ = 'LR_SCREEN';
var LR_BACKUP_FOLDER_ = '_시트사본', LR_BACKUP_HEAD_ = '[사본] ';
var LR_KEEP_DAYS_ = 30, LR_KEEP_MONTH_DAYS_ = 400;  // 날마다 것 30일, 매달 1일 것 400일
var LR_CELL_WARN_ = 40000;                           // 한 칸 5만 자 한도 — 나눠 담지 않는 칸이 이만큼 차면 미리 알린다
var LR_BIN_TAB_ = '지운사건';

function lrNow_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function lrProp_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null'); } catch (e) { return null; } }
function lrPropSet_(k, o) { PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(o)); }

// ---------- ① 시트 사본 ----------
function lrBookkeepId_() {
  var id = PropertiesService.getScriptProperties().getProperty('BK_SHEET_ID');
  if (id) return id;
  var it = DriveApp.getFilesByName('기장 거래처 대장'); // Bookkeep.js BK_SHEET_TITLE_ — 기장 서버가 따로라 번호를 모를 수 있다
  return it.hasNext() ? it.next().getId() : '';
}
function lrSheets_() {
  return [{ 이름: '사건', id: WORK_SHEET_ID }, { 이름: '고객·수금', id: CLIENT_SHEET_ID }, { 이름: '예약', id: BOOKING_SHEET_ID },
    { 이름: '바로가기', id: DESK_SHEET_ID }, { 이름: '고객창구·이음챗', id: MY_SHEET_ID }, { 이름: '기장 거래처', id: lrBookkeepId_() }];
}
// 탭마다 줄 수 — 사본이 원본만큼 담겼는지 맞대는 데 쓴다
function lrTabRows_(id) { var o = {}; SpreadsheetApp.openById(id).getSheets().forEach(function (s) { o[s.getName()] = s.getLastRow(); }); return o; }
// 사본에 빠진 탭·줄. 베끼는 사이 원본에 줄이 늘거나 줄 수 있어 베끼기 전 수와 견주고 5줄 차이까지는 넘긴다
function lrCopyGap_(before, copy) {
  return Object.keys(before).filter(function (t) { return copy[t] === undefined || copy[t] < before[t] - 5; });
}
function lrBackupRun_() {
  var root = getChiefManagerFolder_(); if (!root) throw new Error('총괄관리자 폴더가 설정되어 있지 않습니다');
  var folder = getOrCreateSubfolder_(root, LR_BACKUP_FOLDER_), day = lrNow_().slice(0, 10), out = { at: lrNow_(), 됨: [], 안됨: [] };
  lrSheets_().forEach(function (s) {
    try {
      if (!s.id) throw new Error('시트를 찾지 못함');
      var name = LR_BACKUP_HEAD_ + s.이름 + ' ' + day, old = folder.getFilesByName(name);
      if (old.hasNext()) { out.됨.push(s.이름); return; } // 오늘 것이 이미 있음(다시 돌아도 하나만)
      var before = lrTabRows_(s.id), f = DriveApp.getFileById(s.id).makeCopy(name, folder);
      var gap = lrCopyGap_(before, lrTabRows_(f.getId()));
      if (gap.length) { f.setTrashed(true); throw new Error('사본에 빠진 탭: ' + gap.slice(0, 5).join(', ')); }
      out.됨.push(s.이름);
    } catch (e) { out.안됨.push(s.이름 + ' — ' + String(e && e.message || e).slice(0, 120)); }
  });
  var prev = lrProp_(LR_BACKUP_PROP_) || {};
  out.마지막성공 = out.안됨.length ? (prev.마지막성공 || '') : out.at;
  if (!out.안됨.length) { try { out.치움 = lrBackupPrune_(folder, day); } catch (e) { out.치움오류 = String(e && e.message || e).slice(0, 120); } } // 새 사본이 모두 된 날에만 묵은 것을 치운다
  lrPropSet_(LR_BACKUP_PROP_, out);
  if (out.안됨.length) awNoticeAdd_('오래 쓰기', '시트 사본을 못 만듦: ' + out.안됨.join(' / '), '', 'lr:backup:' + day);
  return out;
}
// 치울 사본인지 — 이 파일이 만든 이름만. 매달 1일 것은 더 오래 둔다
function lrBackupOld_(name, today) {
  var m = /^\[사본\] .+ (\d{4}-\d{2}-(\d{2}))$/.exec(String(name || '')); if (!m) return false;
  var days = Math.round((new Date(today + 'T00:00:00Z') - new Date(m[1] + 'T00:00:00Z')) / 86400000);
  return days > (m[2] === '01' ? LR_KEEP_MONTH_DAYS_ : LR_KEEP_DAYS_);
}
function lrBackupPrune_(folder, today) {
  var it = folder.getFiles(), n = 0;
  while (it.hasNext()) { var f = it.next(); if (lrBackupOld_(f.getName(), today)) { f.setTrashed(true); n++; } }
  return n;
}

// ---------- ② 지운 사건 보관함 ----------
// 지우기 바로 앞에서 그 줄을 그대로 옮겨 적는다(잠금 안에서 불린다). 못 적으면 예외 — 부르는 쪽은 지우지 않는다
//  칸은 값을 읽어 다시 적지 않고 그대로 복사한다(copyTo) — 다시 적으면 구글이 시간대를 바꿔 날짜가 밀린다(2027-01-02 운영 시험에서 16시간 밀림)
var LR_BIN_LEAD_ = ['지운때', '되살린때', '수금번호'];
function lrBinSheet_(create) {
  var ss = SpreadsheetApp.openById(WORK_SHEET_ID), sh = ss.getSheetByName(LR_BIN_TAB_);
  if (!sh && create) { sh = ss.insertSheet(LR_BIN_TAB_); sh.appendRow(LR_BIN_LEAD_); }
  return sh;
}
function lrBinPut_(sheet, rowIndex, logIds) {
  var sh = lrBinSheet_(true), w = sheet.getLastColumn(), at = sh.getLastRow() + 1, lead = LR_BIN_LEAD_.length;
  if (at > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20);
  if (lead + w > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), lead + w - sh.getMaxColumns());
  sheet.getRange(1, 1, 1, w).copyTo(sh.getRange(1, lead + 1, 1, w)); // 칸 이름 줄도 지금 것으로(칸은 뒤에만 늘어난다)
  sheet.getRange(rowIndex, 1, 1, w).copyTo(sh.getRange(at, lead + 1, 1, w));
  sh.getRange(at, 1, 1, lead).setNumberFormat('@').setValues([[lrNow_(), '', (logIds || []).join(',')]]);
  SpreadsheetApp.flush();
  var a = sheet.getRange(rowIndex, 1, 1, w).getValues()[0], b = sh.getRange(at, lead + 1, 1, w).getValues()[0];
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('옮긴 줄이 원래 줄과 다름');
}
function lrBinRows_() {
  var sh = lrBinSheet_(false); if (!sh || sh.getLastRow() < 2) return { sh: sh, head: [], rows: [] };
  var v = sh.getDataRange().getValues(), head = v[0];
  return { sh: sh, head: head, rows: v.slice(1).map(function (r, i) { var o = { _r: i + 2 }; head.forEach(function (h, k) { o[h] = r[k]; }); return o; }) };
}
// 보관함에 있는 사건 번호 — 장부 정리(ledgerOrphanTrash_)가 지운 사건의 장부 파일을 버리지 않게. 못 읽으면 예외(정리를 건너뛴다)
function lrBinIds_() { return lrBinRows_().rows.filter(function (o) { return !o.되살린때; }).map(function (o) { return String(o.id); }); }
function lrBinList_() {
  return lrBinRows_().rows.filter(function (o) { return o.id && !o.되살린때; }).reverse().slice(0, 100).map(function (o) {
    return { id: String(o.id), 사건명: String(o.사건명 || ''), 고객명: String(o.고객명 || ''), 지운때: o.지운때 instanceof Date ? Utilities.formatDate(o.지운때, 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : String(o.지운때 || '') };
  });
}
// 시험 사건(이름이 「가상」으로 시작)은 보관하지 않는다 — 밤에 보관함과 긴 글에서 치운다
function lrBinPrune_() {
  var bin = lrBinRows_(), ids = {}, n = 0;
  bin.rows.slice().reverse().forEach(function (o) { if (/^가상/.test(String(o.사건명 || ''))) { if (!o.되살린때) ids[String(o.id)] = 1; bin.sh.deleteRow(o._r); n++; } });
  var lg = Object.keys(ids).length ? work_longSheet_(false) : null;
  if (lg && lg.getLastRow() > 1) { var v = lg.getRange(2, 1, lg.getLastRow() - 1, 1).getValues(); for (var i = v.length - 1; i >= 0; i--) if (ids[String(v[i][0])]) lg.deleteRow(i + 2); }
  return n;
}
function lrRestoreCase_(body) {
  var id = String(body && body.id || '').trim(); if (!id) return { success: false, message: '되살릴 사건을 고르지 않았습니다.' };
  return withLock_(15000, function () {
    var bin = lrBinRows_(), o = bin.rows.filter(function (x) { return String(x.id) === id && !x.되살린때; }).pop();
    if (!o) return { success: false, message: '보관함에 없는 사건입니다.' };
    var sheet = work_getSheet_(), head = sheet.getDataRange().getValues()[0], col = work_colMap_(head);
    if (work_findCaseRow_(sheet, col, id)) return { success: false, message: '같은 번호의 사건이 이미 목록에 있습니다.' };
    var kept = bin.head.slice(LR_BIN_LEAD_.length), at = sheet.getLastRow() + 1;
    if (kept.some(function (h, i) { return String(h) !== String(head[i]); })) return { success: false, message: '사건 시트의 칸 차례가 바뀌어 되살리지 못했습니다.' };
    if (at > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 20);
    bin.sh.getRange(o._r, LR_BIN_LEAD_.length + 1, 1, kept.length).copyTo(sheet.getRange(at, 1, 1, kept.length));
    work_valuesDirty_();
    bin.sh.getRange(o._r, 2).setNumberFormat('@').setValue(lrNow_());
    SpreadsheetApp.flush();
    var back = 0, want = String(o.수금번호 || '').split(',').filter(Boolean), note = '';
    if (want.length) {
      try {
        var log = client_getSheets_().log, d = log.getDataRange().getValues(), h = d[0], iId = h.indexOf('id'), iCase = h.indexOf('사건ID'), iText = h.indexOf('내용');
        for (var r = 1; r < d.length; r++) {
          if (want.indexOf(String(d[r][iId])) === -1 || String(d[r][iCase] || '').trim()) continue; // 그 사이 다른 사건에 이은 수금은 그대로
          log.getRange(r + 1, iCase + 1).setValue(id);
          log.getRange(r + 1, iText + 1).setValue(String(d[r][iText] || '').replace(/ \[삭제된 사건: [^\]]*\]$/, ''));
          back++;
        }
      } catch (e) { note = ' 수금 기록은 다시 잇지 못했습니다(' + String(e && e.message || e).slice(0, 80) + ').'; }
    }
    bgEnqueue_('case_calendar', { caseId: id }, 'case_cal_' + id, '되살린 사건 달력');
    return { success: true, case: work_readRow_(col, work_findCaseRow_(sheet, col, id).row), 수금: back, message: '되살렸습니다.' + (back ? ' 수금 ' + back + '건도 다시 이었습니다.' : '') + note + ' 고객창구 접속과 예약 연결은 끊긴 채이니 필요하면 다시 이어 주세요.' };
  });
}

// ---------- ③ 오래 쓰기 점검 ----------
// 공휴일 표 — 내년 것까지 있어야 하고, 7월부터는 내년 줄이 월력요항(6월 발표)과 맞춰져 있어야 한다
function lrHolidayIssues_(ymd, dates, calcYears) {
  var y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)), last = dates.length ? Number(String(dates[dates.length - 1]).slice(0, 4)) : 0, out = [];
  if (last < y + 1) out.push({ 무엇: '공휴일 표', 글: '공휴일 표가 ' + last + '년에서 끝남 — 예약·신고기한이 그 뒤 설·추석을 모릅니다. 표를 늘려야 합니다', key: 'hol:' + last + ':' + y });
  (calcYears || []).forEach(function (c) {
    if (Number(c) === y || (Number(c) === y + 1 && m >= 7)) out.push({ 무엇: '공휴일 표', 글: c + '년 공휴일이 아직 계산으로 넣은 값 — 월력요항과 맞춰 봐야 합니다', key: 'holcalc:' + c + ':' + y });
  });
  return out;
}
// 시트 글 칸이 한도에 가까운지 — head·values는 시트 그대로
function lrCellIssues_(이름, values, skip) {
  var out = [], top = 0, head = values[0] || [];
  for (var r = 1; r < values.length; r++) for (var c = 0; c < values[r].length; c++) {
    var v = values[r][c]; if (typeof v !== 'string') continue;
    if (v.length > top) top = v.length;
    if (v.length >= LR_CELL_WARN_ && (skip || []).indexOf(head[c]) === -1) out.push({ 무엇: '칸 한도', 글: 이름 + ' 시트 ' + (r + 1) + '번째 줄 「' + head[c] + '」 칸이 ' + v.length.toLocaleString('ko-KR') + '자 — 5만 자를 넘으면 저장이 막힙니다', key: 'cell:' + 이름 + ':' + head[c] + ':' + String(values[r][0]) });
  }
  return { 가장긴: top, 문제: out };
}
function lrCheck_() {
  var out = { at: lrNow_(), 본것: [], 문제: [] }, today = out.at.slice(0, 10);
  var step = function (name, fn) { try { out.본것.push(name + ': ' + fn()); } catch (e) { out.문제.push({ 무엇: name, 글: name + ' 점검을 못 함 — ' + String(e && e.message || e).slice(0, 140), key: 'fail:' + name + ':' + today }); } };
  step('칸 글자 수', function () {
    var top = [], cs = client_getSheets_();
    // 세액계산결과는 다음에 저장할 때 본문이 저절로 파일로 옮겨진다(work_calcStoreText_) — 알리지 않음
    [['사건', work_getSheet_()], ['고객', cs.clients], ['수금', cs.log]].forEach(function (x) { var r = lrCellIssues_(x[0], x[1].getDataRange().getValues(), ['세액계산결과']); out.문제 = out.문제.concat(r.문제); top.push(x[0] + ' ' + r.가장긴.toLocaleString('ko-KR') + '자'); });
    return '가장 긴 칸 ' + top.join(' · ');
  });
  step('나눠 담은 긴 글', function () {
    var v = work_getSheet_().getDataRange().getValues(), col = work_colMap_(v[0]), n = 0;
    for (var i = 1; i < v.length; i++) ['작업일지', '증빙목록', '법령예규판례'].forEach(function (k) {
      var t = String(v[i][col[k]] || ''); if (t.indexOf('"' + WORK_LONG_ID_ + '"') === -1) return;
      n++; if (work_cellRead_(v[i][col.id], k, t, false).some(function (e) { return e && e.id === WORK_LONG_ID_; })) out.문제.push({ 무엇: '긴 글', 글: '사건 「' + v[i][col.사건명] + '」의 ' + k + ' 긴 글을 읽지 못함', key: 'long:' + v[i][col.id] + ':' + k });
    });
    return n + '칸';
  });
  step('시트 사본', function () {
    var b = lrProp_(LR_BACKUP_PROP_), at = b && b.마지막성공 || '';
    if (!at || (Date.now() - new Date(at.replace(' ', 'T') + ':00+09:00').getTime()) > 2 * 86400000) out.문제.push({ 무엇: '시트 사본', 글: '시트 사본이 이틀 넘게 온전히 만들어지지 않음(마지막 ' + (at || '없음') + ')', key: 'backupold:' + today });
    return '마지막 ' + (at || '없음');
  });
  step('공휴일 표', function () {
    out.문제 = out.문제.concat(lrHolidayIssues_(today, NX_HOLIDAY_DATES_, typeof NX_HOLIDAY_CALC_YEARS_ !== 'undefined' ? NX_HOLIDAY_CALC_YEARS_ : []));
    return String(NX_HOLIDAY_DATES_[NX_HOLIDAY_DATES_.length - 1]).slice(0, 4) + '년까지';
  });
  step('화면 헛돌기', function () {
    var s = (lrProp_(LR_SCREEN_PROP_) || []).filter(function (x) { return Date.now() - x.t < 7 * 86400000; });
    s.slice(-3).forEach(function (x) { out.문제.push({ 무엇: '화면 헛돌기', 글: '가만히 둔 화면이 쉬지 않고 일함(' + x.화면 + ', 1초 ' + x.번 + '번) — ' + x.자리, key: 'loop:' + x.자리 }); });
    return '이레 동안 ' + s.length + '번';
  });
  step('링크로 열리는 파일', function () { // [2027-01-02 성능정비 09] 로그인 없이 열리는 드라이브 파일이 새로 생겼나(FileSafe.js)
    var r = fsafePublic_();
    r.새것.forEach(function (x) { out.문제.push({ 무엇: '링크로 열리는 파일', 글: '주소만 알면 누구나 여는 ' + x.종류 + '가 새로 생김: 「' + x.이름 + '」 — 고객 자료면 드라이브에서 공유를 「제한됨」으로 바꿔 주세요', key: 'pub:' + x.id }); });
    return r.전체 + '개' + (r.처음 ? '(오늘을 기준으로 삼음)' : ' · 새로 생긴 것 ' + r.새것.length + '개');
  });
  out.문제.forEach(function (p) { awNoticeAdd_('오래 쓰기', p.글, '', 'lr:' + p.key); });
  out.문제 = out.문제.slice(0, 20);
  lrPropSet_(LR_STATE_PROP_, out);
  return out;
}
// 밤 한 번(뒤에서 따로 — BgQueue.js longrun_night): 사본 → 점검
function lrNight_() { try { rrnReseal_(); } catch (e) { awNoticeAdd_('보안', '주민번호 잠금 점검을 못 함: ' + String(e && e.message || e).slice(0, 160), '', 'rrn:run'); } try { lrBackupRun_(); } catch (e) { awNoticeAdd_('오래 쓰기', '시트 사본을 못 만듦: ' + String(e && e.message || e).slice(0, 160), '', 'lr:backup:' + lrNow_().slice(0, 10)); } try { lrBinPrune_(); } catch (e) { console.error('보관함의 시험 사건 치우기 실패: ' + (e && e.message || e)); } return lrCheck_(); }

// 화면이 스스로 알린 헛돌기(manage/longrun.html) — 같은 자리는 하루 한 번만 남긴다
function lrScreenReport_(body) {
  var 자리 = String(body && body.자리 || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').slice(0, 160), list = lrProp_(LR_SCREEN_PROP_) || [];
  if (!자리) return { success: false, message: '자리 없음' };
  if (!list.some(function (x) { return x.자리 === 자리 && Date.now() - x.t < 86400000; })) {
    list.push({ t: Date.now(), at: lrNow_(), 화면: String(body.화면 || '').slice(0, 40), 번: Math.min(9999, Number(body.번) || 0), 자리: 자리 });
    lrPropSet_(LR_SCREEN_PROP_, list.slice(-20));
  }
  return { success: true };
}
function lrStatus_() {
  var s = lrProp_(LR_STATE_PROP_), stale = !s || !s.at ? '아직 돈 적이 없습니다' : (Date.now() - new Date(s.at.replace(' ', 'T') + ':00+09:00').getTime()) > 2 * 86400000 ? '이틀 넘게 돌지 않았습니다(마지막 ' + s.at + ')' : '';
  return { success: true, 점검: s, 멈춤: stale, 사본: lrProp_(LR_BACKUP_PROP_), 지운사건: lrBinList_() };
}
function lrServe_(body) {
  if (body.action === 'lr_status') return lrStatus_();
  if (body.action === 'lr_restore_case') return lrRestoreCase_(body);
  if (body.action === 'lr_screen_report') return lrScreenReport_(body);
  if (body.action === 'lr_run_now') { bgEnqueue_('longrun_night', {}, 'longrun_night', '오래 쓰기 점검·시트 사본'); return { success: true, message: '뒤에서 시작했습니다 — 몇 분 뒤 다시 열면 결과가 보입니다.' }; }
  return { success: false, message: '모르는 일입니다.' };
}
