// Diag.js — [2026-12-31] 진단 장부. 세무사님 「권장대로 시행하라」(종합진단 계획서 1·2차례)
//  밤 점검들이 이미 남긴 결과를 읽기만 해서 정상/주의/고장/못 봄으로 가르고 구글 시트 「진단 장부」에 적는다. AI를 부르지 않는다(0원). 새로 재지 않는다.
//  물음 글·기준값·못 본 까닭은 드라이브(총괄관리자/_종합진단)에 있고 여기에는 번호와 재는 법만 둔다 — 이 저장소는 공개라서.
//  저절로 돌지 않는다. 구글 서버가 diag_run을 부를 때만 돈다(표 확인 dg_serve_). 끄기: 스크립트 속성 DIAG_OFF = 1
//  규칙: 자료가 없거나 묵었거나 못 읽으면 「못 봄」. 근거가 비면 정상으로 적지 않는다. 일부만 보는 자료는 탈이 보일 때만 주의·고장이고, 탈이 없으면 「못 봄(일부만 봄)」이다.
//  시험: node tools/diag-check.js

var DG_TITLE_ = '진단 장부';
var DG_DIR_ = '_종합진단', DG_SRC_ = '물음원본.json', DG_CARD_ = '재는카드_일일36.json';
var DG_SHEET_PROP_ = 'DIAG_SHEET_ID', DG_OFF_PROP_ = 'DIAG_OFF', DG_RUN_PROP_ = 'DIAG_RUN', DG_SRC_PROP_ = 'DIAG_SRC_AT';
var DG_SA_ = 'nex-diag@netax-job.iam.gserviceaccount.com', DG_AUD_ = 'https://job.netax.kr/diag'; // 구글 서버를 만들 때 이 이름으로
var DG_MS_ = 240000;            // 이만큼 지나면 멈추고 다음 부름에서 이어 한다(구글 한도 6분)
var DG_CHUNK_ = 8;              // 이만큼 보고 한 번 적는다
var DG_ROUND_DEAD_MS_ = 20 * 3600000; // 이보다 오래 멈춘 회차는 닫고 새로 시작
var DG_WEEK_MS_ = 6.5 * 86400000;     // 매주 볼 것을 다시 볼 때
var DG_JUDGE_ = ['정상', '주의', '고장', '못 봄'];
// 물음 탭: 앞 칸(원본에서 맞춤) · 담당~켬(세무사님이 고치시면 그대로 둠) · 뒤 칸(판정)
var DG_Q_ = ['번호', '차례', '분야', '묶음', '물음', '보는 법', '원래 주기', '판정 방식', '재는 길', '담당', '점검', '켬', '지금 판정', '값', '근거', '까닭', '잰 때', '마지막 본 때', '바뀐 때', '회차'];
var DG_Q_SRC_ = ['id', 'no', '분야', '묶음', '물음', '보는법', '원래주기', '판정방식', '재는길'];
var DG_LOG_ = ['때', '번호', '차례', '앞 판정', '판정', '값', '근거', '까닭', '잰 때', '넘길 곳', '넘긴 번호', '회차'];
var DG_ROUND_ = ['회차', '고른 것', '시작', '끝', '상태', '볼 수', '본 수', '정상', '주의', '고장', '못 봄', '바뀐 수', '비고'];
var DG_FIRST_ = ['번호', '차례', '분야', '물음', '적을 내용', '적은 날', '비고'];
var DG_TABS_ = { '물음': DG_Q_, '판정 기록': DG_LOG_, '회차': DG_ROUND_, '먼저 적을 것': DG_FIRST_ };

function dg_props_() { return PropertiesService.getScriptProperties(); }
function dg_fmt_(ms) { return ms ? Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : ''; }
function dg_ymd_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyyMMdd'); }
function dg_ms_(at) {
  var m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(at || ''));
  return m ? Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] || '00') + ':' + (m[5] || '00') + ':' + (m[6] || '00') + '+09:00') || 0 : 0;
}
function dg_off_() { return String(dg_props_().getProperty(DG_OFF_PROP_) || '') === '1'; }
// 장부에 남길 글 — 주소·열쇠·전화·주민번호·메일을 지운다(결과 자료의 글을 그대로 옮기지 않지만 한 번 더)
function dg_safe_(s) {
  return String(s == null ? '' : s).replace(/https?:\/\/\S+/g, '[주소]').replace(/\b(key|token|serviceKey|authKey)\s*=\s*\S+/gi, '$1=[가림]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[메일]').replace(/\d{6}\s*-\s*\d{7}/g, '[번호]').replace(/01\d[-\s]?\d{3,4}[-\s]?\d{4}/g, '[전화]')
    .replace(/[A-Za-z0-9_-]{28,}/g, '[가림]').replace(/\s+/g, ' ').trim().slice(0, 500);
}
function dg_no_(why) { var e = new Error(why); e.dgNo = true; return e; }

// ---------- 드라이브 자료 ----------
function dg_dir_() {
  var chief = getChiefManagerFolder_(); if (!chief) throw new Error('총괄관리자 폴더를 열지 못함');
  var it = chief.getFoldersByName(DG_DIR_); if (!it.hasNext()) throw new Error('총괄관리자에 ' + DG_DIR_ + ' 폴더가 없음');
  return it.next();
}
function dg_file_(folder, name) { var it = folder ? folder.getFilesByName(name) : null; return it && it.hasNext() ? it.next() : null; }
function dg_items_(name) {
  var f = dg_file_(dg_dir_(), name); if (!f) throw new Error(name + ' 파일이 없음');
  var j; try { j = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { throw new Error(name + ' 글이 깨짐'); }
  if (!j || !Array.isArray(j.items) || !j.items.length) throw new Error(name + '에 줄이 없음');
  var seen = {};
  j.items.forEach(function (x) { if (!x || !/^진단-\d{4}$/.test(x.id) || seen[x.id]) throw new Error(name + '의 번호가 비었거나 겹침: ' + (x && x.id)); seen[x.id] = 1; });
  return { items: j.items, at: f.getLastUpdated().getTime() };
}

// ---------- 장부(구글 시트) ----------
function dg_book_(make) {
  var p = dg_props_(), id = p.getProperty(DG_SHEET_PROP_), ss = null;
  if (id) ss = SpreadsheetApp.openById(id); // 못 열면 오류를 그대로 올린다 — 새 장부를 몰래 만들면 기록이 두 곳으로 갈린다
  if (!ss) {
    if (!make) return null;
    var dir = dg_dir_(); // 둘 곳부터 확인하고 만든다
    ss = SpreadsheetApp.create(DG_TITLE_);
    p.setProperty(DG_SHEET_PROP_, ss.getId());
    try { DriveApp.getFileById(ss.getId()).moveTo(dir); } catch (e) { console.error('진단 장부를 폴더로 옮기지 못함: ' + (e && e.message || e)); }
  }
  var b = { ss: ss, url: ss.getUrl() };
  Object.keys(DG_TABS_).forEach(function (name) {
    var head = DG_TABS_[name], sh = ss.getSheetByName(name);
    if (!sh) {
      var one = ss.getSheets(); // 새 장부의 빈 첫 탭은 「물음」으로 쓴다
      if (name === '물음' && one.length === 1 && one[0].getLastRow() === 0) { sh = one[0]; sh.setName(name); } else sh = ss.insertSheet(name);
    }
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, head.length).setNumberFormat('@').setValues([head]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
      sh.setFrozenRows(1);
      try { if (name === '물음') { sh.setColumnWidth(5, 360); sh.setColumnWidth(6, 260); sh.setColumnWidth(15, 320); sh.setColumnWidth(16, 320); } } catch (e) {}
    }
    var got = sh.getRange(1, 1, 1, head.length).getDisplayValues()[0];
    if (got.map(function (x) { return String(x).trim(); }).join('|') !== head.join('|')) throw new Error('진단 장부 「' + name + '」 탭의 머리줄이 다름 — 칸을 옮기셨으면 되돌려야 적을 수 있음');
    b[name] = sh;
  });
  return b;
}
function dg_cell_(x) { x = x == null ? '' : String(x); return /^[=+\-@]/.test(x) ? "'" + x : x; }
function dg_put_(sh, row, col, rows) {
  if (!rows.length) return;
  var need = row + rows.length - 1, max = sh.getMaxRows(); if (need > max) sh.insertRowsAfter(max, need - max + 200);
  sh.getRange(row, col, rows.length, rows[0].length).setNumberFormat('@').setValues(rows.map(function (r) { return r.map(dg_cell_); }));
}
function dg_add_(sh, rows) { dg_put_(sh, sh.getLastRow() + 1, 1, rows); }
function dg_read_(sh, head) {
  var n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, head.length).getDisplayValues().map(function (r, i) { var o = { _r: i + 2 }; head.forEach(function (k, j) { o[k] = String(r[j] == null ? '' : r[j]).trim(); }); return o; });
}

// ---------- 물음 맞추기 — 번호로 맞추므로 다시 돌려도 겹치지 않는다. 담당·점검·켬은 처음 넣을 때만 적고 그 뒤로는 세무사님이 고치신 값을 둔다 ----------
function dg_sync_(b, until) {
  var src = dg_items_(DG_SRC_), sh = b['물음'], have = {}, dup = [], out = { 더함: 0, 고침: 0, 원본에없음: 0 };
  dg_read_(sh, DG_Q_).forEach(function (o) { if (!o.번호) return; if (have[o.번호]) dup.push(o.번호); else have[o.번호] = o; });
  var add = [], fix = [], ids = {}, n = DG_Q_SRC_.length;
  src.items.forEach(function (x) {
    ids[x.id] = 1;
    var base = DG_Q_SRC_.map(function (k) { return String(x[k] == null ? '' : x[k]).trim(); }), o = have[x.id];
    if (!o) { add.push(base.concat([x.담당 || '', x.점검 || '', '예']).concat(DG_Q_.slice(12).map(function () { return ''; }))); return; }
    if (DG_Q_.slice(0, n).map(function (k) { return o[k]; }).join('\u0001') !== base.join('\u0001')) fix.push({ r: o._r, v: base });
  });
  out.원본에없음 = Object.keys(have).filter(function (k) { return !ids[k]; }).length; // 지우지 않고 수만 알린다
  if (add.length) { dg_add_(sh, add); out.더함 = add.length; }
  for (var i = 0; i < fix.length; i++) { if (Date.now() > until) { out.more = true; break; } dg_put_(sh, fix[i].r, 1, [fix[i].v]); out.고침++; }
  var fs = b['먼저 적을 것'], hf = {}; dg_read_(fs, DG_FIRST_).forEach(function (o) { hf[o.번호] = 1; });
  dg_add_(fs, src.items.filter(function (x) { return x.재는길 === '먼저 적기' && !hf[x.id]; }).map(function (x) { return [x.id, x.no, x.분야, x.물음, '', '', '']; }));
  if (dup.length) out.겹친번호 = dup;
  if (!out.more) dg_props_().setProperty(DG_SRC_PROP_, String(src.at));
  return out;
}
function dg_syncDue_(b) {
  if (b['물음'].getLastRow() < 2) return true;
  var f = dg_file_(dg_dir_(), DG_SRC_); if (!f) throw new Error(DG_SRC_ + ' 파일이 없음');
  return String(f.getLastUpdated().getTime()) !== String(dg_props_().getProperty(DG_SRC_PROP_) || '');
}

// ---------- 자료 읽기 — 한 번 부를 때 같은 자료는 한 번만. 없거나 깨지면 「못 봄」으로 가게 오류를 올린다 ----------
function dg_ctx_() {
  var files = {}, props = null, c = { now: Date.now() };
  c.file = function (name, folder) { // { j, at } — at은 자료 안의 시각이 먼저, 없으면 파일이 바뀐 때
    if (!files[name]) {
      try {
        var f = dg_file_(folder ? folder() : ai_convFolder_(), name);
        if (!f) files[name] = { no: name + ' 없음' };
        else {
          var j = null, t = f.getBlob().getDataAsString('UTF-8');
          try { j = JSON.parse(t); } catch (e) { j = null; }
          files[name] = j && typeof j === 'object' ? { j: j, at: dg_ms_(j.at || j.generatedAt) || f.getLastUpdated().getTime() } : { no: name + ' 글이 깨짐' };
        }
      } catch (e) { files[name] = { no: name + ' 읽기 오류: ' + (e && e.message || e) }; }
    }
    if (files[name].no) throw dg_no_(files[name].no);
    return files[name];
  };
  c.props = function () { if (!props) props = dg_props_().getProperties(); return props; };
  c.prop = function (k) { // 속성 하나(JSON)
    var v = c.props()[k]; if (v == null || v === '') throw dg_no_('속성 ' + k + ' 없음');
    try { v = JSON.parse(v); } catch (e) { throw dg_no_('속성 ' + k + ' 글이 깨짐'); }
    if (!v || typeof v !== 'object') throw dg_no_('속성 ' + k + ' 글이 깨짐');
    return v;
  };
  c.fresh = function (at, hours, name) {
    if (!at) throw dg_no_(name + '의 잰 때를 모름');
    if (at > c.now + 15 * 60000) throw dg_no_(name + '의 잰 때가 앞날임(' + dg_fmt_(at) + ')');
    if (!(hours > 0)) throw dg_no_('카드에 묵음 시간이 없음');
    if (c.now - at > hours * 3600000) throw dg_no_(name + '이 묵음(' + dg_fmt_(at) + ', ' + hours + '시간 넘음)');
    return at;
  };
  return c;
}
function dg_num_(v, name) { if (v === null || v === undefined || v === '' || typeof v === 'boolean' || !isFinite(Number(v))) throw dg_no_(name + ' 값이 없음'); return Number(v); }
function dg_list_(v, name) { if (!Array.isArray(v)) throw dg_no_(name + ' 목록이 없음'); return v; }
function dg_lim_(k, name) { return dg_num_(k && k.값 ? k.값[name] : null, '카드 기준 ' + name); }
// 큰 쪽이 나쁜 값 — 고장은 넘으면(>=), 주의도 같게
function dg_up_(n, k) { return n >= dg_lim_(k, '고장') ? '고장' : n >= dg_lim_(k, '주의') ? '주의' : '정상'; }

// ---------- 재는 법(번호 → 함수). 돌려줌 { v 판정, 값, 근거, at 잰 때(ms), 까닭 } ----------
function dg_free_(c, k, id) { // 무료 몫 결과의 한 줄
  var f = c.file('_무료몫결과.json'), x = dg_list_(f.j.items, '_무료몫결과.json items').filter(function (y) { return y && y.id === id; })[0];
  if (!x) throw dg_no_('_무료몫결과.json 에 ' + id + ' 줄이 없음');
  return { x: x, at: c.fresh(f.at, k.묵음시간, '_무료몫결과.json') };
}
function dg_night_(c, k, name) { // 밤 점검의 셈 하나
  var j = c.prop('aw_nightly_last'), at = c.fresh(dg_ms_(j.at), k.묵음시간, 'aw_nightly_last');
  if (j[name + '오류']) throw dg_no_('밤 점검의 ' + name + ' 셈이 오류로 끝남');
  return { n: dg_num_(j[name], 'aw_nightly_last.' + name), at: at };
}
function dg_beat_(c, k, label) { // 그날 돈 기록 — { on, day, a }
  var h = Number(Utilities.formatDate(new Date(c.now), 'Asia/Seoul', 'H')), day = dg_ymd_(h < dg_lim_(k, '확인시작시') ? c.now - 86400000 : c.now);
  var pre = 'UW_RT_' + day + '_', all = c.props(), any = Object.keys(all).some(function (x) { return x.indexOf(pre) === 0; });
  if (!any) throw dg_no_(day + ' 실행 기록이 하나도 없음');
  var a = null; if (all[pre + label]) { try { a = JSON.parse(all[pre + label]); } catch (e) { throw dg_no_(pre + label + ' 글이 깨짐'); } }
  return { on: !!(a && a[0] > 0), n: a ? Number(a[0]) || 0 : 0, key: pre + label };
}
function dg_errs_(c, k, hit) { // 오류 기록 가운데 요즘 것 — 글에는 고객 이름이 있을 수 있어 수와 종류만
  var f = c.file('_오류기록.json'), list = dg_list_(f.j, '_오류기록.json'), from = c.now - dg_lim_(k, '시간') * 3600000;
  c.fresh(list.reduce(function (m, b) { return Math.max(m, dg_ms_(b && b.at)); }, 0), k.묵음시간, '_오류기록.json');
  var got = list.filter(function (b) { return b && dg_ms_(b.at) >= from && hit(b); }), kinds = {};
  got.forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
  return { v: dg_up_(got.length, k), 값: got.length + '건', at: c.now, 근거: '_오류기록.json 지난 ' + dg_lim_(k, '시간') + '시간 ' + got.length + '건' + (got.length ? '(' + Object.keys(kinds).map(function (x) { return x + ' ' + kinds[x]; }).join(', ') + ', 마지막 ' + String(got[got.length - 1].at).slice(0, 16) + ')' : '') };
}
function dg_tech_(c, k) { var f = c.file('_환경감시결과.json'), t = f.j.tech; return { items: dg_list_(t && t.items, '_환경감시결과.json tech.items'), at: c.fresh(f.at, k.묵음시간, '_환경감시결과.json') }; }
function dg_techName_(x) { return dg_safe_(String(x.항목 || '').split(' — ')[0]).slice(0, 60); }
function dg_techRes_(t, bad, warn) {
  var g = bad.concat(warn);
  return { v: bad.length ? '고장' : warn.length ? '주의' : '정상', 값: '끊김 ' + bad.length + ' · 살필 것 ' + warn.length, at: t.at, 근거: '_환경감시결과.json tech.items ' + (g.length ? g.map(function (x) { return x.수준 + ' ' + dg_techName_(x); }).join(' / ') : t.items.length + '줄에 해당 없음') };
}
function dg_deploy_(c, k, re) { // 배포 직후 점검의 한 줄 — 속성이 없으면 밤 보고서에 베껴 둔 것
  var j, from = 'DEPLOY_CHECK_LAST'; try { j = c.prop(from); } catch (e) { from = '_개선후보.json deployCheck'; j = c.file('_개선후보.json').j.deployCheck; if (!j) throw dg_no_('배포 점검 기록이 없음'); }
  var at = c.fresh(dg_ms_(j.at), k.묵음시간, from), x = dg_list_(j.items, from + ' items').filter(function (y) { return y && re.test(String(y.name)); })[0];
  if (!x) throw dg_no_(from + ' 에 그 줄이 없음');
  if (x.ok !== false && x.pending) throw dg_no_(from + ' 의 그 줄이 아직 다 채워지지 않음(' + j.at + ')');
  return { v: x.ok === true ? '정상' : '고장', 값: x.ok === true ? '정상' : '어긋남', at: at, 근거: from + ' 「' + dg_safe_(x.name).slice(0, 40) + '」 ' + (x.ok === true ? '정상' : '어긋남') + '(' + j.at + ')' };
}
var DG_M_ = {
  '진단-0165': function (c, k) { var b = dg_beat_(c, k, '아침 브리핑'); return { v: b.on ? '정상' : '고장', 값: b.n + '번', at: c.now, 근거: '속성 ' + b.key + ' = ' + b.n + '번' }; },
  '진단-0208': function (c, k) {
    var ym = Utilities.formatDate(new Date(c.now), 'Asia/Seoul', 'yyyy-MM'), rows = uwCostRows_(ym); if (!rows) throw dg_no_('이번 달 비용 기록을 읽지 못함');
    var prev = uwCostRows_(uwYmPrev_(ym)); if (!prev) throw dg_no_('지난달 비용 기록을 읽지 못함');
    rows = prev.concat(rows); var last = rows.reduce(function (m, x) { return Math.max(m, dg_ms_(x.d)); }, 0); c.fresh(last, k.묵음시간, '비용 기록');
    var s = {}; rows.forEach(function (x) { if (x.caseId) s[x.caseId] = (s[x.caseId] || 0) + x.won; });
    var lim = dg_lim_(k, '주의'), hi = dg_lim_(k, '고장'), over = Object.keys(s).filter(function (id) { return s[id] > lim; }).sort(function (a, b) { return s[b] - s[a]; });
    return { v: over.length ? (s[over[0]] > hi ? '고장' : '주의') : '정상', 값: over.length + '건 넘음', at: c.now, 근거: '비용 기록 시트 지난달·이번 달, 사건 ' + Object.keys(s).length + '건 가운데 ' + lim + '원 넘은 것 ' + over.length + '건' + over.slice(0, 5).map(function (id) { return ' · ' + id + ' ' + Math.round(s[id]) + '원'; }).join('') };
  },
  '진단-0218': function (c, k) { var r = dg_free_(c, k, 'solapi'), d = dg_num_(r.x.daysLeft, 'solapi.daysLeft'), bal = r.x.extra && r.x.extra.balance; return { v: d <= dg_lim_(k, '고장') ? '고장' : d <= dg_lim_(k, '주의') ? '주의' : '정상', 값: d + '일', at: r.at, 근거: '_무료몫결과.json solapi.daysLeft = ' + d + (bal != null ? ', 잔액 ' + Math.floor(bal) + '원' : '') }; },
  '진단-0219': function (c, k) { var r = dg_free_(c, k, 'gas_runtime'), u = dg_num_(r.x.used, 'gas_runtime.used'); return { v: u > dg_lim_(k, '고장') ? '고장' : u >= dg_lim_(k, '주의') ? '주의' : '정상', 값: u + '분', at: r.at, 근거: '_무료몫결과.json gas_runtime.used = ' + u + '(한도 ' + dg_lim_(k, '고장') + '분)' }; },
  '진단-0243': function (c, k) {
    var re = /로그인|토큰|세션|(열쇠|키).*(막힘|만료|끊)/, t = dg_tech_(c, k), hit = t.items.filter(function (x) { return x && re.test(String(x.항목)); }), r = dg_techRes_(t, hit.filter(function (x) { return x.수준 === '경고'; }), hit.filter(function (x) { return x.수준 === '주의'; }));
    var f = null, no = ''; try { f = c.file('_셀프혁신_준비.json'); c.fresh(f.at, k.묵음시간, '_셀프혁신_준비.json'); } catch (e) { f = null; no = e.message; }
    if (f && /로그인.*(만료|풀|끊|막)/.test(String(f.j.problem || ''))) {
      var dep = 0; try { dep = dg_ms_(c.prop('DEPLOY_CHECK_LAST').at); } catch (e) { try { dep = dg_ms_(c.file('_개선후보.json').j.deployCheck.at); } catch (e2) { dep = 0; } }
      var later = dep > f.at; if (!later) r.v = '고장'; else if (r.v === '정상') r.v = '주의';
      r.값 = '배포 로그인 만료 적힘 · ' + r.값; r.근거 = '_셀프혁신_준비.json problem 에 배포 로그인 만료(' + dg_fmt_(f.at) + ')' + (later ? ', 그 뒤 배포 기록 있음(' + dg_fmt_(dep) + ')' : '') + ' / ' + r.근거;
    } else if (no) r.까닭 = no;
    return r;
  },
  '진단-0326': function (c, k) { var f = c.file('_개선후보.json'), a = dg_list_(f.j.cxAi && f.j.cxAi.revertWarn, 'cxAi.revertWarn'); return { v: dg_up_(a.length, k), 값: a.length + '건', at: c.fresh(f.at, k.묵음시간, '_개선후보.json'), 근거: '_개선후보.json cxAi.revertWarn ' + a.length + '건' }; },
  '진단-0339': function (c, k) { return dg_errs_(c, k, function (b) { return b.kind === 'tool' && /파일 주소가 없습니다|파일이 드라이브에 없습니다|전 파일 그대로입니다/.test(String(b.message) + ' ' + String(b.detail || '')); }); },
  '진단-0370': function (c, k) { var r = dg_night_(c, k, '미수'); return { v: dg_up_(r.n, k), 값: r.n + '곳', at: r.at, 근거: '속성 aw_nightly_last.미수 = ' + r.n }; },
  '진단-0376': function (c, k) {
    var j = c.prop('aw_ledger_health'), at = c.fresh(dg_ms_(j.at), k.묵음시간, 'aw_ledger_health'), ids = Object.keys(j.byId || {}), red = ids.length ? ids.filter(function (i) { return j.byId[i] && j.byId[i].빨강; }).length : dg_num_(j.빨강, 'aw_ledger_health.빨강');
    return { v: dg_up_(red, k), 값: '빈 장부 ' + red + '건', at: at, 근거: '속성 aw_ledger_health 사건 ' + (ids.length || Number(j.사건) || 0) + '건 가운데 빨강 ' + red + '건' };
  },
  '진단-0377': function (c, k) { var r = dg_night_(c, k, '기한'); return { v: r.n ? '정상' : '주의', 값: r.n + '줄', at: r.at, 근거: '속성 aw_nightly_last.기한 = ' + r.n + '줄' }; },
  '진단-0378': function (c, k) {
    var r = dg_night_(c, k, '기한'), b = dg_beat_(c, k, '아침 브리핑');
    return { v: b.on ? '정상' : '고장', 값: '브리핑 ' + b.n + '번', at: r.at, 근거: '속성 aw_nightly_last.기한 = ' + r.n + '줄, ' + b.key + ' = ' + b.n + '번' };
  },
  '진단-0379': function (c, k) { var r = dg_night_(c, k, '멈춤'); return { v: dg_up_(r.n, k), 값: r.n + '건', at: r.at, 근거: '속성 aw_nightly_last.멈춤 = ' + r.n }; },
  '진단-0381': function (c, k) {
    var j = c.prop('TS_LATE'), days = [c.now, c.now - 86400000].map(dg_ymd_), n = days.reduce(function (s, d) { return s + (j[d] ? Number(j[d].n) || 0 : 0); }, 0);
    return { v: dg_up_(n, k), 값: n + '개', at: c.now, 근거: '속성 TS_LATE ' + days[1] + '~' + days[0] + ' 늦은 서류 ' + n + '개' };
  },
  '진단-0493': function (c, k) {
    var f = c.file('점검결과_최신.json', sysAuditReportFolder_), a = f.j.ai; if (!a) throw dg_no_('점검결과_최신.json 에 ai 칸이 없음');
    var n = dg_list_(a.blocked, 'ai.blocked').length; return { v: dg_up_(n, k), 값: '막음 ' + n + ' · 가림 ' + (Number(a.masked) || 0), at: c.fresh(f.at, k.묵음시간, '점검결과_최신.json'), 근거: '점검결과_최신.json ai.blocked ' + n + '건, masked ' + (Number(a.masked) || 0) + '곳' };
  },
  '진단-0512': function (c, k) { return dg_deploy_(c, k, /^변경 점검/); },
  '진단-0541': function (c, k) {
    var f = c.file('_환경감시결과.json'), cap = dg_list_(f.j.capabilities && f.j.capabilities.items, 'capabilities.items'), w = f.j.wehago, wl = Array.isArray(w) ? w : (w && Array.isArray(w.items) ? w.items : []);
    var hit = cap.concat(wl).filter(function (x) { return /유출|침해|해킹|보안 사고|breach|security incident/i.test(JSON.stringify(x)); }).length;
    return { v: hit ? '주의' : '정상', 값: hit + '건', at: c.fresh(f.at, k.묵음시간, '_환경감시결과.json'), 근거: '_환경감시결과.json 새 소식 ' + (cap.length + wl.length) + '건 가운데 사고 낱말 ' + hit + '건' };
  },
  '진단-0623': function (c, k) {
    var f = c.file('_셀프혁신_성적표.json'), d = dg_list_(f.j.days, '성적표 days'), x = d.slice().sort(function (a, b) { return String(a.at) < String(b.at) ? -1 : 1; }).pop(); if (!x) throw dg_no_('성적표에 날짜 줄이 없음');
    var at = c.fresh(dg_ms_(x.at), k.묵음시간, '성적표'), m = dg_list_(x.beatsMiss, 'beatsMiss'), late = !!(x.pc && x.pc.late);
    return { v: m.length ? '고장' : late ? '주의' : '정상', 값: '안 돈 것 ' + m.length + (late ? ' · PC 밤 작업 늦음' : ''), at: at, 근거: '_셀프혁신_성적표.json beatsMiss ' + (m.length ? dg_safe_(m.join(', ')) : '없음') + ', pc.late ' + late + '(' + x.at + ')' };
  },
  '진단-0629': function (c, k) { return dg_deploy_(c, k, /^소통 이음매/); },
  '진단-0630': function (c, k) { var t = dg_tech_(c, k), l = t.items.filter(function (x) { return x && !/^문자 잔액/.test(String(x.항목)); }); return dg_techRes_(t, l.filter(function (x) { return x.수준 === '경고'; }), l.filter(function (x) { return x.수준 === '주의'; })); },
  '진단-0631': function (c, k) {
    var t = dg_tech_(c, k), l = t.items.filter(function (x) { return x && /열람 점검/.test(dg_techName_(x)); }); if (!l.length) throw dg_no_('답을 아는 조회 결과가 없음');
    return dg_techRes_(t, l.filter(function (x) { return x.수준 === '경고'; }), l.filter(function (x) { return x.수준 === '주의'; }));
  },
  '진단-0636': function (c, k) {
    var t = dg_tech_(c, k), l = t.items.filter(function (x) { return x && /만료/.test(String(x.항목)); }), bad = Object.keys(c.prop('KEY_BAD_SINCE')), r = dg_techRes_(t, l.filter(function (x) { return x.수준 === '경고'; }), l.filter(function (x) { return x.수준 === '주의'; }));
    if (bad.length) r.v = '고장'; r.값 = '막힌 열쇠 ' + bad.length + ' · ' + r.값; r.근거 = '속성 KEY_BAD_SINCE ' + (bad.length ? dg_safe_(bad.join(', ')) : '없음') + ' / ' + r.근거; return r;
  },
  '진단-0638': function (c, k) { return dg_errs_(c, k, function (b) { return /^(js|promise|wiring)$/.test(String(b.kind)); }); },
  '진단-0670': function (c, k) {
    var f = c.file('_개선후보.json'), at = c.fresh(f.at, k.묵음시간, '_개선후보.json'); if (f.j.requestsOk !== true) throw dg_no_('요청 목록을 못 읽은 보고서');
    var l = dg_list_(f.j.requests, 'requests').filter(function (x) { return x && x.urgent && x.status === '접수'; }), lim = dg_lim_(k, '고장'), old = l.filter(function (x) { return (dg_ms_(x.at) ? Math.floor((c.now - dg_ms_(x.at)) / 86400000) : lim) >= lim; });
    return { v: old.length ? '고장' : l.length ? '주의' : '정상', 값: '긴급 ' + l.length + '건 · ' + lim + '일 넘음 ' + old.length + '건', at: at, 근거: '_개선후보.json requests 긴급·접수 ' + l.length + '건' + l.slice(0, 6).map(function (x) { return ' · ' + String(x.id).slice(0, 20) + '(' + String(x.at).slice(0, 10) + ')'; }).join('') };
  }
};
// 한 물음 판정 — 어떤 길로 가도 정해진 네 가지 가운데 하나. 카드가 없거나 재는 법이 없으면 못 봄
function dg_judge_(id, k, c) {
  var no = function (why, at, 값, 근거) { return { 판정: '못 봄', 값: 값 || '', 근거: 근거 || '', 까닭: dg_safe_(why), 잰때: at || 0 }; };
  if (!k) return no('재는 카드가 없음');
  if (!DG_M_[id]) return no(k.못보는까닭 || '읽을 결과가 아직 없음');
  var r; try { r = DG_M_[id](c, k); } catch (e) { return no((e && e.dgNo ? '' : '읽기 오류: ') + String(e && e.message || e)); }
  if (!r || DG_JUDGE_.indexOf(r.v) < 0) return no('판정이 나오지 않음');
  var ev = dg_safe_(r.근거), val = dg_safe_(r.값);
  if (!ev) return no('근거가 비어 있음', r.at, val);
  if (r.v === '정상' && k.온전 !== true) return no('일부만 봄. 본 데까지는 탈 없음' + (k.안본것 ? '. 안 본 것: ' + k.안본것 : '') + (r.까닭 ? '. ' + r.까닭 : ''), r.at, val, ev);
  return { 판정: r.v, 값: val, 근거: ev, 까닭: dg_safe_(r.까닭 || ''), 잰때: r.at || 0 };
}

// ---------- 한 회차 — 5분 안쪽에서 멈추고 다음 부름에서 잇는다 ----------
function dg_state_() { try { var s = JSON.parse(dg_props_().getProperty(DG_RUN_PROP_) || 'null'); return s && Array.isArray(s.ids) ? s : null; } catch (e) { return null; } }
function dg_stateSet_(s) { dg_props_().setProperty(DG_RUN_PROP_, JSON.stringify(s)); }
function dg_roundRow_(b, s, status, note) {
  var sh = b['회차'], o = dg_read_(sh, DG_ROUND_).filter(function (x) { return x.회차 === s.round; })[0], n = s.n;
  dg_put_(sh, o ? o._r : sh.getLastRow() + 1, 1, [[s.round, s.pick, dg_fmt_(s.t0), status === '하는 중' ? '' : dg_fmt_(Date.now()), status, s.ids.length, s.i, n.정상, n.주의, n.고장, n['못 봄'], s.ch, note || '']]);
}
function dg_pick_(rows, pick, now) {
  return rows.filter(function (o) {
    if (!/^진단-/.test(o.번호) || o.켬 === '아니오' || !/^일일/.test(o.점검)) return false;
    var week = /매주/.test(o.점검); if (pick === 'day') return !week; if (pick === 'week') return week; if (pick === 'all') return true;
    return !week || !(now - dg_ms_(o['마지막 본 때']) < DG_WEEK_MS_);
  }).map(function (o) { return o.번호; });
}
function dg_newRound_(b, pick) {
  var m = 0; dg_read_(b['회차'], DG_ROUND_).forEach(function (o) { var x = /^회차-(\d+)$/.exec(o.회차); if (x) m = Math.max(m, +x[1]); });
  var ids = dg_pick_(dg_read_(b['물음'], DG_Q_), pick, Date.now()), seen = {};
  ids = ids.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
  return { round: '회차-' + ('000' + (m + 1)).slice(-Math.max(4, String(m + 1).length)), pick: pick, t0: Date.now(), ids: ids, i: 0, ch: 0, n: { 정상: 0, 주의: 0, 고장: 0, '못 봄': 0 } };
}
// 본 것을 적는다 — 줄 자리는 적기 직전에 다시 찾는다(세무사님이 줄을 옮기셨을 수 있음). 기록 탭은 판정이 바뀐 때만 한 줄
function dg_write_(b, s, got, cards) {
  var at = {}, logs = [], done = {}, now = dg_fmt_(Date.now()), sh = b['물음'], lg = b['판정 기록'];
  dg_read_(sh, DG_Q_).forEach(function (o) { if (o.번호 && !at[o.번호]) at[o.번호] = o; });
  dg_read_(lg, DG_LOG_).forEach(function (o) { if (o.회차 === s.round) done[o.번호] = 1; }); // 적다가 끊긴 뒤 다시 하는 때 — 같은 회차의 같은 줄을 두 번 적지 않게
  got.forEach(function (g) {
    var o = at[g.id]; if (!o) return; g.o = o; g.change = o['지금 판정'] !== g.r.판정;
    if (g.change && !done[g.id]) logs.push([now, g.id, o.차례, o['지금 판정'], g.r.판정, g.r.값, g.r.근거, g.r.까닭, dg_fmt_(g.r.잰때), g.r.판정 === '고장' ? (cards[g.id] && cards[g.id].넘길곳) || '' : '', '', s.round]);
  });
  dg_add_(lg, logs);
  got.forEach(function (g) {
    if (!g.o) return;
    dg_put_(sh, g.o._r, 13, [[g.r.판정, g.r.값, g.r.근거, g.r.까닭, dg_fmt_(g.r.잰때), now, g.change ? now : g.o['바뀐 때'], s.round]]);
    s.n[g.r.판정]++; if (g.change) s.ch++;
  });
}
function dg_run_(body) {
  var t0 = Date.now(), until = t0 + DG_MS_, pick = String(body && body.pick || 'auto'); if (['auto', 'day', 'week', 'all'].indexOf(pick) < 0) return { error: '모르는 고르기: ' + pick.slice(0, 20) };
  var b = dg_book_(true), out = { ok: true };
  if (dg_syncDue_(b)) { out.sync = dg_sync_(b, until); if (out.sync.more || Date.now() > until) { out.more = true; return out; } }
  var s = dg_state_();
  if (s && s.i < s.ids.length && t0 - s.t0 > DG_ROUND_DEAD_MS_) { dg_roundRow_(b, s, '멈춤', '이어 하지 못하고 새 회차로'); s = null; }
  if (!s || s.i >= s.ids.length) { s = dg_newRound_(b, pick); if (!s.ids.length) return Object.assign(out, { more: false, why: '이번에 볼 것이 없음' }); dg_stateSet_(s); dg_roundRow_(b, s, '하는 중'); }
  var cards = {}; dg_items_(DG_CARD_).items.forEach(function (k) { cards[k.id] = k; });
  var c = dg_ctx_();
  while (s.i < s.ids.length && Date.now() < until && !dg_off_()) {
    var got = [];
    while (got.length < DG_CHUNK_ && s.i + got.length < s.ids.length && (Date.now() < until || !got.length)) { var id = s.ids[s.i + got.length]; got.push({ id: id, r: dg_judge_(id, cards[id], c) }); }
    dg_write_(b, s, got, cards); s.i += got.length; dg_stateSet_(s);
  }
  var end = s.i >= s.ids.length; dg_roundRow_(b, s, end ? '끝' : '하는 중');
  return Object.assign(out, { more: !end, round: s.round, done: s.i, total: s.ids.length, n: s.n, changed: s.ch, ms: Date.now() - t0 });
}
function dg_status_() {
  var b = dg_book_(false); if (!b) return { ok: true, none: true };
  var n = { 정상: 0, 주의: 0, 고장: 0, '못 봄': 0, 안봄: 0 }, s = dg_state_(); dg_read_(b['물음'], DG_Q_).forEach(function (o) { if (o.번호) n[o['지금 판정'] || '안봄'] = (n[o['지금 판정'] || '안봄'] || 0) + 1; });
  return { ok: true, url: b.url, n: n, round: s ? { round: s.round, done: s.i, total: s.ids.length, at: dg_fmt_(s.t0) } : null };
}
// 구글 서버의 입구 — 화면 열쇠가 아니라 그 서비스 계정의 구글 표로 확인(FreeAi.js freeAi_serve_와 같은 길). 스크립트 잠금은 잡지 않는다: 몇 분 도는 동안 다른 저장을 막지 않게 진단끼리만 겹침을 막는다
function dg_serve_(body) {
  if (!nxTalk_verify_(body && body._idt, DG_SA_, DG_AUD_)) return { error: '인증 실패' };
  if (dg_off_()) return { stop: true, why: '진단이 꺼져 있음(' + DG_OFF_PROP_ + ')' };
  var lease = runLease_('dg_run', 360); if (!lease.ok) return { error: '다른 진단이 도는 중', wait: 60 };
  try { return body.action === 'diag_run' ? dg_run_(body) : body.action === 'diag_status' ? dg_status_() : { error: '모르는 부름' }; }
  catch (e) { return { error: '진단 오류: ' + dg_safe_(e && e.message || e).slice(0, 200) }; }
  finally { lease.release(); }
}
