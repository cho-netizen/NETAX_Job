// ============================================================
// [2026-12-03 셀프혁신] 세무사님 「스스로 성장하는 셀프혁신기능을 구현하고 싶다 … 즉시 또는 야간작업으로 … 하루단위로 대응」
//  → 검토서(총괄관리자/_기록/셀프혁신_검토서_20261203.html 일곱째 판) → 「권장대로 만들고 커푸배 하라」
//  → 「내가 더이상 시스템 업그레이드에 신경쓰지 않을 수준으로 구현하라」.
// 이 파일(서버, AI 비용 0): 셀프혁신 고리의 「재기·모으기」와 「세무사님 단추」를 맡는다. 고치는 손은 이 PC의 밤 작업(Claude 예약 작업).
//  ① 심장박동 — 밤 일(2·3·4·5시·1분 틱·아침 브리핑)과 PC 밤 작업이 제때 돌았나. 빠지면 셀프개선 장부에 급함 1 줄(si_cands_ 끝에서 sv_cands_).
//  ② 말씀 대장 — PC가 대화 기록에서 센 세무사님 방향 말씀 18 갈래(_말씀대장.json). 최근 7일 같은 갈래가 3번 넘게 다시 나오면 장부 줄
//     (세무사님이 같은 말씀을 또 하시기 전에 시스템이 알아채기 — 검토서 3-1·5-3).
//  ③ 고칠 준비 → 텔레그램 [반영]/[보류] — PC 밤 작업이 고친 판을 시험까지 마쳐 _셀프혁신_준비.json에 적으면, 1분 틱(10분마다)이 한 건씩 단추로 보낸다.
//     누르신 답은 _셀프혁신_반영.json에 적고, 다음 PC 밤 작업이 [반영]만 정해진 배포 차례대로 올린다(㉤). 올린 결과도 한 번 알린다.
//  ④ 성적표 한 줄 — 위 셋과 장부를 모아 _셀프혁신_성적표.json(30일)·아침 브리핑 한 줄·속성 SV_CARD.
// 세법 문장·세액 값·고객 자료는 이 고리가 고치지 않는다(PC 밤 작업 지시문에 ✕로 박음 — 검토서 9절 처방 네 단계).
// ============================================================
var SV_DIR_FILES_ = { words: '_말씀대장.json', ready: '_셀프혁신_준비.json', decide: '_셀프혁신_반영.json', card: '_셀프혁신_성적표.json', perf: '_성능찾기.json' };
// 밤에 꼭 돌아야 하는 일 — 이름표는 UsageWatch.js uwAddRun_ 이름 그대로. today = 5시 맞추기 때 이미 돈 것, yday = 어제 돈 것
// [2026-12-22 고리 고침] due = 그 일이 오늘 끝났어야 하는 시각 — 아침 6시 브리핑 전에 셈하면(2시 밤 점검·4시 밤 감시 안·5시대 성적표) 어제 기록을 본다.
//  원인: 개선 후보 보고서(이 셈이 함께 돎)는 새벽 2시 밤 점검·4시 밤 감시 「안에서」, 그 일이 끝났다고 적기 전에 다시 만들어진다 →
//  오늘 2·3·4시 일이 「안 돎」으로 세어져 S-0101~0103이 날마다 급함 1로 다시 보였다(헛경보 — 같은 날 5시 성적표는 빠진 일 0).
var SV_BEATS_ = [
  { label: '밤 점검(2시)', when: 'today', due: '06:00' }, { label: '규칙·AI 점검', when: 'today', due: '06:00' }, { label: '밤 감시(4시)', when: 'today', due: '06:00' },
  { label: '1분 틱', when: 'today', due: '00:30' }, { label: '아침 브리핑', when: 'yday' }, { label: 'AI 명단 점검', when: 'yday' }
];
var SV_PC_LATE_H_ = 30;      // PC 밤 작업 준비 파일이 이만큼 안 바뀌면 「안 돎」
// [2026-12-22 고리 고침] 고리 한 바퀴 점검 기준 — 세무사님 12-22 「도대체 이렇게 개판이 된 것 원인이 뭔가」 → 「원인이 맞다」 → 「권커푸배」
//  (총괄관리자/_기록/유지보수_성능개선_고리_고칠계획서_20261222.html 다·나 — ㉢ 멈출 때만 하루 한 통 · ㉣ 3일 뒤 다시 · 7일이면 「답하실 것」)
var SV_LOOP_PC_H_ = 48;      // 고칠 준비(PC 밤 작업) 2일 넘게 안 돎
var SV_LOOP_WAIT_D_ = 7;     // 승인 — [반영]/[보류] 답이 7일 넘게 없음 → 「답하실 것」
var SV_RENOTIFY_D_ = 3;      // 승인 — 3일 답이 없으면 카드 한 번 다시
var SV_LOOP_APPLY_D_ = 2;    // 반영 — [반영] 하신 뒤 2일 넘게 운영에 안 올라감
var SV_LOOP_EFFECT_D_ = 21;  // 효과 확인 — 반영 뒤 21일 넘게 「반영됨」에 머문 줄(7일이면 효과 확인·다시 생김으로 갈려야 함)
var SV_WORD_HOT_ = 8, SV_WORD_RISE_ = 1.5; // 최근 7일 같은 갈래 방향 말씀이 8번 넘고, 그 주 말씀 가운데 그 갈래 몫이 앞 기간 몫의 1.5배를 넘으면 장부 줄(말씀 많은 주에 모든 갈래가 함께 걸리지 않게)

function sv_now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function sv_ymd_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function sv_file_(name) { var it = ai_convFolder_().getFilesByName(name); return it.hasNext() ? it.next() : null; }
// [2027-01-02] 준비 파일은 낮에 「NX 클로드 손」도 한 줄 더한다(now) — 그때는 파일 바뀐 때가 아니라 밤 작업이 적은 때(at)를 본다(밤 작업이 멈춘 것을 가리지 않게)
function sv_ranAt_(name, j, f) { var t = name === SV_DIR_FILES_.ready && j && (j.items || []).some(function (x) { return x && x.now; }) ? Date.parse(String(j.at || '').replace(' ', 'T') + ':00+09:00') : NaN; return isNaN(t) ? f.getLastUpdated() : new Date(t); }
function sv_readJson_(name) { var f = sv_file_(name); if (!f) return null; try { var j = JSON.parse(f.getBlob().getDataAsString('UTF-8') || 'null'); return { j: j, at: sv_ranAt_(name, j, f) }; } catch (e) { return { j: null, at: f.getLastUpdated(), bad: true }; } }
function sv_writeJson_(name, obj) { var f = sv_file_(name), t = JSON.stringify(obj); if (f) f.setContent(t); else ai_convFolder_().createFile(name, t, 'application/json'); }

// ---- ① 심장박동 ----
function sv_beats_(now) {
  now = now || new Date();
  var props = PropertiesService.getScriptProperties().getProperties(), today = sv_ymd_(now), yday = sv_ymd_(new Date(now.getTime() - 86400000));
  var miss = [], ok = [], cut = [], hm = Utilities.formatDate(now, 'Asia/Seoul', 'HH:mm');
  SV_BEATS_.forEach(function (b) {
    var useToday = b.when === 'today' && !(b.due && hm < b.due); // 아직 끝날 시각 전이면 어제 것을 본다
    var k = (typeof UW_RT_PREFIX_ !== 'undefined' ? UW_RT_PREFIX_ : 'UW_RT_') + (useToday ? today : yday) + '_' + b.label;
    var a = null; try { a = JSON.parse(props[k] || 'null'); } catch (e) { a = null; }
    if (a && a[0] > 0) ok.push(b.label); else { miss.push(b.label); if (props['SV_START_' + b.label] === (useToday ? today : yday)) cut.push(b.label); } // 시작 표시만 있고 끝 기록이 없음 = 도중에 끊김(구글 실행 한도 6분)
  });
  var pc = null, rd = null;
  try { rd = sv_readJson_(SV_DIR_FILES_.ready); } catch (e) { rd = null; }
  if (rd && rd.at) { var h = Math.round((now.getTime() - rd.at.getTime()) / 3600000); pc = { hours: h, late: h > SV_PC_LATE_H_, at: Utilities.formatDate(rd.at, 'Asia/Seoul', 'MM-dd HH:mm') }; }
  else pc = { hours: null, late: true, at: '' };
  return { ok: ok, miss: miss, cut: cut, pc: pc };
}

// [2027-01-02] 성능 찾기(성능개발팀, tools/perf-scout.js) — 주마다 끝까지 돌았나. 전에는 밤 작업이 「이번 주 찾지 않음」으로 넘겨도 아무도 몰랐다
var SV_PERF_LATE_D_ = 8;
function sv_perf_(now) {
  try { if (si_cycle_().mode === 'off') return { late: false, off: true }; } catch (e) {} // 밤 작업을 쉬게 하신 동안
  var r = null; try { r = sv_readJson_(SV_DIR_FILES_.perf); } catch (e) { return { late: true, note: '결과 파일을 못 읽음' }; }
  var j = r && r.j, d = j && j.at ? sv_days_(j.at, now) : null;
  return { late: d == null || d > SV_PERF_LATE_D_, note: (d == null ? '끝까지 돈 적 없음' : d + '일째 결과 없음') + (j && j.problem ? ' — ' + String(j.problem).slice(0, 80) : ''), broken: (j && j.broken) || [] };
}

// ---- ② 말씀 대장 ----
function sv_words_() {
  var r = null; try { r = sv_readJson_(SV_DIR_FILES_.words); } catch (e) { r = null; }
  if (!r || !r.j || !r.j.themes) return null;
  var hot = (r.j.themes || []).filter(function (t) { var n = +t.recent7 || 0; return n >= SV_WORD_HOT_ && (+t.shareRise || 0) >= SV_WORD_RISE_; })
    .sort(function (a, b) { return (b.shareRise || 0) - (a.shareRise || 0); });
  return { at: r.j.at || '', total: r.j.total || 0, hot: hot, themes: r.j.themes };
}

// ---- 셀프개선 장부 후보(si_cands_ 끝에서 부름) ----
function sv_cands_() {
  var out = [], b = sv_beats_(), w = null;
  b.miss.forEach(function (l) {
    out.push({ src: '셀프혁신 심장박동', fp: 'sv:hb:' + l, text: '밤 일 「' + l + (b.cut.indexOf(l) !== -1 ? '」이 시작은 했으나 끝까지 못 감(실행 한도 6분에 끊긴 것으로 보임)' : '」이 제때 돌지 않음(예약 실행 기록 없음)'), who: 'Claude', pri: 1, effect: '그 일 7일 동안 날마다 돎' });
  });
  if (b.pc && b.pc.late) out.push({ src: '셀프혁신 심장박동', fp: 'sv:hb:pc', text: 'PC 밤 셀프혁신 작업이 ' + (b.pc.hours == null ? '한 번도' : b.pc.hours + '시간째') + ' 안 돎 — 까닭: 노트북·Claude 앱이 밤에 꺼져 있음 또는 Claude 사용 한도(주간 한도)', who: '세무사님', pri: (b.pc.hours == null || b.pc.hours > SV_LOOP_PC_H_) ? 1 : 2, effect: 'PC 밤 작업 날마다 돎' });
  var pf = sv_perf_(); if (pf.late) out.push({ src: '셀프혁신 심장박동', fp: 'sv:hb:perf', text: '성능 찾기 멈춤 — ' + pf.note, who: 'Claude', pri: 2, effect: '주마다 결과가 남음' });
  // [2026-12-22 고리 고침] 고리 단계가 멈추면 장부 급함 1(재기·고칠 준비는 위 줄이 맡음)
  try {
    (sv_loop_().stalled || []).forEach(function (s) {
      if (s.k === 'beat' || (s.k === 'prep' && !s.dry)) return; // PC가 안 돈 것은 위 줄이 맡고, 돌았는데 준비가 0건인 것은 여기서
      out.push({ src: '셀프혁신 고리', fp: 'sv:loop:' + s.k, text: '셀프혁신 고리 멈춤 — ' + s.label + ': ' + s.note, who: s.k === 'approve' ? '세무사님' : 'Claude', pri: 1, effect: '그 단계가 다시 돎(멈춤 0)' });
    });
  } catch (e) {}
  try { w = sv_words_(); } catch (e) { w = null; }
  ((w && w.hot) || []).forEach(function (t) {
    out.push({ src: '말씀 대장', fp: 'sv:word:' + t.name, text: '세무사님 「' + t.name + '」 말씀이 최근 7일 ' + t.recent7 + '번 — 말씀 가운데 몫이 앞 기간의 ' + t.shareRise + '배(한 주 평균 ' + (t.prevWeekly || 0) + '번, 처음 ' + (t.first || '') + ') — 이 갈래가 아직 덜 이루어짐', who: 'Claude', pri: ((+t.shareRise || 0) >= 2.5 ? 1 : 2), effect: '그 갈래 몫이 앞 기간 몫으로 돌아감' });
  });
  return out;
}

// ---- [2026-12-22 고리 고침] 고리 한 바퀴 점검 — 단계마다 마지막으로 돈 날·멈춤(계획서 다) ----
//  재기(밤 일) → 고칠 준비(PC 밤 작업) → 승인([반영]/[보류] 답) → 반영(운영에 올림) → 효과 확인(장부)
//  원인: 고리를 「만들었다」에서 멈추고 한 바퀴가 끝까지 도는지 아무도 재지 않아, 승인 0건·반영 0건이 16일 넘게 아무 알림 없이 쌓였다.
function sv_days_(fromText, now) { var t = Date.parse(String(fromText || '').replace(' ', 'T') + (String(fromText || '').length <= 10 ? 'T00:00:00+09:00' : ':00+09:00')); return isNaN(t) ? null : Math.floor(((now || new Date()).getTime() - t) / 86400000); }
function sv_sentMap_() { var s = {}; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_SENT') || '{}'); } catch (e) { s = {}; } return s; }
// [2026-12-24 RSI 고침] 단계마다 「최근 7일 지나간 수」를 센다. 할 일이 있는데 0이면 고장이고, 할 일이 없어 0이면 「지나간 것 없음」(정상이라 하지 않음).
//  원인: 아무 일도 안 하면 다섯 단계가 모두 정상으로 나왔다(12-23 성적표 — 저절로 끝난 고침 0건인데 멈춤 0).
var SV_FLOW_D_ = 7;
function sv_loop_(now) {
  now = now || new Date();
  var b = sv_beats_(now), r = null; try { r = sv_readJson_(SV_DIR_FILES_.ready); } catch (e) { r = null; }
  var j = (r && r.j) || {}, dec = sv_decisions_(), sent = sv_sentMap_(), stages = [];
  var applied = j.applied || [], items = (j.items || []).filter(function (it) { return it && it.key; });
  var lastOf = function (arr, f) { return arr.reduce(function (m, x) { var v = f(x); return v && v > m ? v : m; }, ''); };
  var recent = function (at) { var d = sv_days_(at, now); return d != null && d <= SV_FLOW_D_; };
  var sum = null; try { sum = typeof si_summary_ === 'function' ? si_summary_() : null; } catch (e) { sum = null; }
  var work = ((sum && (sum.work || sum.top)) || []).length;
  var push = function (s) { if (s.ok && !s.n && s.k !== 'beat') s.idle = true; stages.push(s); };
  // ① 재기
  push({ k: 'beat', label: '재기(밤 일)', n: b.ok.length, ok: !b.miss.length, note: b.miss.length ? '안 돎: ' + b.miss.map(function (l) { return l + (b.cut.indexOf(l) !== -1 ? '(시작했으나 끝까지 못 감)' : ''); }).join('·') : '모두 돎' });
  // ② 고칠 준비 — 세무사님이 직접 시켜 올린 것은 고리가 한 일이 아니므로 세지 않는다
  var made = {}; items.forEach(function (it) { if (it.kind !== 'idea' && recent(it.at || j.at)) made[it.key] = 1; }); applied.forEach(function (a) { if (a && a.key && !sv_byHand_(a) && recent(a.at)) made[a.key] = 1; });
  var nPrep = Object.keys(made).length, prepLate = b.pc.hours == null || b.pc.hours > SV_LOOP_PC_H_, prepDry = !prepLate && !nPrep && work > 0;
  push({ k: 'prep', label: '고칠 준비(PC 밤 작업)', n: nPrep, dry: prepDry, ok: !prepLate && !prepDry, last: b.pc.at || '', note: b.pc.hours == null ? '한 번도 안 돎' : prepDry ? SV_FLOW_D_ + '일 동안 준비한 고침 0건 — 고칠 줄 ' + work + '개가 기다림' : b.pc.hours + '시간 전' + (prepLate ? ' — 노트북 꺼짐 또는 Claude 사용 한도' : ' · ' + SV_FLOW_D_ + '일에 ' + nPrep + '건') });
  // ③ 승인
  var waiting = items.filter(function (it) { return !dec[it.key]; });
  var waitAge = waiting.reduce(function (m, it) { var d = sv_days_(sent['i:' + it.key] || it.at || j.at, now); return d != null && d > m ? d : m; }, 0);
  var lastDec = lastOf(Object.keys(dec), function (k) { return dec[k].at; }), nDec = Object.keys(dec).filter(function (k) { return recent(dec[k].at); }).length;
  push({ k: 'approve', label: '승인([반영]/[보류])', n: nDec, ok: !(waiting.length && waitAge > SV_LOOP_WAIT_D_), last: lastDec, note: waiting.length ? '답 기다림 ' + waiting.length + '건 · 가장 오래 ' + waitAge + '일' : nDec ? SV_FLOW_D_ + '일에 ' + nDec + '건' : '지나간 것 없음(기다리는 것 없음)' });
  // ④ 반영 — [반영] 하신 것과 저절로 올릴 것 모두
  var okKeys = {}; applied.forEach(function (a) { if (a && a.ok) okKeys[a.key] = 1; });
  var notUp = Object.keys(dec).filter(function (k) { return dec[k].d === '반영' && !okKeys[k] && (sv_days_(dec[k].at, now) || 0) > SV_LOOP_APPLY_D_; });
  var autoUp = items.filter(function (it) { return sv_autoOk_(it) && !okKeys[it.key] && (sv_days_(it.at || j.at, now) || 0) > SV_LOOP_APPLY_D_; });
  var mineUp = applied.filter(function (a) { return a && a.ok && !sv_byHand_(a); }), lastApply = lastOf(mineUp, function (a) { return a.at || ''; }), nUp = mineUp.filter(function (a) { return recent(a.at); }).length;
  push({ k: 'apply', label: '반영(운영에 올림)', n: nUp, ok: !notUp.length && !autoUp.length, last: lastApply, note: notUp.length || autoUp.length ? SV_LOOP_APPLY_D_ + '일 넘게 안 올라감 — ' + (notUp.length ? '[반영] 하신 것 ' + notUp.length + '건' : '') + (notUp.length && autoUp.length ? '·' : '') + (autoUp.length ? '저절로 올릴 것 ' + autoUp.length + '건' : '') : nUp ? SV_FLOW_D_ + '일에 ' + nUp + '건' : '지나간 것 없음(밀린 것 없음)' });
  // ⑤ 효과 확인 — 장부 요약(SELFIMP_SUM)에서. 다시 잰 값이 남은 것만 센다
  var stuck = (sum && sum.stuckShip) || 0, dueEf = (sum && sum.effectDue) || 0, nEf = (sum && sum.effectN) || 0;
  push({ k: 'effect', label: '효과 확인(장부)', n: nEf, ok: !stuck && !dueEf, last: (sum && sum.lastConfirm) || '', note: (stuck ? '반영된 뒤 ' + SV_LOOP_EFFECT_D_ + '일 넘게 「반영됨」에 머문 줄 ' + stuck + '개' : dueEf ? '반영된 뒤 10일 넘게 효과를 못 잰 줄 ' + dueEf + '개' : nEf ? SV_FLOW_D_ + '일에 ' + nEf + '건 잼' : '지나간 것 없음(머문 줄 없음)') + (sum && sum.reqWait ? ' · 세무사님 「잘 됨」 기다림 ' + sum.reqWait + '개' : '') });
  return { at: sv_now_(), stages: stages, stalled: stages.filter(function (s) { return !s.ok; }), waiting: waiting, waitAge: waitAge, turnsMonth: (sum && sum.loopMonth) || 0, turnsLast: (sum && sum.loopLast) || [] };
}
// [2026-12-22 고리 고침] 저절로 반영해도 되는 고침(㉡ (가)) — 밤 작업이 auto:true로 적고, 서버도 파일 갈래를 다시 본다.
//  화면 글자(manage/*.html 글만 — 밤 작업 지시서가 「글자만」 확인)·자가점검 셈(CommSeams.js·SysAudit.js)·위하고 도우미 자료(app/wehago-kb.json)·시험 파일(tools/*-check.js)
var SV_AUTO_FILES_RE_ = /^(gs-backend\/manage\/[\w.-]+\.html|app\/index\.html|gs-backend\/CommSeams\.js|gs-backend\/SysAudit\.js|app\/wehago-kb\.json|tools\/[\w.-]+-check\.js)$/;
// 화면 조립(tools/build-app.js)이 함께 만드는 파일 — 원본이 위 갈래일 때만 따라 올라간다(이것만으로는 저절로 반영 안 됨)
var SV_AUTO_MADE_RE_ = /^(app\/index\.html|app\/nex-buttons\.json|app\/lazy\/night\.[0-9a-f]+\.txt|gs-backend\/lazy-stubs\/LazyStubs\.js)$/;
function sv_autoOk_(it) { return !!(it && it.auto && it.files && it.files.length && it.files.every(function (f) { return SV_AUTO_FILES_RE_.test(String(f)) || SV_AUTO_MADE_RE_.test(String(f)); }) && it.files.some(function (f) { return SV_AUTO_FILES_RE_.test(String(f)) && !SV_AUTO_MADE_RE_.test(String(f)); })); }

// ---- ③ 고칠 준비 → 텔레그램 단추 ----
function sv_decisions_() { var r = null; try { r = sv_readJson_(SV_DIR_FILES_.decide); } catch (e) { r = null; } return (r && r.j && r.j.d) || {}; }
function sv_decide_(key, what) {
  return withLock_(10000, function () {
    var d = sv_decisions_();
    d[key] = { d: what, at: sv_now_() };
    var keys = Object.keys(d).sort(function (a, b) { return d[a].at < d[b].at ? 1 : -1; }).slice(0, 200), o = {};
    keys.forEach(function (k) { o[k] = d[k]; });
    sv_writeJson_(SV_DIR_FILES_.decide, { at: sv_now_(), d: o });
    return o[key];
  });
}
function sv_itemText_(it) {
  return '🛠 셀프혁신 — 고칠 준비 됨' + (it.sid ? ' (' + it.sid + ')' : '') + '\n' + String(it.title || '').slice(0, 200) +
    (it.why ? '\n· 까닭: ' + String(it.why).slice(0, 200) : '') + (it.what ? '\n· 고친 것: ' + String(it.what).slice(0, 300) : '') +
    (it.tests ? '\n· 시험: ' + String(it.tests).slice(0, 160) : '') + (it.risk ? '\n· 조심할 것: ' + String(it.risk).slice(0, 160) : '') +
    '';
}
// ---- 텔레그램 묶음 — 하루 한 통 ----
// [2026-12-23 넥스 봇 글 재검토] 12-22에 고칠 것마다 카드 한 장씩·다시 여쭘·고리 멈춤·반영 알림이 27분에 12통 왔다 → 「권커푸배」
//  답 기다리는 고칠 것은 한 통에 한 줄씩(무엇을 고치나 · 조심 정도 · 며칠째)과 [반영]/[보류], 자세한 글은 [자세히]를 누르실 때만. 준비 파일·장부의 원시 글은 그대로 둔다.
var SV_BUNDLE_MAX_ = 8;
function sv_care_(it) {
  if (/^(낮음|보통|높음)$/.test(String(it.care || ''))) return it.care;
  var r = String(it.risk || '');
  if (!r || /^\s*(없음|낮)/.test(r)) return '낮음';
  return /높|위험|세액|신고|고객|되돌릴 수 없/.test(r) ? '높음' : '보통';
}
function sv_bundle_(items, sent, stalled, now) {
  var stop = stalled.map(function (x) { return String(x.label) + ' ' + String(x.note).slice(0, 40); }).join(' / ').slice(0, 110);
  var shown = items.slice().sort(function (a, b) { return String(sent['i:' + a.key] || '9') < String(sent['i:' + b.key] || '9') ? -1 : 1; }).slice(0, SV_BUNDLE_MAX_);
  if (!shown.length) return { text: '⛔ 셀프혁신 고리 멈춤 — ' + stop, buttons: null, shown: [] };
  var text = '🛠 셀프혁신 — 답 기다리는 고칠 것 ' + items.length + '건' + (stop ? '(멈춘 곳: ' + stop + ')' : '') + '\n' + shown.map(function (it, i) {
    var age = sent['i:' + it.key] ? sv_days_(sent['i:' + it.key], now) || 0 : 0;
    return (i + 1) + '. ' + String(it.title || it.key).replace(/\s+/g, ' ').slice(0, 45) + ' — 조심 ' + sv_care_(it) + (age ? ' · ' + age + '일째' : '');
  }).join('\n');
  var buttons = shown.map(function (it, i) { return [{ text: (i + 1) + ' 반영', data: 'sv|ok|' + it.key }, { text: (i + 1) + ' 보류', data: 'sv|no|' + it.key }]; });
  buttons.push([{ text: '자세히', data: 'sv|dt|all' }]);
  return { text: text, buttons: buttons, shown: shown };
}
// 세무사님이 PC 대화에서 직접 시켜 올린 것 — 이미 아시므로 알리지 않는다(장부에는 적는다)
function sv_byHand_(a) { return !!a && (a.by === 'pc' || /PC 세션|손으로 반영|세무사님 (지시|커푸배)|권커푸배/.test(String(a.note || ''))); }
// 1분 틱이 부름 — 10분에 한 번만 준비 파일을 본다(0원)
function sv_tick_(force) {
  var c = CacheService.getScriptCache();
  if (!force && c.get('sv_tick')) return null;
  var hh = +Utilities.formatDate(new Date(), 'Asia/Seoul', 'H');
  if (!force && (hh < 8 || hh >= 22)) return { skip: '밤 — 아침 8시부터 보냄' }; // 밤에 휴대폰을 울리지 않게(밤 작업이 준비한 것은 아침에)
  c.put('sv_tick', '1', 600);
  var r = sv_readJson_(SV_DIR_FILES_.ready);
  if (!r || !r.j) return { skip: '준비 파일 없음' };
  // [2026-12-24 RSI 고침] 밤 작업이 장부에 돌려준 처리(누구 몫·미룸·닫음·다시 잰 효과) — 텔레그램과 상관없이 한 번만
  try {
    var pg = PropertiesService.getScriptProperties(), gk = String(r.j.at || '');
    if (r.j.ledger && r.j.ledger.length && gk && pg.getProperty('SV_LEDGER_AT') !== gk && typeof si_night_ === 'function') {
      var gr = si_night_(r.j.ledger); if (gr && gr.refused) { pg.setProperty('SV_LEDGER_AT', gk); if (gr.refused.length) console.log('셀프혁신 장부 처리 거절: ' + gr.refused.join(' / ')); }
    }
  } catch (e) { console.error('셀프혁신 장부 처리 실패: ' + (e && e.message || e)); }
  if (typeof tg_ready_ !== 'function' || !tg_ready_()) return { skip: '봇 없음' };
  var p = PropertiesService.getScriptProperties(), sent = {}; try { sent = JSON.parse(p.getProperty('SV_SENT') || '{}'); } catch (e) { sent = {}; }
  var dec = sv_decisions_(), n = 0, now = new Date();
  // 묻는 것 — 하루 한 통. 새로 준비됐거나, 물은 지 3일이 또 지났거나, 고리가 멈춘 날만(고리 멈춤은 이 묶음의 첫 줄)
  var day = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), stalled = []; try { stalled = sv_loop_(now).stalled || []; } catch (e) { stalled = []; }
  var asks = (r.j.items || []).filter(function (it) { return it && it.key && !dec[it.key] && !sv_autoOk_(it); }); // ㉡ (가) 저절로 반영하는 고침은 묻지 않음
  // [2027-01-02] 세무사님 「고치는 일도 바로 하도록 하라」 — 시키신 일을 낮에 바로 고친 것(now)은 하루 한 통을 기다리지 않고 준비되는 대로 여쭙는다
  var quick = asks.filter(function (it) { return it.now && !sent['i:' + it.key]; });
  if (quick.length) {
    var qb = sv_bundle_(quick, sent, [], now), qs = tg_send_(qb.text.replace(/^[^\n]*/, '🛠 시키신 고침이 준비됐습니다 — ' + quick.length + '건'), { topic: 'sys', buttons: qb.buttons, alert: { lines: 10, chars: 700 } });
    if (qs && qs.ok !== false) { n++; qb.shown.forEach(function (it) { sent['i:' + it.key] = sv_now_(); }); }
  }
  var due = asks.filter(function (it) { var last = sent['r:' + it.key] || sent['i:' + it.key]; return !last || (sv_days_(last, now) || 0) >= SV_RENOTIFY_D_; });
  // 같은 멈춤은 날마다 되풀이하지 않는다 — 멈춘 곳이 바뀌었거나 3일이 지났을 때만(12-24)
  var stKey = 'st:' + stalled.map(function (s) { return s.k; }).join('+'), stNew = stalled.length && (!sent[stKey] || (sv_days_(sent[stKey], now) || 0) >= SV_RENOTIFY_D_);
  if (!sent['s:' + day] && (due.length || stNew)) {
    var b = sv_bundle_(asks, sent, stalled, now), s = tg_send_(b.text, { topic: 'sys', buttons: b.buttons, alert: { lines: 10, chars: 700 } });
    if (s && s.ok !== false) {
      sent['s:' + day] = sv_now_(); n++; if (stalled.length) sent[stKey] = sv_now_();
      b.shown.forEach(function (it) { sent[(sent['i:' + it.key] ? 'r:' : 'i:') + it.key] = sv_now_(); });
    }
  }
  // 7일이면 대시보드 「답하실 것」에도 한 번
  asks.forEach(function (it) {
    var age = sent['i:' + it.key] ? sv_days_(sent['i:' + it.key], now) || 0 : 0;
    if (age < SV_LOOP_WAIT_D_ || sent['f:' + it.key] || typeof followupChange_ !== 'function') return;
    var f = followupChange_({ section: '결정할 것', text: '**셀프혁신 고침 「' + String(it.title || it.key).slice(0, 80) + '」 반영할지** — ' + age + '일째 답 없음. 텔레그램 [반영]/[보류] 단추로 답하시면 이 PC가 바로 올립니다' + (it.sid ? ' (장부 ' + it.sid + ')' : '') + '.' }, 'add');
    if (f && !f.error) sent['f:' + it.key] = sv_now_();
  });
  // 올린 것 — 새로 올라간 것을 한 통에. 세무사님이 직접 시키신 것은 빼되 장부 번호는 잇는다
  var tk = function (a) { return 'a:' + a.key + (a.hand && !a.ok ? ':x' : ''); }; // [2027-01-02] 낮에 바로 올리다 못 올린 것을 밤 작업이 올리면 그것도 알리게
  var fresh = (r.j.applied || []).filter(function (a) { return a && a.key && !sent[tk(a)]; });
  fresh.forEach(function (a) { // [2026-12-22 고리 고침] 반영된 고침의 장부 번호 → 「반영됨」(커밋 제목 [개선#S-]를 놓쳐도 장부가 안다)
    if (!a.ok) return;
    try { var it2 = (r.j.items || []).filter(function (x) { return x && x.key === a.key; })[0], sid = a.sid || (it2 && it2.sid); if (sid && typeof si_markIds_ === 'function') si_markIds_([sid], a.sha || (it2 && it2.sha) || '', !sv_byHand_(a)); } catch (e) {}
  });
  var tell = fresh.filter(function (a) { return !(a.ok && sv_byHand_(a)); }), okA = tell.filter(function (a) { return a.ok; }), badA = tell.filter(function (a) { return !a.ok; }), told = true;
  if (tell.length) {
    var ttl = function (a) { return String(a.title || a.key).replace(/\s+/g, ' ').slice(0, 45); };
    var s4 = tg_send_((okA.length ? '✅ 셀프혁신 반영 ' + okA.length + '건' + okA.map(function (a) { return '\n· ' + ttl(a) + (a.auto ? '(저절로)' : ''); }).join('') : '') + (badA.length ? (okA.length ? '\n' : '') + '⚠ 셀프혁신 반영 못 함 ' + badA.length + '건' + badA.map(function (a) { return '\n· ' + ttl(a) + (a.note ? ' — ' + String(a.note).slice(0, 60) : ''); }).join('') : ''), { topic: 'sys', silent: !badA.length, alert: { lines: 10, chars: 600 } });
    told = !!(s4 && s4.ok !== false); if (told) n++;
  }
  if (told) fresh.forEach(function (a) { sent[tk(a)] = sv_now_(); });
  // [2026-12-17 봇 글 줄이기 ⑬] 밤 작업 문제(메모리 부족·밤 작업 안 돎)는 알기만 하면 되는 것 — 봇으로 보내지 않고 아침 6시 브리핑 셀프혁신 줄에(sv_briefLine_)
  if (r.j.problem && !sent['p:' + r.j.at]) { p.setProperty('SV_PROBLEM', JSON.stringify({ at: sv_now_(), t: String(r.j.problem).slice(0, 200) })); sent['p:' + r.j.at] = sv_now_(); }
  var ks = Object.keys(sent); if (ks.length > 300) ks.sort(function (a, b) { return sent[a] < sent[b] ? -1 : 1; }).slice(0, ks.length - 300).forEach(function (k) { delete sent[k]; });
  p.setProperty('SV_SENT', JSON.stringify(sent));
  return { sent: n };
}
// 텔레그램 단추(Telegram.js tg_handleUpdate_ 'sv'가 부름)
function sv_tgButton_(parts, cq, chat) {
  var key = String(parts[2] || ''), what = parts[1] === 'ok' ? '반영' : '보류';
  if (parts[1] === 'dt') { // [자세히] — 아직 답 안 하신 것의 까닭·고친 것·시험·조심할 것
    var rj = sv_readJson_(SV_DIR_FILES_.ready), dd = sv_decisions_();
    var ls = ((rj && rj.j && rj.j.items) || []).filter(function (it) { return it && it.key && !dd[it.key] && !sv_autoOk_(it); }).slice(0, SV_BUNDLE_MAX_);
    if (!ls.length) return { ok: false, text: '답 기다리는 고칠 것이 없습니다' };
    for (var i = 0; i < ls.length; i += 4) tg_send_(ls.slice(i, i + 4).map(sv_itemText_).join('\n\n'), { topic: 'sys', silent: true });
    return { ok: true, text: '자세한 글을 보냈습니다' };
  }
  if (!/^[\w.-]{3,50}$/.test(key)) return { ok: false, text: '알 수 없는 단추' };
  var got = sv_decide_(key, what);
  // 묶음에서 그 줄에만 답을 적고 그 단추만 걷는다 — 다른 고칠 것의 단추는 남는다
  try {
    var rows = (cq.message.reply_markup && cq.message.reply_markup.inline_keyboard) || [], mineRow = null;
    var left = rows.filter(function (row) { var hit = row.some(function (x) { return String(x.callback_data || '').split('|')[2] === key; }); if (hit) mineRow = row; return !hit; });
    if (!left.some(function (row) { return row.some(function (x) { return /^sv\|(ok|no)\|/.test(String(x.callback_data || '')); }); })) left = [];
    var no = mineRow ? (/^(\d+) /.exec(String(mineRow[0].text || '')) || [])[1] : '', mark = ' → ' + what + ' (' + got.at + ')', hitLine = false;
    var txt = String(cq.message.text || '').split('\n[반영]을 누르시면')[0].split('\n').map(function (l) { if (no && l.indexOf(no + '. ') === 0) { hitLine = true; return l + mark; } return l; }).join('\n');
    if (!hitLine) txt += '\n' + mark.trim();
    tg_api_('editMessageText', { chat_id: chat, message_id: cq.message.message_id, text: tg_filter_(txt), reply_markup: { inline_keyboard: left } });
  } catch (e) {}
  return { ok: true, text: what + ' — 적었습니다' + (what === '반영' ? '. 이 PC가 켜져 있으면 바로 올리기 시작합니다(시험까지 10분 안팎). 끝나면 알려 드립니다' : '') };
}

// ---- ④ 성적표 한 줄(5시 맞추기 뒤) ----
function sv_card_(sum) {
  var b = sv_beats_(), w = null, r = null; try { w = sv_words_(); } catch (e) {}
  try { r = sv_readJson_(SV_DIR_FILES_.ready); } catch (e) {}
  var dec = sv_decisions_(), items = (r && r.j && r.j.items) || [];
  var waiting = items.filter(function (it) { return it && it.key && !dec[it.key]; }).length;
  var toApply = Object.keys(dec).filter(function (k) { return dec[k].d === '반영' && !((r && r.j && r.j.applied) || []).some(function (a) { return a.key === k; }); }).length;
  var lp = null; try { lp = sv_loop_(); } catch (e) { lp = null; }
  var card = { at: sv_now_(), beatsMiss: b.miss, pc: b.pc, open: sum ? sum.open : null, urgent: sum ? sum.urgent : null, again: sum ? sum.again : null,
    okMonth: sum ? sum.okMonth : null, wordsHot: ((w && w.hot) || []).slice(0, 3).map(function (t) { return t.name + ' ' + t.shareRise + '배'; }), waiting: waiting, toApply: toApply,
    loop: lp ? lp.stages.map(function (s) { return { k: s.k, label: s.label, ok: s.ok, idle: !!s.idle, n: s.n || 0, last: s.last || '', note: s.note }; }) : null, turnsMonth: lp ? lp.turnsMonth : 0, turnsLast: lp ? lp.turnsLast : [] };
  try { PropertiesService.getScriptProperties().setProperty('SV_CARD', JSON.stringify(card)); } catch (e) {}
  try {
    var old = sv_readJson_(SV_DIR_FILES_.card), hist = (old && old.j && old.j.days) || [];
    hist = hist.filter(function (x) { return String(x.at).slice(0, 10) !== String(card.at).slice(0, 10); }); hist.push(card);
    sv_writeJson_(SV_DIR_FILES_.card, { at: card.at, days: hist.slice(-30) });
  } catch (e) {}
  return card;
}
function sv_briefLine_() {
  var c = null; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_CARD') || 'null'); } catch (e) { c = null; }
  var bits = [], pr = null, now = new Date(), d0 = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd'), d1 = Utilities.formatDate(new Date(now.getTime() - 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  try { pr = JSON.parse(PropertiesService.getScriptProperties().getProperty('SV_PROBLEM') || 'null'); } catch (e) { pr = null; }
  if (pr && pr.t && (String(pr.at).slice(0, 10) === d0 || String(pr.at).slice(0, 10) === d1)) bits.push('밤 작업 문제 — ' + String(pr.t).slice(0, 120)); // [2026-12-17] 봇 대신 여기
  // [2026-12-22 고리 고침] 멈춘 단계가 있으면 맨 앞에(성적표가 어제 것이어도 지금 잼)
  var stop = [], lpB = null; try { lpB = sv_loop_(now); stop = lpB.stalled; } catch (e) { stop = []; }
  var turns = lpB ? '저절로 끝난 고침 이번 달 ' + lpB.turnsMonth + '건' + (lpB.turnsLast.length ? '(최근 ' + lpB.turnsLast[0] + ')' : '') : ''; // 0건이면 0건이라고 날마다
  if (stop.length) bits.unshift('⛔ 고리 멈춤 — ' + stop.map(function (s) { return s.label + ' ' + s.note; }).join(' / '));
  var pf = sv_perf_(now); if (pf.late) bits.push('성능 찾기 멈춤 — ' + pf.note); else if ((pf.broken || []).length) bits.push('성능 찾기가 못 읽은 곳 ' + pf.broken.slice(0, 3).join(', '));
  if (turns) bits.push(turns);
  if (!c || String(c.at).slice(0, 10) !== d0) return bits.length ? '· 🌱 셀프혁신: ' + bits.join(' · ') : '';
  if (c.beatsMiss && c.beatsMiss.length) bits.push('밤 일 빠짐 ' + c.beatsMiss.join('·'));
  if (c.pc && c.pc.late) bits.push('PC 밤 작업 안 돎');
  if (c.waiting) bits.push('반영 기다림 ' + c.waiting + '건(텔레그램 단추)');
  if (c.toApply) bits.push('오늘 밤 반영 ' + c.toApply + '건');
  if (c.wordsHot && c.wordsHot.length) bits.push('다시 나온 말씀 ' + c.wordsHot.join(', '));
  return bits.length ? '· 🌱 셀프혁신: ' + bits.join(' · ') : '';
}
// 넥스·화면 조회용
