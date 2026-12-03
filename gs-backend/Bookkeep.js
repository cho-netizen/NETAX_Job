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
  ['수임일', 'startDate'], ['해임일', 'endDate'], ['상태', 'status'], ['사업자 상태 확인', 'ntsStatus'], ['메모', 'memo'], ['고친 날', 'updated'], ['고친 이', 'updatedBy'], ['거래처 폴더', 'folderId'] // [2026-12-03 진행판] 맨 끝에 더함 — 이미 만든 시트의 칸 차례가 안 어긋나게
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
    rows: rows.map(function (o) { return { id: o.id, name: o.name, ceo: o.ceo, bno: o.bno, kind: o.kind, entity: o.entity, corpType: o.corpType, vatType: o.vatType, fiscalEnd: o.fiscalEnd, status: o.status || '진행', ntsStatus: o.ntsStatus, updated: o.updated }; }) };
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
  return { ok: true, row: o, people: people, history: hist, url: book.url };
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
  withLock_(15000, function () { book.sh.getRange(o._row, BK_KEYS_.indexOf('ntsStatus') + 1).setNumberFormat('@').setValue(bk_str_(txt, 200)); return true; });
  return { ok: true, status: txt };
}
