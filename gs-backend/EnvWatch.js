// =========================================================
// [2026.10.13] 환경 감시 — 세법·예규판례·연례 고시·기술 환경 변화에 job이 스스로 적응하기 위한 "야간 감시"(토큰 0)
// 세무사님 판단: 시스템 존속은 "법령~예규판례 변경과 도구 최신기술에 얼마나 신속정확하게 적응하느냐"에 달렸다.
// 원칙: 감시·수집은 매일/매주 밤 job이 무료 API·공개 페이지로(토큰 0), 판단·수정은 이 PC의 밤 작업(구독)이 가지와 [반영] 카드로,
//       반영은 세무사님 Merge 후 「수정 반영」. 결과는 개선 후보 보고서(_개선후보.json)의 laws·precedents·calendar·tech·capabilities 항목.
// 상태(직전 법령 판·조문 지문·마지막으로 본 날짜)는 개선 후보 보고서와 같은 폴더의 _환경감시상태.json에 둔다.
// =========================================================
var ENV_WATCH_LAWS_ = ['소득세법', '소득세법 시행령', '소득세법 시행규칙', '상속세 및 증여세법', '상속세 및 증여세법 시행령', '상속세 및 증여세법 시행규칙',
  '조세특례제한법', '조세특례제한법 시행령', '조세특례제한법 시행규칙', '국세기본법', '국세기본법 시행령',
  // [2026-12-03] 기장·조정·법인 업무(계획서 기장조정_위하고_계획서_20261203 — 세무사님 「권장대로」)
  '부가가치세법', '부가가치세법 시행령', '법인세법', '법인세법 시행령', '종합부동산세법', '종합부동산세법 시행령'];
var ENV_WATCH_STATE_NAME_ = '_환경감시상태.json';
var ENV_WATCH_RESULT_NAME_ = '_환경감시결과.json';

function envFolder_() {
  var f = improve_reportFile_();
  var p = f.getParents();
  return p.hasNext() ? p.next() : DriveApp.getRootFolder();
}
function envReadJson_(name, dflt) {
  try {
    var it = envFolder_().getFilesByName(name);
    if (it.hasNext()) return JSON.parse(it.next().getBlob().getDataAsString('UTF-8') || 'null') || dflt;
  } catch (e) {}
  return dflt;
}
function envWriteJson_(name, obj) {
  var folder = envFolder_(), it = folder.getFilesByName(name), s = JSON.stringify(obj);
  if (it.hasNext()) it.next().setContent(s); else folder.createFile(name, s, 'application/json');
}
function envToday_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function envHash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8)).slice(0, 12);
}
function envFetch_(url, opts) {
  try {
    var o = opts || {}; o.muteHttpExceptions = true; o.followRedirects = true;
    var r = UrlFetchApp.fetch(url, o);
    return { code: r.getResponseCode(), text: r.getContentText('UTF-8') };
  } catch (e) { return { code: 0, text: '', error: aiNoKey_(e && e.message || e) }; }
}

// ---------- 1) 법령 개정 감시 ----------
// 같은 법령명의 판들 중 현행 1개 + 시행 예정 판들을 뽑는다(lawSearch target=eflaw).
function envLawVersions_(oc, name) {
  // [2027-01-01] 예전엔 첫 쪽 50건만 봐서 이름이 짧은 법(상법 등)과 시행령 예정 판을 놓쳤다 — 시행일 늦은 것부터 100건씩, 현행 판이 나올 때까지(여섯 쪽까지)
  var today = envToday_(), laws = [];
  for (var pg = 1; pg <= 6; pg++) {
    var r = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(oc) + '&target=eflaw&type=XML&sort=efdes&display=100&page=' + pg + '&query=' + encodeURIComponent(name));
    if (r.code !== 200) return { error: '법령 검색 실패(' + r.code + ')' };
    var part;
    try { part = XmlService.parse(r.text).getRootElement().getChildren('law'); } catch (e) { return { error: '법령 검색 응답 해석 실패' }; }
    laws = laws.concat(part);
    if (part.length < 100 || part.some(function (x) { return x.getChildText('법령명한글') === name && /현행/.test(x.getChildText('현행연혁코드') || ''); })) break;
  }
  var same = laws.filter(function (x) { return x.getChildText('법령명한글') === name; }).map(function (x) {
    return { mst: x.getChildText('법령일련번호'), ef: String(x.getChildText('시행일자') || ''), prom: String(x.getChildText('공포일자') || ''),
      no: x.getChildText('공포번호') || '', kind: x.getChildText('제개정구분명') || '', cur: /현행/.test(x.getChildText('현행연혁코드') || '') };
  });
  if (!same.length) return { error: '"' + name + '" 검색 결과 없음' };
  var cur = same.filter(function (x) { return x.cur; })[0];
  if (!cur) cur = same.filter(function (x) { return x.ef <= today; }).sort(function (a, b) { return b.ef.localeCompare(a.ef); })[0] || same[0];
  // [2027-01-01] 시행 당일 새벽엔 법제처가 아직 옛 판을 「현행」으로 준다 — 오늘까지 시행된 더 새 판이 있으면 그것이 현행(1월 1일 시행분을 통째로 놓친 까닭)
  var due = same.filter(function (x) { return x.ef <= today && x.ef > cur.ef && x.prom >= cur.prom; }).sort(function (a, b) { return b.ef.localeCompare(a.ef) || b.prom.localeCompare(a.prom) || Number(b.no) - Number(a.no); })[0];
  if (due) cur = due;
  // 시행 예정판 중 현행보다 "나중에 공포된" 것만이 새 개정이다. 예전에 공포돼 미래에 시행되는 조문(예: 2024 공포·2027 시행)을 담은
  // 옛 판은 그 뒤 개정으로 이미 대체돼 현행과 비교하면 거꾸로 된 차이가 나온다. 같은 시행일이 여럿이면 가장 늦게 공포된 판 하나만.
  var byEf = {};
  same.filter(function (x) { return x.ef > today && x.mst !== cur.mst && x.prom >= cur.prom; }).forEach(function (x) {
    if (!byEf[x.ef] || x.prom > byEf[x.ef].prom) byEf[x.ef] = x;
  });
  var futures = Object.keys(byEf).sort().map(function (k) { return byEf[k]; });
  return { cur: cur, futures: futures };
}
// 한 판의 조문별 지문(번호 → 해시). 조문 단위 본문 해시 비교로 "어느 조문이 바뀌었나"를 뽑는다.
function envLawArticleHashes_(oc, mst, ef) {
  var r = envFetch_('https://www.law.go.kr/DRF/lawService.do?OC=' + encodeURIComponent(oc) + '&target=eflaw&type=XML&MST=' + encodeURIComponent(mst) + '&efYd=' + encodeURIComponent(ef));
  if (r.code !== 200) return null;
  var root;
  try { root = XmlService.parse(r.text).getRootElement(); } catch (e) { return null; }
  var jm = root.getChild('조문');
  if (!jm) return null;
  var out = {};
  // 지문은 조문의 "내용"(제목·본문·항·호·목)만으로 만든다 — 조문시행일자·제개정유형·변경여부 같은 판마다 달라지는 꼬리표를 넣으면
  // 모든 조문이 바뀐 것으로 잡힌다(2026.10.13 첫 실행에서 확인). <개정 …>·[시행일 …] 표기도 뺀다.
  var textOf = function (el) {
    var parts = [];
    var walk = function (e) {
      var n = e.getName();
      if (/^(조문제목|조문내용|항내용|호내용|목내용)$/.test(n)) parts.push(e.getText());
      e.getChildren().forEach(walk);
    };
    walk(el);
    return parts.join('|').replace(/<\s*(개정|신설|전문개정|본조신설|삭제)[^>]*>/g, '').replace(/\[[^\]]*(시행일|종전|제목개정)[^\]]*\]/g, '').replace(/\s+/g, '');
  };
  jm.getChildren('조문단위').forEach(function (u) {
    if ((u.getChildText('조문여부') || '') !== '조문') return; // 장·절 제목(전문) 제외
    var key = String(u.getChildText('조문번호') || '') + (u.getChildText('조문가지번호') ? '의' + u.getChildText('조문가지번호') : '');
    if (!key) return;
    // 조문변경여부(Y) — 법제처가 "이 판에서 바뀐 조문"이라고 표시한 것(가장 정확한 변경 목록)
    out[key] = { h: envHash_(textOf(u)), t: String(u.getChildText('조문제목') || '').slice(0, 40), y: (u.getChildText('조문변경여부') || '') === 'Y' ? 1 : 0 };
  });
  return out;
}
// 법제처가 그 판에서 바뀌었다고 표시한 조문(조문변경여부=Y) 목록
function envFlagged_(h) {
  return Object.keys(h || {}).filter(function (k) { return h[k].y; }).map(function (k) { return { 조: k, 제목: h[k].t, 구분: '변경(법제처 표시)' }; })
    .sort(function (x, y) { return (parseInt(x.조, 10) || 0) - (parseInt(y.조, 10) || 0); });
}
function envDiffArticles_(a, b) {
  var changed = [];
  Object.keys(b || {}).forEach(function (k) {
    if (!a || !a[k]) changed.push({ 조: k, 제목: b[k].t, 구분: '신설' });
    else if (a[k].h !== b[k].h) changed.push({ 조: k, 제목: b[k].t, 구분: '변경' });
  });
  Object.keys(a || {}).forEach(function (k) { if (!b || !b[k]) changed.push({ 조: k, 제목: a[k].t, 구분: '삭제' }); });
  changed.sort(function (x, y) { return (parseInt(x.조, 10) || 0) - (parseInt(y.조, 10) || 0); });
  return changed;
}
// 엔진 의존 조문 지도(EngineLawMap.js, tools/build-engine-law-map.js가 Code.js 주석의 §표기로 생성)로 영향 함수 찾기
// [2026.10.19] 지도(85KB)는 서버에 두지 않고 깃허브 페이지의 EngineLawMap.js를 실행마다 한 번 읽는다(서버 용량 10MB 한도, .claspignore)
var ENV_ENGINE_MAP_ = null;
function envImpactedFns_(lawName, articles) {
  if (!ENV_ENGINE_MAP_) { var r = envFetch_('https://job.netax.kr/gs-backend/EngineLawMap.js'), mm = r.code === 200 && r.text.match(/var ENGINE_LAW_MAP_ = (\{[\s\S]*\});?\s*$/); try { ENV_ENGINE_MAP_ = mm ? JSON.parse(mm[1]) : {}; } catch (e) { ENV_ENGINE_MAP_ = {}; } }
  var map = ENV_ENGINE_MAP_[lawName] || {};
  var fns = {};
  articles.forEach(function (a) { var base = String(a.조).split('의')[0], key = String(a.조); (map[key] || map[base] || []).forEach(function (f) { fns[f] = 1; }); });
  return Object.keys(fns).slice(0, 30);
}
// 감시/개정대조_장부.json = { 항목: [{ 법령, 판:'시행일_공포번호', 바뀐조문수, 대조조문수, 상태:'닫음'|'진행', 남은것 }] } — 세법개정팀이 조문을 하나하나 대조한 뒤 적는다
var ENV_LEDGER_ = null, ENV_DBIDX_ = null;
function envLawGaps_(item, v, st) {
  if (!ENV_LEDGER_) ENV_LEDGER_ = (envDbJson_('감시', '개정대조_장부.json', { 항목: [] }).항목) || [];
  if (!ENV_DBIDX_) ENV_DBIDX_ = (typeof lawDbIdx_ === 'function' && lawDbIdx_()) || { 법령: {} };
  var ent = (ENV_DBIDX_.법령 || {})[String(item.법령).replace(/\s/g, '')], today = envToday_();
  var day = function (d) { return Math.round((Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)) - Date.UTC(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6, 8))) / 86400000); };
  var all = [v.cur].concat(v.futures), tag = function (x) { return x.ef + '_' + x.no; };
  if (ent) item.보관함없음 = all.filter(function (x) { return JSON.stringify(ent).indexOf(tag(x)) === -1; }).map(tag);
  item.대조남음 = all.filter(function (x) { var n = day(x.ef); return n <= 45 && n >= -90 && x.ef >= '20270101'; }).map(function (x) {
    var g = ENV_LEDGER_.filter(function (l) { return l.법령 === item.법령 && l.판 === tag(x); })[0];
    if (g && g.상태 === '닫음' && Number(g.대조조문수) >= Number(g.바뀐조문수)) return null;
    return { 판: tag(x), 남은날: day(x.ef), 상태: g ? g.상태 + ' ' + (g.대조조문수 || 0) + '/' + (g.바뀐조문수 || '?') : '대조 기록 없음', 남은것: g && g.남은것 || '' };
  }).filter(Boolean);
}
function envWatchLaws_(state, deadline, only) {
  var oc = PropertiesService.getScriptProperties().getProperty('LAW_OC');
  if (!oc) return { error: 'LAW_OC 인증키 없음' };
  // 지문 방식이 바뀌면(v2: 내용만) 옛 기준을 버리고 다시 만든다
  if (state.lawsV !== 2) { state.laws = {}; state.lawsV = 2; }
  state.laws = state.laws || {};
  var items = [], pendingBaseline = 0;
  var wl = envWatchList_('법령'), corr = envDbJson_('산식보정', '산식보정.json', { 항목: [] }).항목 || [];
  // [2027-01-01] 개정이 몰린 날(1월 1일) 앞의 8개 법만에 시간이 다 돼 나머지를 놓쳤다 — 못 본 법은 state.lawMore에 적어 몇 분 뒤 이어서 보고(runEnvWatchMoreBody_), 그래도 남으면 다음 밤에 맨 먼저 본다
  var left = state.lawMore || [], late = [], skip = function (name) { late.push(name); items.push({ 법령: name, 상태: '시간 부족 — 이어서 확인' }); };
  var names = (wl ? wl.map(function (x) { return x.이름; }) : ENV_WATCH_LAWS_).filter(function (n) { return !only || only.indexOf(n) !== -1; });
  names = names.filter(function (n) { return left.indexOf(n) !== -1; }).concat(names.filter(function (n) { return left.indexOf(n) === -1; }));
  names.forEach(function (name) {
    if (Date.now() > deadline) { skip(name); return; }
    var v = envLawVersions_(oc, name);
    if (v.error) { items.push({ 법령: name, 오류: v.error }); return; }
    var st = state.laws[name] || {};
    var item = { 법령: name, 현행: { 시행일: v.cur.ef, 공포일: v.cur.prom, 공포번호: v.cur.no, 구분: v.cur.kind } };
    // 현행 판이 바뀌었으면(새 개정이 시행됨) 직전 판 지문과 비교
    if (st.mst && st.mst !== v.cur.mst) {
      item.새로시행 = true;
      var nh = Date.now() < deadline ? envLawArticleHashes_(oc, v.cur.mst, v.cur.ef) : null;
      if (!nh) { skip(name); return; } // 새 판 조문을 못 받았는데 「본 판」으로 넘기면 바뀐 조문 알림이 영영 사라진다
      if (nh) { var fl = envFlagged_(nh); item.바뀐조문 = fl.length ? fl : (st.hashes ? envDiffArticles_(st.hashes, nh) : []); item.영향함수 = envImpactedFns_(name, item.바뀐조문); }
      // [2026.11.04 혼자 도는 ②] 바뀐 조문을 근거로 쓴 진행 사건 → 「답하실 것」·사건 알림·낮에 넥스 한 줄
      try { if (item.바뀐조문 && item.바뀐조문.length && typeof awLawImpact_ === 'function') item.영향사건 = awLawImpact_(name, item.바뀐조문, '개정 시행(' + v.cur.ef + ')').cases; } catch (e) { item.영향사건오류 = String(e && e.message || e).slice(0, 100); }
      // 법령 정비본 갱신 대상 + 산식 보정 다시 확인할 조문(그 조문에 보정·Vision 판독이 있으면)
      item.정비본 = '갱신 대상 — PC에서 node tools/law-build.js (새 판을 더하고 옛 판은 남김)';
      item.보정재확인 = (item.바뀐조문 || []).filter(function (a) { return corr.some(function (c) { return c.법령 === name.replace(/\s/g, '') && c.조 === a.조; }); }).map(function (a) { return a.조; });
      if (nh) { st.hashes = nh; st.hashAt = envToday_(); }
    }
    // 처음 보는 법령은 현행 지문을 만들어 둔다(다음 개정 때 비교 기준)
    if (!st.hashes) {
      if (Date.now() < deadline) { var h0 = envLawArticleHashes_(oc, v.cur.mst, v.cur.ef); if (h0) { st.hashes = h0; st.hashAt = envToday_(); } else pendingBaseline++; }
      else pendingBaseline++;
    }
    // 공포 후 시행 전(시행 예정) 개정 — 현행과 비교해 바뀔 조문을 미리 뽑는다(새로 나타난 예정판만 다시 계산)
    var knownF = st.futures || {};
    item.시행예정 = v.futures.map(function (f) {
      var rec = knownF[f.mst];
      if (rec && rec.바뀔조문 && rec.바뀔조문수 > rec.바뀔조문.length) rec = null; // [2027-01-01] 80개에서 잘라 둔 옛 목록은 다시 만든다
      if (!rec && Date.now() < deadline && st.hashes) {
        var fh = envLawArticleHashes_(oc, f.mst, f.ef);
        if (fh) { var fl2 = envFlagged_(fh), d = fl2.length ? fl2 : envDiffArticles_(st.hashes, fh); try { if (d.length && typeof awLawImpact_ === 'function') awLawImpact_(name, d, '시행 예정(' + f.ef + ')'); } catch (e) {} rec = { 바뀔조문: d.slice(0, 600), 바뀔조문수: d.length, 영향함수: envImpactedFns_(name, d), 처음본날: envToday_() }; }
      }
      if (rec) knownF[f.mst] = rec;
      return { 시행일: f.ef, 공포일: f.prom, 공포번호: f.no, 구분: f.kind, 신규: !!(rec && rec.처음본날 === envToday_()), 바뀔조문: rec ? rec.바뀔조문 : null, 바뀔조문수: rec ? rec.바뀔조문수 : null, 영향함수: rec ? rec.영향함수 : null };
    });
    Object.keys(knownF).forEach(function (k) { if (!v.futures.some(function (f) { return f.mst === k; })) delete knownF[k]; });
    // [2027-01-01] 법령 보관함에 없는 판 · 전 조문 대조가 끝나지 않은 판(시행 45일 전부터 시행 90일 뒤까지) — 닫힐 때까지 밤마다 다시 알린다
    try { envLawGaps_(item, v, st); } catch (e) { item.대조오류 = String(e && e.message || e).slice(0, 100); }
    st.futures = knownF; st.mst = v.cur.mst; st.ef = v.cur.ef;
    state.laws[name] = st;
    items.push(item);
  });
  state.lawMore = late;
  return { items: items, baselinePending: pendingBaseline };
}

// ---------- 2) 예규·판례 신착(매주) ----------
// 행정규칙(고시·훈령) 찾기 — 발령일이 늦은 것부터. 못 받으면 null
function envAdmrulList_(kw) {
  var oc = PropertiesService.getScriptProperties().getProperty('LAW_OC'); if (!oc) return null;
  var r = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(oc) + '&target=admrul&type=XML&display=50&sort=ddes&query=' + encodeURIComponent(kw));
  if (r.code !== 200) return null;
  try {
    return XmlService.parse(r.text).getRootElement().getChildren('admrul').map(function (x) {
      return { id: x.getChildText('행정규칙일련번호') || '', 제목: x.getChildText('행정규칙명') || '', 번호: x.getChildText('발령번호') || '', 날짜: String(x.getChildText('발령일자') || '').replace(/\D/g, '').slice(0, 8), 소관: x.getChildText('소관부처명') || '' };
    });
  } catch (e) { return null; }
}
var ENV_PREC_KEYWORDS_ = ['1세대1주택', '일시적 2주택', '자경농지', '부담부증여', '동거주택 상속공제', '금융재산 상속공제', '증여재산공제', '장기보유특별공제', '상생임대', '양도소득세 비과세', '상속세 과세가액', '증여세 과세가액'];
var ENV_PREC_TARGETS_ = [
  { target: 'prec', tag: 'prec', id: '판례일련번호', title: '사건명', no: '사건번호', date: '선고일자', kind: '판례' },
  { target: 'expc', tag: 'expc', id: '법령해석례일련번호', title: '안건명', no: '안건번호', date: '회신일자', kind: '법령해석례' },
  { target: 'ttSpecialDecc', tag: 'decc', id: '특별행정심판재결례일련번호', title: '사건명', no: '청구번호', date: '의결일자', kind: '조세심판 등 재결' }
];
// 국세청 고시·훈령(행정규칙) — 건물기준시가 고시·사무처리규정 개정 감지
var ENV_ADMRUL_KEYWORDS_ = ['건물 기준시가', '오피스텔 및 상업용 건물 기준시가', '양도소득세 사무처리규정', '상속세 및 증여세 사무처리규정', '재산평가심의위원회', '경비율', '간이과세', '연금보험료 지원', '고용보험료의 지원', '건강보험료액의 상한과 하한', '기준소득월액', '사업종류별 산재보험료율', '최저임금']; // [2026-12-04 ㉪] '경비율' — 해마다 국세청 경비율 고시(종소 추계 표 gs-fin/BizRate.js) · '간이과세' — 반년마다 새로 나오는 「간이과세 배제기준」 등 국세청 고시(지침 부가_간이과세 8절·읽기용(md) 원문을 새 판으로)
// [2027-01-02] 선고일·발령일이 「지난번 가장 늦은 날」보다 뒤인 것만 받아, 늦게 공개된 판례·재결·고시를 건너뛰었다 → 본 번호를 기억해 처음 보는 것은 날짜와 상관없이 모두 받는다.
//  갈래·낱말마다 처음 보는 날은 묵은 글이 한꺼번에 걸리므로 60일 안 것만 알리고 나머지는 본 것으로만 적는다. 시간이 모자라거나 못 받은 낱말은 다음 밤에 먼저 본다(state.prec.left).
var ENV_PREC_FIRST_DAYS_ = 60, ENV_PREC_KEEP_DAYS_ = 400;
// 새 예규(국세청·재정경제부 해석) — 세목 낱말마다 등록 45일 안의 것을 받아 처음 보는 것만
var ENV_RULING_WORDS_ = ['양도', '상속', '증여', '종합부동산세', '부가가치세', '법인세', '종합소득', '원천징수'];
function envYmdAgo_(n) { return Utilities.formatDate(new Date(Date.now() - n * 86400000), 'Asia/Seoul', 'yyyyMMdd'); }
function envWatchPrecedents_(state, deadline) {
  var oc = PropertiesService.getScriptProperties().getProperty('LAW_OC');
  if (!oc) return { error: 'LAW_OC 인증키 없음' };
  var P = state.prec || {}, today = envToday_(), cutNew = envYmdAgo_(ENV_PREC_FIRST_DAYS_), seen = {}, base = P.base || {}, left = [], got = { 판례: [], 고시: [], 예규: [] };
  Object.keys(P.seen || {}).forEach(function (k) { seen[k] = P.v === 2 ? P.seen[k] : today; }); // 옛 기억은 선고일이었다 — 이제는 마지막으로 본 날
  var take = function (slot, kind, list) { // 한 낱말 몫 — list: [{ id, 날짜, … }]
    var first = !base[slot];
    list.forEach(function (x) {
      if (!x.id) return;
      var k = kind + x.id, isNew = !seen[k]; seen[k] = today;
      if (isNew && (!first || x.날짜 >= cutNew)) { x.늦게공개 = !!(x.날짜 && x.날짜 < cutNew); got[x.칸].push(x); delete x.칸; }
    });
    base[slot] = base[slot] || today;
  };
  var jobs = [];
  ENV_PREC_TARGETS_.forEach(function (t) { ENV_PREC_KEYWORDS_.forEach(function (kw) { jobs.push({ slot: t.target + '|' + kw, run: function () {
    var r = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(oc) + '&target=' + t.target + '&type=XML&display=100&sort=ddes&query=' + encodeURIComponent(kw));
    if (r.code !== 200) return null;
    return { kind: t.target, list: XmlService.parse(r.text).getRootElement().getChildren(t.tag).map(function (x) {
      return { 칸: '판례', 종류: t.kind, 쟁점: kw, 제목: String(x.getChildText(t.title) || '').slice(0, 120), 번호: x.getChildText(t.no) || '', 날짜: String(x.getChildText(t.date) || '').replace(/\D/g, '').slice(0, 8), id: x.getChildText(t.id), target: t.target };
    }) };
  } }); }); });
  ENV_ADMRUL_KEYWORDS_.forEach(function (kw) { jobs.push({ slot: 'admrul|' + kw, run: function () {
    var l = envAdmrulList_(kw); return l && { kind: 'admrul', list: l.map(function (x) { return { 칸: '고시', 종류: '행정규칙(고시·훈령)', 쟁점: kw, 제목: x.제목, 번호: x.번호, 날짜: x.날짜, 소관: x.소관, id: x.id }; }) };
  } }); });
  ENV_RULING_WORDS_.forEach(function (kw) { jobs.push({ slot: 'ruling|' + kw, run: function () {
    var r = ntfPull_(kw, 'ruling', { count: 100, from: envYmdAgo_(45), to: today });
    return { kind: 'ruling', list: r.list.map(function (x) { return { 칸: '예규', 종류: x.종류 || '예규', 쟁점: kw, 제목: x.제목.slice(0, 120), 번호: x.번호, 날짜: x.날짜, 세목: x.세목, id: x.id }; }) };
  } }); });
  var was = P.left || []; jobs = jobs.filter(function (j) { return was.indexOf(j.slot) !== -1; }).concat(jobs.filter(function (j) { return was.indexOf(j.slot) === -1; }));
  if (P.retry && was.length) jobs = jobs.filter(function (j) { return was.indexOf(j.slot) !== -1; });
  var fails = {};
  jobs.forEach(function (j) {
    if (Date.now() > deadline) { left.push(j.slot); return; }
    var r = null; try { r = j.run(); } catch (e) { fails[String(e && e.message || e).slice(0, 80)] = 1; }
    if (!r) { left.push(j.slot); return; }
    take(j.slot, r.kind, r.list);
  });
  var cut = envYmdAgo_(ENV_PREC_KEEP_DAYS_); Object.keys(seen).forEach(function (k) { if (seen[k] < cut) delete seen[k]; });
  state.prec = { v: 2, seen: seen, base: base, left: left, at: today };
  var byDay = function (a, b) { return b.날짜.localeCompare(a.날짜); };
  let mntc = null; // [2026.12.25] 국세청이 새로 지운 예규(세법해석정비)와 우리 지침·보고서에 쓰인 곳(NtsFind.js)
  if (!P.retry) try { mntc = ntsMntcRefresh_(typeof deadline === 'number' ? deadline : 0); } catch (e) { mntc = { error: String(e && e.message || e).slice(0, 120) }; }
  return { at: today, items: got.판례.sort(byDay).slice(0, 200), admrul: got.고시.sort(byDay).slice(0, 60), rulings: got.예규.sort(byDay).slice(0, 200), 수: { 판례: got.판례.length, 고시: got.고시.length, 예규: got.예규.length },
    못본말: left, 오류: Object.keys(fails), mntc: mntc,
    note: '법제처 해석례·판례·조세심판 재결·행정규칙, 국세법령정보시스템의 새 예규, 국세청이 지운 예규(세법해석정비)를 모음' };
}
// 못 본 낱말만 다음 밤에 이어 받아 그 주 결과에 더한다
function envPrecRetry_(state, prev, deadline) {
  if (!state.prec || !(state.prec.left || []).length) return prev;
  state.prec.retry = true; var r = envWatchPrecedents_(state, deadline), p = Object.assign({}, prev || {});
  if (r.error) return prev;
  ['items', 'admrul', 'rulings'].forEach(function (k) { p[k] = (r[k] || []).concat(p[k] || []); });
  p.수 = { 판례: p.items.length, 고시: p.admrul.length, 예규: p.rulings.length }; p.못본말 = r.못본말; p.오류 = r.오류; return p;
}

// ---------- 2-2) 개정 예고·보도자료(날마다) ----------
// [2027-01-02] 세무사님 「빈틈을 모두 메꿔라」 — 입법예고·행정예고·고시·보도자료를 정해진 곳에서 날마다 받는다(AI 0원, 바깥 호출 하루 4번).
//  단계를 늘 함께 적는다: 예고(아직 법 아님) · 발표(보도자료, 법 아님) · 고시(확정). 예고·발표만 보고 계산기·지침을 고치지 않는다.
var ENV_NEWS_LAW_RE_ = /세법|조세|국세|지방세|관세법|세무사법|과세|기준시가|부동산 ?가격공시|공시가격|주택법|민간임대주택|부동산 ?거래신고|농지법|국민연금|국민건강보험|고용보험|보험료징수|노인장기요양|최저임금|상속|증여|양도|종합부동산|토지거래|조정대상지역|투기과열/;
var ENV_NEWS_PRESS_RE_ = /세법|세제|조세|세금|[가-힣]*(?:소득|상속|증여|양도|법인|부동산|부가가치|부가|취득|재산|원천)세|홈택스|연말정산|신고·?납부|납부기한|기준시가|공시가격|예규|공제|감면|경비율|현금영수증|세무조사|가업승계|시행령|개정안/;
var ENV_NEWS_SOURCES_ = [
  { id: 'moleg', 이름: '법제처 입법예고', 단계: '예고', url: 'https://www.moleg.go.kr/lawinfo/makingList.mo?mid=a10104010000&pageCnt=100&currentPage=1', re: ENV_NEWS_LAW_RE_, read: envNewsMoleg_ },
  { id: 'nts_press', 이름: '국세청 보도자료', 단계: '발표', url: 'https://www.nts.go.kr/nts/na/ntt/selectNttList.do?mi=2201&bbsId=1028', re: ENV_NEWS_PRESS_RE_, read: envNewsNts_ },
  { id: 'nts_notice', 이름: '국세청 고시·공고·행정예고', 단계: '고시', url: 'https://www.nts.go.kr/nts/na/ntt/selectNttList.do?mi=2205&bbsId=1120', re: null, read: envNewsNts_ },
  { id: 'mofe', 이름: '재정경제부 보도자료', 단계: '발표', url: 'https://www.mofe.go.kr/com/detailRssTagService.do?bbsId=MOSFBBS_000000000028', re: ENV_NEWS_PRESS_RE_, read: envNewsRss_ }
];
var ENV_NEWS_DAYS_ = 45;
function envNewsTxt_(s) { return envStripHtml_(String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/&amp;/g, '&').replace(/&(?:#39|apos);/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim(); }
function envNewsMoleg_(t) {
  var out = [];
  t.split(/<tr[\s>]/).forEach(function (r) {
    var m = r.match(/lawSeq=(\d+)[^"]*"\s+title="([^"]+)"/); if (!m) return;
    var d = r.match(/20\d\d-\d\d-\d\d/g) || [], td = r.match(/<td>([^<]{2,40})<\/td>/);
    out.push({ id: m[1], 제목: envNewsTxt_(m[2]), 날짜: d[0] || '', 의견마감: d[1] || '', 낸곳: td ? td[1].trim() : '', 주소: 'https://www.moleg.go.kr/lawinfo/makingInfo.mo?mid=a10104010000&lawSeq=' + m[1] + '&lawCd=0&lawType=TYPE5' });
  });
  return out;
}
function envNewsNts_(t, s) {
  var out = [], q = s.url.match(/mi=(\d+)&bbsId=(\d+)/);
  t.split(/<tr[\s>]/).forEach(function (r) {
    var m = r.match(/data-id="(\d+)"\s+title="([^"]*)"\s+class="nttInfoBtn"/); if (!m) return;
    var d = r.match(/data-table="date">\s*(20\d\d)\.(\d\d)\.(\d\d)/), no = r.match(/(?:국세청\s*)?(?:고시|공고|훈령)\s*제\s*[\d-]+\s*호/);
    out.push({ id: m[1], 제목: envNewsTxt_(m[2]), 날짜: d ? d[1] + '-' + d[2] + '-' + d[3] : '', 번호: no ? no[0] : '', 주소: 'https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=' + q[1] + '&bbsId=' + q[2] + '&nttSn=' + m[1] });
  });
  return out;
}
function envNewsRss_(t) {
  return t.split(/<item[\s>]/).slice(1).map(function (r) {
    var g = function (n) { return envNewsTxt_((r.match(new RegExp('<' + n + '[^>]*>([\\s\\S]*?)</' + n + '>')) || [])[1]); }, link = g('link'), p = g('pubDate') || g('dc:date'), d = p.match(/(20\d\d)-(\d\d)-(\d\d)/), day = d ? d[0] : '';
    if (!day && p) { var x = new Date(p); if (!isNaN(x.getTime())) day = Utilities.formatDate(x, 'Asia/Seoul', 'yyyy-MM-dd'); }
    return { id: (link.match(/(?:searchNttId|idxno)=([\w]+)/) || link.match(/\/(\d{6,})(?:\?|$)/) || [])[1] || link, 제목: g('title'), 날짜: day, 글쓴이: g('author'), 주소: link };
  }).filter(function (x) { return x.제목 && x.주소; });
}
function envWatchNews_(state, deadline) {
  var st = state.news = state.news || { seen: {}, list: [] }, today = envToday_(), fresh = [], broken = [], cut = envYmdAgo_(ENV_NEWS_DAYS_).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
  ENV_NEWS_SOURCES_.forEach(function (s) {
    if (Date.now() > deadline) { broken.push({ 곳: s.이름, 까닭: '시간 부족 — 다음 밤' }); return; }
    var r = envFetch_(s.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; tax-law-watch)' } }), rows = [];
    try { rows = r.code === 200 ? s.read(r.text, s) : []; } catch (e) { rows = []; }
    if (!rows.length) { broken.push({ 곳: s.이름, 까닭: r.code !== 200 ? '열기 실패(' + r.code + ')' : '목록 모양이 바뀐 듯' }); return; }
    rows.forEach(function (x) {
      var k = s.id + ':' + x.id, isNew = !st.seen[k]; st.seen[k] = today;
      if (!isNew || (s.re && !s.re.test(x.제목)) || (x.날짜 && x.날짜 < cut)) return;
      x.곳 = s.이름; x.단계 = /예고/.test(x.제목) ? '예고' : s.단계; x.본날 = today; delete x.id; delete x.글쓴이; fresh.push(x);
    });
  });
  st.list = fresh.concat(st.list || []).filter(function (x) { return (x.날짜 || '9') >= cut || (x.의견마감 && x.의견마감.replace(/-/g, '') >= today); }).slice(0, 200);
  var old = envYmdAgo_(ENV_PREC_KEEP_DAYS_); Object.keys(st.seen).forEach(function (k) { if (st.seen[k] < old) delete st.seen[k]; });
  return { items: fresh, 최근: st.list, broken: broken, 알림: '예고·발표는 아직 법이 아님 — 공포된 법령으로 확인한 뒤에만 계산기·지침·조견표를 고친다' };
}

// ---------- 3) 연례 고시·개정 달력 ----------
function envCalendar_() {
  var now = new Date(), y = Number(Utilities.formatDate(now, 'Asia/Seoul', 'yyyy')), m = Number(Utilities.formatDate(now, 'Asia/Seoul', 'M'));
  var ymd = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd');
  var out = [];
  var due = [
    { 월: [1, 2], 항목: '건물기준시가 산정기준(국세청 고시, 매년 1월 1일 시행) — 신축가격기준액·경과연수별 잔가율 표 갱신', 확인: function () {
      var lastYear = 0;
      try { lastYear = Math.max.apply(null, Object.keys(DEPRECIATION_TABLE.I).map(Number)); } catch (e) {}
      var hasBase = false; try { hasBase = typeof eval('BUILDING_BASE_PRICE_' + y) !== 'undefined'; } catch (e) { hasBase = false; }
      return lastYear >= y ? '' : '코드의 잔가율 표가 ' + lastYear + '년까지(올해 ' + y + '년 표 없음)' + (hasBase ? '' : ', 신축가격기준액 ' + y + '년 값 없음');
    } },
    { 월: [2, 3], 항목: '세법 시행령·시행규칙 개정(매년 2~3월 공포) — 법령 감시 결과 확인 후 엔진·자가점검 사례 반영' },
    { 월: [4, 5], 항목: '공동주택가격·개별주택가격 공시(4월 말) — 공시가격 조회 도구·서류 정리 결과 연도 확인' },
    { 월: [5, 6], 항목: '개별공시지가 공시(5월 말) — 공시가격 조회·보충적 평가 연도 확인' },
    { 월: [7, 8], 항목: '정부 세법개정안 발표(7~8월) — 예정 개정 조문을 감시 목록에 추가할지 검토' },
    { 월: [12, 1], 항목: '세법개정안 국회 통과·공포(12월) — 1월 1일 시행분 엔진 반영(법령 감시의 시행 예정 항목 참고)' },
    { 월: [1, 4, 7, 10], 항목: '한국은행 기준금리(전월세 전환율 계산용 LS_BOK_RATES_) 최신화 확인', 확인: function () {
      try { var last = LS_BOK_RATES_[LS_BOK_RATES_.length - 1][0]; return '표의 마지막 변경일 ' + last + ' — 그 뒤 금리 변경이 있었는지 확인'; } catch (e) { return ''; }
    } }
  ];
  due.forEach(function (d) {
    if (d.월.indexOf(m) === -1) return;
    var extra = d.확인 ? d.확인.call(this) : '';
    out.push({ 시기: m + '월', 항목: d.항목, 코드확인: extra || '' });
  });
  // 연중 상시: 코드에 박힌 연도별 표가 올해보다 뒤처졌는지
  try {
    var ly = Math.max.apply(null, Object.keys(DEPRECIATION_TABLE.I).map(Number));
    if (ly < y && out.every(function (o) { return !/건물기준시가/.test(o.항목); })) out.push({ 시기: '상시', 항목: '건물기준시가 잔가율 표가 ' + ly + '년까지 — ' + y + '년 고시 반영 필요', 코드확인: '' });
  } catch (e) {}
  try {
    if (ymd > '2027-01-13' && typeof lsConvRate_ === 'function') {
      var t = lsConvRate_(ymd);
      if (t && t.표밖) out.push({ 시기: '상시', 항목: '전월세 전환율 기준금리 표(LS_BOK_RATES_) 확인 범위가 지남 — 최근 기준금리 변경 반영 필요', 코드확인: '표 확인 범위 2026-11-25까지(한국은행 기준금리 추이 2026.8.27. 3.00%까지 반영)' });
    }
  } catch (e) {}
  return out;
}

// ---------- 4) 기술 환경 점검(매일) ----------
function envTechCheck_() {
  var props = PropertiesService.getScriptProperties(), out = [], models = {};
  // Anthropic 모델 목록(무과금) — 코드가 쓰는 모델 ID가 아직 있는지, 새 모델이 나왔는지
  var key = props.getProperty('ANTHROPIC_API_KEY');
  var used = Object.keys(MODEL_CONFIG || {}).filter(function (k) { return MODEL_CONFIG[k].provider !== 'gemini'; });
  [DEFAULT_MODEL, LIGHT_MODEL].forEach(function (k) { if (used.indexOf(k) === -1) used.push(k); });
  if (key) {
    var r = envFetch_('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } });
    if (r.code === 200) {
      var ids = [];
      try { ids = (JSON.parse(r.text).data || []).map(function (x) { return x.id; }); } catch (e) {}
      var missing = used.filter(function (k) { return /^claude/.test(k) && ids.indexOf(k) === -1; });
      models.anthropic = { 사용중: used.filter(function (k) { return /^claude/.test(k); }), 없어짐: missing, 새모델: ids.filter(function (i) { return used.indexOf(i) === -1; }).slice(0, 15) };
      if (missing.length) out.push({ 수준: '경고', 항목: 'Claude 모델 ID가 목록에 없음: ' + missing.join(', ') + ' — 이 모델을 부르는 기능이 실패할 수 있음(DEFAULT_MODEL·LIGHT_MODEL·MODEL_CONFIG 확인)' });
    } else out.push({ 수준: '경고', 항목: 'Anthropic 모델 목록 조회 실패(' + r.code + ') — API 키 확인' });
  }
  var gkey = props.getProperty('GEMINI_API_KEY');
  var gUsed = Object.keys(MODEL_CONFIG || {}).filter(function (k) { return MODEL_CONFIG[k].provider === 'gemini'; });
  if (gkey) {
    var g = envFetch_('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': gkey } });
    if (g.code === 200) {
      var gids = [];
      try { gids = (JSON.parse(g.text).models || []).map(function (x) { return String(x.name || '').replace(/^models\//, ''); }); } catch (e) {}
      var gm = gUsed.filter(function (k) { return gids.indexOf(k) === -1; });
      models.gemini = { 사용중: gUsed, 없어짐: gm, 새모델: gids.filter(function (i) { return /^gemini/.test(i) && gUsed.indexOf(i) === -1; }).slice(0, 15) };
      if (gm.length) out.push({ 수준: '주의', 항목: 'Gemini 모델 ID가 목록에 없음: ' + gm.join(', ') });
    } else out.push({ 수준: '주의', 항목: 'Gemini 모델 목록 조회 실패(' + g.code + ')' });
  }
  // [2026-12-30 라-2] 예비 AI — 열쇠 둘을 넣었을 때만(뉴런을 쓰지 않는 목록 조회)
  if (props.getProperty('CF_AI_TOKEN') && props.getProperty('CF_ACCOUNT_ID')) {
    var cf = envCfTry_(props.getProperty('CF_AI_TOKEN'), props.getProperty('CF_ACCOUNT_ID'));
    if (cf.code !== 200) out.push({ 수준: cf.code === 401 || cf.code === 403 || cf.code === 404 ? '경고' : '주의', 항목: 'Cloudflare 예비 AI 열쇠 응답 이상(' + cf.code + ') — 열쇠·계정 번호 확인' });
  }
  // 법령 OC 키
  var oc = props.getProperty('LAW_OC');
  if (!oc) out.push({ 수준: '경고', 항목: '법령 인증키(LAW_OC) 없음 — 법령·판례 조회와 법령 감시가 멈춤' });
  else {
    var lr = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(oc) + '&target=eflaw&type=XML&display=1&query=' + encodeURIComponent('소득세법'));
    if (lr.code !== 200 || !/<law/.test(lr.text)) out.push({ 수준: '경고', 항목: '법령 인증키(LAW_OC) 응답 이상(' + lr.code + ')' });
  }
  // 실거래가(국토부) 키 — 가벼운 1건 조회
  var mk = props.getProperty('MOLIT_API_KEY');
  if (mk) {
    var ym = Utilities.formatDate(new Date(Date.now() - 40 * 86400000), 'Asia/Seoul', 'yyyyMM');
    var mr = envFetch_('https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade?serviceKey=' + encodeURIComponent(mk) + '&LAWD_CD=11110&DEAL_YMD=' + ym + '&pageNo=1&numOfRows=1');
    if (mr.code !== 200 || /SERVICE_KEY|SERVICE KEY|LIMITED|<returnAuthMsg>/i.test(mr.text) && !/<resultCode>0+<\/resultCode>/.test(mr.text)) out.push({ 수준: '경고', 항목: '실거래가 API 키(MOLIT_API_KEY) 응답 이상(' + mr.code + ') — 활용기간 만료·트래픽 초과 확인(공공데이터포털)' });
  } else out.push({ 수준: '주의', 항목: '실거래가 API 키(MOLIT_API_KEY) 없음' });
  ['BUILDING_HUB_API_KEY', 'JUSO_API_KEY', 'VWORLD_API_KEY', 'NTS_API_KEY'].forEach(function (k) { if (!props.getProperty(k)) out.push({ 수준: '주의', 항목: k + ' 없음 — 해당 조회 도구가 동작하지 않음' }); });
  if (!props.getProperty('KAKAO_REST_API_KEY')) out.push({ 수준: '참고', 항목: '카카오 REST API 키(KAKAO_REST_API_KEY) 없음 — 도로명주소 안내시스템이 못 찾는 소재지의 2차 주소검색을 건너뜀(카카오 디벨로퍼스에서 무료 발급)' });
  // [2026.10.28 🌐 바깥 조회] 브이월드 토지대장·토지이용계획 API가 실제로 답하는지 — 고정 지번(서울 중구 태평로1가 31, 서울시청)으로 1건씩. 오퍼레이션·응답 칸 이름을
  //  공식 문서로 못 박지 못해(개발자 사례로 정함) 배포마다 여기서 실제 호출로 확인한다 — 틀리면 설정 › 운영·개발 탭 「운영 버전·반영」 카드에 바로 보인다
  if (props.getProperty('VWORLD_API_KEY') && typeof cpLandLedger_ === 'function') {
    var geo0 = { pnu: '1114010300100310000', jibun: '서울특별시 중구 태평로1가 31(배포 점검용)', bdNm: '', dong: '', ho: '' };
    var keep = CP_SECURED_LOG_; CP_SECURED_LOG_ = []; // 점검 조회는 확보자료로 남기지 않는다
    try {
      var lg = cpLandLedger_(geo0), lu = cpLandUse_(geo0);
      if (lg.error) out.push({ 수준: '경고', 항목: '브이월드 토지대장(ladfrlList) 응답 이상 — ' + String(lg.error).slice(0, 160) });
      else if (!lg.jimok || !lg.area) out.push({ 수준: '경고', 항목: '브이월드 토지대장 응답에서 지목·면적을 못 읽음(칸 이름 확인 필요): ' + Object.keys(lg.row || {}).slice(0, 10).join(',') });
      if (lu.error) out.push({ 수준: '경고', 항목: '브이월드 토지이용계획(getLandUseAttr) 응답 이상 — ' + String(lu.error).slice(0, 160) });
      else if (!(lu.names || []).length) out.push({ 수준: '경고', 항목: '브이월드 토지이용계획 응답에서 용도지역을 못 읽음(칸 이름 확인 필요)' });
      else out.push({ 수준: '정상', 항목: '🌐 바깥 조회 점검 — 토지대장 ' + (lg.jimok || '?') + ' ' + (lg.area || '?') + '㎡ · 토지이용계획 ' + lu.names.slice(0, 3).join(', ') + (lu.urban ? ' → ' + lu.urban : '') });
      // [2026.10.28 조사 결과] 토지이음 열람 화면 읽기 — 화면 구조가 바뀌면 여기서 먼저 보인다(허가구역 지번: 강남구 대치동 901-44)
      if (typeof cpEumLand_ === 'function') {
        var em = cpEumLand_({ pnu: '1168010600109010044', jibun: '서울특별시 강남구 대치동 901-44(배포 점검용)' });
        if (em.error) out.push({ 수준: '경고', 항목: '토지이음 열람 읽기 실패 — ' + String(em.error).slice(0, 160) });
        else if (!(em.zones1 || []).length) out.push({ 수준: '경고', 항목: '토지이음 열람에서 지역·지구를 못 읽음(화면 구조 바뀜?)' });
        else out.push({ 수준: '정상', 항목: '토지이음 열람 점검 — ' + em.zones1.slice(0, 3).join(', ') + ' · 허가구역 ' + (em.permit || []).length + '건' + ((em.permit || [])[0] && em.permit[0].from ? '(' + em.permit[0].from + '~' + em.permit[0].to + ')' : '') });
      }
    } catch (e) { out.push({ 수준: '경고', 항목: '🌐 바깥 조회 점검 실패: ' + (e && e.message || e) }); }
    CP_SECURED_LOG_ = keep;
  }
  // [2026-11-29] 텔레그램 알림 봇 — 이어 두었는데 열쇠가 막혔거나 받는 길이 오류를 내면(알림이 문자로 돌아가거나 단추가 안 먹음) 밤에 알림
  if (props.getProperty('TG_BOT_TOKEN') && props.getProperty('TG_CHAT_ID') && typeof tg_status_ === 'function') {
    try {
      var tgs = tg_status_();
      if (!tgs.botOk) out.push({ 수준: '경고', 항목: '텔레그램 알림 봇 열쇠가 맞지 않음(' + (tgs.botError || '') + ') — 알림이 문자로 돌아감' });
      else if (!tgs.hook) out.push({ 수준: '주의', 항목: '텔레그램 알림 봇 받는 길이 걸려 있지 않음 — 단추를 눌러도 넥스가 못 받음(설정 › 연결·열쇠 › 텔레그램 알림 봇 「받는 길 다시 걸기」)' });
      else if (tgs.hookError) out.push({ 수준: '주의', 항목: '텔레그램 알림 봇 받는 길 오류: ' + tgs.hookError + (tgs.hookPending ? ' · 못 받은 것 ' + tgs.hookPending : '') });
    } catch (e) { out.push({ 수준: '주의', 항목: '텔레그램 알림 봇 점검 실패: ' + (e && e.message || e) }); }
  }
  // [2026.10.22] 세무사님 "권장대로 하고, 모두 완료한 다음에 일괄 배포하라" — 바깥 프로그램 중 감시가 없던 셋(문자·환율·깃허브)
  // 문자(SOLAPI): 예약 알림·마감 알림·고객 문자가 이 열쇠로 나간다. 열쇠·발신번호 확인 + 잔액 조회(조회만, 문자 안 보냄)
  var sk = props.getProperty('SOLAPI_API_KEY'), ss = props.getProperty('SOLAPI_API_SECRET');
  if (!sk || !ss || !props.getProperty('SOLAPI_SENDER_PHONE')) out.push({ 수준: '경고', 항목: '문자 서비스(SOLAPI) 열쇠·발신번호 없음 — 예약 알림·마감 알림·고객 문자가 나가지 않음' });
  else {
    // [2026.12.23 설정 탭 일소 — 세무사님 「권커푸배」] 잔액과 열쇠를 나눔: 열쇠 이상은 「문자 서비스(SOLAPI) 잔액 조회 …」(열쇠 줄이 알아봄),
    //  잔액 부족은 「문자 잔액(솔라피) …」 따로(열쇠 줄은 정상). 잔액은 남은 날로 — 30일 안 주의·14일 안 경고(경고가 되면 텔레그램 한 번)
    var sb = envSolapiBalance_(props);
    if (sb.error) out.push({ 수준: '주의', 항목: '문자 서비스(SOLAPI) 잔액 조회 실패: ' + sb.error });
    else if (!sb.ok) out.push({ 수준: '경고', 항목: '문자 서비스(SOLAPI) 잔액 조회 응답 이상(' + sb.code + ') — 열쇠가 바뀌었거나 막혔을 수 있음(문자가 안 나갈 수 있음)' });
    else { var sv = envSmsBalanceView_(props); if (sv.수준 !== '정상') out.push({ 수준: sv.수준, 항목: sv.글 }); envSmsBalanceTell_(props, sv); }
  }
  // 환율(한국은행 ECOS): 열쇠가 없으면 견본 열쇠('sample', 자료 제한)로 조용히 돌던 것
  if (!props.getProperty('ECOS_API_KEY')) out.push({ 수준: '주의', 항목: '환율 열쇠(ECOS_API_KEY) 없음 — 견본 열쇠로 자료가 제한됨(조견표 환율 조회)' });
  // 깃허브 열쇠: 「수정 반영」·「승인·반영」·「수정안」 단추가 쓴다
  var gt = props.getProperty('GH_TOKEN');
  if (!gt) out.push({ 수준: '주의', 항목: '깃허브 열쇠(GH_TOKEN) 없음 — 「수정안」 목록·✅ 승인이 동작하지 않음' });
  else {
    var gr = envFetch_('https://api.github.com/rate_limit', { headers: { Authorization: 'Bearer ' + gt, 'User-Agent': 'netax-job' } });
    if (gr.code === 401) out.push({ 수준: '경고', 항목: '깃허브 열쇠(GH_TOKEN) 만료·무효 — 「수정안」 목록·✅ 승인이 멈춤(설정 › 연결·열쇠 탭 「열쇠 관리」 카드의 「깃허브 열쇠」 단추로 새 열쇠)' });
  }
  // 네이버 블로그 토큰
  var nx = Number(props.getProperty('NAVER_TOKEN_EXPIRES_AT') || 0), nrt = props.getProperty('NAVER_REFRESH_TOKEN');
  if (props.getProperty('NAVER_CLIENT_ID') && !nrt) out.push({ 수준: '주의', 항목: '네이버 블로그 갱신 토큰 없음 — 블로그 자동 발행 전에 다시 로그인 필요' });
  else if (nx && nx < Date.now() - 300 * 86400000) out.push({ 수준: '주의', 항목: '네이버 블로그 토큰이 오래됨 — 갱신 토큰도 만료됐을 수 있음(발행 실패 시 다시 로그인)' });
  // [2026.11.04 접근권한 계획서 권장안] 열쇠 목록 전체 — 없으면 주의, 만료 30일 전이면 경고, 이상 없으면 마지막 정상 시각 기록
  try { envKeyNightly_(props, out); } catch (e) { out.push({ 수준: '주의', 항목: '열쇠 목록 점검 실패: ' + String(e && e.message || e).slice(0, 80) }); }
  try { envOutageMark_(props, out); } catch (e) {}
  return { items: out, models: models };
}

// [2026.12.23 설정 탭 일소] 솔라피 잔액 조회 하나(밤 감시·열쇠 표 「지금 다시 확인」이 같이 씀) — 조회만, 문자 안 보냄. 잔액은 날짜별로 남겨 하루 쓰는 양을 셈
var SMS_BAL_HIST_PROP_ = 'SMS_BAL_HIST', SMS_BAL_WARNED_PROP_ = 'SMS_BAL_WARNED';
function envSolapiBalance_(props) {
  props = props || PropertiesService.getScriptProperties();
  var sk = props.getProperty('SOLAPI_API_KEY'), ss = props.getProperty('SOLAPI_API_SECRET');
  if (!sk || !ss) return { ok: false, code: 0, error: '열쇠 없음' };
  try {
    var sdate = new Date().toISOString(), ssalt = Utilities.getUuid();
    var ssig = Utilities.computeHmacSha256Signature(sdate + ssalt, ss).map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
    var sr = UrlFetchApp.fetch('https://api.solapi.com/cash/v1/balance', { muteHttpExceptions: true, headers: { Authorization: 'HMAC-SHA256 apiKey=' + sk + ', date=' + sdate + ', salt=' + ssalt + ', signature=' + ssig } });
    if (sr.getResponseCode() !== 200) return { ok: false, code: sr.getResponseCode() };
    var sj = {}; try { sj = JSON.parse(sr.getContentText() || '{}'); } catch (e) { sj = {}; }
    var bal = Number(sj.balance || 0) + Number(sj.point || 0);
    if (isNaN(bal)) return { ok: false, code: 200, error: '잔액 글을 못 읽음' };
    envSmsBalanceRecord_(props, bal);
    return { ok: true, code: 200, bal: bal };
  } catch (e) { return { ok: false, code: 0, error: String(e && e.message || e).slice(0, 80) }; }
}
function envSmsBalanceRecord_(props, bal) {
  var h = {}; try { h = JSON.parse(props.getProperty(SMS_BAL_HIST_PROP_) || '{}') || {}; } catch (e) { h = {}; }
  h[Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd')] = bal;
  var ks = Object.keys(h).sort(); while (ks.length > 45) delete h[ks.shift()];
  props.setProperty(SMS_BAL_HIST_PROP_, JSON.stringify(h));
}
// 남은 날 = 잔액 ÷ 하루 쓰는 양(지난 30일 동안 줄어든 몫의 합 ÷ 날수, 충전으로 늘어난 날은 빼고 셈). 쓰는 양을 아직 못 세면 3,000원 아래만 주의
function envSmsBalanceView_(props) {
  props = props || PropertiesService.getScriptProperties();
  var h = {}; try { h = JSON.parse(props.getProperty(SMS_BAL_HIST_PROP_) || '{}') || {}; } catch (e) { h = {}; }
  var ks = Object.keys(h).sort(); if (!ks.length) return { 수준: '정상', 글: '', 잔액: null };
  var last = ks[ks.length - 1], bal = Number(h[last]), from = ks.filter(function (d) { return d >= Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'); });
  var used = 0; for (var i = 1; i < from.length; i++) { var dd = Number(h[from[i - 1]]) - Number(h[from[i]]); if (dd > 0) used += dd; }
  var span = from.length > 1 ? Math.max(1, Math.round((new Date(from[from.length - 1]) - new Date(from[0])) / 86400000)) : 0;
  var daily = span >= 3 && used > 0 ? used / span : 0, left = daily ? Math.floor(bal / daily) : null;
  var won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var lv = left != null ? (left < 14 ? '경고' : left < 30 ? '주의' : '정상') : (bal < 3000 ? '주의' : '정상');
  var txt = '문자 잔액(솔라피) ' + won(bal) + '원' + (left != null ? ' — 하루 약 ' + won(daily) + '원 쓰면 약 ' + left + '일분' : ' — 하루 쓰는 양은 아직 못 셈(사흘 넘게 쌓여야)') + (lv !== '정상' ? ' · 충전 필요' : '');
  return { 수준: lv, 글: txt, 잔액: bal, 남은날: left, 기록일: last };
}
// 경고가 되면 텔레그램 한 번(정상·주의로 돌아오면 다시 셀 수 있게 지움)
function envSmsBalanceTell_(props, sv) {
  try {
    if (sv.수준 !== '경고') { props.deleteProperty(SMS_BAL_WARNED_PROP_); return; }
    if (props.getProperty(SMS_BAL_WARNED_PROP_)) return;
    if (typeof tg_send_ === 'function') { var r = tg_send_('📱 ' + sv.글 + ' — 솔라피에서 충전해 주세요(예약·마감 알림·고객 문자가 이 잔액으로 나감).', { alert: true }); if (r && r.ok) props.setProperty(SMS_BAL_WARNED_PROP_, new Date().toISOString()); }
  } catch (e) {}
}
// [2026.12.23 설정 탭 일소] 바깥 서버 장애(5xx·연결 끊김)가 사흘 넘게 이어지면 「일시」가 아니라 고장 — 경고로 올리고 「고장(n일째)」를 붙임(세는 몫에도 들어감)
var ENV_OUTAGE_PROP_ = 'ENV_OUTAGE_SINCE', ENV_OUTAGE_RE_ = /응답 (5\d\d|없음)|Bad Gateway|Service Unavailable|timed? ?out|시간 초과/i;
function envOutageMark_(props, out) {
  var since = {}; try { since = JSON.parse(props.getProperty(ENV_OUTAGE_PROP_) || '{}') || {}; } catch (e) { since = {}; }
  var today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), seen = {};
  out.forEach(function (x) {
    if (!x || !ENV_OUTAGE_RE_.test(String(x.항목 || ''))) return;
    var sig = String(x.항목).replace(/\d+/g, '#').replace(/\s+/g, '').slice(0, 40); seen[sig] = 1;
    if (!since[sig]) since[sig] = today;
    var days = Math.round((new Date(today) - new Date(since[sig])) / 86400000) + 1;
    if (days >= 3) { x.수준 = '경고'; x.항목 = '고장(' + days + '일째) ' + x.항목; }
  });
  Object.keys(since).forEach(function (k) { if (!seen[k]) delete since[k]; });
  props.setProperty(ENV_OUTAGE_PROP_, JSON.stringify(since));
}
// [2026.12.23 설정 탭 일소] 「답하실 것」 열쇠 알림 — 세무사님이 [확인]으로 지워도 그 열쇠가 정상이 될 때까지 사흘마다 다시 올림
var KEY_TOLD_PROP_ = 'KEY_TOLD', KEY_BAD_SINCE_PROP_ = 'KEY_BAD_SINCE';
function envKeyTell_(props, txt, key) {
  try {
    if (typeof awNoticeAdd_ !== 'function') return;
    var list = typeof awNoticeList_ === 'function' ? awNoticeList_() : [], pre = '열쇠:' + key;
    if (list.some(function (x) { return x && String(x.key || '').indexOf(pre) === 0; })) return; // 아직 화면에 있음
    var told = {}; try { told = JSON.parse(props.getProperty(KEY_TOLD_PROP_) || '{}') || {}; } catch (e) { told = {}; }
    if (told[key] && Date.now() - new Date(told[key]).getTime() < 3 * 86400000 - 3600000) return;
    if (awNoticeAdd_('열쇠', txt, '', pre + ':' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'), false)) { told[key] = new Date().toISOString(); props.setProperty(KEY_TOLD_PROP_, JSON.stringify(told)); }
  } catch (e) {}
}
function envKeyForget_(props, key) { // 정상이 되면 다시 알림·끊긴 날을 지움
  [KEY_TOLD_PROP_, KEY_BAD_SINCE_PROP_].forEach(function (p) { try { var m = JSON.parse(props.getProperty(p) || '{}') || {}; Object.keys(m).forEach(function (k) { if (k === key || k.indexOf(key + ':') === 0) delete m[k]; }); props.setProperty(p, JSON.stringify(m)); } catch (e) {} });
}


// ---------- 4-2) 열쇠(접근권한) 관리 ----------
// [2026.11.04] 세무사님 "권장안대로 하자"(총괄관리자\접근권한_관리_계획서_20261031.md, 요청 R2610111437)
// 시스템이 쓰는 바깥 열쇠를 한 표로 — 넣어졌나·끝 4자리·마지막 정상·만료·상태. 값은 어떤 입구로도 돌려주지 않는다.
// bad = 밤 감시(envTechCheck_) 항목 글에서 이 열쇠의 이상을 알아보는 낱말. sys = 시스템 전용(끝 4자리도 안 보임·화면에서 못 바꿈).
var ENV_KEY_CATALOG_ = [
  { k: 'ANTHROPIC_API_KEY', use: '넥스(Claude) 대화·판단', url: 'https://console.anthropic.com/settings/keys', bad: 'Anthropic 모델 목록 조회 실패', need: 1, live: 'anthropic' },
  { k: 'GEMINI_API_KEY', use: '무료 AI 점검(제미니)', url: 'https://aistudio.google.com/app/apikey', bad: 'Gemini 모델 목록 조회 실패', live: 'gemini' },
  // [2026-12-30 라-2] 무료 제미니가 다 막혔을 때의 예비 — 둘 다 있어야 켜지고, 없으면 조용히 꺼져 있다(FreeAi.js)
  { k: 'CF_ACCOUNT_ID', use: '예비 AI(Cloudflare) 계정 번호 — 먼저 넣기', url: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai', opt: 1 },
  { k: 'CF_AI_TOKEN', use: '예비 AI(Cloudflare) 열쇠 — 무료 제미니가 막힐 때만', url: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai', bad: 'Cloudflare 예비 AI 열쇠', opt: 1, live: 'cf' },
  { k: 'LAW_OC', use: '법령·판례 조회, 법령 감시', url: 'https://open.law.go.kr/LSO/openApi/cuAskList.do', bad: '법령 인증키\\(LAW_OC\\)', need: 1, live: 'law' },
  { k: 'MOLIT_API_KEY', use: '아파트 실거래가 조회', url: 'https://www.data.go.kr/', bad: '실거래가 API 키\\(MOLIT_API_KEY\\)' },
  { k: 'VWORLD_API_KEY', use: '토지대장·토지이용계획 조회', url: 'https://www.vworld.kr/dev/v4dv_apikey_s001.do', bad: 'VWORLD_API_KEY|브이월드' },
  { k: 'BUILDING_HUB_API_KEY', use: '건축물대장 조회', url: 'https://www.data.go.kr/', bad: 'BUILDING_HUB_API_KEY' },
  { k: 'JUSO_API_KEY', use: '도로명주소 검색', url: 'https://business.juso.go.kr/addrlink/openApi/apiReqst.do', bad: 'JUSO_API_KEY' },
  { k: 'JUSO_DETAIL_API_KEY', use: '도로명주소 상세(동·층·호)', url: 'https://business.juso.go.kr/addrlink/openApi/apiReqst.do', bad: 'JUSO_DETAIL_API_KEY', opt: 1 },
  { k: 'NTS_API_KEY', use: '사업자 상태 조회(국세청)', url: 'https://www.data.go.kr/', bad: 'NTS_API_KEY' },
  { k: 'KAKAO_REST_API_KEY', use: '주소 2차 검색(카카오)', url: 'https://developers.kakao.com/console/app', bad: 'KAKAO_REST_API_KEY', opt: 1 },
  { k: 'ECOS_API_KEY', use: '환율 조회(한국은행)', url: 'https://ecos.bok.or.kr/api/', bad: 'ECOS_API_KEY' },
  { k: 'VISION_API_KEY', use: '사진 글자 읽기(구글 비전)', url: 'https://console.cloud.google.com/apis/credentials', bad: 'VISION_API_KEY', opt: 1 },
  // [2026.12.23] 잔액 부족은 열쇠 이상이 아님 — 「잔액 조회 응답 이상·실패」·「열쇠·발신번호 없음」만 이 열쇠의 이상(잔액은 표 아래 「문자 잔액」 줄)
  { k: 'SOLAPI_API_KEY', use: '문자 보내기(솔라피) 열쇠', url: 'https://console.solapi.com/credentials', bad: '문자 서비스\\(SOLAPI\\) (잔액 조회 응답 이상|잔액 조회 실패|열쇠·발신번호 없음)', live: 'solapi' },
  { k: 'SOLAPI_API_SECRET', use: '문자 보내기(솔라피) 비밀 열쇠', url: 'https://console.solapi.com/credentials', bad: '문자 서비스\\(SOLAPI\\) (잔액 조회 응답 이상|잔액 조회 실패|열쇠·발신번호 없음)', live: 'solapi' },
  { k: 'SOLAPI_SENDER_PHONE', use: '문자 발신번호', url: 'https://console.solapi.com/senderids', bad: '문자 서비스\\(SOLAPI\\) 열쇠·발신번호' },
  { k: 'TG_BOT_TOKEN', use: '텔레그램 알림 봇(세무사님 알림 — 없으면 문자)', url: 'https://t.me/BotFather', bad: '텔레그램 알림 봇', opt: 1, live: 'telegram' }, // [2026-11-29] Telegram.js
  { k: 'TG_EUM_TOKEN', use: '이음챗 봇(고객 글·고객 서류 알림 — 없으면 넥스 봇으로)', url: 'https://t.me/BotFather', bad: '이음챗 봇', opt: 1, live: 'telegram' }, // [2026-12-17] 고객 글과 넥스 글을 대화방으로 나눔
  { k: 'TG_CHAT_ID', use: '텔레그램 알림 받는 대화방', bad: '텔레그램 알림 봇', opt: 1, sys: 1 },
  { k: 'TG_HOOK_SECRET', use: '텔레그램 받는 길 비밀 표', bad: '텔레그램 알림 봇', opt: 1, sys: 1 },
  { k: 'GH_TOKEN', use: '「수정 반영」·「수정안」(✅ 승인)', url: 'https://github.com/settings/personal-access-tokens', bad: '깃허브 열쇠\\(GH_TOKEN\\)', live: 'gh' },
  { k: 'NAVER_REFRESH_TOKEN', use: '네이버 블로그 자동 발행', url: '', bad: '네이버 블로그', opt: 1, exp: 'NAVER_TOKEN_EXPIRES_AT', guess: 1, nos: 1, how: '보고서들 › 네이버 블로그 다시 로그인' },
  { k: 'GOOGLE_BLOG_REFRESH_TOKEN', use: '구글 블로그 자동 발행', url: '', bad: '구글 블로그', opt: 1, nos: 1, how: '보고서들 › 구글 블로그 다시 로그인' },
  { k: 'GOOGLE_BIZ_REFRESH_TOKEN', use: '구글 비즈니스 프로필', url: '', bad: '구글 비즈니스', opt: 1, nos: 1, how: 'API 접근 승인 대기' },
  { k: 'KAKAO_WEBHOOK_KEY', use: '카카오 알림 받기 입구', url: '', bad: 'KAKAO_WEBHOOK_KEY', opt: 1, sys: 1 },
  { k: 'ADMIN_CODE', use: '관리 비밀번호', sys: 1, need: 1 },
  { k: 'API_SECRET', use: '화면 ↔ 서버 비밀 열쇠', sys: 1, need: 1 },
  { k: 'SESSION_SIGN_KEY', use: '로그인 표 서명 열쇠', sys: 1, opt: 1 },
  { k: 'MANAGE_APP_PASSWORD', use: 'job 로그인 비밀번호', sys: 1, need: 1 },
  { k: 'DESK_EDIT_PASSWORD', use: '데스크 고치기 비밀번호', sys: 1, opt: 1 },
  { k: 'CLIENT_RRN_ENC_KEY', use: '주민번호 감추기 열쇠', sys: 1, opt: 1 },
  { k: 'PUBLIC_PAGE_KEY', use: '공개 화면 열쇠', sys: 1, opt: 1 }
];
// 시스템이 유지할 수 없는 접근(본인 인증) — 표에 줄로만 보인다
var ENV_KEY_MANUAL_ = [
  { use: '홈택스(국세청)', how: '본인 인증서 — 시스템이 유지 못 함, 세무사님이 직접 로그인' },
  { use: '인터넷등기소', how: '본인 인증 — 시스템이 유지 못 함, 세무사님이 직접 로그인' }
];

function envKeyLastOk_(props) {
  try { return JSON.parse((props || PropertiesService.getScriptProperties()).getProperty('KEY_LAST_OK') || '{}') || {}; } catch (e) { return {}; }
}

// 밤 감시 덧붙임 — 다른 점검이 이미 이 열쇠를 말했으면 같은 말을 두 번 하지 않는다
function envKeyNightly_(props, out) {
  var all = props.getProperties(), last = envKeyLastOk_(props), now = new Date().toISOString(), said = out.map(function (x) { return x.항목; }).join('\n');
  // [2026.11.12] 접근권한 계획서(10-31) "끊기거나 만료 30일 전이면 대시보드에 한 줄" — 세무사님 "모두 권장대로": 어젯밤 점검 카드 말고도 대시보드 「답하실 것」 자동 알림(열쇠)에 한 줄(같은 열쇠는 한 번만, 문자는 안 보냄)
  // [2026.12.23 설정 탭 일소] 한 번 [확인]하면 끝나던 것 → 정상이 될 때까지 사흘마다 다시(envKeyTell_), 끊김도 올림
  var tell = function (txt, key) { envKeyTell_(props, txt, key); };
  var bad = {}; try { bad = JSON.parse(props.getProperty(KEY_BAD_SINCE_PROP_) || '{}') || {}; } catch (e) { bad = {}; }
  var today_ = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  ENV_KEY_CATALOG_.forEach(function (c) {
    var has = !!all[c.k], hit = c.bad && new RegExp(c.bad).test(said);
    if (!has && !c.opt && !hit && !c.sys) { var t1 = c.use + ' 열쇠(' + c.k + ') 없음 — 설정 › 연결·열쇠 › 열쇠 관리에서 넣기'; out.push({ 수준: c.need ? '경고' : '주의', 항목: t1 }); tell(t1, c.k + ':없음'); }
    if (!has && c.sys && c.need) out.push({ 수준: '경고', 항목: c.use + '(' + c.k + ') 없음 — 개발자 확인 필요' });
    var ex = c.exp && Number(all[c.exp] || 0);
    if (has && ex && !c.guess && ex - Date.now() < 30 * 86400000) { var t2 = c.use + ' 열쇠(' + c.k + ') ' + (ex < Date.now() ? '만료됨' : '30일 안 만료(' + Utilities.formatDate(new Date(ex), 'Asia/Seoul', 'yyyy-MM-dd') + ')') + ' — 새 열쇠 넣기'; out.push({ 수준: '경고', 항목: t2 }); tell(t2, c.k + ':만료:' + Utilities.formatDate(new Date(ex), 'Asia/Seoul', 'yyyyMMdd')); }
    var hitW = c.bad && out.some(function (x) { return x.수준 === '경고' && new RegExp(c.bad).test(x.항목); }); // 끊김(경고)일 때만 — 주의는 알림 안 올림
    if (has && hitW && !c.sys) {
      if (!bad[c.k]) bad[c.k] = today_;
      var bd = Math.round((new Date(today_) - new Date(bad[c.k])) / 86400000) + 1;
      tell(c.use + ' 열쇠(' + c.k + ') 끊김 ' + bd + '일째 — 설정 › 연결·열쇠 › 열쇠 관리에서 바꾸거나 「지금 다시 확인」', c.k + ':끊김');
    }
    if (has && !hit) last[c.k] = now;
    if (has && !hitW && bad[c.k]) { delete bad[c.k]; envKeyForget_(props, c.k); }
  });
  props.setProperty('KEY_LAST_OK', JSON.stringify(last));
  props.setProperty(KEY_BAD_SINCE_PROP_, JSON.stringify(bad));
}

// 화면 표 — 값은 끝 4자리만(시스템 전용은 「넣어짐」만)
// [2026.11.04] 알림 글에 열쇠 값이 섞여 들어와도 끝 4자리만 보이게(밤 감시 기록에 이미 남은 옛 글까지)
function envScrubKeys_(s, all) {
  s = String(s || '');
  ENV_KEY_CATALOG_.forEach(function (c) { var v = String(all[c.k] || ''); if (v.length >= 8) s = s.split(v).join('…' + v.slice(-4)).split(encodeURIComponent(v)).join('…' + v.slice(-4)); });
  return s;
}
function envKeyStatus_() {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties(), last = envKeyLastOk_(props);
  var w = envWatchLast_(), items = (w && w.tech && w.tech.items) || [], at = (w && w.at) || '';
  var said = items.filter(function (x) { return x.수준 === '경고' || x.수준 === '주의'; });
  var re = {}; try { re = JSON.parse(all.KEY_RECHECK_OK || '{}') || {}; } catch (e) { re = {}; }
  var bad = {}; try { bad = JSON.parse(all[KEY_BAD_SINCE_PROP_] || '{}') || {}; } catch (e) { bad = {}; }
  var rows = ENV_KEY_CATALOG_.map(function (c) {
    var v = String(all[c.k] || ''), has = !!v, hit = null;
    // [2026.12.23] 「지금 다시 확인」이 밤 감시 뒤에 통과했으면 그 밤 글은 이 열쇠에 안 셈
    var fresh = !(re[c.k] && at && re[c.k] > at);
    if (fresh) said.forEach(function (x) { if (!hit && c.bad && new RegExp(c.bad).test(x.항목)) hit = x; });
    var ex = c.exp && Number(all[c.exp] || 0), exTxt = '';
    if (ex) exTxt = Utilities.formatDate(new Date(c.guess ? ex + 300 * 86400000 : ex), 'Asia/Seoul', 'yyyy-MM-dd') + (c.guess ? ' (추정)' : '');
    var st = !has ? (c.opt ? '안 씀' : '없음') : hit ? (hit.수준 === '경고' ? '끊김' : '주의') : (last[c.k] ? '정상' : '확인 전');
    return { 이름: c.k, 쓰임: c.use, 넣어짐: has, 끝: has && !c.sys && !c.nos && v.length >= 8 ? v.slice(-4) : '', 마지막정상: last[c.k] || '', 만료: exTxt,
      상태: st, 알림: hit ? envScrubKeys_(hit.항목, all) : '', 발급처: c.url || '', 바꾸기: !c.sys && !c.nos, 방법: c.how || (c.sys ? '시스템 전용 — 개발자가 넣음' : ''), 시스템전용: !!c.sys,
      끊긴날수: (hit && bad[c.k]) ? Math.round((Date.now() - new Date(bad[c.k] + 'T00:00:00+09:00').getTime()) / 86400000) + 1 : 0, 다시확인: !!(c.live && has) };
  });
  // 문자 잔액 줄 — 열쇠가 아니라 돈이라 따로(남은 날로 주의·부족)
  var sv = envSmsBalanceView_(props);
  if (sv.잔액 != null) rows.push({ 이름: 'SMS_BALANCE', 쓰임: '문자 잔액(솔라피)', 넣어짐: true, 잔액글: sv.글.replace(/^문자 잔액\(솔라피\) /, ''), 끝: '', 마지막정상: sv.기록일 || '', 만료: sv.남은날 != null ? '약 ' + sv.남은날 + '일분' : '',
    상태: sv.수준 === '경고' ? '부족' : sv.수준 === '주의' ? '주의' : '정상', 알림: sv.수준 !== '정상' ? sv.글 : '', 발급처: 'https://console.solapi.com/', 바꾸기: false, 방법: '솔라피에서 충전', 시스템전용: false, 다시확인: true });
  return { success: true, rows: rows, manual: ENV_KEY_MANUAL_, 감시시각: at };
}

// [2026.12.23 설정 탭 일소 — 세무사님 「권커푸배」] 「지금 다시 확인」 — 넣어 둔 열쇠로 바로 시험 호출(조회만). 통과하면 마지막 정상·다시 확인 시각을 적고
//  끊긴 날·다시 알림을 지움(밤 감시를 기다리지 않음). 값은 돌려주지 않는다.
function envKeyRecheck_(body) {
  var name = String(body && body.name || '');
  var props = PropertiesService.getScriptProperties();
  if (name === 'SMS_BALANCE') name = 'SOLAPI_API_KEY';
  var c = ENV_KEY_CATALOG_.filter(function (x) { return x.k === name; })[0];
  if (!c || !c.live) return { success: false, error: '이 열쇠는 바로 시험할 길이 없습니다 — 다음 밤 감시(새벽 4시)에서 확인합니다.' };
  var val = props.getProperty(name); if (!val) return { success: false, error: '열쇠가 넣어져 있지 않습니다.' };
  var r = null, ok = false, note = '';
  if (c.live === 'anthropic') { r = envFetch_('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': val, 'anthropic-version': '2023-06-01' } }); ok = r.code === 200; }
  else if (c.live === 'gemini') { r = envFetch_('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': val } }); ok = r.code === 200; }
  else if (c.live === 'telegram') { var tgm = typeof tg_api_ === 'function' ? tg_api_('getMe', {}, val) : { ok: false, code: 0 }; r = { code: tgm.ok ? 200 : (tgm.code || 0) }; ok = !!tgm.ok; }
  else if (c.live === 'law') { r = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(val) + '&target=eflaw&type=XML&display=1&query=' + encodeURIComponent('소득세법')); ok = r.code === 200 && /<law/.test(r.text); }
  else if (c.live === 'cf') { r = envCfTry_(val, props.getProperty('CF_ACCOUNT_ID')); ok = r.code === 200; }
  else if (c.live === 'gh') { r = envFetch_('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + val, 'User-Agent': 'netax-job' } }); ok = r.code === 200; }
  else if (c.live === 'solapi') { var sb = envSolapiBalance_(props); r = { code: sb.code }; ok = !!sb.ok; if (ok) { var sv = envSmsBalanceView_(props); note = sv.글; envSmsBalanceTell_(props, sv); } }
  if (!ok) return { success: false, error: '시험 호출이 실패했습니다(응답 ' + (r && r.code) + ') — 열쇠를 바꿔 넣어 주세요.' };
  var stamp = new Date().toISOString(), names = c.live === 'solapi' ? ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET'] : [name];
  var last = envKeyLastOk_(props), re = {}; try { re = JSON.parse(props.getProperty('KEY_RECHECK_OK') || '{}') || {}; } catch (e) { re = {}; }
  names.forEach(function (n) { last[n] = stamp; re[n] = stamp; envKeyForget_(props, n); try { var q = typeof awNoticeList_ === 'function' ? awNoticeList_() : []; q.forEach(function (x) { if (x && String(x.key || '').indexOf('열쇠:' + n + ':끊김') === 0 && typeof awNoticeSeen_ === 'function') awNoticeSeen_({ id: x.id }); }); } catch (e) {} });
  props.setProperty('KEY_LAST_OK', JSON.stringify(last)); props.setProperty('KEY_RECHECK_OK', JSON.stringify(re));
  return { success: true, 시험: '시험 호출 통과' + (note ? ' — ' + note : '') };
}

// Cloudflare 열쇠 확인 — 모델 목록만 본다(뉴런을 쓰지 않음)
function envCfTry_(val, acc) {
  return envFetch_('https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(String(acc || '').trim()) + '/ai/models/search?per_page=1', { headers: { Authorization: 'Bearer ' + val } });
}
// 넣기·바꾸기 — 목록에 있고 바꿀 수 있는 열쇠만. 값은 돌려주지 않는다. 바로 시험할 수 있는 열쇠는 시험하고, 실패하면 옛 값으로 되돌린다.
function envKeySet_(body) {
  var name = String(body && body.name || ''), val = String(body && body.value || '').trim();
  var c = ENV_KEY_CATALOG_.filter(function (x) { return x.k === name; })[0];
  if (!c || c.sys || c.nos) return { success: false, error: '이 열쇠는 화면에서 넣을 수 없습니다.' };
  if (!val) return { success: false, error: '빈 값은 넣지 않습니다.' };
  if (/\s/.test(val) || val.length > 500) return { success: false, error: '열쇠 모양이 아닙니다(빈칸·너무 긺).' };
  if (name === 'CF_ACCOUNT_ID' && !/^[0-9a-f]{32}$/i.test(val)) return { success: false, error: '계정 번호 모양이 아닙니다(숫자와 a~f 32자).' };
  if (c.live === 'gh') { var g = gh_setToken_({ token: val }); return g && g.success ? { success: true, 시험: '깃허브 확인됨' } : { success: false, error: (g && g.error) || '깃허브 확인 실패' }; }
  var props = PropertiesService.getScriptProperties(), old = props.getProperty(name), r = null, ok = true;
  if (c.live === 'anthropic') { r = envFetch_('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': val, 'anthropic-version': '2023-06-01' } }); ok = r.code === 200; }
  else if (c.live === 'gemini') { r = envFetch_('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': val } }); ok = r.code === 200; }
  else if (c.live === 'telegram') { var tgm = typeof tg_api_ === 'function' ? tg_api_('getMe', {}, val) : { ok: false, code: 0 }; r = { code: tgm.ok ? 200 : (tgm.code || 0) }; ok = !!tgm.ok; } // [2026-11-29] 봇 열쇠 확인(글은 안 보냄)
  else if (c.live === 'law') { r = envFetch_('https://www.law.go.kr/DRF/lawSearch.do?OC=' + encodeURIComponent(val) + '&target=eflaw&type=XML&display=1&query=' + encodeURIComponent('소득세법')); ok = r.code === 200 && /<law/.test(r.text); }
  else if (c.live === 'cf') { var acc = props.getProperty('CF_ACCOUNT_ID'); if (!acc) return { success: false, error: 'Cloudflare 계정 번호(CF_ACCOUNT_ID)를 먼저 넣어 주세요.' }; r = envCfTry_(val, acc); ok = r.code === 200; }
  if (!ok) return { success: false, error: '시험 호출이 실패해 넣지 않았습니다(응답 ' + (r && r.code) + ') — 이전 열쇠 그대로' + (old ? '' : '(없음)') };
  props.setProperty(name, val);
  if (c.live) { var last = envKeyLastOk_(props); last[name] = new Date().toISOString(); props.setProperty('KEY_LAST_OK', JSON.stringify(last)); var re2 = {}; try { re2 = JSON.parse(props.getProperty('KEY_RECHECK_OK') || '{}') || {}; } catch (e) { re2 = {}; } re2[name] = last[name]; props.setProperty('KEY_RECHECK_OK', JSON.stringify(re2)); envKeyForget_(props, name); }
  return { success: true, 시험: c.live ? '시험 호출 통과' : '다음 밤 감시(새벽 4시)에서 확인' };
}

// ---------- 5) 새로 가능해진 기술 수집(능력 정찰, 매주) ----------
// 공개 릴리스 노트·변경 페이지(로그인·유료 불필요)만. 날짜 제목 아래 내용 중 관심 낱말이 든 것만 모은다.
var ENV_CAP_SOURCES_ = [
  { id: 'claude', name: 'Claude(Anthropic) 릴리스 노트', url: 'https://docs.claude.com/en/release-notes/overview', type: 'html' },
  { id: 'gemini', name: 'Gemini API 변경 내역', url: 'https://ai.google.dev/gemini-api/docs/changelog.md.txt', page: 'https://ai.google.dev/gemini-api/docs/changelog', type: 'md' },
  { id: 'gcpgemini', name: 'Google Cloud Gemini 릴리스 노트', url: 'https://cloud.google.com/feeds/gemini-release-notes.xml', type: 'rss' },
  { id: 'vision', name: 'Google Cloud Vision(OCR) 릴리스 노트', url: 'https://cloud.google.com/feeds/vision-release-notes.xml', type: 'rss' },
  { id: 'gas', name: 'Apps Script 릴리스 노트', url: 'https://developers.google.com/apps-script/release-notes', type: 'html' },
  { id: 'chromeai', name: '크롬 내장 AI(Prompt·Summarizer·Translator 등)', url: 'https://developer.chrome.com/docs/ai/built-in-apis', type: 'page' },
  { id: 'chromeext', name: '크롬 확장프로그램 새 기능', url: 'https://developer.chrome.com/docs/extensions/whats-new.md.txt', page: 'https://developer.chrome.com/docs/extensions/whats-new', type: 'md' },
  { id: 'chromeblog', name: '크롬 개발자 블로그', url: 'https://developer.chrome.com/static/blog/feed.xml', type: 'rss' },
  { id: 'datagokr', name: '공공데이터포털 신규·수정 API(국세·부동산·등기·주민등록)', type: 'datagokr', keywords: ['국세', '부동산 거래', '공시가격', '건축물대장', '등기', '토지대장', '주민등록', '가족관계', '상속', '사업자등록'] }
];
var ENV_CAP_INTEREST_RE_ = /(ocr|document ai|vision|pdf|handwrit|korean|한국어|batch|discount|price|pricing|cheaper|free tier|deprecat|retire|shut ?down|new model|model|prompt api|summarizer|translator|writer|rewriter|language detector|on-device|gemini nano|built-in ai|extension|side ?panel|offscreen|scripting|downloads|urlfetch|drive|docs|sheets|quota|limit|apps script|structured output|citation|files api|token|cache|caching)/i;
var ENV_MONTHS_ = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
function envStripHtml_(s) { return String(s || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(x[0-9a-f]+|\d+);/gi, function (m, n) { return String.fromCharCode(n.charAt(0).toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : parseInt(n, 10)); }).replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); }
function envParseDate_(s) {
  var m = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i.exec(s);
  if (m) return m[3] + ('0' + ENV_MONTHS_[m[1].toLowerCase()]).slice(-2) + ('0' + m[2]).slice(-2);
  m = /\b(january|february|march|april|may|june|july|august|september|october|november|december)-(\d{1,2})-(\d{4})\b/i.exec(s);
  if (m) return m[3] + ('0' + ENV_MONTHS_[m[1].toLowerCase()]).slice(-2) + ('0' + m[2]).slice(-2);
  m = /\b(\d{1,2})-(\d{1,2})-(\d{4})\b/.exec(s);
  if (m) return m[3] + ('0' + m[1]).slice(-2) + ('0' + m[2]).slice(-2);
  m = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[1] + m[2] + m[3];
  return '';
}
// 날짜 제목(h2·h3 또는 id="october-9-2026" 꼴) 단위로 나눠 [{date, text}]
function envDatedSections_(html) {
  var marks = [], re = /<h[23][^>]*>([\s\S]*?)<\/h[23]>|id="((?:january|february|march|april|may|june|july|august|september|october|november|december)-\d{1,2}-\d{4})"/gi, m;
  while ((m = re.exec(html))) {
    var d = envParseDate_(m[2] || envStripHtml_(m[1]) || '') || (m[0].match(/id="([^"]+)"/) ? envParseDate_(m[0].match(/id="([^"]+)"/)[1]) : '');
    if (d) marks.push({ at: m.index, end: re.lastIndex, d: d });
  }
  var out = [];
  marks.forEach(function (k, i) {
    if (i && marks[i - 1].d === k.d && k.at - marks[i - 1].at < 400) return; // 같은 날짜가 바로 겹쳐 잡힌 것
    var next = i + 1 < marks.length ? marks[i + 1].at : Math.min(html.length, k.end + 20000);
    out.push({ date: k.d, text: envStripHtml_(html.slice(k.end, next)).slice(0, 700) });
  });
  return out;
}
// [2026-12-30] 글(마크다운)로 주는 페이지 — 날짜가 제목에 있거나(제미나이 「## December 22, 2026」) 제목 바로 아래 「Posted on …」에 있다(크롬 확장프로그램).
//  HTML 화면은 모양이 바뀌면 날짜가 하나도 안 잡혔다(제미나이는 10-30부터, 크롬 확장프로그램은 2021년 글 하나만).
function envDatedMd_(md) {
  var s = String(md || '').replace(/\r\n?/g, '\n'), marks = [], re = /^#{2,3} +(.+)$/gm, m;
  while ((m = re.exec(s))) {
    var title = m[1].replace(/\s*\{#[^}]*\}\s*$/, ''), after = /^\s*(?:Posted|Published|Updated) on ([^\n]+)/i.exec(s.slice(re.lastIndex, re.lastIndex + 200));
    var inTitle = /^[A-Za-z]+ \d{1,2},? \d{4}$/.test(title.trim()) ? envParseDate_(title) : '', d = inTitle || (after ? envParseDate_(after[1]) : '');
    if (d) marks.push({ at: m.index, end: re.lastIndex + (inTitle ? 0 : after[0].length), d: d, title: inTitle ? '' : title });
  }
  return marks.map(function (k, i) {
    var body = s.slice(k.end, i + 1 < marks.length ? marks[i + 1].at : k.end + 20000);
    var t = ((k.title ? k.title + ' — ' : '') + body).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^#+ +|\*\*|`/gm, '').replace(/^\s*[*-] +/gm, '').replace(/\s+/g, ' ').trim();
    return { date: k.d, text: t.slice(0, 700) };
  });
}
function envWatchCapabilities_(state, deadline) {
  state.cap = state.cap || {};
  var found = [], status = [], broken = [];
  var floor = Utilities.formatDate(new Date(Date.now() - 45 * 86400000), 'Asia/Seoul', 'yyyyMMdd');
  ENV_CAP_SOURCES_.forEach(function (src) {
    if (Date.now() > deadline) { status.push(src.name + ': 시간 부족(다음 주)'); return; }
    var st = state.cap[src.id] || {}, last = st.last || floor, newest = last;
    try {
      if (src.type === 'datagokr') {
        var seen = st.seen || {}, first = !st.seen, cnt = 0;
        src.keywords.forEach(function (kw) {
          var r = envFetch_('https://www.data.go.kr/tcs/dss/selectDataSetList.do?dType=API&sort=updtDt&perPage=20&keyword=' + encodeURIComponent(kw));
          if (r.code !== 200) return;
          var re = /<a href="\/data\/(\d+)\/openapi\.do">([\s\S]*?)<\/a>[\s\S]*?수정일<\/strong>\s*([\d-]{10})/g, m;
          while ((m = re.exec(r.text))) {
            var id = m[1], title = envStripHtml_(m[2]), d = m[3].replace(/-/g, '');
            if (seen[id] === d) continue;
            var isNew = !seen[id];
            seen[id] = d;
            if (!first && d >= last) { found.push({ 출처: src.name, 날짜: d, 제목: title + (isNew ? ' (신규 등록)' : ' (수정)'), 링크: 'https://www.data.go.kr/data/' + id + '/openapi.do', 낱말: kw }); cnt++; }
            if (d > newest) newest = d;
          }
        });
        st.seen = seen; st.last = newest;
        status.push(src.name + ': ' + (first ? '기준 목록 저장(다음 주부터 신규 비교)' : cnt + '건'));
      } else {
        var r2 = envFetch_(src.url);
        if (r2.code !== 200) { status.push(src.name + ': 읽기 실패(' + r2.code + ')'); return; }
        var secs = [];
        if (src.type === 'rss') {
          var ir = /<(item|entry)>([\s\S]*?)<\/\1>/g, it;
          while ((it = ir.exec(r2.text))) {
            var body = it[2];
            var t = envStripHtml_((/<title[^>]*>([\s\S]*?)<\/title>/.exec(body) || [])[1] || '').replace(/^<!\[CDATA\[|\]\]>$/g, '');
            var dRaw = (/<(pubDate|updated|published)>([^<]+)</.exec(body) || [])[2] || '';
            var dd = dRaw ? Utilities.formatDate(new Date(dRaw), 'Asia/Seoul', 'yyyyMMdd') : '';
            var desc = envStripHtml_(((/<(description|content|summary)[^>]*>([\s\S]*?)<\/\1>/.exec(body) || [])[2] || '').replace(/<!\[CDATA\[|\]\]>/g, ''));
            var link = envStripHtml_((/<link>([^<]+)<\/link>/.exec(body) || /<link[^>]*href="([^"]+)"/.exec(body) || [])[1] || '');
            if (dd) secs.push({ date: dd, text: (t + ' — ' + desc).slice(0, 700), link: link });
          }
        } else if (src.type === 'page') {
          // 날짜 제목이 없는 안내 페이지 — 본문 지문이 바뀌면 "바뀜"으로만 알린다
          var txt = envStripHtml_(r2.text), hsh = envHash_(txt.slice(0, 60000));
          if (st.hash && st.hash !== hsh) found.push({ 출처: src.name, 날짜: envToday_(), 제목: '페이지 내용이 바뀜 — 새 API·지원 범위 변화 확인', 링크: src.url });
          st.hash = hsh; state.cap[src.id] = st; status.push(src.name + ': ' + (st.hash ? '지문 비교' : '기준 저장'));
          return;
        } else secs = src.type === 'md' ? envDatedMd_(r2.text) : envDatedSections_(r2.text);
        // [2026-12-30] 날짜를 하나도 못 찾으면 「0건」이 아니라 못 읽은 것 — 두 달 동안 새 소식이 없는 것처럼 보였다
        if (!secs.length) { broken.push(src.name); status.push(src.name + ': 날짜를 못 찾음(페이지 모양이 바뀐 듯)'); return; }
        var cnt2 = 0;
        secs.forEach(function (s) {
          if (s.date <= last) return;
          if (s.date > newest) newest = s.date;
          if (!ENV_CAP_INTEREST_RE_.test(s.text)) return;
          cnt2++;
          found.push({ 출처: src.name, 날짜: s.date, 제목: s.text.slice(0, 300), 링크: s.link || src.page || src.url });
        });
        st.last = newest;
        status.push(src.name + ': ' + cnt2 + '건');
      }
    } catch (e) { status.push(src.name + ': 오류 ' + String(e && e.message || e).slice(0, 60)); }
    state.cap[src.id] = st;
  });
  found.sort(function (a, b) { return b.날짜.localeCompare(a.날짜); });
  return { items: found.slice(0, 40), status: status, broken: broken };
}

// ---------- 묶음 실행 ----------
// 매일 밤: 법령·기술·달력 / 매주(일요일 밤 또는 지난 실행 후 6일 경과): 예규판례·능력정찰
// [2027-01-01] 못 본 법만 이어서 — 결과는 그날 감시 결과의 같은 법 줄에 끼워 넣는다. 하루 12번까지
function envMoreSoon_(state) {
  if (!(state.lawMore || []).length) return;
  var d = envToday_(); if (state.lawMoreDay !== d) { state.lawMoreDay = d; state.lawMoreN = 0; }
  if (state.lawMoreN >= 12) return;
  state.lawMoreN++;
  try { deployJobTrigger_('runEnvWatchMore', 120000); } catch (e) { console.error('감시 이어보기 예약 실패: ' + (e && e.message)); }
}
function runEnvWatchMoreBody_() {
  try { deployJobClearTrigger_('runEnvWatchMore'); } catch (e) {}
  var state = envReadJson_(ENV_WATCH_STATE_NAME_, {}), res = envReadJson_(ENV_WATCH_RESULT_NAME_, {}), only = state.lawMore || [];
  if (!only.length || !res.laws || !res.laws.items) return { ok: true, 남음: 0 };
  var r = envWatchLaws_(state, Date.now() + 200000, only);
  if (r.error) return { ok: false, error: r.error };
  res.laws.items = res.laws.items.map(function (x) { return r.items.filter(function (y) { return y.법령 === x.법령; })[0] || x; });
  envMoreSoon_(state);
  envWriteJson_(ENV_WATCH_STATE_NAME_, state); envWriteJson_(ENV_WATCH_RESULT_NAME_, res);
  if (!state.lawMore.length) { try { buildImprovementReport_(); } catch (e) { console.error('개선 후보 보고서 실패: ' + (e && e.message)); } }
  return { ok: true, 남음: state.lawMore.length };
}
function runEnvWatch_(opts) {
  opts = opts || {};
  var started = Date.now(), deadline = started + (opts.budgetMs || 150000);
  var state = envReadJson_(ENV_WATCH_STATE_NAME_, {});
  var prev = envReadJson_(ENV_WATCH_RESULT_NAME_, {});
  var res = { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') };
  try { res.laws = envWatchLaws_(state, deadline); } catch (e) { res.laws = { error: String(e && e.message || e) }; }
  var lawItems = res.laws && res.laws.items, weeklyF = opts.weekly || !state.formsAt || (Date.now() - new Date(state.formsAt).getTime()) > 6 * 86400000;
  try { res.forms = envWatchForms_(state, deadline + 60000, lawItems, weeklyF); if (weeklyF) state.formsAt = new Date().toISOString(); } catch (e) { res.forms = { error: String(e && e.message || e) }; }
  try { res.refs = envWatchRefs_(state, deadline + 60000, lawItems); } catch (e) { res.refs = { error: String(e && e.message || e) }; }
  try { res.tech = envTechCheck_(); } catch (e) { res.tech = { error: String(e && e.message || e) }; }
  try { res.calendar = envCalendar_(); } catch (e) { res.calendar = []; }
  // [2027-01-02] 개정 예고·보도자료, 바깥 글감(TopicBox.js) — 둘 다 AI 0원
  try { res.news = envWatchNews_(state, started + 230000); } catch (e) { res.news = { error: String(e && e.message || e).slice(0, 200) }; }
  try { res.topics = Date.now() < started + 240000 ? topic_collect_() : { 상태: '시간 부족 — 다음 밤' }; } catch (e) { res.topics = { error: String(e && e.message || e).slice(0, 200) }; }
  try { res.wehago = typeof envWatchWehago_ === 'function' ? envWatchWehago_(state) : null; } catch (e) { res.wehago = { error: String(e && e.message || e) }; } // [2026-12-05] 위하고 새 공지·업데이트(WehagoKb.js)
  var weeklyDue = opts.weekly || !state.weeklyAt || (Date.now() - new Date(state.weeklyAt).getTime()) > 6 * 86400000 ||
    Utilities.formatDate(new Date(), 'Asia/Seoul', 'u') === '7';
  if (weeklyDue && Date.now() < deadline + 120000) {
    var wDeadline = Date.now() + 120000;
    try { res.precedents = envWatchPrecedents_(state, wDeadline); } catch (e) { res.precedents = { error: String(e && e.message || e) }; }
    try { res.capabilities = envWatchCapabilities_(state, wDeadline + 60000); } catch (e) { res.capabilities = { error: String(e && e.message || e) }; }
    state.weeklyAt = new Date().toISOString();
    res.weeklyAt = res.at;
  } else {
    // 주간 결과는 다음 주간 실행 때까지 그대로 보여 준다
    res.precedents = prev.precedents || null;
    try { if (Date.now() < deadline + 60000) res.precedents = envPrecRetry_(state, res.precedents, Date.now() + 60000); } catch (e) { console.error('예규·판례 이어 받기 실패: ' + (e && e.message)); }
    res.capabilities = prev.capabilities || null; res.weeklyAt = prev.weeklyAt || null;
  }
  try { res.lawVision = lawVisionRun_(Math.min(Date.now() + 60000, started + 310000)); } catch (e) { res.lawVision = { error: String(e && e.message || e) }; }
  res.secs = Math.round((Date.now() - started) / 1000);
  envMoreSoon_(state);
  try { envWriteJson_(ENV_WATCH_STATE_NAME_, state); } catch (e) {}
  try { envWriteJson_(ENV_WATCH_RESULT_NAME_, res); } catch (e) {}
  return res;
}
function envWatchLast_() { return envReadJson_(ENV_WATCH_RESULT_NAME_, null); }
// 개선 후보 보고서에 넣을 요약 + 머리줄
function envWatchForReport_() {
  var r = envWatchLast_();
  if (!r) return null;
  var head = [], laws = r.laws && r.laws.items || [];
  laws.forEach(function (l) {
    if (l.새로시행) head.push('⚖️ ' + l.법령 + ' 새 개정 시행(' + l.현행.시행일 + ')' + (l.바뀐조문 ? ' — 바뀐 조문 ' + l.바뀐조문.length + '개' + (l.영향함수 && l.영향함수.length ? ', 영향 계산함수 ' + l.영향함수.length + '개' : '') : ''));
    if (l.새로시행) head.push('⚖️ ' + l.법령 + ' — 법령 정비본 갱신 대상' + (l.보정재확인 && l.보정재확인.length ? ', 산식 보정 다시 확인 ' + l.보정재확인.map(function (j) { return '제' + j + '조'; }).join('·') : ''));
    if (l.보관함없음 && l.보관함없음.length) head.push('📥 ' + l.법령 + ' — 법령 보관함에 없는 판 ' + l.보관함없음.join(', '));
    (l.대조남음 || []).forEach(function (g) { head.push('⏰ ' + l.법령 + ' ' + g.판 + (g.남은날 > 0 ? ' 시행 ' + g.남은날 + '일 전' : g.남은날 === 0 ? ' 오늘 시행' : ' 시행 ' + (-g.남은날) + '일 지남') + ' — 개정 대조 안 닫힘(' + g.상태 + ')' + (g.남은것 ? ' · ' + String(g.남은것).slice(0, 80) : '')); });
    (l.시행예정 || []).forEach(function (f) { if (f.신규) head.push('⏳ ' + l.법령 + ' 공포됨·시행 예정 ' + f.시행일 + (f.바뀔조문 ? ' — 바뀔 조문 ' + (f.바뀔조문수 || f.바뀔조문.length) + '개' + (f.영향함수 && f.영향함수.length ? ', 영향 계산함수 ' + f.영향함수.length + '개' : '') : '')); });
  });
  ((r.forms && r.forms.items) || []).forEach(function (f) { head.push('📄 서식 ' + (f.이름 || f.법령 || '') + ' — ' + (f.구분 || f.오류)); });
  ((r.refs && r.refs.items) || []).forEach(function (f) { head.push('📋 조견표 ' + f.이름 + ' — ' + f.구분); });
  if (r.lawVision && r.lawVision.전체) head.push('👁 법령 그림 산식 Vision 판독 ' + r.lawVision.누계 + '/' + r.lawVision.전체 + (r.lawVision.오늘 ? '(오늘 ' + r.lawVision.오늘 + ')' : ''));
  var techItems = r.tech && r.tech.items || [];
  techItems.filter(function (t) { return t.수준 === '경고'; }).forEach(function (t) { head.push('🔧 ' + t.항목); });
  (r.calendar || []).forEach(function (c) { if (c.코드확인) head.push('📅 ' + c.항목.split(' — ')[0] + ' — ' + c.코드확인); });
  var pc = r.precedents && r.precedents.items ? r.precedents.items.length + (r.precedents.admrul || []).length : 0, ru = (r.precedents && r.precedents.rulings) || [];
  if (ru.length) head.push('📜 새 예규 ' + ru.length + '건(주간) — ' + ru.slice(0, 6).map(function (x) { return x.번호 + ' ' + String(x.제목).slice(0, 30); }).join(' / ') + (ru.length > 6 ? ' …' : ''));
  if (r.precedents && (r.precedents.못본말 || []).length) head.push('🔧 예규·판례 못 본 낱말 ' + r.precedents.못본말.length + '개 — 다음 밤에 이어 봄' + ((r.precedents.오류 || []).length ? '(' + r.precedents.오류[0] + ')' : ''));
  var nw = (r.news && r.news.items) || [];
  ['예고', '고시', '발표'].forEach(function (g) { var L = nw.filter(function (x) { return x.단계 === g; }); if (L.length) head.push('📰 ' + (g === '예고' ? '개정 예고(아직 법 아님) ' : g === '고시' ? '새 고시·공고 ' : '보도자료 ') + L.length + '건 — ' + L.slice(0, 5).map(function (x) { return x.제목.slice(0, 40) + (x.의견마감 ? '(의견 ' + x.의견마감.slice(5) + '까지)' : ''); }).join(' / ') + (L.length > 5 ? ' …' : '')); });
  if (r.news && r.news.error) head.push('🔧 개정 예고·보도자료 못 모음 — ' + r.news.error);
  ((r.news && r.news.broken) || []).forEach(function (b) { head.push('🔧 「' + b.곳 + '」 못 읽음 — ' + b.까닭); });
  if (r.topics && r.topics.새것) head.push('✍️ 바깥 글감 새것 ' + r.topics.새것 + '건(좋은 후보 ' + (r.topics.좋은후보 || 0) + ') — 「홈페이지 글」의 「글감 창고」');
  if (r.topics && r.topics.error) head.push('🔧 바깥 글감 못 모음 — ' + r.topics.error);
  ((r.topics && r.topics.못읽음) || []).forEach(function (n) { head.push('🔧 글감 출처 「' + n + '」 못 읽음'); });
  ((r.precedents && r.precedents.mntc && r.precedents.mntc.쓰인곳) || []).forEach(function (u) { head.push('⛔ 지워진 예규 ' + (u.번호 || '') + ' — ' + (u.파일 || '') + '에 인용됨' + (u.대신 && u.대신.length ? ', 대신 ' + [].concat(u.대신).slice(0, 2).join(', ') : '')); });
  // [2026-12-29 S-0080] 건수만 적으면 한 주 뒤 무엇이었는지 알 수 없었다 — 번호와 제목을 함께 남긴다(공개된 재결·판례 이름)
  if (pc) head.push('📜 예규·판례·고시 신착 ' + pc + '건(주간) — ' + (r.precedents.items || []).concat(r.precedents.admrul || []).slice(0, 6).map(function (x) { return (x.번호 || x.id || '') + ' ' + String(x.제목 || '').slice(0, 24); }).join(' / ') + (pc > 6 ? ' …' : ''));
  // [2026-12-04 ㉪] 새 경비율 고시 → 종소 추계 표(gs-fin/BizRate.js)에 그해 표를 더할 일(고시 첨부 한글을 node tools/build-bizrate.js로)
  ((r.precedents && r.precedents.admrul) || []).forEach(function (a) { var t = String(a.제목 || ''); if (a.쟁점 === '경비율' && t.indexOf('경비율') !== -1 && t.indexOf('고시') !== -1) head.push('📊 새 경비율 고시 「' + t + '」(국세청고시 ' + (a.번호 || '') + ', ' + a.날짜 + ') — 종소 추계 표에 더할 일: 고시 첨부 한글을 tools/build-bizrate.js로'); });
  // [2026-12-05] 위하고 새 공지(서식 개정·신고 기한 연장·점검 등) · 새 FAQ가 쌓이면 도우미 자료(app/wehago-kb.json)를 다시 만들 때
  ((r.wehago && r.wehago.items) || []).forEach(function (w) { head.push('📒 위하고 새 공지 「' + w.제목 + '」(' + w.날짜 + ')'); });
  if (r.wehago && r.wehago.faqNew >= 10) head.push('📒 위하고 고객센터 새 FAQ ' + r.wehago.faqNew + '개 — 도우미 자료 다시 만들기(node tools/build-wehago-kb.js → app 올리기)');
  var cc = r.capabilities && r.capabilities.items ? r.capabilities.items.length : 0;
  if (cc) head.push('🛰️ 새로 가능해진 기술 후보 ' + cc + '건(주간)');
  ((r.capabilities && r.capabilities.broken) || []).forEach(function (n) { head.push('🔧 새 기술 감시 「' + n + '」 못 읽음 — 페이지 모양이 바뀐 듯(EnvWatch.js 읽는 자리 확인)'); });
  // [2026.10.31] 세무사님 "개선후보가 245건이라니 맞는 것인가?" → "권장안대로": 셈에는 고칠 거리만 — 그림 판독 진행 줄(진척 숫자)과
  //  바깥 서버 일시 장애(5xx 응답·연결 끊김, 다음 밤에 저절로 풀림)는 보여 주기만 하고 세지 않는다
  var notWork = head.filter(function (h) { return /^(👁|📰|✍️) /.test(h) || (/^🔧 /.test(h) && /응답 (5\d\d|없음)|Bad Gateway|Service Unavailable|timed? ?out|시간 초과/i.test(h) && !/고장\(\d+일째\)/.test(h)); }).length; // [2026.12.23] 사흘 넘은 고장은 셈
  return { at: r.at, head: head, laws: r.laws, forms: r.forms, refs: r.refs, lawVision: r.lawVision, precedents: r.precedents, news: r.news, topics: r.topics, calendar: r.calendar, tech: r.tech, capabilities: r.capabilities,
    count: head.length - notWork };
}
// 새벽 4시 전용 실행(시간 트리거) — 감시 후 개선 후보 보고서를 다시 만든다(2시 묶음이 만든 보고서에 이 결과를 덧붙이려고)
function runEnvWatchNightlyBody_() {
  try { runEnvWatch_({ budgetMs: 200000 }); } catch (e) { console.error('환경 감시 실패: ' + (e && e.message)); }
  // [2026-11-29 텔레그램 4단계] 밤 감시 경고를 시스템 주제로 소리 없이(경고가 있을 때만, 다섯 줄까지)
  try {
    var w = typeof envWatchLast_ === 'function' ? envWatchLast_() : null, its = (w && w.tech && w.tech.items) || [];
    var bad = its.filter(function (x) { return x.수준 === '경고'; });
    // [2026-12-17 봇 글 줄이기 ⑧] 봇으로는 보내지 않는다 — 17일 16통 모두 새벽, 거의 같은 경고(브이월드 502)가 날마다 되풀이됐고
    //  아침 6시 브리핑 「밤 점검」 줄(환경 감시 확인·기술 경고)에 같은 내용이 나온다(텔레그램_봇글_전수검토_20261217.html).
    void bad;
  } catch (e) {}
  try { buildImprovementReport_(); } catch (e) { console.error('개선 후보 보고서 실패: ' + (e && e.message)); }
  try { CacheService.getScriptCache().remove('dsc_ver_getNightlyStatus'); } catch (e) {}
}
function envEnsureTrigger_() {
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'runEnvWatchNightly'; });
  if (!has) ScriptApp.newTrigger('runEnvWatchNightly').timeBased().everyDays(1).atHour(4).create();
  return { ok: true, existed: has };
}

// ---------- [2026.10.19] 통합 개정 감시 — 법령·서식·조견표 (세무사님 "개정감시 기능은 법령,서식,조견표를 모두 관리해야 한다") ----------
// 감시 목록은 드라이브 0 NETAX/업무관리자/법령/_감시/감시목록_{법령,서식,조견표}.json(주인: 법령·서식·조견표 세션, 서버 용량 때문에 코드 밖).
// 항목 {id, 종류, 이름, 확인:{방법, 주소, 관련법령, 별표번호, 찾을것}, 주기, 기준값, 기준일, 영향[], 담당}. 감시가 본 값은 _환경감시상태.json에.
// 자동으로 고치지 않고 갱신할 것 목록과 차이만 알린다(세무사님 확인 뒤 갱신). 설계: netax-inventory/maps/설계_법령원본.md 4절
function envLawDbDir_(n) {
  var f = getNetaxRootFolder_();
  var g = function (p, x) { var it = p && p.getFoldersByName(x); return it && it.hasNext() ? it.next() : null; }, m = g(f, '업무관리자');
  // [2026.10.19] 폴더 정리 — 업무관리자\법령정비본 → 업무관리자\법령(옛 이름도 찾음)
  // 시스템 전용 폴더는 이름 앞에 _(세무사님 지시 — 사람이 열어 볼 폴더와 구분), 옛 이름도 찾음
  var lw = g(m, '법령');
  return g(lw, '_' + n) || g(lw, n) || g(g(m, '법령정비본'), n);
}
function envDbJson_(dir, name, dflt) {
  try { var d = envLawDbDir_(dir), it = d && d.getFilesByName(name); if (it && it.hasNext()) return JSON.parse(it.next().getBlob().getDataAsString('UTF-8')); } catch (e) { }
  return dflt;
}
function envWatchList_(kind) { var j = envDbJson_('감시', '감시목록_' + kind + '.json', null); return Array.isArray(j) ? j : (j && j.항목) || null; }
var ENV_RECENT_DAYS_ = 30; // 바뀐 것은 30일 동안 계속 보여 준다
function envRecent_(d) { return d && (new Date() - new Date(d.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'))) < ENV_RECENT_DAYS_ * 86400000; }
// 서식: 감시목록_서식 항목을 그 시행규칙 현행판 XML의 별표단위(서식 PDF 파일번호)와 맞댄다. 시행규칙 새 판이 시행된 날 + 주 1회.
function envWatchForms_(state, deadline, lawItems, weekly) {
  var list = envWatchList_('서식'); if (!list) return { 상태: '감시목록_서식.json 없음(서식 세션 준비 중)' };
  var oc = PropertiesService.getScriptProperties().getProperty('LAW_OC'), st = state.forms = state.forms || {}, out = [], byLaw = {};
  list.forEach(function (x) { var l = x.확인 && x.확인.관련법령; if (l) (byLaw[l] = byLaw[l] || []).push(x); });
  Object.keys(byLaw).forEach(function (law) {
    var ls = state.laws && state.laws[law], li = (lawItems || []).filter(function (i) { return i.법령 === law; })[0];
    if (ls && ls.mst && (weekly || (li && li.새로시행)) && Date.now() < deadline) {
      var r = envFetch_('https://www.law.go.kr/DRF/lawService.do?OC=' + encodeURIComponent(oc) + '&target=eflaw&type=XML&MST=' + ls.mst + '&efYd=' + ls.ef), cur = {};
      if (r.code !== 200) { out.push({ 법령: law, 오류: '법령 받기 실패(' + r.code + ')' }); return; }
      r.text.replace(/<별표단위[^>]*>([\s\S]*?)<\/별표단위>/g, function (m, u) {
        var g = function (t) { var mm = u.match(new RegExp('<' + t + '>(?:<!\\[CDATA\\[)?([^<\\]]*)')); return mm ? mm[1] : ''; };
        // [2027-01-02] 파일 번호(flSeq)는 시행규칙 판이 새로 나오면 안 바뀐 서식까지 모두 달라져(상증칙 64개 가운데 63개) 글 지문으로 본다. 별표 1과 별지 1호가 섞이지 않게 구분도 붙인다
        var tx = (u.match(/<별표내용>([\s\S]*?)<\/별표내용>/) || [])[1] || '';
        cur[g('별표구분') + g('별표번호') + g('별표가지번호')] = { 지문: tx ? envHash_(tx.replace(/<!\[CDATA\[|\]\]>|\s/g, '')) : '', 시행: g('별표시행일자') }; return '';
      });
      if (!Object.keys(cur).length) { out.push({ 법령: law, 오류: '별지 서식을 하나도 못 읽음' }); return; }
      byLaw[law].forEach(function (x) {
        var c = cur[String(x.확인.별표번호 || '')], s = st[x.id] || {}, prev = s.값 || String(x.기준값 || '');
        if (!c) { s.없음 = envToday_(); }
        else if (c.지문) { if (prev && c.지문 !== prev) { s.전 = prev; s.바뀐날 = envToday_(); s.서식시행 = c.시행; } s.값 = c.지문; delete s.없음; }
        s.확인일 = envToday_(); st[x.id] = s;
      });
    }
    byLaw[law].forEach(function (x) {
      var s = st[x.id] || {};
      if (envRecent_(s.바뀐날)) out.push({ id: x.id, 이름: x.이름, 구분: '서식 바뀜(' + s.바뀐날 + ')', 전: s.전, 새: s.값, 서식시행: s.서식시행, 영향: x.영향 });
      else if (s.없음) out.push({ id: x.id, 이름: x.이름, 구분: '법령에서 그 서식번호를 못 찾음(삭제·번호 변경?)' });
    });
  });
  return { items: out, 대상: list.length };
}
// 조견표: 표마다 주기가 되면 공고·고시 쪽을 열어 "찾을것"(정규식) 값이 바뀌었나 본다. 사람확인은 주기마다 알림, 법제처법령은 그 법령 새 판 때.
function envDue_(p, last, today) {
  if (!last) return true;
  var d = (new Date(today.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3')) - new Date(last.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'))) / 86400000, m = String(p || '').match(/매년:(\d+)/);
  return p === '매일' ? d >= 1 : p === '매주' ? d >= 7 : p === '매월' ? d >= 28 : m ? (+today.slice(4, 6) === +m[1] && d >= 300) : false;
}
function envWatchRefs_(state, deadline, lawItems) {
  var list = envWatchList_('조견표'); if (!list) return { 상태: '감시목록_조견표.json 없음(조견표 세션 준비 중)' };
  var st = state.refs = state.refs || {}, out = [], today = envToday_();
  list.forEach(function (x) {
    var c = x.확인 || {}, s = st[x.id] || {}, last = s.확인일 || String(x.기준일 || '').replace(/-/g, '');
    if (c.방법 === '법제처법령') {
      // [2027-01-02] 표 하나가 법 여럿을 근거로 쓴다 — 관련법령: { 법: [조…] }. 그 조문이 바뀌었을 때만 알린다(조를 모르면 그 법이 바뀔 때마다)
      var want = typeof c.관련법령 === 'string' ? {} : (c.관련법령 || {}), why = [];
      if (typeof c.관련법령 === 'string') want[c.관련법령] = [];
      (lawItems || []).forEach(function (i) {
        if (!i.새로시행 || !want[i.법령]) return;
        var js = (i.바뀐조문 || []).map(function (a) { return String(a.조 || a); }), hit = want[i.법령].length ? want[i.법령].filter(function (n) { return js.indexOf(String(n)) !== -1; }) : js.slice(0, 5);
        if (hit.length || (!js.length && !want[i.법령].length)) why.push(i.법령 + ' ' + hit.map(function (n) { return '§' + n; }).join('·'));
      });
      if (why.length) { s.바뀐날 = today; s.값 = why.join(' / ').slice(0, 300); delete s.전; }
    } else if (c.방법 === '행정규칙') {
      if (envDue_(x.주기, last, today) && Date.now() < deadline) {
        var ar = envAdmrulList_(c.찾을말), nm = new RegExp(c.이름꼴 || '.'), top = ar && ar.filter(function (a) { return nm.test(a.제목); })[0];
        if (!ar) s.오류 = '고시 찾기 실패'; // 확인일을 적지 않아 다음 밤에 다시 본다
        else {
          s.확인일 = today; delete s.오류;
          var nv = top ? top.번호 + '(' + top.날짜 + ') ' + top.제목 : '', pv = s.값 || String(x.기준값 || '');
          if (!top) s.오류 = '고시가 찾아지지 않음(이름이 바뀌었나)';
          else { if (pv && nv !== pv) { s.전 = pv; s.바뀐날 = today; } s.값 = nv; }
        }
      }
    } else if (envDue_(x.주기, last, today) && Date.now() < deadline) {
      s.확인일 = today;
      if (c.방법 === '사람확인' || !c.주소) s.알림 = today;
      else {
        var r = envFetch_(c.주소), t = envStripHtml_(r.text), mm = r.code === 200 && c.찾을것 ? t.match(new RegExp(c.찾을것)) : null;
        var v = mm ? (mm[1] || mm[0]).slice(0, 200) : '', prev = s.값 || String(x.기준값 || '');
        if (!mm) s.오류 = r.code !== 200 ? '열기 실패(' + r.code + ')' : '찾을것이 페이지에 없음(모양 바뀜?)';
        else { delete s.오류; if (prev && v !== prev) { s.전 = prev; s.바뀐날 = today; } s.값 = v; }
      }
    }
    st[x.id] = s;
    if (envRecent_(s.바뀐날)) out.push({ id: x.id, 이름: x.이름, 구분: (c.방법 === '법제처법령' ? '관련 법령 새 개정 — 표 확인' : '새 공고·고시') + '(' + s.바뀐날 + ')', 전: s.전, 새: s.값, 영향: x.영향 });
    else if (s.알림 === today) out.push({ id: x.id, 이름: x.이름, 구분: '확인할 때 됨(사람 확인)', 주소: c.주소 || '' });
    else if (s.오류) out.push({ id: x.id, 이름: x.이름, 구분: '자동 확인 안 됨 — ' + s.오류, 주소: c.주소 });
  });
  return { items: out, 대상: list.length };
}
// 법령 그림 산식 Vision 판독(세무사님 "법령의 이미지 부분은 시간나는 대로 꾸준이 텍스트화해야 한다 … 구글비젼으로") — 밤마다 하루 LAWVIS_DAY(기본 20)개,
// 월 쪽수는 일괄 글자인식과 같은 OCRB_VIS_<월>·상한을 함께 쓴다. 여기서는 판독 글·단어 위치만 쌓고(토큰 0), 산식 표기로 다듬기·검산(세무사님 타이핑·
// 법제처 글자상자·서식 칸·엔진과 맞대기)은 PC 도구와 Claude가 한다. 대상: 법령/_산식보정/그림목록.json(tools/law-build.js), 결과: Vision판독.json
function lawVisionRun_(deadline) {
  if (!ocrbVisOn_()) return { 상태: 'Vision 꺼짐(VISION_API_KEY 없음 또는 OCRB_VIS_OFF)' };
  var list = envDbJson_('산식보정', '그림목록.json', null), items = list && (list.항목 || list);
  if (!items) return { 상태: '그림목록.json 없음' };
  var done = envDbJson_('산식보정', 'Vision판독.json', {}), cap = Number(ocrbVisProp_('LAWVIS_DAY', 20)) || 20, n = 0, err = '';
  items.some(function (g) {
    if (n >= cap || Date.now() > deadline || ocrbVisUsed_() >= ocrbVisCaps_().month) return true;
    if (done[g.id]) return false;
    try {
      var p = (tcVisionOcr_(UrlFetchApp.fetch(g.url).getBlob()) || [])[0];
      done[g.id] = { 법령: g.법령, 판: g.판, 조: g.조, 판독일: envToday_(), 글: p ? p.text : '', 크기: p ? [p.w, p.h] : null, 단어: p ? p.words.map(function (w) { return [w.t, Math.round(w.x), Math.round(w.y), Math.round(w.w), Math.round(w.h)]; }) : [] };
      n++; PropertiesService.getScriptProperties().setProperty(ocrbVisMonthKey_(), String(ocrbVisUsed_() + 1));
    } catch (e) { err = String(e && e.message || e); return true; }
  });
  if (n) { var d = envLawDbDir_('산식보정'), it = d.getFilesByName('Vision판독.json'), s = JSON.stringify(done); if (it.hasNext()) it.next().setContent(s); else d.createFile('Vision판독.json', s, 'application/json'); }
  return { 오늘: n, 누계: Object.keys(done).length, 전체: items.length, 오류: err || undefined };
}
