// [2026-12-03] 기장 거래처 대장·법인 장부 — 계획서 총괄관리자/_기록/기장조정_위하고_계획서_20261203.html(다섯째 판) 6절 A 가·5-4절 다·㉡㉢㉱㉲㉷㉸
//  세무사님 원문: 「사업자에 대한 기장과 조정 등에 대한 서비스는 빠져 있는데, 이 부분도 시스템에 반영하자. 현재 위하고를 이용하고 있다.」
//   / 「세액계산이나 서식 등 모든 요소에 반영추가해야 한다」 / 「원천세 4대보험도」 / 「영리 비영리 등 모든 법인의 설립 및 운영관련 모든 서비스가 포함되어야 한다」 → 「권장대로, 커푸배」
//  기장 일은 사건(건별)이 아니라 거래처 대장 + (다음 묶음) 신고 달력·진행판으로 둔다(㉢). 갈래: 기장·신고만·조정만·비영리(㉱㉲).
//  법인은 거래처 한 줄 + 「주주·임원」·「변동 이력」 탭(㉸) — 의사록·주식 변동 서식과 잇는 것은 다음 묶음.
//  장부(구글 시트)는 세무사님이 쓰시는 드라이브 「정기-기장대행」 폴더에 둔다(㉡). 아이디는 스크립트 속성 BK_SHEET_ID.
//  칸 이름은 드라이브 정기-기장대행/절차.txt 「기장을 위한 기본사항」 그대로(새로 지어내지 않음).

var BK_SHEET_TITLE_ = '기장 거래처 대장';
var BK_FOLDER_NAME_ = '정기-기장대행';
// [칸 이름, 열쇠] — 시트 머리줄 = 칸 이름(세무사님이 시트에서 바로 읽고 고치실 수 있게)
var BK_COLS_ = [
  ['번호', 'id'], ['고객ID', 'clientId'], ['상호', 'name'], ['대표자', 'ceo'], ['사업자등록번호', 'bno'],
  ['갈래', 'kind'], ['사업자 종류', 'entity'], ['법인 종류', 'corpType'], ['업태', 'bizType'], ['종목', 'bizItem'], ['업종코드', 'industryCode'],
  ['과세유형', 'vatType'], ['개업(설립)일', 'openDate'], ['결산월', 'fiscalEnd'], ['사업장 주소', 'addr'],
  ['부가세 신고유형', 'vatFiling'], ['원천세 신고 주기', 'whtCycle'], ['직원 수', 'staff'], ['4대보험 사업장번호', 'insNo'],
  ['종소세 신고유형', 'incomeFiling'], ['세무조정 대상', 'adjust'], ['외부감사 대상', 'audit'], ['중소기업', 'sme'], ['공익법인', 'publicInterest'],
  ['자본금', 'capital'], ['사업용 통장', 'bizAccount'], ['사업용 카드', 'bizCard'], ['매출·매입 방식', 'salesWay'], ['오픈마켓·배달앱·PG', 'platforms'],
  ['고정자산·감가상각', 'fixedAssets'], ['재고 관리', 'inventory'], ['차입금', 'loans'],
  ['급여 지급 방식·주기', 'payroll'], ['퇴직금 적립', 'severance'], ['자료 제출 방식·주기', 'docCycle'], ['회계프로그램 사용', 'acctProgram'],
  ['홈택스 수임동의일', 'hometaxConsent'], ['위하고 회사코드', 'wehagoCode'], ['기장료(월)', 'feeMonthly'], ['조정료', 'feeAdjust'], ['CMS 자동이체', 'cms'],
  ['수임일', 'startDate'], ['해임일', 'endDate'], ['상태', 'status'], ['사업자 상태 확인', 'ntsStatus'], ['메모', 'memo'], ['고친 날', 'updated'], ['고친 이', 'updatedBy'], ['거래처 폴더', 'folderId'], ['안내 저절로 보내기', 'autoGuide'], ['위하고 미처리', 'wehagoPending'] // [2026-12-03 진행판] 맨 끝에 더함 — 이미 만든 시트의 칸 차례가 안 어긋나게
];
var BK_KEYS_ = BK_COLS_.map(function (c) { return c[1]; });
var BK_HEAD_ = BK_COLS_.map(function (c) { return c[0]; });
// 고를 수 있는 값(시트 드롭다운·화면 같은 목록) — 계획서 5-2절·5-4절 가
var BK_CHOICES_ = {
  kind: ['기장', '신고만', '조정만', '비영리'],
  entity: ['개인사업자', '영리법인', '비영리법인', '법인으로 보는 단체', '고유번호 단체'],
  corpType: ['', '주식회사', '유한회사', '유한책임회사', '합명회사', '합자회사', '농업회사법인', '영어조합법인', '협동조합', '사회적협동조합', '사단법인', '재단법인', '사회복지법인', '학교법인', '의료법인', '종교법인', '그 밖의 법인'],
  vatType: ['', '일반과세자', '간이과세자', '면세사업자', '겸영(과세·면세)', '해당 없음'],
  vatFiling: ['', '예정신고', '예정고지', '해당 없음'],
  whtCycle: ['', '매월', '반기', '해당 없음'],
  incomeFiling: ['', '복식부기·외부조정', '복식부기·자기조정', '복식부기·성실신고확인', '간편장부', '추계(기준경비율)', '추계(단순경비율)', '법인세', '해당 없음'],
  adjust: ['', '대상', '대상 아님'], audit: ['', '대상', '대상 아님'], sme: ['', '중소기업', '중견기업', '일반'], publicInterest: ['', '공익법인', '아님'],
  cms: ['', '사용', '안 씀'], status: ['진행', '해임', '보류']
};
var BK_PEOPLE_HEAD_ = ['거래처번호', '구분', '이름', '지분·주식수', '직위', '시작일', '끝(임기만료)일', '관계', '메모'];
var BK_PEOPLE_KEYS_ = ['bid', 'role', 'name', 'share', 'title', 'from', 'to', 'relation', 'memo'];
var BK_HIST_HEAD_ = ['거래처번호', '날짜', '종류', '내용', '적은 이'];
var BK_HIST_KEYS_ = ['bid', 'date', 'type', 'text', 'by'];
var BK_HIST_TYPES_ = ['설립', '증자', '감자', '주식 양도', '임원 변경', '본점 이전', '목적 변경', '정관 변경', '합병·분할', '법인전환', '휴업', '폐업', '해산·청산', '선임(수임)', '해임', '그 밖'];

function bk_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function bk_str_(v, n) { return String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim().slice(0, n || 300); }
function bk_safe_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; } // 시트가 수식으로 읽지 않게
function bk_bno_(v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5) : String(v || '').trim(); }

// ---- 장부 열기·만들기 ----
function bk_folder_() {
  try { var it = DriveApp.getRootFolder().getFoldersByName(BK_FOLDER_NAME_); if (it.hasNext()) return it.next(); } catch (e) {}
  try { return getChiefManagerFolder_(); } catch (e) { return null; }
}
function bk_tab_(ss, name, head, widths) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
    sh.setFrozenRows(1);
    (widths || []).forEach(function (w, i) { if (w) try { sh.setColumnWidth(i + 1, w); } catch (e) {} });
  }
  return sh;
}
function bk_book_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('BK_SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(BK_SHEET_TITLE_);
    var f = bk_folder_(); if (f) try { DriveApp.getFileById(ss.getId()).moveTo(f); } catch (e) {}
    p.setProperty('BK_SHEET_ID', ss.getId());
  }
  var sh = ss.getSheetByName('거래처');
  if (!sh) {
    sh = ss.getSheets()[0]; sh.setName('거래처');
    sh.getRange(1, 1, 1, BK_HEAD_.length).setValues([BK_HEAD_]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
    sh.setFrozenRows(1); sh.setFrozenColumns(3);
    try {
      Object.keys(BK_CHOICES_).forEach(function (k) {
        var col = BK_KEYS_.indexOf(k) + 1; if (col < 1) return;
        var vals = BK_CHOICES_[k].filter(function (x) { return x; });
        sh.getRange(2, col, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(true).build());
      });
    } catch (e) {}
  }
  try { if (sh.getLastColumn() < BK_HEAD_.length) sh.getRange(1, 1, 1, BK_HEAD_.length).setValues([BK_HEAD_]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe'); } catch (e) {} // 칸을 더한 뒤 예전 시트의 머리줄 맞추기
  var ppl = bk_tab_(ss, '주주·임원', BK_PEOPLE_HEAD_, [80, 60, 100, 100, 90, 90, 100, 90, 200]);
  var hist = bk_tab_(ss, '변동 이력', BK_HIST_HEAD_, [80, 90, 90, 420, 70]);
  return { ss: ss, sh: sh, ppl: ppl, hist: hist, url: ss.getUrl() };
}
function bk_readTab_(sh, keys) {
  var n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, keys.length).getDisplayValues().map(function (r, i) {
    var o = { _row: i + 2 }; keys.forEach(function (k, j) { o[k] = String(r[j] == null ? '' : r[j]).trim(); }); return o;
  });
}
function bk_rows_(book) { return bk_readTab_(book.sh, BK_KEYS_).filter(function (o) { return o.id; }); }
function bk_nextId_(rows) { var m = 0; rows.forEach(function (o) { var x = /^B-(\d+)$/.exec(o.id); if (x) m = Math.max(m, +x[1]); }); return 'B-' + ('000' + (m + 1)).slice(-4); }

// ---- 목록 ----
function bk_list_(body) {
  var book = bk_book_(), rows = bk_rows_(book);
  var cnt = {}; rows.forEach(function (o) { var k = (o.status || '진행') === '진행' ? (o.kind || '기장') : (o.status || ''); cnt[k] = (cnt[k] || 0) + 1; });
  return { ok: true, url: book.url, choices: BK_CHOICES_, histTypes: BK_HIST_TYPES_, counts: cnt,
    rows: rows.map(function (o) { return { id: o.id, clientId: o.clientId || '', name: o.name, ceo: o.ceo, bno: o.bno, kind: o.kind, entity: o.entity, corpType: o.corpType, vatType: o.vatType, fiscalEnd: o.fiscalEnd, status: o.status || '진행', ntsStatus: o.ntsStatus, updated: o.updated, wehagoPending: o.wehagoPending || '' }; }) };
}
// ---- 한 곳 ----
function bk_get_(body) {
  var id = bk_str_(body && body.id, 20), book = bk_book_(), rows = bk_rows_(book);
  var o = rows.filter(function (x) { return x.id === id; })[0];
  if (!o) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
  delete o._row;
  var people = bk_readTab_(book.ppl, BK_PEOPLE_KEYS_).filter(function (x) { return x.bid === id; }).map(function (x) { delete x._row; return x; });
  var hist = bk_readTab_(book.hist, BK_HIST_KEYS_).filter(function (x) { return x.bid === id; }).map(function (x) { delete x._row; return x; })
    .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  var ready = []; try { ready = typeof bkwh_readyList_ === 'function' ? bkwh_readyList_(o) : []; } catch (e) {} // [2026-12-04 위하고 심층] 위하고 준비(BookkeepWehago.js)
  return { ok: true, row: o, people: people, history: hist, url: book.url, wehagoReady: ready };
}
// ---- 저장(새로·고침) — 상호 필수, 사업자번호가 같은 다른 줄이 있으면 막음 ----
function bk_save_(body) {
  var inRow = (body && body.row) || {};
  var name = bk_str_(inRow.name, 100);
  if (!name) return { ok: false, error: '상호(단체 이름)를 적어 주세요' };
  return withLock_(15000, function () {
    var book = bk_book_(), rows = bk_rows_(book), id = bk_str_(inRow.id, 20), today = bk_today_();
    var cur = id ? rows.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !cur) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
    var bno = inRow.bno === undefined ? (cur ? cur.bno : '') : bk_bno_(inRow.bno); // 안 보낸 칸은 그대로(지우지 않음)
    if (bno) {
      var dup = rows.filter(function (x) { return x.bno && x.bno === bno && (!cur || x.id !== cur.id); })[0];
      if (dup) return { ok: false, error: '사업자등록번호 ' + bno + '는 이미 「' + dup.name + '」(' + dup.id + ')에 있습니다' };
    }
    var prevStatus = cur ? (cur.status || '진행') : ''; // cur와 o는 같은 물건이라 고치기 전 상태를 먼저 적어 둠
    var o = cur || { id: bk_nextId_(rows) };
    BK_KEYS_.forEach(function (k) {
      if (k === 'id' || k === 'updated' || k === 'updatedBy' || k === 'ntsStatus' || k === 'folderId') return;
      if (inRow[k] === undefined) return;
      var v = bk_str_(inRow[k], k === 'memo' ? 2000 : 300);
      if (BK_CHOICES_[k] && v && BK_CHOICES_[k].indexOf(v) === -1) v = bk_str_(v, 60); // 목록 밖 값도 받되 짧게(시트에서 바로 고치신 값 존중)
      o[k] = v;
    });
    o.bno = bno; o.kind = o.kind || '기장'; o.status = o.status || '진행';
    if (!o.startDate) o.startDate = today;
    o.updated = today; o.updatedBy = String(body.by || '세무사님');
    var vals = [BK_KEYS_.map(function (k) { return bk_safe_(o[k] == null ? '' : o[k]); })];
    var at = cur ? cur._row : book.sh.getLastRow() + 1;
    book.sh.getRange(at, 1, 1, BK_KEYS_.length).setNumberFormat('@').setValues(vals);
    if (!cur) bk_histAppend_(book, o.id, today, '선임(수임)', '대장에 올림 — 갈래 ' + o.kind, o.updatedBy);
    if (cur && prevStatus !== '해임' && o.status === '해임') bk_histAppend_(book, o.id, o.endDate || today, '해임', '대장 상태를 해임으로', o.updatedBy);
    delete o._row;
    return { ok: true, row: o, created: !cur };
  });
}
// ---- 주주·임원 — 그 거래처 줄을 통째로 바꿈 ----
function bk_people_save_(body) {
  var id = bk_str_(body && body.id, 20), list = (body && body.people) || [];
  if (!Array.isArray(list)) return { ok: false, error: '주주·임원 목록 모양이 아닙니다' };
  return withLock_(15000, function () {
    var book = bk_book_();
    if (!bk_rows_(book).some(function (x) { return x.id === id; })) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
    var all = bk_readTab_(book.ppl, BK_PEOPLE_KEYS_);
    var keep = all.filter(function (x) { return x.bid && x.bid !== id; });
    var mine = list.map(function (p) { var o = { bid: id }; BK_PEOPLE_KEYS_.forEach(function (k) { if (k !== 'bid') o[k] = bk_str_(p[k], k === 'memo' ? 300 : 80); }); return o; })
      .filter(function (o) { return o.name; });
    var rows = keep.concat(mine).map(function (o) { return BK_PEOPLE_KEYS_.map(function (k) { return bk_safe_(o[k] || ''); }); });
    var old = book.ppl.getLastRow();
    if (rows.length) book.ppl.getRange(2, 1, rows.length, BK_PEOPLE_KEYS_.length).setNumberFormat('@').setValues(rows);
    if (old - 1 > rows.length) book.ppl.getRange(rows.length + 2, 1, old - 1 - rows.length, BK_PEOPLE_KEYS_.length).clearContent();
    return { ok: true, people: mine };
  });
}
// ---- 변동 이력 한 줄 ----
function bk_histAppend_(book, id, date, type, text, by) {
  book.hist.appendRow([id, bk_str_(date, 10), bk_str_(type, 20), bk_safe_(bk_str_(text, 500)), bk_str_(by, 20)]);
}
function bk_history_add_(body) {
  var id = bk_str_(body && body.id, 20), type = bk_str_(body && body.type, 20), text = bk_str_(body && body.text, 500), date = bk_str_(body && body.date, 10) || bk_today_();
  if (!text) return { ok: false, error: '내용을 적어 주세요' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: '날짜는 2026-12-03 모양으로' };
  return withLock_(15000, function () {
    var book = bk_book_();
    if (!bk_rows_(book).some(function (x) { return x.id === id; })) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
    bk_histAppend_(book, id, date, BK_HIST_TYPES_.indexOf(type) === -1 ? '그 밖' : type, text, String(body.by || '세무사님'));
    return { ok: true };
  });
}
// ---- 사업자 상태(국세청 공공데이터) — 계속·휴업·폐업을 칸에 적음(0원) ----
function bk_check_status_(body) {
  var id = bk_str_(body && body.id, 20);
  var book = bk_book_(), rows = bk_rows_(book), o = rows.filter(function (x) { return x.id === id; })[0];
  if (!o) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
  var d = String(o.bno || '').replace(/\D/g, '');
  if (d.length !== 10) return { ok: false, error: '사업자등록번호 10자리가 없습니다(고유번호 단체는 고유번호를 적으면 같은 조회가 됩니다)' };
  var r = toolLookupBusinessStatus([d]);
  if (r && r.error) return { ok: false, error: r.error };
  var it = r && r.data && r.data[0] ? r.data[0] : null;
  var txt = it ? ((it.b_stt || it.tax_type || '확인 못 함') + (it.tax_type && it.b_stt ? ' · ' + it.tax_type : '') + (it.end_dt ? ' · 폐업일 ' + it.end_dt : '') + ' (' + bk_today_() + ')') : '응답 없음 (' + bk_today_() + ')';
  withLockStrict_(15000, function () { book.sh.getRange(o._row, BK_KEYS_.indexOf('ntsStatus') + 1).setNumberFormat('@').setValue(bk_str_(txt, 200)); return true; });
  return { ok: true, status: txt };
}

// ============================================================
// [2026-12-04 가] 계획서 6절 A 가 남은 둘 — 「사업자번호 상태(휴·폐업)는 밤마다 다시 봄」·「사업자등록증·등기부를 이음챗으로 받으면 GAS가 읽어 칸을 미리 채움(잠정 표시) → 세무사님 확인」
// ============================================================
function bk_ntsText_(it, today) { return it ? ((it.b_stt || it.tax_type || '확인 못 함') + (it.tax_type && it.b_stt ? ' · ' + it.tax_type : '') + (it.end_dt ? ' · 폐업일 ' + it.end_dt : '') + ' (' + today + ')') : '응답 없음 (' + today + ')'; }
function bk_ntsCore_(s) { return String(s || '').replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '').trim(); } // 날짜 뺀 상태 글자 — 바뀜 견주기
// 밤 2시 묶음(runNightlyChiefManager)이 부름 — 진행·보류 거래처 전부를 한 번에(국세청 공공데이터 한 번에 100개까지, 0원).
//  상태가 바뀌었거나(계속→휴업·폐업, 과세유형 바뀜) 대장 과세유형과 국세청 과세유형이 어긋나면 대시보드 「답하실 것」 한 줄(같은 바뀜은 한 번만)
function bk_nightStatus_() {
  if (!PropertiesService.getScriptProperties().getProperty('BK_SHEET_ID')) return { ok: true, none: true };
  var book = bk_book_(), today = bk_today_();
  var rows = bk_rows_(book).filter(function (o) { return (o.status || '진행') !== '해임' && String(o.bno || '').replace(/\D/g, '').length === 10; });
  if (!rows.length) return { ok: true, n: 0 };
  var got = {}, err = '';
  for (var i = 0; i < rows.length; i += 100) {
    var part = rows.slice(i, i + 100).map(function (o) { return String(o.bno).replace(/\D/g, ''); });
    var r = toolLookupBusinessStatus(part);
    if (r && r.error) { err = String(r.error).slice(0, 120); break; }
    ((r && r.data) || []).forEach(function (it) { if (it && it.b_no) got[String(it.b_no).replace(/\D/g, '')] = it; });
  }
  if (err && !Object.keys(got).length) return { ok: false, error: err };
  var col = BK_KEYS_.indexOf('ntsStatus') + 1, notes = [];
  withLockStrict_(20000, function () {
    rows.forEach(function (o) {
      var it = got[String(o.bno).replace(/\D/g, '')]; if (!it) return;
      var txt = bk_str_(bk_ntsText_(it, today), 200), before = bk_ntsCore_(o.ntsStatus), now = bk_ntsCore_(txt);
      book.sh.getRange(o._row, col).setNumberFormat('@').setValue(txt);
      if (before && before !== now) notes.push([o.name + '(' + o.id + ') 사업자 상태가 바뀜 — 「' + before + '」 → 「' + now + '」 — 대장 상태·신고 일정을 보십시오', 'bkst|' + o.id + '|' + now]);
      else if (!before && /휴업|폐업/.test(it.b_stt || '')) notes.push([o.name + '(' + o.id + ') 국세청 사업자 상태 「' + now + '」 — 대장은 「' + (o.status || '진행') + '」', 'bkst|' + o.id + '|' + now]);
      var tt = String(it.tax_type || ''), vt = String(o.vatType || '');
      if (vt && tt && ((/간이/.test(tt) && /일반/.test(vt)) || (/일반/.test(tt) && /간이/.test(vt)) || (/면세/.test(tt) && /^(일반|간이)/.test(vt))))
        notes.push([o.name + '(' + o.id + ') 과세유형이 다름 — 대장 「' + vt + '」 · 국세청 「' + tt + '」(부가가치세법 §62·§63 유형 바뀜일 수 있음)', 'bkvt|' + o.id + '|' + tt]);
    });
    return true;
  });
  notes.forEach(function (n) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 사업자 상태', n[0], '', n[1]); } catch (e) {} });
  return { ok: true, n: rows.length, read: Object.keys(got).length, notes: notes.length, error: err };
}

// ---- 이음챗으로 받은 사업자등록증·법인 등기부 → 대장 빈칸 미리 채움(잠정) ----
//  올릴 때(EumChat.js eumUpload_)는 줄에 넣기만, 읽기는 1분 틱(구글 글자인식 tc_docText_ — 바깥 AI 아님, 0원). 대장에 그 고객(고객ID) 줄이 있을 때만.
//  채우는 것은 빈칸만(세무사님이 적으신 값은 그대로) — 메모에 「잠정 … 확인해 주세요」, 대시보드 「답하실 것」 한 줄.
//  사업자등록번호가 대장 값과 다르면 아무 칸도 채우지 않고 알림만.
//  읽는 법은 사업자등록증 법정 서식(부가가치세법 시행규칙 별지 제7호서식(1)(2))의 칸 이름과 등기사항전부증명서(법인) 칸 이름으로 맞춤 —
//  실물 글자 견본은 아직 못 봄(드라이브의 사업자등록증은 사진뿐) [확인 필요: 실물 글자로 다시 맞춤]
var BK_REGQ_PROP_ = 'BK_REGQ';
function bk_regQueue_(clientId, fileId, name) {
  clientId = String(clientId || ''); if (!clientId || !fileId) return false;
  if (!/\.(pdf|jpe?g|png|heic|webp|gif|bmp|tiff?)$/i.test(String(name || ''))) return false;
  var c = CacheService.getScriptCache(), ck = 'bk_regq_' + clientId, hit = c.get(ck);
  if (hit === '-') return false;
  if (!hit) {
    var P = PropertiesService.getScriptProperties(); if (!P.getProperty('BK_SHEET_ID')) { c.put(ck, '-', 600); return false; }
    var has = false; try { has = bk_rows_(bk_book_()).some(function (o) { return o.clientId === clientId; }); } catch (e) { has = false; }
    c.put(ck, has ? '1' : '-', 600); if (!has) return false;
  }
  try {
    withLockStrict_(10000, function () {
      var P = PropertiesService.getScriptProperties(), q = []; try { q = JSON.parse(P.getProperty(BK_REGQ_PROP_) || '[]'); } catch (e) { q = []; }
      if (!q.some(function (x) { return x.f === fileId; })) q.push({ c: clientId, f: String(fileId), n: String(name || '').slice(0, 80), t: Date.now() });
      P.setProperty(BK_REGQ_PROP_, JSON.stringify(q.slice(-30))); return true;
    });
  } catch (e) { return false; }
  return true;
}
function bk_regLab_(s) { return s.split('').join('\\s*'); }
// 글자 → 칸. 칸 이름(띄어쓰기 섞여도) 사이의 글자를 그 칸 값으로
function bk_regParse_(text) {
  var flat = String(text || '').replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/\n+/g, ' '), nos = flat.replace(/\s+/g, '');
  var out = { kind: '', fields: {} };
  if (/사업자등록증/.test(nos) && !/사업자등록증명|사업자등록신청서|발급신청서/.test(nos)) out.kind = '사업자등록증';
  else if (/등기사항(전부|일부)증명서/.test(nos) && /법인/.test(nos) && /(상호|본점)/.test(nos)) out.kind = '법인등기부';
  else return out;
  var LABS = out.kind === '사업자등록증'
    ? ['법인등록번호', '등록번호', '법인명(단체명)', '법인명', '단체명', '상호', '성명', '대표자', '개업연월일', '생년월일', '사업장소재지', '본점소재지', '사업의종류', '업태', '종목', '발급사유', '교부사유', '공동사업자', '사업자단위과세적용사업자여부', '전자세금계산서전용전자우편주소', '세무서장']
    : ['등기번호', '등록번호', '상호', '본점', '공고방법', '1주의금액', '발행할주식의총수', '발행주식의총수와그종류및각각의수', '자본금의액', '목적', '임원에관한사항', '회사성립연월일', '등기기록의개설사유및연월일', '지점'];
  var re = new RegExp('(' + LABS.map(function (l) { return bk_regLab_(l).replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }).join('|') + ')', 'g');
  var hits = [], m; while ((m = re.exec(flat))) hits.push({ lab: m[1].replace(/\s+/g, ''), at: m.index, end: m.index + m[0].length });
  var val = {}; hits.forEach(function (h, i) { var v = flat.slice(h.end, i + 1 < hits.length ? hits[i + 1].at : h.end + 200).replace(/^\s*[:：]\s*/, '').trim(); if (!(h.lab in val) && v) val[h.lab] = v.slice(0, 200); });
  var F = out.fields, dt = function (s) { var d = /(\d{4})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})/.exec(String(s || '')); return d ? d[1] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[3]).slice(-2) : ''; };
  if (out.kind === '사업자등록증') {
    var bn = /(\d{3})\s*-\s*(\d{2})\s*-\s*(\d{5})/.exec(val['등록번호'] || '') || /등록번호\s*[:：]?\s*(\d{3})\s*-\s*(\d{2})\s*-\s*(\d{5})/.exec(flat);
    if (bn) F.bno = bn[1] + '-' + bn[2] + '-' + bn[3];
    var tp = /사업자등록증\(?(일반과세자|간이과세자|면세사업자|법인사업자|법인으로보는단체|국가기관등)\)?/.exec(nos); if (tp) F._type = tp[1];
    F.name = val['법인명(단체명)'] || val['법인명'] || val['단체명'] || val['상호'] || '';
    F.ceo = val['대표자'] || val['성명'] || '';
    F.openDate = dt(val['개업연월일']);
    F.addr = val['사업장소재지'] || '';
    F.bizType = val['업태'] || ''; F.bizItem = val['종목'] || '';
    if (F._type === '일반과세자' || F._type === '간이과세자' || F._type === '면세사업자') { F.vatType = F._type; if (!val['법인등록번호']) F.entity = '개인사업자'; }
    if (val['법인등록번호'] || F._type === '법인사업자') F._corp = (/(\d{6})\s*-\s*(\d{7})/.exec(val['법인등록번호'] || '') || [''])[0].replace(/\s/g, '');
  } else {
    F.name = (val['상호'] || '').replace(/\d{4}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}.*$/, '').trim();
    var ct = /^(주식회사|유한회사|유한책임회사|합명회사|합자회사|농업회사법인|영농조합법인|영어조합법인|사단법인|재단법인|사회복지법인|학교법인|의료법인)/.exec(F.name.replace(/\s+/g, '')) || /(주식회사|유한회사|유한책임회사|합명회사|합자회사)$/.exec(F.name.replace(/\s+/g, ''));
    if (ct) { F.corpType = ct[1] === '영농조합법인' ? '그 밖의 법인' : ct[1]; F.entity = /^(사단법인|재단법인|사회복지법인|학교법인|의료법인)$/.test(ct[1]) ? '비영리법인' : '영리법인'; }
    F.openDate = dt(val['회사성립연월일']);
    var cap = /금\s*([\d,]+)\s*원/.exec(val['자본금의액'] || ''); if (cap) F.capital = cap[1].replace(/,/g, '');
    F._corp = (/(\d{6})\s*-\s*(\d{7})/.exec(val['등록번호'] || '') || [''])[0].replace(/\s/g, '');
    F._hq = (val['본점'] || '').replace(/\d{4}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}.*$/, '').trim();
  }
  Object.keys(F).forEach(function (k) { F[k] = bk_str_(String(F[k] || '').replace(/\s+/g, ' ').trim(), 150); if (!F[k]) delete F[k]; });
  return out;
}
var BK_REG_FILL_ = { name: '상호', ceo: '대표자', bno: '사업자등록번호', openDate: '개업(설립)일', addr: '사업장 주소', bizType: '업태', bizItem: '종목', vatType: '과세유형', entity: '사업자 종류', corpType: '법인 종류', capital: '자본금' };
// 한 장 → 그 고객 대장 줄의 빈칸. 돌려줌: { filled:[칸 이름], note } 또는 null(해당 서류 아님)
function bk_regApply_(book, clientId, p, fileName) {
  if (!p || !p.kind) return null;
  var F = p.fields, today = bk_today_(), res = { filled: [], note: '' };
  withLockStrict_(15000, function () {
    var rows = bk_rows_(book), o = rows.filter(function (x) { return x.clientId === clientId && (x.status || '진행') !== '해임'; })[0];
    if (!o) { res.note = ''; return true; }
    res.row = o.id; res.name = o.name;
    var nb = F.bno ? bk_bno_(F.bno) : '';
    if (nb && o.bno && bk_bno_(o.bno) !== nb) { res.note = o.name + '(' + o.id + ') 이음챗으로 받은 ' + p.kind + '의 사업자등록번호 ' + nb + '가 대장 ' + o.bno + '와 다름 — 칸을 채우지 않았습니다(' + fileName + ')'; return true; }
    if (nb && !o.bno && rows.some(function (x) { return x.bno && bk_bno_(x.bno) === nb && x.id !== o.id; })) { res.note = o.name + '(' + o.id + ') ' + p.kind + '의 사업자등록번호 ' + nb + '가 대장의 다른 거래처에 있음 — 칸을 채우지 않았습니다'; return true; }
    Object.keys(BK_REG_FILL_).forEach(function (k) {
      if (!F[k] || o[k]) return; // 빈칸만
      if (BK_CHOICES_[k] && BK_CHOICES_[k].indexOf(F[k]) === -1) return;
      o[k] = k === 'bno' ? nb : F[k]; res.filled.push(BK_REG_FILL_[k]);
    });
    var extra = [];
    if (F._corp) extra.push('법인등록번호 ' + F._corp);
    if (F._hq) extra.push('본점 ' + F._hq.slice(0, 60));
    if (!res.filled.length && !extra.length) return true;
    o.memo = bk_str_((o.memo ? o.memo + ' / ' : '') + '[잠정 ' + today + ' 이음챗 ' + p.kind + '에서 채움: ' + (res.filled.join('·') || '없음') + (extra.length ? ' · 읽은 것 ' + extra.join(', ') : '') + ' — 확인해 주세요]', 2000);
    o.updated = today; o.updatedBy = 'GAS(이음챗 ' + p.kind + ')';
    var at = o._row; delete o._row;
    book.sh.getRange(at, 1, 1, BK_KEYS_.length).setNumberFormat('@').setValues([BK_KEYS_.map(function (k) { return bk_safe_(o[k] == null ? '' : o[k]); })]);
    if (res.filled.length) res.note = o.name + '(' + o.id + ') 대장 빈칸을 이음챗 ' + p.kind + '에서 미리 채움(잠정): ' + res.filled.join('·') + ' — 「기장대행 › 거래처」에서 확인해 주세요';
    return true;
  });
  return res;
}
// 1분 틱(Code.js)이 부름 — 줄에 든 것만, 한 번에 3장까지(글자인식이 느려서)
function bk_regTick_(started, DEADLINE) {
  var P = PropertiesService.getScriptProperties(), q = []; try { q = JSON.parse(P.getProperty(BK_REGQ_PROP_) || '[]'); } catch (e) { q = []; }
  if (!q.length) return '';
  var book = bk_book_(), done = [], n = 0, filled = 0;
  for (var i = 0; i < q.length && n < 3; i++) {
    if (Date.now() - started > (DEADLINE || 240000) - 40000) break;
    var it = q[i], txt = '';
    if (Date.now() - it.t > 3 * 86400000) { done.push(it.f); continue; } // 사흘 넘게 못 읽은 것은 버림
    try { var f = DriveApp.getFileById(it.f); txt = tc_docText_({ id: it.f, name: f.getName(), mimeType: f.getMimeType(), modified: f.getLastUpdated().getTime() }) || ''; } catch (e) { done.push(it.f); continue; }
    n++; done.push(it.f);
    var p = bk_regParse_(txt); if (!p.kind) continue;
    var r; try { r = bk_regApply_(book, it.c, p, it.n); } catch (e) { done.pop(); console.error('기장 대장 서류 적기 실패(다음 차례에 다시): ' + e.message); continue; }
    if (r && r.note) { filled += r.filled.length; try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 대장', r.note, '', 'bkreg|' + it.f); } catch (e) {} }
  }
  if (done.length) { try { withLockStrict_(10000, function () { var cur = []; try { cur = JSON.parse(P.getProperty(BK_REGQ_PROP_) || '[]'); } catch (e) { cur = []; } P.setProperty(BK_REGQ_PROP_, JSON.stringify(cur.filter(function (x) { return done.indexOf(x.f) === -1; }))); return true; }); } catch (e) {} }
  return n ? '기장 대장 서류 읽기 ' + n + '장' + (filled ? '·채운 칸 ' + filled : '') : '';
}
