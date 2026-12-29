// [2026-12-03] 기장 A 자·차·카 — 계획서 5-2절(총괄관리자/_기록/기장조정_위하고_계획서_20261203.html, 세무사님 「권장대로, 커푸배」 → 「계속」)
//  자 사업자의 일생 — 창업(사업자등록·창업 감면 판정) → 등록사항 변경 → 휴업·폐업(폐업 부가세 확정신고·지급명세서·폐업한 해 종소세)을 진행판 줄로
//  차 민원증명·금융기관 제출 묶음 — 용도별 묶음표(장부 시트 탭 「증명 묶음표」, 세무사님이 고쳐 쓰심) → 진행판 한 줄 → 거래처 폴더에 받은 증명을 묶어 이음챗으로(보내기는 세무사님)
//  카 세무서 자료요구(환급 뒤 해명 등) — 받은 날·기한·낼 자료를 진행판 한 줄로. 업무유형 「해명자료」·서식 해명자료_부가/소득/법인과 같은 일
//  기한·근거 조문은 2026-12-03 업무관리자/법령 읽기용 원문으로 확인:
//   부가가치세법 §8①(사업 개시일부터 20일 이내 사업자등록 신청, 개시 전에도 가능) · §8⑧(휴업·폐업·등록사항 변경은 지체 없이 신고)
//   §5③(폐업 과세기간 = 개시일~폐업일) · §49①(폐업하면 폐업일이 속한 달의 다음 달 25일까지 확정신고) · §67①(간이과세자도 같음)
//   §10⑥(폐업 때 남은 자기생산·취득재화는 자기에게 공급한 것으로 봄) · §10⑨2호(사업 양도는 재화의 공급이 아님 — 요건은 시행령)
//   소득세법 §164①(지급명세서 — 휴업·폐업일이 속하는 달의 다음다음 달 말일, 일용근로는 다음 달 말일) · §70①·§70의2②(종소세 5월·성실 6월)
//   조특법 §6(창업중소기업 세액감면 — 판정 묶음 「창업감면」 JudgeMore.js judgeStartupReduction_)
//  증명 묶음표의 「신용보증기금 기한연장」은 기장 거래처 폴더에 받아 둔 신보 안내문(2025-12) 그대로,
//  은행 대출·입찰·정부지원은 기관 안내문이 아직 없어 「후보」로만 둔다(세무사님이 기관 안내문을 받으면 탭에서 고치심) — 지어내지 않음.

var BKX_KINDS_ = ['민원증명', '세무서 자료요구', '창업', '휴업', '폐업', '등록사항 변경', '기장 인수(선임)', '기장 인계(해임)', '입사(4대보험 취득)', '퇴사(4대보험 상실)', '해산(법인)', '잔여재산 확정(법인)'];
var BKCERT_HEAD_ = ['묶음', '증명·서류', '언제(조건)', '누가 떼나', '파일 찾는 말', '출처'];
var BKCERT_KEYS_ = ['bundle', 'cert', 'when', 'who', 'find', 'src'];
var BKCERT_SRC_SB_ = '신보 안내문(정기-기장대행 거래처 폴더 「신용보증기금 요구자료」 2025-12)';
var BKCERT_SRC_CAND_ = '후보 — 기관 안내문을 받으면 이 탭에서 고치세요';
var BKCERT_SEED_ = [
  ['보증기관(신용보증기금 기한연장)', '법인등기사항전부증명서', '법인일 때', '고객(인터넷등기소)', '등기', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '주주명부(주주현황)', '법인일 때', '세무사(장부)', '주주', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '당기 비교식 재무제표(표준재무제표증명)', '', '세무사(홈택스)', '재무제표|재무상태표|손익계산서', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '최근 2개년 부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '사업자등록증 사본·임대차계약서 사본', '사업장이 바뀌었을 때', '고객', '사업자등록|임대차', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '주민등록등본·임대차계약서 사본', '사는 집이 바뀌었을 때', '고객', '등본|주민등록', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '국세 납세증명서', '보증 이용 금액 합계 3억원 초과일 때', '세무사(홈택스)', '납세증명', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '4대보험 완납증명서', '보증 이용 금액 합계 3억원 초과일 때', '고객 또는 세무사(사회보험)', '완납', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '법인 인감증명서·인감도장', '법인 — 인감을 바꿨거나 갱신 보증일 때', '고객', '인감', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '대표 신분증', '본인 확인', '고객', '신분증', BKCERT_SRC_SB_],
  ['은행 대출', '부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_CAND_],
  ['은행 대출', '표준재무제표증명(법인·복식부기) 또는 소득금액증명(개인)', '', '세무사(홈택스)', '재무제표|소득금액증명', BKCERT_SRC_CAND_],
  ['은행 대출', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['은행 대출', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['입찰·조달', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['입찰·조달', '지방세 납세증명서', '', '고객(위택스·주민센터)', '지방세', BKCERT_SRC_CAND_],
  ['입찰·조달', '4대보험 완납증명서', '', '고객 또는 세무사(사회보험)', '완납', BKCERT_SRC_CAND_],
  ['입찰·조달', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['정부지원사업', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['정부지원사업', '부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_CAND_],
  ['정부지원사업', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['정부지원사업', '지방세 납세증명서', '', '고객(위택스·주민센터)', '지방세', BKCERT_SRC_CAND_]
];

// ---- 증명 묶음표 탭 ----
function bkcert_tab_(book) {
  var sh = bk_tab_(book.ss, '증명 묶음표', BKCERT_HEAD_, [210, 260, 220, 150, 170, 330]);
  if (sh.getLastRow() < 2) sh.getRange(2, 1, BKCERT_SEED_.length, BKCERT_HEAD_.length).setNumberFormat('@').setValues(BKCERT_SEED_);
  return sh;
}
function bkcert_rows_(book) { return bk_readTab_(bkcert_tab_(book), BKCERT_KEYS_).filter(function (x) { return x.bundle && x.cert; }); }
function bkcert_bundles_(book) {
  var out = [], idx = {};
  bkcert_rows_(book).forEach(function (x) { if (idx[x.bundle] == null) { idx[x.bundle] = out.length; out.push({ name: x.bundle, items: [] }); } out[idx[x.bundle]].items.push({ cert: x.cert, when: x.when, who: x.who, find: x.find, src: x.src }); });
  out.forEach(function (b) { b.candidate = b.items.every(function (i) { return /^후보/.test(i.src); }); });
  return out;
}
function bkcert_list_(body) { var book = bk_book_(), gid = ''; try { gid = '#gid=' + bkcert_tab_(book).getSheetId(); } catch (e) { gid = ''; } return { ok: true, bundles: bkcert_bundles_(book), url: book.url + gid }; }

// 고객 이음챗 글에서 「○○ 제출용」 같은 말 → 묶음 이름(0원, 글자만 봄). 봇 알림에 한 줄 덧붙일 때만 씀 — 고객에게 저절로 나가는 말 없음
function bkcert_guess_(text) {
  var t = String(text || '');
  if (!/제출|서류|증명|떼|발급|필요/.test(t)) return '';
  if (/신용보증|신보|기술보증|기보|보증\s*(기한|연장|갱신)|신용보증재단|보증재단/.test(t)) return '보증기관(신용보증기금 기한연장)';
  if (/입찰|조달|나라장터|적격\s*심사/.test(t)) return '입찰·조달';
  if (/지원\s*사업|정책\s*자금|바우처|소상공인|중진공|지원금/.test(t)) return '정부지원사업';
  if (/대출|은행|여신|기한\s*연장/.test(t)) return '은행 대출';
  return '';
}

// ---- 날짜 ----
function bkx_add_(ymd, days) { var p = String(ymd).split('-'); return bkcal_ymd_(+p[0], +p[1], +p[2] + days); }
function bkx_nextM25_(ymd) { var p = String(ymd).split('-'); return bkcal_ymd_(+p[0], +p[1] + 1, 25); }
function bkx_okDate_(v) { var s = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }

// 종류마다 만들 줄 — { items:[{tax, period, raw, roll, basis, memo}], notes } 또는 { error }
function bkx_items_(kind, o, b, book) {
  var items = [], notes = [], today = bk_today_(), d = bkx_okDate_(b.date);
  var indiv = (o.entity || '개인사업자') === '개인사업자', simple = /간이/.test(o.vatType || ''), exempt = /면세/.test(o.vatType || '');
  var staff = parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0;
  function add(tax, period, raw, basis, memo, roll, rollLaw) { items.push({ tax: tax, period: period, raw: raw, basis: basis, memo: memo || '', roll: roll !== false, rollLaw: rollLaw || '' }); }
  if (kind === '민원증명') {
    var name = bk_str_(b.bundle, 80); if (!name) return { error: '어느 묶음인지 고르세요' };
    var bd = bkcert_bundles_(book).filter(function (x) { return x.name === name; })[0];
    if (!bd) return { error: '증명 묶음표에 「' + name + '」이 없습니다' };
    var due = bkx_okDate_(b.due) || bkx_add_(today, 7);
    var corp = !indiv;
    var list = bd.items.filter(function (i) { return corp || !/^법인/.test(i.when); }).map(function (i) { return i.cert + (i.when ? '(' + i.when + ')' : ''); });
    add('민원증명 — ' + name, '요청 ' + (d || today), due, (bkx_okDate_(b.due) ? '고객이 기관에 낼 날' : '낼 날을 안 적어 1주 뒤로 잡음') + ' · 묶음표 출처: ' + (bd.candidate ? BKCERT_SRC_CAND_ : bd.items[0].src),
      '필요: ' + list.join(' · ') + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), false);
    if (bd.candidate) notes.push('「' + name + '」 묶음은 기관 안내문을 받기 전 후보입니다 — 안내문을 받으면 장부 시트 「증명 묶음표」 탭에서 고치세요');
  } else if (kind === '세무서 자료요구') {
    var what = bk_str_(b.what, 80); if (!what) return { error: '무엇에 대한 요구인지(예: 2026년 1기 부가세 환급) 적으세요' };
    var due2 = bkx_okDate_(b.due); if (!due2) return { error: '세무서 안내문의 제출 기한을 적으세요' };
    add('세무서 자료요구 — ' + what, '받음 ' + (d || today), due2, '세무서 안내문 기한(법정 기한 아님) · 업무유형 「해명자료」 · 서식 해명자료_부가/소득/법인',
      (b.need ? '낼 자료: ' + bk_str_(b.need, 600) : '낼 자료: 안내문을 보고 적으세요') + ' · 통장 합치기·매입 대조는 금융거래·위하고 엑셀 그대로', false);
  } else if (kind === '창업') {
    if (!d) return { error: '사업 개시일(법인은 설립등기일)을 적으세요' };
    add('사업자등록 신청', '창업 ' + d, bkx_add_(d, 20), '부가가치세법 §8①(사업 개시일부터 20일 이내 — 개시 전에도 신청 가능) · 관청 서식 사업자등록신청서(개인)·법인설립신고및사업자등록신청서');
    add('창업중소기업 감면 판정', '창업 ' + d, d, '조특법 §6 — 진행판 「판정」 또는 넥스 판정 묶음 「창업감면」 · 감면은 과세표준신고 때 세액감면신청서(조특령 §5㉖)', '', false);
    notes.push('창업 감면은 업종(§6③)·지역·대표자 나이로 정해집니다 — 「판정」 단추로 보세요');
  } else if (kind === '휴업') {
    if (!d) return { error: '휴업일을 적으세요' };
    add('휴업 신고', '휴업 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 휴업폐업신고서', b.memo ? bk_str_(b.memo, 300) : '', false);
  } else if (kind === '등록사항 변경') {
    if (!d) return { error: '바뀐 날을 적으세요' };
    add('등록사항 변경 신고', '변경 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 사업자등록정정신고서', '바뀐 것: ' + (bk_str_(b.what, 200) || '적지 않음'), false);
  } else if (kind === '폐업') {
    if (!d) return { error: '폐업일을 적으세요' };
    var transfer = b.transfer === true || b.transfer === 'true';
    add('폐업 신고', '폐업 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 휴업폐업신고서', transfer ? '사업 양도 — 양수인 사업자등록·포괄양수도 계약서' : '', false);
    if (!exempt) add('부가가치세 확정신고(폐업' + (simple ? ', 간이' : '') + ')', '폐업 ' + d, bkx_nextM25_(d),
      (simple ? '부가가치세법 §67①' : '부가가치세법 §49①') + '(폐업일이 속한 달의 다음 달 25일) · 과세기간은 개시일~폐업일(§5③)',
      '남은 재화는 자기에게 공급한 것으로 봄(§10⑥ — 잔존재화)' + (transfer ? ' · 사업 양도로 넘긴 것은 재화의 공급이 아님(§10⑨2호·시행령 §23 — 사업장별로 그 사업에 관한 모든 권리와 의무를 포괄적으로 승계, 미수금·미지급금·사업과 직접 관련 없는 토지·건물은 빼도 됨 · 양수자가 대가를 줄 때 부가세를 대리납부(§52④)했으면 공급으로 봄)' : ''));
    else if (indiv) add('사업장현황신고', d.slice(0, 4) + '년(폐업)', (+d.slice(0, 4) + 1) + '-02-10', '소득세법 §78①(해당 과세기간 중 폐업한 사업자를 포함 — 다음 연도 2월 10일)', '면세사업자 — 폐업한 해의 업종별 수입금액');
    else notes.push('면세 법인은 사업장현황신고 대상이 아님(소득세법 §78 — 개인 사업자) — 법인세 신고로');
    if (staff > 0 || /매월|반기/.test(o.whtCycle || '')) add('지급명세서 제출(폐업)', '폐업 ' + d, bkcal_eom_(+d.slice(0, 4), +d.slice(5, 7) + 2), '소득세법 §164①(휴업·폐업일이 속하는 달의 다음다음 달 말일)', '일용근로자 지급명세서는 폐업일이 속하는 달의 다음 달 말일(§164① 단서)');
    if (indiv) {
      var Y = +d.slice(0, 4), seong = /성실/.test(o.incomeFiling || '');
      add('종합소득세 확정신고(+개인지방소득세)', Y + '년 귀속', (Y + 1) + (seong ? '-06-30' : '-05-31'), (seong ? '소득세법 §70의2②' : '소득세법 §70①') + ' — 폐업한 해 소득도 다음 해에 확정신고 · 개인지방소득세도 같은 날(지방세법 §95①)');
    } else notes.push('법인이 해산하면 「해산(법인)」(해산등기일), 잔여재산가액이 확정되면 「잔여재산 확정(법인)」으로 신고 줄을 만드세요 — 법인세법 §8①④·§84·§85');
    // 폐업일 뒤 기한인 정기 줄 — 지우지 않고 알려만 드림(세무사님이 「해당 없음」으로)
    var after = !book ? 0 : bkcal_rows_(book).filter(function (x) { return x.bid === o.id && x.due > bkx_nextM25_(d) && BKCAL_DONE_.indexOf(x.stage) === -1 && !/^(종합소득세 확정신고|민원증명|세무서 자료요구)/.test(x.tax); }).length;
    if (after) notes.push('폐업일 뒤 기한인 정기 줄 ' + after + '개 — 진행판에서 「해당 없음」으로 바꾸세요(저절로 지우지 않음). 대장의 상태도 「해임」으로');
  } else if (kind === '기장 인수(선임)') {
    // [2026-12-04 기장 타] 전 대리인에게서 넘겨받기 — 법정 기한이 아니라 세무사님이 정한 날(안 적으면 수임일 14일 뒤)
    if (!d) return { error: '수임일(맡은 날)을 적으세요' };
    var dueI = bkx_okDate_(b.due) || bkx_add_(d, 14), corpI = !indiv;
    var why = '정하신 날(법정 기한 아님)' + (bkx_okDate_(b.due) ? '' : ' — 안 적어 수임일 14일 뒤로 잡음');
    add('기장 인수 — 전 대리인 자료 받기', '수임 ' + d, dueI, why + ' · 받은 파일은 이 줄 「폴더」에',
      '받을 것: 회계프로그램 백업파일(더존·위하고 등) · 전기 재무제표·계정별 원장(기초잔액) · 고정자산·감가상각 명세 · 미결 신고 목록(아직 안 낸 신고·기한) · 받은 고지서·체납(홈택스 「납부할 세액」) · ' + (corpI ? '세무조정 유보 명세·이월결손금 · 주주명부' : '이월결손금 · 전년 종소세 신고서') + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), false);
    add('홈택스 수임동의', '수임 ' + d, d, '홈택스 세무대리인 수임 — 고객 동의(이음세무컨설팅 서식 「홈택스수임동의안내문」·이음챗 대답 초안 「홈택스 수임동의」) · 동의되면 대장 「홈택스 수임동의일」', '전 대리인의 수임이 남아 있으면 해지가 먼저인지 홈택스 화면에서 확인', false);
    add('기장 인수 — 위하고 회사·기초잔액', '수임 ' + d, dueI, why + ' · 위하고 회사코드는 대장 「위하고 회사코드」', '받은 백업·원장으로 기초잔액을 넣고 전기 재무제표와 맞댐 · 수임계약서(업무 「기장대리」)·기장료는 대장 「기장료(월)」·「CMS 자동이체」', false);
    if (!o.startDate || o.startDate > d) notes.push('대장 「수임일」이 ' + (o.startDate || '비어 있음') + ' — ' + d + '로 고치세요(저절로 안 바꿈)');
  } else if (kind === '기장 인계(해임)') {
    if (!d) return { error: '해임일(그만두는 날)을 적으세요' };
    var dueO = bkx_okDate_(b.due) || bkx_add_(d, 14), whyO = '정하신 날(법정 기한 아님)' + (bkx_okDate_(b.due) ? '' : ' — 안 적어 해임일 14일 뒤로 잡음');
    add('기장 인계 — 넘겨줄 묶음', '해임 ' + d, dueO, whyO + ' · 넘길 파일은 이 줄 「폴더」에',
      '넘길 것: 위하고 백업파일 · 결산서(재무제표)·계정별 원장 · 낸 신고서·접수증 사본 · 아직 안 끝난 신고·고지 목록(진행판) · ' + (indiv ? '이월결손금' : '세무조정 유보 명세·이월결손금') + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), false);
    add('수임 해지 통지', '해임 ' + d, d, '수임계약서 해지 조항 — 이음세무컨설팅 서식 「수임해지통지서」(사유·해지일·정산·자료 반환)', '', false);
    add('홈택스 수임 해지', '해임 ' + d, dueO, whyO + ' · 홈택스 세무대리인 수임 해지(메뉴 이름은 지금 화면에서 확인)', '', false);
    var fee = 0; try { var fr = bkfee_calc_(o, +d.slice(0, 4), d, null); fee = fr ? fr.unpaid : 0; } catch (e) { fee = 0; }
    if (fee > 0) notes.push('기장료 미수 ' + fee.toLocaleString('ko-KR') + '원(수금 기록과 맞댄 셈) — 인계 전에 정산하세요');
    var afterO = !book ? 0 : bkcal_rows_(book).filter(function (x) { return x.bid === o.id && x.due > dueO && BKCAL_DONE_.indexOf(x.stage) === -1 && !BKX_EVENT_RE_.test(x.tax); }).length;
    if (afterO) notes.push('넘긴 뒤 기한인 정기 줄 ' + afterO + '개 — 진행판에서 「해당 없음」으로 바꾸세요(저절로 지우지 않음)');
    notes.push('대장의 상태 「해임」·해임일은 세무사님이 고치세요(저절로 안 바꿈 — 고치면 이력에 「해임」 한 줄이 남음)');
  } else if (kind === '입사(4대보험 취득)' || kind === '퇴사(4대보험 상실)') {
    // [2026-12-04 4대보험 둘째] 입사·퇴사 — 4대보험 자격 신고(기간은 민법 §157 첫날 빼고·§161 토요일·공휴일이면 다음 날)
    //  국민연금법 시행규칙 §6①(취득·상실 사유가 발생한 날이 속하는 달의 다음 달 15일 — 별지 제6호·제7호) · 국민건강보험법 §8②(취득한 날부터 14일 — 시행규칙 §4② 별지 제6호)·§10②
    //  고용보험법 시행령 §7①(다음 달 15일 — 고용보험법 시행규칙 §5① 별지 제5호·제6호) · 징수법 §16의10③④(산재 근로자 고용·종료 신고 다음 달 15일)
    var who = bk_str_(b.what, 40); if (!who) return { error: '직원 이름을 적으세요' };
    if (!d) return { error: kind.indexOf('입사') === 0 ? '입사일(근로를 시작한 날)을 적으세요' : '퇴사일(마지막 근무일)을 적으세요' };
    var inS = kind.indexOf('입사') === 0, ev = inS ? d : bkx_add_(d, 1); // 상실일 = 사용관계가 끝난 날의 다음 날(국민연금법 §12①3호 · 국민건강보험법 §9①3호)
    var Y4 = +ev.slice(0, 4), M4 = +ev.slice(5, 7), m15 = bkcal_ymd_(Y4, M4 + 1, 15), d14 = bkx_add_(ev, 14), first = d14 < m15 ? d14 : m15;
    if (inS) {
      add('4대보험 취득 신고 — ' + who, '입사 ' + d, first, '국민건강보험법 §8②(자격을 취득한 날부터 14일 이내 → ' + d14 + ') · 국민연금법 시행규칙 §6①·고용보험법 시행령 §7①·징수법 §16의10③(다음 달 15일 → ' + m15 + ') — 이른 날로 잡음',
        '서식: 국민연금 사업장가입자 자격취득신고서(국민연금법 시행규칙 별지 제6호) · 건강 직장가입자 자격취득 신고서(국민건강보험법 시행규칙 별지 제6호) · 고용 피보험자격취득 신고서(고용보험법 시행규칙 별지 제5호) — 위하고 [사업장가입자자격취득신고서]에서 쓰고 [공단마감] → [공단신고]에서 국민연금·근로복지·국민건강보험공단 가운데 한 곳에 전송하면 4대보험 공통서식이라 다른 공단에도 감(성립신고가 안 된 공단은 빼고), 여러 거래처는 수임처관리 › 신고업무 › [4대보험 일괄신고], 접수는 [사회보험 접수현황](위하고 T 고객센터 「[사업장가입자자격취득신고서] 전자신고 방법」·「공단신고 시 … 한 개만 선택가능」 글) · 낼 것: 이름·주민등록번호·취득일·월 소득(보수)액·직종 · 이 달 원천세 「직원 급여」 표와 4대보험 칸에 이 직원을 더하세요' + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), true, '민법 §161');
      notes.push('신고하지 않아도 되는 사람(12-05 원문) — 국민연금: 18세 이상 60세 미만만 사업장가입자(국민연금법 §8①), 일용·1개월 미만 근로(1개월 이상 계속하며 월 8일 이상·60시간 이상이면 포함)·월 소정근로 60시간 미만 단시간근로자·소득 없는 법인 이사는 근로자 아님(시행령 §2) · 건강: 고용 기간 1개월 미만 일용근로자(국민건강보험법 §6②1호)·비상근·월 소정근로 60시간 미만 단시간근로자(시행령 §9 1호) · 고용: 월 60시간 미만 또는 주 15시간 미만(3개월 이상 계속·일용은 적용 — 고용보험법 §10①2호·시행령 §3), 65세 이후 새로 고용되면 실업급여·육아휴직 급여 제외(§10②) · 산재: 근로자 고용 신고는 월 60시간 미만 등 시행령으로 정한 사람은 하지 않을 수 있음(징수법 §16의10③ 단서) — 나이·근로시간·계약 기간은 근로계약서로 보세요');
    } else {
      add('4대보험 상실 신고 — ' + who, '퇴사 ' + d + '(상실 ' + ev + ')', first, '상실일 = 사용관계가 끝난 날의 다음 날(국민연금법 §12①3호·국민건강보험법 §9①3호) · 국민연금법 시행규칙 §6①·고용보험법 시행령 §7①·징수법 §16의10④(다음 달 15일 → ' + m15 + ') · 건강 14일(국민건강보험법 §10② 「자격을 잃은 날부터 14일 이내」·시행규칙 §4④2호 직장가입자 자격상실 신고서 → ' + d14 + ') — 이른 날로 잡음',
        '서식: 국민연금 사업장가입자 자격상실신고서(별지 제7호) · 건강 직장가입자 자격상실 신고서(시행규칙 §4④2호 별지 제8호) · 고용 피보험자격상실 신고서(별지 제6호 — 이직 사유) — 위하고 [사업장가입자격상실신고서]에서 쓰고 공단신고(한 곳에 보내면 공통서식으로 다른 공단에도 감), EDI 엑셀은 2025-09-12부터 근로복지공단 고용·산재보험 토탈서비스(total.comwel.or.kr) 양식(위하고 T 고객센터 글) · 낼 것: 상실일·그 해 보수총액·근무 개월수 · 건강 상실 신고 14일: 퇴사는 법 §9①3호(사용관계가 끝난 날의 다음 날 자격 변동)이나, 시행규칙 §4④2호가 법 §10② 자격상실 신고를 「직장가입자: 사용자가 별지 제8호서식의 직장가입자 자격상실 신고서를 공단에 제출」로 정해 사용자는 상실일부터 14일 안에 냄' + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), true, '민법 §161');
      add('중도퇴사 연말정산 — ' + who, '퇴사 ' + d, bkcal_ymd_(+d.slice(0, 4), +d.slice(5, 7) + 1, 10), '소득세법 §137①(퇴직자의 퇴직하는 달의 근로소득을 지급할 때 정산) — 퇴사한 달 급여분 원천세(다음 달 10일, §128①) A02에',
        '세액계산 › 연말정산에서 이 직원만 셈 → 결과를 그 달 원천세 「받아 옮기는 줄」 A02로 · 원천징수영수증 발급', true);
      add('퇴직금 지급 — ' + who, '퇴사 ' + d, bkx_add_(d, 14), '근로자퇴직급여 보장법 §9①(지급사유가 발생한 날부터 14일 이내 — 합의로 연장 가능) · 1년 이상 근무한 경우',
        '퇴직소득세는 원천세 「퇴직소득(A22)」 줄로 셈(소득세법 §48·§55②) · 개인형퇴직연금 계정 이전이 원칙(같은 법 §9②) — 이전하면 연금계좌로 이체(과세이연)', true, '민법 §161');
    }
  } else if (kind === '해산(법인)' || kind === '잔여재산 확정(법인)') {
    // [2026-12-04] 법인 해산·청산 — 원문 확인(2026-12-04, 법인세법 2026.7.1 시행판·시행령 2026.12.3·지방세법 2026.7.1):
    //  법인세법 §8①(사업연도 중 해산 → 개시일~해산등기일, 해산등기일 다음 날~종료일을 각각 1사업연도) · §8④1호(청산 중 잔여재산가액 확정 → 개시일~확정일)
    //  · §60①(종료일이 속하는 달의 말일부터 3개월, 성실신고확인 4개월) · §84①1호(청산소득 — 잔여재산가액확정일이 속하는 달의 말일부터 3개월, ③ 청산소득이 없어도)
    //  · §85①2호(해산등기일부터 1년이 되는 날까지 확정 안 되면 그날이 속하는 달의 말일부터 1개월 — 중간신고) · §4① 단서(비영리내국법인은 청산소득 과세 없음)
    //  · 시행령 §124③(잔여재산가액확정일 = 추심·환가처분 완료일 / 그대로 분배하면 분배 완료일) · 지방세법 §103의23①(법인지방소득세 4개월, 성실 5개월)·§103의43①(청산소득 법인지방소득세 = 법인세 확정·중간신고 기한)
    if (indiv) return { error: '개인사업자는 해산이 없습니다 — 「폐업」으로' };
    if (!d) return { error: kind === '해산(법인)' ? '해산등기일을 적으세요' : '잔여재산가액 확정일(추심·환가 완료일 또는 분배 완료일)을 적으세요' };
    var npo = /비영리|단체/.test(o.entity || ''), seong2 = /성실/.test(o.incomeFiling || '');
    var fe2 = parseInt(String(o.fiscalEnd || '').replace(/\D/g, ''), 10); if (!(fe2 >= 1 && fe2 <= 12)) fe2 = 12;
    var dy = +d.slice(0, 4), dm = +d.slice(5, 7), p2x = function (x) { return ('0' + x).slice(-2); };
    var sy = fe2 === 12 ? dy : (dm > fe2 ? dy : dy - 1), sm = fe2 === 12 ? 1 : fe2 + 1; // 그 날이 든 사업연도 개시
    var fyLab = sy + '.' + p2x(sm) + '~' + dy + '.' + p2x(dm);
    if (kind === '해산(법인)') {
      add('법인세 신고(해산 사업연도)', fyLab + '(해산 ' + d + ')', bkcal_eom_(dy, dm + (seong2 ? 4 : 3)), '법인세법 §8①1호(개시일~해산등기일이 1사업연도) · §60①(그 종료일이 속하는 달의 말일부터 3개월' + (seong2 ? ', 성실신고확인 4개월' : '') + ')', '해산등기일 다음 날부터 원래 사업연도 종료일까지는 청산 중 사업연도(§8①2호) — 정기 법인세 줄 그대로');
      add('법인지방소득세 신고(해산 사업연도)', fyLab + '(해산 ' + d + ')', bkcal_eom_(dy, dm + (seong2 ? 5 : 4)), '지방세법 §103의23①(종료일이 속하는 달의 말일부터 4개월' + (seong2 ? ', 성실 5개월' : '') + ')');
      if (!npo) {
        var oy = bkcal_ymd_(dy + 1, dm, +d.slice(8, 10)); // 해산등기일부터 1년이 되는 날(초일 불산입 — 다음 해 같은 날)
        add('청산소득 중간신고(해산 1년)', '해산 ' + d, bkcal_eom_(+oy.slice(0, 4), +oy.slice(5, 7) + 1), '법인세법 §85①2호(해산등기일부터 1년이 되는 날 ' + oy + '까지 잔여재산가액이 확정되지 않으면 그날이 속하는 달의 말일부터 1개월) · 청산소득 법인지방소득세도 같은 기한(지방세법 §103의43①)', '그 전에 잔여재산가액이 확정되면 「해당 없음」 — 확정 전에 잔여재산 일부를 나누면 나눈 날이 속하는 달의 말일부터 1개월(§85①1호)');
        notes.push('잔여재산가액이 확정되면 「잔여재산 확정(법인)」으로 청산소득 신고 줄을 만드세요(§84①1호)');
      } else notes.push('비영리내국법인은 청산소득에 법인세가 없습니다(법인세법 §4① 단서) — 각 사업연도 소득(수익사업)만');
      notes.push('해산 등기·청산인 선임은 법무사 영역 — 해산·청산종결 의사록은 의뢰인 서식에 있음');
    } else {
      add('법인세 신고(청산 사업연도)', fyLab + '(잔여재산 확정 ' + d + ')', bkcal_eom_(dy, dm + (seong2 ? 4 : 3)), '법인세법 §8④1호(개시일~잔여재산가액 확정일이 1사업연도) · §60①', '해산등기일이 같은 사업연도 안이면 개시일은 해산등기일 다음 날(§8①2호) — 계산 창에서 개시일을 고치세요');
      add('법인지방소득세 신고(청산 사업연도)', fyLab + '(잔여재산 확정 ' + d + ')', bkcal_eom_(dy, dm + (seong2 ? 5 : 4)), '지방세법 §103의23①');
      if (!npo) add('청산소득 법인세 신고', '잔여재산 확정 ' + d, bkcal_eom_(dy, dm + 3), '법인세법 §84①1호(잔여재산가액확정일이 속하는 달의 말일부터 3개월 — 청산소득이 없어도 신고, ③) · 확정일은 시행령 §124③ · 청산소득 법인지방소득세도 같은 기한(지방세법 §103의43①)', '청산소득 = 잔여재산가액 − 해산등기일 현재 자기자본 총액(§79①) — 서식 청산소득에 대한 법인세과세표준 및 세액신고서(시행령 §124①)');
      else notes.push('비영리내국법인은 청산소득에 법인세가 없습니다(법인세법 §4① 단서)');
      notes.push('청산 사업연도 뒤 정기 줄은 저절로 지우지 않습니다 — 「해당 없음」으로, 대장 상태도 「해임」으로');
    }
  } else return { error: '종류는 ' + BKX_KINDS_.join('·') + ' 가운데서' };
  return { items: items, notes: notes };
}

// 진행판에 일 더하기 — 이미 있는 줄(같은 거래처·신고·기간)은 그대로
function bkx_add_row_(body) {
  var kind = bk_str_(body && body.kind, 20), id = bk_str_(body && body.id, 20);
  if (!id) return { ok: false, error: '거래처를 고르세요' };
  return withLock_(20000, function () {
    var book = bk_book_(), o = bk_rows_(book).filter(function (r) { return r.id === id; })[0];
    if (!o) return { ok: false, error: '거래처가 대장에 없습니다' };
    var r = bkx_items_(kind, o, body || {}, book); if (r.error) return { ok: false, error: r.error };
    var sh = bkcal_tab_(book), have = {}, today = bk_today_(), next = sh.getLastRow() + 1, added = [], skip = 0;
    bkcal_rows_(book).forEach(function (x) { have[x.key] = 1; });
    r.items.forEach(function (it) {
      var key = o.id + '|' + it.tax + '|' + it.period; if (have[key]) { skip++; return; }
      var rl = it.roll ? bkcal_roll_(it.raw) : { ymd: it.raw, moved: false };
      var x = { key: key, bid: o.id, name: o.name, tax: it.tax, period: it.period, due: rl.ymd, rawDue: it.raw,
        basis: it.basis + (rl.moved ? ' → 토·일·공휴일이라 ' + rl.ymd.slice(5) + '(' + (it.rollLaw || '국세기본법 §5①') + ')' : ''), stage: '', docs: '', memo: it.memo, updated: today, by: String(body.by || '세무사님') };
      bkcal_put_(sh, next++, x); have[key] = 1; added.push(x);
    });
    return { ok: true, added: added.length, skipped: skip, rows: added, notes: r.notes };
  });
}

// ---- 증명 묶음 보내기 준비(차) — 그 줄의 기간 폴더에 넣은 증명을 묶음표 「파일 찾는 말」로 맞대어 있는 것·없는 것 ----
function bkcert_prep_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^민원증명 — /.test(x.tax)) return { ok: false, error: '민원증명 줄이 아닙니다' };
  var name = x.tax.replace(/^민원증명 — /, ''), o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var bd = bkcert_bundles_(book).filter(function (b) { return b.name === name; })[0] || { items: [] };
  var corp = (o.entity || '개인사업자') !== '개인사업자';
  var need = bd.items.filter(function (i) { return corp || !/^법인/.test(i.when); });
  var f = bkcal_folder_({ key: key }); if (!f || !f.ok) return { ok: false, error: (f && f.error) || '폴더를 열지 못했습니다' };
  var folder = DriveApp.getFolderById(f.folderId), it = folder.getFiles(), files = [];
  while (it.hasNext()) { var g = it.next(), nm = g.getName(); if (/\.(pdf|jpe?g|png|heic)$/i.test(nm) && !/^_/.test(nm)) files.push({ id: g.getId(), name: nm, url: g.getUrl() }); }
  var used = {}, found = [], missing = [];
  need.forEach(function (i) {
    var re = null; try { re = i.find ? new RegExp(i.find) : null; } catch (e) { re = null; }
    var hit = re ? files.filter(function (q) { return re.test(q.name.replace(/\s/g, '')); }) : [];
    if (hit.length) { hit.forEach(function (q) { used[q.id] = 1; }); found.push({ cert: i.cert, files: hit }); }
    else missing.push({ cert: i.cert, when: i.when, who: i.who });
  });
  var extra = files.filter(function (q) { return !used[q.id]; });
  var sendFiles = found.reduce(function (a, z) { return a.concat(z.files); }, []).concat(extra);
  var hasRoom = false;
  if (o.clientId && typeof eumRows_ === 'function') { try { hasRoom = eumRows_(EUM_R_, EUM_RH_).rows.some(function (q) { return String(q.고객ID || '') === String(o.clientId); }); } catch (e) { hasRoom = false; } }
  var text = '[이음세무컨설팅] ' + (o.ceo ? o.ceo + ' 대표님' : (o.name || x.name) + ' 담당자님') + ', ' + name.replace(/\(.*?\)/g, '') + ' 제출용 서류를 보내 드립니다.\n'
    + sendFiles.map(function (q) { return '- ' + q.name; }).join('\n')
    + (missing.length ? '\n아직 준비 중이거나 직접 준비하실 것: ' + missing.map(function (m) { return m.cert; }).join(', ') : '')
    + '\n기관 안내문에 더 적힌 서류가 있으면 알려 주세요.';
  return { ok: true, folderUrl: f.url, found: found, missing: missing, extra: extra, files: sendFiles, text: text, clientId: o.clientId || '', name: o.name || x.name, hasRoom: hasRoom };
}

// ---- 창업 감면 판정(자) — 진행판 「판정」이 부름. 판정은 판정 서버의 같은 묶음(넥스와 같은 셈), 결과 한 줄은 그 줄 메모에 ----
function bkx_judge_(body) {
  var key = bk_str_(body && body.key, 200), facts = (body && body.facts) || {};
  var book = bk_book_(), x = key ? bkcal_rows_(book).filter(function (r) { return r.key === key; })[0] : null;
  var which = (x && /^공익법인 /.test(x.tax)) || (body && body.which === '공익법인의무') ? '공익법인의무' : '창업감면'; // [2026-12-04 기장 파] 공익법인 줄은 공익법인 해마다 의무 판정
  if (which === '공익법인의무') return bkx_judgeCharity_(body, book, x, facts);
  if (body && body.prefill) {
    var o = x ? bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] : null; if (!o) return { ok: false, error: '거래처를 찾지 못했습니다' };
    var start = /^창업 (\d{4}-\d{2}-\d{2})/.exec(x.period || '');
    return { ok: true, facts: { 창업일: start ? start[1] : (o.openDate || ''), 창업형태: (o.entity || '개인사업자') === '개인사업자' ? '개인' : '법인', 업종: [o.bizType, o.bizItem].filter(String).join(' '), 중소기업: o.sme || '', 주소: o.addr || '' } };
  }
  if (typeof judgeStartupReduction_ !== 'function') return { ok: false, error: '창업 감면 판정 묶음이 이 판에 없습니다' };
  var r = judgeStartupReduction_(facts);
  if (x && body.save) {
    withLockStrict_(15000, function () {
      var sh = bkcal_tab_(book), y = bkcal_rows_(book).filter(function (q) { return q.key === key; })[0]; if (!y) return false;
      var line = '판정 ' + bk_today_().slice(5) + ': ' + (r.표시 || '') + (r.감면율 != null ? ' · 감면율 ' + r.감면율 + '%' : '') + (r.감면세액 != null ? ' · 감면세액 ' + Number(r.감면세액).toLocaleString('ko-KR') + '원' : '');
      y.memo = (line + (y.memo ? ' / ' + y.memo : '')).slice(0, 1000); y.updated = bk_today_(); y.by = '세무사님(판정)';
      if (!y.stage) y.stage = '검토';
      var at = y._row; delete y._row; bkcal_put_(sh, at, y); return true;
    });
  }
  return { ok: true, result: r };
}
// [2026-12-04 기장 파] 공익법인 해마다 의무 판정 — 판정 서버의 같은 묶음(넥스 「공익법인의무」와 같은 셈). 결과 한 줄은 같은 해 공익법인 줄 넷 메모에
function bkx_judgeCharity_(body, book, x, facts) {
  var o = x ? bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] : null;
  if (body && body.prefill) {
    if (!o) return { ok: false, error: '거래처를 찾지 못했습니다' };
    var fe = parseInt(String(o.fiscalEnd || '').replace(/\D/g, ''), 10); if (!(fe >= 1 && fe <= 12) || o.entity === '고유번호 단체') fe = 12;
    var y = /(\d{4})(년|\.\d+ 사업연도| 사업연도)/.exec(x.period || ''), yy = y ? +y[1] : +String(x.due).slice(0, 4) - 1;
    var ct = String(o.corpType || '');
    return { ok: true, which: '공익법인의무', facts: { 사업연도종료일: bkcal_eom_(yy, fe), 종교사업: /종교/.test(ct) ? '예' : '', 학교사업: /학교/.test(ct) ? '예' : '' } };
  }
  if (typeof judgeCharityAnnualDuty_ !== 'function') return { ok: false, error: '공익법인 의무 판정 묶음이 이 판에 없습니다' };
  var r = judgeCharityAnnualDuty_(facts);
  if (x && body.save) {
    withLockStrict_(15000, function () {
      var sh = bkcal_tab_(book), all = bkcal_rows_(book), today = bk_today_();
      var map = { '공익법인 결산서류등 공시': 0, '공익법인 출연재산 보고서 제출': 1, '공익법인 세무확인 결과 보고': 2, '공익법인 감사보고서 제출': 3 };
      all.filter(function (q) { return q.bid === x.bid && q.period === x.period && map[q.tax] != null; }).forEach(function (q) {
        var d = r.의무[map[q.tax]]; if (!d) return;
        var line = '판정 ' + today.slice(5) + ': ' + d.해당 + (d.방식 ? ' · ' + d.방식 : '') + (d.왜 ? ' — ' + d.왜 : '');
        q.memo = (line + (q.memo ? ' / ' + q.memo : '')).slice(0, 1000); q.updated = today; q.by = '세무사님(판정)';
        if (d.해당 === '해당 없음' && BKCAL_DONE_.indexOf(q.stage) === -1) q.stage = '해당 없음';
        else if (d.해당 === '해당' && !q.stage) q.stage = '검토';
        var at = q._row; delete q._row; bkcal_put_(sh, at, q);
      });
      return true;
    });
  }
  return { ok: true, which: '공익법인의무', result: r };
}

// ---- [2026-12-04 기장 바] 기장료 청구·미수 — 대장 「기장료(월)」·「조정료」·「CMS 자동이체」를 고객관리 수금 기록(현금영수증 훑기·홈택스 매출·손으로 적은 수금)과 맞댐 ----
//  받을 돈 = 그 해 맡은 달 수(수임일~해임일, 올해는 이번 달까지) × 기장료(월) + 조정료(종소세 5월·법인세 결산 뒤 3개월 기한이 지났으면)
//  받은 돈 = 그 고객 수금 기록 가운데 그 해 날짜이고 다른 사건(사건ID)에 묶이지 않은 것 + 내용에 기장료·조정료가 적힌 것. 부가세 따로 받는지는 세무사님 계약대로(여기서는 적힌 금액 그대로 셈)
function bkfee_num_(v) { var n = parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10); return n > 0 ? n : 0; }
function bkfee_logs_() { var r = typeof client_getConsultLogs === 'function' ? client_getConsultLogs({}) : null; return ((r && r.logs) || []).filter(function (l) { return String(l.유형 || '') === '수금'; }); }
function bkfee_calc_(o, Y, today, logs) {
  var fm = bkfee_num_(o.feeMonthly), fa = bkfee_num_(o.feeAdjust); if (!fm && !fa) return null;
  today = today || bk_today_(); var curY = +today.slice(0, 4), curM = +today.slice(5, 7);
  var sd = bkx_okDate_(o.startDate), ed = bkx_okDate_(o.endDate);
  var m1 = sd && +sd.slice(0, 4) === Y ? +sd.slice(5, 7) : (sd && +sd.slice(0, 4) > Y ? 13 : 1);
  var m2 = Y < curY ? 12 : Y === curY ? curM : 0;
  if (ed) { var ey = +ed.slice(0, 4); if (ey < Y) m2 = 0; else if (ey === Y) m2 = Math.min(m2, +ed.slice(5, 7)); }
  var months = Math.max(0, m2 - m1 + 1), owedM = months * fm;
  var adjDue = '', owedA = 0;
  if (fa) { // 「신고만」 거래처는 이 칸이 신고 수수료 — 같은 기한(종소세 5월 말·법인세 결산 뒤 3개월)에 받을 돈으로 셈
    var indiv = (o.entity || '개인사업자') === '개인사업자', fe = parseInt(String(o.fiscalEnd || '').replace(/\D/g, ''), 10); if (!(fe >= 1 && fe <= 12)) fe = 12;
    adjDue = indiv ? Y + '-05-31' : bkcal_eom_(Y, ((fe + 2) % 12) + 1); // 그 해에 오는 신고 기한 — 개인 5월 말(성실신고는 6월이어도 조정은 5월 기준), 법인 결산월 뒤 3개월 말일
    if (adjDue <= today && (!sd || sd <= adjDue) && (!ed || ed >= adjDue.slice(0, 4) + '-01-01')) owedA = fa;
  }
  logs = logs || bkfee_logs_();
  var nm = String(o.name || '').trim(), cid = String(o.clientId || '').trim();
  var got = logs.filter(function (l) {
    if (String(l.날짜 || '').slice(0, 4) !== String(Y)) return false;
    var mine = cid ? String(l.고객ID || '') === cid : (nm && String(l.고객명 || '').trim() === nm);
    if (!mine) return false;
    return !String(l.사건ID || '').trim() || /기장료|조정료|기장/.test(String(l.내용 || ''));
  }).map(function (l) { return { date: l.날짜, amt: bkfee_num_(l.금액), what: bk_str_(l.내용, 80), via: bk_str_(l.수취증빙, 20) }; })
    .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  var received = got.reduce(function (a, g) { return a + g.amt; }, 0), owed = owedM + owedA;
  return { id: o.id, name: o.name, kind: o.kind, cms: o.cms || '', feeMonthly: fm, feeAdjust: fa, months: months, from: m1 <= 12 ? m1 : 0, to: m2, owedMonthly: owedM, adjDue: adjDue, owedAdjust: owedA, adjNote: !fa || owedA ? '' : (adjDue > today ? '기한 전' : '맡기 전·그만둔 뒤 기한'), owed: owed,
    received: received, unpaid: Math.max(0, owed - received), over: Math.max(0, received - owed), paidMonths: fm ? Math.min(months, Math.floor(received / fm)) : 0, logs: got, linked: !!cid };
}
function bkfee_list_(body) {
  var book = bk_book_(), Y = parseInt(body && body.year, 10) || +bk_today_().slice(0, 4), today = bk_today_(), logs = bkfee_logs_();
  var rows = bk_rows_(book).map(function (o) { return (o.status || '진행') === '보류' ? null : bkfee_calc_(o, Y, today, logs); }).filter(Boolean)
    .sort(function (a, b) { return b.unpaid - a.unpaid || String(a.name).localeCompare(String(b.name)); });
  var sum = function (k) { return rows.reduce(function (a, r) { return a + r[k]; }, 0); };
  return { ok: true, year: Y, today: today, rows: rows, total: { owed: sum('owed'), received: sum('received'), unpaid: sum('unpaid'), clients: rows.filter(function (r) { return r.unpaid > 0; }).length },
    noFee: bk_rows_(book).filter(function (o) { return (o.status || '진행') === '진행' && !bkfee_num_(o.feeMonthly) && !bkfee_num_(o.feeAdjust); }).map(function (o) { return o.name; }) };
}
// 받은 기장료 적기 — 고객관리 수금 기록 한 줄(유형 「수금」, 내용 「기장료 ○월분」). CMS·통장 입금처럼 현금영수증 파일이 없는 수금을 손으로
function bkfee_add_(body) {
  var id = bk_str_(body && body.id, 20), amt = bkfee_num_(body && body.amount), date = bkx_okDate_(body && body.date) || bk_today_();
  if (!id) return { ok: false, error: '거래처를 고르세요' }; if (!amt) return { ok: false, error: '받은 금액을 적으세요' };
  var o = bk_rows_(bk_book_()).filter(function (r) { return r.id === id; })[0]; if (!o) return { ok: false, error: '거래처가 대장에 없습니다' };
  var what = bk_str_(body.what, 60) || '기장료', via = bk_str_(body.via, 20) || (o.cms === '사용' ? 'CMS 자동이체' : '통장 입금');
  var r = client_addConsultLog({ 고객ID: o.clientId || '', 고객명: o.name, 날짜: date, 유형: '수금', 내용: (/기장료|조정료/.test(what) ? what : '기장료 ' + what) + ' — 기장 거래처 ' + o.id, 금액: amt, 수취증빙: via, 담당자: String(body.by || '세무사님') });
  if (!r || r.success === false) return { ok: false, error: (r && r.message) || '수금 기록을 남기지 못했습니다' };
  return { ok: true, log: r.log || null, linked: !!o.clientId };
}
// 신고서를 읽을 일이 없는 줄(1분 틱 서류 읽기에서 뺌 — BookkeepDocs.js bkdoc_tick_)
var BKX_EVENT_RE_ = /^(4대보험 취득 신고 — |4대보험 상실 신고 — |중도퇴사 연말정산 — |퇴직금 지급 — |민원증명 — |세무서 자료요구 — |창업중소기업 감면 판정|사업자등록 신청|휴업 신고|폐업 신고|등록사항 변경 신고|기장 인수 — |기장 인계 — |홈택스 수임|수임 해지 통지|공익법인 |기부금영수증 발급합계표)/; // [2026-12-04] 인수인계·공익법인·기부금영수증도 서류 읽기 대상 아님
