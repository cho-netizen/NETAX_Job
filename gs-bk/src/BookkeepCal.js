// [2026-12-03] 기장 신고 달력·진행판·자료 받기 — 계획서 6절 A 나·다(총괄관리자/_기록/기장조정_위하고_계획서_20261203.html)
// 세무사님 원문: 「현재 넷스시스템은 재산제세를 비롯한 프로젝트 서비스 위주로 구성되어 있다. 사업자에 대한 기장과 조정 등에 대한 서비스는 빠져 있는데, 이 부분도 시스템에 반영하자.」
//   → 계획서 다섯째 판 「권장대로, 커푸배」(㉢ 기장 일은 사건이 아니라 거래처 대장 + 진행판, ㉡ 거래처 폴더는 정기-기장대행 아래 그대로·안에 연도_기간, ㉥ 자료 요청 글은 처음엔 초안까지)
// 한 줄 = 거래처 × 신고 × 기간. 기한은 거래처 칸(사업자 종류·과세유형·부가세 신고유형·원천세 주기·직원 수·종소세 신고유형·결산월)으로 저절로 만든다(0원, GAS만).
// 기한·근거 조문은 2026-12-03 업무관리자/법령 읽기용 원문으로 하나씩 확인(아래 BKCAL 규칙 주석). 토·일·공휴일·노동절이면 다음 날(국세기본법 §5① · 지방세기본법 §24①).
// 장부: Bookkeep.js와 같은 시트 「기장 거래처 대장」의 탭 「진행판」.

var BKCAL_STAGES_ = ['', '자료 요청', '자료 받음', '위하고 입력', '검토', '신고', '납부서 전달', '끝', '해당 없음'];
var BKCAL_DONE_ = ['끝', '해당 없음'];
var BKCAL_KEYS_ = ['key', 'bid', 'name', 'tax', 'period', 'due', 'rawDue', 'basis', 'stage', 'docs', 'memo', 'updated', 'by', 'fid', 'amt', 'read', 'check', 'scanned', 'calc', 'calcAt', 'steps', 'close', 'amtBy', 'amtDoc']; // [2026-12-03 B 부가세 ④] 계산 세액(세액계산·넥스 biz_vat_calc — BizVatJob.js)
var BKCAL_HEAD_ = ['줄 열쇠', '거래처번호', '상호', '신고', '기간', '기한', '법정 날짜(옮기기 전)', '근거 조문', '단계', '받은 자료', '메모', '고친 날', '고친 이', '기간 폴더', '세액(서류에서 읽음)', '읽은 서류', '검토', '읽은 때', '계산 세액', '계산한 때', '위하고 순서(끝낸 단계)', '결산 점검', '세액 적은 이', '서류 세액']; // [2026-12-04 위하고 심층] 맨 끝에 더함 — 칸 차례가 안 어긋나게(BookkeepWehago.js·BookkeepClose.js)
// 자료를 받아야 하는 신고(고지서로 내는 것·명세서는 자료 요청 글이 필요 없음)
var BKCAL_NEEDS_DOCS_ = /부가가치세 (확정|예정)신고|종합소득세|법인세 신고|원천세/;
function bkcal_needsDocs_(tax) { return BKCAL_NEEDS_DOCS_.test(String(tax)) && !/고지서/.test(String(tax)); } // 고지서로 내는 것(중간예납·예정고지)은 자료 요청이 필요 없음

// ---- 날짜 ----
function bkcal_pad_(n) { return (n < 10 ? '0' : '') + n; }
function bkcal_ymd_(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() + '-' + bkcal_pad_(t.getUTCMonth() + 1) + '-' + bkcal_pad_(t.getUTCDate()); }
function bkcal_eom_(y, m) { var t = new Date(Date.UTC(y, m, 0)); return bkcal_ymd_(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); } // m월 말일(m이 12를 넘어도 됨)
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

// ---- 규칙 — 그 해(Y)에 기한이 오는 신고를 거래처 칸으로 만든다 ----
// 근거(2026-12-03 원문 확인): 부가가치세법 §48①③(예정신고·예정고지, 시행령 §90④ 법인 1억5천만원 미만)·§49①(확정 25일)·§66①③(간이 예정부과)·§67①(간이 확정)
//  소득세법 §128①②(원천세 다음 달 10일·반기)·§164①(지급명세서 2월 말일, 근로·퇴직·사업 3월 10일)·§164의3①(간이지급명세서 다음 달 말일 — 1호 근로소득은 2027.1.1 시행분)
//  ·§78①(사업장현황신고 2월 10일)·§70①(5월)·§70의2②(성실신고확인 6월 30일)·§65①⑤(중간예납 11월 30일)
//  법인세법 §60①(종료월 말일부터 3개월, 성실신고확인 4개월)·§63①②③(중간예납 6개월 뒤 2개월) · 지방세법 §95①(개인지방소득세 = 종소세 기한)·§103의23①(법인지방소득세 4개월, 성실 5개월)
function bkcal_rules_(o, Y) {
  var items = [], notes = [], add = function (tax, period, raw, basis) { if (String(raw).slice(0, 4) === String(Y)) items.push({ tax: tax, period: period, raw: raw, basis: basis }); };
  var entity = o.entity || '개인사업자', indiv = entity === '개인사업자', group = entity === '고유번호 단체';
  var corp = !indiv && !group; // 영리법인·비영리법인·법인으로 보는 단체
  var vat = o.vatType || '';
  if (!vat) {
    if (group) vat = '해당 없음';
    else if (!indiv && entity !== '영리법인') { vat = '해당 없음'; notes.push('비영리 — 과세유형이 안 적혀 부가세 일정은 만들지 않음(수익사업으로 과세사업자면 대장 과세유형을 적으세요)'); } // [2026-12-04 기장 파]
    else { vat = '일반과세자'; notes.push('과세유형이 안 적혀 일반과세자로 보고 만듦'); }
  }
  var staff = parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0, wht = o.whtCycle || '';
  var inc = o.incomeFiling || '', seong = /성실/.test(inc);

  // 부가가치세
  if (vat === '일반과세자' || vat === '겸영(과세·면세)') {
    add('부가가치세 확정신고', (Y - 1) + '-2기(7~12월)', Y + '-01-25', '부가가치세법 §49①(과세기간이 끝난 뒤 25일 이내)');
    add('부가가치세 확정신고', Y + '-1기(1~6월)', Y + '-07-25', '부가가치세법 §49①(과세기간이 끝난 뒤 25일 이내)');
    var vf = o.vatFiling || '';
    if (vf !== '해당 없음') {
      var goji = indiv || vf === '예정고지';
      [['1기 예정(1~3월)', '-04-25'], ['2기 예정(7~9월)', '-10-25']].forEach(function (p) {
        if (goji) add('부가가치세 예정고지 납부(고지서)', Y + '-' + p[0], Y + p[1], '부가가치세법 §48③(직전 과세기간 납부세액의 50%를 25일까지 징수 — 50만원 미만이면 고지 없음' + (indiv ? '' : ' · 법인은 직전 과세기간 공급가액 1억5천만원 미만일 때, 시행령 §90④') + ')');
        else add('부가가치세 예정신고', Y + '-' + p[0], Y + p[1], '부가가치세법 §48①(예정신고기간이 끝난 뒤 25일 이내)');
      });
    }
  } else if (vat === '간이과세자') {
    add('부가가치세 확정신고(간이)', (Y - 1) + '년(1~12월)', Y + '-01-25', '부가가치세법 §67①(과세기간이 끝난 뒤 25일 이내)');
    add('부가가치세 예정부과 납부(고지서)', Y + '-예정부과(1~6월)', Y + '-07-25', '부가가치세법 §66①(직전 납부세액의 50% — 50만원 미만이면 고지 없음) · 예정부과기간에 세금계산서를 발급했으면 신고(§66③)');
  } else if (vat === '면세사업자' && indiv) {
    add('사업장현황신고', (Y - 1) + '년', Y + '-02-10', '소득세법 §78①(다음 연도 2월 10일)');
  }

  // 원천세
  if (wht === '매월') {
    for (var m = 0; m < 12; m++) { // 전년 12월분 ~ 올해 11월분이 올해 기한
      var py = m === 0 ? Y - 1 : Y, pm = m === 0 ? 12 : m;
      add('원천세 신고·납부', py + '-' + bkcal_pad_(pm) + '월 지급분', bkcal_ymd_(Y, m + 1, 10), '소득세법 §128①(징수일이 속하는 달의 다음 달 10일)');
    }
  } else if (wht === '반기') {
    add('원천세 신고·납부(반기)', (Y - 1) + '-하반기(7~12월) 지급분', Y + '-01-10', '소득세법 §128②(반기의 마지막 달의 다음 달 10일 — 반기 납부 승인 받은 곳)');
    add('원천세 신고·납부(반기)', Y + '-상반기(1~6월) 지급분', Y + '-07-10', '소득세법 §128②(반기의 마지막 달의 다음 달 10일 — 반기 납부 승인 받은 곳)');
  } else if (!wht && staff > 0) notes.push('직원 ' + staff + '명인데 원천세 신고 주기가 안 적혀 원천세 일정은 만들지 않음');
  var payer = wht === '매월' || wht === '반기' || staff > 0;
  if (payer) {
    add('지급명세서 제출(근로·퇴직·사업)', (Y - 1) + '년 지급분', Y + '-03-10', '소득세법 §164①(근로·퇴직·원천징수대상 사업소득은 다음 연도 3월 10일 — 이자·배당·기타소득은 2월 말일)');
    notes.push('원천징수대상 사업소득·기타소득(인적용역)을 주면 간이지급명세서를 매월(다음 달 말일, 소득세법 §164의3①2·3호) — 지급이 있을 때 진행판에 직접');
  }
  if (staff > 0) { // 근로소득(상용) 간이지급명세서 — 2027.1.1 지급분부터 매월(§164의3① 1호 개정 시행일), 2026년 지급분까지 반기
    [Y - 1, Y].forEach(function (py) {
      if (py >= 2027) {
        for (var k = 1; k <= 12; k++) add('간이지급명세서(근로)', py + '-' + bkcal_pad_(k) + '월 지급분', bkcal_eom_(py, k + 1), '소득세법 §164의3①1호(지급일이 속하는 달의 다음 달 말일 — 2027.1.1 지급분부터) · 2027년 지급분은 반기로 내도 가산세 없음(§81의11③1호, 반기 납부자는 2028년까지)');
      } else {
        add('간이지급명세서(근로)', py + '-상반기 지급분', py + '-07-31', '소득세법 §164의3①(근로소득 매월 제출은 2027.1.1 시행 — 2026.7.1 시행판 [시행일] 주석: 1호 개정부분 시행 전) · 그 전 지급분은 반기 마지막 달의 다음 달 말일(별지 제24호의4서식(1) 작성방법 2)');
        add('간이지급명세서(근로)', py + '-하반기 지급분', (py + 1) + '-01-31', '소득세법 §164의3①(근로소득 매월 제출은 2027.1.1 시행 — 2026.7.1 시행판 [시행일] 주석: 1호 개정부분 시행 전) · 그 전 지급분은 반기 마지막 달의 다음 달 말일(별지 제24호의4서식(1) 작성방법 2)');
      }
    });
  }
  if (staff > 0) { // [2026-12-04 4대보험 둘째] 해마다 보수총액 — 고용·산재(공단)·건강(건강보험공단)
    // [2026-12-30] 해마다 신고는 2026년 보수분(2027년 3월 15일)이 끝 — 법률 제21472호(2026.3.17. 공포, 2027.1.1. 시행)가 §16의10①을 「매월 공단에 신고」로 바꿈. 법제처 원문으로 확인:
    //  옛 §16의10① 「전년도에 … 지급한 보수총액 등을 매년 3월 15일까지」 / 부칙 제2조 「제16조의10의 개정규정에도 불구하고 사업주는 2026년에 근로자에게 지급한 보수총액을 2027년 3월 15일까지」
    //  새 §16의10① 매월 신고의 기한은 대통령령에 맡김 — 2026-12-30까지 그 시행령이 공포되지 않아(지금 판 2025.12.23. §19의7은 옛 규정) 날짜 줄을 만들지 않고 알림만 띄운다
    //  [2027-01-01] 시행령 §19의7 공포 확인 — 지급한 달의 다음 달 말일(일용 다음 달 15일), 간이지급명세서를 내면 신고로 봄. 다달이 내는 간이지급명세서가 대신하므로 줄을 따로 만들지 않는다
    //  그대로인 것: 퇴사 다음 달 15일(§16의10④) · 건설업(건설장비운영업 빼고)·벌목업 확정보험료 3월 31일(§16의2②·§19①, 시행령 §19의2) · 예술인 보수총액 3월 15일(새 §48의2④)
    if (Y <= 2027) add('고용·산재 보수총액 신고', (Y - 1) + '년 보수', Y + '-03-15', '고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 ' + (Y === 2027 ? '부칙(제21472호) 제2조(2026년에 근로자에게 지급한 보수총액을 2027년 3월 15일까지) — 해마다 하는 신고는 이번이 끝, 2027년 보수부터 매월 신고(§16의10①)' : '§16의10①(전년도에 지급한 보수총액 등을 매년 3월 15일까지)'));
    if (Y >= 2027) notes.push('고용·산재 보수 신고 — ' + (Y > 2027 ? '근로자 보수총액 3월 15일 신고는 2026년 보수분으로 끝나 만들지 않음. ' : '') + '2027년 보수부터 근로자 월 보수를 매월 신고(징수법 §16의10①), 기한은 보수를 지급한 달의 다음 달 말일(일용은 다음 달 15일), 간이지급명세서를 세무서에 내면 신고한 것으로 봄(②·시행령 §19의7) · 예술인은 계속 3월 15일 보수총액 신고(§48의2④) — 있으면 진행판에 직접');
    add('건강보험 보수총액 통보', (Y - 1) + '년 보수', Y + '-03-31', '국민건강보험법 시행령 §35①(매년 3월 31일까지 전년도 보수의 총액) · ③ 간이지급명세서를 낸 경우 통보한 것으로 봄 — 다만 간이지급명세서의 누락·오류로 공단이 보수월액 산정에 필요한 사항을 확인할 수 없으면 통보해야 함(③ 단서)');
  }

  // 종합소득세(개인)
  if (indiv && inc !== '해당 없음' && inc !== '법인세') {
    add('종합소득세 확정신고(+개인지방소득세)', (Y - 1) + '년 귀속', Y + (seong ? '-06-30' : '-05-31'), (seong ? '소득세법 §70의2②(성실신고확인 — 5월 1일~6월 30일)' : '소득세법 §70①(다음 연도 5월 1일~31일)') + ' · 개인지방소득세도 같은 날(지방세법 §95①)');
    add('종합소득세 중간예납(고지서)', Y + '-1~6월', Y + '-11-30', '소득세법 §65①(11월 30일까지 징수, 고지서는 11월 1~15일) · 중간예납기준액이 없는 복식부기의무자는 추계액 신고(§65⑤)');
  }
  // 법인세(영리·비영리 법인, 법인으로 보는 단체)
  if (corp) {
    var fe = parseInt(String(o.fiscalEnd || '').replace(/\D/g, ''), 10);
    if (!(fe >= 1 && fe <= 12)) { fe = 12; notes.push('결산월이 안 적혀 12월로 보고 만듦'); }
    var fyLabel = function (yEnd) { return fe === 12 ? yEnd + '년 사업연도' : (yEnd - 1) + '.' + (fe + 1) + '~' + yEnd + '.' + fe + ' 사업연도'; };
    var npo = entity !== '영리법인' ? ' · 비영리는 수익사업이 있을 때' : '';
    for (var yEnd = Y - 2; yEnd <= Y + 1; yEnd++) { // 결산월이 12월이 아니면 다음 해에 끝나는 사업연도의 중간예납이 올해 올 수 있음
      add('법인세 신고', fyLabel(yEnd), bkcal_eom_(yEnd, fe + (seong ? 4 : 3)), '법인세법 §60①(사업연도 종료일이 속하는 달의 말일부터 3개월' + (seong ? ', 성실신고확인서를 내면 4개월' : '') + ')' + npo);
      add('법인지방소득세 신고', fyLabel(yEnd), bkcal_eom_(yEnd, fe + (seong ? 5 : 4)), '지방세법 §103의23①(종료일이 속하는 달의 말일부터 4개월' + (seong ? ', 성실신고확인 5개월' : '') + ')' + npo);
      // 중간예납 — 그 사업연도 개시일부터 6개월(중간예납기간) 뒤 2개월 이내
      add('법인세 중간예납', fyLabel(yEnd) + ' 상반기', bkcal_eom_(yEnd - 1, fe + 8), '법인세법 §63②③(개시일부터 6개월이 되는 날 뒤 2개월 이내) · 새로 세운 법인의 첫 사업연도, 직전 사업연도 중소기업으로 계산액 50만원 미만이면 의무 없음(§63①2호)');
    }
  }
  // [2026-12-04 기장 파 비영리] 기부금영수증 발급합계표 — 기부금영수증을 발급한 단체만(전자기부금영수증만 발급했으면 안 냄)
  //  고유번호 단체(거주자로 보는 단체) 소득세법 §160의3③ 다음 연도 6월 30일 / 비영리법인·법인으로 보는 단체 법인세법 §112의2③ 종료일이 속하는 달의 말일부터 6개월
  //  공익법인 해마다 의무 — 상증법 §50의3①(결산서류등 공시)·§48⑤·시행령 §41①(출연재산 보고서)·§50①②·시행령 §43⑥(세무확인 결과 보고)·§50③·시행령 §43⑦(감사보고서 제출): 모두 과세기간·사업연도 종료일부터 4개월 이내
  var isNpo = !indiv && entity !== '영리법인';
  var fe2 = parseInt(String(o.fiscalEnd || '').replace(/\D/g, ''), 10); if (!(fe2 >= 1 && fe2 <= 12)) fe2 = 12;
  var fy2 = function (yEnd) { return fe2 === 12 || group ? yEnd + '년' + (group ? '' : ' 사업연도') : (yEnd - 1) + '.' + (fe2 + 1) + '~' + yEnd + '.' + fe2 + ' 사업연도'; };
  if (o.kind === '비영리' && indiv) notes.push('갈래가 「비영리」인데 사업자 종류가 개인사업자로 되어 있어 기부금영수증·공익법인 줄을 못 만듦 — 대장에서 고유번호 단체·비영리법인 등으로 고치세요');
  if (isNpo && (o.kind === '비영리' || o.publicInterest === '공익법인')) { // 갈래 「비영리」 또는 공익법인 표시가 있는 단체만(기부금을 받는 단체) — 일반 고유번호 단체(관리단·동호회)까지 줄을 만들지 않음
    if (group) add('기부금영수증 발급합계표 제출', (Y - 1) + '년 발급분', Y + '-06-30', '소득세법 §160의3③(다음 연도 6월 30일 — 기부금영수증을 발급한 단체만, 전자기부금영수증만 발급했으면 안 냄)');
    else for (var yE = Y - 1; yE <= Y; yE++) add('기부금영수증 발급합계표 제출', fy2(yE) + ' 발급분', bkcal_eom_(yE, fe2 + 6), '법인세법 §112의2③(사업연도 종료일이 속하는 달의 말일부터 6개월 — 기부금영수증을 발급한 법인만, 전자기부금영수증만 발급했으면 안 냄)');
  }
  if (o.publicInterest === '공익법인') {
    var feP = group ? 12 : fe2, tail = ' · 해당 여부는 이 줄 「판정」(판정 묶음 「공익법인의무」) — 해당 없으면 단계 「해당 없음」';
    for (var yP = Y - 1; yP <= Y; yP++) {
      var dP = bkcal_eom_(yP, feP + 4), lab = fy2(yP);
      add('공익법인 결산서류등 공시', lab, dP, '상증법 §50의3①(종료일부터 4개월 이내 국세청 홈페이지 공시 — 종교 보급 사업은 빼고(시행령 §43의5①), 총자산 5억 미만·수입+출연 3억 미만은 간편서식(§43의5②))' + tail);
      add('공익법인 출연재산 보고서 제출', lab, dP, '상증법 §48⑤·시행령 §41①(재산을 출연받은 해 — 종료일부터 4개월 이내 관할 세무서장)' + tail);
      add('공익법인 세무확인 결과 보고', lab, dP, '상증법 §50①②·시행령 §43⑥(외부전문가 2명 이상 세무확인 — 종료일부터 4개월 이내 보고, 총자산 5억 미만 등은 면제 §43②)' + tail);
      add('공익법인 감사보고서 제출', lab, dP, '상증법 §50③·시행령 §43⑦(회계감사 대상 — 직전 총자산 100억·수입+출연 50억·출연 20억 가운데 하나 이상, §43③ — 종료일부터 4개월 이내)' + tail);
    }
  }
  // [2026-12-04 기장 하] 「신고만」(장부 없이 추계·간편장부 신고)·「조정만」(자기기장 회사의 세무조정) — 그 해 신고 줄만. 부가세·원천세는 맡지 않으므로 만들지 않음
  if (o.kind === '신고만' || o.kind === '조정만') {
    var keepRe = /^(종합소득세 확정신고|법인세 신고|법인지방소득세 신고|사업장현황신고|기부금영수증|공익법인)/, n0 = items.length;
    items = items.filter(function (x) { return keepRe.test(x.tax); });
    if (n0 > items.length) notes.push('갈래 「' + o.kind + '」 — 부가세·원천세·중간예납 등 ' + (n0 - items.length) + '줄은 맡지 않아 만들지 않음(맡으시면 대장 갈래를 「기장」으로)');
  }
  return { items: items, notes: notes };
}

// ---- 진행판 탭 ----
function bkcal_tab_(book) {
  var sh = bk_tab_(book.ss, '진행판', BKCAL_HEAD_, [150, 70, 130, 190, 150, 90, 90, 360, 90, 220, 200, 90, 70, 120, 110, 300, 300, 110, 110, 130, 220, 300, 90, 110]);
  // [2026.12.03] 셋째 묶음(서류 읽기)으로 칸이 늘었다 — 머리줄이 지금 칸과 다르면(예전 진행판) 머리줄만 다시 씀(줄 값은 그대로)
  var hr = sh.getRange(1, 1, 1, BKCAL_HEAD_.length), hv = hr.getDisplayValues()[0];
  if (hv.join('|') !== BKCAL_HEAD_.join('|')) hr.setValues([BKCAL_HEAD_]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
  return sh;
}
function bkcal_rows_(book) { return bk_readTab_(bkcal_tab_(book), BKCAL_KEYS_).filter(function (x) { return x.key; }); }
function bkcal_put_(sh, at, x) { sh.getRange(at, 1, 1, BKCAL_KEYS_.length).setNumberFormat('@').setValues([BKCAL_KEYS_.map(function (k) { return bk_safe_(x[k] == null ? '' : String(x[k])); })]); }
// 장부가 아직 없으면 만들지 않는다(브리핑·이음챗·대시보드는 읽기만)
function bkcal_bookIfAny_() { return PropertiesService.getScriptProperties().getProperty('BK_SHEET_ID') ? bk_book_() : null; }

// 그 해 일정 만들기 — 이미 있는 줄(단계·자료·메모)은 그대로, 새 줄만 더함. 해임·보류 거래처는 뺌
function bkcal_make_(body) {
  var Y = parseInt(body && body.year, 10) || +bk_today_().slice(0, 4), only = bk_str_(body && body.id, 20);
  if (Y < 2020 || Y > 2100) return { ok: false, error: '해를 2026 모양으로' };
  return withLock_(30000, function () {
    var book = bk_book_(), sh = bkcal_tab_(book), have = {}, list = bkcal_rows_(book), today = bk_today_();
    list.forEach(function (x) { have[x.key] = 1; });
    var rows = bk_rows_(book).filter(function (o) { return (o.status || '진행') === '진행' && (!only || o.id === only); });
    var added = 0, past = 0, perClient = [], next = sh.getLastRow() + 1;
    rows.forEach(function (o) {
      var r = bkcal_rules_(o, Y), n = 0;
      r.items.forEach(function (it) {
        var key = o.id + '|' + it.tax + '|' + it.period; if (have[key]) return;
        var rl = bkcal_roll_(it.raw);
        if (rl.ymd < today && !(body && body.past)) { past++; return; } // 이미 지난 기한은 만들지 않음(그 사이 위하고에서 끝난 일을 「기한 지남」으로 쌓지 않게)
        bkcal_put_(sh, next++, { key: key, bid: o.id, name: o.name, tax: it.tax, period: it.period, due: rl.ymd, rawDue: it.raw,
          basis: it.basis + (rl.moved ? ' → 토·일·공휴일이라 ' + rl.ymd.slice(5) + '(' + (/보수총액/.test(it.tax) ? '민법 §161' : '국세기본법 §5①' + (/지방소득세/.test(it.tax) ? '·지방세기본법 §24①' : '')) + ')' : '') + (Y > 2027 ? ' · 공휴일 목록이 2027년까지라 그 뒤 공휴일은 못 셈' : ''),
          stage: '', docs: '', memo: '', updated: today, by: String(body.by || '세무사님') });
        have[key] = 1; n++; added++;
      });
      perClient.push({ id: o.id, name: o.name, added: n, total: r.items.length, notes: r.notes });
    });
    return { ok: true, year: Y, added: added, past: past, clients: perClient };
  });
}
// 진행판 목록 — 기간(from~to)·거래처·끝난 것 빼기
function bkcal_list_(body) {
  var book = bk_book_(), from = bk_str_(body && body.from, 10), to = bk_str_(body && body.to, 10), only = bk_str_(body && body.id, 20), open = !!(body && body.openOnly);
  var list = bkcal_rows_(book).filter(function (x) {
    if (only && x.bid !== only) return false;
    if (from && x.due < from) return false;
    if (to && x.due > to) return false;
    if (open && BKCAL_DONE_.indexOf(x.stage) !== -1) return false;
    return true;
  }), cmap = {}; // [2026-12-04 위하고 심층] 위하고 순서표 단계 수(BookkeepWehago.js) — 거래처 칸으로 거르는 단계가 있어 대장을 같이 봄
  if (typeof bkwh_count_ === 'function') { try { bk_rows_(book).forEach(function (o) { cmap[o.id] = o; }); } catch (e) {} }
  list = list.map(function (x) { delete x._row; x.needsDocs = bkcal_needsDocs_(x.tax); x.flowN = typeof bkwh_count_ === 'function' ? bkwh_count_(x, cmap[x.bid] || {}) : 0; return x; })
    .sort(function (a, b) { return String(a.due).localeCompare(String(b.due)) || String(a.name).localeCompare(String(b.name)); });
  return { ok: true, rows: list, stages: BKCAL_STAGES_, url: book.url, today: bk_today_() };
}
// 한 줄 고치기 — 단계·받은 자료·메모
// [2026-12-24] 세액 칸 — 손으로 적으신 값(적은 이 = 세무사님)은 서류·위하고가 읽은 값이 덮지 않는다. 읽은 값은 「서류 세액」에 따로 두고, 다르면 검토 칸에 알린다
function bkcal_amtIn_(x, v) {
  x.amtDoc = String(v);
  if (x.amtBy !== '세무사님') { x.amt = String(v); return; }
}
function bkcal_amtFlag_(x) {
  if (x.amtBy !== '세무사님' || x.amtDoc === '' || x.amtDoc == null || Number(x.amtDoc) === Number(x.amt)) return '';
  return x.name + ' ' + x.period + ' ' + x.tax + ' — 적으신 세액 ' + Number(x.amt).toLocaleString('ko-KR') + '원, 서류에는 ' + Number(x.amtDoc).toLocaleString('ko-KR') + '원';
}
function bkcal_amtCheck_(check, x) { // 검토 칸의 옛 「서류에는」 줄을 걷고 지금 값으로 다시
  var parts = String(check || '').split(' / ').filter(function (s) { return s && s.indexOf('— 적으신 세액') === -1; }), f = bkcal_amtFlag_(x);
  if (f) parts.push(f);
  return parts.join(' / ').slice(0, 1000);
}
function bkcal_set_(body) {
  var key = bk_str_(body && body.key, 200);
  return withLock_(15000, function () {
    var book = bk_book_(), sh = bkcal_tab_(book), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0];
    if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
    if (body.stage !== undefined) { var s = bk_str_(body.stage, 20); if (BKCAL_STAGES_.indexOf(s) === -1) return { ok: false, error: '단계는 ' + BKCAL_STAGES_.filter(Boolean).join('·') + ' 가운데서' }; x.stage = s; }
    if (body.amt !== undefined) {
      var am = String(body.amt == null ? '' : body.amt).replace(/[,\s원]/g, ''), nx = String(body.by || '') === '넥스';
      if (am !== '' && !/^-?\d+$/.test(am)) return { ok: false, error: '세액은 숫자로 적어 주세요(환급은 앞에 -)' };
      if (nx && x.amtBy === '세무사님') return { ok: false, error: '세무사님이 직접 적으신 세액(' + x.amt + '원)이라 바꾸지 않았습니다. 다른 값이 맞아 보이면 근거와 함께 말씀드리세요', 적으신세액: x.amt };
      if (am === '') { x.amtBy = ''; x.amt = x.amtDoc == null ? '' : String(x.amtDoc); } // 비우면 서류에서 읽은 값으로
      else { if (!x.amtBy && String(x.amt || '') !== '' && String(x.amtDoc || '') === '') x.amtDoc = String(x.amt); x.amt = am; x.amtBy = nx ? '넥스' : '세무사님'; }
      x.check = bkcal_amtCheck_(x.check, x);
      if (typeof bkvat_mergeFlag_ === 'function') x.check = bkvat_mergeFlag_(x.check, bkvat_compare_(x), x);
    }
    if (body.docs !== undefined) x.docs = bk_str_(body.docs, 1000);
    if (body.memo !== undefined) x.memo = bk_str_(body.memo, 1000);
    x.updated = bk_today_(); x.by = String(body.by || '세무사님');
    var at = x._row; delete x._row; bkcal_put_(sh, at, x);
    return { ok: true, row: x };
  });
}

// ---- 자료 요청 글 초안(㉥ 처음엔 초안까지 — 세무사님이 이음챗에서 보내심) ----
// 받을 것은 드라이브 정기-기장대행/필요서류LIST·절차.txt 「홈택스에 안 잡히는 자료」 그대로, 거래처 칸에 적힌 것만
function bkcal_draft_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0]; if (!o) return { ok: false, error: '거래처가 대장에 없습니다' };
  var want = [], wht = /원천세|간이지급|지급명세서/.test(x.tax), staff = parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0;
  if (!wht) {
    want.push('사업용 통장 거래내역(엑셀 또는 PDF)' + (o.bizAccount ? ' — ' + o.bizAccount : ''));
    want.push('개인카드로 쓰신 사업 경비 내역' + (o.bizCard ? ' (사업용 카드 ' + o.bizCard + ' 외)' : ''));
    want.push('간이영수증·수기 영수증 사진');
    if (o.platforms) want.push(o.platforms + ' 정산서');
    if (o.fixedAssets && !/없/.test(o.fixedAssets)) want.push('새로 사신 차량·기계 등 계약서(있으면)');
    if (o.loans && !/없/.test(o.loans)) want.push('대출 이자 내역');
    if (o.inventory && !/없/.test(o.inventory) && /확정|종합소득|법인세/.test(x.tax)) want.push('기말 재고 금액');
  }
  if (staff > 0 || wht) want.push('이번 기간 입사·퇴사하신 분과 급여가 바뀐 분');
  var due = parseInt(String(x.due).slice(5, 7), 10) + '월 ' + parseInt(String(x.due).slice(8, 10), 10) + '일';
  var text = '[이음세무컨설팅] ' + (o.ceo ? o.ceo + ' 대표님' : o.name + ' 담당자님') + ', ' + x.period + ' ' + x.tax.replace(/\(.*?\)/g, '') + ' 준비를 위해 아래 자료를 보내 주세요(신고 기한 ' + due + ').\n'
    + want.map(function (w) { return '- ' + w; }).join('\n') + '\n이음챗 「파일 제출」·「촬영 제출」로 보내 주시면 됩니다. 이미 보내신 것은 빼셔도 됩니다.';
  var hasRoom = false; // 이음챗 방이 이미 있나 — 없으면 화면이 「방을 열면 안내 문자가 갑니다」를 먼저 여쭘
  if (o.clientId && typeof eumRows_ === 'function') { try { hasRoom = eumRows_(EUM_R_, EUM_RH_).rows.some(function (r) { return String(r.고객ID || '') === String(o.clientId); }); } catch (e) { hasRoom = false; } }
  return { ok: true, text: text, clientId: o.clientId || '', name: o.name, hasRoom: hasRoom };
}

// ---- 거래처 폴더(㉡ 정기-기장대행 아래 거래처 폴더 그대로, 안에 기간 폴더) ----
function bkcal_norm_(s) { return String(s || '').replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|\(사\)|사단법인|\(재\)|재단법인|\s|[_\-·.]/g, ''); }
function bkcal_rootFolder_() { return getOrCreateSubfolder_(DriveApp.getRootFolder(), BK_FOLDER_NAME_); }
function bkcal_clientFolder_(book, o) {
  if (o.folderId) { try { return DriveApp.getFolderById(o.folderId); } catch (e) {} }
  var root = bkcal_rootFolder_(), want = bkcal_norm_(o.name), it = root.getFolders(), hit = null;
  while (it.hasNext() && want) { var f = it.next(), n = bkcal_norm_(f.getName()); if (n && (n === want || n.indexOf(want) !== -1 || want.indexOf(n) !== -1)) { hit = f; break; } }
  if (!hit) hit = root.createFolder(String(o.name).replace(/[\\/:*?"<>|]/g, '_'));
  try { withLockStrict_(15000, function () { book.sh.getRange(o._row, BK_KEYS_.indexOf('folderId') + 1).setNumberFormat('@').setValue(hit.getId()); return true; }); } catch (e) {}
  return hit;
}
function bkcal_periodFolderName_(x) { return (String(x.period) + ' ' + String(x.tax).replace(/\(.*?\)|신고·납부|확정신고|예정신고|신고/g, '').trim() + ' 자료').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' '); }
function bkcal_folder_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0]; if (!o) return { ok: false, error: '거래처가 대장에 없습니다' };
  var cf = bkcal_clientFolder_(book, o), pf = getOrCreateSubfolder_(cf, bkcal_periodFolderName_(x));
  if (x.fid !== pf.getId()) { try { withLockStrict_(15000, function () { var sh = bkcal_tab_(book); x.fid = pf.getId(); var at = x._row; delete x._row; bkcal_put_(sh, at, x); return true; }); } catch (e) {} } // 1분 틱이 이 폴더의 새 서류를 읽게(BookkeepDocs.js)
  return { ok: true, url: pf.getUrl(), folderId: pf.getId(), clientFolderUrl: cf.getUrl(), name: pf.getName() };
}

// ---- 이음챗으로 받은 파일 — 진행 사건이 없는 기장 거래처 고객이면 그 거래처 폴더의 자료 받을 기간 폴더로 ----
// EumChat.js eumUpload_가 부름(사건이 하나면 그 사건이 먼저 — 여기는 사건이 없을 때만). 못 찾으면 null → 예전처럼 「1 상담사건/이음챗」.
function bkcal_eumTarget_(clientId) {
  clientId = String(clientId || ''); if (!clientId) return null;
  var c = CacheService.getScriptCache(), ck = 'bkcal_eum_' + clientId, hit = c.get(ck);
  if (hit === '-') return null;
  var book = bkcal_bookIfAny_(); if (!book) { c.put(ck, '-', 600); return null; }
  var o = bk_rows_(book).filter(function (r) { return r.clientId === clientId && (r.status || '진행') === '진행'; })[0];
  if (!o) { c.put(ck, '-', 600); return null; }
  return bkcal_eumTargetOf_(book, o);
}
// [2026-12-08 기장대행 × 이음챗] 거래처 한 곳의 「자료 받을 기간 폴더」 — 고객 방(위)과 관계자 방(BookkeepEum.js)이 같이 씀
function bkcal_eumTargetOf_(book, o) {
  var today = bk_today_(), back = bkcal_ymd_(+today.slice(0, 4), +today.slice(5, 7), +today.slice(8, 10) - 20);
  var x = bkcal_rows_(book).filter(function (r) { return r.bid === o.id && bkcal_needsDocs_(r.tax) && (r.stage === '' || r.stage === '자료 요청' || r.stage === '자료 받음') && r.due >= back; })
    .sort(function (a, b) { return String(a.due).localeCompare(String(b.due)); })[0];
  var cf = bkcal_clientFolder_(book, o);
  var folder = x ? getOrCreateSubfolder_(cf, bkcal_periodFolderName_(x)) : getOrCreateSubfolder_(cf, today.slice(0, 7) + ' 받은 자료');
  return { folder: folder, key: x ? x.key : '', bid: o.id, label: o.name + (x ? ' · ' + x.period + ' ' + x.tax : '') };
}
// 받은 파일을 진행판 그 줄에 적고, 단계가 비었거나 「자료 요청」이면 「자료 받음」으로
function bkcal_eumMark_(key, name) {
  if (!key) return;
  try {
    withLockStrict_(15000, function () {
      var book = bk_book_(), sh = bkcal_tab_(book), x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return false;
      var line = '이음챗 ' + bk_today_().slice(5) + ' ' + String(name || '').slice(0, 60);
      x.docs = (x.docs ? x.docs + ' / ' : '') + line; x.docs = x.docs.slice(-1000);
      if (x.stage === '' || x.stage === '자료 요청') x.stage = '자료 받음';
      x.updated = bk_today_(); x.by = '이음챗';
      var at = x._row; delete x._row; bkcal_put_(sh, at, x); return true;
    });
  } catch (e) { try { console.error('진행판 받은 자료 적기: ' + (e && e.message || e)); } catch (e2) {} }
}

// ---- 아침 브리핑 한 묶음 — 이번 주 기한·자료 안 온 곳·기한 지난 것(장부가 없으면 조용히) ----
function bkcal_brief_(today) {
  var book = bkcal_bookIfAny_(); if (!book) return { head: '📒 기장', lines: [], n: 0, quiet: true };
  var made = bkcal_autoYear_(book, today);
  var p = today.split('-'), in7 = bkcal_ymd_(+p[0], +p[1], +p[2] + 7), in10 = bkcal_ymd_(+p[0], +p[1], +p[2] + 10);
  var open = bkcal_rows_(book).filter(function (x) { return BKCAL_DONE_.indexOf(x.stage) === -1; });
  var week = open.filter(function (x) { return x.due >= today && x.due <= in7; }), late = open.filter(function (x) { return x.due < today; });
  var noDocs = open.filter(function (x) { return bkcal_needsDocs_(x.tax) && (x.stage === '' || x.stage === '자료 요청') && x.due >= today && x.due <= in10; });
  var names = {}; noDocs.forEach(function (x) { names[x.name] = 1; });
  var lines = [], md = function (d) { return String(d).slice(5); };
  if (week.length) { lines.push('· 이번 주 기한 ' + week.length + '건'); week.slice(0, 6).forEach(function (x) { lines.push('   ' + md(x.due) + ' ' + x.name + ' — ' + x.tax + ' (' + (x.stage || '시작 전') + ')'); }); if (week.length > 6) lines.push('   … 그 밖 ' + (week.length - 6) + '건'); }
  if (noDocs.length) lines.push('· 자료 안 온 곳 ' + Object.keys(names).length + '곳: ' + Object.keys(names).slice(0, 8).join(', '));
  if (late.length) { lines.push('· ⚠ 기한 지났는데 안 끝난 것 ' + late.length + '건'); late.slice(0, 4).forEach(function (x) { lines.push('   ' + md(x.due) + ' ' + x.name + ' — ' + x.tax); }); }
  try { if (typeof wkbBriefLines_ === 'function') wkbBriefLines_().forEach(function (l) { lines.push(l); }); } catch (e) {} // [2026-12-05] 위하고 새 공지(WehagoKb.js)
  if (made && made.added) lines.unshift('· 새해 일정 ' + made.added + '줄을 저절로 만들었습니다(' + made.year + '년 — 신고만 고객도 같은 고객으로 다시 부름)');
  var n = week.length + late.length;
  return { head: '📒 기장' + (n ? ' ' + n + '건' : ''), lines: lines, n: n, quiet: !lines.length };
}
// [2026-12-04 기장 하] 해마다 사건을 새로 만들지 않고 같은 거래처를 다시 부름 — 아침 브리핑 때 그 해 일정이 아직 안 만들어졌으면 한 번 만든다
//  (진행판을 한 번이라도 쓴 뒤에만, 해마다 한 번 — 세무사님이 지우신 줄이 날마다 되살아나지 않게)
function bkcal_autoYear_(book, today) {
  var Y = +String(today).slice(0, 4), pr = PropertiesService.getScriptProperties();
  if (pr.getProperty('BKCAL_AUTO_Y') === String(Y)) return null;
  var rows = bkcal_rows_(book); if (!rows.length) return null;
  var r = null; try { r = bkcal_make_({ year: Y, by: 'GAS(새해 저절로)' }); } catch (e) { return null; } // 잠금이 바쁘면 다음 날 다시
  if (r && r.ok) pr.setProperty('BKCAL_AUTO_Y', String(Y));
  return r && r.ok ? r : null;
}
// ---- 대시보드 카드 — 며칠 안 기한(끝난 것 빼고) ----
function bkcal_soon_(body) {
  var book = bkcal_bookIfAny_(); if (!book) return { ok: true, none: true, rows: [] };
  var days = Math.max(0, Math.min(90, parseInt(body && body.days, 10) || 14)), today = bk_today_(), p = today.split('-'), to = bkcal_ymd_(+p[0], +p[1], +p[2] + days);
  var rows = bkcal_rows_(book).filter(function (x) { return BKCAL_DONE_.indexOf(x.stage) === -1 && x.due <= to; })
    .map(function (x) { return { key: x.key, bid: x.bid, name: x.name, tax: x.tax, period: x.period, due: x.due, stage: x.stage, late: x.due < today }; })
    .sort(function (a, b) { return String(a.due).localeCompare(String(b.due)); });
  return { ok: true, rows: rows, today: today };
}
