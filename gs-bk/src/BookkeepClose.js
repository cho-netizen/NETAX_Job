// [2026-12-04] 기장 — 위하고 결산 점검(위하고 뒤 보완). 계획서 docs/_기록/위하고_심층분석_계획서_20261204.html 4절 다
//  세무사님 12-04 「그럼 위하고를 심층분석하여 위하고를 제대로 사용하는 것과 위하고를 앞뒤로 보완하는 것을 넥스시스템에 반영하자」
//  위하고에서 뽑은 합계잔액시산표(PDF·엑셀)를 진행판 줄(종합소득세·법인세)의 기간 폴더에 넣고 「결산 점검」을 누르면
//  계정 잔액을 읽어 결산에서 자주 빠뜨리는 것(마이너스 현금·가지급금·감가상각 누락·부가세 정리분개·재고·한도 조정 대상)을 짚는다. 0원(GAS만).
//  읽는 법: 합계잔액시산표의 표준 칸 차례 「차변 잔액 · 차변 합계 · 계정과목 · 대변 합계 · 대변 잔액」 — 빈 칸이 빠진 글자에서도
//   잔액이 있는 쪽은 숫자가 둘(잔액·합계), 없는 쪽은 하나(합계)라는 점으로 가른다.
//   위하고 출력물 실물로는 아직 맞춰 보지 못함 [확인 필요] — 처음 넣으시는 시산표로 맞추고, 못 읽으면 「읽은 계정」 목록으로 바로 보입니다.
//  저장: 진행판 줄 「결산 점검」 칸(요약)·기간 폴더 「결산점검_기간.json」(작년 견주기에 씀). 고객에게 나가는 것 없음.

var BKTB_FILE_RE_ = /\.(pdf|jpe?g|png|xlsx?|xlsm)$/i;
var BKTB_OUT_ = '결산점검_';
// 계정 묶음(더존 표준 계정과목 이름 — 위하고가 같은 이름을 씀 [확인 필요: 회사마다 계정을 고쳐 쓰면 이름이 다를 수 있음])
var BKTB_G_ = {
  cash: /^현금$/,
  deposit: /^(당좌예금|보통예금|정기예금|정기적금|외화예금|기타예금|제예금)$/,
  advance: /^(가지급금|주\.?임\.?종단기채권|주임종단기채권|주임종장기채권)$/,
  suspense: /^가수금$/,
  vatIn: /^부가세대급금$/, vatOut: /^부가세예수금$/,
  withheld: /^예수금$/,
  ar: /^외상매출금$/, ap: /^외상매입금$/,
  inventory: /^(상품|제품|원재료|재공품|반제품|저장품|부재료|미착품)$/,
  cogs: /^(상품매출원가|제품매출원가|매출원가|공사원가|분양원가)$/,
  tangible: /^(건물|구축물|기계장치|차량운반구|비품|공구와기구|시설장치|공기구|선박|항공기)$/,
  accDep: /^감가상각누계액$/,
  dep: /^감가상각비$/,
  car: /^차량운반구$/, carCost: /^차량유지비$/,
  ent: /^(기업업무추진비|접대비)$/,
  donation: /^기부금$/,
  interest: /^이자비용$/,
  loan: /^(단기차입금|장기차입금|유동성장기부채|사채)$/,
  salary: /^(급여|임금|상여금|잡급|직원급여|임원급여)$/,
  severance: /^(퇴직급여|퇴직금)$/,
  sales: /^(상품매출|제품매출|용역매출|공사수입|매출|임대료수입|수수료수입|분양수입|기타매출)$/,
  prepaid: /^선급비용$/, accrued: /^미지급비용$/,
  insurance: /^보험료$/
};

function bktb_num_(s) { var v = String(s).replace(/[,\s]/g, ''); if (/^[-–]$/.test(v)) return 0; /* 엑셀이 0을 「-」로 보여 줄 때 */ var neg = /^[△▲(\-]/.test(v); v = v.replace(/^[△▲(\-]|\)$/g, ''); return /^\d+$/.test(v) ? (neg ? -Number(v) : Number(v)) : null; }
function bktb_name_(s) { return String(s || '').replace(/\s+/g, '').replace(/^[\d.]+/, ''); }

// 시산표 글자 → 계정 목록 { name, dBal, dSum, cSum, cBal, bal(=차변잔액-대변잔액) } · 합계 줄 · 머리 알아봄
function bktb_parse_(text) {
  var t = String(text || '').replace(/\r/g, ''), out = { isTb: /합\s*계\s*잔\s*액\s*시\s*산\s*표|잔\s*액\s*시\s*산\s*표/.test(t), period: '', company: '', accounts: [], total: null, skipped: 0 };
  var m = /(\d{4})\s*[.\-년]\s*(\d{1,2})\s*[.\-월]\s*(\d{1,2})\s*일?\s*[~∼\-]\s*(\d{4})\s*[.\-년]\s*(\d{1,2})\s*[.\-월]\s*(\d{1,2})/.exec(t);
  if (m) out.period = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) + '~' + m[4] + '-' + ('0' + m[5]).slice(-2) + '-' + ('0' + m[6]).slice(-2);
  else { m = /(\d{4})\s*[.\-년]\s*(\d{1,2})\s*[.\-월]\s*(\d{1,2})\s*일?\s*현재/.exec(t); if (m) out.period = '~' + m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); }
  m = /회\s*사\s*명\s*[:：]?\s*([^\n\t]{2,40})/.exec(t); if (m) out.company = m[1].trim();
  var seen = {};
  t.split('\n').forEach(function (ln) {
    // 낱말로 쪼갠 뒤 숫자가 아닌 낱말이 이어진 첫 덩어리(한글 있음)를 계정 이름으로 — 「주.임.종 단기채권」처럼 띄어 쓴 이름도
    var toks = ln.split(/[\t ]+/).map(function (s) { return s.trim(); }).filter(String);
    var isN = toks.map(function (s) { return bktb_num_(s) !== null; }), ni = -1, ne = -1;
    for (var i = 0; i < toks.length; i++) { if (!isN[i] && /[가-힣]/.test(toks[i])) { ni = i; ne = i; while (ne + 1 < toks.length && !isN[ne + 1]) ne++; break; } }
    if (ni < 0) return;
    if (toks.slice(0, ni).some(function (s, j) { return !isN[j]; })) { out.skipped++; return; } // 이름 앞에 글자가 또 있으면 다른 모양의 줄
    var raw = toks.slice(ni, ne + 1).join(' ');
    var L = toks.slice(0, ni).map(bktb_num_), R = toks.slice(ne + 1).map(bktb_num_);
    if (R.some(function (x) { return x === null; })) { out.skipped++; return; }
    if (!L.length && !R.length) return;
    if (L.length > 2 || R.length > 2) { out.skipped++; return; } // 칸 차례가 다른 표(재무상태표 등)
    if (/^[<〈《\[【(（]|[>〉》\]】)）]$/.test(raw.trim())) return; // 묶음 소계(<유동자산>·[당좌자산])
    var name = bktb_name_(raw);
    var dBal = L.length === 2 ? L[0] : 0, dSum = L.length ? L[L.length - 1] : 0, cSum = R.length ? R[0] : 0, cBal = R.length === 2 ? R[1] : 0;
    if (/^합계$|^총계$|^계$/.test(name)) { out.total = { dBal: dBal, dSum: dSum, cSum: cSum, cBal: cBal }; return; }
    if (!/^[가-힣A-Za-z().·&\d]+$/.test(name) || name.length > 20) { out.skipped++; return; }
    var a = { name: name, dBal: dBal, dSum: dSum, cSum: cSum, cBal: cBal, bal: dBal - cBal };
    if (seen[name] !== undefined) { var p = out.accounts[seen[name]]; p.dBal += dBal; p.dSum += dSum; p.cSum += cSum; p.cBal += cBal; p.bal += a.bal; p.n = (p.n || 1) + 1; }
    else { seen[name] = out.accounts.length; out.accounts.push(a); }
  });
  return out;
}

// 계정 묶음 합(잔액 = 차변 − 대변)
function bktb_sum_(acc, key) { var re = BKTB_G_[key]; return acc.filter(function (a) { return re.test(a.name); }).reduce(function (s, a) { return s + a.bal; }, 0); }
function bktb_has_(acc, key) { var re = BKTB_G_[key]; return acc.some(function (a) { return re.test(a.name) && (a.dSum || a.cSum || a.bal); }); }
function bktb_won_(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }

// 점검 — o: 대장 줄(사업자 종류 등), prev: 작년 저장본(있으면). 돌려줌 [{lv:'⚠'|'살펴볼 것'|'조정', t, basis}]
function bktb_check_(tb, o, prev, ext) {
  var acc = tb.accounts, out = [], corp = (o && o.entity || '개인사업자') !== '개인사업자';
  function add(lv, t, basis) { out.push({ lv: lv, t: t, basis: basis || '' }); }
  function sum(k) { return bktb_sum_(acc, k); }
  // 1 표의 균형
  var dB = acc.reduce(function (s, a) { return s + a.dBal; }, 0), cB = acc.reduce(function (s, a) { return s + a.cBal; }, 0);
  if (tb.total && (tb.total.dBal !== tb.total.cBal)) add('⚠', '시산표 합계 줄의 차변 잔액(' + bktb_won_(tb.total.dBal) + ')과 대변 잔액(' + bktb_won_(tb.total.cBal) + ')이 다릅니다 — 표가 잘렸거나 읽기가 틀렸을 수 있습니다');
  else if (tb.total && (Math.abs(tb.total.dBal - dB) > 1 || Math.abs(tb.total.cBal - cB) > 1)) add('살펴볼 것', '읽은 계정 잔액 합(차변 ' + bktb_won_(dB) + '·대변 ' + bktb_won_(cB) + ')이 합계 줄(' + bktb_won_(tb.total.dBal) + ')과 다릅니다 — 몇 줄을 못 읽었습니다(아래 「읽은 계정」을 보세요)');
  // 2 마이너스 현금·예금
  var cash = sum('cash'); if (cash < 0) add('⚠', '현금 잔액이 마이너스(' + bktb_won_(cash) + ') — 현금 매출 누락이나 지출 이중 입력. 결산 전에 바로잡지 않으면 장부 신뢰가 떨어집니다(세무조사 때 가장 먼저 보는 곳)');
  acc.filter(function (a) { return BKTB_G_.deposit.test(a.name) && a.bal < 0; }).forEach(function (a) { add('살펴볼 것', a.name + ' 잔액이 마이너스(' + bktb_won_(a.bal) + ') — 마이너스 통장이면 기말에 단기차입금으로 바꿔 적고, 아니면 통장 잔액과 맞대 보세요'); });
  // 3 가지급금·가수금
  var adv = sum('advance');
  if (adv > 0) add(corp ? '조정' : '살펴볼 것', corp ? '가지급금(주·임·종 단기채권) 잔액 ' + bktb_won_(adv) + ' — 업무무관 가지급금이면 ① 인정이자 익금산입(부당행위계산 부인) ② 지급이자 손금불산입을 셈해야 합니다. 위하고 「가지급금등의인정이자조정명세서」·「업무무관부동산등에관련한차입금이자조정명세서」를 채웠는지 보세요'
    : '가지급금 잔액 ' + bktb_won_(adv) + ' — 개인 사업자는 대표 인출이면 인출금으로 정리합니다', corp ? '법인세법 §52·시행령 §88①6호·§89 · 법인세법 §28①4호나·시행령 §53' : '');
  var sus = sum('suspense'); if (sus < 0 && corp) add('살펴볼 것', '가수금 잔액 ' + bktb_won_(-sus) + ' — 대표자에게서 빌린 돈이면 차입 증빙(통장 이체)을 받아 두고, 출처를 모르는 입금이면 매출 누락이 아닌지 보세요');
  // 4 부가세 정리분개
  var vi = sum('vatIn'), vo = sum('vatOut');
  if (vi > 0 && vo < 0) add('살펴볼 것', '부가세대급금(' + bktb_won_(vi) + ')과 부가세예수금(' + bktb_won_(-vo) + ')이 둘 다 남아 있습니다 — 결산이면 마지막 과세기간분을 상계해 미지급세금(또는 미수금)으로 정리했는지 보세요(신고서 납부세액과 맞아야 함)');
  // 5 거꾸로 선 잔액
  [['ar', '외상매출금', '대변', '선수금'], ['ap', '외상매입금', '차변', '선급금']].forEach(function (k) { var v = sum(k[0]); if ((k[0] === 'ar' && v < 0) || (k[0] === 'ap' && v > 0)) add('살펴볼 것', k[1] + ' 잔액이 ' + k[2] + '에 있습니다(' + bktb_won_(Math.abs(v)) + ') — 거래처별 원장에서 ' + k[3] + '으로 바꿀 것이 없는지 보세요'); });
  var wh = sum('withheld'); if (wh > 0) add('살펴볼 것', '예수금 잔액이 차변(' + bktb_won_(wh) + ') — 원천세·4대보험 근로자 몫을 낼 때 비용으로 처리했거나 예수 분개가 빠졌습니다');
  // 6 감가상각
  var tang = acc.filter(function (a) { return BKTB_G_.tangible.test(a.name) && a.bal > 0; }), depAmt = sum('dep');
  if (tang.length && depAmt <= 0) add('⚠', '유형자산(' + tang.map(function (a) { return a.name; }).join('·') + ')이 있는데 감가상각비가 없습니다 — 감가상각은 장부에 비용으로 넣어야 필요경비·손금이 됩니다(결산조정). 일부러 안 했다면(결손·감면) 그대로 두되, 감면받는 법인은 의제상각을 보세요',
    corp ? '법인세법 §23①·시행령 §30(감가상각의 의제)' : '소득세법 §33①6호·시행령 §62');
  else if (tang.length) add('살펴볼 것', '감가상각비 ' + bktb_won_(depAmt) + ' — 위하고 고정자산 등록·상각과 「감가상각비조정명세서(시부인)」를 맞대 보세요(상각범위액 넘으면 손금불산입)', corp ? '법인세법 §23①' : '소득세법 §33①6호');
  // 7 재고
  var inv = sum('inventory'), cogs = sum('cogs');
  if (cogs > 0 && inv <= 0) add('살펴볼 것', '매출원가 ' + bktb_won_(cogs) + '가 있는데 기말 재고가 0원입니다 — 기말 재고 금액을 받아 넣었는지 보세요(재고를 빠뜨리면 원가가 늘어 소득이 줄어든 신고가 됩니다)');
  // 8 한도 조정 대상 — 세액계산 › 세무조정 한도
  var ent = sum('ent'); if (ent > 0) add('조정', '기업업무추진비 ' + bktb_won_(ent) + ' — 한도 계산(세액계산 › 세무조정 한도 ①, 서식 23호(갑))과 건당 3만원 초과 적격증빙 없는 것(23호(을) ⑰)을 보세요', corp ? '법인세법 §25' : '소득세법 §35');
  var don = sum('donation'); if (don > 0) add('조정', '기부금 ' + bktb_won_(don) + ' — 영수증의 기부처 종류(특례·일반·비지정)를 가르고 한도 계산' + (corp ? '(세액계산 › 세무조정 한도 ②, 서식 21호)' : '(개인은 소득세법 §34 — 엔진 없음)'), corp ? '법인세법 §24' : '소득세법 §34');
  if (bktb_has_(acc, 'car') || sum('carCost') > 0) add('조정', '차량(차량운반구·차량유지비)이 있습니다 — 업무용승용차면 운행기록부·업무전용 자동차보험을 확인하고 한도 계산' + (corp ? '(세액계산 › 세무조정 한도 ③, 서식 29호)' : '') + ' · 화물차·9인승 이상 등은 대상 아님', corp ? '법인세법 §27의2' : '소득세법 §33의2');
  // 9 이자·급여
  if (sum('interest') > 0 && !bktb_has_(acc, 'loan') && !(sum('deposit') < 0)) add('살펴볼 것', '이자비용 ' + bktb_won_(sum('interest')) + '이 있는데 차입금 계정이 없습니다 — 대출이 장부에 빠졌거나, 대표 개인 대출 이자면 필요경비가 아닐 수 있습니다');
  var sal = sum('salary'); if (sal > 0 && !bktb_has_(acc, 'withheld')) add('살펴볼 것', '급여 ' + bktb_won_(sal) + '가 있는데 예수금 계정이 없습니다 — 원천세·4대보험 예수가 빠졌는지, 원천세 신고(지급명세서)와 급여 합계가 맞는지 보세요');
  if (sal > 0 && o && /해당 없음/.test(o.whtCycle || '')) add('⚠', '급여가 있는데 대장 「원천세 신고 주기」가 「해당 없음」입니다 — 진행판에 원천세·지급명세서 일정이 없습니다');
  if (sum('severance') > 0) add('살펴볼 것', '퇴직급여 ' + bktb_won_(sum('severance')) + ' — 퇴직소득 원천징수(원천세 A21·A22)와 퇴직소득 지급명세서(3월 10일)를 확인하세요');
  // 10 기간 배분
  if (sum('insurance') > 0 && !bktb_has_(acc, 'prepaid')) add('살펴볼 것', '보험료 ' + bktb_won_(sum('insurance')) + ' — 다음 해에 걸친 몫(선급비용)이 있는지 보세요(금액이 작으면 넘어가도 됨)');
  // 10-2 손익 매출 ↔ 그 해 부가세 과세표준(진행판 부가세 줄에 저장한 넥스 계산) — 차이가 나면 까닭(면세·고정자산 매각·간주공급·시기 차이)을 적어 둠
  if (ext && ext.vat && ext.vat.n) {
    var salesAmt = -sum('sales'), vb = ext.vat.base, dv = salesAmt - vb;
    if (Math.abs(dv) >= Math.max(1000000, Math.abs(vb) * 0.01)) add('살펴볼 것', '손익 매출 ' + bktb_won_(salesAmt) + ' ↔ 그 해 부가세 과세표준 합 ' + bktb_won_(vb) + '(저장된 계산 ' + ext.vat.n + '건: ' + ext.vat.periods.join('·') + ') — 차이 ' + bktb_won_(dv) + '. 면세 매출·고정자산 매각·간주공급·기간 차이 같은 까닭을 맞춰 두세요' + (ext.vat.missing ? ' · 계산 저장본이 없는 부가세 줄 ' + ext.vat.missing + '개는 빠짐' : ''),
      corp ? '법인세법 시행규칙 별지 제17호서식(조정후수입금액명세서) — 부가가치세 과세표준과 수입금액 차이' : '');
  }
  // 11 작년과 견주기
  if (prev && prev.accounts) {
    var pm = {}; prev.accounts.forEach(function (a) { pm[a.name] = a; });
    var flow = function (a) { return a.dSum - a.cSum; };
    acc.filter(function (a) { return BKTB_G_.sales.test(a.name) || /비$|원가$|료$|급여$/.test(a.name); }).forEach(function (a) {
      var p = pm[a.name]; if (!p) return;
      var now = BKTB_G_.sales.test(a.name) ? -a.bal : a.bal, was = BKTB_G_.sales.test(a.name) ? -p.bal : p.bal;
      var d = now - was; if (Math.abs(d) >= 10000000 && was && Math.abs(d / was) >= 0.5) add('살펴볼 것', a.name + ' ' + bktb_won_(now) + ' — 작년(' + bktb_won_(was) + ')보다 ' + (d > 0 ? '+' : '') + Math.round(d / Math.abs(was) * 100) + '%. 까닭을 메모해 두세요');
    });
    if (!acc.some(function (a) { return a.name === '감가상각비'; }) && pm['감가상각비'] && pm['감가상각비'].bal > 0) add('⚠', '작년엔 감가상각비가 있었는데 올해는 없습니다');
  }
  var order = { '⚠': 0, '조정': 1, '살펴볼 것': 2 };
  return out.sort(function (a, b) { return order[a.lv] - order[b.lv]; });
}

// 기간 폴더에서 시산표 찾기(이름에 「시산표」가 있거나 글자에 「합계잔액시산표」)
function bktb_find_(folder) {
  var it = folder.getFiles(), got = [];
  while (it.hasNext()) {
    var f = it.next(), name = f.getName(); if (!BKTB_FILE_RE_.test(name) || /^위하고_|^_|^결산점검_/.test(name)) continue;
    if (!/시산표|시산|결산|재무제표/.test(name) && got.length) continue;
    var text = ''; try { text = tc_docText_({ id: f.getId(), name: name, mimeType: f.getMimeType(), modified: f.getLastUpdated().getTime() }) || ''; } catch (e) { text = ''; }
    var tb = bktb_parse_(text); if (!tb.isTb && !/시산표/.test(name)) continue;
    tb.file = { id: f.getId(), name: name, url: f.getUrl(), mod: f.getLastUpdated().getTime() }; got.push(tb);
  }
  return got.sort(function (a, b) { return b.file.mod - a.file.mod; })[0] || null;
}
// 작년 저장본 — 같은 거래처·같은 신고의 앞 줄 기간 폴더
function bktb_prev_(book, x) {
  var prev = bkcal_rows_(book).filter(function (y) { return y.bid === x.bid && y.tax === x.tax && y.key !== x.key && y.due < x.due && y.fid; })
    .sort(function (a, b) { return String(b.due).localeCompare(String(a.due)); })[0];
  if (!prev) return null;
  try { var it = DriveApp.getFolderById(prev.fid).getFiles(); while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf(BKTB_OUT_) === 0) return JSON.parse(f.getBlob().getDataAsString()); } } catch (e) {}
  return null;
}

// 그 해 부가세 과세표준 — 같은 거래처 「부가가치세 확정·예정신고」 줄(기간이 Y로 시작)의 기간 폴더에 저장된 넥스 계산(부가세계산_기간.json)의 요약
//  일반과세자는 과세표준((9)), 간이과세자는 공급대가 ÷ 1.1(부가세 포함 금액이라). 법인 확정신고 계산이 예정분을 뺀 석 달치면 예정 줄과 더해져 한 해가 됨
function bktb_vatBase_(book, x, Y) {
  var rows = bkcal_rows_(book).filter(function (y) { return y.bid === x.bid && /^부가가치세 (확정|예정)신고/.test(y.tax) && String(y.period).indexOf(String(Y)) === 0; });
  var out = { base: 0, n: 0, periods: [], missing: 0 };
  rows.forEach(function (y) {
    var got = null;
    if (y.fid) { try { var it = DriveApp.getFolderById(y.fid).getFiles(); while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf('부가세계산_') === 0) { got = JSON.parse(f.getBlob().getDataAsString()); break; } } } catch (e) { got = null; } }
    var s = got && got.요약; if (!s) { out.missing++; return; }
    var b = s.과세표준 != null ? Number(s.과세표준) : (s.공급대가 != null ? Math.round(Number(s.공급대가) / 1.1) : NaN);
    if (!isFinite(b)) { out.missing++; return; }
    out.base += b; out.n++; out.periods.push(String(y.period).replace(/^\d{4}-?/, ''));
  });
  return out;
}

// [2026-12-09 위하고 3단계] 커넥터가 위하고 합계잔액시산표(SACL0104) 표를 칸 이름째 읽어 온 줄 → 시산표 모양(파일 없이)
//  칸: llp 차변 잔액 · l_prc 차변 합계 · nm_name 계정 · r_prc 대변 합계 · rrp 대변 잔액 · cd_acctit 계정 코드(묶음 소계 줄은 비어 있음)
function bktb_fromWh_(wh) {
  var rows = (wh && Array.isArray(wh.rows)) ? wh.rows.slice(0, 600) : [], out = { isTb: true, period: '', company: bk_str_(wh && wh.client, 60), accounts: [], total: { dBal: 0, dSum: 0, cSum: 0, cBal: 0 }, skipped: 0, fromWh: true };
  var n = function (v) { var x = Number(v); return isFinite(x) ? Math.round(x) : 0; }, seen = {};
  rows.forEach(function (r) {
    r = r || {}; var cd = String(r.cd_acctit || '').replace(/\D/g, '');
    if (!cd) return; // 묶음 소계 줄
    var name = bktb_name_(r.nm_name || r.nm_acctit_cd || ''); if (!name) { out.skipped++; return; }
    var a = { name: name, code: cd.slice(0, 3), dBal: n(r.llp), dSum: n(r.l_prc), cSum: n(r.r_prc), cBal: n(r.rrp) }; a.bal = a.dBal - a.cBal;
    ['dBal', 'dSum', 'cSum', 'cBal'].forEach(function (k) { out.total[k] += a[k]; });
    if (seen[name] !== undefined) { var p = out.accounts[seen[name]]; ['dBal', 'dSum', 'cSum', 'cBal', 'bal'].forEach(function (k) { p[k] += a[k]; }); p.n = (p.n || 1) + 1; }
    else { seen[name] = out.accounts.length; out.accounts.push(a); }
  });
  var c = ((wh && wh.conds) || []).filter(function (x) { return /기간/.test(x && x.label); })[0], m = c && /(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(c.value || '');
  if (m) out.period = '~' + m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  out.file = { id: '', name: '위하고 합계잔액시산표(화면에서 읽음)', url: '', mod: Date.now() };
  return out;
}

// 입구 — 진행판 줄 key
function bktb_scan_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  var folder = typeof bkdoc_rowFolder_ === 'function' ? bkdoc_rowFolder_(book, x) : null;
  if (!folder) return { ok: false, error: '기간 폴더가 아직 없습니다 — 「폴더」로 만들고 위하고에서 뽑은 합계잔액시산표(PDF·엑셀)를 넣어 주세요' };
  var tb = (body && body.wh && body.wh.rows) ? bktb_fromWh_(body.wh) : bktb_find_(folder);
  if (tb && tb.fromWh) { // 읽은 줄을 기간 폴더에도 남김(이름이 「위하고_」로 시작 — 파일 찾기에서는 빠짐)
    try { var csv = '계정코드,계정과목,차변잔액,차변합계,대변합계,대변잔액\n' + tb.accounts.map(function (a) { return [a.code, a.name, a.dBal, a.dSum, a.cSum, a.cBal].join(','); }).join('\n'); var nm = '위하고_시산표_' + bk_today_() + '.csv', it0 = folder.getFilesByName(nm); while (it0.hasNext()) it0.next().setTrashed(true); var cf = folder.createFile(nm, '﻿' + csv, 'text/csv'); tb.file = { id: cf.getId(), name: nm, url: cf.getUrl(), mod: Date.now() }; } catch (e) {}
  }
  if (!tb) return { ok: false, error: '기간 폴더에서 합계잔액시산표를 찾지 못했습니다 — 위하고 「합계잔액시산표」를 PDF나 엑셀로 내려받아 이름에 「시산표」를 넣어 두세요' };
  if (!tb.accounts.length) return { ok: false, error: tb.file.name + '에서 계정을 읽지 못했습니다 — 글자 없는 그림 PDF면 엑셀로 내려받아 넣어 주세요' };
  var o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var prev = bktb_prev_(book, x), Y = (/(\d{4})-\d{2}-\d{2}$/.exec(tb.period) || [])[1] || (/^(\d{4})/.exec(x.period) || [])[1], ext = {};
  var fe = parseInt(String(o.fiscalEnd || '12').replace(/\D/g, ''), 10) || 12;
  if (Y && fe === 12) { try { ext.vat = bktb_vatBase_(book, x, Y); } catch (e) { ext.vat = null; } } // 12월 결산(개인은 늘 1~12월)만 — 다른 결산월은 부가세 과세기간과 안 맞음
  var items = bktb_check_(tb, o, prev, ext);
  var cnt = { '⚠': 0, '조정': 0, '살펴볼 것': 0 }; items.forEach(function (i) { cnt[i.lv]++; });
  var summary = bk_today_().slice(5) + ' ' + tb.file.name + ' — ⚠ ' + cnt['⚠'] + ' · 조정 ' + cnt['조정'] + ' · 살펴볼 것 ' + cnt['살펴볼 것'];
  var save = { 판: '2026-12-04a', 파일: tb.file.name, 기간: tb.period, 회사: tb.company, 읽은때: bk_today_(), accounts: tb.accounts, total: tb.total, 점검: items };
  try {
    var name = BKTB_OUT_ + String(x.period).replace(/[\\\/:*?"<>|]/g, '_') + '.json', it = folder.getFilesByName(name);
    while (it.hasNext()) it.next().setTrashed(true);
    folder.createFile(name, JSON.stringify(save), 'application/json');
  } catch (e) {}
  withLock_(15000, function () {
    var sh = bkcal_tab_(book), y = bkcal_rows_(book).filter(function (z) { return z.key === key; })[0]; if (!y) return;
    y.close = summary.slice(0, 300); y.updated = bk_today_(); y.by = 'GAS 결산 점검'; var at = y._row; delete y._row; bkcal_put_(sh, at, y);
  });
  if (cnt['⚠']) { try { if (typeof awNoticeAdd_ === 'function') awNoticeAdd_('기장 검토', x.name + ' ' + x.period + ' 결산 점검 ⚠ ' + cnt['⚠'] + '가지: ' + items.filter(function (i) { return i.lv === '⚠'; }).map(function (i) { return i.t.slice(0, 40); }).join(' / '), '', 'bktb|' + key); } catch (e) {} }
  return { ok: true, file: tb.file, period: tb.period, company: tb.company, accounts: tb.accounts.length, skipped: tb.skipped, items: items, summary: summary, prevYear: !!prev,
    list: tb.accounts.map(function (a) { return { name: a.name, bal: a.bal }; }) };
}

// 1분 틱(BookkeepDocs.js bkdoc_tick_)이 부름 — 종소세·법인세 줄 기간 폴더에 결산 점검 저장본보다 새 「시산표」 파일이 있으면 점검(엑셀도)
function bktb_autoIfNew_(book, x) {
  if (!/^종합소득세 확정신고|^법인세 신고/.test(x.tax) || /중간예납|청산소득/.test(x.tax) || !x.fid) return false;
  var folder; try { folder = DriveApp.getFolderById(x.fid); } catch (e) { return false; }
  var it = folder.getFiles(), tbMod = 0, doneMod = 0;
  while (it.hasNext()) { var f = it.next(), n = f.getName(), m = f.getLastUpdated().getTime(); if (n.indexOf(BKTB_OUT_) === 0) doneMod = Math.max(doneMod, m); else if (/시산표/.test(n) && BKTB_FILE_RE_.test(n)) tbMod = Math.max(tbMod, m); }
  if (!tbMod || tbMod <= doneMod) return false;
  var r = bktb_scan_({ key: x.key }); return !!(r && r.ok);
}
