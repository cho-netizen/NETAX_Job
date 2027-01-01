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
