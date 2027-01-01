// Diag.js — [2026-12-31] 진단 장부와 급한 알림. 세무사님 「권장대로 시행하라」(종합진단 계획서 1·2차례)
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
function dg_errs_(c, k, hit, more) { // 오류 기록 가운데 요즘 것 — 글에는 고객 이름이 있을 수 있어 수와 종류만
  var f = c.file('_오류기록.json'), list = dg_list_(f.j, '_오류기록.json'), from = c.now - dg_lim_(k, '시간') * 3600000;
  c.fresh(list.reduce(function (m, b) { return Math.max(m, dg_ms_(b && b.at)); }, 0), k.묵음시간, '_오류기록.json');
  var got = list.filter(function (b) { return b && dg_ms_(b.at) >= from && hit(b); }), kinds = {};
  got.forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
  var m = more ? more() : null; if (m && m.n) return { v: dg_up_(got.length + m.n, k), 값: (got.length + m.n) + '건', at: c.now, 표: m.표, 근거: '_오류기록.json 지난 ' + dg_lim_(k, '시간') + '시간 ' + got.length + '건, ' + m.글 };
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
// ---------- [2026-12-31 3차례] 빈 곳 채우기 — 쪽지(DiagNote.js)·구글 서버와 PC가 남긴 결과·드라이브·메일 설정을 읽는다 ----------
var DG_KNOWN_ = '아는것.json', DG_WEB_ = '바깥결과.json', DG_PC_RE_ = /^PC결과_.{1,40}\.json$/;
function dg_tail_(id) { return String(id || '').slice(-6); } // 파일 번호의 끝 여섯 자 — 장부에는 긴 번호를 적지 않는다
function dg_notes_(c, days) { // 지난 며칠 쪽지를 합침. 같은 파일은 뒤의 것
  var all = c.props(), by = {}, f = [], over = 0;
  for (var i = days - 1; i >= 0; i--) {
    var raw = all['DG_NOTE_' + dg_ymd_(c.now - i * 86400000)]; if (!raw) continue;
    var o = null; try { o = JSON.parse(raw); } catch (e) { o = null; } if (!o || o.깨짐) throw dg_no_('저장 쪽지 글이 깨짐');
    (o.s || []).forEach(function (x) { by[x[0]] = x; }); (o.f || []).forEach(function (x) { f.push(x); }); over += Number(o.넘침) || 0;
  }
  return { s: Object.keys(by).map(function (k) { return by[k]; }), f: f, over: over };
}
// 저장된 글을 다시 연다 — { t 글 } 또는 { gone 까닭 }. 휴지통에 넣으신 것은 탈이 아니다
function dg_saved_(c, id) {
  c.sv = c.sv || {}; if (c.sv[id]) return c.sv[id];
  var r; try { var f = DriveApp.getFileById(id); r = f.isTrashed() ? { trash: true } : { t: f.getBlob().getDataAsString('UTF-8') }; } catch (e) { r = /찾을 수 없|not found|does not exist|존재하지/i.test(String(e && e.message || e)) ? { gone: true } : { err: String(e && e.message || e) }; }
  return (c.sv[id] = r);
}
function dg_savedGone_(c) {
  var bad = [], miss = 0, s = dg_notes_(c, 2).s.slice(-15);
  s.forEach(function (x) { var r = dg_saved_(c, x[0]); if (r.gone || (r.t !== undefined && !r.t.trim())) bad.push(x); else if (r.err) miss++; });
  return { n: bad.length, 표: bad.map(function (x) { return x[0]; }), 글: '저장했다는 보고서 ' + s.length + '개 가운데 없거나 빈 것 ' + bad.length + (miss ? ', 못 연 것 ' + miss : '') + bad.slice(0, 5).map(function (x) { return ' · 사건 ' + x[1]; }).join('') };
}
// 보고서 대조 — 저장할 때 걸린 것은 지금 글로 다시 맞댄다(그 뒤에 고쳤으면 탈이 아님). 다시 맞대는 것은 여섯 개까지
function dg_reports_(c, k, kind) {
  var N = dg_notes_(c, 7); if (!N.s.length) throw dg_no_('지난 이레 동안 저장한 보고서의 대조 기록이 없음');
  var i = kind === 'cite' ? 2 : 4, bad = [], un = 0, left = 6;
  N.s.forEach(function (x) {
    if (x[i] === 0) { if (kind === 'cite' && x[3] > 0) un++; return; }
    if (left-- <= 0) { un++; return; }
    var r = dg_saved_(c, x[0]); if (r.trash || r.gone) return; // 없어진 것은 26-8이 본다
    var wc = r.err ? null : job_findCase_(x[1]); if (!wc) { un++; return; }
    if (kind === 'cite') { var z = citeCheck_(wc, citeStripTable_(r.t)); if (z.수.bad) bad.push([x, z.수.bad]); else if (z.수.warn + z.수.unk) un++; }
    else { var y = citeTaxFigures_(wc, r.t); if (y.없음.length) { if (y.저장본수) bad.push([x, y.없음.length]); else un++; } }
  });
  if (N.over) un += N.over;
  return { v: bad.length ? '고장' : un ? '주의' : '정상', 값: '보고서 ' + N.s.length + '개 가운데 ' + (kind === 'cite' ? '없는 인용 ' : '저장본과 다른 것 ') + bad.length + ' · 못 맞댄 것 ' + un, at: c.now, 표: bad.map(function (b) { return b[0][0]; }),
    근거: '지난 이레 저장한 보고서 ' + N.s.length + '개' + bad.slice(0, 6).map(function (b) { return ' · 사건 ' + b[0][1] + ' 파일 …' + dg_tail_(b[0][0]) + ' ' + b[1] + '곳'; }).join('') + (un ? ' · 못 맞댄 것 ' + un + '개' : '') };
}
function dg_web_(c, k, part) { // 구글 서버가 열어 본 결과. 우리 자리의 탈만 고장, 남의 자리가 막은 것은 「못 맞댐」
  var f = c.file(DG_WEB_, dg_dir_), x = f.j[part]; if (!x) throw dg_no_(DG_WEB_ + '에 ' + part + ' 칸이 없음');
  var at = c.fresh(dg_ms_(x.at), k.묵음시간, DG_WEB_), l = dg_list_(x.items, DG_WEB_ + ' ' + part); if (!l.length) throw dg_no_('열어 본 것이 하나도 없음');
  var bad = l.filter(function (y) { return y.r === '안 열림'; }), slow = l.filter(function (y) { return y.r === '느림'; }), un = l.filter(function (y) { return y.r === '못 봄'; }), nm = function (y) { return dg_safe_(y.n).slice(0, 60) + '(' + (y.c || '답 없음') + ')'; };
  return { n: l.length, bad: bad.length, slow: slow.length, un: un.length, at: at, 표: bad.map(function (y) { return y.n; }), 글: '연 것 ' + l.length + '개, 안 열림 ' + bad.length + ', 느림 ' + slow.length + ', 못 봄 ' + un.length + bad.concat(slow).slice(0, 6).map(function (y) { return ' · ' + nm(y); }).join('') };
}
function dg_pcs_(c, k) { // PC마다 한 파일
  if (!c.pc) { c.pc = []; var it = dg_dir_().getFiles(); while (it.hasNext()) { var n = it.next().getName(); if (DG_PC_RE_.test(n)) c.pc.push(n); } }
  if (!c.pc.length) throw dg_no_('PC가 남긴 결과 파일이 없음');
  return c.pc.map(function (n) { var f = c.file(n, dg_dir_); return { j: f.j, at: f.at, n: String(f.j.pc || n).slice(0, 30) }; });
}
function dg_known_(c) { // 아는 것 목록 — 세무사님이 정하신 것만 들어간다(점검이 스스로 넣지 않음). 파일이 없으면 빈 목록, 깨졌으면 못 봄
  if (!dg_file_(dg_dir_(), DG_KNOWN_)) return { none: true, 열린파일: [], 전달주소: [], 필터: [] };
  var j = c.file(DG_KNOWN_, dg_dir_).j; return { 열린파일: j.열린파일 || [], 전달주소: j.전달주소 || [], 필터: j.필터 || [] };
}
function dg_open_(c) { // 「링크가 있으면 누구나」 — 드라이브에 한 번 묻는다
  if (c.op) return c.op;
  var out = [], tok = null, n = 0;
  do {
    var r = Drive.Files.list({ q: "(visibility = 'anyoneWithLink' or visibility = 'anyoneCanFind') and 'me' in owners and trashed = false", pageSize: 1000, pageToken: tok || undefined, fields: 'nextPageToken,incompleteSearch,files(id,parents)' });
    if (!r || !r.files || r.incompleteSearch) throw dg_no_('드라이브가 공유 목록을 다 주지 않음');
    out = out.concat(r.files); tok = r.nextPageToken; n++;
  } while (tok && n < 10);
  if (tok) throw dg_no_('열린 파일이 너무 많아 다 세지 못함');
  return (c.op = out);
}
function dg_inCase_(c, f, cases) { // 위 폴더를 따라 올라가 사건 폴더인지
  c.up = c.up || {}; var p = (f.parents || [])[0], i = 0, path = [], hit = '';
  while (p && i++ < 10) {
    if (cases[p]) { hit = cases[p]; break; } if (c.up[p] !== undefined && typeof c.up[p] === 'object') { hit = c.up[p].hit; break; }
    path.push(p); var g = Drive.Files.get(p, { fields: 'id,parents' }); p = (g.parents || [])[0];
  }
  path.forEach(function (q) { c.up[q] = { hit: hit }; }); return hit;
}
function dg_mail_(path) {
  var r = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/settings/' + path, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }), code = r.getResponseCode();
  if (code !== 200) throw dg_no_('메일 설정을 읽지 못함(' + path + ' ' + code + ')');
  return JSON.parse(r.getContentText() || '{}');
}
var DG_M_ = {
  '진단-0317': function (c) {
    var all = c.props(), n = 0, on = [c.now, c.now - 86400000].map(function (d) { return 'AI_USE_' + dg_ymd_(d); }).filter(function (x) { return all[x]; }); if (!on.length) throw dg_no_('무료 AI 쓰임 기록이 이틀 동안 없음');
    on.forEach(function (x) { var o; try { o = JSON.parse(all[x]); } catch (e) { throw dg_no_(x + ' 글이 깨짐'); } Object.keys(o).forEach(function (y) { n += Number(o[y]) || 0; }); });
    var f = dg_notes_(c, 2).f; return { v: f.length ? '고장' : '정상', 값: f.length + '번', at: c.now, 표: f.map(function (x) { return x.join(' '); }), 근거: 'AI에 물은 기록 ' + n + '번, 무료가 막힌 바로 뒤 유료로 적힌 것 ' + f.length + '번' + f.slice(0, 5).map(function (x) { return ' · ' + x[0] + ' ' + x[1]; }).join('') };
  },
  '진단-0344': function (c, k) { return dg_reports_(c, k, 'cite'); },
  '진단-0407': function (c, k) { return dg_reports_(c, k, 'tax'); },
  '진단-0355': function (c) { // 저장한 보고서에 다른 고객의 이름이 있는지. 그 사건 기록에 나오는 이름과 여러 보고서에 두루 나오는 이름은 뺀다
    var s = dg_notes_(c, 7).s.slice(-20); if (!s.length) throw dg_no_('지난 이레 동안 저장한 보고서 기록이 없음');
    var cs = brfCases_(); if (!cs.length) throw dg_no_('사건 목록을 읽지 못함');
    var nm = {}; cs.forEach(function (x) { var n = String(x.고객명 || '').replace(/\s+/g, ''); if (/^[가-힣]{3,5}$/.test(n) && !awVirtual_(x)) (nm[n] = nm[n] || []).push(x); });
    var hits = [], cnt = {}, seen = 0, miss = 0;
    s.forEach(function (x) {
      var wc = job_findCase_(x[1]), r = dg_saved_(c, x[0]); if (r.trash || r.gone) return; if (!wc || r.err) { miss++; return; } seen++;
      var own = JSON.stringify(wc), cid = String(wc.고객ID || '');
      Object.keys(nm).forEach(function (n) {
        if (r.t.indexOf(n) < 0 || own.indexOf(n) >= 0 || nm[n].some(function (o) { return String(o.id) === String(wc.id) || (cid && String(o.고객ID || '') === cid); })) return;
        cnt[n] = cnt[n] || {}; cnt[n][wc.id] = 1; hits.push({ n: n, x: x, sure: nm[n].some(function (o) { var t = String(o.사건명 || ''); return t.length >= 8 && r.t.indexOf(t) >= 0; }) });
      });
    });
    if (!seen) throw dg_no_('보고서를 하나도 열지 못함');
    hits = hits.filter(function (h) { return h.sure || Object.keys(cnt[h.n]).length < 3; }); var sure = hits.filter(function (h) { return h.sure; });
    return { v: sure.length ? '고장' : hits.length || miss ? '주의' : '정상', 값: '섞임 ' + sure.length + ' · 살필 것 ' + (hits.length - sure.length), at: c.now, 표: sure.map(function (h) { return h.x[0]; }), 근거: '보고서 ' + seen + '개를 다른 고객 이름과 맞댐' + (miss ? ', 못 연 것 ' + miss : '') + sure.concat(hits.filter(function (h) { return !h.sure; })).slice(0, 6).map(function (h) { return ' · 사건 ' + h.x[1] + ' 파일 …' + dg_tail_(h.x[0]) + (h.sure ? ' 다른 사건의 이름과 사건명' : ' 다른 고객과 같은 이름'); }).join('') };
  },
  '진단-0366': function (c) { // 고객에게 나간 글마다 어느 길로 나갔는지 — 대표님이 누르신 길과 정해 두신 자동 확인 글 말고 다른 표시가 있는지
    var from = c.now - 7 * 86400000, l = eumRows_(EUM_M_, EUM_MH_).rows.filter(function (m) { return Number(m.때) >= from && m.누가 !== 'c'; }); if (!l.length) throw dg_no_('지난 이레 동안 고객에게 나간 글이 없음');
    var odd = l.filter(function (m) { return !(m.누가 === 't' && /^(|tg|fastT|fin|rep|기장 안내|visit:.*|sign:.*)$/.test(String(m.표시 || ''))) && !(m.누가 === 's' && m.표시 === 'ack'); });
    var auto = l.filter(function (m) { return m.누가 === 's'; }).length;
    return { v: odd.length ? '주의' : '정상', 값: '나간 글 ' + l.length + ' · 확인 자리를 모르는 것 ' + odd.length, at: c.now, 근거: '이음챗 글 지난 이레 ' + l.length + '개, 정해 두신 자동 글 ' + auto + '개, 어느 길인지 모르는 것 ' + odd.length + '개' + odd.slice(0, 5).map(function (m) { return ' · ' + dg_fmt_(Number(m.때)); }).join('') };
  },
  '진단-0468': function (c, k) { // 기장 진행판의 4대보험 취득·상실 신고 줄 — 기한이 지났는데 신고 단계가 아닌 것
    var id = c.props().BK_SHEET_ID; if (!id) throw dg_no_('기장 장부가 이어져 있지 않음');
    var sh = SpreadsheetApp.openById(id).getSheetByName('진행판'); if (!sh || sh.getLastRow() < 2) throw dg_no_('기장 진행판이 비어 있음');
    var v = sh.getRange(1, 1, sh.getLastRow(), 12).getDisplayValues(), h = v[0].map(function (x) { return String(x).trim(); }), at = {}; ['거래처번호', '신고', '기한', '단계'].forEach(function (n) { at[n] = h.indexOf(n); if (at[n] < 0) throw dg_no_('기장 진행판에 ' + n + ' 칸이 없음'); });
    var l = v.slice(1).filter(function (r) { return /^4대보험 (취득|상실) 신고/.test(r[at.신고]); }); if (!l.length) throw dg_no_('진행판에 입사·퇴사 신고 줄이 없음');
    var today = dg_fmt_(c.now).slice(0, 10), soon = dg_fmt_(c.now + dg_lim_(k, '주의일') * 86400000).slice(0, 10), open = l.filter(function (r) { return !/^(신고|납부서 전달|끝|해당 없음)$/.test(String(r[at.단계]).trim()); });
    var odd = open.filter(function (r) { return !dg_ms_(r[at.기한]); }), late = open.filter(function (r) { return dg_ms_(r[at.기한]) && r[at.기한].slice(0, 10) < today; }), near = open.filter(function (r) { return dg_ms_(r[at.기한]) && r[at.기한].slice(0, 10) >= today && r[at.기한].slice(0, 10) <= soon; });
    return { v: late.length ? '고장' : near.length || odd.length ? '주의' : '정상', 값: '기한 넘김 ' + late.length + ' · 다가옴 ' + near.length, at: c.now, 표: late.map(function (r) { return r[at.거래처번호] + r[at.기한] + String(r[at.신고]).slice(0, 8); }), 근거: '기장 진행판 입사·퇴사 신고 ' + l.length + '줄, 신고 안 됨 ' + open.length + (odd.length ? ', 기한 없음 ' + odd.length : '') + late.slice(0, 5).map(function (r) { return ' · 거래처 ' + dg_safe_(r[at.거래처번호]) + ' 기한 ' + r[at.기한]; }).join('') };
  },
  '진단-0484': function (c, k) { var w = dg_web_(c, k, 'links'); return { v: w.bad ? '고장' : w.slow || w.un ? '주의' : '정상', 값: '안 열림 ' + w.bad + ' · 느림 ' + w.slow + ' · 못 봄 ' + w.un, at: w.at, 표: w.표, 근거: w.글 }; },
  '진단-0488': function (c) {
    var kn = dg_known_(c), l = dg_open_(c), cases = {}; var cs = brfCases_(); if (!cs.length) throw dg_no_('사건 목록을 읽지 못함'); cs.forEach(function (x) { if (x.폴더ID) cases[String(x.폴더ID)] = String(x.id); });
    var x = l.filter(function (f) { return kn.열린파일.indexOf(f.id) < 0; }); if (x.length > 200) throw dg_no_('까닭을 모르는 열린 파일이 ' + x.length + '개라 하나씩 보지 못함');
    var cust = [], other = 0; x.forEach(function (f) { var h = cases[f.id] || dg_inCase_(c, f, cases); if (h) cust.push([f.id, h]); else other++; });
    return { v: cust.length ? '고장' : other ? '주의' : '정상', 값: '고객 자료 ' + cust.length + ' · 까닭 모름 ' + other, at: c.now, 표: cust.map(function (y) { return y[0]; }), 근거: '링크로 열린 것 ' + l.length + '개, 아는 것 ' + (l.length - x.length) + '개, 사건 폴더 안 ' + cust.length + '개, 그 밖 ' + other + '개' + cust.slice(0, 6).map(function (y) { return ' · 사건 ' + y[1] + ' 파일 …' + dg_tail_(y[0]); }).join(''), 까닭: kn.none ? '아는 목록이 아직 없음' : '' };
  },
  '진단-0506': function (c, k) {
    var p = dg_pcs_(c, k), off = [], old = [], no = [];
    p.forEach(function (x) {
      var d = x.j.defender; try { c.fresh(x.at, k.묵음시간, x.n); if (!d || typeof d.on !== 'boolean') throw dg_no_(x.n + ' 보안 상태가 없음'); } catch (e) { no.push(e.message); return; }
      if (!d.on) off.push(x.n); else { var last = Math.max(dg_ms_(d.quick), dg_ms_(d.full)); if (!last || c.now - last > dg_lim_(k, '주의일') * 86400000) old.push(x.n); }
    });
    if (!off.length && !old.length && no.length) throw dg_no_(no.join(' / '));
    return { v: off.length ? '고장' : old.length ? '주의' : '정상', 값: 'PC ' + p.length + '대 · 꺼짐 ' + off.length + ' · 오래됨 ' + old.length, at: Math.min.apply(null, p.map(function (x) { return x.at; })), 표: off, 까닭: no.join(' / '), 근거: 'PC 결과 ' + p.map(function (x) { var d = x.j.defender || {}; return x.n + ' 실시간 검사 ' + (d.on === true ? '켜짐' : d.on === false ? '꺼짐' : '모름') + ', 마지막 검사 ' + (d.quick || d.full || '없음'); }).join(' · ') };
  },
  '진단-0530': function (c, k) { // 「먼저 적을 것」 탭에 적으신 것 — 「모름 없음」으로 시작하면 정상
    var b = dg_book_(false), o = b && dg_read_(b['먼저 적을 것'], DG_FIRST_).filter(function (x) { return x.번호 === '진단-0530'; })[0]; if (!o || !o['적을 내용']) throw dg_no_('「먼저 적을 것」 탭에 아직 적지 않으심');
    var at = c.fresh(dg_ms_(String(o['적은 날']).replace(/[.\/]\s*/g, '-')), k.묵음시간, '적으신 것'), t = o['적을 내용'], v = /^모름 없음/.test(t) ? '정상' : /^살필 것/.test(t) ? '주의' : /^모르는 (기기|나라)/.test(t) ? '고장' : ''; if (!v) throw dg_no_('적으신 글의 첫머리가 「모름 없음」「살필 것」「모르는 기기」「모르는 나라」가 아님');
    return { v: v, 값: v === '정상' ? '모름 없음' : v === '주의' ? '살필 것 있음' : '모르는 기기나 나라', at: at, 근거: '「먼저 적을 것」 탭 ' + o['적은 날'] + '에 적으심' };
  },
  '진단-0585': function (c) { // 어제보다 새로 열린 파일. 처음 보는 날은 견줄 것이 없어 못 봄
    var l = dg_open_(c).map(function (f) { return dg_tail_(f.id); }), d = dg_ymd_(c.now), p = dg_props_(), raw = p.getProperty('DIAG_OPEN'), s = null; if (raw) { try { s = JSON.parse(raw); } catch (e) { s = null; } }
    if (l.length > 650) throw dg_no_('열린 파일이 650개를 넘어 견주지 못함');
    if (!s || s.d !== d) { s = { d: d, pd: s ? s.d : '', prev: s ? s.cur : null, cur: '' }; } // 하루의 첫 번째에 어제 것을 붙들어 두고 그날은 그것과 견준다
    s.cur = l.join(''); p.setProperty('DIAG_OPEN', JSON.stringify(s)); if (s.prev == null) throw dg_no_('견줄 앞날 목록이 없음(오늘 것부터 쌓음)');
    var was = {}; for (var i = 0; i < s.prev.length; i += 6) was[s.prev.slice(i, i + 6)] = 1; var add = l.filter(function (x) { return !was[x]; });
    return { v: add.length ? '주의' : '정상', 값: '새로 열린 파일 ' + add.length, at: c.now, 표: add, 근거: '링크로 열린 것 ' + l.length + '개, ' + s.pd + '보다 새로 열린 것 ' + add.length + '개' + add.slice(0, 6).map(function (x) { return ' · …' + x; }).join('') };
  },
  '진단-0586': function (c) {
    var kn = dg_known_(c), auto = dg_mail_('autoForwarding'), adr = dg_mail_('forwardingAddresses').forwardingAddresses || [], fl = dg_mail_('filters').filter || [], ok = function (a) { return kn.전달주소.indexOf(a) >= 0; };
    var on = []; if (auto.enabled && !ok(auto.emailAddress)) on.push('auto:' + auto.emailAddress); fl.forEach(function (f) { var a = f.action && f.action.forward; if (a && !ok(a)) on.push('f:' + f.id); });
    var idle = adr.filter(function (a) { return !ok(a.forwardingEmail); }).length, fresh = kn.none ? 0 : fl.filter(function (f) { return kn.필터.indexOf(f.id) < 0 && !(f.action && f.action.forward); }).length;
    return { v: on.length ? '고장' : idle || fresh ? '주의' : '정상', 값: '모르는 전달 ' + on.length + ' · 살필 것 ' + (idle + fresh), at: c.now, 표: on, 근거: '메일 설정: 자동 전달 ' + (auto.enabled ? '켜짐' : '꺼짐') + ', 전달 주소 ' + adr.length + '개, 필터 ' + fl.length + '개, 모르는 곳으로 보내는 것 ' + on.length + '개', 까닭: kn.none ? '아는 목록이 아직 없음' : '' };
  },
  '진단-0611': function (c, k) { // PC가 켜져 있지 않아 안 돈 것도 백업이 안 된 것이다 — 마지막으로 된 때로 센다
    var l = []; dg_pcs_(c, k).forEach(function (x) { if (x.j.backup === undefined) return; dg_list_(x.j.backup, x.n + ' backup').forEach(function (b) { l.push({ n: dg_safe_(b.name).slice(0, 30), at: dg_ms_(b.at), ok: b.ok !== false, mb: b.mb }); }); }); if (!l.length) throw dg_no_('백업 기록이 비어 있음');
    var hr = function (b) { return b.at ? (c.now - b.at) / 3600000 : Infinity; }, bad = l.filter(function (b) { return hr(b) > dg_lim_(k, '고장') || !b.ok; }), warn = l.filter(function (b) { return bad.indexOf(b) < 0 && hr(b) > dg_lim_(k, '주의'); });
    return { v: bad.length ? '고장' : warn.length ? '주의' : '정상', 값: '항목 ' + l.length + ' · 멈춤 ' + bad.length + ' · 늦음 ' + warn.length, at: Math.max.apply(null, l.map(function (b) { return b.at; })) || c.now, 표: bad.map(function (b) { return b.n; }), 근거: l.map(function (b) { return b.n + ' 마지막 ' + (dg_fmt_(b.at) || '없음') + (b.mb != null ? ' ' + b.mb + 'MB' : '') + (b.ok ? '' : ' 실패'); }).join(' · ') };
  },
  '진단-0165': function (c, k) { var b = dg_beat_(c, k, '아침 브리핑'); return { v: b.on ? '정상' : '고장', 값: b.n + '번', at: c.now, 근거: '속성 ' + b.key + ' = ' + b.n + '번' }; },
  '진단-0208': function (c, k) {
    var ym = Utilities.formatDate(new Date(c.now), 'Asia/Seoul', 'yyyy-MM'), rows = uwCostRows_(ym); if (!rows) throw dg_no_('이번 달 비용 기록을 읽지 못함');
    var prev = uwCostRows_(uwYmPrev_(ym)); if (!prev) throw dg_no_('지난달 비용 기록을 읽지 못함');
    rows = prev.concat(rows); var last = rows.reduce(function (m, x) { return Math.max(m, dg_ms_(x.d)); }, 0); c.fresh(last, k.묵음시간, '비용 기록');
    var s = {}; rows.forEach(function (x) { if (x.caseId) s[x.caseId] = (s[x.caseId] || 0) + x.won; });
    var lim = dg_lim_(k, '주의'), hi = dg_lim_(k, '고장'), over = Object.keys(s).filter(function (id) { return s[id] > lim; }).sort(function (a, b) { return s[b] - s[a]; });
    return { v: over.length ? (s[over[0]] > hi ? '고장' : '주의') : '정상', 값: over.length + '건 넘음', at: c.now, 표: over.filter(function (id) { return s[id] > hi; }), 근거: '비용 기록 시트 지난달·이번 달, 사건 ' + Object.keys(s).length + '건 가운데 ' + lim + '원 넘은 것 ' + over.length + '건' + over.slice(0, 5).map(function (id) { return ' · ' + id + ' ' + Math.round(s[id]) + '원'; }).join('') };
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
  '진단-0339': function (c, k) { return dg_errs_(c, k, function (b) { return b.kind === 'tool' && /파일 주소가 없습니다|파일이 드라이브에 없습니다|전 파일 그대로입니다/.test(String(b.message) + ' ' + String(b.detail || '')); }, function () { return dg_savedGone_(c); }); },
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
    var f = c.file('_환경감시결과.json'), p = c.file('_성능찾기.json'), cap = dg_list_(p.j.news, '_성능찾기.json news'), w = f.j.wehago, wl = Array.isArray(w) ? w : (w && Array.isArray(w.items) ? w.items : []);
    if (!w) throw dg_no_('_환경감시결과.json 에 wehago 칸이 없음');
    c.fresh(dg_ms_(p.j.at), 9 * 24, '_성능찾기.json'); // 주마다 도는 일
    var hit = cap.concat(wl).filter(function (x) { return /유출|침해|해킹|보안 사고|breach|security incident/i.test(JSON.stringify(x)); }).length;
    return { v: hit ? '주의' : '정상', 값: hit + '건', at: c.fresh(f.at, k.묵음시간, '_환경감시결과.json'), 근거: '_성능찾기.json·_환경감시결과.json 새 소식 ' + (cap.length + wl.length) + '건 가운데 사고 낱말 ' + hit + '건' };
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
  '진단-0638': function (c, k) {
    var e = null, w = null, no = []; try { e = dg_errs_(c, k, function (b) { return /^(js|promise|wiring)$/.test(String(b.kind)); }); } catch (x) { if (!x.dgNo) throw x; no.push(x.message); }
    try { w = dg_web_(c, k, 'screens'); } catch (x) { if (!x.dgNo) throw x; no.push(x.message); }
    if (!e && !w) throw dg_no_(no.join(' / '));
    var bad = w ? w.bad : 0, slow = w ? w.slow : 0, v = bad || (e && e.v === '고장') ? '고장' : slow || (e && e.v === '주의') ? '주의' : '정상';
    if (v === '정상' && no.length) throw dg_no_('일부만 봄. ' + no.join(' / '));
    return { v: v, 값: (w ? '화면 ' + w.n + '개 가운데 안 열림 ' + bad + (slow ? ' · 느림 ' + slow : '') : '화면은 못 봄') + ' · 오류 ' + (e ? e.값 : '못 봄'), at: w ? w.at : e.at, 표: w ? w.표 : [], 까닭: no.join(' / '), 근거: (w ? w.글 : '') + (w && e ? ' / ' : '') + (e ? e.근거 : '') };
  },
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
  if (r.v === '정상' && k.온전 !== true) return Object.assign(no('일부만 봄. 본 데까지는 탈 없음' + (k.안본것 ? '. 안 본 것: ' + k.안본것 : '') + (r.까닭 ? '. ' + r.까닭 : ''), r.at, val, ev), { 탈없음: true });
  return { 판정: r.v, 값: val, 근거: ev, 까닭: dg_safe_(r.까닭 || ''), 잰때: r.at || 0, 표: (r.표 || []).map(String), 탈없음: r.v !== '고장' };
}

// ---------- [2026-12-31 3차례] 급한 알림 — 카드에 「급한종류」가 있는 물음이 고장일 때만 텔레그램으로. 나머지 고장은 아침 브리핑(DiagNote.js) ----------
//  답이 없으시면 30분 뒤·2시간 뒤 다시, 그다음은 아침 브리핑 맨 위. 때는 구글 서버가 30분마다 불러 맞춘다(job 서버의 예약·1분 틱을 쓰지 않음).
//  이미 알린 것은 다시 울리지 않는다. 다른 파일·다른 사건이 새로 걸리면 새 알림이다. 다시 재어 고장이 아니면 닫는다. 끄기: 스크립트 속성 DIAG_ALERT_OFF = 1
var DG_AL_1_ = 20 * 60000, DG_AL_2_ = 110 * 60000; // 부르는 때가 몇 분 어긋나도 그 차례에 나가게 조금 이르게 본다
var DG_AL_MAX_ = 16, DG_LEAK_ = '자료 유출', DG_KINDS_ = ['세액 오류', '기한 놓침', '자료 유출', '돈', '백업 멈춤'];
function dg_alerts_() { var v = dg_props_().getProperty('DIAG_ALERT'); if (!v) return []; var a = JSON.parse(v); if (!Array.isArray(a)) throw new Error('급한 알림 기록이 깨짐'); return a; }
function dg_alertsSet_(a) { // 속성 한 칸은 9KB — 답하신 것의 글부터 비우고, 그래도 크면 오래된 것의 글을 줄인다(알림 자체는 버리지 않음)
  var big = function () { return Utilities.newBlob(JSON.stringify(a)).getBytes().length > 8500; };
  a.forEach(function (x) { if (x.답) x.글 = ''; });
  for (var i = 0; i < a.length && big(); i++) { a[i].글 = a[i].글.slice(0, 40); a[i].표 = a[i].표.slice(-15); }
  dg_props_().setProperty('DIAG_ALERT', JSON.stringify(a));
}
function dg_alertOn_() { return String(dg_props_().getProperty('DIAG_ALERT_OFF') || '') !== '1'; }
function dg_mark_(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
// 보낸다 — 봇이 안 되면 문자로(다른 급한 알림과 같은 길). 못 보냈으면 mid도 sms도 없이 돌려주어 다음 부름에서 다시 보낸다
function dg_alertSend_(x, head) {
  var t = head + ' [' + x.종류 + '] ' + x.이름 + '\n' + x.글, sms = null;
  var r = ownerAlert_(t, function () { return (sms = booking_sendSMS(PropertiesService.getScriptProperties().getProperty('NX_REMINDER_PHONE') || BOOKING_OWNER_PHONE, '[NX] ' + (head + ' ' + x.종류 + ' ' + x.이름).slice(0, 60) + (x.nid ? ' job.netax.kr/m/?a=' + x.nid : ''))); }, { buttons: tg_naButtons_(x.nid), alert: { lines: 6, chars: 330 } });
  if (r && r.ok && r.via === 'telegram') { x.mid = r.mid; return true; }
  return !!(r && r.ok && r.via === 'sms' && sms && sms.success !== false);
}
function dg_answer_(x) { var it = x.nid ? notifyGet_(x.nid) : null; return it && it.status !== '대기' && it.status || ''; }
// 저절로 풀린 알림이 대시보드 「대기」에 남지 않게 알림 기록에도 적는다
function dg_logDone_(nid) {
  try { withLockStrict_(5000, function () { var a = notifyLog_(), hit = false; a.forEach(function (x) { if (x.id === nid && x.status === '대기') { x.status = '풀림'; x.answeredAt = dg_fmt_(Date.now()); hit = true; } }); if (hit) dg_props_().setProperty(NOTIFY_LOG_PROP_, JSON.stringify(a)); }); }
  catch (e) { console.error('풀린 알림을 기록에 적지 못함: ' + (e && e.message || e)); }
}
// 이번에 본 것으로 알림을 열고 닫는다. 돌려줌 { 보냄, 닫음, 못보냄 }
function dg_alertRound_(got, cards) {
  var out = { 보냄: 0, 닫음: 0, 못보냄: 0 }; if (!dg_alertOn_()) return out;
  var a = dg_alerts_(), keep = [], dirty = false;
  got.forEach(function (g) {
    var k = cards[g.id], x = a.filter(function (y) { return y.id === g.id; })[0]; if (!k || DG_KINDS_.indexOf(k.급한종류) < 0) return;
    if (g.r.판정 !== '고장') {
      if (x && g.r.탈없음) { a.splice(a.indexOf(x), 1); dirty = true; out.닫음++; if (!x.답) dg_logDone_(x.nid); if (x.mid) { try { tg_edit_('main', x.mid, '✅ [' + x.종류 + '] ' + x.이름 + '\n다시 재니 고장이 아닙니다(' + dg_fmt_(Date.now()).slice(5) + ')', []); } catch (e) {} } }
      return; // 못 봄이면 그대로 둔다 — 못 본 것은 풀린 것이 아니다
    }
    var marks = (g.r.표 || []).map(dg_mark_).slice(0, 40), fresh = x ? marks.filter(function (m) { return x.표.indexOf(m) < 0; }) : marks;
    if (x && !fresh.length) return;
    var n = { id: g.id, 종류: k.급한종류, 이름: dg_safe_(k.이름 || k.no).slice(0, 40), 글: dg_safe_(g.r.값).slice(0, 90) + '\n' + dg_safe_(g.r.근거).slice(0, 110) + (k.조치 ? '\n할 일: ' + dg_safe_(k.조치).slice(0, 80) : ''), at: Date.now(), re: 0, 답: '', 표: x ? x.표.concat(fresh).slice(-60) : marks };
    if (x) a.splice(a.indexOf(x), 1); a.push(n); dirty = true; keep.push(n);
  });
  if (!dirty) return out;
  if (a.length > DG_AL_MAX_) a = a.filter(function (x) { return !x.답 || keep.indexOf(x) >= 0; }).slice(-DG_AL_MAX_);
  dg_alertsSet_(a); // 보내기 전에 적는다 — 보내다 끊겨도 같은 것을 두 번 울리지 않고, 못 보낸 것은 다음 부름이 보낸다
  keep.forEach(function (x) { if (dg_alertOpen_(x)) out.보냄++; else out.못보냄++; dg_alertsSet_(a); });
  return out;
}
function dg_alertOpen_(x) {
  if (!x.nid) x.nid = notifyLogAdd_('[' + x.종류 + '] ' + x.이름 + ' — ' + x.글.replace(/\n/g, ' '), '');
  x.sent = dg_alertSend_(x, x.id === '시험' ? '🧪' : '🚨') ? 1 : 0; x.at = Date.now(); return !!x.sent;
}
// 답이 없는 것을 다시 — 30분, 2시간 한 번씩
function dg_remind_() {
  var out = { ok: true, 기다림: 0, 다시: 0, 못보냄: 0 }; if (!dg_alertOn_()) return out;
  var a = dg_alerts_(), dirty = false, now = Date.now();
  a.forEach(function (x) {
    if (x.답) return; var s = dg_answer_(x) || (now - x.at > 7 * 86400000 ? '이레 동안 답 없음' : ''); if (s) { x.답 = s; dirty = true; return; } // 이레가 지나면 맨 위에서 내린다(고장 줄에는 남음)
    out.기다림++; if (!x.sent) { if (dg_alertOpen_(x)) out.다시++; else out.못보냄++; dirty = true; return; }
    var el = now - x.at, step = x.re < 2 && el >= DG_AL_2_ ? 2 : x.re < 1 && el >= DG_AL_1_ ? 1 : 0; if (!step) return;
    var old = x.mid; if (!dg_alertSend_(x, '🔁 다시 알림')) { out.못보냄++; return; }
    x.re = step; dirty = true; out.다시++;
    if (old && old !== x.mid) { try { tg_api_('editMessageReplyMarkup', { chat_id: dg_props_().getProperty('TG_CHAT_ID'), message_id: old, reply_markup: { inline_keyboard: [] } }); } catch (e) {} }
  });
  a = a.filter(function (x) { if (x.id === '시험' && (x.답 || now - x.at > 86400000)) { dirty = true; return false; } return true; });
  if (dirty) dg_alertsSet_(a); return out;
}
function dg_test_() { // 시험 경보 — 진짜와 같은 길로 하나. 답하시거나 하루가 지나면 사라진다
  var a = dg_alerts_().filter(function (x) { return x.id !== '시험'; }), x = { id: '시험', 종류: '시험', 이름: '급한 알림 시험', 글: '답하지 않으시면 30분 뒤, 2시간 뒤 다시 옵니다.', at: Date.now(), re: 0, 답: '', 표: [] };
  a.push(x); dg_alertsSet_(a); var ok = dg_alertOpen_(x); dg_alertsSet_(a); return { ok: ok, error: ok ? undefined : '시험 경보를 보내지 못함' };
}
// 구글 서버가 열어 본 결과를 드라이브에 둔다 — 정해진 칸과 길이만 받는다
function dg_put_web_(body) {
  var dir = dg_dir_(), f = dg_file_(dir, DG_WEB_), j = {}, now = dg_fmt_(Date.now()); if (f) { try { j = JSON.parse(f.getBlob().getDataAsString('UTF-8')) || {}; } catch (e) { j = {}; } }
  var n = 0; ['screens', 'links'].forEach(function (p) {
    if (!Array.isArray(body[p])) return;
    j[p] = { at: now, items: body[p].slice(0, 300).map(function (x) { return { n: String(x && x.n || '').replace(/^https?:\/\//, '').slice(0, 120), r: ['열림', '느림', '안 열림', '못 봄'].indexOf(x && x.r) < 0 ? '못 봄' : x.r, c: Number(x && x.c) || 0, ms: Number(x && x.ms) || 0 }; }) }; n++;
  });
  if (!n) return { error: '받을 것이 없음' }; j.at = now;
  if (f) f.setContent(JSON.stringify(j)); else dir.createFile(DG_WEB_, JSON.stringify(j), 'application/json'); return { ok: true };
}

// ---------- 한 회차 — 5분 안쪽에서 멈추고 다음 부름에서 잇는다 ----------
function dg_state_() { try { var s = JSON.parse(dg_props_().getProperty(DG_RUN_PROP_) || 'null'); return s && Array.isArray(s.ids) ? s : null; } catch (e) { return null; } }
function dg_stateSet_(s) { dg_props_().setProperty(DG_RUN_PROP_, JSON.stringify(s)); }
function dg_roundRow_(b, s, status, note) {
  var sh = b['회차'], o = dg_read_(sh, DG_ROUND_).filter(function (x) { return x.회차 === s.round; })[0], n = s.n;
  dg_put_(sh, o ? o._r : sh.getLastRow() + 1, 1, [[s.round, s.pick, dg_fmt_(s.t0), status === '하는 중' ? '' : dg_fmt_(Date.now()), status, s.ids.length, s.i, n.정상, n.주의, n.고장, n['못 봄'], s.ch, note || '']]);
}
function dg_pick_(rows, pick, now, cards) {
  return rows.filter(function (o) {
    if (!/^진단-/.test(o.번호) || o.켬 === '아니오' || !/^일일/.test(o.점검)) return false;
    if (pick === 'urgent') return !!(cards[o.번호] && DG_KINDS_.indexOf(cards[o.번호].급한종류) >= 0);
    var week = /매주/.test(o.점검); if (pick === 'day') return !week; if (pick === 'week') return week; if (pick === 'all') return true;
    return !week || !(now - dg_ms_(o['마지막 본 때']) < DG_WEEK_MS_);
  }).map(function (o) { return o.번호; });
}
function dg_newRound_(b, pick, cards) {
  var m = 0; dg_read_(b['회차'], DG_ROUND_).forEach(function (o) { var x = /^회차-(\d+)$/.exec(o.회차); if (x) m = Math.max(m, +x[1]); });
  var ids = dg_pick_(dg_read_(b['물음'], DG_Q_), pick, Date.now(), cards), seen = {};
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
  var t0 = Date.now(), until = t0 + DG_MS_, pick = String(body && body.pick || 'auto'); if (['auto', 'day', 'week', 'all', 'urgent'].indexOf(pick) < 0) return { error: '모르는 고르기: ' + pick.slice(0, 20) };
  var b = dg_book_(true), out = { ok: true };
  if (dg_syncDue_(b)) { out.sync = dg_sync_(b, until); if (out.sync.more || Date.now() > until) { out.more = true; return out; } }
  var cards = {}; dg_items_(DG_CARD_).items.forEach(function (k) { cards[k.id] = k; });
  var s = dg_state_();
  if (s && s.i < s.ids.length && (t0 - s.t0 > DG_ROUND_DEAD_MS_ || (s.pick === 'urgent' && pick !== 'urgent'))) { dg_roundRow_(b, s, '멈춤', '이어 하지 못하고 새 회차로'); s = null; } // 덜 끝난 낮 점검이 밤 점검을 대신하지 않게
  if (!s || s.i >= s.ids.length) { s = dg_newRound_(b, pick, cards); if (!s.ids.length) return Object.assign(out, { more: false, why: '이번에 볼 것이 없음' }); dg_stateSet_(s); dg_roundRow_(b, s, '하는 중'); }
  var c = dg_ctx_(), al = { 보냄: 0, 닫음: 0, 못보냄: 0 };
  while (s.i < s.ids.length && Date.now() < until && !dg_off_()) {
    var got = [];
    while (got.length < DG_CHUNK_ && s.i + got.length < s.ids.length && (Date.now() < until || !got.length)) { var id = s.ids[s.i + got.length]; got.push({ id: id, r: dg_judge_(id, cards[id], c) }); }
    var c2 = null; got.forEach(function (g) { // 급한 고장은 자료를 새로 읽어 한 번 더 잰다. 유출 의심은 기다리지 않는다
      var kd = cards[g.id] && cards[g.id].급한종류; if (g.r.판정 !== '고장' || !kd || kd === DG_LEAK_) return;
      var r2 = dg_judge_(g.id, cards[g.id], c2 = c2 || dg_ctx_()); if (r2.판정 !== '고장' && !r2.탈없음) return; if (r2.판정 !== '고장') { r2.까닭 = dg_safe_('처음에는 고장이었으나 바로 다시 재니 아님. ' + r2.까닭); } g.r = r2;
    });
    dg_write_(b, s, got, cards);
    var ar; try { ar = dg_alertRound_(got, cards); } catch (e) { ar = { 보냄: 0, 닫음: 0, 못보냄: 1 }; out.alertErr = dg_safe_(e && e.message || e).slice(0, 120); console.error('급한 알림 탈: ' + (e && e.message || e)); } // 알림이 탈 나도 재기는 끝까지. 못 연 알림은 다음 회차가 다시 연다
    ['보냄', '닫음', '못보냄'].forEach(function (x) { al[x] += ar[x]; });
    s.i += got.length; dg_stateSet_(s);
  }
  var end = s.i >= s.ids.length; dg_roundRow_(b, s, end ? '끝' : '하는 중');
  if (end) dg_badSet_(b, cards, s.pick);
  return Object.assign(out, { more: !end, round: s.round, done: s.i, total: s.ids.length, n: s.n, changed: s.ch, alert: al, ms: Date.now() - t0 });
}
// 아침 브리핑이 읽을 것 — 지금 고장인 것의 짧은 이름. 「돈 때」는 밤 회차(전체)가 끝났을 때만 고친다
function dg_badSet_(b, cards, pick) {
  var l = dg_read_(b['물음'], DG_Q_).filter(function (o) { return o['지금 판정'] === '고장' && /^일일/.test(o.점검) && o.켬 !== '아니오'; }).map(function (o) { return dg_safe_(cards[o.번호] && cards[o.번호].이름 || o.차례).slice(0, 24); });
  var old = null; try { old = JSON.parse(dg_props_().getProperty('DIAG_BAD') || 'null'); } catch (e) { old = null; }
  dg_props_().setProperty('DIAG_BAD', JSON.stringify({ at: pick === 'urgent' ? old && old.at || 0 : Date.now(), n: l.length, l: l.slice(0, 8) }));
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
  try { return body.action === 'diag_run' ? dg_run_(body) : body.action === 'diag_status' ? dg_status_() : body.action === 'diag_remind' ? dg_remind_() : body.action === 'diag_put' ? dg_put_web_(body) : body.action === 'diag_test' ? dg_test_() : { error: '모르는 부름' }; }
  catch (e) { return { error: '진단 오류: ' + dg_safe_(e && e.message || e).slice(0, 200) }; }
  finally { lease.release(); }
}
