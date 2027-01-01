// ============================================================
// [2027-01-02] 글감 창고 — 바깥의 세법 책·기고문·블로그에서 좋은 글감을 모아 쌓고, 조견표·절세 아이템을 보완하는 데 쓴다(콘텐츠팀)
//  세무사님 원문: 「블로그작성담당팀의 업무에 외부의 세법관련 서적, 기고문, 블로그 등을 수집하여 우수한 글감을 누적관리하며 조견표나 절세아이템을 보완하는 등 활용하도록 하라」
//  · 모으기: 밤 감시(EnvWatch.js)가 날마다 구독 주소(신문 기고·칼럼, 블로그)를 읽어 세금 글만 담는다 — AI 0원. 책과 구독 주소가 없는 글은 콘텐츠팀이 찾아 topic_add로 담는다.
//  · 담는 것: 제목·글쓴이·날짜·주소와 우리 말로 쓴 요지만. 남의 글 본문은 옮겨 담지 않는다(저작권).
//  · 고르기: 제목으로 점수를 매겨 「좋은 후보」를 앞에 두고, 콘텐츠팀이 읽고 우수·보통·버림을 적는다.
//  · 보완: 글에서 우리 조견표·절세 아이템·지침에 없는 것을 찾으면 topic_fix로 올린다. 바깥 글은 근거가 아니다 — 법령지침팀이 법령·예규 원문을 확인해야 「근거 확인됨」이 된다.
//  창고 = 드라이브 0 NETAX/콘텐츠/글감 창고/_글감.json 한 장, 묵은 것은 _글감_지난것_<해>.json으로 옮긴다(지우지 않음).
// ============================================================
var TOPIC_FILE_ = '_글감.json';
var TOPIC_KINDS_ = ['기고·칼럼', '상담·문답', '블로그', '책', '기사', '그 밖'];
var TOPIC_FIELDS_ = [['상속', /상속|유류분|유언|사망보험금/], ['증여', /증여|차용증|자금출처|명의신탁/], ['양도', /양도|1세대|다주택|장특공제|장기보유|비과세|재개발|재건축|입주권|분양권|자경|농지/], ['세무조사', /세무조사|탈세|소명|추징/], ['불복·경정', /경정청구|환급|심판|불복|조세소송|판결|대법원/], ['가족법인', /가족법인|가업승계|가업상속|법인 ?전환|자기주식|가지급금|법인/]];
var TOPIC_STATES_ = ['새것', '우수', '보통', '버림', '썼음'];
var TOPIC_FIX_STATES_ = ['근거 확인 전', '근거 확인됨', '반영됨', '안 맞음'];
var TOPIC_GOOD_ = 6;         // 이 점수부터 「좋은 후보」
var TOPIC_KEEP_DAYS_ = 180;  // 고르지 않은 것은 이만큼 지나면 지난것으로 옮김
var TOPIC_SOURCES_ = [
  { 이름: '국세신문', 주소: 'https://www.intn.co.kr/rss/allArticle.xml', 종류: '기사' },
  { 이름: '세정일보', 주소: 'https://www.sejungilbo.com/rss/allArticle.xml', 종류: '기사' },
  { 이름: '국세청 블로그', 주소: 'https://rss.blog.naver.com/ntscafe.xml', 종류: '블로그' }
];
// 세금 글인가 / 동정·행사 글은 뺀다 / 글감이 되는 모양
var TOPIC_TAX_RE_ = /상속|증여|양도|세금|절세|세율|공제|감면|비과세|과세|종부세|종합부동산세|취득세|부가세|부가가치세|법인세|소득세|연말정산|세무조사|경정청구|가업승계|가족법인|차용증|자금출처|기준시가|공시가격/;
var TOPIC_NOISE_RE_ = /부고|부음|동정|인사\]|\[인사|취임|수상|시상|간담회|업무협약|MOU|시무식|종무식|신년사|송년|봉사|기탁|체육대회|골프|개최|세무사회|회계사회|시위|국세청장|세무서장|관세청|승진|전보/;
var TOPIC_FORM_RE_ = /칼럼|기고|상담|Q&A|문답|노하우|사례|알아보기|방법|주의|할까|될까|나요|까요|있을까|면\?|이유|요건|총정리|체크|꿀팁|절세|판결|대법원|심판/;

function topic_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function topic_folder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('TOPIC_FOLDER_ID'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    var chief = getChiefManagerFolder_(), ps = chief && chief.getParents();
    if (!ps || !ps.hasNext()) throw new Error('0 NETAX 폴더를 찾지 못했습니다.');
    f = getOrCreateSubfolder_(getOrCreateSubfolder_(ps.next(), '콘텐츠'), '글감 창고');
    props.setProperty('TOPIC_FOLDER_ID', f.getId());
  }
  return f;
}
// 읽지 못한 파일을 빈 창고로 보면 덮어써 잃는다 — 파일이 없을 때만 빈 창고, 깨졌으면 멈춘다
function topic_read_(name) {
  var it = topic_folder_().getFilesByName(name || TOPIC_FILE_);
  if (!it.hasNext()) return { 글감: [], 보완: [], 출처: [] };
  var o = JSON.parse(it.next().getBlob().getDataAsString('UTF-8'));
  if (!o || !Array.isArray(o.글감)) throw new Error('글감 창고 파일을 읽지 못했습니다.');
  o.보완 = o.보완 || []; o.출처 = o.출처 || []; return o;
}
function topic_write_(o, name) { writeFileOverwrite_(topic_folder_(), name || TOPIC_FILE_, JSON.stringify(o), 'application/json'); }
function topic_edit_(fn) { return withLockStrict_(20000, function () { var o = topic_read_(), r = fn(o); topic_write_(o); return r; }); }

function topic_field_(t) { for (var i = 0; i < TOPIC_FIELDS_.length; i++) if (TOPIC_FIELDS_[i][1].test(t)) return TOPIC_FIELDS_[i][0]; return ''; }
function topic_kind_(t, dflt) { return /칼럼|기고|논단|시론/.test(t) ? '기고·칼럼' : /상담|Q&A|문답/.test(t) ? '상담·문답' : dflt || '기사'; }
// 점수 — 우리 갈래(상속·증여·양도…)에 들면 4, 물음·해설 꼴이면 3, 기고·상담이면 2, 블로그면 1
function topic_score_(t, kind) { return (topic_field_(t) ? 4 : 0) + (TOPIC_FORM_RE_.test(t) ? 3 : 0) + (/기고|상담|책/.test(kind) ? 2 : kind === '블로그' ? 1 : 0); }
function topic_key_(u) { return String(u || '').replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/[?&](fromRss|trackingCode|utm_\w+)=[^&]*/g, '').replace(/[?&#/]+$/, ''); }
function topic_id_(o) { var m = 0; o.글감.concat(o.보완).forEach(function (x) { var n = Number(String(x.id).replace(/\D/g, '')) || 0; if (n > m) m = n; }); m = Math.max(m, Number(o.끝번호) || 0) + 1; o.끝번호 = m; return m; }

// 밤마다 — 구독 주소에서 새 글 담기
function topic_collect_() {
  var box = topic_read_(), got = [], bad = [], now = topic_today_(), from = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  TOPIC_SOURCES_.concat(box.출처.filter(function (s) { return !s.끔; })).forEach(function (s) {
    var r = envFetch_(s.주소, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; rss-reader)' } }), rows = r.code === 200 ? envNewsRss_(r.text) : [];
    if (!rows.length) { bad.push(s.이름); return; }
    rows.forEach(function (x) {
      if ((x.날짜 && x.날짜 < from) || !TOPIC_TAX_RE_.test(x.제목) || TOPIC_NOISE_RE_.test(x.제목)) return;
      var kind = topic_kind_(x.제목, s.종류);
      got.push({ 날짜: x.날짜, 제목: x.제목.slice(0, 160), 글쓴이: String(x.글쓴이 || '').slice(0, 40), 출처: s.이름, 종류: kind, 갈래: topic_field_(x.제목), 주소: x.주소.replace(/[?&]fromRss=\w+&trackingCode=\w+/, ''), 점: topic_score_(x.제목, kind) });
    });
  });
  return topic_edit_(function (o) {
    var have = {}, add = []; o.글감.forEach(function (x) { have[topic_key_(x.주소)] = 1; }); (o.지난열쇠 || []).forEach(function (k) { have[k] = 1; });
    got.forEach(function (x) { var k = topic_key_(x.주소); if (have[k]) return; have[k] = 1; x.id = 'T' + topic_id_(o); x.상태 = '새것'; x.담은날 = now; add.push(x); });
    o.글감 = add.concat(o.글감); topic_archive_(o); o.모은날 = now;
    return { 새것: add.length, 좋은후보: add.filter(function (x) { return x.점 >= TOPIC_GOOD_; }).length, 모두: o.글감.length, 못읽음: bad };
  });
}
// 오래 고르지 않은 것·버린 것은 그해 지난것 파일로(주소는 석 달치 기억해 다시 담지 않음)
function topic_archive_(o) {
  var cut = Utilities.formatDate(new Date(Date.now() - TOPIC_KEEP_DAYS_ * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'), out = [], keep = [];
  o.글감.forEach(function (x) { (/^(새것|버림)$/.test(x.상태) && x.담은날 < cut ? out : keep).push(x); });
  if (!out.length) return;
  var name = '_글감_지난것_' + topic_today_().slice(0, 4) + '.json', a = topic_read_(name);
  a.글감 = out.concat(a.글감); topic_write_(a, name); // 옮긴 것을 먼저 적고 난 뒤에 창고에서 뺀다
  o.글감 = keep; o.지난열쇠 = out.map(function (x) { return topic_key_(x.주소); }).concat(o.지난열쇠 || []).slice(0, 1500);
}

function topic_guide_() {
  return '글감 창고 쓰는 법: ① topic_list(좋은 후보부터)에서 고르고 주소를 열어 읽는다 ② 책·구독이 없는 글은 web_search로 찾아 topic_add(제목·주소·글쓴이·날짜·종류, 책은 펴낸 곳도) ③ 읽은 글은 topic_mark로 상태(우수|보통|버림|썼음)·요지(우리 말로 300자 안)·쓸곳을 적는다 '
    + '④ 우리 조견표·절세 아이템·지침에 없거나 더 나은 정리가 있으면 topic_fix(대상종류·대상·내용·글감)로 올린다. '
    + '바깥 글은 글감일 뿐 근거가 아니다 — 세법 내용은 법령·예규 원문으로 다시 확인한다. 본문을 옮겨 담거나 문장을 베끼지 않는다. 예고·개편안 글은 「아직 법 아님」이라 적는다.';
}
function topic_list_(b) {
  var o = topic_read_(), q = String(b.q || '').trim(), lim = Math.min(200, Math.max(1, Number(b.limit) || 60));
  var L = o.글감.filter(function (x) { return (b.state ? x.상태 === b.state : x.상태 !== '버림') && (!b.field || x.갈래 === b.field) && (!b.kind || x.종류 === b.kind) && (!b.good || x.상태 === '우수' || x.점 >= TOPIC_GOOD_) && (!q || [x.제목, x.글쓴이, x.요지, x.출처].join(' ').indexOf(q) !== -1); });
  var rank = { 우수: 0, 새것: 1, 보통: 2, 썼음: 3, 버림: 4 };
  L.sort(function (x, y) { return (rank[x.상태] - rank[y.상태]) || ((y.점 || 0) >= TOPIC_GOOD_) - ((x.점 || 0) >= TOPIC_GOOD_) || String(y.날짜).localeCompare(String(x.날짜)); });
  var n = {}; o.글감.forEach(function (x) { n[x.상태] = (n[x.상태] || 0) + 1; });
  return { success: true, items: L.slice(0, lim), 걸린수: L.length, 수: n, 보완: o.보완.filter(function (x) { return b.allFix || !/반영됨|안 맞음/.test(x.상태); }), 출처: TOPIC_SOURCES_.concat(o.출처), 모은날: o.모은날 || '', folderUrl: topic_folder_().getUrl(), 쓰는법: topic_guide_() };
}
function topic_add_(b) {
  var t = String(b.title || '').trim(), u = String(b.url || '').trim(), kind = TOPIC_KINDS_.indexOf(b.kind) !== -1 ? b.kind : topic_kind_(t, '그 밖');
  if (!t) return { success: false, error: '제목을 적어 주세요.' };
  if (!/^https?:\/\//.test(u) && kind !== '책') return { success: false, error: '글 주소를 적어 주세요(책은 없어도 됩니다).' };
  if (!u && !String(b.publisher || '').trim()) return { success: false, error: '책은 펴낸 곳이나 주소를 적어 주세요.' };
  return topic_edit_(function (o) {
    var dup = o.글감.filter(function (x) { return u ? topic_key_(x.주소) === topic_key_(u) : x.종류 === '책' && x.제목 === t; })[0];
    if (dup) return { success: true, 이미있음: true, item: dup };
    var x = { id: 'T' + topic_id_(o), 날짜: String(b.date || '').slice(0, 10), 제목: t.slice(0, 160), 글쓴이: String(b.author || '').slice(0, 40), 출처: String(b.source || b.publisher || '').slice(0, 40), 종류: kind, 갈래: b.field || topic_field_(t), 주소: u, 점: topic_score_(t, kind), 상태: '새것', 담은날: topic_today_() };
    if (b.gist) x.요지 = String(b.gist).slice(0, 300);
    o.글감.unshift(x); return { success: true, item: x };
  });
}
function topic_mark_(b) {
  if (b.state && TOPIC_STATES_.indexOf(b.state) === -1) return { success: false, error: '상태는 ' + TOPIC_STATES_.join('·') + ' 가운데 하나입니다.' };
  return topic_edit_(function (o) {
    var x = o.글감.filter(function (g) { return g.id === b.id; })[0]; if (!x) return { success: false, error: '그 글감을 찾지 못했습니다.' };
    if (b.state) x.상태 = b.state;
    if (b.gist !== undefined) x.요지 = String(b.gist).slice(0, 300);
    if (b.use !== undefined) x.쓸곳 = String(b.use).slice(0, 120);
    if (b.field) x.갈래 = b.field;
    x.고친날 = topic_today_(); return { success: true, item: x };
  });
}
// 보완할 것 — 바깥 글에서 찾은 우리 자료의 빈 곳. 「근거 확인됨」·「반영됨」은 법령·예규·판례 이름이 근거에 있어야 한다
var TOPIC_BASIS_RE_ = /(법|시행령|시행규칙|규정|고시)[^\n]{0,12}(§|제)\s*\d+|고시\s*제?\s*\d{4}-\d+|(서면|사전|재산|법규|기준|부동산|조심|국심|감심|심사)[-가-힣\s]*\d{4}|\d{2,4}(두|누|구합|헌바|다)\d+/;
function topic_fix_(b) {
  if (b.state && TOPIC_FIX_STATES_.indexOf(b.state) === -1) return { success: false, error: '상태는 ' + TOPIC_FIX_STATES_.join('·') + ' 가운데 하나입니다.' };
  return topic_edit_(function (o) {
    var x = b.id ? o.보완.filter(function (g) { return g.id === b.id; })[0] : null, now = topic_today_();
    if (b.id && !x) return { success: false, error: '그 보완 줄을 찾지 못했습니다.' };
    if (!x) {
      if (!/^(조견표|절세 아이템|지침)$/.test(b.targetKind || '')) return { success: false, error: '대상종류(targetKind)는 조견표·절세 아이템·지침 가운데 하나입니다.' };
      if (!String(b.target || '').trim() || !String(b.text || '').trim()) return { success: false, error: '대상(target — 표 번호나 아이템 이름)과 내용(text)을 적어 주세요.' };
      x = { id: 'F' + topic_id_(o), 대상종류: b.targetKind, 상태: '근거 확인 전', 올린날: now, 글감: String(b.topic || '') };
    }
    var basis = b.basis !== undefined ? String(b.basis).slice(0, 400) : x.근거 || '', state = b.state || x.상태;
    if (/^(근거 확인됨|반영됨)$/.test(state) && !TOPIC_BASIS_RE_.test(basis)) return { success: false, error: '법령·예규·판례 원문의 이름과 번호를 근거(basis)에 적어야 「' + state + '」으로 바꿀 수 있습니다. 바깥 글은 근거가 아닙니다.' };
    if (state === '반영됨' && x.상태 !== '근거 확인됨' && x.상태 !== '반영됨') return { success: false, error: '먼저 「근거 확인됨」이 되어야 합니다.' };
    if (b.target) x.대상 = String(b.target).slice(0, 120); if (b.text) x.내용 = String(b.text).slice(0, 600);
    x.근거 = basis; x.상태 = state; if (b.note !== undefined) x.메모 = String(b.note).slice(0, 300); x.고친날 = now;
    if (o.보완.indexOf(x) === -1) o.보완.unshift(x);
    return { success: true, item: x };
  });
}
// 구독 주소 더하기·끄기(네이버 블로그는 아이디만 적어도 됨)
function topic_source_(b) {
  var n = String(b.name || '').trim(), u = String(b.url || '').trim(), m = u.match(/^https?:\/\/(?:m\.)?blog\.naver\.com\/([\w-]+)/);
  if (m) u = 'https://rss.blog.naver.com/' + m[1] + '.xml';
  if (!b.off) {
    if (!n || !/^https:\/\//.test(u)) return { success: false, error: '이름과 https 주소를 적어 주세요.' };
    var r = envFetch_(u), rows = r.code === 200 ? envNewsRss_(r.text) : []; if (!rows.length) return { success: false, error: '그 주소에서 글 목록을 읽지 못했습니다(구독(RSS) 주소인지 확인해 주세요).' };
  }
  return topic_edit_(function (o) {
    var x = o.출처.filter(function (s) { return s.주소 === u || (n && s.이름 === n); })[0];
    if (b.off) { if (!x) return { success: false, error: '더한 출처 가운데 없습니다.' }; x.끔 = true; return { success: true, item: x }; }
    if (!x) { x = { 종류: TOPIC_KINDS_.indexOf(b.kind) !== -1 ? b.kind : '블로그', 더한날: topic_today_() }; o.출처.push(x); }
    x.이름 = n; x.주소 = u; delete x.끔; return { success: true, item: x };
  });
}
function topic_(body) {
  var fn = { topic_list: topic_list_, topic_add: topic_add_, topic_mark: topic_mark_, topic_fix: topic_fix_, topic_source: topic_source_ }[body.action];
  try { return fn ? fn(body) : { success: false, error: '모르는 일' }; } catch (e) { return { success: false, error: String(e && e.message || e) }; }
}
