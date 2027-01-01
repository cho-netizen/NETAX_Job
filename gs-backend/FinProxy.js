// ============================================================
// [2026.11.20] 금융거래 합치기 서버(gs-fin) 잇기 — 1단계는 GAS가 저절로, 넥스·화면은 결과를 읽는다
// ------------------------------------------------------------
// 세무사님 11-20 「권장대로 하자」(docs/_기록/금융거래_10년검토_계획서_20261120.html — 1단계 한 파일로 합치기, ㉦ 작은 서버 따로).
// 세무사님 11-20 "1단계 금융거래내역을 분석할 수 있는 준비상태로 만드는 것은 그냥 자동으로 gas가 하는 것이지 따로 명령하는 것이 아니다" → "맞다 고쳐라"
//  · 자동: [2026-12-24] 하룻밤 한 번(0시~) 진행 중 상속 사건 전부 — 낮에는 폴더가 바뀌어도 저절로 돌리지 않고, 급하면 「지금 다시 셈」(finNow_). 서식표·사건 암호를 저장하면 그 사건은 바로.
//    바뀐 것이 없으면 금융거래 서버가 바로 「그대로」로 답한다. 시트를 새로 썼으면 사건 기록부에 한 줄.
//  · 넥스 도구 bank_merge: 합친 결과(now=true면 지금 돌린 뒤)(시트·계좌·확인할 것·파일마다 다룬 것)를 읽는다.
// 합치기 본체는 job 서버에 두지 않는다(크기 지킴이). 구글 바깥 호출은 한 번 60초 한도.
// ============================================================
var FIN_SERVER_URL_ = 'https://script.google.com/macros/s/AKfycbwut0DS0v2KwV7VZZkeZ_Xz73VfHELrlxbolYY0Q2QIsU57RmZokDcGQ8SMxJxp7psIoQ/exec'; // 금융거래 서버 배포 주소(gs-fin/README.md)
var FIN_AUTO_Q_ = 'fin_auto_queue', FIN_NIGHT_AT_ = 'fin_auto_night', FIN_NOW_Q_ = 'fin_now_queue', FIN_NIGHT_END_ = 6; // 밤 줄 · 이 밤에 줄을 세웠나 · 급한 줄 · 밤 끝(시)

function finProxyCall_(action, payload) {
  if (!FIN_SERVER_URL_) return { error: '금융거래 서버가 아직 올라가지 않았습니다(배포 주소 없음).' };
  var token = manageApp_issueSessionToken_();
  if (!token) return { error: '로그인 표를 만들지 못했습니다.' };
  var res = UrlFetchApp.fetch(FIN_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true,
    payload: JSON.stringify({ __manageBatch: [{ fn: 'manageApp_call', args: [action, payload || {}, token] }] }) });
  var data = null; try { data = JSON.parse(res.getContentText()); } catch (e) { return { error: '금융거래 서버 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')' }; }
  var r = data && Array.isArray(data.__results) ? data.__results[0] : null;
  if (!r) return { error: (data && data.error) || '금융거래 서버 응답 이상' };
  return r.error ? { error: r.error } : r.__result;
}

// ---------- 자동 — 밤 한 번 + 급할 때 즉시 ----------
// [2026-12-24] 세무사님 「금융거래를 밤작업 한번으로 하되, 급할때 즉시 돌릴 수 있는 장치를 마련해 두라」
//  · 밤: 0시~6시 사이 1분 틱이 진행 중 상속 사건을 하룻밤에 한 번만 줄에 세워 차례로(다 못 읽은 것은 그 밤 안에 이어서). 밤 검토서 갱신(1~5시)보다 먼저 시작.
//  · 즉시: 「💰 금융거래」 창 「지금 다시 셈」 · 넥스 bank_merge now · 넥스 창 /금융지금 — 급한 줄(fin_now_queue)에 올라 낮에도 1분 틱이 맨 먼저 끝까지 이어 돌린다(창을 닫아도).
// [2027-01-02] 세무사님 「상속사건이든 조사사건이든 금융분석이 필요하다고 판단되는 사건은 사건처리담당자가 금융분석을 의뢰해야 하는 것이다」
//  어느 사건이나 의뢰하면 돌린다. 밤에는 상속 사건 전부와 한 번이라도 의뢰된 사건(fin_asked_cases)만 — 나머지 사건 폴더를 밤마다 뒤지지 않게.
var FIN_ASKED_ = 'fin_asked_cases';
function finIsInheritCase_(c) { return String(c.세목 || '') === 'inheritance' || /_상속_/.test(String(c.사건명 || '')); }
function finAskedList_() { try { var l = JSON.parse(PropertiesService.getScriptProperties().getProperty(FIN_ASKED_) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function finAskedAdd_(id) { var l = finAskedList_(); if (l.indexOf(id) === -1) PropertiesService.getScriptProperties().setProperty(FIN_ASKED_, JSON.stringify(l.concat([id]).slice(-300))); }
function finAutoIsCase_(c, asked) {
  return !!c && String(c.상태 || '') === '진행' && !!String(c.폴더ID || '').trim() && (finIsInheritCase_(c) || (asked || finAskedList_()).indexOf(String(c.id)) !== -1);
}
function finNightKey_(now) { // 밤이면 그날 날짜, 아니면 ''
  var s = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd H').split(' ');
  return Number(s[1]) < FIN_NIGHT_END_ ? s[0] : '';
}
// 줄 읽기·쓰기 — 줄 하나 = { id, at(줄에 선 때), e(실패 횟수) }. 예전 줄은 사건 번호만 적혀 있어 맞춰 읽는다
function finQRead_(key) {
  var q = []; try { q = JSON.parse(PropertiesService.getScriptProperties().getProperty(key) || '[]'); } catch (e) { q = []; }
  return (Array.isArray(q) ? q : []).map(function (x) { return x && typeof x === 'object' ? x : { id: String(x || ''), at: 0, e: 0 }; }).filter(function (x) { return x.id; });
}
function finQWrite_(key, q) { PropertiesService.getScriptProperties().setProperty(key, JSON.stringify(q.slice(0, 200))); }
function finQAdd_(key, ids) {
  var q = finQRead_(key), n = 0;
  ids.forEach(function (id) { id = String(id || ''); if (id && !q.some(function (x) { return x.id === id; })) { q.push({ id: id, at: Date.now(), e: 0 }); n++; } });
  if (n) finQWrite_(key, q);
  return n;
}
// 한 사건 한 번 부르기 + 기록(개요 「지금 할 일」 정하실 것 수 · 사건 기록부 줄) → { more, error, line, r }
function finOne_(id) {
  var r = null;
  try { r = finProxyCall_('fin_merge_auto', { caseId: id, budgetMs: 25000 }); }
  catch (e) { var m = String(e && e.message || e).slice(0, 120); r = /timeout|timed out|시간/i.test(m) ? { more: true, 기다림: true } : { error: m }; } // 60초에 끊겨도 금융거래 서버는 끝까지 돈다 — 이어서
  if (!r || r.error) return { error: String(r && r.error || '응답 없음').slice(0, 120), r: r };
  if (r.검토 && r.검토.요약) finAskSave_(id, r.검토.요약, r.시트); // [2026.11.27] 개요 「지금 할 일」에 금융거래 정하실 것 수
  var out = [], rvl = finReviewLine_(r.검토); // [2026.11.24] 2단계가 바뀌었으면 사건 기록부에 한 줄 — 밤 내부검토서 갱신이 이 줄·시트 변동을 보고 검토서를 고친다
  if (rvl) { if (!(r.검토 && r.검토.error)) try { caseProcPatch_(id, function (sv) { caseProcLogTo_(sv, { by: 'GAS', what: '금융거래 2단계 검토', detail: rvl }); }); } catch (e) {} out.push(rvl); } // 실패는 틱 줄에만
  if (r.more) out.push(r.busy || r.기다림 ? '셈하는 중' : '읽는 중 ' + r.읽음 + '/' + r.전체);
  else if (!r.nochange && !r.empty) {
    var line = '합침 — ' + (r.시트 && r.시트.name || '시트') + ' · 계좌 ' + r.계좌수 + ' · 거래 ' + r.거래줄 + '줄' + (r.확인수 ? ' · 확인할 것 ' + r.확인수 : '');
    try { caseProcPatch_(id, function (sv) { caseProcLogTo_(sv, { by: 'GAS', what: '금융거래 합치기', detail: line + (r.시트 && r.시트.url ? ' ' + r.시트.url : '') }); }); } catch (e) {}
    out.push(line);
  }
  return { more: !!r.more, line: out.join(' · '), r: r };
}
// 줄 하나 돌리기 — 남은 시간에 한 번 부르기(최대 약 60초)가 들어가면 부른다, 한 틱에 세 번까지
function finQRun_(key, label, started, DEADLINE) {
  var lines = [];
  for (var n = 0; n < 3 && Date.now() - started < DEADLINE - 70000; n++) {
    var q = finQRead_(key); if (!q.length) break;
    var it = q[0], o = finOne_(it.id), rest = finQRead_(key).filter(function (x) { return x.id !== it.id; }), keep = false;
    if (o.error) { it.e = (it.e || 0) + 1; keep = it.e < 3; } // 하룻밤 한 번뿐이라 잠깐 실패는 세 번까지 다시
    else if (o.more) keep = !it.at || Date.now() - it.at < 6 * 3600000;
    if (keep) rest.push(it); // 줄 끝에 다시(다른 사건도 차례가 오게)
    finQWrite_(key, rest);
    if (o.error) lines.push(label + ' ' + it.id + ' 실패' + (keep ? '(다시 해 봄)' : '(세 번 — 멈춤)') + ': ' + o.error.slice(0, 80));
    else if (o.line) lines.push(label + ' ' + it.id + ': ' + o.line);
    if (o.r && o.r.busy && rest.length < 2) break; // 창이 같은 사건을 돌리는 중 — 다음 틱에
  }
  return lines;
}
// 급한 줄 — 1분 틱의 맨 앞에서(밤낮 없이)
function finNowRun_(started, DEADLINE) { return FIN_SERVER_URL_ ? finQRun_(FIN_NOW_Q_, '금융거래 즉시', started, DEADLINE).join(' / ') : ''; }
// 밤 줄 — 하룻밤 한 번 진행 중 상속 사건 전부와 의뢰된 사건을 세우고 차례로
function finAutoRun_(started, DEADLINE) {
  var night = FIN_SERVER_URL_ ? finNightKey_(Date.now()) : ''; if (!night) return '';
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty(FIN_NIGHT_AT_) !== night) {
    var cases = (work_getCases({}) || {}).cases; if (!Array.isArray(cases)) return '금융거래 밤 작업 — 사건 목록을 못 읽음(다음 틱에 다시)'; // 하룻밤을 통째로 건너뛰지 않게 표시는 읽은 뒤에
    var asked = finAskedList_();
    finQWrite_(FIN_AUTO_Q_, []); finQAdd_(FIN_AUTO_Q_, cases.filter(function (c) { return finAutoIsCase_(c, asked); }).map(function (c) { return c.id; }));
    P.setProperty(FIN_NIGHT_AT_, night);
  }
  return finQRun_(FIN_AUTO_Q_, '금융거래 밤', started, DEADLINE).join(' / ');
}
// 즉시 돌리기 — 줄에 올리고(창을 닫아도 끝까지), run이면 이 자리에서 한 번 바로 돌려 결과까지. 화면 창은 자기가 금융거래 서버를 바로 부르므로 줄에만 올린다(run 없이)
var FIN_NOW_ACTIONS_ = ['fin_now'];
function finNow_(body) {
  var id = String(body && body.caseId || ''); if (!id) return { ok: false, error: '사건이 정해지지 않았습니다.' };
  if (!FIN_SERVER_URL_) return { ok: false, error: '금융거래 서버가 아직 올라가지 않았습니다.' };
  var c = akReadCase_(id); if (!c) return { ok: false, error: '사건을 찾지 못했습니다.' };
  if (!String(c.폴더ID || '').trim()) return { ok: false, error: '사건 폴더가 이어져 있지 않습니다.' };
  if (!finIsInheritCase_(c)) finAskedAdd_(id); // 의뢰된 사건 — 다음 밤부터 새 통장 파일도 저절로 이어서 합친다
  if (!body.run) { finQAdd_(FIN_NOW_Q_, [id]); return { ok: true, 줄: true }; }
  var o = finOne_(id);
  if (o.error || o.more) finQAdd_(FIN_NOW_Q_, [id]);
  var r = o.r || {}, rv = r.검토 || {};
  if (o.error) return { ok: true, 끝: false, 안내: '지금은 돌리지 못함(' + o.error + ') — 1분 안팎으로 뒤에서 다시 돌립니다.' };
  if (o.more) return { ok: true, 끝: false, 안내: (r.전체 ? '파일 ' + r.읽음 + '/' + r.전체 + ' 읽음 — ' : '셈하는 중 — ') + '나머지는 뒤에서 1분마다 이어 돌립니다(창을 닫아도 됩니다).' };
  if (rv.error) return { ok: true, 끝: true, 안내: '합치기는 끝났으나 2단계 검토 실패: ' + String(rv.error).slice(0, 120) };
  return { ok: true, 끝: true, 시트: r.시트 || null, 안내: r.empty ? '사건 폴더에 은행 거래내역 원시파일이 없습니다.' : (r.nochange && !rv.changed ? '바뀐 것 없음 — 이미 최신입니다.' : '다시 합치고 셈했습니다' + (o.line ? ' — ' + o.line : '') + '.') };
}

// [2026.11.27] 금융거래 「정하실 것」 수를 사건마다 적어 둠 — 사건 개요 「지금 할 일」에서 금융거래 창을 열지 않아도 보이게
//  (세무사님 11-27 「어디에 어떻게 노란필드가 있고, 우선순위는 어떻게 되는지에 대한 설명도 없고 … 이것을 대체 어떻게 사용하라는 것인가?」 — 사건을 열면 할 일이 먼저 보여야 함)
function finAskSave_(id, sum, sheet) {
  try {
    var L = (sum && sum.여쭐것목록) || [], o = { n: L.length, nex: 0, gas: 0, 빈칸: 0, at: new Date().toISOString() };
    L.forEach(function (q) { if (q.누가 === 'nex') o.nex++; else if (q.누가 === 'gas') o.gas++; else o.빈칸++; });
    if (sheet && sheet.url) o.url = sheet.url;
    else { var old = finAskSummaryFor_(id); if (old && old.url) o.url = old.url; } // 바뀐 것이 없을 땐 시트가 안 실려 온다 — 전에 적은 주소를 남긴다
    PropertiesService.getScriptProperties().setProperty('fin_ask_' + id, JSON.stringify(o));
  } catch (e) {}
}
function finAskSummaryFor_(id) { try { var v = PropertiesService.getScriptProperties().getProperty('fin_ask_' + id); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

// 2단계 결과(금융거래 서버 finRvRun_) → 기록 한 줄. 바뀐 것이 없거나 실패면 ''(실패는 줄로 남김)
function finReviewLine_(rv) {
  if (!rv) return '';
  if (rv.error) return String(rv.error).slice(0, 160);
  if (!rv.changed || !rv.요약) return '';
  var v = rv.요약, z = v.짚을곳 || {}, won = function (n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); };
  return '2단계 검토 바뀜 — 짚을 곳 ' + (z.F || z.E ? 'F' + (z.F || 0) + '·E' + (z.E || 0) + '·' : '') + 'A' + (z.A || 0) + '·B' + (z.B || 0) + '·C' + (z.C || 0) + '·D' + (z.D || 0) + '(남은 ' + (z.남은것 || 0) + ')'
    + (v.상속개시일 ? ' · ' + (v.추정상속 || []).map(function (s) { return '추정상속 ' + s.기간 + ' 순인출 ' + won(s.순인출) + (s.기준넘음 ? '(기준 넘음, 추정액 ' + won(s.추정액) + ')' : ''); }).join(' · ') : v.상속아님 ? '' : ' · 상속개시일 없음');
}

// ---------- [2026.11.25] 넥스 도구 bank_note — 넥스가 쓰는 길(세무사님이 넥스를 부르실 때만 — 밤·자동 넥스 도구 목록 NR_READ_TOOLS_에 없음) ----------
//  세무사님 11-25 "내가 부를 때만 읽게 하라" · 계획서 총괄관리자_기록금융거래_답안먼저_계획서_20261125.html D절
function finProxyNexNote_(caseId, input) {
  input = input || {};
  // [2026-12-31 위임전결규정] 업무지시·이어 하기 자리에는 세무사님이 안 계신다 — said:true를 받지 않는다(확정은 아래에서 거절, 거래장 고침은 넥스 판단으로)
  if (input.said === true && or_actor_()) input = Object.assign({}, input, { said: false });
  if (Array.isArray(input.fixes) || Array.isArray(input.undo)) return finProxyNexFix_(caseId, input); // [2026-12-25] 거래장 고치기 — 세무사님 화면과 같은 길
  var arr = function (v, n) { return Array.isArray(v) ? v.slice(0, n) : []; }; // 도구 입력 칸 이름은 영문(Claude 도구 규격) → 금융거래 서버는 우리말 칸
  var body = { caseId: caseId, 성격: arr(input.natures, 500).map(function (x) { return { 글자: x && x.text, 성격: x && x.nature }; }), 대상자: arr(input.people, 200).map(function (x) { return { 이름: x && x.name, 갈래: x && x.lane, 관계: x && x.relation, 근거: x && x.basis }; }), 의견: arr(input.notes, 500).map(function (x) { return { 열쇠: x && x.key, 의견: x && x.note }; }),
    답: arr(input.answers, 500).map(function (x) { return { 열쇠: x && x.key, 값: x && x.value, 근거: x && x.basis }; }),
    확정: arr(input.confirm, 200).map(function (x) { return typeof x === 'string' ? { 열쇠: x } : { 열쇠: x && x.key, 값: x && x.value }; }), 말씀: input.said === true }; // [2026-12-29 S-0252] confirm = 세무사님이 「확정해라」 하신 여쭐 것 / answers = [2026.11.26] 여쭐 것 차례대로(열쇠 = 검토.여쭐것목록[].열쇠)
  if (!body.성격.length && !body.대상자.length && !body.의견.length && !body.답.length && !body.확정.length) return { error: 'fixes·undo·answers·confirm·natures·people·notes 중 하나는 있어야 한다' };
  if (body.확정.length && !body.말씀) return { error: 'confirm(확정)은 세무사님이 확정하라고 말씀하셨을 때만 — said:true와 함께 보낸다. 넥스 판단이면 answers로 적는다' };
  return finProxyCall_('fin_nex_note', body);
}

// ---------- [2026-12-25] 넥스가 거래장을 고치는 길 — 화면 「거래장」에서 눌러 고치시는 것과 같은 입구·같은 목록(fin_fix_add·fin_fix_undo) ----------
//  said=true면 세무사님이 말씀하신 것(세무사님 고침으로 적음), 아니면 넥스 판단(세무사님 고침이 있으면 그것이 이김)
var FIN_NEX_FIX_ = {
  branch: function (x) { return { 종류: '지점', 글자: x.text }; },
  self: function (x) { return { 종류: '본인', 이름: x.name }; },
  person: function (x) { return { 종류: '사람', 이름: x.name, 갈래: x.lane || undefined, 관계: x.relation || undefined }; },
  family: function (x) { return { 종류: '일가', 이름: x.name, 일가: x.of || '' }; },
  who_all: function (x) { return { 종류: '이름모두', 글자: x.text, 누구: x.who }; },
  why_all: function (x) { return { 종류: '사람왜', 이름: x.name, 왜: x.why || '' }; },
  rows: function (x) { return { 종류: '줄', keys: x.keys, 누구: x.who, 왜: x.why }; },
  base: function (x) { return { 종류: '기준', 칸: { deceased: '피상속인', death_date: '상속개시일', big: '큰돈' }[x.field] || x.field, 값: x.value }; },
  word: function (x) { return { 종류: '낱말', 갈래: x.nature ? '성격' : '기관', 글자: x.text, 성격: x.nature || '', 방향: { in: '들어옴', out: '나감' }[x.dir] || x.dir || '' }; },
  flow: function (x) { return { 종류: '흐름', 누구: x.who, 왜: x.why, 까닭: x.because, 뜻: x.meaning || '', 확인: x.check || '', keys: x.keys || [] }; }
};
function finProxyNexFix_(caseId, input) {
  var said = input.said === true, by = said ? '세무사님' : '넥스', done = [], bad = [];
  (input.undo || []).slice(0, 50).forEach(function (id) { var r = finProxyCall_('fin_fix_undo', { caseId: caseId, id: id, by: by }); if (!r || r.error) bad.push({ id: id, 까닭: (r && r.error) || '응답 없음' }); else done.push({ id: id, 되돌림: !r.이미 }); });
  (input.fixes || []).slice(0, 30).forEach(function (x) {
    var mk = x && FIN_NEX_FIX_[x.kind]; if (!mk) { bad.push({ 고침: x, 까닭: 'kind는 ' + Object.keys(FIN_NEX_FIX_).join('·') + ' 중 하나' }); return; }
    if (x.kind === 'word' && x.all === true) { // 모든 사건에 쓰는 낱말 규칙
      var w = mk(x), a = finProxyCall_('fin_words_add', { word: { 갈래: w.갈래, 글자: w.글자, 성격: w.성격, 방향: w.방향 }, who: by, caseId: caseId });
      if (!a || a.error || a.ok === false) bad.push({ 적음: x.text, 까닭: (a && a.error) || '응답 없음' }); else done.push({ 적음: '금융 낱말표 — ' + x.text, 모든사건: true });
      return;
    }
    var r = finProxyCall_('fin_fix_add', { caseId: caseId, fix: mk(x), by: x.kind === 'flow' ? '넥스' : by, 답: true });   // 흐름은 늘 넥스의 추정 — 정하는 것은 세무사님
    if (!r || r.error) bad.push({ 적음: r && r.적음, 까닭: (r && r.error) || '응답 없음' }); else done.push({ id: r.id, 적음: r.적음, 바뀐줄: r.줄, 답: r.말 });
  });
  return { ok: !!done.length, 고친것: done, 못한것: bad, 안내: '고친 것과 바뀐 금액(답)을 세무사님께 그대로 짧게 전한다. 못한 것이 있으면 까닭도. 되돌릴 때는 undo에 id.' };
}

// ---------- 넥스 도구 bank_merge — 합친 결과 읽기, now=true면 그 자리에서 다시 돌린 뒤(2026-12-24) ----------
function finProxyNex_(caseId, input) {
  if (input && input.ledger) { // [2026-12-29] 거래장을 직접 읽는다(요약·상대별·일가·줄·흐름)
    var g0 = finProxyCall_('fin_nex_ledger', { caseId: caseId, q: input.ledger });
    return g0 || { error: '금융거래 서버 응답 없음' };
  }
  var nw = input && input.now === true ? finNow_({ caseId: caseId, run: true }) : null;
  var L = finProxyCall_('fin_merge_list', { caseId: caseId });
  if (!L || L.error) return L || { error: '금융거래 서버 응답 없음' };
  var last = L.지난결과;
  var used = L.파일.filter(function (f) { return f.다룸 === '합침'; }).map(function (f) { return f.path; });
  var off = L.파일.filter(function (f) { return f.다룸 !== '합침' && !/^읽지 않음|^이 도구가 만든/.test(f.다룸); }).slice(0, 40).map(function (f) { return f.path + ' — ' + f.다룸; });
  if (!last) return { ok: true, 지금돌림: nw ? (nw.안내 || nw.error) : undefined, 결과없음: true, 안내: L.최신 ? '이 사건 폴더에는 은행 거래내역 원시파일이 없습니다.' : (nw ? '아직 다 합치지 못했습니다 — 뒤에서 이어 돌리는 중. 몇 분 뒤 다시 부른다.' : '아직 합치지 않았습니다(저절로는 밤 0시 한 번) — 지금 필요하면 now=true로 부른다.'), 파일: off };
  return { ok: true, 지금돌림: nw ? (nw.안내 || nw.error) : undefined, 시트: { name: last.name, url: last.url }, 합친때: last.at, 최신: L.최신, 거래줄: last.rows, 겹친줄: last.겹친줄, 계좌: last.계좌, 확인수: last.확인수,
    거래장고침: (function () { try { var g = finProxyCall_('fin_ledger_get', { caseId: caseId, 목록만: true }); return (g && g.fix) || undefined; } catch (e) { return undefined; } })(), // [2026-12-25] 거래장에서 고치신 것 — 이 말씀과 다르게 말하지 않는다
    검토: L.검토 || null, // [2026.11.24] 2단계 요약 — 짚을 곳(A 자료 빈틈·B 추정상속·C 사전증여·D 큰돈) 수·큰 것부터·§15 1년/2년·§13 관련인별. 줄마다는 시트 탭 「짚을 곳」·「추정상속(§15)」·「사전증여(§13)」
    확인: (last.확인 || []).slice(0, 30), 새서식: last.새서식, 합친파일: used.slice(0, 60), 안넣은파일: off,
    안내: (L.최신 ? '' : nw ? '뒤에서 이어 돌리는 중 — 아래 숫자는 앞서 합친 것이다. ' : '폴더·서식표·암호가 바뀌었는데 아직 다시 합치지 않았다(저절로는 밤 0시 한 번) — now=true로 부르면 지금 돌린다. ') + '거래를 볼 때는 시트(file_read)를 읽는다. 처음 보는 서식·암호는 세무사님이 「💰 금융거래」 창에서 정한다. 2단계(검토)는 GAS가 서류(사망진단서·가족관계증명서·등기부·차용증·의뢰 메모·지난 보고서)와 통장으로 낸 답안 — 증여·대여·소명·특수관계 판단은 세무사님 칸(✎)의 값만 사실로 쓰고, 비어 있으면 GAS 답안은 짐작으로만 쓴다. 넥스가 채울 때(세무사님이 부르신 때만 — 「금융거래 여쭐 것 채워라」·/금융답): 먼저 사건 폴더의 지난 보고서(보고서 폴더 전부)와 서류를 읽고, 검토.여쭐것목록을 차례대로 따라가 항목마다 답을 bank_note answers[{key: 열쇠, value, basis: 근거 서류·글}]로 적는다(모르면 비워 두고 세무사님께 묶어 여쭘). 시트 그 칸에 보라 「넥스 · 」로 보이고 잠정 — 세무사님이 「여쭐 것」 탭에서 확정하신다. 세무사님 값(검정)은 바꾸지 않는다.' };
}
