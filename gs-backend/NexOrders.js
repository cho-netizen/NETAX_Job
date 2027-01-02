// [2026-12-25 넥스 일하는 판 차례 1 — 세무사님 「구성원들이 매뉴얼에 따라 일하고 수시 지시사항을 받아서 일하도록 판을 짜 놓아야」 → 계획서 「권장대로」]
//  말씀 한마디 → 팀·기한을 정해 업무지시 장부에 → 팀이 매뉴얼과 지시를 함께 읽고 일 → GAS가 내놓을 것이 정말 있는지 봄 → 확인 기다림 → 「봤음」으로 닫힘
//  · 배정·확인·독촉은 GAS(0원), 일은 넥스 하나(NexJob 일감 kind 'order' — 어느 대화에도 붙지 않고 결과는 장부에만)
//  · 매뉴얼 파일(업무관리자/넥스_팀매뉴얼_<팀>.md)이 있는 팀만 장부로 일을 받는다 — 없는 팀 일은 받아 두지 않고 돌려준다(적어만 두고 아무도 안 하는 줄을 만들지 않음)
//  · 장부는 구글 시트 한 장. 세무사님이 시트에서 직접 고치시면(팀·말씀·상태) 그대로 따른다
var OR_TITLE_ = '업무지시 장부';
var OR_HEAD_ = ['번호', '지시한 때', '말씀', '맡은 팀', '돕는 팀', '내놓을 것', '기한', '급함', '상태', '결과', '결과 파일', '막힌 까닭', '사건', '일감', '바뀐 때', '기록', '지시한 곳', '윗일', '먼저 끝낼 일'];
var OR_KEYS_ = ['id', 'at', 'text', 'team', 'help', 'out', 'due', 'pri', 'status', 'result', 'files', 'why', 'caseId', 'job', 'upd', 'log', 'src', 'par', 'wait'];
var OR_STATUS_ = ['받음', '하는 중', '확인 기다림', '막힘', '끝', '거둠'];
var OR_PRI_ = ['법정기한', '급함', '보통'];
var OR_PROP_ = 'NEXORD_SHEET_ID', OR_OPEN_PROP_ = 'NEXORD_OPEN';
var OR_MANUAL_ = '넥스_팀매뉴얼_', OR_TABLE_ = '넥스_업무분장표';
var OR_RUN_MAX_ = 2;            // 한꺼번에 하는 지시
var OR_JOB_DEAD_MS_ = 48 * 3600000;

function or_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function or_day_(add) { return Utilities.formatDate(new Date(Date.now() + (add || 0) * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'); }
function or_ms_(at) { var m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d))?/.exec(String(at || '')); return m ? Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] || '00') + ':' + (m[5] || '00') + ':00+09:00') : 0; }
function or_props_() { return PropertiesService.getScriptProperties(); }
function or_isOpen_(o) { return o.status !== '끝' && o.status !== '거둠'; }

// ---------- 장부(구글 시트) ----------
function or_book_(make) {
  var p = or_props_(), id = p.getProperty(OR_PROP_), ss = null;
  if (id) ss = SpreadsheetApp.openById(id); // 못 열면 오류를 그대로 올린다 — 새 장부를 몰래 만들면 지시가 두 곳으로 갈린다
  if (!ss) {
    if (!make) return null;
    ss = SpreadsheetApp.create(OR_TITLE_);
    try { var chief = getChiefManagerFolder_(); if (chief) DriveApp.getFileById(ss.getId()).moveTo(chief); } catch (e) {}
    p.setProperty(OR_PROP_, ss.getId());
  }
  var sh = ss.getSheetByName('장부');
  if (!sh) {
    sh = ss.getSheets()[0]; sh.setName('장부');
    sh.getRange(1, 1, 1, OR_HEAD_.length).setValues([OR_HEAD_]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
    sh.setFrozenRows(1);
    try { sh.setColumnWidth(3, 380); sh.setColumnWidth(6, 220); sh.setColumnWidth(10, 420); sh.setColumnWidth(12, 260); sh.setColumnWidth(16, 260); } catch (e) {}
    try {
      sh.getRange(2, 9, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(OR_STATUS_, true).setAllowInvalid(false).build());
      sh.getRange(2, 8, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(OR_PRI_, true).setAllowInvalid(false).build());
    } catch (e) {}
  }
  if (p.getProperty('NEXORD_COLS') !== String(OR_HEAD_.length)) { sh.getRange(1, 1, 1, OR_HEAD_.length).setValues([OR_HEAD_]).setFontWeight('bold'); p.setProperty('NEXORD_COLS', String(OR_HEAD_.length)); } // [2026-12-31] 칸이 늘면 쓰던 장부의 머리줄도 한 번 넓힌다
  return { ss: ss, sh: sh, url: ss.getUrl() };
}
function or_read_(sh) {
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, OR_HEAD_.length).getDisplayValues().map(function (r, i) {
    var o = { _r: i + 2 }; OR_KEYS_.forEach(function (k, j) { o[k] = String(r[j] == null ? '' : r[j]).trim(); });
    o.team = og_now_(o.team); return o; // 자리 이름을 바꾸시기 전에 맡긴 일도 새 이름으로
  }).filter(function (o) { return o.id || o.text; });
}
// 바뀐 줄 하나만 쓴다 — 세무사님이 같은 때 다른 줄을 고치고 계셔도 덮지 않게
function or_put_(sh, o) {
  o.upd = or_now_();
  if (!o._r) o._r = Math.max(1, sh.getLastRow()) + 1;
  var v = OR_KEYS_.map(function (k) { var x = o[k] == null ? '' : String(o[k]); return /^[=+\-@]/.test(x) ? "'" + x : x; });
  sh.getRange(o._r, 1, 1, OR_HEAD_.length).setNumberFormat('@').setValues([v]);
}
function or_log_(o, s) { o.log = (o.log ? o.log + '\n' : '') + or_now_().slice(5) + ' ' + s; if (o.log.length > 4000) o.log = o.log.slice(-4000); }
function or_nextId_(rows) { var m = 0; rows.forEach(function (o) { var x = /^지시-(\d+)$/.exec(o.id); if (x) m = Math.max(m, +x[1]); }); return '지시-' + ('000' + (m + 1)).slice(-Math.max(4, String(m + 1).length)); }
function or_openSet_(rows) { or_props_().setProperty(OR_OPEN_PROP_, String(rows.filter(or_isOpen_).length)); }
// 장부를 잠그고 읽어 고친다. fn(rows, book) — 돌려준 값이 그대로 나온다
function or_edit_(make, fn) {
  return withLock_(15000, function () {
    var b = or_book_(make);
    if (!b) return { error: '업무지시 장부가 아직 없습니다.' };
    var rows = or_read_(b.sh), r = fn(rows, b);
    or_openSet_(rows);
    SpreadsheetApp.flush(); // 잠금을 풀기 전에 시트에 다 쓴다 — 안 그러면 바로 뒤에 온 지시가 같은 줄에 겹쳐 써진다(2027-01-01 시험 지시 둘이 지시-0052로 겹침)
    return r;
  });
}
function or_find_(rows, id) { id = String(id || '').trim(); if (/^\d+$/.test(id)) id = '지시-' + ('000' + (+id)).slice(-4); return rows.filter(function (o) { return o.id === id; })[0] || null; }

// ---------- [2026-12-31 위임전결규정] 전결 기록 — 같은 장부의 「전결」 시트에 한 줄씩 더하기만 한다(잠금 없이 — 사건 저장 잠금 안에서도 부른다) ----------
//  단계: 총괄실장·직속실장·팀장·자동(미리 허락하신 것). 장부가 아직 없으면 적지 않는다. 못 적으면 알림으로 남긴다(기록이 없으면 전결이 아니다)
var OR_DELE_ = '전결', OR_DELE_HEAD_ = ['때', '단계', '정한 자리', '일', '정한 것', '건수', '근거', '사건', '업무지시'], OR_DELE_KEYS_ = ['at', 'step', 'seat', 'kind', 'what', 'n', 'why', 'caseId', 'order'];
// 자리마다 스스로 정했다고 보고할 수 있는 일(규정 4절). 여기 없는 일은 대표가 정하신다
var OR_DELE_CAN_ = { chief: '주관팀 정하기|팀 의견 조정|일의 차례', coord: '주관팀 정하기|팀 의견 조정|일의 차례', secretary: '보고 방법', innov: '개선 줄 닫기', hr: '매뉴얼 바로잡기', budget: '재는 방법' }; // 자리 번호로 적는다(OrgSync.js og_nm_)
function or_deleAdd_(x) {
  try {
    var b = or_book_(false); if (!b) return false;
    var sh = b.ss.getSheetByName(OR_DELE_);
    if (!sh) {
      try { sh = b.ss.insertSheet(OR_DELE_, 1); } catch (e) { sh = b.ss.getSheetByName(OR_DELE_); if (!sh) throw e; } // 그사이 다른 실행이 만들었으면 그것을
      if (sh.getLastRow() < 1) { sh.appendRow(OR_DELE_HEAD_); sh.setFrozenRows(1); }
    }
    var v = Object.assign({}, x, { at: or_now_(), n: x.n || 1 });
    sh.appendRow(OR_DELE_KEYS_.map(function (k) { return "'" + String(v[k] == null ? '' : v[k]).replace(/\s+/g, ' ').trim().slice(0, 300); })); // 앞의 '는 글자로 넣으라는 표시
    return true;
  } catch (e) {
    console.error('전결 기록 못 적음: ' + e.message);
    try { awNoticeAdd_('전결 기록', '전결 기록을 장부에 적지 못함 — ' + (x.seat || '') + ' ' + (x.kind || '') + ' (' + e.message + ')', x.caseId || '', '', false); } catch (e2) {}
    return false;
  }
}
function or_deleRead_() {
  var b = or_book_(false), sh = b && b.ss.getSheetByName(OR_DELE_), n = sh ? sh.getLastRow() : 0;
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, OR_DELE_HEAD_.length).getDisplayValues().map(function (r) { var o = {}; OR_DELE_KEYS_.forEach(function (k, i) { o[k] = String(r[i] == null ? '' : r[i]).replace(/^'/, '').trim(); }); o.n = +o.n || 1; o.step = og_now_(o.step); o.seat = og_now_(o.seat); return o; });
}
// 한 주의 전결 — 혁신실이 닫은 개선 줄은 셀프개선 장부에서 읽는다. 못 읽은 것은 err로(「없음」으로 속이지 않게)
function or_deleWeek_(from, to) {
  var out = { rows: [], qs: [], auto: 0, err: '' }, by = {}, inWk = function (s) { s = String(s).slice(0, 10); return s >= from && s <= to; };
  try {
    or_deleRead_().filter(function (o) { return inWk(o.at); }).forEach(function (o) {
      if (o.step === '팀장') by[o.seat] = (by[o.seat] || 0) + o.n; else if (o.step === '자동') out.auto += o.n; else out.rows.push(o);
    });
  } catch (e) { out.err = '전결 기록을 읽지 못함(' + e.message + ')'; }
  try { si_closedBy_(from, to).forEach(function (o) { out.rows.push({ at: o.changed, step: '직속실장', seat: og_nm_('innov'), kind: '개선 줄 닫기', what: o.id + ' ' + o.text, n: 1, why: o.why, caseId: '', order: '' }); }); }
  catch (e) { out.err += (out.err ? ' · ' : '') + '셀프개선 장부를 읽지 못함(' + e.message + ')'; }
  out.qs = Object.keys(by).map(function (k) { return { name: k, n: by[k] }; }).sort(function (a, b) { return b.n - a.n; });
  return out;
}
function or_deleText_(d) { // 텔레그램 글 — 정한 내용에는 고객 이름이 있을 수 있어 일과 번호만. 내용은 원본에서
  var out = ['', '■ 전결'], sum = function (l) { return l.reduce(function (s, o) { return s + o.n; }, 0); };
  if (d.err) out.push('· ⚠ ' + d.err);
  [og_nm_('chief'), og_nm_('coord'), '직속실장'].forEach(function (st) {
    var l = d.rows.filter(function (o) { return o.step === st; }), g = {}; if (!l.length) return;
    l.forEach(function (o) { var k = (st === '직속실장' ? o.seat + ' ' : '') + o.kind; g[k] = g[k] || { n: 0, ids: [] }; g[k].n += o.n; var id = o.order || (/^S-\d+/.exec(o.what) || [''])[0]; if (id && g[k].ids.indexOf(id) < 0) g[k].ids.push(id); });
    out.push('· ' + st + ' ' + sum(l) + '건: ' + Object.keys(g).map(function (k) { var i = g[k].ids; return k + ' ' + g[k].n + (i.length ? '(' + i.slice(0, 5).join(', ') + (i.length > 5 ? ' 외 ' + (i.length - 5) : '') + ')' : ''); }).join(', '));
  });
  if (d.qs.length) out.push('· 팀장이 닫은 질문 ' + sum(d.qs) + '건: ' + d.qs.map(function (q) { return q.name + ' ' + q.n; }).join(', '));
  if (d.auto) out.push('· 완료 사건의 남은 질문 ' + d.auto + '건 저절로 닫힘');
  if (out.length === 2) out.push('· 없음');
  return out;
}

// ---------- 팀 — 업무분장표에서 읽는다(고치시면 따라감) ----------
// 말씀을 받는 자리(chief)는 「팀」·「실」로 끝나지 않아도 장부로 일을 받는다. 자리 이름은 프로그램에 적지 않고 og_nm_(번호)로 읽는다(OrgSync.js)
// [2026-12-31 총괄실장 일원화] 세무사님 「총괄팀장은 저가ai를 사용하고, ai가 필요한 기능은 판단팀이나 조정팀으로 넘기면 되지 않나?」
//  나누기·풀 방법 정하기는 조정팀. 업무분장표나 매뉴얼 파일이 아직 없으면 예전처럼 총괄실장이 한다
function or_ready_(nm) { try { var t = or_teamByName_(nm); return t && t.ready ? t.name : ''; } catch (e) { return ''; } }
function or_coord_() { return or_ready_(og_nm_('coord')) || or_ready_(og_nm_('chief')); }
function or_isChief_(team) { return team === og_nm_('chief') || team === og_nm_('coord'); }
function or_teams_() {
  var c = CacheService.getScriptCache(), hit = c.get('or_teams3');
  if (hit) return JSON.parse(hit);
  var doc = toolLoadBusinessManager(OR_TABLE_), list = [], dept = '';
  if (doc && doc.content) String(doc.content).split('\n').forEach(function (line) {
    var hd = /^##\s+(.+?)\s*(\[.*)?$/.exec(line.trim()); if (hd) { dept = /부$|. 직속$/.test(hd[1]) ? hd[1] : ''; return; } // [2026-12-31] 주간 업무보고를 부서로 묶는다
    var m = line.split('|').map(function (x) { return x.trim(); });
    if (m.length < 5 || !m[1] || !m[2]) return;
    var nm = m[1].replace(/\*\*/g, '').replace(/\s*\[.*$/, '').trim();
    if ((nm !== og_nm_('chief') && !/.(팀|실)$/.test(nm)) || /\s/.test(nm)) return;
    if (!list.some(function (t) { return t.name === nm; })) list.push({ name: nm, ai: ((/\[GAS\+([^\]]+)\]/.exec(m[1]) || [])[1] || '').trim(), work: m[2], out: m[3] || '', dept: dept });
  });
  if (!list.length) throw new Error('업무분장표(' + OR_TABLE_ + ')에서 팀을 읽지 못했습니다' + (doc && doc.error ? ' — ' + doc.error : ''));
  var ready = {}, folder = getBusinessManagerFolder_(), it = folder.getFiles();
  while (it.hasNext()) { var f = /^넥스_팀매뉴얼_(.+)\.md$/.exec(it.next().getName()); if (f) ready[f[1].normalize('NFC')] = 1; }
  list.forEach(function (t) { t.ready = !!ready[t.name.normalize('NFC')]; });
  c.put('or_teams3', JSON.stringify(list), 600);
  return list;
}
var OR_STOP_ = /^(확인|정리|관리|작성|만들기|보기|찾기|자료|고객|사건|업무|처리|결과|내용|필요한|새로|모든|함께|그리고|하기|것|일|때|등|및|있는지|맞는지|읽기|쓰기|적기|알림|준비|점검|보고|넣기|고치기)$/;
function or_words_(s) {
  var seen = {};
  return String(s || '').split(/[\s,·、\/()「」『』:;~→—\-]+/).map(function (w) {
    w = w.replace(/[^0-9A-Za-z가-힣]/g, '');
    return w.length > 2 ? w.replace(/(에서|으로|까지|부터|을|를|이|가|은|는|의|에|로|과|와|도)$/, '') : w;
  }).filter(function (w) { if (w.length < 2 || OR_STOP_.test(w) || seen[w]) return false; seen[w] = 1; return true; });
}
// 말씀 → 맡을 팀. 팀 이름을 짚으셨으면 그 팀, 아니면 「맡는 일」 낱말로. 못 가르면 {cands}
function or_pick_(text) {
  var teams = or_teams_(), t = String(text || '');
  var named = teams.filter(function (x) { return t.replace(/\s+/g, '').indexOf(x.name) >= 0; });
  if (named.length === 1) return { team: named[0], how: '말씀에 팀 이름' };
  if (named.length > 1) return { cands: named };
  teams = teams.filter(function (x) { return !or_isChief_(x.name) && x.name !== og_nm_('judge'); }); // 총괄실장·조정팀·판단팀은 이름을 짚으신 때만 — 맡는 일 낱말로 다른 팀 일을 가져오지 않게
  var df = {}, tw = teams.map(function (x) { var w = or_words_(x.work + ' ' + x.out); w.forEach(function (k) { df[k] = (df[k] || 0) + 1; }); return w; });
  var flat = t.replace(/\s+/g, '');
  var sc = teams.map(function (x, i) { var s = 0; tw[i].forEach(function (k) { if (flat.indexOf(k) >= 0) s += Math.min(k.length, 5) / df[k]; }); return { t: x, s: s }; }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
  if (sc.length && sc[0].s >= 2 && (sc.length < 2 || sc[0].s >= sc[1].s * 1.3)) return { team: sc[0].t, how: '업무분장표 「맡는 일」' };
  return { cands: sc.slice(0, 4).map(function (x) { return x.t; }) };
}
function or_teamByName_(nm) { nm = og_now_(String(nm || '').replace(/\s*\[.*$/, '').replace(/\s+/g, '')); return or_teams_().filter(function (t) { return t.name === nm; })[0] || null; }

// 기한 — 말씀에 있으면 그 날, 급하면 오늘, 아니면 사흘 뒤
function or_due_(text, pri) {
  var t = String(text || ''), m;
  // [2026-12-31] 「까지」가 붙은 날만 기한으로 읽는다 — 말씀 속 취득일·양도일이 기한이 되던 것
  if ((m = /(20\d\d)[-.\/](\d{1,2})[-.\/](\d{1,2})[일.]?\s*(?:\([^)]*\)\s*)?까지/.exec(t))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = /(\d{1,2})월\s*(\d{1,2})일\s*까지/.exec(t))) {
    var y = +or_day_().slice(0, 4), d = '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
    return (y + d) < or_day_() ? (y + 1) + d : y + d;
  }
  if ((m = /(?:^|[^\d월])(\d{1,2})일\s*까지/.exec(t)) && +m[1] >= 1 && +m[1] <= 31) { // 「15일까지」 — 다음에 오는 그 날
    for (var i = 0; i < 62; i++) if (+or_day_(i).slice(8) === +m[1]) return or_day_(i);
  }
  if ((m = /(다음\s*주|이번\s*주)?\s*([월화수목금토일])요일\s*까지/.exec(t))) { // 「금요일까지」·「다음 주 화요일까지」
    var now = (new Date(or_day_() + 'T12:00:00Z').getUTCDay() + 6) % 7, want = '월화수목금토일'.indexOf(m[2]), gap = /다음/.test(m[1] || '') ? want - now + 7 : (want - now + 7) % 7;
    return or_day_(gap);
  }
  if ((m = /(이번|다음)\s*주\s*(?:까지|안에|내로)/.exec(t))) return or_day_(Math.max(0, (m[1] === '다음' ? 11 : 4) - (new Date(or_day_() + 'T12:00:00Z').getUTCDay() + 6) % 7)); // 그 주 금요일
  if (/모레\s*까지/.test(t)) return or_day_(2);
  if (/내일\s*까지/.test(t)) return or_day_(1);
  if (/오늘\s*(까지|중|안)/.test(t) || pri === '급함') return or_day_();
  return or_day_(3);
}
// [2026-12-31] 「상속세 신고기한 홍보 글」은 기한이 걸린 일이 아니라 기한을 다루는 글이다 — 사건이 있거나 말씀에 날짜·임박한 말이 있을 때만 법정기한
function or_pri_(text, urgent, caseId) { var t = String(text || ''), w = /법정\s*기한|신고\s*기한|납부\s*기한|제출\s*기한/; return w.test(t) && (caseId || /\d\s*(월|일)|\d[-.\/]\d|오늘|내일|모레|글피|이번\s*(주|달)|다음\s*(주|달)|까지|임박|지났|지나기|넘기|놓치|남았/.test(t)) ? '법정기한' : (urgent || /급하|급히|당장|긴급|지금 바로/.test(t)) ? '급함' : '보통'; }
// 「파일을 만들지 마라」·「파일은 필요 없다」는 파일을 내놓으라는 말이 아니다 [2026-12-31]
var OR_NOFILE_RE_ = /(보고서|검토서|계획서|파일|문서|표)[^.\n]{0,30}?(만들|작성하|저장하|쓰|남기|고치|내놓)지\s*[는도]?\s*(말|마|않)[가-힣]*|(파일|문서)[은는이가도]?\s*(필요\s*없|없이|없어도)[가-힣]*/g;
function or_out_(text, out, kind) {
  var o = String(out || '').replace(/^(파일|답)\s*—\s*/, '').trim(), t = String(text || '').replace(OR_NOFILE_RE_, ' ');
  var file = kind ? kind === 'file' : (/^파일/.test(String(out || '')) || /(보고서|검토서|계획서|파일|문서|표)[^.]{0,12}(만들|작성|저장|써|쓰)/.test(t));
  return (file ? '파일 — ' : '답 — ') + (o || (file ? '만든 문서' : '물으신 것의 답과 근거'));
}

// ---------- 지시 받기 ----------
// [2026-12-31] 화면·장부 시트에서 맡기신 말씀에 고객 이름이 있고 그 이름의 진행 사건이 하나뿐이면 그 사건에 잇는다 — 예전에는 사건 없이 도는 일이 되어 사건 장부도, 결과를 돌려받을 대화도 없었다
function or_caseIn_(text) {
  try { var hit = glCasesNamed_(glCases_(), text); return hit.length === 1 ? { id: String(hit[0].id), name: String(hit[0].사건명 || hit[0].고객명 || '') } : null; }
  catch (e) { console.error('업무지시 — 사건을 찾지 못함: ' + (e && e.message || e)); return null; }
}
function or_add_(a) {
  a = Object.assign({}, a);
  var text = String(a.text || '').trim().slice(0, 4000);
  if (!text) return { success: false, message: '지시하실 말씀이 비어 있습니다.' };
  var hitC = !a.caseId && (a.from === 'screen' || a.from === 'desk') ? or_caseIn_(text) : null; if (hitC) a.caseId = hitC.id;
  var teams = or_teams_(), names = function (l) { return l.map(function (t) { return t.name; }); }, pick;
  if (a.team) { var tm = or_teamByName_(a.team); if (!tm) return { success: false, message: '「' + a.team + '」은 업무분장표에 없는 팀입니다.', teams: names(teams) }; pick = { team: tm, how: a.from === 'screen' ? '세무사님이 고르심' : a.from === 'gas' ? OR_ESC_LOG_ : a.from === 'desk' ? '말씀에 팀 이름' : '넥스가 고름' }; }
  else pick = or_pick_(text);
  if (a.caseId && !a.team && (a.from === 'desk' || (!pick.team && a.from === 'screen'))) { /* 사건 일은 그 사건 담당이 먼저 */ var st = or_teamByName_(cs_teamOf_(a.caseId)); if (st) pick = { team: st, how: '그 사건 담당' }; }
  if (!pick.team) return { success: false, needTeam: true, cands: names(pick.cands), message: pick.cands.length ? '어느 팀 일인지 가르지 못했습니다 — ' + names(pick.cands).join('·') + ' 가운데 골라 주세요.' : '어느 팀 일인지 가르지 못했습니다 — 팀을 골라 주세요.' };
  if (!pick.team.ready) return { success: false, notReady: true, team: pick.team.name, message: pick.team.name + ' 일입니다. 이 팀은 아직 매뉴얼 파일이 없어 장부로 일을 받지 않습니다 — 넥스 창에서 바로 시키시면 됩니다.' };
  var pri = OR_PRI_.indexOf(a.pri) >= 0 ? a.pri : or_pri_(text, a.urgent, a.caseId);
  var due = /^\d{4}-\d\d-\d\d$/.test(String(a.due || '')) ? a.due : or_due_(text, pri);
  var r = or_edit_(true, function (rows, b) {
    var same = rows.filter(function (o) { return or_isOpen_(o) && o.text === text && o.team === pick.team.name && o.caseId === String(a.caseId || ''); })[0];
    if (same) return { success: true, dup: true, row: same };
    var o = { id: or_nextId_(rows), at: or_now_(), text: text, team: pick.team.name, help: String(a.help || '').slice(0, 100), out: or_out_(text, a.out, a.kind), due: due, pri: pri, status: '받음', result: '', files: '', why: '', caseId: String(a.caseId || ''), job: '', log: '', src: String(a.src || ''), par: '', wait: '' };
    or_log_(o, '받음 — ' + pick.how + (a.seat ? ' · ' + OR_SEAT_LOG_ : '') + (hitC ? ' · 사건은 말씀 속 이름으로' : ''));
    rows.push(o); or_put_(b.sh, o);
    return { success: true, row: o };
  });
  if (!r || r.error) return { success: false, message: (r && r.error) || '장부에 적지 못했습니다.' };
  // [2026-12-31 위임전결규정] GAS가 가르지 못한 일의 팀을 넥스(총괄실장)가 정했으면 총괄실장 전결로 남긴다
  if (!r.dup && a.team && a.from === 'nex') { var gp = or_pick_(text); if (!gp.team) or_deleAdd_({ step: og_nm_('chief'), seat: og_nm_('chief'), kind: '주관팀 정하기', what: pick.team.name, why: 'GAS가 가르지 못함' + (gp.cands && gp.cands.length ? '(' + names(gp.cands).join('·') + ')' : ''), caseId: a.caseId, order: r.row.id }); }
  if (!r.dup) { try { or_startNext_(true); } catch (e) { console.error('업무지시 시작 실패(1분 점검이 다시 시작함): ' + e.message); or_kick_(); } }
  r.message = r.dup ? r.row.id + ' — 같은 지시가 이미 열려 있습니다(' + r.row.team + ', ' + r.row.status + ').' : r.row.team + '에 맡겼습니다(' + r.row.id + (hitC ? ', 사건 ' + hitC.name : '') + ', 기한 ' + due.slice(5) + ').';
  return r;
}

// ---------- 팀이 일하게 하기 ----------
function or_kick_() { try { CacheService.getScriptCache().put('or_kick', '1', 3600); } catch (e) {} }
function or_rank_(o) { return ('' + Math.max(0, OR_PRI_.indexOf(o.pri))) + (o.due || '9999') + o.at; }
// 받음 하나를 집어 시작한다. 집는 것(장부)과 일 시키기를 나눈다 — 일감 만들기도 같은 잠금을 쓴다.
// 팀마다 길이 다르다(NexOrderWays.js). quick = 화면에서 누르신 때 — 답을 한참 기다리는 길은 다음 1분 점검에 넘긴다
function or_nexJobId_(o) { return 'or' + o.id.replace(/\D/g, '') + '_' + Date.now().toString(36); }
function or_startNext_(quick) {
  var teams;
  if (!(+or_props_().getProperty(OR_OPEN_PROP_) > 0)) return null;
  try { teams = or_teams_(); } catch (e) { console.error('업무지시 — ' + e.message); or_kick_(); return null; }
  var c = CacheService.getScriptCache(), later = false, way = '', pk = gd_parked_(); // pk = 제미나이 답을 기다리느라 세워 둔 일감(자리를 차지하지 않음)
  var got = or_edit_(false, function (rows, b) {
    var run = rows.filter(function (o) { return o.status === '하는 중' && !pk[o.job]; }).map(function (o) { return or_jobWay_(o.job); });
    var cnt = function (w) { return run.filter(function (x) { return x === w; }).length; };
    var o = rows.filter(function (x) { return x.status === '받음' && x.id && x.team; }).sort(function (x, y) { return or_rank_(x) < or_rank_(y) ? -1 : 1; }).filter(function (x) {
      if (way) return false;
      if (rows.some(function (y) { return or_isWait_(x, y); })) return false; // [2026-12-31] 먼저 끝낼 일이 남음
      if (x.caseId && nfChatBusy_(x.caseId)) { later = true; return false; } // [2026-12-31] 그 사건을 다른 일감이 하는 중 — 두 담당자가 같은 장부·검토서를 함께 고치지 않게 끝난 뒤에
      var w = or_viaFor_(x, teams);
      if (w === 'nex' && cnt('nex') >= OR_RUN_MAX_) return false;
      if (w === 'flow' && cnt('flow')) return false;
      if (w === 'flow' && c.get('or_flow_wait')) { later = true; return false; } // 자리가 나는지 다음 1분 점검이 다시 본다
      if (w === 'free' && cnt('free')) return false;
      if (quick && (w === 'free' || w === 'flow')) { later = true; return false; }
      way = w; return true;
    })[0];
    if (!o) return null;
    o.status = '하는 중'; o.job = way === 'nex' ? or_nexJobId_(o) : or_wayJob_(way, o); o.why = '';
    var note = way === 'nex' ? or_aiFor_(o.team, or_aiMark_(o, teams)).note : '', gn = gm_note_(o, way); if (gn) note = gn + (note ? ', ' + note : ''); // [2027-01-01] 제미나이 자문
    or_log_(o, '시작' + (note ? '(' + note + ')' : ''));
    var gm = gd_has_(o) ? o.result : ''; if (gm) o.result = ''; // 제미나이 답은 지시문에 싣고 결과 칸은 비운다(담당의 결과가 들어갈 자리)
    or_put_(b.sh, o); o.gm = gm;
    o.top = o.par ? (or_find_(rows, o.par) || {}).text : ''; o.prev = or_waitIds_(o).map(function (id) { return or_find_(rows, id); }).filter(Boolean).map(function (y) { return '[' + y.id + ' ' + y.team + ']\n' + (y.result || y.why || '(거두심)').slice(0, 6000) + (y.files ? '\n파일: ' + y.files : ''); }).join('\n\n').slice(0, 40000);
    return o;
  });
  if (later) or_kick_();
  if (!got || got.error || !got.job) return null;
  var man = null, err = '';
  for (var mi = 0; mi < 3 && !(man && man.content); mi++) { // 드라이브가 잠깐 못 읽는 때가 있어 세 번까지 — 그래도 안 되면 까닭을 함께 남긴다 [2026-12-31]
    if (mi) Utilities.sleep(1500 * mi);
    try { man = toolLoadBusinessManager(OR_MANUAL_ + got.team); } catch (e) { man = { error: e.message }; }
  }
  if (!man || man.error || !man.content) err = got.team + ' 매뉴얼 파일을 읽지 못했습니다 — ' + String((man && man.error) || '빈 파일').slice(0, 160);
  if (!err && way !== 'nex') {
    var w = or_runWay_(way, got, man.content);
    if (w.toNex) { // 그 길로 보낼 수 없는 일 — 넥스가 한다
      var r = or_set_(got.id, got.job, function (o) { if (o.status !== '하는 중') return false; o.job = or_nexJobId_(o); or_log_(o, '넥스가 하기로 — ' + String(w.why || '').slice(0, 120)); });
      if (!r || !r.success) return null;
      got = Object.assign(r.row, { top: got.top, prev: got.prev });
    } else if (w.wait) { or_set_(got.id, got.job, function (o) { if (o.status !== '하는 중') return false; o.status = '받음'; o.job = ''; }); or_kick_(); return null; }
    else return w.ok ? got : null;
  }
  if (!err) err = or_runNex_(got, man.content, or_aiMark_(got, teams));
  if (err) { var er = or_set_(got.id, got.job, function (o) { o.status = '막힘'; o.why = err; o.job = ''; or_log_(o, '막힘 — ' + err); }); or_after_(er && er.row); return null; }
  try { tg_jobsAdd_(got.job); tg_kickSoon_(); } catch (e) {} // 안 걸려도 1분 점검이 이어 돌린다
  return got;
}
function or_aiMark_(o, teams) { var t = (teams || []).filter(function (x) { return x.name === o.team; })[0]; return (t && t.ai) || ''; }
// 넥스 일감으로 — 못 만들면 까닭을 돌려준다. 모델은 여기서 한 번 정해 일감에 적는다(도중에 표시를 고치셔도 하던 일은 그대로)
function or_runNex_(got, manual, ai) {
  try {
    // [2026.12.30] aiPanel이 없으면 job 도구(work_order·job_lookup·screen_action·사건 도구)가 실리지 않아 팀이 보고도 못 했다
    //  currentView는 넣지 않는다 — 넣으면 「화면을 보고 계시니 짧게」가 실려 일을 끝내지 않고 짧은 답으로 멈춘다
    var ctx = { aiPanel: 'order' };
    if (got.caseId) ctx.linkedCase = { id: got.caseId, name: or_caseName_(got.caseId) };
    var pick = or_aiFor_(got.team, ai);
    if (typeof nxCmpSnapIf_ === 'function') nxCmpSnapIf_(got.team, got.caseId, got.job); // [2026-12-30 비용] 판단팀 시험
    var made = nxJob_create_({ jobId: got.job, model: pick.model || undefined, convId: '', q: got.id + ' ' + got.text, kind: 'order', maxRounds: got.caseId ? 40 : 16, messages: [{ role: 'user', content: caseProcAiMask_(or_prompt_(got, manual)) }], context: ctx, order: { id: got.id, job: got.job, team: got.team, text: got.text, gm: got.gm ? gd_by_(got.gm) : undefined } });
    return !made || made.error ? '일감을 만들지 못했습니다' + (made && made.error ? ' — ' + made.error : '') : '';
  } catch (e) { return '시작하지 못했습니다 — ' + e.message; }
}
function or_caseName_(id) { try { var c = job_findCase_(id); return String((c && c.사건명) || id); } catch (e) { return String(id); } }
// [2027-01-02] 금융분석을 맡은 팀이 받은 일 — 세무사님 「조사나 다른 목적으로 의뢰하는 것은 계좌를 합친 이후에 의뢰내용에 맞는 분석을 하여 제공하여야 한다」
function or_bankLine_(o) {
  if (o.team !== og_nm_('bank')) return '';
  return '- [금융분석] 차례: ① 의뢰의 목적·밝힐 물음·기간·볼 사람을 먼저 한 줄씩 적는다. 빠진 것은 사건 장부와 조사청 안내문에서 찾고, 그래도 없으면 짐작한 목적을 밝힌다. ② bank_merge now=true로 통장을 합친다(어느 세목이든 된다). 검산이 안 맞거나 빠진 기간이 있으면 먼저 적는다. ③ 목적에 맞춰 분석한다.\n'
    + '  · 상속세(신고·조사 대비): GAS가 셈한 추정상속·사전증여·짚을 곳을 쓴다. 지난 보고서와 서류를 읽고 여쭐것목록을 차례대로 bank_note answers로 채우고, ledger로 요약→상대별→일가→큰 줄을 읽어 상속인과 가족에게 간 돈의 흐름을 bank_note fixes flow로 적는다.\n'
    + '  · 그 밖의 목적: 상속의 잣대(추정상속·사전증여·10년)로 보지 않는다. GAS의 짚을 곳은 기초 자료일 뿐이다. 물음마다 ledger(who·text·big·from·to)로 거래를 뽑아 답한다. 자금출처는 취득 때마다 들어온 돈과 그 출처를 날짜로 잇고 모자란 금액을, 매출누락은 들어온 돈을 신고 매출·계산서와 맞대 남는 것을, 빌린 돈은 주고받은 날·이자·남은 원금을, 조사청이 짚은 거래는 그 거래마다 상대·쓴 곳·증빙을 낸다.\n'
    + '  ④ 금액은 GAS가 준 값만 쓰고, 근거를 못 찾은 것은 채우지 말고 여쭐 것으로 모은다. ⑤ 결과는 물음마다 「답 — 근거 거래(날짜·상대·금액) — 증빙 — 모자란 것」으로 쓰고, 상속세 목적이면 개별검토서_금융거래.md의 의견 자리에, 다른 목적이면 사건 「보고서」 폴더에 「개별검토서_금융거래_(목적).md」로 따로 저장한다. 과세 판정과 소명서는 쓰지 않고 의뢰한 팀에 넘긴다.\n';
}
function or_factsFor_(o, rows) { // 인사실에만 — 장부 숫자(OrgClock.js)
  if (o.team !== og_nm_('hr')) return '';
  try { if (!rows) { var b = or_book_(false); rows = b ? or_read_(b.sh) : []; } return '\n\n' + oc_facts_(rows); } catch (e) { return '\n\n■ 업무지시 장부 숫자: 값 없음(' + String(e && e.message || e).slice(0, 80) + ')'; }
}
function or_prompt_(o, manual) {
  var chief = or_isChief_(o.team), gas = String(o.log || '').indexOf(OR_ESC_LOG_) >= 0 || /에게 올림/.test(String(o.log || '').split('\n')[0]);
  return '[업무지시 ' + o.id + ' — ' + o.team + '이 맡음]\n당신은 지금 넥스의 ' + o.team + ' 자리에서 일한다. 아래 매뉴얼과 대표(세무사님)의 지시를 함께 읽고 끝까지 한다. 매뉴얼과 지시가 다르면 지시를 따른다.\n\n'
    + '■ ' + (o.par && or_isAsk_(o) ? '다른 팀의 부탁 — 네가 할 몫(결과는 부탁한 팀에 그대로 간다. 값, 단위, 출처, 기준일, 확실한지 짐작인지를 적는다)' : o.par ? '큰일에서 나눈 일 — 네가 할 몫' : gas ? 'GAS가 올린 일 — 대표의 말씀이 아님' : or_isAudit_(o) ? og_nm_('hr') + '의 점검 지시 — 대표의 말씀이 아님. 점검과 보고만 한다' : oc_isClock_(o) ? '매뉴얼에 적힌 때가 되어 GAS가 시작한 일 — 대표의 말씀이 아님. 매뉴얼의 권한 안에서만 한다' : '대표의 말씀(그대로)') + '\n' + o.text + (o.par && o.top ? (or_isAsk_(o) ? '\n\n■ 부탁한 팀이 받은 말씀(참고만)\n' : '\n\n■ 큰일에 대한 대표의 말씀(그대로)\n') + o.top.slice(0, 2000) : '') + (o.prev ? '\n\n■ 먼저 끝난 일의 결과\n' + o.prev : '') + '\n\n■ 내놓을 것: ' + o.out + '\n■ 기한: ' + o.due + ' (' + o.pri + ')' + (o.help ? '\n■ 돕는 팀: ' + o.help : '')
    + (o.par && o.wait && /이끄는 팀/.test(String(o.log).split('\n')[0]) ? '\n\n■ 네가 이끄는 팀이고 마지막이다 — 대표의 말씀에 대한 답 한 장을 네가 낸다. 결론부터 적고, 다른 팀 결과와 어긋난 곳은 돌려보내지 말고(돌려보낼 길이 없다) 근거가 확인된 쪽으로 네가 고친 뒤 무엇을 고쳤는지 적는다. 근거로 가려지지 않는 것만 여쭐 것으로 남긴다.' : '')
    + (o.result || o.why ? (/부탁한 결과를 기다림[^\n]*(\n[^\n]*시작[^\n]*)?$/.test(o.log) ? '\n\n■ 네가 부탁하기 전까지 해 둔 것 — 부탁한 결과는 위 「먼저 끝난 일의 결과」에 있다. 둘을 합쳐 끝내고 결과 전체를 다시 보고한다\n' + (o.result || o.why).slice(0, 20000) : '\n\n■ 지난번에 내놓은 것(다시 시키심)\n' + (o.result || o.why).slice(0, 3000)) : '')
    + (o.gm ? gd_say_(o.gm) : '')
    + or_factsFor_(o) + '\n\n■ 끝내는 법\n- 보고 있는 분이 없다. 「이어서 하겠습니다」로 멈추거나 되묻지 말고 도구로 끝까지 한 뒤 보고한다. 채팅 답을 짧게 쓰라는 규칙은 이 보고에 쓰지 않는다.\n- 다 했으면 work_order do=report에 result(결과 전체)를 넣어 보고한다. 문서를 만들었으면 files에 그 파일 주소를 넣는다 — GAS가 그 파일이 정말 있는지 본다.\n'
    + '- 더 할 수 없으면 work_order do=report에 blocked(무엇이 없어서 못 하는지, 대표가 무엇을 정하거나 주시면 되는지)와 blocked_kind를 넣는다 — 답(대표의 답이 있어야 함)·서류(서류를 받아야 함)·도구(도구가 고장 나거나 없음)·엇갈림(다른 팀 결과나 서류와 어긋남)·정함(누가 어떤 차례로 할지 정해야 함). 억지로 채우지 않는다.\n'
    + '- 서식(office_form)·장부(case_ledger) 같은 사건 도구는 사건을 이어야 돈다. 사건이 없다고 나오거나 목록에 없으면 「도구가 없다」고 멈추지 말고 case_link로 그 사건을 이은 뒤 쓴다. 이을 사건이 없는 일이면 그렇게 적는다.\n'
    + '- 신고 제출·고객에게 보내기·돈·지우기·사건 완료와 취소·운영 반영은 대표만 한다. 준비까지만 하고, 무엇이 남았는지 result에 적는다. 이 자리에는 [실행] 카드를 누를 분이 없으니 카드로 넘기지 않는다.\n'
    + (chief || or_isAsk_(o) ? '' : '- 다른 팀이 맡은 일이 있어야 끝나거나 다른 팀 결과가 틀려 보이면 work_order do=ask(team·text·why)로 그 팀에 바로 부탁한다(한 지시에 ' + OR_ASK_MAX_ + '번까지, 돈이 드니 꼭 필요한 것만). 부탁한 뒤에는 지금까지 한 것을 보고하고 끝내면 결과가 온 뒤 이어진다.\n')
    + '- 질문은 서류로 답이 확인된 것만 「확인」으로 닫는다(어느 서류 어느 값인지 note에). 대표께 여쭌 질문과 「무시」는 대표만, 「보류」는 ' + og_nm_('coord') + '만 한다.\n'
    + (or_deleCan_(o.team) ? '- 이 자리에서 스스로 정한 것(전결)이 있으면 보고할 때 decided에 넣는다 — kind는 ' + or_deleCan_(o.team).replace(/\|/g, '·') + ' 가운데 하나. 그 밖의 결정은 대표께 여쭌다.\n' : '')
    + (chief ? '- ' + (or_dueCan_(o.team) ? '열린 지시의 기한은 work_order do=due(id·due·why)로, ' : '열린 지시의 기한은 ' + og_nm_('chief') + '이 정하니 바꾸지 않는다. ') + 'GAS가 팀을 가르지 못한 지시의 팀은 do=move(id·team·why)로 정한다. 법정기한과 대표가 정하신 값·팀·기한은 바꾸지 못한다.\n'
      + '- 큰일을 나눌 때는 보고에 split을 넣는다: 팀마다 team·text(그 팀이 할 몫)·out, 이끄는 팀에 lead, 먼저 끝나야 하는 팀은 after. GAS가 그대로 맡긴다. 이끄는 팀은 after에 나머지 팀을 모두 넣어 마지막에 답 한 장을 내게 한다. 나눈 팀끼리는 돌려보내지 못한다. 한 팀이 끝낼 수 있는 일은 나누지 않는다.\n'
      + '- 올라온 막힌 일은 보고에 settle을 넣어 하나씩 푼다: id, how(이어하기 = 정한 것을 text에 적으면 그 팀이 이어 함 / 여쭘 = 대표께 여쭐 것을 text에 후보와 함께), why(근거 서류). 서류로 가려지는 것만 정한다. 세법 해석이 갈리는 것, 돈, 고객에게 할 말은 스스로 정하지 않고 의견을 나란히 적어 여쭘으로 한다.\n' : '')
    + (o.team === og_nm_('innov') && gas ? '- 고친 길이나 돌아갈 길이 있으면 보고에 settle(id, how=이어하기, text=어떻게 하면 되는지, why)을 넣는다. 지금은 안 되면 how=여쭘으로 무엇이 고장인지 적는다.\n' : '')
    + or_bankLine_(o)
    + (typeof jt_line2_ === 'function' ? jt_line2_({ order: { id: o.id, team: o.team } }) : '')
    + gm_line_(o)
    + '- 여기 답은 대표의 채팅창에 뜨지 않는다. 보고한 것을 GAS가 지시하신 자리와 「오늘」 화면 「맡긴 일」에 올린다.\n\n■ ' + o.team + ' 매뉴얼\n' + String(manual).slice(0, 30000);
}
// 번호와 일감이 둘 다 맞는 줄만 고친다(그사이 거두시거나 다시 시키신 줄을 옛 일감이 덮지 않게)
function or_set_(id, jobId, fn) {
  return or_edit_(false, function (rows, b) {
    var o = or_find_(rows, id);
    if (!o || (jobId != null && o.job !== jobId)) return { skipped: true };
    var r = fn(o); if (r === false) return { skipped: true };
    or_put_(b.sh, o);
    return { success: true, row: o };
  });
}

// ---------- 보고·확인 ----------
function or_fileIds_(s) { var out = [], re = /[-\w]{25,}/g, m; while ((m = re.exec(String(s || '')))) if (out.indexOf(m[0]) < 0) out.push(m[0]); return out; }
// 내놓을 것이 실제로 있나. 문제 없으면 ''
function or_check_(o) {
  if (!/^파일/.test(o.out)) return String(o.result || '').replace(/\s/g, '').length >= 5 ? '' : '결과를 적지 않았습니다';
  var ids = or_fileIds_(o.files);
  if (!ids.length) return '파일을 내놓기로 했는데 파일 주소가 없습니다';
  var since = or_ms_(o.at);
  for (var i = 0; i < ids.length; i++) {
    var f = null;
    try { f = DriveApp.getFileById(ids[i]); } catch (e) {}
    if (!f || f.isTrashed()) return '내놓았다는 파일이 드라이브에 없습니다';
    if (since && f.getLastUpdated().getTime() < since) return '「' + f.getName() + '」은 지시하시기 전 파일 그대로입니다';
  }
  return '';
}
// [2026.12.30] 보고하지 않고 끝내려 하면 한 번만 돌려보낸다(NexJob.js nxJob_applyRes_) — 「이어서 하겠습니다」로 끝난 일이 다 된 것처럼 올라가지 않게
function or_reported_(job) {
  return ((job && job.messages) || []).some(function (m) { return m && m.role === 'assistant' && Array.isArray(m.content) && m.content.some(function (b) { return b && b.type === 'tool_use' && b.name === 'work_order' && b.input && b.input.do === 'report'; }); });
}
function or_noReply_(s) { s = String(s || '').trim(); return !s || /^이번 요청에 답변을 (만들지|받지) 못했습니다/.test(s); }
// 결과 칸의 글이 지난번 것인지 — 「다시」 시킨 뒤 시작했고 아직 보고를 받지 않았다
function or_old_(o) {
  var l = String(o.log || '').split('\n'), i = l.length - 1; while (i > 0 && !/시작(?:\(|$)/.test(l[i])) i--;
  return i > 0 && /다시 시키심|말씀을 덧붙여 다시|정해 이어 함/.test(l[i - 1]) && !/보고 받음/.test(l.slice(i).join(' '));
}
function or_back_(job, res) {
  if (job && job.kind === 'order' && job.orderBack === 1 && res && or_noReply_(res.reply) && (job.round || 0) + 1 < (job.maxRounds || 0) && !or_reported_(job)) { job.orderBack = 2; return '[업무지시 — GAS 자동] 빈 답이 왔다. 지금까지 본 것만으로 work_order do=report를 불러 result에 보고 전체를 적는다. 못 본 것은 「읽지 못함」이라고 적는다.'; } // [2027-01-02] 지시-0061
  if (!job || job.kind !== 'order' || job.orderBack || (job.round || 0) + 1 >= (job.maxRounds || 0) || or_reported_(job)) return '';
  job.orderBack = 1;
  return '[업무지시 — GAS 자동] 아직 보고하지 않았다. 하겠다고 한 일이 남았으면 지금 도구로 끝까지 하고, 다 했으면 work_order do=report에 result(결과 전체)를, 더 할 수 없으면 blocked(무엇이 없어서 못 하는지)를 넣어 부른다. 글로만 답하고 끝내지 않는다.';
}
// 일감이 끝났을 때(NexJob.js nxJob_end_) — 팀이 보고한 것을 GAS가 보고 장부에 「확인 기다림」 또는 「막힘」으로
function or_jobDone_(job) {
  var od = job && job.base && job.base.order;
  if (!od || !od.id) return;
  // [2026.12.30] 누르는 카드만 — 본 계산기 이름(calc_browsed)·사건 연결(case_link)까지 「누르지 않은 것」으로 적혔다
  var acts = (job.actions || []).filter(function (x) { return x && x.type === 'confirm_action'; }).map(function (x) { return String((x && (x.label || x.title || x.type)) || '').slice(0, 60); }).filter(Boolean);
  var r = or_set_(od.id, job.id, function (o) {
    if (o.status !== '하는 중') return false;
    if (o.team !== od.team || o.text !== od.text) { o.status = '받음'; o.job = ''; o.result = ''; o.files = ''; or_log_(o, '하시던 중 지시를 고치셔서 다시'); return; }
    if (job.status !== 'done') { o.status = '막힘'; o.why = o.why || ('일하다 멈췄습니다 — ' + String(job.error || job.status).slice(0, 200)); or_log_(o, '막힘(멈춤)'); return; }
    if (!o.why && (!o.result || or_old_(o))) { var raw = String((job.gate && job.gate.raw) || job.reply || ''); if ((o.result || raw.trim()) && or_noReply_(raw)) { o.why = '보고도 답도 쓰지 못하고 끝났습니다 — 다시 시켜 주세요'; raw = ''; } // [2027-01-02] 다시 시킨 일이 빈 답으로 끝나면 지난번 글이 결과로 남았다
      o.result = raw.slice(0, 20000); if (!o.files && /^파일/.test(o.out)) o.files = (raw.match(/https:\/\/\S*google\.com\/\S+/g) || []).join('\n'); o.result += '\n\n[알림] 팀이 보고 없이 끝냈습니다 — 덜 끝난 일일 수 있습니다.'; or_log_(o, '보고 없이 끝나 답을 결과로'); }
    var gl = (od.gm ? [od.gm] : []).concat(job.gdl || []); if (gl.length && o.result) o.result += '\n\n[제미나이 자문] ' + gl.join(' · ');
    if (acts.length) o.result += '\n\n[누르지 않고 남은 것] ' + acts.join(' · ');
    if (!o.why && or_askNow_(o)) { o.status = '받음'; o.job = ''; or_log_(o, '부탁한 결과를 기다림'); return; }
    var bad = o.why || /^plan:/.test(o.wait) ? '' : or_check_(o); // 나눠 맡긴다는 보고면 파일은 나중에 이끄는 팀이 낸다
    if (bad) o.why = bad;
    o.status = o.why ? '막힘' : '확인 기다림';
    or_log_(o, o.status + (o.why ? ' — ' + o.why.slice(0, 120) : ''));
  });
  or_kick_(); // 기다리던 다음 지시를 1분 점검이 바로 집게
  if (r && r.error) { console.error('업무지시 장부에 결과를 못 적음 ' + od.id + ': ' + r.error); return; } // 1분 점검이 끝난 일감을 보고 다시 적는다
  if (r && r.success) or_after_(r.row);
}
// 급한 일이 막히면 봇으로 한 번
function or_alert_(o) {
  if (o && o.status === '막힘' && (o.pri !== '보통' || (o.due && o.due <= or_day_(1)))) {
    try { tg_send_('업무지시 ' + o.id + ' — ' + o.team + '이 여쭙니다\n' + o.why.slice(0, 200), { topic: 'work', alert: true, buttons: [[tg_openBtn_('', 'dashboard', '넥스에서 열기')]] }); } catch (e) {}
  }
}

// ---------- 세무사님이 하시는 일 ----------
function or_seen_(id) { return or_out2_(or_set_(id, null, function (o) { if (o.status !== '확인 기다림') return false; o.status = '끝'; or_log_(o, '보심 — 끝'); }), '확인 기다리는 지시가 아닙니다.'); }
function or_again_(id, more, who) { // [2026-12-31] 빈 말도 된다(처음부터 다시). who = 정한 자리(조정팀·혁신실) — 없으면 세무사님
  more = String(more || '').trim();
  var r = or_set_(id, null, function (o) {
    if (o.status !== '확인 기다림' && o.status !== '막힘' && o.status !== '끝') return false;
    if (more) o.text += '\n' + (who ? who + '이 정한 것(' : '덧붙이신 말씀(') + or_day_().slice(5) + '): ' + more.slice(0, 2000);
    o.result = (o.result ? o.result + (o.why ? '\n막힌 까닭: ' + o.why : '') : o.why).slice(0, 3000); if (/^plan:/.test(o.wait)) o.wait = ''; o.why = ''; o.files = ''; o.job = ''; o.status = '받음'; if (o.due < or_day_()) o.due = or_due_(more, o.pri);
    if (/^파일/.test(o.out) && more.search(OR_NOFILE_RE_) >= 0 && !/^파일/.test(or_out_(more))) o.out = '답 — 물으신 것의 답과 근거'; // 파일이 필요 없다고 하셨으면 파일을 기다리지 않는다
    or_log_(o, who ? who + '이 정해 이어 함' : more ? '말씀을 덧붙여 다시' : '다시 시키심');
  });
  if (r && r.success) or_go_();
  return or_out2_(r, '지금 하는 중인 지시입니다 — 거두시거나 끝난 뒤 다시 시키실 수 있습니다.');
}
function or_move_(id, team) {
  var t = or_teamByName_(team), old = '';
  if (!t) return { success: false, message: '업무분장표에 없는 팀입니다.' };
  if (!t.ready) return { success: false, message: t.name + '은 아직 매뉴얼 파일이 없어 장부로 일을 받지 않습니다.' };
  var r = or_set_(id, null, function (o) { if (!or_isOpen_(o) || o.team === t.name) return false; old = o.job; or_log_(o, o.team + ' → ' + t.name); if (/^plan:/.test(o.wait)) o.wait = ''; o.team = t.name; o.status = '받음'; o.job = ''; o.why = ''; o.result = ''; o.files = ''; });
  if (r && r.success) { or_stopJob_(old); if (or_jobWay_(old) === 'sub') or_dropKids_(id); or_go_(); }
  return or_out2_(r, '옮길 수 있는 지시가 아닙니다.');
}
function or_drop_(id) {
  var old = '';
  var r = or_set_(id, null, function (o) { if (!or_isOpen_(o)) return false; old = o.job; o.job = ''; o.status = '거둠'; or_log_(o, '거두심'); });
  if (r && r.success) { or_stopJob_(old); gd_drop_(r.row.id); or_dropKids_(r.row.id); or_kick_(); if (r.row.par) or_join_(r.row.par); }
  return or_out2_(r, '이미 닫힌 지시입니다.');
}
function or_go_() { try { or_startNext_(true); } catch (e) { or_kick_(); } }
function or_stopJob_(id) { var w = or_jobWay_(id); try { if (w === 'nex') nxJob_stop_(id, 'order'); else if (w === 'app') or_appWrite_(); } catch (e) {} }
function or_out2_(r, no) { return r && r.success ? { success: true, row: r.row } : { success: false, message: (r && r.error) || no }; }
function or_list_() {
  var b = or_book_(false), teams = or_teams_().map(function (t) { return { name: t.name, ready: t.ready, ai: t.ai || '', via: or_viaOf_(t.ai) }; });
  if (!b) return { success: true, rows: [], done: [], url: '', teams: teams, today: or_day_() };
  var rows = or_read_(b.sh).filter(function (o) { return o.id; });
  var pk = gd_parked_();
  rows.forEach(function (o) { o.way = or_jobWay_(o.job) || or_viaFor_(o, teams); o.from = or_from_(o); if (o.way === 'hand' && o.status === '하는 중') { o.win = gm_win_(o); o.win.auto = /^(go|pic)$/.test(o.win.k); o.win.sent = /제미나이 \S+에 물음[^\n]*$/.test(o.log); } else if (pk[o.job]) o.gem = 1; });
  var done = rows.filter(function (o) { return o.status === '끝'; }).slice(-5).reverse();
  return { success: true, rows: rows.filter(or_isOpen_).sort(function (x, y) { return or_rank_(x) < or_rank_(y) ? -1 : 1; }), done: done, url: b.url, teams: teams, today: or_day_() };
}
// 화면 입구(Code.js) — order_*
function or_(body) {
  var a = String((body && body.action) || ''); body = body || {};
  try {
    if (a === 'order_list') return or_list_();
    if (a === 'order_add') return or_add_({ text: body.text, team: body.team, due: body.due, urgent: body.urgent, caseId: body.caseId, from: 'screen' });
    if (a === 'order_seen') return or_seen_(body.id);
    if (a === 'order_again') return or_again_(body.id, body.text);
    if (a === 'order_answer') return or_answer_(body.id, body.text);
    if (a === 'order_move') return or_move_(body.id, body.team);
    if (a === 'order_paste') return or_paste_(body.id, body.text);
    if (a === 'order_drop') return or_drop_(body.id);
    if (a === 'order_week') return or_weekOpen_(body.from);
  } catch (e) { return { success: false, message: '업무지시 장부 오류 — ' + e.message }; }
  return { success: false, message: '모르는 일입니다: ' + a };
}

// ---------- [2026-12-31] 주간 업무보고 — 세무사님 「모든 팀장 및 부장이 주간 업무보고를 해야한다」(월요일 아침 6시, 예산실 주간보고와 함께 — UsageWatch.js uwWeeklyTick_) ----------
//  팀장 보고 = 업무지시 장부에서 그 팀이 지난주(월~일)에 받은 일·내놓은 일과 지금 남은 일·막힌 일·늦은 일 + 쓴 돈. 부장 보고 = 그 부서 팀의 합계와 막힌 것·늦은 것(업무분장표 「부서 자리는 빠진 것, 늦은 것을 찾아」). 모두 GAS가 셈한다(0원)
//  세무사님 「각 부장 팀장이 비서실에 보고하고 비서실장이 요약하여 나에게 보고… 취합한 원본내용도 필요시 내가 직접 확인할 수 있어야」 — 대표께는 비서실장 요약 한 통, 모은 원본은 주마다 파일로 굳혀 두고(장부는 날마다 바뀐다) 설정 「조직도」 카드에서 부서·팀을 펼쳐 보신다
function or_week_(spend) {
  var w = spend || uwWeek_(), b = or_book_(false), rows = b ? or_read_(b.sh).filter(function (o) { return o.id; }) : [], t = or_day_(), won = {}, by = {}, list = [];
  (w.teams || []).forEach(function (x) { won[x.name] = x; });
  var inWk = function (s) { s = String(s).slice(0, 10); return s >= w.from && s <= w.to; }, line = function (o) { return { id: o.id, text: o.text.slice(0, 600), status: o.status, due: o.due, late: late(o), result: (o.status === '막힘' ? o.why : o.result).slice(0, 1500) }; };
  function late(o) { return (o.status === '받음' || o.status === '하는 중' || o.status === '막힘') && !!o.due && o.due < t; }
  var cs = cs_week_(w.from, w.to);
  var mk = function (nm, dept) {
    var mine = rows.filter(function (o) { return o.team === nm; }), f = function (fn) { return mine.filter(fn); };
    var done = f(function (o) { return (o.status === '끝' || o.status === '확인 기다림') && inWk(o.upd); }), open = f(function (o) { return o.status === '받음' || o.status === '하는 중'; }), stuck = f(function (o) { return o.status === '막힘'; });
    var got = f(function (o) { return inWk(o.at); }), x = won[nm] || {};
    return { name: nm, dept: dept, got: got.length, done: done.length, open: open.length, stuck: stuck.length, late: mine.filter(late).length, wait: f(function (o) { return o.status === '확인 기다림'; }).length, won: x.won || 0, cs: cs.by[nm] || null,
      idle: !got.length && !done.length && !open.length && !stuck.length && !x.won && !cs.by[nm], items: stuck.concat(open, done).slice(0, 60).map(line), more: Math.max(0, stuck.length + open.length + done.length - 60) };
  };
  or_teams_().forEach(function (x) { by[x.name] = 1; list.push(mk(x.name, x.dept || '부서 모름')); });
  rows.forEach(function (o) { if (o.team && !by[o.team]) { by[o.team] = 1; var z = mk(o.team, '업무분장표에 없는 자리'); if (!z.idle) list.push(z); } });
  Object.keys(cs.by).forEach(function (nm) { if (!by[nm]) { by[nm] = 1; list.push(mk(nm, '업무분장표에 없는 자리')); } });
  var depts = [], di = {}, add = ['got', 'done', 'open', 'stuck', 'late', 'wait', 'won'];
  list.forEach(function (x) { var d = di[x.dept]; if (!d) { d = di[x.dept] = { name: x.dept, teams: [] }; add.forEach(function (k) { d[k] = 0; }); depts.push(d); } d.teams.push(x); add.forEach(function (k) { d[k] += x[k]; }); });
  var all = {}; add.forEach(function (k) { all[k] = depts.reduce(function (s, d) { return s + d[k]; }, 0); });
  return { from: w.from, to: w.to, all: all, depts: depts, noBook: !b, cs: { all: cs.all, none: cs.none, err: cs.err }, dele: or_deleWeek_(w.from, w.to) };
}
// 비서실장 요약(텔레그램 글) — 지시 말씀에는 고객 이름이 들어 있을 수 있어 번호만 싣는다. 막힌 것·늦은 것은 빼지 않고(열 넘으면 남은 수), 나머지는 부서 한 줄씩
function or_weekText_(r, w) {
  var md = function (d) { return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)); }, cnt = function (x) { return '받음 ' + x.got + ' · 내놓음 ' + x.done + ' · 남음 ' + x.open + (x.stuck ? ' · 막힘 ' + x.stuck : '') + (x.late ? ' · 늦음 ' + x.late : ''); };
  var teams = [], see = [], idle = 0; r.depts.forEach(function (d) { teams = teams.concat(d.teams); });
  teams.forEach(function (x) { if (x.idle) idle++; x.items.forEach(function (i) { if (i.status === '막힘' || i.late) see.push('· ' + i.id + ' ' + x.name + ' — ' + (i.status === '막힘' ? '막힘' + (i.late ? ', 늦음' : '') : '늦음') + (i.due ? '(기한 ' + md(i.due) + ')' : '')); }); });
  var out = ['📋 ' + og_nm_('secretary') + '장 주간 요약 (' + md(r.from) + '~' + md(r.to) + ')', '보고 모은 자리 ' + teams.length + '곳' + (idle ? ' · 그 가운데 한 일 없음 ' + idle + '곳' : ''), cnt(r.all)];
  if (r.all.wait) out.push('대표 확인을 기다리는 것 ' + r.all.wait + '건');
  out.push('', '■ 막히거나 늦은 것'); if (see.length) { out = out.concat(see.slice(0, 10)); if (see.length > 10) out.push('· 그 밖에 ' + (see.length - 10) + '건'); } else out.push('· 없음');
  out = out.concat(cs_weekText_(r, teams));
  if (r.dele) out = out.concat(or_deleText_(r.dele));
  var on = r.depts.filter(function (d) { return d.got || d.done || d.open || d.stuck; });
  if (on.length) { out.push('', '■ 부서별'); on.forEach(function (d) { out.push('· ' + d.name + ': ' + cnt(d)); }); }
  if (w) {
    var m = w.month, u = function (v) { return uwUsd_(v) + '달러'; };
    out.push('', '■ 예산(' + og_nm_('budget') + ')', '· 지난주 ' + u(w.used) + ' · 그 앞주 ' + u(w.prevUsed), '· 이번 달 ' + u(m.used) + (m.forecast != null ? ' · 월말 전망 ' + u(m.forecast) : ' · 월말 전망은 아직') + ' · 목표 ' + u(m.goal) + (m.over ? ' ⚠ 넘음' : ''));
    if (w.watch) out.push('· ' + uwWatchLine_(w.watch));
    if (w.lastMonth) out.push('· 지난달 결산 ' + u(w.lastMonth.used) + ' · 목표 ' + u(w.lastMonth.goal) + (w.lastMonth.over ? ' ⚠ 넘음' : ' 안'));
    if (w.room) out.push('· 무료 사용량: ' + (w.room.old ? '⚠ 어젯밤 재지 못함' + (w.room.at ? '(마지막 ' + w.room.at + ')' : '') : '여유 적음 ' + (w.room.tight.join(', ') || '없음') + (w.room.unknown ? ', 모름 ' + w.room.unknown + '곳' : '')));
    if (w.teams.length) out.push('· 많이 쓴 팀: ' + w.teams.slice(0, 3).map(function (t) { return t.name + ' ' + u(t.won); }).join(', '));
    if (w.kinds.length) out.push('· 많이 쓴 업무: ' + w.kinds.slice(0, 3).map(function (k) { return k.name + ' ' + u(k.won); }).join(', '));
  }
  return out.join('\n');
}
function or_weekName_(from) { return '넥스_주간보고_' + from + '.json'; }
function or_weekLoad_(from) { var it = envFolder_().getFilesByName(or_weekName_(from)); return it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString('UTF-8')) : null; } // 못 읽으면 오류를 그대로 — 「없음」으로 속이지 않게
function or_weekMake_(w) { var r = or_week_(w); r.text = or_weekText_(r, w); r.budget = uwWeekText_(w); return r; }
// 월요일 6시 — 굳혀 둔 것이 있으면(다시 보내기) 그것을 쓴다
function or_weekKeep_(w) {
  var r = or_weekLoad_(w.from); if (r) return r;
  r = or_weekMake_(w); r.kept = or_now_();
  try { envWriteJson_(or_weekName_(w.from), r); } catch (e) { delete r.kept; r.text += '\n\n⚠ 원본을 보관하지 못했습니다(' + String(e && e.message || e).slice(0, 80) + ') — 화면에서는 지금 장부로 다시 셈해 보여 드립니다'; }
  return r;
}
// 화면 — from이 없으면 지난주. 보관한 원본이 먼저, 지난주 것이 아직 없으면 지금 셈해 보여 드린다(kept 없음)
function or_weekOpen_(from) {
  from = String(from || ''); if (from && !/^\d{4}-\d\d-\d\d$/.test(from)) return { success: false, message: '날짜 모양이 아닙니다: ' + from };
  var dow = (new Date(or_day_() + 'T12:00:00Z').getUTCDay() + 6) % 7, last = or_day_(-dow - 7); from = from || last;
  var r = or_weekLoad_(from);
  if (!r && from === last) r = or_weekMake_(uwWeek_());
  return r ? Object.assign({ success: true, last: last, budgetSeat: og_nm_('budget') }, r) : { success: true, none: true, from: from, last: last };
}

// ---------- 넥스 도구 work_order ----------
function or_view_(o) { return { 번호: o.id, 팀: o.team, 상태: o.status, 기한: o.due, 급함: o.pri, 말씀: o.text.slice(0, 300), 내놓을것: o.out, 결과: o.result.slice(0, 1500), 파일: o.files, 막힌까닭: o.why }; }
function or_tool_(input, body) {
  var i = input || {}, d = String(i.do || ''), mine = body && body.order, lc = body && body.context && body.context.linkedCase;
  if (d === 'report') {
    if (!mine) return { ok: false, error: '업무지시 일감 안에서만 보고한다' };
    var files = Array.isArray(i.files) ? i.files.join('\n') : String(i.files || ''), res = String(i.result || '').trim(), why = String(i.blocked || '').trim();
    if (!res && !why) return { ok: false, error: 'result(결과) 또는 blocked(막힌 까닭)가 있어야 한다' };
    var dec = (Array.isArray(i.decided) ? i.decided : []).filter(function (x) { return x && x.what; }).slice(0, 10), can = or_deleCan_(mine.team).split('|');
    if (body.jslip && body.jslip.list) { var jb = jt_report_(i, body.messages, body.jslip); if (jb) return JSON.parse(jb); } // [2026-12-31] 판단팀 결론을 글자 그대로 옮겼나(한 번만 돌려보냄)
    if (!why && typeof jt_gem_ === 'function') { var jg = jt_gem_(i, body); if (jg.err) return { ok: false, error: jg.err }; if (jg.text) res = res.slice(0, 17000) + jg.text; } // [2027-01-01] 제미나이의 반박을 받고 버린 것
    var sp = or_splitBad_(i.split, mine); if (sp) return { ok: false, error: sp };
    var bk = OR_WHY_K_.indexOf(String(i.blocked_kind || '')) >= 0 ? String(i.blocked_kind) : ''; if (why) why = '[' + (bk || or_whyKind_(why)) + '] ' + why.replace(/^\[[^\]]{1,6}\]\s*/, '');
    var ng = dec.filter(function (x) { return !x.why || can.indexOf(String(x.kind || '')) < 0; })[0];
    if (ng) return { ok: false, error: '전결로 적을 수 없는 것이 있다: 「' + String(ng.what).slice(0, 60) + '」 — ' + (!or_deleCan_(mine.team) ? '이 자리는 decided를 쓰지 않는다' : 'kind는 ' + can.join('·') + ' 가운데 하나, why(근거)도 적는다') + '. 규정에 없는 결정은 대표께 여쭐 것으로 result에 적는다' };
    var bad = '', r = or_set_(mine.id, String(mine.job || ''), function (o) {
      if (o.status !== '하는 중') return false;
      // [2026.12.30] 결과를 낸 뒤 「보고함」 한마디로 또 보고하면 앞 결과가 지워졌다 — 이번에 받은 결과가 있으면 훨씬 짧은 두 번째 보고로 덮지 않는다
      var got = o.log.slice(o.log.lastIndexOf(' 시작')).indexOf('보고 받음') >= 0;
      if (got && !why && !files && res.length * 2 < o.result.length) return;
      if (!why && res.replace(/\s/g, '').length < 5) { bad = 'result에 결과 전체를 적지 않았습니다'; return false; }
      if (!(got && !res)) o.result = res.slice(0, 20000);
      o.files = files.slice(0, 2000) || (got ? o.files : ''); o.why = why.slice(0, 2000); if (Array.isArray(i.split) && i.split.length) o.wait = 'plan:' + JSON.stringify(i.split);
      if (!why && !/^plan:/.test(o.wait) && !or_askNow_(o)) bad = or_check_(o); // 부탁한 결과를 받아야 끝나는 일은 그때 본다
      if (!bad && !why && !got) or_log_(o, '보고 받음');
    });
    if (bad && r && r.skipped) return { ok: false, error: bad + ' — 결과 글 전체를 result에 넣어 다시 보고한다' };
    if (!r || !r.success) return { ok: false, error: (r && r.error) || '이 지시는 거두셨거나 옮기셨다 — 더 하지 말고 끝낸다' };
    var sn = bad ? [] : or_settle_(i.settle, mine);
    if (!bad && dec.length) { // 같은 지시에서 두 번 보고해도 한 번만
      var had = []; try { had = or_deleRead_().filter(function (x) { return x.order === mine.id; }).map(function (x) { return x.kind + x.what; }); } catch (e) {}
      dec.forEach(function (x) { var w = String(x.what).replace(/\s+/g, ' ').trim().slice(0, 300); if (had.indexOf(x.kind + w) < 0) or_deleAdd_({ step: or_isChief_(mine.team) ? mine.team : '직속실장', seat: mine.team, kind: x.kind, what: w, why: x.why, order: mine.id }); });
    }
    return bad ? { ok: false, error: bad + ' — 실제로 만들어 저장한 뒤 다시 보고하거나, 못 하면 blocked로 보고한다' } : { ok: true, 정한것: sn.length ? sn : undefined, 안내: '보고를 받았다. 더 할 일이 없으면 work_order를 다시 부르지 말고, 채팅 답에만 「보고함」이라고 쓰고 끝낸다.' };
  }
  if (d === 'list') { var l = or_list_(); return { ok: true, 열린지시: l.rows.map(or_view_), 최근끝: (l.done || []).map(or_view_), 장부로일하는팀: l.teams.filter(function (t) { return t.ready; }).map(function (t) { return t.name; }) }; }
  if (mine && or_isChief_(mine.team) && (d === 'move' || d === 'due')) return or_chief_(d, i, mine);
  if (d === 'ask') return mine ? or_askTeam_(i, mine) : { ok: false, error: '지시를 받아 일하는 자리에서만 쓴다 — 이 대화에서는 do=create로 맡긴다' };
  if (mine) return { ok: false, error: '지시를 받아 일하는 자리에서는 새 지시를 만들거나 옮기거나 거두지 않는다 — ' + (or_isChief_(mine.team) ? '여러 팀에 나눌 일이면 보고의 split에' : '다른 팀의 일이 있어야 끝나면 do=ask(team·text·why)로 부탁하고, 그 밖의 일은 result에') + ' 적는다' };
  if (d === 'up') return body && body.desk ? { ok: true, up: 1, 안내: '넘겼다' } : { ok: false, error: og_nm_('chief') + ' 접수 자리에서만 쓴다' };
  if (d === 'answer') { var an = or_answer_(i.id, (body && body.desk && body.desk.q) || i.text); return an.success ? { ok: true, 지시: or_view_(an.row), 안내: '답에 한 줄만: 「' + an.message + '」' } : { ok: false, error: an.message }; }
  if (d === 'seat') return lc && lc.id ? cs_set_(lc.id, i.team) : { ok: false, error: '사건이 이어진 대화에서만 담당을 바꾼다' };
  if (d === 'create') {
    if (lc && lc.id && !i.no_case && i.team && cs_teamOf_(lc.id) === String(i.team).replace(/\s+/g, '')) return { ok: false, 안내: '이 사건의 ' + i.team + ' 담당자가 바로 너다 — 다시 맡기지 말고 이 대화에서 그대로 한다.' };
    // [2026-12-31] 총괄실장은 말씀을 바꾸지 않는다 — 접수 자리에서는 넥스가 적은 글이 아니라 하신 말씀 그대로 장부에 올린다
    var seat = !!(lc && lc.id && !i.no_case && body.context.aiPanel);
    var c = or_add_({ src: or_srcOf_(body), seat: seat, text: (body && body.desk && or_said_(body, i.text)) || i.text, team: i.team, help: i.help, out: i.out, kind: i.kind, due: i.due, pri: i.priority, caseId: i.no_case ? '' : (lc && lc.id) || (body && body.desk && body.desk.cid) || '', from: 'nex' });
    if (c.success) return { ok: true, 지시: or_view_(c.row), 안내: '답에 한 줄만: 「' + c.message + '」 그 일을 여기서 또 하지 않는다.' };
    if (c.needTeam) return { ok: false, 후보: c.cands, 안내: '말씀의 뜻으로 팀을 골라 team에 넣어 다시 부른다. 세무사님께 팀을 여쭙지 않는다.' };
    if (c.notReady) return { ok: false, 팀: c.team, 안내: '이 팀은 아직 장부로 일하지 않는다 — 장부 이야기는 하지 말고 이 대화에서 그 일을 그대로 한다.' };
    return { ok: false, error: c.message };
  }
  if (d === 'move' || d === 'drop') { var x = d === 'move' ? or_move_(i.id, i.team) : or_drop_(i.id); return x.success ? { ok: true, 지시: or_view_(x.row) } : { ok: false, error: x.message }; }
  return { ok: false, error: 'do는 create·list·report·answer·move·drop·seat 가운데 하나(due는 ' + og_nm_('chief') + ' 자리에서만)' };
}
// [2027-01-02] 인사실의 점검 지시(대표 결정) — 인사실은 보고에 「[점검 지시] 모든 팀」이나 「[점검 지시] 양도팀, 서류팀」 한 줄만 적고, 지시는 GAS가 정해진 글로 낸다.
//  팀만 고를 수 있어 사건 처리 같은 다른 지시는 내지 못한다. 이레 안에 점검을 받은 팀과 점검이 열려 있는 팀은 건너뛴다(돈이 드니 되풀이하지 않게)
var OR_AUDIT_LOG_ = '점검 지시로 받음', OR_AUDIT_DAYS_ = 7, OR_AUDIT_MAX_ = 5, OR_AUDIT_RE_ = /^[ \t>*-]*\[점검 지시\][ \t]*(.+)$/m;
var OR_AUDIT_TEXT_ = '매뉴얼의 「맡는 일」을 하나씩 짚어 실제로 한 것, 안 한 것, 시작되지 않는 것을 기록을 근거로 보고하라. 밀린 일은 지금 하지 말고 무엇이 왜 밀렸는지 적어라. 고치기, 보내기, 신고는 하지 말고 보고 글로만 내라.';
function or_isAudit_(o) { return String((o && o.log) || '').split('\n')[0].indexOf(OR_AUDIT_LOG_) >= 0; }
function or_hrAudit_(o) {
  if (o.team !== og_nm_('hr') || o.par || or_isAudit_(o)) return null;
  var m = OR_AUDIT_RE_.exec(String(o.result || '')); if (!m) return null;
  var said = m[1].replace(/[*.]+\s*$/, '').trim(), no = [], pick = [], skip = [], sent = [];
  var can = function (t) { return t.ready && t.name !== o.team && t.name !== og_nm_('judge'); };
  if (/^(모든|전체)\s*(팀|부서|자리)$/.test(said)) pick = or_teams_().filter(can);
  else said.split(/[,、·]/).forEach(function (n) { n = n.trim(); if (!n) return; var t = or_teamByName_(n); if (!t || !can(t)) no.push(n); else if (!pick.some(function (p) { return p.name === t.name; })) pick.push(t); });
  if (oc_isClock_(o) && pick.length > OR_AUDIT_MAX_) { pick.slice(OR_AUDIT_MAX_).forEach(function (t) { no.push(t.name); }); pick = pick.slice(0, OR_AUDIT_MAX_); } // 저절로 시작한 점검은 다섯 곳까지 — 모든 팀은 대표가 시키셨을 때만(돈)
  var since = or_day_(-OR_AUDIT_DAYS_);
  var r = or_edit_(false, function (rows, b) {
    pick.forEach(function (t) {
      if (rows.some(function (x) { return x.team === t.name && or_isAudit_(x) && x.status !== '거둠' && (or_isOpen_(x) || String(x.at).slice(0, 10) > since); })) { skip.push(t.name); return; }
      var k = { id: or_nextId_(rows), at: or_now_(), text: OR_AUDIT_TEXT_, team: t.name, help: '', out: or_out_(OR_AUDIT_TEXT_), due: or_due_(OR_AUDIT_TEXT_, '보통'), pri: '보통', status: '받음', result: '', files: '', why: '', caseId: '', job: '', log: '', src: '', par: '', wait: '' };
      or_log_(k, OR_AUDIT_LOG_ + ' — ' + o.team + ' ' + o.id); rows.push(k); or_put_(b.sh, k); sent.push(t.name);
    });
    var me = or_find_(rows, o.id);
    if (me) { or_log_(me, '점검 지시 ' + sent.length + '곳' + (skip.length ? ' · 점검 중이거나 이레 안에 한 곳 ' + skip.length : '') + (no.length ? ' · 못 낸 곳 ' + no.join(', ').slice(0, 200) : '')); or_put_(b.sh, me); }
    return { success: true };
  });
  if (r && r.error) console.error('점검 지시를 못 냄 ' + o.id + ': ' + r.error);
  if (sent.length) or_kick_();
  return { sent: sent, skip: skip, no: no };
}
// [2026-12-31] 팀끼리 바로 부탁하기(업무분장표 「협조하는 법」·위임전결규정 5절) — 부탁받은 팀이 끝내면 그 결과를 들고 부탁한 일이 이어진다
//  한 지시에 두 번까지, 부탁받은 일에서 또 부탁하지는 않는다(일이 끝없이 불어나 돈이 드는 것을 막음)
var OR_ASK_MAX_ = 2, OR_ASK_LOG_ = '에서 부탁';
function or_isAsk_(o) { return !!o.par && String(o.log).split('\n')[0].indexOf(o.par + OR_ASK_LOG_) >= 0; }
function or_askNow_(o) { return /에 부탁 지시-/.test(o.log.slice(Math.max(0, o.log.lastIndexOf(' 시작')))); } // 이번에 일하면서 부탁한 것이 있나
function or_askTeam_(i, mine) {
  var no = function (t) { return { ok: false, error: t }; }, t = or_teamByName_(i.team), text = String(i.text || '').trim(), why = String(i.why || '').trim();
  if (or_isChief_(mine.team)) return no('여러 팀에 나눌 일은 보고의 split으로 한다');
  if (!t) return no('업무분장표에 없는 팀이다: ' + String(i.team || ''));
  if (t.name === mine.team) return no('네가 맡은 팀이다 — 직접 한다');
  if (or_isChief_(t.name)) return no('팀끼리 엇갈린 일은 blocked_kind 엇갈림으로 보고하면 GAS가 올린다');
  if (t.name === og_nm_('judge')) return no('판단은 judge_slip으로 묻는다');
  if (!t.ready) return no(t.name + '은 매뉴얼이 없어 장부로 일을 받지 않는다');
  if (text.length < 10 || !why) return no('text(무엇을 언제까지, 어떤 모양으로)와 why(왜 그 팀이 해야 하나)를 적는다');
  var kid = null, bad = '', r = or_edit_(false, function (rows, b) {
    var p = or_find_(rows, mine.id);
    if (!p || p.status !== '하는 중' || p.job !== String(mine.job || '')) { bad = '이 지시는 거두셨거나 옮기셨다 — 더 하지 말고 끝낸다'; return {}; }
    if (or_isAsk_(p)) { bad = '부탁받은 일에서는 또 부탁하지 않는다 — 필요한 것을 result에 적는다'; return {}; }
    var l = rows.filter(function (o) { return o.par === p.id && or_isAsk_(o); }), same = l.filter(function (o) { return o.team === t.name && o.text.indexOf(text.slice(0, 4000) + '\n까닭: ') === 0; })[0];
    if (same) { kid = same; return {}; }
    if (l.length >= OR_ASK_MAX_) { bad = '부탁은 한 지시에 ' + OR_ASK_MAX_ + '번까지다 — 남은 것은 result에 적는다'; return {}; }
    kid = { id: or_nextId_(rows), at: or_now_(), text: text.slice(0, 4000) + '\n까닭: ' + why.slice(0, 500), team: t.name, help: '', out: or_out_(text, i.out, i.kind), due: p.due, pri: p.pri, status: '받음', result: '', files: '', why: '', caseId: p.caseId, job: '', log: '', src: p.src, par: p.id, wait: '' };
    or_log_(kid, '받음 — ' + p.id + OR_ASK_LOG_ + '(' + p.team + ')'); rows.push(kid); or_put_(b.sh, kid);
    p.wait = (/^plan:/.test(p.wait) ? '' : p.wait + ' ').trim() + (p.wait ? ' ' : '') + kid.id; or_log_(p, kid.team + '에 부탁 ' + kid.id); or_put_(b.sh, p);
    return { success: true };
  });
  if (r && r.error) return no(r.error); if (bad) return no(bad);
  return { ok: true, 부탁: or_view_(kid), 안내: '부탁했다. 그 결과를 여기서 기다리지 않는다. 더 부탁할 것과 네가 할 수 있는 일을 마저 하고, 지금까지 한 것을 빠짐없이 result에 적어 do=report로 끝낸다. 부탁한 결과가 오면 GAS가 네 result와 함께 이 일을 다시 시작한다.' };
}
// [2026-12-31] 열린 지시의 기한은 총괄실장(값싼 모델)이 정한다. 조정팀에서 옮김. 위임전결규정 4절 「중간 기한」이 먼저
function or_dueCan_(team) { return or_deleHas_(team, '중간 기한', team === og_nm_('chief')); }
// [2026-12-31 위임전결규정 4절] 총괄실장 자리에서 — GAS가 못 가른 지시의 팀, GAS가 매긴 기한만 바꾼다
function or_chief_(d, i, mine) {
  var no = function (t) { return { ok: false, error: t + ' — 바꾸지 말고 대표께 여쭐 것으로 result에 적는다' }; }, b = or_book_(false), o = b && or_find_(or_read_(b.sh), i.id), why = String(i.why || '').trim();
  var me = mine.team;
  if (!o || !or_isOpen_(o) || o.id === mine.id) return { ok: false, error: '열린 지시가 아니다: ' + String(i.id || '') };
  if (!why) return { ok: false, error: 'why(까닭)를 적는다' };
  if (!(d === 'move' ? or_deleHas_(me, '주관팀 정하기', true) : or_dueCan_(me))) return no('위임전결규정이 이 자리에 맡기지 않은 일이다');
  if (d === 'move') {
    if (o.log.indexOf('세무사님이 고르심') >= 0) return no('대표가 팀을 고르신 지시다');
    if (or_pick_(o.text).team) return no('대표 말씀이나 업무분장표로 팀이 정해진 지시다');
    var from = o.team, x = or_move_(o.id, i.team); if (!x.success) return { ok: false, error: x.message };
    or_deleAdd_({ step: me, seat: me, kind: '주관팀 정하기', what: o.id + ' ' + from + ' → ' + x.row.team, why: why, caseId: o.caseId, order: mine.id });
    return { ok: true, 지시: or_view_(x.row) };
  }
  var due = String(i.due || ''), t = Date.parse(due + 'T12:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(due) || isNaN(t) || new Date(t).toISOString().slice(0, 10) !== due || due < or_day_() || due > or_day_(30)) return { ok: false, error: '기한은 오늘부터 30일 안의 날짜(YYYY-MM-DD)' };
  if (o.pri === '법정기한') return no('법정기한이 걸린 지시다');
  // GAS가 매긴 기한은 지시한 날에서 사흘 뒤뿐이다 — 그 밖의 날짜는 대표 말씀에서 온 것
  if (!/이 기한 \d\d-\d\d → /.test(o.log) && (o.pri !== '보통' || o.due !== Utilities.formatDate(new Date(or_ms_(o.at) + 3 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd'))) return no('대표가 정하신 기한이다');
  var old = o.due, r = or_set_(o.id, null, function (y) { if (!or_isOpen_(y) || y.due !== old) return false; y.due = due; or_log_(y, me + '이 기한 ' + old.slice(5) + ' → ' + due.slice(5) + ' — ' + why.slice(0, 100)); });
  if (!r || !r.success) return { ok: false, error: (r && r.error) || '그사이 바뀐 지시다 — 다시 본다' };
  or_deleAdd_({ step: me, seat: me, kind: '중간 기한', what: o.id + ' ' + old + ' → ' + due, why: why, caseId: o.caseId, order: mine.id });
  return { ok: true, 지시: or_view_(r.row) };
}
// [2026-12-31 위임전결규정 7절] 사흘 넘게 안 풀린 지시를 총괄실장에게 — 하루 한 번 모아서 한 통, 지시마다 한 번만(넥스가 읽는 일이라 돈이 든다)
var OR_ESC_LOG_ = 'GAS가 올린 일', OR_UP_RE_ = /에(게)? 올림\(/, OR_SEAT_LOG_ = '담당자가 맡김', OR_ESC_PROP_ = 'NEXORD_ESC_DAY';
function or_isStale_(o) {
  if (or_isChief_(o.team) || !or_isOpen_(o) || o.status === '확인 기다림' || OR_UP_RE_.test(o.log) || o.log.indexOf(OR_ESC_LOG_) >= 0 || or_jobWay_(o.job) === 'sub') return false;
  if (o.status === '막힘' && /^\[(답|서류)\]/.test(o.why)) return false; // 세무사님의 답이나 서류를 기다리는 일 — 조정팀이 풀 수 없다
  if (o.status === '막힘' && /^(엇갈림|정함)$/.test(or_whyKind_(o.why))) return true; // [2026-12-31] 풀 방법을 정할 일은 사흘을 기다리지 않고 하루 한 번에
  return (o.status === '막힘' && Date.now() - or_ms_(o.upd) > 3 * 86400000) || (!!o.due && o.due < or_day_(-3));
}
function or_escalate_() {
  var p = or_props_(), today = or_day_(); if (p.getProperty(OR_ESC_PROP_) === today) return 0;
  var to = or_coord_(), fix = or_ready_(og_nm_('innov')), b = or_book_(false), rows = b ? or_read_(b.sh) : [], n = 0;
  var tools = fix ? rows.filter(function (o) { return o.status === '막힘' && o.team !== fix && or_whyKind_(o.why) === '도구' && !OR_UP_RE_.test(o.log) && o.log.indexOf(OR_ESC_LOG_) < 0; }).slice(0, 15) : [];
  var l = to ? rows.filter(or_isStale_).filter(function (o) { return tools.indexOf(o) < 0; }).slice(0, 15) : [], cl = to ? cs_stale_() : [];
  // [2026-12-31] 막힌 것 없이 기한만 넘긴 지시는 기한만 다시 정하면 된다 — 조정팀이 아니라 총괄실장(값싼 모델)에게
  var due = or_ready_(og_nm_('chief')), late = due && due !== to && or_dueCan_(due) ? l.filter(function (o) { return o.status !== '막힘'; }) : [];
  l = l.filter(function (o) { return late.indexOf(o) < 0; });
  if (late.length && or_up_(late, due, null, true)) n += late.length;
  if (tools.length && or_up_(tools, fix)) n += tools.length;
  if (l.length || cl.length) { var id = or_up_(l, to, cl); if (id) { n += l.length + cl.length; cs_staleMark_(cl, id); } }
  if (n) p.setProperty(OR_ESC_PROP_, today);
  return n;
}
// 막힌 법정기한 일 — 풀릴 때까지 아침 브리핑에 날마다 번호와 기한을(Briefing.js 마감)
function or_lawStuck_() {
  if (!or_props_().getProperty(OR_PROP_)) return [];
  return or_list_().rows.filter(function (o) { return o.status === '막힘' && o.pri === '법정기한'; }).map(function (o) { return o.id + ' ' + o.team + '(기한 ' + o.due.slice(5) + ')'; });
}

// [2027-01-02] 같은 번호가 둘이면(지시-0067 — 계약수금팀과 성능개발팀) 뒤 줄의 결과가 앞 줄로 가거나 버려진다. 아직 시작하지 않은 줄에 새 번호를 준다.
//  부탁받은 줄(par)은 부탁한 지시가 그 번호를 기다리므로 그대로 둔다. 고를 수 없으면 세무사님께 알린다
function or_twin_(rows, b) {
  var by = {}, n = 0; rows.forEach(function (o) { if (o.id) (by[o.id] = by[o.id] || []).push(o); });
  Object.keys(by).forEach(function (id) {
    var l = by[id], left = l.length - 1; if (!left) return;
    l.slice().reverse().forEach(function (o) { if (!left || o.status !== '받음' || o.job || o.par) return; o.id = or_nextId_(rows); or_log_(o, '번호가 ' + id + '와 겹쳐 ' + o.id + '로 바꿈'); or_put_(b.sh, o); left--; n++; });
    if (left && l.filter(or_isOpen_).length) { try { awNoticeAdd_('업무지시', id + ' 번호가 두 줄에 있습니다(' + l.map(function (o) { return o.team; }).join(', ') + ') — 장부에서 한 줄의 번호를 바꿔 주세요', '', 'or_twin' + id, false); } catch (e) {} }
  });
  return n;
}
// ---------- 1분 점검에 얹음(새 예약 없음) — 열린 지시가 있으면 10분마다, 없으면 한 시간마다(시트에 직접 적으신 줄), 방금 바뀌었으면 바로 ----------
function or_tick_() {
  var p = or_props_();
  if (!p.getProperty(OR_PROP_)) return null;
  if (typeof oc_tick_ === 'function') try { var oc = oc_tick_(); if (oc && oc.error) console.error('때맞춰 시작 실패: ' + oc.error); } catch (e) { console.error('때맞춰 시작 실패: ' + e.message); } // [2027-01-02] OrgClock.js
  var c = CacheService.getScriptCache(), kick = c.get('or_kick');
  if (!kick && c.get('or_tick')) return null;
  c.put('or_tick', '1', +p.getProperty(OR_OPEN_PROP_) > 0 ? 600 : 3600);
  if (kick) c.remove('or_kick');
  var ended = [], stop = [], ways = [], after = [], n = 0;
  var r = or_edit_(false, function (rows, b) {
    n += or_twin_(rows, b);
    rows.forEach(function (o) {
      var ch = false;
      if (!o.id) { // 시트에 직접 적으신 줄
        o.id = or_nextId_(rows); o.at = o.at || or_now_(); o.pri = OR_PRI_.indexOf(o.pri) >= 0 ? o.pri : or_pri_(o.text, false, o.caseId); o.due = o.due || or_due_(o.text, o.pri); o.out = or_out_(o.text, o.out); o.status = '받음'; ch = true;
        if (!o.caseId) { var hc = or_caseIn_(o.text); if (hc) o.caseId = hc.id; }
        var pk = o.team ? { team: or_teamByName_(o.team) } : or_pick_(o.text);
        if (!pk.team && !o.team && o.caseId) pk = { team: or_teamByName_(cs_teamOf_(o.caseId)), cands: pk.cands };
        if (!pk.team) { o.status = '막힘'; o.why = '어느 팀 일인지 가르지 못했습니다' + (pk.cands && pk.cands.length ? ' — ' + pk.cands.map(function (t) { return t.name; }).join('·') : ''); }
        else { o.team = pk.team.name; if (!pk.team.ready) { o.status = '막힘'; o.why = o.team + '은 아직 매뉴얼 파일이 없어 장부로 일을 받지 않습니다'; } }
        or_log_(o, '장부에 직접 적으심');
      } else if (!or_isOpen_(o) && o.job) { if (o.status === '거둠') stop.push(o.job); o.job = ''; ch = true; }
      else if (o.status === '하는 중' && /^(app|free|flow|hand|sub)$/.test(or_jobWay_(o.job))) ways.push(o); // 넥스 일감이 아닌 길 — 잠금 밖에서 본다
      else if (o.status === '하는 중') {
        var j = o.job ? nxJob_load_(o.job) : null;
        if (!j) { if (Date.now() - or_ms_(o.upd) > 600000) { o.status = '막힘'; o.why = '하던 일감이 사라졌습니다'; o.job = ''; or_log_(o, '막힘 — 일감 없음'); ch = true; } }
        else if (j.status !== 'run') ended.push(j);
        else if (j.base && j.base.order && (j.base.order.team !== o.team || j.base.order.text !== o.text)) { stop.push(o.job); o.job = ''; o.status = '받음'; o.result = ''; o.files = ''; or_log_(o, '지시를 고치셔서 다시'); ch = true; }
        else if (Date.now() - (j.createdMs || Date.now()) > OR_JOB_DEAD_MS_) { stop.push(o.job); o.job = ''; o.status = '막힘'; o.why = '이틀 넘게 끝나지 않아 멈췄습니다'; or_log_(o, '막힘 — 이틀 넘음'); ch = true; }
      }
      if (ch) { or_put_(b.sh, o); n++; if (o.status === '막힘') after.push(o); }
    });
    return { success: true };
  });
  if (r && r.error) { or_kick_(); return { error: r.error }; }
  stop.forEach(or_stopJob_);
  ended.forEach(or_jobDone_);
  after.forEach(or_after_);
  ways.forEach(function (o) { try { or_tickWay_(o); } catch (e) { console.error('업무지시 ' + o.id + ': ' + e.message); } });
  if (ways.some(function (o) { return /^(free|flow)_/.test(o.job); })) or_kick_(); // 답이 곧 올 길은 1분마다
  try { or_escalate_(); } catch (e) { console.error('사흘 넘은 지시를 올리지 못함: ' + e.message); }
  var st = or_startNext_();
  if (st) or_kick_(); // 기다리는 것이 더 있으면 다음 1분에
  return { fixed: n, ended: ended.length, started: st ? st.id : '' };
}

// ---------- 아침 브리핑 한 줄 ----------
function or_briefLine_() {
  if (!or_props_().getProperty(OR_PROP_)) return '';
  var rows = or_list_().rows, t = or_day_(), f = function (s) { return rows.filter(function (o) { return o.status === s; }); };
  var ask = f('막힘').length + f('하는 중').filter(function (o) { return or_jobWay_(o.job) === 'hand' && !/^(go|pic)$/.test(gm_win_(o).k); }).length, wait = f('확인 기다림'), old = wait.filter(function (o) { return Date.now() - or_ms_(o.upd) > 3 * 86400000; }).length;
  var late = rows.filter(function (o) { return o.status !== '확인 기다림' && o.due && o.due < t; }).length, p = [];
  if (ask) p.push('여쭐 것 ' + ask);
  if (wait.length) p.push('확인 기다림 ' + wait.length + (old ? '(사흘 넘음 ' + old + ')' : ''));
  if (late) p.push('늦은 것 ' + late);
  return p.length ? '· 업무지시 — ' + p.join(' · ') : '';
}

// ═══════════════════════════════════════════════════════════════
// 사건 담당자 [2026-12-31] — 세무사님 「이미 개별사건에 연결되어 있는데 그것을 굳이 풀어 버릴 필요는 없지 않느냐」
//  「1개의 양도사건을 처리하는데 양도팀 전체가 움직이는 건 비효율이지않나」 → 「담당자 방식으로 만들기」
//  사건에 연결된 말씀·서류·고객 글은 총괄실장을 다시 거치지 않고 그 사건 담당자 한 명이 받는다. 새 팀을 만들지 않는다.
//   ① 담당은 GAS가 업무유형·세목으로 정한다(0원, 저장하지 않으므로 업무유형이 바뀌면 담당도 따라 바뀐다). 세무사님이 정하신 것만 사건에 적는다(sv.seat)
//   ② 담당자에게는 팀 매뉴얼의 「기준·금지·여쭐 때·내놓을 것」만 싣고, 나머지는 필요할 때 load_business_manager로 펼친다
//   ③ 검토서를 저장하고 끝내려 하면 심사팀(AI 한 번, 도구 없음)이 먼저 본다. 어긋난 것은 담당자에게 한 번 돌려보낸다
// ═══════════════════════════════════════════════════════════════
var CS_FIGHT_ = /조사|해명|소명|불복|이의|심사청구|심판|적부|경정/, CS_ADVICE_ = /자문|상담|컨설팅|가족법인|가업승계/;
var CS_PAGE_ = /지킬 기준|하면 안 되는|여쭐 때|끝난 것으로 보는/;
function cs_auto_(c) {
  var up = String((c && c.업무유형) || ''), nm = String((c && c.사건명) || ''), tax = String((c && c.세목) || '');
  if (CS_FIGHT_.test(up) || (!up && CS_FIGHT_.test(nm))) return og_nm_('appeal');
  if (/가족법인|가업승계/.test(up)) return og_nm_('advice');
  var tr = tax === 'transfer' || /양도/.test(tax), gi = /^(gift|inheritance)$/.test(tax) || /증여|상속/.test(tax);
  if (CS_ADVICE_.test(up) && ((/양도/.test(nm) && /증여|상속/.test(nm)) || (!tr && !gi))) return og_nm_('advice'); // 세목 하나인 자문은 그 세목 팀이 맡는다(양도팀·상속증여팀 매뉴얼 「시작하는 때」)
  if (tr || gi) return tr ? og_nm_('transfer') : og_nm_('inherit');
  // [2026-12-31] 업무분장표대로 — 종부세·취득세·재산세는 취득보유팀, 부가세·종소세·법인세는 기장팀. 예전에는 담당 없이 일반 넥스가 받아 심사도 붙지 않았다
  if (tax === 'jong' || /종부|종합부동산/.test(tax) || (!tax && /종부세|종합부동산세|취득세|재산세/.test(nm))) return og_nm_('hold');
  return /^(vat|income|corp|business)$/.test(tax) || (!tax && /부가세|부가가치세|종소세|종합소득세|법인세/.test(nm)) ? og_nm_('book') : '';
}
// 사건 담당 — { team, by } 또는 null(가르지 못함 → 예전처럼 넥스가 한다)
function cs_seat_(caseId) {
  caseId = String(caseId || ''); if (!caseId) return null;
  var ch = CacheService.getScriptCache(), k = 'cs_seat_' + caseId, hit = ch.get(k);
  if (hit) return JSON.parse(hit);
  var c = akReadCase_(caseId), out = null;
  if (c) {
    var set = (caseProcLoad_(caseId) || {}).seat, nm = og_now_((set && set.t) || cs_auto_(c)), t = nm ? or_teamByName_(nm) : null;
    if (t && t.ready) out = { team: t.name, by: set && set.t ? '세무사님' : 'GAS' };
  }
  ch.put(k, JSON.stringify(out), 600);
  return out;
}
function cs_teamOf_(caseId) { try { var s = cs_seat_(caseId); return s ? s.team : ''; } catch (e) { return ''; } }
function cs_set_(caseId, team) {
  var t = or_teamByName_(team); if (!t) return { ok: false, error: '「' + team + '」은 업무분장표에 없는 팀이다' };
  if (!t.ready) return { ok: false, error: t.name + '은 매뉴얼 파일이 없어 담당이 될 수 없다' };
  caseProcPatch_(String(caseId), function (sv) { sv.seat = { t: t.name, at: caseProcNow_() }; caseProcLogTo_(sv, { by: '세무사님', what: '사건 담당', detail: t.name }); });
  CacheService.getScriptCache().remove('cs_seat_' + caseId);
  var c = akReadCase_(String(caseId)) || {}; cs_logAdd_({ team: t.name, caseId: caseId, name: c.사건명, kind: CS_MOVE_, text: '담당을 바꾸심', end: '끝남' }); // 주간 통계가 맡은 사건을 셀 때 읽는다
  return { ok: true, 담당: t.name, 안내: '다음 말씀부터 ' + t.name + ' 담당자가 받는다. 답에는 이 한 줄만.' };
}
// 매뉴얼에서 늘 읽을 한 쪽 — 제목으로 골라낸다. 제목이 바뀌어 못 고르면 앞 2,500자
function cs_page_(man) {
  var out = String(man || '').split(/\n(?=##\s)/).filter(function (p) { return /^##\s/.test(p) && CS_PAGE_.test(p.split('\n')[0]); }).join('\n').trim();
  return (out || String(man || '')).slice(0, out ? 5000 : 2500);
}
// 사건에 이어진 넥스 대화·이어 하기에 붙는 담당자 자리(Code.js buildContextSystemPrompt). 업무지시 일감에는 붙지 않는다
function cs_note_(caseId, brief) { try { return cs_noteText_(caseId, brief); } catch (e) { console.error('사건 담당자 붙이기 실패: ' + e.message); return ''; } }
function cs_noteText_(caseId, brief) { // brief = 서버가 깨운 싼 길(도구가 몇 개뿐이라 업무지시·심사 줄은 뺀다)
  var s = cs_seat_(caseId); if (!s) return '';
  var ch = CacheService.getScriptCache(), k = 'cs_page_' + s.team, page = ch.get(k);
  if (!page) { var m = toolLoadBusinessManager(OR_MANUAL_ + s.team); if (!m || m.error || !m.content) return ''; page = cs_page_(m.content); ch.put(k, page, 1800); }
  if (brief) return '\n\n[사건 담당자 — ' + s.team + '] 너는 이 사건을 맡은 ' + s.team + ' 담당자 한 명이다. 아래는 네가 지킬 기준이다.\n' + page;
  return '\n\n[사건 담당자 — ' + s.team + '] 너는 이 사건을 맡은 ' + s.team + ' 담당자 한 명이다. 이 사건에 들어오는 말씀·서류·고객 글은 모두 네가 받아 끝까지 한다.\n'
    + '- 세무사님 말씀이 아래 기준보다 먼저다. 직접 시키신 일을 매뉴얼을 들어 거절하지 않는다. 걸리는 것은 한 줄로 알린다.\n'
    + '- (앞의 [업무지시] 줄보다 이 글이 먼저) 이 사건 일을 work_order로 ' + s.team + '에 다시 맡기지 않는다. 다른 팀의 전문 일이고 여기서 끝낼 수 없을 때만 그 일 하나를 떼어 맡긴다(do=create, team). 결과는 이 대화로 돌아온다. 통장을 봐야 하는 일은 늘 ' + og_nm_('bank') + '에 목적과 물음을 적어 맡긴다.\n'
    + '- 다른 사건이나 다른 팀 일과 엇갈려 여기서 정할 수 없으면 work_order do=create, team ' + (or_coord_() || og_nm_('chief')) + '으로 그 엇갈림만 올린다. 정해진 것은 GAS가 너에게 돌려주고 네가 이어 한다.\n'
    + (typeof jt_line2_ === 'function' ? jt_line2_({ context: { aiPanel: 'chat', linkedCase: { id: caseId } } }) : '')
    + '- 서류 두 개 이상은 file_read의 files로 ' + og_nm_('facts') + '에 한 번에 맡기고, 세액은 계산 도구로 낸다.\n'
    + '- 검토서를 저장하고 끝내면 ' + og_nm_('review') + '이 저절로 본다. 돌려보낸 것은 받아들일지 스스로 판단해 고친다.\n'
    + '- 일하는 차례와 도구가 필요하면 load_business_manager로 「' + OR_MANUAL_ + s.team + '」을 펼친다.\n'
    + '- 세무사님이 담당을 바꾸라고 하시면 work_order do=seat, team.\n' + page;
}

// ---------- 심사 ----------
var CS_REV_MAX_ = 30000, CS_REV_SMALL_ = 400, CS_REV_KEEP_ = 6;
var CS_REV_SYS_ = '너는 세무사 사무실의 {{review}}이다. 담당자가 쓴 검토서가 세무사님께 가기 전에 한 번 본다. 도구는 없다. 글을 고치지 않고 어긋난 것만 짚는다.\n'
  + '짚을 것은 네 가지뿐이다.\n'
  + '- 사실: 검토서의 사실이 [세무사님 말씀]·[의뢰서]·[서류 사실]·[장부]와 다르다.\n'
  + '- 이미있음: 검토서가 확인이 필요하다고 한 것이 위 자료에 이미 있다.\n'
  + '- 빠짐: 세무사님이 말씀하신 쟁점이나 지시, 의뢰서의 물음이 검토서에 없다.\n'
  + '- 논리: 검토서 안에서 앞뒤 결론이나 숫자가 서로 어긋난다.\n'
  + '문장 취향, 더 넣으면 좋을 것, 조문 번호가 맞는지는 짚지 않는다. 자료끼리 다르면 세무사님 말씀, 그중 나중 말씀이 앞선다. 확실한 것만, 중요한 것부터 다섯까지. 없으면 빈 목록을 낸다.\n'
  + '「검토서」에는 검토서의 글을, 「자료」에는 자료의 글을 8자 이상 글자 그대로 옮긴다(GAS가 대조해 다르면 버린다). 「빠짐」은 검토서 칸을, 「논리」는 자료 칸에 어긋나는 검토서의 다른 글을 옮긴다.\n'
  + 'JSON만 낸다: {"짚음":[{"갈래":"사실|이미있음|빠짐|논리","검토서":"","자료":"","까닭":"한 문장"}]}';
function cs_flat_(s) { return String(s == null ? '' : s).normalize('NFC').replace(/[\s*_`#>|]+/g, ''); }
function cs_paras_(t) { return String(t || '').split(/\n+/).map(cs_flat_).filter(function (p) { return p.length > 1; }); }
function cs_hash_(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
// 이 일감에서 저장한 검토서 — 저장 도구를 불렀고, 일감이 시작된 뒤 실제로 바뀐 파일
function cs_reviewFile_(job, c) {
  var used = (job.messages || []).some(function (m) { return m && m.role === 'assistant' && Array.isArray(m.content) && m.content.some(function (b) { return b && b.type === 'tool_use' && /^(save_file_to_folder|edit_drive_file|apply_document_edit)$/.test(b.name); }); });
  if (!used) return null;
  return nfReviews_(caseProcNexAllFiles_(c) || []).filter(function (f) { return (Number(f.modified) || 0) >= (Number(job.createdMs) || 0); })[0] || null;
}
function cs_sources_(c, sv, job) {
  var out = [], files = caseProcNexAllFiles_(c) || [], add = function (h, t, n) { t = String(t || '').trim(); if (t) out.push('[' + h + ']\n' + t.slice(0, n)); };
  var said = []; try { said = nfOwnerSaid_(c.id, 12); } catch (e) {}
  if (job.kind !== 'follow' && job.q && said.indexOf(job.q) < 0) said.push(job.q);
  add('세무사님 말씀 — 아래로 갈수록 나중', said.map(function (s) { return '- ' + String(s).replace(/\s+/g, ' ').slice(0, 700); }).join('\n').slice(-7000), 7000);
  try { files.filter(function (f) { return /의뢰서/.test(nfc_(f.name)) && !nfKeepDir_(String(f.dir || '')); }).slice(0, 2).forEach(function (f) { add('의뢰서 ' + nfc_(f.name), tc_docText_(f), 6000); }); } catch (e) {}
  try { var ff = sv.ff || {}, fs = files.filter(function (f) { return ff[f.id] && ff[f.id].v === ffVer_(f); }); add('서류 사실 — ' + og_nm_('facts'), ffLines_(fs, ff), 12000); } catch (e) {}
  add('장부', ffLedger_(c, 5000), 5000);
  return out.join('\n\n');
}
// 끝내기 직전(NexJob.js nxJob_applyRes_) — 돌려보낼 글, 없으면 ''. 결과는 job.csr에 남아 답 아래 회색 줄로 보인다
function cs_review_(job) {
  if (!job || job.csr || (typeof NX_CMP_ !== 'undefined' && NX_CMP_)) return '';
  var caseId = nxJob_caseId_(job); if (!caseId) return '';
  if (job.kind !== 'order' && !cs_seat_(caseId)) return '';
  var c = akReadCase_(caseId), f = c && cs_reviewFile_(job, c); if (!f) return '';
  var sv = caseProcLoad_(caseId) || {}, seen = (sv.csr || {})[f.id];
  var text = caseProcAiMask_(nfc_(DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8'))), ps = cs_paras_(text), hs = ps.map(cs_hash_);
  if (seen) { // 지난 심사 뒤 새로 쓰거나 고친 문단이 적으면 다시 보지 않는다(한 줄 고칠 때마다 돈이 들지 않게)
    var old = {}; seen.h.forEach(function (x) { old[x] = 1; });
    if (ps.filter(function (p, i) { return !old[hs[i]]; }).join('').length < CS_REV_SMALL_) { job.csr = { skip: 1 }; return ''; }
  }
  var src = caseProcAiMask_(cs_sources_(c, sv, job)), ai = ''; try { ai = (or_teamByName_(og_nm_('review')) || {}).ai || ''; } catch (e) {}
  var r = caseProcAiCall_(or_aiFor_(og_nm_('review'), ai).model || DEFAULT_MODEL, og_tx_(CS_REV_SYS_), null, [{ role: 'user', content: src + '\n\n[검토서 — ' + f.name + (text.length > CS_REV_MAX_ ? ' · 앞 ' + CS_REV_MAX_ + '자만' : '') + ']\n' + text.slice(0, CS_REV_MAX_) }], 6000, 'low', { kind: '검토서 심사', caseId: caseId, caseName: String(c.사건명 || ''), team: og_nm_('review') });
  var list = null;
  if (r && !r.error) { var t = String(caseProcAiText_(r.json) || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); try { list = JSON.parse(t.slice(a, b + 1)).짚음; } catch (e) { list = null; } }
  if (!Array.isArray(list)) { job.csr = { err: String((r && r.error) || '답을 읽지 못함').slice(0, 80) }; return ''; }
  var rv = cs_flat_(text), sf = cs_flat_(src), has = function (h, q) { q = cs_flat_(q); return q.length >= 6 && h.indexOf(q) >= 0; };
  var good = list.filter(function (x) {
    if (!x || !/^(사실|이미있음|빠짐|논리)$/.test(x.갈래)) return false;
    return x.갈래 === '빠짐' ? has(sf, x.자료) : x.갈래 === '논리' ? has(rv, x.검토서) && has(rv, x.자료) && cs_flat_(x.검토서) !== cs_flat_(x.자료) : has(rv, x.검토서) && has(sf, x.자료);
  }).slice(0, 5);
  job.csr = { n: good.length, cut: list.length - good.length, file: f.name };
  caseProcPatch_(caseId, function (s2) { var m = s2.csr || {}; delete m[f.id]; m[f.id] = { h: hs.slice(0, 600), at: caseProcNow_() }; Object.keys(m).slice(0, -CS_REV_KEEP_).forEach(function (k) { delete m[k]; }); s2.csr = m; });
  if (!good.length) return '';
  var lines = good.map(function (x, i) { return (i + 1) + '. [' + x.갈래 + '] ' + (x.갈래 === '빠짐' ? '' : '검토서 「' + String(x.검토서).slice(0, 160) + '」 ↔ ') + '자료 「' + String(x.자료).slice(0, 200) + '」 — ' + String(x.까닭 || '').slice(0, 200); }).join('\n');
  if ((job.round || 0) + 4 >= (job.maxRounds || 0)) { job.csr.left = good.map(function (x) { return String(x.까닭 || x.자료).slice(0, 100); }).join(' / '); return ''; } // 고칠 단계가 없으면 세무사님께 그대로 보인다
  job.csr.sent = 1;
  return '[' + og_nm_('review') + ' → 담당자 — GAS 자동, 넥스만 보는 줄] 「' + f.name + '」에서 어긋난 것 ' + good.length + '가지다. 양쪽 글은 GAS가 원문에 있는지 대조했다.\n' + lines
    + '\n하나씩 자료와 맞대어, 맞으면 edit_drive_file로 그 자리만 고치고(장부도 틀렸으면 함께) 틀린 지적이면 그대로 둔다. 새로 넓게 찾지 않는다. '
    + (job.kind === 'order' ? '고친 뒤 work_order do=report로 결과 전체를 다시 보고한다.' : '고친 뒤 처음 하려던 답을 다시 쓴다(이 심사 이야기는 결론이 바뀐 때만 한 줄).');
}
function cs_line_(job) { var a = cs_line1_(job), g = (job && job.kind !== 'order' && job.gdl) || []; return [a].concat(g.length ? ['제미나이 ' + g.join(' · ')] : []).filter(Boolean).join(' / '); }
function cs_line1_(job) {
  var r = job && job.csr; if (!r || r.skip) return '';
  if (r.err) return '심사 못 함(' + r.err + ')';
  return !r.n ? '심사 — 어긋난 것 없음' : r.left ? '심사가 짚은 ' + r.n + '가지를 고치지 못함: ' + r.left : '심사가 짚은 ' + r.n + '가지를 담당자가 다시 봄';
}
// 사건에서 떼어 맡긴 일이 끝나면 그 사건 대화로 결과를 돌려준다 — 담당자가 다음 차례에 이어 읽는다(0원)
function cs_back_(o) {
  if (!o || !o.caseId || !/^(확인 기다림|막힘)$/.test(o.status)) return;
  var c = akReadCase_(o.caseId); if (!c) return;
  cpNexChatNote_(c, (o.status === '막힘' ? '못 함 — ' + o.why : o.result) + (o.files ? '\n파일: ' + o.files : ''), o.team + ' 보고 ' + o.id);
}

// ---------- 사건 담당 일지 — 업무지시 장부의 「사건담당」 시트 [2026-12-31] ----------
//  세무사님이 사건 창에서 바로 시키신 일은 지휘라인에 따로 보고하지 않는다(이미 시키신 분이 결과를 보셨다). 일이 끝나면 GAS가 한 줄 적고(0원), 주간보고 통계와 총괄실장 「사흘」 점검이 이것을 읽는다
//  세무사님 「사건팀의 주간보고에 통계가 들어가야 하잖아」
var CS_LOG_ = '사건담당', CS_MOVE_ = '담당 바꿈';
var CS_LOG_HEAD_ = ['때', '팀', '사건', '사건명', '갈래', '말씀', '일함', '결과', '검토서', '심사', '쓴 돈(원)', '비고', '올림'], CS_LOG_KEYS_ = ['at', 'team', 'caseId', 'name', 'kind', 'text', 'work', 'end', 'doc', 'rev', 'won', 'note', 'up'];
function cs_sheet_(make) {
  var b = or_book_(false); if (!b) return null;
  var sh = b.ss.getSheetByName(CS_LOG_);
  if (!sh && make) {
    try { sh = b.ss.insertSheet(CS_LOG_, 1); } catch (e) { sh = b.ss.getSheetByName(CS_LOG_); if (!sh) throw e; } // 그사이 다른 실행이 만들었으면 그것을
    if (sh.getLastRow() < 1) { sh.appendRow(CS_LOG_HEAD_); sh.setFrozenRows(1); }
  }
  return sh;
}
function cs_logAdd_(v) {
  try {
    var sh = cs_sheet_(true); if (!sh) return false;
    v = Object.assign({}, v, { at: or_now_() });
    sh.appendRow(CS_LOG_KEYS_.map(function (k) { return "'" + String(v[k] == null ? '' : v[k]).replace(/\s+/g, ' ').trim().slice(0, 300); }));
    return true;
  } catch (e) {
    console.error('사건 담당 일지 못 적음: ' + e.message);
    try { awNoticeAdd_('사건 담당 일지', '사건 담당 일지를 적지 못함 — 주간 통계에서 빠집니다(' + e.message + ')', String(v.caseId || ''), '', false); } catch (e2) {}
    return false;
  }
}
function cs_logRead_() { // 못 읽으면 오류를 그대로 — 부르는 쪽이 「없음」과 가른다
  var sh = cs_sheet_(false), n = sh ? sh.getLastRow() : 0; if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, CS_LOG_HEAD_.length).getDisplayValues().map(function (r, i) { var o = { row: i + 2 }; CS_LOG_KEYS_.forEach(function (k, j) { o[k] = String(r[j] == null ? '' : r[j]).replace(/^'/, '').trim(); }); o.won = +o.won || 0; return o; });
}
// 일감이 끝날 때(NexJob.js nxJob_end_) — 사건에 이어진 말씀·이어 하기만. 업무지시는 제 장부에 이미 있다
function cs_log_(job) {
  if (!job || job.csLog || job.kind === 'order' || job.status === 'run') return;
  var caseId = nxJob_caseId_(job); if (!caseId) return;
  job.csLog = 1;
  var did = job.did || {}, r = job.csr || {}, al = job.alert || {}, reply = String((job.gate && job.gate.raw) || job.reply || '').trim(), lc = job.base.context.linkedCase;
  var end = job.status === 'error' ? '멈춤' : job.status === 'stopped' ? '그만두심' : (al.k ? al.k === '여쭘' : /[?？][\s*)」]*$/.test(reply)) ? '여쭘' : '끝남';
  cs_logAdd_({ team: cs_teamOf_(caseId), caseId: caseId, name: lc.name, kind: job.kind === 'follow' ? '서류·글' : '직접', text: caseProcAiMask_(String(job.q || '')), work: did.save || did.work ? '일' : '', end: end,
    doc: r.file || '', rev: r.err ? '못 함' : r.skip || r.n == null ? '' : r.n, won: Math.round(((job.usage && +job.usage.usd) || 0) * CASEPROC_AI_KRW_), note: job.status === 'error' ? job.error : '' });
  if (job.kind === 'follow') nfQDone_(caseId, job); // 함께 맡긴 물음 가운데 남은 것은 세무사님 차례로
}
// 팀마다 한 주 통계 — 맡은 사건은 작업관리에서 지금 세고, 한 일은 일지에서 센다
function cs_week_(from, to) {
  var by = {}, out = { by: by, all: null, none: 0, err: '' }, inWk = function (s) { s = String(s || '').slice(0, 10); return s >= from && s <= to; };
  var zero = function () { return { cases: 0, isNew: 0, closed: 0, due: 0, moved: 0, direct: 0, ask: 0, follow: 0, docs: 0, rev: 0, hits: 0, noRev: 0, wait: 0, stuck: 0, items: [] }; };
  var T = function (nm) { return by[nm] || (by[nm] = zero()); }, set = {}, rows = [], next = Utilities.formatDate(new Date(Date.parse(to + 'T12:00:00+09:00') + 7 * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  try { rows = cs_logRead_(); } catch (e) { out.err = '사건 담당 일지를 읽지 못함(' + e.message + ')'; }
  rows.forEach(function (o) { if (o.kind === CS_MOVE_) set[o.caseId] = o.team; });
  try {
    var g = work_getCases({}), ws = g && g.getContent ? JSON.parse(g.getContent()) : g; if (!ws || !Array.isArray(ws.cases)) throw new Error((ws && (ws.error || ws.message)) || '목록 없음');
    ws.cases.forEach(function (c) {
      if (!c || !c.id || awVirtual_(c)) return;
      var st = String(c.상태 || ''), nm = set[c.id] || cs_auto_(c), open = !/완료|취소/.test(st), dl = String(c.법정일 || '').slice(0, 10);
      if (!nm) { if (open) out.none++; return; }
      if (open) { var x = T(nm); x.cases++; if (dl > to && dl <= next) x.due++; }
      if (st !== '취소' && inWk(c.의뢰일)) T(nm).isNew++;
      if (st === '완료' && inWk(dl)) T(nm).closed++; // 완료하면 법정일 칸이 완료일로 바뀐다(work_updateCase)
    });
  } catch (e) { out.err += (out.err ? ' · ' : '') + '작업관리를 읽지 못함(' + e.message + ')'; }
  var seen = {};
  rows.forEach(function (o) {
    if (o.kind === CS_MOVE_ || !inWk(o.at)) return;
    var x = T(o.team || '담당 없음'), work = o.kind === '서류·글' || o.work || o.end === '멈춤';
    if (o.kind === '서류·글') x.follow++; else if (work) x.direct++; else x.ask++;
    if (!work) return;
    var k = (o.team || '') + '|' + o.caseId; if (!seen[k]) { seen[k] = 1; x.moved++; }
    if (o.doc) x.docs++;
    if (o.rev === '못 함') x.noRev++; else if (o.rev !== '') { x.rev++; x.hits += +o.rev || 0; }
    if (o.end === '여쭘') x.wait++; if (o.end === '멈춤') x.stuck++;
    x.items.push({ at: o.at, name: o.name, kind: o.kind, text: o.text, end: o.end, rev: o.rev, won: o.won, note: o.note });
  });
  var all = zero(); delete all.items;
  Object.keys(by).forEach(function (nm) { var x = by[nm]; Object.keys(all).forEach(function (k) { all[k] += x[k]; }); x.more = Math.max(0, x.items.length - 60); x.items = x.items.slice(-60); });
  out.all = all;
  return out;
}
function cs_cnt_(x) {
  var p = ['맡은 사건 ' + x.cases + (x.isNew ? '(새로 ' + x.isNew + ')' : ''), '움직인 사건 ' + x.moved, '직접 지시 ' + x.direct, '서류·고객 글 ' + x.follow];
  if (x.ask) p.push('묻고 답함 ' + x.ask);
  if (x.docs) p.push('검토서 ' + x.docs + '(심사 ' + x.rev + ', 짚은 것 ' + x.hits + (x.noRev ? ', 심사 못 함 ' + x.noRev : '') + ')');
  if (x.closed) p.push('끝낸 사건 ' + x.closed);
  if (x.wait) p.push('여쭘 ' + x.wait);
  if (x.stuck) p.push('멈춤 ' + x.stuck);
  if (x.due) p.push('다음 주 기한 ' + x.due);
  return p.join(' · ');
}
function cs_weekText_(r, teams) { // 텔레그램 글 — 고객 이름 없이 수만
  var c = r.cs, on = teams.filter(function (t) { return t.cs; }), out = ['', '■ 사건 담당']; if (!c) return [];
  if (c.err) out.push('· ⚠ ' + c.err);
  on.forEach(function (t) { out.push('· ' + t.name + ': ' + cs_cnt_(t.cs)); });
  if (on.length > 1) out.push('· 합계: ' + cs_cnt_(c.all));
  if (c.none) out.push('· 담당을 정하지 못한 진행 사건 ' + c.none + '건');
  if (out.length === 2) out.push('· 없음');
  return out;
}
// 사흘 넘게 멈춘 채인 사건 일 — 그 뒤 같은 사건에서 끝낸 일이 있으면 풀린 것으로 본다. 두 주가 지난 것은 올리지 않는다
function cs_stale_() {
  try {
    var rows = cs_logRead_(), last = {}; rows.forEach(function (o) { if (o.kind !== CS_MOVE_) last[o.caseId] = o; });
    return Object.keys(last).map(function (k) { return last[k]; }).filter(function (o) { var d = Date.now() - or_ms_(o.at); return o.end === '멈춤' && !o.up && d > 3 * 86400000 && d < 14 * 86400000; }).slice(0, 10);
  } catch (e) { console.error('사건 담당 일지 못 읽음: ' + e.message); return []; }
}
function cs_staleMark_(l, id) {
  if (!l.length) return;
  try { var sh = cs_sheet_(false), col = CS_LOG_KEYS_.indexOf('up') + 1; l.forEach(function (o) { sh.getRange(o.row, col, 1, 1).setValues([["'" + id]]); }); } catch (e) { console.error(og_nm_('chief') + '에게 올린 표시 못 함: ' + e.message); }
}

// ═══════════════════════════════════════════════════════════════
// 받기 → 일하기 → 지시하신 자리로 → 답은 그 팀에 [2026-12-31 총괄실장 일원화]
//  세무사님 「원래대로 총괄팀장으로 일원화하고 총괄팀장은 저가ai를 사용하고, ai가 필요한 기능은 판단팀이나 조정팀으로 넘기면 되지 않나?」 → 「계획서대로 만들기」
//   ① 사건 없는 말씀은 총괄실장(GAS+싼 넥스)이 받아 원문 그대로 맡긴다 ② 결과와 여쭐 것은 GAS가 지시하신 자리로 돌려준다 ③ 그 자리의 답은 일하던 팀에 이어진다
//   ④ 막힌 까닭으로 갈 곳을 가른다: 답·서류 → 세무사님, 도구 → 혁신실, 엇갈림·정함 → 조정팀 ⑤ 정한 것은 일로 이어진다. 같은 일은 한 번만 정하고 또 막히면 세무사님께
//  접수를 끄려면 스크립트 속성 NX_DESK = 끄기 (예전처럼 넥스가 바로 받는다)
// ═══════════════════════════════════════════════════════════════
var OR_WHY_K_ = ['답', '서류', '도구', '엇갈림', '정함'], OR_ONE_ = '막힌 일 하나를 푸는 방법';
var OR_OK_RE_ = /^(응|어|네|예|넵|그래|그래라|그대로|그대로\s*(해|하라|해라|맡겨|진행)?|좋다|좋아|좋습니다|오케이|ok|ㅇㅋ|ㅇㅇ|ㅇ|승인|확인|확인했다|봤음|봤다|봤어|알았다|알겠다|알았어|고맙다|고마워|수고했다|수고)[\s.!~]*$/i;
function or_whyKind_(why) {
  var m = /^\[(답|서류|도구|엇갈림|정함)\]/.exec(String(why || '')); if (m) return m[1];
  why = String(why || '');
  if (/^일하다 멈췄|^이틀 넘게|^하던 일감이|^시작/.test(why)) return '답'; // 일감이 멎은 것 — 다시 시키시면 된다
  return /엇갈|서로 다르|어긋/.test(why) ? '엇갈림' : /도구.{0,12}(없|안 |고장|오류|실패|막)|열리지 않|권한이 없/.test(why) ? '도구' : /서류.{0,14}(없|필요|받아|빠)/.test(why) ? '서류' : '답';
}
function or_waitIds_(o) { return /^plan:/.test(o.wait || '') ? [] : String(o.wait || '').match(/지시-\d+/g) || []; }
function or_isWait_(x, y) { return y.status !== '끝' && y.status !== '거둠' && y.status !== '확인 기다림' && or_waitIds_(x).indexOf(y.id) >= 0; }
function or_byId_(id) { var b = or_book_(false); return b ? or_find_(or_read_(b.sh), id) : null; }
// 지시한 곳 — conv:<대화>  ·  tg:<봇 주제>:<대화>
function or_srcOf_(body) {
  var cv = String((body && body.costMeta && body.costMeta.convId) || (body && body.convId) || ''), tg = body && body.tg;
  return tg && !tg.auto ? 'tg:' + String(tg.thread || '') + ':' + cv : cv ? 'conv:' + cv : '';
}
function or_from_(o) {
  var first = String(o.log || '').split('\n')[0];
  if (o.par) return o.par + (or_isAsk_(o) ? OR_ASK_LOG_ : '에서 나눔');
  if (first.indexOf(OR_ESC_LOG_) >= 0) return 'GAS가 올림';
  if (or_isAudit_(o)) return og_nm_('hr');
  if (oc_isClock_(o)) return '매뉴얼의 때';
  if (first.indexOf(OR_SEAT_LOG_) >= 0) return '사건 담당자';
  return /^tg:/.test(o.src) ? '넥스 봇' : /^conv:/.test(o.src) ? '넥스 창' : '화면·장부';
}

// ---------- 끝났거나 막힌 뒤 — 모든 길(넥스·클로드 앱·제미니·붙여 넣기)이 이 문으로 ----------
function or_after_(o) {
  if (!o || !o.id) return;
  try { if (o.status === '막힘') or_stuck_(o); else if (o.status === '확인 기다림') or_done_(o); }
  catch (e) { console.error('업무지시 돌려주기 실패 ' + o.id + ': ' + (e && e.message || e)); }
}
function or_done_(o) {
  or_hrAudit_(o);
  if (/^plan:/.test(o.wait) && or_isChief_(o.team)) return or_splitGo_(o, false);
  var gas = String(o.log).split('\n')[0].indexOf(OR_ESC_LOG_) >= 0;
  if (gas) { // 올린 일 가운데 풀지 못한 것은 의견을 붙여 세무사님께
    var b = or_book_(false), left = b ? or_read_(b.sh).filter(function (x) { return x.status === '막힘' && x.log.indexOf('에 올림(' + o.id + ')') >= 0 && !/^(답|서류)$/.test(or_whyKind_(x.why)); }) : [];
    left.forEach(function (x) { var r = or_set_(x.id, null, function (y) { if (y.status !== '막힘') return false; y.why = '[답] ' + y.why.replace(/^\[[^\]]+\]\s*/, '') + '\n' + o.team + ' 의견: ' + o.result.slice(0, 900); or_log_(y, '세무사님께 여쭘'); }); if (r && r.success) or_owner_(r.row); });
    if (o.out.indexOf(OR_ONE_) >= 0) { or_close_(o, '정한 대로 이어 감'); return; }
  }
  if (o.par) { or_close_(o, o.par + '로 올림'); if (or_isAsk_(o)) or_kick_(); else or_join_(o.par); return; }
  or_return_(o); cs_back_(o);
  if (o.caseId && String(o.log).split('\n')[0].indexOf(OR_SEAT_LOG_) >= 0) nfPut_(o.caseId, function (e) { e.od = (e.od || []).filter(function (x) { return x !== o.id; }).concat([o.id]).slice(-10); }); // 담당자가 맡긴 일 — 결과를 받아 담당자가 이어 한다(NexFollow.js)
}
function or_close_(o, why) { or_set_(o.id, null, function (x) { if (x.status !== '확인 기다림') return false; x.status = '끝'; or_log_(x, why); }); }
function or_stuck_(o) {
  var k = or_whyKind_(o.why), asked = OR_UP_RE_.test(o.log) || String(o.log).split('\n')[0].indexOf(OR_ESC_LOG_) >= 0; // 한 번 정한 일이 또 막히면 세무사님께
  var to = asked ? '' : k === '도구' ? or_ready_(og_nm_('innov')) : k === '엇갈림' || k === '정함' ? or_coord_() : '';
  if (!to || to === o.team || or_isChief_(o.team)) return or_owner_(o);
  if (o.pri !== '보통' || (o.due && o.due <= or_day_(1))) { if (!or_up_([o], to)) or_owner_(o); } // 급하면 바로, 아니면 하루 한 번 모아(or_escalate_)
}
function or_owner_(o) { if (!/^tg:/.test(o.src)) or_alert_(o); or_return_(o); cs_back_(o); }
// 막힌 일을 조정팀·혁신실에. 올린 지시 번호를 돌려준다
function or_up_(l, to, cl, late) { // late = 기한만 넘긴 지시
  var one = l.length === 1 && !(cl || []).length, o = l[0], line = function (x) { return '- ' + x.id + ' ' + x.team + ' · ' + x.status + ' · 기한 ' + x.due + ' · ' + x.text.slice(0, one ? 1500 : 160) + (x.why ? '\n  막힌 까닭: ' + x.why.slice(0, one ? 1500 : 300) : '') + (one && x.result ? '\n  지금까지 한 것: ' + x.result.slice(0, 4000) : ''); };
  var r = or_add_({ from: 'gas', team: to, pri: one ? o.pri : '보통', due: one && !late ? o.due : '', kind: 'answer', src: one ? o.src : '', caseId: one ? o.caseId : '', out: late ? '지시마다 새 기한과 까닭, 또는 대표께 여쭐 것' : one ? OR_ONE_ : '지시마다 정한 것 또는 대표께 여쭐 것',
    text: (late ? '기한을 사흘 넘긴 지시 ' + l.length + '건이다. 하나씩 어디까지 됐는지 보고 work_order do=due로 새 기한을 정한다. 바꾸지 못하는 기한과 까닭을 모르는 것은 대표께 여쭐 것으로 적는다. 일의 내용은 정하지 않는다.' : '안 풀린 일 ' + (l.length + (cl || []).length) + '건이다. ' + (to === og_nm_('innov') ? '도구가 왜 안 되는지 찾고 돌아갈 길을 적는다.' : '서류로 가려지는 것은 정하고, 나머지는 대표께 여쭐 것을 후보와 함께 적는다.') + ' 하나씩 settle에 넣는다.') + '\n' + l.map(line).concat((cl || []).map(function (x) { return '- 사건 담당 ' + (x.team || '없음') + ' · ' + x.name + '(사건 ' + x.caseId + ') · 도중에 멈춤 ' + x.at + ' · ' + x.text.slice(0, 120) + ' · ' + x.note.slice(0, 120); })).join('\n') });
  if (!r.success || r.dup) return '';
  l.forEach(function (x) { or_set_(x.id, null, function (y) { if (!or_isOpen_(y)) return false; or_log_(y, to + '에 올림(' + r.row.id + ')'); }); });
  return r.row.id;
}
// 조정팀·혁신실이 정한 것 → 그 팀이 이어 하거나, 세무사님께
function or_settle_(list, mine) {
  var out = [];
  (Array.isArray(list) ? list : []).slice(0, 20).forEach(function (s) {
    var o = s && or_byId_(s.id), text = String((s && s.text) || '').trim(), no = function (t) { out.push(String((s && s.id) || '') + ': ' + t); };
    if (!o || o.status !== '막힘' || o.log.indexOf('에 올림(' + mine.id + ')') < 0) return no('올라온 막힌 일이 아니거나 이미 풀렸다');
    if (!text || !s.why) return no('text와 why를 적는다');
    if (s.how === '이어하기') {
      if (/^(답|서류)$/.test(or_whyKind_(o.why))) return no('대표의 답이나 서류를 기다리는 일이다 — 여쭘으로');
      var r = or_again_(o.id, text + ' (근거: ' + String(s.why).slice(0, 500) + ')', mine.team);
      if (r.success) or_deleAdd_({ step: or_isChief_(mine.team) ? mine.team : '직속실장', seat: mine.team, kind: '막힌 일 풀기', what: o.id + ' ' + text, why: s.why, caseId: o.caseId, order: mine.id });
      return no(r.success ? '이어 하게 함' : r.message);
    }
    var q = or_set_(o.id, null, function (y) { if (y.status !== '막힘') return false; y.why = '[답] ' + text.slice(0, 1800); or_log_(y, mine.team + ' — 세무사님께 여쭘'); });
    if (q && q.success) or_owner_(q.row);
    no(q && q.success ? '세무사님께 여쭘' : '그사이 바뀌었다');
  });
  return out;
}

// ---------- 지시하신 자리로 ----------
function or_caseConv_(o) { if (!o.caseId) return ''; try { var l = ai_convReadIndex_(ai_convFolder_()).list.filter(function (e) { return e && String(e.caseId || '') === o.caseId; }).sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); }); return l.length ? l[0].id : ''; } catch (e) { return ''; } }
function or_say_(o, max) {
  var ask = o.status === '막힘', t = String(o.text).split('\n')[0].slice(0, 60), body = String(ask ? o.why.replace(/^\[[^\]]{1,6}\]\s*/, '') : o.result).trim();
  if (o.caseId && !ask) body = body.split('\n').filter(function (x) { return x.trim(); })[0] || ''; // 사건 일은 한 줄만 — 전문은 사건 대화에
  if (body.length > max) body = body.slice(0, max) + ' …(「오늘」 화면 「맡긴 일」에서 이어 보기)';
  return (ask ? '❓ ' : '✅ ') + o.team + (ask ? '이 여쭙니다' : ' 결과') + ' (' + o.id + (o.caseId ? ', ' + or_caseName_(o.caseId) : '') + ')\n맡기신 말씀: ' + t + '\n\n' + body + (!ask && o.files ? '\n파일: ' + o.files.split('\n').slice(0, 5).join('\n') : '') + (o.caseId && !ask ? '\n자세한 것은 그 사건 대화에 있습니다.' : '');
}
function or_return_(o) {
  var m = /^(conv|tg):(?:([^:]*):)?(.*)$/.exec(o.src || ''); if (!m) return;
  var cv = m[1] === 'conv' ? o.src.slice(5) : m[3];
  if (cv && !(o.caseId && cv === or_caseConv_(o))) { // 사건 대화에서 맡기신 것은 cs_back_이 넣는다
    try {
      var ld = ai_convLoad({ id: cv }), conv = ld && ld.conversation;
      if (conv) ai_convSave({ bg: true, conversation: Object.assign({}, conv, { messages: (conv.messages || []).concat([{ role: 'assistant', content: or_say_(o, 6000), order: o.id, preread: true }]), baseUpdatedAt: '' }) });
    } catch (e) { console.error('맡긴 일을 대화에 못 돌려줌 ' + o.id + ': ' + (e && e.message || e)); }
  }
  if (m[1] === 'tg') tg_send_(or_say_(o, 1500) + (o.status === '막힘' ? '\n\n이 글에 「답장」하시면 그 팀이 이어서 합니다.' : ''), { thread: m[2], money: true, buttons: [[tg_openBtn_(o.caseId || '')]] });
}
// 세무사님의 답 — 화면 「답하기」·봇 「답장」·접수 자리. 0원
function or_answer_(id, text) {
  text = String(text || '').trim(); if (!text) return { success: false, message: '답이 비어 있습니다.' };
  var o = or_byId_(id), yes = OR_OK_RE_.test(text); if (!o) return { success: false, message: '그 지시를 찾지 못했습니다.' };
  if (o.status === '받음' || o.status === '하는 중') return { success: false, message: o.team + '이 지금 하는 중입니다(' + o.id + '). 끝나면 알려 드립니다.' };
  if (o.status === '거둠') return { success: false, message: '거두신 지시입니다(' + o.id + ').' };
  if (yes && (o.status === '확인 기다림' || o.status === '끝')) { if (o.status === '확인 기다림') or_seen_(o.id); return { success: true, row: o, message: '보신 것으로 적었습니다(' + o.id + ').' }; }
  if (yes && o.status === '막힘' && /^plan:/.test(o.wait)) { or_splitGo_(o, true); return { success: true, row: o, message: '나눈 대로 맡겼습니다(' + o.id + ').' }; }
  var r = or_again_(o.id, text); if (r.success) r.message = o.team + '에 전했습니다(' + o.id + '). 이어서 합니다.';
  return r;
}

// ---------- 큰일 나누기·한 장으로 묶기 ----------
var OR_JOIN_ = '한 장으로 묶은 답', OR_SPLIT_ASK_ = 4;
function or_splitBad_(sp, mine) {
  if (!Array.isArray(sp) || !sp.length) return '';
  if (!or_isChief_(mine.team)) return '일을 나누는 것은 ' + og_nm_('coord') + '만 한다';
  var me = or_byId_(mine.id); if (me && me.par) return '나눈 일을 또 나누지 않는다';
  if (sp.length < 2 || sp.length > 10) return 'split은 두 팀에서 열 팀까지';
  var seen = [];
  for (var i = 0; i < sp.length; i++) {
    var x = sp[i] || {}, t = or_ready_(x.team), af = [].concat(x.after || []);
    if (!t || or_isChief_(t) || t === og_nm_('judge')) return '맡길 수 없는 팀: ' + String(x.team || '');
    if (String(x.text || '').trim().length < 5) return t + '이 할 몫(text)을 적는다';
    if (af.some(function (a) { return seen.indexOf(String(a)) < 0; })) return 'after에는 split에서 앞에 적은 팀만 넣는다(' + t + ')';
    seen.push(t);
  }
  return '';
}
function or_splitGo_(o, okd) {
  var pl = []; try { pl = JSON.parse(String(o.wait).slice(5)); } catch (e) { pl = []; }
  var tms = pl.map(function (x) { return x.team; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
  if (!pl.length || (!okd && tms.length >= OR_SPLIT_ASK_)) {
    var q = or_set_(o.id, null, function (x) { x.status = '막힘'; x.job = ''; if (!pl.length) x.wait = ''; x.why = !pl.length ? '[답] 나눈 안을 읽지 못했습니다' : '[답] ' + tms.length + '팀에 나누는 일이라 먼저 보여 드립니다.\n' + pl.map(function (p, i) { return (i + 1) + '. ' + p.team + (p.lead ? '(이끄는 팀)' : '') + ' — ' + String(p.text).slice(0, 200) + ([].concat(p.after || []).length ? ' · ' + [].concat(p.after).join(', ') + ' 뒤에' : ''); }).join('\n') + '\n「그대로」라고 하시면 맡깁니다. 고치실 것이 있으면 적어 주세요.'; or_log_(x, '나눈 안을 여쭘'); });
    if (q && q.success) or_owner_(q.row); return;
  }
  var r = or_edit_(false, function (rows, b) {
    var p = or_find_(rows, o.id); if (!p || !/^plan:/.test(p.wait) || !/^(확인 기다림|막힘)$/.test(p.status)) return { skipped: true };
    var ids = {};
    pl.forEach(function (x) {
      var k = { id: or_nextId_(rows), at: or_now_(), text: String(x.text).trim().slice(0, 4000), team: x.team, help: '', out: or_out_(x.text, x.out), due: p.due, pri: p.pri, status: '받음', result: '', files: '', why: '', caseId: p.caseId, job: '', log: '', src: p.src, par: p.id, wait: [].concat(x.after || []).map(function (a) { return ids[a]; }).join(' ') };
      or_log_(k, '받음 — ' + p.id + '에서 나눔' + (x.lead ? ' · 이끄는 팀' : '')); ids[x.team] = k.id; rows.push(k); or_put_(b.sh, k);
    });
    p.wait = ''; p.why = ''; p.status = '하는 중'; p.job = or_wayJob_('sub', p); or_log_(p, pl.length + '개로 나눠 맡김'); or_put_(b.sh, p);
    return { success: true };
  });
  if (r && r.success) or_go_();
}
function or_join_(pid) {
  var b = or_book_(false), rows = b ? or_read_(b.sh) : [], p = or_find_(rows, pid); if (!p || or_jobWay_(p.job) !== 'sub') return;
  var kids = rows.filter(function (o) { return o.par === p.id && o.log.split('\n')[0].indexOf(p.id + '에서 나눔') >= 0; }), sum = rows.filter(function (o) { return o.par === p.id && kids.indexOf(o) < 0; })[0];
  var open = function (o) { return or_isOpen_(o) && o.status !== '확인 기다림'; };
  if (kids.some(open) || (sum && open(sum))) return;
  var done = kids.filter(function (o) { return o.status !== '거둠'; }), seat = p.log.split('\n')[0].indexOf(OR_SEAT_LOG_) >= 0, fin = sum && sum.status !== '거둠' ? sum : done.length === 1 ? done[0] : null;
  if (!done.length) { var z = or_set_(p.id, p.job, function (o) { o.status = '막힘'; o.job = ''; o.why = '[답] 나눈 일이 모두 거두어졌습니다'; or_log_(o, '막힘'); }); if (z && z.success) or_owner_(z.row); return; }
  // [2026-12-31] 이끄는 팀이 나머지 결과를 모두 받아 마지막에 했으면 그것이 묶은 한 장이다 — 또 묶지 않는다(같은 일에 두 번 돈이 듦)
  var ld = done.filter(function (o) { return o.log.indexOf('이끄는 팀') >= 0; })[0]; if (!fin && !seat && ld && done.every(function (o) { return o === ld || ld.wait.split(' ').indexOf(o.id) >= 0; })) fin = ld;
  if (fin || seat || sum) { // 담당자가 맡긴 큰일은 담당자가 묶는다
    var res = fin ? fin.result : done.map(function (o) { return '[' + o.team + ']\n' + o.result.slice(0, 6000); }).join('\n\n');
    var r = or_set_(p.id, p.job, function (o) { o.status = '확인 기다림'; o.job = ''; o.result = res.slice(0, 40000); o.files = (fin && fin.files ? [fin] : done).map(function (x) { return x.files; }).filter(Boolean).join('\n').slice(0, 2000); or_log_(o, '나눈 일이 모두 끝남'); });
    if (r && r.success) or_after_(r.row); return;
  }
  var lead = done.filter(function (o) { return o.log.indexOf('이끄는 팀') >= 0; })[0] || done[0], team = or_ready_(p.caseId ? cs_teamOf_(p.caseId) : '') || lead.team;
  var m = or_edit_(false, function (rs, bk) {
    if (rs.some(function (o) { return o.par === p.id && o.log.indexOf(OR_JOIN_) >= 0; })) return { skipped: true };
    var k = { id: or_nextId_(rs), at: or_now_(), text: '여러 팀이 낸 결과를 대표의 말씀에 대한 답 한 장으로 묶는다. 결론부터 적고, 서로 다른 곳은 서류로 확인해 맞추고, 남은 것은 여쭐 것으로 적는다. 숫자와 조문은 받은 글 그대로 옮긴다.', team: team, help: '', out: or_out_(p.text, OR_JOIN_, /^파일/.test(p.out) ? 'file' : 'answer'), due: p.due, pri: p.pri, status: '받음', result: '', files: '', why: '', caseId: p.caseId, job: '', log: '', src: p.src, par: p.id, wait: done.map(function (o) { return o.id; }).join(' ') };
    or_log_(k, '받음 — ' + OR_JOIN_ + ' 만들기'); rs.push(k); or_put_(bk.sh, k); return { success: true };
  });
  if (m && m.success) or_go_();
}
function or_dropKids_(id) {
  var b = or_book_(false); if (!b) return;
  or_read_(b.sh).filter(function (o) { return o.par === id && or_isOpen_(o); }).forEach(function (o) { var old = o.job, r = or_set_(o.id, null, function (x) { if (!or_isOpen_(x)) return false; x.status = '거둠'; x.job = ''; or_log_(x, '윗일을 거두심'); }); if (r && r.success) { or_stopJob_(old); gd_drop_(o.id); } });
}

// ---------- 총괄실장 접수 — 사건 없는 말씀 ----------
var OR_DESK_TOOLS_ = 'work_order job_lookup job_open_screen screen_action lookup_calendar_events lookup_google_tasks add_google_task search_emails list_work_cases list_clients list_consult_logs list_drive_folder read_drive_file search_drive_text remember_fact followup_note case_link report_capability_gap web_search web_fetch';
var OR_LAW_RE_ = /(양도소득세|양도세|증여세|상속세|취득세|재산세|종합소득세|종소세|종부세|법인세|부가가치세|부가세|세법|시행령|시행규칙|판례|예규|조문|§|비과세|감면|공제|과세|세율|세액|절세|불복|경정청구|가업승계|명의신탁|특수관계|평가액|법정상속분|유류분|부담부증여|이월과세|양도차익|중과|다주택|조정\s*대상|1세대|2주택|장기\s*보유|거주\s*요건|보유\s*기간|주택\s*수|기준시가)/;
var OR_ASK_RE_ = /[?？]\s*$|(뭐|무엇|무슨|누구|누가|어떤|어떻게|왜|언제|어디|몇|얼마)|(인가|는가|나요|까요|습니까|있나|있어|했나|됐나|되나|하나|인지)\s*[.!~]*$/;
var OR_DO_RE_ = /(시켜|시키|맡겨|맡기|하라고|하도록|부탁|전해|(해|하|써|적어|만들어|묶어|골라|고쳐|바꿔|올려|뽑아|찾아|봐|보아|모아|나눠|챙겨|준비해|정리해|점검해|검토해|작성해|처리해|진행해)\s*(라|줘|주라|주세요|주십시오|둬|놔|세요)|(하|만들|쓰|찾|고치|바꾸)(시오|세요))\s*[.!~]*$/;
var OR_HI_RE_ = /^(안녕|안녕하세요|안녕하십니까|하이|hi|hello|좋은\s*(아침|저녁|오후)(이다|이야|입니다)?|반갑다|반가워|고마워|고맙다|고맙습니다|감사|감사합니다|수고|수고했다|수고했어|수고하셨습니다|잘했다|잘했어|굿)[\s.!~^ㅎㅋ]*$/i;
// 시키시는 말씀인가 — 「보내지는 마라」처럼 덧붙이신 말은 떼고 본다. 먼저 물어보고 하라는 말씀은 넥스가 여쭙는다(0원 길이 아님)
var OR_NOT_RE_ = /(지(는|도|를)?\s*(마|마라|말라|말아라|말아|마세요|마시오|말\s*것|말아\s*(줘|주라|주세요))|금지)$/;
function or_isDo_(t) { var s = String(t || '').split(/[.!~\n]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x && !OR_NOT_RE_.test(x); }); return !!s.length && OR_DO_RE_.test(s[s.length - 1]) && !/(나에게|나한테|내게|저에게|먼저)\s*(물어|묻고|여쭤|여쭙|확인\s*받)/.test(t); }
var OR_LAWDO_RE_ = /(법령|원문|조문|예규|판례|해석례|시행령|시행규칙|부칙|연혁)/;
function or_deskOff_() { try { return String(or_props_().getProperty('NX_DESK') || '') === '끄기'; } catch (e) { return false; } }
function or_msgText_(m) { return !m ? '' : typeof m.content === 'string' ? m.content : (Array.isArray(m.content) ? m.content : []).map(function (b) { return b && b.type === 'text' ? b.text : ''; }).join('\n'); }
// 접수 넥스가 적은 글이 하신 말씀의 한 토막이면 그 토막, 아니면 말씀 전체
function or_said_(body, given) {
  var d = body && body.desk; if (!d) return ''; var f = function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); }, g = f(given);
  return g.length >= 10 && f(d.full).indexOf(g) >= 0 ? g : d.full;
}
// 새 일감의 첫 문(NexJob.js nxJob_create_) — { reply } 0원으로 끝남 · { desk, model } 총괄실장(싼 넥스) · { model } 세법 물음이라 중간 넥스로 · null 예전대로
// 넥스를 부르지 않는 답(0원) — 맡긴 일에 「응」, 인사, 일정 보기, 할 일·일정 넣기. 뜻이 조금이라도 갈리면 null(넥스가 받는다)
function or_whenDay_(s) {
  var m, off; s = String(s || '').replace(/\s+/g, ' ').trim();
  if ((off = ['오늘', '내일', '모레', '글피'].indexOf(s)) >= 0) return or_day_(off);
  if ((m = /^(?:(20\d\d)[-.년]\s?)?(\d{1,2})(?:월\s?|[-.\/])(\d{1,2})일?$/.exec(s))) {
    var y = m[1] || or_day_().slice(0, 4), md = '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2), d = y + md;
    if (+m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > new Date(Date.UTC(+y, +m[2], 0)).getUTCDate()) return '';
    return !m[1] && d < or_day_() ? (+y + 1) + md : d;
  }
  if ((m = /^(\d{1,2})일$/.exec(s))) { for (var i = 0; i < 62; i++) if (+or_day_(i).slice(8) === +m[1]) return or_day_(i); return ''; }
  if ((m = /^(이번 ?주|다음 ?주)? ?([월화수목금토일])요일$/.exec(s))) { var n = (new Date(or_day_() + 'T12:00:00Z').getUTCDay() + 6) % 7, w = '월화수목금토일'.indexOf(m[2]); return or_day_(/다음/.test(m[1] || '') ? w - n + 7 : m[1] ? w - n : (w - n + 7) % 7); }
  return '';
}
var OR_DAY_RE_ = '(오늘|내일|모레|글피|(?:20\\d\\d[-.년]\\s?)?\\d{1,2}(?:월\\s?|[-.\\/])\\d{1,2}일?|\\d{1,2}일|(?:이번\\s?주\\s?|다음\\s?주\\s?)?[월화수목금토일]요일)';
function or_dayName_(d) { return +d.slice(5, 7) + '월 ' + +d.slice(8) + '일(' + '일월화수목금토'.charAt(new Date(d + 'T12:00:00Z').getUTCDay()) + ')'; }
function or_planText_(from, to, head) {
  var ev = toolLookupCalendarEvents(from, to); if (!ev || ev.error) return '';
  var rows = (ev.일정 || []).filter(function (x) { return String(x.시작 || '').slice(0, 10) <= to; }).map(function (x) { var d = String(x.시작).slice(0, 10); if (d < from) d = from; return { k: d + (x.종일일정 ? ' 00:00' : String(x.시작).slice(10, 16)), d: d, t: (x.종일일정 ? '종일' : String(x.시작).slice(11, 16)) + ' ' + String(x.제목 || '(제목 없음)').slice(0, 60) }; });
  rows.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
  var last = '', out = []; rows.slice(0, 40).forEach(function (r) { if (r.d !== last) out.push((last ? '\n' : '') + or_dayName_(r.d)); last = r.d; out.push('- ' + r.t); });
  return head + ' 일정 ' + rows.length + '건' + (out.length ? '\n\n' + out.join('\n') : '입니다.') + (rows.length > 40 ? '\n… 그 밖 ' + (rows.length - 40) + '건' : '');
}
function or_quick_(t, ms) {
  var m, prev = ms.slice(0, -1).filter(function (x) { return x && x.role === 'assistant'; }).pop(), mark = OR_OK_RE_.test(t) && ms.length > 1 && ms[ms.length - 2] === prev ? (or_msgText_(prev).match(/(?:^|\n)(?:❓|✅|🤖|⚙|📎)[^\n]*/g) || []).pop() : '';
  if (mark && (m = /(?:❓|✅).*(지시-\d+)/.exec(mark))) { var an = or_answer_(m[1], t); return an.message; }
  if (OR_HI_RE_.test(t)) return /고마|고맙|감사|수고|잘했|굿/.test(t) ? '네, 더 시키실 일이 있으면 말씀하세요.' : '안녕하세요, 세무사님. 무엇을 할까요?';
  var end = '\\s*(?:은|는|이|을|를|좀)?\\s*(?:뭐야|뭐지|뭐|어때|있어|있나|있니|알려\\s*(?:줘|주라|주세요|라)|보여\\s*(?:줘|주라|주세요|라)|말해\\s*(?:줘|주라|라)|확인)?\\s*[?？!.~]*$';
  if ((m = new RegExp('^(이번\\s*주|금주|다음\\s*주|차주|이번\\s*달|다음\\s*달)\\s*(?:의\\s*)?(?:일정|스케줄)' + end).exec(t))) {
    var w = m[1].replace(/\s+/g, ''), n = (new Date(or_day_() + 'T12:00:00Z').getUTCDay() + 6) % 7, a, b;
    if (/주/.test(w)) { a = or_day_((/다음|차/.test(w) ? 7 : 0) - n); b = or_day_((/다음|차/.test(w) ? 13 : 6) - n); }
    else { var y = +or_day_().slice(0, 4), mo = +or_day_().slice(5, 7) - 1 + (/다음/.test(w) ? 1 : 0); a = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 10); b = new Date(Date.UTC(y, mo + 1, 0)).toISOString().slice(0, 10); }
    return or_planText_(a, b, /금주/.test(w) ? '이번 주' : /차주/.test(w) ? '다음 주' : m[1]) || null;
  }
  if ((m = new RegExp('^' + OR_DAY_RE_ + '\\s*(?:의\\s*)?(?:일정|스케줄)' + end).exec(t))) { var d = or_whenDay_(m[1]); return (d && or_planText_(d, d, or_dayName_(d))) || null; }
  if ((m = /^할\s*일(?:에|로)?\s*(?:추가|등록|넣기|적기)?\s*[:：]\s*(.{2,200})$/.exec(t)) || (m = /^(.{2,200}?)\s*(?:을|를)?\s*할\s*일(?:에|로)\s*(?:추가|등록|넣어|적어|올려)\s*(?:해\s*)?(?:줘|주라|주세요|라|둬|놔)?\s*[.!]*$/.exec(t))) {
    var title = m[1].trim(), dm = new RegExp('^' + OR_DAY_RE_ + '(?:까지|에)?\\s+(.{2,})$').exec(title), due = dm ? or_whenDay_(dm[1]) : '', r = toolAddGoogleTask(due ? dm[2] : title, '', due, '');
    return r && r.success ? '할 일에 적었습니다: ' + (due ? dm[2] + ' (' + or_dayName_(due) + ')' : title) : null;
  }
  if ((m = new RegExp('^' + OR_DAY_RE_ + '\\s*(오전|오후|아침|저녁|밤)?\\s*(\\d{1,2})(?::(\\d{2})|시(?:\\s*(\\d{1,2})분|\\s*(반))?)\\s*(?:에)?\\s*(.{2,80}?)\\s*(?:을|를)?\\s*일정(?:에|으로|을)?\\s*(?:추가|등록|넣어|잡아|적어|올려)\\s*(?:해\\s*)?(?:줘|주라|주세요|라|둬|놔)?\\s*[.!]*$').exec(t))) {
    var day = or_whenDay_(m[1]), h = +m[3], mi = +(m[4] || m[5] || (m[6] ? 30 : 0)); if (!day || h > 24 || mi > 59) return null;
    if (/오후|저녁|밤/.test(m[2] || '') ? h < 12 : !m[2] && !m[4] && h < 8) h += 12; if (h > 22) return null; // 오전·오후를 안 붙인 1~7시는 오후
    var p2 = function (x) { return ('0' + x).slice(-2); }, c = sfCalAdd_({ title: m[7].trim(), date: day, start: p2(h) + ':' + p2(mi), end: p2(h + 1) + ':' + p2(mi) });
    return c && c.ok ? '일정에 넣었습니다: ' + or_dayName_(day) + ' ' + p2(h) + ':' + p2(mi) + ' ' + m[7].trim() : null;
  }
  return null;
}
function or_desk_(body) {
  var ctx = (body && body.context) || {}, ms = (body && body.messages) || [], last = ms[ms.length - 1];
  if (!body || !body.desk || body.order || or_deskOff_() || !ctx.aiPanel || !last || last.role !== 'user' || (Array.isArray(last.content) && last.content.some(function (b) { return b && b.type !== 'text'; }))) return null; // 파일을 붙이신 말씀은 예전대로
  var t = String(body.q || or_msgText_(last)).trim(), qk = t && !ctx.cpHint ? or_quick_(t, ms) : null; if (qk) return { reply: qk };
  if (!t || (ctx.linkedCase && ctx.linkedCase.id) || (ctx.linkedPerson && ctx.linkedPerson.pid) || ctx.cmdHint || ctx.cpHint) return null;
  if (!or_ready_(og_nm_('chief'))) return null; // 총괄실장 매뉴얼이 없으면 예전대로
  var teams = or_teams_(), flat = t.replace(/\s+/g, ''), named = teams.filter(function (x) { return flat.indexOf(x.name) >= 0; }), rest = t;
  named = named.filter(function (x) { return !named.some(function (y) { return y !== x && y.name.indexOf(x.name) >= 0; }); });
  named.forEach(function (x) { rest = rest.split(x.name).join(' '); });
  var prevU = ms.slice(0, -1).filter(function (m) { return m && m.role === 'user' && or_msgText_(m); }).pop(), prevA = ms.slice(0, -1).filter(function (m) { return m && m.role === 'assistant' && or_msgText_(m); }).pop();
  var short = t.length < 15 || /^(그거|그것|그건|이거|이것|그|이)\s/.test(t), full = short && prevU ? or_msgText_(prevU).slice(0, 1500) + (prevA ? '\n(넥스의 답) ' + or_msgText_(prevA).slice(0, 700) : '') + '\n(이어 하신 말씀) ' + t : t;
  var ask = OR_ASK_RE_.test(t), go = !ask && or_isDo_(t), hit = [];
  try { hit = glCasesNamed_(glCases_(), t); } catch (e) { hit = []; }
  var work = go && !/(보여|알려|열어|띄워|말해|읽어)\s*(줘|주라|라|주세요)/.test(t);
  // 같은 고객의 사건이 둘 이상이면 먼저 여쭌다(사람이 여럿 나오는 말씀은 넥스가 가린다)
  var law = OR_LAW_RE_.test(rest) || (short && prevU && OR_LAW_RE_.test(or_msgText_(prevU)) && /^(그럼|그러면|그래서|만약|근데|그런데|왜|그건|그거|응|어|네|예)|면\s*[?？]?$/.test(t));
  var same = hit.length > 1 && hit.every(function (c) { return c.고객명 === hit[0].고객명; });
  if ((work || law) && same) return { reply: '어느 사건인지 골라 주세요. 같은 이름의 진행 사건이 ' + hit.length + '개입니다.\n' + hit.slice(0, 6).map(function (c) { return '- ' + (c.사건명 || c.고객명); }).join('\n') + '\n사건 이름을 넣어 다시 말씀해 주세요.' };
  if (work && (named.length || hit.length) && hit.length < 2) {
    var plain = named.filter(function (x) { return !or_isChief_(x.name) && x.name !== og_nm_('judge'); }), a = { text: full, from: 'desk', src: or_srcOf_(body), caseId: hit.length ? String(hit[0].id) : '' };
    if (plain.length === 1) a.team = plain[0].name; else if (plain.length > 1 || (named.length === 1 && named[0].name === og_nm_('coord'))) a.team = or_coord_(); else if (named.length || !cs_teamOf_(a.caseId)) a = null;
    if (a) { var r = or_add_(a); if (r.success) return { reply: r.message + ' 끝나면 여기로 알려 드립니다.' }; }
  }
  if (body.desk === 'lock') return null; // 넥스 창에서 모델을 고정(F)하신 말씀은 고르신 넥스가 받는다
  // [2026-12-31] 「법령 원문을 찾아 정리해라」는 물음이 아니라 일이다 — 법령지침팀에 바로(0원). 물으신 것은 예전대로 중간 넥스가 답한다
  if (law && !named.length && !hit.length && !short && !/[?？]\s*$/.test(t) && or_isDo_(t) && OR_LAWDO_RE_.test(t) && !/(보여|알려|열어|띄워|말해|읽어)\s*(줘|주라|라|주세요)/.test(t)) { var lw = or_add_({ text: full, from: 'desk', src: or_srcOf_(body), team: og_nm_('law') }); if (lw.success) return { reply: lw.message + ' 끝나면 여기로 알려 드립니다.' }; }
  if (law) return { model: DEFAULT_MODEL };
  return { model: CASEPROC_AI_LIGHT_MODEL_, desk: { q: t, full: full, cid: hit.length === 1 ? String(hit[0].id) : '', cases: hit.slice(0, 6).map(function (c) { return String(c.사건명 || c.고객명); }) } };
}
// 접수 자리 지시문(Code.js buildContextSystemPrompt)
function or_deskNote_(desk) {
  var l = ''; try { l = or_teams_().filter(function (t) { return t.ready && t.name !== og_nm_('judge') && t.name !== og_nm_('chief'); }).map(function (t) { return '- ' + t.name + ': ' + t.work.slice(0, 70); }).join('\n'); } catch (e) {}
  return '\n\n[' + og_nm_('chief') + ' 접수] 너는 ' + og_nm_('chief') + '이다. 사건에 이어지지 않은 대표의 말씀을 받아 알맞은 팀에 맡기고, 간단한 조회는 바로 답한다. 앞의 [업무지시] 줄보다 이 글이 먼저다.\n'
    + '- 시키신 일이면 work_order do=create에 team을 넣어 맡긴다. text에는 말씀을 그대로 옮긴다(고치거나 줄이지 않는다). 답은 GAS가 준 한 줄만. 결과는 GAS가 이 자리로 돌려준다.\n'
    + '- 여러 팀이 함께 할 일이면 team에 ' + (or_coord_() || og_nm_('chief')) + '을 넣는다. 어느 팀인지 헷갈리면 후보 두셋을 들어 한 줄로 여쭌다.\n'
    + '- 일정·메일·할 일·예약·진행 상황·팀이 하는 일처럼 찾아보면 되는 물음은 도구로 바로 답한다.\n'
    + '- 바로 앞의 글이 맡긴 일의 여쭘(❓, 지시 번호)이고 이번 말씀이 그 답이면 work_order do=answer, id로 전한다.\n'
    + '- 세법 판단·해석·세액, 의견이 필요한 일, 여기 도구로 안 되는 일은 스스로 답하지 말고 work_order do=up, why로 넘긴다. 넘길 때는 다른 글을 쓰지 않는다.\n'
    + '- 금액과 숫자는 도구가 준 그대로 옮긴다. 더하거나 견주지 않는다.\n'
    + (desk && desk.cases && desk.cases.length ? '- GAS가 말씀에서 찾은 사건: ' + desk.cases.join(' / ') + (desk.cid ? '. 맡기면 GAS가 이 사건에 잇는다.' : '. 어느 사건인지 먼저 여쭌다.') + '\n' : '')
    + '팀:\n' + l;
}
