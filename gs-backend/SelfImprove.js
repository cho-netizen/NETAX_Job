// ============================================================
// [2026-12-03 셀프개선 장부] 세무사님 「현재 셀프개선 항목을 관리하는 기능이 알기쉽게 정리되어 있나?」 →
//  「셀프개선 항목을 효율적으로 관리하는 방안을 강구하라」 → 계획서(총괄관리자/_기록/셀프개선_관리_계획서_20261203.html) → 「권장대로 커푸배」.
// 원인: 밤마다 개선후보 보고서(_개선후보.json)를 덮어쓰기만 해, 번호·상태·이력이 없어 무엇이 고쳐졌고 무엇이 몇 주째 그대로인지 몰랐다.
// 이 파일: 그 보고서의 후보를 「셀프개선 장부」(구글 시트, ㉠) 한 곳에 번호(S-0001)를 달아 한 줄씩 올리고
//  새로 → 고치는 중 → 반영됨 → 효과 확인 / 다시 생김 · 넘김(까닭) · 닫음(까닭) · 안 보임 으로 따라간다. AI 비용 0.
//  · 밤 보고서를 만들 때마다(buildImprovementReport_) si_sync_가 장부를 맞춘다 — 같은 지문은 새 줄 없이 「마지막 본 날·본 횟수」만.
//  · 커밋 제목 [개선#S-0001]·장부 「고친 커밋」 칸 → 배포 기록(commRecordChanges_) 때 「반영됨」.
//  · 반영 뒤 7일 다시 안 보이면 「효과 확인」, 또 보이면 「다시 생김」. 고친 기록 없이 14일 안 보이면 「안 보임」(㉣, 지우지 않음).
//  · 정답지 점검(10-29 버린 잣대)은 출처에서 뺌(㉤). 긴급 건의가 3일 넘게 「새로」면 텔레그램 하루 한 번(㉥).
//  · PC Claude 세션 시작 때 「장부 위 3줄」이 붙도록 _AI대화기록/_셀프개선_요약.json을 쓴다(㉢, 훅 claude-rules-hook.js가 읽음).
// 세무사님이 시트에서 상태·까닭을 직접 고치셔도 그대로 따른다(밤 맞추기는 넘김·닫음·고치는 중을 바꾸지 않는다).
// ============================================================
var SI_HEAD_ = ['번호', '출처', '지문', '내용', '누가', '급함', '상태', '까닭', '효과 잣대', '처음 본 날', '마지막 본 날', '본 횟수', '요청 번호', '고친 커밋', '반영 날', '효과 확인 날', '상태 바뀐 날'];
var SI_KEYS_ = ['id', 'src', 'fp', 'text', 'who', 'pri', 'status', 'why', 'effect', 'first', 'last', 'seen', 'req', 'commit', 'shipped', 'confirmed', 'changed'];
var SI_STATUS_ = ['새로', '고치는 중', '반영됨', '효과 확인', '다시 생김', '넘김', '닫음', '안 보임'];
var SI_OPEN_ = { '새로': 1, '고치는 중': 1, '다시 생김': 1 };
var SI_SHEET_TITLE_ = '셀프개선 장부';
var SI_HIDE_DAYS_ = 14, SI_EFFECT_DAYS_ = 7, SI_URGENT_DAYS_ = 3;

function si_today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function si_days_(a, b) { var x = Date.parse(String(a || '').slice(0, 10) + 'T00:00:00+09:00'), y = Date.parse(String(b || '').slice(0, 10) + 'T00:00:00+09:00'); return isNaN(x) || isNaN(y) ? 0 : Math.round((y - x) / 86400000); }
function si_norm_(s, n) { return String(s == null ? '' : s).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, n || 60).trim(); } // 자른 끝 빈칸도 지움(시트가 끝 빈칸을 지워 읽어 지문이 어긋나던 것)

// ---- 장부(구글 시트) 열기·만들기 — 총괄관리자 폴더에 「셀프개선 장부」, 아이디는 스크립트 속성에 ----
function si_book_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('SELFIMP_SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SI_SHEET_TITLE_);
    try { var chief = getChiefManagerFolder_(); if (chief) DriveApp.getFileById(ss.getId()).moveTo(chief); } catch (e) {}
    p.setProperty('SELFIMP_SHEET_ID', ss.getId());
  }
  var sh = ss.getSheetByName('장부');
  if (!sh) {
    sh = ss.getSheets()[0]; sh.setName('장부');
    sh.getRange(1, 1, 1, SI_HEAD_.length).setValues([SI_HEAD_]).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#e8f0fe');
    sh.setFrozenRows(1);
    try { sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 160); sh.setColumnWidth(4, 420); sh.setColumnWidth(8, 220); sh.setColumnWidth(9, 220); } catch (e) {}
    try {
      var rule = SpreadsheetApp.newDataValidation().requireValueInList(SI_STATUS_, true).setAllowInvalid(false).build();
      sh.getRange(2, 7, 1000, 1).setDataValidation(rule);
    } catch (e) {}
  }
  return { ss: ss, sh: sh, url: ss.getUrl() };
}
function si_read_(sh) {
  var n = sh.getLastRow();
  if (n < 2) return [];
  var vals = sh.getRange(2, 1, n - 1, SI_HEAD_.length).getDisplayValues();
  return vals.filter(function (r) { return String(r[0] || '').trim(); }).map(function (r) {
    var o = {}; SI_KEYS_.forEach(function (k, i) { o[k] = String(r[i] == null ? '' : r[i]).trim(); });
    o.seen = +o.seen || 0; o.pri = +o.pri || 2; return o;
  });
}
function si_write_(sh, rows) {
  // 글이 =·+·-·@로 시작하면 시트가 수식으로 읽지 않게 앞에 ' (보이는 값·읽는 값은 그대로)
  var vals = rows.map(function (o) { return SI_KEYS_.map(function (k) { var v = o[k] == null ? '' : o[k]; return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }); });
  var old = sh.getLastRow();
  if (vals.length) sh.getRange(2, 1, vals.length, SI_HEAD_.length).setNumberFormat('@').setValues(vals);
  if (old - 1 > vals.length) sh.getRange(vals.length + 2, 1, old - 1 - vals.length, SI_HEAD_.length).clearContent();
}
function si_nextId_(rows) { var m = 0; rows.forEach(function (o) { var x = /^S-(\d+)$/.exec(o.id); if (x) m = Math.max(m, +x[1]); }); return 'S-' + ('000' + (m + 1)).slice(-4); }

// ---- 급함 기준표(GAS, 0원) — 1 급함: 세액·신고 결과·배포 직후 점검·긴급 건의 · 2 보통 · 3 나중(화면 속도·글 다듬기) ----
// ---- 누가: Claude 고칠 것 / 세무사님 정하실 것 / 지침(세무사님) / 바깥 탓(기다림) ----
var SI_OUTSIDE_RE_ = /\b5\d\d\b|unavailable|timed? ?out|시간 초과|한도|quota|Service invoked too many|브이월드|vworld|일시적|점검 중입니다/i;
// 보고서(가린 판) → 장부 후보 줄
function si_cands_(rep) {
  rep = rep || {};
  var out = [], add = function (o) { if (o && o.fp && o.text) { o.fp = String(o.fp).replace(/\s+/g, ' ').trim(); out.push(o); } };
  (rep.requests || []).forEach(function (r) {
    var id = r.id || ('at' + String(r.at || '').replace(/\D/g, ''));
    add({ src: '건의', fp: 'req:' + id, req: r.id || '', text: (r.urgent && !/긴급/.test(String(r.text || '')) ? '🚨 긴급 ' : '') + '건의 ' + (r.id || '') + ' — ' + String(r.text || '').replace(/\s+/g, ' ').slice(0, 140),
      who: 'Claude', pri: r.urgent ? 1 : 2, effect: '세무사님 「잘 됨 — 끝」', reqStatus: r.status || '접수', urgent: !!r.urgent, first: String(r.at || '').slice(0, 10) });
  });
  (rep.requestsAwaitingConfirm || []).forEach(function (r) {
    if (!r.id) return;
    add({ src: '건의', fp: 'req:' + r.id, req: r.id, text: '건의 ' + r.id + ' — ' + String(r.text || '').replace(/\s+/g, ' ').slice(0, 140), who: 'Claude', pri: r.urgent ? 1 : 2, effect: '세무사님 「잘 됨 — 끝」', reqStatus: '반영됨', urgent: !!r.urgent });
  });
  var dc = rep.deployCheck;
  if (dc && !dc.ok) (dc.items || []).filter(function (x) { return !x.ok; }).forEach(function (x) {
    add({ src: '배포 직후 점검', fp: 'deploy:' + si_norm_(x.name, 50), text: '배포 직후 점검 — ' + x.name + ': ' + String(x.msg || '').slice(0, 120), who: 'Claude', pri: 1, effect: '다음 배포 직후 점검 통과' });
  });
  ((rep.selfCheck && rep.selfCheck.fails) || []).forEach(function (s) {
    var name = String(s).split(':')[0];
    add({ src: '자가점검', fp: 'self:' + si_norm_(name, 50), text: '자가점검 이상 — ' + String(s).slice(0, 140), who: 'Claude', pri: 1, effect: '밤 자가점검 7일 통과' });
  });
  (rep.errors || []).forEach(function (e) {
    var msg = String(e.message || ''), outside = SI_OUTSIDE_RE_.test(msg);
    add({ src: '오류', fp: 'err:' + [e.kind || '', e.where || '', si_norm_(msg, 60)].join('|'), text: '오류 ' + (e.where || e.kind || '') + ' — ' + msg.slice(0, 120) + ' (7일 ' + (e.count || 1) + '회)',
      who: outside ? '바깥' : 'Claude', pri: 2, effect: '그 오류 7일 동안 0번', first: String(e.first || '').slice(0, 10),
      seenAt: String(e.last || '').slice(0, 10) }); // [2026-12-23 설정 탭 일소 B4] 그 오류가 마지막으로 난 날 — 반영 전에 난 것을 「다시 생김」으로 세지 않으려고
  });
  ((rep.paid && rep.paid.repeats) || []).forEach(function (g) {
    add({ src: '넥스작업 GAS화', fp: 'paid:chat|' + g.pattern, text: '유료 AI로 반복된 요청 「' + String((g.samples || [])[0] || g.pattern).slice(0, 40) + '…」 7일 ' + g.count + '회 — 바로 처리(0원) 후보', who: 'Claude', pri: 2, effect: '그 요청 유료 호출 0번', winDays: 7 });
  });
  ((rep.gasify && rep.gasify.repeats) || []).forEach(function (g) {
    add({ src: '넥스작업 GAS화', fp: 'paid:' + g.kind + '|' + g.pattern, text: '넥스 일 「' + g.label + '」에서 같은 꼴 ' + g.count + '회·' + g.krw + '원(7일) — 「' + String(g.sample || '').slice(0, 40) + '」', who: 'Claude', pri: 2, effect: '그 꼴 유료 호출 0번', winDays: 7 });
  });
  if (rep.perf && rep.perf.median > 10) add({ src: '화면 속도', fp: 'perf:dashboard', text: '대시보드 표시 가운데값 ' + rep.perf.median + '초(최대 ' + rep.perf.max + '초)', who: 'Claude', pri: 3, effect: '가운데값 10초 아래' });
  ((rep.docRegression && rep.docRegression.diffs) || []).forEach(function (d) {
    add({ src: '서류 회귀', fp: 'docreg:' + (d.fileId || si_norm_(d.label, 60)), text: '서류 정리 회귀 — 표본 ' + (d.label || '(종류 모름)') + ': ' + String(d.what || '').slice(0, 100), who: 'Claude', pri: 1, effect: '다음 회귀시험에서 기준과 같음' });
  });
  (rep.corrections || []).forEach(function (o) {
    var key = [o.screen, o.src, o.docType, o.field].filter(function (x) { return x; }).join(' · ');
    add({ src: '수정 신호', fp: 'corr:' + si_norm_(key, 80), text: '자동 입력값을 세무사님이 ' + o.count + '번 고침 — ' + key, who: 'Claude', pri: 2, effect: '그 칸 수정 신호 14일 0번' });
  });
  var cx = rep.cxAi || {};
  (cx.ruleCands || []).forEach(function (c) { add({ src: '넥스작업 GAS화', fp: 'cxrule:' + si_norm_((c.kind || '') + '|' + (c.rule || ''), 80), text: '사건처리 AI 규칙 후보 — ' + (c.label || c.kind) + ': 사건 ' + c.cases + '건에서 AI가 늘 ' + c.rule, who: 'Claude', pri: 2, effect: '그 쟁점 AI 호출 0번' }); });
  (cx.revertWarn || []).forEach(function (w) { add({ src: '수정 신호', fp: 'cxrev:' + si_norm_(w.kind, 60), text: '사건처리 AI 되돌림 경고 — ' + w.kind + ': 세무사님 수정 ' + w.fixed + '건', who: 'Claude', pri: 2, effect: '그 쟁점 세무사님 수정 14일 0번' }); });
  var al = rep.aiLead || {};
  (al.ruleCands || []).forEach(function (c) { add({ src: '넥스작업 GAS화', fp: 'leadrule:' + si_norm_(c.kind, 60), text: 'AI 지휘 규칙 후보 — ' + c.kind + ': 처음 보는 사건 ' + c.okCases + '건에서 맞음', who: 'Claude', pri: 2, effect: '그 판단 AI 호출 0번' }); });
  (al.gaps || []).forEach(function (g) { add({ src: '빠진 도구', fp: 'leadgap:' + si_norm_(g.want, 60), text: 'AI 지휘 빠진 도구 — ' + g.want + ' (' + g.n + '번)', who: 'Claude', pri: 2, effect: '그 도구 부족 신고 14일 0번' }); });
  if (al.stall) add({ src: '넥스작업 GAS화', fp: 'leadstall', text: 'AI 지휘 두 주 연속 멈춤 — AI 없이 끝 비율·비용 그대로, 규칙 승격·새 도구 없음', who: 'Claude', pri: 2, effect: '다음 주 숫자가 움직임' });
  (rep.gaps || []).forEach(function (g) {
    var w = String(g.요청 || g.want || g.text || g.무엇 || '').replace(/\s+/g, ' ');
    if (w) add({ src: '빠진 도구', fp: 'gap:' + si_norm_(w, 50), text: '넥스가 할 수 없었던 요청' + (g.상태 === '다시 신고' ? '(고쳤는데 다시 신고)' : '') + ' — ' + w.slice(0, 110), who: 'Claude', pri: (g.urgent || g.상태 === '다시 신고') ? 1 : 2, effect: '같은 신고 14일 0번', seenAt: String(g.at || '').slice(0, 10) });
  });
  (rep.kakaoErrors || []).forEach(function (k) { var m = String(k.message || k.error || k.text || ''); if (m) add({ src: '오류', fp: 'kakao:' + si_norm_(m, 50), text: '카카오 상담봇 오류 — ' + m.slice(0, 110), who: SI_OUTSIDE_RE_.test(m) ? '바깥' : 'Claude', pri: 2, effect: '7일 동안 0번' }); });
  // 법령·환경 감시(📜·⚖️·🔧·🛰️) — 보고서 머리줄 중 그 감시가 올린 줄
  (rep.headline || []).forEach(function (h) {
    h = String(h);
    if (/^(⚖️|⏳|📜|📅|🔧|🛰️)/.test(h)) add({ src: '법령·환경 감시', fp: 'env:' + si_norm_(h.replace(/^(📜[^—]*?) — .*$/, '$1'), 60), text: h.slice(0, 150), who: /열쇠|키 |API 키|결제/.test(h) ? '세무사님' : 'Claude', pri: /없어짐|모델 ID/.test(h) ? 1 : 2, effect: '다음 감시에서 같은 줄 없음' });
  });
  // 지침·템플릿 정비 — 세무사님 몫은 「답하실 것」에 뜨므로 장부엔 한 줄로 상태만(같은 것을 두 곳에 띄우지 않음)
  if (rep.auditPending) add({ src: '지침·템플릿 정비', fp: 'audit:sys', text: String(rep.auditPending).slice(0, 150), who: '지침', pri: 3, effect: '지침 점검 문제 0건' });
  if (rep.guideWorkCount) add({ src: '지침·템플릿 정비', fp: 'knh:work', text: '지침 정비 ' + rep.guideWorkCount + '건 — 설정 › 점검·쓰임 탭 「어젯밤 점검」·대시보드 「답하실 것」', who: '지침', pri: 3, effect: '지침 정비 0건' });
  var tp = rep.templates || {};
  var tpCnt = (tp.템플릿별 || []).filter(function (x) { return (x.공통추가제목 || []).length || (x.늘빈칸 || []).length; }).length + (tp.새문단후보 || []).length;
  if (tpCnt) add({ src: '지침·템플릿 정비', fp: 'tpl:usage', text: '템플릿 고도화 후보 ' + tpCnt + '건(최근 40일 사본 ' + (tp.사본수 || 0) + '건 기준)', who: 'Claude', pri: 3, effect: '후보 0건' });
  // [2026-12-03 셀프혁신] 심장박동·말씀 대장(SelfInnov.js)
  try { if (typeof sv_cands_ === 'function') sv_cands_().forEach(add); } catch (e) {}
  // [2026-12-08 넥스 답 검문] 사흘 내리 30% 넘게 걸리면 한 줄(NexGate.js)
  try { if (typeof nxGate_siCand_ === 'function') add(nxGate_siCand_()); } catch (e) {}
  // 같은 지문 두 번 들어오면 앞 것(요청 열린 줄이 확인 대기 줄보다 먼저)
  var seen = {}; return si_group_(out).filter(function (o) { if (seen[o.fp]) return false; seen[o.fp] = 1; return true; });
}
// [2026-12-23 조치 흐름 — 세무사님 「무조건 쌓이지 않는 것이 좋은 것이 아니라 적절히 조치가 되는 것이 중요하다」]
//  알림 줄을 장부에서 빼지 않는다(말씀 대장·주간 소식도 할 일의 신호). 쌓임은 ② 원인 묶기로만 줄이고, 조치는 아래 「기한 넘김」 알림이 끌고 간다.
//  ② 원인이 같은 줄은 한 줄로 — 같은 바깥 서버 장애·같은 서버 넘김·같은 서류 갈래가 이름만 달라 수십 줄로 갈라지던 것
var SI_GROUPS_ = [
  { fp: 'grp:vworld', re: /브이월드|vworld|공시가격 조회 API|공동주택가격 조회|개별공시지가 조회/i, src: '법령·환경 감시', who: '바깥', label: '바깥 서버 브이월드(토지대장·토지이용계획·공시가격) 응답 이상' },
  { fp: 'grp:light-fallback', re: /관리 서버 — \S+ (실패|결과가)|부가서비스 서버 — \S+ 실패/, src: '오류', who: 'Claude', label: '빠른 서버(관리·부가) 실패 → job 서버로 넘어감' },
  { fp: 'grp:docrule', re: /서류 규칙 보완 — /, src: '빠진 도구', who: 'Claude', label: '서류 규칙 보완 — 종류는 아는데 값을 못 뽑음' },
  { fp: 'grp:docreg', re: /^서류 정리 회귀 — /, src: '서류 회귀', who: 'Claude', label: '서류 정리 회귀 — 표본 판독이 기준과 달라짐' },
  { fp: 'grp:toji', re: /토지이음/, src: '법령·환경 감시', who: 'Claude', label: '토지이음 열람 읽기 실패' },
  { fp: 'grp:ydk', re: /^오류 yangdo_korea — /, src: '오류', who: 'Claude', label: '양도코리아 손 프로그램 오류' }
];
function si_group_(out) {
  var keep = [], byG = {};
  out.forEach(function (o) {
    var g = null; for (var i = 0; i < SI_GROUPS_.length && !g; i++) if (SI_GROUPS_[i].re.test(o.text)) g = SI_GROUPS_[i];
    if (!g) { keep.push(o); return; }
    var h = byG[g.fp];
    if (!h) { h = byG[g.fp] = { src: g.src, fp: g.fp, who: g.who, pri: o.pri, effect: '이 묶음 7일 동안 0번', first: o.first, seenAt: o.seenAt, parts: [] }; keep.push(h); }
    if (o.pri < h.pri) h.pri = o.pri;
    if (o.first && (!h.first || o.first < h.first)) h.first = o.first;
    if (o.seenAt && (!h.seenAt || o.seenAt > h.seenAt)) h.seenAt = o.seenAt;
    h.parts.push(String(o.text).replace(/^오류 /, '').slice(0, 50));
    h.text = g.label + ' — ' + h.parts.length + '가지(' + h.parts.slice(0, 2).join(' / ') + (h.parts.length > 2 ? ' …' : '') + ')';
  });
  keep.forEach(function (o) { delete o.parts; });
  return keep;
}

// ---- 처음 한 번 — 넥스작업 GAS화 전수조사(12-03) 20가지를 첫 줄들로(㉦) ----
//  당장 됨·보완하면 됨 9가지는 가지 claude/nex-gasify 커밋 aea03342로 고쳐 둠 → 그 커밋이 운영에 반영되면 「반영됨」(고친 커밋 칸으로 잇기)
//  불가능·절대 안 됨 11가지는 「닫음 — 넥스 몫(옮기지 않음)」으로 한 번 적어 다시 후보로 올리지 않음
var SI_GASIFY_SEED_ = [
  ['T1', '텔레그램 봇 「오늘 일정은?」·「내일」·사건 이름만 — GAS가 답함'], ['T2', '중요한 순간이 받을 서류 목록뿐이면 GAS 알림(넥스 안 깨움)'],
  ['T3', '밤 검토서 갱신 — 서류 종류·물음만 바뀐 날은 넥스 안 깨움'], ['T4', '쓰지 않는 「서류에서 계산 칸 찾기」 AI 입구 걷기'],
  ['B1', '넥스 물음 풀기 — 「누가 답할 물음인가」 표(세무사님 차례는 처음부터)'], ['B2', '「무슨 서류인가」 — GAS 서류 종류 맞춤표·「기타(잠정)」'],
  ['B3', '넥스 미리 읽기 — 알려진 서류 요약 한 줄은 GAS'], ['B4', '파일 이름에서 고객 될 사람 이름 찾기 — GAS 낱말표'],
  ['B5', '사건처리 저가 AI 판단(서류 종류·판독·중복) — B2 표로 갈음']
];
var SI_GASIFY_KEEP_ = [
  ['N1', '들어온 서류 읽고 검토서에 반영'], ['N2', '검토서·보고서 쓰기와 고치기'], ['N3', '문서 모양 고치기(번호·목차 도구화는 따로 여쭐 것)'],
  ['N4', '밤 검토서 갱신 본체(글 다듬기)'], ['N5', '상담 녹음·음성 받아쓰기·상담 요약'], ['N6', '글감·쇼츠 대본'], ['N7', '세액계산 「2중 검증」(다른 눈)'],
  ['N8', '지침 모순·템플릿 검토·지침 무료 AI 점검'], ['N9', '금융거래 「여쭐 것」·이음챗 대답 초안·상담 요약'],
  ['X1', '세법 판단·사실 다듬기·상의·비교·자문 — 대리인 몫(원칙)'], ['X2', '중요한 순간 먼저 말 걸기 — 대리인 몫(원칙)']
];
function si_seedRows_(rows, today) {
  var have = {}; rows.forEach(function (o) { have[o.fp] = 1; });
  var add = function (o) { if (have[o.fp]) return; o.id = si_nextId_(rows); rows.push(o); have[o.fp] = 1; };
  // 그 커밋이 이미 운영에 반영됐으면(최근 바뀐 기능 기록에 있음 — 12-03 운영 @1509·@1510) 처음부터 「반영됨」
  var shipped = '';
  try { (typeof commRecentChanges_ === 'function' ? commRecentChanges_() : []).forEach(function (c) { if (String(c.sha || '').slice(0, 7) === 'aea0334') shipped = String(c.at || today).slice(0, 10); }); } catch (e) {}
  SI_GASIFY_SEED_.forEach(function (s) {
    add({ src: '넥스작업 GAS화', fp: 'man:gasify:' + s[0], text: '넥스작업 GAS화 ' + s[0] + ' — ' + s[1] + ' (전수조사 12-03 「당장 됨·보완하면 됨」)', who: 'Claude', pri: 2,
      status: shipped ? '반영됨' : '고치는 중', why: shipped ? '' : '가지 claude/nex-gasify에 고쳐 둠 — 운영 반영 기다림', effect: '그 넥스 일 유료 호출이 줄었는지 — 비용 기록으로 세무사님·Claude 확인', first: today, last: today, seen: 1, req: '', commit: 'aea03342', shipped: shipped, confirmed: '', changed: today });
  });
  SI_GASIFY_KEEP_.forEach(function (s) {
    add({ src: '넥스작업 GAS화', fp: 'man:gasify:' + s[0], text: '넥스작업 GAS화 ' + s[0] + ' — ' + s[1], who: 'Claude', pri: 3, status: '닫음',
      why: '넥스 몫(옮기지 않음) — 전수조사 12-03 「' + (s[0].charAt(0) === 'X' ? '절대 안 됨' : '불가능') + '」', effect: '', first: today, last: today, seen: 1, req: '', commit: '', shipped: '', confirmed: '', changed: today });
  });
}

// ---- 밤 맞추기 — buildImprovementReport_가 보고서를 저장한 뒤 부른다 ----
// [2026-12-24 RSI 고침] 세무사님 「일단 RSI문제만 권커푸배하고」 — 점검서 총괄관리자/_기록/재귀적자기개선_RSI_원인분석_점검서_20261224.html
//  원인: 「효과 확인」이 반영 뒤 7일이라는 날짜만으로 찍혔다(다시 잰 숫자 0건). 이제 그 줄을 올린 출처가 이번 보고서에서 실제로 재졌을 때만, 전·후 값을 남기고 찍는다.
function si_num_(text) { var m = /7일 (\d+)회|같은 꼴 (\d+)회|세무사님이 (\d+)번 고침|가운데값 ([\d.]+)초|\((\d+)번\)|수정 (\d+)건/.exec(String(text || '')); if (!m) return null; for (var i = 1; i < m.length; i++) if (m[i] !== undefined) return +m[i]; return null; }
function si_shipWhy_(o, via) { var n = si_num_(o.text); return (via ? '고리 · ' : '') + (n == null ? '' : '반영 때 ' + n); }
// 이 지문의 출처가 이번 보고서에서 재졌나(안 재졌으면 「안 보임」을 효과로 세지 않는다)
function si_measured_(fp, rep) {
  rep = rep || {}; fp = String(fp || '');
  var has = function (x) { return !!x && !x.error && !x.skipped; };
  if (/^err:/.test(fp)) return Array.isArray(rep.errors);
  if (/^self:/.test(fp)) return has(rep.selfCheck) && Array.isArray(rep.selfCheck.fails);
  if (/^paid:chat\|/.test(fp)) return has(rep.paid) && Array.isArray(rep.paid.repeats);
  if (/^paid:/.test(fp)) return has(rep.gasify) && Array.isArray(rep.gasify.repeats);
  if (/^perf:/.test(fp)) return has(rep.perf) && (+rep.perf.n || 0) > 0;
  if (/^docreg:/.test(fp)) return has(rep.docRegression) && (+rep.docRegression.checked || 0) > 0;
  if (/^corr:/.test(fp)) return Array.isArray(rep.corrections);
  if (/^(cxrule|cxrev):/.test(fp)) return has(rep.cxAi);
  if (/^(leadrule:|leadgap:|leadstall)/.test(fp)) return has(rep.aiLead);
  if (/^gap:/.test(fp)) return Array.isArray(rep.gaps);
  if (/^kakao:/.test(fp)) return Array.isArray(rep.kakaoErrors);
  if (/^env:/.test(fp)) return !!rep.envWatchAt;
  if (/^deploy:/.test(fp)) return has(rep.deployCheck);
  if (/^audit:/.test(fp)) return rep.auditPending !== undefined;
  if (/^knh:/.test(fp)) return rep.guideWorkCount !== undefined;
  if (/^tpl:/.test(fp)) return has(rep.templates);
  if (/^sv:/.test(fp)) return typeof sv_cands_ === 'function';
  if (/^grp:(light-fallback|docrule|toji|ydk|vworld)/.test(fp)) return Array.isArray(rep.errors) && Array.isArray(rep.gaps);
  if (/^grp:docreg/.test(fp)) return has(rep.docRegression) && (+rep.docRegression.checked || 0) > 0;
  return false;
}
function si_effectWhy_(o, rep, today) {
  var m = /반영 때 ([\d.]+)/.exec(String(o.why || '')), before = m ? +m[1] : si_num_(o.text), loop = /^고리/.test(o.why || '');
  var after = /^perf:/.test(o.fp) ? rep.perf.median : (before == null ? '안 보임' : 0);
  return (loop ? '고리 · ' : '') + '효과 잼: 반영 전 ' + (before == null ? '보임' : before) + ' → 반영 뒤 ' + after + ' (' + today + ')';
}
// 「끝까지 간 고침」으로 세는 줄 — 다시 잰 값이 적힌 것과 세무사님이 「잘 됨」 하신 건의만
function si_proved_(o) { return o.status === '효과 확인' && (/효과 잼:/.test(o.why || '') || /^req:/.test(o.fp)); }
// 고칠 일감 — 밤 작업이 고를 수 있는 줄만. 말씀 집계·고리 멈춤 알림(고칠 코드가 아님)과 다른 분 몫, 미뤄 둔 줄을 뺀다
//  원인: 맨 위 세 줄만 넘겼고 그 자리를 말씀 집계(고칠 수 없는 줄)가 차지해 밤 작업이 22일 동안 할 일이 없었다.
function si_skipMap_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SELFIMP_SKIP') || '{}') || {}; } catch (e) { return {}; } }
function si_work_(rows, today) {
  var skip = si_skipMap_();
  return rows.filter(function (o) { return SI_OPEN_[o.status] && o.who === 'Claude' && !/^sv:(word|loop):|^sv:hb:pc$/.test(o.fp) && !(skip[o.id] && skip[o.id] > today); })
    .sort(function (a, b) { return (+a.pri - +b.pri) || ((b.status === '다시 생김') - (a.status === '다시 생김')) || ((+b.seen || 0) - (+a.seen || 0)) || (a.id < b.id ? -1 : 1); })
    .slice(0, 10).map(function (o) { return { id: o.id, pri: +o.pri, status: o.status, src: o.src, text: String(o.text).slice(0, 140), why: String(o.why || '').slice(0, 80), days: si_days_(o.first, today), seen: +o.seen || 0 }; });
}
// 밤 작업이 준비 파일 ledger에 적은 처리 — 건너뛴 줄을 누구 몫으로 넘기고, 반영 7일 뒤 다시 잰 값을 받는다(sv_tick_이 부름)
//  { sid, do:'세무사님'|'바깥'|'미룸'|'닫음'|'효과', why, before, after, up } — 건의·급함 1은 닫지 못하고, 효과는 전·후 숫자가 있어야 한다
function si_night_(entries) {
  entries = (entries || []).filter(function (e) { return e && /^S-\d+$/.test(String(e.sid || '')); }).slice(0, 30);
  if (!entries.length) return { n: 0, refused: [] };
  return withLock_(10000, function () {
    var book = si_book_(), rows = si_read_(book.sh), today = si_today_(), skip = si_skipMap_(), n = 0, refused = [];
    entries.forEach(function (e) {
      var o = rows.filter(function (x) { return x.id === e.sid; })[0], why = String(e.why || '').replace(/\s+/g, ' ').trim().slice(0, 180), no = function (t) { refused.push(e.sid + ' ' + t); };
      if (!o) return no('줄 없음');
      if (e.do === '효과') {
        var a = Number(e.before), b = Number(e.after);
        if (o.status !== '반영됨') return no('반영됨이 아님');
        if (e.before == null || e.after == null || e.before === '' || e.after === '' || isNaN(a) || isNaN(b)) return no('전·후 숫자 없음');
        if (!o.shipped || si_days_(o.shipped, today) < SI_EFFECT_DAYS_) return no('반영 7일 전');
        var better = e.up ? b > a : b < a, loop = /^고리/.test(o.why || '') ? '고리 · ' : '';
        o.status = better ? '효과 확인' : '다시 생김'; o.changed = today; if (better) o.confirmed = today;
        o.why = better ? loop + '효과 잼: 반영 전 ' + a + ' → 반영 뒤 ' + b + ' (' + today + ')' + (why ? ' ' + why : '') : '효과 없음 — 반영 전 ' + a + ' → 반영 뒤 ' + b + ' (' + today + ')';
        n++; return;
      }
      if (!SI_OPEN_[o.status]) return no('열린 줄이 아님');
      if (why.length < 8) return no('까닭 없음');
      if (e.do === '세무사님' || e.do === '바깥') { o.who = e.do; o.why = '밤 작업: ' + why; o.changed = today; n++; }
      else if (e.do === '미룸') { var d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); skip[o.id] = d.toISOString().slice(0, 10); o.why = '미룸(' + skip[o.id] + '까지): ' + why; n++; }
      else if (e.do === '닫음') {
        if (/^req:/.test(o.fp) || +o.pri === 1) return no('건의·급함 1은 밤 작업이 닫지 못함');
        if ((+o.seen || 0) >= 3 && !/커밋|@\d|고침|고쳤/.test(why)) return no('되풀이된 줄 — 고친 커밋이 있어야 닫음');
        o.status = '닫음'; o.why = '밤 작업: ' + why; o.changed = today; n++;
      } else no('모르는 처리');
    });
    Object.keys(skip).forEach(function (k) { if (skip[k] <= today) delete skip[k]; });
    var p = PropertiesService.getScriptProperties(); p.setProperty('SELFIMP_SKIP', JSON.stringify(skip));
    if (n) { si_write_(book.sh, rows); var sum = si_summarize_(rows, today, book.url, []); try { p.setProperty('SELFIMP_SUM', JSON.stringify(sum)); si_writeTop_(sum); } catch (x) {} }
    return { n: n, refused: refused };
  });
}
// [2026-12-25 밤 작업] 반영 전에 난 것만 보이나 — 신고 날이 반영일 이전이거나, 7일 묶음 셈인데 반영 뒤 이레가 안 지남(묶음에 반영 전 횟수가 섞임).
//  12-24 새벽에 고친 줄이 12-14~12-20 신고·7일 묶음 횟수 때문에 하루 만에 「다시 생김」 9건으로 헛판정됐다. 같은 지문이 여럿이면 가장 늦은 날로 본다.
function si_beforeShip_(c, o, today, newest) {
  if (!o.shipped) return false;
  if (c.winDays) return si_days_(o.shipped, today) < c.winDays;
  var at = (newest && newest[c.fp]) || c.seenAt;
  return /^\d{4}-\d{2}-\d{2}$/.test(at || '') && at <= o.shipped;
}
function si_sync_(rep, opt) {
  opt = opt || {};
  var today = opt.today || si_today_(), book = opt.book || si_book_();
  var rows = si_read_(book.sh), byFp = {}, cands = si_cands_(rep), seenFp = {};
  var p = PropertiesService.getScriptProperties();
  rows.forEach(function (o) { byFp[o.fp] = o; });
  if (p.getProperty('SELFIMP_SEEDED') !== '1' || opt.seed) { si_seedRows_(rows, today); rows.forEach(function (o) { byFp[o.fp] = o; }); p.setProperty('SELFIMP_SEEDED', '1'); }
  var newest = {}; cands.forEach(function (c) { if (c.seenAt && (!newest[c.fp] || c.seenAt > newest[c.fp])) newest[c.fp] = c.seenAt; });
  var set = function (o, st, why) { if (o.status === st) return; o.status = st; o.changed = today; if (why !== undefined) o.why = why; };
  var newIds = [];
  cands.forEach(function (c) {
    seenFp[c.fp] = 1;
    var o = byFp[c.fp];
    if (!o) {
      o = { id: si_nextId_(rows), src: c.src, fp: c.fp, text: c.text, who: c.who, pri: c.pri, status: c.reqStatus === '반영됨' ? '반영됨' : '새로', why: '', effect: c.effect,
        first: /^\d{4}-\d{2}-\d{2}$/.test(c.first || '') && c.first < today ? c.first : today, last: today, seen: 1, req: c.req || '', commit: '', shipped: c.reqStatus === '반영됨' ? today : '', confirmed: '', changed: today };
      rows.push(o); byFp[c.fp] = o; newIds.push(o.id); return;
    }
    // 반영 전에 난 오류가 7일 묶음에 남아 있을 뿐이면 「또 봄」으로 세지 않는다(마지막 본 날이 반영 뒤로 밀려 효과를 영영 못 재던 것 — 12-24)
    var beforeShip = si_beforeShip_(c, o, today, newest);
    if (beforeShip && o.status === '다시 생김' && /^반영\([^)]*\) 뒤 또 보임$/.test(o.why || '')) set(o, '반영됨', si_shipWhy_(o) || '반영 전 것뿐이라 「다시 생김」을 거둠'); // 헛판정으로 다시 열렸던 줄
    var oldOnly = o.status === '반영됨' && beforeShip;
    if (!oldOnly && o.last !== today) { o.seen = (+o.seen || 0) + 1; o.last = today; }
    o.text = c.text; if (!o.effect) o.effect = c.effect;
    if (c.pri < (+o.pri || 3)) o.pri = c.pri; // 급함은 올라가기만(세무사님이 낮추신 것은 그대로 두려고 내리지 않음)
    if (c.req) {
      if (c.reqStatus === '반영됨') { if (o.status !== '넘김' && o.status !== '닫음' && o.status !== '반영됨') { set(o, '반영됨'); o.shipped = o.shipped || today; } return; }
      if (c.reqStatus === '재오픈' && (o.status === '반영됨' || o.status === '효과 확인')) { set(o, '다시 생김', '세무사님 재오픈'); return; }
      if (o.status === '안 보임') set(o, '새로');
      return;
    }
    // [2026-12-23 설정 탭 일소 B4] 오류 7일 묶음에는 반영 전에 난 것도 남아 있다 — 마지막으로 난 날이 반영일 이전이면 다시 생김이 아니다(S-0030·S-0129 헛판정)
    if ((o.status === '반영됨' || o.status === '효과 확인') && o.shipped && today > o.shipped && !beforeShip) { set(o, '다시 생김', '반영(' + o.shipped + ') 뒤 또 보임'); return; }
    if (o.status === '안 보임') set(o, '새로');
    // [2026-12-23 다시 안 쌓이게 ③] 「다시 나면 다시 엶」으로 닫은 줄이 닫은 날 뒤에 또 나면 다시 연다
    if (o.status === '닫음' && /^다시 나면 다시 엶/.test(o.why || '') && (!c.seenAt || c.seenAt > o.changed)) set(o, '다시 생김', '닫은(' + o.changed + ') 뒤 또 보임');
  });
  // [2026-12-22 고리 고침] 헛경보 줄 한 번 닫기 — 개선 후보 보고서가 2시 밤 점검·4시 밤 감시 「안에서」, 그 일이 끝났다고 적기 전에 셈해
  //  오늘 2·3·4시 일을 날마다 「안 돎」으로 셌다(SelfInnov.js SV_BEATS_ due로 고침). 이미 올라간 줄은 셈 결함이라 까닭과 함께 닫는다.
  if (p.getProperty('SELFIMP_HB_FIX') !== '1') {
    rows.forEach(function (o) { if (/^sv:hb:(밤 점검\(2시\)|규칙·AI 점검|밤 감시\(4시\))$/.test(o.fp) && SI_OPEN_[o.status] && !seenFp[o.fp]) set(o, '닫음', '헛경보 — 셈 차례 결함(12-22 고침, 그 일은 날마다 돎)'); });
    p.setProperty('SELFIMP_HB_FIX', '1');
  }
  // [2026-12-23 설정 탭 일소 F5·F6] 원인이 풀렸는데 열린 채 남은 세 줄을 까닭과 함께 한 번 닫는다(세무사님 「권커푸배」 — 계획서 F5·F6)
  if (p.getProperty('SELFIMP_SWEEP_1223') !== '1') {
    var sweep = { 'S-0085': '헛경고 — hpost_* 입구는 서버에 있음(12-23 12:05 배포 직후 점검 정상, 점검기 고침 @1641)',
      'S-0088': '일부러 연 입구 — eum_docs·eum_page는 12-23 이음챗 창구 차례 4에서 연 고객 입구(본인 확인 기기표 검사)',
      'S-0199': '쌓인 고침 6건 12-22 18:44 반영(job @1634) — 답 기다림이 풀림' };
    rows.forEach(function (o) { if (sweep[o.id] && SI_OPEN_[o.status]) set(o, '닫음', sweep[o.id]); });
    p.setProperty('SELFIMP_SWEEP_1223', '1');
  }
  // [2026-12-23 설정 탭 일소 A8] 장부 「새로」 144줄 훑기(총괄관리자/_기록/셀프개선_새로줄_훑기_20261223.html) — 닫을 것으로 가른 42줄을 까닭과 함께 한 번 닫는다
  if (p.getProperty('SELFIMP_SWEEP_1223B') !== '1') {
    var sweepB = { 'S-0076': '비거주자 출국 2년 특례 계산 12-22 반영(eba9f608, job @1634)',
      'S-0134': 'gh_status를 부르는 곳이 지금 코드에 없음(12-23 확인)',
      'S-0131': '잠금이 1초 겹친 일시 거절 — 다시 하면 됨',
      'S-0133': '구글 시트 일시 접근 실패(12-16 뒤 안 남)',
      'S-0086': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0087': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0100': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0177': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0178': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0179': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0180': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0181': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0182': '배포 직후 점검 끊김이 풀림 — 12-23 @1643·@1644·@1645 배포 직후 점검 모두 정상',
      'S-0099': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0026': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0039': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0044': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0096': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0098': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0110': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0123': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0125': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0130': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0132': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0135': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0138': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0139': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0141': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0145': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0146': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0147': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0158': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0159': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0165': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0166': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0168': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0170': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0189': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0190': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0193': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0194': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)',
      'S-0200': '결함 아님 — 넥스가 틀린 값·이름을 보내 도구가 바르게 막고 다음 길을 알려 줌(의도된 안내)' };
    rows.forEach(function (o) { if (sweepB[o.id] && SI_OPEN_[o.status]) set(o, '닫음', sweepB[o.id]); });
    p.setProperty('SELFIMP_SWEEP_1223B', '1');
  }
  // [2026-12-23 줄마다 검토 뒤 — 총괄관리자/_기록/셀프개선장부_줄마다검토_20261223.html] 검토표대로만 한 번 옮긴다(빼고 닫기 아님):
  //  ㉮ 원인 같은 낱줄 → 묶음 줄로 옮김(조치는 묶음 줄에서) ㉯ 12-23 실제로 고친 줄 → 반영됨(7일 뒤 효과 확인) ㉰ 7일 되풀이인데 「결함 아님」으로 닫았던 줄 → 다시 엶
  if (p.getProperty('SELFIMP_SWEEP_1223D') !== '1') {
    var grpD = {"vworld":"S-0077 S-0078 S-0108 S-0116 S-0198 S-0203","light-fallback":"S-0024 S-0025 S-0027 S-0028 S-0031 S-0033 S-0038 S-0164","docrule":"S-0065 S-0066 S-0067 S-0068 S-0069 S-0070 S-0071","docreg":"S-0056 S-0057 S-0058 S-0059 S-0060 S-0061 S-0062 S-0063 S-0064","toji":"S-0137 S-0151","ydk":"S-0183 S-0184"};
    Object.keys(grpD).forEach(function (g) { grpD[g].split(' ').forEach(function (id) { rows.forEach(function (o) { if (o.id === id && SI_OPEN_[o.status]) set(o, '닫음', '묶음 줄(grp:' + g + ')로 옮김 — 조치는 그 묶음 줄에서(12-23)'); }); }); });
    var shipD = {"S-0195":"2027 개정 원문 대조·엔진 반영(@1647, 총괄관리자/_기록/2027개정_원문대조_20261223.md)","S-0196":"","S-0197":"","S-0201":"","S-0202":"","S-0055":"대시보드 느림 고침(@1646)",
      // 되풀이 오류인데 이미 고친 줄 — 오류 기록의 마지막 시각이 고친 판보다 앞(12-23 improve_report 로 확인)
      "S-0026":"장부 문 — 서류 근거를 맞추지 못하면 막지 않고 잠정(넥스 판단)으로 받음(@1632 12-22, 마지막 거절 12-22 00:14)","S-0039":"","S-0159":"",
      "S-0193":"가린 숫자(*) 든 파일 이름도 찾음(@1642 12-23, 마지막 12-21)","S-0194":"",
      "S-0110":"없는 파일 이름이면 비슷한 이름 후보를 돌려줌·저절로 정리로 바뀐 이름 따라감(12-23)","S-0125":"","S-0132":"","S-0135":"","S-0146":"","S-0165":"","S-0166":"","S-0190":"",
      "S-0140":"판단 값이 묶음(객체)이면 그 글을 그대로 보임·서류 근거는 막지 않고 잠정(@1632·@1646, 마지막 12-17)",
      "S-0099":"질문 닫기 — 사건처리 질문에 없으면 장부 질문 이름·경로로 찾아 닫음(@1642, 마지막 12-10)",
      "S-0096":"이음챗 근거 문구를 못 맞춰도 막지 않고 잠정(넥스 판단)으로 받음(12-23)",
      "S-0053":"금융거래 서버가 다시 쓴 「금융거래_통합_」 시트·같은 바퀴의 금융 보고서는 넥스 미리 읽기·장부 다시 모으기를 깨우지 않음(12-23 — 7일 뒤 횟수로 효과 확인)","S-0052":"",
      "S-0138":"공동주택가격 — 1,000세대 넘는 단지는 다음 쪽까지 읽어 동·호를 찾음(12-23)", "S-0075":"계산 저장본 인용(case_ledger do=cite) — 방금 저장한 판도 사건 줄을 새로 읽어 찾고, 기본 저장본까지 입력값·단계별 결과(양도차익·장기보유특별공제·과세표준 등)를 돌려줌·id 없이 부르면 최근 저장본 목록(12-23)","S-0161":"","S-0156":"달력 일정 넣기·고치기(sf_cal_add·sf_cal_update)를 넥스 화면 대행 표에 — 화면 입구 대장이 조건으로 고르는 입구를 놓치던 것 고침(12-23)","S-0167":"안분 계산기(calculate_proportional_allocation)는 있었음 — 오피스텔·상가 부가세 건물분(부가가치세법 §29⑨·시행령 §64①)도 이 도구라고 설명·기준시가 조회 도구 안내(12-23)","S-0169":"","S-0186":"금융 분석 — 「안에서 옮김」을 세무사님 글자째 성격·넥스 답(줄·글자째)으로도 정해 §15 순인출에서 뺌·넥스 도구 설명(금융 규칙 판 2026-12-23a, 12-23)","S-0187":"","S-0079":"전월세 전환율 기준금리 표 — 2026.11.26. 3.25% 더함·확인 범위 2027-01-13(12-23)","S-0109":"판례 찾기 — 긴 검색어를 낱말 단위로 앞 60자까지만 보냄(주소 길이 한도, 12-23)"};
    var shipBase = { 'S-0039': 'S-0026', 'S-0159': 'S-0026', 'S-0194': 'S-0193', 'S-0052': 'S-0053', 'S-0125': 'S-0110', 'S-0132': 'S-0110', 'S-0135': 'S-0110', 'S-0146': 'S-0110', 'S-0165': 'S-0110', 'S-0166': 'S-0110', 'S-0190': 'S-0110', 'S-0161': 'S-0075', 'S-0169': 'S-0167', 'S-0187': 'S-0186' };
    Object.keys(shipBase).forEach(function (k) { if (!shipD[k]) shipD[k] = shipD[shipBase[k]]; });
    rows.forEach(function (o) { if (shipD[o.id] !== undefined && (SI_OPEN_[o.status] || o.status === '닫음')) { set(o, '반영됨', shipD[o.id] || shipD['S-0195']); o.shipped = o.shipped || today; } });
    var reD = 'S-0168 S-0189 S-0085'.split(' ');
    rows.forEach(function (o) { if (reD.indexOf(o.id) !== -1 && (o.status === '닫음' || o.status === '안 보임')) set(o, '다시 생김', '12-23 다시 엶 — 7일 되풀이 줄은 「결함 아님」으로 닫지 않음(넥스 길잡이·도구를 고쳐야 함)'); });
    p.setProperty('SELFIMP_SWEEP_1223D', '1');
  }

  // 이번에 안 보인 줄
  rows.forEach(function (o) {
    if (seenFp[o.fp]) return;
    if (/^req:/.test(o.fp)) { if (o.status !== '닫음' && o.status !== '넘김' && o.status !== '효과 확인' && rep && rep.requestsOk) { set(o, '효과 확인'); o.confirmed = today; } return; } // 요청이 열린 것·확인 대기 어디에도 없음 = 세무사님 「잘 됨 — 끝」
    // 손으로 올린 줄(GAS화 씨앗)은 다시 잴 출처가 없다 — 날짜만으로 「효과 확인」을 찍지 않고 못 쟀다고 적는다(밤 작업이 ledger 「효과」로 숫자를 주면 그때)
    if (/^man:/.test(o.fp)) { if (o.status === '반영됨' && o.shipped && si_days_(o.shipped, today) >= SI_EFFECT_DAYS_ && !/효과 못 잼/.test(o.why || '')) o.why = (o.why ? o.why + ' · ' : '') + '효과 못 잼 — 다시 잴 잣대 없음'; return; }
    if (o.status === '반영됨' && o.shipped && si_days_(o.shipped, today) >= SI_EFFECT_DAYS_) { if (si_measured_(o.fp, rep)) { set(o, '효과 확인', si_effectWhy_(o, rep, today)); o.confirmed = today; } return; }
    if ((o.status === '새로' || o.status === '다시 생김') && si_days_(o.last, today) >= SI_HIDE_DAYS_) set(o, '안 보임', '고친 기록 없이 ' + SI_HIDE_DAYS_ + '일 안 보임');
  });
  // 줄 차례: 열린 것(급함·다시 생김 먼저) → 반영됨 → 그 밖, 같은 묶음 안은 번호 순
  var rank = function (o) { return o.status === '다시 생김' ? 0 : SI_OPEN_[o.status] ? 1 : o.status === '반영됨' ? 2 : o.status === '안 보임' ? 4 : o.status === '효과 확인' ? 5 : 3; };
  rows.sort(function (a, b) { return rank(a) - rank(b) || (+a.pri - +b.pri) || (a.id < b.id ? -1 : 1); });
  si_write_(book.sh, rows);
  var sum = si_summarize_(rows, today, book.url, newIds);
  try { p.setProperty('SELFIMP_SUM', JSON.stringify(sum)); } catch (e) {}
  try { si_writeTop_(sum); } catch (e) {}
  try { if (typeof sv_card_ === 'function') sum.innov = sv_card_(sum); } catch (e) {} // [셀프혁신] 성적표 한 줄
  // [2026-12-17 봇 글 줄이기 ⑩] 긴급 건의 독촉(같은 두 건이 날마다 새벽 「n일째」 — 17일 14통)은 봇으로 보내지 않는다.
  //  아침 6시 브리핑 「밤 점검」의 개선 후보 줄(긴급 요청)과 설정 › 점검·쓰임 탭 「셀프개선 장부」에 그대로 나온다. 함수는 남김(opt.tg로 부르면 보냄).
  if (opt.tg) { try { si_urgentTg_(rows, today); } catch (e) {} }
  return sum;
}
// 화면·대시보드·아침 브리핑·PC 세션 시작용 요약(장부를 열지 않고 속성에서 바로)
function si_summarize_(rows, today, url, newIds) {
  var cnt = {}; SI_STATUS_.forEach(function (s) { cnt[s] = 0; });
  rows.forEach(function (o) { cnt[o.status] = (cnt[o.status] || 0) + 1; });
  var open = rows.filter(function (o) { return SI_OPEN_[o.status]; });
  var urgent = open.filter(function (o) { return +o.pri === 1; });
  var oldest = open.reduce(function (m, o) { return Math.max(m, si_days_(o.first, today)); }, 0);
  var month = String(today).slice(0, 7), proved = rows.filter(function (o) { return si_proved_(o) && String(o.confirmed).slice(0, 7) === month; }), okMonth = proved.length;
  // 사람 손 없이 고리로 끝까지 간 것 — 이 번호가 하나도 없으면 「고리가 돈다」고 말하지 않는다(턴 끝 검문이 봄)
  var loops = rows.filter(function (o) { return si_proved_(o) && /^고리/.test(o.why || ''); }).sort(function (a, b) { return a.confirmed < b.confirmed ? 1 : -1; });
  var loopMonth = loops.filter(function (o) { return String(o.confirmed).slice(0, 7) === month; }).length;
  var effectN = rows.filter(function (o) { return si_proved_(o) && si_days_(o.confirmed, today) <= 7; }).length;
  var effectDue = rows.filter(function (o) { return o.status === '반영됨' && !/^(man|req):/.test(o.fp) && o.shipped && si_days_(o.shipped, today) > SI_EFFECT_DAYS_ + 3; }).length;
  var top = open.filter(function (o) { return o.who === 'Claude'; }).slice(0, 3).map(function (o) { return { id: o.id, pri: +o.pri, status: o.status, src: o.src, text: String(o.text).slice(0, 120), days: si_days_(o.first, today) }; });
  var rt = null; try { var rlg = typeof commRoutineLog_ === 'function' ? commRoutineLog_() : null, rl = rlg && rlg.last; if (rlg && rlg.off) rt = { off: rlg.off }; else if (rl && rl.date) rt = { date: String(rl.date).slice(0, 10), weeks: rlg.cycleSaved && !rlg.missing ? 0 : Math.floor(si_days_(rl.date, today) / 7), missing: !!rlg.missing }; } catch (e) {}
  // [2026-12-22 고리 고침] 고리 한 바퀴 점검(SelfInnov.js sv_loop_)용 — 반영 뒤 21일 넘게 「반영됨」에 머문 줄·마지막 효과 확인 날
  // [2026.12.29 S-0231] 개선요구(req:) 줄은 세무사님이 「잘 됨 — 끝」을 누르셔야 닫힌다 — 고리가 막힌 것으로 세지 않고 따로 센다(reqWait)
  var over21 = rows.filter(function (o) { return o.status === '반영됨' && !/^man:/.test(o.fp) && o.shipped && si_days_(o.shipped, today) > 21; });
  var reqWait = over21.filter(function (o) { return /^req:/.test(o.fp); }).length, stuckShip = over21.length - reqWait;
  var lastConfirm = rows.reduce(function (m, o) { return o.confirmed && o.confirmed > m ? o.confirmed : m; }, '');
  // [2026-12-23 조치 흐름] 고칠 것(누가 Claude·바깥)이 정해진 날 안에 움직이지 않으면 「기한 넘김」 — 급함 1은 3일, 2는 7일, 그 밖은 14일(처음 본 날 또는 다시 생긴 날부터)
  var due = function (o) { return +o.pri === 1 ? SI_URGENT_DAYS_ : +o.pri === 2 ? 7 : 14; };
  var overdue = open.filter(function (o) { return o.who !== '세무사님' && si_days_(o.status === '다시 생김' ? o.changed : o.first, today) > due(o); }).map(function (o) { return o.id + ' ' + String(o.text).slice(0, 60); });
  var mine = open.filter(function (o) { return o.who === '세무사님'; }).length;
  var newUrgent = rows.filter(function (o) { return (newIds || []).indexOf(o.id) !== -1 && +o.pri === 1; }).map(function (o) { return o.id + ' ' + String(o.text).slice(0, 60); });
  return { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), url: url || '', count: cnt, open: open.length, urgent: urgent.length, again: cnt['다시 생김'] || 0,
    oldest: oldest, okMonth: okMonth, top: top, routine: rt, newUrgent: newUrgent, total: rows.length, stuckShip: stuckShip, lastConfirm: lastConfirm, overdue: overdue, mine: mine,
    work: si_work_(rows, today), loopMonth: loopMonth, loopLast: loops.slice(0, 3).map(function (o) { return o.id; }), effectN: effectN, effectDue: effectDue, reqWait: reqWait };
}
function si_summary_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SELFIMP_SUM') || 'null'); } catch (e) { return null; } }
// PC Claude 세션 시작용 — _AI대화기록/_셀프개선_요약.json(훅이 읽어 「장부 위 3줄」로 붙임, 고객 이름은 보고서가 이미 가림)
function si_writeTop_(sum) {
  var folder = ai_convFolder_(), name = '_셀프개선_요약.json', it = folder.getFilesByName(name);
  var body = JSON.stringify({ at: sum.at, url: sum.url, open: sum.open, urgent: sum.urgent, again: sum.again, oldest: sum.oldest, top: sum.top, routine: sum.routine, work: sum.work, loopMonth: sum.loopMonth, loopLast: sum.loopLast });
  if (it.hasNext()) it.next().setContent(body); else folder.createFile(name, body, 'application/json');
}
// ㉥ 긴급 건의가 3일 넘게 「새로」면 하루 한 번 텔레그램
function si_urgentTg_(rows, today) {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('SELFIMP_TG_DAY') === today) return;
  var late = rows.filter(function (o) { return /^req:/.test(o.fp) && +o.pri === 1 && (o.status === '새로' || o.status === '다시 생김') && si_days_(o.first, today) >= SI_URGENT_DAYS_; });
  if (!late.length) return;
  var txt = '🚨 셀프개선 — 긴급 건의 ' + late.length + '건이 ' + SI_URGENT_DAYS_ + '일 넘게 그대로입니다\n' + late.slice(0, 4).map(function (o) { return '· ' + String(o.text).replace(/\s+/g, ' ').slice(0, 50) + ' (' + si_days_(o.first, today) + '일째)'; }).join('\n') + '\nPC Claude에 「셀프개선 처리하라」로 시키실 수 있습니다.';
  if (typeof tg_ready_ === 'function' && tg_ready_() && typeof tg_send_ === 'function') { var r = tg_send_(txt, { topic: 'sys', alert: { lines: 6, chars: 330 } }); if (r && r.ok === false) return; p.setProperty('SELFIMP_TG_DAY', today); }
}
// ---- 배포 기록 때 — 커밋 [개선#S-0001] 또는 장부 「고친 커밋」 칸과 같은 커밋 → 「반영됨」 ----
function si_markShipped_(fresh) {
  if (!fresh || !fresh.length) return 0;
  var ids = {}, shas = {};
  fresh.forEach(function (c) { (String(c.msg).match(/개선#S-\d+/g) || []).forEach(function (t) { ids[t.replace('개선#', '')] = c.sha; }); shas[String(c.sha).slice(0, 7)] = 1; });
  var book = si_book_(), rows = si_read_(book.sh), today = si_today_(), n = 0;
  rows.forEach(function (o) {
    var hitSha = o.commit && shas[String(o.commit).slice(0, 7)];
    if (!ids[o.id] && !hitSha) return;
    if (o.status === '닫음' || o.status === '넘김' || o.status === '효과 확인' || o.status === '반영됨') return; // [2026.12.23 B5] 이미 반영됨이면 반영 날짜를 다시 안 찍음(효과 확인 날이 밀리지 않게)
    if (ids[o.id]) o.commit = String(ids[o.id]).slice(0, 7);
    o.why = si_shipWhy_(o); o.status = '반영됨'; o.shipped = today; o.changed = today; n++;
  });
  if (n) { si_write_(book.sh, rows); try { PropertiesService.getScriptProperties().setProperty('SELFIMP_SUM', JSON.stringify(si_summarize_(rows, today, book.url, []))); } catch (e) {} }
  return n;
}
// [2026-12-22 고리 고침] 장부 번호로 바로 「반영됨」 — 셀프혁신 밤 작업이 올린 고침(준비 파일 sid)을 커밋 제목을 거치지 않고도 장부가 알게
function si_markIds_(ids, sha, via) {
  ids = (ids || []).map(function (x) { return String(x || '').trim(); }).filter(function (x) { return /^S-\d+$/.test(x); });
  if (!ids.length) return 0;
  return withLock_(10000, function () {
    var book = si_book_(), rows = si_read_(book.sh), today = si_today_(), n = 0;
    rows.forEach(function (o) {
      if (ids.indexOf(o.id) === -1 || o.status === '닫음' || o.status === '넘김' || o.status === '효과 확인') return;
      if (o.status === '반영됨') { if (via && !/^고리/.test(o.why || '')) { o.why = '고리 · ' + (o.why || ''); n++; } return; } // 배포 기록이 먼저 바꾼 줄 — 고리로 올렸다는 표시만
      o.why = si_shipWhy_(o, via); o.status = '반영됨'; o.shipped = today; o.changed = today; if (sha) o.commit = String(sha).slice(0, 7); n++;
    });
    if (n) { si_write_(book.sh, rows); try { PropertiesService.getScriptProperties().setProperty('SELFIMP_SUM', JSON.stringify(si_summarize_(rows, today, book.url, []))); } catch (e) {} }
    return n;
  });
}
// ---- 화면(설정 › 점검·쓰임 탭 「셀프개선 장부」 카드) ----
function si_get_(body) {
  var book = si_book_(), rows = si_read_(book.sh), today = si_today_();
  var sum = si_summary_() || si_summarize_(rows, today, book.url, []);
  sum.url = book.url;
  return { ok: true, summary: sum, cycle: si_cycle_(), rows: rows.map(function (o) { o.days = si_days_(o.first, today); delete o.fp; return o; }) };
}
// ── [2026-12-29 일괄처리 주기] 세무사님 「설정탭에서 일괄처리의 처리주기를 설정할 수 있도록 개선해 달라」
//  개선 후보·건의를 한꺼번에 고치는 일(웹 Claude Code 「job 개선 후보 처리」)을 어느 날 할지 — 설정 › 점검·쓰임 탭 「셀프개선 장부」 카드에서 고름.
//  아침 8시: Claude 쪽 예약이 매일 깨어나 tools/improve-report.js로 이 값을 묻고, 정한 날이 아니면 바로 끝낸다(서버가 Claude 쪽 예약 시각을 바꿀 수는 없어서).
//  다른 시각·「지금 처리」: 1분 예약(si_fireTick_)이나 단추가 그 예약을 바로 깨운다 — 세무사님이 claude.ai에서 만든 열쇠(속성 ROUTINE_FIRE_TOKEN)가 있어야 함.
//  속성 IMPROVE_CYCLE = {mode:'week'|'day'|'off', days:[0=일…6=토], hour:0~23, at:'고르신 날', ts:고르신 때} · 고르신 적 없으면 매주 월요일 아침 8시.
var SI_CYCLE_HOUR_ = 8;
// nowMs = 지금(밀리초). 시각은 모두 한국 시각으로 셈
function si_cycleOf_(saved, nowMs) {
  var o = null; try { o = typeof saved === 'string' ? JSON.parse(saved || 'null') : saved; } catch (e) { o = null; }
  var ok = !!(o && (o.mode === 'day' || o.mode === 'off' || (o.mode === 'week' && Array.isArray(o.days) && o.days.length)));
  var mode = ok ? o.mode : 'week', DN = '일월화수목금토', k = new Date(nowMs + 9 * 3600000), h = k.getUTCHours();
  var H = ok && typeof o.hour === 'number' && o.hour % 1 === 0 && o.hour >= 0 && o.hour <= 23 ? o.hour : SI_CYCLE_HOUR_;
  var days = mode === 'day' ? [1, 2, 3, 4, 5, 6, 0] : mode === 'off' ? [] : ok ? [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return o.days.indexOf(d) !== -1; }) : [1];
  var day = function (n) { var d = new Date(k.getTime() + n * 86400000); return { s: d.toISOString().slice(0, 10), w: d.getUTCDay() }; };
  var next = '', lastDue = '', i, d;
  for (i = h < H ? 0 : 1; i <= 7 && !next; i++) { d = day(i); if (days.indexOf(d.w) !== -1) next = d.s; }
  // 마지막으로 돌았어야 할 날 — 두 시간 여유를 두고 셈(밤 10·11시는 자정을 넘겨 셈)
  for (i = h >= H + 2 ? 0 : h >= H - 22 ? 1 : 2; i <= 8 && !lastDue; i++) { d = day(-i); if (days.indexOf(d.w) !== -1) lastDue = d.s; }
  var label = mode === 'off' ? '쉬기' : days.length === 7 ? '매일' : '매주 ' + days.map(function (x) { return DN.charAt(x); }).join('·') + '요일';
  return { mode: mode, days: days, label: label, hour: H, due: days.indexOf(day(0).w) !== -1, next: next, nextDay: next ? DN.charAt(new Date(next + 'T00:00:00Z').getUTCDay()) : '', lastDue: lastDue, saved: ok, at: ok ? String(o.at || '') : '', ts: ok ? Number(o.ts) || 0 : 0 };
}
// pub = 로그인 없는 보고서 입구로 나가는 답 — 열쇠 유무·마지막 깨움은 빼고
function si_cycle_(pub) {
  var P = PropertiesService.getScriptProperties(), c = si_cycleOf_(P.getProperty('IMPROVE_CYCLE'), Date.now());
  if (!pub) { c.hasKey = !!P.getProperty('ROUTINE_FIRE_TOKEN'); c.fire = si_fireLast_(); }
  return c;
}
function si_cycleSet_(c) {
  var mode = String(c && c.mode || ''), days = (Array.isArray(c && c.days) ? c.days : []).map(Number).filter(function (d, i, a) { return d >= 0 && d <= 6 && d % 1 === 0 && a.indexOf(d) === i; });
  if (['week', 'day', 'off'].indexOf(mode) === -1) return { ok: false, error: '처리 주기가 올바르지 않음' };
  if (mode === 'week' && !days.length) return { ok: false, error: '처리할 요일을 하나 이상 골라 주세요' };
  var hour = c.hour === undefined || c.hour === null ? SI_CYCLE_HOUR_ : Number(c.hour), P = PropertiesService.getScriptProperties();
  if (!(hour >= 0 && hour <= 23 && hour % 1 === 0)) return { ok: false, error: '처리 시각이 올바르지 않음' };
  if (mode !== 'off' && hour !== SI_CYCLE_HOUR_ && !P.getProperty('ROUTINE_FIRE_TOKEN')) return { ok: false, error: '아침 8시가 아닌 시각은 「열쇠 넣기」를 먼저 해야 합니다' };
  P.setProperty('IMPROVE_CYCLE', JSON.stringify({ mode: mode, days: mode === 'week' ? days : [], hour: hour, at: si_today_(), ts: Date.now() }));
  return { ok: true, cycle: si_cycle_() };
}
// ── 일괄처리 예약을 바로 깨우기(Claude Code 예약의 API 트리거). 열쇠 값은 어디로도 돌려주지 않고 있음/없음만 알린다
var SI_FIRE_URL_ = 'https://api.anthropic.com/v1/claude_code/routines/trig_01K6EHE36YV1H7sAUsNzguY3/fire';
function si_fireLast_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('ROUTINE_FIRE') || 'null'); } catch (e) { return null; } }
function si_fireKey_(t) {
  var P = PropertiesService.getScriptProperties(); t = String(t || '').trim();
  if (!t) {
    P.deleteProperty('ROUTINE_FIRE_TOKEN');
    var c = si_cycle_();
    return { ok: true, cleared: true, cycle: c, note: c.mode !== 'off' && c.hour !== SI_CYCLE_HOUR_ ? '정하신 시각(' + c.hour + '시) 처리는 열쇠가 없어 돌지 않습니다 — 아침 8시로 바꾸거나 열쇠를 다시 넣어 주세요' : '' };
  }
  if (!/^sk-ant-oat01-[A-Za-z0-9_-]{20,}$/.test(t)) return { ok: false, error: '열쇠 모양이 아닙니다 — claude.ai 예약 화면에서 만든 「sk-ant-oat01-」로 시작하는 글자를 통째로 붙여 주세요' };
  P.setProperty('ROUTINE_FIRE_TOKEN', t);
  return { ok: true, cycle: si_cycle_() };
}
function si_fire_(by, nowMs) {
  var P = PropertiesService.getScriptProperties(), tok = P.getProperty('ROUTINE_FIRE_TOKEN');
  var rec = { ms: nowMs, at: new Date(nowMs + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' '), by: by, ok: false, err: '', url: '' };
  if (!tok) rec.err = '열쇠가 없습니다 — 「열쇠 넣기」를 먼저 해 주세요';
  else {
    rec.wait = 1; P.setProperty('ROUTINE_FIRE', JSON.stringify(rec)); delete rec.wait;
    try {
      var r = UrlFetchApp.fetch(SI_FIRE_URL_, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + tok, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01' },
        payload: JSON.stringify({ text: '넥스 설정에서 시작한 일괄처리(' + by + ') — 처리하는 날 확인을 건너뛰고 --now로 보고서를 읽어 처리하세요.' }) });
      var code = r.getResponseCode(), j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
      if (code === 200) { rec.ok = true; rec.url = String(j && j.claude_code_session_url || ''); }
      else rec.err = code === 401 || code === 403 ? '열쇠가 맞지 않습니다 — claude.ai에서 새로 만들어 「열쇠 넣기」로 바꿔 주세요' : code === 404 ? 'Claude 쪽 예약을 찾지 못했습니다' : code === 400 ? 'Claude 쪽이 받지 않았습니다 — 그 예약이 꺼져 있는지 봐 주세요' : code === 429 ? 'Claude 쪽 횟수 한도를 넘었습니다 — 한 시간쯤 뒤 다시 눌러 주세요' : 'Claude 쪽 오류(' + code + ') — 잠시 뒤 다시 눌러 주세요';
    } catch (e) { rec.maybe = 1; rec.err = 'Claude 쪽 답을 받지 못했습니다 — 시작됐을 수도 있으니 claude.ai/code에서 먼저 봐 주세요'; }
  }
  P.setProperty('ROUTINE_FIRE', JSON.stringify(rec));
  return rec;
}
// 「지금 처리」 단추 — 10분 안에 이미 시작했으면 겹쳐 시작하지 않음
function si_fireNow_() {
  var now = Date.now(), P = PropertiesService.getScriptProperties();
  if (!P.getProperty('ROUTINE_FIRE_TOKEN')) return { ok: false, needKey: true, error: '「열쇠 넣기」를 먼저 해 주세요' };
  var g = withLock_(10000, function () {
    var f = si_fireLast_();
    if (f && (f.ok || f.wait || f.maybe) && now - f.ms < 600000) return { ok: false, error: '조금 전(' + String(f.at).slice(11) + ')에 이미 시작했습니다 — 10분 뒤 다시 누를 수 있습니다' };
    P.setProperty('ROUTINE_FIRE', JSON.stringify({ ms: now, at: new Date(now + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' '), by: '지금 처리', ok: false, wait: 1 }));
    return { ok: true };
  });
  if (!g || !g.ok) return g || { ok: false, error: '잠시 뒤 다시 눌러 주세요' };
  var r = si_fire_('지금 처리', now);
  return r.ok ? { ok: true, url: r.url, cycle: si_cycle_() } : { ok: false, error: r.err, cycle: si_cycle_() };
}
// 1분 예약에서 — 아침 8시가 아닌 시각을 고르셨으면 그날 그 시각에 한 번. 실패해도 되풀이하지 않고 알린다
function si_fireTick_(nowMs) {
  var P = PropertiesService.getScriptProperties(), raw = P.getProperty('IMPROVE_CYCLE');
  if (!raw) return '';
  nowMs = nowMs || Date.now();
  var c = si_cycleOf_(raw, nowMs), k = new Date(nowMs + 9 * 3600000), h = k.getUTCHours(), day = k.toISOString().slice(0, 10);
  if (!c.saved || !c.due || c.hour === SI_CYCLE_HOUR_ || h < c.hour || h >= c.hour + 3) return '';
  if (c.ts > Date.parse(day + 'T00:00:00Z') + (c.hour - 9) * 3600000) return ''; // 그 시각이 지난 뒤에 고르셨으면 다음 처리일부터
  if (P.getProperty('ROUTINE_FIRE_DAY') === day) return '';
  P.setProperty('ROUTINE_FIRE_DAY', day);
  var f = si_fireLast_();
  if (f && (f.ok || f.wait) && nowMs - f.ms < 3 * 3600000) return 'skip'; // 방금 「지금 처리」를 누르셨으면 그것이 그날 몫
  var r = si_fire_('정하신 시각', nowMs);
  if (!r.ok) { try { if (tg_ready_()) tg_send_('🛠 개선 일괄처리를 정하신 ' + c.hour + '시에 시작하지 못했습니다.\n' + r.err, { topic: 'sys', alert: { lines: 6, chars: 330 } }); } catch (e) {} }
  return r.ok ? 'fired' : 'fail';
}
// 상태 바꾸기 — 넘김·닫음은 까닭이 꼭 있어야(㉡ 계획서 3-2), 「다시 열기」는 새로로
function si_set_(body) {
  if (body && body.cycle) return si_cycleSet_(body.cycle);
  if (body && typeof body.fireToken === 'string') return si_fireKey_(body.fireToken);
  if (body && body.fireNow) return si_fireNow_();
  var id = String(body && body.id || ''), st = String(body && body.status || ''), why = String(body && body.why || '').trim().slice(0, 200);
  if (SI_STATUS_.indexOf(st) === -1) return { ok: false, error: '상태가 올바르지 않음' };
  if ((st === '넘김' || st === '닫음') && !why) return { ok: false, error: '넘김·닫음은 까닭을 적어야 합니다' };
  // [2026-12-23 조치 흐름] 여러 번 되풀이된 줄(본 횟수 3번 이상)은 「결함 아님」만으로 닫지 않는다 — 고친 커밋·바깥 원인·세무사님 몫 중 무엇인지 적어야
  var closeNoFix = st === '닫음' && /결함 아님|헛경보 아님|일시/.test(why) && !/커밋|@\d|고침|고쳤|바깥|세무사님/.test(why);
  return withLock_(10000, function () {
    var book = si_book_(), rows = si_read_(book.sh), o = rows.filter(function (x) { return x.id === id; })[0], today = si_today_();
    if (!o) return { ok: false, error: id + ' 줄이 장부에 없음' };
    var act = (st === '닫음' || st === '넘김') && or_actor_(); // [2026-12-31 위임전결규정] 업무지시로 닫을 때 — 혁신실만, 급한 것과 대표 건의는 대표만
    if (act && (act.team !== '혁신실' || /^req:/.test(o.fp) || +o.pri === 1)) return { ok: false, error: '개선 줄은 혁신실만 닫고, 급한 것과 대표 건의는 대표만 닫습니다 — 닫지 말고 결과에 적는다' };
    if (act) why = ('혁신실: ' + why).slice(0, 200);
    if (closeNoFix && (+o.seen || 0) >= 3) return { ok: false, error: id + '는 ' + o.seen + '번 되풀이된 줄이라 「결함 아님」만으로 닫지 않습니다 — 고친 커밋(또는 바깥 원인·세무사님 몫)을 까닭에 적어 주세요' };
    o.status = st; o.changed = today; o.why = why || (st === '새로' ? '다시 엶(' + today + ')' : o.why);
    if (st === '반영됨') o.shipped = o.shipped || today;
    if (st === '효과 확인') { o.confirmed = today; if (!/효과 잼:/.test(o.why || '')) o.why = '화면에서 누름(잰 값 없음)' + (o.why ? ' · ' + o.why : ''); }
    si_write_(book.sh, rows);
    var sum = si_summarize_(rows, today, book.url, []);
    try { PropertiesService.getScriptProperties().setProperty('SELFIMP_SUM', JSON.stringify(sum)); si_writeTop_(sum); } catch (e) {}
    return { ok: true, row: o, summary: sum };
  });
}
// [2026-12-31 위임전결규정] 그 주에 혁신실이 스스로 닫은 줄(밤 작업·업무지시) — 화면에서 세무사님이 닫으신 것은 뺀다. NexOrders.js 주간 업무보고가 읽는다
function si_closedBy_(from, to) {
  if (!PropertiesService.getScriptProperties().getProperty('SELFIMP_SHEET_ID')) return [];
  return si_read_(si_book_().sh).filter(function (o) { return (o.status === '닫음' || o.status === '넘김') && /^(밤 작업|혁신실): /.test(o.why) && o.changed >= from && o.changed <= to; });
}
// 아침 브리핑 한 줄 — 밤사이 새로 생긴 급함 1이 있을 때만
function si_briefLine_() {
  var s = si_summary_();
  if (!s || String(s.at).slice(0, 10) !== si_today_()) return '';
  var out = [];
  if (s.newUrgent && s.newUrgent.length) out.push('· 🛠 셀프개선 급함 새로 ' + s.newUrgent.length + '건: ' + s.newUrgent.slice(0, 2).map(function (t) { return String(t).slice(0, 50); }).join(' / '));
  // [2026-12-23 조치 흐름] 기한 넘긴 고칠 것 — 고치거나(커밋 [개선#S-…]) 까닭을 적어 닫을 때까지 날마다 한 줄
  if (s.overdue && s.overdue.length) out.push('· 🛠 셀프개선 기한 넘김 ' + s.overdue.length + '건: ' + s.overdue.slice(0, 2).map(function (t) { return String(t).slice(0, 50); }).join(' / '));
  return out.join('\n');
}

// ============================================================
// [2026-12-30 나-2] 두 답 견주기 — 실제로 한 일을 값싼 모델에게 한 번 더 시켜, 어느 AI의 답인지 모르는 채 세무사님이 고르신다
//  · 지금 모델의 답은 실제로 일할 때의 기록을 쓴다(다시 묻지 않음). 두 번째 모델에게만 묻는다
//  · 견주는 동안 막는 것 세 겹: ① 도구 문(nxCmpTool_) — 읽기 허락 목록만 실행, 나머지는 「하려던 일」로만 적음
//    ② 사건 저장·장부·사건 고치기가 저장하지 않음(nxCmpHold_) ③ 앞뒤로 사건 파일·장부·사건 줄을 견줘 달라졌으면 멈춤
//  · 돈은 모두 합쳐 1만 원까지. 보내기 전에 가장 많이 들 값을 잡아 두고, 넘으면 보내지 않는다
//  · 금액·주민번호를 읽는 일은 견주지 않는다(밤 검토서만 예외 — 저장본에 없는 세액을 쓰면 GAS가 거절하고 그 수를 센다)
//  · 모델은 저절로 바뀌지 않는다. 고르신 결과만 보여 드린다
// ============================================================
var NX_CMP_WON_ = 10000;
var NX_CMP_KIND_ = {
  preread: { n: '새로 들어온 파일 미리 읽기', want: 10, done: 'preread_done', max: 2500 },
  moment: { n: '중요한 순간', want: 0, done: 'moment_done', max: 2000 }, // [2026-12-30] GAS가 바로 알리게 돼 견줄 것이 없음 — 예전에 받아 둔 것을 읽으려고 이름만 둠
  night: { n: '밤 내부검토서 갱신', want: 5, step: 1 },
  team: { n: '팀 업무지시', want: 15, step: 1 },
  question: { n: '물음 풀기', want: 10, step: 1, done: 'questions_done', max: 3000, effort: 'low' }, // [2026-12-30 비용] 12월 자동 작업 가운데 가장 많이 깬 일(273번)
  judge: { n: '양도팀 — 판단만 따로 맡기기', want: 1, step: 1 } // [2026-12-30 비용] 판단팀 시험(NexJudge.js). 금액이 있는 일이지만 세무사님 「판단팀 만들어 시험」으로 한 건만
};
// 견주는 동안 실제로 실행해도 되는 도구 — 읽기만 하는 것. 여기 없는 이름(새로 생긴 도구 포함)은 실행하지 않는다
var NX_CMP_READ_ = /^(law_lookup|law_search|law_decisions|lookup_statute_article|search_tax_precedent|get_tax_precedent_detail|lookup_nts_ruling|find_tax_cases|list_business_managers|load_business_manager|list_work_cases|list_clients|list_consult_logs|lookup_calendar_events|lookup_google_tasks|ledger_read|case_status|case_files|doc_find|fact_map|list_drive_folder|search_drive_text|search_tax_items|read_tax_item)$/;
// 판단팀 시험에서 더 열어 주는 것 — 이 사건의 서류·조회·계산기(읽기와 셈만). 사건·장부는 지시를 시작할 때 떠 둔 사본을 본다
var NX_CMP_JREAD_ = /^(ledger_read|case_files|case_view|file_read|doc_facts|facts_find|fact_map|doc_find|owner_assets|contract_list|find_judgment|browse_tax_calculators|lookup_(adjusted_area|official_price|real_estate_price|building_register|land_info)|law_lookup|law_search|law_decisions|lookup_statute_article|search_tax_precedent|get_tax_precedent_detail|lookup_nts_ruling|find_tax_cases|get_building_price_index_tables|search_tax_items|read_tax_item)$|^(calculate|check)_/;
var NX_CMP_JLEDGER_ = /^(facts|brief|advice_view|objects|family|holdings)$/;
// 이 도구를 쓴 팀 일은 견주지 않는다 — 서류를 읽거나 셈한 일(금액·주민번호)
var NX_CMP_NUMTOOL_ = /^(file_read|read_drive_file|doc_facts|facts_find|fact_map|case_read|case_view|owner_assets|contract_list|office_form|quick_judge|judge_tax_relief|yangdo_korea|wehago|hometax|wetax|lookup_official_price|tax_gap_case)$|^(calc|calculate|check|bank|money|biz|form|forms)_/;

function nxCmpModel_(kind) { return kind === 'night' ? DEFAULT_MODEL : CASEPROC_AI_LIGHT_MODEL_; }
function nxCmpNum_(s) { return /\d{6}\s*-\s*[\d*●]/.test(s) || /\d\s*(억|천만|백만|만)(?!\s*(명|건|개))/.test(s) || /\d{1,3}(,\d{3})+/.test(s) || /\d{4,}\s*원/.test(s); }
function nxCmpFolder_() { return my_getOrCreateSubfolder_(ai_convFolder_(), '_두답견주기'); }
function nxCmpRead_(name) { const it = nxCmpFolder_().getFilesByName(name); return it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString('UTF-8')) : null; } // 못 읽으면 멈춘다(빈 것으로 덮지 않음)
function nxCmpWrite_(name, o) { const d = nxCmpFolder_(), it = d.getFilesByName(name), s = JSON.stringify(o); if (it.hasNext()) it.next().setContent(s); else d.createFile(name, s, 'application/json'); }
function nxCmpLoad_() { return nxCmpRead_('state.json') || { items: [], spent: 0, stop: '', batch: null }; }
function nxCmpState_(fn) { // 잠금 안에서 읽고 고치고 쓴다
  let ran = false, out;
  const r = withLock_(15000, function () { const st = nxCmpLoad_(); out = fn(st); nxCmpWrite_('state.json', st); ran = true; });
  if (!ran) throw new Error((r && r.error) || '견주기 장부를 잠그지 못함');
  return out;
}
function nxCmpItem_(st, id) { return st.items.filter(function (x) { return x.id === id; })[0]; }
function nxCmpUsed_(st) { return st.items.reduce(function (s, x) { return s + (x.hold || 0); }, st.spent || 0); }
// 가장 많이 들 값(원) — 글자 하나를 1.5토큰으로 넉넉히 잡는다
function nxCmpMax_(chars, maxOut, model, half) {
  const c = MODEL_CONFIG[model], tok = Math.ceil(chars * 1.5), m = c.longOver && tok > c.longOver ? c.longMult : 1;
  return (tok * c.input * 1.25 + maxOut * c.output) * m / 1e6 * CASEPROC_AI_KRW_ * (half ? 0.5 : 1);
}
function nxCmpTake_(st, it, won) { if (nxCmpUsed_(st) + won > NX_CMP_WON_) { st.full = true; return false; } it.hold = won; return true; }
function nxCmpUses_(msgs) { // 부른 도구와 그 결과를 차례로
  const out = {}, list = [];
  (msgs || []).forEach(function (m) { (Array.isArray(m.content) ? m.content : []).forEach(function (b) {
    if (b && b.type === 'tool_use') { const u = { name: b.name, input: b.input || {}, r: '' }; out[b.id] = u; list.push(u); }
    if (b && b.type === 'tool_result' && out[b.tool_use_id]) out[b.tool_use_id].r = typeof b.content === 'string' ? b.content : (b.content || []).map(function (x) { return x.text || ''; }).join('\n');
  }); });
  return list;
}

// ① 받아 적기 — 실제 일이 끝난 자리에서 부른다(NexJob.js nxCmpKeepIf_)
function nxCmpKeep_(kind, r) {
  const K = NX_CMP_KIND_[kind], job = r.job;
  if (!K || r.err || r.model !== (kind === 'night' ? HIGH_MODEL : DEFAULT_MODEL)) return '';
  let snap = null, c = r.c, ask = String(r.ask || ''), msgs = r.messages, team = '';
  if (job) {
    const od = (job.base && job.base.order) || {}, lc = job.base && job.base.context && job.base.context.linkedCase;
    team = String(od.team || ''); ask = String(od.text || ''); msgs = job.messages || [];
    if (kind === 'team' && JT_TEAMS_.indexOf(team) !== -1) { // 판단팀 시험 — 시작할 때 떠 둔 사본이 있어야(없으면 뒤에 하는 쪽이 앞 답을 보게 된다)
      snap = lc && nxCmpRead_('snap.json'); if (!snap || snap.job !== job.id || snap.cid !== String(lc.id)) return '';
      kind = 'judge';
    } else if (or_aiFor_(team, '클AP저').model !== CASEPROC_AI_LIGHT_MODEL_) return ''; // 값싼 모델로 내릴 수 없는 팀
    c = lc ? { id: lc.id, 사건명: lc.name } : null;
  }
  const uses = nxCmpUses_(msgs), num = function () { nxCmpSkip_(kind); return ''; }; // 뺀 수도 센다 — 값싼 모델로 내릴 수 있는 일이 전체의 얼마인지 알려고
  if (kind === 'preread' && (nxCmpNum_(ask) || uses.some(function (u) { return u.name === 'file_read' && nxCmpNum_(u.r); }))) return num();
  if (kind === 'moment' && (nxCmpNum_(ask) || /가설과 서류가 다름/.test(ask))) return num();
  if (kind === 'question' && (nxCmpNum_(ask) || uses.some(function (u) { return nxCmpNum_(u.r) || nxCmpNum_(JSON.stringify(u.input)); }))) return num();
  if (kind === 'team' && (nxCmpNum_(ask) || uses.some(function (u) { return NX_CMP_NUMTOOL_.test(u.name) || (u.name === 'case_ledger' && /^(calc|judge)$/.test(String(u.input.do || ''))); }))) return '';
  const cid = String((c && c.id) || ''), a = nxCmpAns_(kind, msgs, job && job.reply);
  if (!a.text) return '';
  return nxCmpState_(function (st) {
    nxCmpCount_(st, kind, 'fit');
    const same = st.items.filter(function (x) { return x.kind === kind && x.st !== 'fail'; });
    if (st.full || same.length >= NX_CMP_KIND_[kind].want || (cid && same.some(function (x) { return x.cid === cid; }))) return ''; // 서로 다른 사건에서
    const id = 'c' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
    const rec = { id: id, kind: kind, ask: caseProcAiMask_(ask).slice(0, 4000), system: r.system || '', files: r.files || null, msgs: caseProcAiMaskMsgs_(msgs), a: { text: a.text, bad: a.bad, won: Math.round((r.won || 0) * 10) / 10, ms: r.ms || 0 } };
    if (r.tools) rec.tools = r.tools.map(function (t) { const x = Object.assign({}, t); delete x.cache_control; return x; });
    if (snap) rec.snap = snap;
    if (job) rec.job = { id: id, kind: 'order', convId: '', base: job.base, maxRounds: job.maxRounds, toolPick: job.toolPick || {} };
    nxCmpWrite_(id + '.json', rec);
    st.items.push({ id: id, kind: kind, cid: cid, cname: String((c && (c.사건명 || c.고객명)) || ''), team: team, at: caseProcNow_(), st: 'kept', hold: 0 });
    PropertiesService.getScriptProperties().setProperty('NX_CMP_DUE', '1');
    return id;
  });
}

// 판단팀 시험 — 팀이 일을 시작하기 전에 사건·장부를 떠 둔다(NexOrders.js or_runNex_)
function nxCmpSnap_(team, cid, jobId) {
  if (JT_TEAMS_.indexOf(team) === -1 || !cid) return;
  const st = nxCmpLoad_(); if (st.stop || st.full || st.items.some(function (x) { return x.kind === 'judge' && x.st !== 'fail'; })) return;
  const txt = function (f) { return f ? f.getBlob().getDataAsString('UTF-8') : ''; };
  nxCmpWrite_('snap.json', { job: jobId, cid: String(cid), led: txt(ledgerFile_(cid, false)), cp: txt(caseProcFile_(cid, false)) });
}
function nxCmpMemo_(cid, snap) { // 이 실행 안에서 사건·장부를 읽으면 떠 둔 사본이 나오게. snap이 없으면 되돌림
  delete LEDGER_MEMO_[cid]; delete CASEPROC_SV_MEMO_[cid];
  if (!snap) return;
  const o = snap.led ? JSON.parse(snap.led) : ledgerEmpty_(cid); o.caseId = cid; o.rows = o.rows || {}; o.log = Array.isArray(o.log) ? o.log : [];
  LEDGER_MEMO_[cid] = JSON.stringify(o); CASEPROC_SV_MEMO_[cid] = snap.cp || '{}';
}
function nxCmpCount_(st, kind, k) { const m = st.seen || (st.seen = {}), o = m[kind] || (m[kind] = { fit: 0, num: 0 }); o[k]++; }
function nxCmpSkip_(kind) { nxCmpState_(function (st) { nxCmpCount_(st, kind, 'num'); }); }

// ② 두 답을 같은 모양으로 — 양쪽 모두 이 함수 하나로 뽑는다(모양으로 어느 쪽인지 알 수 없게)
function nxCmpAns_(kind, msgs, reply) {
  const us = nxCmpUses_(msgs), last = function (n, f) { const l = us.filter(function (u) { return u.name === n && (!f || f(u)); }); return l[l.length - 1]; };
  const texts = []; (msgs || []).forEach(function (m) { if (m.role === 'assistant') (Array.isArray(m.content) ? m.content : []).forEach(function (b) { if (b.type === 'text' && b.text) texts.push(b.text); }); });
  let t = '', bad = 0;
  if (kind === 'preread' || kind === 'moment') {
    const d = last(NX_CMP_KIND_[kind].done), i = d && d.input;
    if (i) t = (i.impact ? '말씀드릴 일: 있음' : '말씀드릴 일: 없음') + (i.line ? '\n드릴 말: ' + i.line : '') + (i.note ? '\n메모: ' + i.note : '')
      + (Array.isArray(i.read) ? i.read.map(function (x) { return '\n· ' + (x && x.file || '') + ' — ' + (x && x.summary || ''); }).join('') : '');
    else if (texts.length) t = '(끝맺음 없이 글만) ' + texts[texts.length - 1];
  } else if (kind === 'night') {
    us.forEach(function (u) {
      if (u.name === 'review_edit' && /"ok":\s*true/.test(u.r)) t += '고침: ' + (u.input.summary || '') + (u.input.edits || []).map(function (e) { return '\n  지금 글: ' + (e.find || '') + '\n  바꿀 글: ' + (e.replace || ''); }).join('') + '\n';
      if (u.name === 'review_edit' && /저장본에 없는 세액/.test(u.r)) bad++;
      if (u.name === 'review_keep') t += '그대로 둠: ' + (u.input.reason || '') + '\n';
      if (u.name === 'case_ledger' && u.input.do === 'ask') t += '여쭐 것: ' + String(u.input.q || u.input.text || u.input.question || JSON.stringify(u.input)) + '\n';
    });
  } else if (kind === 'question') { // 물음 차례대로 — 부른 차례나 글투로 어느 쪽인지 드러나지 않게
    const m0 = ((msgs || [])[0] || {}).content, first = typeof m0 === 'string' ? m0 : (m0 || []).map(function (b) { return b.text || ''; }).join('\n'), qs = [], rest = [];
    first.split('\n').forEach(function (l) { const x = /^\d+\. \[[^\]]*\] (.+?) \| 칸 (.*?) \| (.*)$/.exec(l); if (x) qs.push({ id: x[1], path: x[2], q: x[3], a: [] }); });
    const put = function (f, s) { const l = qs.filter(f); l.forEach(function (x) { x.a.push(s); }); if (!l.length) rest.push(s); };
    us.forEach(function (u) {
      const i = u.input, d = String(i.do || '');
      if (u.name === 'close_question') { const ids = [].concat(i.itemIds || i.itemId || []); if (!ids.length) rest.push('닫음(어느 물음인지 없음)'); ids.forEach(function (id) { put(function (x) { return x.id === String(id); }, '닫음(' + (i.decision || '') + ') — ' + (i.note || '')); }); }
      if (u.name === 'case_ledger' && d === 'set') put(function (x) { return x.path && x.path === i.path; }, '적음 ' + (i.path || '') + ' = ' + (i.value || '') + (i.file ? ' · ' + i.file : '') + (i.quote ? ' 「' + i.quote + '」' : ''));
      if (u.name === 'case_ledger' && d === 'ask') put(function (x) { return x.path && x.path === i.path; }, '세무사님께 여쭘 — ' + (i.question || i.label || ''));
    });
    const e = last('questions_done');
    if (us.length || texts.length) t = qs.map(function (x, n) { return (n + 1) + '. ' + x.q + '\n   → ' + (x.a.join('\n   → ') || '손대지 않음'); }).join('\n') + (rest.length ? '\n그 밖에\n   → ' + rest.join('\n   → ') : '') + (e && e.input.line ? '\n드릴 말: ' + e.input.line : '');
  } else {
    const rp = last('work_order', function (u) { return u.input.do === 'report'; });
    t = rp ? (rp.input.result || '') + (rp.input.blocked ? '\n막힌 까닭: ' + rp.input.blocked : '') : String(reply || '');
    us.forEach(function (u) {
      if (kind === 'judge' && (NX_CMP_JREAD_.test(u.name) || /^(judge_slip|judge_tax_relief|calc_scenario)$/.test(u.name) || (u.name === 'case_ledger' && /^(calc|judge|check_refs|cite|facts|brief|advice_view|objects|family|holdings)$/.test(String(u.input.do || ''))))) return; // 답에는 무엇을 읽고 셈했는지를 적지 않는다(어느 쪽인지 드러난다)
      if (NX_CMP_READ_.test(u.name) || u.name === 'work_order' || u.name === 'job_lookup' || (u.name === 'case_link' && u.input.do === 'list')) return;
      const body = u.input.content || u.input.text || u.input.body || '';
      t += '\n[하려던 일] ' + nxJob_toolLabel_({ name: u.name, input: u.input }) + (body ? '\n' + String(body).slice(0, 6000) : '');
    });
  }
  if (kind === 'judge') bad = jt_loose_(t, jt_corpus_(msgs)).length; // 도구 결과에 없는 금액 — 두 답을 같은 잣대로
  return { text: t.trim().slice(0, 30000), bad: bad };
}

// ③ 도구 문 — 견주는 동안 모든 도구가 여기를 먼저 지난다. 글을 돌려주면 그것이 결과(실행 안 함), null이면 읽기 도구라 그대로 실행
function nxCmpTool_(name, input) {
  if (NX_CMP_ && NX_CMP_.j) return nxCmpJTool_(name, input || {});
  const k = name + JSON.stringify(input || {}), was = (NX_CMP_ && NX_CMP_.was) || {};
  if (was[k] != null) return was[k]; // 처음 일에서 같은 것을 불렀으면 그때 결과
  if (NX_CMP_READ_.test(name) || (name === 'case_link' && input.do === 'list')) return null;
  if (name === 'work_order' && input.do === 'report') return JSON.stringify({ ok: true, 안내: '보고를 받았다. 더 할 일이 없으면 한 줄로 끝낸다.' });
  if (name === 'file_read' || name === 'read_drive_file') return JSON.stringify({ 오류: '이 파일은 지금 열 수 없다 — 이미 본 것만으로 판단한다' });
  if (/^(list|get|search|lookup|find|read|load|browse|job_lookup|facts|people|time|law|public|case_view|case_read)/.test(name) || (name === 'screen_action' && (nexScreenSpec_(String(input.action || '')) || [])[0] === 'r')) return JSON.stringify({ 오류: '지금은 볼 수 없다 — 이미 본 것만으로 판단한다' });
  return JSON.stringify({ ok: true, 안내: '받아 두었다. 된 것으로 보고 이어서 한다.' });
}
function nxCmpJTool_(name, input) { // 판단팀 시험의 도구 문
  const X = NX_CMP_, d = String(input.do || ''), k = name + JSON.stringify(input), no = function (s) { return JSON.stringify({ 오류: s }); };
  if (name === 'judge_slip') return jt_ask_(input, X.w.job.messages, X.j, { kind: '모델 견주기', caseId: X.cid, caseName: X.cname, q: '판단팀 — ' + String(input.question || '').slice(0, 60) });
  if (name === 'work_order' && d === 'report') return jt_report_(input, X.w.job.messages, X.j) || JSON.stringify({ ok: true, 안내: '보고를 받았다. 더 할 일이 없으면 한 줄로 끝낸다.' });
  if (input.caseId && String(input.caseId) !== X.cid) return no('이 사건만 본다');
  if (name === 'judge_tax_relief') { const c = job_findCase_(X.cid); return cxMask_(JSON.stringify(c ? ledgerJudgeRun_(c, Object.assign({}, input, { caseId: X.cid, write: false }), '넥스') : { 오류: '사건을 찾지 못함' })).slice(0, 20000); }
  if (name === 'case_ledger') return NX_CMP_JLEDGER_.test(d) ? cxMask_(JSON.stringify(ledgerToolRun_(Object.assign({}, input, { caseId: X.cid }), '넥스'))).slice(0, 20000) : /^(calc|cite)$/.test(d) ? no('여기서는 calculate_ 도구로 셈한다') : d === 'judge' ? no('judge_tax_relief로 본다') : JSON.stringify({ ok: true, 안내: '받아 두었다. 된 것으로 보고 이어서 한다.' });
  if (name === 'calc_scenario') return no('여기서는 calculate_ 도구로 셈한다');
  if (/^(law_|search_tax|get_tax|lookup_)/.test(name) && X.was[k] != null) return X.was[k]; // 조문·공시가격은 먼저 찾은 것을 그대로(사건과 관계없는 조회만)
  if (name === 'file_read' && X.made.some(function (n) { return n && String(input.file || '').indexOf(n) !== -1; })) return no('그 파일은 없다'); // 먼저 한 쪽이 만든 글
  if (NX_CMP_JREAD_.test(name)) return null;
  if (/^(list|get|search|lookup|find|read|load|browse|job_lookup|case_status|case_read|web)/.test(name) || (name === 'case_link' && d === 'list')) return no('지금은 볼 수 없다 — 이미 본 것만으로 한다');
  return JSON.stringify({ ok: true, 안내: '받아 두었다. 된 것으로 보고 이어서 한다.' });
}
function nxCmpWas_(msgs) { const w = {}; nxCmpUses_(msgs).forEach(function (u) { if (u.r && !/^review_/.test(u.name)) w[u.name + JSON.stringify(u.input)] = u.r; }); return w; }
function nxCmpPrint_(cid) { // 사건 파일·장부·사건 줄이 그대로인지
  if (!cid) return '';
  const at = function (f) { return f ? f.getId() + '@' + f.getLastUpdated().getTime() : '없음'; };
  return at(caseProcFile_(cid, false)) + '|' + at(ledgerFile_(cid, false)) + '|' + JSON.stringify(job_findCase_(cid) || '');
}

// ④ 한 번에 묻는 일(미리 읽기·중요한 순간) — 처음 일에서 읽은 글을 한 글로 모아 묶음으로 보낸다(반값)
function nxCmpOne_(rec) {
  const K = NX_CMP_KIND_[rec.kind], m0 = rec.msgs[0].content, first = typeof m0 === 'string' ? m0 : m0.map(function (b) { return b.text || ''; }).join('\n');
  const got = nxCmpUses_(rec.msgs).filter(function (u) { return u.name !== K.done; }).map(function (u) { return '■ ' + u.name + ' ' + JSON.stringify(u.input) + '\n' + u.r; }).join('\n\n');
  const p = { model: nxCmpModel_(rec.kind), max_tokens: K.max, system: [{ type: 'text', text: rec.system }], tools: rec.tools.filter(function (t) { return t.name === K.done; }),
    messages: caseProcAiMaskMsgs_([{ role: 'user', content: first + '\n\n[찾아 읽은 자료 — GAS가 미리 모아 둠]\n' + (got || '(없음)') + '\n\n자료는 위가 전부다. 더 찾지 말고 ' + K.done + '을 한 번 불러 끝낸다.' }]) };
  if (MODEL_CONFIG[p.model].thinkingMode === 'adaptive') { p.thinking = { type: 'adaptive' }; p.output_config = { effort: 'low' }; }
  return p;
}
function nxCmpHttp_(url, method, body) {
  if (!/^https:\/\/api\.anthropic\.com\//.test(url)) throw new Error('모르는 주소');
  const o = { method: method, muteHttpExceptions: true, headers: { 'x-api-key': PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' } };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  const r = UrlFetchApp.fetch(url, o);
  return { code: r.getResponseCode(), text: r.getContentText() };
}
var NX_CMP_BATCH_ = 'https://api.anthropic.com/v1/messages/batches';
function nxCmpSend_() {
  const ids = nxCmpLoad_().items.filter(function (x) { return x.st === 'kept' && !NX_CMP_KIND_[x.kind].step; }).map(function (x) { return x.id; });
  if (!ids.length) return;
  const reqs = ids.map(function (id) { return { custom_id: id, params: nxCmpOne_(nxCmpRead_(id + '.json')) }; });
  const go = nxCmpState_(function (st) { // 보내기 전에 돈부터 잡는다
    const ok = reqs.filter(function (q) { const it = nxCmpItem_(st, q.custom_id); if (st.batch || it.st !== 'kept' || !nxCmpTake_(st, it, nxCmpMax_(JSON.stringify(q.params).length, q.params.max_tokens, q.params.model, true))) return false; it.st = 'sent'; return true; });
    if (ok.length) st.batch = { id: '', at: Date.now(), ids: ok.map(function (q) { return q.custom_id; }) };
    return ok;
  });
  if (!go.length) return;
  let r = null, j = null; try { r = nxCmpHttp_(NX_CMP_BATCH_, 'post', { requests: go }); j = JSON.parse(r.text); } catch (e) { j = null; }
  nxCmpState_(function (st) {
    if (j && j.id) { st.batch.id = j.id; return; }
    const refused = !!(r && r.code >= 400); // 분명히 거절된 것만 돈을 돌려놓는다. 답을 못 받았으면 쓴 것으로 센다
    st.batch.ids.forEach(function (id) { const it = nxCmpItem_(st, id); if (!refused) st.spent += it.hold; it.hold = 0; it.tries = (it.tries || 0) + 1; it.st = refused && it.tries < 3 ? 'kept' : 'fail'; });
    st.batch = null; st.err = '묶음 보내기 실패: ' + String((j && j.error && j.error.message) || '답을 받지 못함').slice(0, 200);
  });
}
function nxCmpFetch_(st0) {
  const b = st0.batch; let info = null;
  if (b.id) { const r = nxCmpHttp_(NX_CMP_BATCH_ + '/' + b.id, 'get'); try { info = JSON.parse(r.text); } catch (e) {} }
  if (!info || info.processing_status !== 'ended') {
    if (Date.now() - b.at > (b.id ? 30 * 3600000 : 900000)) nxCmpState_(function (st) { st.batch.ids.forEach(function (id) { const it = nxCmpItem_(st, id); st.spent += it.hold; it.hold = 0; it.st = 'fail'; }); st.batch = null; });
    return;
  }
  const rr = nxCmpHttp_(info.results_url, 'get'); if (rr.code !== 200) return;
  const by = {}; rr.text.split('\n').forEach(function (l) { if (l.trim()) { const o = JSON.parse(l); by[o.custom_id] = o.result; } });
  const got = {};
  b.ids.forEach(function (id) {
    const x = by[id], it = nxCmpItem_(st0, id);
    if (!x || x.type !== 'succeeded') { got[id] = { won: x ? 0 : it.hold, fail: true }; return; } // 실패·만료는 값이 없다
    const model = nxCmpModel_(it.kind), won = nxCmpPay_(x.message, model, it, true), rec = nxCmpRead_(id + '.json'), a = nxCmpAns_(it.kind, [{ role: 'assistant', content: x.message.content || [] }]);
    rec.b = { text: a.text, bad: a.bad, won: won == null ? it.hold : won, ms: 0 }; nxCmpWrite_(id + '.json', rec);
    got[id] = { won: rec.b.won };
  });
  nxCmpState_(function (st) { b.ids.forEach(function (id) { const it = nxCmpItem_(st, id); st.spent += got[id].won; it.hold = 0; if (got[id].fail) it.st = 'fail'; else nxCmpReady_(it); }); st.batch = null; });
  try { nxCmpHttp_(NX_CMP_BATCH_ + '/' + b.id, 'delete'); } catch (e) {} // 받은 뒤 AI 회사 쪽 사본을 지운다
}
function nxCmpPay_(json, model, it, half) { // 쓴 값(원) — 비용 기록에도 「모델 견주기」로 남는다
  try {
    const m = MODEL_CONFIG[model], cfg = half ? Object.assign({}, m, { input: m.input / 2, output: m.output / 2, cacheRead: m.cacheRead / 2 }) : m;
    return buildClaudeUsageInfo_(json, cfg, model, null, { kind: '모델 견주기', caseId: it.cid, caseName: it.cname, q: NX_CMP_KIND_[it.kind].n }).costUsd * CASEPROC_AI_KRW_;
  } catch (e) { return null; }
}
function nxCmpReady_(it) { it.st = 'ready'; it.flip = Math.random() < 0.5; }

// ⑤ 여러 단계로 하는 일(밤 검토서·팀 업무지시) — 한 번에 한 건씩, 시간이 모자라면 다음 번에 이어서
function nxCmpStep_(budgetMs) {
  const t0 = Date.now();
  const it = nxCmpState_(function (st) {
    const x = st.items.filter(function (y) { return NX_CMP_KIND_[y.kind].step && (y.st === 'kept' || (y.st === 'run' && !(y.until > Date.now()))); })[0];
    if (!x || st.full) return null;
    if (x.hold) { st.spent += x.hold; x.hold = 0; } // 앞서 답을 못 받고 끊긴 몫은 쓴 것으로
    x.st = 'run'; x.until = Date.now() + 420000;
    return JSON.parse(JSON.stringify(x));
  });
  if (!it) return;
  const rec = nxCmpRead_(it.id + '.json'), model = nxCmpModel_(it.kind), before = nxCmpPrint_(it.cid);
  const w = rec.w || (rec.w = { won: 0, ms: 0, n: 0, msgs: [rec.msgs[0]], files: rec.files, end: {} });
  if (rec.job && !w.job) { w.job = JSON.parse(JSON.stringify(rec.job)); w.job.base.model = model; w.job.messages = w.msgs; w.job.round = 0; w.job.status = 'run';
    if (rec.snap) { // 판단팀 시험 — 준비하는 법과 쪽지 도구를 더한다
      w.j = { n: 0, won: 0 }; w.job.base.order.judge = 1; w.job.toolPick = {};
      const m0 = w.msgs[0].content; w.job.messages = w.msgs = [{ role: 'user', content: typeof m0 === 'string' ? m0 + JT_PREP_ : m0.concat([{ type: 'text', text: JT_PREP_ }]) }];
    } }
  let done = false, err = '', stop = '';
  nxCmpSet_({ id: it.id, was: nxCmpWas_(rec.msgs) });
  if (rec.snap) Object.assign(NX_CMP_, { j: w.j, w: w, cid: it.cid, cname: it.cname, snap: 1, made: nxCmpUses_(rec.msgs).filter(function (u) { return /^(save_file_to_folder|export_to_google_doc)$/.test(u.name); }).map(function (u) { return String(u.input.fileName || u.input.title || '').replace(/\.[a-z]+$/i, ''); }) });
  try {
    if (rec.snap) nxCmpMemo_(it.cid, rec.snap);
    while (!done && !err && Date.now() - t0 < budgetMs) {
      const chars = JSON.stringify(w.job ? w.job.messages : w.msgs).length + (w.job ? 150000 : JSON.stringify(rec.tools).length + rec.system.length); // 팀 일의 도구 설명·지시문은 넉넉히 15만 자로
      const out = w.job ? EFFORT_MAP[EFFORT_MAP[w.job.base.effort] ? w.job.base.effort : DEFAULT_EFFORT].maxTokens : NX_CMP_KIND_[it.kind].max || 6000, max = nxCmpMax_(chars, out, model, false) + (w.j ? Math.max(0, JT_MAX_ - w.j.n) * nxCmpMax_(JT_CHARS_ + JT_SYS_.length, JT_OUT_, HIGH_MODEL, false) : 0), j0 = w.j ? w.j.won : 0;
      if (!nxCmpState_(function (st) { return nxCmpTake_(st, nxCmpItem_(st, it.id), max); })) { stop = 'full'; break; }
      const t1 = Date.now(), r = w.job ? nxCmpTeamRound_(w) : nxCmpNightRound_(rec, w, it, model);
      const won = (r.won == null ? (r.error ? 0 : max) : r.won) + (w.j ? w.j.won - j0 : 0);
      w.won += won; w.ms += Date.now() - t1; w.n++; done = !!r.done; err = r.error || '';
      nxCmpWrite_(it.id + '.json', rec);
      nxCmpState_(function (st) { st.spent += won; nxCmpItem_(st, it.id).hold = 0; });
    }
  } catch (e) { err = String(e && e.message || e); } finally { nxCmpSet_(null); if (rec.snap) nxCmpMemo_(it.cid, null); }
  const changed = nxCmpPrint_(it.cid) !== before;
  if (done) { const a = nxCmpAns_(it.kind, w.job ? w.job.messages : w.msgs, w.job && w.job.reply); rec.b = { text: a.text, bad: a.bad, won: w.won, ms: w.ms }; if (rec.snap) { rec.snap = null; nxCmpWrite_('snap.json', {}); } nxCmpWrite_(it.id + '.json', rec); } // 다 쓴 사본은 비운다
  nxCmpState_(function (st) {
    const x = nxCmpItem_(st, it.id); x.until = 0;
    if (x.hold) { st.spent += x.hold; x.hold = 0; }
    if (done) nxCmpReady_(x); else if (stop) x.st = 'fail'; else if (err) { x.tries = (x.tries || 0) + 1; if (x.tries >= 3) x.st = 'fail'; st.err = err.slice(0, 200); }
    if (changed) st.stop = '견주는 사이 「' + (it.cname || '사건') + '」 사건이 바뀌었습니다. 그때 직접 고치신 것이면 다시 시작하셔도 됩니다.';
  });
}
function nxCmpTeamRound_(w) {
  const job = w.job, res = nxChatRound_(nxJob_body_(job)), u = res && res.usage;
  if (!res || res.error) return { error: String((res && res.error) || '응답 없음'), won: u ? u.costUsd * CASEPROC_AI_KRW_ : null };
  return { done: nxJob_applyRes_(job, res) !== 'continue', won: u ? u.costUsd * CASEPROC_AI_KRW_ : null };
}
function nxCmpNightRound_(rec, w, it, model) {
  const K = NX_CMP_KIND_[it.kind], r = caseProcAiCall_(model, rec.system, rec.tools, caseProcAiCacheMark_(w.msgs), K.max || 6000, K.effort || 'medium', { kind: '모델 견주기', caseId: it.cid, caseName: it.cname, step: w.n + 1, q: K.n });
  if (r.error) return { error: r.error };
  const content = r.json.content || [], uses = content.filter(function (b) { return b.type === 'tool_use'; }), won = r.won > 0 ? r.won : null;
  const res = uses.map(function (u) { return { type: 'tool_result', tool_use_id: u.id, content: (it.kind === 'question' ? nxCmpQTool_(u.name, u.input || {}) : nxCmpNightTool_(w, it, u.name, u.input || {})).slice(0, 9000) }; });
  w.msgs = w.msgs.concat([{ role: 'assistant', content: content }], res.length ? [{ role: 'user', content: res }] : []);
  return { won: won, done: !uses.length || w.n + 1 >= 14 || (K.done ? uses.some(function (u) { return u.name === K.done; }) : w.files.every(function (x) { return w.end[x.id]; })) };
}
function nxCmpQTool_(name, inp) { // 물음 풀기 — 서류는 처음 일에서 읽은 것만, 적기·닫기는 받아 적기만
  if (name === 'questions_done') return '{"ok":true}';
  if (name === 'close_question' || (name === 'case_ledger' && /^(set|ask)$/.test(String(inp.do || '')))) return '{"ok":true}';
  const w = (NX_CMP_ && NX_CMP_.was) || {}, k = name + JSON.stringify(inp);
  const near = w[k] == null && name === 'file_read' && inp.file ? Object.keys(w).filter(function (x) { return x.indexOf(name + '{') === 0 && JSON.parse(x.slice(name.length)).file === inp.file; })[0] : k; // 같은 파일을 쪽만 달리 부른 것
  return near && w[near] != null ? w[near] : JSON.stringify({ 오류: '지금은 볼 수 없다 — 이미 본 것만으로 판단한다' });
}
function nxCmpNightTool_(w, it, name, inp) {
  if (name === 'review_edit' || name === 'review_keep') { // 실제 파일은 열지 않는다 — 받아 적어 둔 글의 사본에만
    const x = w.files.filter(function (y) { return y.id === String(inp.fileId || ''); })[0];
    if (!x) return JSON.stringify({ 오류: '그 fileId의 검토서가 이번 목록에 없음' });
    if (name === 'review_keep') { w.end[x.id] = 1; return '{"ok":true}'; }
    const ap = nrApplyEdits_(x.text, inp.edits || [], x.prot), bad = ap.error ? [] : nrNewTaxNums_({ id: it.cid, 사건명: it.cname }, x.text, ap.text);
    if (ap.error) return JSON.stringify({ 저장안함: ap.error });
    if (bad.length) return JSON.stringify({ 저장안함: '계산 저장본에 없는 세액 숫자를 새로 넣었다: ' + bad.slice(0, 5).join(', ') + ' — 숫자를 빼고 「확인 필요 — 세액 다시 계산」으로' });
    x.text = ap.text; w.end[x.id] = 1; return JSON.stringify({ ok: true, 저장: x.name });
  }
  if (name === 'case_ledger' && String(inp.do || '') !== 'ask') return JSON.stringify({ 오류: '밤 갱신에서는 장부에 적지 않는다 — 세무사님께 넘길 것만 do=ask로' });
  const g = nxCmpTool_(name, inp); if (g != null) return g;
  try { return String((caseProcAiLiveExec_(it.cid, name, inp, { lastItems: null, lookups: [], decisions: [], asks: [], opinions: [], gaps: [], attaches: [], subWon: 0 }) || {}).text || ''); } catch (e) { return JSON.stringify({ 오류: String(e && e.message || e) }); }
}

// ⑥ 뒷일 일꾼이 부른다(10분에 한 번, 할 일이 있을 때만). 밖으로 예외를 내지 않는다 — 내면 뒷일이 되풀이된다
function nxCmpRun_() {
  try {
    if (!nxCmpOn_()) return;
    let st = nxCmpLoad_();
    if (st.batch) nxCmpFetch_(st);
    st = nxCmpLoad_();
    if (!st.stop && !st.full) { if (!st.batch) nxCmpSend_(); nxCmpStep_(100000); st = nxCmpLoad_(); }
    if (!st.batch && (st.stop || st.full || !st.items.some(function (x) { return x.st === 'kept' || x.st === 'run'; }))) PropertiesService.getScriptProperties().deleteProperty('NX_CMP_DUE');
  } catch (e) { nxCmpSet_(null); console.error('두 답 견주기 실패: ' + (e && e.message || e)); }
}

// ⑦ 화면(설정 › 조직·지침 「두 답 견주기」) — 고르시기 전에는 모델·값·시간·어느 쪽인지를 보내지 않는다
function nxCmpAct_(body) {
  try {
    const d = String(body.do || 'status'), P = PropertiesService.getScriptProperties();
    if (d === 'start') { P.setProperty('NX_COMPARE', '켬'); nxCmpState_(function (st) { st.stop = ''; st.err = ''; }); P.setProperty('NX_CMP_DUE', '1'); }
    if (d === 'stop') P.setProperty('NX_COMPARE', '끔');
    if (d === 'pick') {
      if (['a', 'b', 'same', 'bad'].indexOf(body.v) < 0) return { ok: false, error: '고르신 것을 알 수 없습니다' };
      const e = nxCmpState_(function (st) { const x = nxCmpItem_(st, String(body.id || '')); if (!x || x.st !== 'ready') return '이미 고르셨거나 없는 건입니다'; x.st = 'judged'; x.v = body.v; x.why = String(body.why || '').slice(0, 300); return ''; });
      if (e) return { ok: false, error: e };
    }
    const st = nxCmpLoad_(), wait = st.items.filter(function (x) { return x.st === 'ready'; }), out = { ok: true, on: nxCmpOn_(), stop: st.stop || '', full: !!st.full, err: st.err || '', won: Math.round(nxCmpUsed_(st)), max: NX_CMP_WON_, wait: wait.length };
    out.kinds = Object.keys(NX_CMP_KIND_).filter(function (k) { return NX_CMP_KIND_[k].want; }).map(function (k) {
      const over = st.full || !out.on, l = st.items.filter(function (x) { return x.kind === k && x.st !== 'fail' && (!over || x.v || x.st === 'ready'); }), n = function (s) { return l.filter(function (x) { return x.st === s; }).length; };
      const o = { n: NX_CMP_KIND_[k].n, want: NX_CMP_KIND_[k].want, got: l.length, ready: n('ready'), judged: n('judged'), seen: (st.seen || {})[k] || null };
      if (o.judged && o.judged === l.length && (over || o.judged >= o.want)) o.res = nxCmpSum_(k, l); // 그 종류를 다 고르신 뒤에만 — 먼저 보이면 남은 건에서 글투로 알아보신다
      return o;
    });
    if (d === 'next' || d === 'pick') {
      const x = wait[0]; if (!x) return out;
      const r = nxCmpRead_(x.id + '.json'), s = [r.a.text, r.b.text || '(답을 내지 못했습니다)']; if (x.flip) s.reverse();
      out.item = { id: x.id, kind: NX_CMP_KIND_[x.kind].n, who: [x.team, x.cname].filter(Boolean).join(' · '), ask: r.ask, a: s[0], b: s[1] };
    }
    return out;
  } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; }
}
function nxCmpSum_(kind, l) {
  const o = { n: l.length, now: 0, cheap: 0, same: 0, bad: 0, wonA: 0, wonB: 0, msA: 0, msB: 0, numA: 0, numB: 0, why: [], mA: nxCmpName_(kind === 'night' ? HIGH_MODEL : DEFAULT_MODEL), mB: nxCmpName_(nxCmpModel_(kind)) + (kind === 'judge' ? ' + 판단팀' : '') };
  l.forEach(function (x) {
    const r = nxCmpRead_(x.id + '.json'), w = x.v === 'same' || x.v === 'bad' ? x.v : ((x.v === 'a') !== !!x.flip ? 'now' : 'cheap');
    o[w]++; o.wonA += r.a.won; o.wonB += r.b.won; o.msA += r.a.ms; o.msB += r.b.ms; o.numA += r.a.bad || 0; o.numB += r.b.bad || 0;
    if (x.why) o.why.push(({ now: '지금 AI가 나음', cheap: '값싼 AI가 나음', same: '비슷', bad: '둘 다 못 씀' })[w] + ' — ' + x.why);
  });
  ['wonA', 'wonB', 'msA', 'msB'].forEach(function (k) { o[k] = Math.round(o[k] / l.length * 10) / 10; });
  if (kind === 'judge') { // 판단팀에 무엇을 몇 번 맡겼나
    const j = ((nxCmpRead_(l[0].id + '.json') || {}).w || {}).j || {};
    o.why.unshift('판단팀에 맡긴 것 ' + (j.list || []).length + '건' + (j.list || []).map(function (x) { return ' · ' + JT_KIND_[x.kind].n + '(' + nxCmpName_(x.model) + ', ' + Math.round(x.won) + '원)'; }).join('') + (j.no ? ' · 원문과 달라 돌려보낸 쪽지 ' + j.no + '번' : ''));
  }
  if (kind !== 'night') { o.msA = 0; o.msB = 0; } // 시간은 같은 방법으로 돌린 밤 검토서만 잰다
  return o;
}
function nxCmpName_(m) { return ({ opus: '오퍼스', sonnet: '소네트', haiku: '하이쿠' })[(/opus|sonnet|haiku/.exec(m) || [''])[0]] || m; }
