// [2026-12-04] 기장 — 위하고 순서표·거래처 위하고 준비(위하고를 제대로 쓰기). 계획서 docs/_기록/위하고_심층분석_계획서_20261204.html 4절 가·나
//  세무사님 12-04 「그럼 위하고를 심층분석하여 위하고를 제대로 사용하는 것과 위하고를 앞뒤로 보완하는 것을 넥스시스템에 반영하자」
//  넥스는 위하고를 직접 조작하지 않는다(공개 API 없음 — 계획서 2절). 대신 진행판 줄마다 「이 신고를 위하고에서 하는 순서」를 보여 주고,
//  단계마다 ① 위하고 메뉴 ② 놓치면 생기는 일 ③ 넥스가 앞뒤로 거드는 것을 적고, 끝낸 단계를 줄에 남긴다(진행판 「위하고 순서(끝낸 단계)」 칸).
//  메뉴 이름 출처: 위하고 도움말(wehagohelp·wehagothelp zendesk)을 검색으로 확인한 것 — 원문 대조는 못 함(이 세션에서 도움말 사이트가 막힘).
//   확인 못 한 메뉴는 [확인 필요]로 둔다 — 세무사님 화면과 다르면 BKWH_FLOWS_의 그 줄만 고치면 된다. 0원(GAS만).

// 단계: id(줄에 남는 열쇠 — 바꾸지 말 것), step(할 일), menu(위하고 메뉴), check(놓치면), nex(넥스가 거드는 것), basis(근거 조문), when(거래처·줄로 거름)
var BKWH_COLLECT_ = { id: 'col', step: '자료 수집이 살아 있나 보기', menu: '수집정보등록(전자세금계산서·계산서 = 인증서, 현금영수증·사업용카드 = 홈택스 아이디) · 자동전표처리 화면의 「최종수집일자」',
  check: '인증서가 만료되거나 홈택스 비밀번호가 바뀌면 수집이 조용히 멈춥니다 — 최종수집일자가 오래됐으면 다시 등록' };
var BKWH_PUSH_ = { id: 'push', step: '자동전표 검토 후 「전송」 — 미처리 0건', menu: '[회계관리] 자동전표처리 › 통장·신용카드·전자세금계산서·현금영수증 — 추천 분개를 고쳐 [일반전표입력]으로 전송 · 기장진도현황의 미처리 건수 [메뉴 위치 확인 필요]',
  check: '전송하지 않은 건은 추천 상태로 남아 장부에 안 들어갑니다(신고 매출·매입 누락). 후보가 둘 이상인 주황색 건은 사람이 골라야 함' };
var BKWH_BANK_ = { id: 'bank', step: '통장 거래내역 올리기(수집 안 되는 기간·계좌)', menu: '자동전표처리 › 통장 › 기능모음 › 엑셀서식 불러오기 — 머리글 줄을 골라 칸 짝짓기 → 금융기관·거래처코드 맞추기 → [1.가능]만 올리기',
  check: '통장 수집을 시작하기 전 기간은 수집되지 않습니다 — 엑셀로 채우고, 기말 통장 잔액과 장부 보통예금 잔액을 맞대기', nex: '진행판 「위하고 엑셀」 — 기간 폴더의 통장 엑셀·PDF·사진을 위하고 칸(거래일자·적요·내용·입금액·출금액·잔액)으로 만들고 잔액 검산' };
var BKWH_CARD_ = { id: 'card', step: '홈택스에 등록 안 된 카드·개인카드 경비 올리기', menu: '자동전표처리 › 신용카드 › 구분(매입) › 양식 내려받기 › 서식불러오기',
  check: '홈택스에 사업용카드로 등록한 카드만 수집됩니다', nex: '진행판 「위하고 엑셀」 — 카드사 사용내역 엑셀을 위하고 신용카드 매입 서식으로(공제여부는 비워 둠)' };
var BKWH_PAPER_ = { id: 'paper', step: '종이 세금계산서·계산서와 받은 영수증 넣기', menu: '매입매출전표입력 · 일반전표입력',
  check: '종이로 주고받은 세금계산서·계산서는 수집되지 않습니다', nex: '이음챗으로 받은 사진·파일은 진행판 기간 폴더로 저절로 들어감' };
var BKWH_HOMETAX_FILE_ = function (what) { return { id: 'efile', step: '전자신고 파일 만들어 홈택스에 내기', menu: what + ' → 홈택스 「파일변환신고(회계프로그램)」',
  check: '파일 비밀번호(8~15자리)를 잃으면 홈택스 변환이 안 됩니다. 홈택스 검증은 형식·산식만 봅니다 — 금액은 넥스 계산과 맞대기로' }; };
var BKWH_RECEIPT_ = { id: 'rcpt', step: '접수증·납부서 받아 기간 폴더에 넣기', menu: '수임처관리 › 신고업무 › 신고현황표 › 「납부서/영수증 수집하기」(PDF로 내려받기)',
  check: '위하고 WE톡으로 이미 보냈으면 넥스 「납부서」로 또 보내지 않기(두 번 받으심)', nex: '기간 폴더에 넣으면 10분 안에 넥스가 읽어 단계 「신고」·세액을 적고 넥스 계산·작년 세액과 맞댐 → 「납부서」로 이음챗 보내기' };

function bkwh_corp_(o) { return (o.entity || '개인사업자') !== '개인사업자'; }
function bkwh_staff_(o) { return (parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0) > 0 || /매월|반기/.test(o.whtCycle || ''); }

var BKWH_FLOWS_ = {
  // 부가가치세 일반과세자 확정·예정신고
  vat: [BKWH_COLLECT_, BKWH_BANK_, BKWH_CARD_, BKWH_PAPER_, BKWH_PUSH_,
    { id: 'ded', step: '카드·현금영수증 매입의 공제·불공제 가르기', menu: '매입매출전표입력 — 카드·현금영수증 매입 건의 공제여부 [칸 이름 확인 필요]',
      check: '홈택스 카드 내역을 모두 공제로 두면 안 됩니다 — 기업업무추진비(접대비)·비영업용 소형승용차 구입·유지·사업과 관계없는 지출·면세사업 관련은 불공제, 간이과세자(영수증만 발급)·면세 가맹점에서 쓴 것도 공제 안 됨', basis: '부가가치세법 §39①·§46③' },
    { id: 'att', step: '부속서류 채우기', menu: '[부가가치세] 부속서류 — 신용카드매출전표등수령명세서·매입세액불공제내역·의제매입세액공제신고서·건물등감가상각자산취득명세서 등 [메뉴 이름 확인 필요]',
      check: '의제매입세액(면세 농산물 등을 사는 음식점·제조업)·고정자산 매입(조기환급 대상)·재활용폐자원을 빠뜨리기 쉬움', basis: '부가가치세법 §42(의제매입세액)·§59②(조기환급)' },
    { id: 'close', step: '신고서 마감·검토', menu: '부가가치세신고서 마감',
      check: '직전 기간·작년 같은 기간과 매출·매입이 크게 다르면 까닭 확인', nex: '「계산」 — 넥스 엔진(별지 제21호)으로 같은 숫자를 넣어 세액을 맞대고 저장(위하고 서류 세액과 저절로 비교)' },
    BKWH_HOMETAX_FILE_('[부가가치세] 주요신고서류 › 부가가치세전자신고 — 마감된 신고서 선택 → 제출자 정보 → 비밀번호 → 파일 제작'), BKWH_RECEIPT_],
  // 부가가치세 간이과세자 확정신고
  vatS: [BKWH_COLLECT_, BKWH_BANK_, BKWH_CARD_, BKWH_PAPER_, BKWH_PUSH_,
    { id: 'simp', step: '간이과세 세액 계산 확인', menu: '부가가치세신고서(간이과세자) [메뉴 이름 확인 필요]',
      check: '간이는 매입세액을 빼는 게 아니라 세금계산서 등을 받은 공급대가 × 0.5%를 세액공제. 공급대가 4,800만원 미만이면 납부의무 면제(신고는 함). 세금계산서를 발급한 간이과세자는 면제 대상 아님', basis: '부가가치세법 §63③·§69①' },
    { id: 'close', step: '신고서 마감·검토', menu: '부가가치세신고서 마감', nex: '「계산」 — 넥스 엔진(별지 제44호)으로 맞대기' },
    BKWH_HOMETAX_FILE_('[부가가치세] 주요신고서류 › 부가가치세전자신고'), BKWH_RECEIPT_],
  // 원천세
  wht: [
    { id: 'cyc', step: '매월·반기 설정이 맞나 보기', menu: '인사환경설정 › 원천징수이행상황신고서 설정 › 「반기별 납부 사용여부」', check: '설정이 대장 「원천세 신고 주기」와 다르면 신고서 주기가 틀어집니다', when: function (o, x) { return /반기/.test(x.tax) || /반기/.test(o.whtCycle || ''); } },
    { id: 'emp', step: '입사·퇴사·급여 바뀐 사람 반영', menu: '사원등록 — 여럿이면 엑셀 「SA10_신규사원등록양식.xlsx」(필수: 사원코드·이름·내/외국인·주민번호·직급·직책·입사일, 주민번호는 숫자만)',
      check: '입사·퇴사를 빠뜨리면 4대보험 취득·상실 신고도 같이 빠집니다. 개인사업자 대표는 근로자가 아니라 사원으로 두지 않음 — 이미 넣었다면 [사업장가입자자격취득신고서]에서 먼저 지운 뒤 사원등록에서 지움(위하고 T 고객센터 답변 2025-11-25)', nex: '진행판 「일 더하기 › 입사·퇴사」 — 4대보험 신고 기한·중도퇴사 연말정산·퇴직금 줄' },
    { id: 'pay', step: '급여자료입력(실제 지급한 날로)', menu: '급여자료입력 — 귀속연월·지급연월일',
      check: '귀속월과 지급월이 다르면 신고서를 따로 씁니다(1월분 급여를 2월에 주면 귀속 1월·지급 2월)', basis: '소득세법 §128①' },
    { id: 'oth', step: '사업·기타·퇴직소득 넣기', menu: '사업소득자료입력 · 기타소득·퇴직소득 자료입력 [메뉴 이름 확인 필요]', check: '프리랜서(3.3%)를 빠뜨리면 원천세·간이지급명세서가 함께 빠집니다' },
    { id: 'close', step: '원천징수이행상황신고서 마감', menu: '원천징수이행상황신고서 — 마감',
      check: '2월(반기면 7월) 신고서엔 연말정산 결과(A04)가 들어가야 합니다', nex: '「계산」 — 넥스 원천세 엔진(별지 제21호·근로소득 간이세액표)으로 맞대기·사람별 저장(지급명세서 「모음」에 씀)' },
    BKWH_HOMETAX_FILE_('원천징수이행상황신고서 마감 → 전자신고 파일생성'),
    { id: 'local', step: '지방소득세(특별징수) 같이 내기', menu: '위택스 신고 [위하고 원천세·지방세 함께 만들기 메뉴 확인 필요]', check: '원천세와 같은 날까지(지방소득세 특별징수분)', basis: '지방세법 §103의13' },
    BKWH_RECEIPT_],
  // 종합소득세(기장 거래처)
  inc: [BKWH_COLLECT_, BKWH_PUSH_,
    { id: 'yend', step: '결산자료입력 — 감가상각·기말재고', menu: '결산자료입력(감가상각비·기말재고 반영) · 고정자산 등록',
      check: '감가상각은 장부에 비용으로 넣어야 필요경비가 됩니다(결산조정). 기말재고를 빠뜨리면 원가가 부풀어 소득이 줄어든 신고', basis: '소득세법 §33①6호·시행령 §62', nex: '위하고 「합계잔액시산표」를 PDF·엑셀로 기간 폴더에 넣고 「결산 점검」 — 마이너스 현금·감가상각 누락·재고·작년 대비' },
    { id: 'fs', step: '재무제표 확정', menu: '결산/재무제표 [메뉴 이름 확인 필요]', check: '통장 잔액·외상 잔액이 실제와 맞는지 — 확정 뒤 고치면 조정·신고서를 다시 만들어야 함' },
    { id: 'load', step: '홈택스 소득자료 불러오기', menu: '수임처관리 › 종합소득세 신고관리 › 자료검토 › [홈택스 소득자료불러오기]',
      check: '사업소득 밖의 근로·연금·이자·배당·기타소득과 중간예납·원천징수된 세액(기납부세액)을 빠뜨리지 않게' },
    { id: 'ask', step: '추가자료 받기(인적공제·특별공제·기부금 등)', menu: '종합소득세 신고관리 › 추가자료 요청·추가자료마감', nex: '「요청 글」 — 거래처 칸에 맞춘 자료 요청 글을 이음챗으로' },
    { id: 'adj', step: '세무조정(개인조정)', menu: '[개인조정] 조정 서식 — 기업업무추진비·업무용승용차·감가상각 시부인 등 [서식별 메뉴 이름 확인 필요]',
      check: '기업업무추진비 한도 초과·건당 3만원 초과 적격증빙 없는 것, 업무용승용차(복식부기의무자) 운행기록', basis: '소득세법 §35·§33의2', nex: '「계산」 › 세무조정 한도 — 기업업무추진비(23호(갑)) 칸 그대로' },
    { id: 'sincere', step: '성실신고확인', menu: '[개인조정] 성실신고확인 [메뉴 이름 확인 필요]', check: '기한 6월 30일 — 성실신고확인서 제출, 확인비용 세액공제', basis: '소득세법 §70의2·조특법 §126의6', when: function (o) { return /성실/.test(o.incomeFiling || ''); } },
    { id: 'close', step: '소득금액 보내고 신고서 마감', menu: '종합소득세 신고관리 › 「신고자료 입력완료」 켜기 → 소득금액전송 → 신고서 마감',
      nex: '「계산」 — 넥스 종합소득세 엔진(별지 제40호서식(1))으로 맞대기·저장' },
    { id: 'efile', step: '홈택스 전자신고', menu: '종합소득세 신고관리 › 신고완료 단계 › [홈택스(H) 전자신고](여럿 한꺼번에)' },
    { id: 'rcpt', step: '접수증·납부서 받아 기간 폴더에 넣기', menu: '종합소득세 신고관리 › [홈택스(H) 접수증/납부서 수집] (나하고로 보내기도 됨)',
      check: '나하고로 보냈으면 넥스 「납부서」로 또 보내지 않기', nex: BKWH_RECEIPT_.nex },
    { id: 'local', step: '개인지방소득세 신고', menu: '위택스 [위하고 메뉴 확인 필요]', check: '종합소득세와 같은 기한', basis: '지방세법 §95①' }],
  // 법인세
  corp: [BKWH_COLLECT_, BKWH_PUSH_,
    { id: 'yend', step: '결산자료입력 — 감가상각·재고·퇴직급여충당·대손', menu: '결산자료입력 · 고정자산 등록',
      check: '감가상각·대손충당금·퇴직급여충당금은 결산에 넣어야 손금(결산조정). 감면받는 법인이 상각을 안 하면 의제상각', basis: '법인세법 §23①·시행령 §30', nex: '위하고 「합계잔액시산표」를 기간 폴더에 넣고 「결산 점검」 — 가지급금·마이너스 현금·감가상각·부가세 정리분개·재고' },
    { id: 'fs', step: '재무제표 확정', menu: '결산/재무제표 [메뉴 이름 확인 필요]', check: '확정 뒤 고치면 조정·표준재무제표를 다시 만들어야 함' },
    { id: 'upd', step: '법인조정 개정 업데이트가 들어왔나 보기', menu: '위하고 도움말 「업데이트」 공지(법인조정 개정서식 판 번호)', check: '개정 업데이트가 들어오기 전 만든 파일로 전자신고하지 말라는 위하고 안내가 있음' },
    { id: 'adj', step: '세무조정 — 한도·가지급금·감가상각 시부인', menu: '법인조정 서식(AI 세무조정 초안을 쓰면 서식마다 확인) — 기업업무추진비·기부금·업무용승용차·감가상각비조정·가지급금 인정이자·대손 [서식별 메뉴 이름 확인 필요]',
      check: '가지급금이 있으면 인정이자 익금산입·지급이자 손금불산입, 업무용승용차는 운행기록부·업무전용 자동차보험', basis: '법인세법 §24·§25·§27의2·§28·§52', nex: '「계산」 › 세무조정 한도(23호(갑)·21호·29호) — 결과의 「법인세에」 값을 법인세 계산에' },
    { id: 'chk', step: '전기 서식과 견주기·마감 오류 확인', menu: '법인조정 마감(오류 항목 표시) · 전기서식 비교 검증' },
    { id: 'stock', step: '주식등변동상황명세서', menu: '법인조정 › 주식등변동상황명세서 [메뉴 이름 확인 필요]', check: '주주·지분이 바뀐 해에 빠뜨리면 가산세', basis: '법인세법 §119', nex: '대장 「주주·임원」·「변동 이력」 탭과 맞대기' },
    { id: 'sincere', step: '성실신고확인', menu: '법인조정 › 성실신고확인 [메뉴 이름 확인 필요]', check: '기한이 한 달 늦음(4개월)', basis: '법인세법 §60①·§60의2', when: function (o) { return /성실/.test(o.incomeFiling || ''); } },
    { id: 'close', step: '법인세 신고서 마감·검산', menu: '법인세 과세표준 및 세액조정계산서 마감', nex: '「계산」 — 넥스 법인세 엔진(별지 제3호 칸 101~155)으로 맞대기·저장' },
    BKWH_HOMETAX_FILE_('법인세 전자신고 파일 제작'),
    { id: 'local', step: '법인지방소득세 신고', menu: '법인지방소득세(위하고 반영 메뉴 [확인 필요]) → 위택스', check: '법인세 기한보다 한 달 뒤 — 진행판에 따로 줄이 있음', basis: '지방세법 §103의23①' },
    BKWH_RECEIPT_],
  // 사업장현황신고(면세 개인)
  biz: [BKWH_COLLECT_, BKWH_BANK_, BKWH_PUSH_,
    { id: 'rev', step: '수입금액 맞추기 — 카드·현금영수증·현금·계산서', menu: '사업장현황신고서 [메뉴 이름 확인 필요]', check: '현금 매출(현금영수증 안 한 것)을 빠뜨리기 쉬움 — 의료·학원 등은 업종별 수입금액 검토부표', basis: '소득세법 §78' },
    BKWH_HOMETAX_FILE_('사업장현황신고 전자신고 파일 [메뉴 확인 필요]'), BKWH_RECEIPT_],
  // 지급명세서(근로·퇴직·사업) — 연말정산
  ye: [
    { id: 'simp', step: '간소화자료 받기', menu: '수임처 연말정산 — 홈택스 간소화자료 일괄제공(근로자 동의) 또는 근로자가 PDF를 직접 올림 → 나하고로 근로자 확인' },
    { id: 'calc', step: '연말정산근로소득원천징수영수증 작성', menu: '연말정산근로소득원천징수영수증 — AI오류검증 → [2.연말정산 정산 명세] 탭 [마감]',
      nex: '「계산」 — 넥스 연말정산 엔진으로 사람별 맞대기·저장', check: '중도 퇴사자 정산분·종(전) 근무지 합산' },
    { id: 'a04', step: '2월(반기면 7월) 원천세에 연말정산 결과(A04) 넣기', menu: '원천징수이행상황신고서', check: '연말정산 환급·추가납부를 원천세 신고서에 안 넣으면 지급명세서와 안 맞음', basis: '소득세법 §137' },
    { id: 'col', step: '원천세 저장본과 사람별로 맞대기', menu: '', nex: '「모음」 — 그 해 원천세 계산 저장본(사람 × 지급월)과 연말정산 저장본의 총급여·기납부세액 맞대기' },
    { id: 'efile', step: '지급명세서 전자신고(근로·퇴직·사업)', menu: '지급명세서 전자신고 파일 [메뉴 이름 확인 필요] → 홈택스', basis: '소득세법 §164①' },
    BKWH_RECEIPT_],
  // 간이지급명세서
  sim: [
    { id: 'src', step: '그 기간 원천세 자료가 다 들어갔나', menu: '급여자료입력 · 사업소득자료입력', check: '원천세를 안 낸 달(지급 0)도 사람·지급액 확인' },
    { id: 'col', step: '사람 × 지급월 모음과 맞대기', menu: '', nex: '「모음」 — 원천세 계산 저장본을 사람 × 지급월로' },
    { id: 'make', step: '간이지급명세서 작성·전자신고', menu: '간이지급명세서 [메뉴 이름 확인 필요 — AI 에디션은 원천세 신고 뒤 작성·신고를 제안]', check: '주민(사업자)등록번호·업종구분 코드는 위하고·홈택스에서', basis: '소득세법 §164의3①' }]
};

// 위하고 T 고객센터 답변에서 알게 된 것(드라이브 「위하고 문의내역」) — 갈래별 순서표 아래 알림
var BKWH_TIPS_ = {
  inc: ['수정신고·기한후신고: 위하고는 정기신고서가 있어야 수정신고서를 쓸 수 있습니다 — 다른 대리인·본인이 낸 신고면 정기신고서를 그대로 적어 「저장」한 뒤 수정신고(위하고 T 고객센터 2025-09-01)'],
  wht: ['개인사업자 대표를 사원등록에서 지우려면 [사업장가입자자격취득신고서]에서 먼저 지워야 합니다(위하고 T 고객센터 2025-11-25)']
};

// 줄의 신고 → 순서표 갈래
function bkwh_kind_(tax) {
  var t = String(tax || '');
  if (/고지서|예정부과|중간예납|청산소득|민원증명|세무서 자료요구|— /.test(t)) return '';
  if (/^부가가치세 (확정|예정)신고/.test(t)) return /간이/.test(t) ? 'vatS' : 'vat';
  if (/^원천세 신고/.test(t)) return 'wht';
  if (/^종합소득세 확정신고/.test(t)) return 'inc';
  if (/^법인세 신고/.test(t)) return 'corp';
  if (/^사업장현황신고/.test(t)) return 'biz';
  if (/^지급명세서 제출/.test(t)) return 'ye';
  if (/^간이지급명세서/.test(t)) return 'sim';
  return '';
}
function bkwh_steps_(x, o) {
  var k = bkwh_kind_(x.tax); if (!k) return [];
  return BKWH_FLOWS_[k].filter(function (s) { return !s.when || s.when(o || {}, x); });
}
// 진행판 목록에 붙일 단계 수(거래처 칸 없이 셈 — when이 있는 단계는 빼지 않고 셈하지 않음)
function bkwh_count_(x, o) { return bkwh_steps_(x, o).length; }
function bkwh_parse_(s) { var m = {}; String(s || '').split(',').forEach(function (p) { var q = /^([a-z0-9]+):(.*)$/.exec(p.trim()); if (q) m[q[1]] = q[2]; }); return m; }
function bkwh_join_(m) { return Object.keys(m).map(function (k) { return k + ':' + m[k]; }).join(','); }

// 거래처가 위하고 쓸 준비가 됐나 — 대장 칸으로(0원)
function bkwh_readyList_(o) {
  o = o || {}; var out = [], kind = o.kind || '기장';
  if (kind === '조정만' || kind === '신고만') { if (!o.hometaxConsent) out.push('홈택스 수임동의일이 비어 있음(수임동의가 돼야 위하고가 홈택스 자료를 가져옴)'); return out; }
  if (!o.wehagoCode) out.push('위하고 회사코드가 비어 있음(위하고 수임처관리에서 만든 뒤 적기)');
  if (!o.hometaxConsent) out.push('홈택스 수임동의일이 비어 있음(수임동의가 돼야 위하고가 홈택스 자료를 가져옴)');
  if ((o.entity || '개인사업자') !== '고유번호 단체' && !o.bizCard) out.push('사업용 카드가 비어 있음(개인은 홈택스에 사업용카드로 등록해야 수집됨)');
  if (!o.bizAccount) out.push('사업용 통장이 비어 있음(위하고 통장 수집 등록할 계좌)');
  if (bkwh_corp_(o) && !o.fiscalEnd) out.push('결산월이 비어 있음');
  var staff = parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0;
  if (staff > 0 && !/매월|반기/.test(o.whtCycle || '')) out.push('직원 수 ' + staff + '명인데 원천세 신고 주기가 비었거나 「해당 없음」');
  return out;
}

// ---- 입구 ----
function bkwh_flowOf_(book, x) {
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var done = bkwh_parse_(x.steps), steps = bkwh_steps_(x, o);
  return { ok: true, key: x.key, title: x.name + ' ' + x.period + ' ' + x.tax,
    intro: '이 신고를 위하고에서 처리하는 순서입니다. 끝낸 단계에 표시하면 진행판에 남습니다. 메뉴 이름에 [확인 필요]가 붙은 곳은 위하고 화면과 다르면 알려 주세요.',
    ready: bkwh_readyList_(o), steps: steps.map(function (s) { return { id: s.id, step: s.step, menu: s.menu || '', check: s.check ? s.check + (s.basis ? ' (' + s.basis + ')' : '') : (s.basis ? '근거 ' + s.basis : ''), nex: s.nex || '', done: done[s.id] || '' }; }),
    notes: (BKWH_TIPS_[bkwh_kind_(x.tax)] || []).concat(['위하고는 바깥 프로그램이 조작할 수 있는 공개 통로(API)가 없어, 넥스는 위하고 앞(자료 받기·올릴 엑셀)과 뒤(서류 읽기·세액 맞대기·결산 점검·납부서 보내기)를 맡습니다.']) };
}
function bkwh_flow_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!bkwh_kind_(x.tax)) return { ok: false, error: '이 줄(' + x.tax + ')은 위하고 순서표가 없습니다' };
  return bkwh_flowOf_(book, x);
}
// 단계 하나 표시·지우기 — 처음 표시하면 단계가 「위하고 입력」 앞이면 「위하고 입력」으로
function bkwh_step_(body) {
  var key = bk_str_(body && body.key, 200), id = bk_str_(body && body.id, 20), on = body && (body.on === true || body.on === 'true');
  if (!/^[a-z0-9]+$/.test(id)) return { ok: false, error: '단계 열쇠가 이상합니다' };
  return withLock_(15000, function () {
    var book = bk_book_(), sh = bkcal_tab_(book), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
    if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
    if (!bkwh_steps_(x, o).some(function (s) { return s.id === id; })) return { ok: false, error: '이 줄 순서표에 없는 단계입니다' };
    var m = bkwh_parse_(x.steps); if (on) m[id] = bk_today_().slice(5); else delete m[id];
    x.steps = bkwh_join_(m);
    var si = BKCAL_STAGES_.indexOf(x.stage), wi = BKCAL_STAGES_.indexOf('위하고 입력');
    if (on && si < wi && BKCAL_DONE_.indexOf(x.stage) === -1) x.stage = '위하고 입력';
    x.updated = bk_today_(); x.by = String(body.by || '세무사님');
    var at = x._row; delete x._row; bkcal_put_(sh, at, x);
    return { ok: true, steps: x.steps, stage: x.stage, flow: bkwh_flowOf_(book, x) };
  });
}
function bkwh_ready_(body) {
  var id = bk_str_(body && body.id, 20), book = bk_book_(), o = bk_rows_(book).filter(function (r) { return r.id === id; })[0];
  if (!o) return { ok: false, error: id + ' 거래처가 대장에 없습니다' };
  return { ok: true, ready: bkwh_readyList_(o) };
}
