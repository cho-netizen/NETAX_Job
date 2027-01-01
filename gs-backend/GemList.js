// ═══════════════════════════════════════════════════════════════
// 제미나이 자문 — 설정 › 조직·지침의 체크리스트 [2027-01-01]
//  세무사님 「조직에 부여한 ai는 담당자이지만 이 제미나이는 자문역 아닌가」 → 「세 갈래로 나누자」 → 「맡겨도 되는 것만 체크리스트로 제공하라」
//  담당은 늘 업무분장표의 AI다. 제미나이는 켜 두신 일에서만, 정하신 방법으로 자문한다.
//   갈래 1 맡겨도 되는 것 = 체크리스트 · 2 안 맡겨도 되는 것 = 담당이 혼자 · 3 맡기면 안 되는 것 = 잠금(켤 길이 없음)
//  목록에 없는 일은 담당이 혼자 한다. 고객을 알아볼 말이 있는지 보는 검사(FreeGate.js)는 그대로 거친다.
// 한 줄 = 할 일|맡기는 방법|나가는 자료|권장|지금|갈래|까닭(밤일은 밤일 이름)
//  방법: op 의견 묻기 · rb 반박시키기(담당이 일하다 gemini_ask로 묻고 걸러서 씀) · rs 조사시키기 · df 초안(자동 흐름) · dp 초안(무료 API) · hd 전용창 · nt 노트북(대표가 직접 물으심)
//  자료: 0 없음 · 1 이름 뺀 쟁점 · 2 이름만 거른 글 전문 · 3 고객 자료 원본(2·3은 허락하신 적이 없어 갈래 3)
//  지금: run 밤마다 돎 · go 됨 · me 직접 물으심만 됨 · no 프로그램이 아직 없음(체크리스트에 안 올림)
//  번호는 자리+차례(pr3)다. 고르신 것이 번호로 저장되므로 줄을 지우거나 사이에 끼우지 말고 맨 뒤에만 더한다.
// ═══════════════════════════════════════════════════════════════
// [2027-01-02] 맡는 자리가 바뀐 일 — 번호는 그대로 두어 고르신 것이 살아 있다(새 기술 찾기: 혁신실 → 성능개발팀)
var GM_SEAT_ = { innov1: 'perf', innov3: 'perf' };
var GM_BASE_ = {
  secretary: [
    '이달의 신고와 납부 일정을 안내 글로 정리|df|0|1|go|1',
    '아침 일정과 메일 정리|hd|3|0|go|3|자료',
    '받은 메일 요약|hd|3|0|go|3|자료',
    '주간 업무보고를 읽기 쉽게 줄이기|hd|2|0|go|3|자료',
    '오늘 일정과 할 일 보여 주기|op|0|0|go|2',
    '기한과 이상 알림 모으기|op|0|0|go|2',
    '메모 저장하고 찾기|op|0|0|go|2'
  ],
  budget: [
    'AI와 구글 요금제, 무료 한도가 바뀐 소식 모으기|rs|0|1|go|1',
    '비용 줄이는 방법 의견 내기|op|0|0|go|1',
    'AI와 서버 비용 집계|op|0|0|go|2',
    '월말까지 쓸 돈 전망|op|0|0|go|2',
    '요금제 바꾸기와 결제|op|0|0|go|3|돈'
  ],
  innov: [
    '새 기술과 바깥 서비스 변화 조사|rs|0|1|go|1',
    '다른 세무사무소의 공개된 글과 서비스 살피기|rs|0|0|go|1',
    '새 기능 소식을 우리 기능과 맞대기|op|0|0|go|1',
    '개선 장부에서 원인이 같은 줄 묶기|op|1|0|go|1',
    '고친 뒤 같은 고장이 또 났는지 보기|op|1|0|go|1',
    '가상사건에 넥스가 쓴 답 채점하기|op|0|0|no|1',
    'AI가 되풀이한 판단에서 GAS 규칙 초안 뽑기|op|1|0|go|1',
    '야간점검 결과 모으기|op|0|0|go|2',
    '넥스 밖에서 한 일 세기|op|0|0|go|2'
  ],
  hr: [
    '새 AI 모델의 발표와 성능 자료 모으기|rs|0|1|go|1',
    '팀 매뉴얼에서 겹치거나 빠진 일 찾기|op|0|1|go|1',
    '넥스 지시문을 줄인 판 만들기|op|0|0|no|1',
    '팀별 성적표 셈|op|0|0|go|2',
    '자리에 붙일 AI와 팀 바꾸기|op|0|0|go|3|정함'
  ],
  chief: [
    '말씀을 맞는 팀에 전하기|op|0|0|go|2',
    '결과와 여쭐 것 돌려드리기|op|0|0|go|2',
    '맡긴 일의 진행 답하기|op|0|0|go|2'
  ],
  coord: [
    '큰일을 나누는 안에 다른 의견 듣기|op|1|0|go|1',
    '팀을 못 가른 지시의 팀 정하기|op|0|0|go|2',
    '엇갈린 결과에서 마지막 하나 고르기|op|0|0|go|3|정함'
  ],
  judge: [
    '판단한 쟁점에 반대 의견 하나 붙이기|rb|1|0|go|1',
    '쟁점의 마지막 결론 내기|op|0|0|go|3|정함'
  ],
  client: [
    '업무별 안내 글 틀 만들기|df|0|1|go|1',
    '자주 묻는 물음과 답 틀 만들기|df|0|1|go|1',
    '상담 전에 여쭐 질문 목록 만들기|df|0|1|go|1',
    '명절과 휴무 안내 글|df|0|1|go|1',
    '안내문을 외국어로 옮기기|df|0|0|go|1',
    '이음챗과 문자의 답 초안|hd|2|0|go|3|자료',
    '상담 녹음 받아쓰고 요약하기|nt|3|0|go|3|자료',
    '화상상담 회의 메모|hd|3|0|go|3|자료',
    '예약 옮겨 적기|op|0|0|go|2',
    '고객카드 적기|op|0|0|go|2',
    '이음챗과 문자 발송|op|0|0|go|3|나감',
    '고객 본인 확인|op|0|0|go|3|자료'
  ],
  cases: [
    '지난 사건에서 비슷한 쟁점 찾기|nt|2|0|go|3|자료',
    '사건 등록과 상태 바꾸기|op|0|0|go|2',
    '신고기한과 불복기한 셈|op|0|0|go|2',
    '사건 취소와 삭제|op|0|0|go|3|지움'
  ],
  contract: [
    '수임계약서와 위임장 틀에서 빠진 조항 보기|hd|0|1|me|1',
    '제안서 틀의 글 다듬기|hd|0|0|me|1',
    '입금 확인과 미수 정리|op|0|0|go|2',
    '계약서와 위임장 서식 채우기|op|0|0|go|2',
    '보수 금액 정하기|op|0|0|go|3|돈',
    '환불과 영수증 취소|op|0|0|go|3|돈'
  ],
  hold: [
    '부동산 정책과 규제지역 소식 모으기|rs|0|1|go|1',
    '취득세와 종부세 쟁점에 반대 의견|rb|1|0|go|1',
    '공시가격과 조정대상지역 조회|op|0|0|go|2',
    '취득세와 종부세 금액 계산|op|0|0|go|3|숫자',
    '합산배제와 특례 최종 판정|op|0|0|go|3|정함'
  ],
  transfer: [
    '양도 쟁점에 반대 의견|rb|1|0|go|1',
    '비과세와 감면에서 빠뜨린 요건 묻기|op|1|0|go|1',
    '주택 수와 보유기간 셈|op|0|0|go|2',
    '양도세 금액 계산|op|0|0|go|3|숫자',
    '비과세와 감면 최종 판정|op|0|0|go|3|정함'
  ],
  inherit: [
    '상속과 증여 쟁점에 반대 의견|rb|1|0|go|1',
    '최근 상속과 증여 판례 흐름 조사|rs|0|0|go|1',
    '신고기한과 공제 한도 조회|op|0|0|go|2',
    '상속세와 증여세 금액 계산|op|0|0|go|3|숫자',
    '상속과 증여 최종 판정|op|0|0|go|3|정함'
  ],
  stock: [
    '업종 전망과 비교할 회사의 공개 자료 조사|rs|0|0|go|1',
    '평가 방법 쟁점에 반대 의견|rb|1|0|go|1',
    '평가에 쓰는 이자율과 기준 조회|op|0|0|go|2',
    '1주당 평가액 계산|op|0|0|go|3|숫자'
  ],
  advice: [
    '해석이 갈리는 쟁점에 다른 의견 듣기|op|1|1|go|1',
    '우리가 놓친 대안 찾기|op|1|1|go|1',
    '공개된 절세 방법 모으기|rs|0|1|go|1',
    '해외 세금 제도 기초 조사|rs|0|1|go|1',
    '가족법인과 승계 자료실에서 찾기|nt|0|0|me|1',
    '자문보고서 전체의 약한 곳 찾기|hd|2|0|go|3|자료',
    '모아 둔 절세 방법 찾기|op|0|0|go|2',
    '절세안마다 세금 계산|op|0|0|go|3|숫자',
    '권할 안 최종 결정|op|0|0|go|3|정함'
  ],
  appeal: [
    '세무서가 할 반박 미리 뽑기|rb|1|1|go|1',
    '조사관이 물을 질문 뽑기|op|1|1|go|1',
    '이긴 판례와 결정 공개 자료 조사|rs|0|1|go|1',
    '큰 쟁점을 카본으로 깊이 따지기|hd|1|1|me|1',
    '답변서와 청구서 초안 전체 반박|hd|2|0|go|3|자료',
    '두꺼운 불복 기록과 판결문 읽기|nt|3|0|go|3|자료',
    '소명 자료에서 빠진 증빙 찾기|nt|3|0|go|3|자료',
    '불복기한과 회신 기한 셈|op|0|0|go|2',
    '답변서와 청구서 제출|op|0|0|go|3|나감',
    '주장할 쟁점 최종 결정|op|0|0|go|3|정함'
  ],
  review: [
    '검토서 결론의 약한 곳 찾기|rb|1|1|go|1',
    '빠진 단서와 예외 찾기|op|1|1|go|1',
    '큰 사건 결론을 카본으로 따지기|hd|1|1|me|1',
    '검토서 전체에서 앞뒤 안 맞는 곳 찾기|rb|2|1|go|1|검토서', // [2027-01-01] 이름을 가려 보내기로 정하심 — 검토서를 끝내기 직전에 프로그램이 묻는다(GemDesk.js gd_review_)
    '검토서 근거 원문 열어 보기|op|0|0|go|2',
    '검토서 합격 여부 결정|op|0|0|go|3|정함'
  ],
  book: [
    '업종별 세무 주의점 조사|rs|0|1|go|1',
    '부가세와 소득세 자료 안내 글 틀|df|0|1|go|1',
    '계정과목 일반 물음에 답하기|op|0|0|go|1',
    '공익법인이 해마다 할 일 자료실에서 찾기|nt|0|0|me|1',
    '통장 적요를 보고 계정과목 추천|hd|3|0|go|3|자료',
    '거래처가 보낸 엑셀 풀이|hd|3|0|go|3|자료',
    '장부 자료 받아 정리|op|0|0|go|2',
    '신고 일정 챙기기|op|0|0|go|2',
    '부가세와 소득세와 법인세 계산|op|0|0|go|3|숫자',
    '전표 전송과 결산 마감|op|0|0|go|3|나감'
  ],
  pay: [
    '4대보험과 고용 지원금 소식 모으기|rs|0|1|go|1',
    '연말정산과 입퇴사 안내 글 틀|df|0|1|go|1',
    '노무 일반 물음에 답하기|op|0|0|go|1',
    '입사와 퇴사 신고 기한 셈|op|0|0|go|2',
    '급여와 원천세와 보험료 계산|op|0|0|go|3|숫자',
    '원천세와 4대보험 신고 제출|op|0|0|go|3|나감'
  ],
  docs: [
    '사람 이름이 될 수 없는 낱말 목록 만들기|dp|0|1|go|1',
    '빈 서식을 보고 읽는 규칙 후보 내기|op|0|0|go|1',
    '서류를 한 번 더 읽어 GAS와 맞대기|hd|3|0|go|3|자료',
    '서류 종류 가르기|hd|3|0|go|3|자료',
    '메일에 붙은 파일 정리|hd|3|0|go|3|자료',
    '손글씨와 흐린 사진 읽기|hd|3|0|go|3|자료',
    '파일 이름 붙이기|op|0|0|go|2',
    '묶음 나누기와 합치기|op|0|0|go|2',
    '사진을 PDF로 바꾸기|op|0|0|go|2',
    '주민번호와 계좌번호 읽기|op|0|0|go|3|자료',
    '서류 원본 삭제|op|0|0|go|3|지움'
  ],
  facts: [
    '여쭐 목록에서 빠진 물음 찾기|op|1|1|go|1',
    '시간 순서와 사실의 모순 찾기|hd|2|0|go|3|자료',
    '상담 녹음에서 사실 뽑기|nt|3|0|go|3|자료',
    '등기부와 건축물대장 조회|op|0|0|go|2',
    '주소와 관할세무서 조회|op|0|0|go|2',
    '확인 안 된 사실 확정|op|0|0|go|3|정함'
  ],
  bank: [
    '처음 보는 은행 낱말 뜻 풀이|op|0|0|go|1',
    '거래의 성격 의견 내기|hd|3|0|go|3|자료',
    '은행별 거래내역 합치기|op|0|0|go|2',
    '사전증여와 추정상속 금액 확정|op|0|0|go|3|숫자'
  ],
  value: [
    '시가와 감정평가 쟁점 조사|rs|0|0|go|1',
    '감정평가서 읽고 요약|nt|3|0|go|3|자료',
    '공시가격과 실거래가 조회|op|0|0|go|2',
    '재산마다 평가액 확정|op|0|0|go|3|숫자'
  ],
  law: [
    '집행기준과 우리 지침에서 근거 자리 찾기|nt|0|1|me|1',
    '지침을 조문과 맞대기|dp|0|1|run|1|guide',
    '새 판례와 예규 주간 소식|rs|0|1|go|1',
    '긴 공개 판결문 요지 뽑기|op|0|1|no|1',
    '예규와 판례 검색어 넓히기|op|1|1|go|1',
    '홍보 글의 세법 내용 먼저 훑기|op|0|1|go|1',
    '지침에서 읽기 어려운 곳 찾기|op|0|0|go|1',
    '넥스 서식을 원본과 견주어 빠진 칸 찾기|op|0|0|no|1',
    '낱말이 달라도 뜻으로 찾는 자료 만들기|op|0|0|no|1',
    '조문과 예규 원문 찾기|op|0|0|go|2',
    '지워진 예규 가려내기|op|0|0|go|2',
    '업무지침 고쳐 저장|op|0|0|go|3|반영'
  ],
  calc: [
    '지난 계산 저장본 찾기|op|0|0|go|2',
    '모든 세목의 세액 계산|op|0|0|go|3|숫자',
    '가산세와 분납 금액 계산|op|0|0|go|3|숫자'
  ],
  report: [
    '보고서 틀의 글 다듬기|hd|0|1|me|1',
    '고객용 세금 낱말 풀이 만들기|dp|0|1|go|1',
    '고객 보고서를 쉬운 말로 바꾸기|hd|2|0|go|3|자료',
    '번역문 초안|hd|2|0|go|3|자료',
    '고객 설명용 그림과 발표 자료|nt|2|0|go|3|자료',
    '보고서 이름과 판 관리|op|0|0|go|2',
    '보고서의 세금 숫자 적기|op|0|0|go|3|숫자',
    '고객 보고서 발송|op|0|0|go|3|나감'
  ],
  filing: [
    '홈택스와 위택스 절차가 바뀐 소식 모으기|rs|0|1|go|1',
    '업무별 낼 서류 목록 틀에서 빠진 것 보기|op|0|0|go|1',
    '접수증 보관과 이름 정리|op|0|0|go|2',
    '신고서 숫자 채우기|op|0|0|go|3|숫자',
    '신고서와 전자신고 제출|op|0|0|go|3|나감'
  ],
  pr: [
    '한 달 홍보 계획 초안|df|0|1|go|1',
    '홈페이지 소개 문구 초안|df|0|1|go|1',
    '시장, 정부 혜택, 경제 소식 모으기|rs|0|1|go|1',
    '건전세정 공개 사례 모으기|rs|0|1|go|1',
    '사람들이 찾는 검색어 생각해 내기|df|0|1|go|1',
    '명함과 안내장 문안|hd|0|1|me|1',
    '세미나 자료 만들기|nt|0|0|me|1',
    '홍보 효과표 풀이|op|0|0|go|1',
    '홈페이지 방문과 QR 횟수 세기|op|0|0|go|2',
    '홈페이지 글 게시|op|0|0|go|3|나감'
  ],
  content: [
    '글감 찾기|df|0|1|go|1',
    '공들일 칼럼 초안|hd|0|1|me|1',
    '질문 하나, 답 하나 글 초안|df|0|1|go|1',
    '카드뉴스 문구|df|0|1|go|1',
    '쇼츠 대본|df|0|1|go|1',
    '한 달 소식 초안|df|0|1|go|1',
    '제목 여러 개 뽑기|dp|0|1|go|1',
    '처음 보는 손님 눈으로 글 읽어 보기|op|0|1|go|1',
    '글에 넣을 그림|hd|0|1|me|1',
    '짧은 영상|hd|0|0|me|1',
    '공개 대본을 목소리로|op|0|0|no|1',
    '올린 글 목록 정리|op|0|0|go|2',
    '글의 세법 내용 최종 확인|op|0|0|go|3|정함'
  ],
  store: [
    '리뷰 답글 초안|df|1|1|go|1',
    '블로그와 소식에 맞게 다시 쓰기|df|0|1|go|1',
    '플레이스와 구글 지도 소개 글|df|0|1|go|1',
    '리뷰 부탁 글|df|0|1|go|1',
    '사진 설명 글|hd|0|0|me|1',
    '네 곳의 사무소 정보가 같은지 보기|hd|0|0|me|1',
    '올린 기록 정리|op|0|0|go|2',
    '리뷰 답글과 소식 게시|op|0|0|go|3|나감'
  ],
  partner: [
    '협력 제안서 틀|df|0|0|go|1',
    '공개된 협력처 후보 찾기|rs|0|0|go|1',
    '협력처 명단과 주고받은 일 기록|op|0|0|go|2',
    '소개비 약속|op|0|0|go|3|돈'
  ],
  maint: [
    '바깥 프로그램 화면이 바뀐 소식 모으기|rs|0|1|go|1',
    '고장 원인 후보 셋 뽑기|op|1|0|go|1',
    '고친 것이 무엇을 망가뜨릴지 보기|op|0|0|go|1',
    '오래된 코드 읽고 결함 찾기|op|0|0|no|1',
    '서버용량과 실행 시간 재기|op|0|0|go|2',
    '운영 서버 배포|op|0|0|go|3|반영'
  ],
  taxlaw: [
    '개정 예고와 보도자료 모으기|rs|0|1|go|1',
    '보험 요율과 기준시가 고시 소식 모으기|rs|0|1|go|1',
    '개정 내용을 쉽게 요약|dp|0|1|go|1',
    '개정으로 고칠 지침 자리 후보 찾기|op|0|1|go|1',
    '옛 조문과 새 조문의 차이 먼저 표시|op|0|0|go|1',
    '시행일과 부칙 원문 확인|op|0|0|go|2',
    '바뀐 세법을 계산기에 반영|op|0|0|go|3|반영'
  ],
  perf: [
    '속도 높이는 방법 깊이 조사|rs|0|1|go|1',
    '새 기능의 다른 회사 사례 조사|rs|0|0|go|1',
    '사용설명서 초안|op|0|0|no|1',
    '간단한 고침 초안|op|0|0|no|1',
    '가짜 자료 화면에서 잘린 글과 겹친 단추 찾기|hd|0|0|me|1',
    '화면 여는 시간 재기|op|0|0|go|2',
    '새 기능을 운영에 반영|op|0|0|go|3|반영'
  ],
  qa: [
    '가상사건 만들기|dp|0|1|run|1|case',
    '가짜 서류 만들기|dp|0|1|run|1|doc',
    '경계 날짜와 빈 칸 같은 엉뚱한 입력 만들기|dp|0|1|go|1',
    '시험 돌리고 결과 세기|op|0|0|go|2',
    '올려도 되는지 합격 결정|op|0|0|go|3|정함'
  ],
  security: [
    '보안 사고와 취약점 소식 모으기|rs|0|1|go|1',
    '개인정보 동의서와 처리방침 문구 점검|hd|0|1|me|1',
    '열쇠 만료일 챙기기|op|0|0|go|2',
    '백업 됐는지 확인|op|0|0|go|2',
    '비밀번호와 열쇠 다루기|op|0|0|go|3|열쇠',
    '접근 권한 바꾸기|op|0|0|go|3|열쇠'
  ]
};
var GM_PROP_ = 'GEMINI_JOBS', GM_MEMO_ = null, GM_ADD_MAX_ = 30;
var GM_NOADD_ = ' chief coord judge calc '; // 나누고 판정하고 세액을 내는 자리에는 일을 더하지 않는다
var GM_WEAK_ = /^(초안|안내|소식|조사|모으기|공개된?|공개|의견|쟁점|뽑기|여러|목록|다시|이달)$/; // 이 말만 맞아서는 같은 일로 보지 않는다
var GM_STOP_ = /계산|산출|세액|신고서|제출|발송|전송|송금|입금|환불|삭제|지우|지워|비밀번호|열쇠|배포/; // 이 말이 든 지시는 통째로 맡기지 않는다(갈래 3)
var GM_DO_ = { op: 'issue', rb: 'rebut', rs: 'research', df: 'general' };
var GM_VIA_ = { rs: 'flow', df: 'flow', dp: 'free', hd: 'hand', nt: 'hand' };
var GM_WAYNM_ = { op: '의견', rb: '반박', rs: '조사', df: '초안', dp: '초안', hd: '전용창', nt: '노트북' };

// 일마다 먼저 쓸 모델(세무사님이 체크리스트에서 바꾸심) — 무거운 일 C 카본 · 보통 N 네온 · 가벼운 일 H 헬륨. 전용창으로 가는 방법(의견·반박·전용창)에서만 뜻이 있다
function gm_m0_(x) { return x.w0 === 'rb' || / (appeal|review|judge|advice) /.test(' ' + x.seat + ' ') ? 'C' : x.id === 'pr6' || /명함/.test(x.t) ? 'H' : 'N'; }
function gm_modelOf_(x) { return (x && GD_NM_[x.m] && x.m) || 'N'; }
function gm_hasM_(x) { return /^(op|rb|hd)$/.test(x.w) && x.st !== 'run'; }
// 저장된 것 { v: {번호: [켬 1/0, 방법, 모델]}, add: [{id, s: 자리, t: 할 일, w: 방법, g: 자료}], n } — 권장과 다른 것만 적는다
function gm_load_() {
  var raw = PropertiesService.getScriptProperties().getProperty(GM_PROP_);
  if (!raw) return { v: {}, add: [], n: 0 };
  var d = JSON.parse(raw); return { v: d.v || {}, add: d.add || [], n: d.n || 0, mode: d.mode || '', cap: d.cap || {} };
}
// 이 일에 고를 수 있는 방법 — 세법 쟁점(이름 뺀 쟁점이 나가거나 의견·반박으로 시작하는 일)은 통째로 맡기지 않는다
function gm_ways_(x) {
  if (x.c !== 1 || x.st === 'no' || x.st === 'run') return [x.w0];
  if (x.g === 2) return ['rb'];
  if (x.st === 'me') return ['hd', 'nt'];
  return x.w0 === 'op' || x.w0 === 'rb' ? ['op', 'rb', 'hd', 'nt'] : ['rs', 'df', 'dp', 'op', 'hd', 'nt'];
}
function gm_items_() {
  if (GM_MEMO_) return GM_MEMO_;
  var d, bad = ''; try { d = gm_load_(); } catch (e) { bad = '저장된 목록을 읽지 못해 모두 담당이 혼자 합니다'; console.error('제미나이 자문 — ' + bad + ': ' + e.message); d = { v: {}, add: [] }; }
  var out = [];
  var put = function (x) {
    var s = d.v[x.id], ways = gm_ways_(x), can = x.c === 1 && x.st !== 'no';
    x.can = can; x.on = !bad && can && (s ? !!s[0] : x.rec); x.w = can && s && ways.indexOf(s[1]) >= 0 ? s[1] : x.w0; x.m0 = gm_m0_(x); x.m = can && s && GD_NM_[s[2]] ? s[2] : x.m0; out.push(x);
  };
  Object.keys(GM_BASE_).forEach(function (seat) { GM_BASE_[seat].forEach(function (l, i) { var p = l.split('|'), g = +p[2]; put({ id: seat + (i + 1), seat: GM_SEAT_[seat + (i + 1)] || seat, t: p[0], w0: p[1], g: g, rec: p[3] === '1', st: p[4], c: g >= 2 && p[6] !== '검토서' ? 3 : +p[5] || 1, why: p[6] || '' }); }); });
  d.add.forEach(function (a) { put({ id: a.id, seat: a.s, t: a.t, w0: a.w, g: +a.g, rec: false, st: 'go', c: +a.g >= 2 ? 3 : 1, why: '', mine: true }); });
  out.bad = bad;
  return (GM_MEMO_ = out);
}

// 지시의 말씀에 맞는 일 하나 — 낱말이 반 넘게(둘 넘게) 맞아야 한다. 맡기면 안 되는 일이 하나라도 맞으면 그것이 먼저다. 없으면 null
function gm_match_(o) {
  if (!o || !o.team || or_isChief_(o.team)) return null;
  var seat = og_idOf_(o.team), text = String(o.text || '').replace(/\s/g, ''), best = null, top = 0;
  if (!seat) return null;
  gm_items_().forEach(function (x) {
    if (x.seat !== seat || x.st === 'run') return;
    var w = or_words_(x.t), hit = w.filter(function (k) { return text.indexOf(k) >= 0; });
    if (!hit.length || hit.length < Math.max(Math.min(2, w.length), Math.ceil(w.length * 0.6)) || !hit.some(function (k) { return !GM_WEAK_.test(k); })) return;
    var sc = hit.length + hit.length / w.length + (x.c === 3 ? 100 : 0); if (sc > top) { top = sc; best = x; }
  });
  return best;
}
// 통째로 맡길 일이면 그 일 — 사건이 딸린 것은 or_viaFor_가 막는다. 먼저 끝난 일의 결과를 받아 하는 지시는 그 결과를 밖으로 보내지 않으니 담당이 한다
function gm_whole_(o) {
  var x = gm_match_(o); if (x && x.w === 'hd' && GM_PIC_.indexOf(' ' + x.id + ' ') < 0 && gm_mode_(o) === 'save') return null; // 담당이 다시 읽고 고치는 일은 비용이 줄지 않는다
  return x && x.on && GM_VIA_[x.w] && !GM_STOP_.test(String(o.text || '')) && !or_waitIds_(o).length ? x : null;
}
// 이 지시가 갈 길. base = 업무분장표 표시로 정한 길. 자리가 이름표에 있으면 표시가 제미나이여도 목록이 정한다
function gm_via_(o, base) {
  if (gd_has_(o)) return 'nex'; // 제미나이 답을 받았거나 못 받은 일은 담당이 끝낸다
  if (!o || !og_idOf_(o.team)) return base;
  var x = gm_whole_(o);
  return x ? GM_VIA_[x.w] : base === 'app' ? 'app' : 'nex';
}
// 장부 기록에 남길 말 — 횟수를 이 글로 세니(gm_stats_) 모양을 바꾸지 말 것
function gm_note_(o, way) {
  var x = gm_match_(o); if (!x) return '';
  if (x.on && (/^(free|flow|hand)$/.test(way) || x.w === 'op' || x.w === 'rb')) return '제미나이 자문 「' + x.t + '」 ' + GM_WAYNM_[x.w];
  return x.can && !x.on ? '제미나이 자문을 끈 일 「' + x.t + '」' : '';
}
// 맡기는 법(GemHow.js, 쓸 때 받아오는 묶음 ⑦) — 못 받아도 일은 그대로 간다
function gm_howSafe_(id) { try { return gm_howOf_(id); } catch (e) { console.error('제미나이 자문 — 맡기는 법을 못 받음: ' + e.message); return null; } }
// 통째로 나가는 글에 붙일 것 / 돌아온 답에 붙일 것
function gm_howAsk_(o) { var x = gm_whole_(o), h = x && gm_howSafe_(x.id); return h ? gm_lawAsk_(x) + '[맡기는 법]\n' + h.ask + '.\n받을 모양: ' + h.form + '.\n정해야 하는데 지시에 없는 것(' + h.give + ')은 흔한 경우로 정하고, 무엇을 그렇게 정했는지 첫 줄에 적어라.\n\n' : ''; }
function gm_howChk_(o) { var x = gm_whole_(o), h = x && gm_howSafe_(x.id); return h ? '\n\n[받은 뒤 확인] ' + h.chk + (gm_isLaw_(x) ? GM_SRC_ : '') : ''; }
// 전용창 지시마다 여는 법(카드의 「제미나이 전용창에서 하기」) — go 바로 보냄 · up 자료를 먼저 올려야 함(없이 보내면 지어낸다) · pic 그림과 영상(답이 파일이라 직접 내려받으심) · nt 노트북(다른 화면이라 전용창에 넣지 않음)
var GM_UP_ = ' contract1 contract2 report1 security2 store5 store6 perf5 ', GM_PIC_ = ' content9 content10 ';
function gm_win_(o) {
  var x = gm_whole_(o) || gm_match_(o), h = x && gm_howSafe_(x.id), k = ' ' + (x && x.id) + ' '; if (!x) return { k: 'go', t: '', give: '', chk: '' };
  return { k: x.w === 'nt' ? 'nt' : GM_UP_.indexOf(k) >= 0 ? 'up' : GM_PIC_.indexOf(k) >= 0 ? 'pic' : 'go', t: x.t, give: (h && h.give) || '', chk: (h && h.chk) || '' };
}
function gm_isResearch_(o) { var x = gm_whole_(o); return !!(x && x.w === 'rs'); }

// 일하다 묻기(gemini_ask) — 그 팀에 켜 두신 그 방법의 일이 없으면 보내지 않는다. 말씀에 제미나이를 짚으셨으면 그대로 묻는다
function gm_askWhy_(what, order) {
  if (!/^(issue|rebut|research|general)$/.test(what) || (order && /제미나이|제미니/.test(String(order.text || '')))) return '';
  var md = gm_mode_(order), op = /^(issue|rebut)$/.test(what); if (op && md === 'save') return '비용 우선 모드라 의견과 반박은 묻지 않습니다(검토서 반박만 저절로 나갑니다). 자문 없이 끝내세요.';
  if (op && md === 'up' && order && order.team && gm_isLaw_({ id: '', w: 'rb', seat: og_idOf_(order.team) })) return ''; // 능력 우선 — 켜 두지 않은 법령 쟁점도 묻는다
  return gm_askItem_(what, order) ? '' : '설정 › 조직·지침 › 「제미나이 자문」에서 켜 두신 일이 아니라 묻지 않았습니다. 자문 없이 끝내세요.';
}
// 그 물음에 맞는 켜 두신 일 — 지시에 맞는 것 먼저(전용창에서 따질 일도 사건이 딸리면 담당이 묻는다), 없으면 그 팀의 것
function gm_askItem_(what, order) {
  var seat = order && order.team ? og_idOf_(order.team) : '', x = order && gm_match_(order); if (x && x.on && (GM_DO_[x.w] === what || (x.w === 'hd' && /^(issue|rebut)$/.test(what)))) return x;
  return gm_items_().filter(function (y) { return (!seat || y.seat === seat) && y.on && GM_DO_[y.w] === what; })[0] || null;
}
function gm_ask_(input, order) {
  if (!order) return { ok: false, 보냄: false, why: '넥스창에서는 제미나이를 쓰지 않습니다. 제미나이의 의견이 필요한 일은 업무지시로 팀에 맡기세요(work_order).' }; // [2027-01-01] 세무사님 「끊어라」
  var what = String((input && input.do) || ''), why = gm_askWhy_(what, order);
  var lawQ = !why && /^(issue|rebut)$/.test(what) && gm_isLaw_(gm_askItem_(what, order), [(input || {}).question, (input || {}).issue, (input || {}).laws].join(' '));
  if (!why && order.job && /^(issue|rebut)$/.test(what) && (lawQ || gd_live_())) return gd_ask_(what, input || {}, order); // 전용창(GemDesk.js). 법령 일은 PC가 꺼져 있어도 검색 못 하는 무료 길로 보내지 않고 기다린다(2027-01-01)
  if (lawQ) why = '법령 일은 검색하지 못하는 무료 제미나이에 묻지 않습니다. 자문 없이 끝내세요.';
  if (!why && what === 'research') { var y = gm_askItem_(what, order), law = gm_lawAsk_(y, input.question); if (law) input = Object.assign({}, input, { question: law + '[물음]\n' + String(input.question || '') }); }
  if (why) return { ok: false, 보냄: false, why: why };
  return geminiAsk_(input);
}
// 이 팀이 일하다 물을 수 있는 일
function gm_asks_(team) { var seat = og_idOf_(team); return !seat ? [] : gm_items_().filter(function (x) { return x.seat === seat && x.on && GM_DO_[x.w] && x.st === 'go'; }); }
// 팀 지시문 한 줄 — 켜 둔 일과 묻는 법
function gm_line_(o) {
  var md = gm_mode_(o), guide = gm_guide_(o); if (md === 'save') return '- 지금은 비용 우선이다. 제미나이 의견과 반박(gemini_ask issue·rebut)은 묻지 않는다.\n' + guide;
  var lawUp = md === 'up' && gm_isLaw_({ id: '', w: 'rb', seat: og_idOf_(o.team) }); if (lawUp) guide = '- 지금은 능력 우선이다. 결론을 낸 뒤, 결론이 흔들릴 만한 세법 쟁점마다 gemini_ask do=rebut로 한 번씩 묻는다.\n' + guide;
  var l = gm_asks_(o.team), t = or_teamTools_(o.team), x = gm_match_(o), hd = x && x.on && x.w === 'hd' && o.caseId && gm_win_(o).k === 'go', mine = x && x.on && (x.w === 'op' || x.w === 'rb' || hd), h = mine && gm_howSafe_(x.id); if (!l.length && !mine) return lawUp ? guide : (t && /gemini_ask/.test(t.t) ? '- 제미나이 자문(gemini_ask)은 켜 두신 일이 없으니 쓰지 않는다.\n' : '') + guide;
  return '- 제미나이는 자문역이다(gemini_ask). 대표가 켜 두신 이 일에만 묻는다: ' + l.map(function (y) { return y.t + '(do=' + GM_DO_[y.w] + ')'; }).join(', ') + '. 세액 숫자, 마지막 판정, 고객을 알아볼 말은 묻지 않는다. 답은 의견일 뿐이니 원문으로 확인해 네가 정하고, 막히면 자문 없이 끝낸다.\n'
    + (o.caseId ? '- 사건의 이름은 바꾸지 말고 그대로 적어 묻는다. GAS가 가려 보내고 답에서 되돌린다.\n' : '') + (mine && !o.gm ? '- 이 지시는 「' + x.t + '」에 해당한다. 결론을 내기 전에 do=' + (hd ? 'rebut' : GM_DO_[x.w]) + '로 한 번 묻고, 무엇을 받아들이고 버렸는지 한 줄로 적는다.\n' + (h ? '  물을 때 줄 것: ' + h.give + ' / 물을 말: ' + h.ask + ' / 받을 모양: ' + h.form + ' / 받은 뒤 확인: ' + h.chk + '\n' : '') : '') + guide;
}
// 켜 두신 일이 있는 팀에는 묻는 도구를 꺼내 준다(Code.js nxToolTeam_)
function gm_tools_(t, team) {
  if (!t || /(^| )gemini_ask( |$)/.test(t.t) || !(gm_mode_() === 'up' && gm_isLaw_({ id: '', w: 'rb', seat: og_idOf_(team) })) && !gm_asks_(team).some(function (x) { return x.w === 'op' || x.w === 'rb'; })) return t;
  var c = {}; for (var k in t) c[k] = t[k]; c.t = (t.t ? t.t + ' ' : '') + 'gemini_ask'; return c;
}
function gm_nightOn_(kind) { var l = gm_items_().filter(function (x) { return x.st === 'run' && x.why === kind; }); return !l.length || l[0].on; }

// 일마다 한 횟수·못 한 횟수·다시 시키신 횟수 — 업무지시 장부의 기록에서 센다
function gm_stats_() {
  var b = or_book_(false), out = {}; if (!b) return out;
  or_read_(b.sh).forEach(function (o) {
    var cur = null, wait = false, ask = false;
    String(o.log || '').split('\n').forEach(function (l) {
      var m = /시작\(제미나이 자문 「([^」]+)」 (\S+?)[,)]/.exec(l);
      if (m) { var k = og_idOf_(o.team) + '|' + m[1]; cur = out[k] = out[k] || { n: 0, b: 0, r: 0 }; ask = m[2] === '의견' || m[2] === '반박'; if (!wait) cur.n++; wait = true; return; } // 자동 흐름의 차례를 기다리느라 거듭 적힌 시작은 한 번
      wait = false; if (/ 시작/.test(l)) { cur = null; return; }
      if (!cur) return;
      if (!ask && / 넥스가 하기로| 막힘/.test(l)) { cur.b++; if (/ 넥스가 하기로/.test(l)) cur = null; } else if (/말씀을 덧붙여 다시|다시 시키심/.test(l)) cur.r++;
    });
  });
  return out;
}

// rows = 체크리스트(맡겨도 되는 것만) · rest = 체크 칸 없이 보이는 나머지
function gm_view_() {
  GM_MEMO_ = null; var it = gm_items_(), st = {}, warn = it.bad || '', teams = or_teams_();
  try { st = gm_stats_(); } catch (e) { warn = warn || '횟수를 읽지 못했습니다 — ' + e.message; }
  var groups = teams.map(function (t) {
    var seat = og_idOf_(t.name), mine = it.filter(function (x) { return seat && x.seat === seat; });
    return { seat: seat, team: t.name, dept: t.dept || '', ai: t.ai || '', add: !!seat && t.ready && GM_NOADD_.indexOf(' ' + seat + ' ') < 0,
      rows: mine.filter(function (x) { return x.can; }).map(function (x) { return { id: x.id, t: x.t, on: x.on, w: x.w, w0: x.w0, ways: gm_ways_(x), g: x.g, m: x.m, m0: x.m0, hm: gm_hasM_(x), rec: x.rec, st: x.st, mine: !!x.mine, s: st[seat + '|' + x.t] || null }; }),
      rest: mine.filter(function (x) { return !x.can; }).map(function (x) { return { t: x.t, c: x.st === 'no' && x.c === 1 ? 0 : x.c, why: x.c === 3 ? x.why : '' }; }) };
  });
  var use = ''; try { use = gd_useLine_() + gd_downLine_(); } catch (e) { use = '쓴 몫을 읽지 못함'; }
  var d = {}; try { d = gm_load_(); } catch (e) {}
  return { success: true, groups: groups, warn: warn, use: use, mode: d.mode || '', cap: { C: gd_cap_('C'), N: gd_cap_('N'), H: gd_cap_('H') }, pace: gm_pace_() };
}
function gm_save_(fn) {
  var r = withLock_(8000, function () {
    var d = gm_load_(), e = fn(d); if (e) return { error: e };
    var t = JSON.stringify(d); if (Utilities.newBlob(t).getBytes().length > 8800) return { error: '적어 둘 자리가 찼습니다. 더하신 일을 몇 가지 지우세요.' };
    PropertiesService.getScriptProperties().setProperty(GM_PROP_, t); GM_MEMO_ = null; return { ok: true };
  });
  return r && r.ok ? { success: true } : { success: false, message: (r && r.error) || '저장하지 못했습니다' };
}
// 화면 입구(Code.js) — gm_list · gm_set · gm_add · gm_drop · gm_reset
function gm_(body) {
  body = body || {}; var a = String(body.action || '');
  try {
    if (a === 'gm_list') return body.id ? { success: true, how: gm_howOf_(String(body.id)) } : gm_view_(); // id를 주면 그 일의 맡기는 법
    if (a === 'gm_set') {
      return gm_save_(function (d) {
        GM_MEMO_ = null; var x = gm_items_().filter(function (y) { return y.id === String(body.id || ''); })[0]; if (!x) return '목록에 없는 일입니다. 화면을 다시 여세요.';
        if (!x.can) return x.c === 3 ? '제미나이에게 맡기면 안 되는 일이라 켤 수 없습니다.' : '체크리스트에 없는 일이라 켤 수 없습니다.';
        var on = body.on === true || body.on === 'true', w = String(body.way || x.w), m = String(body.model || x.m); if (!GD_NM_[m]) return '없는 모델입니다.';
        if (gm_ways_(x).indexOf(w) < 0) return '이 일은 그 방법으로 맡길 수 없습니다.';
        if (on === x.rec && w === x.w0 && m === x.m0) delete d.v[x.id]; else d.v[x.id] = m === x.m0 ? [on ? 1 : 0, w] : [on ? 1 : 0, w, m];
      });
    }
    if (a === 'gm_mode') {
      var mo = String(body.mode || ''), cp = body.cap; if (['', 'up', 'save'].indexOf(mo) < 0) return { success: false, message: '없는 모드입니다.' };
      if (cp && ['C', 'N', 'H'].some(function (k) { return !(Number(cp[k]) >= 0 && Number(cp[k]) <= 1000) || Number(cp[k]) % 1; })) return { success: false, message: '한도는 0에서 1000까지 숫자로 적으세요.' };
      return gm_save_(function (d) { d.mode = mo; if (cp) d.cap = { C: Number(cp.C), N: Number(cp.N), H: Number(cp.H) }; });
    }
    if (a === 'gm_add') {
      var t = String(body.text || '').replace(/[「」|\s]+/g, ' ').trim(), s = String(body.seat || ''), w = String(body.way || '');
      if (t.length < 4 || t.length > 40) return { success: false, message: '할 일은 4자에서 40자까지 적으세요.' };
      if (!Object.prototype.hasOwnProperty.call(og_ids_().ids, s) || GM_NOADD_.indexOf(' ' + s + ' ') >= 0) return { success: false, message: '이 자리에는 일을 더할 수 없습니다.' };
      if (!Object.prototype.hasOwnProperty.call(GM_WAYNM_, w)) return { success: false, message: '맡기는 방법을 고르세요.' };
      if (GM_STOP_.test(t)) return { success: false, message: '계산, 제출, 발송, 삭제, 열쇠가 든 일은 제미나이에게 맡기면 안 되는 일이라 넣을 수 없습니다.' };
      if (!or_words_(t).some(function (k) { return !GM_WEAK_.test(k); })) return { success: false, message: '어떤 일인지 알아볼 낱말을 넣어 주세요.' };
      return gm_save_(function (d) {
        GM_MEMO_ = null; if (gm_items_().some(function (x) { return x.seat === s && x.t === t; })) return '같은 일이 이미 있습니다.';
        if (d.add.length >= GM_ADD_MAX_) return '더하신 일은 ' + GM_ADD_MAX_ + '가지까지입니다.';
        d.n = (d.n || 0) + 1; d.add.push({ id: 'my' + d.n, s: s, t: t, w: w, g: w === 'op' || w === 'rb' ? 1 : 0 }); // 꺼진 채로 들어간다 — 켜는 것은 화면에서
      });
    }
    if (a === 'gm_drop') return gm_save_(function (d) { var n = d.add.length; d.add = d.add.filter(function (x) { return x.id !== String(body.id || ''); }); if (d.add.length === n) return '더하신 일만 지울 수 있습니다.'; delete d.v[body.id]; });
    if (a === 'gm_reset') return gm_save_(function (d) { d.v = {}; }); // 더하신 일은 남고 꺼진다
  } catch (e) { return { success: false, message: '제미나이 자문 — ' + e.message }; }
  return { success: false, message: '모르는 일입니다: ' + a };
}

// ---------- 전용창의 차례(GemDesk.js) 가운데 늘 쓰는 작은 것 [2027-01-01] ----------
var GD_FILE_ = '_제미나이차례.json', GD_OPEN_ = 'GD_OPEN', GD_PARK_ = 'GD_PARK';
var GD_NM_ = { C: 'Carbon', N: 'Neon', H: 'Helium' }, GD_KO_ = { C: '카본', N: '네온', H: '헬륨' };
// 구글 안내(업무용, 2027-01-01 확인): 5시간에 카본 10·네온 30·헬륨 100, 모델마다 따로 셈. 세무사님이 직접 쓰실 몫을 남긴다
var GD_SPAN_ = 5 * 3600000, GD_CAP_ = { C: 7, N: 24, H: 80 }, GD_KEEP_ = 2;
function gd_cap_(m) { try { var c = gm_load_().cap[m]; return c === undefined ? GD_CAP_[m] : c; } catch (e) { return GD_CAP_[m]; } } // 구글 요금제를 바꾸시면 설정에서 고치신다
// 모드 — '' 보통 · up 능력 우선 · save 비용 우선. 지시에 적으신 말이 설정보다 먼저다
function gm_mode_(o) {
  var t = String((o && o.text) || ''); if (/능력\s?(?:을\s?)?우선/.test(t)) return 'up'; if (/비용\s?(?:을\s?)?우선/.test(t)) return 'save'; if (/보통\s?모드/.test(t)) return '';
  try { return gm_load_().mode; } catch (e) { return ''; }
}
var GM_SRC_ = '. 찾은 곳의 주소와 옮긴 문장이 없는 것은 근거로 쓰지 않기';
var GD_HEAD_ = '[제미나이 자문 — ', GD_NONE_ = '[제미나이를 거치지 못함] ', GD_CAME_ = '제미나이 반박이 왔다';
var GD_MIN_ = 60000, GD_WAIT_ = 360, GD_DEADWHY_ = 'PC의 크롬이 꺼져 있음'; // 데스크톱이 멈췄을 때 급하지 않은 물음은 여섯 시간까지 기다린다(2027-01-01)
// 마지막으로 물으러 온 때 — 캐시는 갑자기 비기도 하므로 10분마다 속성에도 적어 둔다
function gd_seen_() { var t = Math.max(+CacheService.getScriptCache().get('gd_seen') || 0, +PropertiesService.getScriptProperties().getProperty('GD_SEEN') || 0); return t ? Date.now() - t : Infinity; }
function gd_dead_() { return gd_seen_() > 29 * GD_MIN_; }
function gd_beat_() {
  var c = CacheService.getScriptCache(), now = String(Date.now()); c.put('gd_seen', now, 1800);
  if (!c.get('gd_seenp')) { c.put('gd_seenp', '1', 600); PropertiesService.getScriptProperties().setProperty('GD_SEEN', now); }
}
// 데스크톱 멈춤 알림 — 30분 소식이 없으면 한 번, 살아나면 한 번. 밤 10시~아침 8시의 것은 8시에. 멈춘 기록은 GD_DOWN에 남긴다(유료를 다시 넣을지 보는 숫자)
function gd_watch_() {
  var P = PropertiesService.getScriptProperties(), last = +P.getProperty('GD_SEEN') || 0; if (!last) return; // 커넥터가 온 적이 없으면 보지 않는다
  var d; try { d = JSON.parse(P.getProperty('GD_DOWN') || '{}'); } catch (e) { d = {}; } var was = JSON.stringify(d), age = gd_seen_(), now = Date.now();
  var hm = function (t) { return Utilities.formatDate(new Date(t), 'Asia/Seoul', 'M월 d일 HH:mm'); }, h = +Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH'), day = h >= 8 && h < 22;
  if (!d.from && age > 30 * GD_MIN_) { d.from = now - age; d.told = 0; }
  if (d.from && !d.to && age < 10 * GD_MIN_) { d.to = now; d.log = (d.log || []).concat([[d.from, d.to]]).slice(-40); }
  if (d.from && day) {
    if (!d.to && !d.told) { if (gd_say1_('사무실 데스크톱의 커넥터가 ' + hm(d.from) + '부터 소식이 없습니다. 크롬이 꺼졌는지 봐 주세요. 제미나이에 물을 것은 여섯 시간까지 기다립니다.')) d.told = 1; }
    else if (d.to && gd_say1_(d.told ? '데스크톱의 커넥터가 ' + hm(d.to) + '에 살아났습니다. 기다리던 물음을 이어서 묻습니다.' : '데스크톱의 커넥터가 ' + hm(d.from) + '부터 ' + hm(d.to) + '까지 멈췄다가 살아났습니다.')) d = { log: d.log };
  }
  if (JSON.stringify(d) !== was) P.setProperty('GD_DOWN', JSON.stringify(d));
}
function gd_say1_(s) { var r = ownerAlert_(s, null, {}); return !!(r && r.ok); }
function gd_downLine_() {
  var d = {}; try { d = JSON.parse(PropertiesService.getScriptProperties().getProperty('GD_DOWN') || '{}'); } catch (e) {}
  var l = (d.log || []).filter(function (x) { return Date.now() - x[1] < 30 * 86400000; }), m = 0; l.forEach(function (x) { m += (x[1] - x[0]) / GD_MIN_; });
  return ' · 지난 30일에 데스크톱이 멈춘 적 ' + l.length + '번' + (l.length ? '(모두 ' + (m < 60 ? Math.round(m) + '분' : Math.round(m / 6) / 10 + '시간') + ')' : '') + (d.from && !d.to ? ', 지금 멈춰 있음' : '');
}
function gd_live_() { return gd_seen_() < 10 * GD_MIN_; } // 커넥터가 요즘 물으러 왔나(PC의 크롬이 켜져 있나)
function gd_has_(o) { var s = String((o && o.result) || ''); return s.indexOf(GD_HEAD_) === 0 || s.indexOf(GD_NONE_) === 0; }
function gd_parked_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(GD_PARK_) || '{}'); } catch (e) { return {}; } }
function gd_parkSet_(id, on) {
  try { withLockStrict_(8000, function () { var p = gd_parked_(), now = Date.now(); Object.keys(p).forEach(function (k) { if (now - p[k] > 86400000) delete p[k]; }); if (on) p[id] = now; else delete p[id]; PropertiesService.getScriptProperties().setProperty(GD_PARK_, JSON.stringify(p)); }); } catch (e) { console.error('제미나이 답 기다림 표시를 못 적음(자리만 더 차지함): ' + e.message); }
}
function gd_each_(job, fn) {
  var m = (job.messages || [])[(job.messages || []).length - 1]; if (!m || m.role !== 'user' || !Array.isArray(m.content)) return;
  m.content.forEach(function (b) { var k = b && b.type === 'tool_result' ? 'content' : b && b.type === 'text' ? 'text' : '', x = k && typeof b[k] === 'string' && /^\{"gd":"(G\w+)"/.exec(b[k]); if (x) fn(b, k, x[1]); });
}
function gd_park_(job) { var ids = []; gd_each_(job, function (b, k, id) { ids.push(id); }); if (!ids.length) return false; job.gd = ids; gd_parkSet_(job.id, true); return true; }
function gd_hold_(job) { // 아직 기다리나 — 5분에 한 번만 파일을 연다(답이 오면 gd_end_가 바로 깨운다)
  var c = CacheService.getScriptCache(), k = 'gd_look_' + job.id; if (c.get(k)) return true; c.put(k, '1', 290);
  try { var on = gd_book_().q.some(function (e) { return job.gd.indexOf(e.id) >= 0 && gd_open_(e); }); if (!on) c.remove(k); return on; } catch (e) { console.error(e.message); return true; }
}
function gd_tick_() {
  var c = CacheService.getScriptCache(); if (!c.get('gd_watch')) { c.put('gd_watch', '1', 290); try { gd_watch_(); } catch (e) { console.error('데스크톱 멈춤 점검 실패: ' + e.message); } }
  if (!(+PropertiesService.getScriptProperties().getProperty(GD_OPEN_) > 0) || c.get('gd_tick')) return;
  c.put('gd_tick', '1', 290); var r = gd_edit_(gd_expire_); if (Array.isArray(r)) r.forEach(gd_end_);
}
function gd_keyOk_(k) {
  k = String(k || ''); if (k.length < 40 || k.length > 100) return false;
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, k, Utilities.Charset.UTF_8).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
  var c = CacheService.getScriptCache(); if (c.get('gd_key_' + h)) return true;
  if (htx_keyHas_(h) !== true) return false;
  c.put('gd_key_' + h, '1', 3600); return true; // 열쇠를 없애시면 늦어도 한 시간 안에 닫힌다
}
// 커넥터가 물으러 오는 입구(gemw_conn) — 로그인 없이 닿지만 커넥터 열쇠의 지문이 맞을 때만. 물을 것이 없으면 여기서 끝난다
function gd_conn_(body) {
  body = body || {}; var op = String(body.op || '');
  try {
    if (!gd_keyOk_(body.ckey)) return { ok: false, message: '열쇠가 맞지 않음' };
    gd_beat_();
    if (op === 'seen') return body.id && !gd_book_().q.some(function (e) { return e.id === body.id && e.st === 'out'; }) ? { ok: true, gone: 1 } : { ok: true }; // gone = 접은 일 — 커넥터가 창을 닫고 자리를 비운다
    if (op === 'take' && !(+PropertiesService.getScriptProperties().getProperty(GD_OPEN_) > 0)) return { ok: true, job: null };
    return gd_connGo_(body);
  } catch (e) { console.error('제미나이 전용창: ' + (e && e.message || e)); return { ok: false, message: '서버에서 막힘: ' + String((e && e.message) || e).slice(0, 200) }; }
}
