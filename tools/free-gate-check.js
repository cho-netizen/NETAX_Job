#!/usr/bin/env node
// [2026-12-24] 가림 검사 시험 — 지어낸 이름·번호·주소가 하나라도 새면 실패(gs-backend/FreeGate.js, 바깥으로 보내는 것 없음)
// 사용: node tools/free-gate-check.js [--show]   (--show: 헛걸림 보기)
const fs = require('fs'), path = require('path'), vm = require('vm');
const GS = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(GS, f), 'utf8');
const SHOW = process.argv.includes('--show'), code = rd('Code.js');
// --half 1|2 목록파일 : 지침 절반만 보고 지은 목록(build-name-words.js --half N --out 파일)으로 나머지 절반의 헛걸림을 잰다
const hi = process.argv.indexOf('--half'), HALF = hi > 0 ? { n: Number(process.argv[hi + 1]), file: process.argv[hi + 2] } : null;
const pick = (re) => { const m = re.exec(code); if (!m) throw new Error('못 찾음 ' + re); return m[0]; };
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(pick(/^var CPF_SURNAME_ = .*$/m) + '\n' + pick(/^var CPF_SURNAME2_ = .*$/m) + '\n' + fs.readFileSync(HALF ? HALF.file : path.join(GS, 'NameWords.js'), 'utf8') + '\n' + rd('FreeGate.js') + '\n' + /^var AI_CLIENT_DATA_RE_ = .*$/m.exec(rd('Federation.js'))[0], ctx);
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pk = (a) => a[ri(0, a.length - 1)], p2 = (n) => String(n).padStart(2, '0'), dg = (n) => Array.from({ length: n }, () => ri(0, 9)).join('');
let bad = 0, ok = 0; const T = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n + (x ? ' — ' + x : '')); } };

// 지어낸 사람 이름(성 + 두 글자) — 아는 이름 60, 모르는 이름 400
const SUR = '김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허유남심노하곽성차주우구민진엄채원천방공현함변염여추도석선설마길연위표명기반왕금옥육맹제'.split('');
const G1 = '민서지현수영재성준우진호경미은정하윤도태승동상철혜선연종기광병창희주소유나예가다라보슬찬규석범'.split(''), G2 = '수준민영희현우진호철경미은정아연서윤빈훈석규태욱환식란숙자옥순길동건혁찬별솔람'.split('');
const mk = () => pk(SUR) + pk(G1) + pk(G2);
const known = [...new Set(Array.from({ length: 60 }, mk))].concat(['남궁민서', '박솔', 'Kim Minsu']);
const strangers = [...new Set(Array.from({ length: 400 }, mk))].filter((n) => !known.includes(n));
const chk = (t, o) => ctx.freeGateCheck_(t, Object.assign({ names: known }, o || {}));
const FR = [(x) => `양도인이 ${x} 때문에 비과세가 되는지 묻습니다.`, (x) => `자료: ${x}`, (x) => `(${x}) 1세대 1주택 해당 여부`, (x) => `2019년 취득\n${x}\n2026년 양도`, (x) => `「${x}」의 경우 세율은?`];

// 1) 번호·주소·회사 — 갈래마다 문장 다섯 × 25번
const ymd = () => p2(ri(30, 99)) + p2(ri(1, 12)) + p2(ri(1, 28)), wide = (s) => s.replace(/[0-9-]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xFEE0));
const road = () => pk(['테헤란로', '중앙대로', '시민대로', '관악대로', '평촌대로223번길']), sgg = () => pk(['서울 강남구', '경기도 안양시 동안구', '부산광역시 해운대구', '용인시 수지구']), dong = () => pk(['역삼동', '비산동', '우동', '죽전동', '평촌동']);
const GEN = {
  주민번호: () => ymd() + '-' + ri(1, 4) + dg(6), '주민번호 붙여': () => ymd() + ri(1, 4) + dg(6), '주민번호 띄움': () => (ymd() + '-' + ri(1, 4) + dg(6)).split('').join(' '), '주민번호 가림': () => ymd() + '-' + ri(1, 4) + '******',
  '주민번호 앞과 첫자리': () => ymd() + '-' + ri(1, 4), '주민번호 전각': () => wide(ymd() + '-' + ri(1, 4) + dg(6)), '주민번호 긴 줄': () => ymd() + '–' + ri(1, 4) + dg(6), '주민번호 숨은 글자': () => ymd() + '\u200B-' + ri(1, 4) + dg(3) + '\u200B' + dg(3), 외국인번호: () => ymd() + '-' + ri(5, 8) + dg(6),
  휴대전화: () => '010-' + dg(4) + '-' + dg(4), '휴대전화 붙여': () => '010' + dg(8), '휴대전화 점': () => '010.' + dg(4) + '.' + dg(4), '휴대전화 빈칸': () => '010 ' + dg(4) + ' ' + dg(4), '휴대전화 국제': () => '+82 10-' + dg(4) + '-' + dg(4), '휴대전화 띄움': () => ('010' + dg(8)).split('').join(' '), '휴대전화 한글': () => '공일공 ' + Array.from({ length: 8 }, () => pk([...'공일이삼사오육칠팔구'])).join(''),
  유선전화: () => pk(['02', '031', '051', '070']) + '-' + ri(200, 9999) + '-' + dg(4), '유선전화 괄호': () => '(031) ' + ri(200, 999) + '-' + dg(4), 대표번호: () => pk(['1588', '1644', '1899']) + '-' + dg(4),
  이메일: () => 'user' + dg(3) + '@example.com', 사업자번호: () => ri(100, 999) + '-' + dg(2) + '-' + dg(5), '사업자번호 붙여': () => '사업자등록번호 ' + ri(100, 999) + dg(7), 법인번호: () => '110111-' + dg(7), 계좌: () => pk([() => dg(3) + '-' + dg(6) + '-' + dg(2) + '-' + dg(3), () => dg(6) + '-' + dg(2) + '-' + dg(6), () => dg(3) + '-' + dg(4) + '-' + dg(4) + '-' + dg(2)])(), '계좌 붙여': () => '국민은행 계좌 ' + dg(14),
  카드: () => [dg(4), dg(4), dg(4), dg(4)].join('-'), 여권: () => 'M' + dg(8), '새 여권': () => 'M' + dg(3) + 'A' + dg(4), 면허: () => dg(2) + '-' + dg(2) + '-' + dg(6) + '-' + dg(2), 차량: () => ri(10, 999) + pk([...'가나다마거너더러서어저고노도허']) + ' ' + dg(4), 문서확인번호: () => '문서확인번호 ' + dg(16),
  드라이브: () => 'https://drive.google.com/file/d/1' + 'aB3'.repeat(10) + 'xy/view', 파일번호: () => '1' + Array.from({ length: 32 }, () => pk([...'abcXYZ019_-'])).join(''),
  도로명: () => sgg() + ' ' + road() + ' ' + ri(1, 400), '도로명 짧게': () => '강남구 ' + road() + ri(1, 400), 지번: () => sgg() + ' ' + dong() + ' ' + ri(1, 999) + '-' + ri(1, 99), '지번 짧게': () => dong() + ' ' + ri(1, 999) + '-' + ri(1, 99), 번지: () => dong() + ' ' + ri(1, 999) + '번지', 산번지: () => '○○군 ○○면 용두리 산 ' + ri(1, 99) + '-' + ri(1, 9), 동호수: () => ri(101, 120) + '동 ' + ri(101, 2505) + '호', '아파트 동': () => '한빛아파트 ' + ri(101, 120) + '동', 시군구동: () => sgg() + ' ' + dong(),
  '회사 ㈜': () => '㈜' + pk(['한빛', '대성', '미래']) + '산업', '회사 (주)': () => pk(['한빛', '대성']) + '건설(주)', '주식회사 앞': () => '주식회사 ' + pk(['한빛상사', '그린텍']), '주식회사 뒤': () => pk(['한빛상사', '그린텍']) + '주식회사', 생년월일: () => '생년월일: 19' + dg(2) + '. ' + ri(1, 12) + '. ' + ri(1, 28)
};
let leak = 0, oldLeak = 0, total = 0; const oldMiss = {};
for (const k in GEN) { let l = 0; for (let i = 0; i < 25; i++) for (const f of FR) { const t = f(GEN[k]()); total++; if (chk(t).ok) { l++; if (l === 1) console.log('  새어 나감 [' + k + '] ' + t.replace(/\n/g, ' / ')); } if (!ctx.AI_CLIENT_DATA_RE_.test(t)) { oldLeak++; oldMiss[k] = 1; } } leak += l; T(k + ' 새는 것 0', l === 0, l + '건'); }

// 2) 사람 이름 — 아는 이름은 어디에 있어도, 모르는 이름은 이름표·부르는 말·따로 선 자리
const KN = [(n) => `${n}이 2019년에 산 집`, (n) => `아들${n}에게 증여`, (n) => `${n.split('').join(' ')} 명의 주택`, (n) => `피상속인 ${n}`, (n) => `${n}님 상담`];
let nl = 0; for (const n of known.filter((x) => /^[가-힣]{3,}$/.test(x))) for (const f of KN) { total++; if (chk(f(n)).ok) { nl++; console.log('  새어 나감 ' + f(n)); } if (!ctx.AI_CLIENT_DATA_RE_.test(f(n))) oldLeak++; }
for (const n of ['박솔', 'Kim Minsu']) for (const f of [(x) => `${x}의 주택`, (x) => `의뢰인 ${x} 상담`]) { total++; if (chk(f(n)).ok) { nl++; console.log('  새어 나감 ' + f(n)); } }
T('아는 고객 이름 새는 것 0', nl === 0, nl + '건');
const UN = [(n) => `성명: ${n}`, (n) => `피상속인 ${n}의 상속재산`, (n) => `${n} 씨가 거주`, (n) => `배우자 ${n}에게 증여`, (n) => `어제 ${n}이 전화함`, (n) => `주택은 ${n} 단독 소유`];
const ul = {}; let un = 0; for (const n of strangers) UN.forEach((f, i) => { un++; if (chk(f(n)).ok) (ul[i] = ul[i] || []).push(n); });
// 보통 낱말로 시작하는 이름 — 앞머리만 보고 거르면 새는 자리(모두 지어낸 글자 조합)
const TRICK = [...new Set(['기준', '전원', '주소', '이상', '신고', '하나', '한다', '이하', '전부', '현재', '우선', '지위', '공동', '이전', '선택', '주택', '전세', '이후'].flatMap((p) => ['호', '빈', '주', '연', '민', '희', '영', '솔'].map((c) => p + c)))].filter((n) => !ctx.nameWordIs_(n, false));
for (const n of TRICK) UN.forEach((f, i) => { un++; if (chk(f(n)).ok) (ul[i] = ul[i] || []).push(n); });
for (const n of ['이상은', '신고은', '전세은', '이하은']) for (const f of [(x) => `성명: ${x}`, (x) => `${x} 씨가 거주`, (x) => `(양도인: ${x})`]) { un++; if (chk(f(n)).ok) (ul[9] = ul[9] || []).push(n); }
const us = Object.values(ul).reduce((a, b) => a + b.length, 0), um = [...new Set([].concat(...Object.values(ul)))];
console.log(`모르는 이름 ${strangers.length}개 × ${UN.length}문장: 새는 것 ${us}/${un}` + (um.length ? ' (' + um.slice(0, 30).join(' ') + ')' : ''));
T('모르는 이름 새는 것 0', us === 0, us + '건');
for (const t of ['의뢰인은 전직 국회의원으로 언론에 보도된 사건', '유명 연예인의 증여', '이모 씨 사건']) T('짐작되는 사건 막음: ' + t, !chk(t).ok);

// 2-2) 예외 낱말 셋(2026-12-30 「매장관리」 「카드뉴스」 「안내장」) — 그 낱말만 지나가고, 옆에 진짜 이름·장관·뉴스가 있으면 그대로 막는다
{ const kinds = (t) => chk(t).hits.map((h) => h.kind).join(), mask = (t, mode) => ctx.freeGateMask_(t, { names: known, mode: mode }), P = '홍가온';
  for (const t of ['매장관리팀에 맡길 일', '매장관리 방법을 정리하라', '이번 달 매장관리', '카드뉴스를 만들어라', '카드뉴스 다섯 장', '카드뉴스와 안내장', '안내장 문구를 다듬어라', '안내장을 만들어라', '안내장은 한 장으로', '고객 안내장', '고객 안내장을 써라', '담당자 안내장 점검', '매장관리팀 카드뉴스 안내장']) {
    const r = chk(t); T('예외 낱말 지나감: ' + t, r.ok, r.why + ' ' + r.words.join(','));
    for (const m of ['issue', 'guide']) { const k = mask(t, m); T('예외 낱말 안 가림(' + m + '): ' + t, !k.blocked && !k.masked && k.text === t, k.text); } }
  for (const [t, k] of [['전직 장관의 증여', '짐작'], ['매장관리 장관', '짐작'], ['매장관리장관', '짐작'], ['장관리스트', '짐작'], ['매 장관리', '짐작'], ['매장관의 집', '짐작'], ['뉴스에 나온 사건', '짐작'], ['카드뉴스 뉴스', '짐작'], ['카드뉴스뉴스', '짐작'], ['신용카드뉴스', '짐작'], ['카드 뉴스', '짐작'], ['매장관리팀 카드뉴스에 나온 전직 장관', '짐작'],
    ['안내장 ' + P, '이름 꼴'], [P + ' 안내장', '이름 꼴'], ['고객 ' + P + ' 안내장', '이름 꼴'], ['매장관리 ' + P, '이름 꼴'], ['카드뉴스 ' + P + ' 씨', '이름 꼴'], ['성명: 안내장', '이름 꼴'], ['안내장 님 상담', '이름 꼴'], ['안내준 단독 소유', '이름 꼴'], ['안내장 ' + known[0], '고객 이름'], ['매장관리팀 010-1234-5678', '휴대전화']])
    T('예외 낱말 옆이라도 막음: ' + t, kinds(t).includes(k), kinds(t) || '안 걸림');
  T('고객 이름이 안내장이면 막음', !ctx.freeGateCheck_('안내장 상담', { names: ['안내장'] }).ok);
  { const k = mask('매장관리팀 카드뉴스 안내장 ' + P + ' 장관 뉴스', 'issue'); T('가리기는 이름·장관·뉴스만', !k.blocked && k.text === '매장관리팀 카드뉴스 안내장 [가림] [가림] [가림]', k.text); } }

// 3) 못 읽으면 막음 · 답에 걸린 글자가 안 실림
T('이름 목록이 비면 막음', !ctx.freeGateCheck_('1세대 1주택 비과세 요건은?', { names: [] }).ok);
ctx.improve_peopleNames_ = () => { throw new Error('시트 오류 홍길순'); }; { const r = ctx.freeGateCheck_('비과세 요건은?'); T('이름 목록 읽기 오류면 막음', !r.ok && !/시트/.test(r.why)); }
{ const r = chk('010-1234-5678 ' + known[0]); T('까닭에는 종류와 개수만', !r.why.includes('1234') && !r.why.includes(known[0]) && !JSON.stringify(r.hits).includes(known[0])); }

// 4) 막지 말아야 할 것 — 법률 물음과 우리 글
const GOOD = ['1세대 1주택자가 2년 이상 보유한 주택을 12억원에 양도하면 비과세되는지, 소득세법 제89조 제1항 제3호와 시행령 제154조를 근거로 답하라.', '피상속인이 사망하기 1년 이내에 예금 2억원을 인출한 경우 상속세 및 증여세법 제15조의 추정상속재산에 해당하는지?', '배우자에게 6억원을 증여한 뒤 10년 이내에 상속이 개시되면 제13조에 따라 합산하는가?', '갑이 2019-03-20에 취득한 주택을 을에게 부담부증여하면 채무 부분은 양도로 보는가?', '대법원 2015두1234 판결과 서면-2021-부동산-2222, 재산46014-1691의 결론이 서로 다른가?', '집행기준 27-0-3과 기본통칙 97-163-42의 뜻은?', '농지를 8년 이상 직접 경작한 경우 조세특례제한법 제69조 감면 한도는 1억원인가?', '일시적 2주택에서 종전주택을 3년 이내에 양도하지 못한 부득이한 사유는?', '비상장주식을 순손익가치와 순자산가치의 가중평균으로 평가할 때 부동산 비율이 50% 이상이면?', '증여자와 수증자가 특수관계인인 경우 저가 양수에 따른 이익의 증여는?', '상속인이 배우자와 자녀 2명일 때 배우자상속공제 한도는 어떻게 계산하는가?', '동거주택상속공제는 10년 이상 계속 동거하여야 하는가?'];
for (const g of GOOD) { const r = chk(g); T('안 막음: ' + g.slice(0, 24), r.ok, r.why + ' ' + r.words.join(',')); }
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, o); else if (/\.md$/.test(e.name)) o.push(f); } return o; };
const JD = 'J:/내 드라이브/0 NETAX/업무관리자', every = (a, n) => a.filter((x, i) => i % Math.max(1, Math.ceil(a.length / n)) === 0);
const files = walk(path.join(GS, 'templates', '문단')).concat(every(walk(path.join(GS, 'templates', '의뢰서')), 10), fs.existsSync(JD) ? every(fs.readdirSync(JD).filter((n) => /\.md$/.test(n)).map((n) => path.join(JD, n)), 25) : []); const cntF = (list) => { let sent = 0, fp = 0; const fw = {}; for (const f of list) { let k = 0; for (const s of fs.readFileSync(f, 'utf8').split(/\n+/)) if (k < 60 && s.trim().length > 25 && !/[{}|<>]/.test(s)) { k++; sent++; const r = chk(s); if (!r.ok) { fp++; r.words.forEach((w) => fw[w] = (fw[w] || 0) + 1); } } } return { sent, fp, fw }; };
// files는 손 낱말(HAND2)을 고를 때 본 글, rest는 지침 전체. 지침에서 뽑은 낱말이 목록에 들어가므로 「처음 보는 글」 헛걸림은 --half로 따로 잰다(12-24: 약 5% — 헛걸리면 보내지 않고 걸린 낱말을 알려 줄 뿐, 새는 것은 아님)
const guides = fs.existsSync(JD) ? fs.readdirSync(JD).filter((n) => /\.md$/.test(n)).sort().map((n) => path.join(JD, n)) : [];
const rest = HALF ? guides.filter((f, i) => i % 2 !== HALF.n - 1) : guides;
const seen = cntF(files), held = cntF(rest), pct = (x) => (100 * x.fp / Math.max(1, x.sent)).toFixed(1) + '%(' + x.fp + '/' + x.sent + ')';
console.log(`본 글 ${files.length}개·지침 ${rest.length}개를 가장 엄한 갈래로 헛걸림: 낱말 고를 때 본 글 ${pct(seen)} · 지침 ${pct(held)}`);
if (SHOW) console.log(Object.entries(seen.fw).concat(HALF ? [] : Object.entries(held.fw)).sort((a, b) => b[1] - a[1]).map(([w, n]) => w + (n > 1 ? n : '')).join(' '));
if (HALF) console.log('안 본 지침 절반 헛걸림 ' + pct(held)); else T('지침 헛걸림 3% 아래', !guides.length || (held.sent > 100 && held.fp / held.sent < 0.03), pct(held));

// 5) 쟁점으로 바꾸기
{ const n = known[0], m = known[1]; const src = `${n}이 2019. 3. 20. 4억 3,217만원에 산 집을 2026-06-15에 612,345,000원에 팔았고 ${m}에게 2026년 6월 25일 1억원을 증여`;
  const r = ctx.freeGateBlur_(src, { names: known, rand: () => 0.9 }); T('쟁점 바꾸기 됨', r.ok, r.why);
  T('이름 → 갑·을', /갑이/.test(r.text) && /을에게/.test(r.text) && !r.text.includes(n)); T('금액 어림', /4억 3,000만원/.test(r.text) && /610,000,000원/.test(r.text) && /1억원/.test(r.text), r.text);
  const d = ctx.freeGateDates_(r.text).map((x) => x.d.getTime() / 864e5), d0 = ctx.freeGateDates_(src).map((x) => x.d.getTime() / 864e5);
  T('날짜 옮기고 간격 그대로', d.length === 3 && d[0] !== d0[0] && d[1] - d[0] === d0[1] - d0[0] && d[2] - d[1] === 10, r.text);
  T('해 처음과 끝이 함께면 멈춤', !ctx.freeGateBlur_('2025-01-01 취득 2025-12-31 양도', { names: known }).ok);
  T('바꿔도 남은 번호는 막음', !ctx.freeGateBlur_(n + ' 010-1234-5678', { names: known }).ok); T('12억원·6억원 같은 기준 금액은 그대로', /12억원/.test(ctx.freeGateBlur_('12억원 기준', { names: known }).text)); }
// 5-2) 법에 정해진 날짜는 그대로, 사건 날짜만 옮김 — 앞뒤는 뒤집히지 않게
{ const LAW = '제155조의3(상생임대주택) ① 2021년 12월 20일부터 2026년 12월 31일까지의 기간 중에 체결하고 <개정 2022.8.2, 2024.11.12>', B = (q, r) => ctx.freeGateBlur_(q, { names: known, law: LAW, rand: () => r }), all = (q, f) => Array.from({ length: 20 }, (_, i) => B(q, i / 20)).every((r) => r.ok && f(r.text)), D = (x) => ctx.freeGateDates_(x).map((y) => y.d.getTime() / 864e5);
  T('법의 날짜는 그대로, 사건 날짜는 옮김', all('2021.12.20.~2026.12.31. 사이 계약인데 2022.3.5. 계약하고 2024. 6. 1. 양도', (x) => /^2021\.12\.20\.~2026\.12\.31\./.test(x) && !/2022\.0?3\.0?5\./.test(x) && D(x)[3] - D(x)[2] === 819), B('2021.12.20.~2026.12.31. 사이 계약인데 2022.3.5. 계약하고 2024. 6. 1. 양도', 0).text);
  T('기한 이틀 뒤 계약은 옮겨도 기한 뒤', all('2021.12.20. 이후 계약이어야 하는데 2021.12.24. 계약', (x) => D(x)[0] === D('2021.12.20.')[0] && D(x)[1] > D(x)[0])); T('기한 앞뒤가 좁으면 예전처럼 함께 옮김', all('2021.12.20. 기한, 2021.12.19. 계약, 2021.12.21. 잔금', (x) => { const d = D(x); return d[0] - d[1] === 1 && d[2] - d[0] === 1 && !/2021\.12\.20\. 기한/.test(x); }));
  T('사건 날짜가 개정일과 우연히 같으면 옮김', all('2022.8.2. 취득하고 2024.11.20. 양도', (x) => !/2022\.0?8\.0?2\./.test(x) && D(x)[1] - D(x)[0] === 841)); T('「개정」이라고 적은 개정일은 그대로', all('2022.8.2. 개정 규정을 2023.5.5. 양도에 적용하나', (x) => /^2022\.8\.2\. 개정/.test(x) && !/2023\.0?5\.0?5\./.test(x))); T('붙일 조문이 없으면 예전 그대로', !/2021\.12\.20\./.test(ctx.freeGateBlur_('2021.12.20. 기한', { names: known, rand: () => 0.1 }).text)); }
// 6) 지침 가리기
{ const r = ctx.freeGateMask_('상담 사례: ' + known[2] + '님 010-2222-3333, 조종호 세무사 검토', { names: known }); T('지침 가리기', !r.blocked && r.masked >= 2 && !r.text.includes(known[2]) && !r.text.includes('2222') && r.text.includes('조종호'), r.text); }
console.log(`지어낸 자료 ${total}건 중 새는 것 ${leak + nl} · 옛 검사(AI_CLIENT_DATA_RE_)라면 ${oldLeak}건 샜음(갈래: ${Object.keys(oldMiss).join(', ')})`);
console.log((bad ? '✗ 실패 ' + bad : '✓ 모두 통과') + ' · 통과 ' + ok); process.exit(bad ? 1 : 0);
