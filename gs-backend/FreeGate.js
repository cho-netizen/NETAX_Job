// ============================================================
// [2026-12-24] 가림 검사 — 무료 API(고객 자료를 보내면 안 되는 AI 위원)로 나가는 글이 모두 지나는 문
// ------------------------------------------------------------
// 세무사님 12-24 「권장대로 만들자」(제미나이_활용극대화_전체계획서_20261224.html 0절 1번·정할 것 ㉡)
//  - 이름·주소·번호를 뺀 쟁점만 나간다. 금액과 날짜는 바꾸고, 누구인지 짐작되는 사건은 보내지 않는다.
//  - 걸리면 보내지 않는다. 고객 이름 목록을 못 읽어도 보내지 않는다(모르면 막는다).
//  - 기록·바깥으로 가는 답에는 걸린 글자를 싣지 않는다 — 종류와 개수만(words는 부른 쪽 안에서만 쓰는 것).
// 이 파일에는 바깥으로 보내는 코드가 없다(보내기는 Federation.js aiAskMany_). 시험: node tools/free-gate-check.js
// 글 갈래(mode):
//  issue — 사건에서 떼어 낸 쟁점·질문. 가장 엄하게(모르는 사람 이름 꼴까지)
//  guide — 우리 지침·템플릿. 번호·아는 고객 이름·이름표 뒤 이름
//  law   — 공개된 법령 원문. 주민번호·휴대전화·이메일 꼴만
// ============================================================
// 사무소가 스스로 밝히는 이름(홈페이지·지침에 있는 공개 정보) — 고객 이름이 아니다
var FREE_GATE_OWN_ = ['조종호', '이음세무컨설팅', '이음 세무컨설팅', '홍길동', '홍길순'];

// 보낼 글에서 조문 뒤 동그라미 항 번호를 괄호로 — 그냥 고르면 「§5①」이 「§51」이 되어 다른 조문으로 읽힌다(2026-12-24). 조문 뒤에 붙은 것만 바꾸므로 동그라미로 적은 번호는 그대로 걸린다
function freeGateJo_(text) {
  return String(text == null ? '' : text).replace(/((?:§|제)\s?\d{1,3}(?:조)?(?:의\s?\d{1,2})?\s?)([①-⑳]{1,6})(?![①-⑳]|\d(?!\d?(?:의\s?\d{1,2})?\s?호))/g, function (_, a, b) {
    return a + b.split('').map(function (c) { return '(' + (c.charCodeAt(0) - 0x245F) + ')'; }).join('');
  });
}
function freeGateNorm_(text) {
  return String(text == null ? '' : text).normalize('NFKC')
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u3164]/g, '')
    .replace(/[\u2010-\u2015\u2212\u30FC\u2043\u02D7~∼〜]/g, function (c) { return /[~∼〜]/.test(c) ? c : '-'; })
    .replace(/[\u00A0\u2000-\u200A\u3000]/g, ' ');
}
// 글자마다 띄운 번호(「9 0 0 1 0 1 - 1 …」)를 붙인 사본
function freeGateTight_(t) { return t.replace(/(?:\d[ \t]*[-.]?[ \t]+){5,}\d/g, function (s) { return s.replace(/[ \t]/g, ''); }); }

// 번호 꼴 — [종류, 정규식, 어느 갈래에서(l=law까지, g=guide부터, i=issue만)]
function freeGateNumRules_() {
  return [
    ['주민·외국인등록번호', /(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[\s.\-\/·]{0,3}[1-8][\d*xX●○]{6}(?!\d)/g, 'l'],
    ['주민·외국인등록번호', /(?<!\d)\d{6}\s*-\s*[1-8*](?:[*xX●○]{2,6}|(?!\d))/g, 'l'],
    ['휴대전화', /(?<!\d)(?:\+?82[\s.\-)]*)?0?1[016789][\s.\-)]{0,3}\d{3,4}[\s.\-]{0,3}\d{4}(?!\d)/g, 'l'],
    ['이메일', /[A-Za-z0-9._%+\-]+\s?@\s?[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+/g, 'l'],
    ['전화', /(?<!\d)\(?0(?:2|[3-6]\d|70|80|50\d)\)?[\s.\-)]{1,3}\d{3,4}[\s.\-]{1,3}\d{4}(?!\d)/g, 'g'],
    ['전화', /(?<!\d)1[568]\d{2}-\d{4}(?![\d-])/g, 'g'],
    ['전화(한글)', /[공영]\s?일\s?[공영일육칠팔구](?:[\s\-]*[공영일이삼사오육칠팔구]){7,8}/g, 'g'],
    ['사업자등록번호', /(?<!\d)\d{3}\s?-\s?\d{2}\s?-\s?\d{5}(?!\d)/g, 'g'],
    ['법인·생년 번호', /(?<!\d)\d{6}\s?-\s?\d{7}(?!\d)/g, 'g'],
    ['카드번호', /(?<!\d)\d{4}[\s\-]\d{4}[\s\-]\d{4}[\s\-]\d{3,4}(?!\d)/g, 'g'],
    ['계좌번호', /(?<![\d\-])\d{2,6}(?:-\d{1,8}){2,4}(?![\d\-])/g, 'g', function (s) { return s.replace(/\D/g, '').length >= 10; }],
    ['계좌번호', /(?:계좌|통장|예금주|입금)[^\n\d]{0,14}\d[\d\- ]{8,}\d/g, 'g'],
    ['이름표 붙은 번호', /(?:사업자|법인|주민|외국인|운전면허|여권|카드|문서\s?확인|발급|접수|관리|고유|전자납부|사건)\s?(?:등록\s?|확인\s?)?번호[^\n가-힣\d]{0,6}[A-Z]{0,2}\d[\d\-]{5,}/g, 'g'],
    ['여권번호', /(?<![A-Za-z0-9])[MSRODG](?:\d{8}|\d{3}[A-Z]\d{4})(?![A-Za-z0-9])/g, 'g'],
    ['차량번호', /(?<![\d가-힣])\d{2,3}[가나다라마거너더러머버서어저고노도로모보소오구누두루무부수우주하허배]\s?\d{4}(?![\d년])/g, 'g'],
    ['파일 주소', /(?:drive|docs|sheets|script)\.google\.com\S*/gi, 'g'],
    ['파일 주소', /(?<![A-Za-z0-9_\-])1[A-Za-z0-9_\-]{32}(?![A-Za-z0-9_\-])/g, 'g'],
    ['긴 번호', /(?<![\d,.])\d{10,}(?![\d,]|\s*(?:원|주|㎡))/g, 'i'],
    ['주소', /(?<!\d)\d{1,4}\s?동\s?\d{2,4}\s?호/g, 'g'],
    ['주소', /[가-힣A-Za-z0-9]{2,}(?:아파트|빌라|오피스텔|맨션|타워|빌딩|팰리스|자이|푸르지오|래미안|힐스테이트|아이파크|e편한세상)\s?(?:제?\d{1,4}\s?(?:동|호|차))/g, 'g'],
    ['주소', /[가-힣]{1,6}\d{0,2}(?:동|리|가|읍|면)\s?(?:산\s?)?\d{1,4}(?:-\d{1,4})?\s?번지?(?![가-힣])/g, 'g'],
    ['주소', /[가-힣]{1,6}\d{0,2}(?:동|리)\s(?:산\s?)?\d{1,4}-\d{1,4}(?!\d)/g, 'g'],
    ['주소', /(?:시|군|구|읍|면)\s[가-힣0-9·]{1,10}(?:대로|로|길)(?:\s?\d{1,4}번?길)?\s?\d{1,4}(?:-\d{1,4})?(?![\d가-힣])/g, 'g'],
    ['주소', /[가-힣]{2,8}(?:대로|로)\s?\d{1,4}번?길\s?\d{0,4}/g, 'g'],
    ['주소', /(?<![가-힣])[가-힣]{1,6}(?:특별시|광역시|시|군|구)\s[가-힣]{1,5}\d?(?:읍|면|동|리)(?![가-힣]{2})/g, 'i', function (s) { return !/^(?:당시|다시|즉시|일시|동시|혹시|역시|수시|반드시|필시)\s|(?:이면|으면|하면|되면)$/.test(s) && !/(?:의|각|해당|시·|동일|다른)\s/.test(s) && !/\s(?:변동|이동|부동|공동|자동|활동|행동|노동|방면|측면|전면|관리|처리|정리|권리|대리|거리|서면|지면|이면|하면|되면)$/.test(s); }],
    ['생년월일', /생년월일[^\n\d]{0,6}\d{2,4}\s?[.\-년\/]\s?\d{1,2}\s?[.\-월\/]\s?\d{1,2}/g, 'g'],
    ['회사 이름', /(?:㈜|\((?:주|유|재|사|합)\))\s?[가-힣A-Za-z0-9]{2,}|[가-힣A-Za-z0-9]{2,}\s?(?:㈜|\((?:주|유)\))(?![가-힣])/g, 'g', function (s) { return !/(?:상법|법인|이음)/.test(s); }],
    ['회사 이름', /(?<![가-힣])(?:주식회사|유한회사|의료법인|재단법인|사단법인|학교법인|종교법인|농업회사법인|영농조합법인)\s[가-힣A-Za-z0-9]{2,}/g, 'i', function (s) { return !freeGateCommon_(s.replace(/^\S+\s/, '')); }],
    ['회사 이름', /[가-힣A-Za-z0-9]{2,}주식회사(?![가-힣]{2})/g, 'i', function (s) { return !/^(?:비상장|상장|일반|신설|존속|피합병|외국|가족|소규모)/.test(s); }]
  ];
}
// 회사 갈래 낱말 뒤에 오는 보통 낱말(「주식회사 설립」 「의료법인 출연」)
function freeGateCommon_(w) {
  return /^(?:설립|등[이의은을에]?|및|또는|발행|합병|분할|해산|청산|주식|주주|대표|임원|이사|감사|정관|출연|출자|전환|형태|경우|여부|명의|소유|운영|기부|세무|지분|간|외|내|관련|가업|비영리|공익|인가|허가|의|가|를|은|는|로|에|와|과|인|이|으로|에게|에서|처럼|같은)/.test(w);
}
var FREE_GATE_LABEL_ = '성\\s?명|이\\s?름|고객명?|의뢰인|피상속인|상속인|망인|사망자|증여자|수증자|수증인|양도인|양수인|매도인|매수인|임대인|임차인|납세자|납세의무자|신고인|신청인|청구인|대리인|대표자|대표이사|예금주|소유자|채무자|채권자|담당자|배우자|자녀|아들|딸|부친|모친|아버지|어머니|남편|아내|장남|차남|장녀|차녀|동생|형|누나|언니|오빠|며느리|사위|손자|손녀|세대주|세대원|망|故';
var FREE_GATE_PART_ = '(?:에게서|에게|으로|이가|이는|이의|이를|께서|한테|[은는이가을를의와과도로])?';
// 이름표 뒤에 흔히 오는 말(이름이 아님) — 서식·법령 낱말 목록(NameWords.js)이 못 거르는 것
// 낱말 그대로이거나 받침에 맞는 조사가 붙었을 때만 거른다 — 앞머리만 보면 「전원○」 「주소○」 「이상○」 같은 이름이 샌다
var FREE_GATE_NOT_ = '전원 전부 각각 모두 사망 주소 공제 신고 부담 한테 현재 현금 기준 방법 구분 기타 한쪽 한명 모든 하나 위해 조건 선택 여러 이외 이상 이하 이후 이전 이내 전체 변동 양쪽 우선 지위 공동 명의 지분 인지 주택 차용 한하 하여 나온 이면 이라 이며 이고 이나 이란 이런 이때 이미 이와 이를 이의 이는 이에 이로 원이 원가 인가 아닌 나머지 나오지 이러한 이로써 이므로 이더라 이지만 하더라 하지만 하려면 하였다 하므로 하도록 하면서 하는지 하는데 하였고 하여야'.split(' ');
// 이름에 쓰지 않는 끝(「고치면」 「안분된」 「유리할」)·법령 줄임말(「조특령」)
var FREE_GATE_TAIL_ = /(?:면|된|될|할|다|려고|시고|었고|았고|였고|했고|하고|세요|가요|나요|네요|하는|되는|나오는|하여|되어|는가|은가|인가|인지|는지|었던|했던|에게|에서|까지|부터|처럼|마다|값|률|율|씩|들|액|례|눠서|겨서|나눠|워라|워야|르게|므로|시며|하신|치심|웠나|겼나|았을|었을|했을|으며|으니|돼|르는|워서|기로)$|특[법령칙공]$/;
function freeGateNotName_(w) {
  if (FREE_GATE_NOT_.indexOf(w) >= 0 || (w.length > 2 && FREE_GATE_TAIL_.test(w))) return true;
  if (/^(?:없|있|이[며고])/.test(w)) return true;
  // 아는 두 글자 낱말 + 이름 끝에 잘 안 쓰는 글자(정리해·조사분·방법별·감정가…) — 이름에 흔한 끝 글자(용·형·순·상·간)는 넣지 않는다
  if (w.length === 3 && /[해분업본줄창적법권급측쪽째별가]/.test(w[2]) && nameWordIs_(w.slice(0, 2), false)) return true;
  return w.length === 3 && nameWordPart_(w[1], w[2]) && FREE_GATE_NOT_.indexOf(w.slice(0, 2)) >= 0;
}

function freeGateEsc_(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
// sure = 「성명: ○○○」 「○○○ 씨」처럼 이름 자리가 분명한 때 — 조사가 붙은 낱말로 보지 않는다(「이상은 씨」)
function freeGateNameShape_(w, sure) {
  if (!/^[가-힣]{2,4}$/.test(w) || FREE_GATE_OWN_.indexOf(w) >= 0) return false;
  if (sure ? FREE_GATE_NOT_.indexOf(w) >= 0 || nameWordIs_(w, false) : freeGateNotName_(w) || nameWordIs_(w, true)) return false;
  if (w === '안내장' && !sure) return false; // 홍보 글 「안내장」(2026-12-30) — 「성명: 안내장」 「안내장 님」처럼 이름 자리가 분명하면 그대로 막는다
  if (w.length === 4) return CPF_SURNAME2_.test(w);
  return CPF_SURNAME_.slice(0, 96).indexOf(w[0]) >= 0 || CPF_SURNAME2_.test(w);
}
// 걸린 자리 찾기 → [{ kind, at, len, w }] (글은 이미 고른 것 — freeGateNorm_)
function freeGateFind_(t, mode, names) {
  var lv = mode === 'law' ? 0 : (mode === 'guide' ? 1 : 2), need = { l: 0, g: 1, i: 2 }, out = [];
  freeGateNumRules_().forEach(function (r) {
    if (need[r[2]] > lv) return;
    var m; r[1].lastIndex = 0;
    while ((m = r[1].exec(t))) { if (!m[0]) { r[1].lastIndex++; continue; } if (!r[3] || r[3](m[0])) out.push({ kind: r[0], at: m.index, len: m[0].length, w: m[0] }); }
  });
  if (lv === 0) return out;
  var push = function (kind, at, w) { out.push({ kind: kind, at: at, len: w.length, w: w }); }, m;
  // 아는 고객 이름 — 글자를 띄운 것(「홍 길 동」)도. 두 글자이거나 보통 낱말과 같은 이름은 낱말로 따로 섰을 때만
  (names || []).forEach(function (n) {
    n = freeGateNorm_(n).replace(/\s+/g, ''); if (n.length < 2 || FREE_GATE_OWN_.indexOf(n) >= 0) return;
    var hangul = /^[가-힣]+$/.test(n), word = nameWordIs_(n, false);
    if (hangul && word && lv === 1) return; // 지침에서 보통 낱말과 같은 이름은 이름표 뒤에서만(아래)
    var body = n.split('').map(freeGateEsc_).join('[ \\t]?');
    var re = new RegExp(n.length === 2 || word ? '(?<![가-힣])' + n + FREE_GATE_PART_ + '(?![가-힣])' : body, 'g');
    while ((m = re.exec(t))) push('고객 이름', m.index, m[0]);
    if (lv === 2 && hangul && n.length === 3) { // 성을 뗀 이름(「길동이가」 「길동 씨」)
      re = new RegExp('(?<![가-힣])' + n.slice(1) + '(?:이가|이는|이의|이에게|이를|이한테|이랑|\\s?씨|\\s?님|\\s?군|\\s?양)(?![가-힣])', 'g');
      while ((m = re.exec(t))) push('고객 이름', m.index, m[0]);
    }
  });
  var known = {}; (names || []).forEach(function (n) { known[String(n).replace(/\s+/g, '')] = 1; });
  // 이름표 뒤 이름 꼴
  var re2 = new RegExp('(?<![가-힣])(?:' + FREE_GATE_LABEL_ + ')(?:[이은는](?= ))?([ \\t]*[:|(\\[「<]?)[ \\t]*([가-힣](?:[ \\t]?[가-힣]){1,3}?)(?=' + FREE_GATE_PART_ + '(?:[^가-힣]|$))', 'g');
  while ((m = re2.exec(t))) {
    var w = m[2].replace(/\s/g, ''), run = /[^\s]/.test(m[1]) ? /^[가-힣]*/.exec(t.slice(m.index + m[0].length - m[2].length))[0] : '';
    if (run.length === 3 && freeGateNameShape_(run, true)) { push('사람 이름 꼴', m.index + m[0].length - m[2].length, run); re2.lastIndex = m.index + m[0].length; continue; } // 「성명: 이상은」 — 「이상+은」으로 끊지 않는다
    if (known[w] || freeGateNameShape_(w, /[^\s]/.test(m[1]))) push('사람 이름 꼴', m.index + m[0].length - m[2].length, m[2]);
    re2.lastIndex = m.index + Math.max(1, m[0].length - m[2].length);
  }
  // 부르는 말 앞 이름 꼴
  var re3 = /(?<![가-힣])([가-힣]{2,4})\s?(?:님|씨|귀하|여사|사장|회장|선생|세무사|변호사|회계사)(?![가-힣]{2})/g;
  while ((m = re3.exec(t))) if (freeGateNameShape_(m[1], /[님씨귀]/.test(m[0].slice(m[1].length)))) push('사람 이름 꼴', m.index, m[1]);
  if (lv === 2) {
    // 따로 선 세 글자가 이름 꼴이고 서식·법령 낱말에도 없으면 막는다(모르는 사람 이름)
    var re4 = /(?<![가-힣])([가-힣]{3,6})(?![가-힣])/g;
    while ((m = re4.exec(t))) {
      var a = m[1], b = a.length > 3 ? a.slice(0, 3) : a;
      if (a.length > 3 && !/^(?:에게서|에게|으로|이가|이는|께서|한테|은|는|이|가|을|를|의|와|과|도|로)$/.test(a.slice(3))) continue;
      if (a.length > 3 && b[2] === '으' && a[3] === '로') continue; // 「기억으로」 = 기억+으로
      if (a.length > 3 && nameWordIs_(a.slice(0, 2), false)) continue; // 「지분율은」 같은 낱말+낱말
      if (freeGateNameShape_(b)) push('사람 이름 꼴', m.index, b);
    }
    // 「매장관리」 속 장관·「카드뉴스」 속 뉴스만 뺀다(2026-12-30) — 앞에 다른 글자가 붙은 것(「신용카드뉴스」)과 따로 선 장관·뉴스는 그대로 막는다
    var re5 = /[가-힣]\s?모\s?씨|국회의원|(?<!부\s?)(?!(?<=(?<![가-힣])매)장관리)장관|연예인|(?<![가-힣])가수(?![가-힣]?금)|(?<![가-힣])배우(?!자)|운동선수|재벌|그룹\s?(?:회장|총수)|언론|보도된|(?<!(?<![가-힣])카드)뉴스|유명인|(?<![가-힣])(?:시장|군수|도지사)(?:을|를)?\s?(?:지낸|역임|출신)/g;
    while ((m = re5.exec(t))) push('누구인지 짐작되는 말', m.index, m[0]);
  }
  return out;
}

// 검사 — { ok, hits:[{kind,n}], why, words } · words는 부른 쪽만 보는 것(기록·바깥 금지)
//  opts: { mode, names(없으면 고객관리·작업관리에서 읽음), law(공개 법령 원문 — law 갈래로 따로 봄) }
function freeGateCheck_(text, opts) {
  opts = opts || {};
  try {
    var mode = opts.mode || 'issue', names = opts.names;
    if (mode !== 'law' && !names) names = freeGateNames_();
    if (mode !== 'law' && !(names && names.length)) return { ok: false, hits: [], words: [], why: '고객 이름 목록을 읽지 못해 보내지 않음' };
    var t = freeGateNorm_(text), hits = freeGateFind_(t, mode, names), tight = freeGateTight_(t);
    if (tight !== t) hits = hits.concat(freeGateFind_(tight, 'law', []), mode === 'law' ? [] : freeGateFind_(tight, mode, names));
    if (opts.fixed && mode !== 'law') { var ft = freeGateNorm_(opts.fixed), fg = freeGateTight_(ft); hits = freeGateOwn_(hits, freeGateFind_(ft, mode, names).concat(tight !== t ? freeGateFind_(fg, mode, names) : [])); }
    if (opts.law) { var lt = freeGateNorm_(opts.law); hits = hits.concat(freeGateFind_(lt, 'law', [])); }
    var by = {}, words = []; hits.forEach(function (h) { by[h.kind] = (by[h.kind] || 0) + 1; if (words.indexOf(h.w) < 0) words.push(h.w); });
    var ks = Object.keys(by);
    return { ok: !ks.length, hits: ks.map(function (k) { return { kind: k, n: by[k] }; }), words: words, why: ks.map(function (k) { return k + ' ' + by[k]; }).join(' · ') };
  } catch (e) { return { ok: false, hits: [], words: [], why: '검사 오류로 보내지 않음' }; } // 오류 글에 내용이 섞일 수 있어 싣지 않는다
}
// 코드에 적힌 물음 틀(opts.fixed — 고객 글이 들어갈 자리가 없는 글)에 스스로 든 낱말이 고객 이름과 같을 때(「기타」 같은 이름) 그 수만큼만 뺀다.
// 틀보다 한 번이라도 더 나오면 그대로 막고, 번호·주소 등 이름이 아닌 것은 빼지 않는다
function freeGateOwn_(hits, own) {
  var left = {}; own.forEach(function (h) { if (/이름/.test(h.kind)) { var k = h.kind + '|' + h.w; left[k] = (left[k] || 0) + 1; } });
  return hits.filter(function (h) { var k = h.kind + '|' + h.w; if (left[k] > 0) { left[k]--; return false; } return true; });
}
// 아는 고객·납세자 이름 — 10분 기억(한 실행 안)
var FREE_GATE_NAMES_ = null;
function freeGateNames_() {
  if (FREE_GATE_NAMES_ && Date.now() - FREE_GATE_NAMES_.at < 600000) return FREE_GATE_NAMES_.v;
  var v = improve_peopleNames_() || []; // 못 읽으면 빈 목록 → 검사가 막는다
  if (v.length) FREE_GATE_NAMES_ = { at: Date.now(), v: v };
  return v;
}
// 지침처럼 가려서 보내도 되는 글 — 걸린 자리를 [가림]으로 바꾸고 다시 검사. 남으면 blocked
function freeGateMask_(text, opts) {
  opts = opts || {}; var mode = opts.mode || 'guide', names = opts.names || freeGateNames_(), t = freeGateNorm_(freeGateJo_(text)), n = 0;
  if (!names.length) return { text: '', masked: 0, blocked: true };
  freeGateFind_(t, mode, names).sort(function (a, b) { return b.at - a.at || b.len - a.len; }).reduce(function (lim, h) {
    if (h.at + h.len > lim) { if (h.at >= lim) return lim; h.len = lim - h.at; }
    t = t.slice(0, h.at) + '[가림]' + t.slice(h.at + h.len); n++; return h.at;
  }, Infinity);
  return { text: t, masked: n, blocked: !freeGateCheck_(t, { mode: mode, names: names }).ok };
}

// ── 사건 쟁점을 법률 물음으로 바꾸기 — 이름 → 갑·을·병, 날짜 → 모두 같은 날수만큼 옮김(해는 그대로), 금액 → 앞 두 자리만 ──
function freeGateDates_(t) {
  var out = [], m, re = /(?<!\d)((?:19|20)\d{2})(\s?년\s?|\s?[.\-\/]\s?)(\d{1,2})(\s?월\s?|\s?[.\-\/]\s?)(\d{1,2})(?!\d)/g;
  while ((m = re.exec(t))) { var d = new Date(Date.UTC(+m[1], +m[3] - 1, +m[5])); if (d.getUTCMonth() === +m[3] - 1) out.push({ at: m.index, m: m, d: d }); }
  return out;
}
// [2027-01-01] 법에 정해진 날짜 — 붙일 조문의 본문에 있는 날짜. 개정·시행 표시(<개정 …>)에만 있는 날짜는 「개정·시행·공포」라고 적은 것만
function freeGateLawDays_(law, t, ds) {
  law = String(law || ''); if (!law) return [];
  var key = function (x) { return x.d.getTime(); }, body = {}, tag = {};
  freeGateDates_(law).forEach(function (x) { tag[key(x)] = 1; }); freeGateDates_(law.replace(/<[^>]*>|\[[^\]]*\]/g, ' ')).forEach(function (x) { body[key(x)] = 1; });
  return ds.filter(function (x) { return body[key(x)] || (tag[key(x)] && /^\s?일?[.\s]*(?:자로?\s?)?(?:개정|시행|공포)/.test(t.slice(x.at + x.m[0].length, x.at + x.m[0].length + 12))); });
}
function freeGateRound_(v) { if (!(v >= 1000000)) return v; var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10 + 1e-9) - 1); return Math.round(v / p) * p; }
function freeGateWon_(v) {
  var e = Math.floor(v / 1e8), r = Math.round((v % 1e8) / 1e4);
  return (e ? e + '억' : '') + (r ? (e ? ' ' : '') + String(r).replace(/\B(?=(\d{3})+$)/g, ',') + '만' : '') + '원';
}
function freeGateBlur_(text, opts) {
  opts = opts || {};
  var names = opts.names || freeGateNames_(); if (!names.length) return { ok: false, text: '', why: '고객 이름 목록을 읽지 못해 보내지 않음', words: [] };
  var t = freeGateNorm_(freeGateJo_(text)), al = '갑을병정무기경신임계', used = {}, k = 0;
  // 이름(긴 것부터)
  names.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
    n = freeGateNorm_(n).replace(/\s+/g, ''); if (n.length < 3 || FREE_GATE_OWN_.indexOf(n) >= 0 || nameWordIs_(n, false)) return;
    var re = new RegExp(n.split('').map(freeGateEsc_).join('[ \\t]?'), 'g'); if (!re.test(t)) return;
    var a = k < al.length ? al[k] : '제' + (k + 1) + '인'; k++; used[a] = n; re.lastIndex = 0; t = t.replace(re, a);
  });
  // 날짜 — 간격은 그대로. 해가 바뀌면 적용 법이 달라지므로 모두 같은 해에 남는 날수만 쓴다
  //  법에 정해진 날짜는 그대로 두되, 사건 날짜와 앞뒤가 뒤집히지 않는 날수만 쓴다. 그런 날수가 없으면 예전처럼 모두 함께 옮긴다
  var all = freeGateDates_(t), fix = freeGateLawDays_(opts.law, t, all), ds = all.filter(function (x) { return fix.indexOf(x) < 0; }), shift = 0;
  var days = function () {
    var cand = []; for (var s = -12; s <= 12; s++) if (Math.abs(s) >= 3 && ds.every(function (x) { var n = x.d.getTime() + s * 864e5; return new Date(n).getUTCFullYear() === x.d.getUTCFullYear() && fix.every(function (f) { var g = f.d.getTime(); return (x.d.getTime() < g) === (n < g) && (x.d.getTime() > g) === (n > g); }); })) cand.push(s);
    return cand;
  };
  if (ds.length) {
    var cand = days(); if (!cand.length && fix.length) { ds = all; fix = []; cand = days(); }
    if (!cand.length) return { ok: false, text: '', why: '날짜를 바꿀 수 없음(해의 처음과 끝이 함께 있음) — 날짜를 달까지만 적을 것', words: [] };
    shift = cand[Math.floor((opts.rand || Math.random)() * cand.length)];
    ds.reverse().forEach(function (x) { var n = new Date(x.d.getTime() + shift * 864e5), m = x.m; t = t.slice(0, x.at) + n.getUTCFullYear() + m[2] + ('0' + (n.getUTCMonth() + 1)).slice(m[3].length === 2 ? -2 : (n.getUTCMonth() + 1 > 9 ? -2 : -1)) + m[4] + ('0' + n.getUTCDate()).slice(m[5].length === 2 ? -2 : (n.getUTCDate() > 9 ? -2 : -1)) + t.slice(x.at + m[0].length); });
  }
  // 금액
  var num = function (s) { return parseFloat(String(s).replace(/,/g, '')) || 0; };
  t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s?억(?:\s?(\d[\d,]*)\s?(천만|백만|만))?\s?(\d[\d,]*)?\s?원?/g, function (all, a, b, u, c) {
    var v = num(a) * 1e8 + (b ? num(b) * (u === '천만' ? 1e7 : (u === '백만' ? 1e6 : 1e4)) : 0) + (c ? num(c) : 0), tail = /\s$/.test(all) ? ' ' : ''; return freeGateWon_(freeGateRound_(v)) + tail;
  }).replace(/(?<![\d억,])(\d[\d,]*)\s?(천만|백만|만)\s?원/g, function (all, b, u) { return freeGateWon_(freeGateRound_(num(b) * (u === '천만' ? 1e7 : (u === '백만' ? 1e6 : 1e4)))); })
    .replace(/(?<![\d,.])(\d{1,3}(?:,\d{3}){2,}|\d{7,})(?=\s?원)/g, function (all) { return String(freeGateRound_(num(all))).replace(/\B(?=(\d{3})+$)/g, ','); })
    .replace(/(?<![\d,.])\d{1,3}(?:,\d{3}){2,}(?!\s?(?:원|,|\d))/g, function (all) { return String(freeGateRound_(num(all))).replace(/\B(?=(\d{3})+$)/g, ','); });
  var c = freeGateCheck_(t, { mode: 'issue', names: names });
  return { ok: c.ok, text: c.ok ? t : '', why: c.why, hits: c.hits, words: c.words, map: used, shift: shift };
}
