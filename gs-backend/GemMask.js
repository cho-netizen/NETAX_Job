// ============================================================
// [2027-01-01] 사건 검토서를 제미나이 앱에 보낼 때 가리기와 되돌리기
// 세무사님 「그렇게 가리면 된다. 다만 가리는 기준이 있어야 하겠다」 「여러팀에서 제미나이를 호출할 수 있으니 … 교통정리를 해 줄 필요가 있다」
// 기준: 총괄관리자/_기록/제미나이_검토서_가리는기준안_20270101.md
//  - 사건마다 표시 하나(K72). 바꾼 이름에는 늘 표시를 붙인다(K72사람1). 같은 사건이면 어느 팀이 언제 물어도 같은 이름, 다른 사건이면 같은 분이라도 다른 이름.
//  - 이름은 여기 한 곳에서만 짓고 이름표 파일에 적는다. 이름표는 밖으로 보내지 않는다.
//  - 금액·거래 날짜·면적·지분·가족 관계·조문·공개 판례는 그대로 둔다(무료 API로 나가는 글은 FreeGate.js의 freeGateBlur_ 그대로 — 여기와 섞지 말 것).
//  - 돌아온 답에 다른 사건의 표시가 있으면 되돌리지 않는다.
// 이 서버는 바깥으로 보내지 않는다 — 가린 글을 화면에 주고, 보내는 것은 대표가 제미나이 전용창에서 「보내기」를 누르실 때다. 시험: node tools/gem-mask-check.js
// ============================================================
var GK_FILE_ = '_제미나이_이름표.json';
var GK_KIND_ = { p: '사람', c: '회사', a: '물건', d: '동네' };
var GK_ANY_ = /([A-HJ-NP-Z]\d{2})\s?(사람|회사|물건|동네)\s?(\d+)/g;
var GK_SIDO_ = { 서울: '서울', 부산: '부산', 대구: '대구', 인천: '인천', 광주: '광주', 대전: '대전', 울산: '울산', 세종: '세종', 경기: '경기', 강원: '강원', 충청북: '충북', 충북: '충북', 충청남: '충남', 충남: '충남', 전라북: '전북', 전북: '전북', 전라남: '전남', 전남: '전남', 경상북: '경북', 경북: '경북', 경상남: '경남', 경남: '경남', 제주: '제주' };
// 시·군·구 이름(시·도마다). 같은 이름이 여러 곳인 중구·동구 같은 것은 시·도를 적지 않는다
var GK_SGG_ = {
  서울: '종로 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포 양천 구로 금천 영등포 동작 관악 서초 강남 송파 강동',
  부산: '영도 부산진 동래 해운대 사하 금정 연제 수영 사상 기장', 대구: '수성 달서 달성 군위', 인천: '미추홀 연수 남동 부평 계양 강화 옹진', 광주: '광산', 대전: '유성 대덕', 울산: '울주',
  경기: '수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 양주 포천 여주 연천 가평 양평 장안 권선 팔달 영통 수정 중원 분당 만안 동안 상록 단원 덕양 일산동 일산서 처인 기흥 수지',
  강원: '춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 양양', 충북: '청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양 상당 서원 흥덕 청원', 충남: '천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안 동남 서북',
  전북: '전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안 완산 덕진', 전남: '목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안',
  경북: '포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉', 경남: '창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 남해 하동 산청 함양 거창 합천 의창 성산 마산합포 마산회원 진해', 제주: '제주 서귀포', '': '중 동 서 남 북 고성'
};
// 동 이름처럼 쓰지만 「동」이 안 붙는 동네
var GK_TOWN_ = { 경기: '판교 분당 동탄 위례 광교 일산 평촌 산본 운정 미사 배곧 별내 다산신도시 옥정', 서울: '여의도 잠실 마곡 상암 목동', 인천: '송도 청라 영종도' };
// 「동」으로 끝나지만 동네가 아닌 말
var GK_NOTDONG_ = ' 변동 이동 부동 공동 자동 활동 행동 노동 작동 운동 감동 충동 진동 연동 합동 협동 아동 수동 능동 상동 전동 구동 냉동 발동 파동 격동 출동 유동 거동 선동 가동 제동 태동 준동 반동 난동 약동 별동 본동 각동 해당동 동동 생동 요동 기동 이동동 재이동 미변동 영동 하동 안동 강동 성동 남동 시동 추동 율동 소동 폭동 역동 경동 공공활동 경제활동 영업활동 가격변동 주소이동 지분변동 소유권변동 세대변동 권리변동 가사노동 근로활동 ';
var GK_BANK_ = /(?<![가-힣])(?:국민|신한|우리|하나|농협|기업|산업|수협|제일|씨티|대구|부산|경남|광주|전북|제주|아이엠|카카오|케이|토스|NH농협|KB국민|IBK기업|SC제일|KEB하나|새마을)\s?(?:은행|금고|뱅크)|(?<![가-힣])(?:카카오|케이|토스)뱅크|새마을금고|(?<![가-힣])[가-힣]{2,4}(?:신협|신용협동조합|농업협동조합|축협)/g;
var GK_ILL_ = /(?:파킨슨|알츠하이머|크론|루게릭|메니에르)\s?병|(?:위|간|폐|대장|직장|유방|췌장|담도|담낭|갑상선|전립선|자궁|난소|방광|신장|식도|후두|혈액|뇌|피부|구강)암|[가-힣]{2,6}증후군|백혈병|림프종|치매|뇌졸중|뇌경색|뇌출혈|심근경색|협심증|간경화|간경변|우울증|조현병|공황장애|당뇨병?|고혈압|신부전증?|폐렴|결핵|뇌종양|골수종/g;
var GK_SHOP_ = '칼국수|국밥|식당|갈비|냉면|횟집|분식|치킨|반점|약국|의원|치과|한의원|병원|학원|어린이집|유치원|카페|베이커리|제과|마트|슈퍼|상회|상사|공업사|정밀|산업|물산|유통|미용실|헤어샵|세탁소|모텔|호텔|펜션|요양원|교회|사찰|농원|농장|주유소|카센터|철물점|인쇄소|출판사|공인중개사';
var GK_SHOPWORD_ = /^(?:일반|대형|소형|개인|공동|종합|대학|한방|치과|정신|요양|국립|시립|동네|전문|입시|보습|무인|소규모|기존|신규|해당|다른|같은|인근|관련|제조|서비스|농림|수산|관광|숙박|부동산|중소|영리|비영리|의료|교육|외식|프랜차이즈|정밀|운영|임대|상가)$/;
var GK_STOP_ = [
  [/(?:방송|신문|뉴스|언론|기사|유튜브|인터뷰|잡지|TV|텔레비전)[^\n.]{0,12}(?:소개|보도|출연|나온|나왔|실린|실렸|게재|화제)|보도된|유명인|연예인|국회의원|운동선수|재벌|(?:시장|군수|도지사|장관)(?:을|를)?\s?(?:지낸|역임|출신)/, '누구인지 짐작되는 말'],
  [/범칙\s?조사|조세범|검찰|(?:형사\s?)?고발(?!\s?(?:대상이?\s?)?(?:아님|아니|없))/, '고발·범칙조사 사건']
];

var GK_ROLE_ = '(양도인|양수인|매도인|매수인|의뢰인|피상속인|상속인|증여자|수증자|임대인|임차인|납세자|대표이사|대표자|배우자|부친|모친|아버지|어머니|남편|아내|장남|차남|삼남|장녀|차녀|자녀|아들|딸|형|누나|언니|오빠|동생|며느리|사위|손자|손녀|고모|이모|삼촌)';

function gk_code_(used) {
  var L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', c, i = 0;
  do { c = L.charAt(Math.floor(Math.random() * 24)) + (10 + Math.floor(Math.random() * 90)); if (++i > 5000) throw new Error('사건 표시가 모자람'); } while (used[c]);
  return c;
}
function gk_new_(used) { return { code: gk_code_(used || {}), n: { p: 0, c: 0, a: 0, d: 0 }, map: {}, not: [] }; } // map: { 사람1: { k, w: [원래 글자들], role, at } }
function gk_keyOf_(t, w) { var q = w.replace(/\s+/g, ''); return Object.keys(t.map).filter(function (k) { return t.map[k].w.some(function (x) { return x.replace(/\s+/g, '') === q; }); })[0] || ''; }
function gk_give_(t, kind, words, ex) {
  words = words.filter(Boolean); var k = words.map(function (w) { return gk_keyOf_(t, w); }).filter(Boolean)[0] || '';
  if (!k) { k = GK_KIND_[kind] + (++t.n[kind]); t.map[k] = { k: kind, w: [] }; }
  words.forEach(function (w) { if (t.map[k].w.indexOf(w) < 0) t.map[k].w.push(w); });
  Object.keys(ex || {}).forEach(function (x) { if (ex[x] && !t.map[k][x]) t.map[k][x] = ex[x]; });
  return k;
}
function gk_rx_(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
var GK_JOSA_ = '(?:에게서|에게|으로|이가|이는|이의|이를|께서|한테|[은는이가을를의와과도로])';
// 바꾼 이름은 모두 숫자로 끝난다 — 숫자를 읽은 소리의 받침에 토씨를 맞춘다
function gk_josa_(last, j) {
  var c = String(last).slice(-1), b = /\d/.test(c) ? '013678'.indexOf(c) >= 0 : (c.charCodeAt(0) - 0xAC00) % 28 > 0, l = /\d/.test(c) ? '178'.indexOf(c) >= 0 : (c.charCodeAt(0) - 0xAC00) % 28 === 8;
  var P = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와']], i;
  for (i = 0; i < 4; i++) if (P[i].indexOf(j) >= 0) return P[i][b ? 0 : 1];
  return j === '으로' || j === '로' ? (b && !l ? '으로' : '로') : j;
}
// 글 속 자리들을 한꺼번에 바꾼다 — 이미 바꾼 자리는 다시 보지 않는다
function gk_swap_(s, t, words, tag) {
  words.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
    var body = /^[가-힣]{3,}$/.test(w) ? w.split('').join('[ \\t]?') : gk_rx_(w), lone = w.length <= 2;
    s = s.replace(new RegExp('(?<![A-Z]\\d{2})' + (lone || /^[가-힣]/.test(w) ? '(?<![가-힣])' : '') + body + '(' + GK_JOSA_ + '(?![가-힣]))?' + (lone ? '(?![가-힣])' : ''), 'g'), function (_, j) { return tag + (j ? gk_josa_(tag, /^이[가는의를]$/.test(j) ? j.slice(1) : j) : ''); });
  });
  return s;
}
var GK_ADDR_ = null;
function gk_addrRe_() {
  if (GK_ADDR_) return GK_ADDR_;
  var all = []; Object.keys(GK_SGG_).forEach(function (k) { all = all.concat(GK_SGG_[k].split(' ')); }); all.sort(function (a, b) { return b.length - a.length; });
  var sido = '(?:' + Object.keys(GK_SIDO_).sort(function (a, b) { return b.length - a.length; }).join('|') + ')(?:특별자치시|특별자치도|특별시|광역시|도|시)?', sgg = '(?:' + all.join('|') + ')(?:시|군|구)';
  var low = '[가-힣]{1,5}\\d{0,2}(?:읍|면|동|리|가)', lot = '(?:산\\s?)?\\d{1,4}(?:-\\d{1,4})?(?:\\s?번지)?(?!\\d|[,.]\\d|\\s?(?:년|월|일|원|억|만|천|%|㎡|m2|평|층|개|명|세대|주택|채|호\\b|조|항|차))', road = '[가-힣0-9·]{2,10}(?:대로|로|길)(?:\\s?\\d{1,4}번?길)?\\s?\\d{1,4}(?:-\\d{1,4})?(?![\\d가-힣])';
  var apt = '[가-힣A-Za-z0-9]{1,14}(?:아파트|빌라|오피스텔|맨션|타워|빌딩|팰리스|자이(?=\\s?(?:아파트|제?\\d))|푸르지오|래미안|힐스테이트|아이파크|캐슬|더샵|e편한세상|연립|주공)(?:\\s?제?\\d{1,4}(?:동|차|단지))?(?:\\s?제?\\d{1,5}호)?', ho = '(?:[가-힣A-Za-z]{2,12}[ \\t])?제?\\d{1,4}동\\s?제?\\d{2,5}호', room = '제?\\d{2,5}호';
  return (GK_ADDR_ = { sido: sido, sgg: sgg, low: low, lot: lot, road: road, apt: apt, ho: ho, room: room });
}
// 주소·동네 — 한 줄로 이어진 주소는 통째로 물건 하나로(시·도만 남김)
function gk_addr_(s, t) {
  var R = gk_addrRe_(), sp = '[ \\t]{0,2}', B = '(?<![가-힣A-Za-z0-9])';
  var head = '(?:(' + R.sido + ')' + sp + ')?((?:' + R.sgg + sp + '){0,2})((?:' + R.low + '[ \\t]{1,2}|' + R.low + '(?=' + sp + '\\d)){0,3})', tail = '(?:(?:[ ,(]{1,3}|[ \\t]?소재[ \\t]?|[ \\t]?외[ \\t]?)?(?:' + R.apt + '|' + R.ho + '|' + R.room + '|' + R.lot + ')\\)?)';
  var generic = /^(?:이|그|저|본|동|해당|위|각|한|두|세|다른|같은|소형|대형|일반|고가|재건축|분양|임대|신축|노후|기존|종전|나머지|보유|양도|취득|상속|증여|쟁점|대상|공동주택|주거용|업무용|수도권|지방|서울|경기)*(?:아파트|빌라|오피스텔|맨션|타워|빌딩|팰리스|연립|주공)$/;
  // ① 지번·도로명·아파트가 들어 있는 주소
  s = s.replace(new RegExp(B + head + '(' + R.road + '|' + R.lot + '|' + R.apt + '|' + R.ho + ')(' + tail + '*)', 'g'), function (all, sido, sgg, low, core, rest) {
    var c = core.trim(), isLot = /^(?:산\s?)?\d/.test(c) && !/동|호/.test(c), area = (low || '').trim();
    if (isLot && !area) return all; // 숫자만 있는 것은 주소가 아니다
    if (isLot && !sgg && !sido && GK_NOTDONG_.indexOf(' ' + area.split(/\s/).pop() + ' ') >= 0) return all;
    if (isLot && !sgg && !sido && !/산|-|번지/.test(c) && !/[동리]$/.test(area)) return all;
    if (!isLot && !sgg && !sido && !area && generic.test(c)) return all;
    if (/로$|길$/.test(c)) return all;
    var ws = [all.trim(), isLot ? area.split(/\s/).pop() + ' ' + c : /동\s?제?\d+호$/.test(c) && !area ? '' : c], ap = (c + ' ' + rest).match(new RegExp(R.apt, 'g')) || [], where = gk_sidoOf_(sido, sgg);
    ap.forEach(function (x) { var nm = x.replace(/\s?제?\d{1,4}(?:동|차|단지)?(?:\s?제?\d{1,5}호)?$/, '').trim(); if (!generic.test(nm)) { ws.push(x.trim()); if (nm !== x.trim() && !/동\s?\d+호|\d호/.test(x)) ws.push(nm); } });
    var town = (area + ' ' + (sgg || '')).trim().split(/\s+/)[0] ? gk_town_(t, (area || sgg || '').trim(), where) : '';
    var k = gk_give_(t, 'a', ws, { at: where, town: town }), m = /^[ \t]*/.exec(all)[0], z = /[ \t]*$/.exec(all)[0];
    return m + (where ? where + '의 ' : '') + '\u0001' + k + '\u0002' + z;
  });
  // ② 동·시군구만 적힌 것
  s = s.replace(new RegExp(B + '(?:(' + R.sido + ')' + sp + ')?((?:' + R.sgg + sp + '){1,2})((?:' + R.low + '[ \\t]?(?![가-힣])){0,3})(?=' + GK_JOSA_ + '?(?:에서|에|[^가-힣]|$))', 'g'), function (all, sido, sgg, low) {
    var w = gk_sidoOf_(sido, sgg), k = gk_town_(t, (low || sgg).trim(), w); return (w ? w + '의 ' : '') + '\u0001' + k + '\u0002' + /\s*$/.exec(all)[0];
  });
  Object.keys(GK_TOWN_).forEach(function (sd) { GK_TOWN_[sd].split(' ').forEach(function (w) { s = s.replace(new RegExp('(?:' + sd + '(?:도|시)?\\s)?(?<![가-힣])' + w + '(?:신도시)?(?=' + GK_JOSA_ + '?(?:에서|에|[^가-힣]|$))', 'g'), function () { return sd + '의 \u0001' + gk_town_(t, w, sd) + '\u0002'; }); }); });
  s = s.replace(/(?<![가-힣\d])([가-힣]{1,4}\d?동)(?=(?:에서|에|의|은|는|이|가|을|를|과|와|으로|로)?(?![가-힣]))/g, function (all, w) {
    if (GK_NOTDONG_.indexOf(' ' + w + ' ') >= 0 || /(?:변|이|활|행|노|운|공|자|연|작|합)동$/.test(w) && w.length > 2 || /^(?:한|두|세|네|몇|각|이|그|저)동$/.test(w)) return all;
    return '\u0001' + gk_town_(t, w, '') + '\u0002';
  });
  // ③ 앞에서 나온 동네 이름이 홀로 적힌 것(「산정리에서」)
  Object.keys(t.map).forEach(function (k) { if (t.map[k].k === 'd' && /^[가-힣]{1,5}\d?(?:읍|면|동|리)$/.test(t.map[k].w[0])) s = s.replace(new RegExp('(?<![가-힣])' + t.map[k].w[0] + '(?=' + GK_JOSA_ + '?(?:에서|에|[^가-힣]|$))', 'g'), '\u0001' + k + '\u0002'); });
  return s;
}
function gk_sidoOf_(sido, sgg) {
  if (sido) { var b = sido.replace(/(?:특별자치시|특별자치도|특별시|광역시|도|시)$/, ''); return GK_SIDO_[b] || GK_SIDO_[sido] || ''; }
  var g = String(sgg || '').trim().split(/\s+/)[0].replace(/[시군구]$/, ''); if (!g) return '';
  return Object.keys(GK_SGG_).filter(function (k) { return k && (' ' + GK_SGG_[k] + ' ').indexOf(' ' + g + ' ') >= 0; })[0] || '';
}
// 동네는 가장 작은 이름으로 알아본다(「마포구 성산동」과 「성산동」은 같은 동네)
function gk_town_(t, w, at) { var p = w.split(/\s+/), last = p[p.length - 1]; return gk_give_(t, 'd', [last], { at: at }); }

// 가리기 — t(이름표)에 새 이름을 보태며 바꾼다. names = 아는 고객 이름, o = { allow: ['누구인지 짐작되는 말'…] 대표가 괜찮다고 하신 것 }
// → { ok, text(맨 위 안내까지), body, why, stop, list: [{ tag, from, role }] }
function gk_mask_(text, t, names, o) {
  o = o || {}; names = names || [];
  if (!names.length) return { ok: false, text: '', why: '고객 이름 목록을 읽지 못해 보내지 않음', list: [] };
  var raw = String(text == null ? '' : text), stop = GK_STOP_.filter(function (x) { return x[0].test(raw) && (o.allow || []).indexOf(x[1]) < 0; }).map(function (x) { return x[1]; });
  if (stop.length) return { ok: false, text: '', stop: stop, why: stop.join(' · ') + ' — 보내지 않는 사건', list: [] };
  // 조문의 동그라미 번호는 (1) 꼴로 — 글자 고르기(NFKC)가 「①3호」를 「13호」로 만든다
  var s = freeGateNorm_(raw.replace(/[①-⑳]/g, function (c) { return '(' + (c.charCodeAt(0) - 0x245F) + ')'; }).replace(/㎡/g, '\u0003')).replace(/\u0003/g, '㎡');
  // 예규·판례 번호는 건드리지 않게 빼 둔다
  var keep = []; s = s.replace(/(?:사전|서면|기준|과세기준자문|조심|국심|심사|심판|적부|감심|헌재|헌바|헌가|법규|서일|서이|재산|부동산)[-\s]?(?:\d{4}[-\s]?)?[가-힣]{0,12}-?\d+(?:-\d+)?(?=[^\d]|$)|\d{2,4}(?:두|누|구합|구단|다|나|가합|가단|헌바|헌가|헌마|도|아|스|느합|중|서|부|전|광|인)\d{1,6}|(?:[가-힣]{2,12}과)-\d+/g, function (x) { keep.push(x); return '\u0004' + (keep.length - 1) + '\u0005'; });
  s = s.replace(/(?:생년월일\s*[:：]?\s*)?((?:19|20)\d{2})\s?[.\-년\/]\s?\d{1,2}\s?[.\-월\/]\s?\d{1,2}\s?[.일]?\s?(생(?!활|산|기|긴)|출생)/g, '$1년$2').replace(/(생년월일\s*[:：]?\s*)((?:19|20)\d{2})\s?[.\-년\/]\s?\d{1,2}\s?[.\-월\/]\s?\d{1,2}\s?일?/g, '$1$2년');
  // 회사·상호
  s.replace(/(?:주식회사|유한회사|의료법인|재단법인|사단법인|학교법인|농업회사법인|영농조합법인|㈜|\((?:주|유|재|사|합)\))\s?([가-힣A-Za-z0-9]{2,15}?)(?=(?:에게|으로|에서|[은는이가을를의와과도로에])?(?![가-힣A-Za-z0-9]))|([가-힣A-Za-z0-9]{2,15})(?:주식회사|㈜|\((?:주|유)\))(?!\s?[가-힣A-Za-z0-9]{2,}(?:의|은|는|이|가)\s)/g, function (all, a, b) {
    var w = (a || b).trim(); if (/이음/.test(w) || (!/^(?:㈜|\()/.test(all) && (nameWordIs_(w, true) || /^(?:설립|대표|대표이사|주주|주식|발행|합병|분할|해산|청산|임원|정관|출연|출자|전환|형태|경우|여부|명의|소유|운영|기부|세무|지분|관련|가업|비영리|공익|인가|허가)/.test(w) && w.length < 4)) || /^(?:비상장|상장|일반|신설|존속|피합병|외국|가족|소규모|해당|당해)/.test(w)) return all; gk_give_(t, 'c', [w, all.trim()]); return all;
  });
  s.replace(new RegExp('(?<![가-힣])([가-힣A-Za-z0-9]{2,8})(' + GK_SHOP_ + ')(?=' + GK_JOSA_ + '?(?:에서|에|[^가-힣]|$))', 'g'), function (all, a, b) {
    if (GK_SHOPWORD_.test(a) || nameWordIs_(a, false) || nameWordIs_(all, false)) return all; gk_give_(t, 'c', [all], { role: b }); return all;
  });
  var put = function (kind) { Object.keys(t.map).forEach(function (k) { if (t.map[k].k === kind) s = gk_swap_(s, t, t.map[k].w, t.code + k); }); };
  put('c');
  // 번호 — 지운다
  freeGateNumRules_().forEach(function (r) { if (/주소|회사|생년/.test(r[0])) return; s = s.replace(r[1], function (x) { return !r[3] || r[3](x) ? '[번호 지움]' : x; }); });
  s = s.replace(/(?<![가-힣\d-])(?:19|20)\d{2}-[가-힣]{2,10}-\d{1,6}\s?호?/g, '[번호 지움]').replace(/((?:등기|접수|등록|허가|신고|문서|관리)[^\n\d.]{0,8})제?\s?\d{3,}\s?호/g, '$1[번호 지움]');
  s = gk_addr_(s, t).replace(/\u0001([가-힣]+\d+)\u0002/g, function (_, k) { return t.code + k; });
  s = s.replace(/(?<![가-힣])(?!지방|관할|해당|일선|인근|담당)[가-힣]{2,4}세무서/g, '관할 세무서').replace(GK_BANK_, '은행').replace(/(?<![가-힣])[가-힣A-Za-z0-9]{2,12}(병원|초등학교|중학교|고등학교|대학교)/g, function (x, b) { return GK_SHOPWORD_.test(x.slice(0, -b.length)) ? x : b; }).replace(GK_ILL_, '질병');
  // 사람 — 아는 이름, 이름표에 있는 이름, 이름 꼴
  var hit = {}, T = new RegExp('(?:' + t.code + ')(?:사람|회사|물건|동네)\\d+', 'g'), seen = s.replace(T, function (x) { return '#'.repeat(x.length); });
  names.forEach(function (n) { n = freeGateNorm_(n).trim(); var q = n.replace(/\s+/g, ''); if (q.length < 2 || FREE_GATE_OWN_.indexOf(q) >= 0 || t.not.indexOf(q) >= 0) return; if (q.length > 2 && !nameWordIs_(q, false) ? seen.replace(/\s/g, '').indexOf(q) >= 0 : new RegExp('(?<![가-힣])' + gk_rx_(q) + FREE_GATE_PART_ + '(?![가-힣])').test(seen)) hit[q] = 1; });
  var give = function () { Object.keys(hit).filter(function (w) { return !gk_keyOf_(t, w); }).sort(function (a, b) { return seen.indexOf(a) - seen.indexOf(b); }).forEach(function (w) {
    var m = new RegExp(GK_ROLE_ + '\\s?(?:인\\s?)?[:：(]?\\s?' + w.split('').join('\\s?')).exec(seen); gk_give_(t, 'p', [w], { role: m ? m[1] : '' });
  }); put('p'); short(); seen = s.replace(T, function (x) { return '#'.repeat(x.length); }); };
  // 성을 뗀 이름(「하늘이는」) — 그 이름이 하나뿐일 때만 바꾸고, 둘이면 막는다
  var twin = false, short = function () { Object.keys(t.map).forEach(function (k) {
    var x = t.map[k]; if (x.k !== 'p' || !/^[가-힣]{3}$/.test(x.w[0])) return; var g = x.w[0].slice(1), many = Object.keys(t.map).filter(function (q) { return t.map[q].k === 'p' && t.map[q].w[0].slice(1) === g; }).length > 1;
    s = s.replace(new RegExp('(?<![가-힣])' + g + '(?:이(가|는|의|를|에게|한테|랑)|\\s?(?:씨|님|군|양)(은|는|이|가|을|를|의|과|와|에게)?)(?![가-힣])', 'g'), function (all, a, b) { if (many) { twin = true; return all; } return t.code + k + gk_josa_(k, a || b || ''); });
  }); };
  give();
  // 목록에 없는 사람 — 이름이 올 자리(「○○○에게 양도」 「○○○ 명의」 「○○○([번호 지움]」)와 이름 꼴
  [/(?<![가-힣])([가-힣]{3,4}?)(?:에게서|에게|으로부터|로부터|한테)(?![가-힣])/g, /(?<![가-힣])([가-힣]{3,4})\s?(?:명의|소유|지분|\(?\[번호 지움)/g].forEach(function (r) { seen.replace(r, function (_, w) { if (t.not.indexOf(w) < 0 && !/[인자들측관청장서원]$/.test(w) && freeGateNameShape_(w, true)) hit[w] = 1; }); });
  freeGateFind_(seen, 'issue', names).forEach(function (h) {
    if (h.kind !== '사람 이름 꼴') return; var w = h.w.replace(/\s+/g, '');
    if (t.not.indexOf(w) >= 0 || /인$/.test(w) && nameWordIs_(w.slice(0, 2), false) || /임$/.test(w) && nameWordIs_(w.slice(0, 2), false) || /^(?:조선족|예정임|주위적|예비적|권고안|시간축|성급한|금융답|안되고|이어져|권할지|지병|본인|타인|노인|성인|개인|법인)/.test(w)) return; hit[w] = 1;
  });
  give();
  s = s.replace(/\u0004(\d+)\u0005/g, function (_, i) { return keep[+i]; });
  // 다시 검사 — 하나라도 남으면 막는다
  var chk = s.replace(T, '◇').replace(/\[번호 지움\]/g, '◇'), left = twin ? ['성을 뗀 이름이 같은 사람이 둘'] : [];
  keep.forEach(function (x) { chk = chk.split(x).join('◇'); });
  freeGateFind_(chk, 'issue', names).concat(freeGateFind_(freeGateTight_(chk), 'law', [])).forEach(function (h) {
    var w = h.w.replace(/\s+/g, ''); if (h.kind === '누구인지 짐작되는 말' || h.kind === '사람 이름 꼴' && (!hit[w] && !names.some(function (n) { return n === w; }))) return; if (left.indexOf(h.kind) < 0) left.push(h.kind);
  });
  var used = {}; (s.match(T) || []).forEach(function (x) { used[x.slice(3)] = 1; });
  var list = Object.keys(t.map).filter(function (k) { return used[k]; }).map(function (k) { var x = t.map[k]; return { tag: t.code + k, from: x.w[0], role: x.role || '', at: x.at || '', town: x.town ? t.code + x.town : '' }; });
  if (left.length) return { ok: false, text: '', body: s, left: left, why: '가린 뒤에도 남음: ' + left.join(' · '), list: list };
  return { ok: true, text: gk_head_(t, list, o.team) + s, body: s, list: list, why: '' };
}
// 보내는 글 맨 위 — 누가 누구인지(가린 이름과 관계만)
function gk_head_(t, list, team) {
  var l = list.map(function (x) { return x.tag + (x.role || x.at || x.town ? ': ' + [x.role, x.at, x.town ? x.town + '에 있음' : ''].filter(Boolean).join(', ') : ''); });
  return '[사건 ' + t.code + (team ? ' · 묻는 곳 ' + team : '') + ']\n사람과 회사와 장소는 모두 바꾼 이름이다. ' + t.code + '로 시작하는 이름은 답에서도 글자 그대로 쓴다.\n이 글에 적힌 것만으로 답하고, 다른 대화의 내용은 쓰지 않는다.\n' + (l.length ? '나오는 이름: ' + l.join(' / ') + '\n' : '') + '\n';
}
// 되돌리기 — 다른 사건의 표시나 이름표에 없는 이름이 하나라도 있으면 되돌리지 않는다
function gk_back_(answer, t) {
  var s = String(answer == null ? '' : answer), other = [], none = [];
  s.replace(GK_ANY_, function (x, c, k, n) { if (c !== t.code) { if (other.indexOf(c) < 0) other.push(c); } else if (!t.map[k + n] && none.indexOf(x) < 0) none.push(x); return x; });
  s.replace(/\[사건 ([A-HJ-NP-Z]\d{2})/g, function (x, c) { if (c !== t.code && other.indexOf(c) < 0) other.push(c); return x; });
  if (other.length) return { ok: false, why: '다른 사건(' + other.join(', ') + ')의 이름이 섞인 답이라 저장하지 않음' };
  if (none.length) return { ok: false, why: '이름표에 없는 이름이 있어 저장하지 않음: ' + none.join(', ') };
  return { ok: true, text: s.replace(new RegExp('(?:([가-힣]{2})의 )?' + t.code + '\\s?(사람|회사|물건|동네)\\s?(\\d+)(' + GK_JOSA_ + '(?![가-힣]))?', 'g'), function (_, sd, k, n, j) { var x = t.map[k + n], w = x.w[0]; return (sd && !(x.at === sd && GK_SIDO_[sd]) ? sd + '의 ' : '') + w + (j ? (/[가-힣\d]$/.test(w) ? gk_josa_(w, j) : j) : ''); }) };
}

// ---------- 이름표 파일 — 사건마다 하나. 잠금 안에서 읽고 지어 쓴다(두 팀이 한꺼번에 물어도 겹치지 않게) ----------
// same = 함께 보기로 대표가 정하신 사건(상속과 그 뒤의 양도) — 그 사건의 이름표를 같이 쓴다
function gk_case_(caseId, team, text, o) {
  caseId = String(caseId || ''); if (!caseId) return { ok: false, why: '사건을 먼저 고르세요' };
  var names = freeGateNames_(); o = Object.assign({ team: team || '' }, o || {});
  var r = withLock_(15000, function () {
    var f = sv_readJson_(GK_FILE_); if (f && (f.bad || !f.j)) return { ok: false, why: '이름표 파일을 읽지 못해 보내지 않음' };
    var b = (f && f.j) || { cases: {} }, id = (b.cases[caseId] && b.cases[caseId].same) || caseId, used = {};
    Object.keys(b.cases).forEach(function (k) { if (b.cases[k].code) used[b.cases[k].code] = 1; });
    var t = b.cases[id] || gk_new_(used), was = JSON.stringify(b.cases[id] || null);
    (o.not || []).forEach(function (w) { if (t.not.indexOf(w) < 0) t.not.push(w); });
    var m = gk_mask_(text, t, names, o);
    if (m.ok && JSON.stringify(t) !== was) { b.cases[id] = t; sv_writeJson_(GK_FILE_, b); }
    return m;
  });
  return r && r.error ? { ok: false, why: r.error } : r;
}
function gk_caseBack_(caseId, answer) {
  var f = sv_readJson_(GK_FILE_), c = f && f.j && f.j.cases, t = c && c[caseId]; if (t && t.same) t = c[t.same];
  return t ? gk_back_(answer, t) : { ok: false, why: '이 사건의 이름표가 없습니다' };
}

// ---------- 사건 화면 「제미나이 전용창」 — gk_ready(가린 글 마련) · gk_ask(읽어 보신 글을 차례에 세움) · gk_save(답을 되돌려 사건에 저장) ----------
//  검토서는 고치지 않는다. 의견은 「보고서」 폴더의 「제미나이의견_○○.md」에 새것이 위로 쌓인다(고객 창구에는 안 보임 — 거기는 .html만).
var GK_ASK_ = '아래 [검토서]를 반박하라. 결론이 무너질 수 있는 곳을 센 것부터 다섯까지 적고, 숫자나 사실의 앞뒤가 맞지 않는 곳이 있으면 따로 적어라. 글솜씨는 보지 마라.\n'
  + '조문과 판례는 확실한 것만 적고, 확실하지 않으면 「확인 필요」라고 적어라. 번호를 지어내지 마라.\n'
  + '곳마다 제목 한 줄, 까닭, 확인할 것을 적어라. 맨 끝에 반박할 것이 없는 결론을 한 줄로 적어라.\n\n[검토서]\n';
var GK_MAX_ = 60000;
// 가린 글 앞에 누가 누구인지와 물을 말을 붙인다
function gk_wrap_(m) { return m.text.slice(0, m.text.length - m.body.length) + GM_LAW_TEXT_ + GK_ASK_ + m.body; }
function gk_docs_(caseId) {
  var c = job_findCase_(String(caseId || '')); if (!c || !String(c.폴더ID || '').trim()) return { error: '사건 폴더를 찾지 못했습니다' };
  var dir = reportFolderOf_(DriveApp.getFolderById(String(c.폴더ID).trim()), false), out = []; if (!dir) return { error: '이 사건에 「보고서」 폴더가 없습니다' };
  var it = dir.getFiles(); while (it.hasNext()) {
    var f = it.next(), n = f.getName(); if (!/\.(md|txt)$/i.test(n) || /^제미나이의견/.test(n)) continue;
    var k = reportKindOf_(n); out.push({ id: f.getId(), name: n, rev: !!(k && /^review/.test(k.code)), at: f.getLastUpdated().getTime(), f: f });
  }
  out.sort(function (a, b) { return (b.rev - a.rev) || (b.at - a.at); });
  return { c: c, dir: dir, docs: out };
}
function gk_(body) {
  body = body || {}; var a = String(body.action || ''), id = String(body.caseId || '');
  try {
    if (a !== 'gk_ready' && a !== 'gk_save' && a !== 'gk_ask') return { success: false, message: '모르는 일입니다' };
    var d = gk_docs_(id); if (d.error) return { success: false, message: d.error };
    var doc = d.docs.filter(function (x) { return body.fileId ? x.id === String(body.fileId) : x.rev; })[0];
    if (!doc) return { success: false, message: body.fileId ? '그 문서가 이 사건의 「보고서」 폴더에 없습니다' : '이 사건에 검토서가 없습니다' };
    // [2027-01-01] 가린 글을 읽어 보고 「보내기」를 누르심 — 고치신 글도 한 번 더 가려 차례에 세운다. 어느 기기에서나 데스크톱의 커넥터가 대신 묻는다(GemDesk.js gd_direct_)
    if (a === 'gk_ask') {
      var said = String(body.text || '').trim(); if (said.length < 30) return { success: false, message: '보낼 글이 없습니다' };
      if (said.length > GK_MAX_ + 2000) return { success: false, message: '글이 너무 깁니다(' + said.length + '자)' };
      var k = gk_case_(id, '', said, { allow: (Array.isArray(body.allow) ? body.allow.slice(0, 60) : []).map(String) });
      return k.ok ? gd_direct_(id, d.c, doc, gk_wrap_(k)) : { success: false, message: '보내지 않았습니다: ' + k.why };
    }
    if (a === 'gk_ready') {
      var text = doc.f.getBlob().getDataAsString('UTF-8').trim(), base = { success: true, doc: { id: doc.id, name: doc.name } };
      if (text.length < 30) return Object.assign(base, { ok: false, why: '검토서에 글이 없습니다' });
      if (text.length > GK_MAX_) return Object.assign(base, { ok: false, why: '글이 너무 깁니다(' + text.length + '자, 한 번에 ' + GK_MAX_ + '자까지)' });
      var m = gk_case_(id, '', text, { allow: (Array.isArray(body.allow) ? body.allow.slice(0, 60) : []).map(String) });
      var send = m.ok ? gk_wrap_(m) : '';
      return Object.assign(base, { ok: !!m.ok, why: m.why || '', stop: m.stop || [], n: (m.list || []).length, send: send, text: m.ok ? m.body : '', head: m.ok ? send.slice(0, send.length - m.body.length) : '' });
    }
    var ans = String(body.answer || '').trim(); if (ans.length < 20) return { success: false, message: '받은 답이 비어 있어 저장하지 않았습니다' };
    var r = gk_caseBack_(id, ans); if (!r.ok) return { success: false, message: r.why };
    var name = '제미나이의견_' + doc.name.replace(/\.(md|txt)$/i, '') + '.md', was = readFileIfExists_(d.dir, name) || '', model = String(body.mode || '').replace(/[^A-Za-z가-힣0-9 .]/g, '').slice(0, 20);
    var top = '# 제미나이 의견 — ' + doc.name.replace(/\.(md|txt)$/i, '') + '\n\n> 제미나이가 가린 글만 보고 낸 의견입니다. 검토서는 고치지 않았습니다. 조문과 판례는 원문을 확인한 뒤 쓰세요.\n\n';
    var at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), old = was.indexOf('\n## ') >= 0 ? was.slice(was.indexOf('\n## ') + 1) : '';
    var s = toolSaveFileToFolder([], name, top + '## ' + at + (model ? ' · ' + model : '') + '\n\n' + r.text.replace(/^#{1,2} /gm, '### ') + '\n\n' + old, { folder: d.dir });
    if (!s || s.error) return { success: false, message: '드라이브에 저장하지 못했습니다: ' + ((s && s.error) || '까닭 모름') };
    caseProcLog_(id, { by: '제미나이', what: '제미나이 의견', detail: doc.name + ' → ' + name });
    var f2 = d.dir.getFilesByName(name);
    return { success: true, text: r.text, name: name, fileId: f2.hasNext() ? f2.next().getId() : '' };
  } catch (e) { console.error('제미나이 의견: ' + (e && e.stack || e)); return { success: false, message: '제미나이 의견 처리 중 막힘: ' + (e && e.message || e) }; }
}
