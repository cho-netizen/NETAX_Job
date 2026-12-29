// [2026-12-24] 가짜 서류로 GAS 읽개 시험(제미나이 계획 무료7) — 지어낸 사람·주소·번호로 서류 글을 만들고, 글자인식이 흔드는 것(줄 끊김·띄어쓰기·도장 글자 끼어듦)을 섞어
//  진짜 서버 코드(docParseText_ · 금융 서버 finDocParse_)에 읽혀 답과 맞댄다. 세는 것은 셋 — 맞음 / 빈칸(여쭐 것으로 감) / 틀림(장부에 틀린 값이 들어감 — 이것이 0이어야 함).
//  실제 고객 서류·이름은 쓰지 않는다. 무료 제미나이가 지어낸 서류 글(작은 서버의 밤일 「가짜서류」)도 같은 모양 {종류, 글, 답}으로 --more 파일에 넣으면 함께 시험한다.
//  쓰는 법: node tools/fake-docs-check.js [--n 40] [--seed 1] [--more 파일.json] [--show]   (고치기 전 판: FAKE_SRC=옛 저장소 폴더)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.FAKE_SRC || path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const N = Number(arg('--n', 40)), SHOW = process.argv.includes('--show');
let sd = Number(arg('--seed', 1)) || 1;
const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), p2 = (n) => ('0' + n).slice(-2);

const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
function load(dir, only) {
  const c = { console: { log() {}, error() {}, warn() {} }, Math, Date, JSON, RegExp, String, Number, Array, Object, Error, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent };
  ['Utilities', 'DriveApp', 'Drive', 'SpreadsheetApp', 'LockService', 'UrlFetchApp', 'Session', 'ScriptApp', 'HtmlService', 'ContentService', 'Logger', 'MailApp', 'GmailApp', 'CalendarApp', 'DocumentApp', 'XmlService', 'Charts', 'FormApp', 'Maps'].forEach((k) => { c[k] = stub; });
  c.PropertiesService = { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, deleteProperty() {}, getKeys: () => [], getProperties: () => ({}) }) };
  c.CacheService = { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) };
  vm.createContext(c);
  fs.readdirSync(dir).filter((f) => f.endsWith('.js') && (!only || only.includes(f))).forEach((f) => { try { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c, { filename: f }); } catch (e) { /* 구글 서비스가 필요한 첫 줄 */ } });
  return c;
}
const G = load(path.join(ROOT, 'gs-backend')), F = load(path.join(ROOT, 'gs-fin'));

// ── 지어낸 값
const SUR = '김이박최정강조윤장임한오서신권황안송류홍'.split(''), G1 = '가나다라마바소유하도지수연태민선'.split(''), G2 = '람솔빛결온별찬율담휘겸란봄샘늘'.split('');
const name = () => pick(SUR) + pick(G1) + pick(G2);
const ymd = (a, b) => ({ y: int(a, b), m: int(1, 12), d: int(1, 28) });
const iso = (x) => x.y + '-' + p2(x.m) + '-' + p2(x.d), han = (x) => x.y + '년 ' + pick([x.m + '월 ' + x.d + '일', p2(x.m) + '월 ' + p2(x.d) + '일', ' ' + x.m + '월  ' + x.d + '일']);
const rrn = (x) => p2(x.y % 100) + p2(x.m) + p2(x.d) + '-' + pick(['1', '2']) + String(int(100000, 999999));
const addr = () => pick(['서울특별시 가람구 솔빛로', '경기도 온별시 하늘구 달빛로', '부산광역시 나루구 물결로']) + ' ' + int(1, 200) + ', ' + int(101, 120) + '동 ' + int(101, 2004) + '호';
const won = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const STAMP = ['재발급', '원본대조필', '열람용', '제출용', '사본', '발급용', '확인용', '재교부'];
const sp = (s) => rnd() < 0.35 ? s.split('').join(' ') : s; // 칸 이름이 벌어져 읽힘
const nl = () => rnd() < 0.5 ? '\n' : ' ';

const MAKE = {
  사망진단서() {
    const who = name(), b = ymd(1930, 1960), d = ymd(2025, 2026), st = rnd() < 0.6 ? pick(STAMP) + '\n' : '';
    const head = pick(['사망진단서(시체검안서)', '사 망 진 단 서 (시체검안서)']), nmBlock = pick([
      () => '1 ' + sp('성명') + ' ' + who + '\n2 성별 ' + pick(['남', '여']) + '\n3 주민등록번호 ' + rrn(b),
      () => '1 성\n명\n' + st + who + '\n2 성별\n남\n3 주민등록번호\n' + rrn(b),
      () => '1 성명\n' + st + '3 주민등록번호 ' + rrn(b) + '\n' + who + '\n2 성별 여',
    ])();
    return { 종류: '사망진단서', 글: head + '\n등록번호 ' + int(10000, 99999) + ' 연번호 ' + int(100, 999) + ' 원본대조필\n' + nmBlock + '\n4 실제생년월일 ' + han(b) + ' 5 직업 무직\n6 등록기준지 ' + addr() + '\n7 주소 ' + addr() +
      '\n8 발병일시 미상\n9 사망일시 ' + han(d) + ' ' + int(0, 23) + '시 ' + int(0, 59) + '분 (24시각제에 따름)\n10 사망장소 주소 ' + addr() + '\n장소 의료기관\n11 사망의 원인 (가) 직접사인 폐렴\n12 사망의 종류 병사\n「의료법」 제17조 및 같은 법 시행규칙 제10조에 따라 위와 같이 진단(검안)합니다.\n' + han(d) + '\n의사 성명 ' + name() + ' (서명 또는 인)', 답: { 성명: who, 사망일: iso(d) } };
  },
  가족관계증명서() {
    const me = name(), sp1 = name(), k = [name(), name()], b = ymd(1935, 1960), bb = ymd(1965, 1995);
    return { 종류: '가족관계증명서', 글: pick(STAMP) + '\n가 족 관 계 증 명 서\n등록기준지 ' + addr() + '\n구분 성명 출생연월일 주민등록번호 성별 본\n본인 ' + me + nl() + han(b) + ' ' + rrn(b) + ' 남 金海\n가족사항\n구분 성명 출생연월일 주민등록번호 성별 본\n배우자 ' + sp1 + nl() + han(b) + ' ' + rrn(b) + ' 여\n자녀 ' + k[0] + nl() + han(bb) + ' ' + rrn(bb) + ' 남\n자녀 ' + k[1] + nl() + han(bb) + ' ' + rrn(bb) + ' 여\n위 가족관계증명서는 가족관계등록부의 기록사항과 틀림없음을 증명합니다.\n발급시각 10시 20분 발급담당자 ' + name(), 답: { 본인: me, 배우자: sp1, 자녀: k.join(',') } };
  },
  매매계약서() {
    const s = name(), b = name(), c = ymd(2020, 2026), bal = { y: c.y + (c.m > 10 ? 1 : 0), m: c.m > 10 ? c.m - 10 : c.m + 2, d: c.d }, amt = int(20, 200) * 5000000;
    return { 종류: '매매계약서', 글: (rnd() < 0.4 ? pick(STAMP) + '\n' : '') + pick(['부동산 매매 계약서', '아파트 매매 계약서']) + '\n매도인과 매수인 쌍방은 아래 표시 부동산에 관하여 다음 계약 내용과 같이 매매계약을 체결한다.\n1. 부동산의 표시\n소재지 ' + addr() + '\n2. 계약내용\n제1조 (목적) 위 부동산의 매매에 대하여 매도인과 매수인은 합의에 의하여 매매대금을 아래와 같이 지불하기로 한다.\n매매대금 금 ' + won(amt) + '원정 (₩' + won(amt) + ')\n계약금 금 ' + won(amt / 10) + '원정은 계약시에 지불하고 영수함.\n잔금 금 ' + won(amt * 9 / 10) + '원정은 ' + han(bal) + '에 지불한다.\n제2조 (소유권 이전 등) 매도인은 매매대금의 잔금 수령과 동시에 매수인에게 소유권이전등기에 필요한 모든 서류를 교부한다.\n본 계약을 증명하기 위하여 계약 당사자가 이의 없음을 확인하고 각각 서명 또는 날인한다.\n' + han(c) + '\n매도인' + nl() + '주소 ' + addr() + '\n주민등록번호 ' + rrn(ymd(1950, 1990)) + ' 전화 02-000-0000 ' + sp('성명') + ' ' + s + ' (인)\n매수인' + nl() + '주소 ' + addr() + '\n주민등록번호 ' + rrn(ymd(1950, 1990)) + ' 전화 02-000-0000 ' + sp('성명') + ' ' + b + ' (인)', 답: { 매도인: s, 매수인: b, 금액: amt, 계약일: iso(c), 잔금일: iso(bal) } };
  },
  상속재산분할협의서() {
    const who = name(), hs = [name(), name(), name()], d = ymd(2025, 2026);
    return { 종류: '상속재산분할협의서', 글: '상속재산분할협의서\n' + han(d) + ' ' + who + '의 사망으로 인하여 개시된 상속에 있어 공동상속인 ' + hs.join(', ') + '은 다음과 같이 상속재산을 분할하기로 협의한다.\n1. 상속재산 중 ' + addr() + ' 부동산은 상속인 ' + hs[0] + '의 소유로 한다.\n위 협의를 증명하기 위하여 이 협의서를 작성하고 서명날인한다.\n상속인 ' + hs[0] + ' (인)\n상속인 ' + hs[1] + ' (인)\n상속인 ' + hs[2] + ' (인)', 답: { 피상속인: who, 사망일: iso(d) } };
  },
  // [2026-12-30 개선#S-0214] 새로 읽는 서식 셋
  혼인관계증명서() {
    const me = name(), w = name(), a = ymd(1950, 1995), b = ymd(1950, 1995), h = ymd(1996, 2025), q = ymd(2025, 2026), det = rnd() < 0.5;
    const top = rnd() < 0.8 ? pick(['혼인관계증명서(일반)', '혼 인 관 계 증 명 서 (상세)']) + '\n' + (rnd() < 0.3 ? pick(STAMP) + '\n' : '') : '';
    return { 종류: '혼인관계증명서', 글: top + '등록기준지\n' + addr() + '\n구분\n성명\n출생연월일\n주민등록번호\n성별\n본인\n' + me + nl() + han(a) + '\n' + rrn(a) + '\n남\n혼인사항\n배우자\n' + w + nl() + han(b) + '\n' + rrn(b) + '\n여\n구분\n상세내용\n혼인\n' +
      (det ? '[신고일] ' + han(h) + '\n[배우자] ' + w + '\n[배우자의주민등록번호] ' + rrn(b) + '\n[처리관서] 온별시 하늘구' : han(h) + ' 신고 온별시 하늘구\n배우자 ' + w) + '\n위 혼인관계증명서(일반)는 가족관계등록부의 기록사항과 틀림없음을 증명합니다.\n' + han(q),
      답: { 본인: me, 배우자: w, 혼인신고일: iso(h), 발급일: iso(q) } };
  },
  등기신청수수료() {
    const who = name(), d = ymd(2020, 2026), amt = int(1, 90) * 1000 + (rnd() < 0.5 ? 500 : 0), no = '19-' + p2(int(1, 99)) + '-' + int(10000000, 99999999) + '-' + int(0, 9), dot = d.y + '.' + p2(d.m) + '.' + p2(d.d) + '.';
    const part = (t) => '대한민국 법원\n인터넷등기소\n등기신청수수료 등 전자납부 ' + t + '\n등기소명\n납부금액\n온별지방법원 하늘지원 달빛등기소 ' + won(amt) + '원\n관서계좌 ' + int(100000, 999999) + '\n납부번호\n' + no + '\n납부의무자(납부인) 성명 ' + who + '\n(주민) 등록번호 900101-*******\n' + dot + ' [10:' + p2(int(0, 59)) + ':11]\n대한민국법원 인터넷등기소\n';
    return { 종류: '등기신청수수료', 글: part('영수필확인서(법원제출용)') + (rnd() < 0.6 ? part('납부내역서(납부자보관용)') : ''), 답: { 금액: amt, 납부번호: no, 납부의무자: who, 납부일: iso(d) } };
  },
  과세표준수정신고서() {
    const who = name(), L = ymd(2020, 2025), A = ymd(2020, 2025), a0 = rnd() < 0.5 ? 0 : int(10, 90) * 1000000 + 123, a1 = int(100, 900) * 1000000 + 456, t0 = a0 ? int(1, 9) * 1000000 + 7 : 0, t1 = int(10, 90) * 1000000 + 89, add = int(1, 90) * 100000 + 10, only = rnd() < 0.4, w = (n) => n ? won(n) : '0';
    return { 종류: '과세표준수정신고서', 글: '■ 국세기본법 시행규칙 [별지 제16호서식] <개정 2015. 3. 6.>\n과세표준수정신고서 및 추가자진납부계산서\n신고인\n① 성명\n' + who + '\n② 주민등록번호\n③ 사업자등록번호\n' + rrn(L) + '\n신고내용\n⑦ 법정신고일\n' + L.y + '.' + L.m + '.' + L.d + '\n⑧ 최초 신고일\n' + A.y + '.' + A.m + '.' + A.d + '\n⑨ 수정신고사유\n당초신고한 과세표준 및 세액이 과소신고됨\n구분\n최초 신고\n수정 신고\n⑩ 세목\n양도소득세\n양도소득세\n⑪ 과세표준\n' + w(a0) + '\n' + w(a1) +
      '\n⑫ 산출세액\n' + (only ? '' : w(t0) + '\n') + w(t1) + '\n⑬ 가산세액\n⑭ 공제 및 감면세액\n⑮ 납부할세액\n⑯ 기납부세액\n⑰ 자진납부세액\n⑱ 추가자진납부세액\n' + won(add) + '\n신고합니다\n달빛세무서장  귀하\n구비서류: 최초 신고서 사본',
      답: { 신고인: who, 세목: '양도소득세', 법정신고일: iso(L), 최초신고일: iso(A), 최초과세표준: a0, 수정과세표준: a1, 수정산출세액: only ? '' : t1, 추가: add } };
  },
};
const list = [];
Object.keys(MAKE).forEach((k) => { for (let i = 0; i < N; i++) list.push(MAKE[k]()); });
if (arg('--more')) JSON.parse(fs.readFileSync(arg('--more'), 'utf8')).forEach((x) => { if (x && x.종류 && x.글 && x.답) list.push(x); });
module.exports = { G, F, list };
if (require.main !== module) return;

// ── 읽은 값 뽑기 — 답의 칸 이름 → GAS가 읽은 값(빈칸이면 '')
const rel = (r, k) => ((r && r.가족) || []).filter((x) => x.관계 === k).map((x) => x.이름).join(',');
const GOT = {
  사망진단서: (p) => { const r = p.type === 'death' ? p.result : {}; return { 성명: r.성명, 사망일: r.사망일 }; },
  가족관계증명서: (p) => { const r = p.type === 'family' ? p.result : null; return { 본인: rel(r, '본인'), 배우자: rel(r, '배우자'), 자녀: rel(r, '자녀') }; },
  매매계약서: (p) => { const d = p.result && p.result.docs ? p.result.docs.filter((x) => x.type === 'contract')[0] : null, r = (d && d.r) || {}; return { 매도인: r.매도인, 매수인: r.매수인, 금액: r.매매대금, 계약일: r.계약일, 잔금일: r.잔금일 }; },
  혼인관계증명서: (p) => p.type === 'marriage' ? p.result : { 본인: '', 배우자: '', 혼인신고일: '', 발급일: '' },
  등기신청수수료: (p) => p.type === 'regfeeslip' ? p.result : { 금액: '', 납부번호: '', 납부의무자: '', 납부일: '' },
  과세표준수정신고서: (p) => { const r = p.type === 'amendret' ? p.result : { 최초: {}, 수정: {} }; return { 신고인: r.신고인, 세목: r.세목, 법정신고일: r.법정신고일, 최초신고일: r.최초신고일, 최초과세표준: r.최초.과세표준, 수정과세표준: r.수정.과세표준, 수정산출세액: r.수정.산출세액, 추가: r.추가자진납부세액 }; },
  상속재산분할협의서: (p) => { const r = p.type === 'inhdivision' ? p.result : {}; return { 피상속인: r.피상속인, 사망일: r.개시일 }; },
};
const GOTF = {
  사망진단서: (f) => ({ 사망일: (f.사망[0] || {}).D }),
  가족관계증명서: (f) => { const a = f.가족 || { 사람: [] }, g = (k) => a.사람.filter((x) => x.관계 === k).map((x) => x.이름).join(','); return { 본인: a.본인, 배우자: g('배우자'), 자녀: g('자녀') }; },
  상속재산분할협의서: (f) => ({ 피상속인: (f.사망[0] || {}).who, 사망일: (f.사망[0] || {}).D }),
};
const T = {}, bad = [], other = {};
const mark = (where, kind, k, want, got, text) => {
  const key = where + ' · ' + kind + ' · ' + k, t = T[key] || (T[key] = [0, 0, 0]), g = got === undefined || got === null ? '' : String(got);
  if (g === String(want)) t[0]++; else if (!g) t[1]++; else { t[2]++; bad.push({ key, want: String(want), got: g, text }); }
};
for (const x of list) {
  if (!GOT[x.종류]) { other[x.종류] = (other[x.종류] || 0) + 1; continue; }
  let p = {}; try { p = G.docParseText_(x.글) || {}; } catch (e) { bad.push({ key: 'job 서버 · ' + x.종류 + ' · 오류', want: '', got: e.message, text: x.글 }); }
  const g = GOT[x.종류](p); Object.keys(x.답).forEach((k) => { if (k in g) mark('job 서버', x.종류, k, x.답[k], g[k], x.글); });
  if (GOTF[x.종류]) { let f = { 사망: [] }; try { f = F.finDocParse_(x.글, ''); } catch (e) { bad.push({ key: '금융 서버 · ' + x.종류 + ' · 오류', want: '', got: e.message, text: x.글 }); } const h = GOTF[x.종류](f); Object.keys(x.답).forEach((k) => { if (k in h) mark('금융 서버', x.종류, k, x.답[k], h[k], x.글); }); }
}
console.log('가짜 서류 ' + list.length + '장 — 맞음 / 빈칸 / 틀림');
Object.keys(T).forEach((k) => console.log((T[k][2] ? '✗ ' : '✓ ') + k + ' — ' + T[k].join(' / ')));
Object.keys(other).forEach((k) => console.log('  (채점 못 하는 종류 ' + k + ' ' + other[k] + '장)'));
const by = {}; bad.forEach((b) => { const s = b.key + ' ← 「' + b.got.slice(0, 40) + '」'; (by[s] = by[s] || []).push(b); });
Object.keys(by).sort((a, b) => by[b].length - by[a].length).slice(0, 20).forEach((s) => { console.log('  틀림 ' + by[s].length + '건: ' + s + ' (바른 값 「' + by[s][0].want + '」)'); if (SHOW) console.log(by[s][0].text.split('\n').map((l) => '      | ' + l).join('\n')); });
console.log(bad.length ? '✗ 틀린 값 ' + bad.length + '건' : '✓ 틀린 값 0건');
process.exit(bad.length ? 1 : 0);
