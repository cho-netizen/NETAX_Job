// 자동 생성 — 고치지 말 것. 원본: gs-fin/*.js (tools/build-app.js, 목록 tools/fin-engine-files.js)
(function () {
// 자동 생성 파일 — 직접 고치지 말 것. 원본: gs-backend/*.js, 생성: tools/build-light.js
// 조회 시작점: bankParseRows_, bankReadFile_, bankFindHeader_, bankCell_, bankHdrKey_, bankDecodeBlob_, bankHtmlRows_, BANK_COL_, tc_docText_, docBankStmtParse_, docPassbookParse_, tcZipName_, tcInflateRaw_, tcTmpMeta_, work_getSheet_, work_colMap_, work_values_, work_findCaseRow_, work_readRow_, getBusinessManagerFolder_, jsonResponse, WORK_SHEET_ID, nameWordIs_
// 포함한 최상위 선언 129개 (시트 쓰기가 들어 있는 것: getOrCreateSubfolder_, work_getSheet_, work_longSheet_, ocrFileText_, tcOcrStoreFolder_, tcOcrBlob_, tcBlobText_, tcPptxText_, tc_docText_, bankReadFile_)

// ---- 날짜 ----
function bkcal_pad_(n) { return (n < 10 ? '0' : '') + n; }

function bkcal_holidays_() {
  if (!bkcal_holidays_.set) { bkcal_holidays_.set = {}; (typeof NX_HOLIDAY_DATES_ !== 'undefined' ? NX_HOLIDAY_DATES_ : []).forEach(function (d) { bkcal_holidays_.set[d] = 1; }); }
  return bkcal_holidays_.set;
}

// 토·일·공휴일·대체공휴일·노동절이면 다음 날로(국세기본법 §5① · 지방세기본법 §24①). 공휴일 목록은 조견표 1부-02에서 뽑은 것 — 2027년까지
// [2027-01-02] 표가 끝난 해 뒤에도 양력 고정 공휴일은 안다(설·추석·대체공휴일은 표에만 — 표가 끝나기 전에 밤 점검이 알린다)
function bkcal_fixedBeyond_(s) {
  var D = typeof NX_HOLIDAY_DATES_ !== 'undefined' ? NX_HOLIDAY_DATES_ : [], last = D.length ? String(D[D.length - 1]).slice(0, 4) : '0000';
  return s.slice(0, 4) > last && ['01-01', '03-01', '05-01', '05-05', '06-06', '07-17', '08-15', '10-03', '10-09', '12-25'].indexOf(s.slice(5)) !== -1;
}

function bkcal_roll_(ymd) {
  var h = bkcal_holidays_(), p = ymd.split('-'), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])), moved = 0;
  for (var i = 0; i < 15; i++) {
    var s = t.getUTCFullYear() + '-' + bkcal_pad_(t.getUTCMonth() + 1) + '-' + bkcal_pad_(t.getUTCDate()), w = t.getUTCDay();
    if (w !== 0 && w !== 6 && !h[s] && !bkcal_fixedBeyond_(s)) return { ymd: s, moved: moved };
    t = new Date(t.getTime() + 86400000); moved++;
  }
  return { ymd: ymd, moved: 0 };
}

// ============================================================
// CaseLedger.js — 사건 장부: 사건의 모든 사실을 적는 단일 저장소 [2026.10.28 신설]
// ------------------------------------------------------------
// 세무사님 원문(10-28): "확보할 수 있는 정보를 최대한 확보하고, 확보된 정보를 최대한 활용해서 사건처리를 하자는 것이고,
//   부족한 정보는 물어보거나 확보할 증빙으로 분류하자는 거 아닌가? 확인되지 않은 정보중에 추정치나 가정치를 넣어서 진행할 수도 있고 말야."
// 세무사님 원문(10-19): "변수담당은 ai이고 상수담당은 gas라고 생각하자."
// 세무사님 원문(10-15): 수집·반영·소통 3대 약점 → "사실 장부·칸 연결·한곳에서 묻기" 구조 — 그동안 만들지 않고 저장소 7곳(trCalc·trAns·filled·remaining·decisions·valueHist·사건개요)에
//   땜질만 하다 10-28 고객N25 사건(물건 1건·서류 7장)이 실패("그걸 알면서도 안 만들었다고?"). 이 파일이 그 장부다.
//
// 구조 — 계산기 칸 하나 = 장부 한 줄. 칸 경로는 세액계산기 입력 경로 그대로(서식이 기준):
//   seller.name · seller.regNo · seller.address · seller.multiHouseCount · seller.isTransferorResident
//   c0.date · c0.totalPrice · c0.transferCause · c0.buyer.name · c0.buyer.regNo · c0.buyer.relation   (c1·c2… 계약이 여럿일 때)
//   a0.assetLocation · a0.assetKind · a0.assetType · a0.assetDong · a0.assetHo · a0.assetArea · a0.acquisitionDate · a0.acquisitionPrice · a0.contract(이 자산이 걸린 계약 c0…)
//   a0.isOneHouseOneFamily · a0.isNonBusinessLand · a0.isUnregisteredTransfer · a0.acquisitionStandardPriceForExpense · a0.transferStandardPriceForConversion …(계산기 자산 카드 칸 전부)
//   costs({acq:[{label,amount,file,date}], tr:[…]}) · taxfee · 사건분류 · 기준일
//   doc:<파일 이름>.role — 서류의 역할(양도계약서·취득계약서·등기부·전소유자 분양계약서·영수증·간편계산서·기타): 사건 뼈대. 넥스가 읽어 정하고, 애매하면 물어볼 것으로.
// 줄: { v, label, src:{kind, who, file, page, quote}, sure, state, ask, cands, at, hist[] }
//   src.kind: 세무사님 | 넥스 | 서류 | 규칙 | 추정 | 계산      sure: 확실 | 애매 | 모름
//   state: 확정 | 추정 | 물어볼것 | 증빙받을것 | 보류 | 무시
// 쓰는 길 하나(ledgerSet_) — 규칙:
//   ① 세무사님이 정한 값은 아무도 덮지 않는다(넥스는 "지금 값·서류 값"만 말씀드린다). 세무사님만 바꾼다.
//   ② 넥스가 정한 값은 세무사님·넥스만 바꾼다(서류·규칙 결과가 뒤에 와도 덮지 않는다).
//   ③ 서류·규칙 값은 더 확실한 서류·규칙, 넥스, 세무사님이 덮는다.
//   ④ 서류·규칙이 "애매·모름"이면 값을 정하지 않고 후보와 함께 "물어볼것"으로 선다 — 혼자 정하지 않는다(10-18 "불확실하면 소통으로 보완").
//   ⑤ 고르기 칸(과세대상 구분·양수인 관계·자산 종류·양도 원인·주택 수·예/아니오)은 코드값만 받는다. 글은 코드로 바꾸고, 못 바꾸면 거절(10-27 긴급 "주택(주거용 오피스텔)" 글이 들어가 세액 0원).
//   ⑥ 값이 들어오면 그 칸의 "물어볼것·증빙받을것"은 그 자리에서 풀린다(질문 목록이 따로 없으니 어긋날 수 없다).
//   ⑦ 추정은 상태 "추정"으로 넣고 계산을 돌린다. 검토서 "추가로 확인할 사항"에 추정·증빙받을것·보류 줄이 그대로 들어간다.
// 읽는 길 하나 — 계산기 상태(ledgerCalcState_)·질문 목록(ledgerQuestions_)·검토서 메모(ledgerReviewNotes_)·화면 표(ledgerView_)는 전부 장부에서 뽑는다.
// 저장: 총괄관리자\_사건장부\<사건ID>.json (잠금 안에서 읽고-고치고-쓴다). 옛 저장소는 ledgerImportLegacy_로 한 번 옮겨 오고 그 뒤엔 보지 않는다.
// ============================================================

var LEDGER_FOLDER_ = '_사건장부';

function ledgerFolder_() {
  const root = getChiefManagerFolder_();
  if (!root) throw new Error('총괄관리자 폴더가 설정되어 있지 않습니다');
  return getOrCreateSubfolder_(root, LEDGER_FOLDER_);
}

/**
 * 스크립트 속성에 폴더/파일 ID를 넣을 때, 구글드라이브 "링크 복사"로 얻은 전체 주소를
 * 그대로 붙여넣어서 끝에 "?usp=drive_link" 같은 꼬리표가 같이 들어가는 실수가 흔하다
 * (실제로 이 문제 때문에 업무관리자 폴더 연결이 계속 조용히 실패하고 있었다 — DriveApp.
 * getFolderById()는 순수 ID만 받아들이고, 꼬리표가 붙어 있으면 그냥 오류를 내며 null로
 * 처리돼버려서 겉으로는 "설정 안 한 것"과 똑같아 보였다). 전체 링크가 들어와도, 순수 ID만
 * 들어와도 항상 깨끗한 ID 하나만 뽑아내서 이런 실수를 자동으로 허용한다.
 */
function sanitizeDriveId_(raw) {
  if (!raw) return raw;
  let s = String(raw).trim();
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return s.split('?')[0].split('#')[0].split('/')[0].trim();
}

const BUSINESS_MANAGER_FOLDER_ID_PROPERTY = 'BUSINESS_MANAGER_FOLDER_ID';

function getBusinessManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(BUSINESS_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    const folder = DriveApp.getFolderById(id);
    // [2026-08-01 정비] BUSINESS_MANAGER_FOLDER_ID는 "업무관리자" 폴더 자체가 아니라 그
    // 한 단계 위("0 NETAX")를 가리키도록 설정돼 있다(세무사님 확인, 2026.07 — 아래
    // getNetaxRootFolder_ 주석 참고). 그런데 이 사실을 반영한 보정 로직이 getCaseTemplateFolder_
    // 에만 있고, 정작 이 함수를 직접 쓰는 toolListBusinessManagers/toolLoadBusinessManager/
    // toolAuditBusinessManagers(야간점검)/toolProposeNewBusinessManager 4곳은 "0 NETAX"
    // 바로 밑에서 .md 파일을 찾고 있었다 — 실제 파일은 그 안의 "업무관리자" 하위폴더에 있어서
    // 에러 없이 그냥 항상 "없음"으로만 나오는 상태였다. 여기서 한 번에 보정해서 4곳 모두 고친다.
    const nested = folder.getFoldersByName('업무관리자');
    return nested.hasNext() ? nested.next() : folder;
  } catch (err) {
    return null;
  }
}

// ===== 총괄관리자 폴더 (체크리스트·개선요구사항·점검리포트·생성파일을 여기서 다 주고받는다) =====
const CHIEF_MANAGER_FOLDER_ID_PROPERTY = 'CHIEF_MANAGER_FOLDER_ID';

function getChiefManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(CHIEF_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    return DriveApp.getFolderById(id);
  } catch (err) {
    return null;
  }
}

function getOrCreateSubfolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function sheetDateStr_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v).slice(0, 10);
}

// =========================================================
// work 모듈 — 작업관리(사건별 세부업무 트리 + 법정기한 자동계산 + 캘린더 연동) (2026.08 신규)
// 사건 1행 = Cases 시트 한 줄. 하위업무는 my_ 모듈의 체크리스트/제출상태와 같은 방식으로
// 한 셀에 JSON 트리(children 배열, 깊이 제한 없음)로 저장한다.
// =========================================================
const WORK_SHEET_ID = '1JtgBpcrlThAiYHU0m74wSxZmyZPxUtmSTspZzHycZX4';

const WORK_SHEET_CASES = 'Cases';

const WORK_HEADERS = ['id', '고객ID', '고객명', '사건명', '세목', '업무유형', '담당자', '의뢰일', '기준일', '법정일', '완료전법정일', '납세자', '상태', '개요', '하위업무', '생성일', '수정일', '처리방향', '처리대상', '작업일지', '법령예규판례', '증빙목록', 'my_report_id', '폴더ID', '세액계산결과', '사건개요'];

// [2026.09.16 신규] casehandling.html의 TAXPAYER_NAME_FIELD_BY_SEMOK_(클라이언트 쪽 상수)와
// 반드시 같은 값을 유지해야 하는 서버쪽 짝 — work_createCase가 새 사건을 만들 때도 납세자를
// 사건개요의 납세의무자 이름 필드에 미리 채워 넣기 위해 서버(Code.js)에서도 이 매핑이
// 필요하다(클라이언트 JS 상수는 서버 코드에서 참조할 수 없음). 한쪽만 고치고 잊어버리기
// 쉬우니 casehandling.html의 원본을 고칠 때 여기도 같이 고칠 것.
// [2026.09.23 버그수정] '사업' 세목의 사건개요(CH_CASE_OVERVIEW_FIELDS_.business)가 나중에
// (2026.09.19) 새로 생기면서 이 매핑에 business를 추가하는 걸 놓쳤다 — 그래서 사업 사건은
// 작업관리 납세자를 아무리 입력해도 처리개요의 "납세자(대표) 성명"(bizTaxpayerName)에
// 전혀 반영되지 않았다. casehandling.html의 TAXPAYER_NAME_FIELD_BY_SEMOK_도 같이 고칠 것.
// [2026.10.30] 불복 사건개요서(casehandling.html CH_CASE_OVERVIEW_FIELDS_.objection) — 청구인(납세자) 성명도 작업관리 납세자와 맞춘다
const WORK_TAXPAYER_FIELD_BY_SEMOK_ = { transfer: 'trTransferorName', gift: 'giftDoneeName', inheritance: 'ihDeceasedName', business: 'bizTaxpayerName', vat: 'bizTaxpayerName', income: 'bizTaxpayerName', corp: 'bizTaxpayerName', objection: 'objTaxpayerName', jong: 'jongTaxpayerName' };

// [2026.09] 사건개요 — "사건개요서" 구조화 양식(1단계: 양도소득세만). 세목별로 정해진
// 항목({양도물건, 양도가액, 취득일...} 등, WORK_CASE_OVERVIEW_FIELDS_ 참고)에 사실관계를
// 채워넣는 JSON 객체(배열이 아니라 객체 — {필드key: 값}). 처리방향(어떻게 처리할지 판단)과는
// 다른 것 — 사건개요는 "무슨 사실관계인지"를 먼저 정리해야 처리방향도, 필요증빙(work_
// buildEvidenceFromTemplate_)도 제대로 나온다는 지적에 따라 분리했다. 세액계산기가 이미
// 아는 "이 계산에 필요한 입력값"을 그대로 항목으로 재사용한 것이 핵심 — 별도의 체크리스트
// 지식을 새로 만들지 않고 세액계산코드 하나에 노하우를 집중시킨다는 원칙을 따른다.
// [2026.09] 6단계 — 세액계산결과: 세액계산(taxcalc.html) 화면에서 "이 사건에 저장" 누르면
// {id, 세목, 구분, 요약, 계산일} 배열로 쌓인다. 세목은 양도소득세/증여세/상속세/취득세, 구분은
// 간편계산/정밀계산, 요약은 계산 결과 화면의 텍스트 그대로. 작업일지·법령예규판례와 같은
// "배열 통째로 저장" 방식.
// [2026.09] 5단계 — 폴더ID: 사건 시작 시 증빙관리(getDefaultFolder(), "고객사건" 루트)에 자동으로
// 만드는 "고객명 사건명" Drive 폴더. my.netax.kr 연결 시 별도 폴더를 새로 만들지 않고 이 폴더를
// 그대로 재사용해서, 고객이 my.netax.kr로 올리는 파일이 증빙관리에서 바로 보이게 한다.
// [2026.09] 4단계 — my_report_id: my.netax.kr(my_ 모듈) Cases 시트의 report_id를 저장하는 외래키.
// work_ 사건과 my_ 케이스는 원래 완전히 별개(다른 스프레드시트, 다른 ID체계)였는데, 이 필드로만
// 연결한다(양쪽 시트 구조는 그대로 두고 최소 침습으로 연동).
// [2026.09] 3단계 — 증빙목록: {source:'auto'|'manual'|'requested', label, note, status:'확보됨'|'미확보',
// 요청일, 확보일} 배열. 자동확보는 이미 있는 searchAddress/lookupRealPrice/lookupOfficialPrice(세액계산
// 화면이 쓰는 것과 동일한 함수)로 조회한 결과를 그대로 담는다.
// [2026.09] 2단계 — 법령예규판례: toolSearchTaxPrecedent/toolGetTaxPrecedentDetail(law.go.kr 조회,
// 원래 AI 도구용으로만 쓰던 상태없는 함수)를 화면에서 직접 호출해 검색하고, "이 사건에 첨부"하면
// 이 컬럼에 {category,id,제목,요약,첨부일} 배열로 쌓인다. 작업일지와 같은 "배열 통째로 저장" 방식.
// [2026.09] 사건처리 워크플로우 보강 — "개요" 한 칸으로는 처리방향(어떻게 처리할지)과
// 처리대상(무엇을 대상으로 하는지)이 뒤섞여서 사건처리개시문서 역할을 못 했다. 두 필드로
// 나누되 기존 "개요" 컬럼은 그대로 두고 건드리지 않는다(과거 데이터 보존, 화면에서도 당분간
// 같이 보여줌). 작업일지: 경과지(옛 기능, GLOBAL_LOG_INDEX 등)와 같은 모양({id,date,text,dueDate})
// 의 JSON 배열 — 사건 하나에 쌓이는 진행기록. dueDate가 있으면 work_syncCaseCalendar_가
// 법정일·하위업무와 함께 구글캘린더에 반영한다(같은 [NX:work:사건ID] 태그로 묶여서 전체재생성됨).
// 개요: 진행/보류 중이면 "처리방향"(어떻게 처리할 계획인지), 완료면 "처리내용"(실제 어떻게
// 처리했는지)이라는 뜻으로 화면에서 라벨만 상태에 따라 바꿔 보여준다 — 컬럼 자체는 하나.
// 완료전법정일: 완료 처리하는 순간 법정일을 완료일(오늘)로 덮어쓰기 직전의 원래 값을 잠깐
// 보관해두는 내부용 컬럼(화면에는 안 보여줌) — 나중에 완료를 취소(진행/보류로 되돌림)하면
// 이 값으로 법정일을 원상복구하기 위함.
// [2026.08] 신고 업무만 다루는 게 아니라 상담·불복(이의신청 등)도 다루므로, 세목(양도/증여/
// 상속/불복)만으로는 부족해서 '업무유형'을 추가했다. 세목이 양도/증여/상속이면 업무유형은
// 신고/상담 중 하나, 세목이 불복이면 업무유형이 그 세부유형(이의신청/심사청구/...)이 된다.
// 신고 업무는 "기준일이 속한 달의 말일" 기준 N개월 뒤(말일)로 계산하고, 불복 세부유형은
// 일/년 단위로 정해진 기간을 그대로 더한다(기준일=그 기간의 기산일, 예: 고지서 수령일).
// 상담·해명자료는 정해진 법정기한이 없어 자동계산하지 않고 사용자가 직접 입력한 값을 쓴다.
const WORK_DEADLINE_MONTHS_ = { transfer: 2, gift: 3, inheritance: 6 };

const WORK_DEADLINE_DAYS_ = { 이의신청: 90, 심사청구: 90, 심판청구: 90, 행정소송: 90, 과세적부: 30 };

// [2026-12-04] 종부 — 기준일(과세기준일, 그 해 6월 1일 — 종합부동산세법 §3·지방세법 §114)이 속한 해의 정해진 날. 토·일·공휴일이면 다음 날(국세기본법 §5① — BookkeepCal.js bkcal_roll_)
//  신고 = 12월 15일(§16③ 「해당 연도 12월 1일부터 12월 15일까지」) · 합산배제·특례신청 = 9월 30일(§8③ 합산배제 보유현황 신고·§8⑤ 1세대1주택 특례 신청·§10의2② 공동명의 1주택자 특례 신청 「9월 16일부터 9월 30일까지」)
const WORK_DEADLINE_FIXED_ = { jong: { 신고: [12, 15], '합산배제·특례신청': [9, 30] } };

// [2026-12-08] 부가·종소·법인 사건 — 기준일 = 과세기간(예정신고기간)·사업연도 종료일. 토·일·공휴일이면 다음 날(국세기본법 §5①). 기장 진행판(BookkeepCal.js bkcal_rules_)과 같은 규칙
//  부가 신고 = 종료일 뒤 25일(부가가치세법 §48① 예정신고·§49① 확정신고 「끝난 후 25일 이내」)
//  종소 신고 = 다음 연도 5월 31일(소득세법 §70①) · 성실신고확인 = 6월 30일(§70의2②) — 종료일(12월 31일)이 속한 달 말일부터 5·6개월 뒤 말일
//  법인 신고 = 사업연도 종료일이 속하는 달의 말일부터 3개월(법인세법 §60①) · 성실신고확인서를 내면 4개월(같은 항)
const WORK_DEADLINE_BIZ_ = { vat: { 신고: { days: 25 } }, income: { 신고: { months: 5 }, 성실신고확인: { months: 6 } }, corp: { 신고: { months: 3 }, 성실신고확인: { months: 4 } } };

const WORK_DEADLINE_YEARS_ = { 경정청구: 5 };

// [2026.09] 세무조사 대리·자금출처소명도 상담·해명자료와 같은 이유(법정기한 없이 과세관청과
// 협의된 처리시한)로 자동계산 대상에서 빼고 사용자가 직접 입력한 값을 쓴다.
// [2026.09.18 신규] "상담을 자문과 상담으로 세분" — 자문도 정해진 법정기한이 없는 유형이라
// 같은 자리에 둔다(workmanage.html의 WORK_MANUAL_DEADLINE_TYPES_와 반드시 같은 값 유지).
const WORK_MANUAL_DEADLINE_TYPES_ = ['자문', '상담', '해명자료', '세무조사', '자금출처소명', '가족법인·가업승계']; // [2026-11-12 3차 ④] 가족법인·가업승계도 법정기한 없이 처리시한 직접

// 시트를 열고, 처음 만드는 거면 헤더까지 써준다. 이미 있는 시트인데 WORK_HEADERS에 새 컬럼이
// 추가된 상태(예: 고객ID 신규 도입)면, 기존 데이터는 그대로 두고 빠진 헤더만 뒤에 이어붙인다
// — work_colMap_이 이름으로 컬럼을 찾으므로 위치가 중간이 아니어도 문제없다.
function work_getSheet_() {
  const ss = SpreadsheetApp.openById(WORK_SHEET_ID);
  let sheet = ss.getSheetByName(WORK_SHEET_CASES);
  if (!sheet) {
    sheet = ss.insertSheet(WORK_SHEET_CASES);
    sheet.appendRow(WORK_HEADERS);
    return sheet;
  }
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const missing = WORK_HEADERS.filter(function (h) { return existingHeaders.indexOf(h) === -1; });
  if (missing.length > 0) {
    sheet.getRange(1, existingHeaders.length + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function work_colMap_(headers) {
  const map = {};
  WORK_HEADERS.forEach(function (name) { map[name] = headers.indexOf(name); });
  return map;
}

// dateFns.addMonths와 동일하게 동작: 같은 일(day)을 유지하되, 그 달에 없는 날짜면 그 달의
// 말일로 맞춘다(롤오버시키지 않음). explorer.js 기한계산 팝업과 계산 결과를 일치시키기 위함.
function work_addMonthsClamped_(date, months) {
  const targetIndex = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const day = Math.min(date.getDate(), lastDayOfTargetMonth);
  return new Date(targetYear, targetMonth, day);
}

// [2026-12-30] 기한 셈 — 끝 날이 토·일·공휴일이면 다음 날(국세기본법 §5① 신고·청구·서류 제출, 행정소송 90일은 같은 법 §4 → 민법 §161), 경정청구는 5년만이 아니라 3개월도 셈
//  경정청구(국세기본법 §45의2): ①본문 법정신고기한이 지난 후 5년 · ①단서 결정·경정으로 늘어난 세액은 처분 통지를 받은 날부터 3개월(5년 안에서만) · ② 뒤늦게 생긴 사유는 안 날부터 3개월(5년과 상관없음)
//  두 날은 불복 사건개요의 「처분통지일」·「후발사유안날」 칸. 여럿이면 가장 이른 날을 법정일로(놓치면 되돌릴 수 없는 쪽), 나머지는 work_deadlineNote_ 안내 글에.
const WORK_FIXED_HOLIDAYS_ = ['01-01', '03-01', '05-01', '05-05', '06-06', '07-17', '08-15', '10-03', '10-09', '12-25']; // 공휴일 표(HolidayDates.js) 끝 해 뒤에만 씀 — 설·추석·대체공휴일은 해마다 달라 표에만 있음

function work_ymd_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

function work_holidayLastYear_() { return typeof NX_HOLIDAY_DATES_ !== 'undefined' && NX_HOLIDAY_DATES_.length ? String(NX_HOLIDAY_DATES_[NX_HOLIDAY_DATES_.length - 1]).slice(0, 4) : '0000'; }

function work_rollDeadline_(ymd) {
  let d = String(ymd || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  for (let i = 0; i < 10; i++) {
    if (typeof bkcal_roll_ === 'function') d = bkcal_roll_(d).ymd;
    if (!(d.slice(0, 4) > work_holidayLastYear_() && WORK_FIXED_HOLIDAYS_.indexOf(d.slice(5)) !== -1)) break;
    const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + 1); d = work_ymd_(t);
  }
  return d;
}

// 규칙이 없으면 null. raw = 미루기 전 날, ymd = 토·일·공휴일을 미룬 날(법정일), temp = 셈할 날이 아직 없어 넣는 임시값(오늘+7일)
function work_deadlineParts_(seMok, upType, baseDateStr, overview) {
  const hasDaysRule = WORK_DEADLINE_DAYS_[upType] !== undefined;
  const hasYearsRule = WORK_DEADLINE_YEARS_[upType] !== undefined;
  const hasMonthsRule = WORK_DEADLINE_MONTHS_[seMok] !== undefined;
  const fixedRule = (WORK_DEADLINE_FIXED_[seMok] || {})[upType]; // [2026-12-04] 종부
  const bizRule = (WORK_DEADLINE_BIZ_[seMok] || {})[upType]; // [2026-12-08] 부가·종소·법인
  if (!hasDaysRule && !hasYearsRule && !hasMonthsRule && !fixedRule && !bizRule) return null;
  const done = function (raw, more) { return Object.assign({ raw: raw, ymd: work_rollDeadline_(raw), temp: false }, more || {}); };
  const ov = overview && typeof overview === 'object' ? overview : {};
  const dayOf = function (v) { const s = String(v || '').trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00').getTime()) ? s : ''; };
  const plusMonths = function (s, n) { return work_ymd_(work_addMonthsClamped_(new Date(s + 'T00:00:00'), n)); };
  if (hasYearsRule) {
    const b = dayOf(baseDateStr), notice = dayOf(ov.처분통지일), known = dayOf(ov.후발사유안날), more = {};
    if (b) more.five = plusMonths(b, WORK_DEADLINE_YEARS_[upType] * 12);
    if (notice) { more.notice = notice; more.notice3 = plusMonths(notice, 3); if (more.five && more.notice3 > more.five) more.notice3 = more.five; }
    if (known) { more.known = known; more.known3 = plusMonths(known, 3); }
    const raws = [more.notice3, more.known3].filter(Boolean).sort();
    if (raws.length || more.five) return done(raws[0] || more.five, more);
  }

  // [2026.09] 기준일(양도일·증여일·사망일 등)을 아직 안 입력한 상태 — 계산할 원시데이터가
  // 없을 뿐, 이 세목/업무유형엔 분명히 기한 규칙이 있으므로 빈 값으로 두지 않는다. 상담처럼
  // "우선 오늘부터 1주일"을 임시 기본값으로 잡아, 사건이 목록·대시보드 마감임박 집계에서
  // 조용히 누락되지 않게 한다. 기준일을 입력하면(사건개요서 저장 시 recalc) 그 즉시 이
  // 임시값이 진짜 기한으로 다시 계산된다.
  if (!baseDateStr) {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const s = Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    return { raw: s, ymd: s, temp: true };
  }
  const base = new Date(baseDateStr + 'T00:00:00');
  if (isNaN(base.getTime())) return null;
  // [2026-12-04] 종부 — 기준일이 속한 해의 정해진 날
  if (fixedRule) return done(base.getFullYear() + '-' + String(fixedRule[0]).padStart(2, '0') + '-' + String(fixedRule[1]).padStart(2, '0'));
  if (bizRule) { // [2026-12-08] 부가(종료일 뒤 25일)·종소·법인(종료일이 속한 달 말일부터 N개월 뒤 말일)
    let bd;
    if (bizRule.days) { bd = new Date(base); bd.setDate(bd.getDate() + bizRule.days); }
    else { const me = new Date(base.getFullYear(), base.getMonth() + 1, 0), rg = work_addMonthsClamped_(me, bizRule.months); bd = new Date(rg.getFullYear(), rg.getMonth() + 1, 0); }
    return done(work_ymd_(bd));
  }
  // 불복 세부유형(이의신청/심사청구/심판청구/행정소송/과세적부) — 기준일(기산일)로부터 며칠
  // 이내인지가 정해져 있으므로, 말일 정렬 없이 그 일수만큼 그대로 더한다.
  if (hasDaysRule) {
    const d = new Date(base);
    d.setDate(d.getDate() + WORK_DEADLINE_DAYS_[upType]);
    return done(work_ymd_(d));
  }
  if (!hasMonthsRule) return null;
  const months = WORK_DEADLINE_MONTHS_[seMok];
  const monthEnd = new Date(base.getFullYear(), base.getMonth() + 1, 0); // 기준일이 속한 달의 말일
  const rough = work_addMonthsClamped_(monthEnd, months);
  // [2026.08 버그수정] work_addMonthsClamped_는 day-of-month를 그대로 유지하며 개월수만 더하는
  // 방식이라(예: 6/30 + 6개월 → 12/30), 도착한 달이 원래 달보다 길면 진짜 말일(12/31)이 아닌
  // 어중간한 날짜가 나오는 문제가 있었다. 실사용으로 확인된 규칙("발생일의 말일로부터 각각
  // N개월이 되는 달의 말일")대로, 도착한 달의 말일로 한 번 더 강제로 맞춘다.
  return done(work_ymd_(new Date(rough.getFullYear(), rough.getMonth() + 1, 0)));
}

function work_casePartsOf_(c) { return !c || WORK_MANUAL_DEADLINE_TYPES_.indexOf(c.업무유형) !== -1 ? null : work_deadlineParts_(c.세목, c.업무유형, c.기준일, c.사건개요); }

// 법정일 옆에 보일 안내 글(처리개요·사건 목록·넥스가 같이 씀) — 없으면 ''
function work_deadlineNote_(c) {
  if (!c || caseClosed_(c)) return '';
  const p = work_casePartsOf_(c); if (!p) return '';
  const out = [], s = String(c.법정일 || ''), claim = WORK_DEADLINE_YEARS_[c.업무유형] !== undefined;
  const law = c.업무유형 === '행정소송' ? '국세기본법 §4·민법 §161' : '국세기본법 §5①';
  if (claim) {
    if (p.notice3) out.push('결정·경정으로 늘어난 세액은 통지 받은 날(' + p.notice + ')부터 3개월 — ' + work_rollDeadline_(p.notice3) + '까지(국세기본법 §45의2① 단서, 5년 안에서만' + (p.five ? '' : ' — 법정신고기한을 적으면 5년도 견줌') + ')');
    if (p.known3) out.push('뒤늦게 생긴 사유는 안 날(' + p.known + ')부터 3개월 — ' + work_rollDeadline_(p.known3) + '까지(국세기본법 §45의2②)');
    if (p.five) out.push('당초 신고한 세액은 법정신고기한 뒤 5년 — ' + work_rollDeadline_(p.five) + '까지(국세기본법 §45의2①)');
    if (!p.notice3 && !p.known3) out.push('⚠ 3개월 기한이 먼저 올 수 있음 — 결정·경정으로 늘어난 세액은 통지 받은 날부터 3개월(국세기본법 §45의2① 단서), 뒤늦게 생긴 사유(판결·계약 해제 등)는 안 날부터 3개월(②). 해당하면 처리개요에 그 날을 적어 주세요');
    if (s && !p.temp && s !== p.ymd && s !== p.raw) out.push('적힌 법정일 ' + s + '은(는) 그대로 둠(셈한 기한 ' + p.ymd + ')');
  }
  if (!p.temp && p.ymd !== p.raw) {
    if (s === p.raw) out.push('적힌 날 ' + p.raw + '은(는) 토·일·공휴일이라 실제 기한은 ' + p.ymd + '(' + law + ')');
    else if (s === p.ymd) out.push(p.raw + '이(가) 토·일·공휴일이라 ' + p.ymd + '까지(' + law + ')');
  }
  if (!p.temp && p.ymd.slice(0, 4) > work_holidayLastYear_()) out.push(p.ymd.slice(0, 4) + '년 설·추석·대체공휴일은 아직 공휴일 표에 없음 — 가까워지면 다시 확인');
  return out.join(' · ');
}

// [2026.09.23 신규] work_readRow_와 work_computeCanonicalCaseFolderNames_(폴더명 점검 도구)가
// 똑같이 필요로 하던 "납세자↔사건개요 중 비어있는 쪽을 채운다" 로직을 한 곳으로 뽑았다 —
// 두 곳에 따로 복사해두면 한쪽만 고치고 잊어버리는 사고가 재발하기 쉽다(이번에 실제로 그런
// 사고가 날 뻔해서 여기로 합침). caseOverview는 그 자리에서 직접 고쳐 쓰고(mutate), 반환값은
// 화면에 보여줄 최종 납세자 문자열이다.
function work_resolveTaxpayer_(seMok, rawTaxpayer, caseOverview) {
  const taxpayerField = WORK_TAXPAYER_FIELD_BY_SEMOK_[seMok];
  let taxpayer = String(rawTaxpayer || '').trim();
  if (taxpayerField && caseOverview && typeof caseOverview === 'object') {
    const overviewVal = String(caseOverview[taxpayerField] || '').trim();
    if (!overviewVal && taxpayer) caseOverview[taxpayerField] = taxpayer;
    else if (overviewVal && !taxpayer) taxpayer = overviewVal;
  }
  return taxpayer;
}

var WORK_CALC_BODY_MEMO_ = {};

function work_calcBodyFile_(caseId, create) {
  const folder = ledgerFolder_();
  const name = String(caseId).replace(/[^\w-]/g, '_') + '.계산저장본.json';
  const it = folder.getFilesByName(name);
  if (it.hasNext()) return it.next();
  return create ? folder.createFile(name, '{}', 'application/json') : null;
}

function work_calcBodyRead_(caseId, fresh) {
  const k = String(caseId || '');
  if (!fresh && WORK_CALC_BODY_MEMO_[k]) return WORK_CALC_BODY_MEMO_[k];
  const f = work_calcBodyFile_(caseId, false);
  const m = f ? (JSON.parse(f.getBlob().getDataAsString('UTF-8') || '{}') || {}) : {};
  WORK_CALC_BODY_MEMO_[k] = m;
  return m;
}

// 칸에서 읽은 목록에 파일의 본문을 다시 붙인다 — 파일을 못 읽으면 목록만(세액·이름은 칸에 있음)
function work_calcHydrate_(caseId, list) {
  if (!caseId || !list.some(function (e) { return e && e.본문 === '파일'; })) return list;
  let m;
  try { m = work_calcBodyRead_(caseId, false); } catch (e) { console.error('계산 저장본 본문 파일을 못 읽음(목록만): ' + (e && e.message || e)); return list; }
  return list.map(function (e) {
    if (!e || e.본문 !== '파일' || !m[e.id]) return e;
    const o = Object.assign({}, e, m[e.id]); delete o.본문; return o;
  });
}

var WORK_LONG_HEAD_ = ['사건ID', '칸', '판', '조각', '모두', '글', '적은때'];

function work_longSheet_(create) {
  const ss = SpreadsheetApp.openById(WORK_SHEET_ID);
  let sh = ss.getSheetByName(WORK_LONG_TAB_);
  if (!sh && create) { sh = ss.insertSheet(WORK_LONG_TAB_); sh.appendRow(WORK_LONG_HEAD_); }
  return sh;
}

function work_longMap_(fresh) {
  if (!fresh && WORK_LONG_MEMO_) return WORK_LONG_MEMO_;
  const sh = work_longSheet_(false), m = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, WORK_LONG_HEAD_.length).getValues().forEach(function (r) {
    const k = r[0] + '|' + r[1] + '|' + r[2], o = m[k] = m[k] || { 모두: Number(r[4]), 글: [] };
    o.글[Number(r[3])] = String(r[5]).slice(1); // 맨 앞 「§」는 시트가 글을 수식·숫자로 바꾸지 않게 붙인 것
  });
  WORK_LONG_MEMO_ = m;
  return m;
}

function work_longText_(caseId, 칸, mark, fresh) {
  const o = work_longMap_(fresh)[String(caseId) + '|' + 칸 + '|' + mark.판];
  if (!o) return null;
  for (let i = 0; i < o.모두; i++) if (typeof o.글[i] !== 'string') return null;
  const t = o.글.join('');
  return t.length === Number(mark.글자) ? t : null;
}

// 칸 글 → 목록. 나눠 담은 글을 못 읽으면 표시 줄을 그대로 남긴다 — 그 목록을 다시 저장해도 work_cellStore_가 표시 줄을 원래 글로 되돌려 놓으므로 지워지지 않는다
function work_cellRead_(caseId, 칸, text, fresh) {
  let list = [];
  try { list = JSON.parse(text || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) return [];
  const at = list.findIndex(function (e) { return e && e.id === WORK_LONG_ID_; });
  if (at === -1) return list;
  let full = null;
  try {
    full = work_longText_(caseId, 칸, list[at], !!fresh);
    if (full === null && !fresh) full = work_longText_(caseId, 칸, list[at], true); // 이 실행이 기억한 뒤에 바뀐 판
  } catch (e) { console.error('긴 글을 못 읽음(' + 칸 + '): ' + (e && e.message || e)); }
  if (full === null) { console.error('긴 글이 온전하지 않음: ' + caseId + ' ' + 칸); return list; }
  return list.slice(0, at).concat(JSON.parse(full), list.slice(at + 1));
}

function work_readRow_(col, rowValues) {
  let subtasks = [];
  try { subtasks = JSON.parse(rowValues[col.하위업무] || '[]'); } catch (e) { subtasks = []; }
  if (!Array.isArray(subtasks)) subtasks = [];
  const workLog = work_cellRead_(rowValues[col.id], '작업일지', rowValues[col.작업일지]);
  const precedents = work_cellRead_(rowValues[col.id], '법령예규판례', rowValues[col.법령예규판례]);
  const evidenceList = work_cellRead_(rowValues[col.id], '증빙목록', rowValues[col.증빙목록]);
  let taxCalcResults = [];
  try { taxCalcResults = JSON.parse(rowValues[col.세액계산결과] || '[]'); } catch (e) { taxCalcResults = []; }
  if (!Array.isArray(taxCalcResults)) taxCalcResults = [];
  taxCalcResults = work_calcHydrate_(rowValues[col.id], taxCalcResults);
  let caseOverview = {};
  try { caseOverview = JSON.parse(rowValues[col.사건개요] || '{}'); } catch (e) { caseOverview = {}; }
  if (!caseOverview || typeof caseOverview !== 'object' || Array.isArray(caseOverview)) caseOverview = {};
  // [2026.09.23 버그수정] 세무사님 지적 — 작업관리에 이미 입력된 납세자가 처리개요(사건개요)의
  // 납세의무자 이름 필드에 반영 안 되는 사건들이 있었다. 기존 동기화(work_updateCase 저장
  // 시점에 클라이언트가 양쪽을 맞춤)는 "그 이후에 다시 저장"해야만 걸리는 저장-트리거 방식이라,
  // 이미 등록된 사건은 재저장 전까지 계속 빈칸으로 남는다(게다가 '사업' 세목은 매핑 자체가
  // 최근까지 빠져 있어 저장해도 안 걸렸다 — 위 WORK_TAXPAYER_FIELD_BY_SEMOK_ 수정 참고).
  // 이 함수는 모든 화면(작업관리·처리개요·메모·세액계산·AI도구)이 사건을 읽을 때 항상 거치므로,
  // 여기서 한 번만 "둘 중 비어있는 쪽을 채워서 돌려준다"를 적용하면 과거 사건도 재저장 없이
  // 즉시 반영된다(시트 자체를 고쳐쓰지는 않음 — 다음 실제 저장 때 정식 반영).
  // [2026.09.23 추가] "전수조사" 지시로 재점검 — 처음엔 사건개요→납세자 방향만 채웠는데,
  // 반대(사건개요는 비어있고 납세자에만 값이 있는 경우)도 똑같이 안 채워지는 건 대칭이 아니다.
  // 상속처럼 "의뢰인=상속인, 납세자=피상속인"이 원래 다른 게 정상인 세목도 있으므로(workmanage.html
  // 주석 참고), 둘 다 값이 있는데 서로 다르면 절대 손대지 않는다 — 오직 한쪽이 완전히 빈 경우만 채운다.
  // [2026.09.23 재수정] 이 자기치유 로직을 work_computeCanonicalCaseFolderNames_(폴더명 점검
  // 도구)가 그대로 베껴 쓰지 않고 시트 원본만 읽고 있어서, 그 도구가 제안하는 사건명이 다른
  // 화면들이 보여주는 납세자와 어긋날 뻔했다 — work_resolveTaxpayer_로 뽑아내 두 곳이 항상
  // 같은 로직을 쓰게 한다(따로 복사해두면 또 갈라질 위험이 있으므로).
  const taxpayerForRead_ = work_resolveTaxpayer_(rowValues[col.세목], rowValues[col.납세자], caseOverview);
  return {
    id: rowValues[col.id],
    고객ID: rowValues[col.고객ID],
    // [2026.09 버그수정] "3733"처럼 숫자로만 된 고객명/납세자는 구글시트가 진짜 숫자로 저장
    // 해버릴 수 있다 — 문자열로 강제하지 않으면 화면 쪽에서 .replace() 등 문자열 메서드를
    // 호출할 때 예외가 나서, 그 사건이 목록에 섞여있는 것만으로 화면 전체(목록 재렌더링→
    // 상세보기)가 조용히 멈추는 심각한 문제로 이어졌다.
    고객명: String(rowValues[col.고객명] || ''),
    사건명: rowValues[col.사건명],
    세목: rowValues[col.세목],
    업무유형: rowValues[col.업무유형],
    담당자: rowValues[col.담당자],
    의뢰일: sheetDateStr_(rowValues[col.의뢰일]),
    기준일: sheetDateStr_(rowValues[col.기준일]),
    법정일: sheetDateStr_(rowValues[col.법정일]),
    법정일안내: work_deadlineNote_({ 세목: rowValues[col.세목], 업무유형: rowValues[col.업무유형], 기준일: sheetDateStr_(rowValues[col.기준일]), 법정일: sheetDateStr_(rowValues[col.법정일]), 상태: rowValues[col.상태], 사건개요: caseOverview }), // [2026-12-30] 읽을 때 만드는 글 — 시트 칸 아님
    납세자: taxpayerForRead_,
    상태: rowValues[col.상태],
    완료전법정일: sheetDateStr_(rowValues[col.완료전법정일]),
    개요: rowValues[col.개요],
    처리방향: rowValues[col.처리방향],
    처리대상: rowValues[col.처리대상],
    하위업무: subtasks,
    작업일지: workLog,
    법령예규판례: precedents,
    증빙목록: evidenceList,
    세액계산결과: taxCalcResults,
    사건개요: caseOverview,
    my_report_id: rowValues[col.my_report_id],
    폴더ID: rowValues[col.폴더ID],
    생성일: rowValues[col.생성일],
    수정일: rowValues[col.수정일]
  };
}

// [2026.10.23 속도 ㅅ6차] 작업관리 시트 통째 읽기 — 사건처리 한 실행 안에서 한 번만. ③ 한 번에 머리글 읽기·행 찾기·갱신으로 시트 전체(수백 행 × 긴 JSON 칸)를 5~8번 읽어
//  (한 번에 2~4초) 칸 조립 26초의 큰 몫이었다. 사건처리 실행(caseProcTimed_)·양도 사실 정리 안에서만 켜고(CP_SHEET_MEMO_ON_), 갱신(work_updateCase)은 같은 행 배열을 제자리에서 고치므로 메모가 따라온다.
//  사건을 새로 만들거나 행을 지우면 메모를 버린다. 다른 화면 호출(사건 목록·고객 등)은 예전처럼 매번 읽는다.
var CP_SHEET_MEMO_ON_ = false, WORK_DATA_MEMO_ = null;

function work_values_(sheet) {
  if (!CP_SHEET_MEMO_ON_) return sheet.getDataRange().getValues();
  const sid = sheet.getSheetId();
  if (WORK_DATA_MEMO_ && WORK_DATA_MEMO_.sid === sid) return WORK_DATA_MEMO_.values;
  const v = sheet.getDataRange().getValues();
  WORK_DATA_MEMO_ = { sid: sid, values: v };
  return v;
}

function work_findCaseRow_(sheet, col, caseId) {
  const data = work_values_(sheet);
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][col.id]).trim() === String(caseId).trim()) {
      return { rowIndex: i + 1, row: data[i] };
    }
  }
  return null;
}

function caseClosed_(c) { const s = String((c && typeof c === 'object') ? (c.상태 || '') : (c || '')).trim(); return s === '완료' || s === '취소'; }

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// [2026.10.09] 구글 드라이브 무료 글자인식(OCR) — 이미지·PDF를 구글 문서로 복사하면 드라이브가 글자를 읽어준다.
// AI 비용 0원. 임시 문서는 읽자마자 휴지통으로 보낸다.
// [2026.10.16] 변환용 임시 사본을 둘 곳 — 업무관리자 "_글자인식기억" 폴더(실행이 끊겨 못 지워도 고객 사건 폴더에 남지 않게). 못 찾으면 빈 값(예전처럼 원본 옆).
function tcTmpMeta_(meta) { try { const fo = tcOcrStoreFolder_(); if (fo) meta.parents = [fo.getId()]; } catch (e) {} return meta; }

function ocrFileText_(fileId, tblKey) {
  // [2026.10.16] 임시 문서는 고객 사건 폴더가 아니라 업무관리자 "_글자인식기억" 폴더에 만든다 — 실행 시간 초과로 지우기 전에 끊기면
  //  고객 폴더에 "_ocr_tmp_….gdoc"가 남았다(고객X 사건). 기억 폴더를 못 찾으면 예전처럼 원본 옆에.
  let copy = null;
  try { copy = Drive.Files.copy(tcTmpMeta_({ name: '_ocr_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), fileId, { ocrLanguage: 'ko', fields: 'id' }); }
  catch (e0) {
    // [2026.10.19 3번 읽기 — 확보율 재측정 "읽기 실패"] 드라이브 글자인식이 거절한 파일:
    //  ① 너무 큰 사진(13MB 휴대폰 사진 "Request Too Large" — 고객Q 고객Q 관계인1.jpg)·변환 안 되는 그림 형식(webp) → 드라이브가 만든 축소본(2400px)으로 읽음(일괄 안에서만)
    //  ② 암호 걸린 PDF("Bad Request" — 고객AG 사망보험금 지급증명서는 비밀번호 없이는 안 열림) → 이유를 알아볼 수 있게 바꿔 던짐(비밀번호를 풀어 다시 받아야 함)
    const em = String(e0 && e0.message || e0);
    let mt0 = ''; try { mt0 = String(DriveApp.getFileById(fileId).getMimeType() || ''); } catch (e1) {}
    if (TC_BATCH_READ_ && /^image\//.test(mt0) && /Too Large|not supported|conversion/i.test(em)) {
      const th = tcThumbBytes_(fileId, 2400), tb2 = [];
      for (let k = 0; k < th.length; k++) tb2.push(th[k] > 127 ? th[k] - 256 : th[k]);
      return String(tcOcrBlob_(Utilities.newBlob(tb2, th[0] === 0x89 ? 'image/png' : 'image/jpeg', 'img')) || '');
    }
    if (/pdf/.test(mt0) && /Bad Request/i.test(em)) {
      let enc = false; try { const s0 = DriveApp.getFileById(fileId).getBlob().getDataAsString('ISO-8859-1'); enc = /\/Encrypt\s/.test(s0.slice(-4000)) || /\/Encrypt\s/.test(s0.slice(0, 4000)); } catch (e2) {}
      if (enc) throw new Error('암호 걸린 PDF — 비밀번호를 풀어 다시 올려 주셔야 읽을 수 있음(' + em.slice(0, 60) + ')');
    }
    throw e0;
  }
  try {
    const body = DocumentApp.openById(copy.id).getBody();
    // [2026.10.18 3번 세션 실험③] 드라이브는 글자층 PDF·워드를 바꿀 때 표(TABLE)를 만든다 — getText()는 칸마다 줄을 바꿔 줄·칸 연결이 사라진다
    //  (고객A 임대명세서: 층·호·면적·상호·사업자번호·보증금·월세가 한 줄씩 흩어짐). 같은 변환에서 칸 자리 지킨 표 글도 기억(ocrtbl1_)에 남긴다.
    //  메모 글(getText)은 그대로라 기존 정리 규칙 영향 없음. 칸 자리가 필요한 쪽은 tcDocTableText_로 받는다
    if (tblKey) { try { const tb = tcDocTableAware_(body); tcOcrStorePut_(tblKey, tb.tables ? tb.text : ''); } catch (e) {} }
    const got = body.getText();
    // [2026.10.19 3번 읽기 — 확보율 재측정] 글자가 모양(그림)으로만 찍힌 PDF — "Microsoft Print to PDF"로 저장한 웹 화면(국세법령정보 예규 등)은 글꼴은 있는데
    //  글자 표가 깨져 드라이브가 그 깨진 글자층을 그대로 써서 0자가 된다(개발용 22개 — 고객BD 관련예규 9·고객I 5·고객AF 4). 서버는 PDF를 그림으로 못 그리므로
    //  드라이브가 만든 첫 쪽 그림(축소본 2400px)을 글자인식(0원)한다 — 첫 쪽만이라 표시를 붙임. 일괄 안에서만(사이드바는 느려지지 않게)
    //  쪽당 글자로 본다 — 깨진 글자층에서 몇십 자만 건지는 것(고객AD 질의회신 20여 개, 2~5쪽에 46~120자)도 같은 경우라 쪽당 30자 미만이면
    const gotN = String(got || '').replace(/[^가-힣0-9]/g, '').length;
    let lowPdf = false;
    if (TC_BATCH_READ_ && gotN < 150) {
      try {
        const df0 = DriveApp.getFileById(fileId);
        if (/pdf/.test(String(df0.getMimeType() || ''))) { const np = (df0.getBlob().getDataAsString('ISO-8859-1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length || 1; lowPdf = gotN < 30 || gotN / np < 30; }
      } catch (e) {}
    }
    if (lowPdf) {
      try {
        {
          const th = tcThumbBytes_(fileId, 2400), tb2 = [];
          for (let k = 0; k < th.length; k++) tb2.push(th[k] > 127 ? th[k] - 256 : th[k]);
          const tt = String(tcOcrBlob_(Utilities.newBlob(tb2, th[0] === 0x89 ? 'image/png' : 'image/jpeg', 'p1')) || '').trim();
          if (tt.replace(/[^가-힣0-9]/g, '').length >= 30) return String(got || '') + '\n[1쪽 — 글자가 그림 모양으로만 찍힌 PDF라 드라이브가 그린 첫 쪽 그림으로 읽음, 뒷쪽은 못 읽음]\n' + tt;
        }
      } catch (e) {}
    }
    return got;
  } finally {
    try { DriveApp.getFileById(copy.id).setTrashed(true); } catch (e) { /* 정리 실패는 무시 */ }
  }
}

// ============================================================
// [2026.10.09] 세액계산 "AI 자동채우기" 새 경로 — 예전 경로(taxcalc.html runFolderAiExtraction)는 work에서 옮겨오며
// job에 없는 GAS_URL·NX_CONFIG를 참조해 시작하자마자 "GAS_URL is not defined"로 실패하고 있었다(실사용 점검 중 발견).
// 게다가 AI 채팅 전체(지시문·도구 수십 개)를 태워 AI가 파일을 하나씩 열어 읽는 비싼 방식이었다.
// 새 방식(세무사님 원칙 — 단순 읽기는 토큰 0, AI는 판단에만):
//  ① 사건 폴더의 서류를 구글 무료 OCR로 글자로 만든다(0원, 현금영수증 64장 시험에서 숫자 정확) — 6시간 기억해 다시 돌릴 땐 즉시.
//  ② AI(Sonnet)에게는 그 글자와 채울 칸 목록만 한 번에 보낸다(도구·긴 지시문 없음) — "어느 숫자가 양도가액인가" 같은 판단만 맡긴다.
// ============================================================
// (서류에서 계산 칸 찾기 상수 셋은 12-03 그 입구와 함께 걷음)
// [2026.10.15 일괄점검 ①] 글자인식 결과 영구 기억 — 6시간 캐시만으로는 서류 200개짜리 사건을 매번 처음부터 다시 읽어야 해서(한 건 10~40초)
//  폴더 서류를 다 읽지 못하고 잘랐다. 업무관리자 폴더의 "_글자인식기억"에 파일ID+수정시각 이름으로 글자를 남겨 두고 다음부터 그대로 쓴다(토큰 0).
function tcOcrStoreFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('OCR_STORE_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const bm = getBusinessManagerFolder_();
  if (!bm) return null;
  const it = bm.getFoldersByName('_글자인식기억');
  const f = it.hasNext() ? it.next() : bm.createFolder('_글자인식기억');
  props.setProperty('OCR_STORE_FOLDER_ID', f.getId());
  return f;
}

function tcOcrStoreGet_(key) {
  try { const fo = tcOcrStoreFolder_(); if (!fo) return null; const it = fo.getFilesByName(key + '.txt'); return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : null; } catch (e) { return null; }
}

function tcOcrStorePut_(key, text) {
  try { const fo = tcOcrStoreFolder_(); if (fo && !fo.getFilesByName(key + '.txt').hasNext()) fo.createFile(key + '.txt', String(text || ''), 'text/plain'); } catch (e) {}
}

// [2026.10.18 3번 세션 — 읽기] 이미 있는 기억 글을 고쳐 쓴다(그림 쪽 글자인식 보충) — 없으면 새로 만든다. 6시간 캐시도 지운다
function tcOcrStoreSet_(key, text) {
  try {
    const fo = tcOcrStoreFolder_(); if (!fo) return;
    const it = fo.getFilesByName(key + '.txt'); let any = false;
    while (it.hasNext()) { it.next().setContent(String(text || '')); any = true; } // 같은 이름이 둘 이상이면(동시 쓰기) 모두 — 어느 것을 읽어도 같게
    if (!any) fo.createFile(key + '.txt', String(text || ''), 'text/plain');
    try { CacheService.getScriptCache().remove(key); } catch (e) {}
  } catch (e) {}
}

var OCRB_TRANSIENT_RE_ = /rate limit|too many|Rate Limit|Backend Error|Internal Error|서버 오류|Service invoked too many|timed out|시간 초과|Bad Gateway|Service Unavailable|503|500 /;

// =========================================================
// [2026.10.18 3번 세션 — 읽기] 글자층 PDF 속 스캔 그림 쪽 글자인식 보충.
//  드라이브는 글자가 든 PDF를 문서로 바꿀 때 글자층만 쓰고 그림 쪽은 글자인식을 하지 않는다 — 인터넷 발급 등기부 뒤에 신탁원부 스캔 20쪽을 붙인
//  고객U 「등기부등본_인덕원센트럴푸르지오.pdf」(30쪽)가 1~9쪽만 읽히고 10~29쪽은 쪽 번호("10/30")만 남았다.
//  PDF를 직접 풀어(순수 JavaScript, 압축 풀기는 hwp 읽개의 tcInflateRaw_) 쪽마다 글자 그리기 명령 수와 큰 그림을 세고,
//  글자가 거의 없고(쪽 번호 정도) 큰 그림(JPEG·팩스·압축 그림)이 있는 쪽만 그 그림을 꺼내 따로 글자인식해 글 끝에 "[N쪽 그림 쪽 글자인식]" 머리와 함께 붙인다(이미 기억된 글의 자리는 그대로).
//  모든 쪽이 그림뿐인 스캔 PDF는 드라이브가 이미 글자인식하므로 건드리지 않는다. 토큰 0.
// =========================================================
var TC_PDF_IMG_MARK_ = '[그림 쪽 글자인식]', TC_PDF_IMG_LEFT_ = '[⚠ 그림 쪽 글자인식 남음';

// PDF 값 읽개 — 사전 {D:{}}, 배열 [], 이름 {N:''}, 참조 {R:번호}, 글자 {S:''}, 숫자·참거짓·null
function tcPdfTok_(s, p) {
  const n = s.length;
  const ws = function () {
    for (;;) {
      while (p < n && /[\s\0]/.test(s[p])) p++;
      if (s[p] === '%') { while (p < n && s[p] !== '\n' && s[p] !== '\r') p++; } else return;
    }
  };
  const delim = /[\s\0\/\[\]<>(){}%]/;
  const val = function () {
    ws();
    const c = s[p];
    if (c === '<' && s[p + 1] === '<') {
      p += 2; const d = {};
      for (;;) { ws(); if (s[p] === '>' && s[p + 1] === '>') { p += 2; return { D: d }; } if (p >= n) return { D: d }; const k = val(); const v = val(); if (k && k.N !== undefined) d[k.N] = v; }
    }
    if (c === '[') { p++; const a = []; for (;;) { ws(); if (s[p] === ']') { p++; return a; } if (p >= n) return a; a.push(val()); } }
    if (c === '<') { const e = s.indexOf('>', p); const h = s.slice(p + 1, e).replace(/\s/g, ''); p = e + 1; let t = ''; for (let i = 0; i < h.length; i += 2) t += String.fromCharCode(parseInt((h.substr(i, 2) + '0').slice(0, 2), 16)); return { S: t }; }
    if (c === '(') { let dep = 0, t = ''; p++; while (p < n) { const ch = s[p++]; if (ch === '\\') { t += s[p++] || ''; continue; } if (ch === '(') dep++; else if (ch === ')') { if (!dep) break; dep--; } t += ch; } return { S: t }; }
    if (c === '/') { let e = p + 1; while (e < n && !delim.test(s[e])) e++; const nm = s.slice(p + 1, e); p = e; return { N: nm }; }
    if (c === ']' || c === '>' || c === ')' || c === '}') { p++; return null; }
    let e = p; while (e < n && !delim.test(s[e])) e++;
    const w = s.slice(p, e); p = e;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      if (/^\d+$/.test(w)) { const m = /^\s+(\d+)\s+R(?=[\s\0\/\[\]<>()%]|$)/.exec(s.slice(p, p + 24)); if (m) { p += m[0].length; return { R: Number(w) }; } }
      return Number(w);
    }
    if (w === 'true') return true; if (w === 'false') return false;
    if (!w) p++;
    return null;
  };
  const v = val();
  return { v: v, p: p };
}

// Uint8Array → 한 글자 = 한 바이트인 글(정규식으로 PDF 구조를 찾기 위해)
function tcBytesLatin1_(u) { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, i + 8192))); return s; }

// PDF를 열어 쪽마다 {p, textOps, imgs:[{w,h,filter,start,len}]} — 못 열면 null(암호 PDF는 내용 흐름이 암호화돼 글자 명령을 못 셈 → null)
function tcPdfPages_(u, s0) {
  const s = s0 || tcBytesLatin1_(u);
  if (/\/Encrypt\s/.test(s.slice(-4096)) || /trailer[\s\S]{0,400}\/Encrypt/.test(s)) return null;
  const objs = {}, re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  while ((m = re.exec(s))) {
    const r = tcPdfTok_(s, m.index + m[0].length), o = { v: r.v };
    let q = r.p; while (q < s.length && /[\s\0]/.test(s[q])) q++;
    if (s.substr(q, 6) === 'stream') {
      q += 6; if (s[q] === '\r') q++; if (s[q] === '\n') q++;
      const L = r.v && r.v.D && r.v.D.Length;
      let end = typeof L === 'number' && s.substr(q + L, 40).indexOf('endstream') !== -1 ? q + L : s.indexOf('endstream', q);
      if (end < 0) end = s.length;
      o.start = q; o.len = end - q;
      if (typeof L !== 'number') { while (o.len > 0 && /[\r\n]/.test(s[q + o.len - 1])) o.len--; }
      re.lastIndex = end;
    } else re.lastIndex = Math.max(re.lastIndex, r.p);
    objs[m[1]] = o;
  }
  const get = function (v) { let k = 0; while (v && v.R !== undefined && k++ < 20) { const o = objs[v.R]; v = o ? o.v : null; } return v; };
  const nm = function (v) { v = get(v); return v && v.N !== undefined ? v.N : (Array.isArray(v) ? v.map(nm).join(',') : ''); };
  const decode = function (o) {
    const f = nm(o.v.D.Filter), raw = u.subarray(o.start, o.start + o.len);
    if (!f) return raw;
    if (f === 'FlateDecode') return tcInflateRaw_(raw.subarray(2));
    return null;
  };
  // 압축된 객체 묶음(ObjStm) — 바로 적힌 객체가 없는 번호만 채운다
  Object.keys(objs).forEach(function (k) {
    const o = objs[k]; if (!o.v || !o.v.D || nm(o.v.D.Type) !== 'ObjStm' || o.start === undefined) return;
    let d; try { d = decode(o); } catch (e) { d = null; } if (!d) return;
    const t = tcBytesLatin1_(d), N = get(o.v.D.N), first = get(o.v.D.First);
    const hd = t.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < N; i++) { const num = hd[2 * i], off = hd[2 * i + 1]; if (objs[num]) continue; try { objs[num] = { v: tcPdfTok_(t, first + off).v }; } catch (e) {} }
  });
  let root = null; { const rs = s.match(/\/Root\s+(\d+)\s+\d+\s+R/g) || []; for (let i = rs.length - 1; i >= 0 && !root; i--) { const rv = get({ R: Number(/(\d+)/.exec(rs[i])[1]) }); if (rv && rv.D && rv.D.Pages) root = rv; } }
  if (!root) return null;
  const pages = [];
  const content = function (c) {
    const cv = get(c), parts = Array.isArray(cv) ? cv : [c]; let out = ''; // 참조 하나(흐름 객체)는 참조 그대로, 참조가 배열을 가리키면 그 배열
    parts.forEach(function (x) { const o = x && x.R !== undefined ? objs[x.R] : null; if (!o || o.start === undefined) return; let d = null; try { d = decode(o); } catch (e) {} if (d) out += tcBytesLatin1_(d) + '\n'; });
    return out;
  };
  // 좌표 변환(cm) 곱 — 그림이 쪽에 그려질 때의 방향·크기(스캔 그림은 옆으로 누운 채 저장되고 cm으로 돌려 그리는 일이 흔함)
  const mul = tcMatMul_;
  const scan = function (cs, res, pg, depth, ctm0) {
    pg.textOps += (cs.match(/(?:\)|>|\])\s*(?:T[Jj]|'|")/g) || []).length;
    const rr = get(res), xo = rr && rr.D ? get(rr.D.XObject) : null;
    const re2 = /\/([^\s\/\[\]<>()]+)\s+Do\b|(?<![\w.#])([-+]?(?:\d+\.?\d*|\.\d+))(?=[\s\[\]\/<>()]|$)|\b(q|Q|cm|BT|ET)\b/g; let mm, nums = [], ctm = ctm0, stack = [], inText = false;
    while ((mm = re2.exec(cs))) {
      if (mm[2] !== undefined) { if (!inText) { nums.push(Number(mm[2])); if (nums.length > 6) nums.shift(); } continue; }
      if (mm[3]) {
        if (mm[3] === 'BT') inText = true; else if (mm[3] === 'ET') inText = false;
        else if (mm[3] === 'q') stack.push(ctm); else if (mm[3] === 'Q') ctm = stack.pop() || ctm0;
        else if (mm[3] === 'cm' && nums.length === 6) ctm = mul(nums, ctm);
        nums = []; continue;
      }
      nums = [];
      const ref = xo && xo.D ? xo.D[mm[1]] : null, o = ref && ref.R !== undefined ? objs[ref.R] : null;
      if (!o || !o.v || !o.v.D) continue;
      const st = nm(o.v.D.Subtype);
      if (st === 'Image') pg.imgs.push({ w: get(o.v.D.Width) || 0, h: get(o.v.D.Height) || 0, filter: nm(o.v.D.Filter), start: o.start, len: o.len, ctm: ctm, d: o.v.D });
      else if (st === 'Form' && depth < 3) { let d = null; try { d = decode(o); } catch (e) {} const fm = get(o.v.D.Matrix); if (d) scan(tcBytesLatin1_(d), o.v.D.Resources || res, pg, depth + 1, Array.isArray(fm) && fm.length === 6 ? mul(fm.map(get), ctm) : ctm); }
    }
  };
  const walk = function (node, res, depth, box) {
    node = get(node); if (!node || !node.D || depth > 30 || pages.length > 3000) return;
    const r = node.D.Resources || res, mb = get(node.D.MediaBox), b = Array.isArray(mb) && mb.length === 4 ? mb.map(get) : box;
    if (node.D.Kids) { (get(node.D.Kids) || []).forEach(function (k) { walk(k, r, depth + 1, b); }); return; }
    const pg = { p: pages.length + 1, textOps: 0, imgs: [], box: b || [0, 0, 595, 842], rot: get(node.D.Rotate) || 0 };
    pages.push(pg);
    try { scan(content(node.D.Contents), r, pg, 0, [1, 0, 0, 1, 0, 0]); } catch (e) { pg.err = String(e && e.message || e); }
  };
  walk(root.D.Pages, null, 0, null);
  pages.get = get; pages.nm = nm;
  return pages;
}

// 글자층 PDF의 그림 쪽 — 글자 그리기 명령이 3개 이하(쪽 번호 정도)이고 큰 그림(60만 점 이상)이 있는 쪽. 글자층이 아예 없는 PDF는 [](드라이브가 이미 글자인식)
function tcPdfImgPageList_(pages) {
  if (!pages || !pages.some(function (p) { return p.textOps > 3; })) return [];
  // 스캔 한 쪽을 가로띠 여러 장으로 잘라 넣은 PDF도 있다(고객BD 세무자문자료 1쪽 — 2573×360 띠 여러 장) → 넓이 합으로 보고 그림 전부를 한 쪽에 옮긴다
  return pages.filter(function (p) { return p.textOps <= 3 && !p.err && p.imgs.reduce(function (sm, im) { return sm + im.w * im.h; }, 0) >= 600000; }).map(function (p) {
    const big = p.imgs.slice().sort(function (a, b) { return b.w * b.h - a.w * a.h; })[0];
    return { p: p.p, img: big, imgs: p.imgs.slice(0, 60) };
  });
}

// 그림만 든 한 쪽짜리 PDF를 만든다(원래 쪽의 크기·방향·그림 위치 그대로) — 드라이브는 글자층 없는 PDF는 쪽을 그려서 글자인식하므로
//  옆으로 누운 채 저장된 스캔 그림도 바로 선 모양으로 읽힌다. JPEG·팩스(CCITT)·압축 그림 모두 원래 바이트를 그대로 옮긴다. 못 만들면 null
function tcPdfOnePage_(u, pages, pg, imgs) {
  const get = pages.get;
  const ser = function (v, dep) {
    if (dep > 6) throw new Error('깊음');
    if (v && v.R !== undefined) return ser(get(v), dep + 1);
    if (typeof v === 'number') return String(Math.round(v * 10000) / 10000);
    if (typeof v === 'boolean') return String(v);
    if (v === null || v === undefined) return 'null';
    if (v.N !== undefined) return '/' + v.N;
    if (Array.isArray(v)) return '[' + v.map(function (x) { return ser(x, dep + 1); }).join(' ') + ']';
    if (v.D) { if (v.D.JBIG2Globals) throw new Error('JBIG2'); return '<<' + Object.keys(v.D).map(function (k) { return '/' + k + ' ' + ser(v.D[k], dep + 1); }).join(' ') + '>>'; }
    throw new Error('글자 값');
  };
  const xdict = function (img) {
  const d = img.d;
  let cs = get(d.ColorSpace), csTxt = '';
  if (cs && cs.N !== undefined) csTxt = '/' + cs.N;
  else if (Array.isArray(cs) && get(cs[0]) && get(cs[0]).N === 'ICCBased') { const st = get(cs[1]), n = st && st.D ? get(st.D.N) : 3; csTxt = n === 1 ? '/DeviceGray' : n === 4 ? '/DeviceCMYK' : '/DeviceRGB'; }
  else if (!get(d.ImageMask)) {
    if (img.filter !== 'DCTDecode') return null; // 색 목록(Indexed) 등 — 옮기기 어려움
    let nc = 3; for (let i = img.start + 2; i < img.start + Math.min(img.len, 65536) - 9; i++) { if (u[i] === 0xFF && (u[i + 1] === 0xC0 || u[i + 1] === 0xC1 || u[i + 1] === 0xC2)) { nc = u[i + 9]; break; } }
    csTxt = nc === 1 ? '/DeviceGray' : nc === 4 ? '/DeviceCMYK' : '/DeviceRGB';
  }
  try {
    return '<< /Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h + ' /BitsPerComponent ' + (get(d.BitsPerComponent) || (get(d.ImageMask) ? 1 : 8)) +
      (csTxt ? ' /ColorSpace ' + csTxt : '') + (d.Filter ? ' /Filter ' + ser(d.Filter, 0) : '') + (d.DecodeParms ? ' /DecodeParms ' + ser(d.DecodeParms, 0) : '') +
      (d.Decode ? ' /Decode ' + ser(d.Decode, 0) : '') + (get(d.ImageMask) ? ' /ImageMask true' : '') + ' /Length ' + img.len + ' >>';
  } catch (e) { return null; }
  };
  const dicts = imgs.map(xdict);
  if (!dicts.length || dicts.some(function (x) { return !x; })) return null;
  const body = imgs.map(function (img, i) { return 'q ' + img.ctm.map(function (x) { return Math.round(x * 10000) / 10000; }).join(' ') + ' cm /Im' + i + ' Do Q'; }).join('\n');
  const bx = pg.box.map(function (x) { return Math.round(x * 100) / 100; }).join(' ');
  // 객체: 1 목록 · 2 쪽 묶음 · 3 쪽 · 4 내용 · 5… 그림. 조각 [글 또는 그림, 객체 시작이면 1]
  const xo = imgs.map(function (img, i) { return '/Im' + i + ' ' + (5 + i) + ' 0 R'; }).join(' ');
  const parts = [['%PDF-1.4\n'], ['1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 1], ['2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n', 1],
    ['3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [' + bx + ']' + (pg.rot ? ' /Rotate ' + pg.rot : '') + ' /Resources << /XObject << ' + xo + ' >> >> /Contents 4 0 R >>\nendobj\n', 1],
    ['4 0 obj\n<< /Length ' + body.length + ' >>\nstream\n' + body + '\nendstream\nendobj\n', 1]];
  imgs.forEach(function (img, i) { parts.push([(5 + i) + ' 0 obj\n' + dicts[i] + '\nstream\n', 1]); parts.push([img]); parts.push(['\nendstream\nendobj\n']); });
  const offs = [], out = []; let pos = 0;
  parts.forEach(function (pt) {
    if (pt[1]) offs.push(pos);
    const p = pt[0];
    if (typeof p !== 'string') { const src = p.bytes || u, st0 = p.bytes ? 0 : p.start; for (let k = 0; k < p.len; k++) out.push(src[st0 + k]); pos += p.len; return; } // p.bytes: 따로 만든 그림 바이트(PNG 조각 이음 등)
    for (let k = 0; k < p.length; k++) out.push(p.charCodeAt(k) & 255); pos += p.length;
  });
  const pad = function (n) { return ('0000000000' + n).slice(-10); };
  const tail = 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return pad(o) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + pos + '\n%%EOF\n';
  for (let k = 0; k < tail.length; k++) out.push(tail.charCodeAt(k));
  for (let k = 0; k < out.length; k++) if (out[k] > 127) out[k] -= 256; // GAS 바이트는 -128~127
  return out;
}

// 좌표 변환(cm) 곱
function tcMatMul_(m, n) { return [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]]; }

// 드라이브 축소본(JPEG) 바이트 — 긴 변 px
function tcThumbBytes_(fileId, px) {
  const meta = Drive.Files.get(fileId, { fields: 'thumbnailLink' });
  const link = meta && meta.thumbnailLink; if (!link) throw new Error('축소본 없음');
  const res = UrlFetchApp.fetch(String(link).replace(/=s\d+(-[a-z0-9-]+)?$/i, '') + '=s' + px, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('축소본 받기 실패 ' + res.getResponseCode());
  const b = res.getBlob().getBytes(), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b[k] & 255; return u;
}

// 큰 사진 → 드라이브가 만든 축소본(thumbnailLink, =s3000)을 받아 글자인식. 축소본이 없으면 원래 오류를 낸다
function tcOcrBigImage_(fileId) {
  const meta = Drive.Files.get(fileId, { fields: 'thumbnailLink' });
  const link = meta && meta.thumbnailLink; if (!link) throw new Error('큰 사진 — 축소본 없음');
  const url = String(link).replace(/=s\d+(-[a-z0-9-]+)?$/i, '') + '=s3000';
  const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('큰 사진 — 축소본 받기 실패 ' + res.getResponseCode());
  const b = res.getBlob(); b.setName('big.jpg');
  return tcOcrBlob_(b);
}

// 구글 문서 본문 → 글. 표(TABLE)는 한 줄 = 표 한 줄, 칸은 " | "로(getText()는 칸마다 줄을 바꿔 줄·칸 연결이 사라진다). {text, tables}
function tcDocTableAware_(bodyEl) {
  const lines = []; let tables = 0;
  const n = bodyEl.getNumChildren();
  for (let i = 0; i < n; i++) {
    const ch = bodyEl.getChild(i), ty = String(ch.getType());
    if (ty === 'TABLE') {
      tables++;
      const tb = ch.asTable(), rows = tb.getNumRows();
      lines.push('[표 ' + tables + ']');
      for (let r = 0; r < rows; r++) { const row = tb.getRow(r), cells = []; for (let c = 0; c < row.getNumCells(); c++) cells.push(row.getCell(c).getText().replace(/\s*\n\s*/g, ' ').trim()); lines.push('| ' + cells.join(' | ') + ' |'); }
    } else if (ty === 'PARAGRAPH') lines.push(ch.asParagraph().getText());
    else if (ty === 'LIST_ITEM') lines.push(ch.asListItem().getText());
  }
  return { text: lines.join('\n'), tables: tables };
}

// 그림 한 장(blob) → 드라이브 무료 글자인식 글
function tcOcrBlob_(blob) {
  const doc = Drive.Files.create(tcTmpMeta_({ name: '_ocr_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), blob, { ocrLanguage: 'ko', fields: 'id' });
  try { return DocumentApp.openById(doc.id).getBody().getText(); }
  finally { try { DriveApp.getFileById(doc.id).setTrashed(true); } catch (e) {} }
}

// 드라이브가 읽은 글(text)에 그림 쪽 글자를 끼운다. deadline(ms 시각)을 넘으면 남은 쪽을 ⚠ 줄로 남긴다(다음 보충 때 이어서).
//  이미 끼운 쪽("[N쪽 그림 쪽 글자인식]")은 건너뛴다. 끼울 쪽이 없으면 text 그대로
function tcPdfImgFill_(fileId, text, deadline, blob) {
  text = String(text || '');
  // 바이트는 한 글자 = 한 바이트 글로 받는다 — getBytes()는 숫자 배열이라 30MB PDF(고객S 붙임서류 411쪽)면 메모리가 수백 MB가 된다
  const s = (blob || DriveApp.getFileById(fileId).getBlob()).getDataAsString('ISO-8859-1'); // blob: 압축 파일 안 PDF
  const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
  const pages = tcPdfPages_(u, s);
  const list = tcPdfImgPageList_(pages);
  text = text.replace(/\n?\[⚠ 그림 쪽 글자인식 남음[^\]\n]*\]\s*$/, '');
  if (!list.length) return text;
  const left = [];
  list.forEach(function (it) {
    const tag = '[' + it.p + '쪽 ' + TC_PDF_IMG_MARK_.slice(1);
    if (text.indexOf(tag) !== -1) return;
    if (Date.now() > deadline) { left.push(it.p); return; }
    let t = '';
    const one = tcPdfOnePage_(u, pages, pages[it.p - 1], it.imgs);
    if (one) {
      try { t = String(tcOcrBlob_(Utilities.newBlob(one, 'application/pdf', 'p' + it.p + '.pdf')) || '').trim(); } catch (e) { left.push(it.p); return; }
      if (!t) t = '(글자 없음)';
    } else t = '(그림 형식 ' + (it.img.filter || '알 수 없음') + ' — 꺼내 읽지 못함)';
    // 끝에만 붙인다 — 중간에 끼우면 이미 기억된 글의 자리(묶음 서류 구간 "#s시작-끝", 서류 정리 기억)가 말없이 어긋난다(재점검 9)
    text += '\n' + tag + '\n' + t;
  });
  if (left.length) text += '\n' + TC_PDF_IMG_LEFT_ + ': ' + left.join(',') + '쪽 — 서버 글자인식 일괄이 이어서 읽음]';
  return text;
}

// =========================================================
// [2026.10.18 3번 세션 — 읽기] 압축 파일(zip) 안 서류 — 서버 안에서 풀어(사건 폴더엔 아무것도 안 만듦) 하나씩 글자로 읽는다.
//  사건 폴더 30개 zip(고객S 은행 거래내역 2018.zip·20212024.zip, 고객A attachments.zip의 사망진단서·가족관계증명서·신한은행 엑셀 등)을 아무도 못 읽었다.
//  같은 이름·같은 크기 파일이 사건 폴더에 이미 풀려 있으면(고객S "2018/" 폴더 등) 다시 읽지 않고 그 자리만 적는다(같은 서류를 두 번 세지 않게).
//  안쪽 파일 글은 하나씩 영구 기억(ocrzip1_<zipID>_<수정시각>_<번호>)에 남겨 시간이 모자라 끊겨도 다음에 이어 읽는다. 7z·rar·암호 zip은 못 읽음 표시. 토큰 0.
// =========================================================
var TC_ZIP_LEFT_ = '[⚠ 압축 안 서류 남음';

var TC_ZIP_FAIL_RE_ = /^\[⚠ 압축 파일을 풀지 못함/; // [2026.10.19 3번 세션] 풀기 실패 기억(비밀번호 걸림 "[⚠ 비밀번호가 걸린 압축"은 아님)

// 이름으로 형식을 보고 blob 하나를 글로 — 압축 안 압축은 depth 2까지
function tcBlobText_(blob, name, depth, deadline) {
  const n = String(name || '').toLowerCase(), ext = (/\.([a-z0-9]+)$/.exec(n) || [0, ''])[1];
  const mtOf = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword' };
  if (mtOf[ext]) {
    blob.setContentType(mtOf[ext]);
    let t = String(tcOcrBlob_(blob) || '');
    if (ext === 'pdf') { try { t = tcPdfImgFill_('', t, Math.min(deadline, Date.now() + 25000), blob); } catch (e) {} }
    return t;
  }
  if (ext === 'xlsx' || ext === 'xls') {
    blob.setContentType(ext === 'xls' ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const cp = Drive.Files.create(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), blob, { fields: 'id' });
    try { return tcSheetText_(SpreadsheetApp.openById(cp.id)); } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  // [2026.10.19 3번 세션] 압축 안 rtf·pptx(고객S 「files.zip」 심판청구서 RTF판, 고객N 「files.zip」 발표자료 4개) — 사건 폴더의 같은 형식처럼 구글 문서·프레젠테이션으로 바꿔 읽고 바로 지움
  if (ext === 'rtf' || ext === 'pptx') {
    blob.setContentType(ext === 'rtf' ? 'application/rtf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    const cp = Drive.Files.create(tcTmpMeta_({ name: '_' + ext + '_tmp_' + Date.now(), mimeType: ext === 'rtf' ? 'application/vnd.google-apps.document' : 'application/vnd.google-apps.presentation' }), blob, { fields: 'id' });
    try {
      if (ext === 'rtf') return DocumentApp.openById(cp.id).getBody().getText();
      return SlidesApp.openById(cp.id).getSlides().map(function (sl, i) { return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n'); }).join('\n');
    } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  if (ext === 'hwp') return tcHwpBytesText_(blob.getBytes());
  if (ext === 'hwpx') return tcHwpxText_('', blob);
  if (/^(txt|csv|md|json|xml|html?|mmd)$/.test(ext)) {
    const t = blob.getDataAsString('UTF-8');
    return t.indexOf('�') !== -1 ? blob.getDataAsString('MS949') : t; // 옛 한국어 인코딩(EUC-KR/CP949) 글
  }
  if (ext === 'zip' && depth < 2) return tcZipBlobsText_(tcUnzip_(blob), '', depth + 1, deadline, null, {}).text; // 안의 zip도 같은 풀기(이름 CP949·비밀번호 알림)
  return null;
}

// 압축 안 blob 목록 → {text, left}. keyBase가 있으면 안쪽 파일마다 영구 기억, sib는 {이름|크기: 사건 폴더 안 경로}
function tcZipBlobsText_(blobs, keyBase, depth, deadline, out0, sib) {
  const out = [], left = [];
  blobs.forEach(function (b, i) {
    const nm = String(b.getName() || ''); if (!nm || /\/$/.test(nm) || /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(nm)) return;
    const base = nm.split('/').pop(), head = '=== [압축 안] ' + nm + ' ===';
    let size = 0; try { size = b.getBytes().length; } catch (e) {}
    if (sib[base + '|' + size]) { out.push(head + '\n(같은 이름·같은 크기 파일이 사건 폴더에 이미 있음: ' + sib[base + '|' + size] + ' — 그 파일로 읽음)'); return; }
    const key = keyBase ? keyBase + '_' + i : '';
    let t = key ? tcOcrStoreGet_(key) : null;
    if (t === null) {
      if (Date.now() > deadline) { left.push(nm); return; }
      try { t = tcBlobText_(b, base, depth, deadline); } catch (e) { const m = String(e && e.message || e); if (OCRB_TRANSIENT_RE_.test(m)) { left.push(nm); return; } t = '(읽기 실패: ' + m.slice(0, 80) + ')'; }
      if (t === null) t = '(글자로 못 바꾸는 형식)';
      t = String(t);
      if (key) tcOcrStorePut_(key, t);
    }
    out.push(head + '\n' + t);
  });
  return { text: out.join('\n\n'), left: left };
}

// 사건 폴더 안 이름|크기 → 경로(zip이 있는 폴더부터 위로 한 단계, 아래로 3단계)
function tcZipSibs_(folder, rel, depth, sib) {
  if (depth > 3) return;
  const it = folder.getFiles(); while (it.hasNext()) { const f = it.next(); if (!/\.zip$/i.test(f.getName())) sib[f.getName() + '|' + f.getSize()] = (rel ? rel + '/' : '') + f.getName(); }
  const sub = folder.getFolders(); while (sub.hasNext()) { const sf = sub.next(); tcZipSibs_(sf, (rel ? rel + '/' : '') + sf.getName(), depth + 1, sib); }
}

// [2026.10.19 3번 세션 — 못 읽던 형식] 압축 풀기: Utilities.unzip이 먼저, 실패하거나 안 파일 이름이 깨지면(�) zip 목록을 직접 읽어 푼다.
//  은행·관공서·윈도 압축은 안 파일 이름이 옛 한국어 인코딩(CP949, "UTF-8" 표시 없음)이다 — 고객 폴더 zip 30개의 안 파일 214개 중 101개.
//  직접 풀기: 끝 목록(central directory) → 이름(UTF-8 표시가 있거나 UTF-8로 맞으면 UTF-8, 아니면 MS949) → 저장(0)·deflate(8)는 tcInflateRaw_(hwp와 같은 것).
//  비밀번호 걸린 안 파일(국민은행 거래내역 zip 7개)은 풀 수 없으므로 그 사실을 이유로 알린다(비밀번호를 짐작해 넣지 않음).
function tcUnzip_(blob) {
  let bs = null, err = null;
  try { bs = Utilities.unzip(blob.setContentType('application/zip')); } catch (e) { err = e; }
  // 이름 깨짐: �가 있거나, 한글은 하나도 없이 라틴 확장 글자(Ã·±·¿ 등 — CP949 바이트를 라틴 글자로 읽은 모양)가 있으면
  if (bs && !bs.some(function (b) { const nm = String(b.getName() || ''); return /�/.test(nm) || (/[\u0080-ÿ]/.test(nm) && !/[가-힣]/.test(nm)); })) return bs;
  let own = null;
  try { own = tcZipOwn_(blob.getBytes()); } catch (e) { if (!bs) throw err || e; return bs; }
  if (own.enc && !own.files.length) throw new Error('비밀번호가 걸린 압축(안 파일 ' + own.enc + '개) — 비밀번호를 풀어 다시 저장해 주세요');
  const out = own.files.map(function (x) { return Utilities.newBlob(x.bytes, '', x.name); });
  if (own.enc) out.push(Utilities.newBlob([], 'text/plain', '(비밀번호 걸린 안 파일 ' + own.enc + '개 — 못 읽음).txt'));
  return out;
}

// zip 바이트 → {files:[{name, bytes(0~255 수 배열이 아니라 -128~127, GAS blob용)}], enc, total}. 이름 디코딩은 tcZipName_
function tcZipOwn_(bytes) {
  const u = new Uint8Array(bytes.length); for (let i = 0; i < bytes.length; i++) u[i] = bytes[i] & 255;
  const r16 = function (p) { return u[p] | (u[p + 1] << 8); }, r32 = function (p) { return (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0; };
  let e = -1; for (let p = u.length - 22; p >= Math.max(0, u.length - 22 - 65557); p--) { if (u[p] === 0x50 && u[p + 1] === 0x4b && u[p + 2] === 5 && u[p + 3] === 6) { e = p; break; } }
  if (e < 0) throw new Error('zip 끝 목록 없음');
  const cnt = r16(e + 10), files = []; let off = r32(e + 16), enc = 0;
  for (let j = 0; j < cnt; j++) {
    if (r32(off) !== 0x02014b50) break;
    const fl = r16(off + 8), meth = r16(off + 10), csz = r32(off + 20), nl = r16(off + 28), el = r16(off + 30), cl = r16(off + 32), lo = r32(off + 42);
    const name = tcZipName_(u.subarray(off + 46, off + 46 + nl), !!(fl & 0x800));
    off += 46 + nl + el + cl;
    if (/\/$/.test(name)) continue;
    if (fl & 1) { enc++; continue; }
    const ds = lo + 30 + r16(lo + 26) + r16(lo + 28), raw = u.subarray(ds, ds + csz);
    let data; if (meth === 0) data = raw; else if (meth === 8) data = tcInflateRaw_(raw); else continue; // 그 밖의 압축 방식(bzip2·lzma 등)은 건너뜀
    const b = new Array(data.length); for (let i = 0; i < data.length; i++) b[i] = data[i] > 127 ? data[i] - 256 : data[i];
    files.push({ name: name, bytes: b });
  }
  return { files: files, enc: enc, total: cnt };
}

function tcZipName_(raw, utf8Flag) {
  const ascii = !Array.prototype.some.call(raw, function (c) { return c > 127; });
  const b = Array.prototype.map.call(raw, function (c) { return c > 127 ? c - 256 : c; });
  if (ascii) return String.fromCharCode.apply(null, Array.prototype.slice.call(raw));
  const blob = Utilities.newBlob(b);
  const t = blob.getDataAsString('UTF-8');
  if (utf8Flag || t.indexOf('�') === -1) return t;
  return blob.getDataAsString('MS949');
}

function tcZipText_(f, deadline) {
  const file = DriveApp.getFileById(f.id);
  if (file.getSize() > 45 * 1024 * 1024) return '[⚠ 압축 파일이 너무 큼(45MB 넘음) — 풀어서 넣어 주세요]';
  let blobs;
  try { blobs = tcUnzip_(file.getBlob()); }
  catch (e) { const m = String(e && e.message || e); return /비밀번호/.test(m) ? '[⚠ ' + m + ']' : '[⚠ 압축 파일을 풀지 못함(암호가 걸렸거나 zip이 아님): ' + m.slice(0, 80) + ']'; }
  const sib = {};
  try { const ps = file.getParents(); if (ps.hasNext()) { const p = ps.next(); tcZipSibs_(p, '', 0, sib); } } catch (e) {}
  const r = tcZipBlobsText_(blobs, 'ocrzip1_' + f.id + '_' + (f.modified || ''), 0, deadline, null, sib);
  return r.text + (r.left.length ? '\n' + TC_ZIP_LEFT_ + ': ' + r.left.length + '개 — 서버 글자인식 일괄이 이어서 읽음]' : '');
}

// 한글 hwpx(압축된 XML) — 본문 section*.xml의 글자만 꺼낸다(무료, 변환 없음). 옛 hwp(이진 파일)는 tcHwpText_가 읽는다.
function tcHwpxText_(fileId, blob0) {
  const blob = (blob0 || DriveApp.getFileById(fileId).getBlob()).setContentType('application/zip'); // blob0: 압축 파일 안 hwpx
  const num = function (b) { return Number((/(\d+)\.xml$/i.exec(b.getName()) || [0, 0])[1]); };
  const parts = Utilities.unzip(blob).filter(function (b) { return /Contents\/section\d+\.xml$/i.test(b.getName()); }).sort(function (a, b) { return num(a) - num(b); });
  return parts.map(function (b) {
    return b.getDataAsString('UTF-8').replace(/<\/hp:p>/g, '\n').replace(/<hp:tab[^>]*\/>/g, '\t').replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}

// [2026.10.18 1번 세션] 옛 한글(hwp, HWP 5.0 이진 형식) — 본문 글자를 직접 꺼낸다(무료·토큰 0, 외부 변환 없음). 고객 사건 폴더의 옛 hwp 73개를
//  아무도 못 읽고 "hwpx나 PDF로 저장해 주세요"로만 남겼다. 순서: OLE 복합 문서(CFB) 풀기 → FileHeader(압축·암호) → BodyText/Section0..N
//  (압축이면 raw deflate 풀기) → 레코드 중 문단 글자(HWPTAG_PARA_TEXT)만 모은다. 암호 걸린 문서는 '' (글자 없음으로 처리됨).
function tcHwpText_(fileId) {
  return tcHwpBytesText_(DriveApp.getFileById(fileId).getBlob().getBytes());
}

// 바이트 배열(GAS는 -128~127, 0~255로 바꿔 씀) → 본문 글자
function tcHwpBytesText_(bytes) {
  const u = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) u[i] = bytes[i] & 255;
  const cfb = tcCfbOpen_(u);
  if (!cfb) return ''; // OLE 복합 문서가 아님(HWP 3.0 등 더 옛 형식) — 못 읽음
  const fh = cfb.read('FileHeader');
  if (!fh || fh.length < 40) return '';
  const prop = (fh[36] | (fh[37] << 8) | (fh[38] << 16) | (fh[39] << 24)) >>> 0;
  if (prop & 2) return ''; // 암호 걸린 문서
  const zipped = !!(prop & 1);
  // [2026.10.18 1번 세션] 배포용 문서(bit2)는 본문이 ViewText에 암호화돼 있다 — 미리보기 글(PrvText, 앞부분 1천 자 남짓)이라도 읽는다
  if (prop & 4) { const pv = cfb.read('PrvText'); return pv ? tcHwpCleanText_(tcUtf16le_(pv, 0, pv.length)) : ''; }
  const out = [];
  for (let s = 0; ; s++) {
    let sec = cfb.read('BodyText/Section' + s);
    if (!sec) break;
    if (zipped) sec = tcInflateRaw_(sec);
    out.push(tcHwpSectionText_(sec));
  }
  return tcHwpCleanText_(out.join('\n'));
}

function tcHwpCleanText_(t) { return tcHwpPuaFix_(String(t)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }

// 한컴 전용 글자(U+F0000~, 한컴 글꼴에만 있는 기호)는 다른 곳에서 □로 깨진다. 서식의 번호 기호를 보통 글자로 바꾼다 —
//  종합소득세 신고서의 칸 번호(⑯대리구분·⑰관리번호·⑲소득금액·⑳소득공제·㉑과세표준…)·신고유형 [11]자기조정 [12]외부조정 [14]성실신고확인 [20]간편장부
//  [31]추계-기준율 [35]분리과세 [40]비사업자·첨부 ⓫소득공제명세서~⓲추계소득금액계산서로 맞춰 본 두 자리 번호(십의 자리 글자+일의 자리 글자):
//  동그라미 십 F0288+십·일 F0292+일, 검은 동그라미 십 F029C+십·일 F02A6+일, 네모 한 자리 F02B0+수·십 F02B9+십·일 F02C3+일. 우편 기호 F0095=〒.
//  그 밖의 한컴 전용 글자는 뜻을 모르므로 지운다(깨진 글자를 남기지 않음)
function tcHwpPuaFix_(t) {
  const cp = function (ch) { return ch.codePointAt(0) - 0xF0000; };
  const circ = function (n) { return n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : n >= 21 && n <= 35 ? String.fromCharCode(0x3251 + n - 21) : n >= 36 && n <= 50 ? String.fromCharCode(0x32B1 + n - 36) : '(' + n + ')'; };
  const neg = function (n) { return n >= 1 && n <= 10 ? String.fromCharCode(0x2776 + n - 1) : n >= 11 && n <= 20 ? String.fromCharCode(0x24EB + n - 11) : '(' + n + ')'; };
  return t
    .replace(/([\u{F0289}-\u{F0291}])([\u{F0292}-\u{F029B}])/gu, function (m, a, b) { return circ((cp(a) - 0x288) * 10 + cp(b) - 0x292); })
    .replace(/([\u{F029D}-\u{F02A5}])([\u{F02A6}-\u{F02AF}])/gu, function (m, a, b) { return neg((cp(a) - 0x29C) * 10 + cp(b) - 0x2A6); })
    .replace(/([\u{F02BA}-\u{F02C2}])([\u{F02C3}-\u{F02CC}])/gu, function (m, a, b) { return '[' + ((cp(a) - 0x2B9) * 10 + cp(b) - 0x2C3) + ']'; })
    .replace(/[\u{F02B1}-\u{F02B9}]/gu, function (m) { return '[' + (cp(m) - 0x2B0) + ']'; })
    .replace(/\u{F0095}/gu, '〒')
    .replace(/[\u{F0000}-\u{FFFFD}]/gu, '');
}

function tcUtf16le_(u, from, to) {
  const cs = [];
  for (let i = from; i + 1 < to; i += 2) cs.push(u[i] | (u[i + 1] << 8));
  let s = '';
  for (let i = 0; i < cs.length; i += 4096) s += String.fromCharCode.apply(null, cs.slice(i, i + 4096));
  return s.replace(/\u0000+$/, '');
}

// 한 구역(Section)의 레코드 → 글자. 머리 32비트 = 태그 10비트·레벨 10비트·크기 12비트(0xFFF면 다음 32비트가 크기)
function tcHwpSectionText_(u) {
  const paras = [], lastAt = {};
  let p = 0;
  while (p + 4 <= u.length) {
    const h = (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;
    p += 4;
    const tag = h & 0x3FF, lv = (h >>> 10) & 0x3FF;
    let size = (h >>> 20) & 0xFFF;
    if (size === 0xFFF) { if (p + 4 > u.length) break; size = (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0; p += 4; }
    const end = Math.min(u.length, p + size);
    if (tag === 67) { const q = { s: tcHwpParaText_(u, p, end), fill: [] }; paras.push(q); lastAt[lv] = q; } // HWPTAG_PARA_TEXT(0x10+51) — 표 칸 글자도 이 레코드로 나온다
    // 글자 겹침(제어 23, 'tcps') — 겹친 글자(①·⑥ 등)는 문단 글자가 아니라 뒤따르는 컨트롤 머리(HWPTAG_CTRL_HEADER, 71)에 있다.
    //  빼면 "시행령 제154조 제⑥항"이 "제항"이 된다(고객AF 의뢰인확인서). 같은 레벨의 바로 앞 문단 글자 자리에 차례로 채운다
    else if (tag === 71 && end - p >= 6 && u[p] === 0x73 && u[p + 1] === 0x70 && u[p + 2] === 0x63 && u[p + 3] === 0x74 && lastAt[lv]) {
      const n = u[p + 4] | (u[p + 5] << 8);
      lastAt[lv].fill.push(tcUtf16le_(u, p + 6, Math.min(end, p + 6 + n * 2)).replace(/[\u0000-\u001f]/g, ''));
    }
    p = end;
  }
  return paras.map(function (q) { let k = 0; return q.s.replace(/\u0017/g, function () { return q.fill[k++] || ''; }); }).join('\n');
}

// 문단 글자(UTF-16LE). 0~31은 제어 문자: 확장·인라인 제어는 8글자(16바이트) 차지, 문자 제어는 1글자. 9=탭, 10·13=줄끝
function tcHwpParaText_(u, from, to) {
  const cs = [];
  let i = from;
  while (i + 1 < to) {
    const c = u[i] | (u[i + 1] << 8);
    if (c >= 32) { cs.push(c); i += 2; continue; }
    if (c === 9) { cs.push(9); i += 16; continue; }                                   // 탭(인라인 제어)
    if (c === 10 || c === 13) { cs.push(10); i += 2; continue; }                      // 줄바꿈·문단 끝
    if (c === 0 || (c >= 24 && c <= 29)) { if (c === 24) cs.push(45); i += 2; continue; } // 쓸 수 없음·하이픈·예약
    if (c === 30 || c === 31) { cs.push(32); i += 2; continue; }                      // 묶음 빈칸·고정폭 빈칸
    if (c === 23) { cs.push(23); i += 16; continue; }                                 // 글자 겹침 자리 — 겹친 글자는 tcHwpSectionText_가 채움
    i += 16;                                                                          // 확장 제어(표·그림·각주 등)·인라인 제어
  }
  let s = '';
  for (let k = 0; k < cs.length; k += 4096) s += String.fromCharCode.apply(null, cs.slice(k, k + 4096));
  return s.replace(/\n+$/, '');
}

// OLE 복합 문서(CFB) — 머리(512바이트)·FAT·DIFAT·미니 FAT·디렉터리 항목을 읽어 경로("BodyText/Section0")로 스트림을 꺼낸다
function tcCfbOpen_(u) {
  const SIG = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
  if (u.length < 512) return null;
  for (let i = 0; i < 8; i++) if (u[i] !== SIG[i]) return null;
  const u16 = function (o) { return u[o] | (u[o + 1] << 8); };
  const u32 = function (o) { return (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0; };
  const secSize = 1 << u16(0x1E), miniSize = 1 << u16(0x20);
  const nFat = u32(0x2C), dirStart = u32(0x30), cutoff = u32(0x38), miniFatStart = u32(0x3C), nMiniFat = u32(0x40);
  let difatSec = u32(0x44), nDifat = u32(0x48);
  const END = 0xFFFFFFFE, FREE = 0xFFFFFFFF;
  const off = function (sid) { return (sid + 1) * secSize; };
  // FAT 섹터 번호 목록(머리 109개 + DIFAT 섹터 사슬)
  const fatSecs = [];
  for (let i = 0; i < 109 && fatSecs.length < nFat; i++) { const v = u32(0x4C + i * 4); if (v !== FREE) fatSecs.push(v); }
  for (let g = 0; nDifat > 0 && difatSec < END && g < 100000; g++, nDifat--) {
    const o = off(difatSec); if (o + secSize > u.length) break;
    for (let i = 0; i < secSize / 4 - 1 && fatSecs.length < nFat; i++) { const v = u32(o + i * 4); if (v !== FREE) fatSecs.push(v); }
    difatSec = u32(o + secSize - 4);
  }
  const fat = [];
  fatSecs.forEach(function (s) { const o = off(s); for (let i = 0; i < secSize / 4; i++) fat.push(o + i * 4 + 4 <= u.length ? u32(o + i * 4) : FREE); });
  const chain = function (start, tbl) {
    const r = [];
    for (let s = start; s < END && s < tbl.length && r.length <= tbl.length; s = tbl[s]) r.push(s);
    return r;
  };
  const readChain = function (start, size, src, unit, tbl, base) {
    const out = new Uint8Array(size);
    let w = 0;
    const sids = chain(start, tbl);
    for (let k = 0; k < sids.length && w < size; k++) {
      const o = base(sids[k]), n = Math.min(unit, size - w, Math.max(0, src.length - o));
      if (n <= 0) break;
      out.set(src.subarray(o, o + n), w); w += n;
    }
    return w < size ? out.subarray(0, w) : out;
  };
  const readBig = function (start, size) { return readChain(start, size, u, secSize, fat, off); };
  // 디렉터리 항목(128바이트씩)
  const dirSids = chain(dirStart, fat), ents = [];
  dirSids.forEach(function (s) {
    const o0 = off(s);
    for (let k = 0; k < secSize / 128; k++) {
      const o = o0 + k * 128; if (o + 128 > u.length) return;
      const nl = u16(o + 0x40);
      ents.push({ name: tcUtf16le_(u, o, o + Math.min(64, Math.max(0, nl - 2))), type: u[o + 0x42],
        left: u32(o + 0x44), right: u32(o + 0x48), child: u32(o + 0x4C), start: u32(o + 0x74), size: u32(o + 0x78) });
    }
  });
  if (!ents.length || ents[0].type !== 5) return null;
  // 경로 붙이기 — 형제는 좌우 나무, 하위는 child
  const paths = {}, seen = {};
  const walk = function (id, prefix) {
    const st = [id];
    while (st.length) {
      const e = st.pop();
      if (e >= ents.length || seen[e]) continue;
      seen[e] = 1;
      const d = ents[e], p = prefix + d.name;
      paths[p] = d;
      st.push(d.left, d.right);
      if (d.type === 1) walk(d.child, p + '/');
    }
  };
  walk(ents[0].child, '');
  const root = ents[0];
  let mini = null, miniFat = null;
  return {
    paths: paths,
    read: function (path) {
      const d = paths[path];
      if (!d || d.type !== 2) return null;
      if (d.size < cutoff) { // 작은 스트림은 미니 스트림(루트 항목의 스트림) 안에 64바이트 단위로
        if (!mini) {
          mini = readBig(root.start, root.size);
          miniFat = [];
          const mb = readBig(miniFatStart, nMiniFat * secSize);
          for (let i = 0; i + 4 <= mb.length; i += 4) miniFat.push((mb[i] | (mb[i + 1] << 8) | (mb[i + 2] << 16) | (mb[i + 3] << 24)) >>> 0);
        }
        return readChain(d.start, d.size, mini, miniSize, miniFat, function (s) { return s * miniSize; });
      }
      return readBig(d.start, d.size);
    }
  };
}

// raw deflate 풀기(zlib 머리 없음 — GAS Utilities에는 없음). 저장·고정 허프만·동적 허프만 블록
function tcInflateRaw_(src) {
  let out = new Uint8Array(Math.max(4096, src.length * 4)), op = 0;
  let pos = 0, buf = 0, cnt = 0, over = 0;
  const need = function (n) {
    while (cnt < n) {
      if (pos < src.length) buf |= src[pos++] << cnt;
      else if (++over > 8) throw new Error('hwp 압축 자료가 끝에서 잘림');
      cnt += 8;
    }
  };
  const bits = function (n) { need(n); const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v; };
  const room = function (n) { if (op + n > out.length) { const b = new Uint8Array(Math.max(out.length * 2, op + n)); b.set(out.subarray(0, op)); out = b; } };
  // 부호 길이 → 빠른 찾기표(낮은 비트부터 읽은 값 → 기호<<4 | 길이)
  const build = function (lens) {
    let max = 0; lens.forEach(function (l) { if (l > max) max = l; });
    if (!max) return { tbl: new Int32Array(2), max: 1 };
    const blc = new Array(16).fill(0); lens.forEach(function (l) { if (l) blc[l]++; });
    const next = new Array(16).fill(0); let code = 0;
    for (let b = 1; b <= 15; b++) { code = (code + blc[b - 1]) << 1; next[b] = code; }
    const tbl = new Int32Array(1 << max).fill(-1);
    lens.forEach(function (l, sym) {
      if (!l) return;
      let c = next[l]++, r = 0;
      for (let k = 0; k < l; k++) { r = (r << 1) | (c & 1); c >>= 1; }
      for (let j = r; j < (1 << max); j += (1 << l)) tbl[j] = (sym << 4) | l;
    });
    return { tbl: tbl, max: max };
  };
  const sym = function (h) {
    need(h.max);
    const v = h.tbl[buf & ((1 << h.max) - 1)];
    if (v < 0) throw new Error('hwp 압축 부호가 잘못됨');
    const l = v & 15; buf >>>= l; cnt -= l;
    return v >> 4;
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let fixL = null, fixD = null, last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) { // 저장 블록 — 바이트 경계로 맞춘 뒤 길이만큼 그대로
      bits(cnt & 7);
      const len = bits(16); bits(16);
      room(len);
      let k = 0;
      while (cnt >= 8 && k < len) { out[op++] = bits(8); k++; }
      if (pos + (len - k) > src.length) throw new Error('hwp 압축 저장 블록이 잘림');
      out.set(src.subarray(pos, pos + len - k), op); op += len - k; pos += len - k;
      continue;
    }
    let hl, hd;
    if (type === 1) {
      if (!fixL) {
        const l = []; for (let i = 0; i < 288; i++) l.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8);
        fixL = build(l); fixD = build(new Array(30).fill(5));
      }
      hl = fixL; hd = fixD;
    } else if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
      const cl = new Array(19).fill(0);
      for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
      const ch = build(cl), lens = [];
      while (lens.length < nl + nd) {
        const s = sym(ch);
        if (s < 16) lens.push(s);
        else if (s === 16) { if (!lens.length) throw new Error('hwp 압축 부호 길이 잘못됨'); const pv = lens[lens.length - 1]; for (let r = bits(2) + 3; r > 0; r--) lens.push(pv); }
        else if (s === 17) { for (let r = bits(3) + 3; r > 0; r--) lens.push(0); }
        else { for (let r = bits(7) + 11; r > 0; r--) lens.push(0); }
      }
      hl = build(lens.slice(0, nl)); hd = build(lens.slice(nl, nl + nd));
    } else throw new Error('hwp 압축 블록 형식이 잘못됨');
    for (;;) {
      const s = sym(hl);
      if (s < 256) { room(1); out[op++] = s; continue; }
      if (s === 256) break;
      const li = s - 257; if (li >= 29) throw new Error('hwp 압축 길이 부호가 잘못됨');
      const len = LB[li] + bits(LE[li]);
      const di = sym(hd); if (di >= 30) throw new Error('hwp 압축 거리 부호가 잘못됨');
      const dist = DB[di] + bits(DE[di]);
      if (dist > op) throw new Error('hwp 압축 거리가 앞을 넘음');
      room(len);
      for (let k = 0; k < len; k++, op++) out[op] = out[op - dist];
    }
  }
  return out.subarray(0, op);
}

// 파워포인트(pptx) — 구글 프레젠테이션으로 바꿔 상자 글자를 읽는다
function tcPptxText_(fileId) {
  const cp = Drive.Files.copy(tcTmpMeta_({ name: '_ppt_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.presentation' }), fileId, { fields: 'id' });
  try {
    return SlidesApp.openById(cp.id).getSlides().map(function (sl, i) {
      return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n');
    }).join('\n');
  } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
}

// [2026.10.15 1단계 ①] 표 계산기는 모든 시트·모든 줄을 읽는다(예전: 앞 3시트·200줄에서 말없이 잘림). 빈 칸·빈 줄은 뺀다.
function tcSheetText_(ss, keepCols) {
  return ss.getSheets().map(function (sh) {
    // [2026.10.18 정밀분석 원인2] keepCols — 빈 칸도 자리를 지킨다(끝쪽 빈 칸만 뗌). 통장 엑셀은 "찾으신금액/맡기신금액" 중 한 칸이 비어 있어
    //  빈 칸을 지우면 출금·입금·잔액 칸이 한 칸씩 당겨졌다(고객E 피상속인·고객BF·고객C·고객O 엑셀 통장). 메모로 읽는 글(기본)은 예전대로 빈 칸을 뺀다
    return sh.getName() + '\n' + sh.getDataRange().getDisplayValues().map(function (r) {
      if (!keepCols) return r.filter(String).join('\t');
      var e = r.length; while (e > 0 && !String(r[e - 1]).trim()) e--;
      return e ? r.slice(0, e).map(function (v) { return String(v).replace(/[\t\r\n]+/g, ' '); }).join('\t') : '';
    }).filter(String).join('\n');
  }).join('\n\n');
}

// [2026.10.18 정밀분석 원인2] 표 계산기(엑셀·구글 시트)를 칸 자리를 지킨 글로 — 통장 표 정리(caseProcTableBankDocs_)용. 메모 글(tc_docText_)과 기억을 따로 둔다.
//  비싼 변환(엑셀 → 구글 시트)은 통장으로 보이는 파일에서만 한 번 하고 영구 기억에 남긴다
// [2026.10.18 1번 세션 — 최대 수집] 엑셀을 글로 바꾸는 김에(같은 변환, 추가 비용 없음) 칸 자리를 지킨 표 글도 기억에 남긴다 — 사실 목록(cpfSheetRows_)이
//  통장이 아닌 표(임대 현황·지분표·분배표 등)도 한 줄 = 사실 한 건으로 읽게. 이미 있으면 그대로 둔다
function tcSheetGridKeep_(f, ss) {
  try {
    if (!f || !f.modified) return;
    const key = 'ocrgrid1_' + f.id + '_' + f.modified;
    if (tcOcrStoreGet_(key) !== null) return;
    const g = String(tcSheetText_(ss, true) || '').slice(0, 400000);
    tcOcrStorePut_(key, g);
    if (g.length <= 30000) { try { CacheService.getScriptCache().put(key, g, 21600); } catch (e) {} }
  } catch (e) {}
}

// [2026.10.16] 정답지 점검이 증빙 단계(글자인식 한도 있음)를 마친 뒤에는 새 글자인식을 하지 않게 하는 스위치 — 서류가 한도보다 많은 사건(고객A 299개)은
//  그 뒤 상속 사실 정리·메모 읽기가 넘친 서류를 하나씩 새로 글자인식해 서버 6분 한도를 넘겼다. 기억에 있는 글자는 그대로 쓴다.
var TC_NO_NEW_OCR_ = false;

// [2026.10.18 3번 세션] 서버 글자인식 일괄(cpOcrBatch_) 안에서만 켜는 스위치 — 오래 걸리는 새 읽기(PDF 그림 쪽 보충·zip 풀어 읽기)는 일괄에서만 한다.
//  사이드바(사건처리)에서 기억 없는 PDF마다 그림 쪽 보충으로 최대 25초가 늘던 것을 막는다(세무사님 실사용). 사이드바는 일괄이 남긴 기억을 그대로 쓴다
var TC_BATCH_READ_ = false;

// [2026.10.18 정밀분석 14] 글자 상한에서 잘린 표시 · 통장 거래내역으로 보이는 글(머리의 거래내역·입출금·계좌번호 낱말 + 날짜 줄 50개 이상)
var TC_TEXT_CUT_MARK_ = '[⚠ 글자 상한';

function tcLooksBankText_(t) {
  t = String(t || '');
  if (t.length <= 60000 || !/거\s*래\s*내\s*역|입\s*출\s*금|계\s*좌\s*번\s*호|예\s*금\s*주|거\s*래\s*일\s*시|찾\s*으\s*신\s*금\s*액|맡\s*기\s*신\s*금\s*액|출\s*금\s*액|입\s*금\s*액/.test(t.slice(0, 5000))) return false;
  return (t.slice(0, 60000).match(/(?:19|20)\d{2}[.\-/]\s?\d{1,2}[.\-/]\s?\d{1,2}/g) || []).length >= 50;
}

var TC_EXT_MIME_ = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', csv: 'text/csv', txt: 'text/plain' };

function tcMimeFix_(f) {
  if (!f || typeof f !== 'object') return f;
  const mt = String(f.mimeType || ''), ext = (/\.([a-z0-9]{2,5})$/i.exec(String(f.name || '')) || [])[1];
  const want = ext && TC_EXT_MIME_[ext.toLowerCase()];
  if (!want || mt === want || /^application\/vnd\.google-apps\./.test(mt)) return f;
  const known = /spreadsheetml|ms-excel|wordprocessingml|msword|presentationml|^application\/pdf$|^image\/|^text\//.test(mt);
  return known ? f : Object.assign({}, f, { mimeType: want, mimeOrig: mt });
}

function tc_docText_(f) {
  // [2026-12-23 GAS 전면 재검토] 파일 형식표가 이름과 안 맞으면(한컴 오피스·휴대폰이 올린 엑셀 「application/haansoftxlsx」·「application/octet-stream」)
  //  어느 읽는 길에도 안 걸려 글자 0 — 12-22 「친척 도움금액 정리.xlsx」를 넥스가 못 읽고 「사진·스캔이면 글자인식 뒤에」로 거절됨. 이름 끝(확장자)으로 형식을 바로잡는다
  f = tcMimeFix_(f);
  // [2026.10.17] 묶음 파일을 서류별로 나눈 구간(caseProcBundleParts_ — id "원본ID#s시작-끝")은 원본 글자의 그 부분
  //  (거래 서류는 떨어진 구간 여럿을 "시작-끝_시작-끝"으로 — 이어서 붙인다)
  const vm = /^(.+)#s(\d+-\d+(?:_\d+-\d+)*)$/.exec(String((f && f.id) || ''));
  if (vm) {
    const pt = tc_docText_({ id: vm[1], name: f.bundleOf || f.name, mimeType: f.mimeType, modified: f.modified });
    return pt ? vm[2].split('_').map(function (rg) { const q = rg.split('-'); return String(pt).slice(Number(q[0]), Number(q[1])); }).join('\n') : pt;
  }
  // 쪽마다 나뉜 파일을 이어 붙인 한 서류(caseProcJoinPages_ — id "m#ID1+ID2+…") — 쪽 순서대로 글자를 잇는다(한 쪽이라도 아직 글자가 없으면 빈 글자)
  if (/^m#/.test(String((f && f.id) || ''))) {
    const ts = String(f.id).slice(2).split('+').map(function (s) { const q = s.split('~'); return tc_docText_({ id: q[0], name: f.name, mimeType: 'application/pdf', modified: Number(q[1]) || '' }); });
    return ts.every(function (x) { return x; }) ? ts.join('\n') : '';
  }
  const cache = CacheService.getScriptCache();
  // 표 계산기만 기억 이름을 바꿔 새 규칙(모든 시트)으로 다시 읽게 한다 — 다른 서류의 글자인식 기억은 그대로 쓴다
  const sheetLike = /spreadsheet|ms-excel/.test(String(f.mimeType || ''));
  const key = (sheetLike ? 'ocrtxt3_' : 'ocrtxt_') + f.id + '_' + (f.modified || '');
  const hit = cache.get(key);
  if (hit !== null && !(TC_BATCH_READ_ && TC_ZIP_FAIL_RE_.test(hit))) return hit; // [2026.10.19 3번 세션] 압축 풀기 실패 글은 일괄에서 캐시도 건너뜀
  let text = '';
  const mt = String(f.mimeType || '');
  const fname = String(f.name || '');
  // 비싼 변환(글자인식·엑셀·한글·파워포인트)은 영구 기억에서 먼저 찾는다(수정시각이 같을 때만)
  const isZip = /\.zip$/i.test(fname) || /^application\/(x-)?zip(-compressed)?$/.test(mt); // [2026.10.18 3번 세션] 압축 파일 안 서류도 읽는다(tcZipText_)
  const costly = !!f.modified && (/pdf|^image\/|officedocument|msword|spreadsheetml|ms-excel/.test(mt) || /\.(hwpx|hwp|pptx)$/i.test(fname) || isZip); // [2026.10.18 1번 세션] 옛 한글 hwp도 영구 기억
  // [2026.10.19 3번 세션] 압축 파일의 "풀지 못함" 기억(이름이 CP949라 풀기에 실패하던 때 남은 것)은 일괄 안에서 다시 읽는다 — 비밀번호 걸림 기억은 그대로 씀
  let zipRetry = false;
  if (costly) { const st = tcOcrStoreGet_(key); if (st !== null && isZip && TC_BATCH_READ_ && TC_ZIP_FAIL_RE_.test(st)) zipRetry = true; else if (st !== null) { try { cache.put(key, st, 21600); } catch (e) {} return st; } }
  if (costly && TC_NO_NEW_OCR_) return '';
  if (/\.hwpx$/i.test(fname)) text = tcHwpxText_(f.id);
  else if (isZip) { if (!TC_BATCH_READ_) return null; text = tcZipText_(f, Date.now() + 60000); } // 일괄에서만 풀어 읽음(1분까지, 남은 안쪽 파일은 다음 번에 — 안쪽 글은 하나씩 기억). 사이드바는 예전처럼 "글자로 못 바꿈"
  else if (/\.hwp$/i.test(fname)) text = tcHwpText_(f.id); // [2026.10.18 1번 세션] 옛 한글 hwp — 이진 파일을 직접 풀어 읽는다(토큰 0)
  else if (/presentationml/.test(mt) || /\.pptx$/i.test(fname)) text = tcPptxText_(f.id);
  else if (mt === 'application/vnd.google-apps.document') text = DocumentApp.openById(f.id).getBody().getText();
  else if (mt === 'application/vnd.google-apps.spreadsheet') {
    const ss = SpreadsheetApp.openById(f.id);
    text = tcSheetText_(ss);
    tcSheetGridKeep_(f, ss);
  }
  // [2026.10.18 3번 세션 재점검 6] 구글 프레젠테이션(.gslides 자문보고서 등)·rtf(심판청구서)·html(태그째 읽히던 것)·mmd·url — 예전엔 못 읽거나 태그째
  else if (mt === 'application/vnd.google-apps.presentation') text = SlidesApp.openById(f.id).getSlides().map(function (sl, i) { return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n'); }).join('\n');
  else if (/\.rtf$/i.test(fname) || /rtf/.test(mt)) {
    const cp = Drive.Files.copy(tcTmpMeta_({ name: '_rtf_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), f.id, { fields: 'id' });
    try { text = DocumentApp.openById(cp.id).getBody().getText(); } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  else if (/html/.test(mt) || /\.html?$/i.test(fname)) {
    text = DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<\/t[dh]>/gi, '\t').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  }
  else if (/^text\/|json|csv|markdown/.test(mt) || /\.(mmd|url|txt|csv|md)$/i.test(fname)) { const b = DriveApp.getFileById(f.id).getBlob(); text = b.getDataAsString('UTF-8'); if (text.indexOf('�') !== -1) text = b.getDataAsString('MS949'); } // 옛 한국어 인코딩 글도
  else if (/pdf|^image\/|officedocument\.wordprocessingml|msword/.test(mt)) {
    Utilities.sleep(800);
    try { text = ocrFileText_(f.id, f.modified ? 'ocrtbl1_' + f.id + '_' + f.modified : ''); }
    catch (e) {
      // [2026.10.18 3번 세션] 너무 큰 사진(고객Q 「고객Q 관계인1.jpg」 13MB — "Request Too Large")은 드라이브 축소본(긴 변 3,000점)으로 읽는다. 글자 크기는 충분
      if (!/^image\//.test(mt) || !/Too Large|too large|크기/.test(String(e && e.message || e))) throw e;
      text = tcOcrBigImage_(f.id);
    }
    // [2026.10.18 3번 세션] 글자층 PDF 속 스캔 그림 쪽 보충 — 일괄 안에서만(1분까지, 남은 쪽은 ⚠ 줄로 남기고 일괄 뒷단계가 이어서). 사이드바에서는 하지 않는다
    if (/pdf/.test(mt) && TC_BATCH_READ_) { try { text = tcPdfImgFill_(f.id, text, Date.now() + 60000); } catch (e) {} }
  }
  // [2026.10.15 1:1] 엑셀(.xlsx·.xls) — 구글 시트로 바꿔 읽는다(세무사님: "폴더 안 파일은 스펀지처럼 다 흡수" — 상담 메모 엑셀을 말없이 건너뛰던 문제)
  else if (/spreadsheetml|ms-excel/.test(mt)) {
    // 형식표가 틀린 파일(한컴 「haansoftxlsx」 등)은 드라이브가 그대로 변환하지 못할 수 있어 바른 형식표를 붙인 사본으로 변환
    const cp = f.mimeOrig ? Drive.Files.create(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), DriveApp.getFileById(f.id).getBlob().setContentType(f.mimeType), { fields: 'id' })
      : Drive.Files.copy(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), f.id, { fields: 'id' });
    try {
      const ss = SpreadsheetApp.openById(cp.id); text = tcSheetText_(ss);
      // [2026.10.18 3번 세션] 같은 변환에서 칸 자리 지킨 표 글(tcSheetGridText_와 같은 기억)도 남긴다 — 통장 말고도 임대 현황·지분표 등
      //  빈 칸을 지우면 칸이 한 칸씩 당겨진다. 변환을 한 번 더 하지 않게 여기서 함께
      if (f.modified) { const gk = 'ocrgrid1_' + f.id + '_' + f.modified; if (tcOcrStoreGet_(gk) === null) tcOcrStorePut_(gk, String(tcSheetText_(ss, true) || '').slice(0, 400000)); }
    }
    finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  else return null; // 압축파일 등은 글자로 못 바꿈
  // [2026.10.11] 글자는 잘라 쓰기 전 전체(최대 6만 자)를 기억 — 서류 자동정리 규칙은 여러 장짜리 등기부·초본 전체가 필요하다
  // [2026.10.18 정밀분석 14] 통장 거래내역(거래 줄 서류)은 끝까지 읽는다(상한 40만 자) — 6만 자에서 잘려 고객S 국민은행 127쪽 중 앞 20쪽·기업은행 앞 23쪽만 읽혀
  //  불복 대사표 50줄 중 2020~2024년 약 40줄이 "통장에 없음"이 됐다. 그 밖의 서류도 잘렸으면 끝에 표시를 남겨 정리 결과에 ⚠로 밝힌다(말없이 자르지 않음)
  // [2026.10.18 3번 세션 재점검 6] 그 밖의 서류도 6만 자 → 20만 자(긴 감정평가서·심판청구 붙임서류가 뒤쪽을 잃었다). 잘리면 여전히 표시를 남김
  { const full = String(text || ''), cap = tcLooksBankText_(full) || isZip ? 400000 : 200000; text = full.length > cap ? full.slice(0, cap) + '\n' + TC_TEXT_CUT_MARK_ + ' ' + cap + '자에서 잘림 — 뒤쪽 ' + (full.length - cap) + '자는 못 읽음(서류를 기간·쪽으로 나눠 넣어 주세요)]' : full; }
  if (isZip && text.indexOf(TC_ZIP_LEFT_) !== -1) return text; // 덜 읽은 압축 파일은 기억에 굳히지 않는다 — 다음 번에 남은 안쪽 파일부터 이어서
  if (isZip && TC_ZIP_FAIL_RE_.test(text)) return text; // [2026.10.19 3번 세션] 풀기 실패도 굳히지 않는다(고친 뒤 다시 읽게) — 비밀번호 걸림은 굳힘
  try { cache.put(key, text, 21600); } catch (e) {}
  if (costly) { if (zipRetry) tcOcrStoreSet_(key, text); else tcOcrStorePut_(key, text); }
  return text;
}

// =========================================================
// [2026.10.17 세무사님 원칙 — 모든 서류는 내용 항목별로] 통장 거래내역을 거래 한 줄씩(날짜·시각·구분·적요/상대방·출금·입금·잔액)
//  서식: ① 구분자 표 — 국민은행 계좌거래내역 .txt("No|거래일시|보낸분/받는분|출금액(원)|입금액(원)|잔액(원)|…")·CSV: 머리줄의 칸 이름으로 칸을 정함
//        ② 은행 출력물·앱 목록 화면 — 머리글 "거래일시 구분 적요 입금액 출금액 잔액": 날짜마다 한 줄, 금액 순서 = 머리글 순서
//        ③ 앱 거래내역조회 화면 — "2025.01.04(토)" 날짜 줄 아래 시각 줄마다 한 거래(적요 → ±금액원 → 잔액원)
//  줄마다 잔액 검산(앞 거래 잔액 − 출금 + 입금 = 이 줄 잔액 — 최신순·오래된순 중 더 많이 맞는 쪽)으로 출금·입금을 확인한다.
//  글자인식이 줄·칸 순서를 섞어 금액 짝이 불확실하면 그 줄은 짝확인필요로 남긴다(금액을 지어내지 않음).
//  맞춘 서류: 고객Q "취득 중개수수료 계좌거래"·"물막이공사 계좌입금" PDF와 지출 사진, 고객S 국민은행 계좌거래내역 .txt
//  돌려주는 것: banktx { 거래: [{ 날짜, 시각, 구분, 내용, 적요, 출금액, 입금액, 금액, 잔액, 입금(true/false/null), 잔액검산, 짝확인필요 }], 통장목록: true }
// =========================================================
var BANK_STMT_NAME_RE_ = /(신한|국민|KB|우리|하나|농협|NH|기업|IBK|SC제일|씨티|카카오|토스|케이|수협|부산|대구|경남|광주|전북|제주|새마을|신협|우체국)\s*(은행|뱅크)/;

// =========================================================
// [2026.10.10] 은행·증권 거래내역(엑셀·CSV) 자동 정리 — 토큰 0, 글자인식 안 씀
// 세무사님: 통장 스캔본은 오류 위험이 커서 엑셀로 검토하는 게 낫다 → 은행에서 받은 엑셀·CSV만 다루고, 모든 줄을 잔액으로 검산해 오류를 숨기지 않는다.
// 표본 114개 파일(계좌 218개·거래 44,561줄)로 맞춤: 197개 계좌 전 줄 일치, 불일치 49줄은 사무소 편집본·은행 원본의 실제 이상 줄.
// =========================================================
// ---- 은행·증권 거래내역(엑셀·CSV) 정리 — 토큰 0, 글자인식(OCR) 안 씀, ES5 ----
// 오류 0 원칙: 모든 줄을 "앞 줄 잔액 - 출금 + 입금 = 이번 줄 잔액"으로 검산하고, 안 맞는 줄은 숨기지 않고 ⚠로 드러낸다.
// 판단(증여·상속 해당 여부)은 하지 않고 거르기·합계만 한다.
var BANK_COL_ = {
  date: /^(거래일시|거래일자|거래일|일자|거래날짜|날짜|일시|기산일자|거래일자시간)$/,
  time: /^(시간|거래시간|처리시각|처리시간)$/,
  out: /^(출금|출금액|출금금액|찾으신금액|찾은금액|지급|지급액|지급금액|지급\(원\)|출금\(원\)|인출금액|찾으신금액\(원\))$/,
  inn: /^(입금|입금액|입금금액|맡기신금액|맡긴금액|입금\(원\)|맡기신금액\(원\))$/,
  amt: /^(거래금액|금액|거래금액\(원\))$/,
  type: /^(구분|거래구분|입출금구분|입지구분|입출구분)$/,
  bal: /^(잔액|거래후잔액|남은금액|표면잔액|잔고|거래후잔액\(원\)|잔액\(원\)|거래후\s*잔액)$/,
  cp: /^(상대계좌예금주명|의뢰인\/수취인|의뢰인|수취인|받는분|보낸분|보낸분\/받는분|받는분\/보낸분|기재내용|상대방|상대예금주)$/,
  desc: /^(적요|거래내용|내용|기록사항|거래기록사항|거래메모|메모|적요\(의뢰인등\)|비고)$/,
  acct: /^(계좌|계좌번호)$/,
  // "은행명"은 대개 이체 상대 은행(국민 상속조회 서식) — 계좌 은행으로 쓰면 한 계좌가 여러 조각으로 갈린다
  bank: /^(은행|금융기관|기관)$/,
  branch: /^(거래점|취급점|거래점명|처리점|점)$/
};

// 머리글 비교용 — 띄어쓰기와 단위 꼬리("(원)", "(₩)")를 떼고 본다(국민은행 "출금액(원)" 등)
function bankHdrKey_(v) { return bankCell_(v).replace(/\s+/g, '').replace(/\((?:원|₩|KRW|천원)\)$/, ''); }

function bankCell_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }

function bankNum_(v) {
  var s = bankCell_(v).replace(/[,원₩\s]/g, '');
  if (s === '' || s === '-') return null;
  if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
  // 엑셀이 큰 금액을 "2.1136431E7"처럼 지수로 저장하기도 한다
  return /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s) ? Number(s) : NaN;
}

// 날짜 → "yyyy-MM-dd HH:mm:ss"(정렬 가능한 글자). 엑셀 일련번호(45123.5)도 받는다.
function bankDate_(v, t) {
  var s = bankCell_(v), m;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    var n = Number(s), d = new Date(Date.UTC(1899, 11, 30) + Math.round(n * 86400000));
    s = d.toISOString().replace('T', ' ').slice(0, 19);
  }
  m = /(\d{4})[.\-\/년\s]*(\d{1,2})[.\-\/월\s]*(\d{1,2})일?(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s) || /^(\d{4})(\d{2})(\d{2})(?:\s*(\d{2}):?(\d{2}):?(\d{2})?)?$/.exec(s);
  // 두 자리 연도("16-05-27") — 칸 전체가 날짜 모양일 때만
  if (!m) { var y2 = /^(\d{2})[.\-\/](\d{2})[.\-\/](\d{2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s); if (y2) { var yy = Number(y2[1]); m = [y2[0], (yy <= (new Date().getFullYear() % 100) ? '20' : '19') + y2[1], y2[2], y2[3], y2[4], y2[5], y2[6]]; } }
  if (!m) return '';
  var pad = function (x) { return ('0' + (x || 0)).slice(-2); };
  var hh = m[4], mi = m[5], ss = m[6];
  if (!hh && t) { var tm = /(\d{1,2}):?(\d{2}):?(\d{2})?/.exec(bankCell_(t)); if (tm) { hh = tm[1]; mi = tm[2]; ss = tm[3]; } }
  return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]) + (hh ? ' ' + pad(hh) + ':' + pad(mi) + ':' + pad(ss) : '');
}

function bankFindHeader_(rows) {
  var best = -1, bestScore = 0;
  for (var i = 0; i < Math.min(rows.length, 40); i++) {
    var sc = 0, hasBal = false, hasDate = false;
    (rows[i] || []).forEach(function (c) {
      var k = bankHdrKey_(c);
      Object.keys(BANK_COL_).forEach(function (f) { if (BANK_COL_[f].test(k)) { sc++; if (f === 'bal') hasBal = true; if (f === 'date') hasDate = true; } });
    });
    if (hasBal && hasDate && sc > bestScore) { bestScore = sc; best = i; }
  }
  return best;
}

// 머리글 위 계좌정보(은행·계좌·예금주·조회기간)
function bankMeta_(rows, upto) {
  var meta = {}, txt = rows.slice(0, Math.max(upto, 0)).map(function (r) { return (r || []).map(bankCell_).filter(function (x) { return x; }).join(' '); }).join('\n');
  var m = /(?:계좌번호|계좌)\s*[:：]?\s*([\d-]{8,20})/.exec(txt); if (m) meta.계좌 = '…' + m[1].replace(/\D/g, '').slice(-4);
  m = /(?:예금주|성명|고객명)\s*[:：]?\s*([가-힣()]{2,20})/.exec(txt); if (m) meta.예금주 = m[1];
  m = /((?:19|20)\d{2}[.\-\/]\d{1,2}[.\-\/]\d{1,2})\s*~\s*((?:19|20)\d{2}[.\-\/]\d{1,2}[.\-\/]\d{1,2})/.exec(txt); if (m) meta.조회기간 = bankDate_(m[1]) + ' ~ ' + bankDate_(m[2]);
  m = /([가-힣]{2,8}(?:은행|증권|금고|투자증권|농협|수협|신협|우체국))/.exec(txt); if (m) meta.은행 = m[1];
  return meta;
}

// 머리글이 없는 시트 — 날짜 칸 + 세 숫자 칸(출금·입금·잔액)을 잔액 검산이 가장 많이 맞는 조합으로 찾는다
function bankGuessCols_(rows) {
  var sample = rows.filter(function (r) { return r && r.some(function (c) { return /^(19|20)\d{2}[.\-\/]\d{2}[.\-\/]\d{2}/.test(bankCell_(c)); }); }).slice(0, 400);
  if (sample.length < 3) return null;
  var w = Math.max.apply(null, sample.map(function (r) { return r.length; })), dateCol = -1;
  for (var c = 0; c < w && dateCol < 0; c++) if (sample.every(function (r) { return /^(19|20)\d{2}/.test(bankCell_(r[c])); })) dateCol = c;
  if (dateCol < 0) return null;
  var numCols = [];
  for (c = 0; c < w; c++) if (c !== dateCol && sample.every(function (r) { var n = bankNum_(r[c]); return n === null || !isNaN(n); }) && sample.some(function (r) { return bankNum_(r[c]); })) numCols.push(c);
  // 여러 은행 계좌를 날짜순으로 섞어 둔 시트 — 은행 이름 칸이 있으면 은행별로 나눠 검산
  var bankCol;
  for (c = 0; c < w && bankCol === undefined; c++) if (c !== dateCol && sample.filter(function (r) { return /(은행|증권|농협|수협|금고|신협|우체국)/.test(bankCell_(r[c])); }).length >= sample.length * 0.8) bankCol = c;
  var best = null, rev = sample.slice().reverse();
  // 은행 칸이 상대은행일 수도 있으므로 "나눠서"와 "한 계좌로" 둘 다, 정순·역순(최신순) 둘 다 시험해 가장 잘 맞는 것을 고른다
  [undefined, bankCol].forEach(function (bc, bi) { if (bi === 1 && bankCol === undefined) return; [sample, rev].forEach(function (S) {
  numCols.forEach(function (o) { numCols.forEach(function (i) { numCols.forEach(function (b) {
    if (o === i || i === b || o === b) return;
    var ok = 0, last = {}, tot = 0;
    for (var k = 0; k < S.length; k++) {
      var key = bc !== undefined ? bankCell_(S[k][bc]) : '_', p = last[key], cur = bankNum_(S[k][b]), oo = bankNum_(S[k][o]) || 0, ii = bankNum_(S[k][i]) || 0;
      if (p !== undefined) { tot++; if (p !== null && cur !== null && Math.abs(p - oo + ii - cur) < 0.5) ok++; }
      last[key] = cur;
    }
    if (tot && (!best || ok / tot > best.ok / best.tot)) best = { ok: ok, tot: tot, date: dateCol, out: o, inn: i, bal: b, bank: bc };
  }); }); }); }); });
  return best && best.tot && best.ok >= best.tot * 0.9 ? best : null;
}

function bankParseRows_(rows) {
  rows = (rows || []).map(function (r) { return (r || []).map(bankCell_); });
  var r = { 종류: '거래내역(엑셀)', 계좌들: [], 경고: [] };
  var hi = bankFindHeader_(rows), col = {}, guessed = false;
  if (hi >= 0) {
    rows[hi].forEach(function (c, idx) {
      var k = bankHdrKey_(c);
      Object.keys(BANK_COL_).forEach(function (f) { if (col[f] === undefined && BANK_COL_[f].test(k)) col[f] = idx; else if (f === 'desc' && col.desc !== undefined && col.desc !== idx && col.desc2 === undefined && BANK_COL_.desc.test(k)) col.desc2 = idx; }); // [2026.10.18] 적요 칸이 둘이면(농협 "거래내용"+"기록사항" — 받는 사람 이름은 기록사항) 둘째도 남긴다
    });
  } else {
    var g = bankGuessCols_(rows);
    if (!g) { r.경고.push('거래내역 표(거래일·입출금·잔액 칸)를 찾지 못함 — 은행에서 받은 원본 엑셀인지 확인'); r.거래내역아님 = true; return r; }
    col = { date: g.date, out: g.out, inn: g.inn, bal: g.bal }; if (g.bank !== undefined) col.bank = g.bank; guessed = true; hi = -1;
    r.경고.push('머리글이 없는 시트 — 잔액 검산이 맞는 칸 조합(출금·입금·잔액)으로 칸을 정함');
  }
  if (col.bal === undefined || (col.out === undefined && col.inn === undefined && col.amt === undefined)) { r.경고.push('입출금·잔액 칸을 찾지 못함'); r.거래내역아님 = true; return r; }
  // [2026.10.18 정밀분석 원인2] "상대은행 | 계좌번호"처럼 상대 은행 칸 바로 뒤의 계좌번호는 상대방 계좌 — 내 계좌 칸으로 쓰면 거래가 상대 계좌마다 다른 통장으로 쪼개졌다(고객B 우체국.xlsx)
  if (hi >= 0 && col.acct !== undefined && col.acct > 0 && /상대|받는|보낸|입금은행|출금은행|연동/.test(bankHdrKey_(rows[hi][col.acct - 1]))) { col.cpAcct = col.acct; delete col.acct; }
  var meta = bankMeta_(rows, hi);
  // 거래 줄 모으기
  var tx = [], curAcct = meta.계좌 || '';
  for (var i = hi + 1; i < rows.length; i++) {
    var row = rows[i], d = bankDate_(row[col.date], col.time !== undefined ? row[col.time] : '');
    if (!d) {
      // 여러 계좌를 위아래로 이어 붙인 시트 — 날짜 없는 줄에 계좌번호가 나오면 거기서 새 계좌가 시작된다
      var am = /(\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,3})?)/.exec(row.join(' '));
      if (am && col.acct === undefined) curAcct = am[1];
      continue; // 합계·빈 줄·소계
    }
    var o = col.out !== undefined ? bankNum_(row[col.out]) : null, n = col.inn !== undefined ? bankNum_(row[col.inn]) : null;
    if (col.out === undefined && col.inn === undefined && col.amt !== undefined) {
      var a = bankNum_(row[col.amt]), ty = col.type !== undefined ? row[col.type] : '';
      // 구분 칸이 비어 있으면 같은 줄의 다른 칸에서 "입금/출금/지급" 낱말을 찾는다(사무소가 칸을 옮긴 정리본)
      if (!/입금|맡|출금|지급|찾|인출|^입$|^출$/.test(ty)) { for (var q = 0; q < row.length; q++) if (q !== col.desc && /^(입금|출금|지급|입|출|맡김|찾음)$/.test(row[q])) { ty = row[q]; break; } }
      if (/입금|맡|^입$/.test(ty)) n = a; else if (/출금|지급|찾|^출$|인출/.test(ty)) o = a;
      else {
        // 구분 낱말이 없는 줄("결산이자"·"해지" 등) — 금액·잔액은 남겨 두고, 뒤 검산에서 잔액 차이가 금액과 정확히 같을 때만 방향을 정한다
        tx.push({ 줄: i + 1, 일시: d, 출금: 0, 입금: 0, 금액미정: isNaN(a) ? null : a, 잔액: bankNum_(row[col.bal]), 상대: col.cp !== undefined ? row[col.cp] : '', 적요: (col.desc !== undefined ? row[col.desc] : '') || ty,
          계좌: col.acct !== undefined ? row[col.acct] : curAcct, 은행: col.bank !== undefined ? row[col.bank] : (meta.은행 || ''), bad: a === null || isNaN(a) ? '입출금 구분을 읽지 못함: ' + ty : '' });
        continue;
      }
    }
    var b = bankNum_(row[col.bal]);
    tx.push({
      줄: i + 1, 일시: d, 출금: o || 0, 입금: n || 0, 잔액: b,
      상대: col.cp !== undefined ? row[col.cp] : '', 적요: col.desc !== undefined ? row[col.desc] : '', 적요2: col.desc2 !== undefined ? row[col.desc2] : '',
      계좌: col.acct !== undefined ? row[col.acct] : curAcct, 은행: col.bank !== undefined ? row[col.bank] : (meta.은행 || ''),
      bad: (isNaN(o) || isNaN(n) || (b !== null && isNaN(b))) ? '숫자가 아닌 금액 칸' : ''
    });
  }
  if (!tx.length) { r.경고.push('거래 줄이 없음'); r.거래내역아님 = true; return r; }
  // 계좌별로 나눠 검산(사무소가 여러 계좌를 한 시트에 모은 경우)
  var groups = {}, order = [];
  tx.forEach(function (t) { var k = (t.은행 || '') + '|' + (t.계좌 || ''); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(t); });
  order.forEach(function (k) {
    var g = groups[k];
    // 원래 순서(최신순일 수도)로 검산해 보고, 뒤집어서도 해 본 뒤 더 많이 맞는 쪽 — 같은 날 여러 건은 시각 정렬이 불완전하므로 날짜 정렬 대신 원래 줄 순서를 쓴다
    function check(list) {
      var bad = [], ok = 0;
      for (var j = 1; j < list.length; j++) {
        var p = list[j - 1], c = list[j];
        if (c.bad || p.bad || p.잔액 === null || c.잔액 === null || (c.금액미정 != null && !c.구분추정)) { bad.push(c); continue; }
        if (Math.abs(p.잔액 - c.출금 + c.입금 - c.잔액) < 0.5) ok++; else bad.push(c);
      }
      return { ok: ok, bad: bad };
    }
    // 같은 날 거래는 정리본에서 순서가 섞이기도 한다 — 숫자는 그대로 두고, 같은 날짜 안에서만 잔액이 이어지는 줄을 앞으로 당겨 순서를 바로잡는다
    function reorder(list) {
      // 정순·역순 두 번 시험하므로 줄 객체를 복사해 서로 영향이 없게
      list = list.map(function (t) { var o = {}; for (var kk in t) o[kk] = t[kk]; return o; });
      for (var j = 1; j < list.length; j++) {
        var p = list[j - 1], c = list[j];
        // 방향 미정 줄: 앞 잔액 ± 금액이 이번 잔액과 정확히 같으면 그 방향(금액과 잔액 차이가 같다는 것 자체가 검산)
        if (c.금액미정 != null && p.잔액 !== null && c.잔액 !== null) {
          if (Math.abs(p.잔액 + c.금액미정 - c.잔액) < 0.5) { c.입금 = c.금액미정; c.구분추정 = true; }
          else if (Math.abs(p.잔액 - c.금액미정 - c.잔액) < 0.5) { c.출금 = c.금액미정; c.구분추정 = true; }
        }
        // 잔액 칸이 빈 줄인데 앞 잔액을 전부 빼 가면 해지(잔액 0) — 계산으로 정확히 0일 때만 0으로 본다
        if (c.잔액 === null && !c.bad && p.잔액 !== null && Math.abs(p.잔액 - c.출금 + c.입금) < 0.5 && (c.출금 || c.입금)) { c.잔액 = 0; c.해지추정 = true; continue; }
        if (p.잔액 === null || c.잔액 === null || c.bad || p.bad) continue;
        if (Math.abs(p.잔액 - c.출금 + c.입금 - c.잔액) < 0.5) continue;
        var day = c.일시.slice(0, 10);
        for (var q = j + 1; q < list.length && list[q].일시.slice(0, 10) === day; q++) {
          var x = list[q];
          if (!x.bad && x.잔액 !== null && Math.abs(p.잔액 - x.출금 + x.입금 - x.잔액) < 0.5) { list.splice(q, 1); list.splice(j, 0, x); break; }
        }
      }
      return list;
    }
    var gF = reorder(g), gR = reorder(g.slice().reverse());
    var fw = check(gF), rv = check(gR), useRev = rv.ok > fw.ok, res = useRev ? rv : fw, list = useRev ? gR : gF;
    var badSet = {}; res.bad.forEach(function (x) { badSet[x.줄] = 1; });
    list.forEach(function (t) { if (badSet[t.줄] || t.bad) t.검산불일치 = true; });
    var acct = {
      은행: list[0].은행, 계좌: list[0].계좌 ? '…' + String(list[0].계좌).replace(/\D/g, '').slice(-4) : (meta.계좌 || ''),
      예금주: meta.예금주 || '', 조회기간: meta.조회기간 || (list[0].일시.slice(0, 10) + ' ~ ' + list[list.length - 1].일시.slice(0, 10)),
      거래: list, 검산줄수: list.length - 1, 불일치: res.bad.length + list.filter(function (t) { return t.bad && !badSet[t.줄]; }).length,
      최신순: useRev, 칸추정: guessed
    };
    acct.시작잔액 = list[0].잔액 - list[0].입금 + list[0].출금; acct.끝잔액 = list[list.length - 1].잔액;
    acct.입금합계 = list.reduce(function (s, t) { return s + t.입금; }, 0);
    acct.출금합계 = list.reduce(function (s, t) { return s + t.출금; }, 0);
    // 전체 검산: 시작잔액 + 입금합계 - 출금합계 = 끝잔액
    acct.총괄검산 = Math.abs(acct.시작잔액 + acct.입금합계 - acct.출금합계 - acct.끝잔액) < 0.5;
    r.계좌들.push(acct);
  });
  r.거래수 = tx.length;
  r.불일치수 = r.계좌들.reduce(function (s, a) { return s + a.불일치; }, 0);
  if (r.불일치수) r.경고.push('잔액 검산이 맞지 않는 줄 ' + r.불일치수 + '개 — 칸 인식 오류이거나 원본이 편집됨(해당 줄 ⚠)');
  var est = r.계좌들.reduce(function (s, a) { return s + a.거래.filter(function (t) { return t.구분추정; }).length; }, 0);
  if (est) r.경고.push('입출금 구분 낱말이 없는 ' + est + '줄은 잔액 변화(금액과 정확히 같은 경우만)로 입금·출금을 정함');
  return r;
}

// 거래내역 파일 읽기(서버) — 글자인식 없이 숫자를 그대로 읽는다.
// xlsx·xls(진짜 엑셀)는 드라이브가 구글 시트로 바꿔 읽고 임시 시트는 바로 휴지통으로. 은행이 "xls"라며 내려주는 HTML 표·CSV는 글자 그대로 읽는다.
function bankDecodeBlob_(blob) {
  var s = blob.getDataAsString('UTF-8');
  if (/�/.test(s)) { try { s = blob.getDataAsString('EUC-KR'); } catch (e) { /* 그대로 */ } }
  return s.replace(/^﻿/, '');
}

function bankHtmlRows_(s) {
  var dec = function (x) { return x.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); };
  return (s.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(function (tr) { return (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(dec); });
}

function bankReadFile_(fileId) {
  var f = DriveApp.getFileById(fileId), name = f.getName(), mime = f.getMimeType(), sheets = [];
  var readSs = function (ss) {
    var tz = ss.getSpreadsheetTimeZone();
    ss.getSheets().forEach(function (sh) {
      var rng = sh.getDataRange(); if (rng.getNumRows() < 2) return;
      var vals = rng.getValues().map(function (r) { return r.map(function (v) {
        if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm:ss');
        return v === null || v === undefined ? '' : String(v);
      }); });
      sheets.push({ sheet: sh.getName(), rows: vals });
    });
  };
  if (mime === MimeType.GOOGLE_SHEETS) { readSs(SpreadsheetApp.openById(fileId)); return { name: name, sheets: sheets }; }
  var blob = f.getBlob(), bytes = blob.getBytes();
  var isZip = bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4B, isBiff = bytes.length > 3 && (bytes[0] & 0xFF) === 0xD0 && (bytes[1] & 0xFF) === 0xCF;
  if (isZip || isBiff) {
    var copy = Drive.Files.copy(tcTmpMeta_({ name: '_bank_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), fileId, { fields: 'id' });
    try { readSs(SpreadsheetApp.openById(copy.id)); } finally { try { DriveApp.getFileById(copy.id).setTrashed(true); } catch (e) { /* 정리 실패 무시 */ } }
    return { name: name, sheets: sheets };
  }
  var text = bankDecodeBlob_(blob);
  if (/<table|<tr/i.test(text.slice(0, 5000))) sheets.push({ sheet: 'html', rows: bankHtmlRows_(text) });
  else sheets.push({ sheet: 'csv', rows: Utilities.parseCsv(text) });
  return { name: name, sheets: sheets };
}

// [2026.10.17 조사 묶음06·08 — 통장 사진·은행 앱 캡처] 글자인식이 표 칸·줄 순서를 섞은 사진에서도 잔액 칸은 위에서 아래 순서대로 읽힌다 →
//  금액 글자(₩·#·W·*·± 붙은 것, 쉼표 금액)를 적힌 순서대로 모아 "앞 잔액 ± 어떤 금액 = 다음 잔액"으로 이어지는 가장 긴 잔액 사슬을 찾고,
//  사슬의 한 걸음 = 거래 한 줄(금액·출금/입금·거래 뒤 잔액)로 본다. 사슬로 검산된 줄만 금액을 확정한다(지어내지 않음).
//  날짜: 통장 사본은 줄 앞 순번이 날짜에 붙어 읽힌다("1820260630" = 18번째 줄 2026-06-30) — 사슬 걸음 수와 순번 범위가 맞으면 순번으로,
//  아니면 금액 글자 앞에 마지막으로 나온 날짜. 상대방(적요): 통장 사본은 금액 뒤 글자(없으면 앞), 앱 화면은 금액 앞 글자. 구분: 잔액 뒤 글자(NH체크·급여 등).
//  맞춘 서류: 고객Z 농협 통장 사진(2026-06-30 경기주택도시 217,221,280 입금), 고객J "거래내역조회" 휴대폰 화면, 고객Q "고객Q 관계인2 지출2" 앱 목록
//  돌려주는 것: { rows: [docBankStmtParse_와 같은 거래 줄], bals: 잔액 사슬, steps } | null
function docBankChainRows_(t, opt) {
  opt = opt || {};
  t = String(t || '');
  var book = !!opt.book;
  // 금액 글자 — 기호 없는 수는 쉼표 금액만(지점번호·계좌번호·수표번호는 뺀다). "45,842.363"처럼 쉼표가 점으로 읽힌 것도 금액
  var toks = [], re = /(^|[^\d,.\-#₩￦W*＊])([+\-－]\s?)?([₩￦W#*＊]\s?)?(\d{1,3}(?:[,.]\d{3})+|\d{1,6})(?![,.]\d|-\d)(\s*원)?/g, m;
  while ((m = re.exec(t))) {
    var raw = m[4], pre = !!m[3], won = !!m[5];
    // 뒤에 숫자가 붙었으면 금액이 아님 — 다만 기호 붙은 쉼표 금액 뒤에 지점번호가 붙어 읽힌 것("*100.849.52970795")은 금액
    if (/\d/.test(t.charAt(m.index + m[0].length - (m[5] || '').length)) && !(pre && /[,.]/.test(raw))) continue;
    if (!/[,.]/.test(raw) && !pre) continue; // 기호 없는 맨 숫자(지점번호·연도·순번)는 금액 아님
    if (/\./.test(raw) && !/,/.test(raw) && !pre && !won) continue; // "26.10.10" 같은 날짜 조각
    if (!/^\d{1,3}(?:[,.]\d{3})+$/.test(raw) && !pre) continue;
    var v = Number(raw.replace(/[,.]/g, '')); if (!v) continue;
    var sg = m[2] ? (/[+]/.test(m[2]) ? 1 : -1) : 0;
    toks.push({ v: v, s: sg, at: m.index + m[1].length, end: re.lastIndex, won: won });
  }
  if (toks.length < 4) return null;
  var n = toks.length, W = 14, sv = function (k) { return toks[k].s < 0 ? -toks[k].v : toks[k].v; };
  // 걸음 i → j에 쓸 금액 글자 k(가까운 것부터, 부호가 적혔으면 방향과 맞아야)
  var amtFor = function (i, j) {
    var d = sv(j) - sv(i); if (!d) return -1;
    var best = -1, bd = 1e9;
    // [2026.10.20 2번 밤샘 6바퀴 — 속도] 같은 금액 글자의 자리 목록(posByV, 오름차순)만 본다 — 예전엔 창 안 모든 글자를 훑고, 못 찾으면 글 전체를 다시 훑어
    //  (토큰 수)² 걸렸다(큰 통장 사건 처리 시간의 13%). 고르는 규칙(가장 가까운 것, 같으면 앞 자리)과 결과는 그대로
    var ps = posByV[Math.abs(d)] || [], lo = Math.max(0, i - W), hi = Math.min(n - 1, j + W);
    for (var pi = 0; pi < ps.length; pi++) {
      var k = ps[pi]; if (k < lo) continue; if (k > hi) break;
      if (k === i || k === j) continue;
      if (toks[k].s && (toks[k].s > 0) !== (d > 0)) continue;
      var dist = k > i && k < j ? 0 : Math.min(Math.abs(k - i), Math.abs(k - j));
      if (dist < bd) { bd = dist; best = k; }
    }
    // [2026.10.18] 창 밖의 금액 — 사진은 금액 칸과 잔액 칸이 멀리 떨어져 읽히기도 한다(고객A 신한: 819,160원). 10만원 넘는 금액이 글 전체에 딱 한 번 있으면 그 글자
    if (best < 0 && Math.abs(d) >= 100000 && vCnt[Math.abs(d)] === 1) for (var p2 = 0; p2 < ps.length; p2++) { var k2 = ps[p2]; if (k2 !== i && k2 !== j && !(toks[k2].s && (toks[k2].s > 0) !== (d > 0))) { best = k2; break; } }
    return best;
  };
  var L = toks.map(function () { return 0; }), from = toks.map(function () { return -1; }), via = toks.map(function () { return -1; });
  // [2026.10.18 정밀분석 원인2] 세 번 넘게 되풀이된 금액(CD출금 1,000,000원 ×9 등)은 거래 금액이지 잔액이 아니다 — 잔액 마디로 쓰면 엉뚱한 긴 사슬이 이겨
  //  앞 거래 14줄이 통째로 버려졌다(고객A 신한 통장 사진: 19줄 중 5줄만). 잔액은 줄마다 바뀌므로 같은 값이 세 번 이상 나오지 않는다
  var vCnt = {}; toks.forEach(function (tk) { vCnt[tk.v] = (vCnt[tk.v] || 0) + 1; });
  var posByV = {}; toks.forEach(function (tk, ix) { (posByV[tk.v] = posByV[tk.v] || []).push(ix); }); // 금액 → 글자 자리(오름차순)
  var balOk = function (k) { return vCnt[toks[k].v] < 3; };
  for (var j = 1; j < n; j++) for (var i = Math.max(0, j - W); i < j; i++) {
    if (L[i] + 1 <= L[j] || !balOk(i) || !balOk(j)) continue;
    var k = amtFor(i, j); if (k < 0) continue;
    L[j] = L[i] + 1; from[j] = i; via[j] = k;
  }
  var top = 0; L.forEach(function (v, i2) { if (v > L[top] || (v === L[top] && v && i2 > top)) top = i2; });
  if (L[top] < (opt.min || 3)) return null;
  var chain = []; for (var q = top; q !== -1; q = from[q]) chain.unshift(q);
  // 걸음에 쓴 금액 글자가 사슬의 다른 잔액이면 그 앞은 잘못 이어진 것(칸이 섞인 첫 줄) — 그 걸음까지 잘라낸다
  //  [2026.10.18] 그 금액 글자가 사슬의 앞쪽 잔액이면 잘못된 쪽은 이 걸음(뒤 꼬리) — 앞 토막을 남긴다(고객A 신한: 4,366,600을 금액으로 쓴 마지막 걸음 때문에 사슬이 통째로 버려졌다)
  for (var c2 = 1; c2 < chain.length; c2++) { var vi = chain.indexOf(via[chain[c2]]); if (vi === -1) continue; if (vi < c2) { chain = chain.slice(0, c2); break; } chain = chain.slice(c2); c2 = 0; }
  if (chain.length - 1 < (opt.min || 3)) return null;
  // 날짜·시각 표지
  var dates = [], dre = /(^|[^\d:])(?:(\d{1,2}) ?)?((?:19|20)\d{2})[.\-\/]?(0[1-9]|1[0-2])[.\-\/]?(0[1-9]|[12]\d|3[01])(?!\d{4})/g, dm;
  while ((dm = dre.exec(t))) {
    var at = dm.index + dm[1].length, aft = t.slice(dre.lastIndex, dre.lastIndex + 3), bef = t.slice(Math.max(0, at - 3), at);
    if (/^\s*[~∼\-–]\s*\d/.test(aft) || /[~∼\-–]\s*$/.test(bef)) continue; // 조회기간
    if (/^[.\-\/]\d/.test(aft)) continue;
    var sep = /[.\-\/]/.test(t.slice(at, dre.lastIndex));
    if (!sep && !dm[2] && !book) continue; // 붙은 8자리는 통장 순번 줄에서만
    dates.push({ at: at, end: dre.lastIndex, d: dm[3] + '-' + dm[4] + '-' + dm[5], seq: dm[2] ? Number(dm[2]) : null });
  }
  // 신한은행 등 통장은 날짜가 6자리(YYMMDD — "4260629 모바일" = 4번째 줄 2026-06-29). 8자리 날짜 줄이 거의 없는 통장 사본에서만
  if (book && dates.filter(function (d) { return d.seq !== null; }).length < 3) {
    var d6 = /(^|[^\d\-.,*＊₩#])(?:(\d{1,2}) ?)?(2\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d{2})/g, y6;
    while ((y6 = d6.exec(t))) {
      var at6 = y6.index + y6[1].length;
      if (!y6[2] && !/^\d?\s*[가-힣A-Z]/.test(t.slice(d6.lastIndex, d6.lastIndex + 4))) continue; // 순번도 없고 뒤에 적요도 없으면 날짜가 아님
      dates.push({ at: at6, end: d6.lastIndex, d: '20' + y6[3] + '-' + y6[4] + '-' + y6[5], seq: y6[2] ? Number(y6[2]) : null });
    }
    dates.sort(function (a, b) { return a.at - b.at; });
  }
  var times = [], tre = /(?:^|[^\d:])(\d{1,2}:\d{2})(?::\d{2})?(?![\d:])/g, tm;
  while ((tm = tre.exec(t))) times.push({ at: tm.index, v: tm[1] });
  var lastBefore = function (arr, at) { var x = null; arr.forEach(function (a) { if (a.at < at) x = a; }); return x; };
  // 순번 → 날짜(처음 나온 것) — 걸음 수와 순번 범위가 맞을 때만 순번으로 짝짓는다
  var seqD = {}, seqs = [];
  dates.forEach(function (d) { if (d.seq !== null && d.seq >= 1 && seqD[d.seq] === undefined) { seqD[d.seq] = d.d; seqs.push(d.seq); } });
  var maxSeq = seqs.length ? Math.max.apply(null, seqs) : 0, steps = chain.length - 1, s0 = maxSeq - steps + 1;
  var bySeq = book && seqs.length >= Math.ceil(steps * 0.6) && s0 >= 1 && seqs.filter(function (s) { return s >= s0; }).length >= Math.ceil(steps * 0.6);
  var seqDate = function (s) {
    if (seqD[s]) return seqD[s];
    var a = null, b = null, x;
    for (x = s - 1; x >= s0 && !a; x--) a = seqD[x] || null;
    for (x = s + 1; x <= maxSeq && !b; x++) b = seqD[x] || null;
    return a && a === b ? a : '';
  };
  // 글자 조각 — 금액 글자 사이의 한글 낱말(잡글자 걸러냄)
  var words = function (a, b) {
    var s = t.slice(a, b).split(/\n|\d{1,2} ?(?:19|20)\d{6}|\d{1,2} ?2\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d{2})|[₩￦#*＊]\s?\d|\d{1,3}[,.]\d{3}/)[0]; // 다음 줄 순번·날짜·금액 앞까지
    return (s.replace(/(?:19|20)\d{6}|\d{1,2}:\d{2}(?::\d{2})?/g, ' ').match(/[가-힣A-Za-z()][가-힣A-Za-z()·\s]{0,24}/g) || []).map(function (w) { return w.replace(/\s+/g, ' ').trim(); })
      .filter(function (w) { return w && /[가-힣]{2}|[A-Z]{2}/.test(w) && !/^(원|잔액|직접입력|전체|과거순|MEMO)$/.test(w); }).join(' ').slice(0, 30);
  };
  var wordsBack = function (k) {
    var a = Math.max(k > 0 ? toks[k - 1].end : 0, (lastBefore(dates, toks[k].at) || { at: 0 }).at), s = t.slice(a, toks[k].at);
    s = s.replace(/(?:19|20)\d{2}[.\-\/]?\d{2}[.\-\/]?\d{2}(?:\s*\([^)]*\))?|\d{1,2}:\d{2}(?::\d{2})?|#\s?\d[\d\-]*/g, ' ');
    return (s.match(/[가-힣A-Za-z()][가-힣A-Za-z()·]{1,24}/g) || []).filter(function (w) { return /[가-힣]{2}/.test(w) && !/^(잔액|직접입력|전체|과거순|대체|원)$/.test(w); }).join(' ').slice(0, 30);
  };
  var rows = [];
  chain.forEach(function (j2, x) {
    if (!x) return;
    var i2 = chain[x - 1], k2 = via[j2], d = sv(j2) - sv(i2), tk = toks[k2];
    var dt = '';
    if (bySeq) dt = seqDate(s0 + x - 1);
    if (!dt) { var ld = lastBefore(dates, tk.at); dt = ld ? ld.d : ''; }
    var ltm = lastBefore(times, tk.at), ldd = lastBefore(dates, tk.at);
    var nextAt = k2 + 1 < n ? toks[k2 + 1].at : t.length;
    var who = book ? (words(tk.end, nextAt) || wordsBack(k2)) : (wordsBack(k2) || words(tk.end, nextAt));
    // 통장 사본은 거래 내용(상대방)이 날짜 줄에 바로 이어 찍힌다("7260714 타행환 고객D 관계인3") — 그 줄 글자를 먼저, 채널 낱말(모바일·폰뱅킹)뿐이면 금액 뒤 글자를 붙인다
    if (book && bySeq) {
      var dEnt = dates.filter(function (d) { return d.seq === s0 + x - 1; })[0];
      var dl = dEnt ? words(dEnt.end, Math.min(t.length, dEnt.end + 50)) : '';
      dl = dl.replace(/^(?:[A-Z]{1,3}\s+)+/, '').trim();
      if (dl) who = /^(모바일|폰뱅킹|인터넷|이체|PC|CMS|ATM|타행|대체|[A-Z]{1,3})(\s|$)/.test(dl) && dl.split(' ').length === 1 ? dl + ' ' + who : dl;
    }
    var kind = book ? words(toks[j2].end, j2 + 1 < n ? toks[j2 + 1].at : t.length) : '';
    rows.push({ 날짜: dt, 시각: ltm && (!ldd || ltm.at > ldd.at) ? ltm.v : '', 구분: kind, 내용: who, 적요: '', 출금액: d < 0 ? -d : 0, 입금액: d > 0 ? d : 0, 금액: Math.abs(d), 잔액: sv(j2), 입금: d > 0, 잔액검산: true, 짝확인필요: false, 순번: bySeq ? s0 + x - 1 : undefined });
  });
  // [2026.10.18 3차 수정 K] 사슬이 끊긴 사진 첫·끝 줄을 버리지 않는다 — 앱·화면 사진(통장 사본 말고)에서 사슬 앞뒤에 남은 금액 글자(부호 ±가 적힌 것)는
  //  거래 한 줄의 후보로 남긴다. 금액·부호는 사진 글자 그대로, 잔액은 사슬 첫 마디(그 줄 바로 뒤에 적힌 잔액)일 때만 — 앞 잔액이 사진 밖이라 검산은 못 함(잔액검산 false·사슬밖 표시).
  //  고객J 「거래내역조회」 휴대폰 화면: 사슬은 14:05~14:30 4줄뿐이라 14:01 +370,510(장기수선충당금)과 15:22 −2,000,000(10만원권 — 취득 중개보수 지급) 줄이 버려졌다.
  //  사슬의 잔액·금액과 같은 값(겹쳐 읽힌 글자)과 1천원 미만·날짜를 못 정한 글자는 넣지 않는다(지어내지 않음). 통장 사본(book)은 순번 날짜 짝짓기가 따로 있어 그대로 둔다
  if (!book && rows.length) {
    var usedV = {}; chain.forEach(function (q) { usedV[toks[q].v] = 1; if (via[q] >= 0) usedV[toks[via[q]].v] = 1; });
    var looseOk = function (k) { var tk = toks[k]; return tk && tk.s !== 0 && tk.v >= 1000 && !usedV[tk.v]; }; // 부호(±)가 적힌 금액만 — 부호 없는 글자는 금액인지 잔액인지 모름
    var looseRow = function (k, balV, shownV) {
      var tk = toks[k], ld = lastBefore(dates, tk.at), ltm = lastBefore(times, tk.at);
      if (!ld) return null;
      return { 날짜: ld.d, 시각: ltm && ltm.at > ld.at ? ltm.v : '', 구분: '', 내용: wordsBack(k) || words(tk.end, k + 1 < n ? toks[k + 1].at : t.length), 적요: '',
        출금액: tk.s < 0 ? tk.v : 0, 입금액: tk.s > 0 ? tk.v : 0, 금액: tk.v, 잔액: balV, 잔액표시: shownV, 입금: tk.s > 0 ? true : tk.s < 0 ? false : null, 잔액검산: false, 짝확인필요: false, 사슬밖: true };
    };
    var lead = chain[0] - 1, lr = looseOk(lead) ? looseRow(lead, sv(chain[0])) : null;
    if (lr) rows.unshift(lr);
    var tail = [], last = chain[chain.length - 1];
    for (var k3 = last + 1; k3 < n && tail.length < 3; k3++) {
      if (!looseOk(k3)) continue;
      var nb = looseOk(k3 + 1) ? sv(k3 + 1) : undefined; // 바로 뒤 금액 글자는 그 줄의 잔액(표시만 — 검산 안 됨)
      var tr = looseRow(k3, null, nb); if (tr && tr.날짜 >= rows[rows.length - 1].날짜) tail.push(tr);
      if (nb !== undefined) k3++;
    }
    rows = rows.concat(tail);
  }
  return { rows: rows, bals: chain.map(sv), steps: steps, bySeq: bySeq };
}

// [2026.10.15] 통장 사본(거래하신 내용 — 맡기신 금액·찾으신 금액). 글자인식이 표를 섞어 거래 줄과 금액 칸을 짝짓지 못한다 →
// 거래 줄은 날짜(YYMMDD, 앞에 줄번호가 붙음)·내용만, 금액은 문서에 나온 금액 목록으로 둔다. 쓰는 쪽은 "증여자 이름이 적힌 거래 줄"의 날짜와
// "계약서 금액이 통장에 있음"을 함께 볼 때만 이체로 인정한다(금액을 지어내지 않음).
function docPassbookParse_(t) {
  if (!/거\s*래\s*하\s*신\s*내\s*용|맡\s*기\s*신\s*금\s*액/.test(t) || !/찾\s*으\s*신/.test(t)) return null;
  var r = { 종류: '통장 사본', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 금액목록: [], 경고: [], 통장: true };
  var m = /(신한|국민|우리|하나|농협|기업|SC제일|씨티|카카오|토스|케이|수협|부산|대구|경남|광주|전북|제주|새마을|신협|우체국)\s*(은행|뱅크)?/.exec(t); if (m) r.은행 = m[1] + (m[2] || '');
  m = /(\d{3,6}-\d{2,6}-\d{3,8})(?:\([\d-]+\))?\s*([가-힣]{2,5})/.exec(t); if (m) { r.계좌번호 = m[1]; r.예금주 = m[2]; }
  var re = /(?:^|\s)(\d{0,2}?)(2\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=[A-Z0-9]{0,3}\s|[A-Z]{1,3}|\s|$)\s*([^\s\d*\\]{0,6})?\s*([가-힣][가-힣()]{1,14})?/g, x;
  while ((x = re.exec(t))) r.거래.push({ 날짜: '20' + x[2] + '-' + x[3] + '-' + x[4], 내용: [x[5] || '', x[6] || ''].join(' ').trim(), 금액: null, 잔액: null, 적요: '' });
  (t.match(/\d{1,3}(?:[.,]\d{3})+/g) || []).forEach(function (a) { var v = Number(a.replace(/[.,]/g, '')); if (v >= 1000 && r.금액목록.indexOf(v) === -1) r.금액목록.push(v); });
  if (!r.거래.length) return null;
  // [2026.10.17 조사 보고] 통장 금액은 "*1,000,000"처럼 별표가 앞에 붙는다(금액 위변조 방지 표시) — 별표 금액을 적힌 순서대로 모으고,
  //  "앞 잔액 ± 이 금액 = 다음 잔액"으로 이어지는 별표 금액을 잔액으로 본다(고객A 신한 통장: *13,366,600 → *12,366,600 → … 찾으신 *1,000,000씩).
  //  거래 줄과 짝은 여전히 못 지으므로 잔액은 참고(마지막 잔액이 어느 날짜 것인지는 통장 마지막 거래일로만 안다)
  var stars = (t.replace(/(\d)\.(\d{3})(?!\d)/g, '$1,$2').match(/[*＊]\s*\d{1,3}(?:,\d{3})+/g) || []).map(function (a) { return Number(a.replace(/[^\d]/g, '')); });
  if (stars.length) {
    r.별표금액 = stars;
    var sset = {}; stars.forEach(function (v) { sset[v] = 1; });
    var best = stars.map(function () { return 1; }), from = stars.map(function () { return -1; });
    for (var j = 1; j < stars.length; j++) for (var i = Math.max(0, j - 12); i < j; i++) { var dv = Math.abs(stars[j] - stars[i]); if (dv && sset[dv] && dv !== stars[j] && best[i] + 1 > best[j]) { best[j] = best[i] + 1; from[j] = i; } }
    var top = 0; best.forEach(function (v, i2) { if (v >= best[top]) top = i2; });
    if (best[top] >= 3) { var chain = []; for (var q = top; q !== -1; q = from[q]) chain.unshift(stars[q]); r.잔액사슬 = chain; r.마지막잔액 = chain[chain.length - 1]; }
    r.마지막거래일 = r.거래.map(function (g) { return g.날짜; }).sort().slice(-1)[0] || '';
  }
  // [2026.10.17 통장 사진] 잔액 사슬로 거래 줄을 짝지을 수 있으면 거래 한 줄씩(날짜·상대방·출금·입금·잔액) — 통장목록으로 넘겨 비용·대금·보상금과 대조
  var ch = null; try { ch = docBankChainRows_(t, { book: true }); } catch (e) { ch = null; }
  if (ch && ch.rows.length >= 3) {
    r.거래 = ch.rows; r.통장목록 = true; r.서식 = '통장 사진(잔액 사슬)';
    r.검산 = { 맞음: ch.rows.length, 전체: ch.rows.length, 순서: '오래된순' };
    r.잔액사슬 = ch.bals; r.마지막잔액 = ch.bals[ch.bals.length - 1];
    r.마지막거래일 = ch.rows.map(function (g) { return g.날짜; }).filter(Boolean).sort().slice(-1)[0] || r.마지막거래일 || '';
    var noD = ch.rows.filter(function (g) { return !g.날짜; }).length; // 날짜 없는 줄은 대조에 쓰지 않을 뿐(값을 지어내지 않음) — 참고로만
    if (noD) r.참고 = ['날짜를 정하지 못한 거래 줄 ' + noD + '개 — 대금·비용 대조에는 쓰지 않음(원문 확인)'];
    var wonB = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; };
    var mdB = '### 통장 사본' + (r.은행 ? '(' + r.은행 + ')' : '') + ' — 거래 ' + ch.rows.length + '줄(앞 잔액 ± 금액 = 잔액으로 짝지음' + (ch.bySeq ? ', 날짜는 줄 순번으로' : '') + ')\n\n' + docMdTable_([['예금주', r.예금주], ['계좌번호', r.계좌번호]])
      + '\n\n| 날짜 | 상대방·내용 | 구분 | 출금 | 입금 | 잔액 |\n|---|---|---|---|---|---|\n'
      + ch.rows.map(function (g) { return '| ' + [g.날짜, g.내용, g.구분, wonB(g.출금액), wonB(g.입금액), Number(g.잔액).toLocaleString('ko-KR')].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n')
      + '\n\n- 참고: 사슬로 이어지지 않은 줄(사진 첫·끝 줄, 흐린 줄)은 넣지 않음' + (r.참고 || []).map(function (w) { return '\n- 참고: ' + w; }).join('') + (r.경고.length ? '\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
    return { type: 'banktx', label: '통장 사본', result: r, md: mdB };
  }
  r.경고.push('통장 사본은 거래 줄과 금액 칸을 글자인식으로 짝짓지 못함 — 계약서 금액·증여자 이름이 함께 있을 때만 이체로 봄');
  var md = '### 통장 사본' + (r.은행 ? '(' + r.은행 + ')' : '') + '\n\n| 항목 | 내용 |\n|---|---|\n| 예금주 | ' + (r.예금주 || '') + ' |\n| 계좌번호 | ' + (r.계좌번호 || '') + ' |\n\n| 날짜 | 내용 |\n|---|---|\n'
    + r.거래.map(function (g) { return '| ' + g.날짜 + ' | ' + String(g.내용).replace(/\|/g, '/') + ' |'; }).join('\n') + '\n\n- 참고: ' + r.경고[0]
    + (r.잔액사슬 ? '\n- 잔액(별표 금액끼리 앞 잔액 ± 금액 = 다음 잔액으로 이어진 것): ' + r.잔액사슬.map(function (v) { return v.toLocaleString('ko-KR'); }).join(' → ') + '원 — 마지막 거래일 ' + r.마지막거래일 : '');
  return { type: 'banktx', label: '통장 사본', result: r, md: md };
}

function docBankStmtNum_(s) {
  var m = /^\s*([+-])?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*원?\s*$/.exec(String(s == null ? '' : s).replace(/"/g, ''));
  return m ? (m[1] === '-' ? -1 : 1) * Number(m[2].replace(/,/g, '')) : null;
}

function docDateIso_(s) { var m = /((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(String(s || '')); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }

function docBankStmtSplit_(line, sep) {
  if (sep !== ',') return line.split(sep);
  var out = [], cur = '', q = false;
  for (var i = 0; i < line.length; i++) { var ch = line.charAt(i); if (ch === '"') { q = !q; continue; } if (ch === ',' && !q) { out.push(cur); cur = ''; continue; } cur += ch; }
  out.push(cur);
  return out;
}

function docBankStmtRow_(r, d, tm, kind, who, memo, outA, inA, bal, unsure) {
  var a = outA > 0 ? outA : inA > 0 ? inA : 0;
  if (!d || !a) return;
  r.거래.push({ 날짜: d, 시각: tm || '', 구분: kind || '', 내용: String(who || '').trim(), 적요: String(memo || '').trim(), 출금액: outA > 0 ? outA : 0, 입금액: inA > 0 ? inA : 0, 금액: a, 잔액: bal, 입금: outA > 0 && !(inA > 0) ? false : inA > 0 && !(outA > 0) ? true : null, 잔액검산: null, 짝확인필요: !!unsure });
}

// ① 구분자 표(| · 탭 · 쉼표) — 머리줄의 칸 이름으로 칸 위치를 정한다. 머리줄이 없는 CSV는 "날짜 칸 + 지급/입금 칸 + 금액·잔액" 모양으로
function docBankStmtDelimRows_(t, r) {
  var lines = t.split(/\r?\n/), cols = null, sep = '', hi = -1;
  for (var i = 0; i < Math.min(lines.length, 60) && !cols; i++) {
    var L = lines[i], s = L.split('|').length >= 5 ? '|' : L.split('\t').length >= 5 ? '\t' : L.split(',').length >= 5 ? ',' : '';
    if (!s) continue;
    var c = { d: -1, tm: -1, out: -1, inn: -1, amt: -1, kind: -1, bal: -1, memo: [] };
    docBankStmtSplit_(L, s).forEach(function (x, k) {
      x = x.replace(/[\s"]+/g, '');
      if (c.d < 0 && /^(거래)?(일시|일자|날짜)$|^거래일$/.test(x)) c.d = k;
      else if (/^(거래)?(시간|시각)$/.test(x)) c.tm = k;
      else if (/^(출금|찾으신|지급)(액|금액)?(\(원\))?$/.test(x)) c.out = k;
      else if (/^(입금|맡기신)(액|금액)?(\(원\))?$/.test(x)) c.inn = k;
      else if (/^거래금액(\(원\))?$/.test(x)) c.amt = k;
      else if (/^(입출금|입출금구분|거래구분|입출구분)$/.test(x)) c.kind = k;
      else if (/잔액|잔고/.test(x)) c.bal = k;
      else if (/보낸분|받는분|적요|내용|메모|통장표시|기재|상대|거래처|의뢰인|수취인/.test(x)) c.memo.push(k);
    });
    if (c.d >= 0 && (c.out >= 0 && c.inn >= 0 || c.amt >= 0)) { cols = c; sep = s; hi = i; }
  }
  var n0 = r.거래.length;
  if (cols) {
    for (var j = hi + 1; j < lines.length; j++) {
      var cs = docBankStmtSplit_(lines[j], sep); if (cs.length <= cols.d) continue;
      var d = docDateIso_(cs[cols.d]); if (!d) continue;
      var tmm = /(\d{1,2}:\d{2}(?::\d{2})?)/.exec(cols.tm >= 0 ? cs[cols.tm] : cs[cols.d]);
      var outA = cols.out >= 0 ? docBankStmtNum_(cs[cols.out]) : null, inA = cols.inn >= 0 ? docBankStmtNum_(cs[cols.inn]) : null;
      if (cols.amt >= 0) { var av = docBankStmtNum_(cs[cols.amt]), kd = cols.kind >= 0 ? String(cs[cols.kind] || '') : ''; if (av) { if (/지급|출금|찾/.test(kd) || av < 0) outA = Math.abs(av); else if (/입금|맡/.test(kd)) inA = av; else outA = null; } }
      var memos = cols.memo.map(function (k) { return String(cs[k] || '').replace(/"/g, '').replace(/[\s　]+/g, ' ').trim(); }).filter(Boolean);
      var bal = cols.bal >= 0 ? docBankStmtNum_(cs[cols.bal]) : null;
      // 거래금액 칸만 있고 지급/입금 구분이 없으면 방향은 비워 두고 잔액 검산으로 정한다
      if (outA === null && inA === null && cols.amt >= 0) { var av2 = docBankStmtNum_(cs[cols.amt]); if (av2) r.거래.push({ 날짜: d, 시각: tmm ? tmm[1] : '', 구분: '', 내용: memos[0] || '', 적요: memos.slice(1).join(' '), 출금액: 0, 입금액: 0, 금액: Math.abs(av2), 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false }); continue; }
      docBankStmtRow_(r, d, tmm ? tmm[1] : '', '', memos[0], memos.slice(1).join(' '), outA || 0, inA || 0, bal);
    }
  } else {
    // 머리줄 없는 CSV(신한은행 내려받기: "은행,계좌,순번,2016-05-27,지급,,329,970,4,136,971,신한카드") — 날짜 칸 뒤 지급/입금 칸이 있는 줄이 셋 이상일 때만
    var hits = lines.filter(function (L) { return L.split(',').length >= 5 && /(?:^|,)\s*(지급|입금|출금)\s*(?:,|$)/.test(L) && docDateIso_(L); });
    if (hits.length < 3) return false;
    hits.forEach(function (L) {
      var cs = docBankStmtSplit_(L, ','), di = -1, ki = -1;
      cs.forEach(function (x, k) { if (di < 0 && docDateIso_(x) && /^\s*(?:19|20)\d{2}[.\-\/]\d{1,2}[.\-\/]\d{1,2}/.test(x)) di = k; else if (ki < 0 && di >= 0 && /^\s*(지급|입금|출금)\s*$/.test(x)) ki = k; });
      if (di < 0 || ki < 0) return;
      var nums = [], txt = [];
      cs.slice(ki + 1).forEach(function (x) { var v = docBankStmtNum_(x); if (v !== null && String(x).trim()) nums.push(v); else if (String(x).trim()) txt.push(String(x).trim()); });
      if (!nums.length) return;
      var outF = /지급|출금/.test(cs[ki]);
      docBankStmtRow_(r, docDateIso_(cs[di]), '', cs[ki].trim(), txt[txt.length - 1] || '', '', outF ? Math.abs(nums[0]) : 0, outF ? 0 : Math.abs(nums[0]), nums.length > 1 ? nums[1] : null);
    });
  }
  if (r.거래.length > n0) { r.서식 = '구분자 표'; return true; }
  return false;
}

// ② 출력물·앱 목록 — 머리글의 출금액·입금액·잔액 순서대로 금액을 짝짓는다
function docBankStmtTableRows_(t, r) {
  var flat = t.replace(/\s+/g, ' ');
  var hm = /거\s*래\s*일\s*[시자]/.exec(flat); if (!hm) return false;
  var hseg = flat.slice(hm.index, hm.index + 160);
  // [2026.10.18 정밀분석 원인13] 머리글 낱말 — "출금액·입금액·찾으신·맡기신"만 받아 "출금 | 입금 | 잔액"(기업)·"지급(원) | 입금(원)"(우리) 출력물이 칸 위치 규칙을 못 탔다
  //  (예금거래실적증명서의 "지급금액·입금금액"은 받지 않는다 — 스캔이 칸을 흩어 표 줄을 못 만든다: 고객A 우리은행 스캔에서 틀린 줄 2개가 생김)
  var IN_H = /입\s*금\s*액|맡\s*기\s*신|입\s*금\s*\(\s*원\s*\)|입\s*금(?=\s*\||\s*$|\s+(?:출\s*금|지\s*급|잔\s*액))/, OUT_H = /출\s*금\s*액|찾\s*으\s*신|(?:출\s*금|지\s*급)\s*\(\s*원\s*\)|출\s*금(?=\s*\||\s*$|\s+(?:입\s*금|잔\s*액))/;
  if (!/적\s*요|구\s*분|내\s*용|받\s*는/.test(hseg) || !(OUT_H.test(hseg) || IN_H.test(hseg))) return false;
  var cut = hseg.search(/(?:19|20)\d{2}[.\-]\d{2}[.\-]\d{2}/); if (cut > 0) hseg = hseg.slice(0, cut);
  if (!/잔\s*액/.test(hseg) && !/출\s*금\s*액|입\s*금\s*액|찾\s*으\s*신|맡\s*기\s*신/.test(hseg)) return false; // 새로 받은 짧은 낱말은 잔액 칸이 함께 있을 때만(본문 "입금" 낱말 오걸림 방지)
  var order = [['in', hseg.search(IN_H)], ['out', hseg.search(OUT_H)], ['bal', hseg.search(/잔\s*액/)]].filter(function (x) { return x[1] >= 0; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
  // 화면이 "출금" 거래만 보여 주면(입금 칸 없음) 금액은 모두 출금
  var outOnly = order.indexOf('in') === -1;
  var body = flat.slice(hm.index + 20).replace(/(^|\s)[QO](?=\s+\d)/g, '$1 0');
  var re = /((?:19|20)\d{2})[.\-](\d{2})[.\-](\d{2})(?![\d])/g, x, starts = [];
  while ((x = re.exec(body))) { if (/^\s*[~∼]/.test(body.slice(re.lastIndex, re.lastIndex + 3)) || /[~∼]\s*$/.test(body.slice(Math.max(0, x.index - 3), x.index))) continue; starts.push({ at: x.index, end: re.lastIndex, d: x[1] + '-' + x[2] + '-' + x[3] }); }
  if (starts.length < 1) return false;
  var n0 = r.거래.length, empty = 0, over = 0;
  starts.forEach(function (st, i) {
    var seg = body.slice(st.end, i + 1 < starts.length ? starts[i + 1].at : Math.min(body.length, st.end + 300));
    var tmm = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)(?=\s|$)/.exec(seg);
    seg = seg.replace(/(?:^|\s)\d{1,2}:\d{2}(?::\d{2})?(?=\s|$)/g, ' ');
    var nums = [], nre = /(?:^|\s)(-\s?)?(\d{1,3}(?:,\d{3})+|0)(?=\s|원|\(|$)/g, y, firstAt = -1;
    while ((y = nre.exec(seg))) { if (firstAt < 0) firstAt = y.index; nums.push({ v: Number(y[2].replace(/,/g, '')), neg: !!y[1] }); }
    if (!nums.length) { empty++; return; }
    var words = seg.slice(0, firstAt).replace(/[|•·]/g, ' ').split(/\s+/).filter(function (w) { return w && /[가-힣A-Za-z]/.test(w); });
    var kind = words.length > 1 ? words[0] : '', who = words.length > 1 ? words.slice(1).join(' ') : words.join(' ');
    var outA = 0, inA = 0, bal = null, unsure = false;
    if (nums.length >= order.length && order.length >= 2) {
      if (nums.length > order.length) { over++; unsure = true; }
      var pick = nums.slice(0, order.length);
      order.forEach(function (k, j) { var v = pick[j].v * (pick[j].neg ? -1 : 1); if (k === 'in') inA = Math.abs(v); else if (k === 'out') outA = Math.abs(v); else bal = v; });
      if (outA && inA) unsure = true;
    } else if (nums.length === 2 && order.indexOf('bal') !== -1) {
      // 금액 칸 하나만 읽힘(앱 목록 — 출금은 "- 1,100,000") + 잔액
      bal = nums[1].v * (nums[1].neg ? -1 : 1);
      if (nums[0].neg || outOnly) outA = nums[0].v; else { r.거래.push({ 날짜: st.d, 시각: tmm ? tmm[1] : '', 구분: kind, 내용: who, 적요: '', 출금액: 0, 입금액: 0, 금액: nums[0].v, 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false }); return; }
    } else if (nums.length === 1 && outOnly) outA = nums[0].v;
    else { empty++; return; } // 금액 칸 수가 머리글과 안 맞음 — 어느 금액인지 몰라 뺀다
    docBankStmtRow_(r, st.d, tmm ? tmm[1] : '', kind, who, '', outA, inA, bal, unsure);
  });
  if (r.거래.length === n0) return false;
  // 금액 없는 날짜 줄과 금액이 넘치는 줄이 함께 있으면 글자인식이 줄 순서를 섞은 것 — 그 문서의 짝은 모두 확인 필요
  if (empty && over) { r.거래.forEach(function (g) { g.짝확인필요 = true; }); r.경고.push('글자인식이 거래 줄 순서를 섞어(금액 없는 줄 ' + empty + '개·금액이 넘치는 줄 ' + over + '개) 금액 짝이 불확실 — 원문 확인'); }
  else if (empty) r.경고.push('금액을 읽지 못한 거래 줄 ' + empty + '개 — 그 줄은 빼고 정리함(원문 확인)');
  r.서식 = '출력물·목록 화면';
  return true;
}

// ②-2 [2026.11.20] 「구분 + 거래금액 한 칸 + 잔액」 명세표 — 입금·출금이 금액 한 칸이고 줄마다 「입금/출금(지급)」 낱말로 가른다
//  기업은행 계좌별거래명세표: "거래일 시간 구분 거래금액 잔액 거래점 …" → 줄 "2017-05-24 10:01:43 입금 100,000,000 100,001,774 불광역 …"
//  우체국 금융거래명세조회: "거래일자 거래시간 거래금액(원) 거래후잔액(원) 구분 …" → 줄 "2016-08-08 07:55:56 180,890 553,570 입금 999300 …"
//  ② 출력물 규칙은 입금·출금 칸 이름을 찾아 이 모양을 못 탔고, 사진용 잔액 사슬로 넘어가 날짜·금액·잔액을 엉뚱하게 짝지었다
//  (11-20 상속 사건 은행 PDF 금융거래 합치기 운영 시험 — 기업은행 441줄이 날짜가 뒤섞인 채 검산 맞음으로 나옴).
//  줄마다 날짜 → 시각 → [낱말 숫자 숫자] 또는 [숫자 숫자 낱말]만 받는다(머리 「출력 일시」·「조회기간」 날짜는 낱말이 없어 빠짐).
//  한 파일에 계좌가 여럿이면(우체국은 계좌마다 머리글) 줄마다 그 앞 「계좌번호」를 g.계좌로 붙이고, 검산은 같은 계좌끼리만 잇는다.
function docBankStmtKindAmtRows_(t, r) {
  // 「지급취 소」처럼 글자가 갈린 취소 줄(우체국 체크카드 승인 취소 — 돈이 되돌아옴)도 한 낱말로
  var flat = t.replace(/\s+/g, ' ').replace(/(입금|출금|지급)\s*취\s*소/g, '$1취소');
  var am = /거\s*래\s*금\s*액/.exec(flat); if (!am) return false;
  var hseg = flat.slice(Math.max(0, am.index - 80), am.index + 120);
  if (!/구\s*분/.test(hseg) || !/잔\s*액/.test(hseg) || !/거\s*래\s*일/.test(hseg)) return false;
  var accts = [], ar = /계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*(\d[\d-]{7,20}\d)/g, a;
  while ((a = ar.exec(flat))) accts.push({ at: a.index, no: a[1] });
  // 글자인식이 「계좌번호」 낱말을 번호 뒤로 밀어낸 머리글("계좌별거래명세표 000-000000-00-000 구계좌번호 …")도 계좌 경계로
  var ar2 = /명\s*세\s*(?:표|조\s*회)\s+(\d{2,6}-\d{2,8}-\d{2,8}(?:-\d{1,6})?)/g;
  while ((a = ar2.exec(flat))) if (!accts.some(function (q) { return Math.abs(q.at - a.index) < 200 && q.no === a[1]; })) accts.push({ at: a.index, no: a[1] });
  accts.sort(function (p, q) { return p.at - q.at; });
  var NUM = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)$/, KIND = /^(입금|출금|지급)(취소)?$/, TIME = /^\d{1,2}:\d{2}(?::\d{2})?$/;
  // 낱말 차례로 훑는다 — 줄 앞에 날짜가 붙은 모양(날짜 시각 …)과, 글자인식이 쪽마다 날짜를 줄에서 떼어 그 쪽 끝에 한 덩어리로 모은 모양
  //  (기업은행 PDF를 서버 글자인식으로 읽으면 "10:11:42 입금 0 0 …" 줄들 뒤에 "2017-04-19 0 2017-04-20 0 …"이 온다) 둘 다.
  //  뒤 모양은 쪽마다 날짜 수가 날짜 없는 줄 수와 같을 때만 차례로 짝짓고, 다르면 그 쪽 줄은 넣지 않는다(잔액 검산이 짝을 다시 확인).
  var DATE = /((?:19|20)\d{2})[.\-\/](\d{2})[.\-\/](\d{2})/, from = Math.max(0, am.index - 80), tks = [], tr = /\S+/g, y;
  while ((y = tr.exec(flat))) if (y.index >= from) tks.push({ s: y[0], at: y.index });
  var sOf = function (j) { return (tks[j] || {}).s || ''; };
  var rowAt = function (j) {
    var k = j, tm = '';
    if (TIME.test(sOf(k))) { tm = sOf(k); k++; }
    var w0 = sOf(k), w1 = sOf(k + 1), w2 = sOf(k + 2);
    if (KIND.test(w0) && NUM.test(w1) && NUM.test(w2)) return { tm: tm, kind: w0, amt: w1, bal: w2, next: k + 3 };
    if (NUM.test(w0) && NUM.test(w1) && KIND.test(w2)) return { tm: tm, kind: w2, amt: w0, bal: w1, next: k + 3 };
    return null;
  };
  var rows = [], pend = [], run = [], badPage = 0, lost = 0;
  var flushRun = function () {
    if (run.length && pend.length) { if (run.length === pend.length) pend.forEach(function (p, j) { p.d = run[j]; }); else { badPage++; lost += pend.length; } pend = []; }
    run = [];
  };
  for (var i = 0; i < tks.length; i++) {
    var s = tks[i].s, dm = DATE.exec(s);
    if (/^거래일/.test(s)) { flushRun(); continue; }
    if (dm && TIME.test(sOf(i + 1))) {
      var rw = rowAt(i + 1);
      if (rw) { flushRun(); rw.d = dm[1] + '-' + dm[2] + '-' + dm[3]; rw.start = i; rw.at = tks[i].at; rows.push(rw); i = rw.next - 1; continue; }
    }
    // 머리글 날짜(조회기간 "가 ~ 나", 출력 일시 "날짜 시각")는 쪽 날짜 덩어리에 넣지 않는다 — 다음 계좌 머리글이 앞 쪽 날짜 뒤에 붙어 온다
    if (dm) { if (pend.length && sOf(i - 1) !== '~' && sOf(i + 1) !== '~' && !TIME.test(sOf(i + 1))) run.push(dm[1] + '-' + dm[2] + '-' + dm[3]); continue; }
    if (TIME.test(s)) {
      var rt = rowAt(i);
      if (rt) { if (run.length) flushRun(); rt.d = ''; rt.start = i; rt.at = tks[i].at; rows.push(rt); pend.push(rt); i = rt.next - 1; continue; }
    }
  }
  flushRun();
  if (pend.length) lost += pend.length;
  var n0 = r.거래.length, used = {}, zeroOnly = {};
  rows.forEach(function (rw, idx) {
    if (!rw.d) return;
    var end = idx + 1 < rows.length ? rows[idx + 1].start : Math.min(tks.length, rw.next + 30);
    for (var e2 = rw.next; e2 < end; e2++) if (/^(거래일|계좌별|금융거래|조회기간)/.test(tks[e2].s)) { end = e2; break; } // 쪽 머리글·다음 계좌 머리글 앞에서 끊음
    var rest = tks.slice(rw.next, end).map(function (q) { return q.s; })
      .filter(function (q) { return /[가-힣A-Za-z]/.test(q) && !/^[*\\]+$/.test(q) && !DATE.test(q) && !/^거래일/.test(q); }).join(' ').slice(0, 80);
    var v = Number(rw.amt.replace(/,/g, '')), b = Number(rw.bal.replace(/,/g, ''));
    // 잔액이 느는 쪽: 입금, 지급·출금 취소 / 주는 쪽: 출금·지급, 입금 취소
    var up = (rw.kind === '입금') !== /취소$/.test(rw.kind);
    var len = r.거래.length, ac = '';
    if (accts.length) { accts.forEach(function (q) { if (q.at < rw.at) ac = q.no; }); ac = ac || accts[0].no; }
    docBankStmtRow_(r, rw.d, rw.tm, rw.kind, rest, '', up ? 0 : v, up ? v : 0, b);
    if (r.거래.length > len && ac) { r.거래[r.거래.length - 1].계좌 = ac; used[ac] = 1; }
    else if (ac) zeroOnly[ac] = { 잔액: b, 날짜: rw.d }; // 금액 0원 줄(이자 0원 결산 등)만 — 줄은 넣지 않지만 잔액은 남긴다
  });
  // 금액 있는 거래가 하나도 없는 계좌(0원 이자결산만) — 계좌가 있고 잔액이 얼마인지는 남긴다(상속재산 잔액)
  r.무거래계좌 = Object.keys(zeroOnly).filter(function (k) { return !used[k]; }).map(function (k) { return { 계좌: k, 잔액: zeroOnly[k].잔액, 날짜: zeroOnly[k].날짜 }; });
  if (r.거래.length - n0 < 3) { r.거래.length = n0; return false; }
  if (lost) r.경고.push('날짜와 짝짓지 못한 거래 줄 ' + lost + '개(쪽 ' + badPage + '곳 날짜 수가 줄 수와 다름) — 그 줄은 빼고 정리함(원문 확인)');
  var nAc = Object.keys(used).length;
  if (nAc > 1) r.경고.push('한 파일에 계좌 ' + nAc + '개 — 줄마다 그 앞 계좌번호로 나눔');
  else if (nAc === 1 && !r.계좌번호) r.계좌번호 = Object.keys(used)[0];
  r.서식 = '구분·거래금액 명세표';
  return true;
}

// ③ 앱 거래내역조회 화면 — 날짜 줄 → 시각 줄(거래 시작) → 적요 → ±금액원 → 잔액원
function docBankStmtAppRows_(t, r) {
  if (!/거\s*래\s*내\s*역/.test(t)) return false;
  var lines = t.split(/\r?\n/), d = '', cur = null, n0 = r.거래.length;
  var outOnly = /출\s*금/.test(t.slice(0, 400)) && !/입\s*금/.test(t);
  var flush = function () {
    if (!cur || !cur.nums.length) return;
    var a = cur.nums[0], bal = cur.nums.length > 1 ? cur.nums[1].v * (cur.nums[1].neg ? -1 : 1) : null;
    var dir = a.neg ? 'out' : a.pos ? 'in' : outOnly ? 'out' : '';
    var who = cur.words[0] || '', memo = cur.words.slice(1).join(' ');
    if (dir) docBankStmtRow_(r, cur.d, cur.tm, '', who, memo, dir === 'out' ? a.v : 0, dir === 'in' ? a.v : 0, bal);
    else r.거래.push({ 날짜: cur.d, 시각: cur.tm, 구분: '', 내용: who, 적요: memo, 출금액: 0, 입금액: 0, 금액: a.v, 잔액: bal, 입금: null, 잔액검산: null, 짝확인필요: false });
  };
  lines.forEach(function (L) {
    var dm = /^\s*(20\d{2})\.(\d{2})\.(\d{2})\s*\(/.exec(L); if (dm) { flush(); cur = null; d = dm[1] + '-' + dm[2] + '-' + dm[3]; return; }
    var tm = /^\s*(\d{1,2}:\d{2}:\d{2})\s*$/.exec(L); if (tm && d) { flush(); cur = { d: d, tm: tm[1], words: [], nums: [] }; return; }
    if (!cur) return;
    var am = /^\s*([+-])?\s*(\d{1,3}(?:,\d{3})+)\s*원?\s*$/.exec(L); if (am) { cur.nums.push({ v: Number(am[2].replace(/,/g, '')), neg: am[1] === '-', pos: am[1] === '+' }); return; }
    var w = L.replace(/[|•·]/g, ' ').trim();
    if (w && /[가-힣]{2}/.test(w) && !/^(잔액|직접입력|큰글씨|거래내역조회|대체)$|과거|^\(.*펌뱅킹\)$/.test(w) && cur.nums.length === 0) cur.words.push(w);
  });
  flush();
  if (r.거래.length === n0) return false;
  r.서식 = '앱 거래내역 화면';
  return true;
}

// 잔액 검산 — 이웃 거래와 잔액 차이가 그 줄 금액과 맞는지(최신순·오래된순 중 많이 맞는 쪽). 맞으면 출금·입금도 그것으로 확정
function docBankStmtCheck_(r) {
  var g = r.거래, n = g.length;
  var fit = function (prev, cur) {
    if (!prev || !cur || prev.잔액 == null || cur.잔액 == null || cur.짝확인필요) return null;
    if (prev.계좌 !== cur.계좌) return null; // [2026.11.20] 한 파일 여러 계좌(②-2) — 다른 계좌 줄끼리는 잇지 않는다
    var dlt = cur.잔액 - prev.잔액;
    if (cur.입금 === true) return dlt === cur.금액 ? 'in' : false;
    if (cur.입금 === false) return dlt === -cur.금액 ? 'out' : false;
    return dlt === cur.금액 ? 'in' : dlt === -cur.금액 ? 'out' : false;
  };
  var asc = 0, desc = 0, i;
  for (i = 1; i < n; i++) { if (fit(g[i - 1], g[i])) asc++; if (fit(g[i], g[i - 1])) desc++; }
  var ok = 0, tried = 0;
  for (i = 0; i < n; i++) {
    var prev = asc >= desc ? g[i - 1] : g[i + 1], res = fit(prev, g[i]);
    if (res === null) continue;
    tried++;
    if (res) { ok++; g[i].잔액검산 = true; if (g[i].입금 === null) { g[i].입금 = res === 'in'; if (res === 'in') g[i].입금액 = g[i].금액; else g[i].출금액 = g[i].금액; } }
    else g[i].잔액검산 = false;
  }
  r.검산 = { 맞음: ok, 전체: tried, 순서: asc >= desc ? '오래된순' : '최신순' };
  if (tried >= 3 && ok / tried < 0.5) r.경고.push('잔액 검산이 ' + tried + '줄 중 ' + ok + '줄만 맞음 — 글자인식이 줄·칸 순서를 섞었을 수 있음(금액은 원문 확인)');
  var unk = g.filter(function (x) { return x.입금 === null; }).length;
  if (unk) r.경고.push('출금·입금을 정하지 못한 줄 ' + unk + '개(잔액 검산 안 됨)');
}

function docBankStmtParse_(text) {
  var t = String(text || '');
  if (/잔\s*(액|고)\s*증\s*명|이\s*체\s*확\s*인\s*증/.test(t.slice(0, 600))) return null;
  var r = { 종류: '통장 거래내역', 은행: '', 예금주: '', 계좌번호: '', 거래: [], 경고: [], 통장목록: true, 서식: '' };
  var m = BANK_STMT_NAME_RE_.exec(t.slice(0, 2000)); if (m) r.은행 = m[1] + m[2];
  m = /계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*(\d[\d-]{7,20}\d)/.exec(t); if (m) r.계좌번호 = m[1];
  // [2026.11.20] "예금주 명 ○○"(기업은행 명세표) — 「명」을 건너뛰지 못해 표 머리 "상대 예금주 비고"의 「비고」를 예금주로 읽었다
  m = /(?:고\s*객\s*명|예\s*금\s*주(?:\s*(?:성\s*)?명)?)\s*[:：]?\s*(?!비고|구분|명\s)([가-힣]{2,5})/.exec(t); if (m) r.예금주 = m[1];
  // [2026.10.17 통장 사진·앱 캡처] ④ 잔액 사슬 — 머리글·시각 줄 모양이 없는 화면(시각이 "14:05"뿐인 거래내역조회, 칸이 섞인 사진)
  // [2026.10.18 3차 수정 K] 잔액 사슬만으로 통장이라 보는 문턱을 좁힌다 — 숫자 칸이 많은 다른 서식에서도 "앞 숫자 ± 숫자 = 뒤 숫자"가 우연히 3번 이어진다.
  //  고객A 「부동산임대공급가액명세서」(머리 "수 입 금 액"의 '입금'에 걸려 보증금·월임대료·이자 칸이 가짜 거래 3줄·가짜 국민은행 계좌로),
  //  고객C 「대출 원리금 납입 증명서」("대출잔액" 칸의 '잔액'에 걸려 이자 납입액이 가짜 계좌 061-…·사망 뒤 인출 2,238,948원으로)가 통장으로 잘못 정리됐다.
  //  ① 다른 서식 제목(임대공급가액명세서·원리금/이자 납입 증명서·상환 내역)이 머리에 있으면 사슬로 통장이라 하지 않는다
  //  ② 통장 신호는 거래 칸 낱말로만 — 입금·출금(수입금액·납입금 말고)·찾으신·맡기신, 잔액(대출잔액·잔액증명 말고), 거래내역·입출금내역 화면 제목, 타행이체·송금 적요
  var chainFlat = t.replace(/\s+/g, ''), chainHead = chainFlat.slice(0, 300);
  var chainSig = /(?:^|[^수납])입금(?!계좌)|출금|찾으신|맡기신|(?:^|[^출])잔액(?!증명)|거래내역|입출금내역|타행이체|모바일뱅킹|인터넷뱅킹/;
  var chainOf = function () {
    if (/임대공급가액명세서|(?:원리금|이자)납입(?:증명|확인|내역)|납입증명서|상환(?:내역|증명)서/.test(chainHead) || !chainSig.test(chainFlat)) return null;
    var ch = null; try { ch = docBankChainRows_(t, { book: false }); } catch (e) { ch = null; }
    return ch && ch.rows.length >= 3 && ch.rows.every(function (g) { return g.날짜; }) ? ch : null;
  };
  if (!docBankStmtDelimRows_(t, r) && !docBankStmtTableRows_(t, r) && !docBankStmtKindAmtRows_(t, r) && !docBankStmtAppRows_(t, r)) {
    var ch4 = chainOf(); if (!ch4) return null;
    r.거래 = ch4.rows; r.서식 = '사진·화면(잔액 사슬)';
  }
  docBankStmtCheck_(r);
  // 화면 규칙(②·③)으로 읽었지만 잔액 검산이 절반도 안 맞으면 — 잔액 사슬이 더 많은 줄을 검산하면 그것으로 바꾼다(사슬 밖 후보 줄은 세지 않음)
  if (r.서식 !== '구분자 표' && r.서식 !== '사진·화면(잔액 사슬)' && r.검산 && r.검산.맞음 < r.거래.length * 0.5) {
    var ch5 = chainOf();
    if (ch5 && ch5.rows.filter(function (g) { return !g.사슬밖; }).length > r.검산.맞음) { r.거래 = ch5.rows; r.서식 = '사진·화면(잔액 사슬)'; r.경고 = []; docBankStmtCheck_(r); }
  }
  var looseN = r.거래.filter(function (g) { return g.사슬밖; }).length; // [2026.10.18 3차 수정 K] 사슬 밖 후보 줄 — 출처(사진 글자 그대로·검산 안 됨)를 표에 남긴다
  if (looseN) r.참고 = ['잔액 사슬 밖 줄 ' + looseN + '개(사진 첫·끝 줄) — 금액·부호는 사진 글자 그대로, 앞 잔액이 사진 밖이라 검산 안 됨(원문 확인)'];
  var won = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : ''; };
  var outS = r.거래.reduce(function (s, x) { return s + (x.출금액 || 0); }, 0), inS = r.거래.reduce(function (s, x) { return s + (x.입금액 || 0); }, 0);
  var md = '### 통장 거래내역' + (r.은행 ? '(' + r.은행 + ')' : '') + ' — ' + r.서식 + '\n\n' + docMdTable_([['예금주', r.예금주], ['계좌번호', r.계좌번호], ['거래', r.거래.length + '줄 · 출금 ' + won(outS) + ' · 입금 ' + won(inS)], ['잔액 검산', r.검산 && r.검산.전체 ? r.검산.전체 + '줄 중 ' + r.검산.맞음 + '줄 맞음(' + r.검산.순서 + ')' : '']])
    + '\n\n| 날짜 | 시각 | 구분 | 내용 | 출금 | 입금 | 잔액 | 검산 |\n|---|---|---|---|---|---|---|---|\n'
    + r.거래.slice(0, 80).map(function (g) { return '| ' + [g.날짜, g.시각, g.구분, (g.내용 + (g.적요 ? ' ' + g.적요 : '')).slice(0, 30), g.입금 === null ? '?' + won(g.금액) : won(g.출금액), won(g.입금액), g.잔액 == null ? '' : Number(g.잔액).toLocaleString('ko-KR'), g.짝확인필요 ? '⚠짝' : g.잔액검산 ? '✓' : g.사슬밖 ? '사슬 밖(사진 글자 그대로·검산 안 됨)' : ''].map(function (v) { return String(v).replace(/\|/g, '/'); }).join(' | ') + ' |'; }).join('\n')
    + (r.거래.length > 80 ? '\n\n… 외 ' + (r.거래.length - 80) + '줄' : '') + (r.참고 && r.참고.length ? '\n\n' + r.참고.map(function (w) { return '- 참고: ' + w; }).join('\n') : '') + (r.경고.length ? '\n\n' + r.경고.map(function (w) { return '- ⚠ ' + w; }).join('\n') : '');
  return { type: 'banktx', label: '통장 거래내역', result: r, md: md };
}

function docMdTable_(rows) { rows = rows.filter(function (x) { return x[1] !== undefined && x[1] !== null && x[1] !== ''; }); return rows.length ? '| 항목 | 내용 |\n|---|---|\n' + rows.map(function (x) { return '| ' + x[0] + ' | ' + String(x[1]).replace(/\|/g, '/').replace(/\n/g, ' ') + ' |'; }).join('\n') : ''; }

// 자동 생성 — tools/build-holidays.js가 조견표 1부-02(reftables/1부-02.json)에서 뽑음. 직접 고치지 말 것.
// 법정 공휴일·대체공휴일·임시공휴일 (2015~2030) · 날짜 454개(2005-01-01~2030-12-25)
var NX_HOLIDAY_DATES_ = ["2005-01-01","2005-02-08","2005-02-09","2005-02-10","2005-03-01","2005-04-05","2005-05-05","2005-05-15","2005-06-06","2005-07-17","2005-08-15","2005-09-17","2005-09-18","2005-09-19","2005-10-03","2005-12-25","2006-01-01","2006-01-28","2006-01-29","2006-01-30","2006-03-01","2006-05-05","2006-06-06","2006-07-17","2006-08-15","2006-10-03","2006-10-05","2006-10-06","2006-10-07","2006-12-25","2007-01-01","2007-02-17","2007-02-18","2007-02-19","2007-03-01","2007-05-05","2007-05-24","2007-06-06","2007-07-17","2007-08-15","2007-09-24","2007-09-25","2007-09-26","2007-10-03","2007-12-19","2007-12-25","2008-01-01","2008-02-06","2008-02-07","2008-02-08","2008-03-01","2008-04-09","2008-05-05","2008-05-12","2008-06-06","2008-08-15","2008-09-13","2008-09-14","2008-09-15","2008-10-03","2008-12-25","2009-01-01","2009-01-25","2009-01-26","2009-01-27","2009-03-01","2009-05-02","2009-05-05","2009-06-06","2009-08-15","2009-10-02","2009-10-03","2009-10-04","2009-12-25","2010-01-01","2010-02-13","2010-02-14","2010-02-15","2010-03-01","2010-05-05","2010-05-21","2010-06-02","2010-06-06","2010-08-15","2010-09-21","2010-09-22","2010-09-23","2010-10-03","2010-12-25","2011-01-01","2011-02-02","2011-02-03","2011-02-04","2011-03-01","2011-05-05","2011-05-10","2011-06-06","2011-08-15","2011-09-11","2011-09-12","2011-09-13","2011-10-03","2011-12-25","2012-01-01","2012-01-22","2012-01-23","2012-01-24","2012-03-01","2012-04-11","2012-05-05","2012-05-28","2012-06-06","2012-08-15","2012-09-29","2012-09-30","2012-10-01","2012-10-03","2012-12-19","2012-12-25","2013-01-01","2013-02-09","2013-02-10","2013-02-11","2013-03-01","2013-05-05","2013-05-17","2013-06-06","2013-08-15","2013-09-18","2013-09-19","2013-09-20","2013-10-03","2013-10-09","2013-12-25","2014-01-01","2014-01-30","2014-01-31","2014-02-01","2014-03-01","2014-05-05","2014-05-06","2014-06-04","2014-06-06","2014-08-15","2014-09-07","2014-09-08","2014-09-09","2014-09-10","2014-10-03","2014-10-09","2014-12-25","2015-01-01","2015-02-18","2015-02-19","2015-02-20","2015-03-01","2015-05-05","2015-05-25","2015-06-06","2015-08-14","2015-08-15","2015-09-26","2015-09-27","2015-09-28","2015-09-29","2015-10-03","2015-10-09","2015-12-25","2016-01-01","2016-02-07","2016-02-08","2016-02-09","2016-02-10","2016-03-01","2016-04-13","2016-05-05","2016-05-06","2016-05-14","2016-06-06","2016-08-15","2016-09-14","2016-09-15","2016-09-16","2016-10-03","2016-10-09","2016-12-25","2017-01-01","2017-01-27","2017-01-28","2017-01-29","2017-01-30","2017-03-01","2017-05-03","2017-05-05","2017-05-09","2017-06-06","2017-08-15","2017-10-02","2017-10-03","2017-10-04","2017-10-05","2017-10-06","2017-10-09","2017-12-25","2018-01-01","2018-02-15","2018-02-16","2018-02-17","2018-03-01","2018-05-05","2018-05-07","2018-05-22","2018-06-06","2018-06-13","2018-08-15","2018-09-23","2018-09-24","2018-09-25","2018-09-26","2018-10-03","2018-10-09","2018-12-25","2019-01-01","2019-02-04","2019-02-05","2019-02-06","2019-03-01","2019-05-05","2019-05-06","2019-05-12","2019-06-06","2019-08-15","2019-09-12","2019-09-13","2019-09-14","2019-10-03","2019-10-09","2019-12-25","2020-01-01","2020-01-24","2020-01-25","2020-01-26","2020-01-27","2020-03-01","2020-04-15","2020-04-30","2020-05-05","2020-06-06","2020-08-15","2020-08-17","2020-09-30","2020-10-01","2020-10-02","2020-10-03","2020-10-09","2020-12-25","2021-01-01","2021-02-11","2021-02-12","2021-02-13","2021-03-01","2021-05-05","2021-05-19","2021-06-06","2021-08-15","2021-08-16","2021-09-20","2021-09-21","2021-09-22","2021-10-03","2021-10-04","2021-10-09","2021-10-11","2021-12-25","2022-01-01","2022-01-31","2022-02-01","2022-02-02","2022-03-01","2022-03-09","2022-05-05","2022-05-08","2022-06-01","2022-06-06","2022-08-15","2022-09-09","2022-09-10","2022-09-11","2022-09-12","2022-10-03","2022-10-09","2022-10-10","2022-12-25","2023-01-01","2023-01-21","2023-01-22","2023-01-23","2023-01-24","2023-03-01","2023-05-05","2023-05-27","2023-05-29","2023-06-06","2023-08-15","2023-09-28","2023-09-29","2023-09-30","2023-10-02","2023-10-03","2023-10-09","2023-12-25","2024-01-01","2024-02-09","2024-02-10","2024-02-11","2024-02-12","2024-03-01","2024-04-10","2024-05-05","2024-05-06","2024-05-15","2024-06-06","2024-08-15","2024-09-16","2024-09-17","2024-09-18","2024-10-01","2024-10-03","2024-10-09","2024-12-25","2025-01-01","2025-01-27","2025-01-28","2025-01-29","2025-01-30","2025-03-01","2025-03-03","2025-05-05","2025-05-06","2025-06-03","2025-06-06","2025-08-15","2025-10-03","2025-10-05","2025-10-06","2025-10-07","2025-10-08","2025-10-09","2025-12-25","2026-01-01","2026-02-16","2026-02-17","2026-02-18","2026-03-01","2026-03-02","2026-05-01","2026-05-05","2026-05-24","2026-05-25","2026-06-03","2026-06-06","2026-07-17","2026-08-15","2026-08-17","2026-09-24","2026-09-25","2026-09-26","2026-10-03","2026-10-05","2026-10-09","2026-12-25","2027-01-01","2027-02-06","2027-02-07","2027-02-08","2027-02-09","2027-03-01","2027-05-01","2027-05-03","2027-05-05","2027-05-13","2027-06-06","2027-07-17","2027-07-19","2027-08-15","2027-08-16","2027-09-14","2027-09-15","2027-09-16","2027-10-03","2027-10-04","2027-10-09","2027-10-11","2027-12-25","2027-12-27","2028-01-01","2028-01-26","2028-01-27","2028-01-28","2028-03-01","2028-04-12","2028-05-01","2028-05-02","2028-05-05","2028-06-06","2028-07-17","2028-08-15","2028-10-02","2028-10-03","2028-10-04","2028-10-05","2028-10-09","2028-12-25","2029-01-01","2029-02-12","2029-02-13","2029-02-14","2029-03-01","2029-05-01","2029-05-05","2029-05-07","2029-05-20","2029-05-21","2029-06-06","2029-07-17","2029-08-15","2029-09-21","2029-09-22","2029-09-23","2029-09-24","2029-10-03","2029-10-09","2029-12-25","2030-01-01","2030-02-02","2030-02-03","2030-02-04","2030-02-05","2030-03-01","2030-03-27","2030-05-01","2030-05-05","2030-05-06","2030-05-09","2030-06-06","2030-06-12","2030-07-17","2030-08-15","2030-09-11","2030-09-12","2030-09-13","2030-10-03","2030-10-09","2030-12-25"];

// 저절로 만든 파일 — 고치지 말고 tools/build-name-words.js를 다시 돌릴 것(빈 서식 629장·법령 131개에서 뽑음, 고객 자료 없음)
// 「사람 이름이 될 수 없는 낱말」 — 두 글자 3254개·세 글자 5960개(성씨로 시작하는 것 + 증명서 낱말). 붙여 적어 길이로 자른다.
var NAME_WORDS_2_ = '명절명함소식가수갈래갈리갈음갈탄감가감경감구감금감급감납감독감량감리감면감봉감사감소감속감시감액감자감점감정감지감차감축감춘감치감퇴감호감화강관강내강당강도강등강박강사강선강연강원강제강좌강중강화개간개근개념개당개량개로개를개만개발개방개별개비개산개서개선개설개수개시개씩개업개요개월개의개인개임개입개정개조개준개찰개체개최개축개편개폐개회견딜견본견적견주견준견줄견줌견줘견책견품견해경감경개경계경고경과경기경남경동경량경력경로경륜경리경마경매경보경북경비경사경성경업경에경영경우경위경유경을경작경정경제경주경중경증경차경찰경품경합경험경호계가계금계기계단계란계량계류계를계면계모계몽계부계분계비계사계산계상계속계수계액계약계에계열계와계원계의계자계정계좌계측계층계통계획고가고강고객고균고금고급고기고납고도고등고려고령고로고른고를고리고막고만고무고문고발고상고서고속고시고안고압고액고양고에고온고용고운고유고율고의고자고장고정고증고지고철고체고쳐고충고치고친고칠고침고통고품고한고할고향고효곡류곡물곡분공간공개공격공고공공공과공구공급공기공냉공단공동공된공란공람공로공립공매공모공무공문공백공법공보공부공사공소공시공식공업공여공연공예공용공유공익공장공적공정공제공조공중공짜공차공채공탁공통공판공포공표공품공학공항공해구가구간구거구글구급구내구는구동구두구로구를구리구매구문구법구별구분구비구성구세구속구술구안구에구역구와구의구인구입구제구조구주구직구청구체구축구충구하구할구현구호구획국가국고국내국립국명국문국민국방국보국선국세국악국에국외국유국의국인국장국적국제국채국토국회권고권과권리권역권원권유권을권의권익권인권자권장권한근거근로근무근속근육근처금건금고금공금과금괴금등금리금명금불금산금상금성금속금손금액금에금융금은금을금의금이금전금지금품금한금형금회기가기각기간기계기관기구기권기금기기기납기념기능기도기란기로기록기를기말기명기물기반기법기본기부기분기사기산기상기선기속기수기숙기술기신기압기어기억기업기에기여기예기와기왕기원기의기일기입기자기장기재기전기존기준기중기증기체기초기축기타기판기피기한기형기호기화기회기획길로길이길잡김밥김치나가나군나길나노나누나눈나눔나눠나라나를나면나목나에나오나온나옴나와나왔나의나이나중나지나타나프나필남구남김남녀남는남산남성남시남아남용남은남을남의남지남편내가내게내고내과내구내국내기내놓내는내도내란내로내륙내린내면내부내수내실내야내어내에내역내열내외내용내의내줄내지내항내화노광노내노동노드노란노력노령노무노사노새노선노순노심노용노인노점노출노화노후뇌물단가단건단계단기단독단말단미단서단속단수단순단어단에단용단위단을단의단일단절단정단조단주단지단체단추단축담고담근담당담배담보담상담아담은담의담한담할당구당국당금당기당뇨당류당부당분당사당산당시당액당연당원당월당일당좌당첨당초당한당해당후도검도곡도구도금도급도난도농도는도달도등도란도래도로도록도료도를도매도면도명도배도별도보도봉도분도산도서도선도세도소도수도시도심도안도액도에도와도용도움도의도입도장도주도중도차도청도체도초도축도크도포도품돈으돈은돈을돈의돈이두게두고두기두께두는두당두되두류두며두면두발두부두수두어두지등과등관등교등국등급등기등도등란등록등본등사등양등에등여등으등은등을등의등이등인등일등재등지등촌라고라는라도라디라란라목라벨라부라소라에라의라인란과란도란부란에란은란을란의란이란한래내래액래의려는려면로그로니로를로만로봇로부로서로소로써로자로직로컬로터로프류를류별류소류의류제리과리그리법리수리스리인리지리츠리콘리클리터리튬마가마감마다마련마리마모마목마비마소마실마에마을마의마지마치마친마카만기만든만들만듦만료만명만분만약만원만을만의만인만일만큼만톤만한만화매각매길매년매달매도매를매립매매매수매업매연매월매일매입매장매점매주매체매출매회명과명단명당명동명령명륜명만명목명부명서명성명세명승명시명씩명에명예명은명을명의명이명인명칭명한명할모가모금모는모델모뎀모두모듈모든모래모르모를모름모리모사모성모션모순모습모아모양모은모음모의모자모조모집모터모피모형묘목묘지문고문구문단문답문리문서문안문언문예문의문자문장문제문턱문학문화미각미결미국미군미끼미납미달미등미래미리미만미비미성미세미수미술미용미정미제미지미착미첨미치미칠미터미혼미화미환민간민국민박민법민원박동박막박사박판반기반납반년반대반도반려반박반복반수반씩반액반영반응반입반제반죽반지반출반한반환방광방문방법방벽방사방산방석방송방식방안방어방에방역방열방위방음방재방적방제방지방진방침방학방해방향방호방화배가배관배구배금배급배기배너배달배당배로배를배부배분배상배서배석배송배수배액배양배에배열배우배율배의배임배전배정배제배지배출배치배포배합백만백삼백신백업백원범선범어범위범일범죄범칙범한벽돌벽의벽지변경변동변론변제변조변질변형변화변환복구복권복귀복도복리복무복본복사복수복식복원복지복직복층복합봉강봉급봉사봉안봉인봉지봉투부가부과부근부금부기부녀부는부담부당부대부도부동부두부득부로부록부를부름부모부문부번부본부부부분부산부상부서부선부설부세부속부수부순부식부실부양부에부여부와부원부위부유부의부인부장부재부정부제부족부지부진부착부채부천부칙부탄부터부토부패부표부품부피부한부할부합부항부호부활빈란빈집빈칸사건사격사고사권사기사는사단사당사도사람사랑사례사료사립사망사목사무사물사번사변사본사산사상사서사세사슬사슴사신사실사안사업사에사와사외사용사원사위사유사육사의사이사임사장사적사전사정사주사중사증사진사찰사채사택사퇴사한사항사회사후삼성상가상각상계상관상근상금상급상기상단상담상당상대상도상동상무상벌상법상병상봉상생상세상소상속상수상습상승상시상식상실상액상업상에상여상영상용상위상의상이상인상임상자상장상점상주상중상증상태상토상표상품상필상하상한상해상향상호상환상황서가서구서는서로서류서를서면서명서민서발서버서비서상서식서에서예서울서의서장서적서체서화석면석물석사석영석유석재석조석탄석회선거선고선과선광선교선급선납선내선도선람선례선물선박선반선발선별선불선수선원선의선임선입선장선적선전선정선종선질선창선출선택선포선표선회설계설립설명설비설육설의설자설장설정설치설탕설해섭씨성격성공성과성금성냥성년성능성당성립성명성별성분성실성씨성에성우성을성의성인성장성적성질성축성충성취성한성할성형소가소각소개소견소계소관소금소급소년소는소독소득소로소를소리소매소멸소명소모소방소법소변소비소성소속소송소수소스소실소아소액소에소와소요소유소음소의소자소장소재소정소주소중소지소집소추소켓소통소파소형소화소환손가손괴손금손녀손님손목손비손상손실손에손으손의손익손자손해송객송금송달송된송리송부송세송수송신송업송전송출송통송환순간순도순번순서순손순수순위순으순이순익순자순차순환승강승객승계승급승낙승단승선승용승인승진승차승품승합시가시각시간시계시공시급시기시나시는시도시력시로시를시멘시민시설시세시술시스시시시약시업시에시와시의시일시작시장시점시정시중시차시책시체시추시켜시킨시킬시트시한시행시험시효시흥신고신구신규신념신도신뢰신리신문신발신부신분신상신선신설신앙신약신용신원신의신재신주신차신청신체신축신탁신품신호심각심리심문심볼심부심사심신심의심장심판심한심히아날아는아니아닌아닐아님아동아래아목아산아연아직아침아크안건안경안과안내안된안료안마안분안에안은안을안의안이안인안전안정안쪽안치안함애로야간야구양과양극양도양로양륙양립양말양벌양봉양산양성양수양식양육양을양의양자양잠양쪽양축양측양친양코양팔양평어구어긴어깨어느어디어떠어떤어렵어류어림어망어목어민어서어선어야어업어음어장어제어촌어획엄지여가여객여건여과여관여권여금여기여는여단여러여럿여로여백여부여비여섯여성여수여신여액여의여자여지여쭐여쭘여하여행연간연거연결연계연고연구연극연금연기연다연대연도연동연락연령연로연료연립연마연말연면연방연번연부연비연사연산연성연세연소연속연수연식연신연안연액연연연예연월연의연임연자연장연접연조연차연착연체연초연출연탄연한연혁염료염병염색염소염수염장염전염호영구영농영덕영리영림영문영상영수영아영어영업영에영역영위영유영으영은영을영의영장영주영중영치영토영한영해영향영화예계예고예규예금예납예능예로예를예방예산예상예수예술예시예식예약예에예와예외예우예입예전예정예측예치예탁오기오는오늘오도오락오래오랜오류오리오면오물오븐오수오염오용오전오후옥동옥소옥외옥탑온도온라온수온실온천옹기왕복요건요경요구요금요령요리요법요소요약요양요업요율요인요일요지요청요트요하요한요할용강용건용구용권용기용도용된용량용분용서용선용수용액용어용에용역용율용융용을용이용자용장용적용접용제용지용품용한용해우는우대우동우드우려우를우리우만우물우선우송우수우에우의우자우정우주우측우편우표우회운동운반운송운수운영운용운임운전운항운행운휴원가원격원계원고원과원금원단원도원동원래원료원만원문원본원수원시원씩원안원양원에원용원유원으원은원을원의원이원인원입원자원장원재원전원정원제원증원지원천원초원칙원통원판원형원화위기위난위락위를위반위법위부위생위성위약위에위와위원위의위임위자위장위조위쪽위촉위치위탁위팔위하위한위해위헌위험위협유가유골유급유기유도유동유래유량유럽유류유를유리유무유발유보유사유산유상유선유아유압유언유연유예유용유우유의유인유조유족유죄유증유지유체유출유치유통유학유한유해유행유형유흥육과육류육비육상육성육아육우윤년윤리은닉은폐은항은행음극음료음반음성음수음식음악음압음영음원음을음의음할음향이것이고이곳이관이권이나이내이농이는이다이달이동이드이득이들이때이라이란이래이런이력이로이른이를이름이며이면이물이므이미이민이번이법이사이산이상이송이수이스이어이에이연이오이와이외이용이웃이월이유이윤이율이은이의이익이임이입이자이전이점이주이중이지이직이천이체이탈이터이하이한이해이행이혼이후인가인간인감인건인격인계인공인과인구인근인낙인당인도인된인등인락인력인료인만인명인목인문인물인별인사인산인삼인상인세인쇄인수인식인실인양인에인용인원인은인을인의인이인일인입인자인재인적인접인정인증인지인척인천인체인출인치인턴인하인한인할인해인허인형임금임기임대임면임명임목임무임분임상임시임신임야임업임용임원임을임의임지임차임치자가자간자격자경자계자구자국자금자기자나자녀자는자도자동자들자등자란자력자로자료자를자리자막자만자매자명자목자문자번자본자사자산자상자석자선자성자세자수자시자신자에자연자영자와자용자원자유자율자의자인자일자재자전자정자주자중자진자체자치자칭자택자해자활장과장관장교장기장년장당장등장래장려장례장루장류장묘장법장부장비장사장성장소장식장애장에장외장은장을장의장이장인장점장제장주장충장치장품장학장한장해장형저가저감저금저당저동저리저수저순저온저유저율저장저절저지저축저하저항전각전공전과전구전국전그전극전근전기전날전남전년전단전달전담전당전대전도전동전득전략전력전로전망전무전문전보전부전북전분전사전산전성전세전소전속전송전시전신전압전액전에전엔전용전원전월전은전을전의전이전인전일전임전입전자전쟁전전전제전조전지전직전질전차전체전출전치전통전투전파전표전학전항전해전혀전화전환전후점검점당점소점수점술점용점원점유점은점을점이점자점착점토점포정관정구정기정년정답정당정도정련정렬정리정맥정밀정박정보정본정부정비정산정상정세정수정식정신정액정에정원정을정의정장정전정정정제정지정직정착정찰정책정치정통정하정한정할정함정합정해정형정화정황정히제거제고제곱제공제과제구제금제기제대제도제동제련제로제를제명제모제목제반제받제방제보제복제사제세제시제신제안제어제외제원제자제작제재제적제정제제제조제주제준제척제철제출제판제품제한제항제호제화제휴조가조각조건조경조기조나조는조달조당조력조례조로조를조리조림조립조명조문조물조및조부조비조사조산조서조성조세조수조심조약조언조업조에조와조용조원조을조의조작조절조정조제조종조중조직조치조특조합조항조향조회종가종결종교종기종단종된종란종래종로종료종류종목종묘종물종별종부종사종소종양종업종에종의종이종자종전종제종족종중종코종합좌당좌동좌수좌우좌의좌장좌초주가주간주거주고주관주권주금주급주기주는주당주된주둔주로주류주를주무주문주민주방주변주별주사주석주선주세주소주수주시주식주신주실주심주안주어주업주에주요주의주인주일주입주자주장주재주전주점주정주제주조주주주지주체주택주파주한주행주형준공준과준다준란준비준세준수준액준용준은준을준일준칙준하준한증가증감증강증거증구증권증금증기증대증명증발증빙증상증서증설증식증액증언증에증여증을증인증자증지증진증착증축증표지가지갑지구지국지금지급지나지난지날지낸지낼지는지능지니지닌지도지등지란지료지를지만지며지명지목지문지방지배지번지변지부지분지사지상지서지선지소지수지시지식지어지에지역지연지열지울지움지원지위지은지의지인지장지적지점지정지주지중지지지진지질지참지청지체지초지출지침지켜지표지하지형지휘진공진다진단진도진동진료진법진보진비진술진실진을진전진주진찰진폐진행진흥차가차감차기차단차등차량차령차례차류차를차만차명차목차법차변차선차세차손차수차액차에차용차원차월차이차익차임차입차재차종차주차질차체창고창구창동창문창업창작창출창호채광채굴채권채널채를채만채무채색채소채수채염채용채우채운채움채워채유채의채점채취채택채팅천공천막천만천명천분천억천연천원천일천재천호초거초경초고초과초기초도초등초로초본초안초에초일초정초지초청최고최근최대최상최소최신최장최저최적최종최초최후추가추계추나추납추락추론추모추산추심추인추적추정추진추징추천추첨추출추측추후탁구탁등탁송탁을탁의탁자탁주탄소탄약태그태극태료태아태양태워판결판금판단판독판례판만판매판별판사판에판으판은판을판의판이판정판지판촉판화편성편에편을편의편익편입편제편집평가평균평면평생평수평온평지평창평촌평판포괄포기포대포상포장포집포탈포태포털포토포함포획표가표구표기표는표란표로표를표만표면표본표상표시표에표와표의표적표준표지표창풍동풍력풍속피고피난피복피부피상피서피울피자피치피할피해필경필동필드필레필름필수필요필지필터하거하게하고하급하기하나하는하단하던하동하되하라하락하려하루하며하면하목하물하므하수하숙하신하실하에하여하역하였하위하이하인하자하중하지하천하한하향학과학교학기학년학대학력학문학비학사학생학술학습학식학업학원학위학적한강한계한국한글한눈한다한도한두한명한미한방한법한복한부한세한시한식한액한약한옥한우한이한정한쪽한초한편한한한할한함한해한후함께함된함량함수함에함유함은함을함정해가해결해고해난해당해도해동해를해면해명해부해산해상해석해설해소해안해야해약해양해에해외해원해의해임해제해줄해지해체해촉해친해칠해태해한해할허가허권허락허리허용허위현가현금현대현물현미현상현실현액현역현원현장현재현주현지현행현황형강형기형량형법형별형사형상형성형식형을형의형이형자형제형질형태형편형평호가호나호는호다호란호로호를호만호별호서호선호수호스호실호에호와호외호의호전호점호제호주호중호증호천호출호터호텔홍보홍제홍채화가화면화물화법화상화소화약화장화재화주화폐화학화합화해화훼환가환경환급환기환류환매환산환수환에환원환율환입환자환적환지황지후가후각후견후공후금후단후를후면후방후보후생후세후소후수후에후연후원후의후인후자후행흥에연휴설날추석성탄공휴주말신년송년여름주초연중연내장마주차계절강의공지';

var NAME_WORDS_3_ = '공들일용세금갈리면갈리므갈린다갈림길갈음한갈음할갈음해감가상감경된감경할감광성감독상감독자감독청감독할감리등감리업감리할감마선감면대감면되감면된감면등감면받감면분감면세감면소감면액감면율감면중감면표감면하감면한감면할감면후감사록감사반감사원감사인감사중감사한감산할감삼동감상실감소된감소란감소분감소액감소자감소한감소할감속기감시권감싸는감안해감액된감액한감액할감염병감염성감염의감자한감자후감정서감정인감정적감정평감정한감축량감퇴된강동구강릉시강북구강사료강상면강서구강연료강의료강의실강인한강주물강진군강하고강하면강행한강화군개개의개관한개구리개그맨개량비개량한개량할개발된개발법개발비개발용개발일개발자개발하개발한개발할개방형개별법개별분개별적개비당개비수개산급개선된개선한개설된개설일개설자개설한개설할개수한개시되개시된개시될개시사개시월개시일개시하개시한개시할개업비개업일개업한개업할개월간개월까개월내개월분개월수개월씩개월인개월째개월후개인간개인등개인별개인분개인사개인용개인인개인일개인지개인형개임할개입권개정되개정된개정될개정등개정령개정문개정법개정분개정으개정판개정한개정할개정함개질기개체용개최된개최일개최한개최할개폐기개포동개표가견과류견기업견본비견본용견본품견적서견주기견주어견준다경감된경감률경감받경감액경감율경감한경감할경계벽경계표경과된경과분경과시경과일경과한경과할경과후경관의경규제경기부경기장경량화경로자경료한경륜등경륜장경리한경리할경마장경매권경매인경매한경매할경미한경비등경비업경비용경비원경비율경비중경비직경산시경상적경영권경영상경영자경영주경영하경영학경영한경영할경우나경우들경우라경우란경우별경우부경우일경의로경인로경작상경작지경작한경작할경쟁력경정된경정될경정등경정법경정일경정하경정한경정할경제력경제부경제성경제운경제적경제학경조금경조사경주시경주장경찰관경찰서경찰용경찰청경춘로경품권경합된경합한계급을계기술계량기계량적계룡시계산값계산기계산동계산되계산된계산등계산란계산명계산상계산서계산시계산식계산액계산원계산일계산표계산하계산한계산할계산함계산합계산해계산형계상된계상액계상하계상한계상할계속된계속될계속적계속한계속할계약관계약금계약등계약분계약상계약서계약일계약자계약직계약한계엄법계에서계입한계절적계정간계정명계정별계좌간계좌번계좌일계좌주계측제계하여계획서고가물고가양고감도고강성고객께고객님고객명고객용고객팀고공품고규소고금리고기능고납부고내열고단열고도화고려한고려할고려해고령군고령자고르고고르기고르면고르지고른다고모리고목의고밀도고발된고발한고발할고배당고배율고봉로고분자고성군고성능고성리고성읍고소가고속성고속탐고수율고순도고시된고시라고시문고시분고시원고시일고시하고시한고시할고신뢰고양시고용노고용된고용될고용량고용률고용보고용상고용원고용인고용일고용자고용종고용주고용한고용할고위험고유목고유번고유한고융점고의나고인성고잔동고잔점고전압고전을고정급고정된고정밀고정비고정식고정자고정할고정형고주파고중량고지나고지된고지받고지분고지서고지액고지일고지한고지할고지해고진공고집적고창군고청정고촌읍고출력고치고고치기고치면고치지고친다고탄성고품위고하되고혈압고화질고효율고휘도고흥군곡성군공개된공개될공개한공개할공개합공고된공고일공고한공고할공공성공공주공과금공권에공급대공급된공급량공급률공급망공급받공급분공급시공급업공급용공급월공급일공급자공급하공급한공급할공기업공납금공단등공동명공동양공동으공동주공로금공매등공매일공매할공모한공무원공문서공민권공부상공사관공사명공사비공사업공사채공시되공시된공시일공시지공시한공시할공신력공압식공업용공여한공여할공연권공연법공연자공연장공예원공원료공유권공유물공유인공유자공익상공익성공익적공인된공작물공작용공장명공장설공장용공장인공정별공정성공정시공정용공정한공제감공제금공제대공제되공제된공제란공제료공제받공제부공제분공제세공제액공제업공제율공제하공제한공제할공제회공조기공주시공중합공증인공증필공지능공직에공청회공탁된공탁물공탁소공탁일공탁한공탁할공통되공통분공통사공통점공통층공평을공평한공포일공포한공포후공표된공표한공표할공하는공학적공휴일관공서구간별구까지구독료구동차구동체구동할구두류구례군구로구구로동구리시구리점구마다구매자구매한구매할구미동구미로구미시구별할구분대구분되구분된구분될구분란구분별구분코구분표구분하구분한구분할구분해구비된구상권구상금구상한구성된구성될구성용구성원구성품구성하구성한구성할구세인구속력구암리구원의구월동구월점구입분구입비구입일구입자구입처구입한구입할구조개구조된구조료구조물구조용구조자구조재구조적구조체구조한구조화구주식구직자구채무구청장구체성구체적구축물구축한구포동구하고구하기구현하구현한구획된구획별구획할국가나국가등국가명국가별국가유국가인국가전국가코국고금국공립국공채국기법국기원국내거국내분국내사국내영국내외국내원국내인국내일국민연국민인국방부국법인국세기국세등국세징국세청국악인국에서국외등국외인국외투국으로국적법국적자국제적국제표국채등국채법국코드국토부국회법군수인궁금한궁도장권고할권광로권리금권리나권리등권리락권리인권리일권리자권면액권면에권번호권상의권선동권장대권장할권주식권한없근거란근거리근거법근거조근거한근력이근로복근로소근로일근로자근로한근로할근무복근무상근무월근무일근무자근무지근무처근무한근무할근저당금강로금곡동금곡리금관련금광동금남리금릉역금빛로금산군금산입금성면금소득금속괴금속류금속선금속제금속형금액란금액별금액으금액인금액일금액임금액중금요일금융기금융업금융채금잔액금전등금전으금전인금전적금제품금지금금지나금지된금지될금지할금천구금천점금촌동금치산금형원금환입기가스기각할기간내기간란기간망기간별기간분기간으기간제기간중기간표기계명기계적기공료기공제기관명기관인기관장기관지기관차기구인기금인기기용기기인기납부기념품기능별기능성기능원기능적기능직기능형기능화기다림기대지기대할기동력기록된기록물기록상기록으기록한기록할기르는기름을기명식기명인기밀력기밀비기밀을기반으기본값기본급기본법기본율기본으기본적기부금기부될기부받기부일기부자기부처기부한기산연기산일기산점기산할기성고기소된기숙사기술명기술사기술서기술성기술인기술자기술적기술직기신고기신청기안자기억으기업간기업들기업명기업외기업인기업일기여금기여분기여한기여할기인한기입한기입할기입합기입해기자재기장군기장된기장료기장부기장시기장읍기장자기장팀기장한기재된기재될기재란기재례기재액기재한기재할기재합기재해기제출기준달기준등기준면기준시기준액기준월기준율기준으기준인기준일기증받기증한기지국기초잔기초한기타란기타분기타소기타층기표된기피한기피할기하게기하여기한까기한내기한부기한분기한으기한인기한일기한후기환급기획된기획업기획자길음동길잡이길주로김우수김제시김종모김천시김치류김포시김포점김해시김해점나고향나노급나노섬나누고나누기나누어나눈다나눠서나뉘면나뉘어나대지나란히나머지나목중나성동나아가나오게나오고나오면나온다나우루나주시나타난나타낸나토지나트륨나프타남거나남기고남긴다남녀용남는다남대로남대문남산동남양주남에게남원시남으면남자용남창동남포동남해군남현동내거나내국법내국세내국인내단열내도록내려고내려는내려면내려진내리지내마모내부용내분비내수면내식성내야할내약성내에서내역란내역서내역으내열성내외륜내외부내용란내용상내용연내장된내장용내장품내장형내재한내재화내전압내주고내주는내주지내한성노기술노동력노동부노동절노래방노량진노력한노무비노무자노무제노무직노벨상노숙인노연로노원구노원로노인등노인성노조에노출된노출될노하우노후화뇌병변뇌사자단가란단계동단계별단계적단구동단독으단리채단말기단방향단백질단서다단서중단속상단속적단순율단순직단순한단순히단시간단양군단열재단위당단으로단일성단일화단조원단지별단체나단체명단체용단체인단체일단체중단축된단축률단축분단축한단축할단축형단학장담금의담당관담당자담당하담당한담당할담보권담보나담보된담보물담보적담보하담보한담보할담양군담하는담한다담해야당구장당금액당기말당기분당기중당기회당나귀당뇨병당란에당면한당분간당사국당사자당산동당연직당연한당연히당월분당진군당진시당첨금당첨된당첨자당초분당하는당하지당한다당해연도가니도곡동도곡리도과한도관에도금업도금원도급인도급자도급한도달된도달한도달할도덕상도래분도래한도로명도로법도매상도매업도메인도모를도모할도박장도봉구도서관도서명도선료도선법도선사도선업도소득도소매도시공도시형도어락도예가도와야도와준도입시도입한도입할도자기도장원도전재도정업도제식도지사도차익도착지도착한도착할도축업도출을도출한도포제도피할도하는도화동동장인두거나두나무두목을두번째두시면두어야두자리두호동등급별등급인등기나등기된등기등등기면등기부등기상등기소등기용등기일등기한등기할등기후등대료등록된등록령등록번등록부등록세등록시등록신등록일등록자등록증등록지등록질등록한등록할등받이등방압등보다등본등등본상등부터등사할등에게등에서등위별등이나등이란등이면등재된등재한등재할등초본라디오라목란라목중라부안라스틱라우터라이다라이터란까지란부터란에서란으로란이며래가액래건수래계좌려하여로그인로보트로봇용로부터로자별로토콜로하고로한다리강도리기술리까지리대장리드탭리법인리볼버리사주리스료리스크리스트리액터리터당리튬계리하는리합금마감일마권세마들로마란은마련한마련할마리당마모량마목중마무리마사지마세요마스크마시고마약류마을회마장로마지막마진의마찰을마쳤을마취과마취제마치고마치면마케팅마켓팅마트기마포구마포동만기일만나서만나지만달러만담가만드는만든다만들고만들기만들라만들어만들지만료된만료될만료일만료전만료점만료한만리동만석로만원씩만원으만원인만원일만으로만이다만족도만족하만화소매각된매각액매각한매각할매기에매긴다매뉴얼매니저매도된매도등매도량매도시매도용매도인매도일매도자매도한매도할매등이매립량매립지매립한매매계매매나매매된매매등매매용매매익매매인매매한매매할매반기매분기매산로매수량매수인매수일매수자매수한매수할매쉬업매스를매월말매월분매입란매입분매입비매입액매입일매입자매입처매입한매장량매장물매출된매출란매출분매출시매출액매출일매출처매출한매탄동매표원매헌로맹점에명도비명동길명령사명료도명륜동명마다명목상명백한명백할명백히명부등명세등명세란명세서명시된명시한명시할명에게명으로명의신명의인명의일명의자명이나명이상명지동명칭란명하고명하기명하는명해야명확성명확한명확히모금액모노머모니터모델링모델명모듈화모르면모바일모법인모본의모사한모서리모아서모양으모양인모으기모은다모자란모직물모집인모집처모집한모집할모회사묘지인묘토인무명남무명녀무인용묵비의묵시의문경시문구용문답서문래동문서나문서명문서별문서확문신술문언대문언상문언엔문언으문의처문의하문자나문정동문제점문학관문현동문호리문화동문화비문화재문화체미가맹미가입미개설미결제미경과미계상미공제미과세미관형미교부미군인미금로미금역미기재미납된미납부미납세미납액미납입미납자미납한미달된미달될미달액미달일미달하미달한미달할미대조미도래미동의미등기미등록미디어미래형미량의미루어미립자미만인미만일미만자미반출미발급미변경미보관미보유미부착미분양미분탄미분할미비된미비한미사용미상임미생물미선정미성년미소명미수금미수령미수범미수액미수취미숙아미술관미술품미승계미승인미신고미신청미아동미열거미용업미이행미인용미임대미입금미작성미적용미전송미정한미제공미제출미종결미종사미준공미지급미지출미집행미징수미출금미충족미치게미치면미치지미치치미친다미필된미해당미행사미혼모미혼인미확보미확인미확정미환급미환류미환수미활용미희망민간매민간인민락동민법상민법제민영화민예품민원실민원용박람회박물관박약자반기납반기별반납금반납한반납할반대한반도체반드시반려될반맹증반복적반송동반송처반영된반영한반영할반영함반영해반올림반입된반입액반입일반입자반입한반입할반제품반출된반출분반출액반출일반출자반출한반출할반치폭반포동반하는반하여반하지반함을반환금반환된반환받반환액반환하반환한반환할발급용발행자방과후방교동방교리방문한방배동방법으방법중방사능방사선방사성방송권방송된방송법방송사방송업방송용방송직방식으방앗간방역원방열기방위세방이동방적업방전을방지된방직용방폐물방폭형방해한방해할방화동배경에배관공배구장배급업배기량배기배배달앱배달업배달용배달원배당금배당된배당등배당률배당받배당시배당액배당일배당한배당할배분금배분된배분될배분란배분받배분액배분전배분하배분한배분할배분후배비율배상금배상액배상한배상할배서인배선폭배송용배양단배우자배전망배전반배전업배전용배정된배정받배정수배정일배정한배정할배제나배제되배제액배제할배제합배출권배터리배포권백마로백만불백만원백범로백분의백상지백억원백현동백현로백화점범위나범위등범위란범위액범인이범하는범하여변경내변경된변경될변경등변경받변경사변경시변경업변경으변경인변경일변경전변경취변경하변경한변경할변경후변동구변동된변동될변동률변동분변동일변동한변리사변성기변속기변압기변전소변제기변제나변제될변제받변제액변제자변제한변제할변조기변하지변호사변화분변환기변환한보관용복귀된복귀일복귀자복귀한복귀할복리채복무한복사한복사할복싱장복원업복임권복잡한복제가복제권복제업복지법복직된복직일복직한복합재복합제복합체복합화봉담읍봉래동봉사료봉사일봉천동봉화군봉화로부가된부가세부가액부가적부결된부결한부과금부과되부과된부과될부과받부과액부과일부과하부과한부과할부교수부녀자부담금부담률부담법부담부부담분부담액부담자부담하부담한부담할부당성부당한부당히부동산부랑인부로서부르실부모나부모님부모인부문별부분별부분으부분적부분중부분품부불금부사관부사장부산물부상인부상자부생산부서명부서별부서장부설된부세액부속된부속물부속품부속한부수되부수된부수토부수한부식성부실한부안군부양자부양할부업종부업태부여군부여된부여받부여일부여자부여한부여할부여함부연납부원동부유식부인액부인할부임을부자재부작위부장관부장애부재료부재자부재중부적격부적당부적정부적합부전동부정한부정형부족분부족액부족한부족할부족해부종목부종성부지급부지나부직포부징수부착된부착할부착형부채명부채액부처의부천시부체계부치는부칙제부탁없부패할부평구부평동부표란부품비부품화부합한부해야부호표부화업부흥로불상자비교표빈곤율빈번한빈집인빈칸수빈칸으빙과류사건명사건부사건으사격술사격장사규나사기나사당동사도법사람들사람별사람으사람인사람일사례금사례별사료밭사료포사리를사망시사망으사망일사망자사망한사망할사망후사모로사무관사무국사무나사무소사무실사무용사무원사무직사무처사문서사물인사법부사별한사본으사본임사산일사산한사생활사소한사수입사실상사실심사실혼사양비사업내사업란사업명사업목사업법사업별사업분사업비사업상사업성사업소사업연사업외사업용사업으사업인사업일사업자사업장사업주사업체사업화사용권사용내사용대사용되사용된사용될사용량사용료사용률사용분사용승사용액사용인사용일사용자사용중사용지사용처사용하사용한사용할사용허사용후사원용사유란사유면사유별사유인사유있사육업사육하사이버사이트사일동사임할사적인사적지사정상사정으사직동사직한사진기사찰림사채권사천시사태가사퇴한사퇴할사하구사항란사항인사항중사해할사회보사회복사회적삼가동삼각동삼덕동삼봉리삼산동삼산로삼성동삼성리삼척시삼천동삼평동삼회리상가내상가등상가액상각률상각비상각액상각할상거래상계동상계된상계액상계인상계한상계할상관없상금액상금중상남동상담사상담소상담용상담일상담해상당액상당하상당한상대국상대방상도동상린자상반기상법상상법중상병명상봉동상부에상사에상세액상세증상세한상세히상속개상속권상속받상속분상속세상속으상속인상속자상속하상속할상습범상승률상승분상시근상실된상실일상실자상실전상실한상실할상업상상업용상에서상여금상여나상여등상영된상용직상용화상위한상이자상이한상이할상인간상인인상인적상자용상장된상장등상장일상장한상장할상정할상주시상증령상증법상태란상태인상태일상태표상표권상표법상품권상품등상품란상품명상품일상품화상한선상한액상한율상해나상행위상호간상호나상호등상호란상호명상호작상호합상환금상환된상환받상환분상환시상환액상환일상환한상환할상황별상훈법서교동서기관서기형서류나서류들서류등서류란서류명서류상서류인서류제서류중서류팀서면상서면으서명란서명자서명한서명할서명해서무를서미트서비스서산시서소문서식상서식인서식중서식표서약서서양식서양화서에서서울특서전로서종면서천군서초동서코드서현동서현로서현역석궁의석사통석우동석유계석유류석제품석판화석회석석회조선거권선결제선고된선고받선고한선고할선급금선급보선량한선명을선물환선박등선박명선박법선박용선박원선박인선박투선별기선별업선불식선사명선세금선수금선수단선수입선수출선순위선언한선원법선으로선의인선임된선임서선임일선임한선임할선적된선적일선적지선적한선적할선적항선전비선정된선정될선정일선정한선정할선착순선천성선청구선출된선출한선충전선택권선택시선택적선택하선택한선택할선택해선포된선포일선화주선후가설계된설계자설기계설립된설립시설립일설립자설립한설립할설립후설명문설명서설명한설명할설비나설비비설정된설정률설정액설정일설정자설정전설정한설정할설치된설치법설치비설치용설치자설치한설치할성과금성과급성남동성남시성년인성년자성동구성립된성립분성립일성립하성립한성립후성명란성북구성생활성실성성실한성실히성악가성요건성적인성주군성직자성질상성취나성취된성취한성폭력성하며성하여성형기성형된성형롤성형품성희롱세목별소각된소각등소각시소각한소각할소개된소개비소견서소결체소계란소공동소공로소규모소급분소급해소급효소기업소득공소득구소득금소득등소득란소득령소득률소득별소득분소득비소득세소득액소득유소득으소득인소득일소득자소득중소류지소매업소매인소멸되소멸된소멸될소멸일소멸한소멸할소명서소명한소명할소모된소모성소모품소방관소방법소방분소방직소방청소분류소비된소비성소비자소비지소비한소비할소상인소속된소속청소속한소송상소송으소수점소숫점소신고소액인소요된소요될소요량소원법소월로소유권소유분소유인소유자소유주소유하소유한소유할소재국소재지소재하소재한소재할소주방소중히소지인소지자소지품소지한소집일소집지소집한소집할소프트소홀히소화기소화물소환된소흘읍손가락손괴된손금등손금산손바닥손상된손쉬운손쉽게손실금손실된손실액손익금손익분손자녀손택스손해보손해액송금된송금받송금액송금한송금할송금해송달된송달받송달서송달지송달할송도동송도점송무에송부된송부한송부할송수관송수신송신기송신용송유관송촌리송파구송풍기송하인수수료순산소순서대순서도순수토순위자순이익순인원순자산순차적순창군순천시순톤수순화동승강기승계된승계될승계받승계인승계일승계한승계할승낙인승낙한승낙할승마장승무원승선한승소한승수를승역지승용차승인된승인받승인서승인일승인한승인할승차권승학로승합차시가격시가법시가중시가표시간급시간당시간대시간인시간적시간제시공자시군구시그널시급히시기별시까지시마다시멘트시밀러시부모시부터시사에시설명시설물시설별시설비시설세시설용시설인시설할시술명시술비시스템시시당시신경시신에시약류시운전시인성시인액시작된시작일시작하시작한시작할시장등시장란시장성시점별시제품시지역시청에시청장시켜야시키는시키지시하는시한다시행규시행된시행됨시행령시행으시행일시행자시행전시행판시행하시행한시행할시행후시험기시험림시험실시험용시험원시험적시형령시화점시흥동시흥시시흥점신경과신고기신고나신고납신고된신고등신고받신고분신고서신고시신고액신고용신고월신고인신고일신고자신고증신고지신고팀신고하신고한신고할신고함신고해신공장신기술신당동신당역신도시신뢰성신뢰할신림동신림로신문사신물질신분증신사동신상품신생아신선한신설동신설된신설용신설한신설할신성장신세계신소자신소재신송로신안군신용계신용카신장비신장실신정동신제품신조차신주권신주등신주수신주식신채무신천동신천로신청금신청된신청등신청받신청분신청서신청시신청액신청용신청월신청으신청인신청일신청자신청지신청하신청한신청할신청함신청합신청해신체계신체상신체적신촌로신축된신축연신축용신축주신축한신축할신탁된신탁등신탁법신탁업신탁한신탁할신품종신호선신회사신흥동심각한심곡동심부름심사결심사관심사나심사원심사팀심사한심의한심의할심의회심층적심코드심판례심판문심하게심하지심해진아내가아니게아니고아니나아니다아니라아니며아니면아니므아니오아니지아니하아니한아니할아니함아닙니아동인아들이아래쪽아래팔아르곤아무런아미드아버지아산시아시아아신리아울러아울렛아이디아파트안구의안내문안내사안내판안내할안내해안녕을안동시안드는안락동안마원안분계안분액안분용안분율안분한안분할안분해안산시안산점안성시안양동안양로안양시안에서안으로안이면안인지안전관안전성안전한안정된안정성안정적안정화안테나애매한애완용야구장야금용야기한야당동야생화야적장야탑동야탑로야탑점양구군양극재양도나양도다양도된양도란양도면양도받양도분양도비양도성양도세양도소양도시양도액양도외양도인양도일양도자양도차양도팀양도하양도한양도할양도해양륙한양륙할양륙항양방향양배추양부모양산시양산점양서면양성공양수된양수리양수받양수인양수일양수자양수장양수한양수할양식등양식업양식장양심에양압기양양군양어장양여에양운로양육자양육한양자점양잠업양재동양재점양전지양정동양주시양천구양천로양평군양평읍양호한양화로어계통어긋남어깨뼈어는점어두운어디서어떠한어떻게어려운어려울어려움어려워어렵고어렵다어렵지어린이어림값어머니어선등어선법어선원어업권어업용어업인어업자어육은어음등어음법어촌계어항법여가관여객선여객용여과기여관업여권번여권법여기서여닫을여드름여러번여받지여백임여부나여부등여부란여비용여성용여성인여성일여수시여액란여우를여울동여유가여유금여인숙여자용여주군여쭌다여쭙고여행사여행업여행자연가산연결납연결된연결자연결전연결집연결한연결형연결후연계된연계성연계한연계할연고지연구비연구소연구실연구용연구원연구자연구직연근해연금계연금법연금소연금액연금업연금외연기된연기한연기할연기해연남로연도란연도말연도별연도분연도중연동된연락사연락처연령별연로자연료극연료나연료용연료유연마재연면적연봉제연부금연분의연산동연서한연세액연소기연소물연소자연속된연속하연속한연수원연습장연예인연와조연월기연월수연월일연으로연이어연인원연임할연장된연장월연장인연장일연장자연장한연장할연접한연제구연주회연차별연착된연천군연체금연체자연평균연합군연합체연합회연혁으연혁판연혁표연희동열람용염가로염려가염변경염색체염장품염폐수염화물엽궐련영광군영구히영덕군영도를영동군영등포영문으영문자영보다영사관영상물영세율영수인영수일영수증영수필영수할영암군영양군영양사영업권영업부영업상영업소영업손영업외영업용영업원영업일영업자영업장영업주영업직영업할영에서영월군영위자영위하영위한영위할영위함영유아영주권영주시영천리영천시영치된영치증영치한영치할영통구영통동영향력영화관영화제예고한예금등예금주예기한예방법예방약예방용예방할예배당예배에예비군예비적예산군예산상예산서예산안예상될예상액예상할예선료예선업예선의예수금예술상예술인예술적예술품예약자예외된예외일예입된예입처예적금예정된예정부예정분예정비예정액예정인예정일예정자예정지예정판예정할예천군예측할예치금예치된예치한예탁금예탁된예탁일예탁자예탁한예탁할오감을오는지오디오오락장오래된오로지오류나오른다오른쪽오리역오매스오목로오빈리오산동오산시오산점오인될오인할오존층오프셋오해나오해를옥수수옥천군옥천리옥천면온라인온의동온천동온천법온천수옹진군왕궁면왕산로왕창리요건별요건으요건인요경비요구권요구나요구된요구받요구불요구서요구자요구하요구한요구할요물성요성이요소별요약으요약한요양급요양기요양비요양소요양원요양한요양할요업용요역지요청된요청받요청서요청인요청일요청한요청할요트장요하지용공제용금액용담리용대상용대선용도나용도별용도외용되는용받기용받는용보험용선료용선자용선한용센터용수권용역등용역비용역중용으로용이한용인시용접기용접봉용접용용접원용제외용지면용출구용탕과용하고용하기용하는용하여용하지용한다용혈성용호동우대할우라늄우로서우리가우선권우선적우선주우송료우수한우연한우연히우월적우위를우주선우체국우편물우편법우회양운구용운동장운반구운반비운반선운반업운서동운송된운송물운송비운송업운송인운송장운송직운송한운송할운수업운심리운영된운영비운영업운영자운영한운영할운용상운용성운용시운용할운용해운전원운전자운전할운항용운항일운항자운항할원가법원거리원고료원단위원동기원래대원료용원료인원료재원료화원리금원리에원문대원문상원문엔원문으원미만원보다원본대원부터원상에원소를원수급원스톱원심식원용할원이고원이나원인별원인인원자력원자재원장인원재료원주시원주점원처분원천동원천별원천분원천세원천징원칙등원칙상원통형원하고원하는원하면원하지원형대원활한원활히원회의위로금위반될위반사위반으위반일위반자위반하위반한위반할위반함위반행위배된위배한위법한위부할위생용위성용위성체위아래위약금위에서위원인위원장위원회위임된위임등위임받위임인위임일위임자위임장위임한위임할위장한위조방위촉된위촉될위촉한위촉할위축이위치한위치할위탁된위탁받위탁시위탁자위탁한위탁할위택스위팔뼈위하고위하여위해서위험률위험물위험성위험으위험한유공자유기물유기성유기질유기한유대를유도자유도장유동층유동화유란류유람선유래된유래한유러화유료로유류분유류비유류세유리나유리한유망성유무등유무란유무인유보한유보할유불리유비율유사성유사한유상으유선형유실물유아용유언서유언으유언자유언장유연성유연제유연탄유연한유예된유예받유예액유예한유예할유용성유원지유의점유익비유일한유입이유전자유조선유족인유주택유증등유증자유증한유지등유지방유지비유지하유지한유지할유찰된유체물유출된유출등유출한유치권유치물유치원유치한유치할유통망유튜버유형란유형별유효를유효성유효일유효한유효함유흥장육두수육상등육성법육성우육아기육아휴육체적육하는윤년인윤활유은닉한은평구은평점은폐한은행명은행법은행업은행인음극재음료품음성군음수면음수인음수일음식물음식업음식점음악용읍면동이거나이것들이견이이공계이기종이내분이내인이내일이농인이농한이니셜이동면이동용이동체이동통이동할이동형이듬해이라고이러닝이러한이렇게이력서이력표이로써이루고이루기이루어이륙을이르게이르는이르지이름으이리듐이마트이메일이면서이미지이번엔이보다이사나이사등이사장이사하이사한이사해이사회이산화이상된이상아이상인이상일이상자이성체이송용이송할이수자이수한이식에이양된이어서이어야이었고이었다이연된이연받이연한이용권이용된이용될이용료이용분이용상이용업이용원이용자이용하이용한이용할이용해이월결이월금이월된이월될이월분이월액이월할이유서이음쇠이음챗이의동이의신이익금이익등이익별이익인이입액이자나이자등이자비이자상이자소이자액이자율이전된이전될이전받이전분이전인이전일이전판이전하이전한이전할이주비이주자이주한이주할이중과이직된이직월이직일이직자이직한이직할이착륙이천시이체된이체받이체액이체일이체한이체할이축권이축을이크로이타늄이탈한이태원이표채이하급이하란이하면이하분이하여이하인이하일이하자이해하이해할이행기이행된이행될이행자이행지이행한이행할이행후이형과이혼으이혼한이후면이후분이후양이후인이후일인가된인가받인가서인가일인가전인가증인가할인간형인건비인경우인계동인계한인계할인도된인도받인도서인도일인도자인도한인도할인마다인멸할인버터인보험인분은인사실인산계인상된인상률인세법인쇄기인쇄물인쇄비인쇄업인쇄용인쇄할인쇄화인수권인수나인수된인수등인수서인수인인수일인수자인수하인수한인수할인슐린인식된인식한인식할인에게인용판인용한인용할인원당인원란인원별인원수인율을인으로인접한인정기인정되인정된인정될인정받인정서인정일인정하인정한인정할인제군인주식인증서인증일인증제인증한인증할인지대인지된인지세인지한인지할인창동인천시인초과인출금인출된인출될인출액인출일인출전인출한인출할인코더인터넷인프라인하된인하액인하여인하율인하지인하한인하할인현동인화성일반적임금기임금등임금액임기제임대기임대된임대등임대료임대물임대보임대서임대소임대업임대용임대인임대주임대차임대하임대한임대할임대해임대형임명된임명될임명한임명할임무나임산물임산부임시직임시회임신기임신부임신한임실군임업용임업인임용된임원등임원별임원인임원퇴임의로임의적임종실임직원임차권임차료임차물임차인임차지임차한임치된임치물임치인임치일임치한임펠러자가용자격자자격주자격증자경한자경할자극성자금일자기나자기자자납세자녀나자녀등자녀인자동으자동적자동차자동화자력으자로서자료나자료다자료들자료등자료란자료명자료유자료인자료제자르는자리라자문료자문업자문팀자문할자발광자발적자번호자법인자별로자본금자본시자본재자본적자부터자사주자산등자산란자산명자산별자산분자산으자산인자산중자산총자세한자세히자신고자양동자업자자에게자에서자연계자연어자연인자연히자영업자영자자외광자외선자원순자율성자율적자율주자이면자임을자전거자지도자지분자질과자치구자판기자필로자회사장기간장기동장기등장기성장기인장기적장까지장난감장단기장려금장례비장림동장부나장부등장부상장부터장사동장섬유장성군장소중장수군장수명장식용장식판장식한장신구장안구장애나장애물장애인장에게장에서장으로장의비장이나장제비장조장장지리장직인장착한장충동장치등장치물장치용장치한장특공장판류장판지장평동장평로장학관장학금장학리장항동장해인장흥군장흥면재교부재발급재발행재출력저가법저가양저감된저감형저결함저공해저궤도저당권저당물저도수저렴한저목의저비용저소득저손실저수지저술가저시력저액을저온성저온용저유장저유조저작권저작물저작에저작자저장값저장고저장된저장본저장소저장용저장조저장체저장품저장한저장해저저항저전력저지할저철손저체중저축금저축등저축명저축별저축성저축일저축자저축중저축할저탄소저한세저항력저희가전고용전공정전구체전국적전극봉전극용전근등전기공전기료전기말전기분전기식전기업전기용전기적전기차전까지전년도전농동전단중전달되전달될전당포전대한전도성전동기전동식전동차전득자전득한전략적전력비전력시전마용전망대전문성전문인전문적전문점전문직전반기전반에전방위전보다전보된전보일전보한전부나전부인전부터전분기전사업전사자전사적전사한전산망전산부전산용전세계전세권전세금전속한전송권전송된전송될전송하전송한전송할전시관전시용전시회전업농전역일전열관전염성전용망전용한전월분전으로전이라전이면전임자전임한전입금전입된전입액전입인전입일전입한전입할전자관전자기전자문전자빔전자소전자식전자우전자적전자화전재를전전달전전세전전전전조제전주시전지역전차금전차인전차한전처리전천후전철역전체나전체매전축을전출금전출된전출인전출일전출한전통주전통차전투용전파법전포동전항제전해액전해조전해질전형적전호의전화기전화료전화비전화세전환된전환될전환등전환분전환비전환일전환자전환전전환하전환한전환할점검전점검표점검한점검할점수당점유권점유물점유비점유자점유한점유할점판암점포명점포별접수번접수자정거장정계장정관면정관상정규의정규직정기금정기분정기술정기적정기편정기회정내부정답지정당법정당한정되기정되는정량적정류를정류소정류장정률법정리용정리표정리한정무직정밀치정박한정보관정보나정보란정보망정보업정보일정보화정부간정부나정부등정부이정비다정비본정비원정비전정비직정산금정산분정산사정산서정산액정산일정산한정산할정산후정상화정선군정성이정수기정수압정신상정신적정액법정왕동정유소정읍시정자동정자의정정분정정할정제염정제유정제한정족수정지된정지될정지한정지할정착금정착된정착한정책적정치장정치적정크기정하고정하기정하나정하되정하며정하면정하므정하신정하여정하지정한다정해야정해져정해지정해진정했고정했다정화업정화용정확성정확한정확함정확히제강업제거래제거전제거한제거할제거후제곱미제공된제공될제공받제공업제공인제공일제공자제공정제공하제공한제공할제공함제과점제관원제기나제기된제기한제기할제대혈제도사제도업제도적제명된제명할제모술제목중제부채제분업제비용제빵원제삼자제세금제소의제소할제소후제수당제시된제시하제시한제시할제안서제안한제약업제약에제약정제어기제어된제어용제어할제외되제외된제외될제외됨제외란제외분제외자제외한제외할제외함제외합제의할제자매제자산제작된제작및제작업제작용제작자제작한제재목제재업제적부제정된제정안제정할제조기제조년제조된제조등제조물제조비제조소제조업제조용제조원제조일제조자제조장제조하제조한제조할제주시제지원제책업제책용제천시제철소제철업제청과제출기제출된제출될제출등제출란제출받제출분제출서제출용제출인제출일제출자제출처제출하제출한제출할제출함제출합제출해제품명제하지제한된제한될제한법제한한제한할제형이제화원제휴팀조건부조건으조건일조견표조관련조광권조교수조금씩조기구조기분조기술조까지조달된조달청조달한조달할조례나조례안조리사조리원조리한조림한조립용조립원조립직조명광조명용조문들조문별조미료조번호조부모조부터조사관조사권조사나조사업조사자조사청조사팀조사한조사할조산사조산아조산원조성된조성한조세범조세조조세중조세특조안리조안면조약상조양동조업한조에서조우한조울증조율사조작원조작직조작할조작형조절형조정감조정금조정대조정된조정등조정란조정료조정률조정명조정반조정법조정부조정서조정액조정자조정전조정한조정할조정해조정환조정후조제기조제받조제실조제제조제하조제한조종기조종사조직된조직법조직한조직할조처를조치등조치할조특령조특법조특칙조판업조하기조하는조하여조합등조합명조합비조합원조합인조합장조합한조현병조혈모조회서조회한조회할종결된종결될종결한종결할종교인종교직종군한종까지종란비종로구종료되종료된종료될종료시종료월종료일종료전종료한종료할종료후종류나종류란종류별종류인종목간종목란종목명종목별종목코종부세종부터종사원종사자종사지종사하종사한종사할종소세종속된종속의종속한종신형종아리종업원종으로종자용종전대종전율종중원종축업종하고종합소종합한종합합종호수종화동좌마다주간내주거기주거나주거등주거용주고받주교동주권등주권별주근깨주급인주기기주기적주내에주된사주라도주류일주마다주민등주민세주민센주방용주방장주부터주사기주생산주석은주세법주세요주셔야주소나주소란주소지주시고주시기주시면주식등주식명주식발주식별주식보주식수주식인주식일주식중주어야주어진주업종주업태주위의주유비주유소주의점주의할주입된주장애주장하주장할주점업주조물주조업주조원주종목주주권주주나주주등주주명주주별주주인주차용주차장주채무주철관주축과주택담주택들주택등주택법주택별주택분주택수주택외주택으주택인주택일주택임주택자주파수주포제주행분주행세주행차주행한주휴일준계원준공된준공일준다고준비금준비할준사관준수할준시가준영구준용되준용하준용할준용함준용해준위별준주택준표를준하여준한다증가된증가란증가분증가수증가액증가없증가율증가자증가한증가할증감구증감된증감률증감액증감할증거물증권당증권등증권사증권수증권업증권인증류기증류주증명되증명된증명될증명서증명원증명자증명하증명한증명할증명해증번호증빙등증빙으증빙할증서나증설된증설용증설한증설할증세의증액된증액분증액한증여된증여라증여면증여받증여분증여세증여일증여자증여중증여하증여한증여할증자나증자분증자액증자한증자할증자후증진법증착기증착용증축한증평군증폭기지게차지공단지관절지금은지급금지급대지급되지급된지급될지급률지급받지급법지급분지급시지급액지급월지급일지급자지급지지급처지급총지급하지급한지급할지나고지나기지나면지나서지나야지나지지난달지난해지났을지내기지능형지능화지니고지니며지대장지도료지도자지도하지도할지리적지명한지목별지방교지방세지방소지방자지방채지배인지번으지봉로지분별지분율지분인지불한지사나지사장지상국지상권지상물지상층지상파지속된지속될지속적지시권지시대지시된지시설지시식지시용지시한지시할지역권지역내지역별지역으지역인지역일지연된지연으지연한지열수지우고지우기지우면지우지지워진지원금지원된지원받지원법지원비지원액지원율지원자지원장지원적지원하지원한지원할지자체지적법지적한지점간지점계지점명지점분지점세지점인지점장지정된지정될지정받지정서지정일지정하지정한지정할지정해지지대지지체지천면지청장지체한지체할지축역지출관지출금지출된지출란지출액지출월지출일지출처지출한지출할지침으지켜야지키고지키지지팡이지하수지하실지하철지하층지효율지휘할진단명진단서진단용진단제진도군진료부진료분진료비진료상진료실진료인진료자진료한진료할진부화진술된진술서진술자진술한진술할진실한진안군진위확진장동진접읍진접점진정성진주시진찰료진천군진학이진해시진해점진행률진행시진행판진행한진행할진흥법진흥원차가감차감계차감된차감받차감분차감액차감잔차감전차감하차감한차감할차감후차고용차관급차까지차년도차단기차량등차량번차량용차례대차로를차법인차별적차상위차세대차순위차시험차액계차액인차연도차용물차용증차용한차이점차입금차입분차입일차입자차입한차입할차종란차종별차지권차지하차체용차하여창고업창고용창곡동창녕군창립에창신동창업비창업으창업일창업자창업주창업한창업할창업후창원시창원점창작품창천동창출한채광된채광용채굴량채굴직채굴한채권등채권란채권명채권별채권액채권인채권자채권적채두류채무분채무액채무인채무임채무자채석장채소류채수공채수된채용된채용일채용한채용할채우고채우기채우면채우지채운다채종림채취권채취된채취업채취한채택된채택한처리기천만명천만불천만원천시시천안시천억원천원억천원인천원중천천히천톤을천호동초격차초경량초고속초고압초고해초과된초과면초과분초과액초과인초과일초과자초과하초과한초과할초과해초래한초래할초량동초미세초박층초박형초소형초연결초음파초일인초임계초저전초전도초절전초정밀초지법초진일초콜릿최고권최고액최고한최고할최근친최대인최대한최소한최소화최우선최저사최저한최적화최종소최종월추가납추가된추가될추가적추가하추가한추가할추계액추궁할추급권추력기추론기추산액추산한추세에추심할추인액추인한추인할추적시추정되추정된추정액추정한추정할추정해추진동추진비추진제추징된추징될추징액추징율추징한추징할추천대추천될추천서추천안추천인추천일추천자추천한추천할춘천시취득분탁구장탁송품탄력적탄약고탄화물태권도태백시태안군태양광태양력태평동태평로판가격판결문판공비판교점판금원판단될판단시판단용판단으판단표판단한판단할판독기판독본판매나판매대판매된판매될판매량판매비판매액판매업판매용판매원판매일판매자판매장판매지판매직판매하판매한판매할판별할판사람판유리판정된판정받판정용판정으판정일판정한판정할판정해판제품팽창기팽창에편곡가편리성편리한편번호편복도편에서편의상편입된편입될편입액편입일편입할편주소편집비편찬과평가금평가기평가된평가등평가방평가시평가액평가증평가하평가한평가할평균값평균란평균액평균한평등한평창군평촌동평촌점평택시포괄적포기월포기자포기한포기할포기해포상금포상할포장당포장비포장용포장육포장재포장한포정동포집된포집할포천시포탈하포탈한포탈할포함되포함된포함될포함하포함한포함할포함함포함합포함해포항시포획된포획물표기된표기한표기할표등을표로서표시기표시된표시될표시라표시란표시분표시판표시하표시한표시할표시합표시해표에서표의자표장의표적체표제부표준액표준지표준화표하고풍무동풍부한풍수해피니셔피로를피보험피복관피복용피상속피스톤피스톨피어싱피용자피우는피지컬피출자피크제피하기피해자필기용필수적필요경필요비필요성필요시필요적필요하필요한필요할필지별하거나하고자하나다하나라하나씩하나인하남시하는데하는지하늘길하다가하다고하단동하도급하도록하동군하든지하락한하락할하려면하면서하목중하반기하사를하셔야하셨고하수급하시고하시기하시면하에서하여금하여야하역비하였고하였다하였던하오니하자나하천법하층토하치장하치할하한액학과명학교나학교등학교명학교장학기술학생용학술등학술원학술적학습된학습지학예사학원비학원용학자금한가지한것인한국광한국산한국인한국표한금액한꺼번한남동한도내한도란한도량한도액한도용한도율한도초한도표한부모한센인한시적한약사한약재한약제한의사한의원한자의한정된한정하한정한한정할한정함한천로한하며한하여한한다한합니함께하함안군함양군함유량함유한함평군함하여함하지함한다항목별해고나해고된해고한해남군해당되해당된해당될해당됨해당란해당분해당사해당액해당없해당월해당일해당자해당하해당한해당할해당함해당해해마다해부터해산결해산된해산시해산일해산한해산할해산후해상편해서는해설서해소된해소될해소한해소할해약금해약된해약액해약일해운법해임된해임서해임일해임한해임할해제권해제된해제일해제한해제할해제함해조류해중합해지권해지나해지된해지될해지시해지일해지한해지할해촉할해치지해태한해하는해하여해하지해함을해행위행정복허가나허가된허가등허가받허가서허가일허가증허가한허가할허락한허여할허용된허용량허용한허용할허위신허위인허위임허하지현금등현금영현금자현물출현상금현상기현상료현역병현장명현재나현저한현저히현존한현주소현직책현하기현행판현황표형마트형성된형성한형식별형자산형제들형제자형태소형편으형평성호가목호거목호계동호관련호구목호까지호나목호너목호노목호다목호더목호도목호라목호러목호르몬호마다호마목호머목호명리호무목호바목호버목호보다호부목호부터호사목호서목호서식호소와호수별호스팅호실명호실별호아목호어목호에서호오목호자목호저목호적법호차목호처목호카목호커목호타목호텔업호파목호하목호환성호흡기홍길서홍보팀홍보한홍보할홍성군홍천군화곡동화곡로화도면화도읍화명동화물료화물차화물창화성시화수소화순군화약류화양동화염에화요일화유산화의법화장실화장터화장품화정동화천군화폐나화폐성화학물화학용화학적화학증화학품화합물화해금화해나확인용환가한환경세환경적환경정환급금환급된환급받환급분환급액환급용환급일환급한환급할환급해환류한환매권환매금환매등환매수환매한환매할환변동환부금환불금환불을환산시환산액환산한환산할환산해환수금환수될환수한환수할환어음환원일환위험환입된환입될환입액환입한환입할환자용환전한환지시황룡면황지화황학동후견인후공정후단중후라도후발적후보자후부터후불로후순위후양도후원금후원회후유증후처리후평동흥인동현충일이벤트';

var NAME_WORDS_SET_ = null;

// 이름이 아니라 서식·법령 낱말인가. 조사가 붙은 것은 strip=true일 때만 떼고 본다(「한정은」 같은 이름을 낱말로 보지 않으려고 이름 칸에서는 떼지 않는다)
// 앞 글자의 받침과 맞는 조사인가 — 「신고는」은 낱말+조사, 「신고은」은 이름일 수 있음
function nameWordPart_(prev, p) {
  var j = (prev.charCodeAt(0) - 44032) % 28;
  if ('은이을과'.indexOf(p) >= 0) return j > 0;
  if ('는가를와'.indexOf(p) >= 0) return j === 0;
  if (p === '로') return j === 0 || j === 8;
  return '의에도만엔'.indexOf(p) >= 0;
}

function nameWordIs_(w, strip) {
  if (!NAME_WORDS_SET_) {
    NAME_WORDS_SET_ = {};
    for (var i = 0; i < NAME_WORDS_2_.length; i += 2) NAME_WORDS_SET_[NAME_WORDS_2_.substr(i, 2)] = 1;
    for (var k = 0; k < NAME_WORDS_3_.length; k += 3) NAME_WORDS_SET_[NAME_WORDS_3_.substr(k, 3)] = 1;
  }
  w = String(w || '');
  if (NAME_WORDS_SET_[w] === 1) return true;
  return !!strip && w.length === 3 && nameWordPart_(w[1], w[2]) && NAME_WORDS_SET_[w.slice(0, 2)] === 1;
}

// ============================================================
// [2026.11.20] 금융거래 원시파일 한 파일로 합치기(1단계) — 토큰 0
// ------------------------------------------------------------
// 세무사님 11-20: "1단계로 의뢰인으로 부터 받은 다양한 금융기관의 거래내역을 하나의 파일로 합치는 것"
//  / "현재 고객사건 폴더에 있는 금융계좌 원시파일을 대상으로 파일합치는 구조를 연구해야 할 것이다"
//  / "은행별로 필드가 일정하게 정해져 있으면 좋을텐데, 이게 아니면 매번 필드를 고민해야 하겠지"
//  / "CSV파일은 … 검토대상이 아니라" · "내가 합쳐서 작업한 파일은 지금 검토대상이 아니잖아" → 「권장대로 하자」
//  계획서: docs/_기록/금융거래_10년검토_계획서_20261120.html(1단계만 — 2단계 조건 뽑기는 여기 없음)
//
// 하는 일
//  ① 은행 서식표(FIN_FORMATS_BUILTIN_ + 업무관리자/금융거래_은행서식표.json)로 파일 머리글을 알아보고 칸 짝을 정한다 — 묻지 않음.
//     처음 보는 서식은 짐작한 짝으로 합치고 「새 서식」으로 돌려준다(화면이 한 번 여쭙고 서식표에 더함).
//  ② 칸 세 층: 공통(거래일자·거래시간·입금·출금·잔액) · 표준(내용·상대·상대은행·상대계좌·거래구분·거래점·메모) · 원본 칸(나머지, 한 칸에 모음)
//  ③ 같은 계좌의 같은 거래(날짜·금액·방향)는 한 번만 — 여러 파일에 있으면 「같은 거래 다른 파일」에 적음. 출처끼리 잔액이 다르면 ⚠
//  ④ 숫자는 지금 쓰는 엑셀 정리 규칙(bankParseRows_ — 잔액 검산)·PDF/사진 정리 규칙(docBankStmtParse_)으로. 금액을 짐작해 채우지 않음
//  ⑤ 결과는 사건 폴더의 구글 시트 「금융거래_통합_(납세자)_날짜」 — 탭: 계좌 목록·거래·겹쳐서 한 번만 센 줄·확인할 것·칸 대응표·계좌별 원본
//  읽지 않는 것: CSV(세무사님 변환본), 사무소 합본·손본 파일, 이 도구가 만든 시트. 고객 원본 파일은 고치지 않는다.
// ============================================================

// ---------- 장부 칸 ----------
var FIN_CORE_ = ['거래일자', '거래시간', '거래일시', '입금', '출금', '금액', '입출구분', '잔액'];
var FIN_STD_ = ['내용', '상대', '상대은행', '상대계좌', '거래구분', '거래점', '메모'];
var FIN_TARGETS_ = FIN_CORE_.concat(FIN_STD_).concat(['원본']);
// 핵심 칸을 엑셀 정리 규칙(bankParseRows_ BANK_COL_)이 알아보는 이름으로 바꿔 넣는다 — 숫자 읽기·잔액 검산은 그 규칙 그대로
var FIN_PARSE_NAME_ = { 거래일자: '거래일자', 거래시간: '시간', 거래일시: '거래일시', 입금: '입금', 출금: '출금', 금액: '거래금액', 입출구분: '구분', 잔액: '잔액' };

// ---------- 은행 서식표 첫 판(11-20 고객사건 폴더 원시파일 조사 — 계획서 3절) ----------
//  머리글: 원본 순서 그대로. 짝: 원본 칸 → 장부 칸(없는 칸은 「원본 칸」으로). 제목: 머리 위 줄에서 서식을 알아보는 낱말(없어도 머리글로 알아봄)
var FIN_FORMATS_BUILTIN_ = [
  { id: '우체국_금융거래명세조회', 기관: '우체국', 제목: '금융거래명세조회',
    머리글: ['거래일자', '거래시간', '거래금액(원)', '거래후잔액(원)', '구분', '거래점', '거래점명', '거래내용', '적요', '상대은행', '계좌번호', '이체금액(원)', '수표금액(원)'],
    짝: { '거래일자': '거래일자', '거래시간': '거래시간', '거래금액(원)': '금액', '거래후잔액(원)': '잔액', '구분': '입출구분', '거래점명': '거래점', '거래내용': '거래구분', '적요': '내용', '상대은행': '상대은행', '계좌번호': '상대계좌' } },
  { id: '농협_요구불계좌거래내역조회', 기관: '농협', 제목: '요구불계좌거래내역조회',
    머리글: ['순번', '거래일자', '시간', '찾으신금액', '맡기신금액', '남은금액', '거래내용', '기록사항', '연동은행', '연동입금계좌번호', '거래점', '은행구분'],
    짝: { '거래일자': '거래일자', '시간': '거래시간', '찾으신금액': '출금', '맡기신금액': '입금', '남은금액': '잔액', '거래내용': '거래구분', '기록사항': '내용', '연동은행': '상대은행', '연동입금계좌번호': '상대계좌', '거래점': '거래점' } },
  { id: '국민_인터넷_거래내역조회', 기관: '국민', 제목: '',
    머리글: ['거래일시', '적요', '보낸분/받는분', '송금메모', '출금액', '입금액', '잔액', '거래점', '구분'],
    짝: { '거래일시': '거래일시', '적요': '거래구분', '보낸분/받는분': '상대', '송금메모': '메모', '출금액': '출금', '입금액': '입금', '잔액': '잔액', '거래점': '거래점' } },
  { id: '국민_창구_본인금융거래', 기관: '국민', 제목: '본인금융거래',
    머리글: ['거래일자', '상태', '거래구분', '거래금액', '표면잔액', '적요(의뢰인등)', '취급점', '기산일자', '처리시각', '이체상대계좌번호', '은행명'],
    짝: { '거래일자': '거래일자', '상태': '입출구분', '거래구분': '거래구분', '거래금액': '금액', '표면잔액': '잔액', '적요(의뢰인등)': '내용', '취급점': '거래점', '처리시각': '거래시간', '이체상대계좌번호': '상대계좌', '은행명': '상대은행' } },
  // [2026.11.21] 신협 「입출금거래내역」(최근 거래부터) — 11-21 ○○ 사건 26계좌에서 처음 봄. 짐작한 짝을 원본과 맞대 고쳐 등록(거래종류 「141:이자지급」을 거래구분으로)
  { id: '신협_입출금거래내역', 기관: '신협', 제목: '입출금거래내역',
    머리글: ['순번', '거래일자', '거래시각', '입출구분', '현금대체구분', '거래종류', '입금금액', '출금금액', '거래후잔액', '수표번호', '상대은행', '상대계좌관리점', '상대계좌관리점명', '상대계좌번호', '상대계좌예금주', '취급은행', '취급은행지점', '취급조합', '적요'],
    짝: { '거래일자': '거래일자', '거래시각': '거래시간', '입출구분': '입출구분', '현금대체구분': '메모', '거래종류': '거래구분', '입금금액': '입금', '출금금액': '출금', '거래후잔액': '잔액', '상대은행': '상대은행', '상대계좌번호': '상대계좌', '상대계좌예금주': '상대', '취급은행지점': '거래점', '적요': '내용' } },
  { id: '신한_거래내역', 기관: '신한', 제목: '',
    머리글: ['거래일', '구분', '거래금액', '거래후잔액', '거래메모', '키', '기번', '점', '비고', '연동은행', '연동계좌번호', 'cms번호'],
    짝: { '거래일': '거래일자', '구분': '입출구분', '거래금액': '금액', '거래후잔액': '잔액', '거래메모': '내용', '점': '거래점', '비고': '메모', '연동은행': '상대은행', '연동계좌번호': '상대계좌' } }
];
var FIN_FORMAT_FILE_ = '금융거래_은행서식표.json';
var FIN_OUT_PREFIX_ = '금융거래_통합_';
var FIN_STATE_FILE_ = '_금융거래_합치기_진행.json';
var FIN_BANK_RE_ = /(우체국|새마을금고|신협|수협|농협|축협|국민|KB|신한|우리|하나|기업|IBK|SC제일|SC|씨티|카카오뱅크|카카오|토스뱅크|토스|케이뱅크|산업|부산|대구|경남|광주|전북|제주|저축은행|증권|미래에셋|삼성|NH투자|한국투자|키움)/;

function finKey_(s) { return bankHdrKey_(s).replace(/\s+/g, ''); }
function finHash32_(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }

// ---------- 서식표 읽기·쓰기 ----------
function finFormatFile_(create) {
  var dir = getBusinessManagerFolder_();
  var it = dir.getFilesByName(FIN_FORMAT_FILE_);
  if (it.hasNext()) return it.next();
  if (!create) return null;
  return dir.createFile(FIN_FORMAT_FILE_, JSON.stringify({ 안내: '금융거래 합치기 은행 서식표 — 세무사님이 설정 화면에서 보고 고치십니다. 첫 판 서식(코드 안)은 같은 id로 덮어쓸 수 있습니다.', 서식: [] }, null, 1), 'application/json');
}
var FIN_FORMATS_MEMO_ = null;
function finFormats_() {
  if (FIN_FORMATS_MEMO_) return FIN_FORMATS_MEMO_;
  var saved = [];
  try { var f = finFormatFile_(false); if (f) saved = (JSON.parse(f.getBlob().getDataAsString('UTF-8')) || {}).서식 || []; } catch (e) { saved = []; }
  var list = FIN_FORMATS_BUILTIN_.map(function (x) { return Object.assign({ 출처: '첫 판' }, x); });
  saved.forEach(function (s) {
    if (!s || !s.id || !Array.isArray(s.머리글)) return;
    var i = list.map(function (x) { return x.id; }).indexOf(s.id), v = Object.assign({}, s, { 출처: '서식표 파일' });
    if (i === -1) list.push(v); else list[i] = v;
  });
  FIN_FORMATS_MEMO_ = list;
  return list;
}
function finFormatsSave_(body) {
  var list = (body && body.formats) || [];
  if (!Array.isArray(list)) return { error: '서식 목록이 아님' };
  var clean = [];
  for (var i = 0; i < list.length; i++) {
    var s = list[i] || {};
    var id = String(s.id || '').trim().slice(0, 60), hdr = (s.머리글 || []).map(function (h) { return String(h || '').trim(); }).filter(String), map = {};
    if (!id || hdr.length < 3) return { error: '서식 ' + (i + 1) + ': 이름과 머리글(3칸 이상)이 필요함' };
    Object.keys(s.짝 || {}).forEach(function (k) { var t = String(s.짝[k] || ''); if (hdr.indexOf(k) !== -1 && FIN_TARGETS_.indexOf(t) !== -1 && t !== '원본') map[k] = t; });
    var tv = Object.keys(map).map(function (k) { return map[k]; });
    var hasDate = tv.indexOf('거래일자') !== -1 || tv.indexOf('거래일시') !== -1, hasMoney = tv.indexOf('입금') !== -1 || tv.indexOf('출금') !== -1 || tv.indexOf('금액') !== -1;
    if (!hasDate || !hasMoney || tv.indexOf('잔액') === -1) return { error: '서식 「' + id + '」: 거래일자(또는 거래일시)·입금/출금(또는 금액)·잔액 칸 짝이 있어야 함' };
    if (tv.indexOf('금액') !== -1 && tv.indexOf('입출구분') === -1 && tv.indexOf('입금') === -1 && tv.indexOf('출금') === -1) return { error: '서식 「' + id + '」: 금액이 한 칸이면 입출구분 칸 짝이 있어야 함' };
    clean.push({ id: id, 기관: String(s.기관 || '').slice(0, 20), 제목: String(s.제목 || '').slice(0, 40), 머리글: hdr, 짝: map, 고친날: String(s.고친날 || new Date().toISOString().slice(0, 10)) });
  }
  var f = finFormatFile_(true), old = {};
  try { old = JSON.parse(f.getBlob().getDataAsString('UTF-8')) || {}; } catch (e) { old = {}; }
  old.서식 = clean;
  f.setContent(JSON.stringify(old, null, 1));
  FIN_FORMATS_MEMO_ = null;
  return { ok: true, 서식수: clean.length };
}
function finFormatsGet_() { return { ok: true, 서식: finFormats_(), 장부칸: FIN_TARGETS_ }; }

// 머리글 줄 → 맞는 서식(원본 칸 열쇠가 서식 머리글의 9할 이상 같고, 핵심 칸이 모두 있음)
function finMatchFormat_(hdrCells, above) {
  var keys = hdrCells.map(finKey_), have = keys.filter(String), best = null;
  finFormats_().forEach(function (fm) {
    var fk = fm.머리글.map(finKey_), hit = fk.filter(function (k) { return keys.indexOf(k) !== -1; }).length;
    var core = Object.keys(fm.짝).filter(function (k) { return FIN_CORE_.indexOf(fm.짝[k]) !== -1; }).every(function (k) { return keys.indexOf(finKey_(k)) !== -1; });
    // 원본 서식은 칸이 빠진 판(순번 없음·끝 두 칸 없음)은 있어도 칸이 더 붙지는 않는다 — 서식에 없는 칸이 둘 넘으면 다른 서식(손본 파일 포함)
    if (!core || hit < fk.length * 0.8 || have.length - hit > 2) return;
    var sc = hit / Math.max(fk.length, have.length) + (fm.제목 && above.replace(/\s+/g, '').indexOf(fm.제목) !== -1 ? 0.5 : 0);
    if (!best || sc > best.sc) best = { fm: fm, sc: sc };
  });
  return best ? best.fm : null;
}
// 처음 보는 서식 — 엑셀 정리 규칙의 낱말표(BANK_COL_)로 칸 짝을 짐작한다(세무사님께 한 번 여쭙고 서식표에 더할 안)
//  (11-20 시험: 신협 「입출금거래내역」 — 거래시각·상대계좌번호·상대계좌예금주를 놓쳐 낱말 규칙을 칸마다 차례로 둠. 한 장부 칸엔 처음 맞는 원본 칸 하나만)
var FIN_GUESS_RULES_ = [
  [/^(거래일시|일시|거래일자시간)$/, '거래일시'],
  [/^(거래일자|거래일|일자|거래날짜|날짜)$/, '거래일자'],
  [/^(거래)?(시간|시각)$|^처리(시각|시간)$/, '거래시간'],
  [/^(출금|출금액|출금금액|찾으신금액|찾은금액|지급|지급액|지급금액|인출금액)$/, '출금'],
  [/^(입금|입금액|입금금액|맡기신금액|맡긴금액)$/, '입금'],
  [/^(거래금액|금액)$/, '금액'],
  [/^(입출구분|입출금구분|입지구분|구분|상태)$/, '입출구분'],
  [/^(잔액|거래후잔액|남은금액|표면잔액|잔고)$/, '잔액'],
  [/^(상대계좌번호|이체상대계좌번호|연동입금계좌번호|연동계좌번호|상대계좌)$/, '상대계좌'],
  [/^(상대은행|연동은행|은행명|상대은행명)$/, '상대은행'],
  [/상대.*예금주|보낸분|받는분|의뢰인|수취인|^상대방$/, '상대'],
  [/^(거래종류|거래구분|거래내용|현금대체구분)$/, '거래구분'],
  [/^(적요|내용|기록사항|거래기록사항|통장적요|적요\(의뢰인등\))$/, '내용'],
  [/메모|^비고$/, '메모'],
  [/^(거래점|취급점|거래점명|처리점|취급은행지점|점)$/, '거래점']
];
function finGuessMap_(hdrCells) {
  var map = {}, used = {};
  hdrCells.forEach(function (h) {
    var k = bankHdrKey_(h); if (!k) return;
    for (var i = 0; i < FIN_GUESS_RULES_.length; i++) {
      var t = FIN_GUESS_RULES_[i][1];
      if (!used[t] && FIN_GUESS_RULES_[i][0].test(k)) { map[String(h).trim()] = t; used[t] = 1; return; }
    }
  });
  return map;
}

// ---------- 머리 위 줄에서 계좌·예금주·기관 ----------
var FIN_ACCT_RE_ = /(\d{2,6}-\d{2,8}-\d{2,8}(?:-\d{1,4})?|\d{11,16})/;
function finMeta_(text, fileName) {
  var t = String(text || ''), o = { 계좌: '', 예금주: '', 기관: '' }, m;
  m = /계\s*좌\s*(?:번\s*호)?\s*[:：]?\s*\[?\s*(\d[\d\-*]{7,24}\d)/.exec(t);
  if (!m) m = /^\s*(\d{2,6}-\d{2,8}-\d{2,8}(?:-\d{1,4})?)\s*$/m.exec(t);
  if (m) o.계좌 = m[1];
  if (!o.계좌) { var all = t.match(/\d{2,6}-\d{2,8}-\d{2,8}(?:-\d{1,4})?/g) || []; for (var i = 0; i < all.length; i++) if (finAcctDigits_(all[i]).length >= 10) { o.계좌 = all[i]; break; } }
  if (!o.계좌) { m = FIN_ACCT_RE_.exec(String(fileName || '').replace(/_\d{14}\)/, ')')); if (m && /-/.test(m[1]) && finAcctDigits_(m[1]).length >= 10) o.계좌 = m[1]; }
  m = /(?:고\s*객\s*명|예\s*금\s*주(?:\s*명)?|성\s*명)\s*[:：]?\s*\[?\s*([가-힣]{2,5})/.exec(t);
  if (!m) m = /계\s*좌\s*(?:번\s*호)?\s*[:：]?\s*\[\s*\d[\d\-*]{7,24}\d\s*\]\s*\[\s*([가-힣]{2,5})\s*\]/.exec(t);
  if (m) o.예금주 = m[1];
  m = FIN_BANK_RE_.exec(t) || FIN_BANK_RE_.exec(String(fileName || '')); if (m) o.기관 = finOrgNorm_(m[1]);
  return o;
}
function finOrgNorm_(s) {
  var t = String(s || '');
  if (/KB|국민/.test(t)) return '국민'; if (/농협|축협|NH/.test(t) && !/투자/.test(t)) return '농협'; if (/IBK|기업/.test(t)) return '기업';
  if (/카카오/.test(t)) return '카카오뱅크'; if (/토스/.test(t)) return '토스뱅크'; if (/SC/.test(t)) return 'SC제일';
  var m = FIN_BANK_RE_.exec(t); return m ? m[1] : t.slice(0, 12);
}
function finAcctDigits_(s) { return String(s || '').replace(/[^\d]/g, ''); }

// ---------- 표(엑셀) 한 시트 → 계좌 덩어리 ----------
//  돌려줌 { blocks:[...], skip:'사무소 파일…'|'' , newFormat:{…}|null, notBank:true|undefined }
function finParseSheet_(rows, ctx) {
  rows = (rows || []).map(function (r) { return (r || []).map(bankCell_); });
  var hi = bankFindHeader_(rows);
  if (hi < 0) return { notBank: true };
  var hdr = rows[hi], above = rows.slice(0, hi).map(function (r) { return r.filter(String).join(' '); }).join('\n');
  // 사무소가 합치거나 손본 파일 — 맨 앞 칸이 은행·기관이거나 머리 위에 합계(숫자만 있는 줄)가 있으면 읽지 않는다(세무사님 11-20 "내가 합쳐서 작업한 파일은 지금 검토대상이 아니잖아").
  //  서식표보다 먼저 본다 — 합본은 원본 칸을 그대로 이어 붙여 서식표 머리글과 거의 같아 보인다(11-20 시험: 김○ 사건 맨 위 합본이 농협 서식으로 알아봐져 네 계좌가 한 계좌로 섞임)
  var first = finKey_(hdr.filter(String)[0] || ''), sumRow = rows.slice(0, hi).some(function (r) { var c = r.filter(String); return c.length >= 1 && c.every(function (x) { return /^-?[\d,.]+$/.test(x); }); });
  if (/^(은행|기관|금융기관|은행명)$/.test(first) || sumRow) return { skip: '사무소가 합치거나 손본 파일로 보임(맨 앞 칸 「' + (hdr.filter(String)[0] || '') + '」' + (sumRow ? '·머리 위 합계 줄' : '') + ') — 원시파일만 합침' };
  var fm = finMatchFormat_(hdr, above), map, fmtName, guessed = false;
  if (fm) { map = {}; Object.keys(fm.짝).forEach(function (k) { map[finKey_(k)] = fm.짝[k]; }); fmtName = fm.id; }
  else {
    var g = finGuessMap_(hdr); map = {}; Object.keys(g).forEach(function (k) { map[finKey_(k)] = g[k]; });
    guessed = true; fmtName = '새 서식(짐작)';
  }
  // 핵심 칸 이름을 정리 규칙이 알아보는 이름으로, 나머지 칸은 아무 낱말에도 안 걸리는 이름으로 바꾼 머리글
  var colOf = {}, canon = hdr.map(function (h, i) {
    var t = map[finKey_(h)];
    if (t && !colOf[t]) colOf[t] = i;
    return t && FIN_PARSE_NAME_[t] ? FIN_PARSE_NAME_[t] : '§' + i;
  });
  var rows2 = rows.slice(); rows2[hi] = canon;
  var pr = bankParseRows_(rows2);
  var newFormat = guessed ? { key: finHash32_(hdr.map(finKey_).join('|')), 머리글: hdr.filter(String), 짝: (function () { var o = {}; hdr.forEach(function (h) { var t = map[finKey_(h)]; if (t && h) o[h] = t; }); return o; })(), 기관: '', 예파일: ctx.fileName } : null;
  var meta = finMeta_(above, ctx.fileName);
  // 머리 위에 은행 이름이 없으면 「취급은행」 칸의 첫 값(예: 048:신협)으로 — 상대은행 칸은 보지 않는다(남의 은행)
  if (!meta.기관 && !(fm && fm.기관)) {
    var bi = hdr.map(finKey_).findIndex(function (k) { return /^(취급은행|취급기관|은행구분)$/.test(k); });
    if (bi >= 0) for (var q = hi + 1; q < Math.min(rows.length, hi + 6); q++) { var bm = FIN_BANK_RE_.exec(String(rows[q][bi] || '')); if (bm) { meta.기관 = finOrgNorm_(bm[1]); break; } }
  }
  if (pr.거래내역아님) {
    // 서식은 맞는데 거래 줄이 하나도 없는 계좌(조회 기간에 거래 없음 — 11-20 시험: 농협 거래내역서 3개) — 계좌가 있다는 사실은 계좌 목록에 남긴다
    if (fm && (meta.계좌 || meta.예금주) && /거래 줄이 없음/.test((pr.경고 || []).join(' ')))
      return { blocks: [{ 기관: fm.기관 || meta.기관 || '', 계좌: meta.계좌 || '', 끝4: finAcctDigits_(meta.계좌).slice(-4), 예금주: meta.예금주 || '', 서식: fmtName, 읽은방법: '엑셀', 시트: ctx.sheet, 머리글: hdr, 머리줄: hi + 1, rows: [], 거래없음: true }] };
    return { notBank: true, why: (pr.경고 || []).join(' / '), newFormat: newFormat };
  }
  if (newFormat) newFormat.기관 = meta.기관 || '';
  var stdOf = function (raw) {
    var o = {}, rest = [];
    hdr.forEach(function (h, i) {
      var t = map[finKey_(h)], v = raw[i] == null ? '' : String(raw[i]).trim();
      if (t && FIN_STD_.indexOf(t) !== -1) { o[t] = o[t] ? o[t] + ' ' + v : v; return; }
      if (t && FIN_CORE_.indexOf(t) !== -1) return;
      if (h && v) rest.push(h + ': ' + v);
    });
    o.원본 = rest.join(' · ');
    return o;
  };
  var blocks = pr.계좌들.map(function (a) {
    return {
      기관: (fm && fm.기관) || meta.기관 || '', 계좌: meta.계좌 || '', 끝4: finAcctDigits_(meta.계좌 || a.계좌).slice(-4), 예금주: meta.예금주 || a.예금주 || '',
      서식: fmtName, 읽은방법: '엑셀', 시트: ctx.sheet, 머리글: hdr, 머리줄: hi + 1,
      rows: a.거래.map(function (t) {
        var raw = rows[t.줄 - 1] || [], s = stdOf(raw), dt = String(t.일시 || ''), dir = t.입금 ? 'i' : t.출금 ? 'o' : '?';
        var tm = dt.slice(11, 19);
        // 날짜 칸이 엑셀 날짜(시각 00:00:00)이고 시각이 따로 있는 서식(국민 창구 「처리시각」) — 따로 있는 시각을 쓴다
        if (colOf.거래시간 !== undefined && (!tm || tm === '00:00:00')) { var tq = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(raw[colOf.거래시간] || '')); if (tq) tm = ('0' + tq[1]).slice(-2) + ':' + tq[2] + ':' + (tq[3] || '00'); }
        // 시각 칸이 따로 없고 날짜만 있는 서식(신한 등) — 엑셀 날짜가 붙여 온 00:00:00은 시각이 아니다
        if (tm === '00:00:00' && colOf.거래시간 === undefined) tm = '';
        return { d: dt.slice(0, 10), t: tm, 입금: t.입금 || 0, 출금: t.출금 || 0, 금액: t.입금 || t.출금 || (t.금액미정 || 0), dir: dir, 잔액: t.잔액, std: s,
          검산: t.검산불일치 ? false : true, 왜: t.bad || (t.검산불일치 ? '앞 줄 잔액과 맞지 않음' : ''), 줄: t.줄, raw: raw };
      })
    };
  });
  return { blocks: blocks, newFormat: newFormat };
}

// ---------- 글자(PDF·사진) → 계좌 덩어리 ----------
function finParseText_(text, ctx) {
  var t = String(text || '');
  if (!t.trim()) return { fail: '글자를 읽지 못함(흐린 사진·그림만)' };
  // [2026.11.21] 사무소가 여러 계좌를 모아 만든 표를 찍은 것(맨 앞 칸이 「금융기관·계좌번호」 — 엑셀 합본과 같은 잣대, 세무사님 11-20 "내가 합쳐서 작업한 파일은 지금 검토대상이 아니잖아")
  if (/^\s*(?:금\s*융\s*기\S{0,2}|은\s*행\s*명?|기\s*관\s*명?)\s+계\s*좌\s*번\s*호[\s\S]{0,60}거\s*래\s*일/m.test(t.slice(0, 600))) return { skip: '사무소가 모아 만든 표로 보임(맨 앞 칸 「금융기관·계좌번호」) — 원시파일만 합침' };
  // [2026.11.20] docBankStmtParse_는 { type, label, result: { 은행·계좌번호·거래… }, md }로 돌려준다 — 거래는 result 안에 있다
  var r = null; try { r = docBankStmtParse_(t); } catch (e) { r = null; }
  if (r && r.result) r = r.result;
  // [2026.11.21] 은행이 만든 PDF는 글자 줄이 원본 차례 그대로 — 머리글 차례대로 줄을 읽는 규칙(FinText.js)이 더 많은 줄을 검산까지 맞게 읽으면 그것으로
  //  (11-21 운영: 국민 「본인금융거래」 종합통장 PDF — 잔액 사슬이 510줄만 원본 확인으로 짝지었던 것을 2,484줄·검산 맞음으로)
  var tr = null; try { tr = finTextRows_(t, ctx); } catch (e) { tr = null; }
  if (tr && tr.버림) tr = null;
  var rN = r && r.거래 ? r.거래.length : 0, rOkN = rN && r.검산 ? Number(r.검산.맞음) || 0 : 0, rChain = rN && /잔액 사슬/.test(String(r.서식 || ''));
  if (tr && (tr.거래.length || tr.거래없음)) {
    // 바꾸는 조건 — 옛 규칙이 못 읽었거나 사진용 잔액 사슬이었거나, 새 규칙이 줄·맞은 줄이 같거나 많고 틀림·입출 모름 줄이 같거나 적을 때만
    var tOkN = tr.검산 ? tr.검산.맞음 : 0, tBad = tr.나쁨 || 0;
    var rBad = rN ? r.거래.filter(function (g) { return g.잔액검산 === false || g.입금 == null; }).length : 0;
    var rAcc = rN ? Object.keys(r.거래.reduce(function (o, g) { o[g.계좌 || r.계좌번호 || ''] = 1; return o; }, {})).length : 0;
    if (!rN || rChain || (tr.거래.length >= rN && tOkN >= rOkN && tBad <= rBad && (tr.계좌수 || 1) >= rAcc)) r = tr;
  }
  // 칸이 따로 읽힌 스캔(날짜 덩어리·금액 덩어리) — 위 두 규칙이 못 읽었거나 사진용 잔액 사슬뿐일 때만
  if (!r || !r.거래 || !r.거래.length || /잔액 사슬/.test(String(r.서식 || ''))) { var cr = null; try { cr = finColRows_(t); } catch (e) { cr = null; } if (cr) r = cr; }
  if (r && r.거래없음 && !r.거래.length) {
    var per = /조회\s*기간\s*[:：]?\s*([\d.\/\-년월일\s]+?)\s*[~∼]\s*([\d.\/\-년월일]+)/.exec(t);
    return { blocks: (r.무거래계좌 || []).map(function (z) {
      return { 기관: finOrgNorm_(r.은행 || ''), 계좌: z.계좌, 끝4: finAcctDigits_(z.계좌).slice(-4), 예금주: r.예금주 || '', 서식: 'PDF·사진 거래 없음', 읽은방법: ctx.how, 시트: '', 머리글: [], 머리줄: 0, rows: [], 거래없음: true, 기간: per ? per[1].trim() + ' ~ ' + per[2].trim() : '' };
    }) };
  }
  if (!r || !r.거래 || !r.거래.length) {
    var pb = null; try { pb = docPassbookParse_(t); } catch (e) { pb = null; }
    if (pb) return { fail: '통장 사본 — 글자인식이 표를 섞어 거래 줄과 금액을 짝짓지 못함(원본 확인)' };
    return { notBank: true, why: '거래내역 모양을 찾지 못함' };
  }
  var accts = {}; (t.match(/계\s*좌\s*번\s*호\s*[:：]?\s*\[?\s*\d[\d-]{7,20}\d/g) || []).forEach(function (x) { accts[finAcctDigits_(x)] = 1; });
  var meta = finMeta_(t.slice(0, 3000), ctx.fileName);
  // [2026.11.20] 사진용 「잔액 사슬」로 짝지은 줄은 글자 순서로 금액·잔액을 맞춘 것이라 줄마다 맞음 표시가 원본과 같다는 보증이 아니다
  //  (11-20 운영 시험: 기업은행 PDF가 이 길로 날짜가 뒤섞인 채 줄마다 맞음으로 나옴) — 검산을 비워 두고 원본 확인으로 올린다
  var chain = /잔액 사슬/.test(String(r.서식 || ''));
  var mk = function (list) {
    return list.map(function (g, i) {
      var dir = g.입금 === true ? 'i' : g.입금 === false ? 'o' : '?';
      return { d: String(g.날짜 || ''), t: String(g.시각 || ''), 입금: dir === 'i' ? g.금액 : 0, 출금: dir === 'o' ? g.금액 : 0, 금액: g.금액, dir: dir, 잔액: g.잔액 == null ? null : g.잔액,
        std: { 내용: String(g.내용 || '').trim(), 거래구분: String(g.구분 || '').trim(), 메모: (String(g.적요 || '').trim() + (g.통화 ? ' 통화 ' + g.통화 : '')).trim(), 상대계좌: String(g.상대계좌 || ''), 상대은행: String(g.상대은행 || ''), 원본: String(g.원본 || '') },
        검산: chain ? null : g.잔액검산 === true ? true : g.잔액검산 === false ? false : null, 통화: g.통화 || '',
        왜: dir === '?' ? '입금·출금을 정하지 못함' : chain ? '사진 글자로 짝지음 — 원본 확인' : g.왜 ? g.왜 : g.잔액검산 === false ? '앞 줄 잔액과 맞지 않음' : '', 줄: g.줄 || i + 1, raw: [] };
    });
  };
  // 한 파일 여러 계좌(통장 정리가 줄마다 g.계좌를 붙인 경우) — 계좌마다 덩어리를 나눈다
  var groups = {}, order = [];
  r.거래.forEach(function (g, i) { g.줄 = i + 1; var k = g.계좌 || r.계좌번호 || meta.계좌 || ''; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(g); });
  var blocks = order.map(function (k) {
    return { 기관: finOrgNorm_(r.은행 || meta.기관 || ''), 계좌: k, 끝4: finAcctDigits_(k).slice(-4), 예금주: r.예금주 || meta.예금주 || '',
      서식: 'PDF·사진 ' + (r.서식 || '거래내역'), 읽은방법: ctx.how, 시트: '', 머리글: [], 머리줄: 0, rows: mk(groups[k]) };
  });
  // 금액 있는 거래가 없는 계좌(0원 이자결산만 — 통장 정리 r.무거래계좌) — 엑셀의 「조회 기간 거래 없음」 계좌처럼 목록에 남기고 잔액을 알린다
  // [2026.11.21] 계좌 목록 「참고」 칸에만 적는다(확인할 것이 아님 — 은행 자료 그대로)
  (r.무거래계좌 || []).forEach(function (z) {
    blocks.push({ 기관: finOrgNorm_(r.은행 || meta.기관 || ''), 계좌: z.계좌, 끝4: finAcctDigits_(z.계좌).slice(-4), 예금주: r.예금주 || meta.예금주 || '',
      서식: 'PDF·사진 ' + (r.서식 || '거래내역'), 읽은방법: ctx.how, 시트: '', 머리글: [], 머리줄: 0, rows: [], 거래없음: true,
      참고: z.잔액 == null ? '조회 기간 거래 없음' : '금액 있는 거래 없음(0원 줄만) · 끝 잔액 ' + Number(z.잔액).toLocaleString('ko-KR') + '원(' + z.날짜 + ')' });
  });
  blocks.forEach(function (b) {
    var cur = (b.rows || []).map(function (x) { return x.통화; }).filter(String)[0];
    if (cur) b.참고 = '외화 계좌 — 금액·잔액 단위 ' + cur;
    if (r.상품 && /신탁|펀드|연금저축|ELS|DLS|ISA|수익증권/.test(r.상품)) b.참고 = (b.참고 ? b.참고 + ' · ' : '') + r.상품 + ' — 잔액은 원금(평가액)';
  });
  var out = { blocks: blocks };
  if (!r.거래.some(function (g) { return g.계좌; }) && Object.keys(accts).length > blocks.length) out.note = (out.note ? out.note + ' / ' : '') + '한 파일에 계좌번호가 ' + Object.keys(accts).length + '개 보임 — ' + blocks.length + '개 계좌로만 나눴으니 원본 확인';
  if (chain) out.note = (out.note ? out.note + ' / ' : '') + '사진·화면 글자로 금액·잔액을 짝지음 — 줄마다 원본 확인';
  // 알림 글(한 파일 여러 계좌를 앞 계좌번호로 나눔 등)은 계좌 목록 「참고」로, 원본을 봐야 하는 것만 「확인할 것」으로
  (r.경고 || []).forEach(function (w) { if (/한 파일에 계좌 \d+개 — 줄마다/.test(w)) { blocks.forEach(function (b) { b.참고 = (b.참고 ? b.참고 + ' · ' : '') + '한 파일 여러 계좌 — 줄마다 그 앞 계좌번호로 나눔'; }); return; } out.note = (out.note ? out.note + ' / ' : '') + w; });
  return out;
}

// ---------- 파일 하나 읽기 ----------
function finTmpSheet_(name, u8) {
  var blob = Utilities.newBlob(finSigned_(u8), 'application/octet-stream', name);
  var f = Drive.Files.create(tcTmpMeta_({ name: '_fin_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), blob, { fields: 'id' });
  try { return finReadSs_(f.id); } finally { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) {} }
}
function finReadSs_(id) {
  var ss = SpreadsheetApp.openById(id), tz = ss.getSpreadsheetTimeZone(), sheets = [];
  ss.getSheets().forEach(function (sh) {
    var rng = sh.getDataRange(); if (rng.getNumRows() < 2) return;
    sheets.push({ sheet: sh.getName(), rows: rng.getValues().map(function (r) { return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm:ss') : v === null || v === undefined ? '' : String(v); }); }) });
  });
  return sheets;
}
function finTmpText_(name, u8, mime) {
  var blob = Utilities.newBlob(finSigned_(u8), mime, name);
  var f = Drive.Files.create(tcTmpMeta_({ name: '_fin_tmp_' + Date.now() + '_' + name.slice(-40), mimeType: mime }), blob, { fields: 'id,modifiedTime' });
  try { return tc_docText_({ id: f.id, name: name, mimeType: mime, modified: Date.parse(f.modifiedTime) || Date.now() }) || ''; }
  finally { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) {} }
}
// [2026.11.21] 압축 안 PDF·사진 글자 — 파일 내용(MD5)으로 영구 글자 기억(tcOcrStore)에 둔다. 같은 파일이 두 압축에 있거나 읽기 규칙 판이 바뀌어 다시 읽을 때
//  글자인식을 되풀이하지 않는다(11-21 운영: ○○ 사건 압축 둘에 같은 국민 PDF 12개 — 1.5MB PDF 하나에 1분 남짓)
function finInnerText_(name, u8, mime) {
  var key = '';
  try { key = 'ocrfin_' + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, finSigned_(u8)).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('') + '_' + u8.length; } catch (e) { key = ''; }
  if (key) { var hit = tcOcrStoreGet_(key); if (hit !== null && hit !== '') return hit; }
  var t = finTmpText_(name, u8, mime);
  if (key && t && String(t).trim()) tcOcrStorePut_(key, t);
  return t;
}
var FIN_SHEET_EXT_RE_ =/\.(xlsx|xlsm|xls|htm|html)$/i, FIN_PDF_RE_ = /\.pdf$/i, FIN_IMG_RE_ = /\.(jpe?g|png|heic|heif|bmp|gif|tiff?|webp)$/i, FIN_ZIP_RE_ = /\.zip$/i;
// 보안메일 html인가 — 비밀번호(확인번호) 입력칸이 있고 표가 없음
function finSecureHtml_(u8) {
  var n = Math.min(u8.length, 400000), s = '';
  for (var i = 0; i < n; i++) s += String.fromCharCode(u8[i]);
  if (!/type\s*=\s*["']?password/i.test(s) || /<table[\s>]/i.test(s.replace(/<script[\s\S]*?<\/script>/gi, '')) && /<td[\s>]/i.test(s.replace(/<script[\s\S]*?<\/script>/gi, ''))) return null;
  var txt = ''; try { txt = bankDecodeBlob_(Utilities.newBlob(finSigned_(u8))); } catch (e) { txt = ''; }
  return { card: /카드/.test(txt) };
}
// 파일(드라이브 파일 또는 압축 안 파일) → 결과 { file, path, kind, status:'ok'|'skip'|'locked'|'fail'|'notbank', why, blocks, newFormats, notes }
function finReadOne_(src, pw, depth) {
  var name = src.name, res = { file: src.file || { id: src.id, name: name }, path: src.path || name, status: 'ok', why: '', blocks: [], newFormats: [], notes: [] };
  var take = function (r, sheet) {
    if (r.skip) { res.skipSheets = (res.skipSheets || 0) + 1; res.skipWhy = r.skip; return; }
    if (r.newFormat) res.newFormats.push(r.newFormat);
    if (r.notBank) return;
    if (r.fail) { res.notes.push(r.fail); return; }
    if (r.note) res.notes.push(r.note);
    (r.blocks || []).forEach(function (b) { if (sheet) b.시트 = sheet; res.blocks.push(b); });
  };
  try {
    if (/\.csv$/i.test(name)) { res.status = 'skip'; res.why = 'CSV — 세무사님이 엑셀을 바꿔 두신 것이라 읽지 않음'; return res; }
    var bytes = src.bytes ? finU8_(src.bytes) : finU8_(DriveApp.getFileById(src.id).getBlob().getBytes());
    if (FIN_ZIP_RE_.test(name) || (bytes[0] === 0x50 && bytes[1] === 0x4B && !FIN_SHEET_EXT_RE_.test(name))) {
      if (depth >= 2) { res.status = 'fail'; res.why = '압축 안의 압축이 너무 깊음'; return res; }
      var z = finUnzip_(bytes, pw);
      res.kind = '압축';
      res.inner = z.files.filter(function (x) { return !/(^|\/)(__MACOSX|\.DS_Store)/.test(x.name); }).map(function (x) {
        return finReadOne_({ name: x.name.split('/').pop(), bytes: x.bytes, file: res.file, path: res.path + ' › ' + x.name }, pw, depth + 1);
      });
      if (z.enc) res.notes.push('암호 걸린 파일 ' + z.enc + '개 — 사건 암호를 적어 주시면 엶');
      if (z.bad) res.notes.push('암호가 맞지 않는 파일 ' + z.bad + '개');
      if (z.aes) res.notes.push('AES 방식 암호 압축 ' + z.aes + '개 — 못 엶(풀어서 넣어 주세요)');
      if (z.enc || z.bad) res.status = 'locked';
      return res;
    }
    if (finCfbIs_(bytes) && finIsEncryptedOffice_(bytes)) {
      if (!pw) { res.status = 'locked'; res.why = '암호 걸린 엑셀 — 사건 암호를 적어 주시면 엶'; return res; }
      var plain;
      try { plain = finOfficeDecrypt_(bytes, pw); } catch (e) { res.status = 'locked'; res.why = String(e.message || e); return res; }
      res.kind = '엑셀(암호 풀어 읽음)';
      finTmpSheet_(name.replace(/\.\w+$/, '') + '.xlsx', plain).forEach(function (s) { take(finParseSheet_(s.rows, { fileName: name, sheet: s.sheet }), s.sheet); });
    } else if (/\.html?$/i.test(name) && finSecureHtml_(bytes)) {
      // [2026.11.21] 보안메일(확인번호를 넣어야 내용이 보이는 html — 카드사·은행 안내 메일). 내용이 암호로 감춰져 있어 읽을 수 없다(11-21 운영: ○○ 사건 신한카드 메일)
      var sh = finSecureHtml_(bytes);
      res.status = 'locked'; res.kind = '보안메일';
      res.why = '보안메일(확인번호를 넣어야 열리는 html' + (sh.card ? ' — 카드 이용대금 안내로 보임, 통장 거래내역 아님' : '') + ') — 브라우저에서 열어 확인번호(보통 생년월일)를 넣은 뒤 PDF로 저장해 넣어 주세요';
      return res;
    } else if (FIN_SHEET_EXT_RE_.test(name) || src.mimeType === MimeType.GOOGLE_SHEETS || (finCfbIs_(bytes))) {
      if (src.mimeType === MimeType.GOOGLE_SHEETS && name.indexOf(FIN_OUT_PREFIX_) === 0) { res.status = 'skip'; res.why = '이 도구가 만든 시트'; return res; }
      res.kind = '엑셀';
      var sheets;
      if (src.id && !src.bytes) sheets = bankReadFile_(src.id).sheets;
      else {
        var head = ''; for (var i = 0; i < Math.min(bytes.length, 4000); i++) head += String.fromCharCode(bytes[i]);
        if (/<table|<tr/i.test(head)) { var tx = bankDecodeBlob_(Utilities.newBlob(finSigned_(bytes))); sheets = [{ sheet: 'html', rows: bankHtmlRows_(tx) }]; }
        else sheets = finTmpSheet_(name, bytes);
      }
      // [2026.11.26] 조사관 지정 거래 표(사용처·근거서류 칸) — 은행 거래내역이 아님(같은 거래를 두 번 세지 않게, FinFiled.js가 따로 읽음)
      sheets.forEach(function (s) { if (finFdParseDesig_([s]).줄.length) { res.desig = true; return; } take(finParseSheet_(s.rows, { fileName: name, sheet: s.sheet }), s.sheet); });
      if (res.desig && !res.blocks.length) { res.status = 'notbank'; res.why = '조사관 지정 거래 표 — 거래내역 아님(금융 분석 「조사청 제출용」에서 씀)'; return res; }
    } else if (FIN_PDF_RE_.test(name) || FIN_IMG_RE_.test(name)) {
      var pdf = FIN_PDF_RE_.test(name);
      res.kind = pdf ? 'PDF' : '사진';
      var mime = pdf ? 'application/pdf' : (/png$/i.test(name) ? 'image/png' : 'image/jpeg');
      var text = src.id && !src.bytes ? tc_docText_({ id: src.id, name: name, mimeType: src.mimeType || mime, modified: src.modified }) : finInnerText_(name, bytes, mime);
      // [2026.11.26] 상속세 신고서·조사청 안내·이미 낸 소명·상담자료는 거래내역이 아님(11-26 실제 조사 사건: 신고서 숫자로 가짜 거래 3줄)
      var fk0 = finFdKind_(text); if (fk0) { res.status = 'notbank'; res.why = fk0 + ' — 거래내역 아님(금융 분석 서류 읽기에서 씀)'; return res; }
      take(finParseText_(text, { fileName: name, how: pdf ? 'PDF' : '사진(글자인식)' }));
    } else { res.status = 'notbank'; res.why = '거래내역 파일 모양이 아님'; return res; }
    if (!res.blocks.length) {
      if (res.skipSheets) { res.status = 'skip'; res.why = res.skipWhy; }
      else if (res.status === 'ok') { res.status = res.notes.length ? 'fail' : 'notbank'; res.why = res.notes.join(' / ') || '거래 줄을 찾지 못함'; }
    }
  } catch (e) { res.status = 'fail'; res.why = String(e && e.message || e).slice(0, 200); }
  return res;
}

// ============================================================
// [2026.11.26] 칸 하나 — GAS·넥스·세무사님이 같은 칸에 적고 머리말·글자색으로 가른다
// ------------------------------------------------------------
// 세무사님 11-26 「소명처럼 gas와 넥스와 내가 입력할 필드를 각각 만들지 말고 가급적 필드를 하나로 합치되,
//  각각이 입력한 것을 구분할 수 있도록 하자」 → 「권장대로 하자」
//  (계획서 총괄관리자/_기록/금융거래_누가적었나_계획서_20261126.html)
//  · 파랑 「GAS · …」 = GAS 답 · 보라 「넥스 · …」 = 넥스 답 · 검정(머리말 없음) = 세무사님
//  · 셈은 세무사님 > 넥스 > GAS. 검정만 확정 — 파랑·보라는 잠정. 아무도 세무사님 검정 글을 덮지 않는다
//  · 거두기: 머리말이 붙은 글은 세무사님 값이 아님(지우거나 고쳐 적으시면 세무사님 값)
//  · 넥스 값 보관: _금융거래_검토.json 의 U.nexV[열쇠] = { v, why, at } (세무사님이 넥스를 부르셨을 때만 씀 — finNexNote_)
// ============================================================
var FIN_CELL_GAS_ = 'GAS · ', FIN_CELL_NEX_ = '넥스 · ';
var FIN_CELL_CLR_ = { gas: '#1a56b0', nex: '#7b2fbf', user: '#000000', '': '#000000' };
var FIN_CELL_RE_ = /^(GAS|넥스|자동) ?·\s*/;   // 「자동 · 」은 11-25 소명 칸의 옛 GAS 글

// 칸 글 → 누가·값
function finCellWho_(v) {
  var t = v instanceof Date ? v : String(v == null ? '' : v).trim();
  if (t instanceof Date) return { who: 'user', v: t };
  var m = FIN_CELL_RE_.exec(t);
  if (m) return { who: m[1] === '넥스' ? 'nex' : 'gas', v: t.slice(m[0].length).trim() };
  return { who: t ? 'user' : '', v: t };
}
// 세무사님 값만(머리말 붙은 글은 '')
function finCellUser_(v) { var c = finCellWho_(v); return c.who === 'user' ? c.v : ''; }
// 보일 글 — 세무사님 > 넥스 > GAS
function finCellShow_(user, nex, gas) {
  var u = user instanceof Date ? user : String(user == null ? '' : user).trim(), n = String(nex == null ? '' : nex).trim(), g = String(gas == null ? '' : gas).trim();
  if (u) return { t: u, who: 'user' };
  if (n) return { t: FIN_CELL_NEX_ + n, who: 'nex' };
  if (g) return { t: FIN_CELL_GAS_ + g, who: 'gas' };
  return { t: '', who: '' };
}
// 누가 → 글자색
function finCellColor_(who) { return FIN_CELL_CLR_[who || ''] || '#000000'; }
// 고르기 목록 — 기본 목록 + 지금 보이는 글(머리말 붙은 것 포함, 경고 세모가 안 뜨게). 시트 한도 500
function finCellList_(base, shown) {
  var seen = {}, out = [];
  base.concat(shown || []).forEach(function (v) { v = String(v == null ? '' : v).trim(); if (v && !seen[v] && out.length < 500) { seen[v] = 1; out.push(v); } });
  return out;
}
// 넥스 값(보관)
function finNexV_(U, key) { var o = (U.nexV || {})[key]; return o && o.v ? o : null; }

// ============================================================
// [2026.11.25] 금융거래 분석 — 스스로 나아지는 분석(자체 학습, GAS·AI 0원)
// ------------------------------------------------------------
// 세무사님 11-25 0시 원문: "분석기법을 보다 고도화하는 한편 계속 분석기법을 고도화할수 있는 자체지능형 분석시스템을 구현하도록 하라."
// 계획서: docs/_기록/금융거래_분석대상자_자체학습_계획서_20261125.html 3절
//  · 배우는 곳: 모든 사건에서 세무사님이 정하신 것(분석대상자 갈래 ✎ · 거래 성격 ✎ · 세무사님 엑셀 판단 · 짚을 곳 상태 ✎)
//  · 배우는 것: ① 상호·기관 글자 → 갈래 ② 통장 글자 → 성격 ③ 짚을 곳 규칙마다 맞힌 비율(성적)
//  · 쓰는 곳: 다른 사건 후보의 갈래 짐작·성격(GAS)에 「배움」 표시, 짚을 곳 「중요도」·「배움」, 성적 낮은 규칙은 「다듬을 규칙」으로
//  · 사람 이름은 사건마다 달라 사건을 넘어 배우지 않는다(상호·기관·통장 낱말만). 배운 것은 늘 짐작 — 정하는 것은 세무사님.
//  · 학습 파일: 업무관리자/_금융거래_분석학습.json — 사건마다 판단을 모아 두고(사건 열쇠), 쓸 때마다 다시 셈(판단을 고치시면 그대로 따라감)
// ============================================================

var FIN_LN_FILE_ = '_금융거래_분석학습.json';
var FIN_LN_SKIP_NATURE_ = /^(안에서 옮김|바깥 — 안에서 옮김 아님)$/;
var FIN_LN_REAL_ = /소명 안 됨|물음 보냄|답 받음|소명 됨/; // 실제로 살펴볼 일이었던 상태
var FIN_LN_NO_ = /해당 없음/;

// 사건을 넘어 쓸 글자 열쇠 — 숫자·「월」·괄호 떼고 대문자(「전기요금08월」 → 「전기요금」, 「현대카드11」 → 「현대카드」)
function finLnKey_(s) { return finRvNorm_(s).replace(/\d+월?$/g, '').replace(/\d+/g, '').replace(/[*]/g, ''); }
function finLnPersonLike_(s) { return finTgPerson_(s); } // 사람 이름 가름은 분석대상자와 같은 잣대(FinTarget.js)

// ---------- ① 이 사건에서 세무사님이 정하신 것 모으기(순수) ----------
function finLnCollect_(A, U) {
  var lanes = {}, natures = {}, flags = {};
  A.rels.forEach(function (x) {
    if (!x.갈래 || FIN_RV_FAMILY_.test(x.갈래) || finLnPersonLike_(x.이름)) return;
    var k = finLnKey_(x.이름); if (k.length < 2) return; lanes[k] = x.갈래;
  });
  var urow = function (r) { var o = (U.rows || {})[r.k]; if (!o) return {}; var m = Object.assign({}, o._x || {}); Object.keys(o).forEach(function (k) { if (k !== '_x' && o[k]) m[k] = o[k]; }); return m; };
  A.R.forEach(function (r) {
    var n = urow(r).성격 || (r.natWord ? r.nature : ''); if (!n || FIN_LN_SKIP_NATURE_.test(n) || !r.best || finLnPersonLike_(r.best.raw)) return;
    var k = finLnKey_(r.best.n); if (k.length < 2) return; k += '|' + r.dir;
    var o = natures[k] || (natures[k] = {}); o[n] = (o[n] || 0) + 1;
  });
  A.flags.forEach(function (f) {
    var s = f.상태 || ''; if (!s || s === '확인 전') return;
    var k = f.번호 + '|' + (f.성격열쇠 || ''), o = flags[k] || (flags[k] = {}); o[s] = (o[s] || 0) + 1;
  });
  return { lanes: lanes, natures: natures, flags: flags };
}

// ---------- ② 모든 사건을 합쳐 배운 것(순수) ----------
function finLnAgg_(cases) {
  var lanes = {}, natures = {}, flags = {}, codes = {}, n = 0, codeCases = {};
  Object.keys(cases || {}).forEach(function (cid) {
    var c = cases[cid]; if (!c) return; n++;
    Object.keys(c.lanes || {}).forEach(function (k) { var o = lanes[k] || (lanes[k] = {}); o[c.lanes[k]] = (o[c.lanes[k]] || 0) + 1; });
    Object.keys(c.natures || {}).forEach(function (k) { var o = natures[k] || (natures[k] = { 사건: 0, 줄: {} }); o.사건++; Object.keys(c.natures[k]).forEach(function (v) { o.줄[v] = (o.줄[v] || 0) + c.natures[k][v]; }); });
    Object.keys(c.flags || {}).forEach(function (k) {
      var code = k.split('|')[0]; (codeCases[code] = codeCases[code] || {})[cid] = 1; var o = flags[k] || (flags[k] = { 판단: 0, 해당없음: 0, 살펴봄: 0 }), q = codes[code] || (codes[code] = { 판단: 0, 해당없음: 0, 살펴봄: 0 });
      Object.keys(c.flags[k]).forEach(function (s) { var v = c.flags[k][s]; o.판단 += v; q.판단 += v; if (FIN_LN_NO_.test(s)) { o.해당없음 += v; q.해당없음 += v; } else if (FIN_LN_REAL_.test(s)) { o.살펴봄 += v; q.살펴봄 += v; } });
    });
  });
  // 갈래 — 여러 사건이 다르게 정했으면 가장 많은 쪽(같으면 쓰지 않음)
  var L = {}; Object.keys(lanes).forEach(function (k) { var o = lanes[k], top = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }); if (top.length === 1 || o[top[0]] > o[top[1]]) L[k] = { 갈래: top[0], 사건: o[top[0]] }; });
  // 성격 — 두 줄 넘게, 열에 여덟 넘게 같은 성격일 때만
  var N = {}; Object.keys(natures).forEach(function (k) { var o = natures[k].줄, tot = 0, top = null; Object.keys(o).forEach(function (v) { tot += o[v]; if (!top || o[v] > o[top]) top = v; }); if (tot >= 2 && o[top] / tot >= 0.8) N[k] = { 성격: top, 줄: tot, 몫: Math.round(o[top] / tot * 100) / 100, 사건: natures[k].사건 }; });
  Object.keys(codes).forEach(function (c) { codes[c].사건 = Object.keys(codeCases[c] || {}).length; });
  return { 사건수: n, lanes: L, natures: N, flags: flags, codes: codes };
}

// ---------- ③ 쓰기(순수 — 분석 본체가 부름) ----------
// 갈래 짐작 — 세무사님 갈래·가족 지도 짐작이 없는 대상자만(「(배움)」 표시)
function finLnApplyLanes_(rels, L) {
  if (!L || !L.lanes) return 0; var n = 0;
  rels.forEach(function (x) {
    if (x.갈래 || x._넥스갈래 || (x.짐작 && !x.짐작배움 && !/^(금융기관·보험|병원·요양|공과금·세금|생활 결제처|그 밖 거래처)$/.test(x.짐작))) return;
    if (finLnPersonLike_(x.이름)) return;
    var h = L.lanes[finLnKey_(x.이름)]; if (!h) return;
    if (x.짐작 !== h.갈래 || !x.짐작배움) { x.짐작 = h.갈래; x.짐작배움 = true; n++; }
  });
  return n;
}
// 성격 — GAS 낱말 규칙이 못 정했거나 「되풀이」뿐인 줄
function finLnNature_(r, L) {
  if (!L || !L.natures || !r.best || finLnPersonLike_(r.best.raw)) return null;
  var h = L.natures[finLnKey_(r.best.n) + '|' + r.dir]; return h || null;
}
// 짚을 곳 중요도 — 금액(자릿수) × 배운 성적(같은 번호·성격이 대개 「해당 없음」이면 낮춤). 성적 없으면 금액만
function finLnScore_(f, L) {
  var amt = Math.max(1, Number(f.금액) || 1), base = Math.round(Math.log(amt) / Math.LN10 * 10) / 10;
  var st = L && L.flags ? (L.flags[f.번호 + '|' + (f.성격열쇠 || '')] || null) : null, code = L && L.codes ? L.codes[f.번호] : null;
  // 같은 번호·성격 판단 3건 넘게(그 묶음), 아니면 번호 전체 판단이 두 사건 넘게·5건 넘게(한 사건 판단만으로 다른 사건 번호 전체를 낮추지 않음)
  var use = st && st.판단 >= 3 ? st : code && code.판단 >= 5 && (code.사건 || 0) >= 2 ? code : null, note = '';
  if (use) {
    var no = use.해당없음 / use.판단;
    base = Math.round(base * (1 - 0.6 * no) * 10) / 10;
    if (use.판단 >= 5 && no >= 0.9) note = '배움: 비슷한 짚을 곳 ' + use.판단 + '건 중 ' + use.해당없음 + '건 「해당 없음」';
    else if (use.판단 >= 3 && use.살펴봄 / use.판단 >= 0.5) note = '배움: 비슷한 짚을 곳 ' + use.판단 + '건 중 ' + use.살펴봄 + '건 실제로 살펴봄';
  }
  return { 점수: base, 배움: note };
}

// ---------- ④ 학습 파일 읽기·쓰기 ----------
var FIN_LN_MEMO_ = null;
function finLnFile_(create) {
  var dir = getBusinessManagerFolder_(); if (!dir) return null;
  var it = dir.getFilesByName(FIN_LN_FILE_); if (it.hasNext()) return it.next();
  if (!create) return null;
  return dir.createFile(FIN_LN_FILE_, JSON.stringify({ 안내: '금융거래 분석 자체 학습 — 세무사님이 사건마다 정하신 갈래·성격·짚을 곳 상태를 모아 다른 사건 분석에 짐작으로 씀(GAS). 고치지 마세요(사건 시트에서 고치시면 따라 바뀜).', cases: {} }), 'application/json');
}
function finLnLoad_() {
  if (FIN_LN_MEMO_) return FIN_LN_MEMO_;
  var D = { cases: {} };
  try { var f = finLnFile_(false); if (f) D = JSON.parse(f.getBlob().getDataAsString('UTF-8')) || D; } catch (e) {}
  D.cases = D.cases || {};
  FIN_LN_MEMO_ = { D: D, agg: finLnAgg_(D.cases) };
  return FIN_LN_MEMO_;
}
// 이 사건 몫이 바뀌었을 때만 파일을 고친다(잠금 — 두 사건이 겹쳐 쓰지 않게)
function finLnSave_(caseId, contrib) {
  var key = String(caseId || ''); if (!key) return false;
  var empty = !Object.keys(contrib.lanes).length && !Object.keys(contrib.natures).length && !Object.keys(contrib.flags).length;
  var M = finLnLoad_(), prev = M.D.cases[key];
  if (JSON.stringify(prev ? { lanes: prev.lanes, natures: prev.natures, flags: prev.flags } : null) === JSON.stringify(empty ? null : contrib)) return false;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return false;
  try {
    var f = finLnFile_(true), D = { cases: {} };
    try { D = JSON.parse(f.getBlob().getDataAsString('UTF-8')) || D; } catch (e) {}
    D.cases = D.cases || {};
    if (empty) delete D.cases[key]; else D.cases[key] = Object.assign({ at: new Date().toISOString() }, contrib);
    D.고친때 = new Date().toISOString();
    f.setContent(JSON.stringify(D));
    FIN_LN_MEMO_ = { D: D, agg: finLnAgg_(D.cases) };
  } finally { lock.releaseLock(); }
  return true;
}

// ---------- ⑤ 「배운 것」 탭 ----------
function finLnWrite_(ss, A, L) {
  var rows = [], blank = ['', '', '', '', ''], t = function (s) { return [s, '', '', '', '']; };
  var used = A.learnUsed || { lanes: [], natures: 0, natureRows: [], flags: 0 };
  rows.push(t('■ 이 사건에 쓴 배움 — 다른 사건에서 세무사님이 정하신 것(모두 짐작 — 고르시면 그 값이 이김)'));
  rows.push(['갈래 짐작', used.lanes.length + '곳', used.lanes.slice(0, 20).join(' · '), '', '']);
  rows.push(['성격(GAS)', used.natures + '줄', used.natureRows.slice(0, 20).join(' · '), '', '']);
  rows.push(['짚을 곳 「배움」 표시', used.flags + '곳', '', '', '']);
  rows.push(blank);
  rows.push(t('■ 짚을 곳 규칙 성적 — 모든 사건에서 세무사님이 상태를 고르신 것(' + ((L && L.사건수) || 0) + '사건)'));
  rows.push(['번호', '판단 받은 수', '「해당 없음」', '실제로 살펴봄(물음·답·소명)', '다듬을 규칙?']);
  var codes = (L && L.codes) || {};
  Object.keys(codes).sort().forEach(function (c) { var q = codes[c], no = q.판단 ? q.해당없음 / q.판단 : 0; rows.push([c, q.판단, q.해당없음 + ' (' + Math.round(no * 100) + '%)', q.살펴봄, q.판단 >= 10 && no >= 0.7 ? '예 — 대개 해당 없음, 규칙을 좁힐 후보' : '']); });
  if (!Object.keys(codes).length) rows.push(['아직 없음 — 짚을 곳 탭 「상태 ✎」를 고르시면 쌓입니다', '', '', '', '']);
  rows.push(blank);
  rows.push(t('■ 배운 갈래(상호·기관) ' + Object.keys((L && L.lanes) || {}).length + '개 · 배운 성격(통장 낱말) ' + Object.keys((L && L.natures) || {}).length + '개'));
  Object.keys((L && L.natures) || {}).slice(0, 60).forEach(function (k) { var h = L.natures[k], p = k.split('|'); rows.push(['성격', p[0] + (p[1] === 'i' ? ' (들어옴)' : ' (나감)'), h.성격, h.줄 + '줄 · ' + Math.round(h.몫 * 100) + '%', h.사건 + '사건']); });
  Object.keys((L && L.lanes) || {}).slice(0, 60).forEach(function (k) { var h = L.lanes[k]; rows.push(['갈래', k, h.갈래, '', h.사건 + '사건']); });
  finRvTab_(ss, '배운 것', ['무엇', '수', '내용', '근거', '더'], rows, { text: [1], note: '스스로 나아지는 분석 — 세무사님이 사건마다 정하신 갈래·성격·짚을 곳 상태를 모아(업무관리자/_금융거래_분석학습.json) 다른 사건 분석에 짐작으로 씁니다. 사람 이름은 사건을 넘어 배우지 않습니다. 「다듬을 규칙」은 성적이 낮아 규칙을 좁힐 후보(Claude·넥스가 고칠 때 봄).' });
}

// ============================================================
// [2026.11.25] 금융거래 3단계 — 증감분석 · 분석대상자 · 대상자별 거래 · 계약서에서 주요 거래대상자
// ------------------------------------------------------------
// 세무사님 11-25 0시 원문: "상속인을 포함한 특수관계자와 양도양수, 임대임차 등 주요거래대상자로 구성된 분석대상자 시트를 만들어서
//  분석을 시작해야 하는 것 아닌가? 물론 분석대상자와의 거래분석이전에 증감분석 등이 먼저 이루어 져야하긴 하지만 말야."
// 계획서: docs/_기록/금융거래_분석대상자_자체학습_계획서_20261125.html
//  · 분석 차례: ② 증감분석(전체 예금이 언제 얼마나 늘고 줄었나) → ③ 분석대상자 → ④ 대상자별 거래 → ⑤ 판정(§15·§13·짚을 곳)
//  · 모두 GAS(AI 0원). 갈래·상속인·특수관계는 짐작까지만 — 정하는 것은 세무사님(✎).
// ============================================================

var FIN_TG_MAJOR_ = /^(세입자|임대인|매수인|매도인|공사·용역 업체)$/;
var FIN_TG_DAILY_ = /^(금융기관·보험|병원·요양|공과금·세금|생활 결제처)$/; // [2026.11.25] 가맹점 결제(쿠팡·편의점 등)도 일상
var FIN_TG_GROUPS_ = ['① 상속인·특수관계자', '② 주요 거래대상자', '③ 살펴볼 사람·거래처', '④ 일상 거래처(분석 제외)'];
// 상속개시일 기준 구간(r.period 글자 → 증감분석 구간)
var FIN_TG_SEG_ = { '10년 밖': '10년 넘은 전', '10년 안': '10~5년 전', '5년 안': '5~2년 전', '2년 안': '2~1년 전', '1년 안': '1년 안', '개시 당일(전)': '1년 안', '개시 당일': '개시일·뒤', '개시 당일(후)': '개시일·뒤', '개시 후': '개시일·뒤' };
// 증감분석에서 「설명이 필요한」 유출 갈래(쓰임이 통장에 안 보이는 돈)와 관련인으로 간 돈
var FIN_TG_UNEXPLAINED_ = ['현금·수표', '그 밖', '본인 다른 계좌(자료 없음)'];

// 사람 이름으로 보이나 — 한글 2~4자(가린 * 포함) 또는 영문 이름. 「간병비·식비·수신료·원가·코리아」처럼 사람 이름이 아닌 낱말은 뺌(11-25 시험: 실사건 후보)
var FIN_TG_NOTPERSON_RE_ = /(비|료|세|금액|요금|관리|병원|의원|약국|마트|상회|상사|센터|수산|축산|유통|교회|성당|협회|회|원가|식비|주사|코리아|지급|취소|취|입금|출금|이자|급여|보수|수당|연금|보험|카드|은행|생활|용돈|월세|보증)$/;
function finTgPerson_(name) { var n = finRvNorm_(name); if (/^[가-힣*]{2,4}$/.test(n)) return !FIN_TG_NOTPERSON_RE_.test(n) || n.indexOf('*') !== -1; return /^[A-Z]{4,}$/.test(n) && n.length <= 14 && !/(PAY|BANK|CARD|COM|KOREA|MART|SHOP|STORE)/.test(n); }

// ---------- ② 증감분석 — 크게 줄어든 구간(최고점 → 최저점) ----------
//  매일 끝 전체 잔액을 따라가며, 최고점에서 thr(큰돈×3) 넘게 떨어졌다가 thr/2 넘게 되올라오면 한 구간으로 끊는다(1년 넘게 떨어지지 않으면 최고점을 새로 잡음)
function finTgDrops_(R, order, T) {
  var byDay = {}, days = [];
  order.forEach(function (ix) { var r = R[ix]; if (r.own && r.krw && r.total != null) { if (byDay[r.d] === undefined) days.push(r.d); byDay[r.d] = r.total; } });
  var thr = T.큰돈 * 3, out = [], pk = null, tr = null;
  days.forEach(function (d) {
    var v = byDay[d];
    if (!pk) { pk = { d: d, v: v }; return; }
    if (!tr) {
      if (v >= pk.v || finRvDays_(pk.d, d) > 365) pk = { d: d, v: v };
      else if (pk.v - v >= thr) tr = { d: d, v: v };
    } else if (v < tr.v) tr = { d: d, v: v };
    else if (v - tr.v >= thr / 2) { out.push({ from: pk, to: tr }); pk = { d: d, v: v }; tr = null; }
  });
  if (tr) out.push({ from: pk, to: tr });
  return out.map(function (s) {
    var L = R.filter(function (r) { return r.own && r.krw && !r.inner && r.d > s.from.d && r.d <= s.to.d; });
    var lanes = {}, who = {}, outSum = 0, inSum = 0, unexp = 0, toRel = 0;
    L.forEach(function (r) {
      if (r.in > 0) { inSum += r.in; return; }
      if (!(r.out > 0)) return;
      outSum += r.out; var g = r.lane || '그 밖'; lanes[g] = (lanes[g] || 0) + r.out;
      if (FIN_TG_UNEXPLAINED_.indexOf(g) !== -1) unexp += r.out;
      if (g === '관련인') toRel += r.out;
      var w = r.party ? r.party.이름 : r.best ? r.best.raw : (r.nature || '상대 모름'); who[w] = (who[w] || 0) + r.out;
    });
    var top = Object.keys(who).sort(function (a, b) { return who[b] - who[a]; }).slice(0, 5).map(function (k) { return k + ' ' + finRvWon_(who[k]); });
    return { 시작: s.from.d, 끝: s.to.d, 날수: finRvDays_(s.from.d, s.to.d), 최고: s.from.v, 최저: s.to.v, 줄어듦: s.from.v - s.to.v, 나감: outSum, 들어옴: inSum, 갈래: lanes, 큰상대: top, 설명필요: unexp, 관련인으로: toRel, rows: L.filter(function (r) { return r.out >= T.큰돈 / 10; }) };
  });
}

// 경상 수지(해마다) — 경상 수입(이자·연금·임대) / 경상 지출(생활비·공과금·카드) / 쓰임이 안 보이는 유출
function finTgRegular_(f) {
  var i = f.들어옴 || {}, o = f.나감 || {};
  var inc = (i['이자·연금'] || 0) + (i['거래처·임대'] || 0), exp = (o['생활비·공과금·카드'] || 0) + (o['생계·가족비'] || 0) + (o['경조·종교'] || 0); // [2026.11.25] 생계비·가족비·경조비·종교활동비도 경상 지출
  var odd = FIN_TG_UNEXPLAINED_.reduce(function (s, k) { return s + (o[k] || 0); }, 0), rel = o['관련인'] || 0;
  return { 경상수입: inc, 경상지출: exp, 설명필요: odd, 관련인으로: rel };
}

// ---------- ③ 분석대상자 — 관련인 표를 네 갈래로 나누고 대상자마다 합계 ----------
function finTgTargets_(R, rels, B, T, lane, fl, flagsOf) {
  var out = [];
  rels.forEach(function (x) {
    var l = lane(x), L = R.filter(function (r) { return r.party === x && r.own && !r.inner; });
    var sumAll = (x._in || 0) + (x._out || 0), person = finTgPerson_(x.이름);
    // ② 주요 거래대상자는 세입자·임대인·매수인·매도인·업체(갈래 또는 짐작)·계약서에서 찾은 이름, 세무사님이 「그 밖 거래처」로 고르신 큰돈 상대.
    //  GAS가 「그 밖 거래처」로 짐작한 것(급여·연금·수당 같은 수입원)은 ④ — 사람으로 보이는데 갈래가 없으면 ③
    var g = FIN_RV_FAMILY_.test(l) ? 0 : (FIN_TG_MAJOR_.test(l) || x.계약 || (x.갈래 === '그 밖 거래처' && sumAll >= T.큰돈)) ? 1 : (FIN_TG_DAILY_.test(l) || l === '피상속인 본인' || (!x.갈래 && l === '그 밖 거래처') || (!l && !person && sumAll < T.큰돈)) ? 3 : 2;
    var yrs = l === '상속인' ? 10 : 5;
    var W = B.D ? L.filter(function (r) { return finRvBefore_(r, B, yrs); }) : L;
    var wOut = W.reduce(function (s, r) { return s + (r.out || 0); }, 0), wIn = W.reduce(function (s, r) { return s + (r.in || 0); }, 0);
    var by = {}; L.forEach(function (r) { var y = r.d.slice(0, 4); by[y] = (by[y] || 0) + (r.out || 0) - (r.in || 0); });
    var yearsTxt = Object.keys(by).sort().map(function (y) { return y + ' ' + (by[y] >= 0 ? '−' : '+') + finRvWon_(Math.abs(by[y])); }).join(' · ');
    var t = { x: x, 구분: g, 갈래: l, yrs: yrs, rows: L, 기간나감: wOut, 기간들어옴: wIn, 기간순액: wOut - wIn, 해마다: yearsTxt, person: person };
    out.push(t);
    // C7 — 관계를 모르는 사람에게 합산 기간(5년) 안 순액이 큰돈 넘게 감 → 갈래(상속인·가족·남)를 밝혀야 §13을 셀 수 있음
    // (같은 사람이 이미 C3 「나갔다 돌아온 돈」으로 짚였으면 그 줄에서 봄 — 겹쳐 올리지 않음)
    var hasC3 = false; if (typeof flagsOf === 'function') hasC3 = flagsOf().some(function (f) { return f.번호 === 'C3' && f.상대 === x.이름; });
    if (g === 2 && person && !hasC3 && wOut - wIn >= T.큰돈) fl('C7', 'tg:' + x.이름, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + '(관계 모름)에게 간 돈 — ' + (B.D ? '5년 안' : '전체') + ' 순액', 날짜: W.length ? W[0].d + ' ~ ' + W[W.length - 1].d : '', 금액: wOut - wIn, 상대: x.이름, 까닭: '상속인이 아닌 사람에게 준 돈도 5년 안이면 합산(상증법 §13① 2호) — 누구인지·준 까닭을 밝혀야 함', 준비: '분석대상자 탭에서 갈래(상속인·가족·남)를 골라 주세요', rows: W.filter(function (r) { return r.out > 0; }) });
  });
  out.sort(function (a, b) { return a.구분 - b.구분 || ((b.x._in || 0) + (b.x._out || 0)) - ((a.x._in || 0) + (a.x._out || 0)); });
  return out;
}

// ---------- 계약서에서 주요 거래대상자(임대차·매매) ----------
var FIN_TG_STOP_NAME_ = /^(주소|성명|서명|날인|인감|전화|연락|주민|등록|번호|대리|대리인|중개|공인|확인|날짜|계약|본인|위임|상호|대표|사업|사업자|소재|소재지|임대|임차|매도|매수|당사자|아래|다음|위의|부동산|표시|특약|금액|보증|월세|잔금|중도|계약금|기간|목적|면적|구조|용도|지번|건물|토지|은행|계좌|입금|해당|각각|모두|그리고)$/;
function finTgContractParse_(text, name) {
  var t = String(text || '').replace(/\r/g, ''), kind = /임대차|전세|월세|임대인|임차인/.test(t + name) ? '임대차' : /매매|분양|양도|양수|매도인|매수인/.test(t + name) ? '매매' : '';
  if (!kind) return null;
  var parties = [], seen = {};
  var add = function (role, nm) {
    nm = String(nm || '').replace(/\s+/g, '').replace(/\(인\)|\(서명\)|\(날인\)|인$/, '');
    if (!/^[가-힣]{2,4}$/.test(nm) || FIN_TG_STOP_NAME_.test(nm)) return;
    var k = role + '|' + nm; if (seen[k]) return; seen[k] = 1; parties.push({ 역할: role.replace('양도인', '매도인').replace('양수인', '매수인'), 이름: nm });
  };
  var re1 = /(임대인|임차인|매도인|매수인|양도인|양수인)[\s\S]{0,120}?성\s*명\s*[:：]?\s*([가-힣]\s*[가-힣]\s*[가-힣]?\s*[가-힣]?)(?=[\s(（,]|$)/g, m;
  while ((m = re1.exec(t)) && parties.length < 12) add(m[1], m[2]);
  var re2 = /(임대인|임차인|매도인|매수인|양도인|양수인)\s*[:：]\s*([가-힣]{2,4})(?=[\s(（,]|$)/g;
  while ((m = re2.exec(t)) && parties.length < 12) add(m[1], m[2]);
  // 역할 글자가 글자인식에서 깨지면(11-25 시험: 실사건 전세 계약서 「임대인」 → 「임주 소」) 서명란 「성명」 차례로 — 표준 계약서는 임대인(매도인) 다음 임차인(매수인)
  var orderGuess = false;
  if (parties.length < 2) {
    var names = [], reN = /성\s*명\s*[:：]?\s*([가-힣]\s*[가-힣]\s*[가-힣]?\s*[가-힣]?)(?=[\s(（,]|$)/g, n2;
    while ((n2 = reN.exec(t)) && names.length < 6) { var nm = n2[1].replace(/\s+/g, ''); if (/^[가-힣]{2,4}$/.test(nm) && !FIN_TG_STOP_NAME_.test(nm) && names.indexOf(nm) === -1) names.push(nm); }
    if (names.length >= 2) {
      var roles = kind === '임대차' ? ['임대인', '임차인'] : ['매도인', '매수인'];
      if (!parties.some(function (q) { return q.이름 === names[0] || q.이름 === names[1]; })) { add(roles[0], names[0]); add(roles[1], names[1]); orderGuess = true; }
    }
  }
  var dates = [], dm, reD = /(\d{4})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})\s*일?/g;
  while ((dm = reD.exec(t)) && dates.length < 8) { var y = Number(dm[1]); if (y < 1980 || y > 2100) continue; var ds = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2); if (dates.indexOf(ds) === -1) dates.push(ds); }
  var amts = [], am, reA = /(?:₩|금)\s*([\d]{1,3}(?:,\d{3}){2,}|\d{7,})|([\d]{1,3}(?:,\d{3}){2,})\s*원/g;
  while ((am = reA.exec(t)) && amts.length < 8) { var v = Number(String(am[1] || am[2]).replace(/,/g, '')); if (v >= 1000000 && amts.indexOf(v) === -1) amts.push(v); }
  return { 종류: kind, 당사자: parties, 날짜: dates, 금액: amts, 차례짐작: orderGuess };
}
// 같은 사람인가 — 글자인식이 한 글자를 틀린 이름(「고객BB」 → 「한 글자 다른 이름」)도 같은 사람 후보로(세 글자 이상·한 글자만 다름)
function finTgNameNear_(a, b) {
  if (finRvNameLike_(a, b)) return true;
  a = finRvNorm_(a); b = finRvNorm_(b); if (a.length < 3 || a.length !== b.length) return false;
  var d = 0; for (var i = 0; i < a.length; i++) if (a.charAt(i) !== b.charAt(i)) d++;
  return d === 1 && a.charAt(0) === b.charAt(0);
}
// 사건 폴더 계약서 글(이미 읽어 둔 글자 기억 — 새 글자인식은 한 번에 둘까지) → U.contracts(파일 번호·수정 시각으로 기억) · U.rel에 짐작 대상자
function finTgContracts_(folder, U, budgetAt) {
  var files = []; try { files = finFolderFiles_(folder); } catch (e) { return false; }
  files = files.filter(function (f) { return /(계약|임대차|전세|월세|매매|분양|양도|양수)/.test(f.name) && !/^_|^~\$/.test(f.name) && !/\.(json|zip)$/i.test(f.name) && !/금융거래|거래내역|통장/.test(f.name); }).slice(0, 40);
  U.contracts = U.contracts || {};
  var changed = false, live = {}, newOcr = 0;
  files.forEach(function (f) {
    live[f.id] = 1;
    var c = U.contracts[f.id];
    if (c && c.mod === f.modified) return;
    if (Date.now() > budgetAt) return;
    var text = '';
    var prev = TC_NO_NEW_OCR_; TC_NO_NEW_OCR_ = newOcr >= 2;
    try { text = tc_docText_({ id: f.id, name: f.name, mimeType: f.mimeType, modified: f.modified }) || ''; } catch (e) { text = ''; } finally { TC_NO_NEW_OCR_ = prev; }
    if (!text && newOcr < 2) newOcr++;
    if (!text) return; // 다음 번에(글자 기억이 생기면) 다시
    var p = finTgContractParse_(text, f.name);
    U.contracts[f.id] = { mod: f.modified, 이름: f.name, 경로: f.path, p: p };
    changed = true;
  });
  Object.keys(U.contracts).forEach(function (id) { if (!live[id]) { delete U.contracts[id]; changed = true; } });
  return changed;
}
// 계약서 당사자 → 분석대상자 짐작(피상속인이 어느 쪽인지로 상대 갈래를 정함). 피상속인이 없는 계약서는 관련인(가족) 계약이면 그 사람의 「관련 거래·계약」에
function finTgContractRels_(U, decedent) {
  var changed = false, have = {}; U.rel.forEach(function (x) { have[finRvNorm_(x.이름)] = x; });
  var map = { 임대인: { 임차인: '세입자' }, 임차인: { 임대인: '임대인' }, 매도인: { 매수인: '매수인' }, 매수인: { 매도인: '매도인' } };
  Object.keys(U.contracts || {}).forEach(function (id) {
    var c = U.contracts[id], p = c.p; if (!p || !p.당사자 || !p.당사자.length) return;
    var me = p.당사자.filter(function (q) { return finTgNameNear_(q.이름, decedent); })[0];
    var tag = p.종류 + (p.차례짐작 ? '(서명란 차례로 짐작)' : '') + (p.날짜.length ? ' ' + p.날짜.slice(0, 4).join('·') : '') + (p.금액.length ? ' · ' + p.금액.slice(0, 3).map(finRvWon_).join('·') + '원' : '') + ' (' + c.이름 + ')';
    var put = function (x, lane, src) {
      if (!x) { x = { 이름: '', 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: src, 상태: '후보 — 갈래를 골라 주세요' }; }
      return x;
    };
    if (me) {
      p.당사자.forEach(function (q) {
        var lane = (map[me.역할] || {})[q.역할]; if (!lane || finTgNameNear_(q.이름, decedent)) return;
        var x = have[finRvNorm_(q.이름)];
        if (!x) { x = put(null, lane, '계약서 「' + c.이름 + '」'); x.이름 = q.이름; U.rel.push(x); have[finRvNorm_(q.이름)] = x; changed = true; }
        if (!x.갈래 && x.짐작 !== lane && !FIN_RV_FAMILY_.test(x.짐작 || '')) { x.짐작 = lane; changed = true; }
        var k = { 날짜: p.날짜, 금액: p.금액, 파일: c.이름 };
        if (JSON.stringify(x.계약 || null) !== JSON.stringify(k)) { x.계약 = k; changed = true; }
        if (x.계약글 !== tag) { x.계약글 = tag; changed = true; } // GAS 글은 따로 — 「관련 거래·계약」에 세무사님이 고쳐 적으신 값을 덮지 않음
      });
    } else {
      // 피상속인이 당사자가 아닌 계약 — 가족·관련인이 당사자면 그 사람 재산 취득·처분(C4 계약일 전후 인출)
      p.당사자.forEach(function (q) {
        var x = have[finRvNorm_(q.이름)]; if (!x || !FIN_RV_FAMILY_.test(x.갈래 || x.짐작 || '')) return;
        if (x.계약글 !== tag) { x.계약글 = tag; changed = true; }
      });
    }
  });
  return changed;
}
// 계약서 금액·날짜로 상대 맞추기 — 상대 글자로 못 맞춘 줄 중 계약 금액과 같고 계약일 ±60일 안이면 그 대상자 후보(sure 1)
function finTgContractMatch_(R, rels) {
  var n = 0;
  rels.forEach(function (x) {
    var k = x.계약; if (!k || !(k.금액 || []).length || !(k.날짜 || []).length) return;
    R.forEach(function (r) {
      if (r.party || !r.own || r.inner || r.self || !r.amt) return;
      if (k.금액.indexOf(r.amt) === -1) return;
      if (!k.날짜.some(function (d) { return Math.abs(finRvDays_(d, r.d)) <= 60; })) return;
      r.m = { x: x, sure: 1, how: '계약서 금액·날짜(' + k.파일 + ')' }; r.party = x; n++;
    });
  });
  return n;
}

// ---------- 탭 쓰기 ----------
function finTgWrite_(ss, A, U) {
  var B = A.B, lane = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; };
  // 증감분석 — 구간(상속개시일 기준) · 크게 줄어든 구간 · 해마다 · 분기마다 · 달마다
  var C = A.change, rows = [];
  var fr = function (f) { var g = finTgRegular_(f), ins = 0, outs = 0; Object.keys(f.들어옴 || {}).forEach(function (k) { ins += f.들어옴[k]; }); Object.keys(f.나감 || {}).forEach(function (k) { outs += f.나감[k]; }); var real = (f.끝 || 0) - (f.시작 || 0) - (f.자료시작 || 0); return [f.k, f.시작, f.끝, real, ins, outs, g.경상수입, g.경상지출, g.설명필요, g.관련인으로, f.안 || '', f.자료시작 || '', f.끊김 || '']; };
  var hdr = ['구간·해·분기·달', '시작 전체 잔액', '끝 전체 잔액', '실제 증감(자료 시작 뺌)', '바깥에서 들어옴', '바깥으로 나감', '경상 수입(이자·연금·임대)', '경상 지출(생활비·공과금·카드)', '쓰임 안 보이는 유출(현금·그 밖·본인 다른 계좌)', '관련인으로 간 돈', '안에서 옮김', '자료 시작 더함', '잔액 끊김'];
  var blank = hdr.map(function () { return ''; }), title = function (t) { var r = blank.slice(); r[0] = t; return r; };
  if (C.segs.length) { rows.push(title('■ 상속개시일(' + B.D + ') 기준 구간')); C.segs.forEach(function (f) { rows.push(fr(f)); }); rows.push(blank); }
  else if (!B.상속아님) rows.push(title('■ 상속개시일이 없어 구간표를 못 만듦 — 「사건 기준」 탭에 적어 주세요(아래 해마다는 그대로)'));
  rows.push(title('■ 크게 줄어든 구간 — 최고점에서 ' + finRvWon_(B.T.큰돈 * 3) + '원 넘게 줄었다가 되오른 곳(' + C.drops.length + '곳)'));
  if (!C.drops.length) rows.push(title('  없음'));
  C.drops.forEach(function (d) {
    var r = blank.slice(); r[0] = d.시작 + ' ~ ' + d.끝 + ' (' + d.날수 + '일)'; r[1] = d.최고; r[2] = d.최저; r[3] = -d.줄어듦; r[4] = d.들어옴; r[5] = d.나감; r[7] = d.갈래['생활비·공과금·카드'] || ''; r[8] = d.설명필요; r[9] = d.관련인으로;
    rows.push(r);
    var r2 = blank.slice(); r2[0] = '   간 곳: ' + Object.keys(d.갈래).sort(function (a, b) { return d.갈래[b] - d.갈래[a]; }).map(function (k) { return k + ' ' + finRvWon_(d.갈래[k]); }).join(' · ') + ' / 큰 상대: ' + d.큰상대.join(' · '); rows.push(r2);
  });
  rows.push(blank); rows.push(title('■ 해마다')); A.years.forEach(function (f) { rows.push(fr(f)); });
  rows.push(blank); rows.push(title('■ 분기마다')); C.quarters.forEach(function (f) { rows.push(fr(f)); });
  rows.push(blank); rows.push(title('■ 달마다')); A.months.forEach(function (f) { rows.push(fr(f)); });
  finRvTab_(ss, '증감분석', hdr, rows, { text: [0], money: hdr.map(function (h, i) { return i; }).slice(1), note: '분석의 첫 단계 — 계좌를 지운 피상속인 예금 전체가 언제 얼마나 늘고 줄었는지. 「실제 증감」은 계좌 자료가 시작되며 더해진 잔액을 뺀 것. 「쓰임 안 보이는 유출」이 큰 구간부터 분석대상자·짚을 곳으로 따라가 봅니다(크게 줄어든 구간은 짚을 곳 D3).' });

  // 분석대상자 — 관련인 표를 네 갈래로(세무사님 ✎ 칸은 옛 「관련인」 탭과 같음)
  var TG = A.targets, F = A.flags;
  var fcount = {}; F.forEach(function (f) { if (f.상대) fcount[f.상대] = (fcount[f.상대] || 0) + 1; });
  U.relShown = TG.map(function (t) { return t.x.이름; }); // 시트에 보인 이름 — 거둘 때 「지우신 줄」과 「새로 생긴 줄」을 가름
  // [2026.11.26] 칸 하나 — 「갈래 ✎」·「관계 ✎」 한 칸씩(세무사님 > 넥스 > GAS 답). 옛 「갈래 짐작(GAS)」·「관계 짐작(GAS)」 칸은 걷음(세무사님 11-26)
  var th = ['구분', '이름·상호', '갈래 ✎', '관계 ✎', '통장에 찍히는 글자', '계좌번호', '관련 거래·계약', '근거', '상태', '§13 합산 기간', '기간 안 나감', '기간 안 들어옴', '기간 안 순액(나감−들어옴)', '전체 나감', '전체 들어옴', '오간 줄', '처음', '마지막', '짚을 곳', '해마다 순액(−나감 +들어옴)'];
  var needT = [], gWho = [], rWho = [], gShown = [], pos = A._pos || {};
  var tRows = TG.map(function (t, i) {
    var x = t.x, show = t.구분 < 3;
    var gv = finCellShow_(x.갈래, x._넥스갈래 ? x.짐작 : '', x._넥스갈래 ? '' : x.짐작), rv = finCellShow_(x.관계, x._넥스관계 ? x.관계짐작 : '', x._넥스관계 ? '' : x.관계짐작);
    gWho.push(gv.who); rWho.push(rv.who); gShown.push(gv.t);
    if (x._ask) { needT.push([i, 2]); if (x._ask === 'who') pos['ask:who:' + finRvNorm_(x.이름)] = ['분석대상자', i + 2, 3]; else if (x._ask === 'heir' && !A._posHeir) A._posHeir = ['분석대상자', i + 2, 3]; }
    var why = [x._넥스갈래 && !x.갈래 ? '넥스: ' + x._넥스갈래 : '', x._넥스관계 && !x.관계 && x._넥스관계 !== x._넥스갈래 ? '넥스(관계): ' + x._넥스관계 : '', x.짐작배움 && !x._넥스갈래 && !x.갈래 ? '다른 사건에서 배운 갈래' : '', x.출처 || ''].filter(String).join(' · ');
    return [FIN_TG_GROUPS_[t.구분], x.이름, gv.t, rv.t, (x.별칭 || []).join(' · '), (x.계좌 || []).join(' · '), x.거래계약 || x.계약글 || '', why, t.구분 === 3 && !x.갈래 ? '일상 거래처 — 묻지 않음' : (x.답안상태 || ''),
      show ? (B.D ? t.yrs + '년' : '(개시일 없음 — 전체)') : '', show ? t.기간나감 || '' : '', show ? t.기간들어옴 || '' : '', show ? t.기간순액 || '' : '', x._out || '', x._in || '', x._n || '', x._first || '', x._last || '', fcount[x.이름] || '', show ? t.해마다 : ''];
  });
  if (A._needLog) A._needLog['분석대상자'] = needT.length;
  finRvTab_(ss, '분석대상자', th, tRows, { text: [5, 16, 17], money: [10, 11, 12, 13, 14], lists: [{ col: 2, list: finCellList_(FIN_RV_LANES_, gShown) }], need: needT, who: [{ col: 2, whos: gWho }, { col: 3, whos: rWho }], note: '분석은 여기서 시작합니다(증감분석 다음). ① 상속인·특수관계자(가족관계증명서·의뢰 메모·지난 보고서·가족 지도·세무사님) ② 주요 거래대상자(세입자·임대인·매수인·매도인·업체 — 사건 폴더 계약서에서 찾은 이름 포함) ③ 살펴볼 사람·거래처(큰돈 오간 상대) ④ 일상 거래처(분석 제외). 정하실 곳은 바탕이 노란 「갈래 ✎」뿐입니다(「여쭐 것」에 오른 사람 — 상속인 확정·누구인지 모르는 큰돈 상대). 「갈래 ✎」·「관계 ✎」는 칸 하나에 셋이 적습니다 — 파랑 「GAS · …」 = GAS 답, 보라 「넥스 · …」 = 넥스 답, 검정 = 세무사님(확정). 상속인·특수관계는 세무사님 확정으로만 정해지고 파랑·보라는 잠정입니다. 머리가 파란 칸(이름·통장 글자·계좌·계약)도 틀리면 그 자리에 고쳐 적으시면 그대로 읽습니다(셈은 갈래만 씀: 「상속인」이면 §13 10년, 그 밖 5년)(성씨가 같은 것은 근거 아님). 줄을 지우시면 보관에서도 빠집니다.' });

  // 대상자별 거래 — ①·②·③(큰 순 40명까지) 대상자마다 해마다 합과 거래 줄
  var trows = [], tw = ['대상자', '구분·해·날짜', '계좌', '나감', '들어옴', '순액(나감−들어옴)', '성격', '기간', '짚임', '열쇠'];
  var tblank = tw.map(function () { return ''; });
  TG.filter(function (t) { return t.구분 < 3 && t.rows.length; }).slice(0, 40).forEach(function (t) {
    var x = t.x, L = t.rows.slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var o = L.reduce(function (s, r) { return s + (r.out || 0); }, 0), i = L.reduce(function (s, r) { return s + (r.in || 0); }, 0);
    trows.push(['■ ' + x.이름 + (lane(x) ? ' (' + lane(x) + (x.갈래 ? '' : ' — 짐작') + ')' : ''), FIN_TG_GROUPS_[t.구분] + (B.D ? ' · §13 ' + t.yrs + '년 안 순액 ' + finRvWon_(t.기간순액) + '원' : ''), '', o, i, o - i, '', '', '', '']);
    var by = {}; L.forEach(function (r) { var y = r.d.slice(0, 4), b = by[y] || (by[y] = { o: 0, i: 0, n: 0 }); b.o += r.out || 0; b.i += r.in || 0; b.n++; });
    Object.keys(by).sort().forEach(function (y) { trows.push(['', '  ' + y + '년 (' + by[y].n + '줄)', '', by[y].o, by[y].i, by[y].o - by[y].i, '', '', '', '']); });
    var show = L.length > 40 ? L.filter(function (r) { return r.amt >= B.T.목록기준; }).slice(0, 40) : L;
    show.forEach(function (r) { var u = (U.rows || {})[r.k] || {}; trows.push(['', '    ' + r.d + (r.t ? ' ' + r.t.slice(0, 5) : ''), r.acct, r.out || '', r.in || '', '', u.성격 || r.nature || '', r.period || '', (r.flags || []).join(' '), r.k]); });
    if (show.length < L.length) trows.push(['', '    그 밖 ' + (L.length - show.length) + '줄(' + finRvWon_(B.T.목록기준) + '원 아래)', '', '', '', '', '', '', '', '']);
    trows.push(tblank);
  });
  if (!trows.length) trows.push(['분석대상자(①~③)와 오간 거래가 아직 없음 — 분석대상자 탭에서 갈래를 고르시거나 거래 탭 「상대 ✎」에 적어 주세요', '', '', '', '', '', '', '', '', '']);
  finRvTab_(ss, '대상자별 거래', tw, trows, { text: [1, 7, 9], money: [3, 4, 5], note: '분석대상자(①~③)마다 오간 거래 — 해마다 합계와 줄. 줄을 고치실 때는 거래 탭 ✎ 칸에서(이 탭은 GAS가 다시 씀).' });
}

// ============================================================
// [2026.11.25] 사건 서류 읽기 — 상속개시일·가족(상속인 짐작)·의뢰 메모의 사람·빌려준 돈 (GAS, 0원)
//  세무사님 11-25 "상속인정보조차 파악하지 않았다" / "상속개시일도 스스로 파악하지 못하나?" → "권장대로 하자"
//  (계획서: 총괄관리자\_기록\금융거래_답안먼저_계획서_20261125.html A절)
//  · 읽는 곳: 사건 폴더 서류의 글(tc_docText_ — job 서버가 이미 읽어 둔 글자 기억을 먼저 씀, 새 글자인식은 한 번에 둘까지)과
//    사건 폴더 맨 위 의뢰 메모(.txt·.md). 바깥 AI로 보내는 것 없음.
//  · 정하는 것은 모두 「짐작」 — 근거 파일 이름을 함께 남기고, 세무사님 칸(✎)이 있으면 그 값이 먼저다.
//  · 차례(앞이 먼저): 사망진단서·시체검안서 → 기본증명서 → 주민등록초본 「사망신고말소」 → 상속재산분할협의서 → 넥스 보고서 → 의뢰 메모(추정)
// ============================================================
var FIN_DOC_VER_ = '2026-11-26a';   // 11-26 조사 사건 서류(신고서·조사청 안내·이미 낸 소명·지정 거래 표) 갈래 — FinFiled.js
// 읽지 않을 서류(값을 찾을 일이 없는 것 — 읽는 시간을 아낌). 이름만으로 거르고, 남는 서류는 글로 무엇인지 알아본다
//  (세무사님 11-25 "금융정보를 분석하려면 해당사건의 모든 정보를 최대한 파악해야" — 등기부(부동산 취득·처분)·재산조회회보서(피상속인 금융 계좌 목록)·보험금 지급증명서도 읽음)
var FIN_DOC_SKIP_RE_ = /(거래내역|금융거래|통장|입출금|등기필|건축물대장|토지이용|매매실례가|실거래|공시지가|감정평가|영수증|취득세|법무사|장례|안치|명세|이택스|확정일자|평가기준|고액출금|세액|계산기|비밀번호|병원비|매매계약|전세계약|임대차|월세|유형자산)/;
var FIN_DOC_RANK_ = { '사망진단서·시체검안서': 1, '기본증명서': 2, '주민등록초본': 3, '상속재산분할협의서': 4, '넥스 보고서': 5, '의뢰 메모': 6 };
var FIN_DOC_KIN_RE_ = /(아들|딸|자녀|배우자|남편|아내|사위|며느리|손자|손녀|동생|형|누나|언니|오빠|조카|형제|자매|부친|모친|어머니|아버지|엄마|아빠)/;
var FIN_DOC_STOP_ = /^(피상속인|상속인|의뢰인|세입자|임차인|임대인|대여인|차용인|본인|성명|구분|사항|출생|주민|등록|가족|부모|자녀|배우자|누구|확인|현재|제출|자료|추정|사망|이름|관계|상속|사건|계약|부탁)$/;

function finDocYmd_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
// 이름이 글 안에 있는가(글자 사이 띄어 읽힌 것 「이 진 우」도)
function finDocHasName_(t, name) {
  var n = String(name || '').replace(/\s/g, ''); if (n.length < 2) return false;
  return new RegExp(n.split('').join('\\s?')).test(t);
}
// [2026-12-24] 이름이 될 수 없는 낱말(NameWords.js — 「재발급」 등)도 이름으로 받지 않는다
function finDocName_(s) { s = String(s || '').trim(); return /^[가-힣]{2,4}$/.test(s) && !FIN_DOC_STOP_.test(s) && !nameWordIs_(s, false) ? s : ''; }

// 서류 한 장의 글 → 알아본 것
function finDocParse_(text, fname) {
  var t = String(text || '').replace(/\s+/g, ' '), out = { 종류: [], 사망: [], 가족: null, 대여: [] };
  // [2026.11.26] 조사 사건 서류 갈래(FinFiled.js) — 조사청 안내·이미 낸 소명·상담자료는 증명서·회보서로 읽지 않는다
  //  (11-26 실제 조사 사건: 1차 소명자료를 재산조회회보서로 읽어 상속인·거래상대방 계좌 8개를 피상속인 계좌로 적었음). 신고서 묶음은 증명서가 함께 묶였을 수 있어 그대로 읽되 회보서로는 안 봄
  var fk = finFdKind_(t);
  if (fk) { out.종류.push(fk); out.조사 = { kind: fk }; if (fk !== '상속세 신고서') return out; }
  var DT =/(19\d{2}|20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?)?/;
  // ① 사망진단서·시체검안서 — 「사망일시」 뒤 가까운 날짜(칸 번호·장소 글이 사이에 낄 수 있음)
  if (/사\s*망\s*진\s*단\s*서|시\s*체\s*검\s*안\s*서/.test(t)) {
    out.종류.push('사망진단서·시체검안서');
    var re = /사\s*망\s*일\s*시/g, m;
    while ((m = re.exec(t))) {
      var seg = t.slice(m.index, m.index + 240).split(/사망의\s*원인|발\s*병|진단\s*연월일|발급|작성\s*일/)[0], d = DT.exec(seg);
      if (d && Number(d[1]) >= 1990) { out.사망.push({ D: finDocYmd_(d[1], d[2], d[3]), T: d[4] ? ('0' + d[4]).slice(-2) + ':' + ('0' + (d[5] || '0')).slice(-2) : '', how: '사망진단서·시체검안서' }); break; }
    }
  }
  // ② 기본증명서 — 「사망일시·사망연월일」 (가족관계증명서의 「사망 1943년 …」은 태어난 날이라 보지 않음)
  if (/기\s*본\s*증\s*명\s*서/.test(t) && !/가족관계증명서/.test(t)) {
    out.종류.push('기본증명서');
    var b = /사망\s*(?:일시|연월일)\s*:?\s*(19\d{2}|20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t);
    if (b) out.사망.push({ D: finDocYmd_(b[1], b[2], b[3]), T: '', how: '기본증명서' });
  }
  // ③ 주민등록초본 — 「2026-07-05 2026-07-08 ○○○의 본인 사망신고말소」(앞 날짜 = 발생일)
  if (/초\s*본/.test(t) && /사망신고말소/.test(t)) {
    out.종류.push('주민등록초본');
    var c = /(\d{4})-(\d{2})-(\d{2})(?:\s+\d{4}-\d{2}-\d{2})?\s*(?:([가-힣]{2,4})의\s*)?본인\s*사망신고말소/.exec(t);
    if (c) out.사망.push({ D: finDocYmd_(c[1], c[2], c[3]), T: '', how: '주민등록초본', who: finDocName_(c[4]) });
  }
  // ④ 상속재산분할협의서 — 「2026년 4월 17일 ○○○의 사망으로 인하여 개시된 상속」
  var s4 = /(19\d{2}|20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*([가-힣]{2,4})\s*의\s*사망으로/.exec(t);
  if (s4) { out.종류.push('상속재산분할협의서'); out.사망.push({ D: finDocYmd_(s4[1], s4[2], s4[3]), T: '', how: '상속재산분할협의서', who: finDocName_(s4[4]) }); }
  // 가족관계증명서 — 본인 + 가족사항(부·모·배우자·자녀, 사망 표시)
  if (/가\s*족\s*관\s*계\s*증\s*명\s*서/.test(t)) {
    var at = t.search(/가족\s*사항/), me = null, mr = /본인\s+([가-힣]{2,4})/g, mm, head = at >= 0 ? t.slice(Math.max(0, at - 300), at) : '';
    while ((mm = mr.exec(head))) if (finDocName_(mm[1])) me = mm; // 가족사항 바로 앞의 「본인 ○○○」(한 파일에 초본·여러 증명서가 묶여 있을 수 있음)
    if (me && at >= 0) {
      out.종류.push('가족관계증명서');
      var tail = t.slice(at, at + 900).split(/위 가족관계증명서|구분 상세내용/)[0], ppl = [], seen = {};
      var pr = /(배우자|자녀|부|모)\s+([가-힣]{2,4})\s*(?:\([^)]{0,10}\)?|[^\s가-힣]{0,3}\))?\s*(사망)?/g, q;
      while ((q = pr.exec(tail))) {
        var nm = finDocName_(q[2]); if (!nm || seen[nm]) continue; seen[nm] = 1;
        ppl.push({ 관계: q[1], 이름: nm, 사망: !!q[3] });
      }
      if (ppl.length) out.가족 = { 본인: me[1], 사람: ppl };
    }
  }
  // 등기부 갑구 — 소유권이 옮겨 간 날(원인일)·원인·거래가액·권리자(누가 사고 누가 팔았는지는 finDocsApply_가 피상속인 이름으로 가름)
  if (/갑\s*구/.test(t) && /소유권/.test(t)) {
    var g0 = t.search(/갑\s*구/), g1 = t.search(/을\s*구/), gtxt = t.slice(g0, g1 > g0 ? g1 : g0 + 6000);
    var regHead = (/\[(?:집합건물|토지|건물)\]\s*([^【\[]{4,60})/.exec(t) || [])[1] || '', reg = [];
    gtxt.split(/(?=\s\d{1,2}(?:-\d)?\s+(?:소유권이전|소유권보존|\d+번[가-힣]+지분전부))/).forEach(function (seg) {
      var ds = []; seg.replace(/(19\d{2}|20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, function (_, y, mo, d) { ds.push(finDocYmd_(y, mo, d)); return _; });
      if (!ds.length || !/소유권|지분/.test(seg)) return;
      var why = /협의분할에\s*의한\s*상속|상속/.test(seg) ? '상속' : /증여/.test(seg) ? '증여' : /매매/.test(seg) ? '매매' : /보존/.test(seg) ? '보존' : '';
      var amt = /거래가액\s*금\s*([\d,]+)\s*원/.exec(seg), who = [], wr = /(?:소유자|공유자|지분\s*\d*분의\s*\d*)\s+([가-힣]{2,4})/g, wm;
      while ((wm = wr.exec(seg))) { var wn = finDocName_(wm[1]); if (wn && who.indexOf(wn) === -1) who.push(wn); }
      reg.push({ 접수: ds[0], 원인일: ds[1] && ds[1] <= ds[0] ? ds[1] : ds[0], 원인: why, 금액: amt ? Number(amt[1].replace(/,/g, '')) : null, 권리자: who, 글: seg.slice(0, 400) });
    });
    if (reg.length) { out.종류.push('등기부'); out.등기 = { 부동산: regHead.trim().slice(0, 50), 차례: reg }; }
  }
  // 재산조회회보서(금융) — 피상속인 이름으로 된 금융 계좌 목록(기관·계좌번호). 거래내역을 받지 못한 계좌를 찾는 데 씀
  if (!fk && /재산\s*조회|조회\s*회보/.test(t) && /(은행|금융|증권|생명|화재|보험|농협|신협|새마을|우체국|저축)/.test(t)) {
    var acc = [], ar = /((?:[가-힣]{1,6}(?:은행|증권|생명|화재|보험|금고|농협|신협|우체국|저축은행|투자증권)))[^\d]{0,30}?(\d{2,6}(?:-\d{1,7}){1,4}|\d{10,16})/g, am;
    while ((am = ar.exec(t)) && acc.length < 300) acc.push({ 기관: am[1], 계좌: am[2] });
    if (acc.length) { out.종류.push('재산조회회보서'); out.계좌 = acc; }
  }
  // 보험금 지급증명서 — 사망보험금 등 지급액(들어온 돈의 출처)
  if (/보험금\s*지급\s*(증명|내역|확인)/.test(t)) {
    var ins = [], ir = /(사망|일반사망|재해사망|보험금)[^\d]{0,20}([\d,]{6,})/g, im;
    while ((im = ir.exec(t)) && ins.length < 20) { var v = Number(im[2].replace(/,/g, '')); if (v >= 100000 && v < 1e11 && ins.indexOf(v) === -1) ins.push(v); } // 1천억 넘는 것은 날짜·번호 숫자
    if (ins.length) { out.종류.push('보험금 지급증명서'); out.보험금 = ins; }
  }
  // [2026.11.25] 주민등록표 등본 — 같은 세대 사람(생계비·가족비를 가르는 근거, 세무사님 「권장대로」 ㉠)
  if (/주\s*민\s*등\s*록\s*표/.test(t) && /등\s*본/.test(t) && !/초\s*본/.test(t)) {
    var hh = [], hr = /(세대주|본인|배우자|처|남편|자녀|자|손자|손녀|손|며느리|자부|사위|모|부|동거인)\s+([가-힣]{2,4})/g, hm;
    while ((hm = hr.exec(t)) && hh.length < 20) { var hn = finDocName_(hm[2]); if (hn && hh.indexOf(hn) === -1) hh.push(hn); }
    if (hh.length) { out.종류.push('주민등록표 등본'); out.세대 = hh; }
  }
  // 금전소비대차계약서·차용증 — 대여인·차용인·금액
  if (/(금전\s*소비\s*대차|차\s*용\s*증)/.test(t)) {
    var L = /대\s*여\s*인\s*:?\s*([가-힣]{2,4})[\s\S]{0,80}?차\s*용\s*인\s*:?\s*([가-힣]{2,4})/.exec(t);
    if (L) {
      out.종류.push('금전소비대차·차용증');
      var amt = /금\s*([\d,]{5,})\s*원/.exec(t);
      out.대여.push({ 대여인: L[1], 차용인: L[2], 금액: amt ? Number(amt[1].replace(/,/g, '')) : null });
    }
  }
  return out;
}

// 의뢰 메모 글 → 사람(관계)·「상속인은 ○○ 1인」·차입
function finDocMemoParse_(text) {
  var out = { 사람: [], 상속인말: null, 차입: [], 동거: [] }, seen = {};
  var add = function (n, rel, line) { n = finDocName_(String(n || '').replace(/씨$/, '')); if (!n) return; if (seen[n]) { if (!seen[n].관계 && rel) seen[n].관계 = rel; return; } seen[n] = { 이름: n, 관계: rel, 글: String(line || '').trim().slice(0, 80) }; out.사람.push(seen[n]); };
  String(text || '').split(/\r?\n/).forEach(function (line) {
    var m;
    if ((m = /([가-힣]{2,4})의\s*배우자는\s*([가-힣]{2,4})/.exec(line))) add(m[2], m[1] + '의 배우자', line);
    if ((m = /([가-힣]{2,4})(?:씨)?(?:은|는|이|가|와|과)\s*[^.\n]{0,20}(같이\s*살|함께\s*살|같이\s*거주|함께\s*거주|동거|모시고)/.exec(line))) { var hn0 = finDocName_(m[1]); if (hn0 && out.동거.indexOf(hn0) === -1) out.동거.push(hn0); }
    if ((m = /상속인은\s*([가-힣]{2,4})\s*1\s*인/.exec(line))) out.상속인말 = { 이름: m[1], 글: line.trim().slice(0, 80) };
    if ((m = /((?:[가-힣]{2,4}\s*,\s*)+[가-힣]{2,4}|[가-힣]{2,4})\s*(?:씨)?(?:은|는|이|가)\s*세입자/.exec(line))) m[1].split(/\s*,\s*/).forEach(function (n) { add(n, '세입자', line); });
    if ((m = /([가-힣]{2,4})(?:씨)?(?:은|는)\s*([\d,]+)\s*(백만원|만원|원)을?\s*차입/.exec(line))) {
      var v = Number(m[2].replace(/,/g, '')) * (m[3] === '백만원' ? 1000000 : m[3] === '만원' ? 10000 : 1);
      out.차입.push({ 차용인: m[1], 금액: v, 글: line.trim().slice(0, 80) });
    }
    // 「○○(씨)는/은 … 아들·딸·동생 …」(한 줄 안)
    //  주어는 줄(목록 표시 뒤) 맨 앞의 이름만 — 안내 글 속 「…이 속하는 달 … 배우자」 같은 것을 사람으로 읽지 않게
    var sub = /^[\s\-*·•0-9.)]*([가-힣]{2,3}?)(?:씨)?(?:은|는)\s/.exec(line), kin = FIN_DOC_KIN_RE_.exec(line);
    if (sub && kin && !/배우자는/.test(line)) {
      var rel = (/[:：]\s*(.+)$/.exec(line) || [])[1] || line.slice(sub.index + sub[0].length);
      var k2 = /((?:엄마|아빠|어머니|아버지|피상속인)?\s*(?:\([가-힣]{2,4}\))?\s*(?:의\s*)?(?:아들|딸|자녀|배우자|남편|아내|사위|며느리|손자|손녀|동생|형|누나|언니|오빠|조카|형제|자매))/.exec(rel);
      if (k2) add(sub[1], k2[1].replace(/\s+/g, ' ').trim(), line);
    }
  });
  return out;
}

// 사건 폴더 서류 훑기(바뀐 파일만 다시) → U.docs
function finDocsScan_(folder, U, budgetAt) {
  var files = []; try { files = finFolderFiles_(folder); } catch (e) { return false; }
  var memo = files.filter(function (f) { return /\.(txt|md)$/i.test(f.name) && !/^_/.test(f.name) && f.size < 200000; }); // 하위 폴더 메모까지(예: 양도/0 ○○ 양도 사건.txt)
  // [2026.11.26] 신고서·소명·통지 등 조사 사건 서류는 이름에 「명세」·「세액」이 있어도 읽음(FIN_FD_KEEP_RE_)
  var docs = files.filter(function (f) { return /\.(pdf|jpe?g|png|hwp)$/i.test(f.name) && !/^_|^~\$/.test(f.name) && (!FIN_DOC_SKIP_RE_.test(f.name) || FIN_FD_KEEP_RE_.test(f.name)); }).slice(0, 60);
  // 조사관 지정 거래 표(엑셀) — 이름으로 고르고 머리줄(사용처·근거)로 다시 가름
  var sheetsX = files.filter(function (f) { return /\.(xlsx|xlsm|xls)$/i.test(f.name) && !/^~\$/.test(f.name) && FIN_FD_DESIG_NAME_RE_.test(f.name); }).slice(0, 10);
  U.docs = U.docs || {}; if (U.docs._v !== FIN_DOC_VER_) U.docs = { _v: FIN_DOC_VER_ };
  var changed = false, live = { _v: 1 }, newOcr = 0;
  memo.forEach(function (f) {
    live[f.id] = 1; var o = U.docs[f.id]; if (o && o.mod === f.modified) return;
    var t = ''; try { t = DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8'); } catch (e) { return; }
    U.docs[f.id] = { mod: f.modified, 이름: f.name, 메모: finDocMemoParse_(t), D: finRvGuessDText_(t) }; changed = true;
  });
  docs.forEach(function (f) {
    live[f.id] = 1; var o = U.docs[f.id]; if (o && o.mod === f.modified) return;
    if (Date.now() > budgetAt) return;
    var text = '', prev = TC_NO_NEW_OCR_; TC_NO_NEW_OCR_ = newOcr >= 2;
    try { text = tc_docText_({ id: f.id, name: f.name, mimeType: f.mimeType, modified: f.modified }) || ''; } catch (e) { text = ''; } finally { TC_NO_NEW_OCR_ = prev; }
    if (!text) { if (newOcr < 2) newOcr++; return; } // 글자 기억이 생기면 다음 번에
    var p = finDocParse_(text, f.name); finFdDocExtra_(p, text, f);
    U.docs[f.id] = { mod: f.modified, 이름: f.name, 경로: f.path, p: p }; changed = true;
  });
  sheetsX.forEach(function (f) {
    live[f.id] = 1; var o = U.docs[f.id]; if (o && o.mod === f.modified) return;
    if (Date.now() > budgetAt) return;
    var d = { 줄: [] }; try { d = finFdParseDesig_(bankReadFile_(f.id).sheets); } catch (e) { return; }
    U.docs[f.id] = { mod: f.modified, 이름: f.name, 경로: f.path, p: d.줄.length ? { 종류: ['조사청 지정 거래 표'], 사망: [], 가족: null, 대여: [], 조사: { kind: '조사청 지정 거래 표', 지정: d } } : { 종류: [], 사망: [], 가족: null, 대여: [] } }; changed = true;
  });
  // 그 전에 작성된 보고서 모두(세무사님 11-25 "그 전에 작성된 보고서까지 모두 읽어야 한다") — 보고서 폴더와 그 안 _이전판·_보관,
  //  사건 폴더의 _이전판(.md·.txt). 금융거래 검토서는 GAS가 쓴 것이라 뺌. 지난 판은 지금 판보다 뒤 차례
  try {
    var rd = function (fo, label, old, depth) {
      var it = fo.getFiles();
      while (it.hasNext()) {
        var f = it.next(), n = f.getName(); if (!/\.(md|txt)$/i.test(n) || /금융거래/.test(n) || /^~\$/.test(n)) continue;
        var id = 'rp_' + f.getId(), mod = f.getLastUpdated().getTime(); live[id] = 1; if (U.docs[id] && U.docs[id].mod === mod) continue;
        var tx = ''; try { tx = f.getBlob().getDataAsString('UTF-8'); } catch (e) { continue; }
        U.docs[id] = { mod: mod, 이름: label + n, 보고서: true, 지난판: old, 메모: finDocMemoParse_(tx), D: finRvGuessDText_(tx), Dt: (/상속\s*개시일[^\n]{0,30}?(\d{1,2})\s*시\s*(\d{1,2})\s*분/.exec(tx) || []).slice(1).join(':') };
        changed = true;
      }
      if (depth < 1) { var di = fo.getFolders(); while (di.hasNext()) { var d = di.next(); if (/^_(이전판|보관)$/.test(d.getName())) rd(d, label + d.getName() + '/', true, depth + 1); } }
    };
    var rp = folder.getFoldersByName('보고서'); if (rp.hasNext()) rd(rp.next(), '보고서/', false, 0);
    var op = folder.getFoldersByName('_이전판'); if (op.hasNext()) rd(op.next(), '_이전판/', true, 1);
  } catch (e) {}
  Object.keys(U.docs).forEach(function (id) { if (!live[id]) { delete U.docs[id]; changed = true; } });
  return changed;
}

// 훑은 것 → 상속개시일 짐작(U.guess)·가족·메모 사람(U.rel 짐작)·빌려준 돈(U.loans). 세무사님 칸은 건드리지 않음
function finDocsApply_(U, decedent) {
  var D = U.docs || {}, cands = [], fam = null, famFrom = '', memoP = [], heirSay = null, loans = [], prop = [], listed = [], insur = [], house = [];
  var near = function (a) { return !a || finTgNameNear_(a, decedent); };
  Object.keys(D).forEach(function (id) {
    if (id === '_v') return; var o = D[id];
    if (o.p) {
      (o.p.사망 || []).forEach(function (s) { if (near(s.who)) cands.push({ D: s.D, T: s.T || '', how: s.how, from: s.how + ' 「' + o.이름 + '」', r: FIN_DOC_RANK_[s.how] || 9 }); });
      if (o.p.가족 && finTgNameNear_(o.p.가족.본인, decedent) && (!fam || o.p.가족.사람.length > fam.length)) { fam = o.p.가족.사람; famFrom = '가족관계증명서 「' + o.이름 + '」'; }
      (o.p.대여 || []).forEach(function (l) { loans.push({ 대여인: l.대여인, 차용인: l.차용인, 금액: l.금액, 근거: '금전소비대차·차용증 「' + o.이름 + '」' }); });
      // 등기부 — 피상속인 이름이 든 차례 = 산 것, 그 바로 뒤 피상속인 이름이 없는 매매 = 판 것(금액은 거래가액)
      if (o.p.등기) {
        var had = false;
        var prevWho = [];
        o.p.등기.차례.forEach(function (e) {
          var mine = finDocHasName_(e.글, decedent), others = (e.권리자 || []).filter(function (w) { return !finTgNameNear_(w, decedent); });
          // 산 것: 판 사람 = 바로 앞 차례의 권리자(피상속인 아닌 사람) → 매도인 / 판 것: 이 차례의 권리자 → 매수인
          if (mine && /매매|증여|상속/.test(e.원인)) prop.push({ 부동산: o.p.등기.부동산, 종류: '취득', 원인: e.원인, 날짜: e.원인일, 금액: e.금액, 상대: e.원인 === '매매' ? prevWho.filter(function (w) { return !finTgNameNear_(w, decedent); }) : [], 근거: '등기부 「' + o.이름 + '」' });
          else if (had && !mine && e.원인 === '매매') prop.push({ 부동산: o.p.등기.부동산, 종류: '처분', 원인: e.원인, 날짜: e.원인일, 금액: e.금액, 상대: others, 근거: '등기부 「' + o.이름 + '」' });
          had = mine || (had && !/매매|증여/.test(e.원인));
          if ((e.권리자 || []).length) prevWho = e.권리자;
        });
      }
      (o.p.계좌 || []).forEach(function (a) { listed.push({ 기관: a.기관, 계좌: a.계좌, 근거: '재산조회회보서 「' + o.이름 + '」' }); });
      (o.p.보험금 || []).forEach(function (v) { insur.push({ 금액: v, 근거: '보험금 지급증명서 「' + o.이름 + '」' }); });
      if (o.p.세대 && o.p.세대.some(function (w) { return finTgNameNear_(w, decedent); })) o.p.세대.forEach(function (w) { if (!finTgNameNear_(w, decedent)) house.push({ 이름: w, 근거: '주민등록표 등본 「' + o.이름 + '」' }); });
    }
    var kind = o.보고서 ? (o.지난판 ? '지난 보고서' : '넥스 보고서') : '의뢰 메모';
    if (o.메모) {
      o.메모.사람.forEach(function (p) { memoP.push(Object.assign({ from: kind + ' 「' + o.이름 + '」' }, p)); });
      if (o.메모.상속인말 && (!heirSay || !o.보고서)) heirSay = Object.assign({ from: kind + ' 「' + o.이름 + '」' }, o.메모.상속인말);
      (o.메모.동거 || []).forEach(function (w) { house.push({ 이름: w, 근거: kind + ' 「' + o.이름 + '」' }); });
      o.메모.차입.forEach(function (l) { loans.push({ 대여인: decedent, 차용인: l.차용인, 금액: l.금액, 근거: kind + ' 「' + o.이름 + '」: ' + l.글 }); });
    }
    if (o.D) cands.push({ D: o.D, T: o.Dt || '', how: kind, from: kind + ' 「' + o.이름 + '」', r: o.보고서 ? (o.지난판 ? 7 : 5) : 6 });
  });
  // [2026.11.26] 조사 사건 — 이미 낸 신고서·조사청 안내·이미 낸 소명·지정 거래 표를 모음(FinFiled.js). 신고서의 상속개시일은 분할협의서 다음 차례
  var fdChanged = finFdCollect_(U), FD = U.filed;
  if (FD && FD.D) cands.push({ D: FD.D, T: '', how: '상속세 신고서', from: '상속세 신고서 「' + FD.from + '」', r: 4.5 });
  // 상속개시일 — 앞선 근거. 서로 다른 날이 있으면 어긋남으로(여쭐 것)
  cands.sort(function (a, b) { return a.r - b.r || (a.D < b.D ? -1 : 1); });
  var g = cands[0] ? { D: cands[0].D, T: cands[0].T || (cands.filter(function (c) { return c.D === cands[0].D && c.T; })[0] || {}).T || '', from: cands[0].from,
    다른날: cands.filter(function (c) { return c.D !== cands[0].D; }).map(function (c) { return c.D + ' — ' + c.from; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 5) } : null;
  var changed = JSON.stringify(g) !== JSON.stringify(U.guess || null); U.guess = g;
  // 가족 → 상속인 짐작(민법 §1000·§1003: 직계비속·배우자가 먼저, 직계비속이 없으면 직계존속·배우자)
  var have = {}; U.rel.forEach(function (x) { have[finRvNorm_(x.이름)] = x; });
  var upsert = function (name, f) {
    var x = have[finRvNorm_(name)];
    if (!x) { x = { 이름: name, 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: f.출처, 상태: '' }; U.rel.push(x); have[finRvNorm_(name)] = x; changed = true; }
    Object.keys(f).forEach(function (k) {
      if (k === '출처') { if (String(x.출처 || '').indexOf(f.출처) === -1) { x.출처 = f.출처 + (x.출처 ? ' · ' + x.출처 : ''); changed = true; } return; }
      if (String(x[k] || '') !== String(f[k])) { x[k] = f[k]; changed = true; }
    });
  };
  if (fam) {
    var alive = function (r) { return fam.filter(function (p) { return p.관계 === r && !p.사망; }); };
    var kids = alive('자녀'), sp = alive('배우자'), par = alive('부').concat(alive('모'));
    var heirs = (kids.length ? kids : par).concat(sp).map(function (p) { return p.이름; });
    fam.forEach(function (p) {
      var heir = heirs.indexOf(p.이름) !== -1;
      upsert(p.이름, { 짐작: heir ? '상속인' : '상속인 아닌 가족·친척', 관계짐작: p.관계 + (p.사망 ? '(사망)' : ''), 출처: famFrom });
    });
    U.heirsGuess = { 이름: heirs, from: famFrom };
  } else if (FD && (FD.상속인 || []).length) {
    // [2026.11.26] 가족관계증명서가 없으면 이미 낸 신고서 부표 2의 상속인(조사 사건 — 11-26 실제 사건: 상속인 셋 중 한 사람만 알고 있었음)
    var fdFrom = '상속세 신고서 부표 2 「' + FD.from + '」';
    FD.상속인.forEach(function (h) { upsert(h.이름, { 짐작: '상속인', 관계짐작: (h.관계 === '자' ? '자녀' : /^(처|남편|배우자)$/.test(h.관계) ? '배우자' : h.관계) + '(신고서 — 법정 ' + h.법정지분 + ')', 출처: fdFrom }); });
    U.heirsGuess = { 이름: FD.상속인.map(function (h) { return h.이름; }), from: fdFrom };
  } else U.heirsGuess = null;
  if (fdChanged) changed = true;
  // [2026.11.26] 사건 폴더 이름의 고객(「고객명(피상속인)」의 앞) — 상속세 사건의 고객(신고인)은 대개 상속인. 가족관계증명서가 없을 때만 짐작
  //  (실사건: 증명서가 없어 고객에게 간 돈 약 2억 2천만원이 관련인으로 잡히지 않았음)
  if (!U.상속아님 && !fam && !U.heirsGuess && U.clientName && !finTgNameNear_(U.clientName, decedent)) { var cx = have[finRvNorm_(U.clientName)]; if (!cx || (!cx.갈래 && !cx.짐작)) upsert(U.clientName, { 짐작: '상속인', 관계짐작: '사건 고객(신고인) 짐작', 출처: '사건 폴더 이름의 고객 — 상속세 신고인은 대개 상속인(가족관계증명서로 확인)' }); }
  // 의뢰 메모의 사람 — 가족관계증명서로 정해진 사람은 관계만 보탬
  //  [2026.11.25 운영 확인] 가족관계증명서에 있는 사람은 메모·보고서 글이 갈래·관계를 덮지 않음(출처 글 순서가 아니라 증명서 명단으로 가름 —
  //  운영에서 지난 보고서의 「…세입자」 글이 출처 앞에 붙어 자녀를 세입자로 덮었음)
  var famNames = {}; (fam || []).forEach(function (q) { famNames[finRvNorm_(q.이름)] = 1; });
  memoP.forEach(function (p) {
    var x = have[finRvNorm_(p.이름)], famSet = !!famNames[finRvNorm_(p.이름)];
    var lane = p.관계 === '세입자' ? '세입자' : /(아들|딸|자녀)$/.test(p.관계) ? '상속인' : FIN_DOC_KIN_RE_.test(p.관계) ? '상속인 아닌 가족·친척' : '';
    var f = { 출처: p.from };
    if (!famSet) { if (lane) f.짐작 = lane; }
    if (p.관계 && (!x || !x.관계짐작 || !famSet)) f.관계짐작 = p.관계;
    upsert(p.이름, f);
  });
  U.heirSay = heirSay;
  var seenL = {}; loans = loans.filter(function (l) { var k = finRvNorm_(l.대여인) + '|' + finRvNorm_(l.차용인) + '|' + (l.금액 || ''); if (seenL[k]) return false; seenL[k] = 1; return true; }); // 같은 차용증 사본 여럿은 한 번만
  if (JSON.stringify(loans) !== JSON.stringify(U.loans || [])) { U.loans = loans; changed = true; }
  // 같은 등기(여러 사본)는 한 번만
  var seenP = {}; prop = prop.filter(function (p) { var k = p.종류 + p.날짜 + (p.금액 || ''); if (seenP[k]) return false; seenP[k] = 1; return true; });
  var seenA = {}; listed = listed.filter(function (a) { var k = String(a.계좌).replace(/\D/g, ''); if (seenA[k]) return false; seenA[k] = 1; return true; });
  // 등기부의 사고판 상대 → 매수인·매도인 짐작(가족으로 정해진 사람은 그대로)
  prop.forEach(function (p) {
    (p.상대 || []).forEach(function (w) {
      var x = have[finRvNorm_(w)], lane2 = p.종류 === '처분' ? '매수인' : '매도인', f = { 출처: p.근거, 관계짐작: '부동산 ' + (p.종류 === '처분' ? '산 사람' : '판 사람') + '(' + p.부동산.slice(0, 24) + ' ' + p.날짜 + (p.금액 ? ' · ' + finRvWon_(p.금액) + '원' : '') + ')' };
      if (!x || !FIN_RV_FAMILY_.test(x.짐작 || '')) { f.짐작 = lane2; }
      upsert(w, f);
    });
  });
  var seenH = {}; house = house.filter(function (h) { var k = finRvNorm_(h.이름); if (seenH[k]) return false; seenH[k] = 1; return true; });
  var hhObj = house.length ? { 이름: house.map(function (h) { return h.이름; }), 근거: house.map(function (h) { return h.이름 + ' — ' + h.근거; }) } : null;
  if (JSON.stringify(hhObj) !== JSON.stringify(U.household || null)) { U.household = hhObj; changed = true; }
  var facts = { 부동산: prop, 회보계좌: listed, 보험금: insur };
  if (JSON.stringify(facts) !== JSON.stringify(U.facts || null)) { U.facts = facts; changed = true; }
  return changed;
}

// ============================================================
// [2026.11.25] 서류에서 정하지 못한 기본 사실 → 받을 자료(짚을 곳 A6·A7·A8). finRvAnalyze_가 짚을 곳을 다 모은 뒤 부름
// ============================================================
function finDocFlags_(fl, B, U, rels, acctList) {
  if (!B.D) fl('A6', 'doc:D', { 갈래: 'A 자료 빈틈', 짚을것: '상속개시일을 알 서류가 사건 폴더에 없음', 날짜: '', 금액: null, 까닭: '상속개시일이 있어야 1·2·5·10년 구간(§15·§13)을 셈한다', 준비: '사망진단서 또는 기본증명서(상세)', want: { 무엇: '피상속인 사망진단서 또는 기본증명서(상세)', 왜: '상속개시일' } });
  var heirSet = rels.some(function (x) { return x.갈래 === '상속인' || x.짐작 === '상속인'; });
  if (!heirSet) fl('A7', 'doc:family', { 갈래: 'A 자료 빈틈', 짚을것: '상속인을 알 서류가 사건 폴더에 없음', 날짜: '', 금액: null, 까닭: '상속인(10년)·그 밖(5년) 합산 기간과 사전증여 대상을 가르려면 가족 관계가 있어야 한다', 준비: '피상속인 가족관계증명서(상세)', want: { 무엇: '피상속인 가족관계증명서(상세)', 왜: '상속인·가족' } });
  var have = acctList.map(function (a) { return String(a.dg || a.acct || '').replace(/\D/g, ''); }).filter(function (d) { return d.length >= 6; });
  ((U.facts || {}).회보계좌 || []).forEach(function (l) {
    var d = String(l.계좌).replace(/\D/g, ''); if (d.length < 8) return;
    if (have.some(function (h) { return h.indexOf(d.slice(-8)) !== -1 || d.indexOf(h.slice(-8)) !== -1; })) return;
    fl('A8', 'listed:' + d, { 갈래: 'A 자료 빈틈', 짚을것: l.기관 + ' ' + l.계좌 + ' — 재산조회회보서에 있으나 거래내역 없음', 날짜: '', 금액: null, 까닭: '과세관청은 회보서의 모든 계좌를 본다(' + l.근거 + ')', 준비: l.기관 + ' ' + l.계좌 + ' 10년 거래내역', want: { 무엇: l.기관 + ' ' + l.계좌 + ' 거래내역(10년)', 왜: '회보서에 있음' } });
  });
}

// ============================================================
// [2026.11.25] 노란 칸 답안 먼저(계획서 B) — GAS가 서류·통장에서 낸 답안을 노란 칸 옆 「답안(GAS)」에. 노란 칸(세무사님)이 비면 답안대로 셈.
//  답안은 세무사님 판단으로 세지 않는다(자체 학습은 세무사님 칸만 배움). 세금이 달라지는 것만 「여쭐 것」으로 묶음
// ============================================================
var FIN_ANS_DEAL_ = /^(세입자|임대인|매수인|매도인)$/;
function finAnsAll_(A, U) {
  var B = A.B, T = B.T, decedent = B.피상속인, lane = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; };
  var byName = {}; A.rels.forEach(function (x) { byName[finRvNorm_(x.이름)] = x; });
  var loanOf = function (name) { return (U.loans || []).filter(function (l) { return finTgNameNear_(l.차용인, name) && finTgNameNear_(l.대여인, decedent); })[0] || null; };
  var near = function (a, b, pct) { return a && b && Math.abs(a - b) <= Math.max(1000, b * pct); };
  var propOf = function (r) { return ((U.facts || {}).부동산 || []).filter(function (p) { return p.금액 && near(r.amt, p.금액, 0.05) && Math.abs(finRvDays_(p.날짜, r.d)) <= 150 && ((p.종류 === '처분') === (r.in > 0)); })[0] || null; };
  var insOf = function (r) { return r.in > 0 ? ((U.facts || {}).보험금 || []).filter(function (p) { return near(r.amt, p.금액, 0.001); })[0] || null : null; };
  var NORM_RE = /^(생계비|가족비|경조비|종교활동비)/, natOf = function (r) { var o = (U.rows || {})[r.k] || {}; return o.성격 || r.nature || ''; };
  var normSum = function (rows) { return rows.filter(function (r) { return r.out > 0 && NORM_RE.test(natOf(r)); }).reduce(function (s, r) { return s + r.out; }, 0); };
  var normShare = function (rows) { var all = rows.reduce(function (s, r) { return s + (r.out || 0); }, 0); return all ? normSum(rows) / all : 0; };
  // 짚을 곳 상태
  A.flags.forEach(function (f) {
    var x = f.상대 ? byName[finRvNorm_(f.상대)] : null, L = x ? loanOf(x.이름) : null, ans = '확인 전', why = '';
    var rows = f.rows || [], pr = null, ins = null;
    rows.some(function (r) { pr = propOf(r); ins = insOf(r); return pr || ins; });
    // [2026.11.26] E(신고와 다른 곳)·F(조사청이 묻는 곳) — 이미 낸 소명이 있으면 「소명 냄(○차)」·뒤 안내가 다시 물으면 「다시 요청됨」(FinFiled.js)
    if (/^[EF]/.test(f.번호)) { ans = f.fdState || '확인 전'; why = f.fdState ? '이미 낸 소명에 같은 날짜·금액이 있음' + (f.fdFrom ? ' — 「' + f.fdFrom + '」' : '') + (/다시/.test(f.fdState) ? ' · 뒤 안내가 다시 물음' : '') : /^E/.test(f.번호) ? '신고와 통장이 다름 — 까닭을 밝혀야 함' : '조사청이 묻는 곳 — 사용처·근거'; }
    else if (/^A/.test(f.번호)) { ans = '확인 전'; why = '받을 자료 — 요청해 받으면 「답 받음」'; }
    else if (L) { ans = '소명 됨'; why = '대여(채권 — 상속재산에 넣음): ' + L.근거; }
    else if (normShare(rows) >= 0.95) { ans = '해당 없음'; why = '생계비·가족비·경조비·종교활동비 ' + finRvWon_(normSum(rows)) + '원 — 사회통념 범위면 증여 아님(상증법 §46 5호·시행령 §35④)' + (T.사회통념한도 ? '' : ', 한도는 사건 기준 탭 「사회통념한도」'); }
    else if (x && FIN_ANS_DEAL_.test(lane(x))) { ans = '해당 없음'; why = lane(x) + '(' + (x.출처 || '') + ') — 보증금·대금으로 보임'; }
    else if (pr) { ans = '해당 없음'; why = '부동산 ' + pr.종류 + ' ' + pr.날짜 + ' ' + finRvWon_(pr.금액) + '원(' + pr.근거 + ')'; }
    else if (ins) { ans = '해당 없음'; why = '보험금 ' + finRvWon_(ins.금액) + '원(' + ins.근거 + ')'; }
    else why = /^B/.test(f.번호) ? '쓰임을 밝혀야 함(소명 판단)' : '근거 서류를 찾지 못함';
    var ns = normSum(rows); if (ans === '확인 전' && ns > 0) why = (why === '근거 서류를 찾지 못함' ? '' : why + ' · ') + '그 가운데 생계비·가족비·경조비·종교활동비 ' + finRvWon_(ns) + '원은 사회통념 범위면 증여 아님(§46 5호) — 나머지 ' + finRvWon_(Math.max(0, rows.reduce(function (s, r) { return s + (r.out || 0); }, 0) - ns)) + '원 쓰임 확인';
    f.상태답안 = ans; f.답안근거 = why;
    if (f.want) { f.요청답안 = '요청함'; f.요청근거 = '과세관청이 볼 수 있는 자료 — 사건 폴더에 없음'; }
  });
  // 묶음 판단
  A.bundles.forEach(function (b) {
    var x = byName[finRvNorm_(b.상대 || '')], L = x ? loanOf(x.이름) : null, big = Math.max(b.나감, b.들어옴);
    if (L) { b.판단답안 = b.순액 > 0 ? '대여(채권 남음)' : '정상 거래'; b.답안근거 = L.근거 + (L.금액 ? ' · ' + finRvWon_(L.금액) + '원' : ''); }
    else if (x && FIN_ANS_DEAL_.test(lane(x))) { b.판단답안 = '정상 거래'; b.답안근거 = lane(x) + ' — 보증금·대금(' + (x.출처 || '') + ')'; }
    else if (big && Math.abs(b.순액) <= big * 0.1) { b.판단답안 = '자기 돈 왕복'; b.답안근거 = '나감·들어옴이 거의 같음'; }
    else { b.판단답안 = '모름'; b.답안근거 = '근거 서류를 찾지 못함'; }
  });
  // 여쭐 것 — 세금이 달라지는 것만. 여기 오른 것의 그 칸(_ask)만 시트 바탕을 노랗게(세무사님 11-25 "내가 입력할 것과 아닌 것을 명확하게 구분해 줘야지")
  var asks = [], base = U.base || {};
  // [2026.11.26] 칸 하나 — 여쭐 것마다 「지금 답」(세무사님 값이 없을 때 넥스 > GAS)·「누가」(nex·gas·빈칸)·넥스 답 열쇠(nk — 넥스가 이 열쇠로 적음)
  A.rels.forEach(function (x) { x._ask = ''; }); A.bundles.forEach(function (b) { b._ask = false; }); A.flags.forEach(function (f) { f._ask = false; }); A._askD = false;
  if (!B.상속아님 && !finRvYmd_(base.상속개시일)) {
    var dNex = B.D누가 === 'nex', dAns = B.D ? B.D + (B.Dt ? ' ' + B.Dt : '') : '';
    if (!U.guess || (U.guess.다른날 || []).length || dNex) A._askD = true;
    if (dNex) asks.push({ 무엇: '상속개시일', 답안: dAns, 누가: 'nex', 근거: B.D짐작 + (U.guess ? ' / 서류: ' + U.guess.D + ' ' + (U.guess.from || '') : ''), 곳: '사건 기준 탭 「값 ✎」', 열쇠: 'ask:D', nk: 'base:상속개시일' });
    else if (!U.guess) asks.push({ 무엇: '상속개시일', 답안: '', 누가: '', 근거: '사망진단서·기본증명서·초본이 사건 폴더에 없음 — 받을 자료', 곳: '사건 기준 탭 「값 ✎」', 열쇠: 'ask:D', nk: 'base:상속개시일' });
    else if ((U.guess.다른날 || []).length) asks.push({ 무엇: '상속개시일(서류끼리 다름)', 답안: U.guess.D + (U.guess.T ? ' ' + U.guess.T : ''), 누가: 'gas', 근거: U.guess.from + ' / 다른 날: ' + U.guess.다른날.join('; '), 곳: '사건 기준 탭 「값 ✎」', 열쇠: 'ask:D', nk: 'base:상속개시일' });
  }
  if (!B.상속아님 && U.heirsGuess && !A.rels.some(function (x) { return x.갈래 === '상속인'; })) {
    var say = U.heirSay && U.heirsGuess.이름.join('') !== U.heirSay.이름 ? ' / ' + U.heirSay.from + ': 「' + U.heirSay.글 + '」(상속포기 등 확인)' : '';
    var hs = A.rels.filter(function (x) { return !x.갈래 && x.짐작 === '상속인'; }), hNex = hs.some(function (x) { return x._넥스갈래; });
    hs.forEach(function (x) { x._ask = 'heir'; });
    // 넥스가 상속인 아니라고 본 사람(서류 짐작에는 있음)도 이 줄에서 보임
    var out = U.heirsGuess.이름.filter(function (n) { var x = byName[finRvNorm_(n)]; return x && x._넥스갈래 && x.짐작 !== '상속인'; });
    asks.push({ 무엇: '상속인 확정', 답안: hs.map(function (x) { return x.이름; }).join(' · '), 누가: hNex || out.length ? 'nex' : 'gas', 근거: U.heirsGuess.from + say + (out.length ? ' / 넥스: 상속인 아님 — ' + out.join(' · ') : ''), 곳: '분석대상자 탭 「갈래 ✎」(바탕이 노란 줄 — 맞으면 「상속인」, 아니면 맞는 갈래)', 열쇠: 'ask:heirs', nk: 'rel:(이름):갈래' });
  }
  // 큰돈이 오갔는데 누구인지 모르는 상대(③) — 가족·친척·특수관계면 §13 합산이 달라짐. 넥스가 답한 사람도 세무사님이 확정하실 때까지 남김
  (A.targets || []).forEach(function (t) {
    var x = t.x; if (!x || x.갈래 || (t.기간나감 || 0) < T.큰돈) return;
    if (!(t.구분 === 2 && !x.짐작) && !x._넥스갈래) return;
    if (x._ask) return;
    x._ask = 'who';
    asks.push({ 무엇: x.이름 + ' — 누구인지(' + (B.상속아님 ? '전체' : '가족·친척·특수관계면 사전증여 합산, ' + (B.D ? t.yrs + '년' : '전체') + ' 안') + ' 나감 ' + finRvWon_(t.기간나감) + '원)', 답안: x._넥스갈래 ? x.짐작 : '', 누가: x._넥스갈래 ? 'nex' : '', 근거: x._넥스갈래 ? x._넥스갈래 : '서류·통장 글자로 관계를 찾지 못함 · ' + (x.출처 || ''), 곳: '분석대상자 탭 「갈래 ✎」(바탕이 노란 줄)', 열쇠: 'ask:who:' + finRvNorm_(x.이름), nk: 'rel:' + finRvNorm_(x.이름) + ':갈래' });
  });
  A.bundles.forEach(function (b) {
    var x = byName[finRvNorm_(b.상대 || '')];
    if (!b.판단 && x && FIN_RV_FAMILY_.test(lane(x)) && Math.abs(b.순액) >= T.큰돈 && (b._ask = true)) asks.push({ 무엇: b.이름 + (b.순액 > 0 ? ' — 대여인지 증여인지(순액 ' : ' — 무슨 돈인지(빌린 돈·갚은 돈·받은 돈, 순액 ') + finRvWon_(b.순액) + '원)', 답안: b.판단넥스 || b.판단답안, 누가: b.판단넥스 ? 'nex' : b.판단답안 ? 'gas' : '', 근거: b.판단넥스 ? b.판단넥스근거 : b.답안근거, 곳: '묶음 탭 「판단 ✎」', 열쇠: 'ask:b:' + b.이름, nk: 'bundle:' + b.이름 });
  });
  // [2026.11.26] 조사청이 묻는 곳(F)·신고와 다른 곳(E — 받을 자료인 E2 빼고)도 여쭐 것에(소명을 이미 냈고 다시 묻지 않은 곳은 빼고)
  A.flags.forEach(function (f) { if (/^F|^E[13-8]/.test(f.번호) && !f.상태 && !/^소명 냄/.test(f.상태답안 || '') && (f._ask = true)) asks.push({ 무엇: f.짚을것 + (f.금액 && /^F/.test(f.번호) ? '' : f.금액 ? ' · ' + finRvWon_(f.금액) + '원' : ''), 답안: f.상태넥스 || f.상태답안, 누가: f.상태넥스 ? 'nex' : 'gas', 근거: f.상태넥스 ? f.상태넥스근거 : (f.까닭 || '').slice(0, 160), 곳: '짚을 곳 탭 「상태 ✎」(바탕이 노란 줄 — 사용처는 거래 탭 그 줄 「소명 ✎」, 근거서류는 「메모 ✎」)', 열쇠: 'ask:' + f.id, nk: 'flag:' + f.id }); });
  A.flags.forEach(function (f) { if (/^B/.test(f.번호) && !f.상태 && f.상태답안 === '확인 전' && (f._ask = true)) asks.push({ 무엇: f.짚을것 + (f.금액 ? ' · ' + finRvWon_(f.금액) + '원' : ''), 답안: f.상태넥스 || f.상태답안, 누가: f.상태넥스 ? 'nex' : 'gas', 근거: f.상태넥스 ? f.상태넥스근거 : f.까닭 || '', 곳: '짚을 곳 탭 「상태 ✎」(바탕이 노란 줄 — 자동소명 밖에 더 소명되면 거래 탭 「소명 ✎」에 무엇으로 소명되는지)', 열쇠: 'ask:' + f.id, nk: 'flag:' + f.id }); });
  // [2026.11.26] ㉡ 성격 모름 글자 — 2년 안 나간 돈이 사건 기준 「큰돈」 이상인 글자(세무사님 글자째 성격이 없을 때)
  (A.unknown || []).forEach(function (u) {
    if (u.user || u.who || (B.상속아님 ? u.out : u.out2) < T.큰돈) return; // 사람에게 간 돈은 「누구인지」 여쭐 것으로
    u._ask = true;
    asks.push({ 무엇: '통장 글자 「' + u.k + '」의 성격 — ' + (B.상속아님 ? '나간 돈 ' + finRvWon_(u.out) : '2년 안 ' + finRvWon_(u.out2)) + '원(' + u.n + '줄)', 답안: u.nex || '', 누가: u.nex ? 'nex' : '', 근거: u.nex ? u.nexWhy || '넥스' : '예: ' + u.ex, 곳: '성격 모름 글자 탭 「성격 ✎」(바탕이 노란 줄)', 열쇠: 'ask:nw:' + u.k, nk: 'nw:' + u.k });
  });
  // 분석대상자 상태 — 적으셔야 할 줄 · 답안 있는 줄 · 묻지 않는 줄을 글로도 가름
  A.rels.forEach(function (x) { x.답안상태 = x.갈래 ? '확정(세무사님)' : x._ask ? '적으셔야 함 — 여쭐 것' : x._넥스갈래 ? '넥스 답 — 맞으면 안 적으셔도 됨' : x.짐작 ? 'GAS 답 — 맞으면 안 적으셔도 됨' : '모름 — 큰돈 아님, 안 적으셔도 됨'; });
  if (B.상속아님) { asks.forEach(function (q) { q.무엇 = finPlain_(q.무엇); q.근거 = finPlain_(q.근거); }); A.flags.forEach(function (f) { f.답안근거 = finPlain_(f.답안근거); }); }
  A.asks = asks;
}

// ============================================================
// [2026.11.25] 넥스가 쓰는 길(계획서 D) — 세무사님이 넥스를 부르실 때만(밤·자동 넥스는 이 도구를 못 씀: job 서버 NR_READ_TOOLS_에 없음)
//  [2026.11.26] 칸 하나 — 넥스 답은 U.nexV(「여쭐 것」 열쇠 차례대로 · 칸 열쇠), 시트 그 칸에 보라 「넥스 · 」(세무사님 값이 있으면 안 보이고 안 셈)
//  ① 성격: 통장 글자 종류의 뜻 → GAS가 못 정한 줄에만  ② 대상자: 갈래·관계를 넥스 답으로
//  ③ 의견: 거래 줄 「넥스 의견」 칸. 쓴 뒤 그 사건 2단계를 바로 다시 셈해 시트·보고서에 반영
// ============================================================
function finNexNote_(b) {
  var c = finCase_(b.caseId), folder = DriveApp.getFolderById(c.폴더ID), S = finRvLoad_(folder), U = S.U;
  U.nex = U.nex || { natures: {} }; U.nexV = U.nexV || {};
  var n = { 답: 0, 성격: 0, 대상자: 0, 의견: 0, 지움: 0, 안씀: [] }, at = new Date().toISOString();
  // [2026.11.26] 넥스 답은 U.nexV 한 곳에(칸에 보라 「넥스 · 」로 보임 — 세무사님 값이 있으면 보이지 않고 셈에도 안 씀). 빈 값이면 그 넥스 답을 거둠
  var putV = function (key, v, why, name) {
    v = String(v == null ? '' : v).trim().slice(0, 300); if (!key) return false;
    if (!v) { if (U.nexV[key]) { delete U.nexV[key]; n.지움++; return true; } return false; }
    var o = U.nexV[key]; if (o && o.v === v && (o.why || '') === String(why || '').slice(0, 200)) return false;
    U.nexV[key] = { v: v, why: String(why || '').slice(0, 200), at: at }; if (name) U.nexV[key].이름 = String(name).slice(0, 40); return true;
  };
  var heirGuess = ((U.heirsGuess || {}).이름 || []);
  // ① 여쭐 것 차례대로 — 열쇠는 「여쭐 것」 탭 열쇠(ask:…) 또는 칸 열쇠(row:줄열쇠:성격|소명|메모 · rel:이름:갈래|관계 · flag:짚을곳 · bundle:묶음 · want:받을자료 · base:상속개시일 · nw:글자)
  (Array.isArray(b.답) ? b.답 : []).slice(0, 500).forEach(function (a) {
    var key = String(a && a.열쇠 || '').trim(), v = a && a.값, why = a && a.근거, m;
    if (!key) return;
    if (key === 'ask:D' || key === 'ask:D2') key = 'base:상속개시일';
    else if (key === 'ask:heirs') { // 값 = 상속인 이름들(「 · 」로) — 서류 짐작에 있는데 값에 없는 사람은 상속인 아님으로
      var names = String(v || '').split(/\s*[·,]\s*/).map(function (s) { return s.trim(); }).filter(String), nn = names.map(finRvNorm_);
      names.forEach(function (nm) { if (putV('rel:' + finRvNorm_(nm) + ':갈래', '상속인', why, nm)) n.답++; });
      heirGuess.forEach(function (nm) { if (nn.indexOf(finRvNorm_(nm)) === -1 && putV('rel:' + finRvNorm_(nm) + ':갈래', '상속인 아닌 가족·친척', (why ? why + ' — ' : '') + '넥스: 상속인 아님', nm)) n.답++; });
      return;
    }
    else if ((m = /^ask:who:(.+)$/.exec(key))) key = 'rel:' + m[1] + ':갈래';
    else if ((m = /^ask:b:(.+)$/.exec(key))) key = 'bundle:' + m[1];
    else if ((m = /^ask:nw:(.+)$/.exec(key))) key = 'nw:' + m[1];
    else if ((m = /^ask:(.+)$/.exec(key))) key = 'flag:' + m[1];
    if (!/^(row:.+:(성격|소명|메모)|rel:.+:(갈래|관계)|flag:.+|bundle:.+|want:.+|base:상속개시일|nw:.+)$/.test(key)) { n.안씀.push(key + ' — 모르는 열쇠'); return; }
    if (putV(key, v, why)) n.답++;
  });
  // ② (옛 방식) 통장 글자 뜻 · 대상자 · 줄 의견 — 그대로 받음
  (Array.isArray(b.성격) ? b.성격 : []).slice(0, 500).forEach(function (x) {
    var k = finRvNorm_(String(x && x.글자 || '')).replace(/\d{4,}/g, '#'), v = String(x && x.성격 || '').trim().slice(0, 30);
    if (!k || !v) return; if (U.nex.natures[k] !== v) { U.nex.natures[k] = v; n.성격++; }
  });
  (Array.isArray(b.대상자) ? b.대상자 : []).slice(0, 200).forEach(function (p) {
    var name = String(p && p.이름 || '').trim(); if (!name) return;
    var did = false;
    if (p.갈래) did = putV('rel:' + finRvNorm_(name) + ':갈래', p.갈래, p.근거, name) || did;
    if (p.관계) did = putV('rel:' + finRvNorm_(name) + ':관계', p.관계, p.근거, name) || did;
    if (did) n.대상자++;
  });
  (Array.isArray(b.의견) ? b.의견 : []).slice(0, 500).forEach(function (o) {
    var k = String(o && o.열쇠 || '').trim(), v = String(o && o.의견 || '').trim().slice(0, 300); if (!k || !v) return;
    var row = U.rows[k] || {}; if (row.넥스 !== v) { row.넥스 = v; U.rows[k] = row; (U.nexPend = U.nexPend || {})[k] = 1; n.의견++; }
  });
  // [2026-12-29 S-0252] 세무사님이 넥스에게 「확정해라」 하신 여쭐 것 — 시트 「확정」 네모와 같은 길(finAskConfirm_). 시트 칸을 거둔 뒤에 넣어야 덮이지 않아 맡겨 두고(U.askPend) 다시 셈할 때 넣는다.
  //  말씀(b.말씀)이 있을 때만. 답이 비었으면 지금 답을 그대로 확정하고, 목록에 없는 열쇠는 확정하지 않는다
  n.확정 = 0;
  if (Array.isArray(b.확정) && b.확정.length) {
    var askL = ((U.sum || {}).여쭐것목록) || [];
    b.확정.slice(0, 200).forEach(function (x) {
      var k = String(x && x.열쇠 || '').trim(), q = askL.filter(function (z) { return z.열쇠 === k; })[0], v = String(x && x.값 || (q && q.지금답) || '').trim();
      if (b.말씀 !== true) { n.안씀.push(k + ' — 확정은 세무사님이 말씀하셨을 때만'); return; }
      if (!q) { n.안씀.push(k + ' — 「여쭐 것」에 없는 열쇠'); return; }
      if (!v || /^\(/.test(v)) { n.안씀.push(k + ' — 확정할 답이 비어 있음'); return; }
      (U.askPend = U.askPend || []).push({ k: k, v: v }); n.확정++;
    });
  }
  U.nex.at = at;
  finRvSave_(folder, S);
  var st = finStateLoad_(folder), rr = null;
  try { rr = finRvRun_(c, folder, st, { force: true, budgetMs: 200000 }); } catch (e) { rr = { error: String(e && e.message || e).slice(0, 160) }; }
  var asks = ((finRvLoad_(folder).U.sum || {}).여쭐것목록 || []);
  return { ok: true, 적음: n, 다시셈: rr && rr.ok ? (rr.retry ? '다음 번에(줄 차례가 바뀜)' : '시트·보고서에 반영') : (rr && (rr.skip || rr.error)) || '',
    남은여쭐것: { 모두: asks.length, 넥스답: asks.filter(function (q) { return q.누가 === 'nex'; }).length, 빈칸: asks.filter(function (q) { return !q.누가; }).length },
    안내: '넥스 답은 시트 그 칸에 보라 「넥스 · 」로 보이고 잠정으로 셈합니다. 세무사님 값(검정)이 있으면 넥스 답은 보이지도 셈하지도 않습니다. 세무사님이 「여쭐 것」 탭에서 「확정」 체크하시거나 고쳐 적으시면 확정됩니다.' };
}

// ============================================================
// [2026.11.26] 조사 사건 — 상속세 신고서·조사청 서류를 읽어 통장 분석과 맞대기 (GAS, 0원 — 바깥 AI로 보내는 것 없음)
//  세무사님 11-26 "신고분이 아니라 조사분이라서 신고서를 읽어서 정보를 확인해야 할텐데?" → "계획서를 만들라" → "권장대로 하자"
//  (계획서: 총괄관리자\_기록\금융거래_조사사건_신고서맞대기_계획서_20261126.html)
//  · 서류 갈래(finFdKind_): ① 상속세 신고서 묶음 ② 조사청 문서(소명 안내·결정통지) ③ 조사관 지정 거래 표(엑셀) ④ 이미 낸 소명자료 ⑤ 사무소 상담자료
//    — ①~⑤는 은행 거래내역·재산조회회보서로 읽지 않는다(11-26 실제 조사 사건: 신고서를 통장으로 읽어 가짜 3줄, 1차 소명자료를 회보서로 읽어 남의 계좌 8개).
//  · 신고서 칸은 서식에 찍힌 칸 번호·이름으로 읽는다(별지 제9호서식·부표 1·2·3, 별지 제5호서식). 주민등록번호·전화·전자우편은 저장하지 않는다.
//  · 맞대기(짚을 곳 E)·조사청이 묻는 곳(짚을 곳 F)은 짚기만 하고 정하지 않는다 — 판단은 세무사님.
// ============================================================
// 서류 읽기(FinDocs.js)가 이름만 보고 건너뛰는 낱말(「명세」·「세액」 등)이 있어도 읽을 서류
var FIN_FD_KEEP_RE_ = /신고서|과세표준|소명|통지|안내|약정서|조사|결정|해명|사용처/;
// 조사관 지정 거래 표로 볼 엑셀 이름(내용은 머리줄 「사용처」·「근거」로 다시 가름)
var FIN_FD_DESIG_NAME_RE_ = /소명|국세청|조사|지정|회신|사용처|해명/;

function finFdSq_(t) { return String(t || '').replace(/\s+/g, ''); }
function finFdNum_(s) { var v = String(s == null ? '' : s).replace(/[,\s원]/g, ''); return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null; }
function finFdYmd_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }

// 서류 갈래 — 글 앞부분(띄어쓰기를 지운 글)으로. 빈 글자면 은행·증명서 등 그 밖 서류
function finFdKind_(text) {
  var s = finFdSq_(text).slice(0, 8000);
  // 사무소 작업 표(「Sheet1 …」)·감정평가서는 신고서·조사청 문서가 아님(11-26 다른 상속 사건 서류로 돌려 봄 — 감정평가서의 「조사」 글자를 안내로 봄)
  if (/^(Sheet|시트)\d*/.test(s) || /감정평가서|APPRAISALREPORT/i.test(s.slice(0, 300))) return '';
  if (/상속세과세표준신고및자진납부계산서|별지제9호서식|상속세과세가액계산명세서|상속인별상속재산및평가명세서|채무[ㆍ·]?공과금[ㆍ·]?장례비용및상속공제명세서|금융재산상속공제신고서/.test(s)) return '상속세 신고서';
  if (/상속세/.test(s) && /결정통지|결정결의서|과세표준및세액의결정|세액계산내용/.test(s) && !/소명자료/.test(s)) return '조사청 결정통지';
  if (/상담자료|세무대리인선임/.test(s)) return '사무소 상담자료';
  var notice = /nts\.go\.kr|조사관|소명(을)?바랍니다|소명요청|확인요청|수증혐의|세무조사사전통지|조사재개|자료제출요구/.test(s);
  var reply = /소명자료|소명내용|거래경위|거래의경위|첨부자료|사실관계/.test(s);
  if (reply && /소명|조사/.test(s)) return '이미 낸 소명';
  if (notice && /소명|조사|혐의|확인요청/.test(s)) return '조사청 안내';
  return '';
}

// ---------- ① 상속세 신고서 ----------
// text = 글자 기억(ocrtxt), tbl = 같은 변환의 칸 자리 지킨 표 글(ocrtbl1_ — 있으면 표가 더 정확)
function finFdParseReturn_(text, tbl) {
  var T = String(tbl || text || '').replace(/\s+/g, ' '), P = String(text || '').replace(/\s+/g, ' ');
  var out = { 재산: [], 상속인: [], 채무: [], 장례: [] };
  // 상속개시일(⑫) — 「상속개시일」 뒤 가까운 날짜
  [P, T].some(function (t) {
    var at = t.search(/상\s*속\s*개\s*시\s*일/); if (at < 0) return false;
    var m = /((?:19|20)\d{2})\s*[-.년]\s*(\d{1,2})\s*[-.월]\s*(\d{1,2})/.exec(t.slice(at, at + 700)); if (!m) return false;
    out.D = finFdYmd_(m[1], m[2], m[3]); return true;
  });
  var dn = /사후관리위반신고\s*7\s*성\s*명\s*([가-힣]{2,4})/.exec(P) || /피\s*상\s*속\s*인[^가-힣]{0,30}성\s*명\s*([가-힣]{2,4})/.exec(P); if (dn) out.피상속인 = dn[1];
  var sn = /1\s*성\s*명\s*([가-힣]{2,4})\s*2\s*주민/.exec(P); if (sn) out.신고인 = sn[1];
  var ag = /13\s*성\s*명\s*([^\d]{2,20}?)\s*14\s*사업자/.exec(P); if (ag) out.세무대리인 = ag[1].trim();
  var kd = /\[\s*(√|V|v|✓)\s*\]\s*(기한\s*내\s*신고|수정\s*신고|기한\s*후\s*신고)/.exec(P); out.신고구분 = kd ? kd[2].replace(/\s/g, '') : '';
  // 부표 1 — 상속받은 총재산명세(「[ ]여[V]부」 국외자산 칸을 줄 표시로 씀)
  var s1 = T.search(/총\s*재\s*산\s*명\s*세/), e1 = (function () { var re = /별지\s*제\s*9\s*호\s*서식\s*부\s*표\s*2/g, m; while ((m = re.exec(T))) if (m.index > s1) return m.index; return T.length; })();
  if (s1 >= 0) {
    var seg = T.slice(s1, e1).split(/\[\s*[VvＶ√✓]?\s*\]\s*여\s*\[\s*[VvＶ√✓]?\s*\]\s*부/);
    for (var i = 1; i < seg.length; i++) {
      var code = (/(\d{2})\s*\|?\s*\|?\s*$/.exec(seg[i - 1]) || [])[1] || '';
      // 줄 끝 = 다음 줄의 재산종류코드(「| | 11 |」) 앞 · 빈 칸 셋 이어짐(합계 칸) 앞. 계좌번호 칸만 빈 「국민은행 | | 1 | 9,468」은 한 줄로 둠
      var row = seg[i].replace(/^[\s|]+/, '').replace(/\|\s*\|\s*\d{2}\s*\|?\s*$/, ''), cut = row.search(/\|\s*\|\s*\|/); row = cut > 0 ? row.slice(0, cut) : row.slice(0, 200);
      row = row.split(/\s(?:상\s*속\s*세\s*과\s*세|1\s*재\s*산\s*구\s*분|계\s*\|)/)[0];
      var cells = row.indexOf('|') >= 0 ? row.split('|').map(function (c) { return c.trim(); }) : null;
      var acctM = /(\d{2,8}(?:-\d{1,8}){1,4}|\d{10,16})/.exec(row);
      var nums = (cells ? cells : row.replace(/\s\d{2}\s*$/, '').split(/\s+/)).map(function (c) { return String(c).trim(); }).filter(function (c) { return /^[\d,]+(\.\d+)?$/.test(c) && (!acctM || c !== acctM[1]); });
      var val = nums.length ? finFdNum_(nums[nums.length - 1]) : null;
      var name = cells ? (cells.filter(function (c) { return c && !/^[\d,.%\-]+$/.test(c); })[0] || '') : row.replace(acctM ? acctM[1] : '\u0000', ' ').replace(/[\d,.%]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!name || val == null) continue;
      out.재산.push({ 코드: code, 이름: name.slice(0, 60), 계좌: acctM && !/번지|호|동|산\s*\d/.test(name) ? acctM[1] : '', 금액: val });
    }
  }
  // 부표 1 나. 과세가액 계산 — 칸 ⑩~㉘ 숫자 19개(⑫ = ⑩ + ⑪, ㉑ = ㉒ + ㉓ + ㉔로 맞는지 보고 씀)
  var tm = /제\s*3\s*0\s*조\s*의\s*6\s*\|?\s*((?:[\d,]+\s+){18}[\d,]+)\s*2\s*9\s*상\s*속\s*세\s*과\s*세\s*가\s*액/.exec(T);
  if (tm) {
    var n = tm[1].trim().split(/\s+/).map(finFdNum_);
    if (n.length === 19 && n[2] === n[0] + n[1] && n[11] === n[12] + n[13] + n[14]) out.과세가액계산 = { 상속재산가액: n[0], 처분재산산입: n[1], 합계: n[2], 공과금: n[12], 장례비: n[13], 채무: n[14], 가산증여: n[15], 가산증여13조: n[16] };
  }
  var gv = /2\s*9\s*상\s*속\s*세\s*과\s*세\s*가\s*액[^\d]{0,60}([\d,]{5,})/.exec(T); if (gv) out.과세가액 = finFdNum_(gv[1]);
  var cg = /3\s*1\s*상\s*속\s*공\s*제\s*금\s*액\s*합\s*계\s*([\d,]{5,})/.exec(T); if (cg) out.상속공제 = finFdNum_(cg[1]);
  // 부표 2 — 상속인별(이름·관계·법정 지분·실제 상속재산가액·§13 가산 증여재산)
  var hr = /\|\s*([가-힣]{2,4})\s*\|\s*\d{6}\s*-\s*\d{7}\s*\|[^|]*\|\s*[^|]*\|\s*([\d]+\s*\/\s*[\d]+|[\d.]+)\s*\|\s*([\d,]+)\s*\|\s*([\d.]+)\s*\|\s*관\s*계[^가-힣]*(?:실\s*제\s*상\s*속\s*재\s*산\s*가\s*액)?\s*([가-힣]{1,4})\s+([\d,]+)/g, hm;
  while ((hm = hr.exec(T))) {
    var tail = T.slice(hm.index, hm.index + 3000), g13 = /2\s*5\s*「\s*상\s*속\s*세\s*및\s*증\s*여\s*세\s*법\s*」\s*제\s*1\s*3\s*조[\s|]*([\d,]+)/.exec(tail);
    out.상속인.push({ 이름: hm[1], 관계: hm[5].replace(/\s/g, ''), 법정지분: hm[2].replace(/\s/g, ''), 실제가액: finFdNum_(hm[6]), 가산증여: g13 ? finFdNum_(g13[1]) : null });
  }
  // 부표 3 가. 채무 — 발생·종료·채권자 줄과 「01.금융채무 3,171,499 …」 종류·금액 차례를 짝지음
  var c0 = T.search(/가\s*\.\s*채\s*무/), c1 = T.search(/나\s*\.\s*공\s*과\s*금/);
  if (c0 >= 0 && c1 > c0) {
    var ct = T.slice(c0, c1), rows = [], rm, rr = /(\d{4}-\d{2}\s*-\s*\d{2})\s*\|\s*(\d{4}-\d{2}\s*-\s*\d{2})?\s*\|\s*([^|]{1,40}?)\s*\|\s*([\d-]{6,14})?/g;
    while ((rm = rr.exec(ct))) rows.push({ 발생: rm[1].replace(/\s/g, ''), 종료: (rm[2] || '').replace(/\s/g, ''), 채권자: rm[3].trim(), 번호: rm[4] || '' });
    var am = [], ar = /(\d{2})\s*\.\s*([가-힣]{2,6})\s+([\d,]{3,})/g, aa; while ((aa = ar.exec(ct))) am.push({ 종류: aa[2], 금액: finFdNum_(aa[3]) });
    rows.forEach(function (r, i) {
      var a = am[i] || {}, person = /^\d{6}-\d{7}$/.test(r.번호) || (/^[가-힣]{2,4}$/.test(r.채권자) && !/카드|은행|금고|보험|공사|공단/.test(r.채권자));
      out.채무.push({ 발생: r.발생, 종료: r.종료, 채권자: r.채권자, 종류: a.종류 || '', 금액: a.금액 == null ? null : a.금액, 개인: person || /개인|사채/.test(a.종류 || '') });
    });
  }
  // 부표 3 장례비용(별지) — 지급처·내역 줄과 「사업자번호 금액」 차례를 짝지음
  var f0 = T.search(/장\s*례\s*비\s*용\s*상\s*속\s*공\s*제\s*명\s*세\s*서\s*\(\s*별\s*지\s*\)/);
  if (f0 >= 0) {
    var ft = T.slice(f0, f0 + 4000).split(/별\s*지\s*제\s*5\s*호|금융재산\s*상속공제/)[0], names = [], nm, nr = /\|\s*([^|\d]{2,30}?)\s*\|\s*([^|\d]{1,20}?)\s*\|/g;
    var body = ft.replace(/^[\s\S]*?지급내역\s*\|/, '');
    while ((nm = nr.exec(body))) { var a1 = nm[1].trim(), b1 = nm[2].trim(); if (a1 && b1 && !/성명|상호|지급|주민|금액/.test(a1 + b1)) names.push({ 지급처: a1, 내역: b1 }); nr.lastIndex = nm.index + nm[0].length - 1; }
    var pays = [], pr = /(\d{3}-\d{2}-\d{5})\s+([\d,]{3,})/g, pp; while ((pp = pr.exec(ft))) pays.push(finFdNum_(pp[2]));
    names.forEach(function (x, i) { if (pays[i] != null) out.장례.push({ 지급처: x.지급처, 내역: x.내역, 금액: pays[i] }); });
  }
  var fs0 = /장\s*례\s*비\s*용[^\d]{0,40}1\s*7\s*계\s*([\d,]{4,})/.exec(T); if (fs0) out.장례비계 = finFdNum_(fs0[1]);
  // 금융재산 상속공제 신고서(별지 제5호서식) — 금융재산·금융채무 합계
  var fa = /①\s*합\s*계\s*\|?\s*종\s*류\s*가\s*액\s*([\d,]{3,})/.exec(T) || /가\s*[-−~]\s*1\s*\.\s*금\s*융\s*재\s*산[\s\S]{0,400}?1\s*합\s*계\s*([\d,]{3,})/.exec(P); if (fa) out.금융재산합계 = finFdNum_(fa[1]); // 표 글 · 글자만(스캔본)
  var fb = /②\s*합\s*계\s*\|?\s*종\s*류\s*가\s*액[^②]{0,120}?([\d,]{3,})\s*3\s*\.\s*금\s*융/.exec(T); if (fb) out.금융채무합계 = finFdNum_(fb[1]);
  return out;
}

// ---------- ② 조사청 안내(소명 요청) ----------
// 글이 사건마다 달라 날짜·금액·지번·매수인만 뽑는다. 항목 = 「○」·「1.」 등으로 나뉜 덩어리
function finFdParseNotice_(text, fname) {
  var t = String(text || '').replace(/\s+/g, ' '), out = { 차수: finFdRound_(String(fname || '') + ' ' + t.slice(0, 200)), 항목: [], 조사관: '' };
  var ob = /(?:담당자?\s*:?\s*)?\(?\s*(0\d{1,2}-\d{3,4}-\d{4})\s*\)?\s*([가-힣]{2,4})\s*조사관/.exec(t); if (ob) out.조사관 = ob[2] + ' 조사관';
  t.split(/○|◦|•|□|(?=\s\d\.\s?[가-힣])/).forEach(function (p) {
    p = p.trim(); if (p.length < 6) return;
    var dates = [], dr = /((?:19|20)\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/g, dm; while ((dm = dr.exec(p))) dates.push(finFdYmd_(dm[1], dm[2], dm[3]));
    var amt = null, am = /\(\s*([\d,]{5,})\s*\)/.exec(p) || /([\d,]{7,})\s*원/.exec(p);
    if (am) amt = finFdNum_(am[1]); else { var ek = /(\d+(?:\.\d+)?)\s*억/.exec(p); if (ek) amt = Math.round(Number(ek[1]) * 100000000); }
    // 갈래는 덩어리 앞부분으로(뒤에 다음 항목 글 「3. 2년 내 처분재산 …」이 붙어 오는 일이 있음 — 11-26 실제 안내문)
    var head = p.slice(0, 90), kind = /이체|송금|수증/.test(head) ? '이체' : /처분|매각|양도/.test(head) ? '처분' : /인출|엑셀|사용처/.test(head) ? '인출' : /처분|매각|양도/.test(p) ? '처분' : /이체|송금|수증|증여/.test(p) ? '이체' : '';
    if (!kind || (!dates.length && !amt)) return;
    var buyer = (/\(\s*[\d,]{5,}\s*\)\s*([가-힣]{2,8})\s*원/.exec(p) || [])[1] || '';
    var lot = (/((?:[가-힣]+(?:시|군|구)\s*)?[가-힣]+(?:읍|면|동)\s*[가-힣]*(?:리|동)?\s*(?:산\s*)?(?:번지\s*)?\d+(?:-\d+)?)/.exec(p) || [])[1] || '';
    out.항목.push({ 종류: kind, 날짜: dates[0] || '', 날짜들: dates, 금액: amt, 상대: buyer, 지번: lot.replace(/\s+/g, ' ').trim(), 글: p.slice(0, 160) });
  });
  return out;
}
function finFdRound_(s) { var m = /([1-9])\s*차/.exec(String(s || '')); return m ? Number(m[1]) : 0; }

// ---------- ④ 이미 낸 소명 — 날짜 + 금액이 붙어 있는 곳(통장 줄과 짝지을 단서) ----------
function finFdParseReply_(text, fname) {
  var t = String(text || '').replace(/\s+/g, ' '), out = { 차수: finFdRound_(String(fname || '') + ' ' + t.slice(0, 300)), 초안: /초안/.test(String(fname || '') + t.slice(0, 200)), 줄: [] };
  var dr = /((?:19|20)\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})\.?/g, m, seen = {};
  while ((m = dr.exec(t)) && out.줄.length < 300) {
    var after = t.slice(m.index + m[0].length, m.index + m[0].length + 90), d = finFdYmd_(m[1], m[2], m[3]);
    var am = /(?:^|[^\d-])([\d]{1,3}(?:,\d{3}){1,4})(?![\d-])/.exec(after), ek = /(\d+(?:\.\d+)?)\s*억\s*원?/.exec(after), v = null;
    if (am && (!ek || am.index < ek.index)) v = finFdNum_(am[1]); else if (ek) v = Math.round(Number(ek[1]) * 100000000);
    if (!v || v < 100000) continue;
    var k = d + '|' + v; if (seen[k]) continue; seen[k] = 1;
    var ctx = after.replace(/\d{1,2}:\d{2}(:\d{2})?/g, '').replace(/[\d,]{5,}/g, '').replace(/\s-\s/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    out.줄.push({ 날짜: d, 금액: v, 글: ctx });
  }
  return out;
}

// ---------- ③ 조사관 지정 거래 표(엑셀 시트 줄들) ----------
function finFdParseDesig_(sheets) {
  var out = { 머리: null, 줄: [] };
  (sheets || []).forEach(function (s) {
    var rows = (s.rows || []).map(function (r) { return (r || []).map(function (v) { return String(v == null ? '' : v).trim(); }); });
    for (var hi = 0; hi < Math.min(rows.length, 15); hi++) {
      var h = rows[hi].map(function (c) { return c.replace(/\s+/g, ''); });
      var col = function (re) { for (var j = 0; j < h.length; j++) if (re.test(h[j])) return j; return -1; };
      var cU = col(/^사용처/), cG = col(/^근거/), cD = col(/거래일자|^일자$|거래일$/), cO = col(/지급|출금/), cI = col(/입금/), cA = col(/^계좌번호$|^계좌$/), cB = col(/^은행|금융기관/);
      if (cU < 0 || cD < 0 || (cO < 0 && cI < 0)) continue;
      if (!out.머리) out.머리 = rows[hi].slice();
      var cN = col(/^내용$|적요/), cC = col(/상대은행|거래상대방은행/), cK = col(/상대계좌/), cH = col(/계좌주|예금주/);
      rows.slice(hi + 1).forEach(function (r) {
        var d = finRvYmd_(r[cD]); if (!d) { var sn = finFdNum_(r[cD]); if (sn && sn > 20000 && sn < 80000) d = new Date(Date.UTC(1899, 11, 30) + sn * 86400000).toISOString().slice(0, 10); }
        var o = cO >= 0 ? finFdNum_(r[cO]) : null, i = cI >= 0 ? finFdNum_(r[cI]) : null; if (!d || (!(o > 0) && !(i > 0))) return;
        out.줄.push({ 시트: s.sheet, 은행: cB >= 0 ? r[cB] : '', 계좌: cA >= 0 ? r[cA] : '', 예금주: cH >= 0 ? r[cH] : '', 날짜: d, 지급: o > 0 ? o : 0, 입금: i > 0 ? i : 0, 내용: cN >= 0 ? r[cN] : '', 상대은행: cC >= 0 ? r[cC] : '', 상대계좌: cK >= 0 ? r[cK] : '', 사용처: r[cU] || '', 근거: cG >= 0 ? r[cG] || '' : '', 원본: r.slice(0, (out.머리 || r).length) });
      });
      break;
    }
  });
  return out;
}

// 서류 읽기(finDocsScan_)가 갈래를 안 서류의 내용을 더 읽음 — 신고서는 표 글(ocrtbl1_)이 있으면 그것으로
function finFdDocExtra_(p, text, f) {
  var z = p && p.조사; if (!z) return;
  if (z.kind === '상속세 신고서') { var tb = ''; try { tb = f && f.id && f.modified ? (tcOcrStoreGet_('ocrtbl1_' + f.id + '_' + f.modified) || '') : ''; } catch (e) { tb = ''; } z.신고 = finFdParseReturn_(text, tb); }
  else if (z.kind === '조사청 안내') z.안내 = finFdParseNotice_(text, f && f.name);
  else if (z.kind === '이미 낸 소명') z.소명 = finFdParseReply_(text, f && f.name);
}

// ---------- 서류 → U.filed(신고서) · U.audit(조사청 안내·이미 낸 소명·지정 표) — finDocsApply_가 부름 ----------
function finFdCollect_(U) {
  var D = U.docs || {}, best = null, notices = [], replies = [], desig = [], kinds = {};
  Object.keys(D).forEach(function (id) {
    var o = D[id]; if (id === '_v' || !o || !o.p || !o.p.조사) return;
    var z = o.p.조사; kinds[z.kind] = (kinds[z.kind] || 0) + 1;
    if (z.신고) { var sc = (z.신고.재산 || []).length * 3 + (z.신고.상속인 || []).length * 2 + (z.신고.D ? 2 : 0) + (z.신고.채무 || []).length; if (!best || sc > best.sc) best = { sc: sc, v: z.신고, from: o.이름 }; }
    if (z.안내) notices.push(Object.assign({ from: o.이름 }, z.안내));
    if (z.소명) replies.push(Object.assign({ from: o.이름 }, z.소명));
    if (z.지정) (z.지정.줄 || []).forEach(function (r) { desig.push(Object.assign({ from: o.이름, 머리: z.지정.머리 }, r)); });
  });
  // 같은 안내를 여러 장(안내문 PDF·안내 메일 화면 그림)으로 받은 사건 — 같은 항목(갈래·날짜·금액)은 한 번만. 차수가 적힌 것·매수인이 읽힌 것이 이김
  notices.sort(function (a, b) { return (b.차수 || 0) - (a.차수 || 0) || (b.항목 || []).filter(function (x) { return x.상대; }).length - (a.항목 || []).filter(function (x) { return x.상대; }).length || (a.from < b.from ? -1 : 1); });
  var seenN = {}; notices.forEach(function (N) { N.항목 = (N.항목 || []).filter(function (it) { var k = it.종류 + '|' + it.날짜 + '|' + (it.금액 || ''); if (seenN[k]) return false; seenN[k] = 1; return true; }); });
  // 지정 표가 여러 판(수정본 등)이면 같은 거래(계좌 끝 6자리·날짜·금액)는 한 번 — 사용처가 적힌 판이 이김
  var dd = {}; desig.forEach(function (r) { var k = String(r.계좌).replace(/\D/g, '').slice(-6) + '|' + r.날짜 + '|' + r.지급 + '|' + r.입금; if (!dd[k] || (!dd[k].사용처 && r.사용처)) dd[k] = r; });
  desig = Object.keys(dd).map(function (k) { return dd[k]; }).sort(function (a, b) { return a.날짜 < b.날짜 ? -1 : a.날짜 > b.날짜 ? 1 : 0; });
  // 신고서가 서식마다 따로 저장된 사건(별지 제9호·부표 1·별지 제5호가 각각 한 파일) — 가장 많이 읽힌 파일을 바탕으로 빈 칸을 다른 파일에서 채움
  var filed = best ? Object.assign({ from: best.from }, best.v) : null;
  if (filed) Object.keys(D).forEach(function (id) {
    var o = D[id], v = o && o.p && o.p.조사 && o.p.조사.신고; if (!v || v === best.v) return;
    ['D', '피상속인', '신고인', '세무대리인', '신고구분', '과세가액', '상속공제', '금융재산합계', '금융채무합계', '과세가액계산', '장례비계'].forEach(function (k) { if ((filed[k] == null || filed[k] === '') && v[k] != null && v[k] !== '') filed[k] = v[k]; });
    ['재산', '상속인', '채무', '장례'].forEach(function (k) { if (!(filed[k] || []).length && (v[k] || []).length) filed[k] = v[k]; });
    if (filed.from.indexOf(o.이름) === -1) filed.from += ' · ' + o.이름;
  });
  var audit = (notices.length || replies.length || desig.length || kinds['조사청 결정통지']) ? { 안내: notices, 소명: replies, 지정: desig, 결정통지: kinds['조사청 결정통지'] || 0 } : null;
  var changed = JSON.stringify([filed, audit]) !== JSON.stringify([U.filed || null, U.audit || null]);
  U.filed = filed; U.audit = audit;
  return changed;
}
// 조사·경정·불복 사건(짚을 곳 E·받을 자료는 이 사건들만 — 계획서 ㉠·㉤)
// 결정통지만 있는 것은 넣지 않음 — 지난 상속의 결정통지가 신고 사건 폴더에 참고로 들어 있는 일이 있음(11-26 다른 상속 사건: 2015년 상속 결정통지)
function finFdAuditCase_(U) { return /세무조사|_조사|조사_|경정|불복|이의신청|심판|심사|수정신고/.test(String(U.caseFolder || '')) || !!(U.audit && ((U.audit.안내 || []).length || (U.audit.지정 || []).length)); }

// ---------- 분석 앞 단계 — 신고 장례비 지급처와 같은 상호·금액인 출금 줄은 성격 「장례비」(세무사님·넥스 성격이 없고 성격을 못 정한 줄만) ----------
function finFdPre_(R, U, B, urow) {
  var F = U.filed; if (!F || !(F.장례 || []).length || !B.D) return;
  F.장례.forEach(function (p) {
    var nm = finRvNorm_(String(p.지급처).replace(/\(주\)|주식회사|㈜/g, ''));
    R.forEach(function (r) {
      if (!r.own || !(r.out > 0) || r.d < finRvAddD_(B.D, -3) || r.d > finRvAddD_(B.D, 60) || urow(r).성격 || r.natWho === 'nex' || r.natWord) return;
      var hit = (nm.length >= 2 && finRvNorm_(r.txt || '').indexOf(nm.slice(0, Math.min(nm.length, 6))) !== -1) || (p.금액 && Math.abs(r.out - p.금액) < 1);
      if (!hit || (r.nature && !/용도 모름|되풀이|^$/.test(r.nature) && !/장례/.test(r.nature))) return;
      r.nature = '장례비(신고 부표 3 — ' + p.지급처 + ')'; r.fdFuneral = p;
    });
  });
}

// ---------- 짚을 곳 E(신고와 다른 곳)·F(조사청이 묻는 곳) — finRvAnalyze_가 짚을 곳을 다 모은 뒤 부름 ----------
function finFdFlags_(fl, A, U) {
  var B = A.B, T = B.T, R = A.R, F = U.filed, AU = U.audit, audit = finFdAuditCase_(U);
  var lane = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; };
  var cmp = A.filedCmp = [];   // 「신고와 맞대기」 탭 줄: [항목, 신고 값, 통장에서 찾은 값, 차이, 근거, 줄들]
  var near = function (a, b, pct) { return a != null && b != null && Math.abs(a - b) <= Math.max(10000, Math.abs(b) * (pct || 0.01)); };
  var markRow = function (r, memo) { if (!r) return; r.fdMemo = (r.fdMemo ? r.fdMemo + ' · ' : '') + memo; };
  var who = function (r) { return r.party ? r.party.이름 : r.best ? r.best.raw : ''; };
  // 상속개시일 통장 잔액(계좌마다 그날까지 마지막 잔액)
  var balAt = function (a) { if (!B.D) return null; var L = a.rows.filter(function (r) { return r.d <= B.D; }).sort(function (p, q) { return p.d < q.d ? -1 : p.d > q.d ? 1 : (p.t || '') < (q.t || '') ? -1 : 1; }); if (!L.length) return null; var z = L[L.length - 1]; return z.bal != null ? z.bal : null; };
  if (F) {
    // E1·E2 — 신고 금융재산 줄(재산종류코드 11·금융 이름)과 통장 계좌
    if (!(F.재산 || []).length) cmp.push(['부표 1 상속받은 총재산명세', '', '', '', '신고서 재산 줄을 글자로 읽지 못함(스캔 모양이라 칸이 흩어짐) — 원본 확인 [확인 필요]', []]);
    var fin = (F.재산 || []).filter(function (p) { return p.코드 === '11' || /은행|금고|신협|농협|축협|우체국|증권|투자|생명|화재|보험|저축/.test(p.이름); });
    var kindOf = function (p) { return /생명|화재|보험|손해/.test(p.이름) ? '보험' : /증권|투자/.test(p.이름) ? '증권' : '예금'; };
    var accts = A.accts.filter(function (a) { return a.own; }).map(function (a) { return { a: a, bal: balAt(a), used: false }; });
    // 짝 차례: ① 계좌번호 ② 같은 기관·개시일 잔액이 꼭 같음 ③ 같은 기관·1만원 또는 1% 안(여럿이면 가장 가까운 계좌) — 계획서 ㉡
    var pairs = fin.map(function (p) { return { p: p, m: null, kind: kindOf(p) }; });
    var take = function (q, m) { if (m) { m.used = true; q.m = m; } };
    pairs.forEach(function (q) { var dg = String(q.p.계좌 || '').replace(/\D/g, ''); if (dg.length >= 8) take(q, accts.filter(function (x) { return !x.used && finRvAcctLike_(x.a.dg || x.a.acct, dg); })[0]); });
    [0.5, null].forEach(function (tol) {
      pairs.forEach(function (q) {
        if (q.m || q.kind !== '예금') return; var org = finOrgNorm_(q.p.이름);
        take(q, accts.filter(function (x) { return !x.used && x.bal != null && finOrgNorm_(x.a.org) === org && (tol != null ? Math.abs(x.bal - q.p.금액) <= tol : near(x.bal, q.p.금액, 0.01)); }).sort(function (x, y) { return Math.abs(x.bal - q.p.금액) - Math.abs(y.bal - q.p.금액); })[0]);
      });
    });
    pairs.forEach(function (q) {
      var p = q.p, m = q.m, diff = m && m.bal != null ? m.bal - p.금액 : null;
      cmp.push(['E1 금융재산 — ' + p.이름 + (p.계좌 ? ' ' + p.계좌 : ''), p.금액, m ? (m.bal == null ? '(개시일 잔액 없음)' : m.bal) : q.kind === '예금' ? '(거래내역 없음)' : '(' + q.kind + ' — 통장 아님)', diff == null ? '' : diff, m ? '통장 ' + m.a.acct + (String(p.계좌 || '').replace(/\D/g, '').length >= 8 && finRvAcctLike_(m.a.dg || m.a.acct, p.계좌) ? '(계좌번호로 짝)' : '(같은 기관·개시일 잔액으로 짝 — [확인 필요] 같은 계좌인지)') : '', []]);
      if (audit && m && diff != null && Math.abs(diff) >= T.목록기준) fl('E1', 'fin:' + (p.계좌 || p.이름) + ':' + p.금액, { 갈래: 'E 신고와 다른 곳', 짚을것: p.이름 + ' — 신고 ' + finRvWon_(p.금액) + '원 · 상속개시일 통장 잔액 ' + finRvWon_(m.bal) + '원', 날짜: B.D, 금액: Math.abs(diff), 상대: m.a.acct, 까닭: '신고한 금융재산과 상속개시일 잔액이 다르다 — 과세관청은 개시일 잔액을 조회로 안다', 준비: '개시일 잔액증명·신고 평가 근거' });
      if (!m && audit && q.kind !== '보험') fl('E2', 'filed:' + (p.계좌 || p.이름) + ':' + p.금액, { 갈래: 'E 신고와 다른 곳', 짚을것: p.이름 + (p.계좌 ? ' ' + p.계좌 : '') + ' — 신고에 있으나 거래내역이 없음', 날짜: '', 금액: p.금액, 상대: p.이름, 까닭: '신고한 ' + (q.kind === '증권' ? '증권 계좌' : '계좌') + '의 10년 거래내역이 없으면 그 계좌로 오간 돈을 볼 수 없다', 준비: p.이름 + ' 거래내역(10년)', want: { 무엇: p.이름 + (p.계좌 ? ' ' + p.계좌 : '') + ' 거래내역(10년)', 왜: '신고서 금융재산에 있음' } });
    });
    accts.forEach(function (x) {
      if (!fin.length) return; // 신고서 재산 줄을 못 읽었으면 「신고에 없음」이라고 말할 수 없음
      if (x.used || x.bal == null || Math.abs(x.bal) < T.목록기준) return;
      cmp.push(['E2 통장에만 있는 계좌 — ' + x.a.acct, '', x.bal, x.bal, '신고서 금융재산에 같은 기관·금액 줄 없음', []]);
      if (audit) fl('E2', 'acct:' + x.a.acct, { 갈래: 'E 신고와 다른 곳', 짚을것: x.a.acct + ' — 상속개시일 잔액 ' + finRvWon_(x.bal) + '원이 신고서에 없음', 날짜: B.D, 금액: x.bal, 상대: x.a.acct, 까닭: '상속개시일 잔액은 상속재산 — 신고에서 빠졌거나 다른 이름·번호로 적혔는지', 준비: '신고서 금융재산 명세·개시일 잔액증명' });
    });
    if (F.금융재산합계 != null) { var tot = accts.reduce(function (s, x) { return s + (x.bal || 0); }, 0); cmp.push(['금융재산 합계(금융재산 상속공제 신고서 ①)', F.금융재산합계, tot, tot - F.금융재산합계, '통장 쪽은 이 시트에 있는 피상속인 계좌의 개시일 잔액 합(보험·증권 빠짐)', []]); }
    // E3 — 신고 사전증여(§13 가산, 받은 사람) ↔ 통장에서 간 돈(사전증여 셈)
    var g13 = {}; (F.상속인 || []).forEach(function (h) { if (h.가산증여) g13[finRvNorm_(h.이름)] = h.가산증여; });
    var cg = F.과세가액계산 || {}; cmp.push(['㉖ 가산하는 증여재산가액(§13) 합계', cg.가산증여 == null ? '' : cg.가산증여, A.s13.reduce(function (s, x) { return s + Math.max(0, x.순액 - (x.사회통념 || 0)); }, 0), '', '통장 쪽은 「사전증여(§13)」 셈의 나머지 순액 합(증여인지는 판단 전)', []]);
    A.s13.forEach(function (s) {
      var known = (F.상속인 || []).length > 0, nm = finRvNorm_(s.x.이름), dec = g13[nm] || 0, rest = s.순액 - (s.사회통념 || 0);
      if (!s.나감 && !s.들어옴) return;
      cmp.push(['E3 사전증여 — ' + s.x.이름 + '(' + lane(s.x) + ')', known ? dec : '', rest, known ? rest - dec : '', s.yrs + '년 안 나감 ' + finRvWon_(s.나감) + ' · 들어옴 ' + finRvWon_(s.들어옴), []]);
      if (audit && known && rest - dec >= T.큰돈) fl('E3', 'gift:' + s.x.이름, { 갈래: 'E 신고와 다른 곳', 짚을것: s.x.이름 + '에게 간 돈 — 신고 사전증여 ' + finRvWon_(dec) + '원 · 통장 순액 ' + finRvWon_(rest) + '원', 날짜: '', 금액: rest - dec, 상대: s.x.이름, 까닭: '신고하지 않은 사전증여로 볼 수 있다(§13) — 대여·생활비·자기 돈 왕복인지', 준비: '그 돈의 성격(차용증·쓰임)', rows: R.filter(function (r) { return r.party === s.x && r.out > 0 && finRvBefore_(r, B, s.yrs); }).slice(0, 200) });
    });
    // E4 — 신고 채무(개인 채권자) ↔ 그날 들어온 돈·갚은 흔적
    (F.채무 || []).forEach(function (c) {
      if (!c.개인) { cmp.push(['E4 채무 — ' + c.채권자 + '(' + (c.종류 || '') + ')', c.금액, '', '', '금융채무 — 금융재산 상속공제 신고서와 같이 봄', []]); return; }
      var inn = R.filter(function (r) { return r.own && r.in > 0 && c.발생 && Math.abs(finRvDays_(c.발생, r.d)) <= 5 && (near(r.in, c.금액, 0.01) || finTgNameNear_(who(r), c.채권자)); });
      var back = R.filter(function (r) { return r.own && r.out > 0 && c.발생 && r.d >= c.발생 && (who(r) && finTgNameNear_(who(r), c.채권자)); });
      var inSum = inn.reduce(function (s, r) { return s + r.in; }, 0), backSum = back.reduce(function (s, r) { return s + r.out; }, 0);
      cmp.push(['E4 채무 — ' + c.채권자 + '(' + (c.종류 || '개인') + ', ' + c.발생 + ')', c.금액, inSum, inSum - (c.금액 || 0), '그날 앞뒤 5일 들어온 돈 ' + inn.length + '줄 · 그 뒤 채권자에게 나간 돈 ' + finRvWon_(backSum) + '원', inn.concat(back)]);
      inn.forEach(function (r) { markRow(r, '신고 채무 ' + c.채권자 + ' ' + finRvWon_(c.금액) + '원(부표 3)'); });
      if (audit) fl('E4', 'debt:' + c.채권자 + ':' + c.발생, { 갈래: 'E 신고와 다른 곳', 짚을것: '신고 채무 ' + c.채권자 + ' ' + finRvWon_(c.금액) + '원(' + c.발생 + ') — ' + (inn.length ? '그날 앞뒤 들어온 돈 ' + finRvWon_(inSum) + '원' : '그날 앞뒤 들어온 돈 없음'), 날짜: c.발생, 금액: c.금액, 상대: c.채권자, 까닭: '개인에게 진 채무(특히 상속인)는 빌린 돈이 실제로 들어왔는지·이자·갚은 흔적·남은 원금을 본다(§14 채무 공제)' + (backSum ? ' — 그 뒤 채권자에게 나간 돈 ' + finRvWon_(backSum) + '원' : ''), 준비: '차용증·이자 지급·남은 원금 근거', rows: inn.concat(back) });
    });
    // E6 — 신고 장례비 ↔ 통장
    (F.장례 || []).forEach(function (p) { var L = R.filter(function (r) { return r.fdFuneral === p; }); cmp.push(['E6 장례비 — ' + p.지급처 + '(' + p.내역 + ')', p.금액, L.reduce(function (s, r) { return s + r.out; }, 0), '', L.length ? '피상속인 통장에서 나감 ' + L.length + '줄 — 성격 「장례비」' : '피상속인 통장에서 나간 줄 없음(상속인이 낸 것일 수 있음)', L]); });
    // E7 — 신고 처분재산 산입(⑪) ↔ 우리 셈 추정상속
    A.s15.forEach(function (s) {
      cmp.push(['E7 추정상속 ' + s.y + '년 — 신고 ⑪ 처분재산 등 산입액 ↔ 우리 셈 추정액', cg.처분재산산입 == null ? '' : cg.처분재산산입, s.추정, cg.처분재산산입 == null ? '' : s.추정 - cg.처분재산산입, '순인출 ' + finRvWon_(s.순) + ' · 미소명 ' + finRvWon_(s.미소명) + '(「추정상속(§15)」 탭)', []]);
    });
    var s2 = A.s15[1]; if (audit && s2 && s2.추정 > 0 && s2.추정 - (cg.처분재산산입 || 0) >= T.큰돈) fl('E7', 'est', { 갈래: 'E 신고와 다른 곳', 짚을것: '신고 처분재산 등 산입액 ' + finRvWon_(cg.처분재산산입 || 0) + '원 · 우리 셈 2년 추정액 ' + finRvWon_(s2.추정) + '원', 날짜: B.D ? finRvAddY_(B.D, -2) + ' ~ ' + B.D : '', 금액: s2.추정 - (cg.처분재산산입 || 0), 까닭: '과세관청은 2년 안 인출을 같은 방식으로 셈한다(§15) — 소명되지 않은 만큼이 추가 과세', 준비: '「추정상속(§15)」 탭 줄별 쓰임' });
    // E8 — 신고 상속인 ↔ 분석대상자
    var hs = (F.상속인 || []).map(function (h) { return h.이름; }), ours = A.rels.filter(function (x) { return lane(x) === '상속인'; }).map(function (x) { return x.이름; });
    if (hs.length) cmp.push(['E8 상속인', hs.join(' · '), ours.join(' · '), '', (F.상속인 || []).map(function (h) { return h.이름 + '(' + h.관계 + ', 법정 ' + h.법정지분 + ')'; }).join(' · '), []]);
    var miss = hs.filter(function (n) { return !ours.some(function (o) { return finTgNameNear_(o, n); }); }), extra = ours.filter(function (o) { return !hs.some(function (n) { return finTgNameNear_(o, n); }); });
    if (audit && hs.length && (miss.length || extra.length)) fl('E8', 'heirs', { 갈래: 'E 신고와 다른 곳', 짚을것: '상속인이 신고서와 분석대상자에서 다름' + (miss.length ? ' — 신고에만: ' + miss.join('·') : '') + (extra.length ? ' — 분석에만: ' + extra.join('·') : ''), 날짜: '', 금액: null, 까닭: '상속인(10년 합산)과 그 밖(5년)이 갈리면 사전증여 셈이 달라진다', 준비: '가족관계증명서·상속포기 여부' });
  }
  // F — 조사청이 묻는 곳
  if (AU) {
    var replyOf = function (r) { var hits = []; (AU.소명 || []).forEach(function (x) { (x.줄 || []).forEach(function (z) { if (z.날짜 === r.d && near(r.amt, z.금액, 0.001)) hits.push({ 차수: x.차수, 초안: x.초안, 글: z.글, from: x.from }); }); }); return hits; };
    var stateOf = function (rows, round) {
      var hs2 = []; rows.forEach(function (r) { replyOf(r).forEach(function (h) { hs2.push(h); }); });
      if (!hs2.length) return '';
      var mx = hs2.reduce(function (m, h) { return Math.max(m, h.차수 || 0); }, 0), dr = hs2.some(function (h) { return h.초안 && (h.차수 || 0) === mx; });
      if (round && mx && mx < round) return '다시 요청됨(' + round + '차)';
      return '소명 냄(' + (mx ? mx + '차' : '') + (dr ? ' 초안' : '') + ')';
    };
    // 이미 낸 소명 줄 → 거래 줄 메모(GAS)
    R.forEach(function (r) { if (!r.own || !r.amt) return; replyOf(r).forEach(function (h) { markRow(r, (h.차수 ? h.차수 + '차 ' : '') + '소명' + (h.초안 ? '(초안)' : '') + ': ' + (h.글 || h.from)); }); });
    (AU.안내 || []).forEach(function (N) {
      (N.항목 || []).forEach(function (it, ix) {
        if (it.종류 === '이체') {
          var L = R.filter(function (r) { return r.own && r.out > 0 && it.날짜 && Math.abs(finRvDays_(it.날짜, r.d)) <= 2 && (!it.금액 || near(r.out, it.금액, 0.001)); });
          L.forEach(function (r) { markRow(r, '조사청 ' + (N.차수 ? N.차수 + '차 ' : '') + '안내: ' + it.글.slice(0, 40)); });
          var st = stateOf(L, N.차수);
          fl('F1', 'tx:' + it.날짜 + ':' + (it.금액 || ''), { 갈래: 'F 조사청이 묻는 곳', 짚을것: (N.차수 ? N.차수 + '차 ' : '') + '안내 — ' + it.날짜 + ' ' + (it.금액 ? finRvWon_(it.금액) + '원 ' : '') + '이체' + (L.length ? '' : '(통장에서 그 줄을 못 찾음)'), 날짜: it.날짜, 금액: it.금액, 상대: L.length ? who(L[0]) : '', 까닭: '조사청 글: ' + it.글.slice(0, 120), 준비: '받은 사람·돈의 성격(증여·대여·생활비) 근거', rows: L, fdState: st, fdFrom: N.from, want: L.length ? null : { 무엇: it.날짜 + ' ' + (it.금액 ? finRvWon_(it.금액) + '원 ' : '') + '이체가 나간 피상속인 계좌의 그날 앞뒤 거래내역', 왜: '조사청이 물은 거래인데 이 시트 계좌에 그 줄이 없음' } });
        } else if (it.종류 === '처분') {
          var span = it.날짜 ? [finRvAddD_(it.날짜, -60), finRvAddD_(it.날짜, 400)] : null;
          // 매수인 이름이 통장 글자에 있거나(산림청은 소속 국유림관리소 이름으로 찍힘 — 11-26 실제 사건 「춘천국유림관리소」) 금액이 같은 입금
          var buyerRe = it.상대 ? new RegExp(/산림청/.test(it.상대) ? '산림청|국유림|산림' : finRvNorm_(it.상대).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : null;
          var Lin = R.filter(function (r) { return r.own && r.in > 0 && span && r.d >= span[0] && r.d <= span[1] && ((buyerRe && buyerRe.test(finRvNorm_(r.txt || ''))) || (it.금액 && near(r.in, it.금액, 0.001))); });
          var inSum = Lin.reduce(function (s, r) { return s + r.in; }, 0), first = Lin.length ? Lin.reduce(function (m, r) { return r.d < m ? r.d : m; }, Lin[0].d) : '';
          var Lout = first ? R.filter(function (r) { return r.own && r.out >= T.큰돈 && !r.inner && r.d >= first && r.d <= finRvAddD_(first, 90); }) : [];
          Lin.forEach(function (r) { markRow(r, '조사청 처분재산 확인요청: ' + (it.지번 || '') + ' 대금'); });
          var cgv = F && F.과세가액계산 ? F.과세가액계산.처분재산산입 : null;
          fl('F2', 'sale:' + (it.지번 || it.금액) + ':' + it.날짜, { 갈래: 'F 조사청이 묻는 곳', 짚을것: (N.차수 ? N.차수 + '차 ' : '') + '안내 — 처분재산 ' + (it.지번 || '') + ' ' + (it.금액 ? finRvWon_(it.금액) + '원' : '') + (it.상대 ? '(' + it.상대 + ')' : '') + ' · 통장에 들어온 돈 ' + finRvWon_(inSum) + '원(' + Lin.length + '줄)', 날짜: it.날짜, 금액: it.금액 || inSum, 상대: it.상대, 까닭: '매각대금 입금내역과 사용처를 묻는다(§15 재산 종류 ② 부동산)' + (cgv != null ? ' — 신고 ⑪ 처분재산 등 산입액 ' + finRvWon_(cgv) + '원' : '') + (Lout.length ? ' · 들어온 뒤 90일 안 큰 출금 ' + Lout.length + '줄 ' + finRvWon_(Lout.reduce(function (s, r) { return s + r.out; }, 0)) + '원' : ''), 준비: '매매계약서·대금 받은 계좌·쓰임', rows: Lin.concat(Lout), fdState: stateOf(Lin.concat(Lout), N.차수), fdFrom: N.from });
          if (F) cmp.push(['E5 처분재산 — ' + (it.지번 || '') + (it.상대 ? '(' + it.상대 + ')' : ''), it.금액, inSum, inSum - (it.금액 || 0), '조사청 안내 「' + N.from + '」 · 신고 ⑪ ' + (cgv == null ? '[확인 필요]' : finRvWon_(cgv) + '원'), Lin]);
        }
      });
    });
    // 등기부로 안 처분(2년 안)인데 조사청 안내에 없는 것 → E5
    ((U.facts || {}).부동산 || []).forEach(function (p) {
      if (p.종류 !== '처분' || !B.D || p.날짜 < finRvAddY_(B.D, -2) || p.날짜 > B.D) return;
      if ((AU.안내 || []).some(function (N) { return (N.항목 || []).some(function (it) { return it.종류 === '처분' && it.금액 && p.금액 && near(it.금액, p.금액, 0.01); }); })) return;
      var Lp = R.filter(function (r) { return r.own && r.in > 0 && Math.abs(finRvDays_(p.날짜, r.d)) <= 120 && ((p.상대 || []).some(function (w) { return finRvNorm_(r.txt || '').indexOf(finRvNorm_(w)) !== -1; }) || (p.금액 && near(r.in, p.금액, 0.01))); });
      if (audit) fl('E5', 'sale:' + p.날짜 + ':' + (p.금액 || ''), { 갈래: 'E 신고와 다른 곳', 짚을것: '2년 안 처분 ' + p.부동산 + ' ' + p.날짜 + (p.금액 ? ' ' + finRvWon_(p.금액) + '원' : '') + ' — 들어온 돈 ' + Lp.length + '줄', 날짜: p.날짜, 금액: p.금액, 상대: (p.상대 || []).join('·'), 까닭: '처분재산은 §15 재산 종류 ② — 신고 ⑪ ' + (F && F.과세가액계산 ? finRvWon_(F.과세가액계산.처분재산산입) + '원' : '[확인 필요]'), 준비: '매매계약서·대금 쓰임', rows: Lp });
    });
    // F3 — 조사관 지정 거래 표 줄마다 거래 줄을 찾음(계좌 끝자리·날짜·금액)
    var used = {};
    A.fdDesig = (AU.지정 || []).map(function (z, ix) {
      var dg = String(z.계좌 || '').replace(/\D/g, ''), amt = z.지급 || z.입금;
      var cand = R.filter(function (r) { return r.own && r.d === z.날짜 && !used[r.k] && (z.지급 ? near(r.out, z.지급, 0.0001) : near(r.in, z.입금, 0.0001)); });
      if (dg.length >= 6) { var c2 = cand.filter(function (r) { return finRvAcctLike_(r.dg || r.acct, dg); }); if (c2.length) cand = c2; }
      var r0 = cand[0] || null; if (r0) { used[r0.k] = 1; markRow(r0, '조사청 지정 거래' + (z.사용처 ? ' — 지정 표 사용처: ' + String(z.사용처).replace(/\s+/g, ' ').slice(0, 80) : '')); r0.fdDesig = z; }
      var st = r0 ? stateOf([r0], 0) : '';
      fl('F3', 'desig:' + (dg.slice(-6) || z.은행) + ':' + z.날짜 + ':' + amt, { 갈래: 'F 조사청이 묻는 곳', 짚을것: '조사청 지정 거래 — ' + z.은행 + ' ' + z.날짜 + ' ' + (z.지급 ? '지급 ' : '입금 ') + finRvWon_(amt) + '원' + (z.내용 ? ' · ' + z.내용 : '') + (r0 ? '' : '(이 시트 거래에 없음)'), 날짜: z.날짜, 금액: amt, 상대: z.내용 || '', 까닭: '조사관이 사용처를 적어 내라고 지정한 거래(「' + z.from + '」)', 준비: r0 ? '거래 탭 그 줄 「소명 ✎」에 사용처, 「메모 ✎」에 근거서류 — 「조사청 제출용」 탭에 같은 칸 차례로 모임' : z.은행 + ' ' + z.계좌 + ' 거래내역', rows: r0 ? [r0] : [], fdState: st, fdFrom: z.from, want: r0 ? null : { 무엇: z.은행 + ' ' + z.계좌 + ' 거래내역(조사청 지정 거래 ' + z.날짜 + ' 포함)', 왜: '조사관 지정 거래인데 이 시트에 그 계좌 자료가 없음' } });
      return { z: z, r: r0 };
    });
  }
}

// ---------- 시트 — 「신고와 맞대기」·「조사청 제출용」 탭(없으면 지움) ----------
function finFdWrite_(ss, A, U) {
  var gone = function (n) { var o = ss.getSheetByName(n); if (o) try { ss.deleteSheet(o); } catch (e) {} };
  var lg = ss.getSheetByName('거래'), gid = lg ? lg.getSheetId() : null;
  var link = function (r) { return gid != null && r ? '=HYPERLINK("#gid=' + gid + '&range=A' + (r.i + 2) + '","거래 ' + (r.i + 2) + '줄 ›")' : ''; };
  if (U.filed && (A.filedCmp || []).length) {
    var F = U.filed, rows = [], links = [];
    rows.push(['■ 신고서: 「' + F.from + '」' + (F.D ? ' · 상속개시일 ' + F.D : '') + (F.피상속인 ? ' · 피상속인 ' + F.피상속인 : '') + (F.신고구분 ? ' · ' + F.신고구분 : '') + (F.과세가액 ? ' · 과세가액 ' + finRvWon_(F.과세가액) : '') + (F.상속공제 ? ' · 상속공제 ' + finRvWon_(F.상속공제) : ''), '', '', '', '', '']);
    A.filedCmp.forEach(function (c) { rows.push([c[0], c[1], c[2], c[3], c[4], '']); var r0 = (c[5] || [])[0]; if (r0) links.push({ row: rows.length + 1, col: 5, f: link(r0) }); });
    finRvTab_(ss, '신고와 맞대기', ['항목', '신고 값', '통장에서 찾은 값', '차이(통장 − 신고)', '근거·설명', '거래 줄'], rows, { money: [1, 2, 3], links: links.filter(function (L) { return L.f; }), note: '이미 낸 상속세 신고서(부표 1·2·3·금융재산 상속공제 신고서)를 GAS가 칸 번호로 읽어 통장 분석과 맞댄 표입니다(0원). 짝이 「같은 기관·개시일 잔액으로 짝」인 줄은 같은 계좌인지 확인이 필요합니다. 신고와 다른 곳은 짚을 곳 E에 올라갑니다(조사·경정·불복 사건). 판단은 세무사님.' });
  } else gone('신고와 맞대기');
  var DS = A.fdDesig || [];
  if (DS.length) {
    var H = (DS[0].z.머리 || ['은행', '계좌번호', '계좌주', '거래일자', '구분', '지급금액', '입금금액', '내용', '처리점', '거래상대방은행', '상대계좌번호', '사용처', '근거서류']).map(function (h) { return String(h || '').trim(); });
    var iU = H.findIndex(function (h) { return /^사용처/.test(h.replace(/\s/g, '')); }), iG = H.findIndex(function (h) { return /^근거/.test(h.replace(/\s/g, '')); }), iD = H.findIndex(function (h) { return /거래일자|^일자$|거래일$/.test(h.replace(/\s/g, '')); });
    var whoU = [], links2 = [], outRows = DS.map(function (d, ix) {
      var r = d.r, o = r ? (U.rows[r.k] || {}) : {}, row = (d.z.원본 || []).slice(0, H.length); while (row.length < H.length) row.push('');
      var us = finCellUser_(o.소명액), nx = r ? finNexV_(U, 'row:' + r.k + ':소명') : null, um = finCellUser_(o.메모), nm = r ? finNexV_(U, 'row:' + r.k + ':메모') : null;
      var use = us ? { t: us, w: 'user' } : nx ? { t: nx.v, w: 'nex' } : d.z.사용처 ? { t: d.z.사용처, w: 'src' } : r && r.smWhy ? { t: r.smWhy, w: 'gas' } : { t: '', w: '' };
      if (iU >= 0) row[iU] = use.t; if (iG >= 0) row[iG] = um || (nm ? nm.v : '') || d.z.근거 || '';
      if (iD >= 0) row[iD] = d.z.날짜; // 엑셀 날짜 칸(일련번호·시각 붙은 글)은 그날로
      whoU.push(use.w === 'src' ? 'user' : use.w);
      if (r) links2.push({ row: ix + 2, col: H.length, f: link(r) });
      return row.concat([r ? '' : '이 시트 거래에 없음 — 받을 자료', use.w === 'user' ? '세무사님' : use.w === 'nex' ? '넥스(잠정)' : use.w === 'src' ? '지정 표에 적힌 것' : use.w === 'gas' ? 'GAS 자동소명 까닭' : '']);
    });
    var moneyCols = H.map(function (h, i) { return /지급|입금|출금|금액/.test(String(h).replace(/\s/g, '')) ? i : -1; }).filter(function (i) { return i >= 0; });
    finRvTab_(ss, '조사청 제출용', H.concat(['거래 줄', '사용처는 누가']), outRows, { money: moneyCols, text: H.map(function (h, i) { return /계좌/.test(h) ? i : -1; }).filter(function (i) { return i >= 0; }), links: links2.filter(function (L) { return L.f; }), who: iU >= 0 ? [{ col: iU, whos: whoU }] : [], note: '조사관이 보낸 지정 거래 표와 같은 칸 차례입니다(원래 엑셀 파일은 고치지 않음). 사용처 = 거래 탭 그 줄 「소명 ✎」(세무사님 > 넥스 > 지정 표에 적힌 것 > GAS 자동소명 까닭), 근거서류 = 「메모 ✎」. 고치실 때는 거래 탭에서 — 이 탭은 다음 셈에 새로 씁니다. 제출할 엑셀은 이 탭을 내려받으십시오.' });
  } else gone('조사청 제출용');
}

// ---------- 보고서 두 절(FinReport.js가 부름) ----------
function finFdReport_(A, U) {
  var s = [], F = U.filed, AU = U.audit;
  if (AU) {
    s.push('## 조사청이 짚은 것·소명 현황');
    (AU.안내 || []).forEach(function (N) { s.push('- 조사청 안내 「' + N.from + '」' + (N.차수 ? ' (' + N.차수 + '차)' : '') + (N.조사관 ? ' · ' + N.조사관 : '') + ' — 항목 ' + (N.항목 || []).length + '개'); });
    (AU.소명 || []).forEach(function (x) { s.push('- 이미 낸 소명 「' + x.from + '」' + (x.차수 ? ' (' + x.차수 + '차' + (x.초안 ? ' 초안' : '') + ')' : x.초안 ? ' (초안)' : '') + ' — 날짜·금액 단서 ' + (x.줄 || []).length + '곳'); });
    if ((AU.지정 || []).length) s.push('- 조사관 지정 거래 ' + AU.지정.length + '줄 — 거래 탭에서 찾음 ' + (A.fdDesig || []).filter(function (d) { return d.r; }).length + '줄 · 시트 「조사청 제출용」 탭');
    var FF = A.flags.filter(function (f) { return f.번호.charAt(0) === 'F'; });
    s.push(finRpTable_(['번호', '조사청이 묻는 것', '날짜', '금액', '상태'], FF.map(function (f) { return [f.번호, f.짚을것, f.날짜 || '', finRpMoney_(f.금액), f.상태 || (f.상태넥스 ? f.상태넥스 + '(넥스 답)' : f.상태답안 ? f.상태답안 + '(GAS 답)' : '확인 전')]; })));
    s.push('');
  }
  if (F && (A.filedCmp || []).length) {
    s.push('## 신고와 맞대기');
    s.push('- 신고서 「' + F.from + '」' + (F.D ? ' · 상속개시일 ' + F.D : '') + (F.과세가액 ? ' · 과세가액 ' + finRvWon_(F.과세가액) + '원' : '') + ' — GAS가 서식 칸 번호로 읽음(짝은 [확인 필요]가 붙은 줄을 확인)');
    s.push(finRpTable_(['항목', '신고 값', '통장에서 찾은 값', '차이(통장 − 신고)', '근거'], A.filedCmp.map(function (c) { return [c[0], typeof c[1] === 'number' ? finRpMoney_(c[1]) : c[1], typeof c[2] === 'number' ? finRpMoney_(c[2]) : c[2], typeof c[3] === 'number' ? finRpMoney_(c[3]) : c[3], String(c[4] || '').slice(0, 100)]; })));
    var EE = A.flags.filter(function (f) { return f.번호.charAt(0) === 'E'; });
    if (EE.length) { s.push('- 신고와 다른 곳(짚을 곳 E) ' + EE.length + '곳:'); EE.slice(0, 20).forEach(function (f) { s.push('  - ' + f.번호 + ' ' + f.짚을것 + (f.금액 ? ' · 차이 ' + finRvWon_(f.금액) + '원' : '')); }); }
    s.push('');
  }
  return s.join('\n');
}

// ============================================================
// [2026.11.24] 금융거래 2단계 — 사전증여·추정상속재산 선제 검토(과세관청이 볼 것을 먼저 추려냄)
// ------------------------------------------------------------
// 세무사님 11-24 「권장대로 하자」 — 계획서 docs/_기록/금융거래_2단계_분석_계획서_20261124.html(둘째 판)
//  "핵심은 과세관청에서 납세자가 제시하지 않은 금융자료가지 망라하여 사전증여 여부와 추정상속 여부를 검토하는 것을 선제적으로 검토하는 것이다"
//  "기존에 내가 검토하던 형식을 그대로 답습하려고 하지는 마라 … 중요한 것은 검토방법이나 검토로직이다"
//  "완성되기 전에는 내가 수동분석을 병행할 수 있도록 해야 하고, 수동분석하는 것을 수시로 분석시스템에 업데이트 해야 한다"
//
//  · 1단계가 만든 합친 시트(금융거래_통합_○○)를 읽어 같은 시트에 2단계 칸·탭을 더한다(GAS, AI 0원).
//    순서(계획서 4절): 전체 잔액 → 안에서 옮김 지우기 → 바깥 흐름 → 상대 밝히기(관련인) → 한 건으로 묶기 → 성격 후보 → 기간·기준 → 짚을 곳 A~D
//  · 세무사님 칸(✎)은 사건 폴더 「_금융거래_검토.json」(보관)이 원본이고 시트는 고치시는 자리 — 거래 열쇠로 보관했다가 다시 합쳐도 다시 붙인다.
//    GAS는 ✎ 칸을 덮어쓰지 않는다(빈 칸에 세무사님 엑셀 판단을 옮겨 넣는 것만).
//    [2026.11.26] 칸 하나(FinCell.js) — GAS 답은 파랑 「GAS · 」, 넥스 답은 보라 「넥스 · 」, 세무사님은 검정. 세무사님 값이 없을 때만 넥스·GAS 답을 그 칸에 보임
//  · 판단(증여·대여·소명·특수관계)은 세무사님 몫. GAS는 후보·까닭·합계만. 성씨만 같은 것은 맞춤으로 치지 않는다.
//  · 언제: 1분 틱(job 서버 FinProxy.js → fin_merge_auto)이 1단계를 본 뒤 여기로 — 시트를 세무사님이 고치셨거나(파일 수정 시각),
//    1단계가 다시 썼거나, 이 규칙 판(FIN_RV_VER_)·가족 지도가 바뀌었을 때만 다시 셈. 셈 결과가 같으면 시트를 다시 쓰지 않는다.
// ============================================================
var FIN_RV_VER_ = '2026-12-25b';   // 12-23 「안에서 옮김」을 글자째 성격·넥스 답(row:·nw:)으로도 정함(S-0186·0187) / 이전: 11-27 시트 쓰는 법 — 「여쭐 것」 맨 앞·쓰는 법 줄·차례 번호·탭 색(정하실 곳 노랑·결과 파랑·GAS 관리 회색)·✎ 머리 노랑 걷음 / 이전: 11-26 조사 사건 — 신고서·조사청 서류와 맞대기(짚을 곳 E·F, 「신고와 맞대기」·「조사청 제출용」 탭 — FinFiled.js). 앞 판 b: 칸 하나·여쭐 것 확정·넥스 답
var FIN_RV_FILE_ = '_금융거래_검토.json';
var FIN_RV_DEF_ = { 큰돈: 10000000, 현금쪼갬합계: 10000000, 현금쪼갬일: 3, 자주횟수: 3, 자주합계: 10000000, 목록기준: 1000000, 직전일: 90, 경조한번: 1000000 };
var FIN_RV_LANES_ = ['상속인', '상속인 아닌 가족·친척', '특수관계 법인', '세입자', '임대인', '매수인', '매도인', '공사·용역 업체', '그 밖 거래처', '금융기관·보험', '병원·요양', '공과금·세금', '생활 결제처', '피상속인 본인', '그 밖'];
var FIN_RV_FAMILY_ = /^(상속인|상속인 아닌 가족·친척|특수관계 법인)$/;
var FIN_RV_NOT_PARTY_ = /^(금융기관·보험|병원·요양|공과금·세금|피상속인 본인)$/;
var FIN_RV_NATURES_ = ['안에서 옮김', '바깥 — 안에서 옮김 아님', '대여', '대여 회수', '차입', '차입 상환', '이자 지급', '이자 수입', '월세', '보증금 받음', '보증금 돌려줌', '매각대금', '취득대금', '생계비', '가족비', '경조비', '종교활동비', '장례비', '생활비', '주거비(수리·중개 등)', '회비·모임', '병원비', '세금', '공과금·관리비', '카드대금', '보험료', '보험금', '연금·급여 수입', '현금 인출', '현금 입금', '수표', '외화 환전(본인 외화 자산)', '해외송금', '해지·만기', '사전증여 의심', '자기 돈 왕복', '용도 모름'];
var FIN_RV_JUDGE_ = ['대여(채권 남음)', '사전증여', '생계비', '가족비', '경조비', '종교활동비', '자기 돈 왕복', '정상 거래', '미소명', '모름'];
var FIN_RV_STATE_ = ['확인 전', '물음 보냄', '답 받음', '소명 됨', '소명 안 됨', '해당 없음'];
var FIN_RV_MEAN_ = ['상대', '성격', '묶음', '소명액', '메모', '가져오지 않음'];
// 거래 탭에 2단계가 더하는 칸 — GAS 칸 / 세무사님 칸(✎) / 넥스 칸
var FIN_RV_GAS_COLS_ = ['전체 잔액', '기간', '흐름', '맞춘 까닭', '짚임'];
// [2026.11.26] 칸 하나 — 옛 GAS 칸·넥스 의견 칸은 ✎ 칸에 합침(거둔 뒤 시트에서 지움)
var FIN_RV_OLD_LEDGER_COLS_ = ['상대(GAS)', '성격(GAS)', '묶음(GAS)', '넥스 의견'];
// [2026.11.25] 세무사님 「자동소명액, 추가소명액 필드를 둘 것이 아니라, 자동소명과 추가소명이라는 메모필드만 두어서 거기에 기재되면 소명이 되는 것으로 집계」
//  — 「자동소명(GAS)」(까닭 글)·「추가소명 ✎」(내용 글)이 적힌 줄은 그 출금이 소명된 것으로 셈. 옛 「소명액 ✎」·「추가소명액 ✎」 칸도 읽음(값 그대로)
var FIN_RV_USER_COLS_ = ['상대 ✎', '성격 ✎', '묶음 ✎', '소명 ✎', '메모 ✎'];
var FIN_RV_USER_KEY_ = { '상대 ✎': '상대', '성격 ✎': '성격', '묶음 ✎': '묶음', '소명 ✎': '소명액', '메모 ✎': '메모' };
// [2026.11.25] 세무사님 「자동소명과 추가소명을 구분하면서도 필드를 하나로」 → 「소명 ✎」 한 칸: GAS는 「자동 · 까닭」(파란 글자)을 미리 채우고,
//  세무사님이 적거나 고치신 글은 추가소명(검은 글자, GAS가 덮지 않음). 「아님」이면 소명에서 뺌
var FIN_RV_SM_COLS_ = [];
// 거래 탭에 더하는 칸 차례
var FIN_RV_LEDGER_ADD_ = FIN_RV_GAS_COLS_.concat(['상대 ✎', '성격 ✎', '묶음 ✎', '소명 ✎', '메모 ✎']);
var FIN_RV_NEX_COL_ = '넥스 의견', FIN_RV_KEY_COL_ = '열쇠';
// 2단계 탭(1단계 탭 「거래」 바로 뒤에 이 차례로)
// [2026.11.25] 분석 차례대로 — 증감분석 → 분석대상자 → 대상자별 거래 → 판정(짚을 곳·§15·§13) → 받을 자료 → 배운 것 → 기준(옛 「흐름」·「관련인」은 앞 둘로 바뀜)
var FIN_RV_TABS_ = ['여쭐 것', '신고와 맞대기', '조사청 제출용', '성격 모름 글자', '증감분석', '분석대상자', '대상자별 거래', '짚을 곳', '추정상속(§15)', '사전증여(§13)', '묶음', '받을 자료', '배운 것', '사건 기준', '엑셀 판단 가져오기'];
var FIN_RV_OLD_TABS_ = ['흐름', '관련인'];

// ---------- 글자 다듬기·맞추기(순수) ----------
var FIN_RV_GENERIC_RE_ = /^(대체|이체|현금|타행|타행이체|타행환|타행IB|타행MB|타행CD|타행SB|자동이체|자동납부|인터넷|인터넷뱅킹|인뱅|모바일|모바일뱅킹|스마트|스마트폰|스마트뱅킹|폰뱅킹|텔레뱅킹|CD|ATM|CDATM|창구|수표|자기앞|자기앞수표|이자|결산|결산이자|예금이자|해지|만기|지급|입금|출금|송금|당행|당행이체|CMS|펌뱅킹|오픈뱅킹|체크카드|전자금융|IB|MB|SB|BZ|대체입금|대체출금|현금입금|현금출금|이체입금|이체출금|기타|정상|취소|오류정정|원금|원리금|이자지급|과세|비과세|송금입금|가상계좌|무통장|무통장입금|입금이체|출금이체|일반|창구입금|창구출금|모바일입금|모바일출금|인터넷입금|인터넷출금|계좌이체|간편이체|간편송금|오픈|이월|전월이월|차기이월|이월잔액|이월금액|FB|EB|TB)$/;
function finRvNorm_(s) {
  return String(s == null ? '' : s).replace(/\(주\)|㈜|주식회사|유한회사|\(유\)|\(사\)|사단법인|재단법인/g, '').replace(/[\s()\[\]{}<>·.,\-_/\\:;'"`~!?@#$%^&+=|]/g, '').replace(/님$/, '').toUpperCase();
}
var FIN_RV_BANKONLY_RE_ = null;
function finRvGeneric_(n) {
  if (!n || n.length < 2 || /^[\d*]+$/.test(n) || FIN_RV_GENERIC_RE_.test(n)) return true;
  if (FIN_RV_BANKONLY_RE_ === null) FIN_RV_BANKONLY_RE_ = typeof FIN_BANK_RE_ !== 'undefined' ? new RegExp('^(' + FIN_BANK_RE_.source.replace(/^\(|\)$/g, '') + ')(은행)?$') : /^$/;
  return FIN_RV_BANKONLY_RE_.test(n);
}
// 가린 자리(*)를 빼고 오른쪽부터 맞대기 — 같은 자리 숫자가 6개 이상 같고 다른 자리가 없으면 같은 계좌
function finRvAcctLike_(a, b) {
  a = String(a || '').replace(/[^\d*]/g, ''); b = String(b || '').replace(/[^\d*]/g, '');
  if (!a || !b) return false;
  var n = 0, i = a.length - 1, j = b.length - 1;
  for (; i >= 0 && j >= 0; i--, j--) { var x = a.charAt(i), y = b.charAt(j); if (x === '*' || y === '*') continue; if (x !== y) return false; n++; }
  return n >= 6;
}
// 이름(가린 글자 * 허용) — 같은 길이에 * 아닌 글자가 모두 같으면 같은 사람
function finRvNameLike_(a, b) {
  a = finRvNorm_(a); b = finRvNorm_(b); if (!a || !b) return false; if (a === b) return true;
  if (a.length !== b.length || (a.indexOf('*') === -1 && b.indexOf('*') === -1)) return false;
  for (var i = 0; i < a.length; i++) { var x = a.charAt(i), y = b.charAt(i); if (x !== '*' && y !== '*' && x !== y) return false; }
  return true;
}
function finRvTexts_(r) { return [r.상대, r.내용, r.메모].map(function (s) { return { raw: String(s || '').trim(), n: finRvNorm_(s) }; }).filter(function (x) { return x.n; }); }
// 낱말 — 통장 글은 지점·은행·숫자·거래 말·이름이 한 칸에 붙어 온다(11-24 시험: 실사건 PDF 「999300 전자금융타행이체전문 김○○ 농협 5,000,000」).
//  사람·상호로 보이는 낱말만 남긴다. 앞에 붙은 은행 이름(「신한박○○」)은 떼어 낸다.
var FIN_RV_BANKPFX_RE_ = /^(신한|국민|농협|축협|우리|하나|기업|우체국|새마을|신협|수협|KB|NH|IBK|SC|씨티|카카오|토스|케이|부산|대구|경남|광주|전북|제주|산업|수출입)(?=[가-힣A-Z]{2,})/;
var FIN_RV_TOKNOT_RE_ = /이체|송금|대체|입금|출금|전문|거래|처리|자동|납부|결제|인출|분기|신규|추가|공동망|타발|당발|타행|당행|펌뱅킹|오픈뱅킹|전자금융|인터넷|모바일|스마트|텔레|창구|자기앞|수표발행|정기|해지|만기|이자|결산|원리금|상환|대출원금|정상|취소|정정|은행|저축|금고|^[A-Z]{1,3}$/;
var FIN_RV_PLACE_RE_ = /.(역|지점|영업점|우체국|출장소|지사|본부)$/;
function finRvTokens_(raw) {
  var out = [];
  // 「세종로 (0235)」·「일반업무( (2497)」처럼 점포 번호가 붙은 낱말은 거래한 지점 — 상대가 아님(11-24 시험: 실사건 국민은행 PDF)
  String(raw || '').replace(/[^\s()]+\(?\s*\(\s*\d{3,5}\s*\)/g, ' ').split(/[\s:：;,，/|·]+/).forEach(function (w) {
    var n = finRvNorm_(w); if (!n) return;
    // 앞에 붙은 은행 이름은 남은 글자가 사람 이름(한글 2~4자)일 때만 뗀다 — 「국민연금」·「신한카드」·「카카오뱅크」는 그대로
    var m = FIN_RV_BANKPFX_RE_.exec(n), rest = m ? n.slice(m[1].length) : '';
    if (m && /^[가-힣]{2,4}$/.test(rest) && !/^(연금|카드|생명|은행|저축|증권|캐피탈|보험|적금|예금|뱅크|페이|머니|화재|손해|건강|신탁|펀드|대출|이자)/.test(rest)) n = rest;
    if (n.length < 2 || /\d{3,}/.test(n) || /^\d/.test(n) || finRvGeneric_(n) || FIN_RV_TOKNOT_RE_.test(n)) return;
    if (/^(국민|신한|농협|축협|우리|하나|기업|우체국|새마을|신협|수협|씨티|카카오|토스|케이|부산|대구|경남|광주|전북|제주|산업|SC제일)은?$/.test(n)) return; // 「국민은」(잘린 은행 이름)
    if (FIN_RV_PLACE_RE_.test(n)) return;
    if (out.indexOf(n) === -1) out.push(n);
  });
  return out;
}
// 상대로 보이는 낱말 하나 — 「상대」 칸 낱말이 먼저, 없으면 내용·메모의 마지막 낱말(통장 글은 대개 상대가 끝에 옴)
function finRvParty_(r) {
  var fields = [r.상대, r.내용, r.메모];
  for (var i = 0; i < fields.length; i++) {
    var t = finRvTokens_(fields[i]); if (!t.length) continue;
    var n = i === 0 ? t[0] : t[t.length - 1];
    return { raw: n, n: n };
  }
  return null;
}
function finRvYmd_(s) {
  var t = String(s == null ? '' : s).trim(), m;
  if ((m = /^(\d{4})[-.\/년\s]+(\d{1,2})[-.\/월\s]+(\d{1,2})/.exec(t))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = /^(\d{2})[-.\/](\d{1,2})[-.\/](\d{1,2})(?!\d)/.exec(t))) return (Number(m[1]) > 50 ? '19' : '20') + m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) return m[1] + '-' + m[2] + '-' + m[3];
  return '';
}
function finRvAddY_(d, n) { if (!d) return ''; var s = (Number(d.slice(0, 4)) + n) + d.slice(4); if (s.slice(5) === '02-29') s = s.slice(0, 5) + '02-28'; return s; }
function finRvAddD_(d, n) { var t = Date.parse(d + 'T00:00:00Z'); if (!t) return ''; return new Date(t + n * 86400000).toISOString().slice(0, 10); }
function finRvDays_(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
function finRvMin_(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function finRvNum_(v) { if (typeof v === 'number') return v; var s = String(v == null ? '' : v).replace(/[,\s원₩]/g, ''); if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return null; return Number(s); }
function finRvWon_(n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); }
function finRvKrw_(r) { return !r.cur || r.cur === '원' || r.cur === 'KRW'; }

// ---------- 사건 기준 ----------
// [2027-01-02] 세무사님 「상속사건이든 조사사건이든 금융분석이 필요하다고 판단되는 사건은 사건처리담당자가 금융분석을 의뢰해야 하는 것이다」
//  상속이 아닌 사건(U.상속아님)은 사망일·상속인을 묻지 않고, 추정상속(§15)·사전증여(§13) 셈 없이 큰돈의 출처와 쓴 곳만 짚는다.
//  세무사님 「조사나 다른 목적으로 의뢰하는 것은 계좌를 합친 이후에 의뢰내용에 맞는 분석을 하여 제공하여야 한다」 — 여기까지는 기초 자료고, 의뢰 목적에 맞춘 분석은 업무지시로 한다(NexOrders.js or_prompt_). 표시가 없으면 예전 그대로(상속).
function finIsInherit_(c, folderName, U) {
  var t = String((c || {}).세목 || ''), n = String((c || {}).사건명 || '') + ' ' + String(folderName || '');
  return /inheritance|상속/.test(t) || (t ? /_상속_|상속세/ : /상속/).test(n) || !!(U || {}).filed;
}
function finKindSet_(c, folderName, U) { if (finIsInherit_(c, folderName, U)) delete U.상속아님; else U.상속아님 = true; return !U.상속아님; }
/** 상속 사건에 맞춰 쓴 글을 상속이 아닌 사건의 글로 */
function finPlain_(s) {
  return typeof s !== 'string' ? s : s.replace(/상속인·특수관계자/g, '가족·특수관계자').replace(/피상속인/g, '납세자').replace(/B 추정상속\(§15\)/g, 'B 쓴 곳을 밝힐 돈').replace(/C 사전증여\(§13\)/g, 'C 가까운 사람과 오간 돈')
    .replace(/B 추정상속/g, 'B 쓴 곳을 밝힐 돈').replace(/C 사전증여/g, 'C 가까운 사람과 오간 돈').replace(/\(상속재산 채권\)/g, '').replace(/상속재산이거나 /g, '').replace(/§13 (합산 )?기간/g, '본 기간').replace(/→ §15·§13·짚을 곳/g, '→ 짚을 곳');
}
var FIN_PLAIN_WHY_ = {
  B5: ['처분대금이 어디에 쓰였는지 본다', ''], C1: ['', '차용증·이자·상환 내역, 생활비라면 쓰임'], C2: ['되풀이해 보낸 까닭을 본다 — 생활비·부양인지', ''],
  C6: ['수표·현금은 누가 받았는지 추적된다 — 쓴 곳을 밝혀야 한다', ''], C7: ['누구인지와 준 까닭을 밝혀야 한다 — 가족·친척이면 증여인지 본다', '분석대상자 탭에서 갈래(가족·남)를 골라 주세요']
};
/** 상속이 아닌 사건의 짚을 곳 — 상속에만 있는 것(보험료 A5·사망일 A6·상속인 A7·사회통념 한도 C8)은 빼고 글을 바꾼다 */
function finPlainFlags_(flags) {
  var drop = flags.filter(function (f) { return /^(A5|A6|A7|C8)$/.test(f.번호); });
  drop.forEach(function (f) { (f.rows || []).forEach(function (r) { r.flags = (r.flags || []).filter(function (c) { return c !== f.번호; }); }); });
  return flags.filter(function (f) { return drop.indexOf(f) === -1; }).map(function (f) {
    var w = FIN_PLAIN_WHY_[f.번호] || []; if (w[0]) f.까닭 = w[0]; if (w[1]) f.준비 = w[1];
    ['갈래', '짚을것', '까닭', '준비'].forEach(function (k) { f[k] = finPlain_(f[k]); });
    if (f.want) f.want = Object.assign({}, f.want, { 무엇: finPlain_(f.want.무엇), 왜: finPlain_(f.want.왜) });
    return f;
  });
}
function finRvBase_(U, taxpayer) {
  if (U.상속아님) { var bb = Object.assign({}, U.base || {}); delete bb.상속개시일; delete bb.상속개시시각; var BB = finRvBase_({ base: bb }, taxpayer); BB.상속아님 = true; return BB; }
  var b = U.base || {}, num = function (k) { var v = finRvNum_(b[k]); return v != null && v > 0 ? v : FIN_RV_DEF_[k]; };
  // 상속개시일 — 세무사님 값 > 사건 서류에서 짐작한 값(U.guess — FinDocs.js: 사망진단서 → 기본증명서 → 초본 → 분할협의서 → 넥스 보고서 → 의뢰 메모)
  //  [2026.11.26] 세무사님 값 > 넥스 답(U.nexV 「base:상속개시일」) > 서류 짐작
  var nxD = finNexV_(U, 'base:상속개시일'), nxDd = nxD ? finRvYmd_(nxD.v) : '', nxDt = nxD ? (/(\d{1,2}:\d{2})/.exec(String(nxD.v)) || [])[1] || '' : '';
  var D = finRvYmd_(b.상속개시일) || nxDd || finRvYmd_((U.guess || {}).D), tm = /^(\d{1,2}):(\d{2})/.exec(String(b.상속개시시각 || (!finRvYmd_(b.상속개시일) ? (nxDd ? nxDt : U.guess ? U.guess.T : '') : '') || ''));
  return { 피상속인: String(b.피상속인 || taxpayer || '').trim(), D: D, D짐작: !finRvYmd_(b.상속개시일) && !!D ? (nxDd ? '넥스' + (nxD.why ? ' — ' + String(nxD.why).slice(0, 60) : '') : (U.guess || {}).from) : '', D누가: finRvYmd_(b.상속개시일) ? 'user' : nxDd ? 'nex' : D ? 'gas' : '', Dt: tm ? ('0' + tm[1]).slice(-2) + ':' + tm[2] : '',
    T: { 큰돈: num('큰돈'), 현금쪼갬합계: num('현금쪼갬합계'), 현금쪼갬일: num('현금쪼갬일'), 자주횟수: num('자주횟수'), 자주합계: num('자주합계'), 목록기준: num('목록기준'), 직전일: num('직전일'), 경조한번: num('경조한번'), 사회통념한도: finRvNum_(b.사회통념한도) > 0 ? finRvNum_(b.사회통념한도) : 0 } };
}
function finRvPeriod_(r, B) {
  if (!B.D) return '';
  if (r.d > B.D) return '개시 후';
  if (r.d === B.D) return B.Dt && r.t ? (r.t.slice(0, 5) < B.Dt ? '개시 당일(전)' : '개시 당일(후)') : '개시 당일';
  if (r.d >= finRvAddY_(B.D, -1)) return '1년 안';
  if (r.d >= finRvAddY_(B.D, -2)) return '2년 안';
  if (r.d >= finRvAddY_(B.D, -5)) return '5년 안';
  if (r.d >= finRvAddY_(B.D, -10)) return '10년 안';
  return '10년 밖';
}
// 상속개시일 전(당일은 시각이 있으면 그 전만)으로 N년 안인가
function finRvBefore_(r, B, years) {
  if (!B.D || r.d > B.D) return false;
  if (r.d === B.D && B.Dt && r.t && r.t.slice(0, 5) >= B.Dt) return false;
  return r.d >= finRvAddY_(B.D, -years);
}

// ---------- 성격 후보(낱말) ----------
function finRvNatureWord_(r, txt) {
  var o = r.out > 0, i = r.in > 0, s = txt;
  // [2026.11.26] 다섯 사건 성격 못 정한 출금 글자 717가지를 한 줄씩 보고 채움(세무사님 "범칙금, 과태료를 인식하지 못하는 것이다" / "모친상" / "신호위반범칙금")
  if (o && /환전/.test(s)) return '외화 환전(본인 외화 자산)'; // 「외화환전」 안의 「화환」이 경조비로 잡히지 않게 먼저
  if (o && /해외송금/.test(s)) return '해외송금';
  if (o && /과태료|범칙금|벌금|가산금|체납|주민세|자동차세|면허세|제세금|원천세|환경개선부담금/.test(s)) return '세금';
  if (o && /장례|장레|봉안|납골|화장비|화장장|제단|상조|수의|영정|묘지|묘소|추모공원/.test(s)) return '장례비'; // 「산소」는 「결산소득세」에 걸려 뺌
  if (o && /(부친|모친|빙부|빙모|시부|시모|장인|장모|조부|조모|숙부|숙모|백부|백모|형님|형수|동생|누님|처남|매형|자형|고모|이모|삼촌|부군|부인|남편|아내)\s*상|별세|소천|영면|부고|발인|조문|문상|근조|결혼식|혼사|청첩|개업|취임|승진|돌반지|백일|환갑|고희/.test(s)) return '경조비';
  if (/대출|대부금|융자|마이너스|상환원금|상환이자|원리금상환/.test(s)) return o ? '대출 상환·이자' : '대출받은 돈';
  if (/해지|만기|중도해지/.test(s)) return '해지·만기';
  if (o && /납부출금|자동납부|지로|CMS출금/.test(s)) return '공과금·관리비';
  if (i && /이자|결산|이익분배/.test(s)) return '이자 수입';
  if (i && /연금|급여|월급|상여|기초노령|기초연금|보수|수당|휴가비|성과급|퇴직금/.test(s)) return '연금·급여 수입';
  if (o && /국민연금|건강보험|건보|장기요양/.test(s)) return '공과금·관리비';
  // [2026.11.25] 다섯 사건 통장 글자를 전부 훑어 빠진 낱말을 채움(세무사님 11-25 "캐시백의 성격을 모르는가?") — 은행·카드사가 붙이는 일반 글자만
  if (i && /캐시백|캐쉬백|포인트|마일리지|환급/.test(s)) return '카드 캐시백·환급';
  if (i && /승인취소|취소처|출금정정|체크취소|결제취소/.test(s)) return '카드 결제 취소(되돌려 받음)';
  if (o && /FBS출금|체크카드|간편결제|페이결제|쿠페이|네이버페이|카카오페이|삼성페이/.test(s)) return '카드·간편결제(생활비)';
  if (o && /카드/.test(s)) return '카드대금';
  if (/보험|생명|화재|손해|손보|생보|공제회|라이프|DB손|동부화|해상|메리츠|라이나|AIA|푸르덴셜/.test(s)) return o ? '보험료' : '보험금';
  if (o && /국세|지방세|세무서|구청|시청|군청|재산세|소득세|부가세|양도세|상속세|증여세|위택스|홈택스|지로|관세|취득세|등록세|제세금|전체납부/.test(s)) return '세금';
  if (o && /예금결산|결산/.test(s)) return '예금 결산(이자 세금)';
  if (o && /적금|청약|펀드|신탁|ISA/.test(s)) return '적금·예금 넣음(본인 다른 상품)';
  // [2026.11.25] 종교활동비·경조비(세무사님 11-25 "교회 등 단체에 지급하는 종교활동비" / "거래처나 각종 지인들에게 지급하는 경조비") — 받는 사람이 가족이면 뒤에서 가족비로 바뀜
  if (o && /헌금|십일조|교회|성당|천주교|교구|사찰|불교|선교|예배|감사헌|건축헌|절\s*시주|불전|목사|전도사/.test(s)) return '종교활동비';
  if (o && /축의|부의|조의|근조|화환|경조|결혼|축하|돌잔치|회갑|칠순|팔순|생일|명절/.test(s)) return '경조비';
  if (o && /기부|후원|복지관|복지재단|사회복지|적십자|유니세프|월드비전|굿네이버스|초록우산|기아대책|컴패션/.test(s)) return '기부·후원';
  if (o && /회비|동창|동문|계모임|곗돈|친목|협회비/.test(s)) return '회비·모임';
  if (o && /교육비|학원|등록금|수업료|학비/.test(s)) return '교육비(생활비)';
  if (o && /용돈/.test(s)) return '용돈(가족에게)';
  if (i && /출장비|여비|수당/.test(s)) return '연금·급여 수입';
  if (o && /전기|한전|가스|수도|관리비|장기수선|입주자|입주(?!잔금|금|대금)|통신|KT|SKT|LGU|유플러스|아파트|케이블|방송|인터넷요금|휴대폰|핸드폰/.test(s)) return '공과금·관리비';
  if (o && /병원|의원|요양|약국|치과|한의|메디|의료|간병|입원|약값|약제|처방|본인부담|주사|피부과|내과|외과|안과|이비인후|산부인과|비뇨|한약|한방|검진|촉탁|복지센터|주간보호|데이케어|재활|물리치료/.test(s)) return '병원비';
  if (o && /중개보수|중개수수료|복비|폐기물|보일러|보이러|수리|인테리어|이사비|이삿짐|도배|집수리/.test(s)) return '주거비(수리·중개 등)';
  if (o && /식비|식재|생활비|생횐비|반찬|장보기|(?<!스)마트|기저귀|외식|홍삼|건강식품|영양제|안마의자|침대|가구|가전|건조기|세탁기|냉장고|홈쇼핑|쿠팡|지역화폐|야쿠르트|ｈｙ|우유|신문|구독|선물|생필품/.test(s)) return '생활비';
  if (/수표/.test(s)) return '수표';
  if (/현금|ATM|CD|창구출금|창구입금|무통장|자동화기기/.test(s)) return o ? '현금 인출' : '현금 입금';
  if (i && r.in >= 50000000 && /매매|매도|매각|잔금|계약금|중도금|보상/.test(s)) return '매각대금';
  if (o && /매매|매수|잔금|계약금|중도금|분양/.test(s)) return '취득대금';
  if (/보증금/.test(s)) return o ? '보증금 돌려줌' : '보증금 받음';
  if (i && /월세|임대료|차임/.test(s)) return '월세';
  return '';
}

// [2026.11.26] 「성격 모름 글자」 탭의 글자 열쇠 — 숫자·날짜·금액은 #으로(「3/7-3/13 인터넷」과 「4/4-4/10 인터넷」이 한 글자로 모임)
function finRvTxtKey_(txt) { return String(txt || '').replace(/\d[\d,.\-\/~:]*/g, '#').replace(/\s+/g, ' ').trim().slice(0, 80); }
// [2026.11.26] 성격 모름 글자 모으기(분석 안 — 여쭐 것 ㉡ 「2년 안 큰돈 이상」에도 씀). 세무사님 글자째 성격·넥스 답이 있는 글자도 남김(확정 전까지 보임)
function finRvUnknown_(A, U) {
  var lnW = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; }, uk = {}, uw = U.natWords || {};
  A.R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner || !(r.out > 0) || !r.txtKey) return;
    if (!r.natWord && r.natWho !== 'nex' && (r.smWhy || /^(현금 인출|수표|계좌번호만|해지·만기|본인 다른 계좌|안에서 옮김)/.test(r.nature || '') || (r.party && lnW(r.party)))) return;
    var g = uk[r.txtKey] || (uk[r.txtKey] = { ex: String(r.txt || '').trim().slice(0, 60), n: 0, out: 0, out2: 0, d1: r.d, d2: r.d });
    g.n++; g.out += r.out; if (finRvBefore_(r, A.B, 2)) g.out2 += r.out; if (r.d < g.d1) g.d1 = r.d; if (r.d > g.d2) g.d2 = r.d; if (r.party) g.p = (g.p || 0) + 1;
  });
  return Object.keys(uk).sort(function (a, b) { return (uk[b].out2 - uk[a].out2) || (uk[b].out - uk[a].out) || (a < b ? -1 : a > b ? 1 : 0); }).slice(0, 400).map(function (k) {
    var g = uk[k], nx = finNexV_(U, 'nw:' + k);
    return { k: k, ex: g.ex, n: g.n, out: g.out, out2: g.out2, d1: g.d1, d2: g.d2, who: (g.p || 0) * 2 >= g.n, /* 줄 대부분에 상대(사람)가 있음 — 「누구인지」 여쭐 것이 대신함 */ user: finCellUser_(uw[k] || ''), nex: nx ? String(nx.v) : '', nexWhy: nx ? nx.why || '' : '' };
  });
}

// ---------- 본체(순수 — 이 컴퓨터 시험이 그대로 부름) ----------
// R: 거래 줄 [{k,d,t,acct,dg,org,holder,in,out,bal,cur,상대,상대은행,상대계좌,구분,내용,메모}]  U: 보관(rows·rel·bundles·flags·base)
function finRvAnalyze_(R, U, opt) {
  opt = opt || {};
  var B = finRvBase_(U, opt.taxpayer), T = B.T, P = finRvNorm_(B.피상속인);
  // 세무사님 칸 = 시트에 적으신 값 > 엑셀에서 옮긴 값(_x)
  var urow = function (r) { var o = U.rows && U.rows[r.k]; if (!o) return {}; if (!o._x) return o; var m = Object.assign({}, o._x); Object.keys(o).forEach(function (k) { if (k !== '_x' && o[k]) m[k] = o[k]; }); return m; };
  // ① 피상속인 계좌(예금주가 비었거나 피상속인) — 다른 사람 계좌는 전체 잔액·안에서 옮김에서 뺀다
  var accts = {}, acctList = [];
  R.forEach(function (r) {
    var a = accts[r.acct]; if (!a) { a = accts[r.acct] = { acct: r.acct, dg: r.dg, org: r.org, holder: r.holder, rows: [] }; acctList.push(a); }
    a.rows.push(r);
  });
  acctList.forEach(function (a) { a.own = !a.holder || !P || finRvNameLike_(a.holder, B.피상속인) || finRvNorm_(a.holder).indexOf(P) !== -1 || P.indexOf(finRvNorm_(a.holder)) !== -1; });
  R.forEach(function (r) {
    r.own = accts[r.acct].own; r.krw = finRvKrw_(r); r.dir = r.in > 0 ? 'i' : r.out > 0 ? 'o' : ''; r.amt = r.in > 0 ? r.in : r.out;
    r.tx = finRvTexts_(r); r.tx.forEach(function (x) { x.gen = finRvGeneric_(x.n); });
    r.tok = []; [r.상대, r.내용, r.메모].forEach(function (s) { finRvTokens_(s).forEach(function (w) { if (r.tok.indexOf(w) === -1) r.tok.push(w); }); });
    // 성격 짐작 글에는 거래구분 칸도 넣는다(「납부출금」·「대출」처럼 구분 칸에만 있는 말 — 11-24 운영: 본인 이름 자동납부를 다른 계좌로 봄)
    r.best = finRvParty_(r); finFixText_(r, U); /* [2026.12.25] 고치기 — 지점 이름 걷기 */ r.txt = r.tx.map(function (x) { return x.raw; }).concat([String(r.구분 || '')]).join(' ');
    r.cdg = String(r.상대계좌 || '').replace(/[^\d*]/g, '');
  });
  var order = R.map(function (r, i) { return i; }).sort(function (p, q) { var a = R[p], b = R[q]; return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || '') < (b.t || '') ? -1 : (a.t || '') > (b.t || '') ? 1 : p - q; });

  // ② 안에서 옮김 — 피상속인 계좌끼리 같은 금액(원화). 단서(상대계좌·본인 이름·은행 이름)가 있으면 하루 차이까지, 없으면 같은 날(시각 있으면 30분 안)
  var hint = function (o, n) {
    if (o.상대계좌 && finRvAcctLike_(o.상대계좌, n.dg)) return true;
    if (n.상대계좌 && finRvAcctLike_(n.상대계좌, o.dg)) return true;
    if (P && P.length >= 2 && ((o.best && o.best.n.indexOf(P) !== -1) || (n.best && n.best.n.indexOf(P) !== -1))) return true;
    return false;
  };
  // 받는 줄은 날짜로 모아 둔다 — 같은 금액, 또는 단서가 있으면 보낸 쪽이 수수료만큼(5천원 안) 많은 것까지(11-24 시험: 실사건 70,003,000 → 70,000,000)
  var insBy = {};
  R.forEach(function (r) { if (r.own && r.krw && r.in > 0) (insBy[r.d] = insBy[r.d] || []).push(r); });
  order.forEach(function (ix) {
    var o = R[ix]; if (!(o.own && o.krw && o.out > 0) || o.pair) return;
    if (urow(o).성격 && !/안에서 옮김/.test(urow(o).성격)) return; // 세무사님이 다른 성격으로 정하신 줄은 짝짓지 않음
    var best = null, bs = -1;
    [finRvAddD_(o.d, -1), o.d, finRvAddD_(o.d, 1)].reduce(function (a, d) { return a.concat(insBy[d] || []); }, []).forEach(function (n) {
      if (n.pair || n.acct === o.acct) return;
      var fee = o.out - n.in; if (fee < 0 || fee > 5000) return;
      if (fee > 0 && !hint(o, n)) return;
      if (urow(n).성격 && !/안에서 옮김/.test(urow(n).성격)) return;
      var dd = Math.abs(finRvDays_(o.d, n.d)); if (dd > 1) return;
      var h = hint(o, n), mo = finRvMin_(o.t), mn = finRvMin_(n.t), tdiff = mo != null && mn != null && dd === 0 ? Math.abs(mo - mn) : null;
      if (!h && dd !== 0) return;
      if (!h && tdiff != null && tdiff > 30) return;
      if (!h && tdiff == null && o.out < 100000) return;
      var sc = (h ? 4 : 0) + (dd === 0 ? 2 : 0) + (fee === 0 ? 1 : 0) + (tdiff != null ? (tdiff <= 10 ? 2 : tdiff <= 60 ? 1 : 0) : 0);
      if (sc > bs) { bs = sc; best = n; }
    });
    if (best) { o.pair = best; best.pair = o; o.pairWhy = best.pairWhy = (hint(o, best) ? '상대계좌·본인 이름' : '같은 날 같은 금액') + (o.out !== best.in ? ' · 수수료 ' + finRvWon_(o.out - best.in) + '원' : ''); }
  });
  finRvDeposit_(R, urow);   // ②-2 정기예금 넣고 찾기
  // 세무사님이 「안에서 옮김」으로 정하신 줄은 짝이 없어도 안에서 옮김
  // 짝 줄은 못 찾았지만 상대 계좌가 피상속인의 다른 계좌(이 시트에 있음)인 줄도 안에서 옮김
  var ownDg = acctList.filter(function (a) { return a.own && String(a.dg || '').replace(/\D/g, '').length >= 8; });
  R.forEach(function (r) { if (!r.pair && r.own && r.krw && r.cdg.replace(/\D/g, '').length >= 8 && !(urow(r).성격 && !/안에서 옮김/.test(urow(r).성격))) { var to = ownDg.filter(function (a) { return a.acct !== r.acct && finRvAcctLike_(a.dg, r.cdg); })[0]; if (to) { r.innerTo = to.acct; r.pairWhy = '상대 계좌가 피상속인 ' + to.acct + '(짝 줄 못 찾음)'; } } });
  // [2026-12-23 셀프개선 S-0186·S-0187] 「안에서 옮김」은 줄 성격만이 아니라 글자째 성격(세무사님 「성격 모름 글자」 탭)·넥스 답(row:·nw:)도 본다 —
  //  예전엔 넥스가 「○○동 종합금융」 같은 지명 입금처를 본인 계좌 이동으로 답해도 성격 글만 바뀌고 §15 순인출 셈에서는 빠지지 않았다
  var innerNat = function (r) { var u = urow(r).성격; if (u) return u; var tk = finRvTxtKey_(r.txt), w = (U.natWords || {})[tk]; if (w) return w; var o = (typeof finNexV_ === 'function') ? (finNexV_(U, 'row:' + r.k + ':성격') || finNexV_(U, 'nw:' + tk)) : null; return o ? String(o.v) : ''; };
  R.forEach(function (r) { var nt = innerNat(r); r.inner = !!r.pair || !!r.innerTo || /^안에서 옮김/.test(nt || ''); if (/^바깥/.test(nt || '')) r.inner = false; });
  // 짝이 없는데 피상속인 본인 이름으로 오간 줄 — 자료가 없는 피상속인 다른 계좌(관련인이 아님)
  //  · 「예금신규·예금추가입금·적금」처럼 피상속인 상품으로 간 줄도 같음(11-24 시험: 실사건 세무사님 「본인계좌 대체」 줄)
  //  · 이름 없이 계좌번호만 찍힌 큰돈은 「본인 다른 계좌일 수 있음」(selfMaybe) — 정하지 않고 그 계좌 자료를 받을 것으로
  R.forEach(function (r) {
    var mine = !r.inner && r.own && !urow(r).상대;
    // 본인 이름 낱말이 따로 있을 때만(「국세+본인 이름」·「본인 이름+경기군포」처럼 세금·공과금을 본인 이름으로 낸 줄은 본인 계좌가 아님 — 11-24 시험)
    r.self = mine && ((P.length >= 2 && r.tok.indexOf(P) !== -1 && !/세금|공과금|병원|카드|보험|대출/.test(finRvNatureWord_(r, r.txt))) || /예금신규|예금추가|정기예금신규|적금신규|적금납입|신탁신규|펀드매수|청약저축/.test(r.txt.replace(/\s+/g, '')));
    if (r.self && urow(r).성격 && !/안에서 옮김|본인|예금|적금|바깥/.test(urow(r).성격)) r.self = false; // 쓰임을 정하신 줄은 밖으로 나간 돈으로 셉니다
    if (r.own && !r.inner && !urow(r).상대 && finFixSelf_(r, U)) r.self = true; // [2026.12.25] 고치기 — 본인이라고 하신 이름
    r.selfMaybe = mine && !r.self && !r.tok.length && r.amt >= T.큰돈 && (r.cdg.replace(/\D/g, '').length >= 10 || /^\d{10,}$/.test(finRvNorm_(r.내용)) || /^\d{10,}$/.test(finRvNorm_(r.상대)));
  });

  // ③ 전체 잔액(피상속인 원화 계좌 — 그 순간 계좌마다 마지막 잔액의 합)
  var last = {}, total = 0, starts = [], breaks = 0;
  order.forEach(function (ix) {
    var r = R[ix]; if (!r.own || !r.krw) return;
    var prev = last[r.acct], flow = (r.in || 0) - (r.out || 0), bal = r.bal;
    if (prev === undefined) { var open = bal != null ? bal - flow : 0; last[r.acct] = open; total += open; if (open) starts.push({ d: r.d, acct: r.acct, open: open }); prev = open; r.start = open; }
    if (bal == null) bal = prev + flow;
    // 1단계가 「－ 잔액 그대로인 금액 줄(이자를 바로 지급 등)」로 둔 줄은 은행 자료 그대로라 끊김으로 세지 않는다
    else if (Math.abs(prev + flow - bal) > 0.5) { if (/^(－|✅)/.test(r.검산 || '')) r.held = true; else { r.gap = bal - (prev + flow); breaks++; } }
    total += bal - prev; last[r.acct] = bal; r.total = Math.round(total * 100) / 100;
  });

  // ④ 관련인 — 보관된 표(세무사님·가족 지도·후보) + 세무사님이 거래 칸에 적으신 상대
  var rels = (U.rel || []).filter(function (x) { return !(x.출처 === '자주 오간 상대(GAS)' && !x.갈래 && finRvNameLike_(x.이름, B.피상속인)); }) // [2026.11.24] 앞 판이 후보로 넣은 피상속인 본인 이름은 거둠(세무사님이 갈래를 고르신 것은 그대로)
    .map(function (x) { return Object.assign({}, x, { 별칭: (x.별칭 || []).slice(), 계좌: (x.계좌 || []).slice() }); });
  var relBy = function (name) { var n = finRvNorm_(name); return rels.filter(function (x) { return finRvNorm_(x.이름) === n; })[0] || null; };
  var lane = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; };
  // [2026.11.26] 넥스 답(갈래·관계) — 세무사님 갈래가 빈 사람만, 짐작 자리에(보관에는 GAS 짐작을 되돌려 넣음 — finRvRun_)
  Object.keys(U.nexV || {}).forEach(function (key) {
    var m = /^rel:(.+):(갈래|관계)$/.exec(key), o = U.nexV[key]; if (!m || !o || !o.v) return;
    var x = rels.filter(function (z) { return finRvNorm_(z.이름) === m[1]; })[0];
    if (!x) { if (m[2] !== '갈래') return; x = { 이름: o.이름 || m[1], 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: '넥스', 상태: '' }; rels.push(x); }
    if (m[2] === '갈래' && !x.갈래) { if (!x._넥스갈래) x._짐작GAS = x.짐작 || ''; x.짐작 = String(o.v); x._넥스갈래 = o.why || '넥스'; }
    if (m[2] === '관계' && !x.관계) { if (!x._넥스관계) x._관계GAS = x.관계짐작 || ''; x.관계짐작 = String(o.v); x._넥스관계 = o.why || '넥스'; }
  });
  if (B.상속아님) rels.forEach(function (x) { if (!x.갈래 && x.짐작 === '상속인') x.짐작 = '상속인 아닌 가족·친척'; }); // 상속 사건이 아니면 상속인 짐작은 가족일 뿐이다
  R.forEach(function (r) {
    var u = urow(r); if (!u.상대 || relBy(u.상대)) return;
    rels.push({ 이름: String(u.상대).trim(), 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: '세무사님이 거래 칸에 적으심', 상태: '갈래를 골라 주세요' });
  });
  // 세무사님이 정하신 줄에서 별칭·계좌를 배움(같은 글자·같은 계좌가 다른 줄에서도 그 사람으로 맞춰지게)
  //  상대 계좌번호는 그 번호로 오간 줄의 상대 글자가 하나뿐일 때만 배운다 — 결제대행·카드 번호처럼 여러 가맹점이 같은 번호로 찍히는 것을 사람 계좌로 착각하지 않게
  //  (11-24 시험: 실사건 쿠팡·세븐일레븐·DB손해보험이 같은 번호로 찍혀 2,795줄이 「서울대학교병원」으로 맞춰짐)
  var acctTexts = {};
  R.forEach(function (r) { var dg = r.cdg.replace(/\D/g, ''); if (dg.length >= 8 && r.best) { var o = acctTexts[dg] || (acctTexts[dg] = {}); o[r.best.n] = 1; } });
  var acctOne = function (raw) { var dg = String(raw || '').replace(/\D/g, ''); return dg.length >= 8 && acctTexts[dg] && Object.keys(acctTexts[dg]).length === 1; };
  var learned = 0;
  R.forEach(function (r) {
    var u = urow(r); if (!u.상대 || u._fx) return; /* _fx = 「그 줄만」 고치신 것 — 다른 줄로 퍼뜨리지 않는다 */ var x = relBy(u.상대); if (!x) return;
    if (r.best && finRvNorm_(x.이름) !== r.best.n && x.별칭.map(finRvNorm_).indexOf(r.best.n) === -1 && x.별칭.length < 30) { x.별칭.push(r.best.raw); learned++; }
    var dg = String(r.상대계좌 || '').replace(/[^\d*]/g, '');
    if (dg.replace(/\*/g, '').length >= 8 && acctOne(r.상대계좌) && !x.계좌.some(function (a) { return finRvAcctLike_(a, dg); }) && x.계좌.length < 10) { x.계좌.push(r.상대계좌); learned++; }
  });
  var prep = function () { rels.forEach(function (x) { x._nm = finRvNorm_(x.이름); x._al = (x.별칭 || []).map(finRvNorm_).filter(String); x._ac = (x.계좌 || []).filter(function (a) { return String(a).replace(/[^\d]/g, '').length >= 6; }); }); };
  prep();
  var match = function (r) {
    if (!r.own || r.inner || r.self) return null;
    var t = r.tx, ng = t.filter(function (s) { return !s.gen; }), tk = r.tok, cd = r.cdg.replace(/\*/g, '').length >= 6, bestM = null;
    if (!ng.length && !cd) return null;
    rels.forEach(function (x) {
      if (lane(x) === '피상속인 본인') return;
      var nm = x._nm; if (!nm) return;
      var hit = null;
      if (cd && x._ac.length && x._ac.some(function (a) { return finRvAcctLike_(a, r.cdg); })) hit = { sure: 3, how: '상대 계좌번호' };
      else if (x._al.length && (t.some(function (s) { return x._al.indexOf(s.n) !== -1; }) || tk.some(function (w) { return x._al.indexOf(w) !== -1; }))) hit = { sure: 3, how: '정하신 별칭' };
      else if (t.some(function (s) { return s.n === nm; }) || tk.indexOf(nm) !== -1) hit = { sure: 3, how: '이름 같음' };
      else if (nm.length >= 2 && ng.some(function (s) { return (nm.length >= 3 && s.n.indexOf(nm) !== -1) || (nm.length === 2 && s.n.indexOf(nm) === 0); }) || tk.some(function (w) { return w.length >= 3 && nm.indexOf(w) === 0; })) hit = { sure: 1, how: '글자 일부(잘림·덧붙음)' };
      else if (/^[가-힣]{3}$/.test(nm) && tk.some(function (w) { return w === nm.slice(1); })) hit = { sure: 1, how: '성 빠짐' };
      // 같은 확실함·같은 길이면 목록 차례가 아니라 정해진 잣대로(11-25 운영: 「식비 쿠팡」 한 줄이 셈마다 쿠팡↔식비로 바뀜 — 첫 셈은 계산 차례, 다음 셈은 시트 탭 차례라서)
      // ① 세무사님이 갈래를 고르신 대상자 ② 긴 이름 ③ 통장 글자에서 먼저 나온 이름 ④ 이름 글자 차례
      if (hit) {
        var pos = (function () { var p = finRvNorm_(r.txt || '').indexOf(nm); return p < 0 ? 1e9 : p; })();
        var key = [hit.sure, x.갈래 ? 1 : 0, nm.length, -pos];
        var better = !bestM;
        if (!better) { for (var ki = 0; ki < key.length; ki++) { if (key[ki] !== bestM.key[ki]) { better = key[ki] > bestM.key[ki]; break; } if (ki === key.length - 1) better = nm < bestM.x._nm; } }
        if (better) bestM = { x: x, sure: hit.sure, how: hit.how, key: key };
      }
    });
    if (bestM) delete bestM.key;
    return bestM;
  };
  // 줄 짝 맞추기 한 바퀴(이름 → 세무사님이 정하신 같은 계좌 → 세무사님 칸 → 계약서 금액·날짜) — 후보를 더하면 처음부터 다시 돈다
  var byAcctUser = {};
  R.forEach(function (r) { var u = urow(r), dg = String(r.상대계좌 || '').replace(/[^\d]/g, ''); if (u.상대 && !u._fx && dg.length >= 8) byAcctUser[dg] = u.상대; });
  var byContract = 0;
  var matchAll = function () {
    R.forEach(function (r) { r.m = match(r); });
    // 같은 상대 계좌로 오간 다른 줄을 세무사님이 정하셨으면 그 상대가 후보
    R.forEach(function (r) { var dg = String(r.상대계좌 || '').replace(/[^\d]/g, ''); if (!r.m && r.own && !r.inner && dg.length >= 8 && byAcctUser[dg]) { var x = relBy(byAcctUser[dg]); if (x) r.m = { x: x, sure: 1, how: '같은 상대 계좌의 다른 줄을 정하심' }; } });
    // 최종 상대 = 세무사님 칸 > GAS 맞춤
    R.forEach(function (r) { var u = urow(r); r.party = u.상대 ? relBy(u.상대) : r.m ? r.m.x : null; r.partyUser = !!u.상대; });
    finFixParty_(R, U, relBy); // [2026.12.25] 고치기 — 「같은 사람 거래 모두」
    // [2026.11.25] 계약서(임대차·매매)에서 찾은 대상자 — 상대 글자로 못 맞춘 줄을 계약 금액·날짜로
    byContract = finTgContractMatch_(R, rels);
  };
  matchAll();

  // ⑤ 자주 오간 상대 — 관련인 표에 없는 글자를 모아 후보로(세무사님은 갈래만 고르심)
  var grp = {};
  R.forEach(function (r) {
    // 글자 일부만 맞은 GAS 짐작 대상자(계약서 글자인식이 이름 끝에 글자를 덧붙인 것 등)의 줄도 센다 — 통장 글자 그대로의 이름이 후보가 되어 다시 맞출 때 이김(11-25 운영)
    //  세무사님이 갈래를 고르셨거나 가족 지도로 들어온 대상자·세무사님 칸으로 정하신 줄은 그대로
    var weak = r.party && !r.partyUser && r.m && r.m.x === r.party && r.m.sure < 3 && /글자 일부|성 빠짐/.test(r.m.how || '') && !r.party.갈래 && !FIN_RV_FAMILY_.test(r.party.짐작 || '') && /^계약서/.test(r.party.출처 || '');
    if (!r.own || r.inner || r.self || (r.party && !weak) || !r.best || !r.krw) return;
    // [2026.11.25] 카드사가 붙인 거래 이름(「○○카드캐시백」·승인취소)은 사람·상호가 아님 — 후보로 세우지 않음(세무사님 11-25)
    var rt = [r.상대, r.내용, r.구분, r.메모].join(' ');
    if (/캐시백|캐쉬백|포인트|마일리지|승인취소|취소처|출금정정|체크취소/.test(rt)) return;
    var g = grp[r.best.n] || (grp[r.best.n] = { raw: r.best.raw, n: 0, sum: 0, dg: {}, pay: 0 });
    g.n++; g.sum += r.amt; var dg = String(r.상대계좌 || ''); if (acctOne(dg)) g.dg[dg] = 1;
    if (/FBS출금|CMS|체크|가맹|간편결제|페이/.test(rt)) g.pay++; // 가맹점 결제(쿠팡·편의점 등) — 일상 결제처
  });
  rels.forEach(function (x) { if (x.출처 === '자주 오간 상대(GAS)' && !x.갈래 && !x.짐작) { var gs = finRvNameGuess_(x.이름); if (gs) x.짐작 = gs; } });
  var newCand = 0;
  // [2026.11.25] 「자주 오간 상대」 후보는 모두 합쳐 200개까지 — 앞 판 후보도 센다(예전엔 셈마다 200개씩 더 붙어 셈마다 늘었음: 11-25 운영, 9,808줄 사건)
  var gasHave = rels.filter(function (x) { return x.출처 === '자주 오간 상대(GAS)'; }).length;
  Object.keys(grp).filter(function (k) { return grp[k].n >= T.자주횟수 || grp[k].sum >= T.자주합계; }).sort(function (a, b) { return grp[b].sum - grp[a].sum || (a < b ? -1 : a > b ? 1 : 0); }).filter(function (k) { return !relBy(grp[k].raw) && !finRvNameLike_(grp[k].raw, B.피상속인); }).slice(0, Math.max(0, 200 - gasHave)).forEach(function (k) {
    if (relBy(grp[k].raw)) return;
    var g = grp[k], w = g.raw;
    if (finRvNameLike_(w, B.피상속인)) return; // [2026.11.24] 피상속인 본인 이름(「○○○ 납부출금」처럼 은행이 예금주 이름을 적은 자동납부)은 관련인 후보가 아님
    var guess = g.pay * 2 >= g.n ? '생활 결제처' : finRvNameGuess_(w);
    rels.push({ 이름: w, 갈래: '', 짐작: guess, 관계: '', 별칭: [], 계좌: Object.keys(g.dg).slice(0, 5), 출처: '자주 오간 상대(GAS)', 상태: '후보 — 갈래를 골라 주세요' });
    newCand++;
  });
  // 후보를 더했으면 짝 맞추기를 처음부터 다시 — 새 후보와 이름이 꼭 같은 줄이 글자 일부만 맞은 다른 대상자에게 가 있지 않게(다음 셈과 결과가 같도록)
  if (newCand) { prep(); matchAll(); }
  // [2026.11.25] 다른 사건에서 배운 갈래(상호·기관) — 세무사님 갈래·가족 지도 짐작이 없는 대상자만
  var learnUsed = { lanes: [], natures: 0, natureRows: [], flags: 0 };
  finLnApplyLanes_(rels, opt.learn); learnUsed.lanes = rels.filter(function (x) { return x.짐작배움 && !x.갈래; }).map(function (x) { return x.이름 + '→' + x.짐작; });

  // ⑥ 성격 후보 + 되풀이
  R.forEach(function (r) {
    if (r.inner) { r.nature = '안에서 옮김'; return; }
    if (r.self) { r.nature = '본인 다른 계좌(자료 없음)'; return; }
    if (r.selfMaybe) { r.nature = '계좌번호만(본인 예금일 수 있음)'; return; }
    // [2026.11.26] 「성격 모름 글자」 탭에서 세무사님이 글자째 정하신 성격 — 같은 글자의 모든 줄에(거래 탭 줄마다 「성격 ✎」이 있으면 그것이 먼저)
    r.txtKey = finRvTxtKey_(r.txt); var uw = (U.natWords || {})[r.txtKey];
    if (uw) { r.nature = uw; r.natWord = true; return; }
    var fw = finWordNature_(r, U); if (fw) { r.nature = fw; r.natWord = true; return; }   // 낱말표(이 사건 → 모든 사건)
    if (!r.tok.length && !r.cdg && !finRvNatureWord_(r, r.txt)) { r.nature = '용도 모름(글자 없음)'; return; }
    var l = lane(r.party), w = finRvNatureWord_(r, r.txt);
    if (l === '세입자') w = r.in > 0 ? (w === '보증금 받음' || r.in >= T.큰돈 ? '보증금 받음' : '월세') : '보증금 돌려줌';
    else if (l === '매수인' && r.in > 0) w = '매각대금';
    else if (l === '매도인' && r.out > 0) w = '취득대금';
    else if (FIN_RV_FAMILY_.test(l)) w = w && /현금|수표/.test(w) ? w : r.out > 0 ? '관련인에게 감' : '관련인에게서 옴';
    r.nature = w;
  });
  var rec = {};
  R.forEach(function (r) { if (r.inner || !r.own || !r.amt) return; var key = (r.party ? 'p:' + r.party.이름 : r.best ? 't:' + r.best.n : '') ; if (!key) return; key += '|' + r.dir + '|' + r.amt; (rec[key] = rec[key] || []).push(r); });
  Object.keys(rec).forEach(function (k) {
    var L = rec[k], months = {}; L.forEach(function (r) { months[r.d.slice(0, 7)] = 1; });
    if (Object.keys(months).length >= 3) L.forEach(function (r) { r.repeat = Object.keys(months).length; if (!r.nature) r.nature = '되풀이(매달 같은 금액)'; });
  });
  // [2026.11.25] 다른 사건에서 배운 성격(통장 낱말) — GAS 낱말 규칙이 못 정했거나 「되풀이」뿐인 줄만
  R.forEach(function (r) {
    if (r.inner || r.self || r.selfMaybe || !r.own || (r.nature && !/^되풀이/.test(r.nature))) return;
    var h = finLnNature_(r, opt.learn); if (!h) return;
    r.nature = h.성격; r.natureLearn = true; learnUsed.natures++;
    var w = (r.best ? r.best.raw : '') + '→' + h.성격; if (learnUsed.natureRows.indexOf(w) === -1) learnUsed.natureRows.push(w);
  });
  // [2026.11.25] 넥스가 읽은 통장 글자의 뜻 — GAS·배움으로도 성격을 못 정한 줄만(「(넥스)」 표시, 세무사님 판단으로 세지 않음). 세무사님이 부르실 때만 넥스가 씀
  var NX = (U.nex || {}).natures || {};
  // [2026.11.26] 칸 하나 — 넥스 답(줄 「row:열쇠:성격」 > 글자째 「nw:글자」 > 옛 통장 글자 뜻)은 세무사님 성격(줄·글자째)이 없는 줄에. 거래 탭 「성격 ✎」에 보라 「넥스 · 」
  R.forEach(function (r) {
    if (r.inner || r.self || r.natWord || urow(r).성격) return;
    var o = finNexV_(U, 'row:' + r.k + ':성격') || (r.txtKey ? finNexV_(U, 'nw:' + r.txtKey) : null);
    var v = o ? o.v : (!r.nature || /용도 모름|되풀이/.test(r.nature)) ? NX[finRvNatureKey_(r)] : '';
    if (v) { r.nature = String(v).slice(0, 30); r.natWho = 'nex'; r.natWhy = o ? (o.why || '') : '통장 글자 뜻'; }
  });
  finFdPre_(R, U, B, urow); // [2026.11.26] 신고 장례비 지급처와 같은 출금 → 성격 「장례비」(FinFiled.js)
  // [2026.11.25] 생계비·가족비(세무사님 11-25 "생계를 함께하는 자에게 지급하는 생계비와 … 가족이나 친지에게 지급하는 가족비 … 사회통념상 인정할 수 있는 금액은
  //  증여로 보지 않는다" — 상증법 §46 5호·시행령 §35④). 받는 사람이 가족(분석대상자 갈래·짐작)이거나 통장 글자에 가족 부르는 말
  //  (「큰자부생일축하」·「○○이교육비」)이 있고 쓰임(교육비·생일·용돈·병원비 …)이 보이면: 피상속인과 같은 세대면 생계비, 따로 살면 가족비.
  //  가족 부르는 말로 알아본 받는 사람은 가족·친척 짐작으로(세무사님 갈래가 먼저). 세무사님 성격 ✎이 있으면 건드리지 않음
  var HH = {}; ((U.household || {}).이름 || []).forEach(function (n) { HH[finRvNorm_(n)] = 1; });
  var KIN_RE = /(자부|며느리|사위|손자|손녀|손주|외손|조카|큰아들|작은아들|큰딸|작은딸|형수|제수|올케|매형|매제|처남|처제|시누이)/;
  var KID_RE = /^[가-힣]{1,2}이(교육비|과외비|학원비|학비|등록금|생일|어린이날|선물|가방|용돈|보조금|침대|입학|졸업|돌)/;
  var USE_RE = /(교육비|과외|학원|학비|등록금|생일|어린이날|선물|가방|용돈|보조금|생활비|병원|치료|약값|입학|졸업|돌잔치|축하|명절|세뱃돈)/;
  R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner || r.self || !(r.out > 0) || urow(r).성격 || r.natWord || r.natWho === 'nex') return; // [2026.11.26] 세무사님 글자째 성격·넥스 답은 그대로
    if (/^종교활동비/.test(r.nature || '')) return;
    var txt = [r.내용, r.메모].join(' '), x = r.party, l = lane(x), famX = x && /^(상속인|상속인 아닌 가족·친척)$/.test(l);
    var cue = KIN_RE.exec(txt) || KID_RE.exec(finRvNorm_(r.내용 || '')), use = USE_RE.exec(txt);
    if ((famX || cue) && (use || cue || /용돈|교육비|병원비|경조비/.test(r.nature || ''))) {
      r.nature = (x && HH[finRvNorm_(x.이름)] ? '생계비' : '가족비') + '(' + (use ? use[1] : cue[1] || '가족') + ')';
      if (cue && x && !x.갈래 && !famX && !x._넥스갈래) { x.짐작 = '상속인 아닌 가족·친척'; if (String(x.출처 || '').indexOf('통장 글자') === -1) x.출처 = (x.출처 ? x.출처 + ' · ' : '') + '통장 글자(가족 부르는 말)'; }
      // 관계 짐작 — 부르는 말(자부·사위·손자 …)이 있으면 그것을, 없으면 「○○이 교육비」 글자로(앞 것이 이김)
      if (cue && x && !x.갈래 && !x._넥스관계 && (!x.관계짐작 || /^가족 짐작 — 통장 글자/.test(x.관계짐작))) { var kin = KIN_RE.exec(txt); var nr = kin ? kin[1] + (kin[1] === '자부' ? '(며느리)' : '') + ' 짐작 — 통장 글자 「' + String(r.내용 || '').trim().slice(0, 20) + '」' : '가족 짐작 — 통장 글자 「' + String(r.내용 || '').trim().slice(0, 20) + '」'; if (kin || !x.관계짐작) x.관계짐작 = nr; }
    } else if (/^경조비/.test(r.nature || '') && r.out > T.경조한번) r.nature = '';
  });

  // ⑦ 묶음 — 세무사님 칸 > GAS 후보(같은 상대와 나가고 들어온 돈이 둘 다 있으면 한 건)
  var both = {};
  R.forEach(function (r) { if (r.party && !r.inner && !FIN_RV_NOT_PARTY_.test(lane(r.party))) { var b = both[r.party.이름] || (both[r.party.이름] = { sum: 0 }); b[r.dir] = 1; b.sum += r.amt; } });
  R.forEach(function (r) {
    var u = urow(r);
    var b = r.party && both[r.party.이름]; r.bundleGas = b && b.i && b.o && b.sum >= T.큰돈 ? r.party.이름 + ' 오간 돈' : '';
    r.bundle = u.묶음 || r.bundleGas;
  });
  var bundles = {}, bList = [];
  R.forEach(function (r) {
    if (!r.bundle) return; var b = bundles[r.bundle];
    if (!b) { b = bundles[r.bundle] = { 이름: r.bundle, 상대: r.party ? r.party.이름 : '', 나감: 0, 들어옴: 0, 첫: r.d, 끝: r.d, 줄: 0, 세무사님: false }; bList.push(b); }
    if (r.out > 0) b.나감 += r.out; if (r.in > 0) b.들어옴 += r.in; if (r.d < b.첫) b.첫 = r.d; if (r.d > b.끝) b.끝 = r.d; b.줄++;
    if (urow(r).묶음) b.세무사님 = true; if (!b.상대 && r.party) b.상대 = r.party.이름;
  });
  bList.forEach(function (b) { var s = (U.bundles || {})[b.이름] || {}; b.순액 = b.나감 - b.들어옴; b.판단 = s.판단 === '생활비·부양' ? '가족비' : finCellUser_(s.판단); var nxb = finNexV_(U, 'bundle:' + b.이름); b.판단넥스 = nxb ? String(nxb.v) : ''; b.판단넥스근거 = nxb ? nxb.why || '' : ''; /* [2026.11.25] 옛 「생활비·부양」은 가족비로(세무사님 「권장대로」) */ b.메모 = s.메모 || ''; });

  // ⑧ 기간·흐름 갈래
  R.forEach(function (r) {
    r.period = finRvPeriod_(r, B);
    if (!r.own) { r.flow = '다른 사람 계좌'; return; }
    if (!r.krw) { r.flow = '외화(따로)'; return; }
    if (r.inner) { r.flow = '안에서 옮김'; return; }
    var l = lane(r.party), n = urow(r).성격 || r.nature || '';
    var g;
    if (r.self) g = '본인 다른 계좌(자료 없음)';
    else if (/^(생계비|가족비)/.test(n)) g = '생계·가족비'; // [2026.11.25] 사회통념 범위면 증여 아님(§46 5호) — 관련인보다 먼저
    else if (/^(경조비|종교활동비|기부)/.test(n)) g = '경조·종교';
    else if (FIN_RV_FAMILY_.test(l)) g = '관련인';
    else if (/매각|보증금|보험금|해지|만기/.test(n) || /매수인/.test(l)) g = r.in > 0 ? '다른 자산·처분' : (/보증금/.test(n) ? '보증금' : '다른 자산·취득');
    else if (/이자 수입|연금/.test(n)) g = '이자·연금';
    else if (/현금|수표/.test(n)) g = '현금·수표';
    else if (/적금·예금 넣음/.test(n)) g = '본인 다른 계좌(자료 없음)'; // [2026.11.25] 본인 적금·청약 등 — 그 상품 자료가 있어야 행방이 닫힘
    else if (/세금|공과금|병원|카드|보험료|생활비/.test(n) || /공과금|병원|금융기관|생활 결제처/.test(l)) g = '생활비·공과금·카드';
    else if (/^(세입자|임대인|매도인|공사·용역 업체|그 밖 거래처)$/.test(l) || /월세/.test(n)) g = '거래처·임대';
    else g = '그 밖';
    r.flow = g; r.lane = g;   // [2026.11.25] 「들어옴·나감」 글은 뺌 — 출금 줄은 빨간 글자로 보임(세무사님 11-25)
  });

  // ⑨ 짚을 곳 A~D
  var flags = [], fl = function (code, id, o) { var s = (U.flags || {})[code + ':' + id] || {}, nx = finNexV_(U, 'flag:' + code + ':' + id); flags.push(Object.assign({ 번호: code, id: code + ':' + id, 상태: finCellUser_(s.상태), 메모: s.메모 || '', 상태넥스: nx ? String(nx.v) : '', 상태넥스근거: nx ? nx.why || '' : '' }, o)); (o.rows || []).forEach(function (r) { (r.flags = r.flags || []).indexOf(code) === -1 && r.flags.push(code); }); };
  var D10 = B.D ? finRvAddY_(B.D, -10) : '';
  acctList.forEach(function (a) {
    if (!a.rows.length) return;
    var first = a.rows.reduce(function (m, r) { return r.d < m ? r.d : m; }, a.rows[0].d), lastD = a.rows.reduce(function (m, r) { return r.d > m ? r.d : m; }, a.rows[0].d);
    var lastBal = (function () { var L = a.rows.slice().sort(function (p, q) { return p.d < q.d ? -1 : p.d > q.d ? 1 : (p.t || '') < (q.t || '') ? -1 : 1; }); var z = L[L.length - 1]; return z.bal; })();
    if (!a.own) { fl('A3', 'acct:' + a.acct, { 갈래: 'A 자료 빈틈', 짚을것: '피상속인 아닌 사람 계좌 자료가 섞여 있음 — 전체 잔액에서 뺌', 날짜: first + ' ~ ' + lastD, 상대: a.holder, 까닭: '예금주 ' + a.holder + ' — 관련인 쪽 자료라면 피상속인 계좌에서 간 돈의 도착지로 이어 봄', 준비: '관련인 표에 그 사람을 넣어 주세요' }); return; }
    if (D10 && first > finRvAddD_(D10, 60)) fl('A1', 'start:' + a.acct, { 갈래: 'A 자료 빈틈', 짚을것: a.acct + ' — 자료가 ' + first + '부터(상속개시 10년 전 ' + D10 + '부터 필요)', 날짜: first, 금액: a.rows[0].bal, 까닭: '과세관청은 피상속인 금융재산을 조회해 계좌·기간을 안다 — 그 계좌를 그때 열었는지, 앞 자료가 빠졌는지', 준비: a.acct + ' 거래내역 ' + D10 + ' ~ ' + first, want: { 무엇: a.acct + ' 거래내역 ' + D10 + ' ~ ' + first + '(계좌를 그때 연 것이면 개설일 확인)', 왜: '10년 자료에 못 미침' } });
    if (B.D && lastD < finRvAddD_(B.D, -60) && lastBal) fl('A1', 'end:' + a.acct, { 갈래: 'A 자료 빈틈', 짚을것: a.acct + ' — 자료가 ' + lastD + '까지(잔액 ' + finRvWon_(lastBal) + '원 남음)', 날짜: lastD, 금액: lastBal, 까닭: '상속개시일까지의 자료가 없으면 그 뒤 인출을 볼 수 없다', 준비: a.acct + ' 거래내역 ' + lastD + ' ~ ' + B.D, want: { 무엇: a.acct + ' 거래내역 ' + lastD + ' ~ ' + B.D, 왜: '상속개시일까지 자료 없음' } });
  });
  (opt.notTx || []).forEach(function (c) { if (/재산|조회|회보|상속인|금융/.test(c.파일 + ' ' + c.내용)) fl('A1', 'doc:' + c.파일, { 갈래: 'A 자료 빈틈', 짚을것: '조회 결과 서류 — 계좌 목록과 맞대 보기', 날짜: '', 상대: '', 까닭: '조회된 계좌 중 거래내역을 안 받은 계좌가 있으면 과세관청만 보는 자료가 된다(자동 맞대기는 아직 — 서류를 보시고 빠진 계좌를 받을 자료에)', 준비: c.파일 }); });
  // A2·A4 — 같은 상대(상대 계좌번호, 없으면 글자)끼리 한 건으로 모은다
  var gA = {}, gKey = function (code, r) { var dg = String(r.상대계좌 || '').replace(/[^\d]/g, ''); return code + ':' + (dg.length >= 6 ? 'acct' + dg : 'txt' + (r.best ? r.best.n : '-')); };
  var gAdd = function (code, r, o) { var k = gKey(code, r), g = gA[k] || (gA[k] = { code: code, o: o, rows: [] }); g.rows.push(r); };
  R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner) return;
    if (r.selfMaybe) gAdd('A2', r, { 짚을것: '계좌번호만 찍힌 큰돈 — 피상속인 다른 예금·적금인지', 까닭: '이름 없이 계좌번호로 오간 큰돈은 대개 본인 예금·적금(신규·만기) — 그 계좌가 피상속인 것이면 자료가 빠진 것이고, 아니면 받은 사람을 밝혀야 한다', 무엇: '계좌 ' + (r.상대계좌 || r.내용 || r.상대) + ' — 누구 명의인지·거래내역' });
    else if (r.self) gAdd('A2', r, { 짚을것: '피상속인 다른 계좌·상품으로 오갔는데 그 자료가 없음', 까닭: '피상속인 다른 계좌(또는 상품)가 있다는 뜻 — 그 계좌는 과세관청이 조회로 본다', 무엇: (function () { var w = ((/\d/.test(r.상대은행 || '') ? '' : (r.상대은행 || '')) + ' ' + (r.상대계좌 || '')).trim(); var t = String(r.내용 || r.상대 || r.거래구분 || r.txt || '').trim(); return '피상속인 다른 계좌·상품 거래내역 — ' + (w || (t ? '통장에 「' + t + '」로 찍힌 것(어느 계좌인지 확인)' : '받는 이·보낸 이 글자가 없는 줄(그 날짜·금액이 오간 계좌 확인)')); })() });
    else if (r.out >= T.큰돈 && /증권|투자|정기예금|적금|신탁|펀드|CMA|청약|채권|ISA/i.test(r.txt) && !/카드/.test(r.txt)) gAdd('A2', r, { 짚을것: '금융상품으로 간 돈 — 그 상품 자료 없음', 까닭: '증권·예금·보험 상품은 상속재산이거나 그 해지금이 다시 어디로 갔는지 본다', 무엇: (r.best ? r.best.raw : '') + ' 상품 내역(잔고·해지)' });
    if (r.out > 0 && /해지|만기/.test(r.txt) && r.bal === 0 && !/이자|세금|제세|세액/.test(String(r.내용 || '') + String(r.상대 || ''))) gAdd('A4', r, { 짚을것: '해지금이 간 곳이 보이지 않음', 까닭: '해지·만기 돈의 도착지를 본다', 무엇: '' });
  });
  Object.keys(gA).forEach(function (k) {
    var g = gA[k], L = g.rows, sum = L.reduce(function (s, r) { return s + r.amt; }, 0), who = L[0].best ? L[0].best.raw : (L[0].상대계좌 || '');
    if (g.code === 'A2' && sum < T.큰돈 / 10 && L.length < 3) return; // 몇만 원 한두 줄은 짚지 않음(합계 100만원·3줄 아래)
    var span = L[0].d + (L.length > 1 ? ' ~ ' + L[L.length - 1].d : '');
    fl(g.code, k.slice(g.code.length + 1), { 갈래: 'A 자료 빈틈', 짚을것: g.o.짚을것 + (L.length > 1 ? ' — ' + L.length + '줄' : ''), 날짜: span, 금액: sum, 상대: who + (L[0].상대계좌 ? ' ' + L[0].상대계좌 : ''), 까닭: g.o.까닭, 준비: g.o.무엇 || '해지금 받은 계좌', rows: L,
      want: g.o.무엇 ? { 무엇: g.o.무엇, 왜: span + ' ' + L.length + '줄 ' + finRvWon_(sum) + '원' } : null });
  });
  // 관련인 계좌 자료(A3)·사전증여(C)
  var fam = rels.filter(function (x) { return FIN_RV_FAMILY_.test(lane(x)); });
  var s13 = [];
  fam.forEach(function (x) {
    var heir = lane(x) === '상속인', yrs = heir ? 10 : 5, L = R.filter(function (r) { return r.party === x && r.own && !r.inner; });
    var inWin = B.상속아님 ? L : L.filter(function (r) { return finRvBefore_(r, B, yrs); });
    var by = {}; L.forEach(function (r) { var y = r.d.slice(0, 4), o = by[y] || (by[y] = { 나감: 0, 들어옴: 0, 줄: 0 }); o.나감 += r.out || 0; o.들어옴 += r.in || 0; o.줄++; });
    var outW = inWin.reduce(function (s, r) { return s + (r.out || 0); }, 0), inW = inWin.reduce(function (s, r) { return s + (r.in || 0); }, 0);
    // [2026.11.25] 그 가운데 생계비·가족비·경조비(사회통념 범위면 증여 아님 — §46 5호·시행령 §35④) — 해마다 합계도
    var isNorm = function (r) { return r.out > 0 && /^(생계비|가족비|경조비)/.test(urow(r).성격 || r.nature || ''); };
    var normW = inWin.filter(isNorm).reduce(function (s, r) { return s + r.out; }, 0), normBy = {};
    L.filter(isNorm).forEach(function (r) { var y = r.d.slice(0, 4); normBy[y] = (normBy[y] || 0) + r.out; });
    s13.push({ x: x, heir: heir, yrs: yrs, by: by, 나감: outW, 들어옴: inW, 순액: outW - inW, 줄: inWin.length, 확정: !!x.갈래, rows: L, 사회통념: normW, 사회통념해마다: normBy });
    if (T.사회통념한도) Object.keys(normBy).forEach(function (y) { if (normBy[y] > T.사회통념한도) fl('C8', 'norm:' + x.이름 + ':' + y, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + ' ' + y + '년 생계비·가족비·경조비 ' + finRvWon_(normBy[y]) + '원 — 정하신 사회통념 한도(' + finRvWon_(T.사회통념한도) + '원) 넘음', 날짜: y, 금액: normBy[y], 상대: x.이름, 까닭: '넘는 몫은 사회통념상 인정되는 생활비·교육비로 보기 어려울 수 있다(§46 5호)', 준비: '그 해 쓰임(교육비 영수증·생활 사정)', rows: L.filter(function (r) { return isNorm(r) && r.d.slice(0, 4) === y; }) }); });
    if (!L.length) return;
    if (outW >= T.큰돈) fl('A3', 'rel:' + x.이름, { 갈래: 'A 자료 빈틈', 짚을것: x.이름 + '(' + lane(x) + ') 쪽 계좌 자료', 날짜: '', 금액: outW, 상대: x.이름, 까닭: '도착한 쪽(관련인 계좌)은 납세자가 내지 않지만 조사에서 볼 수 있다[확인 필요 — 조회 근거 조문]', 준비: x.이름 + ' 계좌의 받은 날 전후 내역·쓰임', want: { 무엇: x.이름 + ' 계좌 — 피상속인에게서 받은 날 전후 내역·쓰임', 왜: (B.상속아님 ? '전체 기간 ' : yrs + '년 안 ') + finRvWon_(outW) + '원 받음', 고를것: true } });
    fl('C1', 'rel:' + x.이름, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + '(' + lane(x) + (x.갈래 ? '' : ' — 짐작') + ')에게 간 돈 — ' + (B.상속아님 ? '전체 기간' : yrs + '년 안'), 날짜: inWin.length ? inWin[0].d + ' ~ ' + inWin[inWin.length - 1].d : '', 금액: outW, 상대: x.이름, 까닭: '나감 ' + finRvWon_(outW) + ' · 들어옴 ' + finRvWon_(inW) + ' · 순액 ' + finRvWon_(outW - inW) + '원(' + inWin.length + '줄) — 증여·대여·생활비 판단', 준비: '차용증·이자·상환 내역, 생활비라면 쓰임', rows: inWin });
    var rp = L.filter(function (r) { return r.repeat && r.out > 0; });
    if (rp.length >= 3) fl('C2', 'rel:' + x.이름, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + '에게 매달 같은 금액', 날짜: rp[0].d + ' ~ ' + rp[rp.length - 1].d, 금액: rp.reduce(function (s, r) { return s + r.out; }, 0), 상대: x.이름, 까닭: '나눠 준 증여로 볼 수 있다 — 생활비·부양인지', 준비: '생활비·부양 사정', rows: rp });
    L.filter(function (r) { return r.in >= T.큰돈; }).forEach(function (r) { fl('C5', r.k, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + '에게서 들어온 돈', 날짜: r.d, 금액: r.in, 상대: x.이름, 까닭: '빌려준 돈을 돌려받은 것인지, 거꾸로 준 것인지', 준비: '성격', rows: [r] }); });
    var ct = String((x.거래계약 || '') + ' ' + (x.계약글 || '')), dm = ct.match(/\d{4}[-.]\d{1,2}[-.]\d{1,2}/g) || [];
    dm.map(finRvYmd_).filter(String).forEach(function (cd) {
      var near = R.filter(function (r) { return r.own && !r.inner && r.out >= T.큰돈 && Math.abs(finRvDays_(cd, r.d)) <= 30; });
      if (near.length) fl('C4', 'rel:' + x.이름 + ':' + cd, { 갈래: 'C 사전증여(§13)', 짚을것: x.이름 + ' 거래·계약(' + cd + ') 전후 피상속인 인출', 날짜: cd, 금액: near.reduce(function (s, r) { return s + r.out; }, 0), 상대: x.이름, 까닭: '관련인 재산 취득 자금의 출처로 본다', 준비: x.이름 + ' 취득 서류·자금 출처', rows: near });
    });
  });
  bList.forEach(function (b) { if (b.나감 && b.들어옴) fl('C3', 'bundle:' + b.이름, { 갈래: 'C 사전증여(§13)', 짚을것: b.이름 + ' — 나갔다 돌아온 돈', 날짜: b.첫 + ' ~ ' + b.끝, 금액: b.순액, 상대: b.상대, 까닭: '나감 ' + finRvWon_(b.나감) + ' · 들어옴 ' + finRvWon_(b.들어옴) + ' — 남은 순액이 증여 또는 대여 채권', 준비: '대여면 차용증·이자·남은 원금(상속재산 채권)', rows: R.filter(function (r) { return r.bundle === b.이름; }) }); });
  // B 추정상속
  var two = R.filter(function (r) { return r.own && r.krw && finRvBefore_(r, B, 2); });
  two.forEach(function (r) {
    if (r.inner || !(r.out >= T.큰돈)) return;
    var n = urow(r).성격 || r.nature || '';
    if (/현금 인출|수표|용도 모름|계좌번호만/.test(n) || (!r.party && !r.best)) fl('B2', r.k, { 갈래: 'B 추정상속(§15)', 짚을것: (/계좌번호만/.test(n) ? '계좌번호만 찍힌 돈 — 본인 예금이면 그 자료로 소명' : '행방이 끊긴 돈 — ' + (n || '상대 모름')), 날짜: r.d, 금액: r.out, 상대: r.best ? r.best.raw : '', 까닭: '2년 안 인출 — 용도를 소명하지 못하면 상속재산으로 추정', 준비: '쓰임(영수증·계약서·받은 사람)', rows: [r] });
    else if (!r.party && !/세금|공과금|병원|카드|보험료|취득대금|해지|본인/.test(n)) fl('B2', r.k, { 갈래: 'B 추정상속(§15)', 짚을것: '받은 사람과의 관계 모름 — ' + r.best.raw, 날짜: r.d, 금액: r.out, 상대: r.best.raw, 까닭: '2년 안 인출 — 받은 사람이 누구인지(관련인인지) 밝히지 못하면 용도 소명이 안 된다', 준비: '받은 사람·쓰임 — 관련인 표에 넣어 주세요', rows: [r] });
  });
  if (B.D) {
    var near = R.filter(function (r) { return r.own && r.krw && !r.inner && r.out > 0 && r.d <= B.D && r.d >= finRvAddD_(B.D, -T.직전일); });
    var nearSum = near.reduce(function (s, r) { return s + r.out; }, 0);
    if (nearSum >= T.큰돈) fl('B3', 'near', { 갈래: 'B 추정상속(§15)', 짚을것: '상속개시 전 ' + T.직전일 + '일 나간 돈', 날짜: finRvAddD_(B.D, -T.직전일) + ' ~ ' + B.D, 금액: nearSum, 까닭: near.length + '줄 — 사망 직전에 몰린 인출은 집중해서 본다', 준비: '큰 줄부터 쓰임', rows: near.filter(function (r) { return r.out >= T.큰돈 / 10; }) });
    var aft = R.filter(function (r) { return r.own && r.krw && !r.inner && r.out > 0 && (r.d > B.D || (r.d === B.D && (!B.Dt || !r.t || r.t.slice(0, 5) >= B.Dt))); });
    [['day', aft.filter(function (r) { return r.d === B.D; }), '상속개시 당일 인출' + (B.Dt ? '(사망 시각 뒤·시각 없는 줄)' : '(시각 확인)')], ['after', aft.filter(function (r) { return r.d > B.D; }), '상속개시 뒤 인출']].forEach(function (p) {
      var L = p[1]; if (!L.length) return;
      fl('B3', p[0], { 갈래: 'B 추정상속(§15)', 짚을것: p[2] + ' — ' + L.length + '줄', 날짜: L[0].d + (L.length > 1 ? ' ~ ' + L[L.length - 1].d : ''), 금액: L.reduce(function (s, r) { return s + r.out; }, 0), 상대: L.slice().sort(function (a, b) { return b.out - a.out; }).slice(0, 3).map(function (r) { return r.party ? r.party.이름 : r.best ? r.best.raw : (r.nature || '상대 모름'); }).join(' · '), 까닭: '사망 뒤 인출은 예금 자체(상속재산)로 본다 — 당일은 시각으로 가름. 장례비·공과금이면 그 증빙', 준비: '거래 시각·쓰임', rows: L });
    });
  }
  // 쪼갠 현금 인출 — 며칠 안 큰돈 아래로 여러 번, 합하면 큰돈 넘음
  var cash = R.filter(function (r) { return r.own && r.krw && !r.inner && r.out > 0 && r.out < T.큰돈 && /현금 인출|수표|글자 없음/.test(urow(r).성격 || r.nature || '') && (!D10 || r.d >= D10); }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  for (var ci = 0; ci < cash.length;) {
    var j = ci, sum = 0; while (j < cash.length && finRvDays_(cash[ci].d, cash[j].d) <= T.현금쪼갬일 - 1) { sum += cash[j].out; j++; }
    if (j - ci >= 2 && sum >= T.현금쪼갬합계) { fl('B4', cash[ci].k, { 갈래: 'B 추정상속(§15)', 짚을것: '며칠 사이 나눠 뽑은 현금 ' + (j - ci) + '번', 날짜: cash[ci].d + ' ~ ' + cash[j - 1].d, 금액: sum, 까닭: '나눠 뽑은 현금은 합계로 본다[확인 필요 — 고액현금거래 보고 기준 원문]', 준비: '합계 기준 쓰임', rows: cash.slice(ci, j) }); ci = j; } else ci++;
  }
  // C6 — 받은 사람을 알 수 없는 큰 현금·수표·글자 없는 인출(10년 — 2년 안은 B2에서 봄). 받은 사람이 상속인이면 사전증여, 아니면 쓰임 소명
  R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner || r.self || !(r.out >= T.큰돈) || r.party || (D10 && r.d < D10) || finRvBefore_(r, B, 2)) return;
    var n = urow(r).성격 || r.nature || '';
    if (/현금 인출|수표|용도 모름/.test(n)) fl('C6', r.k, { 갈래: 'C 사전증여(§13)', 짚을것: '받은 사람 모를 큰 ' + (/수표/.test(n) ? '수표' : /현금/.test(n) ? '현금' : '인출'), 날짜: r.d, 금액: r.out, 상대: '', 까닭: '수표·현금은 누가 받았는지 추적된다 — 상속인(10년)·그 밖(5년)에게 갔으면 사전증여', 준비: '받은 사람·쓰임(수표면 사본·지급 내역)', rows: [r] });
  });
  // D 큰돈 출처·행방(B5 처분대금 포함)
  var bigDay = {};
  R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner || r.self || !(r.in >= T.큰돈) || /이자 수입|연금/.test(urow(r).성격 || r.nature || '')) return;
    if (D10 && r.d < D10) return;
    var sale = /매각대금/.test(urow(r).성격 || r.nature || '');
    fl(sale ? 'B5' : 'D1', r.k, { 갈래: sale ? 'B 추정상속(§15)' : 'D 큰돈 출처·행방', 짚을것: sale ? '처분대금으로 보이는 돈' : '크게 들어온 돈', 날짜: r.d, 금액: r.in, 상대: r.party ? r.party.이름 : r.best ? r.best.raw : '', 까닭: sale ? '부동산·주식 처분대금은 §15 재산 종류 ②·③ 기준 — 쓰임을 본다' : '들어온 돈의 출처와, 그 돈이 간 곳', 준비: '출처 서류(계약서·보험·보증금)', rows: [r] });
    (bigDay[r.d] = bigDay[r.d] || []).push(r);
  });
  // D2 — 큰 유입(같은 날 것은 합쳐서)이 90일 안에 간 곳. 앞 유입이 이미 짚은 줄은 다시 세지 않는다
  var usedD2 = {};
  Object.keys(bigDay).sort().forEach(function (d) {
    var L = bigDay[d], inSum = L.reduce(function (s, r) { return s + r.in; }, 0); if (inSum < T.큰돈 * 5) return;
    var after = R.filter(function (z) { return z.own && z.krw && !z.inner && z.out > 0 && !usedD2[z.k] && z.d >= d && finRvDays_(d, z.d) <= 90; }).sort(function (a, b) { return b.out - a.out; });
    var take = [], acc = 0; after.forEach(function (z) { if (acc < inSum && z.out >= T.큰돈 / 10) { take.push(z); acc += z.out; usedD2[z.k] = 1; } });
    if (take.length) fl('D2', d, { 갈래: 'D 큰돈 출처·행방', 짚을것: d + ' 들어온 ' + finRvWon_(inSum) + '원 — 90일 안 나간 곳', 날짜: d + ' ~ ' + finRvAddD_(d, 90), 금액: acc, 상대: take.slice(0, 3).map(function (z) { return z.party ? z.party.이름 : z.best ? z.best.raw : (z.nature || '상대 모름'); }).join(' · '), 까닭: '큰 유입 뒤 줄어든 돈이 B·C로 이어지는 줄기', 준비: '큰 줄부터 쓰임', rows: take });
  });

  // [2026.11.25] A5 — 피상속인이 낸 보험료(보험회사별 합계). 피상속인이 보험료를 낸 보험의 보험금은 상속재산으로 본다(상증법 §8) — 과세관청은 보험 계약을 조회로 안다
  var prem = {};
  R.forEach(function (r) {
    if (!r.own || !r.krw || r.inner || !(r.out > 0) || (D10 && r.d < D10)) return;
    if (!/^보험료$/.test(urow(r).성격 || r.nature || '')) return;
    var w = r.party ? r.party.이름 : r.best ? finLnKey_(r.best.raw) || r.best.raw : '보험(상대 모름)', g = prem[w] || (prem[w] = { rows: [], sum: 0 });
    g.rows.push(r); g.sum += r.out;
  });
  Object.keys(prem).forEach(function (w) {
    var g = prem[w]; if (g.sum < T.목록기준) return;
    fl('A5', 'ins:' + w, { 갈래: 'A 자료 빈틈', 짚을것: '피상속인이 낸 보험료 — ' + w + ' ' + g.rows.length + '회', 날짜: g.rows[0].d + ' ~ ' + g.rows[g.rows.length - 1].d, 금액: g.sum, 상대: w, 까닭: '피상속인이 보험료를 낸 보험의 보험금은 상속재산으로 본다(상증법 §8) — 계약자·피보험자·수익자·해지환급금은 과세관청이 조회로 안다', 준비: w + ' 보험계약 내역', rows: g.rows, want: { 무엇: w + ' 보험계약 내역(계약자·피보험자·수익자·해지환급금·보험금 지급)', 왜: '피상속인이 보험료 ' + finRvWon_(g.sum) + '원(' + g.rows.length + '회) 냄' } });
  });
  // [2026.11.25] B6 — 상속개시 전 부담한 채무(상증법 §15① 2호: 1년 안 2억원·2년 안 5억원 넘게 부담한 채무의 용도가 명백하지 않으면 상속 추정)
  var s15d = !B.D ? [] : [1, 2].map(function (y) {
    var L = R.filter(function (r) { return r.own && r.krw && !r.inner && r.in > 0 && finRvBefore_(r, B, y) && /대출받은 돈|^차입$/.test(urow(r).성격 || r.nature || ''); });
    var sum = L.reduce(function (s, r) { return s + r.in; }, 0), 기준 = y === 1 ? 200000000 : 500000000;
    if (sum >= 기준) fl('B6', 'debt' + y, { 갈래: 'B 추정상속(§15)', 짚을것: y + '년 안 부담한 채무(대출로 들어온 돈)가 기준(' + finRvWon_(기준) + '원) 넘음', 날짜: finRvAddY_(B.D, -y) + ' ~ ' + B.D, 금액: sum, 까닭: '상증법 §15① 2호 — 부담한 채무의 용도를 소명하지 못하면 상속받은 것으로 추정(통장에 대출로 찍힌 돈만 셈 — 개인에게 빌린 돈은 세무사님 성격 「차입」 ✎)', 준비: '대출 계약서·쓰임', rows: L });
    return { y: y, 채무: sum, 기준: 기준, 넘음: sum >= 기준, 줄: L.length };
  });

  // ⑩ §15 추정상속 셈(1년·2년)
  // [2026.11.25] 자동소명(GAS) — 세무사님 「내가 기재하지 않아도 거래내용에서 자동으로 소명이 되는 것이 상당히 많을 텐데?」 /
  //  「자동소명액과 내가직접입력하는 추가소명액과 소명액합계로 칸을 구분」. 시행령 §11②(거래상대방이 확인되지 않거나 취득한 재산이
  //  확인되지 않는 경우 등은 용도가 명백하지 않음)의 반대 — 통장에서 상대·용도가 보이는 출금은 자동소명으로 센다.
  //  성격은 세무사님 「성격 ✎」이 먼저(고치시면 자동소명이 따라 바뀜). 자동소명 까닭은 10년 모든 출금 줄에 적고, 셈은 2년 안만.
  //  「소명 ✎」에 세무사님 글이 있으면 그 출금 전액이 소명(추가소명) — 글 맨 앞에 금액을 적으시면(예: 「3,000,000 간병비」) 그 금액만.
  var SM_NAT = /^(세금|장례비|생활비|주거비|회비·모임|공과금·관리비|카드대금|카드·간편결제|보험료|병원비|대출 상환·이자|차입 상환|이자 지급|생계비|가족비|경조비|종교활동비|교육비|기부·후원|보증금 돌려줌|취득대금|대여|적금·예금 넣음|사전증여 의심|관련인에게 감|용돈|월세|본인 다른 계좌|자기 돈 왕복|안에서 옮김)/;
  var SM_NO = /^(현금 인출|수표|용도 모름|계좌번호만|바깥 — 안에서 옮김 아님)/;
  var SM_FAM = /^(상속인|상속인 아닌 가족·친척|특수관계 법인)$/, SM_KNOWN = /^(금융기관·보험|병원·요양|공과금·세금|생활 결제처|세입자|임대인|매수인|매도인|공사·용역 업체)$/;
  R.forEach(function (r) {
    r.smAuto = 0; r.smWhy = ''; r.smSum = 0;
    if (!r.own || !r.krw || !(r.out > 0)) return;
    if (r.inner && r.pair) return; // 짝이 있는 안에서 옮김은 ② 재예입으로 이미 빠짐
    var un = urow(r).성격 || '', nat = un || r.nature || '', ln = r.party ? lane(r.party) : '';
    if (r.inner) { r.smAuto = r.out; r.smWhy = '본인 다른 계좌(짝 자료 없음)'; }
    else if (SM_NAT.test(nat)) { r.smAuto = r.out; r.smWhy = SM_FAM.test(ln) ? '관련인에게 감 — 5절 사전증여로 셈' : '성격 ' + nat.replace(/\(.*$/, ''); }
    else if (!un && !SM_NO.test(nat) && SM_FAM.test(ln)) { r.smAuto = r.out; r.smWhy = '관련인에게 감 — 5절 사전증여로 셈'; }
    else if (!un && !SM_NO.test(nat) && SM_KNOWN.test(ln)) { r.smAuto = r.out; r.smWhy = '상대 ' + ln; }
    // [2026.11.25] 「소명 ✎」 한 칸 — GAS 글(「자동 · …」)이면 자동소명, 세무사님 글이면 추가소명(자동 대신), 「아님」이면 소명에서 뺌
    var t = finCellUser_(urow(r).소명액);
    // [2026.11.26] 세무사님 글이 없으면 넥스 답(「row:열쇠:소명」 — 보라, 잠정)도 추가소명처럼 셈
    var nxS = t ? null : finNexV_(U, 'row:' + r.k + ':소명'); if (nxS) { t = String(nxS.v).trim(); r.smWho = 'nex'; } else if (t) r.smWho = 'user';
    var m = /^-?[\d,]+(?:\.\d+)?(?=\s|원|$)/.exec(t), n = m ? finRvNum_(m[0]) : null;
    r.smText = t;
    if (/^(아님|소명 ?아님|소명 ?안 ?됨)/.test(t)) { r.smAuto = 0; r.smSum = 0; r.smNo = true; }
    else if (t) { r.smAuto = 0; r.smSum = Math.max(0, Math.min(r.out, n == null ? r.out : n)); }
    else r.smSum = r.smAuto ? r.out : 0;
    if (!finRvBefore_(r, B, 2)) { r.smSumOut = r.smSum; r.smSum = 0; r.smAutoOut = r.smAuto; r.smAuto = 0; } // 2년 밖은 까닭만 보이고 셈에는 안 넣음
  });
  var s15 = [1, 2].map(function (y) {
    var W = R.filter(function (r) { return r.own && r.krw && finRvBefore_(r, B, y); });
    var 인출 = W.reduce(function (s, r) { return s + (r.out || 0); }, 0), 재예입 = W.filter(function (r) { return r.inner && r.in > 0; }).reduce(function (s, r) { return s + r.in; }, 0);
    var O = W.filter(function (r) { return r.out > 0; });
    var 자동 = O.reduce(function (s, r) { return s + (r.smAuto || 0); }, 0), 소명 = O.reduce(function (s, r) { return s + (r.smSum || 0); }, 0), 추가 = 소명 - 자동;
    var 추가별 = O.filter(function (r) { return !r.smAuto && r.smSum > 0; }).map(function (r) { return { d: r.d, 상대: r.party ? r.party.이름 : r.best ? r.best.raw : '', out: r.out, 인정: r.smSum, 내용: (r.smWho === 'nex' ? '넥스 · ' : '') + r.smText }; });
    var 자동별 = {}; O.forEach(function (r) { if (r.smAuto) { var k = r.smWhy.replace(/^성격 /, ''); 자동별[k] = (자동별[k] || 0) + r.smAuto; } });
    var 순 = 인출 - 재예입, 기준 = y === 1 ? 200000000 : 500000000, 미소명 = Math.max(0, 순 - 소명), 차감 = Math.min(순 * 0.2, 200000000);
    return { y: y, 인출: 인출, 재예입: 재예입, 순: 순, 기준: 기준, 넘음: 순 >= 기준, 자동: 자동, 추가: 추가, 소명: 소명, 자동별: 자동별, 추가별: 추가별, 미소명: 미소명, 차감: Math.round(차감), 추정: 순 >= 기준 && 미소명 >= 차감 ? Math.round(미소명 - 차감) : 0, 줄: W.length };
  });
  if (B.D) s15.forEach(function (s) { if (s.넘음) fl('B1', 'y' + s.y, { 갈래: 'B 추정상속(§15)', 짚을것: s.y + '년 안 순인출이 기준(' + finRvWon_(s.기준) + '원) 넘음', 날짜: finRvAddY_(B.D, -s.y) + ' ~ ' + B.D, 금액: s.순, 까닭: '미소명 ' + finRvWon_(s.미소명) + ' − 차감 ' + finRvWon_(s.차감) + ' = 추정 ' + finRvWon_(s.추정) + '원(소명액 = 자동소명 ' + finRvWon_(s.자동) + ' + 추가소명 ' + finRvWon_(s.추가) + ')', 준비: '「추정상속(§15)」 탭 줄별 쓰임' }); });

  // ⑪ 흐름(해마다·달마다)
  var flowBy = function (keyOf) {
    var o = {}, keys = [];
    order.forEach(function (ix) {
      var r = R[ix]; if (!r.own || !r.krw) return; var k = keyOf(r), f = o[k];
      if (!f) { f = o[k] = { k: k, 시작: r.total != null ? r.total - ((r.in || 0) - (r.out || 0)) - (r.start || 0) : null, 끝: null, 들어옴: {}, 나감: {}, 안: 0, 자료시작: 0, 끊김: 0 }; keys.push(k); }
      if (r.start) f.자료시작 += r.start;
      if (r.gap) f.끊김 += r.gap;
      if (r.inner) f.안 += r.out || 0;
      else if (r.lane) { var side = r.in > 0 ? f.들어옴 : f.나감; side[r.lane] = (side[r.lane] || 0) + r.amt; }
      f.끝 = r.total;
    });
    return keys.map(function (k) { return o[k]; });
  };
  var years = flowBy(function (r) { return r.d.slice(0, 4); }), months = flowBy(function (r) { return r.d.slice(0, 7); });

  // 관련인 통계
  rels.forEach(function (x) { var L = R.filter(function (r) { return r.party === x; }); x._n = L.length; x._in = L.reduce(function (s, r) { return s + (r.in || 0); }, 0); x._out = L.reduce(function (s, r) { return s + (r.out || 0); }, 0); x._first = L.length ? L.reduce(function (m, r) { return r.d < m ? r.d : m; }, L[0].d) : ''; x._last = L.length ? L.reduce(function (m, r) { return r.d > m ? r.d : m; }, L[0].d) : ''; });
  // [2026.11.25] ② 증감분석 — 구간(상속개시일 기준)·분기·크게 줄어든 구간(D3)
  var quarters = flowBy(function (r) { return r.d.slice(0, 4) + '-' + (Math.floor((Number(r.d.slice(5, 7)) - 1) / 3) + 1) + '분기'; });
  var segs = B.D ? flowBy(function (r) { return FIN_TG_SEG_[r.period] || r.period || '?'; }) : [];
  var drops = finTgDrops_(R, order, T);
  drops.forEach(function (d) { if (d.설명필요 + d.관련인으로 >= T.큰돈) fl('D3', d.시작, { 갈래: 'D 큰돈 출처·행방', 짚을것: '예금이 크게 줄어든 구간 — ' + finRvWon_(d.줄어듦) + '원(' + d.날수 + '일)', 날짜: d.시작 + ' ~ ' + d.끝, 금액: d.설명필요 + d.관련인으로, 상대: d.큰상대.slice(0, 3).join(' · '), 까닭: '쓰임 안 보이는 유출 ' + finRvWon_(d.설명필요) + '원 · 관련인으로 ' + finRvWon_(d.관련인으로) + '원 — 과세관청은 예금 잔액이 크게 줄어든 때부터 본다', 준비: '그 구간 큰 줄의 쓰임·받은 사람', rows: d.rows }); });
  // ③ 분석대상자(네 갈래)·C7
  var targets = finTgTargets_(R, rels, B, T, lane, fl, function () { return flags; });
  // [2026.11.25] 서류로 정하지 못한 기본 사실(상속개시일·상속인·회보서 계좌) → 받을 자료(FinDocs.js)
  // [2026.11.26] 조사 사건 — 신고와 다른 곳(E)·조사청이 묻는 곳(F)(FinFiled.js)
  var fdx = { B: B, R: R, accts: acctList, rels: rels, s13: s13, s15: s15 };
  finFdFlags_(fl, fdx, U);
  finDocFlags_(fl, B, U, rels, acctList);
  if (B.상속아님) { flags = finPlainFlags_(flags); s15 = []; s13 = []; s15d = []; }
  // 짚을 곳 중요도(금액 × 배운 성적)
  flags.forEach(function (f) { var r0 = (f.rows || [])[0]; f.성격열쇠 = r0 ? (r0.nature || '') : ''; var sc = finLnScore_(f, opt.learn); f.중요도 = sc.점수; f.배움 = sc.배움; if (sc.배움) learnUsed.flags++; });
  var order2 = finFdAuditCase_(U) ? { F: 0, E: 1, A: 2, B: 3, C: 4, D: 5 } : { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5 }; // [2026.11.26] 조사 사건은 조사청이 묻는 곳·신고와 다른 곳이 맨 위
  flags.sort(function (a, b) { return order2[a.번호.charAt(0)] - order2[b.번호.charAt(0)] || (b.중요도 || 0) - (a.중요도 || 0) || a.번호.localeCompare(b.번호); });
  var res = { B: B, R: R, order: order, accts: acctList, rels: rels, bundles: bList, flags: flags, s15: s15, s13: s13, years: years, months: months, starts: starts, breaks: breaks, learned: learned, newCand: newCand,
    change: { segs: segs, quarters: quarters, drops: drops }, targets: targets, learnUsed: learnUsed, byContract: byContract, s15d: s15d, filedCmp: fdx.filedCmp || [], fdDesig: fdx.fdDesig || [] };
  res.unknown = finRvUnknown_(res, U); // [2026.11.26] 성격 모름 글자(여쭐 것 ㉡에도 씀)
  finAnsAll_(res, U); // [2026.11.25] 노란 칸 답안·여쭐 것(FinDocs.js)
  return res;
}

// ---------- 보관 파일 ----------
function finRvLoad_(folder) {
  var it = folder.getFilesByName(FIN_RV_FILE_), U = null, f = null;
  if (it.hasNext()) { f = it.next(); try { U = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { U = null; } }
  U = U || {}; ['rows', 'bundles', 'flags', 'base', 'excel', 'wants'].forEach(function (k) { if (!U[k] || typeof U[k] !== 'object' || Array.isArray(U[k])) U[k] = {}; }); if (!Array.isArray(U.rel)) U.rel = [];
  return { f: f, U: U };
}
function finRvSave_(folder, S) { var t = JSON.stringify(S.U); if (S.f) S.f.setContent(t); else S.f = folder.createFile(FIN_RV_FILE_, t, 'application/json'); }

// ---------- 시트에서 세무사님 칸 거두기 ----------
function finRvHdrIdx_(hdr) { var o = {}; hdr.forEach(function (h, i) { h = String(h || '').trim(); if (h && o[h] === undefined) o[h] = i; }); if (o['소명 ✎'] === undefined) ['추가소명 ✎', '추가소명액 ✎', '소명액 ✎'].some(function (h2) { if (o[h2] !== undefined) { o['소명 ✎'] = o[h2]; return true; } return false; }); return o; }
function finRvRowKey_(row, I) {
  var g = function (h) { var i = I[h]; return i === undefined ? '' : row[i]; };
  return [g('계좌'), g('거래일자'), g('거래시간'), finRvNum_(g('입금')) || '', finRvNum_(g('출금')) || '', finRvNum_(g('잔액')) == null ? '' : finRvNum_(g('잔액'))].join('|');
}
// 같은 열쇠가 여럿(같은 시각·같은 금액·같은 잔액)이면 #2, #3 …
function finRvKeys_(list) { var seen = {}; return list.map(function (k) { seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? k + '#' + seen[k] : k; }); }
function finRvHarvest_(ss, U) {
  var changed = false, put = function (o, k, v) { v = finCellUser_(v); /* [2026.11.26] 머리말(GAS·넥스) 붙은 글은 세무사님 값 아님 */ if ((o[k] || '') !== v) { if (v) o[k] = v; else delete o[k]; changed = true; } };
  var sh = ss.getSheetByName('거래');
  if (sh && sh.getLastRow() > 1) {
    var V = sh.getDataRange().getValues(), I = finRvHdrIdx_(V[0]);
    var have = FIN_RV_USER_COLS_.concat([FIN_RV_NEX_COL_]).filter(function (h) { return I[h] !== undefined; });
    if (have.length) {
      var keys = I[FIN_RV_KEY_COL_] !== undefined ? V.slice(1).map(function (r) { return String(r[I[FIN_RV_KEY_COL_]] || ''); }) : finRvKeys_(V.slice(1).map(function (r) { return finRvRowKey_(r, I); }));
      V.slice(1).forEach(function (r, n) {
        var k = keys[n]; if (!k) return; var o = U.rows[k] || {}, before = JSON.stringify(o);
        have.forEach(function (h) {
          var f = h === FIN_RV_NEX_COL_ ? '넥스' : FIN_RV_USER_KEY_[h], v = r[I[h]];
          if (f === '넥스' && (U.nexPend || {})[k]) return; // [2026.11.25] 넥스가 방금 적어 아직 시트에 안 쓴 의견 — 빈 칸으로 지우지 않음
          // 엑셀에서 옮겨 넣은 값이 그대로면 세무사님이 고치신 것이 아님(엑셀이 바뀌면 따라 바뀜)
          if (o._x && o._x[f] !== undefined && String(v == null ? '' : v).trim() === o._x[f]) return;
          v = f === '넥스' ? String(v == null ? '' : v).trim() : finCellUser_(v); // [2026.11.26] 머리말 붙은 글(GAS·넥스)은 세무사님 값 아님
          if (f === '성격' && v && !o.성격 && (U.natShown || {})[k] === v) return; // 「성격 모름 글자」 탭에서 글자째 정하신 성격을 줄에 보인 것(줄 값 아님)
          if (v) o[f] = v; else delete o[f];
          if (o._x && o._x[f] !== undefined) delete o._x[f];
        });
        if (JSON.stringify(o) !== before) { changed = true; if (Object.keys(o).filter(function (x) { return x !== '_x'; }).length || (o._x && Object.keys(o._x).length)) U.rows[k] = o; else delete U.rows[k]; }
      });
    }
  }
  // [2026.11.26] 「성격 모름 글자」 탭 — 글자째 고르신 성격
  var nw = ss.getSheetByName('성격 모름 글자');
  if (nw && nw.getLastRow() > 1) {
    var NV = nw.getDataRange().getValues(), NI = finRvHdrIdx_(NV[0]); U.natWords = U.natWords || {};
    if (NI['열쇠'] !== undefined && NI['성격 ✎'] !== undefined) NV.slice(1).forEach(function (r) { var k = String(r[NI['열쇠']] || '').trim(), v = finCellUser_(r[NI['성격 ✎']]); if (!k) return; if (v) { if (U.natWords[k] !== v) { U.natWords[k] = v; changed = true; } } else if (U.natWords[k]) { delete U.natWords[k]; changed = true; } });
  }
  var rel = ss.getSheetByName('분석대상자') || ss.getSheetByName('관련인');
  if (rel && rel.getLastRow() > 1) {
    var RV = rel.getDataRange().getValues(), RI = finRvHdrIdx_(RV[0]), cur = {};
    U.rel.forEach(function (x) { cur[finRvNorm_(x.이름)] = x; });
    // 11-25 GAS가 채우는 칸(이름·상호·통장 글자·계좌번호·관련 거래·계약)은 ✎를 뗐음 — 옛 이름(✎) 시트도 읽음
    var g = function (r, h) { if (RI[h] === undefined) { var h2 = /✎$/.test(h) ? h.replace(/\s*✎$/, '') : h + ' ✎'; if (RI[h2] !== undefined) h = h2; } return RI[h] === undefined ? undefined : String(r[RI[h]] == null ? '' : r[RI[h]]).trim(); };
    var keep = [];
    RV.slice(1).forEach(function (r) {
      var name = g(r, '이름·상호 ✎'); if (!name) return;
      var x = cur[finRvNorm_(name)] || { 이름: name, 별칭: [], 계좌: [], 출처: '세무사님이 표에 더하심' };
      var set = function (k, v) { if (v === undefined) return; if (JSON.stringify(x[k] == null ? '' : x[k]) !== JSON.stringify(v)) { x[k] = v; changed = true; } };
      var gu = function (r2, h) { var v = g(r2, h); return v === undefined ? undefined : finCellUser_(v); }; // [2026.11.26] 머리말 붙은 답은 세무사님 값 아님
      set('이름', name); set('갈래', gu(r, '갈래 ✎')); set('관계', gu(r, '관계 ✎'));
      var al = g(r, '통장에 찍히는 글자 ✎'); if (al !== undefined) set('별칭', al ? al.split(/\s*[·,]\s*/).filter(String) : []);
      var ac = g(r, '계좌번호 ✎'); if (ac !== undefined) set('계좌', ac ? ac.split(/\s*[·,]\s*/).filter(String) : []);
      var ct = g(r, '관련 거래·계약 ✎'); if (ct !== undefined && x.계약글 && ct === x.계약글) ct = x.거래계약 || ''; // 계약서에서 GAS가 보인 글 그대로면 세무사님 값 아님
      set('거래계약', ct);
      if (x.갈래 && /후보|골라/.test(String(x.상태 || ''))) x.상태 = '확정';
      if (!cur[finRvNorm_(name)]) changed = true;
      keep.push(x); cur[finRvNorm_(name)] = null;
    });
    // 표에서 지우신 줄은 보관에서도 뺀다(GAS 후보는 다음 셈에 다시 생길 수 있음) — 지난번 시트에 안 보였던 새 줄(가족 지도·계약서에서 방금 더한 것)은 남김
    var shown = {}; (U.relShown || []).forEach(function (n) { shown[finRvNorm_(n)] = 1; });
    U.rel.forEach(function (x) { var n = finRvNorm_(x.이름); if (cur[n] && !shown[n]) keep.push(x); });
    if (keep.length !== U.rel.length) changed = true;
    U.rel = keep;
  }
  var bt = ss.getSheetByName('묶음');
  if (bt && bt.getLastRow() > 1) {
    var BV = bt.getDataRange().getValues(), BI = finRvHdrIdx_(BV[0]);
    BV.slice(1).forEach(function (r) { var n = String(r[BI['묶음 이름']] || '').trim(); if (!n) return; var o = U.bundles[n] || {}; put(o, '판단', r[BI['판단 ✎']]); put(o, '메모', r[BI['메모 ✎']]); if (Object.keys(o).length) U.bundles[n] = o; else delete U.bundles[n]; });
  }
  var ft = ss.getSheetByName('짚을 곳');
  if (ft && ft.getLastRow() > 1) {
    var FV = ft.getDataRange().getValues(), FI = finRvHdrIdx_(FV[0]);
    FV.slice(1).forEach(function (r) { var id = String(r[FI['열쇠']] || '').trim(); if (!id) return; var o = U.flags[id] || {}; put(o, '상태', r[FI['상태 ✎']]); put(o, '메모', r[FI['메모 ✎']]); if (Object.keys(o).length) U.flags[id] = o; else delete U.flags[id]; });
  }
  var wt = ss.getSheetByName('받을 자료');
  if (wt && wt.getLastRow() > 1) {
    var WV = wt.getDataRange().getValues(), WI = finRvHdrIdx_(WV[0]);
    WV.slice(1).forEach(function (r) { var id = String(r[WI['열쇠']] || '').trim(); if (!id) return; var o = U.wants[id] || {}; put(o, '요청', r[WI['요청 ✎']]); put(o, '메모', r[WI['메모 ✎']]); if (Object.keys(o).length) U.wants[id] = o; else delete U.wants[id]; });
  }
  var base = ss.getSheetByName('사건 기준');
  if (base && base.getLastRow() > 1) {
    var CV = base.getDataRange().getValues(), CI = finRvHdrIdx_(CV[0]);
    CV.slice(1).forEach(function (r) { var k = String(r[CI['열쇠']] || '').trim(); if (!k) return; var v = r[CI['값 ✎']]; if (v instanceof Date) v = Utilities.formatDate(v, 'Asia/Seoul', k === '상속개시시각' ? 'HH:mm' : 'yyyy-MM-dd'); put(U.base, k, v); });
  }
  var xt = ss.getSheetByName('엑셀 판단 가져오기');
  if (xt && xt.getLastRow() > 1) {
    var XV = xt.getDataRange().getValues(), XI = finRvHdrIdx_(XV[0]);
    XV.slice(1).forEach(function (r) { var id = String(r[XI['열쇠']] || '').trim(); if (!id) return; var p = id.split('|'), e = U.excel[p[0]]; if (!e) return; e.mean = e.mean || {}; var v = String(r[XI['뜻 ✎']] || '').trim(); if ((e.mean[p.slice(1).join('|')] || '') !== v) { if (v) e.mean[p.slice(1).join('|')] = v; else delete e.mean[p.slice(1).join('|')]; changed = true; } });
  }
  // [2026.11.26] 「여쭐 것」 확정 네모 — 체크하신 줄의 「지금 답」(넥스·GAS)을 세무사님 값으로(맨 끝에 — 다른 탭 거두기가 덮지 않게)
  var qt = ss.getSheetByName('여쭐 것');
  if (qt && qt.getLastRow() > 2) {
    var QV = qt.getDataRange().getValues(), QI = finRvHdrIdx_(QV[0]);
    if (QI['확정'] !== undefined && QI['열쇠'] !== undefined && QI['지금 답'] !== undefined) QV.slice(1).forEach(function (r) { if (r[QI['확정']] === true && finAskConfirm_(U, String(r[QI['열쇠']] || '').trim(), String(r[QI['지금 답']] || '').trim())) changed = true; });
  }
  // [2026-12-29 S-0252] 넥스에게 말씀으로 확정하신 것(finNexNote_가 맡겨 둔 것) — 네모 체크와 같은 자리에서
  if (U.askPend && U.askPend.length) { U.askPend.forEach(function (p) { if (finAskConfirm_(U, p.k, p.v)) changed = true; }); delete U.askPend; changed = true; }
  return changed;
}

// [2026.11.26] 여쭐 것 「확정」 — 그 줄의 지금 답(넥스·GAS)을 세무사님 값으로 넣음(열쇠: ask:D · ask:heirs · ask:who:이름 · ask:b:묶음 · ask:짚을곳 · ask:nw:글자)
function finAskConfirm_(U, key, ans) {
  ans = String(ans || '').trim(); if (!key || !ans || /^\(/.test(ans)) return false;
  var m, relOf = function (n) { return (U.rel || []).filter(function (z) { return finRvNorm_(z.이름) === n; })[0] || null; };
  if (key === 'ask:D' || key === 'ask:D2') { var d = finRvYmd_(ans), tm = (/(\d{1,2}:\d{2})/.exec(ans) || [])[1]; if (!d) return false; U.base.상속개시일 = d; if (tm) U.base.상속개시시각 = tm; return true; }
  if (key === 'ask:heirs') {
    var names = ans.split(/\s*·\s*/).map(finRvNorm_).filter(String), n = 0;
    names.forEach(function (nm) { var x = relOf(nm); if (x && !x.갈래) { x.갈래 = '상속인'; x.상태 = '확정'; n++; } });
    return n > 0;
  }
  if ((m = /^ask:who:(.+)$/.exec(key))) { var x = relOf(m[1]); if (!x) { x = { 이름: m[1], 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: '넥스', 상태: '' }; U.rel.push(x); } if (x.갈래 === ans) return false; x.갈래 = ans; x.상태 = '확정'; return true; }
  if ((m = /^ask:b:(.+)$/.exec(key))) { var b = U.bundles[m[1]] || (U.bundles[m[1]] = {}); if (b.판단 === ans) return false; b.판단 = ans; return true; }
  if ((m = /^ask:nw:(.+)$/.exec(key))) { U.natWords = U.natWords || {}; if (U.natWords[m[1]] === ans) return false; U.natWords[m[1]] = ans; return true; }
  if ((m = /^ask:(.+)$/.exec(key))) { var f = U.flags[m[1]] || (U.flags[m[1]] = {}); if (f.상태 === ans) return false; f.상태 = ans; return true; }
  return false;
}

// ---------- 시트의 거래 줄 읽기 ----------
function finRvRead_(ss) {
  var sh = ss.getSheetByName('거래'); if (!sh || sh.getLastRow() < 2) return null;
  var V = sh.getDataRange().getValues(), I = finRvHdrIdx_(V[0]);
  var g = function (r, h) { var i = I[h]; return i === undefined ? '' : r[i]; };
  // [2026.11.25] 거래일자·시간은 보이는 모양만 줄였다(yy-mm-dd · hh:mm) — 열쇠 칸(은행 자료 그대로 날짜·시각)이 있으면 열쇠와 날짜·시각을 거기서 읽는다
  var kc = I[FIN_RV_KEY_COL_], kv = kc === undefined ? [] : V.slice(1).map(function (r) { return String(r[kc] || '').trim(); });
  var useKey = kv.length && kv.every(function (k) { return k.split('|').length >= 6; });
  var keys = useKey ? kv : finRvKeys_(V.slice(1).map(function (r) { return finRvRowKey_(r, I); }));
  var R = V.slice(1).map(function (r, n) {
    var kp = useKey ? keys[n].split('|') : null;
    var acct = String(g(r, '계좌') || ''), d = finRvYmd_(kp ? kp[1] : g(r, '거래일자') instanceof Date ? Utilities.formatDate(g(r, '거래일자'), 'Asia/Seoul', 'yyyy-MM-dd') : g(r, '거래일자'));
    return { i: n, k: keys[n], d: d, t: kp ? kp[2] : String(g(r, '거래시간') || ''), acct: String(g(r, '기관') || '') + ' ' + acct, dg: acct, org: String(g(r, '기관') || ''), holder: String(g(r, '예금주') || ''),
      in: finRvNum_(g(r, '입금')) || 0, out: finRvNum_(g(r, '출금')) || 0, bal: finRvNum_(g(r, '잔액')), cur: String(g(r, '통화') || '원'),
      내용: String(g(r, '내용') || ''), 상대: String(g(r, '상대') || ''), 상대은행: String(g(r, '상대은행') || ''), 상대계좌: String(g(r, '상대계좌') || ''), 구분: String(g(r, '거래구분') || ''), 메모: String(g(r, '메모') || ''), 검산: String(g(r, '검산') || '') };
  }).filter(function (r) { return r.d; });
  return { sh: sh, V: V, I: I, R: R };
}

// 「자주 오간 상대」 이름 글자만으로 갈래 짐작 — 금융·병원·공과금·급여(예전 그대로) + 종교·단체 이름, 사람·상호가 아닌 쓰임 글자(「간병비」·「식비」)
//  [2026.11.25] 쓰임 글자·단체를 「누구인지 모름」으로 여쭙지 않게(세무사님 11-25 "아무렇게나 만들지 말고")
function finRvNameGuess_(w) {
  w = String(w || '');
  return /카드|보험|생명|화재|손해|증권|투자|은행|금고|신협|저축|캐피탈|공제|적금|예금|펀드|신탁|뱅크|페이/.test(w) ? '금융기관·보험' : /병원|의원|요양|약국|치과|한의|메디|의료/.test(w) ? '병원·요양' : /세무서|구청|시청|군청|국세|지방세|한전|전기|가스|수도|관리비|통신|KT|SKT|LGU|건강보험|국민연금|지로/.test(w) ? '공과금·세금' : /급여|보수|수당|휴가비|성과급|퇴직|연금/.test(w) ? '그 밖 거래처' : /교회|성당|사찰|선교|교구|수녀원|불교|교당/.test(w) ? '그 밖 거래처' : /^[가-힣]{1,4}(비|료|값)$/.test(w) || /자산|입금|출금|이체|해지|결산/.test(w) ? '그 밖' : '';   // 쓰임 글자·거래 글자(글자인식 찌꺼기 「3. 자산입」 등)
}
// ---------- 시트 쓰기 ----------
var FIN_PLAIN_ON_ = false; // 지금 쓰는 시트가 상속 아닌 사건인가(finRvWrite_가 정함)
function finRvTab_(ss, title, hdr, data, o) {
  o = o || {};
  if (FIN_PLAIN_ON_) {
    if (o.note) o = Object.assign({}, o, { note: finPlain_(o.note) });
    var keep = hdr.map(function (h) { return h === '열쇠' || /✎$/.test(h); }); // 열쇠와 적는 칸은 다시 읽으므로 그대로
    data = data.map(function (r) { return r.map(function (v, i) { return keep[i] ? v : finPlain_(v); }); }); hdr = hdr.map(function (h, i) { return keep[i] ? h : finPlain_(h); });
  }
  var sh = ss.getSheetByName(title);
  if (sh) { try { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); } catch (e) {} sh.clear(); try { sh.getDataRange().clearDataValidations(); } catch (e) {} }
  else {
    var ref = ss.getSheetByName('거래'), at = ref ? ref.getIndex() : ss.getSheets().length;
    var before = FIN_RV_TABS_.slice(0, FIN_RV_TABS_.indexOf(title)).filter(function (t) { return ss.getSheetByName(t); }).map(function (t) { return ss.getSheetByName(t).getIndex(); });
    sh = ss.insertSheet(title, Math.max.apply(null, [at].concat(before)));
  }
  var w = hdr.length, vals = [hdr].concat(data.length ? data : [hdr.map(function () { return ''; })]);
  vals = vals.map(function (r) { r = r.slice(0, w); while (r.length < w) r.push(''); return r.map(function (v) { return v == null ? '' : v; }); });
  (o.text || []).forEach(function (ci) { sh.getRange(1, ci + 1, vals.length, 1).setNumberFormat('@'); });
  for (var s = 0; s < vals.length; s += 4000) sh.getRange(s + 1, 1, Math.min(4000, vals.length - s), w).setValues(vals.slice(s, s + 4000));
  (o.money || []).forEach(function (ci) { sh.getRange(2, ci + 1, Math.max(1, vals.length - 1), 1).setNumberFormat('#,##0'); });
  sh.getRange(1, 1, 1, w).setFontWeight('bold').setBackground('#eef2f7').setHorizontalAlignment('center');   // 머리줄 가운데(세무사님 11-25 "필드명은 중앙정렬하라")
  // [2026.11.25] 색은 두 겹(세무사님 11-25 "내가 입력할 것과 아닌 것을 명확하게 구분해 줘야지")
  //  · 머리줄: 열쇠 초록 · 그 밖(✎ 칸 포함)은 파랑 — [2026.11.27] ✎ 머리 노랑 걷음(노랑은 적으실 칸 바탕 한 뜻만)
  //  · 바탕: 지금 적으셔야 할 칸(o.need — 「여쭐 것」에 오른 칸)만 노랑. 나머지 ✎ 칸은 흰 바탕 — 비워 두시면 GAS 답안대로 셈
  hdr.forEach(function (h, i) { sh.getRange(1, i + 1).setBackground(/✎$/.test(h) ? FIN_HDR_CLR_.입력머리 : h === '열쇠' ? FIN_HDR_CLR_.관리 : FIN_HDR_CLR_.분석); });
  var need = (o.need || []).filter(function (p) { return p[0] >= 0 && p[0] < vals.length - 1 && p[1] >= 0 && p[1] < w; });
  for (var q = 0; q < need.length; q += 500) sh.getRangeList(need.slice(q, q + 500).map(function (p) { return sh.getRange(p[0] + 2, p[1] + 1).getA1Notation(); })).setBackground(FIN_HDR_CLR_.입력);
  (o.lists || []).forEach(function (L) { var rule = SpreadsheetApp.newDataValidation().requireValueInList(L.list, true).setAllowInvalid(true).build(); sh.getRange(2, L.col + 1, Math.max(1, vals.length - 1) + 200, 1).setDataValidation(rule); });
  // [2026.11.26] 칸 하나 — 누가 적었나 글자색(o.who: [{ col, whos }] — gas 파랑·nex 보라·user 검정)
  (o.who || []).forEach(function (W) { if (vals.length > 1) sh.getRange(2, W.col + 1, vals.length - 1, 1).setFontColors(vals.slice(1).map(function (r, i) { return [finCellColor_(W.whos[i])]; })); });
  // 확정 네모(o.checks: 시트 줄 번호들, o.checkCol) · 바로 가기(o.links: [{ row, col, f }])
  if (o.checkCol != null && (o.checks || []).length) sh.getRangeList(o.checks.map(function (rw) { return sh.getRange(rw, o.checkCol + 1).getA1Notation(); })).insertCheckboxes();
  (o.links || []).forEach(function (L) { sh.getRange(L.row, L.col + 1).setFormula(L.f); });
  if (o.note) sh.getRange(1, 1).setNote(o.note);
  sh.setFrozenRows(1);
  finSheetFitCols_(sh, w);   // 칸 너비 = 데이터 길이(긴 칸은 줄임, FinRun.js)
  return sh;
}
function finRvWrite_(ss, A, U, ctx) {
  FIN_PLAIN_ON_ = !!A.B.상속아님;
  var X = ctx.X, sh = X.sh, I = X.I, nRow = X.V.length - 1;
  // 읽은 뒤 세무사님이 줄 차례를 바꾸셨으면(정렬) 칸이 어긋나므로 쓰지 않고 다음 번에 다시
  if (sh.getLastRow() - 1 !== nRow) return { moved: true };
  var cols = ['계좌', '거래일자', '거래시간', '입금', '출금', '잔액'].map(function (h) { return I[h]; });
  if (cols.every(function (c) { return c !== undefined; }) && nRow) {
    var lo = Math.min.apply(null, cols), hi = Math.max.apply(null, cols), now = sh.getRange(2, lo + 1, nRow, hi - lo + 1).getValues();
    var I2 = {}; ['계좌', '거래일자', '거래시간', '입금', '출금', '잔액'].forEach(function (h) { I2[h] = I[h] - lo; });
    var k2 = finRvKeys_(now.map(function (r) { return finRvRowKey_(r, I2); })), k1 = finRvKeys_(X.V.slice(1).map(function (r) { return finRvRowKey_(r, I); }));
    for (var z = 0; z < nRow; z++) if (k1[z] !== k2[z]) return { moved: true };
  }
  // 거래 탭 — 2단계 칸이 없으면 오른쪽 끝에 머리를 더한다(세무사님이 옮기셨으면 그 자리 그대로)
  //  [2026.11.26] 칸 하나 — 옛 「상대(GAS)·성격(GAS)·묶음(GAS)·넥스 의견」 칸은 finRvRun_이 거둔 뒤 지웠다(더하지 않음)
  var hdr = X.V[0].slice(), add = FIN_RV_LEDGER_ADD_.concat([FIN_RV_KEY_COL_]).filter(function (h) { return I[h] === undefined; });
  if (add.length) { sh.getRange(1, hdr.length + 1, 1, add.length).setValues([add]); add.forEach(function (h) { I[h] = hdr.length; hdr.push(h); }); }
  ['소명액 ✎', '추가소명액 ✎', '추가소명 ✎'].forEach(function (o2) { var c2 = hdr.indexOf(o2); if (c2 >= 0 && hdr.indexOf('소명 ✎') < 0) { hdr[c2] = '소명 ✎'; sh.getRange(1, c2 + 1).setValues([['소명 ✎']]); } }); // 옛 이름 칸(같은 값)
  if (sh.getMaxColumns() < hdr.length) sh.insertColumnsAfter(sh.getMaxColumns(), hdr.length - sh.getMaxColumns());
  var byI = {}; A.R.forEach(function (r) { byI[r.i] = r; });
  var gasVals = [], keyVals = [];
  for (var n = 0; n < nRow; n++) {
    var r = byI[n];
    if (!r) { gasVals.push(FIN_RV_GAS_COLS_.map(function () { return ''; })); keyVals.push(['']); continue; }
    gasVals.push([r.total == null ? '' : r.total, r.period || '', r.flow || '',
      r.pair ? '짝: ' + r.pair.acct + ' ' + r.pair.d + (r.pair.t ? ' ' + r.pair.t : '') + ' (' + r.pairWhy + ')' : r.innerTo ? r.pairWhy : r.m ? r.m.how + (r.m.sure < 3 ? ' — 후보' : '') : r.natWhy ? '성격 넥스: ' + r.natWhy : '',
      (r.flags || []).join(' ')]);
    keyVals.push([r.k]);
  }
  // GAS 칸은 붙어 있으면 한 번에, 아니면 칸마다
  var gi = FIN_RV_GAS_COLS_.map(function (h) { return I[h]; }), contig = gi.every(function (c, j) { return j === 0 || c === gi[j - 1] + 1; });
  var shownBy = {};
  if (nRow) {
    if (contig) for (var s = 0; s < nRow; s += 4000) sh.getRange(s + 2, gi[0] + 1, Math.min(4000, nRow - s), gi.length).setValues(gasVals.slice(s, s + 4000));
    else gi.forEach(function (c, j) { sh.getRange(2, c + 1, nRow, 1).setValues(gasVals.map(function (v) { return [v[j]]; })); });
    sh.getRange(2, I[FIN_RV_KEY_COL_] + 1, nRow, 1).setNumberFormat('@').setValues(keyVals);
    sh.getRange(2, I['전체 잔액'] + 1, nRow, 1).setNumberFormat('#,##0');
    // [2026.11.26] 칸 하나 — 줄마다 보일 글: 세무사님(보관 값·엑셀에서 옮긴 판단, 검정) > 넥스(보라 「넥스 · 」) > GAS(파랑 「GAS · 」).
    //  읽은 뒤 세무사님이 그새 고치신 칸(읽을 때 값과 지금 값이 다름)은 그대로 두고 보관에 담는다.
    var xo = function (o, f) { return finCellUser_(o[f]) || (o._x && o._x[f]) || ''; };
    var disp = function (h, r2, o) {
      if (h === '상대 ✎') return finCellShow_(xo(o, '상대'), '', r2.m ? r2.m.x.이름 : '');
      if (h === '성격 ✎') { var us = xo(o, '성격'); if (us) return finCellShow_(us); if (r2.natWord) return { t: r2.nature, who: 'user', nat: true }; return finCellShow_('', r2.natWho === 'nex' ? r2.nature : '', r2.natWho === 'nex' ? '' : r2.nature); }
      if (h === '묶음 ✎') return finCellShow_(xo(o, '묶음'), '', r2.bundleGas);
      if (h === '소명 ✎') { var ss2 = xo(o, '소명액'); return finCellShow_(ss2, ss2 ? '' : r2.smWho === 'nex' ? r2.smText : '', r2.smWhy); }
      if (h === '메모 ✎') { var nm = finNexV_(U, 'row:' + r2.k + ':메모'); return finCellShow_(xo(o, '메모'), nm ? nm.v : (o.넥스 || ''), r2.fdMemo || ''); } // [2026.11.26] GAS 글 = 조사청 지정·이미 낸 소명·신고 채무 단서(FinFiled.js)
      return { t: '', who: '' };
    };
    var natShown = {};
    FIN_RV_USER_COLS_.forEach(function (h) {
      var f = FIN_RV_USER_KEY_[h], c = I[h], cur = sh.getRange(2, c + 1, nRow, 1).getValues(), dirty = false, whos = [];
      var readC = X.I[h];
      for (var q = 0; q < nRow; q++) {
        var r2 = byI[q]; if (!r2) { whos.push(finCellWho_(cur[q][0]).who); continue; }
        var now = String(cur[q][0] == null ? '' : cur[q][0]).trim(), seen = readC === undefined ? '' : String(X.V[q + 1][readC] == null ? '' : X.V[q + 1][readC]).trim();
        var o = U.rows[r2.k] || {};
        if (readC !== undefined && now !== seen) {
          var uv = finCellUser_(now);
          if (uv) { o[f] = uv; U.rows[r2.k] = o; whos.push('user'); continue; }   // 세무사님이 읽은 뒤 고치심 — 그대로
          if (finCellUser_(seen) && o[f] === finCellUser_(seen)) { delete o[f]; U.rows[r2.k] = o; } // 읽은 뒤 지우심
        }
        var sv = disp(h, r2, o); if (sv.nat) natShown[r2.k] = sv.t;
        whos.push(sv.who);
        if (String(sv.t) !== now) { cur[q][0] = sv.t; dirty = true; }
      }
      if (dirty) sh.getRange(2, c + 1, nRow, 1).setValues(cur);
      try { sh.getRange(2, c + 1, nRow, 1).setFontColors(whos.map(function (w) { return [finCellColor_(w)]; })); } catch (e) {}
      var seenV = {}; shownBy[h] = []; cur.forEach(function (v) { var t = String(v[0] == null ? '' : v[0]).trim(); if (t && !seenV[t]) { seenV[t] = 1; shownBy[h].push(t); } });
    });
    U.natShown = natShown;
  }
  // 머리·바탕색·고르기 목록(처음 한 번이면 충분하지만 1단계가 다시 쓰면 새로)
  //  [2026.11.25] 머리줄은 원본·관리·분석·입력 네 가지 색(finLedgerHdrPaint_). ✎ 칸 바탕은 흰색 — 거래 줄마다 꼭 적으실 것은 없고
  //  (적으셔야 할 판단은 「여쭐 것」·짚을 곳 상태 ✎로 모음), 예전에 칠한 연한 노랑은 지움(세무사님 11-25 "내가 입력할 것과 아닌 것을 명확하게")
  FIN_RV_USER_COLS_.forEach(function (h) { if (nRow) sh.getRange(2, I[h] + 1, nRow, 1).setBackground(null); });
  sh.getRange(1, I['전체 잔액'] + 1).setNote('피상속인 원화 계좌 잔액의 합(그 순간 계좌마다 마지막 잔액). 본인 계좌끼리 옮긴 돈은 그대로 — 바깥과 오간 돈만 전체 잔액을 바꾼다.');
  var whoNote = ' — 칸 하나에 셋이 적습니다: 파랑 「GAS · …」 = GAS 답, 보라 「넥스 · …」 = 넥스 답(부르셨을 때만), 검정 = 세무사님. 셈은 세무사님 > 넥스 > GAS이고, 검정만 확정입니다. GAS·넥스는 검정 글을 덮지 않습니다. 맞으면 그대로 두시고, 틀리면 고쳐 적으시면(머리말 없이) 세무사님 값이 됩니다.';
  sh.getRange(1, I['상대 ✎'] + 1).setNote('상대' + whoNote + ' 「분석대상자」 탭의 이름을 고르거나 새 이름을 적으시면 관련인 표에 생깁니다.');
  sh.getRange(1, I['성격 ✎'] + 1).setNote('성격' + whoNote + ' 같은 통장 글자를 한꺼번에 정하시려면 「성격 모름 글자」 탭에서.');
  sh.getRange(1, I['묶음 ✎'] + 1).setNote('묶음(같은 일에서 나온 줄을 한 건으로)' + whoNote);
  if (I['소명 ✎'] !== undefined) sh.getRange(1, I['소명 ✎'] + 1).setNote('소명' + whoNote + ' 파란 「GAS · …」은 자동소명(통장에서 상대·용도가 보이는 출금: 세금·공과금·카드·보험료·병원·대출 상환·생계비·가족비·경조비·종교활동비, 관련인에게 간 돈은 5절 사전증여로 셈). 세무사님 글은 추가소명 — 무엇으로 소명되는지(예: 「간병비 — 간병인 확인서」), 일부만이면 글 맨 앞에 금액(예: 「3,000,000 간병비」). 자동소명이 틀리면 「아님」. 추정상속(§15) 셈에는 상속개시 전 2년 안 줄만 들어갑니다.');
  sh.getRange(1, I['메모 ✎'] + 1).setNote('메모' + whoNote);
  finLedgerHdrPaint_(sh, hdr);
  if (nRow) {
    var vr = function (list) { return SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build(); };
    sh.getRange(2, I['성격 ✎'] + 1, nRow, 1).setDataValidation(vr(finCellList_(FIN_RV_NATURES_, shownBy['성격 ✎'])));
    var names = A.rels.map(function (x) { return x.이름; }).filter(String).slice(0, 300);
    if (names.length) sh.getRange(2, I['상대 ✎'] + 1, nRow, 1).setDataValidation(vr(finCellList_(names, shownBy['상대 ✎'])));
  }

  finSheetFitCols_(sh, hdr.length);   // 거래 탭 — 2단계 칸을 쓴 뒤 칸 너비를 다시 맞춤
  var needLog = A._needLog = {}; // 탭마다 노랗게 칠한(적으셔야 할) 칸 수 — 맨 끝 「여쭐 것」 머리 줄에 셈
  var pos = A._pos = {};         // [2026.11.26] 여쭐 것 열쇠 → [탭, 시트 줄, 칸(1부터)] — 「가기」 바로 가기
  var whoNote2 = ' 칸 하나에 셋이 적습니다 — 파랑 「GAS · …」 = GAS 답, 보라 「넥스 · …」 = 넥스 답, 검정 = 세무사님(확정). 맞으면 그대로 두시고(또는 「여쭐 것」에서 확정), 틀리면 고쳐 적으십시오.';

  // 짚을 곳 — 「상태 ✎」 한 칸(세무사님 > 넥스 > GAS 답)
  var F = A.flags;
  var needF = [], fWho = [], fShown = [];
  var fRows = F.map(function (f, i) {
    var sv = finCellShow_(f.상태, f.상태넥스, f.상태답안); fWho.push(sv.who); fShown.push(sv.t);
    if (f._ask) { needF.push([i, 9]); pos['ask:' + f.id] = ['짚을 곳', i + 2, 10]; }
    return [f.갈래, f.번호, f.짚을것, f.날짜 || '', f.금액 == null ? '' : f.금액, f.상대 || '', f.까닭 || '', f.준비 || '', (f.rows || []).length || '', sv.t, f.상태 ? '' : sv.who === 'nex' ? f.상태넥스근거 || '' : f.답안근거 || '', f.메모 || '', f.id, f.중요도 || '', f.배움 || ''];
  });
  needLog['짚을 곳'] = needF.length;
  finRvTab_(ss, '짚을 곳', ['갈래', '번호', '짚을 것', '날짜', '금액', '상대', '까닭(과세관청이 보는 점)', '준비할 것', '줄 수', '상태 ✎', '근거', '메모 ✎', '열쇠', '중요도', '배움'], fRows,
    { text: [3, 12], money: [4], lists: [{ col: 9, list: finCellList_(FIN_RV_STATE_, fShown) }], need: needF, who: [{ col: 9, whos: fWho }], note: '과세관청이 이 사건에서 짚을 곳을 먼저 추린 목록(GAS, 0원). 바탕이 노란 「상태 ✎」만 정하실 곳입니다(「여쭐 것」에 오른 곳).' + whoNote2 + ' 거래 탭 「짚임」 칸에 같은 번호가 붙습니다.' });

  // [2026.11.26] 성격 모름 글자 — GAS 낱말 표가 못 정한 출금 글자를 글자째 모아(숫자는 #), 세무사님이 한 번 고르시면 그 글자 모든 줄에
  //  (세무사님 "범칙금, 과태료를 인식하지 못하는 것이다" — 놓친 글자가 세무사님 눈에 띌 때까지 안 보이던 구조를 고침). 「성격 ✎」 한 칸(세무사님 > 넥스)
  var uWho = [], uShown = [], needU = [];
  var ukRows = (A.unknown || []).map(function (u, i) {
    var sv = finCellShow_(u.user, u.nex, ''); uWho.push(sv.who); uShown.push(sv.t);
    if (u._ask) { needU.push([i, 7]); pos['ask:nw:' + u.k] = ['성격 모름 글자', i + 2, 8]; }
    return [u.k, u.ex, u.n, u.out, u.out2, u.d1, u.d2, sv.t, u.user ? '' : u.nex ? u.nexWhy : '', u.k];
  });
  needLog['성격 모름 글자'] = needU.length;
  finRvTab_(ss, '성격 모름 글자', ['통장 글자(숫자는 #)', '예시', '줄', '나감', '2년 안 나감', '처음', '마지막', '성격 ✎', '근거', '열쇠'], ukRows,
    { text: [0, 1, 9], money: [3, 4], lists: [{ col: 7, list: finCellList_(FIN_RV_NATURES_, uShown) }], need: needU, who: [{ col: 7, whos: uWho }], note: 'GAS 낱말 표가 성격을 못 정한 출금 글자(숫자·날짜는 #로 묶음, 2년 안 나감이 큰 순). 「성격 ✎」을 고르시면 그 글자가 든 모든 줄에 적용되고, 소명되는 성격(세금·병원비·생활비·장례비·경조비 등)이면 자동소명으로 셉니다. 2년 안 나감이 사건 기준 「큰돈」 이상인 글자는 바탕이 노랗고 「여쭐 것」에 올라갑니다. 사람 이름이면 「분석대상자」 탭 갈래 ✎로 정하십시오. 고르신 글자는 다른 사건에도 배운 것으로 이어집니다.' + whoNote2 });

  // 추정상속(§15)
  var B = A.B, s15rows = [], lane = function (x) { return x ? (x.갈래 || x.짐작 || '') : ''; };
  if (!B.D) s15rows.push(['상속개시일이 없음 — 「사건 기준」 탭에 적어 주시면 셈합니다', '', '']);
  A.s15.forEach(function (s) {
    s15rows.push([s.y + '년 안(' + (B.D ? finRvAddY_(B.D, -s.y) + ' ~ ' + B.D : '') + ')', '', '']);
    s15rows.push(['① 인출 합계(피상속인 원화 계좌 출금 전체)', s.인출, s.줄 + '줄']);
    s15rows.push(['② 같은 기간 다시 예입된 돈 — 피상속인 다른 계좌에서 옮겨 온 것(안에서 옮김)', s.재예입, '시행령 §11①2호: 그 통장에서 인출한 돈이 다시 들어온 것만 뺌']);
    s15rows.push(['③ 순인출 ① − ②', s.순, '']);
    s15rows.push(['④ 기준 ' + finRvWon_(s.기준) + '원 넘었나', s.넘음 ? '넘음' : '안 넘음', '상증법 §15① 1호 — 현금·예금·유가증권 종류']);
    var why = Object.keys(s.자동별 || {}).sort(function (a, b) { return s.자동별[b] - s.자동별[a]; }).slice(0, 6).map(function (k) { return k + ' ' + finRvWon_(s.자동별[k]); }).join(' · ');
    s15rows.push(['⑤-1 자동소명액 — 거래 탭 「소명 ✎」에 파란 GAS 글(GAS · )이 그대로인 출금', s.자동, why ? why + '원 — 시행령 §11②의 반대(거래상대방·용도 확인). 틀린 줄은 거래 탭 「성격 ✎」을 고치시면 따라 바뀜' : '']);
    s15rows.push(['⑤-2 추가소명액 — 거래 탭 「소명 ✎」에 세무사님(검정)·넥스(보라, 잠정)가 적은 출금', s.추가, '글 맨 앞에 금액을 적은 줄은 그 금액만']);
    s15rows.push(['⑤ 소명액 합계 ⑤-1 + ⑤-2', s.소명, '']);
    s15rows.push(['⑥ 미소명액 ③ − ⑤', s.미소명, '']);
    s15rows.push(['⑦ 차감가액 min(③ × 20%, 2억원)', s.차감, '시행령 §11④']);
    s15rows.push(['⑧ 추정액(⑥ ≥ ⑦ 이면 ⑥ − ⑦)', s.추정, s.넘음 ? '' : '기준을 넘지 않아 추정 대상 아님']);
    s15rows.push(['', '', '']);
  });
  (A.s15d || []).forEach(function (d) { s15rows.push(['부담한 채무(§15① 2호) ' + d.y + '년 안 — 통장에 대출로 들어온 돈', d.채무, (d.넘음 ? '기준 ' + finRvWon_(d.기준) + '원 넘음 — 짚을 곳 B6' : '기준 ' + finRvWon_(d.기준) + '원 안 넘음') + ' · ' + d.줄 + '줄(개인에게 빌린 돈은 거래 탭 성격 「차입」 ✎)']); });
  s15rows.push(['1년·2년 둘 다 기준을 넘으면 둘 다 보이고 계산기에는 큰 쪽 — [확인 필요 — 집행기준, 지침 8절]', '', '']);
  s15rows.push(['부동산·그 밖 재산(종류 ②·③)의 처분은 통장 입금만으로 정하지 않음 — 처분 서류로', '', '']);
  s15rows.push(['', '', '']);
  s15rows.push(['줄별(부표4(을) 초안) — 2년 안 바깥으로 나간 돈 ' + finRvWon_(B.T.목록기준) + '원 이상, 큰 순', '', '']);
  var list = A.R.filter(function (r) { return r.own && r.krw && !r.inner && r.out > 0 && finRvBefore_(r, B, 2); }).sort(function (a, b) { return b.out - a.out; });
  var big = list.filter(function (r) { return r.out >= B.T.목록기준; }), small = list.filter(function (r) { return r.out < B.T.목록기준; });
  var t15 = s15rows.concat([['날짜 · 계좌 · 상대 · 성격 · 기간', '금액', '소명(자동·추가) · 메모']]).concat(big.map(function (r) { var u = U.rows[r.k] || {}; return [[r.d, r.acct, r.party ? r.party.이름 : r.best ? r.best.raw : '', u.성격 || r.nature || '', r.period].filter(String).join(' · '), r.out, [r.smNo ? '소명 아님' : r.smText ? (r.smWho === 'nex' ? '넥스(잠정): ' : '추가: ') + r.smText : r.smWhy ? 'GAS: ' + r.smWhy : '소명 없음', u.메모 || ''].filter(String).join(' · ')]; }));
  if (small.length) t15.push(['그 밖 ' + small.length + '줄(' + finRvWon_(B.T.목록기준) + '원 아래)', small.reduce(function (s, r) { return s + r.out; }, 0), '']);
  if (!B.상속아님) finRvTab_(ss, '추정상속(§15)', ['항목', '금액', '설명'], t15, { money: [1], note: '근거 지침: 상속_추정상속재산_처분인출.md · 계좌거래내역_분석.md 5절. 거래 탭 「소명 ✎」 한 칸 — 파란 「GAS · …」은 GAS 자동소명, 보라 「넥스 · …」은 넥스 답(잠정), 세무사님이 적으신 검정 글은 추가소명, 「아님」이면 뺌. 소명 여부의 최종 판단은 세무사님.' });

  // 사전증여(§13)
  var t13 = [];
  if (!A.s13.length) t13.push(['분석대상자에 상속인·가족·특수관계 법인이 아직 없음 — 「분석대상자」 탭에서 갈래를 골라 주시면 셈합니다', '', '', '', '', '', '', '']);
  A.s13.forEach(function (s) {
    t13.push([s.x.이름, lane(s.x) + (s.확정 ? '' : '(짐작)'), s.yrs + '년', '합산 기간 안 합계', s.나감, s.들어옴, s.순액, s.줄]);
    if (s.사회통념) t13.push(['', '', '', ' 그 가운데 생계비·가족비·경조비(§46 5호 — 사회통념 범위면 증여 아님)', s.사회통념, '', s.순액 - s.사회통념, '나머지 순액']);
    Object.keys(s.by).sort().forEach(function (y) { var o = s.by[y]; t13.push(['', '', '', y + '년', o.나감, o.들어옴, o.나감 - o.들어옴, o.줄]); });
    A.bundles.filter(function (b) { return b.상대 === s.x.이름; }).forEach(function (b) { t13.push(['', '', '', '묶음: ' + b.이름 + (b.판단 ? ' — ' + b.판단 : b.판단넥스 ? ' — ' + b.판단넥스 + '(넥스, 잠정)' : ' — 판단 전'), b.나감, b.들어옴, b.순액, b.줄]); });
  });
  if (!B.상속아님) finRvTab_(ss, '사전증여(§13)', ['관련인', '갈래', '합산 기간', '해·묶음', '나감', '들어옴', '순액(나감−들어옴)', '줄'], t13, { money: [4, 5, 6], text: [3], note: '상증법 §13① — 상속인 10년·그 밖 5년(신고 여부 무관). 증여·대여·생활비 판단은 세무사님(묶음 탭 판단 ✎). 지침: 상속_사전증여재산_합산.md · 계좌거래내역_분석.md 6절.' });

  // [2026.11.25] 증감분석·분석대상자·대상자별 거래(옛 「흐름」·「관련인」을 바꿈 — FinTarget.js)
  finTgWrite_(ss, A, U);

  // 묶음 — 「판단 ✎」 한 칸(세무사님 > 넥스 > GAS 답)
  var needB = [], bWho = [], bShown = [];
  var bRows = A.bundles.map(function (b, i) {
    var sv = finCellShow_(b.판단, b.판단넥스, b.판단답안); bWho.push(sv.who); bShown.push(sv.t);
    if (b._ask) { needB.push([i, 9]); pos['ask:b:' + b.이름] = ['묶음', i + 2, 10]; }
    return [b.이름, b.상대, b.나감, b.들어옴, b.순액, b.첫, b.끝, b.줄, b.세무사님 ? '세무사님 칸' : 'GAS 후보(같은 상대와 오간 돈)', sv.t, b.판단 ? '' : sv.who === 'nex' ? b.판단넥스근거 || '' : b.답안근거 || '', b.메모];
  });
  needLog['묶음'] = needB.length;
  finRvTab_(ss, '묶음', ['묶음 이름', '상대', '나감', '들어옴', '순액(나감−들어옴)', '첫 날', '끝 날', '줄', '출처', '판단 ✎', '근거', '메모 ✎'], bRows,
    { text: [5, 6], money: [2, 3, 4], lists: [{ col: 9, list: finCellList_(FIN_RV_JUDGE_, bShown) }], need: needB, who: [{ col: 9, whos: bWho }], note: '같은 일에서 나온 줄을 한 건으로. 바탕이 노란 「판단 ✎」만 정하실 곳입니다(「여쭐 것」에 오른 곳).' + whoNote2 + ' 거래 탭 「묶음 ✎」에 이름을 적으시면 그 묶음이 생깁니다. 짚을 대상은 순액입니다.' });

  // 받을 자료 — 「요청 ✎」 한 칸
  var W = [], wWho = [], wShown = []; F.forEach(function (f) { if (f.want) W.push({ id: f.id, f: f }); });
  var wRows = W.map(function (w) {
    var s = U.wants[w.id] || {}, nx = finNexV_(U, 'want:' + w.id), sv = finCellShow_(finCellUser_(s.요청), nx ? nx.v : '', w.f.요청답안); wWho.push(sv.who); wShown.push(sv.t);
    return [w.f.want.무엇, w.f.want.왜, w.f.번호, sv.t, sv.who === 'user' ? '' : sv.who === 'nex' ? nx.why || '' : w.f.요청근거 || '', s.메모 || '', w.id];
  });
  finRvTab_(ss, '받을 자료', ['무엇', '왜', '짚을 곳', '요청 ✎', '근거', '메모 ✎', '열쇠'], wRows,
    { text: [6], lists: [{ col: 3, list: finCellList_(['요청함', '요청 안 함', '받음'], wShown) }], who: [{ col: 3, whos: wWho }], note: '납세자가 내지 않았지만 과세관청이 볼 수 있는 자료(짚을 곳 A). 정하실 것은 없습니다 — 요청하지 않거나 받으셨을 때만 「요청 ✎」에 적으십시오.' + whoNote2 });

  // 배운 것(FinLearn.js)
  finLnWrite_(ss, A, ctx.learn);

  // 사건 기준 — 「값 ✎」 한 칸(세무사님 > 넥스 > GAS가 쓰는 값)
  var b0 = U.base || {}, nxD = finNexV_(U, 'base:상속개시일');
  var baseRows = [
    ['피상속인', b0.피상속인 || '', '', B.피상속인, '예금주가 이 이름(또는 빈칸)인 계좌만 전체 잔액·안에서 옮김에 넣음'],
    ['상속개시일', b0.상속개시일 || '', nxD ? nxD.v : '', B.D누가 === 'gas' ? B.D : '', (B.D누가 === 'gas' && B.D짐작 ? '「' + B.D짐작 + '」에서 짐작. ' : B.D누가 === 'nex' ? '넥스: ' + B.D짐작 + '. ' : !B.D ? '없음 — 적어 주시면 §15·§13을 셈합니다. ' : '') + '예: 2026-04-06 — 1년·2년·5년·10년 구간의 기준'],
    ['상속개시시각', b0.상속개시시각 || '', '', b0.상속개시시각 ? '' : B.Dt, '예: 07:32 — 당일 거래를 사망 전·후로 가름'],
    ['큰돈', b0.큰돈 || '', '', B.T.큰돈, '짚을 곳에 올릴 한 줄 금액(원)'],
    ['현금쪼갬합계', b0.현금쪼갬합계 || '', '', B.T.현금쪼갬합계, '며칠 사이 나눠 뽑은 현금의 합계 기준(원)'],
    ['현금쪼갬일', b0.현금쪼갬일 || '', '', B.T.현금쪼갬일, '나눠 뽑은 현금을 묶어 볼 날 수'],
    ['자주횟수', b0.자주횟수 || '', '', B.T.자주횟수, '관련인 후보로 올릴 오간 횟수'],
    ['자주합계', b0.자주합계 || '', '', B.T.자주합계, '관련인 후보로 올릴 오간 합계(원)'],
    ['목록기준', b0.목록기준 || '', '', B.T.목록기준, '§15 줄별 목록에 한 줄씩 보일 금액(원)'],
    ['직전일', b0.직전일 || '', '', B.T.직전일, '사망 직전 몰린 인출로 볼 날 수'],
    ['경조한번', b0.경조한번 || '', '', B.T.경조한번, '가족 아닌 사람에게 나간 축의·부의 등을 경조비로 볼 한 번 금액(원) — 넘으면 경조비로 보지 않음'],
    ['사회통념한도', b0.사회통념한도 || '', '', B.T.사회통념한도 || '', '한 사람에게 한 해 생계비·가족비 합계가 이 금액을 넘으면 짚을 곳 C8로(상증법 §46 5호 「사회통념상 인정되는」 — 법에 정한 금액 없음). 비워 두시면 사람별·해마다 합계만 보임'],
    ['보고서저절로', b0.보고서저절로 || '', '', /^(아니오|아니요|끔)$/.test(String(b0.보고서저절로 || '').trim()) ? '' : '예', '「아니오」면 보고서/개별검토서_금융거래.md를 저절로 만들거나 고치지 않음(GAS 칸만 고치고 세무사님·넥스 문단은 안 건드림)']
  ];
  if (B.상속아님) baseRows = baseRows.filter(function (r) { return !/^(상속개시일|상속개시시각|목록기준|직전일|사회통념한도)$/.test(r[0]); });
  var cWho = [], needC = A._askD ? [[1, 1]] : []; needLog['사건 기준'] = needC.length; if (A._askD) pos['ask:D'] = ['사건 기준', 3, 2];
  var cRows = baseRows.map(function (r) { var g = typeof r[3] === 'number' ? finRvWon_(r[3]) : r[3], sv = finCellShow_(r[1], r[2], g); cWho.push(sv.who); return [r[0], sv.t, r[4], r[0]]; });
  finRvTab_(ss, '사건 기준', ['항목', '값 ✎', '설명', '열쇠'], cRows, { text: [1, 3], need: needC, who: [{ col: 1, whos: cWho }], note: '바탕이 노란 「값 ✎」만 정하실 곳입니다(「여쭐 것」에 오른 곳). 파란 「GAS · 」 값은 GAS가 지금 쓰는 값(서류에서 짐작하거나 정해 둔 기준) — 바꾸실 때만 고쳐 적으십시오.' + whoNote2 });

  // 엑셀 판단 가져오기
  var xr = [];
  Object.keys(U.excel || {}).forEach(function (fid) {
    var e = U.excel[fid]; (e.cols || []).forEach(function (c) { var mk = c.sheet + '|' + c.h; xr.push([e.name, c.sheet, c.h, c.n, (c.ex || []).join(' · '), (e.mean || {})[mk] || '', c.guess || '', e.got && e.got[mk] ? e.got[mk] : '', fid + '|' + mk]); });
  });
  FIN_RV_OLD_TABS_.forEach(function (n) { var o = ss.getSheetByName(n); if (o) try { ss.deleteSheet(o); } catch (e) {} });
  finRvTab_(ss, '엑셀 판단 가져오기', ['파일', '시트', '칸 이름', '채운 줄', '예시 값', '뜻 ✎', '짐작', '가져온 줄', '열쇠'], xr, { text: [1, 2, 8], lists: [{ col: 5, list: FIN_RV_MEAN_ }], note: '세무사님이 엑셀에서 하신 판단을 읽기만 해서 가져옵니다(엑셀 파일은 고치지 않음). 칸마다 뜻을 한 번 골라 주시면, 거래 열쇠(계좌·날짜·금액)로 맞춰 거래 탭 ✎ 칸의 빈 곳에 넣습니다. 파일이 바뀌면 다시 읽습니다.' });
  finFdWrite_(ss, A, U); // [2026.11.26] 「신고와 맞대기」·「조사청 제출용」 탭(FinFiled.js)
  // [2026.11.26] 여쭐 것 — 정하실 것 한 장: 지금 답·누가(넥스·GAS·빈칸)·근거·확정 네모·가기(그 칸으로 바로)
  var nAll = 0, parts = []; Object.keys(needLog).forEach(function (k) { if (needLog[k]) { nAll += needLog[k]; parts.push(k + ' ' + needLog[k]); } });
  var AS = A.asks || [], cnt = { nex: 0, gas: 0, '': 0 }; AS.forEach(function (q) { cnt[q.누가 || ''] = (cnt[q.누가 || ''] || 0) + 1; });
  var WHO_KO = { nex: '넥스', gas: 'GAS', '': '빈칸' };
  // [2026.11.27] 쓰는 법을 마우스 풍선(메모)이 아니라 눈에 보이는 줄로 — 세무사님 11-27 「어디에 어떻게 노란필드가 있고, 우선순위는 어떻게 되는지에 대한 설명도 없고」
  //  줄 차례 = 결론을 크게 가르는 차례(상속개시일·상속인 → 사람 → 묶음 → 짚을 곳 → 통장 글자, FinDocs.js asks), 줄 앞에 번호
  var qWho = ['', ''], checks = [], links = [];
  var askRows = AS.map(function (q, i) {
    var rw = i + 4; qWho.push(q.누가 || '');
    if (q.답안 && !/^\(/.test(q.답안)) checks.push(rw);
    var p = pos[q.열쇠] || (q.열쇠 === 'ask:heirs' ? A._posHeir : null), tsh = p ? ss.getSheetByName(p[0]) : null;
    if (tsh) links.push({ row: rw, col: 5, f: '=HYPERLINK("#gid=' + tsh.getSheetId() + '&range=' + tsh.getRange(p[1], p[2]).getA1Notation() + '","가기 ›")' });
    return [(i + 1) + '. ' + q.무엇, q.답안 || '', WHO_KO[q.누가 || ''], q.근거 || '', false, '', q.열쇠];
  });
  askRows.unshift(['쓰는 법 — 고치기는 넥스 「금융거래」 창 「거래장」이 빠릅니다(고치시면 금액이 바로 바뀝니다). 여기에 적으셔도 셈에 들어갑니다. ① 이 탭만 위에서부터 차례대로 보십시오(번호 = 결론을 크게 가르는 차례). ② 「지금 답」이 맞으면 「확정」 네모에 체크. ③ 틀리면 「가기 ›」를 눌러 그 칸(바탕이 노란 칸)에 고쳐 적기. ④ 노란 바탕이 아닌 칸과 다른 탭은 근거를 보는 곳입니다 — 적으실 필요 없습니다. ⑤ 넥스에게 먼저 채우게 하시려면 사건 넥스 대화창에 「금융거래 여쭐 것 채워라」라고 말씀하십시오. 「지금 답」 글자색: 보라 = 넥스 답 · 파랑 = GAS 답 · 검정 = 세무사님.', '', '', '', '', '', '']);
  askRows.unshift([AS.length ? '■ 정하실 것 ' + AS.length + '곳 — 넥스 답 ' + cnt.nex + ' · GAS 답 ' + cnt.gas + ' · 빈칸 ' + cnt[''] + ' (바탕이 노란 칸 ' + nAll + '곳: ' + parts.join(' · ') + ')' : '■ 정하실 것 없음 — 모든 칸에 답이 있습니다(틀린 곳만 그 칸에 고쳐 적으시면 됨)', '', '', '', '', '', '']);
  var qsh = finRvTab_(ss, '여쭐 것', ['무엇', '지금 답', '누가', '근거', '확정', '가기', '열쇠'], askRows,
    { text: [6], who: [{ col: 1, whos: qWho }], checkCol: 4, checks: checks, links: links, note: '세무사님이 정하실 것은 이 표에 오른 것뿐입니다. 「지금 답」이 맞으면 「확정」 네모에 체크하십시오(다시 셈할 때 그 칸이 검정 — 세무사님 값으로 바뀌고 이 표에서 빠집니다. 저절로는 밤 0시 한 번, 바로 보시려면 「💰 금융거래」 창 「지금 다시 셈」). 틀리면 「가기 ›」를 눌러 그 칸(바탕이 노란 칸)에 고쳐 적으십시오. 「지금 답」 글자색: 보라 = 넥스 답, 파랑 = GAS 답, 빈칸 = 답 없음. 넥스에게 채우게 하시려면 사건 넥스 대화창에서 「금융거래 여쭐 것 채워라」 또는 /금융답(「💰 금융거래」 창 「🤖 넥스로 채우기」).' });
  // 맨 위 두 줄(정하실 것 수·쓰는 법)은 칸을 합쳐 줄바꿈 — 좁은 칸에 잘려 안 보이지 않게
  if (qsh) try { [2, 3].forEach(function (rw) { qsh.getRange(rw, 1, 1, 6).merge().setWrap(true).setVerticalAlignment('top'); }); qsh.getRange(2, 1).setFontWeight('bold'); qsh.getRange(3, 1).setBackground('#fff8e1'); qsh.setRowHeight(3, 66); } catch (e) {}
  finRvOrderTabs_(ss);
}
// [2026.11.27] 탭 차례·색 — 세무사님 11-27 「거래, 성격모름글자, 분석대상자, 짚을곳, 받을자료, 묶음, 엑셀판단가져오기 등의 시트에 노란필드가 산재해 있는데 … 도무지 뭐가 어떻게 돌아가는지 정신이 하나도 없다」
//  ① 「여쭐 것」(정하실 곳 한 장)을 맨 앞 — 열면 여기부터, 탭 노랑 ② 결과 탭(근거 보기)은 파랑, 분석 차례대로 ③ GAS가 쓰는 관리 탭은 회색으로 맨 뒤
var FIN_TAB_LOOK_ = ['계좌 목록', '거래', '신고와 맞대기', '조사청 제출용', '증감분석', '짚을 곳', '추정상속(§15)', '사전증여(§13)', '분석대상자', '대상자별 거래', '묶음', '받을 자료'];
var FIN_TAB_GAS_ = ['성격 모름 글자', '사건 기준', '확인할 것', '겹쳐서 한 번만 센 줄', '칸 대응표', '배운 것', '엑셀 판단 가져오기'];
function finRvOrderTabs_(ss) {
  var q = ss.getSheetByName('여쭐 것'); if (!q) return;
  var all = ss.getSheets(), names = all.map(function (sh) { return sh.getName(); });
  var want = ['여쭐 것'].concat(FIN_TAB_LOOK_.filter(function (n) { return names.indexOf(n) >= 0; }));
  var gas = FIN_TAB_GAS_.filter(function (n) { return names.indexOf(n) >= 0; });
  var rest = names.filter(function (n) { return want.indexOf(n) < 0 && gas.indexOf(n) < 0; }); // 계좌별 원본 등 — 회색 앞
  var order = want.concat(rest, gas);
  var color = function (n) { return n === '여쭐 것' ? '#ffd966' : want.indexOf(n) >= 0 ? '#6fa8dc' : '#b7b7b7'; };
  order.forEach(function (n) { var sh = ss.getSheetByName(n); if (!sh) return; try { if (sh.getTabColor() !== color(n)) sh.setTabColor(color(n)); } catch (e) {} });
  if (!order.every(function (n, i) { return names[i] === n; })) order.forEach(function (n, i) { var sh = ss.getSheetByName(n); if (sh && sh.getIndex() !== i + 1) { ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
  try { ss.setActiveSheet(q); } catch (e) {}
}

// ---------- 엑셀 판단 가져오기(세무사님 작업 파일 — 읽기만) ----------
// 사건 폴더 맨 위 엑셀(1단계가 합본으로 보고 읽지 않는 파일)에서 은행 칸(날짜·금액·잔액) 말고 세무사님이 더하신 칸을 찾는다
function finRvExcelScan_(folder, U, budgetAt) {
  var files = finFolderFiles_(folder).filter(function (f) { return !f.dir && /\.(xlsx|xlsm|xls)$/i.test(f.name) && !/^~\$/.test(f.name); });
  var live = {}, changed = false;
  files.forEach(function (f) {
    live[f.id] = 1;
    var e = U.excel[f.id];
    if (e && e.modified === f.modified) return;
    if (Date.now() > budgetAt) return;
    var sheets = null; try { sheets = bankReadFile_(f.id).sheets; } catch (err) { U.excel[f.id] = { name: f.name, modified: f.modified, cols: [], rows: [], err: String(err && err.message || err).slice(0, 120), mean: e ? e.mean : {} }; changed = true; return; }
    var cols = [], rows = [];
    (sheets || []).forEach(function (s) {
      var raw = (s.rows || []).map(function (r) { return (r || []).map(bankCell_); }), hi = bankFindHeader_(raw); if (hi < 0) return;
      var hdr = raw[hi], map = finGuessMap_(hdr), keyOf = function (h) { return finKey_(h); };
      var col = {}; hdr.forEach(function (h, i) { var t = map[String(h).trim()]; if (t && col[t] === undefined) col[t] = i; });
      var ai = hdr.findIndex(function (h) { return /^(계좌번호|계좌)$/.test(keyOf(h)); });
      if (col.거래일자 === undefined && col.거래일시 === undefined) return;
      if (col.입금 === undefined && col.출금 === undefined && col.금액 === undefined) return;
      hdr.forEach(function (h, i) {
        if (!h || map[String(h).trim()] || i === ai || /^(순번|번호|NO|순|기관|은행|금융기관|은행명)$/i.test(keyOf(h))) return;
        var vals = raw.slice(hi + 1).map(function (r) { return r[i]; }).filter(function (v) { return v !== '' && v != null; });
        if (!vals.length) return;
        var ex = {}; vals.forEach(function (v) { ex[v] = (ex[v] || 0) + 1; });
        var top = Object.keys(ex).sort(function (a, b) { return ex[b] - ex[a]; }).slice(0, 4).map(function (v) { return v.slice(0, 20); });
        var numOnly = vals.every(function (v) { return finRvNum_(v) != null; });
        cols.push({ sheet: s.sheet, h: String(h).trim(), i: i, n: vals.length, ex: top, guess: numOnly ? '숫자뿐 — 가져오지 않음 같음' : /검토|메모|비고|판단|추정|기간|소명/.test(h) ? '판단 칸 같음' : '' });
      });
      raw.slice(hi + 1).forEach(function (r) {
        var d = finRvYmd_(r[col.거래일자 !== undefined ? col.거래일자 : col.거래일시]); if (!d) return;
        var inn = col.입금 !== undefined ? finRvNum_(r[col.입금]) : null, out = col.출금 !== undefined ? finRvNum_(r[col.출금]) : null;
        if (inn == null && out == null && col.금액 !== undefined) { var amt = finRvNum_(r[col.금액]), dirTxt = col.입출구분 !== undefined ? String(r[col.입출구분]) : ''; if (amt != null) { if (/입금|입/.test(dirTxt)) inn = amt; else if (/출금|지급|출/.test(dirTxt)) out = amt; } }
        if (!(inn > 0) && !(out > 0)) return;
        var vals2 = {}; cols.forEach(function (c) { if (c.sheet === s.sheet && r[c.i] !== '' && r[c.i] != null) vals2[c.h] = String(r[c.i]).slice(0, 200); });
        if (!Object.keys(vals2).length) return;
        rows.push({ sheet: s.sheet, dg: ai >= 0 ? String(r[ai]).replace(/[^\d]/g, '') : '', d: d, in: inn > 0 ? inn : 0, out: out > 0 ? out : 0, bal: col.잔액 !== undefined ? finRvNum_(r[col.잔액]) : null, v: vals2 });
      });
    });
    U.excel[f.id] = { name: f.name, modified: f.modified, cols: cols, rows: rows, mean: e ? (e.mean || {}) : {}, got: {} };
    changed = true;
  });
  Object.keys(U.excel).forEach(function (id) { if (!live[id]) { delete U.excel[id]; changed = true; } });
  return changed;
}
// 뜻을 고르신 칸의 값을 거래 줄에 맞춰 U.rows[k]._x(엑셀에서 옮긴 값)로 — 세무사님이 시트에 적으신 값이 있으면 그 칸은 그대로(셈은 urow가 둘을 합쳐 봄)
function finRvExcelApply_(R, U) {
  var idx = {};
  R.forEach(function (r) { var dg = String(r.dg || '').replace(/[^\d]/g, ''), k = r.d + '|' + r.in + '|' + r.out; (idx[k] = idx[k] || []).push({ r: r, dg: dg }); });
  var used = {}, n = 0;
  Object.keys(U.rows).forEach(function (k) { if (U.rows[k]._x) { delete U.rows[k]._x; if (!Object.keys(U.rows[k]).length) delete U.rows[k]; } });
  Object.keys(U.excel || {}).forEach(function (fid) {
    var e = U.excel[fid], mean = e.mean || {}; e.got = {};
    if (!Object.keys(mean).some(function (k) { return mean[k] && mean[k] !== '가져오지 않음'; })) return;
    (e.rows || []).forEach(function (x) {
      var cand = (idx[x.d + '|' + x.in + '|' + x.out] || []).filter(function (c) { return !used[c.r.k] && (!x.dg || !c.dg || x.dg.slice(-6) === c.dg.slice(-6)); });
      if (cand.length > 1 && x.bal != null) { var b = cand.filter(function (c) { return c.r.bal != null && Math.abs(c.r.bal - x.bal) < 0.5; }); if (b.length) cand = b; }
      var c = cand[0]; if (!c) return; used[c.r.k] = 1;
      var o = U.rows[c.r.k] || {}, xo = {};
      Object.keys(x.v).forEach(function (h) { var m = mean[x.sheet + '|' + h]; if (!m || m === '가져오지 않음') return; var v = String(x.v[h]).trim(); if (!v) return; if (m === '소명액' && finRvNum_(v) == null) return; xo[m] = xo[m] ? xo[m] + ' / ' + v : v; e.got[x.sheet + '|' + h] = (e.got[x.sheet + '|' + h] || 0) + 1; });
      var put = {}; Object.keys(xo).forEach(function (m) { if (!o[m]) put[m] = xo[m]; });
      if (Object.keys(put).length) { o._x = put; U.rows[c.r.k] = o; n++; }
    });
  });
  return n;
}

// ---------- 가족 지도(같은 고객) — 관련인 표로 ----------
function finRvFamily_(c, U) {
  var key = String((c && (c.고객ID || c.고객명 || c.id)) || '').trim(); if (!key) return false;
  var it = DriveApp.getFilesByName('_가족_' + key.replace(/[\\/:*?"<>|\s]/g, '_') + '.json'); if (!it.hasNext()) return false;
  var F = null; try { F = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')); } catch (e) { return false; }
  var have = {}, changed = false; U.rel.forEach(function (x) { have[finRvNorm_(x.이름)] = x; });
  (F && F.사람 || []).forEach(function (p) {
    var n = String(p.이름 || '').trim(); if (!n || have[finRvNorm_(n)]) return;
    var heir = p.상속인 === true || /^(예|true|상속인)$/.test(String(p.상속인 || ''));
    U.rel.push({ 이름: n, 갈래: '', 짐작: heir ? '상속인' : '상속인 아닌 가족·친척', 관계: String(p.관계 || ''), 별칭: [], 계좌: [], 출처: '가족 지도(세무사님 확인 전)', 상태: '후보 — 갈래를 골라 주세요' });
    changed = true;
  });
  (F && F.법인 || []).forEach(function (k) {
    var n = String(k.이름 || '').trim(); if (!n || have[finRvNorm_(n)]) return;
    U.rel.push({ 이름: n, 갈래: '', 짐작: '특수관계 법인', 관계: '', 별칭: [], 계좌: [], 사업자번호: String(k.사업자번호 || ''), 출처: '가족 지도 법인(세무사님 확인 전)', 상태: '후보 — 갈래를 골라 주세요' });
    changed = true;
  });
  return changed;
}

// [2026.11.26] 칸 하나 — 거래 탭의 옛 「상대(GAS)·성격(GAS)·묶음(GAS)·넥스 의견」 칸 지우기(거둔 뒤에 부름)
function finRvDropOldCols_(ss) {
  var n = 0;
  try { var lg = ss.getSheetByName('거래'); if (lg && lg.getLastColumn()) { var h0 = lg.getRange(1, 1, 1, lg.getLastColumn()).getValues()[0]; for (var ci = h0.length - 1; ci >= 0; ci--) if (FIN_RV_OLD_LEDGER_COLS_.indexOf(String(h0[ci] || '').trim()) >= 0) { lg.deleteColumn(ci + 1); n++; } } } catch (e) {}
  return n;
}
/** 셈에서 나온 사람 표 → 보관할 모양(셈에서만 쓰는 _칸은 뺌 · 넥스 답은 U.nexV에만) */
function finRvRelKeep_(rels) {
  return (rels || []).map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { if (k.charAt(0) !== '_') o[k] = x[k]; }); if (x._넥스갈래) o.짐작 = x._짐작GAS || ''; if (x._넥스관계) o.관계짐작 = x._관계GAS || ''; return o; });
}
// ---------- 한 사건 2단계 — 1단계 자동(finMergeAutoRun_)이 부름 ----------
// force: 1단계가 시트를 새로 썼을 때. 그 밖엔 시트가 고쳐졌거나(파일 수정 시각) 규칙 판·엑셀·가족 지도가 바뀐 때만 셈
function finRvRun_(c, folder, st, opt) {
  opt = opt || {};
  var last = st.s.last; if (!last || !last.url) return { skip: '합친 시트 없음' };
  var id = (/\/d\/([^/]+)/.exec(last.url) || [])[1]; if (!id) return { skip: '시트 주소 이상' };
  var file = DriveApp.getFileById(id), mod = file.getLastUpdated().getTime();
  // [2026-12-25] 고치신 것은 따로 둔 목록에서 — 보관 파일(U)에는 섞지 않고, 셈·시트·보고서에만 덧입힌다(FinLedger.js)
  var FX = finFixLoad_(folder).fix, WD = finWordsLoad_().words, fxHash = finFixHash_(FX.concat(WD));
  var S = finRvLoad_(folder), U = S.U, budgetAt = Date.now() + (opt.budgetMs || 120000);
  var xChanged = finRvExcelScan_(folder, U, budgetAt);
  if (!U.relShown) U.relShown = U.rel.map(function (x) { return x.이름; }); // 옛 판 보관(시트에 보인 이름 기록 없음) — 지금 있는 이름이 시트에 보인 것
  var famChanged = false; try { famChanged = finRvFamily_(c, U); } catch (e) {}
  var decedent = String((U.base || {}).피상속인 || '').trim() || finTaxpayer_(folder.getName(), c);
  // [2026.11.25] 사건 서류(사망진단서·가족관계증명서·초본·분할협의서·차용증·의뢰 메모·넥스 보고서) → 상속개시일·상속인 짐작·관계·빌려준 돈(FinDocs.js)
  //  계약서 짐작보다 먼저 — 가족으로 정해진 사람은 계약서 서명란 짐작이 덮지 않는다(finTgContractRels_가 가족 짐작은 건드리지 않음)
  finKindSet_(c, folder.getName(), U);
  U.clientName = ((/^([^(]+)\(/.exec(folder.getName()) || [])[1] || '').trim(); U.caseFolder = folder.getName(); // [2026.11.26] 조사·경정·불복 사건 가름(FinFiled.js)
  try { if (finDocsScan_(folder, U, budgetAt)) famChanged = true; if (finDocsApply_(U, decedent)) famChanged = true; } catch (e) {}
  // [2026.11.25] 사건 폴더 계약서(임대차·매매)에서 주요 거래대상자 · 다른 사건에서 배운 것(자체 학습)
  try { if (finTgContracts_(folder, U, budgetAt)) famChanged = true; if (finTgContractRels_(U, decedent)) famChanged = true; } catch (e) {}
  var LN = null; try { LN = finLnLoad_().agg; } catch (e) { LN = null; }
  var lnHash = LN ? finHash32_(JSON.stringify([LN.lanes, LN.natures, LN.codes, LN.flags])) : '';
  if (lnHash !== (U.lnHash || '')) famChanged = true;
  if (!opt.force && !xChanged && !famChanged && (U.fxHash || '') === fxHash && U.ver === FIN_RV_VER_ && U.sheetId === id && U.mod && mod <= U.mod + 3000) return { ok: true, nochange: true, 요약: U.sum || null }; // [2026-12-24] 요약도 — 창에서 바로 돌린 뒤 job 서버가 개요 「정하실 것」 수를 맞추게
  var ss = SpreadsheetApp.openById(id);
  var before = U.fxShown ? finFixClone_({ rows: U.rows, rel: U.rel, base: U.base }) : null;
  var harvested = finRvHarvest_(ss, U);
  if (before) finFixUnbake_(U, before);
  // [2026.11.26] 칸 하나 — 거둔 뒤 옛 「상대(GAS)·성격(GAS)·묶음(GAS)·넥스 의견」 칸을 거래 탭에서 지움(넥스 의견은 「메모 ✎」에 보라로)
  if (finRvDropOldCols_(ss)) harvested = true;
  var X = finRvRead_(ss); if (!X) return { skip: (st && st.s && st.s.writing ? '합친 시트를 새로 쓰는 중(다 쓴 탭 ' + (st.s.writing.다쓴탭 || 0) + '개) — 다 쓰면 이어서 다시 셈' : '합친 시트에 「거래」 탭이 없음 — 다음에 돌 때 시트를 다시 씀(밤 0시 또는 「지금 다시 셈」)') + ' · 적은 답은 보관됨(사라지지 않음)' };
  finRvExcelApply_(X.R, U);
  var notTx = (last.확인 || []).filter(function (k) { return k.종류 === '거래내역 아님'; });
  var who = finLgWho_(finLgBook_(c.id || c.고객ID), folder.getName(), c.고객명 || c.사건명, X.R, U.상속아님), day = finLgDay_(c, U), ro = { taxpayer: who.이름, notTx: notTx, learn: LN };
  var raw = finFixClone_(X.R), V = U, A;
  var A0 = finRvAnalyze_((FX.length || WD.length) ? finFixClone_(X.R) : X.R, U, ro); // 고침 없는 셈 — 보관할 사람 표와 배울 것은 이것으로
  if (FX.length || WD.length) { V = finFixApply_(finFixClone_(U), FX, X.R, WD); A = finRvAnalyze_(X.R, V, ro); } else A = A0;
  // 배운 별칭·계좌·새 후보를 보관에
  U.rel = finRvRelKeep_(A0.rels); // [2026.11.26] 넥스 답은 U.nexV에만 — 보관 짐작은 GAS 것
  var sum = finRvSummary_(A);
  var outHash = finHash32_(JSON.stringify(sum) + '|' + fxHash + '|' + JSON.stringify(A.R.map(function (r) { return [r.k, r.total, r.period, r.flow, r.m ? r.m.x.이름 + r.m.sure : '', r.nature, r.bundleGas, (r.flags || []).join(' ')]; })) + '|' + JSON.stringify(U.rel) + '|' + JSON.stringify(A.flags.map(function (f) { return [f.id, f.금액, f.상태, f.메모]; })) + JSON.stringify(U.wants) + JSON.stringify(U.base) + JSON.stringify(Object.keys(U.excel).map(function (k) { return [k, U.excel[k].mean, U.excel[k].got]; })) + JSON.stringify(A.bundles) + JSON.stringify(A.flags.map(function (f) { return [f.중요도, f.배움]; })) + JSON.stringify((A.change.drops || []).map(function (d) { return [d.시작, d.끝, d.설명필요, d.관련인으로]; })) + JSON.stringify(A.learnUsed) + (LN ? LN.사건수 : 0) + '|' + JSON.stringify(U.nexV || {}) + JSON.stringify(U.natWords || {}) + finHash32_(JSON.stringify(U.rows || {})) + JSON.stringify((A.asks || []).map(function (q) { return [q.열쇠, q.답안, q.누가]; })) + JSON.stringify((A.filedCmp || []).map(function (c) { return c.slice(0, 5); })) + JSON.stringify((A.fdDesig || []).map(function (d) { return d.r ? d.r.k : ''; })));
  var wrote = false;
  // [2026.11.27] 규칙 판이 바뀌면 셈 결과가 같아도 시트를 다시 쓴다(시트 모양·쓰는 법만 바뀐 판이 들어가게 — 11-27 쓰는 법 판에서 찾음)
  if (opt.force || outHash !== U.outHash || U.sheetId !== id || U.ver !== FIN_RV_VER_) {
    if (V !== U) V.rel = finRvRelKeep_(A.rels);
    var w = finRvWrite_(ss, A, V, { X: X, learn: LN });
    if (V !== U) { U.natShown = V.natShown; U.relShown = V.relShown; U.fxShown = finFixShown_(U, V); } else delete U.fxShown;
    if (w && w.moved) { finRvSave_(folder, S); return { ok: true, retry: true, 까닭: '읽는 사이 거래 탭 줄 차례가 바뀜 — 다음 번에 다시' }; }
    SpreadsheetApp.flush();
    wrote = true; delete U.nexPend; // 넥스 의견이 시트에 들어감
  }
  var prevSum = U.sum ? JSON.stringify(U.sum) : '';
  U.ver = FIN_RV_VER_; U.fxHash = fxHash; U.sheetId = id; U.outHash = outHash; U.sum = sum; U.at = new Date().toISOString();
  U.mod = DriveApp.getFileById(id).getLastUpdated().getTime();
  // [2026.11.25] 자체 학습 — 이 사건에서 세무사님이 정하신 것을 학습 파일에(바뀐 때만) · 보고서(개별검토서_금융거래.md) GAS 칸
  var learnSaved = false; try { learnSaved = finLnSave_(c.id || c.고객ID || folder.getId(), finLnCollect_(A0, U)); } catch (e) {}
  try { var LN2 = finLnLoad_().agg; U.lnHash = finHash32_(JSON.stringify([LN2.lanes, LN2.natures, LN2.codes, LN2.flags])); } catch (e) {}
  var rp = null; try { rp = finRpSave_(folder, A, V, last.url); } catch (e) { rp = { error: String(e && e.message || e).slice(0, 160) }; }
  finRvSave_(folder, S);
  // [2026-12-25] 「금융거래」 창 거래장이 볼 재료 — 보고 계신 것은 바꾸지 않고, 달라졌으면 「새」 자리에 둔다
  var lg = null; try { lg = finLgPut_(folder, finLgPack_(raw, U, who.이름, notTx, LN, [who.물음, day])); } catch (e) { lg = { error: String(e && e.message || e).slice(0, 160) }; }
  return { ok: true, 거래장: lg, wrote: wrote, harvested: harvested, changed: prevSum !== JSON.stringify(sum), 요약: sum, 학습: learnSaved, 보고서: rp };
}
function finRvSummary_(A) {
  var cnt = {}; A.flags.forEach(function (f) { var g = f.번호.charAt(0); cnt[g] = (cnt[g] || 0) + 1; });
  var open = A.flags.filter(function (f) { return !/소명 됨|해당 없음/.test(f.상태 || f.상태넥스 || f.상태답안 || ''); /* 세무사님 칸이 비면 GAS 답안대로 */ });
  return {
    상속개시일: A.B.D || '', 피상속인: A.B.피상속인, 상속아님: A.B.상속아님 || undefined,
    추정상속: A.s15.map(function (s) { return { 기간: s.y + '년', 순인출: s.순, 기준넘음: s.넘음, 자동소명액: s.자동, 추가소명액: s.추가, 소명액: s.소명, 미소명: s.미소명, 추정액: s.추정 }; }),
    사전증여: A.s13.map(function (s) { return { 관련인: s.x.이름, 갈래: (s.x.갈래 || s.x.짐작 || '') + (s.확정 ? '' : '(짐작)'), 합산기간: s.yrs + '년', 나감: s.나감, 들어옴: s.들어옴, 순액: s.순액 }; }),
    짚을곳: { A: cnt.A || 0, B: cnt.B || 0, C: cnt.C || 0, D: cnt.D || 0, E: cnt.E || 0, F: cnt.F || 0, 남은것: open.length },
    // [2026.11.26] 조사 사건 — 이미 낸 신고서와 맞댄 것·조사청이 묻는 곳(FinFiled.js)
    신고맞대기: (A.filedCmp || []).map(function (c) { return c[0] + ' — 신고 ' + (typeof c[1] === 'number' ? finRvWon_(c[1]) : c[1] || '') + ' · 통장 ' + (typeof c[2] === 'number' ? finRvWon_(c[2]) : c[2] || ''); }).slice(0, 40),
    조사청: A.fdDesig && A.fdDesig.length ? { 지정거래: A.fdDesig.length, 찾음: A.fdDesig.filter(function (d) { return d.r; }).length } : null,
    큰것: open.slice().sort(function (a, b) { return (b.금액 || 0) - (a.금액 || 0); }).slice(0, 12).map(function (f) { return f.번호 + ' ' + f.짚을것 + (f.날짜 ? ' · ' + f.날짜 : '') + (f.금액 ? ' · ' + finRvWon_(f.금액) + '원' : ''); }),
    관련인: { 확정: A.rels.filter(function (x) { return x.갈래; }).length, 후보: A.rels.filter(function (x) { return !x.갈래; }).length },
    받을자료: A.flags.filter(function (f) { return f.want; }).length,
    전체잔액끝: (function () { var t = null; A.order.forEach(function (ix) { if (A.R[ix].total != null) t = A.R[ix].total; }); return t; })(),
    잔액끊김: A.breaks,
    분석대상자: (function () { var o = { 상속인특수관계자: 0, 주요거래대상자: 0, 살펴볼: 0 }; (A.targets || []).forEach(function (t) { if (t.구분 === 0) o.상속인특수관계자++; else if (t.구분 === 1) o.주요거래대상자++; else if (t.구분 === 2) o.살펴볼++; }); return o; })(),
    크게줄어든구간: ((A.change || {}).drops || []).map(function (d) { return d.시작 + '~' + d.끝 + ' ' + finRvWon_(d.줄어듦) + '원'; }).slice(0, 5),
    // [2026.11.25] 넥스가 읽을 것(부르실 때) — GAS가 성격을 못 정한 통장 글자 종류(많은 순 150) · 여쭐 것
    성격모름: (function () {
      var o = {}; A.R.forEach(function (r) {
        if (!r.own || !r.krw || r.inner || (r.nature && !/용도 모름|되풀이/.test(r.nature))) return;
        var k = finRvNatureKey_(r); if (!k) return; var e = o[k] || (o[k] = { 글자: finRvNatureText_(r), 줄: 0, 입금: 0, 출금: 0 }); e.줄++; e.입금 += r.in || 0; e.출금 += r.out || 0;
      });
      return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.줄 - a.줄 || (b.입금 + b.출금) - (a.입금 + a.출금); }).slice(0, 150);
    })(),
    여쭐것: (A.asks || []).map(function (q) { return q.무엇 + ' — 지금 답: ' + (q.답안 || '없음') + (q.누가 === 'nex' ? '(넥스)' : q.누가 === 'gas' ? '(GAS)' : '') + ' (' + (q.근거 || '').slice(0, 80) + ')'; }).slice(0, 20),
    // [2026.11.26] 넥스가 차례대로 따라갈 목록 — 열쇠·지금 답·누가(nex·gas·빈칸). 넥스는 bank_note의 answers[{key: 열쇠, value, basis}]로 적음
    여쭐것목록: (A.asks || []).slice(0, 80).map(function (q) { return { 열쇠: q.열쇠, 무엇: q.무엇, 지금답: q.답안 || '', 누가: q.누가 || '', 근거: String(q.근거 || '').slice(0, 160), 곳: q.곳 }; })
  };
}
// 통장 글자 종류(넥스에게 보이는 글 · 넥스가 돌려준 뜻을 거는 열쇠) — 내용·상대·메모
function finRvNatureText_(r) { return [r.내용, r.상대, r.메모].map(function (s) { return String(s || '').trim(); }).filter(String).join(' / ').slice(0, 80); }
function finRvNatureKey_(r) { return finRvNorm_(finRvNatureText_(r)).replace(/\d{4,}/g, '#'); }
// 1단계 자동이 부르는 입구 — 2단계가 실패해도 1단계 결과는 그대로(실패는 결과에 적어 틱 기록으로)
function finRvSafe_(c, folder, st, opt) {
  try { return finRvRun_(c, folder, st, opt); }
  catch (e) { return { error: '2단계 검토 실패: ' + String(e && e.message || e).slice(0, 200) }; }
}
// 「💰 금융거래」 창·넥스가 읽는 2단계 요약(보관 파일에서 — 시트를 열지 않음)
function finRvSummaryOf_(folder) {
  var U = finRvLoad_(folder).U; if (!U.sum) return null;
  return Object.assign({}, U.sum, { at: U.at ? Utilities.formatDate(new Date(U.at), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : '', 판: U.ver || '', 보고서: U.rpFile ? { name: '보고서/' + (U.rpName || FIN_RP_NAME_), url: 'https://drive.google.com/file/d/' + U.rpFile + '/view' } : null });
}
// 글 속 「상속개시일 : 2026.5.15」·「사망일자: …」 — 의뢰 메모·넥스 보고서에서 짐작할 때(FinDocs.js가 씀, 서류보다 뒤 차례)
//  [2026.11.25] 옛 finRvGuessD_(맨 위 글 파일만 봄)는 FinDocs.js finDocsScan_·finDocsApply_로 흡수해 걷음
function finRvGuessDText_(t) {
  var m = /(상속\s*개시일|사망\s*일자?|사망일)\s*[:：]?\s*(\d{4})\s*[.\-년\/]\s*(\d{1,2})\s*[.\-월\/]\s*(\d{1,2})/.exec(String(t || ''));
  return m ? m[2] + '-' + ('0' + m[3]).slice(-2) + '-' + ('0' + m[4]).slice(-2) : '';
}

// ── 정기예금 넣고 찾기 ── 예금을 들며 나간 돈과 나중에 해지·만기로 들어온 돈을 짝지어 「안에서 옮김」으로 봅니다.
// 찾은 돈이 원금 이상이고 이자가 해마다 7%(최소 석 달치)를 넘지 않는, 하나로 정해지는 짝만. 세무사님이 정하신 줄은 건드리지 않습니다.
var FIN_RV_DEP_IN_ = /(정기|예금|적금|예탁금|신탁)[^가-힣]*(신규|가입|예입|개설|대체신규)|(예금|적금|예탁금)신규|신규(정기|예금|적금)/;
var FIN_RV_DEP_OUT_ = /(정기|예금|적금|예탁금|신탁)[^가-힣]*(해지|만기|중도|상환)|(예금|적금|예탁금)(해지|만기)|(해지|만기)(원금|원리금|해지금|금|대체)|만기해지|중도해지/;
function finRvDeposit_(R, urow) {
  var free = function (r) { if (r.pair || !r.krw || !r.own) return false; var u = urow(r).성격; return !u || /안에서 옮김/.test(u); };
  var g = function (r) { return String((r.txt || '') + ' ' + (r.구분 || '')).replace(/\s+/g, ''); };
  var puts = [], gets = [];
  R.forEach(function (r) {
    if (!r.d || !free(r)) return;
    var t = g(r); if (/보험|대출|이자만|청약환불/.test(t)) return;
    if (r.out >= 1000000 && FIN_RV_DEP_IN_.test(t)) puts.push(r);
    else if (r.in >= 1000000 && FIN_RV_DEP_OUT_.test(t)) gets.push(r);
  });
  var fits = function (o, i) {
    if (i.d < o.d) return false;
    var days = Math.abs(finRvDays_(o.d, i.d)), gap = i.in - o.out;
    return gap >= 0 && gap <= Math.ceil(o.out * 0.07 * Math.max(days, 90) / 365);
  };
  // 서로 상대가 하나뿐인 짝부터 정하고, 남은 것으로 되풀이(순서와 상관없이 같은 결과)
  for (var go = true; go;) {
    go = false; var pick = [];
    puts.forEach(function (o) {
      if (o.pair) return;
      var c = gets.filter(function (i) { return !i.pair && fits(o, i); }); if (c.length !== 1) return;
      if (puts.filter(function (p) { return !p.pair && fits(p, c[0]); }).length === 1) pick.push([o, c[0]]);
    });
    pick.forEach(function (p) {
      var o = p[0], i = p[1], rest = i.in - o.out; if (o.pair || i.pair) return;
      o.pair = i; i.pair = o; o.pairWhy = i.pairWhy = '정기예금 넣고 찾음' + (rest ? ' · 이자 ' + finRvWon_(rest) + '원' : ''); i.depInt = rest; go = true;
    });
  }
}

/**
 * 금융거래 「고치기」 — 세무사님(또는 넥스가 대신) 말씀을 거래 줄에 덧입혀 다시 셈한다. [2026.12.25]
 *  계획서: 총괄관리자/_기록/금융거래분석_다시짜기_계획서_20261224.html 셋째 판 1번 차례.
 *  왜: 예전엔 「짚을 곳」·「여쭐 것」 답이 금액에 닿지 않았고, 이름을 바로잡아도 다시 합치면 돌아왔다.
 *  어떻게: 말씀은 목록(fix) 하나에 차례대로 쌓는다. 셈할 때마다 원래 자료의 사본에 덧입힌다 — 되돌리기는 목록에서 빼고 다시 셈하는 것뿐.
 *  이 파일은 구글 서버·화면(app/fin-engine.js)이 같이 쓰는 순수 함수다. 드라이브·시트를 부르지 않는다.
 *
 *  종류: 지점{글자} 본인{이름} 사람{이름,갈래,관계} 일가{이름,일가} 이름모두{글자,누구} 줄{keys,누구,왜} 사람왜{이름,왜} 기준{칸,값}
 *  이기는 차례: 줄 고침 > 모두 고침 · 같은 갈래면 나중 말씀이 이김.
 */
var FIN_FIX_VERSION_ = '2026-12-25b';
var FIN_FIX_KINDS_ = ['지점', '본인', '사람', '일가', '이름모두', '줄', '사람왜', '기준', '낱말', '흐름'];
var FIN_FIX_BASE_ = ['피상속인', '상속개시일', '큰돈'];
/** 「왜」에 이 말만 적혀 있으면 쓴 곳을 모르는 것 — 소명으로 세지 않는다 */
var FIN_FIX_NOWHY_ = /^(모름|모르겠음|미상|아님|소명 ?안 ?됨|용도 ?모름|현금 ?인출|현금|수표|확인 ?중|확인 ?필요)$/;

function finFixClone_(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

/** 고침 하나가 쓸 만한지 — 빈 글이면 돌려줌('' = 쓸 만함) */
function finFixBad_(f) {
  f = f || {}; var has = function (k) { return finRvNorm_(f[k]).length > 0; };
  if (FIN_FIX_KINDS_.indexOf(f.종류) === -1) return '무엇을 고치실지 알 수 없습니다.';
  if (f.종류 === '낱말') return finWordBad_(f);
  if (f.종류 === '흐름') return finFlowBad_(f);
  if (f.종류 === '지점' && finRvNorm_(f.글자).length < 2) return '지점 이름을 두 글자 넘게 적어 주세요.';
  if (f.종류 === '본인' && finRvNorm_(f.이름).length < 2) return '이름을 적어 주세요.';
  if (f.종류 === '사람' && (!has('이름') || !(has('갈래') || has('관계')))) return '이름과 어떤 분인지 골라 주세요.';
  if (f.종류 === '사람' && f.갈래 && FIN_RV_LANES_.indexOf(f.갈래) === -1) return '「' + f.갈래 + '」 갈래는 없습니다.';
  if (f.종류 === '일가' && !has('이름')) return '이름을 적어 주세요.';
  if (f.종류 === '이름모두' && (!has('글자') || !has('누구'))) return '누구인지 적어 주세요.';
  if (f.종류 === '줄' && !(f.keys && f.keys.length)) return '고치실 거래가 없습니다.';
  if (f.종류 === '줄' && f.누구 == null && f.왜 == null) return '「누구」나 「왜」를 적어 주세요.';
  if (f.종류 === '사람왜' && !has('이름')) return '이름을 적어 주세요.';
  if (f.종류 === '기준' && (FIN_FIX_BASE_.indexOf(f.칸) === -1 || !has('값'))) return '값을 적어 주세요.';
  if (f.종류 === '기준' && f.칸 === '상속개시일' && !/^\d{4}-\d{2}-\d{2}$/.test(String(f.값))) return '날짜는 2026-01-31처럼 적어 주세요.';
  if (f.종류 === '기준' && f.칸 === '큰돈' && !(Number(String(f.값).replace(/,/g, '')) > 0)) return '금액을 숫자로 적어 주세요.';
  return '';
}

/** 「왜」 글 → 셈이 읽는 두 칸(성격·소명액) */
function finFixWhy_(w) {
  w = String(w == null ? '' : w).trim();
  if (!w) return { 성격: '', 소명액: '' };
  if (FIN_FIX_NOWHY_.test(w)) return { 성격: '용도 모름', 소명액: '아님 — ' + w };
  return { 성격: w, 소명액: w };
}

/** 자료를 다시 합쳐 잔액·#번호가 달라진 줄 — 통장·날짜·시각·금액이 하나로만 맞으면 그 줄로 다시 붙인다(둘 이상이면 붙이지 않음) */
function finFixRekey_(keys, fix) {
  var has = {}, by = {}, base = function (k) { return String(k).replace(/#\d+$/, '').split('|').slice(0, 5).join('|'); };
  keys.forEach(function (k) { has[k] = 1; var b = base(k); (by[b] = by[b] || []).push(k); });
  return (fix || []).map(function (f) {
    if (!f || !f.keys || f.keys.every(function (k) { return has[k]; })) return f;
    var o = {}; Object.keys(f).forEach(function (x) { o[x] = f[x]; });
    o.keys = f.keys.map(function (k) { var c = has[k] ? null : by[base(k)]; return c && c.length === 1 ? c[0] : k; });
    return o;
  });
}
/** 말씀을 덧입힌 U 사본. 원래 U는 그대로 둔다 */
function finFixApply_(U, fix, R, words) {
  fix = finFixRekey_((R || []).map(function (r) { return r.k; }), fix);
  var V = finFixClone_(U || {}); V.rows = V.rows || {}; V.rel = V.rel || []; V.base = V.base || {};
  var N = finRvNorm_, fx = { places: [], self: {}, alias: {}, whoWhy: {}, house: {}, rows: {}, words: [] };
  var relOf = function (nm) {
    var n = N(nm), x = V.rel.filter(function (z) { return N(z.이름) === n; })[0];
    if (!x) { x = { 이름: String(nm).trim(), 갈래: '', 짐작: '', 관계: '', 별칭: [], 계좌: [], 출처: '고치기', 상태: '' }; V.rel.push(x); }
    return x;
  };
  var dropName = function (test) { // 사람이 아니라고(또는 본인이라고) 하신 이름은 상대 자리에서 걷는다
    V.rel = V.rel.filter(function (z) { return !test(N(z.이름)); });
    V.rel.forEach(function (z) { z.별칭 = (z.별칭 || []).filter(function (a) { return !test(N(a)); }); });
    Object.keys(V.rows).forEach(function (k) { var o = V.rows[k]; if (o && o.상대 && test(N(o.상대))) delete o.상대; if (o && o._x && o._x.상대 && test(N(o._x.상대))) delete o._x.상대; });
    Object.keys(V.nexV || {}).forEach(function (k) { var m = /^rel:(.+):(갈래|관계)$/.exec(k), v = V.nexV[k]; if (m ? test(m[1]) : (/^row:.*:상대$/.test(k) && v && test(N(v.v)))) delete V.nexV[k]; });
  };
  // 세무사님이 고치신 것이 늘 이긴다 — 넥스가 스스로 적은 것을 먼저 입히고 그 위에 세무사님 것
  var isNex = function (f) { return f && f.by === '넥스'; };
  // 모든 사건 낱말표 먼저, 이 사건 고침이 나중(이김)
  (words || []).concat((fix || []).filter(isNex), (fix || []).filter(function (f) { return !isNex(f); })).forEach(function (f) {
    if (finFixBad_(f) || f.종류 === '흐름') return;   // 흐름 추정은 줄을 건드리지 않는다
    if (f.종류 === '지점' || (f.종류 === '낱말' && f.갈래 === '기관')) { var g = N(f.글자); if (fx.places.indexOf(g) === -1) fx.places.push(g); dropName(function (n) { return n.indexOf(g) === 0; }); }
    else if (f.종류 === '낱말') fx.words.push(f);
    else if (f.종류 === '본인') {
      var s = N(f.이름); fx.self[s] = 1; dropName(function (n) { return n === s; });
      // 지금 피상속인으로 아는 이름이 어느 통장의 예금주도 아니면(서류를 잘못 읽은 것) 이 이름으로 바꾼다
      var cur = N(V.base.피상속인), held = cur && (R || []).some(function (r) { return r.holder && finRvNameLike_(r.holder, V.base.피상속인); });
      if (!held) V.base.피상속인 = String(f.이름).trim();
    }
    else if (f.종류 === '사람') { delete fx.self[N(f.이름)]; var x = relOf(f.이름); if (f.갈래) x.갈래 = f.갈래; if (f.관계) x.관계 = String(f.관계).trim(); }
    else if (f.종류 === '일가') {
      var h = String(f.일가 || '').trim();
      if (h) { fx.house[N(f.이름)] = h; var y = relOf(f.이름); if (!FIN_RV_FAMILY_.test(y.갈래 || '')) y.갈래 = '상속인 아닌 가족·친척'; } else delete fx.house[N(f.이름)];
    }
    else if (f.종류 === '이름모두') { fx.alias[N(f.글자)] = N(f.누구); relOf(f.누구); }
    else if (f.종류 === '사람왜') fx.whoWhy[N(f.이름)] = String(f.왜 || '');
    else if (f.종류 === '기준') V.base[f.칸] = f.칸 === '큰돈' ? Number(String(f.값).replace(/,/g, '')) : String(f.값).trim();
    else if (f.종류 === '줄') f.keys.forEach(function (k) {
      var o = fx.rows[k] || (fx.rows[k] = {});
      if (f.누구 != null) o.누구 = String(f.누구).trim();
      if (f.왜 != null) o.왜 = String(f.왜).trim();
    });
  });
  Object.keys(fx.rows).forEach(function (k) {
    var o = fx.rows[k], t = V.rows[k] || (V.rows[k] = {});
    if (o.누구 != null) { if (o.누구) { t.상대 = o.누구; t._fx = 1; relOf(o.누구); } else delete t.상대; }
    if (o.왜 != null) { var w = finFixWhy_(o.왜); t.성격 = w.성격; t.소명액 = w.소명액; t._fxw = 1; }
  });
  V._fx = fx;
  return V;
}

/** 셈 안에서 부름 ① 통장 글자에서 지점 이름을 걷는다 */
function finFixText_(r, U) {
  var ps = U && U._fx && U._fx.places; if (!ps || !ps.length) return;
  var hit = function (n) { return !!n && ps.some(function (p) { return n.indexOf(p) === 0; }); };
  r.tok = r.tok.filter(function (w) { return !hit(finRvNorm_(w)); });
  r.tx.forEach(function (x) { if (hit(x.n)) x.gen = true; });
  if (r.best && hit(r.best.n)) { r.best = null; r.place = true; }
}
/** 셈 안에서 부름 ② 본인이라고 하신 이름의 줄인가 */
function finFixSelf_(r, U) {
  var s = U && U._fx && U._fx.self; if (!s) return false;
  if (r.best && s[r.best.n]) return true;
  return r.tok.some(function (w) { return s[finRvNorm_(w)]; });
}
/** 셈 안에서 부름 ③ 상대를 맞춘 뒤 — 「같은 사람 거래 모두」. 줄마다 정하신 것은 건드리지 않는다 */
function finFixParty_(R, U, relBy) {
  var fx = U && U._fx; if (!fx) return;
  var al = fx.alias, ww = fx.whoWhy, hasA = Object.keys(al).length, hasW = Object.keys(ww).length; if (!hasA && !hasW) return;
  R.forEach(function (r) {
    if (!r.own || r.inner || r.self) return;
    var line = fx.rows[r.k] || {}, nm = r.party ? finRvNorm_(r.party.이름) : r.best ? r.best.n : '';
    if (hasA && line.누구 == null) {
      var to = nm, seen = {}; while (al[to] && !seen[to]) { seen[to] = 1; to = al[to]; }
      if (to !== nm && to) { var x = relBy(to); if (x) { r.party = x; r.partyUser = true; nm = to; } }
    }
    if (hasW && line.왜 == null && ww[nm] != null) {
      var w = finFixWhy_(ww[nm]), o = U.rows[r.k] || (U.rows[r.k] = {}); o.성격 = w.성격; o.소명액 = w.소명액; o._fxw = 1;
    }
  });
}

/** 일가 이름 — 정하신 일가, 없으면 가족·상속인은 자기 이름 */
function finFixHouseOf_(x, U) {
  if (!x) return ''; var h = U && U._fx && U._fx.house[finRvNorm_(x.이름)]; if (h) return h;
  return FIN_RV_FAMILY_.test(x.갈래 || x.짐작 || '') ? x.이름 : '';
}

/** 거래장 줄 — 화면·넥스가 보는 모양(「누구」「왜」 두 칸) */
function finFixRows_(A, U) {
  var fx = (U && U._fx) || { rows: {}, alias: {}, whoWhy: {} };
  return A.order.map(function (ix) {
    var r = A.R[ix], line = fx.rows[r.k] || {}, o = (U && U.rows && U.rows[r.k]) || {};
    var 누구 = r.inner ? '본인 다른 통장' : r.self ? '본인' : r.party ? r.party.이름 : r.best ? r.best.raw : '';
    var ut = o._fxw ? (line.왜 != null ? line.왜 : fx.whoWhy[finRvNorm_(누구)]) : '';
    var 왜 = o._fxw ? String(ut || '') : finCellUser_(o.소명액) || finCellUser_(o.성격) || String(r.smText || '').replace(/^\S+ · /, '') || r.nature || ''; // 시트에 적으신 성격이 GAS 짐작보다 먼저
    return { k: r.k, d: r.d, t: r.t || '', in: r.in || 0, out: r.out || 0, bal: r.bal, acct: r.acct, org: r.org || '', own: !!r.own, krw: !!r.krw,
      글: r.tx.map(function (x) { return x.raw; }).filter(String).join(' · '), 누구: 누구, 누가: (line.누구 != null || (r.partyUser && !r.inner && !r.self)) ? '세무사님' : 'GAS',
      묶음: r.bundle || '', 글열쇠: r.txtKey || '',
      왜: 왜, 왜누가: o._fxw || o.성격 || o.소명액 ? '세무사님' : r.smWho === 'nex' ? '넥스' : 'GAS',
      갈래: r.party ? (r.party.갈래 || r.party.짐작 || '') : '', 일가: r.inner || r.self ? '' : finFixHouseOf_(r.party, U), 안: !!(r.inner || r.self), 소명: (r.smSum || 0) };
  });
}

/** 줄 묶음 합계 — 모든 표가 이것 하나로 셈한다 */
function finFixSum_(rows) {
  var o = { 줄: 0, 나감: 0, 들어옴: 0 };
  rows.forEach(function (r) { o.줄++; if (!r.krw) return; o.나감 += r.out; o.들어옴 += r.in; });
  o.순 = o.나감 - o.들어옴; return o;
}

/** 큰돈 표시 — 같은 상대와 같은 방향으로 이레 안에 오간 돈을 합쳐 큰돈 이상이면 그 줄들이 모두 큰돈이다(나누어 보낸 돈을 놓치지 않게).
 *  누구인지 모르는 줄은 서로 다른 사람일 수 있어 합치지 않고 한 줄 금액으로만 본다. 외화는 세지 않는다. */
function finFixBig_(rows, key, big) {
  var mark = {}, g = {};
  if (!(big > 0)) return mark;
  rows.forEach(function (r) {
    if (!r.own || r.안 || !r.krw) return;
    ['out', 'in'].forEach(function (c) {
      if (!(r[c] > 0)) return;
      var who = r[key] || '';
      if (!who) { if (r[c] >= big) mark[r.k] = true; return; }
      var gk = c + '|' + who; (g[gk] = g[gk] || []).push({ k: r.k, d: r.d, a: r[c] });
    });
  });
  Object.keys(g).forEach(function (gk) {
    var L = g[gk].sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }), sum = 0, lo = 0, upto = -1;
    for (var hi = 0; hi < L.length; hi++) {
      sum += L[hi].a;
      while (L[lo].d < finRvAddD_(L[hi].d, -6)) sum -= L[lo++].a;
      if (sum >= big) { for (var i = Math.max(lo, upto + 1); i <= hi; i++) mark[L[i].k] = true; upto = hi; }
    }
  });
  return mark;
}
/** 상대별 표 한 벌 — key 가 '누구'면 이름대로, '일가'면 상속인 일가로 합친 표. 금액은 모두 finFixSum_ 하나로 센다.
 *  이름대로 = 상속인 10년·그 밖 5년(상증법 §13①) 안 순액 / 상속인몫 = 그 돈을 실제로는 상속인이 받았다고 볼 때(모두 10년). */
function finFixFlow_(rows, key, 기준, 사람표) {
  var heir = {}, B = { D: 기준.상속개시일 || '', Dt: 기준.시각 || '' }, big = finFixBig_(rows, key, 기준.큰돈), g = {};
  (사람표 || []).forEach(function (x) { if (x.갈래 === '상속인') heir[finRvNorm_(x.이름)] = true; });
  rows.forEach(function (r) { if (!r.own || r.안) return; var k = r[key] || ''; (g[k] = g[k] || []).push(r); });
  function within(r, y) { return finRvBefore_(r, B, y); }
  function yrs(r) { return heir[finRvNorm_(r.누구 || '')] ? 10 : 5; }
  function pack(L) {
    var o = finFixSum_(L);
    o.큰돈 = finFixSum_(L.filter(function (r) { return big[r.k]; }));
    o.작은돈 = finFixSum_(L.filter(function (r) { return !big[r.k]; }));
    o.처음 = L.reduce(function (m, r) { return !m || r.d < m ? r.d : m; }, '');
    o.마지막 = L.reduce(function (m, r) { return r.d > m ? r.d : m; }, '');
    o.이름대로 = B.D ? finFixSum_(L.filter(function (r) { return within(r, yrs(r)); })) : null;
    o.상속인몫 = B.D ? finFixSum_(L.filter(function (r) { return within(r, 10); })) : null;
    return o;
  }
  var out = Object.keys(g).map(function (k) {
    var o = pack(g[k]); o.이름 = k; o.상속인 = !!heir[finRvNorm_(k)];
    if (key === '일가' && k) {
      var by = {}; g[k].forEach(function (r) { (by[r.누구 || ''] = by[r.누구 || ''] || []).push(r); });
      o.식구 = Object.keys(by).map(function (n) { var m = pack(by[n]); m.이름 = n; m.상속인 = !!heir[finRvNorm_(n)]; return m; })
        .sort(function (a, b) { return b.나감 + b.들어옴 - a.나감 - a.들어옴; });
    }
    return o;
  }).sort(function (a, b) { return b.나감 + b.들어옴 - a.나감 - a.들어옴; });
  return { 표: out, 큰줄: big };
}
/** 한 번에 셈 — D = {R, U, taxpayer, notTx, learn}. R·U는 사본으로 셈하므로 D는 그대로 남는다 */
function finFixRun_(D, fix) {
  var R = finFixClone_(D.R), U = finFixApply_(D.U, fix, R, D.words);
  var A = finRvAnalyze_(R, U, { taxpayer: D.taxpayer, notTx: finFixClone_(D.notTx || []), learn: finFixClone_(D.learn || null) });
  var rows = finFixRows_(A, U);
  var 사람표 = A.rels.map(function (x) { return { 이름: x.이름, 갈래: x.갈래 || x.짐작 || '', 정함: !!x.갈래, 관계: x.관계 || x.관계짐작 || '', 일가: finFixHouseOf_(x, U) }; });
  var 기준 = { 상속아님: A.B.상속아님 || undefined, 피상속인: A.B.피상속인 || '', 상속개시일: A.B.D || '', 큰돈: A.B.T.큰돈, 시각: A.B.Dt || '' };
  var F1 = finFixFlow_(rows, '누구', 기준, 사람표), F2 = finFixFlow_(rows, '일가', 기준, 사람표);
  rows.forEach(function (r) { r.큼 = !!(r.일가 ? F2 : F1).큰줄[r.k]; });
  return { rows: rows, 사람: F1.표, 일가: F2.표.filter(function (x) { return x.이름; }), s15: A.s15, s13: A.s13,
    기준: 기준,
    사람표: 사람표,
    accts: A.accts.map(function (a) { return { acct: a.acct, org: a.org || '', holder: a.holder || '', own: a.own, 줄: a.rows.length }; }) };
}

/** 원 → 읽기 쉬운 돈(3억 5,000만원) */
function finFixWon_(n) {
  var neg = n < 0; n = Math.round(Math.abs(n)); if (!n) return '0원';
  var e = Math.floor(n / 1e8), m = Math.floor((n % 1e8) / 1e4), w = n % 1e4, c = function (x) { return String(x).replace(/\B(?=(\d{3})+$)/g, ','); }, s = [];
  if (e) s.push(c(e) + '억'); if (m) s.push(c(m) + '만'); if (w) s.push((s.length ? '' : '') + c(w));
  return (neg ? '−' : '') + s.join(' ') + '원';
}
/** 받침에 맞는 조사 */
function finFixJosa_(w, a, b) { var c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28 ? a : b) : b; }

/** 고치기 전·뒤 견줌 → 바뀐 줄과 금액, 세무사님께 드릴 답 */
function finFixDiff_(X, Y, 고침) {
  var a = {}, ch = [], same = X.rows.length === Y.rows.length; X.rows.forEach(function (r) { a[r.k] = r; });
  Y.rows.forEach(function (r) { var o = a[r.k]; if (!o || o.누구 !== r.누구 || o.왜 !== r.왜 || o.일가 !== r.일가 || o.갈래 !== r.갈래 || o.안 !== r.안 || o.소명 !== r.소명) ch.push(r.k); });
  var money = [], cmp = function (nm, 무엇, p, q) { if (Math.round(p || 0) !== Math.round(q || 0)) money.push({ 이름: nm, 무엇: 무엇, 전: Math.round(p || 0), 뒤: Math.round(q || 0) }); };
  var tab = function (P, Q, tail) {
    var m = {}; P.forEach(function (x) { m[x.이름] = [x, null]; }); Q.forEach(function (x) { (m[x.이름] = m[x.이름] || [null, null])[1] = x; });
    Object.keys(m).forEach(function (k) { var p = m[k][0] || {}, q = m[k][1] || {}; cmp((k || '상대를 모르는 거래') + tail, '나간 돈', p.나감, q.나감); cmp((k || '상대를 모르는 거래') + tail, '들어온 돈', p.들어옴, q.들어옴); });
  };
  tab(X.일가, Y.일가, ' 일가'); tab(X.사람, Y.사람, '');
  Y.s15.forEach(function (q, i) { var p = X.s15[i] || {}; cmp('사망 전 ' + q.y + '년', '소명 안 된 돈', p.미소명, q.미소명); cmp('사망 전 ' + q.y + '년', '추정상속재산', p.추정, q.추정); });
  var say = [];
  var 기준 = (고침 || []).filter(function (f) { return f.종류 === '기준'; });
  기준.forEach(function (f) { say.push('적었습니다 — ' + finFixSay_(f) + '.'); });
  if (ch.length || !기준.length) say.push(ch.length ? '거래 ' + ch.length + '줄이 바뀌었습니다.' : '바뀐 거래가 없습니다.');
  money.slice(0, 4).forEach(function (m) { var t = m.이름 + (/일가$|년$/.test(m.이름) ? '' : ''); say.push(t + ' ' + m.무엇 + finFixJosa_(m.무엇, '이', '가') + ' ' + finFixWon_(m.전) + '에서 ' + finFixWon_(m.뒤) + '으로 바뀌었습니다.'); });
  if ((ch.length || 기준.length) && !money.length) say.push('금액은 그대로입니다.');
  if (money.length > 4) say.push('그 밖에 금액 ' + (money.length - 4) + '곳이 바뀌었습니다.');
  return { 줄: ch.length, keys: ch, 금액: money, 말: say.join(' '), 같은줄수: same };
}

/** 고침 한 줄을 세무사님 말로 — 「고치신 목록」 */
function finFixSay_(f) {
  if (f.말) return f.말;
  if (f.종류 === '흐름') return '돈 흐름 추정 — ' + f.누구 + ' · ' + f.왜 + ' (' + f.keys.length + '줄)';
  var j = function (w, a, b) { return '「' + w + '」' + finFixJosa_(w, a, b); };
  if (f.종류 === '낱말') return finWordSay_(f);
  if (f.종류 === '지점') return j(f.글자, '은', '는') + ' 은행 지점 이름';
  if (f.종류 === '본인') return j(f.이름, '은', '는') + ' 피상속인 본인';
  if (f.종류 === '사람') return j(f.이름, '은', '는') + ' ' + [f.갈래, f.관계].filter(String).filter(Boolean).join(' · ');
  if (f.종류 === '일가') return f.일가 ? j(f.이름, '은', '는') + ' ' + f.일가 + ' 일가' : j(f.이름, '을', '를') + ' 일가에서 뺌';
  if (f.종류 === '이름모두') return '「' + f.글자 + '」 거래 모두 「' + f.누구 + '」';
  if (f.종류 === '사람왜') return '「' + f.이름 + '」 거래 모두 왜: ' + (f.왜 || '비움');
  if (f.종류 === '기준') { var nm = f.칸 === '큰돈' ? '큰돈 기준' : f.칸 === '상속개시일' ? '사망일' : f.칸, v = f.칸 === '큰돈' ? finFixWon_(Number(String(f.값).replace(/,/g, ''))) : String(f.값); return nm + ': ' + v; }
  return '거래 ' + f.keys.length + '줄 ' + [f.누구 != null ? '누구: ' + (f.누구 || '비움') : '', f.왜 != null ? '왜: ' + (f.왜 || '비움') : ''].filter(Boolean).join(' · ');
}

/**
 * FinWords.js — 금융 낱말 규칙표 (2026-12-25, 금융거래분석 다시 짜기 계획서 4절)
 *
 * 은행·지점·가게 이름과 쓰임 낱말을 코드가 아니라 표에 적어 두고, 세무사님과 넥스가 그 자리에서 고친다.
 *  - 규칙 하나: {id, 종류:'낱말', 갈래:'기관'|'성격', 글자, 성격, 방향:'나감'|'들어옴'|'', 누가, 때}
 *  - 이 사건만 쓰는 낱말은 그 사건의 고침 목록에, 모든 사건에 쓰는 낱말은 업무관리자 폴더의 표 파일에 둔다.
 *  - 모든 사건 규칙을 먼저 입히고 그 위에 이 사건 고침을 입힌다(이 사건 것이 이김).
 * 위쪽은 화면과 서버가 같이 쓰는 셈, 아래쪽(finWords…)은 서버만 쓰는 파일 읽기·쓰기다.
 */
function finWordBad_(w) {
  w = w || {};
  if (finRvNorm_(w.글자).length < 2) return '낱말을 두 글자 넘게 적어 주세요.';
  if (w.갈래 === '기관') return '';
  if (w.갈래 !== '성격') return '낱말이 은행·지점·가게 이름인지, 돈의 쓰임인지 골라 주세요.';
  if (FIN_RV_NATURES_.indexOf(String(w.성격 || '')) === -1) return '돈의 쓰임을 목록에서 골라 주세요.';
  if (w.방향 && w.방향 !== '나감' && w.방향 !== '들어옴') return '나간 돈인지 들어온 돈인지 골라 주세요.';
  return '';
}

function finWordSay_(w) {
  if (w.갈래 === '기관') return '「' + w.글자 + '」' + finFixJosa_(w.글자, '은', '는') + ' 은행·지점·가게 이름(사람 아님)';
  return '「' + w.글자 + '」이 적힌 ' + (w.방향 === '나감' ? '나간 돈은 ' : w.방향 === '들어옴' ? '들어온 돈은 ' : '돈은 ') + w.성격;
}

/** 줄 하나에 걸리는 낱말 규칙의 쓰임 — 나중에 적은 것이 이긴다 */
function finWordNature_(r, U) {
  var ws = U && U._fx && U._fx.words;
  if (!ws || !ws.length) return '';
  var t = finRvNorm_(r.txt);
  for (var i = ws.length - 1; i >= 0; i--) {
    var w = ws[i];
    if (w.방향 === '나감' && !(r.out > 0)) continue;
    if (w.방향 === '들어옴' && !(r.in > 0)) continue;
    if (t.indexOf(finRvNorm_(w.글자)) !== -1) return w.성격;
  }
  return '';
}

// ───────── 서버만 — 모든 사건에 쓰는 표 ─────────
var FIN_WORDS_FILE_ = '_금융_낱말규칙표.json';

/** 업무관리자 폴더 — 못 찾으면 빈 표로 넘기지 않고 멈춘다(빈 표로 덮어쓰지 않게). */
function finWordsHome_() {
  var f = getBusinessManagerFolder_();
  if (!f) throw new Error('업무관리자 폴더를 찾지 못해 낱말표를 열 수 없습니다. 잠시 뒤 다시 해 주세요.');
  return f;
}
function finWordsFile_() {
  var it = finWordsHome_().getFilesByName(FIN_WORDS_FILE_);
  return it.hasNext() ? it.next() : null;
}

/** 표가 깨졌으면 빈 표로 여기지 않고 멈춘다(빈 표로 덮어쓰면 적으신 낱말이 사라진다) */
function finWordsLoad_() {
  var f = finWordsFile_();
  if (!f) return { words: [], n: 0 };
  var o;
  try { o = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { o = null; }
  if (!o || !Array.isArray(o.words)) throw new Error('금융 낱말 규칙표(' + FIN_WORDS_FILE_ + ')를 읽지 못했습니다. 표를 덮어쓰지 않고 멈췄습니다.');
  return o;
}

function finWordsSave_(o) {
  var s = JSON.stringify(o, null, 1), f = finWordsFile_();
  if (f) f.setContent(s); else finWordsHome_().createFile(FIN_WORDS_FILE_, s, 'application/json');
}

function finWordsGet_() {
  return { ok: true, words: finWordsLoad_().words.map(function (w) { return finWordRow_(w); }) };
}

function finWordRow_(w) {
  var o = {};
  Object.keys(w).forEach(function (k) { o[k] = w[k]; });
  o.풀이 = finWordSay_(w);
  return o;
}

/** 모든 사건에 쓰는 낱말 더하기. preview면 지금 사건에서 바뀔 줄만 돌려주고 적지 않는다. */
function finWordsAdd_(b) {
  var src = b.word || {}, w = { 종류: '낱말', 갈래: String(src.갈래 || ''), 글자: String(src.글자 || '').trim(), 성격: String(src.성격 || ''), 방향: String(src.방향 || ''), 누가: b.who === '넥스' ? '넥스' : '세무사님' };
  if (w.갈래 === '기관') { w.성격 = ''; w.방향 = ''; }
  var bad = finWordBad_(w);
  if (bad) return { ok: false, error: bad };
  var df = null;
  if (b.caseId) {
    var x = finLgFolder_(b), P = finLgRead_(x.folder, FIN_LG_NOW_);
    if (P && P.R) {
      var J = finFixLoad_(x.folder), base = finWordsLoad_().words;
      P.words = base;
      var before = finFixRun_(P, J.fix);
      P.words = base.concat([w]);
      df = finFixDiff_(before, finFixRun_(P, J.fix), [w]);
    }
  }
  if (b.preview) return { ok: true, preview: true, 풀이: finWordSay_(w), 바뀜: df };
  return finLgLock_(function () {
    var o = finWordsLoad_();
    var same = o.words.filter(function (q) { return q.갈래 === w.갈래 && finRvNorm_(q.글자) === finRvNorm_(w.글자) && (q.방향 || '') === w.방향; })[0];
    if (same && same.성격 === w.성격) return { ok: false, error: '이미 표에 있는 낱말입니다 — ' + finWordSay_(same) };
    if (same) o.words = o.words.filter(function (q) { return q !== same; });
    o.n = (o.n || 0) + 1;
    w.id = 'W' + o.n;
    w.때 = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    if (same) w.앞 = same;
    o.words.push(w);
    finWordsSave_(o);
    return { ok: true, word: finWordRow_(w), 바뀜: df, words: o.words.map(finWordRow_) };
  });
}

/** 되돌리기 — 앞 규칙을 바꾼 것이면 앞 규칙을 되살린다 */
function finWordsUndo_(b) {
  return finLgLock_(function () {
    var o = finWordsLoad_(), w = o.words.filter(function (q) { return q.id === b.id; })[0];
    if (!w) return { ok: false, error: '그 낱말을 표에서 찾지 못했습니다.' };
    o.words = o.words.filter(function (q) { return q !== w; });
    if (w.앞) o.words.push(w.앞);
    finWordsSave_(o);
    return { ok: true, words: o.words.map(finWordRow_) };
  });
}

// [2026-12-29] 거래장 ↔ 엑셀. 시트에는 줄마다 열쇠가 있어 차례를 바꾸거나 줄을 지워도 제 거래를 찾는다.
// 받는 것은 「누구」「왜」뿐이다 — 날짜·금액은 통장이 준 것이라 엑셀에서 고쳐도 받지 않고 알린다.
// 내려받을 때의 글을 같이 실어, 손대지 않은 칸이 그 사이 화면에서 고치신 것을 덮지 않게 한다.
var FIN_XLS_HEAD_ = ['날짜', '시각', '통장', '들어옴', '나감', '통장에 적힌 글', '누구', '왜', '일가', '열쇠 (지우지 마세요)', '내려받을 때 누구', '내려받을 때 왜'];

function finFixSheet_(X) {
  var top = X.기준 || {}, days = !!top.상속개시일;
  var flow = function (list, name) {
    return [[name, '건수', '들어옴', '나감', '나감 − 들어옴', '큰돈 나감', '작은 돈 나감', '이름대로 기간 안 나감', '상속인이 받았다고 볼 때 나감', '처음', '마지막']].concat((list || []).map(function (x) {
      return [x.이름 || '사람 없음', x.줄, x.들어옴, x.나감, x.나감 - x.들어옴, x.큰돈 ? x.큰돈.나감 : 0, x.작은돈 ? x.작은돈.나감 : 0,
        days && x.이름대로 ? x.이름대로.나감 : '', days && x.상속인몫 ? x.상속인몫.나감 : '', x.처음 || '', x.마지막 || ''];
    }));
  };
  return {
    거래장: [FIN_XLS_HEAD_.slice()].concat((X.rows || []).map(function (r) {
      return [r.d, r.t || '', r.acct, r.in || '', r.out || '', r.글 || '', r.누구 || '', r.왜 || '', r.일가 || '', r.k, r.누구 || '', r.왜 || ''];
    })),
    상대별: flow(X.사람, '상대'),
    일가: flow(X.일가, '일가')
  };
}

function finXlsTx_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function finXlsNum_(v) { return Number(finXlsTx_(v).replace(/[^\d.\-]/g, '')) || 0; }
// 엑셀이 날짜 칸을 제멋대로 바꾸어도(2025-1-3·2025. 1. 3·1/3/25) 같은 날이면 같게 본다
function finXlsDay_(v) {
  var s = finXlsTx_(v), m = /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(s), p = function (x) { return ('0' + x).slice(-2); };
  if (m) return m[1] + '-' + p(m[2]) + '-' + p(m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + p(m[1]) + '-' + p(m[2]) : s;
}

function finFixFromSheet_(X, tbl) {
  var at = -1, i, col = {}, say = [];
  for (i = 0; i < Math.min((tbl || []).length, 20) && at < 0; i++) if ((tbl[i] || []).some(function (c) { return /^열쇠/.test(finXlsTx_(c)); })) at = i;
  if (at < 0) return { 고침: [], 알림: [], error: '「열쇠」 칸을 찾지 못했습니다. 여기서 내려받은 엑셀의 「거래장」 시트를 올려 주세요.' };
  tbl[at].forEach(function (c, j) { var t = finXlsTx_(c); if (/^열쇠/.test(t)) t = '열쇠'; if (col[t] == null) col[t] = j; });
  if (col.누구 == null && col.왜 == null) return { 고침: [], 알림: [], error: '「누구」와 「왜」 칸이 모두 없습니다.' };
  var byK = {}, seen = {}, grp = {}, order = [], none = 0, dup = 0, amt = 0, late = 0;
  (X.rows || []).forEach(function (r) { byK[r.k] = r; });
  tbl.slice(at + 1).forEach(function (row) {
    row = row || [];
    if (!row.some(function (c) { return finXlsTx_(c); })) return;
    var get = function (nm) { return col[nm] == null ? null : finXlsTx_(row[col[nm]]); };
    var k = String(row[col.열쇠] == null ? '' : row[col.열쇠]).trim(), r = byK[k];
    if (!r) { none++; return; }
    if (seen[k]) { dup++; return; }
    seen[k] = 1;
    if ((col.들어옴 != null && finXlsNum_(row[col.들어옴]) !== (r.in || 0)) || (col.나감 != null && finXlsNum_(row[col.나감]) !== (r.out || 0)) ||
      (col.날짜 != null && finXlsDay_(row[col.날짜]) !== r.d)) amt++;
    var f = {};
    ['누구', '왜'].forEach(function (nm) {
      var v = get(nm); if (v == null) return;
      var was = get('내려받을 때 ' + nm), now = finXlsTx_(r[nm]);
      if (was == null) was = now;
      if (v === was || v === now) return;
      if (was !== now) late++;
      f[nm] = v;
    });
    if (f.누구 == null && f.왜 == null) return;
    var g = JSON.stringify([f.누구 == null ? null : f.누구, f.왜 == null ? null : f.왜]);
    if (!grp[g]) { grp[g] = { 종류: '줄', keys: [] }; if (f.누구 != null) grp[g].누구 = f.누구; if (f.왜 != null) grp[g].왜 = f.왜; order.push(g); }
    grp[g].keys.push(k);
  });
  if (none) say.push('이 사건 거래장에 없는 줄 ' + none + '개는 넣지 않습니다.');
  if (dup) say.push('같은 거래가 두 번 있는 줄 ' + dup + '개는 먼저 나온 것만 봅니다.');
  if (amt) say.push('날짜나 금액이 통장과 다른 줄이 ' + amt + '개 있습니다. 날짜와 금액은 통장 그대로 둡니다.');
  if (late) say.push('내려받으신 뒤 화면에서 바뀐 칸 ' + late + '개는 엑셀에 적으신 글로 바꿉니다.');
  return { 고침: order.map(function (g) { return grp[g]; }), 알림: say };
}

/** 돈 흐름 — 넥스가 추정하고 세무사님이 정하신다.
 *  흐름 추정은 줄의 「누구·왜」와 상속세 금액을 바꾸지 않는다. 금액은 줄 열쇠로 GAS가 센다.
 *  세무사님이 「맞음」 하시면 같은 줄들에 「누구·왜」가 적혀(고침 종류 '줄', 흐름 = 그 추정의 id) 그때 표와 금액이 바뀐다.
 *  서버와 화면이 같이 쓰는 셈이다(구글 서비스 안 부름, 맨 아래 입구 하나만 서버용). */
var FIN_FLOW_VER_ = '2026-12-29a';

function finFlowBad_(f) {
  if (!Array.isArray(f.keys) || !f.keys.length) return '어느 거래인지 줄을 골라 주세요';
  if (!String(f.누구 || '').trim()) return '누구와 오간 돈인지 적어 주세요';
  if (!String(f.왜 || '').trim()) return '왜 오간 돈인지 적어 주세요';
  if (!String(f.까닭 || '').trim()) return '그렇게 본 까닭을 적어 주세요';
  return '';
}

function finFlows_(X, fix) {
  var by = {}, ok = {};
  fix = finFixRekey_((X.rows || []).map(function (r) { return r.k; }), fix);
  (X.rows || []).forEach(function (r) { by[r.k] = r; });
  (fix || []).forEach(function (f) { if (f.종류 === '줄' && f.흐름 && f.by !== '넥스') ok[f.흐름] = f; });
  return (fix || []).filter(function (f) { return f.종류 === '흐름' && !finFlowBad_(f); }).map(function (f) {
    var c = ok[f.id], seen = {}, rs = [], gone = 0;
    ((c && c.keys) || f.keys).forEach(function (k) { if (seen[k]) return; seen[k] = 1; if (by[k]) rs.push(by[k]); else gone++; });
    rs.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var o = { id: f.id, 누구: (c && c.누구) || f.누구, 왜: (c && c.왜) || f.왜, 까닭: f.까닭, 뜻: f.뜻 || '', 확인: f.확인 || '',
      상태: c ? '확정' : '추정', 확정id: c ? c.id : '', 줄: rs.length, 없어진줄: gone, 들어옴: 0, 나감: 0,
      처음: rs.length ? rs[0].d : '', 마지막: rs.length ? rs[rs.length - 1].d : '', keys: rs.map(function (r) { return r.k; }) };
    rs.forEach(function (r) { o.들어옴 += (+r.in || 0); o.나감 += (+r.out || 0); });
    return o;
  }).sort(function (a, b) { return (a.상태 === b.상태 ? 0 : a.상태 === '추정' ? -1 : 1) || (b.들어옴 + b.나감) - (a.들어옴 + a.나감); });
}

function finFlowAcct_(a) { a = String(a || ''); var d = a.replace(/[^0-9]/g, ''); return d.length > 4 ? '끝 ' + d.slice(-4) : a; }

/** 넥스가 거래장을 읽는 셈. view: 요약(기본) · 상대별 · 일가 · 줄 · 흐름 */
function finNexView_(X, q, fix) {
  q = q || {};
  var v = String(q.view || '요약'), num = function (s) { return +String(s == null ? '' : s).replace(/[^0-9.]/g, '') || 0; };
  var sum = function (x) { return x ? { 줄: x.줄, 나감: x.나감, 들어옴: x.들어옴, 순: x.순 } : null; };
  var who = function (x) { return { 이름: x.이름, 상속인: x.상속인, 나감: x.나감, 들어옴: x.들어옴, 순: x.순, 줄: x.줄, 큰돈: sum(x.큰돈), 작은돈: sum(x.작은돈),
    처음: x.처음, 마지막: x.마지막, 이름대로: sum(x.이름대로), 상속인몫: sum(x.상속인몫) }; };
  var line = function (r) { return { 열쇠: r.k, 날짜: r.d, 통장: finFlowAcct_(r.acct), 들어옴: r.in || 0, 나감: r.out || 0, 글: r.글, 누구: r.누구 || '모름', 누가적음: r.누가 || '',
    왜: r.왜 || '모름', 왜누가: r.왜누가 || '', 일가: r.일가 || '' }; };
  if (v === '상대별' || v === '일가') { var L = X[v === '일가' ? '일가' : '사람'] || []; return { 표: L.slice(0, 80).map(who), 모두: L.length, 보인것: Math.min(80, L.length) }; }
  if (v === '흐름') return { 흐름: finFlows_(X, fix) };
  if (v === '줄') {
    var W = String(q.who || '').replace(/\s/g, ''), Y = String(q.why || '').replace(/\s/g, ''), T = String(q.text || '').replace(/\s/g, ''), big = num(q.big);
    var hit = function (a, b) { return String(a || '모름').replace(/\s/g, '').indexOf(b) >= 0; };
    var rs = (X.rows || []).filter(function (r) {
      return (!W || hit(r.누구, W) || (r.일가 && hit(r.일가, W))) && (!Y || hit(r.왜, Y)) && (!T || hit(r.글, T)) &&
        (!big || Math.max(r.in || 0, r.out || 0) >= big) && (!q.from || r.d >= q.from) && (!q.to || r.d <= q.to) && (q.inside || !r.안);
    });
    var n = Math.min(300, Math.max(1, num(q.limit) || 120)), a = 0, b = 0, s = num(q.skip);
    rs.forEach(function (r) { a += r.in || 0; b += r.out || 0; });
    return { 줄: rs.slice(s, s + n).map(line), 모두: rs.length, 들어옴: a, 나감: b, 보인것: Math.min(n, Math.max(0, rs.length - s)), 다음: s + n < rs.length ? s + n : 0 };
  }
  var lim = +((X.기준 || {}).큰돈) || 10000000;
  var B = (X.rows || []).filter(function (r) { return !r.안 && Math.max(r.in || 0, r.out || 0) >= lim; });
  return { 기준: X.기준, 가족과사람: (X.사람표 || []).slice(0, 80), 통장: (X.accts || []).map(function (a) { return { 통장: finFlowAcct_(a.acct), 은행: a.org, 본인것: a.own !== false, 줄: a.줄 }; }),
    일가: (X.일가 || []).slice(0, 25).map(who), 큰돈줄: B.slice(0, 150).map(line), 큰돈줄수: B.length, 흐름: finFlows_(X, fix),
    상속세: { 추정상속: X.s15, 사전증여: X.s13 } };
}

/** 서버 입구 — 넥스가 거래장을 읽는다(고치지 않음). */
function finNexLedger_(b) {
  var g = finLgFolder_(b), P = finLgRead_(g.folder, FIN_LG_NOW_) || finLgBuild_(g.c, g.folder);
  if (!P) return { ok: false, error: '아직 합친 거래가 없습니다' };
  P.words = finWordsLoad_().words;
  var fix = finFixLoad_(g.folder).fix, o = finNexView_(finFixRun_(P, fix), b.q || {}, fix);
  o.ok = true; return o;
}

/** 예전에 적으신 답 옮기기 [2026.12.29 — 계획서 4번 차례]
 *  예전 화면(시트의 ✎ 칸)에 적으신 답은 `_금융거래_검토.json`에 그대로 있고 새 거래장도 그것을 읽어 센다.
 *  여기서는 답을 하나씩 훑어 새 거래장에 이어졌는지 가른다 — 이어진 것 + 자리가 없는 것 = 모두(하나도 말없이 빠지지 않음).
 *  셈은 바꾸지 않는다(보기만). 화면·시험이 같은 코드를 쓴다. */
function finOldTxt_(v) { if (v == null || typeof v === 'object') return ''; return String(finCellUser_(String(v)) || '').trim(); }
function finOldAnswers_(X, U) {
  var out = [], by = {}, bun = {}, wd = {}, ppl = {};
  U = U || {};
  (X.rows || []).forEach(function (r) {
    by[r.k] = r;
    if (r.묶음) (bun[r.묶음] = bun[r.묶음] || []).push(r);
    if (r.글열쇠) (wd[r.글열쇠] = wd[r.글열쇠] || []).push(r);
  });
  (X.사람표 || []).forEach(function (p) { ppl[finRvNorm_(p.이름)] = p; });
  var put = function (무엇, 글, 답, 어디, 까닭, keys) {
    out.push({ 무엇: 무엇, 글: 글, 답: 답, 이어짐: !!어디, 어디: 어디 || '', 까닭: 까닭 || '', keys: keys || [] });
  };
  var say = function (r, k) { return r ? r.d + ' ' + (r.out > 0 ? '나감 ' + finFixWon_(r.out) : '들어옴 ' + finFixWon_(r.in)) + ' ' + (r.글 || '') : '(찾지 못한 거래) ' + k; };
  // ① 거래 줄에 적으신 것
  Object.keys(U.rows || {}).forEach(function (k) {
    var o = U.rows[k] || {}, r = by[k], ks = r ? [k] : [], gone = '지금 합친 거래에 이 줄이 없습니다(파일이 빠졌거나 줄이 바뀜)', t;
    if ((t = finOldTxt_(o.상대))) put('상대', say(r, k), t, r && r.누가 === '세무사님' ? '누구' : '', r ? '새 거래장의 「누구」에 들어가지 않았습니다' : gone, ks);
    var why = function (이름, v) { put(이름, say(r, k), v, r && r.왜누가 === '세무사님' ? '왜' : '', r ? '새 거래장의 「왜」에 들어가지 않았습니다' : gone, ks); };
    if ((t = finOldTxt_(o.성격))) {
      // 소명도 함께 적으신 줄은 「왜」에 소명이 들어간다 — 이어졌다고 하지 않고 사실대로
      if (!r || r.왜 === t) why('성격', t); else put('성격', say(r, k), t, '', '「왜」에는 「' + r.왜 + '」이(가) 들어 있습니다 — 셈에는 이 성격도 그대로 씁니다', ks);
    }
    // 시트의 「소명 ✎」 칸은 이름이 소명액으로 저장된다 — 글도, 금액도 들어 있다
    if ((t = finOldTxt_(o.소명액 != null && o.소명액 !== '' ? o.소명액 : o.소명))) why('소명', /^[\d,.]+$/.test(t) ? finFixWon_(Number(t.replace(/,/g, '')) || 0) : t);
    if ((t = finOldTxt_(o.묶음))) put('묶음', say(r, k), t, '', r ? '새 거래장에는 묶음 칸이 없습니다 — 여러 줄을 골라 한 번에 고치시면 됩니다' : gone, ks);
    if ((t = finOldTxt_(o.메모))) put('메모', say(r, k), t, '', '새 거래장에는 메모 칸이 없습니다', ks);
  });
  // ② 사람
  (U.rel || []).forEach(function (x) {
    var p = ppl[finRvNorm_(x.이름)], t = finOldTxt_(x.갈래);
    if (t) put('사람', x.이름, t, p && p.정함 ? '사람' : '', '새 사람표에 없습니다');
    if ((t = finOldTxt_(x.메모))) put('사람 메모', x.이름, t, '', '새 거래장에는 메모 칸이 없습니다');
  });
  // ③ 글자마다 정하신 성격 · 묶음마다 정하신 판단
  var many = function (무엇, 이름, 답, rows, 없음) {
    rows = rows || [];
    var hit = rows.filter(function (r) { return r.왜 === 답 || r.왜누가 === '세무사님'; });
    put(무엇, 이름 + (rows.length ? ' — ' + rows.length + '줄' : ''), 답, rows.length && hit.length === rows.length ? '왜' : '',
      !rows.length ? 없음 : (rows.length - hit.length) + '줄의 「왜」가 이 답과 다릅니다', rows.map(function (r) { return r.k; }));
  };
  Object.keys(U.natWords || {}).forEach(function (k) { var t = finOldTxt_(U.natWords[k]); if (t) many('글자 성격', k, t, wd[k], '지금 합친 거래에 이 글자가 없습니다'); });
  Object.keys(U.bundles || {}).forEach(function (k) {
    var b = U.bundles[k] || {}, t = finOldTxt_(b.판단);
    if (t) many('묶음 판단', k, t === '생활비·부양' ? '가족비' : t, bun[k], '지금 합친 거래에 이 묶음이 없습니다');
    if ((t = finOldTxt_(b.메모))) put('묶음 메모', k, t, '', '새 거래장에는 메모 칸이 없습니다', (bun[k] || []).map(function (r) { return r.k; }));
  });
  // ④ 사건 기준
  Object.keys(U.base || {}).forEach(function (k) { var t = finOldTxt_(U.base[k]); if (t) put('사건 기준', k, t, '기준', ''); });
  // ⑤ 새 거래장에 자리가 없는 것 — 짚을 곳 · 받을 자료
  [['flags', '짚을 곳', '상태'], ['wants', '받을 자료', '요청']].forEach(function (z) {
    Object.keys(U[z[0]] || {}).forEach(function (k) {
      var o = U[z[0]][k] || {}, t = finOldTxt_(o[z[2]]), id = k.replace(/^[^:]*:/, ''), ks = by[id] ? [id] : [], nm = by[id] ? say(by[id], id) : k;
      if (t) put(z[1], nm, t, '', '검토서에는 그대로 들어갑니다 — 새 거래장에는 이 칸이 없습니다', ks);
      if ((t = finOldTxt_(o.메모))) put(z[1] + ' 메모', nm, t, '', '검토서에는 그대로 들어갑니다 — 새 거래장에는 이 칸이 없습니다', ks);
    });
  });
  var nex = Object.keys(U.nexV || {}).filter(function (k) { return U.nexV[k] && U.nexV[k].v; }).length;
  return { 답: out, 모두: out.length, 이어짐: out.filter(function (x) { return x.이어짐; }).length, 넥스: nex };
}

window.NX_FIN_ENGINE = { finFixRun_: finFixRun_, finFixDiff_: finFixDiff_, finFixSay_: finFixSay_, finFixBad_: finFixBad_, finFixWon_: finFixWon_, finRvNorm_: finRvNorm_, FIN_RV_LANES_: FIN_RV_LANES_, FIN_RV_NATURES_: FIN_RV_NATURES_, finWordBad_: finWordBad_, finWordSay_: finWordSay_, finFixFlow_: finFixFlow_, finFixSheet_: finFixSheet_, finFixFromSheet_: finFixFromSheet_, finFlows_: finFlows_, finOldAnswers_: finOldAnswers_ };
})();
