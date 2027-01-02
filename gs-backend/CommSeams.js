// ============================================================
// [2026-12-17 job 서버 나누기 ③] 배포 직후 이음매 점검표(commSeamList_) — Federation.js에 있던 것을 글자 그대로 옮겨 둔 파일.
// job 서버에는 올리지 않고 쓸 때 받아와 job 서버 안에서 돈다(tools/build-lazy.js · gs-backend/Lazy.js). 새 길을 만들면 여기에 한 줄 더한다.
// ============================================================

// [2026.12.31 S-0226] 바깥 서비스 /health — 배포 직후엔 새 판이 뜨느라 429(바쁨)·503이 잠깐 온다. 1.5초씩 쉬고 두 번 더 물어, 그래도 아니면 그 답을 그대로 돌려준다(진짜 끊김은 그대로 잡힘)
function commSeamHealth_(url, opt) {
  let r = UrlFetchApp.fetch(url, opt);
  for (let i = 0; i < 2 && (r.getResponseCode() === 429 || r.getResponseCode() === 503); i++) { Utilities.sleep(1500); r = UrlFetchApp.fetch(url, opt); }
  return r;
}
function commSeamList_() {
  var toolNames = function (arr) { return (arr || []).map(function (t) { return t && t.name; }); };
  var chatTools = function () { return toolNames(typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).concat(toolNames(typeof JOB_AI_TOOLS_ !== 'undefined' ? JOB_AI_TOOLS_ : [])); };
  var leadTools = function () { return typeof caseProcAiLiveTools_ === 'function' ? toolNames(caseProcAiLiveTools_()) : []; };
  var lookupKinds = function () { var j = (typeof JOB_AI_TOOLS_ !== 'undefined' ? JOB_AI_TOOLS_ : []).filter(function (t) { return t.name === 'job_lookup'; })[0]; return (j && j.input_schema && j.input_schema.properties && j.input_schema.properties.kind && j.input_schema.properties.kind.enum) || []; };
  var need = function (have, list, where) { var miss = list.filter(function (n) { return have.indexOf(n) === -1; }); return miss.length ? where + '에 없음: ' + miss.join(', ') : ''; };
  var seamList = [
    // [2026-12-17 job 서버 나누기] 세무사님 「권장대로 4가지 모두 나누자」 — 네 묶음은 job 서버에 없고 쓸 때 받아온다(Lazy.js·tools/build-lazy.js)
    { 길: '쓸 때 받아오는 코드 묶음(넥스 도구 설명표·세액 엔진·밤 점검·서류 읽기) — job.netax.kr에서 받아 지문 맞고 풀리나 · 엔진 판정 서버 길', fn: function () {
      if (typeof LAZY_MODS_ === 'undefined') return ''; // 직결·시험(원본 파일 그대로)
      if (typeof lazyCheck_ !== 'function' || typeof lazyCall_ !== 'function') return '받아오기 장치(Lazy.js)가 이 판에 없음';
      var bad = lazyCheck_().filter(function (x) { return !x.ok; });
      if (bad.length) return bad.map(function (x) { return x.mod + ': ' + (x.오류 || ('없는 이름 ' + (x.없는이름 || []).join(','))); }).join(' · ');
      if (LAZY_MODS_.engine) {
        var here = getUiCalcEngine_(); if (here.__remote) return '엔진을 받아오지 못해 판정 서버 길로 계산 중: ' + here.__why;
        var a = here.nxRefundRateAt_('2026-06-30'), b;
        try { b = engineRemote_('점검').nxRefundRateAt_('2026-06-30'); } catch (e) { return '엔진 판정 서버 길이 끊김: ' + String(e && e.message || e).slice(0, 100); }
        if (JSON.stringify(a) !== JSON.stringify(b)) return '받아온 엔진과 판정 서버 엔진 답이 다름(' + JSON.stringify(a) + ' / ' + JSON.stringify(b) + ')';
      }
      if (LAZY_MODS_.nextools && (typeof DRIVE_TOOLS === 'undefined' || DRIVE_TOOLS.length < 50)) return '넥스 도구 설명표를 받아 풀지 못함';
      return '';
    } },
    // [2026-12-03 셀프혁신] 세무사님 「내가 더이상 시스템 업그레이드에 신경쓰지 않을 수준으로 구현하라」 — 밤 일 심장박동·말씀 대장 → 장부 / PC 밤 작업 준비 → 텔레그램 [반영]/[보류] → 반영 파일 → PC 밤 작업이 올림 / 성적표 → 아침 브리핑
    { 길: '셀프혁신(심장박동·말씀 대장 → 셀프개선 장부, PC 밤 작업 _셀프혁신_준비.json → 1분 틱 → 텔레그램 [반영]/[보류] → _셀프혁신_반영.json → PC 밤 작업, 성적표 → 아침 브리핑)', fn: function () {
      if (typeof sv_cands_ !== 'function' || typeof sv_tick_ !== 'function' || typeof sv_tgButton_ !== 'function' || typeof sv_card_ !== 'function' || typeof sv_briefLine_ !== 'function') return '셀프혁신 함수가 이 판에 없음';
      if (String(si_cands_).indexOf('sv_cands_') === -1) return '셀프개선 장부가 심장박동·말씀 대장을 안 받음';
      if (String(si_sync_).indexOf('sv_card_') === -1) return '밤 맞추기가 성적표를 안 씀';
      if (String(cpPrereadTick).indexOf('sv_tick_') === -1) return '1분 틱이 고칠 준비를 텔레그램으로 안 보냄';
      if (String(tg_handleUpdate_).indexOf("'sv'") === -1) return '텔레그램이 [반영]/[보류] 단추를 안 받음';
      if (typeof brfNight_ === 'function' && String(brfNight_).indexOf('sv_briefLine_') === -1) return '아침 브리핑에 셀프혁신 줄이 없음';
      return '';
    } },
    // [2026-12-22 고리 고침] 세무사님 「도대체 이렇게 개판이 된 것 원인이 뭔가」 → 「원인이 맞다」 → 「권커푸배」 — 고리 한 바퀴(재기→준비→승인→반영→효과 확인)가 멈추면 알고, 답 없는 카드를 다시 묻고, 반영된 고침을 장부가 알게
    { 길: '셀프혁신 고리 한 바퀴 점검(단계별 마지막 돈 날 → 멈추면 장부 급함 1·아침 브리핑 맨 위·텔레그램 하루 한 통, [반영] 카드 3일 다시·7일 「답하실 것」, 반영 → 장부 번호 반영됨)', fn: function () {
      if (typeof sv_loop_ !== 'function' || typeof si_markIds_ !== 'function') return '고리 점검 함수가 이 판에 없음';
      var t = String(sv_tick_);
      if (t.indexOf("'r:'") === -1 || t.indexOf("'f:'") === -1) return '답 없는 [반영] 카드를 다시 묻지 않음';
      if (t.indexOf("'s:'") === -1) return '고리가 멈춰도 텔레그램으로 안 알림';
      if (t.indexOf('si_markIds_') === -1) return '반영된 고침을 장부 번호로 잇지 않음';
      if (String(sv_briefLine_).indexOf('sv_loop_') === -1) return '아침 브리핑에 고리 멈춤 줄이 없음';
      if (SV_BEATS_.some(function (b) { return b.when === 'today' && !b.due; })) return '밤 일 셈에 끝날 시각이 없어 헛경보가 다시 남';
      var lp = sv_loop_(); if (!lp || !lp.stages || lp.stages.length !== 5) return '고리 단계 다섯을 못 잼';
      if (lp.stages.some(function (s) { return typeof s.n !== 'number'; })) return '고리 단계가 지나간 수를 세지 않음(아무 일도 안 해도 정상으로 보이던 것 — 12-24)';
      if (typeof si_night_ !== 'function' || t.indexOf('si_night_') === -1) return '밤 작업이 건너뛴 줄을 넘기는 길이 끊김';
      if (typeof si_measured_ !== 'function' || String(si_sync_).indexOf('si_measured_') === -1) return '효과 확인이 다시 재지 않고 날짜만으로 찍힘';
      return '';
    } },
    // [2026-12-03 셀프개선 장부] 세무사님 「셀프개선 항목을 효율적으로 관리하는 방안을 강구하라」 — 밤 보고서 → 장부(시트) 맞추기 → 커밋 [개선#S-] 반영됨 → 대시보드·설정 카드·아침 브리핑·PC 세션 시작
    { 길: '셀프개선 장부(밤 개선후보 보고서 → 장부 시트 맞추기 → 배포 기록 [개선#S-…] 반영됨 → 설정 「셀프개선 장부」 카드·대시보드 한 줄·아침 브리핑·PC 세션 시작 위 3줄)', fn: function () {
      if (typeof si_sync_ !== 'function' || typeof si_markShipped_ !== 'function' || typeof si_get_ !== 'function' || typeof si_set_ !== 'function') return '셀프개선 장부 함수가 이 판에 없음';
      if (typeof si_cycle_ !== 'function' || !si_cycle_().label) return '밤 작업 주기(설정 › 점검·쓰임 탭 「셀프개선 장부」 카드)를 읽지 못함';
      if (String(si_writeTop_).indexOf('cycle') === -1) return '고르신 밤 작업 주기가 밤 작업이 읽는 파일에 안 실림';
      if (String(buildImprovementReport_).indexOf('si_sync_') === -1) return '밤 개선후보 보고서가 장부를 맞추지 않음';
      if (String(commRecordChanges_).indexOf('si_markShipped_') === -1) return '배포 기록이 [개선#S-…]를 반영됨으로 바꾸지 않음';
      if (String(commStatus_).indexOf('si_summary_') === -1) return '대시보드 소통 상태에 장부 요약이 없음';
      if (typeof brfNight_ === 'function' && String(brfNight_).indexOf('si_briefLine_') === -1) return '아침 브리핑에 셀프개선 줄이 없음';
      if (String(buildImprovementReport_).indexOf('answerKeyForReport_()') !== -1) return '버린 잣대(정답지 점검)가 다시 보고서에 들어감';
      return '';
    } },
    // [2026-12-24 서버·속도 점검] 1분 틱이 최대 넷 겹쳐 돌고, 멈춘 채 남은 「바로 돌리기」 예약 때문에 뒷일·텔레그램 일감이 늦던 것
    { 길: '예약 실행 겹침 막기·「바로 돌리기」 예약(1분 틱·상담 녹음 → 제 이름표로 쥐고 제 것만 지움 / 뒷일·텔레그램 넥스 일감·상담 녹음 → 멈춘 예약 지우고 다시 걸기)', fn: function () {
      if (typeof runLease_ !== 'function' || typeof soonTrigger_ !== 'function') return '겹침 막기 함수가 이 판에 없음';
      if (String(cpPrereadTick).indexOf('runLease_') === -1) return '1분 틱이 겹침 막기 표시를 안 씀';
      if (String(bgqKick_).indexOf('soonTrigger_') === -1 || String(tg_kickSoon_).indexOf('soonTrigger_') === -1 || String(consult_scheduleRun_).indexOf('soonTrigger_') === -1) return '「바로 돌리기」 예약이 멈춘 예약을 못 치움';
      const pr = PropertiesService.getScriptProperties();
      const stuck = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).filter(function (fn) { const due = Number(pr.getProperty('SOON_' + fn) || 0); return due && Date.now() - due > 15 * 60000; });
      return stuck.length ? '걸어 둔 「바로 돌리기」 예약이 15분 넘게 안 돎: ' + stuck.join(', ') : '';
    } },
    // [2026-12-01 📊 무료 몫] 세무사님 「무료 용량에 여유가 있을 경우 다른 기능까지 추가로 반영할 지 여부도 판단해야」 — 밤 감시가 몫을 재고, 1분 틱·예약 실행이 걸린 시간을 더하고, 아침 브리핑·설정 표·넥스 조회(usage)가 같은 결과를 읽는다
    { 길: '무료 몫 지켜보기(밤 감시 → 몫 재기 → 아침 브리핑·텔레그램·설정 「📊 무료 몫」·넥스 job_lookup usage, 1분 틱·예약 실행 → 하루 합)', fn: function () {
      if (typeof uwMeasure_ !== 'function' || typeof uwRunNightly_ !== 'function' || typeof uwBrief_ !== 'function' || typeof uwNexLookup_ !== 'function') return '무료 몫 함수가 이 판에 없음';
      if (String(runEnvWatchNightly).indexOf('uwRunNightly_') === -1) return '밤 감시가 무료 몫을 재지 않음';
      if (String(cpPrereadTick).indexOf('uwAddRun_') === -1) return '1분 틱이 걸린 시간을 더하지 않음(예약 실행 6시간 몫을 못 셈)';
      if (typeof brfNight_ === 'function' && String(brfNight_).indexOf('uwBrief_') === -1) return '아침 브리핑에 무료 몫 줄이 없음';
      var lk = lookupKinds(); if (lk.length && lk.indexOf('usage') === -1) return '넥스 조회에 usage 갈래가 없음';
      var r = uwLast_(); if (r && r.d && (Date.now() - new Date(uwDash_(r.d) + 'T00:00:00+09:00').getTime()) > 2.5 * 86400000) return '무료 몫을 이틀 넘게 재지 않음(마지막 ' + r.at + ')';
      return '';
    } },
    // [2026-12-31] 진단 장부
    { 길: '진단 장부(밤 점검들의 결과 → Diag.js가 읽기만 → 구글 시트 「진단 장부」, 부르는 쪽은 구글 서버 표 diag_run)', fn: function () {
      if (typeof dg_serve_ !== 'function' || typeof dg_judge_ !== 'function') return '진단 장부 코드가 이 판에 없음';
      if ((dg_serve_({ action: 'diag_run' }) || {}).error !== '인증 실패') return '표 없이 부른 진단이 막히지 않음';
      if (dg_judge_('진단-0219', null, null).판정 !== '못 봄') return '카드가 없는데 판정이 나옴';
      return '';
    } },
    // [2026-12-31 3차례] 급한 고장 → 텔레그램 → 답 / 다시 알림 / 아침 브리핑
    { 길: '급한 알림(진단의 급한 고장 → Diag.js가 봇으로 [확인][보류][나중에] → 답이 없으면 30분·2시간 뒤 다시 → 아침 브리핑 맨 위 DiagNote.js)', fn: function () {
      if (typeof dg_alertRound_ !== 'function' || typeof dg_remind_ !== 'function' || typeof dg_brief_ !== 'function') return '급한 알림 코드가 이 판에 없음';
      if ((dg_serve_({ action: 'diag_test' }) || {}).error !== '인증 실패') return '표 없이 부른 시험 경보가 막히지 않음';
      if (String(brfNight_).indexOf('dg_brief_') < 0) return '아침 브리핑에 진단 줄이 없음';
      if (typeof dg_noteSave_ !== 'function' || String(aiCostLog_).indexOf('dg_noteCost_') < 0) return '보고서·비용 쪽지를 적는 자리가 빠짐';
      return '';
    } },
    // [2026.11.14 보고서 정식 이름·한 폴더] 세무사님 "모든 보고서는 보고서명 정식 명명규칙에 따르도록" / "보고서폴더로 합치자" — 보고서 탭·넥스 저장 두 길·고객 창구·밤 갱신이 같은 함수(Code.js reportSaveTarget_)를 거친다
    { 길: '보고서 정식 이름·「보고서」 한 폴더(보고서 탭 uploadFile · 넥스 save_file_to_folder/export_to_google_doc → nxCaseReportTarget_ · 발행본은 외부보고서 .html만)', fn: function () {
      if (typeof reportCanonName_ !== 'function' || typeof reportSaveTarget_ !== 'function' || typeof reportIsCustomerVisible_ !== 'function') return '정식 이름 함수가 이 판에 없음';
      if (typeof nxCaseReportTarget_ !== 'function') return '넥스 저장이 정식 이름 함수를 거치지 않음';
      const a = reportCanonName_({ kind: '개별검토서', detail: '자경감면' }); if (!a.ok || a.name !== '개별검토서_자경감면.md') return '개별검토서 이름이 다름: ' + (a.name || a.error);
      const b = reportCanonName_({ kind: 'advisory', name: '검토보고서.md' }); if (!b.ok || b.name !== '자문보고서.md') return '자문보고서 이름이 다름: ' + (b.name || b.error);
      if (!reportCanonName_({ kind: 'review_specific' }).needDetail) return '세부명칭 없는 개별검토서를 받아 줌';
      const c = reportCanonName_({ kind: 'review', detail: '홍길동 20261114', dropNames: ['홍길동'] }); if (!c.ok || c.name !== '종합검토서.md') return '사건명·날짜가 이름에 남음: ' + c.name;
      if (reportIsCustomerVisible_('종합검토서.html') || reportIsCustomerVisible_('개별검토서_비과세.html') || reportIsCustomerVisible_('자문보고서.md')) return '내부보고서·원본이 발행본으로 읽힘';
      if (!reportIsCustomerVisible_('자문보고서.html') || !reportIsCustomerVisible_('검토조서_양도.html')) return '외부보고서 발행본이 발행본으로 안 읽힘';
      if (WORK_SUBFOLDER_INTERNAL_REPORT !== REPORT_FOLDER_NAME_ || MY_SUBFOLDER_REPORT !== REPORT_FOLDER_NAME_) return '보고서 폴더가 하나가 아님';
      const sv = (typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).filter(function (t) { return t.name === 'save_file_to_folder'; })[0];
      if (!sv || !sv.input_schema.properties.reportKind) return '넥스 저장 도구에 reportKind 칸이 없음';
      return '';
    } },
    // [2026.11.12 2차 전면 재검토 ①] 세무사님 화면에만 있던 일에 낸 넥스 길 — 조회 종류(후속 할 일·할 일·상담 받은함)·후속 할 일 적기·환율·서류 정리
    { 길: '넥스 서식 PDF 제안 카드 → 화면(client:printPdf) · 장부 받을 서류 → 증빙목록 제안(11-12 계획서 ①②)', fn: function () { var p = typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' ? JOB_PROPOSE_ACTIONS_.print_pdf : null; if (!p || p.gas !== 'client:printPdf') return '제안 종류 print_pdf 없음'; if (typeof ledgerEvProposeFromAsk_ !== 'function') return '장부 질문 → 증빙목록 제안 함수 없음'; return ''; } },
    { 길: '넥스 → 대시보드 할 일·상담 받은함·서류 정리·환율(11-12 넥스 길)', fn: function () { var miss = need(lookupKinds(), ['followup', 'todo', 'consult_inbox'], 'job_lookup kind'); if (miss) return miss; var ct = chatTools(); if (ct.indexOf('followup_note') === -1 || ct.indexOf('lookup_exchange_rate') === -1) return '대화창 도구에 followup_note 또는 lookup_exchange_rate 없음'; if (leadTools().indexOf('doc_organize') === -1) return '사건 도구에 doc_organize 없음'; if (typeof followupChange_ !== 'function' || typeof consult_inboxList_ !== 'function' || typeof handleLookupExchangeRate !== 'function') return '받칠 서버 함수가 없음'; return ''; } },
    // [2026.11.12] 건전세정 사례 모음 — 세무사님 화면(🧾 건전세정 탭·사건 머리줄 「건전세정 사례로」)과 넥스 도구 tax_gap_case가 같은 서버 함수(TaxGap.js)·같은 폴더를 본다
    // [2026.11.20] 금융거래 원시파일 한 파일로 합치기 — 1분 틱이 밤에 한 번 저절로 합치고(finAutoRun_, 0~6시), 급하면 곧바로(finNow_ — 「지금 다시 셈」·bank_merge now·/금융지금), 세무사님 화면(「💰 금융거래」 창)과 넥스 도구 bank_merge는 같은 금융거래 서버(gs-fin)에서 결과를 읽는다(FinProxy.js)
    { 길: '금융거래 급할 때 즉시 돌리기 — 화면·넥스 → 급한 줄 → 1분 틱이 낮에도 끝까지(12-24)', fn: function () { if (typeof finNow_ !== 'function' || typeof finNowRun_ !== 'function') return 'FinProxy.js finNow_ 없음'; if (String(cpWatchTick_).indexOf('finNowRun_') === -1) return '1분 틱(cpWatchTick_)이 금융거래 급한 줄을 돌리지 않음'; if (String(finProxyNex_).indexOf('finNow_') === -1) return '넥스 bank_merge now가 즉시 돌리기로 안 이어짐'; var r = finNow_({}); return r && r.ok === false ? '' : '사건 없이 부른 즉시 돌리기를 거절하지 않음'; } },
    { 길: '밤 한 번 저절로(1분 틱 0~6시) → 금융거래 합치기 서버 · 넥스·화면 결과 읽기(bank_merge·💰, 11-20)', fn: function () { if (leadTools().indexOf('bank_merge') === -1) return '사건 대화 도구에 bank_merge 없음'; if (typeof finProxyNex_ !== 'function' || typeof finAutoRun_ !== 'function') return 'FinProxy.js 없음'; if (String(cpWatchTick_).indexOf('finAutoRun_') === -1) return '1분 틱(cpWatchTick_)이 금융거래 자동 합치기를 부르지 않음'; if (!FIN_SERVER_URL_) return '금융거래 서버 주소 없음(첫 배포 전)'; var r = UrlFetchApp.fetch(FIN_SERVER_URL_, { muteHttpExceptions: true }); var j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {} return j && j.server === 'job-fin' ? '' : '금융거래 서버가 답하지 않음(HTTP ' + r.getResponseCode() + ')'; } },
    // [2026.11.25] 넥스가 금융 시트에 쓰는 길 — 세무사님이 넥스를 부르셨을 때만(bank_note → 금융거래 서버 fin_nex_note → 다시 셈). 밤·자동 넥스 도구 목록(NR_READ_TOOLS_)에는 넣지 않는다
    { 길: '넥스 → 금융거래 분석 보태기(bank_note, 부르실 때만, 11-25)', fn: function () { if (leadTools().indexOf('bank_note') === -1) return '사건 대화 도구에 bank_note 없음'; if (typeof finProxyNexNote_ !== 'function') return 'FinProxy.js finProxyNexNote_ 없음'; if (typeof NR_READ_TOOLS_ !== 'undefined' && NR_READ_TOOLS_.test('bank_note')) return '밤·자동 넥스가 bank_note를 쓸 수 있음(부르실 때만이어야 함)'; return ''; } },
    // [2026-12-25] 거래장 고치기 — 세무사님 말씀·넥스 판단이 화면과 같은 고침 목록으로(bank_note fixes → fin_fix_add), 계좌번호는 AI로 갈 때 가려짐
    { 길: '넥스 → 금융거래 거래장 고치기(bank_note fixes, 12-25)', fn: function () { if (typeof finProxyNexFix_ !== 'function') return 'FinProxy.js finProxyNexFix_ 없음'; if (/12345678901234/.test(cxMask_('국민은행 12345678901234 이체')) || /12345678901234/.test(cxMask_('12345678901234'))) return '숫자만 붙여 쓴 계좌번호가 안 가려짐(cxMask_)'; var r = finProxyCall_('fin_ledger_get', { caseId: '_없는사건_', 목록만: true }); return r && /받지 않는 요청/.test(String(r.error || '')) ? '금융거래 서버에 거래장 입구 없음: ' + r.error : ''; } },
    { 길: '넥스 → 금융거래 거래장 읽기·돈 흐름 추정(bank_merge ledger, 12-29)', fn: function () { var r = finProxyCall_('fin_nex_ledger', { caseId: '_없는사건_', q: { view: '요약' } }); return r && /받지 않는 요청/.test(String(r.error || '')) ? '금융거래 서버에 거래장 읽기 입구 없음: ' + r.error : ''; } },
    // [2026.11.27] 상속 사건 「이 사건 처리하자」 → 맨 먼저 금융분석 → 종합검토서 반영(세무사님 11-27). [2027-01-02] 어느 사건이든 담당자가 금융분석을 의뢰하고 결과를 받아 반영
    { 길: '사건 담당자 → 금융분석 의뢰 → 목적에 맞춘 분석 → 종합검토서(11-27·01-02)', fn: function () { if (typeof nxCaseChatGuide_ !== 'function') return 'AiLeadLive.js nxCaseChatGuide_ 없음'; var g = nxCaseChatGuide_('x'); if (g.indexOf('[금융분석 의뢰]') === -1) return '사건 지시문에 금융분석 의뢰 줄 없음'; if (typeof or_bankLine_ !== 'function' || String(or_prompt_).indexOf('or_bankLine_') === -1) return '금융분석 업무지시에 목적별 분석 줄이 안 붙음'; var t = (typeof nxCaseChatToolNames_ === 'function' ? nxCaseChatToolNames_() : leadTools()).concat(getClientActionTools_({ aiPanel: 'chat' }).map(function (x) { return x.name; })); var miss = ['work_order', 'bank_merge', 'bank_note', 'file_read', 'report_parts'].filter(function (n) { return t.indexOf(n) === -1; }); return miss.length ? '사건 대화 도구에 ' + miss.join('·') + ' 없음' : ''; } },
    // [2026.11.24] 금융거래 2단계 — 1분 틱이 1단계를 본 뒤 금융거래 서버가 같은 시트에 사전증여·추정상속 선제 검토를 더하고(finRvRun_), 바뀌면 사건 기록부에 한 줄 → 넥스 bank_merge·「💰 금융거래」 창이 요약을 읽는다
    { 길: '금융거래 2단계 — 1분 틱(밤 한 번·급한 줄) → 금융거래 서버 추려내기(짚을 곳 A~D·§15·§13) → 사건 기록부 한 줄 · 넥스 bank_merge·💰 요약(11-24)', fn: function () { if (typeof finReviewLine_ !== 'function') return 'FinProxy.js finReviewLine_ 없음'; if (String(finOne_).indexOf('finReviewLine_') === -1) return '1분 틱이 2단계 결과를 기록하지 않음'; if (String(finProxyNex_).indexOf('검토') === -1) return '넥스 bank_merge가 2단계 요약을 안 돌려줌'; var t = finReviewLine_({ changed: true, 요약: { 짚을곳: { A: 1, B: 0, C: 0, D: 0, 남은것: 1 }, 상속개시일: '', 추정상속: [] } }); return /짚을 곳 A1/.test(t) ? '' : '2단계 기록 줄 모양 이상'; } },
    // [2026.11.25] 금융거래 3단계 — 금융거래 서버가 증감분석·분석대상자·자체 학습 뒤 사건 폴더 「보고서/개별검토서_금융거래.md」의 GAS 칸을 채우고, 밤 내부검토서 갱신(넥스)이 같은 파일의 의견 문단을 다듬는다(GAS 칸은 넥스가 손대지 않는 문단으로 잡힘)
    { 길: '금융거래 3단계 — 금융거래 서버 보고서 GAS 칸(개별검토서_금융거래.md) → 밤 내부검토서 갱신(넥스) 의견 문단(11-25)', fn: function () { if (typeof NR_REVIEW_RE_ === 'undefined' || !NR_REVIEW_RE_.test('개별검토서_금융거래.md')) return '밤 내부검토서 갱신이 개별검토서_금융거래.md를 안 봄'; if (typeof finProxyNex_ !== 'function') return 'FinProxy.js finProxyNex_ 없음'; return ''; } },
    // [2026-12-17] 이음챗 잘못 보낸 글 회수·고객 글 숨김 — 세무사님 화면(eum_admin op=recall/unhide) → 시트 「이음챗_지운글」·방 메모 gone → 고객 읽기 답 gone(흔적 없이 걷기)·세무사님 방·넥스·처리일지에서 숨긴 글 빠짐
    { 길: '이음챗 글 회수·숨김(EumChat.js eumAdmRecall_) → 고객 화면 gone·넥스/처리일지 숨김 거름·실시간 사본 지우기(출입증 서버 kind drop)', fn: function () {
      if (typeof eumAdmRecall_ !== 'function' || typeof eumAdmUnhide_ !== 'function' || typeof eumHid_ !== 'function' || typeof eumGoneOf_ !== 'function') return '회수·숨김 함수 빠짐';
      var adm = String(eumAdmin_);
      if (adm.indexOf("op === 'recall'") === -1 || adm.indexOf("op === 'unhide'") === -1) return '세무사님 입구(eum_admin)에 recall·unhide 없음';
      if (String(eumRead_).indexOf('eumGoneOf_') === -1) return '고객 읽기 답에 회수한 글(gone) 없음 — 고객 화면에 회수한 글이 남음';
      if (String(eumAdmRoomCore_).indexOf('eumHid_') === -1) return '세무사님 방 읽기가 숨긴 고객 글을 안 거름';
      if (typeof eumNexLookup_ === 'function' && String(eumNexLookup_).indexOf('eumHid_') === -1) return '넥스가 숨긴 고객 글을 읽음';
      if (typeof eumLogTick_ === 'function' && String(eumLogTick_).indexOf('|hid') === -1) return '처리일지가 숨긴 고객 글을 옮김';
      if (String(eumAdmRecall_).indexOf('EUM_DROPM_') === -1) return '회수한 글을 「이음챗_지운글」로 옮기지 않음(되살릴 길 없음)';
      return '';
    } },
    // [2026-12-23 차례 2] netax.kr 창구 「자문 의뢰」 — 고객 창구(기기표) → eum_ask → 예약 시트 줄(검토 뒤 「의뢰」/먼저 방문 「신청」+달력 대기) · 방 의뢰 글(표시 ask) · 이음챗 봇 · 방 메모 착수금 입금 대기
    { 길: '창구 자문 의뢰(EumAsk.js) → 예약 시트 줄·방 의뢰 글·이음챗 봇·착수금 입금 대기 · 입금 전엔 넥스가 안 읽음(표시 ask·hold)', fn: function () {
      if (typeof eumAsk_ !== 'function' || typeof eumAskInfo_ !== 'function' || typeof booking_createCore_ !== 'function') return '자문 의뢰 함수 빠짐';
      if (String(eumApi_).indexOf("'eum_ask'") === -1) return '고객 입구(eumApi_)에 eum_ask 없음';
      if (PUBLIC_ACTIONS_.indexOf('eum_ask') === -1 || PUBLIC_ACTIONS_.indexOf('eum_ask_info') === -1) return '공개 입구 목록에 eum_ask 없음 — 창구에서 의뢰가 안 들어옴';
      var f = String(eumAsk_);
      if (f.indexOf('eumAskBlocked_') === -1 || f.indexOf('ok4') === -1 || f.indexOf('consent') === -1 || f.indexOf('nontax') === -1) return '자문 의뢰 막는 것(차단·확인 네 줄·동의·양도 전 비과세) 빠짐';
      if (f.indexOf("표시: 'ask'") === -1 || String(eumCaseSync_).indexOf('ask') === -1) return '의뢰 글이 사건 잇기 맞추기에 섞임(입금 전 넥스가 읽을 수 있음)';
      if (String(eumUpload_).indexOf('askUp') === -1) return '의뢰와 함께 보낸 자료가 사건 폴더로 감(입금 전 넥스가 읽을 수 있음)';
      return '';
    } },
    // [2026-12-23 차례 3] 창구 의뢰 처리 — 입금 확인(화면·이음챗 봇 ep·은행 알림) → 검토 대기·수금 기록·현금영수증 일감 → 영수증이 들어오면 일감 닫힘 · 방문 시간 제안 → 고객 고름 → 확정
    { 길: '창구 의뢰 처리(EumDesk.js) — 입금 확인 → 검토 대기·수금 기록·현금영수증 일감 · 방문 시간 제안 → 고객이 고름 → 확정 · 차단·하루 50개', fn: function () {
      if (typeof eumDeskOp_ !== 'function' || typeof eumPay_ !== 'function' || typeof eumVisitPick_ !== 'function' || typeof eumDeposit_ !== 'function') return '창구 처리 함수 빠짐';
      if (String(eumAdmin_).indexOf('eumDeskOp_') === -1) return '세무사님 화면 입구(eum_admin)에 desk 일이 없음';
      if (PUBLIC_ACTIONS_.indexOf('eum_visit_pick') === -1 || String(eumApi_).indexOf("'eum_visit_pick'") === -1) return '고객이 방문 시간을 고르는 입구 없음';
      if (typeof eumMeetMake_ !== 'function' || typeof Calendar === 'undefined' || String(eumVisitPick_).indexOf('eumMeetMake_') === -1 || String(eumDeskOp_).indexOf("'deskMeetUrl'") === -1) return '화상 상담 주소(구글 미트)를 만드는 길이 끊김';
      if (String(eumDeposit_).indexOf('EUM_DEP_KEY') === -1) return '은행 알림 입구가 열쇠를 보지 않음';
      if (String(tg_handleUpdate_).indexOf("'ep'") === -1 || String(tge_handleUpdate_).indexOf("'ep'") === -1) return '봇 「입금 확인」 단추를 받는 길 없음';
      if (String(client_addConsultLog).indexOf('eumPayReceiptIn_') === -1) return '영수증이 들어와도 발급 일감이 안 닫힘(같은 돈 두 번 셈)';
      if (String(eumSend_).indexOf('eumGate_') === -1 || String(eumFastSend_).indexOf('eumGate_') === -1) return '고객 글 보내기에 차단·하루 한도 없음';
      if (String(eumTick_).indexOf('eumVisitSweep_') === -1) return '48시간 지난 방문 제안을 푸는 길 없음';
      return '';
    } },
    // [2026-12-24] 전자명함 — 고객에게 보내기(예약·고객관리·이음챗)와 쓰임 세기
    { 길: '전자명함 — 예약 줄 「명함」 문자 · 명함 쓰임(관리 서버가 셈 → 설정 「이음챗·전자명함 쓰임」)', fn: function () {
      if (typeof eumAdmCardSms_ !== 'function' || String(eumDeskOp_).indexOf("'deskCardSms'") === -1) return '명함 문자 보내는 길 없음';
      if (EUM_CARD_SMS_.indexOf('netax.kr/card/') === -1) return '명함 문자에 명함 주소 없음';
      if (String(eumStats_).indexOf('eumCardStats_') === -1) return '명함 쓰임이 화면으로 안 감';
      var c = eumCardStats_(); return c.months ? '' : (c.error || '명함 쓰임 없음');
    } },
    // [2026-12-23 차례 4] 받을 서류 — 서류요청 글이 나간 항목만 고객 목록에 · 항목마다 내기 → 사건 제출자료 · 회수하면 걷힘
    { 길: '창구 받을 서류(EumDocs.js) — 서류요청 보냄 → 고객 「받을 서류」 → 항목으로 냄 → 사건 제출자료 · 서류 화면 표시', fn: function () {
      if (typeof eumDocsPub_ !== 'function' || typeof eumDocsShown_ !== 'function') return '받을 서류 함수 빠짐';
      if (PUBLIC_ACTIONS_.indexOf('eum_docs') === -1 || String(eumApi_).indexOf("'eum_docs'") === -1) return '고객이 목록을 읽는 입구 없음';
      if (String(eumAdmin_).indexOf("'docShown'") === -1) return '서류요청 글이 나가도 고객 목록에 올릴 길 없음';
      if (String(eumUpload_).indexOf('eumDocsSent_') === -1) return '항목으로 낸 파일이 「냄」으로 안 바뀜';
      if (String(eumAdmRecall_).indexOf('eumDocsUnshow_') === -1) return '요청 글을 회수해도 고객 목록에 남음';
      var x = { source: 'requested', status: '미확보', 보임: [{ 방: 'a' }] };
      return eumDocsSeenIn_(x, 'a') && !eumDocsSeenIn_(x, 'b') && !eumDocsSeenIn_({ source: 'requested', 제안: '규칙' }, 'a') ? '' : '보내지 않은 항목이나 다른 방에 보임';
    } },
    // [2026-12-23 차례 5] 📤 발행 → 고객 방 「받은 보고서」 · 보기만은 쪽 그림만, 기한·거둠에 막힘
    { 길: '창구 받은 보고서(EumReport.js) — 📤 발행 → 고객 방(파일로·보기만) → 열람 기록 · 보기만은 원본 거절·기한·닫기에 막힘', fn: function () {
      if (typeof eumAdmReportSend_ !== 'function' || typeof eumPage_ !== 'function') return '보고서 보내기 함수 빠짐';
      if (PUBLIC_ACTIONS_.indexOf('eum_page') === -1 || String(eumApi_).indexOf("'eum_page'") === -1) return '고객이 보기만 쪽 그림을 받는 입구 없음';
      if (String(eumAdmin_).indexOf("'reportSend'") === -1 || String(eumAdmin_).indexOf("'viewClose'") === -1) return '발행·보기 닫기 입구 없음';
      if (String(eumFile_).indexOf('f.view') === -1) return '보기만 보고서의 원본이 파일 열기로 나갈 수 있음';
      var p = eumPubRep_({ rep: 1, src: 'S1', view: { until: 1, pages: ['P1', 'P2'] } }, {});
      if (/S1|P1/.test(JSON.stringify(p))) return '고객 화면에 드라이브 번호가 나감';
      return eumViewState_({ view: { until: 1 } }) === 'over' && eumViewState_({ view: { until: eumNow_() + 9e5, off: 5 } }) === 'off' && eumViewState_({ view: { until: eumNow_() + 9e5 } }) === 'on' ? '' : '보기만 기한·닫기 판정이 틀림';
    } },
    // [2026-12-03] 기장 거래처 대장 — 화면(기장대행 › 거래처)과 서버 입구 여섯이 같은 장부(드라이브 정기-기장대행 「기장 거래처 대장」)를 본다
    { 길: '기장대행 × 이음챗(BookkeepEum.js) — 거래처 관계자 · 관계자 방 파일 → 거래처 · 안내 셋(봇 초안 [보내기]) · 들어온 파일 저절로 처리', fn: function () {
      if (typeof bke_list_ !== 'function' || typeof bke_save_ !== 'function' || typeof bke_open_ !== 'function' || typeof bke_tick_ !== 'function' || typeof bke_tgButton_ !== 'function' || typeof bke_eumTarget_ !== 'function') return '받칠 서버 함수(BookkeepEum.js)가 이 판에 없음';
      if (BKE_CON_KEYS_.length !== BKE_CON_HEAD_.length || BKE_LOG_KEYS_.length !== BKE_LOG_HEAD_.length) return '관계자·안내 기록 칸 이름표가 어긋남';
      if (BK_KEYS_.indexOf('autoGuide') === -1) return '대장에 「안내 저절로 보내기」 칸이 없음';
      if (String(bkTick_).indexOf('bke_tick_') === -1) return '기장 서버 5분 예약이 기장 이음챗 일을 안 부름';
      if (String(bke_make_).indexOf("o.autoGuide === '예'") === -1) return '초안 없이 나가는 길이 「안내 저절로 보내기」 칸을 안 봄 — 고객에게 저절로 나가는 것은 세무사님이 켠 거래처뿐이어야 함';
      if (String(bke_tick_).indexOf('h >= 8 && h < 21') === -1) return '안내를 밤에도 만듦';
      return ''; } },
    { 길: '기장대행 × 이음챗 — job 쪽(이음챗 올림·봇 [보내기] 단추 → 기장 서버)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */
      if (String(eumUpload_).indexOf('bke_eumTarget_') === -1 || String(eumUpload_).indexOf('bke_fileIn_') === -1) return '이음챗 올림이 관계자 방 파일을 거래처로 안 보냄';
      if (String(tg_handleUpdate_).indexOf("parts[0] === 'bk'") === -1) return '봇이 안내 [보내기] 단추를 못 받음';
      return ''; } },
    { 길: '기장 거래처 대장·법인 장부(Bookkeep.js) — 화면 기장대행 › 거래처', fn: function () { if (typeof bk_list_ !== 'function' || typeof bk_get_ !== 'function' || typeof bk_save_ !== 'function' || typeof bk_people_save_ !== 'function' || typeof bk_history_add_ !== 'function' || typeof bk_check_status_ !== 'function' || typeof bk_book_ !== 'function') return '받칠 서버 함수(Bookkeep.js)가 없음'; if (typeof BK_KEYS_ === 'undefined' || BK_KEYS_.length !== BK_HEAD_.length) return '대장 칸 이름표가 어긋남'; var miss = Object.keys(BK_CHOICES_).filter(function (k) { return BK_KEYS_.indexOf(k) === -1; }); if (miss.length) return '고르기 목록에만 있는 칸: ' + miss.join(','); if (bk_bno_('1123631504') !== '112-36-31504') return '사업자번호 모양 맞추기가 틀림'; return ''; } },
    // [2026-12-03] 기장 신고 달력·진행판 — 거래처 칸으로 기한을 만들고(법령 원문 근거), 이음챗 파일·아침 브리핑·대시보드 카드가 같은 진행판을 본다
    { 길: '기장 신고 달력·진행판(BookkeepCal.js) — 기장대행 진행판 · 이음챗 받은 파일 · 아침 브리핑 📒 · 대시보드 기장 기한', fn: function () { if (typeof bkcal_rules_ !== 'function' || typeof bkcal_make_ !== 'function' || typeof bkcal_list_ !== 'function' || typeof bkcal_set_ !== 'function' || typeof bkcal_eumTarget_ !== 'function' || typeof bkcal_brief_ !== 'function' || typeof bkcal_soon_ !== 'function') return '받칠 서버 함수(BookkeepCal.js)가 없음'; if (BK_KEYS_.indexOf('folderId') === -1) return '대장에 거래처 폴더 칸이 없음'; var r = bkcal_rules_({ entity: '개인사업자', vatType: '일반과세자', whtCycle: '매월', staff: '2' }, 2026); var need = ['2026-01-25', '2026-04-25', '2026-07-25', '2026-10-25', '2026-03-10', '2026-05-31', '2026-11-30']; var have = r.items.map(function (x) { return x.raw; }); var miss = need.filter(function (d) { return have.indexOf(d) === -1; }); if (miss.length) return '개인 일반과세자 기한이 빠짐: ' + miss.join(','); if (bkcal_roll_('2026-01-25').ymd !== '2026-01-26') return '토·일 다음 날 옮기기가 틀림'; var c = bkcal_rules_({ entity: '영리법인', vatType: '일반과세자', fiscalEnd: '12' }, 2027).items.map(function (x) { return x.tax + x.raw; }); if (c.indexOf('법인세 신고2027-03-31') === -1 || c.indexOf('법인지방소득세 신고2027-04-30') === -1 || c.indexOf('법인세 중간예납2027-08-31') === -1) return '법인 12월 결산 기한이 틀림'; return ''; } },
    { 길: '기장 신고 달력·진행판 — job 쪽(이음챗 받은 파일·아침 브리핑 → 기장 서버)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ if (!/bkcal_eumTarget_/.test(String(eumUpload_))) return '이음챗 파일 받기가 진행판을 안 봄'; if (!/bkcal_brief_/.test(String(brfBuild_))) return '아침 브리핑에 기장 묶음이 없음'; if (bkcal_roll_('2026-01-25').ymd !== '2026-01-26') return 'job에 남은 기한 날짜 옮기기가 틀림'; return ''; } },
    // [2026-12-03] 기장 셋째 묶음 — 위하고 엑셀(금융거래 서버 FinBk.js, 화면이 바로 부름)·나온 서류 읽기(BookkeepDocs.js, 1분 틱 10분마다·0원)·납부서는 세무사님이 보내실 때만
    { 길: '기장 사업자의 일생·민원증명·세무서 자료요구(BookkeepMore.js) — 진행판 일 더하기 → 창업 감면 판정(판정 서버 「창업감면」)·증명 묶음 이음챗 / 이음챗 「○○ 제출용」 → 봇 알림 묶음 한 줄', fn: function () { if (typeof bkx_items_ !== 'function' || typeof bkx_add_row_ !== 'function' || typeof bkcert_prep_ !== 'function' || typeof bkcert_guess_ !== 'function' || typeof bkx_judge_ !== 'function') return '받칠 서버 함수(BookkeepMore.js)가 없음'; var r = bkx_items_('폐업', { id: 'B-0001', entity: '개인사업자', vatType: '일반과세자', staff: '2' }, { date: '2026-12-10' }, null); var got = (r.items || []).map(function (x) { return x.tax + x.raw; }); var need = ['폐업 신고2026-12-10', '부가가치세 확정신고(폐업)2027-01-25', '지급명세서 제출(폐업)2027-02-28', '종합소득세 확정신고(+개인지방소득세)2027-05-31']; var miss = need.filter(function (n) { return got.indexOf(n) === -1; }); if (miss.length) return '폐업 줄이 어긋남: ' + miss.join(','); var c = bkx_items_('창업', { id: 'B-0001', entity: '개인사업자' }, { date: '2026-03-02' }, null); if (!c.items || c.items[0].raw !== '2026-03-22') return '사업자등록 신청 기한(개시일+20일)이 어긋남'; if (bkcert_guess_('신보 기한연장 제출 서류가 필요해요') !== '보증기관(신용보증기금 기한연장)' || bkcert_guess_('안녕하세요')) return '「제출용」 말 알아보기가 어긋남'; if (typeof judgeStartupReduction_ !== 'function') return '판정 「창업감면」 대리 함수가 없음'; if (String(bkdoc_tick_).indexOf('BKX_EVENT_RE_') === -1) return '1분 틱이 일 줄까지 신고서로 읽음'; return ''; } },
    { 길: '기장 사업자의 일생 — job 쪽(이음챗 「○○ 제출용」 봇 알림 · 판정 묶음 「창업감면」)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ if (String(eumTellText_).indexOf('bkcert_guess_') === -1) return '이음챗 봇 알림이 증명 묶음을 안 봄'; if (!JUDGE_MORE_['창업감면']) return '판정 묶음 「창업감면」이 없음'; return ''; } },
    { 길: '기장 신고만·조정만·비영리·공익법인·인수인계·기장료(BookkeepCal.js·BookkeepMore.js) — 진행판 갈래별 줄 · 공익법인 의무 판정(판정 서버 「공익법인의무」) · 기장료 미수(고객관리 수금 기록과 맞댐) · 새해 일정 저절로(아침 브리핑)', fn: function () { if (typeof bkfee_calc_ !== 'function' || typeof bkfee_list_ !== 'function' || typeof bkfee_add_ !== 'function' || typeof bkx_judgeCharity_ !== 'function' || typeof bkcal_autoYear_ !== 'function') return '받칠 서버 함수가 없음'; var t = function (o, Y) { return bkcal_rules_(o, Y).items.map(function (x) { return x.tax + x.raw; }); }; var a = t({ entity: '개인사업자', kind: '신고만', vatType: '일반과세자', whtCycle: '매월', staff: '2', incomeFiling: '추계(단순경비율)' }, 2027); if (a.length !== 1 || a[0] !== '종합소득세 확정신고(+개인지방소득세)2027-05-31') return '신고만 거래처 줄이 어긋남: ' + a.join(','); var b = t({ entity: '비영리법인', publicInterest: '공익법인', fiscalEnd: '12' }, 2027); var need = ['기부금영수증 발급합계표 제출2027-06-30', '공익법인 결산서류등 공시2027-04-30', '공익법인 감사보고서 제출2027-04-30']; var miss = need.filter(function (n) { return b.indexOf(n) === -1; }); if (miss.length) return '비영리·공익법인 줄이 어긋남: ' + miss.join(','); if (t({ entity: '고유번호 단체' }, 2027).length || t({ entity: '고유번호 단체', kind: '비영리' }, 2027).indexOf('기부금영수증 발급합계표 제출2027-06-30') === -1) return '고유번호 단체 기부금영수증 줄이 어긋남(일반 단체는 없어야, 비영리 갈래는 있어야)'; var r = bkx_items_('기장 인수(선임)', { id: 'B-0001', entity: '영리법인' }, { date: '2026-12-01' }, null); if (!r.items || r.items.length !== 3 || r.items[0].raw !== '2026-12-15') return '기장 인수 줄이 어긋남'; var f = bkfee_calc_({ id: 'B-0001', name: '가', clientId: 'C1', feeMonthly: '100000', startDate: '2026-03-01' }, 2026, '2026-12-04', [{ 고객ID: 'C1', 날짜: '2026-05-10', 금액: 300000, 내용: '현금영수증' }, { 고객ID: 'C1', 날짜: '2026-06-10', 금액: 500000, 사건ID: 'X', 내용: '양도 신고' }]); if (!f || f.months !== 10 || f.owed !== 1000000 || f.received !== 300000 || f.unpaid !== 700000) return '기장료 미수 셈이 어긋남'; var j = judgeCharityAnnualDuty_({ 사업연도종료일: '2026-12-31', 종교사업: '아니오', 총자산: 300000000, 수입금액: 100000000, 출연재산가액: 0, 출연받음: '아니오', 직전총자산: 20000000000, 직전수입금액: 0, 직전출연재산가액: 0 }); if (j.기한 !== '2027-04-30' || j.의무[0].해당 !== '해당' || !/간편/.test(j.의무[0].방식) || j.의무[2].해당 !== '해당 없음' || j.의무[3].해당 !== '해당') return '공익법인 의무 판정이 어긋남: ' + j.표시; if (String(bkcal_brief_).indexOf('bkcal_autoYear_') === -1) return '아침 브리핑이 새해 일정을 안 만듦'; return ''; } },
    { 길: '기장 공익법인 의무 — job 쪽(판정 묶음 「공익법인의무」)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ return JUDGE_MORE_['공익법인의무'] ? '' : '판정 묶음 「공익법인의무」가 없음'; } },
    // [2026-12-04 위하고 심층] 위하고 순서표(BookkeepWehago.js)·결산 점검(BookkeepClose.js) — 계획서 docs/_기록/위하고_심층분석_계획서_20261204.html
    { 길: '넥스 → 위하고 쓰기(2단계) — 넥스 도구 wehago action=acctPlan(통장 미추천 줄·넣을 안) → 넥스 카드 wehago_acct → 세무사님 [실행] → 화면이 커넥터로 줄마다 계정 넣고 다시 읽어 확인(전표전송 안 함)', fn: function () { var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.wehago_acct; if (!sp || sp.gas !== 'client:wehagoAcct') return '넥스 카드 wehago_acct가 없거나 화면 길이 아님'; var pr = job_buildProposal_({ action: 'wehago_acct', params: { client: '시험', rows: [{ date: '20260123', title: '시험', amt: 1000, code: '817' }, { title: '코드 없음', code: '' }] } }); if (!pr || !pr.action || pr.action.gasAction !== 'client:wehagoAcct' || (pr.action.payload.rows || []).length !== 1) return '카드가 줄을 바르게 거르지 못함'; var no = job_buildProposal_({ action: 'wehago_acct', params: { client: '시험', rows: [{ title: 'x', code: '' }] } }); if (!no || !no.error) return '넣을 줄이 없는데 카드가 섬'; var bad = bkwt_nex_({ action: '전표전송' }); if (!bad || bad.ok !== false) return '넥스 도구가 읽기 아닌 동작을 받음'; return ''; } },
    { 길: '넥스 → 위하고 쓰기(2단계) — 기장 서버 쪽(넥스 위하고 도구 동작 목록)', fn: function () { return (typeof BKWT_OPS_ !== 'undefined' && BKWT_OPS_.indexOf('acctPlan') >= 0) ? '' : '넥스 위하고 도구에 acctPlan이 없음'; } },
    { 길: '넥스 → 위하고 전표전송(3단계 회계) — 넥스 카드 wehago_send → 세무사님 [실행] → 화면이 커넥터로 줄 체크·전표전송·확인 → 다시 읽어 확정인지 봄(넥스 도구로 바로 보내기는 거절)', fn: function () { var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.wehago_send; if (!sp || sp.gas !== 'client:wehagoSend') return '넥스 카드 wehago_send가 없거나 화면 길이 아님'; var pr = job_buildProposal_({ action: 'wehago_send', params: { client: '시험', sq: ['31', '31', 'x7'] } }); if (!pr || !pr.action || pr.action.gasAction !== 'client:wehagoSend' || (pr.action.payload.sq || []).join(',') !== '31,7') return '카드가 일련번호를 바르게 거르지 못함'; var no = job_buildProposal_({ action: 'wehago_send', params: { client: '시험', sq: [] } }); if (!no || !no.error) return '보낼 줄이 없는데 카드가 섬'; var many = []; for (var k = 0; k < 21; k++) many.push(String(k + 1)); var big = job_buildProposal_({ action: 'wehago_send', params: { client: '시험', sq: many } }); if (!big || !big.error) return '21줄을 한 번에 받음'; var bad = bkwt_nex_({ action: 'send', sq: ['31'] }); if (!bad || bad.ok !== false) return '넥스 도구가 바로 전표전송을 받음'; return ''; } },
    { 길: '넥스 → 위하고 직접 전표(3단계 회계) — 넥스 카드 wehago_jnl → 세무사님 [실행] → 화면이 커넥터로 일반전표입력 칸마다 넣고 다시 읽어 확인(차변 = 대변·보이는 달 같을 때만)', fn: function () { var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.wehago_jnl; if (!sp || sp.gas !== 'client:wehagoJnl') return '넥스 카드 wehago_jnl이 없거나 화면 길이 아님'; var ok1 = job_buildProposal_({ action: 'wehago_jnl', params: { client: '시험', ym: '2026-01', day: 30, lines: [{ side: '차변', code: '817', amt: 1000 }, { side: '대변', code: '101', amt: 1000 }] } }); if (!ok1 || !ok1.action || ok1.action.gasAction !== 'client:wehagoJnl' || (ok1.action.payload.lines || []).length !== 2) return '맞는 전표인데 카드가 안 섬'; var nb = job_buildProposal_({ action: 'wehago_jnl', params: { client: '시험', ym: '2026-01', day: 30, lines: [{ side: '차변', code: '817', amt: 1000 }, { side: '대변', code: '101', amt: 900 }] } }); if (!nb || !nb.error) return '차변·대변이 다른데 카드가 섬'; var nm = job_buildProposal_({ action: 'wehago_jnl', params: { client: '시험', day: 30, lines: [{ side: '차변', code: '817', amt: 1 }, { side: '대변', code: '101', amt: 1 }] } }); if (!nm || !nm.error) return '달 없이 카드가 섬'; var bad = bkwt_nex_({ action: 'jnl', day: 30 }); if (!bad || bad.ok !== false) return '넥스 도구가 바로 전표를 받음'; return ''; } },
    { 길: '진행판·넥스 → 위하고 부가세신고서 읽기(4단계) — 「위하고 신고서」 단추·넥스 wehago action=vat → 커넥터가 기간 골라 조회해 칸 읽음(저장·마감 안 누름) → 진행판 세액·넥스 계산 세액 맞대기', fn: function () { if (BKWT_OPS_.indexOf('vat') < 0) return '넥스 도구가 vat를 받지 않음'; var g = bkvat_whRange_('2026-1기(1~6월)'); if (!g || g.from !== '2026-01-01' || g.to !== '2026-06-30') return '진행판 기간 → 위하고 기간이 틀림'; var L = bkvat_whLines_([{ no: '9', code: '㉮', amt: 100, tax: 10 }, { no: '', code: '㉰', tax: 7 }, { no: '', code: '', label: '차가감납부할세액', tax: 6 }]); if (L.매출세액 !== 10 || L.납부세액 !== 7 || L.차가감납부할세액 !== 6) return '신고서 칸 읽기가 틀림'; if (typeof bkvat_whApi_ !== 'function') return '화면 입구 함수가 없음'; return ''; } },
    { 길: '진행판·넥스 → 위하고 법인세 세액조정계산서 읽기(6단계 조정) — 법인세 신고 줄 「위하고 신고서」·넥스 wehago action=corp → 커넥터가 법인조정 SCTP0102 서식 번호 101~155를 읽음(저장·마감 안 누름) → 진행판 세액(⑮⑤ 차감납부세액)·넥스 법인세 계산 맞대기', fn: function () { if (BKWT_OPS_.indexOf('corp') < 0) return '넥스 도구가 corp를 받지 않음'; var L = bkcorp_whLines_([{ no: '113', 값: -5 }, { no: '155', 값: -16940 }]); if (L.과세표준 !== -5 || L.차감납부세액 !== -16940) return '계산서 줄 → 요약이 틀림'; if (typeof bkcorp_whApi_ !== 'function') return '화면 입구 함수가 없음'; return ''; } },
    { 길: '진행판·텔레그램 → 위하고 제출·결산 승인 표(7단계 뒤쪽·6단계) — 세무사님 [신고]/[승인] → 승인 표(10분·한 번) → 커넥터가 bkwt_conn op=apv로 받아 간 뒤에만 efsubmit(홈택스 자동 전자신고·검증·제출)·closeadd·yearclose를 누름 → efres/clres로 진행판·텔레그램 / 넥스 도구엔 없음', fn: function () { if (typeof bkap_claim_ !== 'function' || typeof bkfile_approve_ !== 'function' || typeof bkclose_approve_ !== 'function') return '승인 표 함수가 없음'; if (['efsubmit', 'closeadd', 'yearclose'].some(function (o) { return BKWT_OPS_.indexOf(o) >= 0; })) return '넥스 위하고 도구가 제출·결산 누르기를 받음'; if (bkap_claim_('apNONE', 'efsubmit', 'x').ok) return '없는 승인 표를 내줌'; if (bkfile_result_({ step: '아무' }).ok) return '모르는 제출 단계를 받아들임'; if (bkclose_approve_({ op: 'efsubmit', key: '' }).ok) return '결산 승인이 다른 일을 받음'; return ''; } },
    { 길: '진행판 → 위하고 신고 준비·신고상태(7단계) — 신고 점검의 「신고 준비」는 커넥터 efile(부가·원천·종소·법인 전자신고 제작 창까지 열고 멈춤 — 비밀번호·제출·인증서 암호는 세무사님 손)·「신고상태 읽기」(부가세만 — 다른 화면엔 상태 칸 없음)는 커넥터 efstat → bkfile_state(제출확인이면 단계 신고) / 넥스 wehago action=efstat(읽기만)', fn: function () { if (typeof bkfile_state_ !== 'function') return '신고상태 적는 함수(bkfile_state_)가 없음'; if (BKWT_OPS_.indexOf('efstat') < 0) return '넥스 위하고 도구에 efstat가 없음'; if (BKWT_OPS_.indexOf('efile') >= 0) return '넥스 위하고 도구가 신고 준비(efile)를 받음 — 세무사님이 진행판에서 누르실 때만'; var r = bkfile_state_({ key: '', state: '아무글' }); if (r.ok) return '신고상태 글자가 아닌 것을 받아들임'; return ''; } },
    { 길: '진행판·넥스 → 신고 점검(7단계 신고) — 신고 줄 「신고 점검」·넥스 wehago action=filecheck → 위하고 신고서 읽음·마감·넥스 계산 맞대기·검토 칸·기한을 짚고 위하고 전자신고 화면 코드를 돌려줌(전자신고 제작·제출은 넥스가 안 누름) / 납부서 파일이 없으면 위하고 신고서 세액으로 납부 안내 글(bkdoc_pay_prep → 이음챗 글만)', fn: function () { if (typeof bkfile_check_ !== 'function' || typeof bkdoc_whPayText_ !== 'function') return '신고 점검·납부 안내 함수가 없음'; var r = bkdoc_whPayText_({ ceo: '홍' }, { name: '시험', period: '2026년 1기', tax: '부가가치세 확정신고', due: '2026-07-25', amt: '1000', read: '위하고 신고서(마감) 1,000원' }); if (!r.ok || r.text.indexOf('1,000원') < 0) return '납부 안내 글이 세액을 못 담음'; if (bkdoc_whPayText_({}, { amt: '0', read: '위하고 신고서(마감)', tax: '부가가치세' }).ok) return '낼 세액 0인데 안내 글을 만듦'; var bad = bkwt_nex_({ action: '전자신고' }); if (!bad || bad.ok !== false) return '넥스 도구가 신고 동작을 받음'; return ''; } },
    { 길: '진행판·넥스 → 위하고 종합소득세신고서 읽기(6단계 조정) — 종합소득세 확정신고 줄 「위하고 신고서」·넥스 wehago action=inc → 커넥터가 개인조정 SRTP0102 「종합소득세」 탭 소득세액의 계산을 읽음(저장·마감 안 누름) → 진행판 세액(신고기한내 납부할 세액)·넥스 종소세 계산 맞대기', fn: function () { if (BKWT_OPS_.indexOf('inc') < 0) return '넥스 도구가 inc를 받지 않음'; var L = bkinc_whLines_([{ label: '과세표준', 종합소득세: 100 }, { label: '신고기한내납부할세액(33-34+35-36)', 종합소득세: 7 }]); if (L.과세표준 !== 100 || L.신고기한내납부할세액 !== 7) return '신고서 줄 → 요약이 틀림'; if (typeof bkinc_whApi_ !== 'function') return '화면 입구 함수가 없음'; return ''; } },
    { 길: '진행판·넥스 → 위하고 원천세신고서 읽기(4단계) — 「위하고 신고서」 단추·넥스 wehago action=wht → 커넥터가 「신고리스트」에서 그 지급연월 신고서를 불러와 A01~A99 읽음(저장·마감 안 누름) → 진행판 세액(A99 납부 소득세)·넥스 계산 세액 맞대기', fn: function () { if (BKWT_OPS_.indexOf('wht') < 0) return '넥스 도구가 wht를 받지 않음'; if (bkwht_whPay_('2026-12월 지급분') !== '202612' || bkwht_whPay_('2026-상반기(1~6월) 지급분') !== '202606' || bkwht_whPay_('2025-하반기(7~12월) 지급분') !== '202512') return '진행판 기간 → 위하고 지급연월이 틀림'; if (typeof bkwht_whApi_ !== 'function') return '화면 입구 함수가 없음'; return ''; } },
    { 길: '진행판·넥스 → 위하고 급여자료 읽기(5단계) — 원천세 줄 「위하고 급여」 단추·넥스 wehago action=pay → 커넥터가 급여자료입력 귀속연월마다 사원별 지급·공제를 읽음(재계산·완료·엑셀 불러오기 안 누름) → 넥스 원천세 계산(사람별 급여대장)과 사람마다 맞대기 → 진행판 읽음·검토 칸', fn: function () { if (BKWT_OPS_.indexOf('pay') < 0) return '넥스 도구가 pay를 받지 않음'; if (typeof bkpay_whApi_ !== 'function' || typeof bkpay_whCompare_ !== 'function') return '맞대기 함수가 없음'; var c = bkpay_whCompare_([['', '갑', '', '', 0, 0, 1000, 45, 0, 0, 0, 0, 0, 0, 0]], { '202601': { emps: [{ 이름: '갑', 지급합계: 1000, 공제: [{ 항목: '국민연금', 금액: 47 }] }] }, '202602': { none: true, emps: [] } }); if (c.diffs.length !== 0 || c.none[0] !== '202602') return '맞대기 셈이 틀림(10원 미만 차이는 같음·급여 없는 달)'; var d = bkpay_whCompare_([['', '갑', '', '', 0, 0, 1000, 100, 0, 0, 0, 0, 0, 0, 0]], { '202601': { emps: [{ 이름: '갑', 지급합계: 1000, 공제: [{ 항목: '국민연금', 금액: 45 }] }] } }); if (d.diffs.length !== 1) return '10원 넘게 다른 것을 못 잡음'; return ''; } },
    { 길: '넥스 도구 「위하고」 1.9.0 — 화면 사전(app/wehago-screens.json) find·flow·account / 안쪽 탭·조회 조건 골라 읽기 / 대시보드 신고현황 → 아침 브리핑 / 수임처관리 칸 → 대장 빈칸(잠정)', fn: function () { if (typeof bkwt_findDict_ !== 'function' || typeof bkwt_flow_ !== 'function' || typeof bkwt_acct_ !== 'function' || typeof bkwt_dashSave_ !== 'function' || typeof bkwt_agentMap_ !== 'function' || typeof bkwt_conds_ !== 'function') return '1.9.0 서버 함수가 없음(WehagoTool.js)'; if (BKWT_OPS_.indexOf('dash') < 0 || BKWT_OPS_.indexOf('agent') < 0) return '커넥터에 맡길 동작 목록에 dash·agent가 없음'; var m = bkwt_agentMap_({ 기본정보: [['대표자 이름', '홍길동'], ['업태/업종', '서비스 / 자문']], 수임정보관리: [['기장대행료', '110,000 원'], ['수임 일자', '2026.01.02']] }).fill; if (m.ceo !== '홍길동' || m.feeMonthly !== '110000' || m.startDate !== '2026-01-02' || m.bizItem !== '자문') return '수임처관리 칸을 대장 칸으로 옮기는 셈이 어긋남'; var c = bkwt_conds_({ 전표상태: '미추천', 빈: '' }); if (!c || c.전표상태 !== '미추천' || c.빈 != null) return '조회 조건 다듬기가 어긋남'; var d; try { d = bkwt_dict_(); } catch (e) { return '화면 사전을 읽지 못함 — ' + (e && e.message); } if (!d || !d.screens || d.screens.length < 800 || !d.flows || !d.accounts) return '화면 사전이 비었거나 모자람'; var fd = bkwt_find_('통장'); if (!fd || !fd.ok || !fd.screens.some(function (x) { return x.code === 'SAAC0107'; })) return 'find가 화면 사전에서 통장 화면을 못 찾음'; return ''; } },
    { 길: '넥스 도구 「위하고」 1단계(읽기) — 진행판 「위하고 읽기」·「열기」/넥스 도구 wehago → (넥스 창 또는 직통) NX 커넥터 1.8.0 → 위하고 화면(표 속 줄 포함) → 대장 「위하고 미처리」 칸·「위하고 기록」 탭', fn: function () { if (typeof bkwt_save_ !== 'function' || typeof bkwt_nex_ !== 'function' || typeof bkwt_done_ !== 'function' || typeof bkwt_pending_ !== 'function') return '위하고 도구 서버 함수가 없음(WehagoTool.js)'; if (BK_KEYS_.indexOf('wehagoPending') < 0) return '거래처 대장에 「위하고 미처리」 칸이 없음'; var st = bkwt_nex_({ action: 'status' }); if (!st || st.ok !== true) return '위하고 도구 status가 답하지 않음'; var bad = bkwt_nex_({ action: '전표전송' }); if (!bad || bad.ok !== false) return '1단계인데 읽기 아닌 동작을 받음'; if (typeof bkwt_conn_ !== 'function' || typeof bkwt_key_ !== 'function' || typeof bkwt_pendingForScreen_ !== 'function') return '커넥터 직통 함수가 없음'; if (typeof bkwt_autoDue_ !== 'function' || typeof bkwt_autoDone_ !== 'function' || typeof bkwt_brief_ !== 'function') return '저절로 읽기 함수가 없음'; if (typeof bkwt_export_ !== 'function' || typeof bkwt_adopt_ !== 'function' || typeof bkwt_menuSave_ !== 'function' || typeof bkwt_fit_ !== 'function') return '표 꺼내기·대장에 올리기·화면 목록 함수가 없음'; var fd = bkwt_nex_({ action: 'find', q: '통장' }); if (!fd || fd.ok !== true || !(fd.screens || []).some(function (x) { return x.code === 'SAAC0107'; })) return '화면 찾기(find)가 통장 화면을 못 찾음'; var ex0 = bkwt_export_({ name: '', grids: [] }); if (!ex0 || ex0.ok !== false) return '빈 표를 저장하려 함'; var ck = bkwt_conn_({ ckey: 'whk_' + new Array(60).join('x'), op: 'poll', quick: 1 }); if (!ck || ck.ok !== false) return '커넥터 직통 입구가 틀린 열쇠를 받아 줌'; if (typeof ai_tools_ === 'function') { /* 도구 목록 검문은 tools/nex-tool-check.js */ } return ''; } },
    { 길: '기장 위하고 순서표·결산 점검 — 진행판 「순서」 → 단계 표시 → 「위하고 순서」 칸·단계 위하고 입력 / 「결산 점검」 → 기간 폴더 합계잔액시산표 → 점검·결산점검_기간.json·답하실 것', fn: function () { if (typeof bkwh_flow_ !== 'function' || typeof bkwh_step_ !== 'function' || typeof bkwh_readyList_ !== 'function' || typeof bktb_scan_ !== 'function' || typeof bktb_parse_ !== 'function' || typeof bktb_check_ !== 'function') return '받칠 서버 함수(BookkeepWehago.js·BookkeepClose.js)가 없음'; if (BKCAL_KEYS_.indexOf('steps') === -1 || BKCAL_KEYS_.indexOf('close') === -1 || BKCAL_KEYS_.length !== BKCAL_HEAD_.length) return '진행판에 위하고 순서·결산 점검 칸이 없거나 머리줄과 수가 다름'; if (bkwh_kind_('부가가치세 확정신고') !== 'vat' || bkwh_kind_('종합소득세 확정신고(+개인지방소득세)') !== 'inc' || bkwh_kind_('부가가치세 예정고지 납부(고지서)') !== '') return '신고 → 순서표 갈래가 틀림'; var tb = bktb_parse_('합계잔액시산표\n1,000,000 현금 3,000,000 2,000,000\n40,000,000 40,000,000 차량운반구'); var it = bktb_check_(tb, { entity: '영리법인' }, null).map(function (x) { return x.t; }).join('|'); if (!/현금 잔액이 마이너스/.test(it) || !/감가상각비가 없습니다/.test(it)) return '결산 점검이 마이너스 현금·감가상각 누락을 못 짚음'; if (typeof bktb_autoIfNew_ !== 'function' || String(bkdoc_tick_).indexOf('bktb_autoIfNew_') === -1) return '1분 틱이 새 시산표로 결산 점검을 안 부름'; /* [2026-12-09 위하고 3단계] 화면이 위하고에서 바로 읽은 시산표 줄 */ if (typeof bktb_fromWh_ !== 'function' || String(bktb_scan_).indexOf('bktb_fromWh_') === -1) return '결산 점검이 위하고에서 읽은 시산표를 못 받음'; var wt = bktb_fromWh_({ rows: [{ cd_acctit: '', nm_name: '◀유동자산▶', llp: 9 }, { cd_acctit: '10100', nm_name: '현  금', llp: 1000, l_prc: 1500, r_prc: 500, rrp: 0 }, { cd_acctit: '33100', nm_name: '자 본 금', llp: 0, l_prc: 0, r_prc: 1000, rrp: 1000 }], conds: [{ label: '기간', value: '2026.12.09' }] }); if (wt.accounts.length !== 2 || wt.accounts[0].name !== '현금' || wt.total.dBal !== wt.total.cBal || wt.period !== '~2026-12-09') return '위하고 시산표 줄을 바르게 못 바꿈'; return ''; } },
    // [2026-12-11 홈택스 2단계] 세무사님 「별도서버 승인」 → 「홈택스관련만 모두 진행하라」 — 넥스 도구 hometax → job HtxJob.js → 세무관청 서버(gs-gov) 일감 → NX 커넥터 1.10.0 직통 → 세무사님이 로그인해 두신 홈택스 탭
    { 길: '넥스 도구 「홈택스」 — 넥스 hometax(status·find·menus·open·read) → job HtxJob.js → 세무관청 서버 일감(htx_put_·htx_wait_) → NX 커넥터 1.10.0 직통(htx_conn) → 홈택스 탭 읽기 / 다 등급은 넥스 카드 hometax_press → 세무사님 [실행] → 승인 표(10분·한 번) → 커넥터가 표를 다시 확인한 뒤 그 단추 한 번', fn: function () {
      if (typeof htx_nex_ !== 'function' || typeof govLinkEntry_ !== 'function' || typeof htx_pressApproved_ !== 'function') return 'HtxJob.js 함수가 없음';
      if (!JOB_AI_TOOLS_.some(function (t) { return t.name === 'hometax'; })) return '넥스 도구 목록에 hometax가 없음';
      var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.hometax_press; if (!sp || sp.gas !== 'htx_press' || HTX_ACTIONS_.indexOf('htx_press') < 0) return '넥스 카드 hometax_press → htx_press 길이 끊김';
      if (htx_nex_({ action: 'press' }).ok !== false) return '넥스 도구가 다 등급 단추를 바로 누름(카드를 거쳐야 함)';
      if (HTX_ACTIONS_.indexOf('htx_clients') < 0 || typeof htx_clients_ !== 'function') return '넥스 창 /수임납세자 → htx_clients 길이 끊김(셀프개선 S-0149)';
      if (!GOV_SERVER_URL_) return '세무관청 서버 주소가 없음 — 편집기 첫 배포 뒤 HtxJob.js GOV_SERVER_URL_에 넣을 것';
      var v; try { v = govRemote_('__ver', []); } catch (e) { return e.message; }
      return v ? '' : '세무관청 서버가 판을 돌려주지 않음';
    } },
    // [2026-12-11 양도코리아] 세무사님 「별도서버에 구축하라」 — 넥스 도구 yangdo_korea → job YdkJob.js → 양도코리아 서버(gs-ydk) 일감 → 사무실 PC 손 프로그램(ydk_take/ydk_give) → 양도코리아 창 읽기(읽기만)
    // [2026-12-25 바깥 프로그램 넥스 실무] 세무사님 「넥스가 실제로 업무를 수행함에 있어 이 바깥프로그램들을 능수능란하게 사용할 수 있도록」 — 옆 창 대화만이 아니라 사건 지휘·사건 대화·이어 하기에도 네 도구가 같은 함수로
    { 길: '사건 지휘·사건 대화에도 바깥 프로그램 네 도구(위하고·양도코리아·홈택스·위택스 — caseProcAiLiveTools_ → caseProcAiLiveExec_ → nxOutProgRun_ → bkwt_nex_·ydk_nex_·htx_nex_·wtx_nex_)', fn: function () {
      if (typeof caseProcAiLiveTools_ !== 'function' || typeof nxOutProgRun_ !== 'function' || typeof NX_OUT_PROG_TOOLS_ === 'undefined') return '사건 지휘 바깥 도구 함수가 이 판에 없음';
      var names = caseProcAiLiveTools_().map(function (t) { return t.name; });
      var miss = NX_OUT_PROG_TOOLS_.filter(function (n) { return names.indexOf(n) === -1; }); if (miss.length) return '사건 지휘 도구 목록에 없음: ' + miss.join(', ');
      if (typeof NR_READ_TOOLS_ !== 'undefined' && NX_OUT_PROG_TOOLS_.some(function (n) { return NR_READ_TOOLS_.test(n); })) return '밤 넥스(읽기만)에 바깥 프로그램 도구가 섞임';
      var r = JSON.parse(nxOutProgRun_('yangdo_korea', { action: 'click' })); if (r.ok !== false) return '사건 지휘 양도코리아가 모르는 동작을 받음';
      return '';
    } },
    { 길: '신고 사건 차례표(세무사님 12-24 「갑 사건 처리하자」 — 넥스 filing_chain → FilingChain.js nxfc_ → 계산 저장본·보고서 폴더·_신고제출 판정 / 바깥 차례는 넥스 mark)', fn: function () {
      if (typeof nxfc_ !== 'function' || typeof nxfcStatus_ !== 'function' || typeof NXFC_STEPS_ === 'undefined') return '신고 차례표 함수가 이 판에 없음';
      if (NXFC_STEPS_.length !== 7) return '신고 차례가 일곱이 아님: ' + NXFC_STEPS_.length;
      if (typeof caseProcAiLiveTools_ === 'function' && caseProcAiLiveTools_().map(function (t) { return t.name; }).indexOf('filing_chain') === -1) return '사건 지휘 도구 목록에 filing_chain 없음';
      if (typeof JOB_AI_TOOLS_ !== 'undefined' && !JOB_AI_TOOLS_.some(function (t) { return t.name === 'filing_chain'; })) return '옆 창 넥스 도구 목록에 filing_chain 없음';
      if (nxfc_({}).ok !== false) return '사건 번호 없이 받음';
      if (nxfc_({ caseId: 'x', action: 'mark', step: 'zzz' }).ok !== false) return '모르는 차례를 받음';
      if (nxfc_({ caseId: 'x', action: 'press' }).ok !== false) return '모르는 동작을 받음';
      return '';
    } },
    { 길: '넥스 도구 「양도코리아」 — 넥스 yangdo_korea(읽기·켜기·누르기·칸 넣기·고르기·글쇠) → job YdkJob.js → 양도코리아 서버 일감(ydk_put_·ydk_wait_) → PC 손 프로그램(ydk_take/ydk_give) → 양도코리아 창 / 마감·전자신고 파일·지우기는 카드 yangdo_press → 세무사님 [실행] → ydk_press', fn: function () {
      if (typeof ydk_nex_ !== 'function' || typeof ydkLinkEntry_ !== 'function') return 'YdkJob.js 함수가 없음';
      if (!JOB_AI_TOOLS_.some(function (t) { return t.name === 'yangdo_korea'; })) return '넥스 도구 목록에 yangdo_korea가 없음';
      if (ydk_nex_({ action: 'click' }).ok !== false) return '넥스 도구가 모르는 동작을 받음';
      var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.yangdo_press; if (!sp || sp.gas !== 'ydk_press' || typeof YDK_ACTIONS_ === 'undefined' || YDK_ACTIONS_.indexOf('ydk_press') < 0 || typeof ydk_pressApproved_ !== 'function') return '넥스 카드 yangdo_press → ydk_press 길이 끊김';
      if (!YDK_SERVER_URL_) return '양도코리아 서버 주소가 없음 — 편집기 첫 배포 뒤 YdkJob.js YDK_SERVER_URL_에 넣을 것';
      var v; try { v = ydkRemote_('__ver', []); } catch (e) { return e.message; }
      return v ? '' : '양도코리아 서버가 판을 돌려주지 않음';
    } },
    { 길: '넥스 도구 「위택스」 — 넥스 wetax(status·find·menus·open·read·fill) → job HtxJob.js wtx_nex_ → 세무관청 서버 WetaxGov.js 일감(홈택스와 같은 줄, site:wetax) → NX 커넥터 1.11.0 직통(htx_conn → wetax-bg.js) → 위택스 탭 / 다 등급은 넥스 카드 wetax_press → 세무사님 [실행] → 승인 표(10분·한 번) → 커넥터가 표·화면 주소를 다시 확인한 뒤 그 단추 한 번', fn: function () {
      if (typeof wtx_nex_ !== 'function' || typeof wtx_pressApproved_ !== 'function') return 'HtxJob.js 위택스 함수가 없음';
      if (!JOB_AI_TOOLS_.some(function (t) { return t.name === 'wetax'; })) return '넥스 도구 목록에 wetax가 없음';
      var sp = (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined') && JOB_PROPOSE_ACTIONS_.wetax_press; if (!sp || sp.gas !== 'wtx_press' || HTX_ACTIONS_.indexOf('wtx_press') < 0) return '넥스 카드 wetax_press → wtx_press 길이 끊김';
      if (wtx_nex_({ action: 'press' }).ok !== false) return '넥스 도구가 위택스 다 등급 단추를 바로 누름(카드를 거쳐야 함)';
      if (!GOV_SERVER_URL_) return '세무관청 서버 주소가 없음';
      var st; try { st = govRemote_('wtx_status_', []); } catch (e) { return e.message; }
      return st && st.ok ? '' : '세무관청 서버에 위택스 갈래가 없음(gs-gov 올리기 전)';
    } },
    { 길: 'NX 커넥터 직통 → 기장 서버 바로(1.9.64~) — 커넥터가 job 서버를 거치지 않고 기장 서버 { action:bkwt_conn }로 일감을 묻는다', fn: function () { /* [2026-12-10] job 쪽 몫 — 기장 서버가 그 입구를 받는지(틀린 열쇠면 rekey로 거절해야 함) */ if (typeof BK_SERVER_URL_ !== 'string' || !/^https:\/\/script\.google\.com\//.test(BK_SERVER_URL_)) return '기장 서버 주소가 없음'; var r = null; try { r = JSON.parse(UrlFetchApp.fetch(BK_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ action: 'bkwt_conn', ckey: 'seamcheck_wrong_key_00000000000000000000000000', op: 'poll', quick: 1 }), muteHttpExceptions: true, followRedirects: true }).getContentText()); } catch (e) { return '기장 서버가 답하지 않음: ' + String(e && e.message || e).slice(0, 80); } if (r && r.error === '허용되지 않은 요청입니다.') return '기장 서버가 커넥터 직통 입구를 모름(기장 서버 새 판 올리기 전) — 커넥터는 job 서버로 돌아가 일은 됨'; if (!r || r.ok !== false || !r.rekey) return '기장 서버가 틀린 열쇠를 거절하지 않음'; return ''; } },
    { 길: '위하고 도우미 — 넥스 job_lookup wehago·화면 「위하고 도우미」·순서표 단계 도움말 → app/wehago-kb.json(위하고 공식 FAQ) / 밤 감시 → 위하고 새 공지 → 아침 브리핑 📒 기장', fn: function () { if (typeof wkbNexLookup_ !== 'function' || typeof wkbSearch_ !== 'function' || typeof envWatchWehago_ !== 'function' || typeof wkbBriefLines_ !== 'function') return '받칠 서버 함수(WehagoKb.js)가 없음'; var kb = { 글: [{ i: '1', h: 'T', g: '부가가치세 FAQ', t: '[변환오류] [신용카드매출전표등수령명세서] 레코드길이 오류', a: '첨부 서식을 다시 마감', d: '2026-01-01' }, { i: '2', h: 'T', g: '급여관리 FAQ', t: '[사용방법] [급여자료입력] 엑셀업로드', a: '엑셀불러오기', d: '2026-01-01' }] }; var h = wkbSearch_(kb, '신용카드매출전표등수령명세서 레코드길이 오류입니다'); if (!h.length || h[0].i !== '1') return '찾는 셈이 맞는 글을 맨 위에 못 올림'; return true; } },
    { 길: '위하고 도우미 — job 쪽(넥스 job_lookup kind wehago)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ return String(((JOB_AI_TOOLS_.filter(function (t) { return t.name === 'job_lookup'; })[0] || {}).input_schema || { properties: { kind: {} } }).properties.kind.enum) /* 12-17 첫 칸이 screen_action이 되어 [0]이 엉뚱한 도구를 봄 — 이름으로 찾음 */.indexOf('wehago') === -1 ? 'job_lookup kind에 wehago가 없음' : ''; } },
    { 길: '기장 위하고 엑셀·나온 서류 읽기 — 진행판 기간 폴더 → 금융거래 서버 위하고_ 엑셀 / 1분 틱 서류 읽기 → 단계·세액·검토 알림 / 납부서 보내기', fn: function () { if (typeof bkdoc_parse_ !== 'function' || typeof bkdoc_scan_ !== 'function' || typeof bkdoc_payPrep_ !== 'function' || typeof bkdoc_tick_ !== 'function') return '서류 읽기 함수(BookkeepDocs.js)가 이 판에 없음'; if (BKCAL_KEYS_.indexOf('fid') === -1 || BKCAL_KEYS_.length !== BKCAL_HEAD_.length) return '진행판 칸(기간 폴더·세액·읽은 서류)이 없거나 머리줄과 수가 다름'; var p = bkdoc_parse_('■ 국세징수법 시행규칙[별지 제1호서식] 영수증서(납세자용)\n세목명\n납부금액\n부가가치세\n1,234,500\n계\n1,234,500\n납부기한 2027년 01월 25일', 'x.pdf'); if (p.kind !== '납부서' || p.amount !== 1234500 || p.due !== '2027-01-25' || p.tax !== '부가가치세') return '국세 납부서 읽기가 어긋남: ' + JSON.stringify(p); if (!bkdoc_sameTax_('근로소득세(갑)', '원천세 신고·납부') || bkdoc_sameTax_('부가가치세', '원천세 신고·납부')) return '서류 세목 ↔ 진행판 신고 맞대기가 어긋남'; if (String(bkTick_).indexOf('bkdoc_tick_') === -1) return '기장 서버 5분 예약이 기장 서류 읽기를 안 부름'; if (String(bkdoc_save_).indexOf('awNoticeAdd_') === -1) return '검토 알림이 답하실 것으로 안 감'; return ''; } },
    { 길: '기장 대장 밤 사업자 상태·이음챗 사업자등록증 → 대장 빈칸 잠정(Bookkeep.js) — 새벽 2시 묶음 → 국세청 상태 → 바뀌면 답하실 것 / 이음챗 올림 → 줄 → 1분 틱 글자 읽기 → 빈칸만 채움·메모 잠정', fn: function () { if (typeof bk_nightStatus_ !== 'function' || typeof bk_regParse_ !== 'function' || typeof bk_regTick_ !== 'function' || typeof bk_regQueue_ !== 'function') return '받칠 함수(Bookkeep.js)가 이 판에 없음'; if (String(bkNight_).indexOf('bk_nightStatus_') === -1) return '기장 서버 새벽 예약이 사업자 상태 확인을 안 부름'; if (String(bkTick_).indexOf('bk_regTick_') === -1) return '기장 서버 5분 예약이 대장 서류 읽기를 안 부름'; var p = bk_regParse_('사 업 자 등 록 증 (일반과세자) 등록번호 : 123-45-67890 상 호 : 가나상사 성 명 : 홍길동 개업연월일 : 2020 년 03 월 02 일 생년월일 : 1970 년 01 월 01 일 사업장 소재지 : 서울특별시 중구 세종대로 1 사업의 종류 : 업태 도소매 종목 문구 발급사유 : 신규'); if (p.kind !== '사업자등록증' || p.fields.bno !== '123-45-67890' || p.fields.name !== '가나상사' || p.fields.ceo !== '홍길동' || p.fields.openDate !== '2020-03-02' || p.fields.vatType !== '일반과세자' || p.fields.bizItem !== '문구') return '사업자등록증 읽기가 어긋남: ' + JSON.stringify(p.fields); return ''; } },
    { 길: '기장 대장 서류 — job 쪽(이음챗 올림 → 대장 서류 줄)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ return String(eumUpload_).indexOf('bk_regQueue_') === -1 ? '이음챗 올림이 대장 서류 줄에 안 넣음' : ''; } },
    // [2026-12-03 기장·조정 B 부가가치세] 화면 「세액계산」(앱에 끼운 엔진)과 넥스 biz_vat_calc(금융 서버 같은 엔진) → 진행판 「계산 세액」·기간 폴더 → 위하고 서류 세액과 맞대기
    { 길: '부가세 계산 — 화면 세액계산·넥스 biz_vat_calc → 금융 서버 엔진(BizVat.js) → 진행판 계산 세액·위하고 서류와 맞대기', fn: function () { if (typeof bkvat_save_ !== 'function' || typeof bkvat_load_ !== 'function' || typeof bkvat_compare_ !== 'function' || typeof bkvat_nexCalc_ !== 'function') return '받칠 서버 함수(BizVatJob.js)가 없음'; if (BKCAL_KEYS_.indexOf('calc') === -1 || BKCAL_KEYS_.length !== BKCAL_HEAD_.length) return '진행판 「계산 세액」 칸이 없거나 머리줄과 수가 다름'; var r = finProxyCall_('fin_biz_vat', { input: { 갈래: '간이', 기간: { 구분: '확정', 연: 2026 }, 업종: [{ 갈래: '소매', 공급대가: 60000000 }] } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.납부세액 === 900000 ? '' : '엔진 답이 다름(간이 소매 6천만 → 90만 기대, 받은 ' + (r.요약 && r.요약.납부세액) + ')'; } },
    { 길: '부가세 계산 — job 쪽(넥스 biz_vat_calc·job_lookup bookkeep)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ if (chatTools().indexOf('biz_vat_calc') === -1) return '대화창 도구에 biz_vat_calc 없음'; if (lookupKinds().indexOf('bookkeep') === -1) return 'job_lookup에 bookkeep 없음'; return typeof bkvat_nexCalc_ === 'function' ? '' : 'job에 남은 부가세 넥스 계산 도구가 없음'; } },
    { 길: '종합소득세 계산 — 화면 세액계산(종합소득세)·넥스 biz_inc_calc → 금융 서버 엔진(BizInc.js) → 진행판 계산 세액·위하고 서류와 맞대기', fn: function () { if (chatTools().indexOf('biz_inc_calc') === -1) return '대화창 도구에 biz_inc_calc 없음'; if (typeof bkinc_nexCalc_ !== 'function') return '받칠 서버 함수 bkinc_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_inc', { input: { 사업자: { 기장의무: '복식부기' }, 소득: { 사업: { 총수입금액: 100000000, 필요경비: 60000000 } }, 공제: { 연금보험료: 2000000 } } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.산출세액 === 4215000 ? '' : '엔진 답이 다름(사업소득 4천만·공제 350만 → 산출 4,215,000 기대, 받은 ' + (r.요약 && r.요약.산출세액) + ')'; } },
    { 길: '법인세 계산 — 화면 세액계산(법인세)·넥스 biz_corp_calc → 금융 서버 엔진(BizCorp.js) → 진행판 계산 세액·위하고 서류와 맞대기', fn: function () { if (chatTools().indexOf('biz_corp_calc') === -1) return '대화창 도구에 biz_corp_calc 없음'; if (typeof bkcorp_nexCalc_ !== 'function') return '받칠 서버 함수 bkcorp_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_corp', { input: { 기간: { 개시일: '2026-01-01', 종료일: '2026-12-31' }, 소득: { 당기순손익: 300000000 } } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.산출세액 === 40000000 ? '' : '엔진 답이 다름(2026 시작 과세표준 3억 → 산출 4천만 기대, 받은 ' + (r.요약 && r.요약.산출세액) + ')'; } },
    { 길: '원천세 계산 — 화면 세액계산(원천세)·넥스 biz_wht_calc → 금융 서버 엔진(BizWht.js — 별지 제21호·근로 간이세액표) → 진행판 계산 세액·위하고 서류와 맞대기', fn: function () { if (chatTools().indexOf('biz_wht_calc') === -1) return '대화창 도구에 biz_wht_calc 없음'; if (typeof bkwht_nexCalc_ !== 'function') return '받칠 서버 함수 bkwht_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_wht', { input: { 기간: { 지급연월: '2026-11' }, 사업: [{ 지급액: 1000000 }], 퇴직: [{ 퇴직급여: 50000000, 근속연수: 10 }] } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.낼세액 === 710000 ? '' : '엔진 답이 다름(사업 100만 3% + 퇴직 5천만·10년 68만 → 71만 기대, 받은 ' + (r.요약 && r.요약.낼세액) + ')'; } },
    { 길: '4대보험 계산 — 화면 세액계산(원천세 › 4대보험)·넥스 biz_ins_calc → 금융 서버 엔진(BizIns.js — 국민연금·건강·장기요양·고용·산재)', fn: function () { if (chatTools().indexOf('biz_ins_calc') === -1) return '대화창 도구에 biz_ins_calc 없음'; if (typeof bkins_nexCalc_ !== 'function') return '받칠 서버 함수 bkins_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_ins', { input: { 연도: 2026, 월: 12, 사업장: { 산재율: 7 }, 직원: [{ 이름: '점검', 월보수: 3000000, 비과세: 200000 }] } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.본인부담 === 272080 ? '' : '엔진 답이 다름(보수 280만 → 근로자 몫 272,080 기대, 받은 ' + (r.요약 && r.요약.본인부담) + ')'; } },
    { 길: '넥스 → 종부 합산배제 판정(임대주택 시행령 §3①·② · 사원용주택등 §4①1·2·4호 — 판정 서버 「종부합산배제」)', fn: function () { try { var f = JUDGE_MORE_['종부합산배제']; if (!f) return '판정 묶음 「종부합산배제」가 없음'; var B = { 연도: 2026, 사업자등록: '예', 임대사업자등록: '예', 임대중: '예', 임대개시일: '2021-03-01', 수도권: '예', 임대료증가율: 5, 조정대상지역: '아니오', 아파트: '아니오' }; var a = f(Object.assign({}, B, { 유형: '장기일반매입', 공시가격: 550000000 })), b = f(Object.assign({}, B, { 유형: '장기일반매입', 공시가격: 650000000 })), c = f(Object.assign({}, B, { 유형: '장기일반매입', 공시가격: 550000000, 증가율어긴연도: 2025 })); return a && a.합산배제 === true && b && b.합산배제 === false && c && c.합산배제 === false ? '' : '판정이 기대와 다름(6억 이하 됨·6억 넘음 안 됨·전해 증가율 어김 안 됨)'; } catch (e) { return '오류: ' + e.message; } } },
    { 길: '넥스 → 종부 주택 특례 판정(1세대1주택 특례 §8④·세율 주택 수 제외 시행령 §4의3③3호 — 판정 서버 「종부주택」)', fn: function () { try { var f = JUDGE_MORE_['종부주택']; if (!f) return '판정 묶음 「종부주택」이 없음'; var a = f({ 갈래: '상속주택', 연도: 2026, 상속개시일: '2022-03-01' }), b = f({ 갈래: '일시적2주택', 연도: 2026, 종전1주택: '예', 신규취득일: '2024-05-01', 종전조정: '예', 신규조정: '예', 공고전계약: '아니오' }), c = f({ 갈래: '준공후미분양', 취득일: '2025-06-01', 전용면적: 84, 취득가액: 700000000, 수도권: '아니오', 미분양확인: '예' }); var ok = a && a.일세대특례 === true && a.세율주택수제외 === true && b && b.일세대특례 === false && c && c.세율주택수제외 === true; return ok ? '' : '판정이 기대와 다름: ' + [a && a.표시, b && b.표시, c && c.표시].join(' / '); } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    { 길: '세무조정 한도 — 화면 세액계산(세무조정 한도)·넥스 biz_adj_calc → 금융 서버 엔진(BizAdj.js — 별지 23호(갑)·21호·29호)', fn: function () { if (chatTools().indexOf('biz_adj_calc') === -1) return '대화창 도구에 biz_adj_calc 없음'; if (typeof bkadj_nexCalc_ !== 'function') return '받칠 서버 함수 bkadj_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_adj', { input: { 기업업무추진비: { 개시일: '2026-01-01', 종료일: '2026-12-31', 중소기업: true, 해당금액: 50000000, 신용카드미사용: 1000000, 총수입금액: 12000000000, 일반수입금액: 11000000000, 문화지출: 5000000 } } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); var c = r.기업업무추진비 && r.기업업무추진비.칸; return c && c['⑮'] === 73200000 ? '' : '엔진 답이 다름(중소 법인 수입 120억 → 한도 합계 73,200,000 기대, 받은 ' + (c && c['⑮']) + ')'; } },
    { 길: '종합부동산세 계산 — 화면 세액계산(종합부동산세)·넥스 biz_jong_calc → 금융 서버 엔진(BizJong.js — 서식 31·35호)', fn: function () { if (chatTools().indexOf('biz_jong_calc') === -1) return '대화창 도구에 biz_jong_calc 없음'; if (typeof bkjong_nexCalc_ !== 'function') return '받칠 서버 함수 bkjong_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_jong', { input: { 연도: 2026, 납세자: '개인', 주택: [{ 공시가격: 1000000000, 재산세부과액: 1770000 }, { 공시가격: 800000000, 재산세부과액: 1290000 }] } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.합계 && r.합계.결정세액 === 2105269 ? '' : '엔진 답이 다름(2주택 18억 → 결정세액 2,105,269 기대, 받은 ' + (r.합계 && r.합계.결정세액) + ')'; } },
    { 길: '종부 사건 세목 — 작업관리 세목 「종부」·법정일(신고 12월 15일·합산배제·특례신청 9월 30일)·계산 저장(사건 「계산」 탭 → 세액계산 종부·넥스 biz_jong_calc caseId → 세액계산결과)', fn: function () { if (WORK_SEMOK_LABELS_.jong !== '종부') return '작업관리 세목 이름표에 jong 없음'; if (!WORK_EVIDENCE_TEMPLATES_.jong) return '받을 증빙 틀에 jong 없음'; var a = work_calcDeadline_('jong', '신고', '2026-06-01'), b = work_calcDeadline_('jong', '합산배제·특례신청', '2026-06-01'), c = work_calcDeadline_('jong', '신고', '2024-06-01'); if (a !== '2026-12-15' || b !== '2026-09-30' || c !== '2024-12-16') return '종부 법정일이 다름: 신고 ' + a + ' · 신청 ' + b + ' · 2024 신고(일요일 → 월) ' + c; if (work_calcDeadline_('jong', '자문', '2026-06-01') !== '') return '종부 자문에 법정일이 생김(처리시한 직접이어야)'; if (work_semokAlias_('종합부동산세') !== 'jong') return '한글 세목 「종합부동산세」가 jong으로 안 바뀜'; if (typeof bkjong_caseSave_ !== 'function') return '받칠 서버 함수 bkjong_caseSave_(BizVatJob.js)가 없음'; if (chatTools().indexOf('biz_jong_calc') === -1) return '대화창 도구에 biz_jong_calc 없음'; return ''; } },
    { 길: '사건 법정일 — 토·일·공휴일이면 다음 날(국세기본법 §5①)·경정청구 3개월(§45의2① 단서·②) → 처리개요·사건 목록·넥스 기한 안내', fn: function () { var a = work_calcDeadline_('transfer', '신고', '2026-11-10'), b = work_calcDeadline_('objection', '이의신청', '2026-10-12'), c = work_calcDeadline_('objection', '경정청구', '2024-05-31', { 처분통지일: '2026-10-20' }), n = work_deadlineNote_({ 세목: 'objection', 업무유형: '경정청구', 상태: '진행', 기준일: '2024-05-31', 법정일: '2029-05-31', 사건개요: {} }); if (a !== '2027-02-01' || b !== '2027-01-11' || c !== '2027-01-20') return '법정일이 다름: 양도 ' + a + '(2027-02-01 기대) · 이의신청 ' + b + '(2027-01-11) · 경정청구 ' + c + '(2027-01-20)'; return /3개월 기한이 먼저/.test(n) ? '' : '경정청구에 3개월 기한 안내가 없음'; } },
    { 길: '부가·종소·법인 사건 세목 — 작업관리 세목 「부가」「종소」「법인」·법정일·계산 저장(사건 「계산」 탭 → 부가세·종합소득세·법인세 계산기·넥스 biz_vat_calc/biz_inc_calc/biz_corp_calc caseId → 세액계산결과)', fn: function () { var bad = ['vat', 'income', 'corp'].filter(function (k) { return !WORK_SEMOK_LABELS_[k] || !WORK_EVIDENCE_TEMPLATES_[k] || !WORK_BIZ_SEMOK_[k]; }); if (bad.length) return '작업관리 세목 표·받을 증빙 틀에 없음: ' + bad.join(', '); var a = work_calcDeadline_('vat', '신고', '2026-06-30'), b = work_calcDeadline_('income', '신고', '2026-12-31'), c = work_calcDeadline_('corp', '신고', '2026-12-31'); if (a !== '2026-07-27' || b !== '2027-05-31' || c !== '2027-03-31') return '법정일이 다름: 부가 ' + a + '(7-25 토 → 7-27 기대) · 종소 ' + b + ' · 법인 ' + c; if (work_calcDeadline_('vat', '자문', '2026-06-30') !== '') return '부가 자문에 법정일이 생김(처리시한 직접이어야)'; if (work_semokAlias_('부가가치세') !== 'vat' || work_semokAlias_('종합소득세') !== 'income' || work_semokAlias_('법인세') !== 'corp') return '한글 세목이 새 세목 코드로 안 바뀜'; if (typeof bkbiz_caseSave_ !== 'function') return '받칠 서버 함수 bkbiz_caseSave_(BizVatJob.js)가 없음'; return ''; } },
    { 길: '4대보험 입사·퇴사·보수총액·고지서 맞대기(BookkeepMore.js 일 더하기 입사/퇴사 · BookkeepCal.js 정기 줄 · BizIns.js 고지맞대기)', fn: function () { if (typeof bkx_items_ !== 'function' || typeof bkcal_rules_ !== 'function') return '받칠 서버 함수가 없음'; var r = bkx_items_('퇴사(4대보험 상실)', { id: 'B-0001', entity: '영리법인', staff: '2' }, { date: '2026-11-30', what: '점검' }, null); var got = (r.items || []).map(function (x) { return x.tax + x.raw; }); var need = ['4대보험 상실 신고 — 점검2026-12-15', '중도퇴사 연말정산 — 점검2026-12-10', '퇴직금 지급 — 점검2026-12-14']; var miss = need.filter(function (n) { return got.indexOf(n) === -1; }); if (miss.length) return '퇴사 줄이 어긋남: ' + miss.join(',') + ' / 받은 ' + got.join(','); var c = bkx_items_('입사(4대보험 취득)', { id: 'B-0001', entity: '영리법인' }, { date: '2026-12-20', what: '점검' }, null); if (!c.items || c.items[0].raw !== '2027-01-03') return '입사 취득 신고 기한(14일)이 어긋남: ' + (c.items && c.items[0] && c.items[0].raw); var t = bkcal_rules_({ entity: '영리법인', staff: '2', whtCycle: '매월', vatType: '일반과세자', fiscalEnd: '12' }, 2027).items.map(function (x) { return x.tax + x.raw; }); if (t.indexOf('고용·산재 보수총액 신고2027-03-15') === -1 || t.indexOf('건강보험 보수총액 통보2027-03-31') === -1) return '보수총액 정기 줄이 없음'; if (bkcal_rules_({ entity: '영리법인', staff: '2', fiscalEnd: '12' }, 2028).items.some(function (x) { return x.tax === '고용·산재 보수총액 신고'; })) return '2028년에 없어진 고용·산재 보수총액 신고 줄이 생김(징수법 §16의10① — 2027년 보수부터 매월)'; if (String(BKX_EVENT_RE_).indexOf('4대보험 상실 신고') === -1) return '1분 틱이 입사·퇴사 줄까지 신고서로 읽음'; var g = finProxyCall_('fin_biz_ins', { input: { 연도: 2026, 월: 12, 사업장: { 산재율: 7 }, 직원: [{ 이름: '점검', 월보수: 3000000, 비과세: 200000 }], 고지: { 건강: 999999 } } }); if (!g || g.error) return '금융 서버 엔진 부르기 실패: ' + String(g && g.error || '응답 없음').slice(0, 80); if (!g.고지맞대기 || g.고지맞대기.length !== 1 || g.고지맞대기[0].끝수범위) return '고지서 맞대기가 어긋남'; return ''; } },
    { 길: '위하고 급여자료 엑셀 — 화면 진행판 원천세 줄 「급여 엑셀」·넥스 biz_pay_collect wehago_excel → 원천세 계산 저장본(근로 명세·4대보험 본인 몫) → 위하고 [급여자료입력] 엑셀불러오기용 엑셀(BookkeepPay.js)', fn: function () { if (typeof bkpay_wehagoPay_ !== 'function' || typeof bkpay_wehagoRows_ !== 'function' || typeof bkpay_xlsx_ !== 'function') return '받칠 서버 함수 bkpay_wehagoPay_·bkpay_wehagoRows_·bkpay_xlsx_(BookkeepPay.js)가 없음'; var r = bkpay_wehagoRows_({ 명세: { 근로: [{ 이름: '점검', 월급여: 3000000, 비과세: 200000, 간이세액: 50000, 지방소득세: 5000 }] }, 보험: { 직원: [{ 이름: '점검', 본인: { 국민연금: 100000, 건강: 80000, 장기요양: 10000, 고용: 20000 }, 두루누리: { 줄: {} } }] } }, '2026-03월 지급분'); var w = r.rows[0]; return w && w[1] === '점검' && w[4] === 2800000 && w[13] === 265000 && w[14] === 2735000 ? '' : '급여 엑셀 줄이 다름(과세 2,800,000·공제 265,000·차인 2,735,000 기대)'; } },
    { 길: '지급명세서·간이지급명세서 모음 — 화면 진행판 「모음」·넥스 biz_pay_collect → 원천세 계산 저장본(사람별 명세)·연말정산 저장본 → 사람 × 지급월 합계·맞대기(BookkeepPay.js)', fn: function () { if (typeof bkpay_collect_ !== 'function' || typeof bkpay_build_ !== 'function') return '받칠 서버 함수 bkpay_collect_·bkpay_build_(BookkeepPay.js)가 없음'; var r = bkpay_build_({ tax: '간이지급명세서(사업)', period: '2026-03월 지급분' }, [{ period: '2026-03월 지급분', keep: { 명세: { 사업: [{ 이름: '점검', 지급액: 1000000, 율: 3, 소득세: 30000, 지방합: 3000 }] } } }], null); return r && r.ok && r.사업.length === 1 && r.사업[0].합계.소득세 === 30000 ? '' : '모음 답이 다름(사업 1명·소득세 30,000 기대)'; } },
    { 길: '지급명세서·간이지급명세서 모음 — job 쪽(넥스 biz_pay_collect)', fn: function () { /* [2026-12-10 기장 서버 나누기] job 쪽 몫 */ return chatTools().indexOf('biz_pay_collect') === -1 ? '대화창 도구에 biz_pay_collect 없음' : ''; } },
    { 길: '연말정산 계산 — 화면 세액계산(연말정산)·넥스 biz_ye_calc → 금융 서버 엔진(BizYe.js — 별지 제24호(1) 원천징수영수증 ㉑~⑧⓪) → 진행판 지급명세서 줄·기간 폴더', fn: function () { if (chatTools().indexOf('biz_ye_calc') === -1) return '대화창 도구에 biz_ye_calc 없음'; if (typeof bkye_nexCalc_ !== 'function') return '받칠 서버 함수 bkye_nexCalc_(BizVatJob.js)가 없음'; var r = finProxyCall_('fin_biz_ye', { input: { 연도: 2026, 직원: [{ 이름: '점검', 급여: { 주현: { 급여: 90000000 } }, 기납부: { 소득세: 11000005 } }] } }); if (!r || r.error) return '금융 서버 엔진 부르기 실패: ' + String(r && r.error || '응답 없음').slice(0, 80); return r.요약 && r.요약.낼세액 === 429990 ? '' : '엔진 답이 다름(총급여 9천만·기납부 11,000,005 → 표준세액공제 결정 11,430,000·차감 429,990 기대, 받은 ' + (r.요약 && r.요약.낼세액) + ')'; } },
    { 길: '홈페이지 글 — 화면·넥스(screen_action hpost_*) 같은 서버 함수(HomePost.js), 올리기는 세무사님 [실행]', fn: function () { if (typeof hpost_ !== 'function') return '받칠 서버 함수(HomePost.js)가 없음'; if (nexScreenSpec_('hpost_publish')[0] !== 'c' || nexScreenSpec_('hpost_key')[0] !== 'o') return '올리기·열쇠가 넥스에게 바로 열려 있음'; var r = hpost_({ action: 'hpost_check', md: '# 시험\n\n업계 1위, 무조건 환급 보장' }); return r && r.success && !r.ok ? '' : '검문이 광고 금지 말을 막지 못함'; } },
    { 길: '글감 창고 — 밤 감시가 모으고(EnvWatch.js) 화면 「홈페이지 글」·넥스(screen_action topic_*)가 같은 서버 함수(TopicBox.js)를 씀', fn: function () { if (typeof topic_ !== 'function' || typeof topic_collect_ !== 'function') return '받칠 서버 함수(TopicBox.js)가 없음'; var r = topic_({ action: 'topic_fix', targetKind: '조견표', target: '점검', text: '점검', state: '근거 확인됨', basis: '블로그 글' }); return r && !r.success && /근거/.test(r.error || '') ? '' : '원문 근거 없이 「근거 확인됨」이 됨'; } },
    { 길: '구글 할 일·달력·메일 첨부 ↔ 사건 — 설정 「구글 잇기」·넥스(screen_action gl_*)·1분 틱·텔레그램 단추가 같은 함수(GoogleLink.js)', fn: function () { if (typeof gl_ !== 'function' || typeof googleLinkTick_ !== 'function' || typeof gl_tgButton_ !== 'function') return '받칠 서버 함수(GoogleLink.js)가 없음'; if (nexScreenSpec_('gl_set')[0] !== 'c') return '켜고 끄기가 넥스에게 바로 열려 있음'; var r = gl_({ action: 'gl_status' }); if (!r || !r.success) return (r && r.message) || '상태를 읽지 못함'; var bad = r.kinds.filter(function (k) { return k.on && k.last && k.last.error; }); return bad.length ? bad.map(function (k) { return k.name + ': ' + k.last.error; }).join(' / ') : ''; } },
    { 길: '업무지시 — 말씀 → 팀 → 결과 → 「오늘」 카드 「봤음」(NexOrders.js)', fn: function () { // [2026-12-25 업무지시]
      if (typeof or_ !== 'function' || typeof or_tool_ !== 'function') return '받칠 서버 함수(NexOrders.js)가 없음';
      if (String(nxJob_end_).indexOf('or_jobDone_') < 0) return '맡은 팀 일이 끝나도 장부로 돌아오지 않음';
      if (nexScreenSpec_('order_add')[0] !== 'w' || nexScreenSpec_('order_seen')[0] !== 'o') return '넥스 대행 갈래표가 어긋남';
      var l = or_({ action: 'order_list' }); if (!l || !l.success) return '장부를 읽지 못함 — ' + ((l && l.message) || '');
      if (!(l.teams || []).some(function (t) { return t.ready; })) return '장부로 일하는 팀이 하나도 없음(업무관리자/넥스_팀매뉴얼_○○팀.md 또는 넥스_업무분장표.md를 못 찾음)';
      return '';
    } },
    { 길: '자리 이름표 ↔ 업무분장표 — 이름을 고치시면 프로그램도 새 이름으로(OrgSeat.js·OrgSync.js)', fn: function () { // [2026-12-31]
      var m = og_ids_().ids, k = Object.keys(m); if (k.length < 30) return '자리 이름표(' + OG_IDFILE_ + ')를 읽지 못함';
      var d = toolLoadBusinessManager(OR_TABLE_), s = d && d.content ? og_seats_(d.content) : {}, no = k.filter(function (x) { return !s[m[x]]; });
      return no.length ? '업무분장표에 없는 자리를 프로그램이 찾고 있음: ' + no.map(function (x) { return m[x]; }).join('·') : '';
    } },
    { 길: '팀 매뉴얼 「저절로 시작」 → 때가 되면 업무지시 · 장부 숫자 → 인사 맡은 팀(OrgClock.js)', fn: function () { // [2027-01-02]
      if (typeof oc_tick_ !== 'function' || String(or_tick_).indexOf('oc_tick_') < 0) return '때가 되어도 지시를 만들지 않음';
      var d = toolLoadBusinessManager(OR_MANUAL_ + og_nm_('hr')), x = d && d.content ? oc_parse_(d.content) : null;
      if (!x) return og_nm_('hr') + ' 매뉴얼을 읽지 못함';
      return x.bad.length ? '「저절로 시작」 줄을 읽지 못함: ' + x.bad[0] : x.list.length ? '' : og_nm_('hr') + ' 매뉴얼에 「저절로 시작」 줄이 없음';
    } },
    { 길: '받은 파일 검사 — 이음챗·메일 첨부·압축 → 실행 파일 막기·주의 표시(FileSafe.js)', fn: function () { // [2027-01-02 성능정비 09]
      if (typeof fsafeLook_ !== 'function') return '받칠 서버 함수(FileSafe.js)가 없음';
      var b = Utilities.newBlob('%PDF-1.4').getBytes(), w = Utilities.newBlob('<html>').getBytes();
      return fsafeLook_('a.pdf', b).kind || fsafeLook_('a.pdf', w).kind !== 'diff' || fsafeLook_('a.exe', b).kind !== 'run' ? '가르기가 틀림' : '';
    } },
    { 길: '고객 주민번호 잠그기 — 저장 → 새 방식 → 서식·위임장에서 풀기(RrnSeal.js)', fn: function () { // [2027-01-02 성능정비 09]
      return typeof rrnSeam_ === 'function' ? rrnSeam_() : '받칠 서버 함수(RrnSeal.js)가 없음';
    } },
    { 길: '오래 쓰기 — 화면 헛돌기 알림·시트 사본·칸 한도·공휴일 표 → 밤 점검 → 「답하실 것」·설정 카드(LongRun.js)', fn: function () { // [2027-01-02 성능정비 08]
      if (typeof lrCheck_ !== 'function' || typeof work_cellStore_ !== 'function') return '받칠 서버 함수(LongRun.js)가 없음';
      if (String(runNightlyChiefManager).indexOf('longrun_night') < 0) return '밤 점검이 시트 사본·오래 쓰기 점검을 부르지 않음';
      var s = lrStatus_(); return s.멈춤 && s.멈춤.indexOf('아직') < 0 ? '오래 쓰기 점검이 ' + s.멈춤 : '';
    } },
    { 길: '업무지시 ↔ 팀마다 일하는 길 — 넥스·클로드 앱·무료 제미니·자동 흐름·붙여 넣기(NexOrderWays.js)', fn: function () { // [2026-12-29]
      if (typeof or_runWay_ !== 'function' || typeof or_tickWay_ !== 'function') return '받칠 서버 함수(NexOrderWays.js)가 없음';
      if (or_viaOf_('클내저') !== 'nex' || or_viaOf_('클내고') !== 'nex' || or_aiFor_(og_nm_('client'), '클내저').model !== CASEPROC_AI_LIGHT_MODEL_ || or_aiFor_(og_nm_('client'), '클내중').model !== DEFAULT_MODEL || or_markOf_('클내중') !== 'mid' || or_aiFor_(og_nm_('transfer'), '클내고').model !== HIGH_MODEL) return '팀 AI 표시(클내저·클내중·클내고)와 모델이 어긋남';
      if (or_aiFor_(og_nm_('transfer'), '클내저').model !== DEFAULT_MODEL || String(or_runNex_).indexOf('or_aiFor_') === -1) return '세액을 계산하는 팀이 값싼 모델로 내려갈 수 있음';
      if (or_viaOf_('클외저') !== 'app' || or_viaOf_('클외고') !== 'app' || or_viaOf_('젬내무') !== 'free' || or_viaOf_('젬웤') !== 'flow' || or_viaOf_('젬외고') !== 'hand' || or_viaOf_('젬내무+클내저') !== 'free' || or_viaOf_('젬외+클내저') !== 'hand' || or_aiFor_(og_nm_('pr'), '젬내무+클내저').model !== CASEPROC_AI_LIGHT_MODEL_ || or_viaOf_('클내중') !== 'nex') return '팀 조합과 길이 어긋남';
      if (typeof sv_readJson_ !== 'function' || typeof sv_writeJson_ !== 'function') return '클로드 앱: 지시와 답을 주고받을 파일 함수가 없음';
      if (typeof aiFreeGate_ !== 'function' || aiFreeGate_('시험용 번호 ' + '900101' + '-' + '1234567', { mode: 'issue' }).ok) return '제미나이로 가는 글에서 주민번호 모양을 막지 못함';
      if (nexScreenSpec_('order_paste')[0] !== 'w') return '제미나이 앱의 답 올리기 입구가 넥스 대행 갈래표에 없음';
      return '';
    } },
    { 길: '설정 「제미나이 자문」 → 업무지시의 길·gemini_ask·무료 밤일(GemList.js)', fn: function () { // [2027-01-01]
      if (typeof gm_via_ !== 'function' || String(or_viaFor_).indexOf('gm_via_') < 0) return '켜고 끈 것이 업무지시에 이어지지 않음';
      if (nexScreenSpec_('gm_set')[0] !== 'c') return '켜고 끄기가 넥스에게 바로 열려 있음';
      var it = gm_items_(), no = it.filter(function (x) { return !og_ids_().ids[x.seat]; }); if (it.bad) return it.bad;
      return no.length ? '목록의 자리를 이름표에서 찾지 못함: ' + no.length + '가지' : '';
    } },
    { 길: '사건 화면 검토서 → 데스크톱의 커넥터 → 사건에 저장(GemMask.js gk_ask)', fn: function () { // [2027-01-01] 바깥으로 보내지 않고 가리기·되돌리기만 본다
      if (typeof gk_ !== 'function' || typeof gk_mask_ !== 'function') return '가리는 함수(GemMask.js)가 없음';
      var t = gk_new_({}), m = gk_mask_('양도인 가나다라 시험, 주식회사 이음시험상사가 서울 마포구 성산동 123-45를 12억원에 팔았다', t, ['시험이름없음'], {});
      if (m.body && m.body.indexOf('123-45') >= 0) return '주소를 가리지 못함';
      var o = t.code === 'Q55' ? 'Q56' : 'Q55'; if (gk_back_(o + '사람1은 다른 사건', t).ok) return '다른 사건 이름이 섞인 답을 막지 못함';
      if (typeof gd_direct_ !== 'function') return '차례에 세우는 함수(GemDesk.js)가 없음';
      return nexScreenSpec_('gk_save')[0] === 'i' && nexScreenSpec_('gk_ask')[0] === 'i' ? '' : '보내기나 답 저장 입구가 넥스에게 열려 있음';
    } },
    { 길: '제미나이 지시 → 커넥터가 저절로 → 전용창 → 업무지시에 답(GemDesk.js gd_conn_)', fn: function () { // [2027-01-01]
      return typeof gd_conn_ !== 'function' ? '받는 함수가 없음' : gd_conn_({ op: 'take', ckey: '틀린열쇠' }).ok ? '틀린 열쇠로도 열림' : '';
    } },
    { 길: '업무지시 일감 — 신고 제출·보내기·돈·지우기 도구를 코드가 거절(NexOrderGuard.js)', fn: function () { // [2026-12-29]
      if (typeof or_guard_ !== 'function') return '막는 함수(NexOrderGuard.js)가 없음';
      var b = { order: { id: '시험' } }; if (!or_guard_('delete_work_case', {}, b) || !or_guard_('job_propose_action', { action: 'client_sms' }, b)) return '업무지시 일감이 대표만 하는 일을 할 수 있음';
      if (!or_guard_('screen_action', { action: 'work_update_case', payload: { 상태: '취소' } }, b) || or_guard_('screen_action', { action: 'work_update_case', payload: { 상태: '보류' } }, b)) return '업무지시 일감에서 사건 취소만 막는 것이 어긋남'; // [2026.12.30]
      var ot = getClientActionTools_({ aiPanel: 'order' }).map(function (t) { return t.name; }); if (ot.indexOf('work_order') === -1 || String(or_runNex_).indexOf("aiPanel: 'order'") === -1) return '업무지시 일을 하는 넥스에게 보고 도구(work_order)가 안 실림';
      return or_guard_('delete_work_case', {}, {}) ? '세무사님이 직접 하시는 대화까지 막음' : '';
    } },
    { 길: '바로가기 — 화면·대화창 「홈택스 열어」·넥스(screen_action sc_*)가 같은 목록(Shortcuts.js)', fn: function () { if (typeof sc_ !== 'function') return '받칠 서버 함수(Shortcuts.js)가 없음'; if (nexScreenSpec_('sc_save')[0] !== 'w') return '넥스 대행 표에 sc_save 없음'; var r = sc_list(); return r && r.success ? (r.items.length ? '' : '바로가기 목록이 비어 있음(_바로가기.json)') : ((r && r.message) || '목록을 읽지 못함'); } },
    { 길: '건전세정 사례 — 화면 탭·사건에서 보내기·넥스 도구 같은 함수(TaxGap.js)', fn: function () { if (chatTools().indexOf('tax_gap_case') === -1) return '대화창 도구에 tax_gap_case 없음'; if (typeof taxGapList_ !== 'function' || typeof taxGapSave_ !== 'function' || typeof taxGapFromCase_ !== 'function' || typeof taxGapTool_ !== 'function') return '받칠 서버 함수(TaxGap.js)가 없음'; var t = taxGapParse_(taxGapBuild_({ 제목: '시험', 분야: '양도', 절: { '거래 모양': 'a' } })); return t.제목 === '시험' && t.분야 === '양도' && t.절['거래 모양'] === 'a' ? '' : 'md 쓰기↔읽기가 맞지 않음'; } },
    // [2026.11.15] 넥스 대화창 명령 — 채팅(/)·말하기(「명령 ○○」·「○○ 해라」)가 같은 명령표 한 장을 보고, 넥스 명령은 순서 글을 붙여 같은 넥스에게 간다
    { 길: '넥스 대화창 명령(/·약속어·말 표현) — 명령표 읽기·쓰기·쓰임·0원 확인(저장·폴더)', fn: function () { var have = { nxcmd_get: typeof nxcmd_get, nxcmd_save: typeof nxcmd_save, nxcmd_use: typeof nxcmd_use, nxcmd_stats: typeof nxcmd_stats, nxcmd_prefixCount: typeof nxcmd_prefixCount, nxcmd_folderCheck: typeof nxcmd_folderCheck, nxcmd_saveCheck: typeof nxcmd_saveCheck }; var miss = Object.keys(have).filter(function (n) { return have[n] !== 'function'; }); if (miss.length) return '서버 함수 없음: ' + miss.join(', '); var r = nxcmd_get(); if (!r || !r.success) return '명령표를 읽지 못함: ' + ((r && r.message) || ''); try { var p = buildContextSystemPrompt('', { context: { cmdHint: { name: '시험', steps: '시험 순서', via: 'slash' } } }); var ptxt = (p && typeof p === 'object') ? String(p.full || p.dynamic || '') : String(p || ''); if (ptxt.indexOf('[세무사님 명령 /시험]') === -1) return '넥스 명령의 순서 글이 넥스 지시문에 안 붙음'; } catch (e) { return '지시문 만들기 실패: ' + (e && e.message || e); } return ''; } },
    // 세무사님 ↔ 넥스
    { 길: '세무사님 원칙 → 넥스(공통원칙·마스터 프로필)', fn: function () { var t = getMasterProfileText_(); return !t ? '마스터 프로필을 못 읽음' : (getCommonPrinciplesText_() && t.indexOf('공통원칙') === -1 ? '공통원칙이 넥스 지시문에 안 붙음' : ''); } },
    { 길: 'GAS가 깨운 넥스(미리 읽기·중요한 순간)도 같은 원칙·최근 바뀐 기능', fn: function () { var m = getMasterProfileText_(), b = caseProcAiNexBase_(); if (m && b.indexOf(m.slice(0, 200)) === -1) return 'GAS가 깨운 넥스 지시문에 마스터 프로필이 없음'; var need = ['사실과 근거', '세법·세액', '서류와 사건 처리', '묻는 법', '신뢰 원칙', '대화 방식'].filter(function (n) { return m.indexOf(n) !== -1 && b.indexOf(n) === -1; }); return need.length ? 'GAS가 깨운 넥스 지시문에서 빠진 원칙: ' + need.join(', ') : ''; } }, // [2026-12-30] 짐을 줄여도 지킬 원칙은 남는지
    { 길: '채팅창 말씀·최근 대화 → 사건을 맡은 넥스(같은 대화창 넥스)', fn: function () { var src = String(callClaude); if (src.indexOf('nxCaseChatGuide_') === -1 && String(buildContextSystemPrompt).indexOf('nxCaseChatGuide_') === -1) return '사건이 연결된 대화에 일하는 방식이 안 붙음'; return src.indexOf('nxCaseChatTools_(') === -1 ? '사건이 연결된 대화에 사건 도구가 안 붙음' : ''; } },
    // [2026.10.23 T6 2단계] GAS → Cloud Run 읽기 전용 시험 서비스(/health) — 주소(T6_READER_URL)가 있을 때만 본다(2단계 배포 전엔 길이 없는 것이 정상)
    // [2026.10.27 T6 3단계] 화면이 직접 부르는 길 — /health는 토큰 없이 ok(깨우기용), /read는 서비스 안에서 ID 토큰 검증. 직결이 켜져 있으면(T6_READER_DIRECT) 끊김이 곧 ⚡ 지연이라 더 중요
    { 길: '화면 → Cloud Run 시험 서비스(/health' + (/^(1|true|on|켬)$/i.test(String(PropertiesService.getScriptProperties().getProperty('T6_READER_DIRECT') || '')) ? ', 직결 켬' : ', 직결 꺼짐') + ')', fn: function () { var url = String(PropertiesService.getScriptProperties().getProperty('T6_READER_URL') || (typeof T6_READER_URL_DEFAULT_==='string' ? T6_READER_URL_DEFAULT_ : '')).trim().replace(/\/+$/, ''); if (!url) return ''; try { var r = commSeamHealth_(url + '/health', { headers: { Authorization: 'Bearer ' + ScriptApp.getIdentityToken() }, muteHttpExceptions: true }); var code = r.getResponseCode(); if (code !== 200) return '/health 응답 ' + code; var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {} return j.ok ? '' : '/health 응답이 ok가 아님'; } catch (e) { return '시험 서비스를 못 부름: ' + String(e && e.message || e).slice(0, 100); } } },
    // [2026.10.27 T6 4단계] 사건처리 때만 폴더 공유 — 현황 파일의 폴더가 모두 "완료 안 된 사건"인지(드라이브 호출 없이 사건 목록 대조)
    { 길: '시험 서비스 폴더 공유 = 완료 안 된 사건만', fn: function () { return typeof t6ShareCheck_ === 'function' ? t6ShareCheck_() : '공유 점검 함수 없음'; } },
    // [2026.10.30] 불복 사건개요서 — 세무사님 화면(처리개요 저장)과 넥스(사건 고치기 도구 case_update의 사건개요)가 같은 서버 입구(work_updateCase)로 쓰고, 청구인 ↔ 작업관리 납세자·고객관리 연결 매핑이 서버에 있는지
    { 길: '불복 사건개요서 — 화면·넥스 같은 저장 입구, 청구인 ↔ 납세자·고객관리 연결', fn: function () { if (typeof WORK_TAXPAYER_FIELD_BY_SEMOK_ === 'undefined' || WORK_TAXPAYER_FIELD_BY_SEMOK_.objection !== 'objTaxpayerName') return '서버에 불복 청구인 ↔ 납세자 맞춤이 없음'; if (typeof WORK_PARTY_NAME_TO_ID_FIELDS_ === 'undefined' || !WORK_PARTY_NAME_TO_ID_FIELDS_.objection) return '서버에 불복 청구인 고객관리 연결이 없음'; return typeof work_updateCase === 'function' ? '' : '사건 저장 입구(work_updateCase)가 없음'; } },
    // [2026.10.30 예약 결과 관리] 예약 결과 적기·기존 사건 잇기·연결 후보 — 세무사님 화면(예약관리)과 넥스가 같은 서버 입구, 사건 만들기 관문이 후보를 돌려줌
    { 길: '예약 결과·사건 연결 — 화면·넥스 같은 입구, 사건 만들기 관문에서 예약 후보', fn: function () { if (typeof booking_setResult !== 'function' || typeof booking_candidatesForCase_ !== 'function') return '예약 결과 함수가 이 판에 없음'; var p = typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' ? Object.keys(JOB_PROPOSE_ACTIONS_) : []; var m = need(p, ['booking_result', 'booking_link_case', 'booking_dismiss_candidate'], '넥스 제안') || need(lookupKinds(), ['booking_link_review', 'booking_case_candidates'], '조회 종류'); if (m) return m; return String(work_createCaseFull_).indexOf('booking_candidatesForCase_') === -1 ? '사건 만들기 관문에 예약 후보 찾기가 빠짐' : ''; } },
    // [2026.10.30] 세무서 제출용 검토조서 — 화면(✍ 문서작성 "검토조서 만들기")과 넥스(report_parts do=template label 검토조서)가 같은 틀을 받고, 넥스 사건 지침에 검토조서 규칙이 있는지
    { 길: '검토조서 — 화면·넥스 같은 틀(보고서템플릿 검토조서), 넥스 지침에 작성 규칙', fn: function () { if (typeof NX_CASE_REPORT_TOOL_ === 'undefined' || NX_CASE_REPORT_TOOL_.description.indexOf('검토조서') === -1) return '넥스 보고서 도구에 검토조서 틀 이름이 없음'; if (typeof nxCaseChatGuide_ !== 'function' || String(nxCaseChatGuide_).indexOf('[검토조서') === -1) return '넥스 사건 지침에 검토조서 규칙이 없음'; if (typeof KNH_REPORT_LABELS_ !== 'undefined' && KNH_REPORT_LABELS_.indexOf('검토조서') === -1) return '보고서 틀 이름 목록에 검토조서가 없음'; var r = handleGetReportTemplate({ label: '검토조서' }); return r && r.found ? '' : '보고서템플릿 폴더에 검토조서 틀이 없음(「수정 반영」 때 저장소 틀이 만들어짐)'; } },
    // [2026.10.31 J] 넥스 도구 카드 — 사건 대화에서 넥스가 부른 도구·실패·부족 신고가 그 사건 장부에 남고, 화면 📒(장부 펼치기·띠)과 넥스 장부 요약이 같은 것을 본다
    { 길: '넥스 도구 카드 — 장부 기록 → 화면 📒·넥스 장부 요약', fn: function () { if (typeof ledgerToolLogPut_ !== 'function' || typeof ledgerToolCard_ !== 'function') return '도구 카드 함수가 이 판에 없음'; var k = ledgerToolCard_({ toolLog: [{ at: 'x', tool: 'seam', ok: false, why: 'w', gap: 'g' }] }); return k && k.부름 === 1 && k.실패 === 1 && k.모자람.length === 1 ? '' : '도구 카드 집계가 틀림'; } },
    // [2026.10.31 H] 업무별 일하는 법 — 사건을 맡은 넥스 일하는 방식에 업무별 지침(넥스_일하는법_○○)을 먼저 읽는 줄이 있는지
    // [2026.11.04 접근권한] 열쇠 관리 — 설정 화면 카드와 밤 환경 감시가 같은 열쇠 목록(ENV_KEY_CATALOG_)을 보고, 상태는 값 없이 끝 4자리까지만
    { 길: '열쇠 관리 — 설정 카드·밤 감시 같은 목록, 값은 끝 4자리까지만', fn: function () { if (typeof envKeyStatus_ !== 'function' || typeof envKeySet_ !== 'function' || typeof ENV_KEY_CATALOG_ === 'undefined') return '열쇠 관리 함수가 이 판에 없음'; var r = envKeyStatus_(); if (!r || !r.success || !r.rows) return '열쇠 상태를 읽지 못함'; var keyRows = r.rows.filter(function (x) { return x.이름 !== 'SMS_BALANCE'; }); if (keyRows.length !== ENV_KEY_CATALOG_.length) return '열쇠 상태 줄 수가 목록과 다름'; /* 문자 잔액 줄(SMS_BALANCE)은 열쇠가 아니라 목록 밖 — 12-23 더함 */ var p = PropertiesService.getScriptProperties(); var leak = r.rows.filter(function (x) { var v = String(p.getProperty(x.이름) || ''); return v.length >= 8 && JSON.stringify(x).indexOf(v) !== -1; }); return leak.length ? '열쇠 값이 상태에 그대로 나옴: ' + leak.map(function (x) { return x.이름; }).join(', ') : ''; } },
    // [2026.12.23 설정 탭 일소] 열쇠 「지금 다시 확인」·문자 잔액 따로 — 솔라피 잔액 부족 글이 열쇠 줄(끊김)로 안 잡히고, 다시 확인 입구가 있는지
    { 길: '열쇠 지금 다시 확인·문자 잔액은 열쇠와 따로', fn: function () { if (typeof envKeyRecheck_ !== 'function' || typeof envSmsBalanceView_ !== 'function') return '다시 확인·잔액 함수가 이 판에 없음'; var c = ENV_KEY_CATALOG_.filter(function (x) { return x.k === 'SOLAPI_API_KEY'; })[0]; if (!c || !c.live) return '솔라피 열쇠에 바로 시험 길이 없음'; if (new RegExp(c.bad).test('문자 잔액(솔라피) 2,000원 — 충전 필요')) return '잔액 부족 글이 솔라피 열쇠 끊김으로 잡힘'; if (!new RegExp(c.bad).test('문자 서비스(SOLAPI) 잔액 조회 응답 이상(401)')) return '솔라피 열쇠 이상 글을 못 알아봄'; return ''; } },
    // [2026.11.04 ⑨] 넥스만 쓰던 도구 셋(사실 지도·서류 다시 뒤지기·쟁점 묶음) — 세무사님 화면(사실(장부) 도구 줄)과 넥스가 같은 GAS 함수로 본다
    { 길: '사실 지도·서류 다시 뒤지기·쟁점 묶음 — 화면·넥스 같은 함수', fn: function () { if (typeof caseProcNexToolView_ !== 'function') return '화면 입구(caseProcNexToolView_)가 이 판에 없음'; if (typeof caseProcAiFactMap_ !== 'function' || typeof caseProcAiDocFind_ !== 'function') return '사실 지도·서류 찾기 함수가 이 판에 없음'; var src = String(caseProcNexToolView_); return src.indexOf('caseProcAiFactMap_') === -1 || src.indexOf('caseProcAiDocFind_') === -1 ? '화면 입구가 넥스 도구 함수를 안 부름' : ''; } },
    { 길: '넥스 업무별 일하는 법 — 일하는 방식에 지침 읽기 줄', fn: function () { if (typeof nxCaseChatGuide_ !== 'function') return '사건 넥스 일하는 방식이 이 판에 없음'; var g = nxCaseChatGuide_('seam'); return ['종합자문', '양도', '증여', '상속', '세무조사', '불복경정', '가족법인'].every(function (k) { return g.indexOf('넥스_일하는법_' + k) !== -1; }) ? '' : '일하는 방식에 업무별 지침 이름이 빠짐'; } },
    // 넥스 ↔ GAS(도구)
    { 길: '대화창 넥스 조회 길(사건처리·AI 판단·AI 회의 결론)', fn: function () { return need(lookupKinds(), ['caseproc', 'ai_review', 'law_decisions'], '조회 종류'); } },
    { 길: '사건을 맡은 넥스 — 질문(장부 do=ask)·도구 부족 신고(한 길: 개발자 기록 + 사건처리 빠진 도구 기록)·AI 회의 결론', fn: function () { var m = need(chatTools(), ['case_ledger', 'report_capability_gap'], '대화창 도구') || need(leadTools(), ['law_decisions'], '사건 도구'); if (m) return m; return String(callClaude).indexOf('caseProcAiLogGaps_') === -1 ? '사건 연결 대화의 도구 부족 신고가 사건처리 빠진 도구 기록에 안 감' : ''; } },
    // [2026.10.31 묶음 해체] 세무사님 원문(10-31) "개별 gas의 도구들을 넥스가 활용하는 것" / "검토서 초안은 당연히 없어져야 한다." — 넥스가 낱개 도구(case_read·calc_fill)를 서버에서 직접 부르고,
    //  화면 단추와 같은 입구(case_proc step read·fill)를 쓰는지. 묶음(gas_run·gas_finish·step all)·초안 만드는 곳(draft)이 되살아나면 빨갛게
    // [2026.10.22 작업 기록부] 세무사님이 GAS 도구로 직접 하신 일 → 사건 기록부 → 넥스(채팅 조회·사건 지휘)가 읽음
    { 길: '세무사님 직접 작업 → 작업 기록부 → 넥스', fn: function () { if (typeof caseProcNexView_ !== 'function' || typeof caseProcLog_ !== 'function') return '작업 기록부가 이 판에 없음'; var v = caseProcNexView_({ id: 'seam', 증빙목록: [], 사건개요: {} }); return v && v.작업기록 ? '' : '현황에 작업기록 칸이 없음'; } },
    { 길: '넥스가 낱개 GAS 도구를 부름(📖 서류 읽기 case_read·칸 채우기 calc_fill — 화면 단추와 같은 입구)', fn: function () { var m = need(leadTools(), ['case_status', 'case_read', 'calc_fill'], '사건 지휘 도구'); if (m) return m; var lt = leadTools(); if (lt.indexOf('gas_run') !== -1 || lt.indexOf('gas_finish') !== -1) return '묶음 도구(gas_run·gas_finish)가 되살아남'; if (typeof CASEPROC_AI_CLIENT_TOOLS_ !== 'undefined' && CASEPROC_AI_CLIENT_TOOLS_.length) return '화면이 대신 돌리는 넥스 도구가 다시 생김'; if (typeof caseProcTool_ !== 'function') return '낱개 도구 입구(caseProcTool_)가 이 판에 없음'; if (String(caseProcAiExec_).indexOf("step('read'") === -1 || String(caseProcAiExec_).indexOf("step('fill'") === -1) return '넥스 도구가 화면과 같은 입구(read·fill)를 안 부름'; return nxCaseChatGuide_('점검').indexOf('[도구는 낱개]') === -1 ? '넥스 지시문에 "도구는 낱개" 줄이 없음' : ''; } },
    { 길: '묶음·검토서 초안 없음 — 「GAS로 처리」 한 바퀴(step all)·마무리 초안(step draft)이 서버에 없음', fn: function () { if (typeof caseProcAll_ === 'function') return '옛 묶음 입구(caseProcAll_)가 되살아남'; if (typeof caseProcDraft_ === 'function') return '종합검토서 초안을 만드는 곳(caseProcDraft_)이 되살아남'; if (typeof caseProcReviewNotes_ !== 'function') return '보류·추정 줄 → 종합검토서 "확인 필요 사항" 입구(reviewNotes)가 없음'; if (typeof cpFlowQueueRun_ === 'function' && String(cpFlowQueueRun_).indexOf("step: 'all'") !== -1) return '1분 시계가 묶음(all)을 돌림'; return ''; } },
    // [2026.10.23 ㅊ1] 규칙 없는 서류·메모의 글 → 넥스(doc_view) — 빠지면 넥스가 세무사님께 메모 내용을 되묻는다(점검표 139)
    { 길: '서류 읽기 한 길 — 원문은 file_read, GAS 정리값은 doc_facts(doc_view·doc_text는 대화창 넥스에 주지 않음)', fn: function () { var m = need(leadTools(), ['file_read', 'doc_facts'], '사건 도구'); if (m) return m; if (leadTools().indexOf('doc_view') !== -1 || leadTools().indexOf('doc_text') !== -1) return 'doc_view·doc_text가 사건 도구에 다시 생김(같은 글을 다르게 보여 줌) — 11-11 정의 자체를 지움'; return nxCaseChatGuide_('점검').indexOf('file_read') === -1 ? '지시문이 file_read를 안 알려 줌' : ''; } },
    // [2026.10.28] 사건 장부(CaseLedger.js) — 세무사님 말씀·넥스 판단·서류 값이 한 장부에, 채팅 넥스(case_ledger·조회 ledger)·지휘 넥스(ledger_read·case_ledger)·화면(case_proc ledger*)이 같은 입구
    { 길: '사건 장부 — 채팅 넥스·지휘 넥스·화면이 같은 장부에 적음', fn: function () { var m = need(chatTools(), ['case_ledger'], '대화창 도구') || need(lookupKinds(), ['ledger'], '조회 종류') || need(leadTools(), ['ledger_read', 'case_ledger'], '사건 지휘 도구'); if (m) return m; if (typeof ledgerApi_ !== 'function' || typeof ledgerSet_ !== 'function') return '장부 함수가 이 판에 없음'; var n = ledgerNorm_('a0.assetType', '주택(주거용 오피스텔)'); return n && n.v === 'house' ? '' : '고르기 칸 글→코드 변환이 안 됨'; } },
    // [2026.11.05 미리 읽기 직결] 1분 틱의 장부 적기 바퀴가 직결(Cloud Run)로 서류를 읽고 결과를 화면 ⚡와 같은 저장 입구로 저장하는 길 — 끊기면 틱이 조용히 GAS 길로만 돌아 느려진다
    { 길: '1분 미리 읽기 틱 → Cloud Run 직결(장부 적기 바퀴) → 저장 입구', fn: function () { if (typeof t6PrereadRead_ !== 'function' || typeof t6PrereadPrepare_ !== 'function' || typeof t6PrereadApply_ !== 'function') return '틱 직결 함수가 이 판에 없음'; if (typeof t6ApplyRead_ !== 'function') return '직결 결과 저장 입구 없음'; var s = String(typeof cpFlowQueueRun_ === 'function' ? cpFlowQueueRun_.toString() : ''); if (!/t6PrereadRead_/.test(s)) return '장부 적기 바퀴가 직결을 부르지 않음'; var w = String(typeof cpWatchCase_ === 'function' ? cpWatchCase_.toString() : ''); return /t6PrereadDirectOn_/.test(w) ? '' : '폴더 변동 장부 갱신이 직결 바퀴로 넘기지 않음'; } },
    // [2026.11.13 5차 가·나·라·검문] 실사건 첫 바퀴 — 폴더 서류가 장부에 한 번도 안 들어온 진행 사건을 틱이 서류 읽기 → 칸 채우기로(넥스 없이), 밤 장부 건강표가 다시 세우고 없는 파일 줄을 걷음
    { 길: '첫 바퀴(서류 읽기 → 칸 채우기, GAS만) · 밤 실사건 장부 건강표', fn: function () { if (typeof cpFirstPassScan_ !== 'function' || typeof cpLedgerHasCalc_ !== 'function') return '첫 바퀴 찾기 함수가 이 판에 없음'; if (typeof awLedgerHealth_ !== 'function') return '밤 장부 건강표가 이 판에 없음'; if (typeof ledgerDocGone_ !== 'function' || typeof ledgerDocNamed_ !== 'function') return '없는 파일 줄·서류 이름 맞대기 함수가 없음'; if (typeof nxDocAutoSave_ !== 'function') return '열린 문서 바로 저장 판정이 없음'; if (!nxDocAutoSave_({ messages: [{ role: 'user', content: '검토서에 반영하라' }] }) || nxDocAutoSave_({ messages: [{ role: 'user', content: '수정안만 보여줘' }] })) return '열린 문서 바로 저장 판정이 말씀과 어긋남'; return ''; } },
    // [2026.10.28 시정 2단계] 질문·결정은 장부 줄 — 저장 입구(caseProcLoad_·caseProcPatch_)가 장부에서 붙이고 떼며, 직결 서비스는 장부를 받아 돌고 돌려준다(t6RecordForReader_ → t6MergeLedger_)
    { 길: 'GAS 물음 → 누구 차례인지 표(서류로 풀 것만 넥스 차례 — 미리 읽기 틱이 깨움, 진행 사건만 · 받을 서류·세무사님 말씀이 필요한 것은 처음부터 세무사님 차례, 12-03 넥스작업의 GAS화 B1) → 묶음', fn: function () { if (typeof ledgerQAutoTurn_ !== 'function' || String(ledgerQTurnOf_).indexOf('ledgerQAutoTurn_') === -1) return '물음 차례 표(ledgerQAutoTurn_)가 이 판에 없음'; if (typeof ledgerQGroup_ !== 'function' || typeof ledgerQTurnOf_ !== 'function') return '장부 차례·묶음 함수가 이 판에 없음'; if (typeof nfNoteQ_ !== 'function' || String(ledgerQWrite_).indexOf('nfNoteQ_') === -1 || String(nfStart_).indexOf('nfQPend_') === -1) return '넥스 차례 물음이 사건 받은함으로 가지 않음'; if (typeof awQuestionsNightly_ !== 'function') return '밤 점검 줄 세우기가 없음'; var q = ledgerQRead_('__seam_check__'); return Array.isArray(q.remaining) ? '' : '장부 질문 읽기가 차례를 싣지 않음'; } }, // [2026.11.12 넥스 질문 정리 ⑥]
    { 길: '질문·결정 = 장부 한 곳(화면·넥스·직결 서비스·점검기 같은 길)', fn: function () { if (typeof ledgerQWrite_ !== 'function' || typeof ledgerQRead_ !== 'function') return '장부 질문 함수가 이 판에 없음'; if (typeof caseProcQHydrate_ !== 'function' || typeof caseProcQSplit_ !== 'function') return '저장 입구가 장부로 잇지 않음'; if (typeof t6MergeLedger_ !== 'function') return '직결 서비스 장부 합치기 없음'; var sp = caseProcQSplit_({ remaining: [1], decisions: { a: 1 }, x: 1 }); return (!('remaining' in sp.file) && !('decisions' in sp.file) && sp.file.x === 1) ? '' : '저장 파일에 질문·결정이 남음'; } },
    // [2026.10.29] 사건 장부의 바탕 — 서류 사실·서류끼리 맞대기·칸으로 간 길이 교차검증(처리개요)·직결 서비스·「사실(장부)」 화면 「서류 사실 다시 모으기」 단추에서 장부 짝 파일로, 「사실(장부)」 화면 ①②③으로 세무사님께
    { 길: '사건 흐름 한 바퀴(의뢰서 가설 → 사건개요 → 확보할 증빙 → 질문) ← 폴더 변동·세무사님 화면 저장·답·넥스 가설 → 장부·화면(⓪ 사건 흐름)', fn: function () { if (typeof caseFlowRound_ !== 'function' || typeof ledgerFromCaseWrite_ !== 'function' || typeof ledgerHypPut_ !== 'function' || typeof ledgerFlowView_ !== 'function') return '사건 흐름 층·한 바퀴 함수가 이 판에 없음'; if (typeof cpFlowQueueAdd_ !== 'function' || typeof cpFlowQueueRun_ !== 'function') return '한 바퀴 줄(폴더 변동·화면 저장·답 → 틱)이 없음'; if (typeof ledgerFlowBrief_ !== 'function') return '사건 화면마다 맨 위 장부 띠가 부르는 입구(ledgerFlow)가 없음'; if (typeof caseProcGraspMore_ !== 'function') return '의뢰서에서 물건·거래·쟁점 뽑기가 없음'; var L = { rows: {}, log: [], ov: {}, hyp: { claims: [{ f: '상대방', v: '홍길동', srcs: ['의뢰서.md'], by: 'GAS' }] } }; ledgerOvFromHypInner_(L); if (!(L.ov['ov.상대방'] && L.ov['ov.상대방'].state === '가설')) return '가설이 사건개요 층에 「가설」로 서지 않음'; var got = []; caseProcGraspMore_('서울특별시 강남구 대치동 316 아파트 양도. 1세대1주택 비과세 검토', { 세목: 'transfer' }, function (f, v) { got.push(f); }, 'x'); return got.indexOf('쟁점') !== -1 && got.indexOf('물건') !== -1 ? '' : '의뢰서 글에서 쟁점·물건을 못 뽑음'; } },
    // [2026.10.29 넥스 1~4] 세무사님 "ai가 처리할때는 사건장부 속의 정보를 적재적소에 제대로 활용하지 못하고 있다는 것인가?" → "그래라" — 장부 → 넥스(지휘·대화창) 길과, 중요한 순간 GAS → 넥스 → 세무사님 길
    // [2026.10.31 세 길 합치기 3] 넥스가 칸에 값을 넣는 세 길(질문 답·확정 칸 고치기·장부 적기)이 모두 ledgerNexGate_ 문을 지나는지, 서류 근거가 원문 대조로 걸리는지
    { 길: '넥스 값 넣기는 한 길·서류 근거는 대조(case_ledger set → 장부 문 — 11-11 value_set 정의 지움)', fn: function () { if (typeof ledgerNexGate_ !== 'function') return '장부 문(ledgerNexGate_)이 이 판에 없음'; if (String(ledgerToolRun_).indexOf('ledgerNexGate_') === -1) return '문을 안 지나는 길: 장부 적기'; if (typeof caseProcAiValueSetLive_ === 'function') return '옛 값 넣기 길(value_set)이 되살아남 — 한 길 원칙'; var g = ledgerNexGate_(null, '1', {}, ''); if (!g.ok || g.kind !== '추정') return '근거 없는 값이 추정으로 안 적힘'; var gi = ledgerNexGate_(null, '1', { kind: 'infer' }, ''); return gi.ok ? '근거 사실 없는 추론을 받아 줌' : ''; } },
    // [2026-12-22 넥스↔GAS 2차 점검 — 세무사님 「권커푸배」] GAS가 넥스를 가두던 곳: 답 줄이기가 단서를 지움·넥스 기억도 줄인 답·장부 문이 글귀로 막음·계산기 13개 안 감·한도 말없이 도구 거둠
    { 길: 'GAS가 넥스를 가두지 않음(답 줄이기 단서 남김·넥스 기억 원래 답·장부 문 잠정 받기·계산기 모두 분야 표·단계 한도 알림)', fn: function () { if (typeof nxGateKeepCaveats_ !== 'function' || typeof nxGateRun_ !== 'function') return '답 줄이기 단서 지키기(nxGateKeepCaveats_)가 이 판에 없음'; var r = nxGateRun_('결론입니다.\n둘째 줄입니다.\n셋째 줄입니다.\n넷째 줄입니다.\n이 금액은 원문 확인 전 추정입니다.', { kind: 'save', prior: {}, aiFn: function () { return '결론입니다.'; } }); if (r.text.indexOf('확인 전 추정') === -1) return '줄인 답에서 단서 문장이 빠짐'; if (typeof aiPlainMessages_ !== 'function') return '대화 넘기기 함수 없음'; var pm = aiPlainMessages_([{ role: 'assistant', content: '줄임', gate: { raw: '원래' } }]); if (pm[0].content !== '원래') return '넥스 기억에 줄인 답이 들어감(gate.raw를 안 씀)'; if (typeof ledgerNexGate_ !== 'function' || String(ledgerNexGate_).indexOf('provisional: true') === -1 || String(ledgerNexGate_).indexOf('잠정 — 넥스 판단') === -1) return '장부 문이 원문 대조 실패를 잠정으로 받지 않음'; if (typeof TAX_TOOL_TO_CATEGORY_ === 'undefined' || !TAX_TOOL_TO_CATEGORY_.calculate_exit_tax || !TAX_TOOL_TO_CATEGORY_.calculate_gift_return) return '숨은 계산기가 분야 표에 없음'; if (String(callClaude).indexOf('도구 단계 한도가 찼다') === -1) return '단계 한도가 차도 넥스에게 알리지 않음'; return ''; } },
    { 길: '사건 장부 요약·서류 사실 찾기 → 넥스(지휘 case_status·ledger_read·대화창 caseproc·case_ledger facts/brief)', fn: function () { if (typeof ledgerNexBrief_ !== 'function' || typeof ledgerKbFind_ !== 'function') return '장부 요약·서류 사실 찾기 함수가 이 판에 없음'; var lt = (typeof caseProcAiLiveTools_ === 'function' ? caseProcAiLiveTools_() : []).filter(function (t) { return t.name === 'case_ledger'; })[0]; if (!lt || JSON.stringify(lt.input_schema).indexOf('facts') === -1) return '사건 지휘 case_ledger에 facts가 없음'; var ct = (typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).concat(typeof JOB_AI_TOOLS_ !== 'undefined' ? JOB_AI_TOOLS_ : []).filter(function (t) { return t.name === 'case_ledger'; })[0]; if (!ct || JSON.stringify(ct.input_schema).indexOf('facts') === -1) return '대화창 case_ledger에 facts가 없음'; if (String(caseProcAiLiveExec_).indexOf('ledgerNexBrief_') === -1) return '사건 지휘 case_status에 장부 요약이 안 붙음'; if (String(job_lookup_).indexOf('장부요약') === -1) return '대화창 caseproc 조회에 장부 요약이 안 붙음'; var L = { rows: { 'chk:가설.c0.totalPrice': { state: '보류', label: '가설과 다름', ask: 'x' } }, hyp: { claims: [{ f: '쟁점', v: '1세대1주택 비과세', srcs: ['의뢰서.md'] }] }, ev: {} }; var m = ledgerMomentKeys_(L); return Object.keys(m).length === 2 ? '' : '중요한 순간(가설과 다름·새 쟁점)을 못 알아챔'; } },
    // [2026.10.29 넥스 도구 결과 보장] 대화창 넥스가 부른 도구는 하나마다 결과가 꼭 돌아가야 AI 서버가 다음 요청을 받는다. 예전 손 명단(147개)에서 10-28 도구 3개가 빠져 고객N4 사건 검토가 거절됐다 — 명단을 없앴고, 여기서 넥스가 받는 도구마다 처리 분기가 있는지 배포 때마다 본다
    { 길: '대화창 넥스 도구 호출 → 서버 처리 → 결과(도구마다 하나씩)', fn: function () { if (typeof callClaude !== 'function' || typeof DRIVE_TOOLS === 'undefined') return '대화창 AI 함수가 이 판에 없음'; var src = String(callClaude); if (src.indexOf("b.name === 'list_drive_folder' ||") !== -1) return '옛 손 명단이 되살아남 — 명단에 없는 도구는 결과 없이 거절됨'; if (!/runToolBlock_\((block|runBlock)\)/.test(src) || src.indexOf('처리 코드가 결과를 만들지 못했다') === -1) return '도구마다 결과를 보장하는 감싸기가 없음'; /* [2026.10.30] 근거 확인이 저장할 글만 바꾼 사본(runBlock)으로 부름 */ var ts = DRIVE_TOOLS.slice(); try { ts = ts.concat(getClientActionTools_({ aiPanel: 'tab', openFile: { liveContent: '' }, currentPath: { folderId: 'x' } }), getClientActionTools_({ openFile: { liveContent: '' } })); } catch (e) { return '화면 도구 목록을 못 만듦: ' + e.message; } var eng = null, engOk = src.indexOf('runUiEngineCalcTool_(block.name') !== -1 && typeof runUiEngineCalcTool_ === 'function'; if (engOk) { try { eng = getUiCalcEngine_(); } catch (e) { engOk = false; } } var seen = {}, miss = []; ts.forEach(function (t) { var n = t && t.name; if (!n || t.type || seen[n]) return; seen[n] = 1; if (n === 'read_drive_file' || src.indexOf("block.name === '" + n + "'") !== -1) return; /* [2026.11.01] 이름별 갈래 없이 엔진 공통 길(runUiEngineCalcTool_)로 도는 계산 도구는 엔진에 그 함수가 있으면 처리됨 */ if (engOk && isUiEngineCalcTool_(n) && typeof eng[(UI_ENGINE_CALC_TOOL_ARGS_[n] || [])[0] || n.replace(/_([a-z])/g, function (_, c) { return c.toUpperCase(); }) + 'JS'] === 'function') return; miss.push(n); }); return miss.length ? '처리 코드 없는 도구 ' + miss.length + '개(넥스가 부르면 실패 결과만 감): ' + miss.join(', ') : ''; } },
    // [2026.10.29 거래 사슬] 세무사님 "전혀 관계없는 엉뚱한 계약서(거래당사자나 거래물건 등)가 들어와도 분별을 못한다는 것이다. 이것은 반드시 수정되어야 한다"
    { 길: '거래 사슬(계약서·등기부 고리, 사슬 밖 계약서 질문) → 장부·화면·넥스 요약', fn: function () { if (typeof tcDealChain_ !== 'function' || typeof ledgerChainPut_ !== 'function') return '거래 사슬 함수가 이 판에 없음'; if (String(ledgerNexBrief_).indexOf('거래사슬') === -1) return '넥스 장부 요약에 거래 사슬이 없음'; if (String(trcQuestions_).indexOf('사슬밖') === -1) return '사슬 밖 계약서 질문이 없음'; var loc = '경기도 군포시 금정동 689 가상힐타운 제201동 제18층 제1807호'; var regs = [{ file: '등기부.pdf', r: { docs: [{ 소재지: loc, 소유권이력: [{ 순위: '1', 목적: '소유권보존', 접수일: '2022-06-30', 권리자: [{ 이름: '가상건설' }] }, { 순위: '2', 목적: '소유권이전', 접수일: '2022-07-05', 원인: '매매', 원인일: '2019-02-11', 권리자: [{ 이름: '정우진' }] }, { 순위: '3', 목적: '소유권이전', 접수일: '2027-02-22', 원인: '매매', 원인일: '2026-11-05', 권리자: [{ 이름: '한지우' }] }] }] } }]; var cs = [{ file: '분양권매매.pdf', role: 'buyer', r: { 소재지: loc, 매도인: '고현옥', 매수인: '정우진', 계약일: '2019-02-11', 종류: '분양권 매매계약서' } }, { file: '양도.pdf', role: 'seller', r: { 소재지: loc, 매도인: '정우진', 매수인: '한지우', 계약일: '2026-11-05' } }]; var others = [{ file: '공급계약.pdf', r: { 소재지: loc, 종류: '분양(공급)계약서' }, parties: ['고현옥'] }, { file: '엉뚱.pdf', r: { 소재지: '서울특별시 강남구 대치동 316 은마아파트 1동 101호', 매도인: '김철수', 매수인: '이영희', 계약일: '2020-01-01' }, parties: ['김철수', '이영희'] }]; var ch = tcDealChain_(cs, others, regs, ['정우진'], {}); var offF = ch.off.map(function (o) { return o.file; }); if (offF.indexOf('엉뚱.pdf') === -1) return '다른 물건·남의 계약서를 사슬 밖으로 못 가림'; if (offF.length !== 1) return '사슬에 이어진 계약서(분양권 전매·전 소유자 공급계약·양도)를 사슬 밖으로 잘못 봄: ' + offF.join(','); return ch.rows.length === 1 && /취득/.test(ch.rows[0].납세자위치) && /양도/.test(ch.rows[0].납세자위치) ? '' : '납세자 위치(취득·양도 고리)를 못 정함'; } },
    // [2026.10.29 계획서 3판] 세무사님 "gas는 전체가 하나의 틀에 박힌 도구가 아니라 하나하나가 별도의 도구일 뿐이라고!" — 같은 도구를 세무사님 화면·넥스 두 입구가 쥐고, 결과는 장부에. 다시 벨트로 묶이면 여기서 빨갛게
    // [2026.10.29 넥스 하나 — 계획서 3판 5단계·7단계 "두 입구와 화면이 같은 도구 목록을 쥐고 있는지"] 사건에 연결된 대화창 넥스가 사건 도구 전부를 쥐고 실행하는지
    { 길: '넥스 하나 — 🤖 넥스로 처리·"이 사건 처리하자"를 대화창 넥스가 맡음(대화창 도구 + 사건 도구 전부, 같은 지시문)', fn: function () {
      if (typeof nxCaseChatTools_ !== 'function' || typeof nxCaseChatToolRun_ !== 'function' || typeof nxCaseChatGuide_ !== 'function') return '사건 도구 잇기 함수가 이 판에 없음';
      if (typeof callClaude !== 'function') return '대화창 AI 함수가 이 판에 없음';
      var src = String(callClaude);
      if (src.indexOf('nxCaseChatTools_(') === -1) return '대화창 넥스 도구 목록에 사건 도구를 붙이지 않음';
      if (src.indexOf('nxCaseChatToolRun_(') === -1) return '대화창 넥스가 사건 도구를 실행하지 못함(실행기 없음)'; if (src.indexOf("type: 'case_gas'") !== -1) return '화면이 묶음을 대신 돌리던 길(case_gas)이 되살아남'; // [2026.10.31]
      var have = DRIVE_TOOLS.map(function (t) { return t.name; }).concat(JOB_AI_TOOLS_.map(function (t) { return t.name; }));
      var all = caseProcAiLiveTools_().map(function (t) { return t.name; });
      var got = have.concat(nxCaseChatTools_(have).map(function (t) { return t.name; }));
      var miss = all.filter(function (n) { return got.indexOf(n) === -1 && NX_CASE_CHAT_SKIP_.indexOf(n) === -1; }); // [2026.10.30] 일부러 뺀 것(같은 일을 하는 대화창 도구가 있거나 한 길로 합친 것)은 빼고 본다
      if (got.indexOf('report_parts') === -1) return '보고서 재료 도구(report_parts)가 대화창 넥스에 없음 — 보고서 탭 기능을 넥스가 못 씀';
      if (typeof nxCaseCalcToolSave_ !== 'function' || src.indexOf('nxCaseCalcToolSave_(') === -1) return '사건 연결 대화의 계산 도구 결과가 경우(안) 저장본으로 안 남음';
      if (typeof ledgerAdvPut_ !== 'function' || String(ledgerToolRun_).indexOf("'advice'") === -1) return '자문 장부(쟁점·대안·근거·위험·권고·보고서)가 이 판에 없음';
      if (miss.length) return '사건 도구 중 대화창 넥스에 없는 것 ' + miss.length + '개: ' + miss.join(', ');
      if (String(nxCaseChatGuide_('x')).indexOf('잠정치') === -1) return '사건을 맡은 넥스 지시문에 잠정치 방식이 없음';
      return '';
    } },
    // [2026.10.30 근거 확인 — 세무사님 "4번 시험사건에 내가 일일이 그런 걸 확인할 시간이 없다"] 보고서 저장 → GAS 근거 대조 → 보고서 끝 표·넥스에게 [근거 확인]·장부 보고서 칸 → 「사실(장부)」 화면 「자문」 탭 「근거 확인」
    // [2026.10.30 고침] GAS는 넥스 글을 바꾸지 않는다 — 대조 결과는 넥스에게 돌려주고 장부에만(세무사님 "일방통행식 일만")
    { 길: '넥스 보고서 저장(넥스 글 그대로) → 근거 대조(조문·판례·심판례, GAS) → 넥스에게 결과·넥스가 고침·장부 ⑥ 자문 · 세무사님 🔎 근거 확인', fn: function () {
      if (typeof citeCheck_ !== 'function' || typeof citeNexNote_ !== 'function' || typeof citeLedgerMark_ !== 'function' || typeof ledgerCiteRun_ !== 'function') return '근거 대조 도구(CiteCheck.js)가 이 판에 없음';
      var src2 = String(callClaude);
      if (src2.indexOf('citeCheck_(cc') === -1 || src2.indexOf('citeLedgerMark_(cr') === -1) return '넥스 보고서 저장 때 근거 대조가 돌지 않음(callClaude 고리 빠짐)';
      if (src2.indexOf('runToolBlock_(block)') === -1) return 'GAS가 넥스가 저장하는 글을 고쳐 저장함(일방통행 어김)';
      if (String(ledgerToolRun_).indexOf("'check_refs'") === -1 || String(ledgerApi_).indexOf("'ledgerCite'") === -1) return '넥스(do=check_refs)·화면(ledgerCite) 입구 중 빠진 것이 있음';
      if (String(nxCaseChatGuide_('x')).indexOf('예상 반박과 대응') === -1) return '넥스 지시문에 근거 확인·예상 반박 규칙이 없음';
      return '';
    } },
    // [2026-12-24] 넥스 gemini_ask·밤일 작은 서버(netax-nex-free) — 도구가 두 넥스에 다 이어졌는지, 고객을 알아볼 글이 안 나가는지, 틀린 표를 거절하는지(바깥으로 보내지 않고 봄)
    { 길: '넥스 gemini_ask → 가림 검사 → 무료 제미니·자동 흐름 시트 / 밤일 서버(free_take·free_give) → 서비스 계정 표 확인 → 결과는 설정 › 점검·쓰임 탭 「어젯밤 점검」 카드 「무료 제미니 밤일」', fn: function () {
      if (typeof geminiAsk_ !== 'function' || typeof freeAi_serve_ !== 'function' || typeof freeNight_view_ !== 'function') return '무료 제미니(FreeAi.js)가 이 판에 없음';
      if (callClaude.toString().indexOf("'gemini_ask'") < 0) return '대화창 넥스가 gemini_ask를 처리하지 않음';
      var r = geminiAsk_({ do: 'issue', question: '홍길동(주민번호 ' + ['800101', '1234567'].join('-') + ')의 1세대1주택 비과세가 되는지' });
      if (!r || r.보냄 !== false) return '고객을 알아볼 글이 막히지 않음';
      var s = freeAi_serve_({ action: 'free_take', idt: 'x' });
      if (!s || !s.error) return '틀린 표를 거절하지 않음';
      return '';
    } },
    // [2026-12-30 라-2] 막힐 때의 예비 AI — 번호가 든 글이 Cloudflare 길에서도 막히는지(바깥으로 보내지 않고, 몫도 잡지 않고 봄)
    { 길: '팀 일(무료) → 무료 제미니 막힘 → 다른 무료 제미니 → 가림 검사 → Cloudflare 하나(열쇠가 있을 때만)', fn: function () {
      if (typeof freeCf_ask_ !== 'function' || typeof freeBackup_ !== 'function') return '예비 AI(FreeAi.js)가 이 판에 없음';
      var r = freeCf_ask_('연락처 010-0000-' + '1234인 분께 보낼 안내 글을 써 주세요.', { mode: 'issue' });
      return r && r.gate ? '' : '전화번호가 든 글이 예비 AI 길에서 막히지 않음';
    } },
    // [2026-12-24] 무료 제미나이로 나가는 글은 모두 가림 검사를 지난다 — 가짜 번호가 든 글이 막히는지, 멀쩡한 쟁점 글은 지나가는지(바깥으로 보내지 않고 봄)
    { 길: '무료 AI에 묻기(지침 점검·AI 회의 칸) → 가림 검사(FreeGate.js) → 걸리면 어디에도 보내지 않음', fn: function () {
      if (typeof freeGateCheck_ !== 'function' || typeof aiFreeGate_ !== 'function') return '가림 검사(FreeGate.js)가 이 판에 없음';
      var e = { id: '_seam', name: '점검', provider: 'none', clientData: false };
      var bad = aiAskMany_([e], '연락처 010-0000-' + '1234인 분의 양도 시기를 알려 주세요.', 10)[0];
      if (!bad || !bad.gate) return '전화번호가 든 글이 가림 검사에서 막히지 않음';
      var ok = aiFreeGate_('1세대 1주택자가 상속받은 주택을 먼저 팔 때 비과세를 받을 수 있는지 근거 조문과 함께 답해 주세요.');
      return ok.ok ? '' : '멀쩡한 쟁점 글도 막힘 — ' + ok.why;
    } },
    // [2026.12.10] 예규·판례 원문 — 국세법령정보시스템(로그인 없는 서버 길 action.do). 그 누리집이 화면을 바꾸면 길 이름이 바뀌어 근거 확인표 예규가 모두 ❓가 되므로 배포마다 진짜 번호 하나로 불러 본다
    { 길: '보고서 탭 「문단 잠금」 → 넥스 저장·부분 고치기·수정안 적용 때 잠근 문단 되돌리기', fn: function () {
      if (typeof docParaLock_ !== 'function' || typeof nrLockGuard_ !== 'function') return '문단 잠금(AutoWatch.js)이 이 판에 없음';
      if (String(toolSaveFileToFolder).indexOf('nrLockGuard_') === -1) return '넥스가 문서를 덮어쓸 때 잠근 문단을 지키지 않음';
      if (String(toolEditDriveFile_).indexOf('nrLockGuard_') === -1) return '넥스가 문서를 부분만 고칠 때 잠근 문단을 지키지 않음';
      const p = '이 문단은 잠가 둔 시험 문단입니다. 결론은 그대로 둡니다.', r = nrLockKeep_('머리\n\n' + p, '머리\n\n이 문단은 잠가 둔 시험 문단입니다. 결론은 바꿉니다.', [p]);
      return r.text.indexOf(p) === -1 ? '잠근 문단이 되돌아오지 않음' : '';
    } },
    { 길: '넥스 find_tax_cases·「법령·서식 › 예규·판례」 탭 → 국세법령정보시스템 낱말 찾기 → 합치기·줄 세우기 · 지워진 예규 표(업무관리자/_지워진예규.json) → ⛔', fn: function () {
      if (typeof ntsFind_ !== 'function' || typeof ntsMntcHit_ !== 'function') return '예규·판례 찾기(NtsFind.js)가 이 판에 없음';
      if (String(callClaude).indexOf("block.name === 'find_tax_cases'") === -1) return '넥스 도구 find_tax_cases 처리가 대화창 넥스에 없음';
      if (typeof ntsSets_ !== 'function' || typeof ntsDocs_ !== 'function') return '여러 벌 찾기·전문 읽기(NtsSets.js)가 이 판에 없음';
      if (String(callClaude).indexOf('ntxToolGate_') === -1) return '원문을 읽지 않은 예규·판례 번호를 막는 문이 대화창 넥스 저장 도구 앞에 없음';
      if (String(citeCheckRuling_).indexOf('ntsMntcHit_') === -1) return '근거 확인표가 지워진 예규를 보지 않음';
      const f = ntmFile_(); if (!f) return '지워진 예규 표(업무관리자/_지워진예규.json)가 없음 — 지워진 예규가 ✅로 나옴';
      return ntsMntcHit_('서면-2015-상속증여-0000') === null ? '' : '지워진 예규 표가 없는 번호를 있다고 함';
    } },
    // [2026-12-30 나-3] 바깥 AI를 부르지 않고 잇는 자리만 본다
    { 길: '넥스 find_tax_cases 긴 목록 → 검색어 가림 → 값싼 AI가 다른 사안만 가림(예규 거르기) → 양쪽 결론·뺀 번호와 함께 넥스 · 창구가 막히면 법제처 국세청 해석', fn: function () {
      if (typeof ntfSift_ !== 'function' || typeof ntfLaw_ !== 'function') return '예규 거르기(NtsFind.js)가 이 판에 없음';
      if (String(ntsFind_).indexOf('ntfSift_(a, ntfLaw_(a, ntsSets_(a)))') === -1) return '여러 벌 찾기가 거르기를 지나지 않음';
      if (!MODEL_CONFIG[CASEPROC_AI_LIGHT_MODEL_]) return '거르는 모델이 모델 표에 없음';
      if (ntfGrades_('{"1":"다?","2":"다?"}', 2) !== null || !ntfGrades_('{"1":"가+","2":"다-"}', 2)) return '이상한 답을 가려내지 못함';
      if (!TAX_PRECEDENT_CATEGORY_.nts_interpretation) return '법제처 국세청 해석 길이 이 판에 없음';
      return '';
    } },
    { 길: '근거 확인표 예규 줄·넥스 lookup_nts_ruling·넥스 창 /예규 → 국세법령정보시스템 번호 찾기(ASIPDI002PR01)·본문(ASIQTB002PR01) → ✅ 요지 / ❌ 없는 번호', fn: function () {
      if (typeof ntsRulingLookup_ !== 'function' || typeof citeCheckRuling_ !== 'function') return '예규 원문 도구(CiteCheck.js ntsRulingLookup_)가 이 판에 없음';
      if (String(citeCheck_).indexOf('citeCheckRuling_(it, budget)') === -1) return '근거 확인표가 예규를 국세법령정보시스템으로 확인하지 않음(옛 ❓ 줄)';
      if (String(callClaude).indexOf("block.name === 'lookup_nts_ruling'") === -1) return '넥스 도구 lookup_nts_ruling 처리가 대화창 넥스에 없음';
      var r = ntsRulingLookup_('서면-2026-부동산-3829');
      if (!r || !r.ok) return '국세법령정보시스템을 부르지 못함(' + String((r && r.error) || '').slice(0, 80) + ') — 구글 서버가 막혔거나 화면이 바뀜';
      if (!r.있음) return '아는 예규(서면-2026-부동산-3829)를 찾지 못함 — 그 누리집 찾기 길이 바뀌었을 수 있음';
      return '';
    } },
    // [2026.12.17 양코 흡수] 관할 세무서 저절로 — 주소 → TaxOffice.js 표 → 화면 단추·주소 고르기·국세 신고서 본체 세무서 칸
    { 길: '납세지 주소 → 관할 세무서·세무서코드(TaxOffice.js, 국세청 세무서 찾기 관할구역) → 계산기 「관할세무서」 단추·주소 고를 때 저절로·국세 신고서 본체 「○○세무서장」 칸', fn: function () {
      if (typeof taxOfficeFromAddress_ !== 'function') return '관할 세무서 표(TaxOffice.js)가 이 판에 없음';
      var a = taxOfficeFromAddress_('서울특별시 강남구 테헤란로 152 (역삼동)'), b = taxOfficeFromAddress_({ siNm: '경기도', sggNm: '화성시 효행구', emdNm: '봉담읍' });
      if (!a.ok || a.세무서코드 !== '220') return '역삼동 주소가 역삼세무서(220)로 안 나옴: ' + JSON.stringify(a).slice(0, 120);
      if (!b.ok || b.세무서 !== '화성세무서') return '화성시 효행구 봉담읍이 화성세무서로 안 나옴';
      return '';
    } },
    // [2026.10.30 복합 자문 — 세무사님 "권하는 안대로"] 새 사건 개요 → 의뢰서·넥스 요약 / 문의 장부·함께 보는 세목 → 세무사님 「사실(장부)」 화면 「자문」 탭·넥스 두 입구 / 보고서 저장 → 넥스에게만 문의 답 현황
    { 길: '새 복합 자문 사건 → 복합 자문 의뢰서 · 새 사건 개요 → 넥스 장부 요약 · 문의 칸·함께 보는 세목(세무사님 「사실(장부)」 화면 「자문」 탭 = 넥스 do=advice·do=taxes) → 세목별 장부 계산 → 보고서 저장 때 넥스에게 문의 답 현황', fn: function () {
      if (typeof work_intakeTaxCount_ !== 'function' || String(typeof work_createCase0_ === 'function' ? work_createCase0_ : '').indexOf("['복합자문']") === -1) return '새 복합 자문 사건에 복합 자문 의뢰서(의뢰서_복합자문)가 골라지지 않음';
      if (String(ledgerNexBrief_).indexOf('의뢰개요') === -1) return '넥스 장부 요약에 새 사건 개요가 없음';
      if (typeof ledgerTaxesSet_ !== 'function' || typeof ledgerInqStatus_ !== 'function' || !LEDGER_ADV_KINDS_['문의']) return '함께 보는 세목·문의 칸이 이 판에 없음';
      if (String(ledgerToolRun_).indexOf("'taxes'") === -1 || String(ledgerApi_).indexOf("'ledgerTaxes'") === -1) return '넥스(do=taxes)·화면(ledgerTaxes) 입구 중 빠진 것이 있음';
      if (String(ledgerCompare_).indexOf("tax: 'transfer'") === -1) return '세목 비교의 양도 계산이 사건 세목대로 돎(세목 비교 이름 결함)';
      if (String(callClaude).indexOf('ledgerInqStatus_(') === -1) return '넥스 보고서 저장 때 문의 답 현황을 넥스에게 돌려주지 않음';
      if (String(nxCaseChatGuide_('x')).indexOf('문의사항별 답변') === -1) return '넥스 지시문에 복합 자문(문의 쪼개기·함께 보는 세목·문의별 답변) 규칙이 없음';
      return '';
    } },
    { 길: '도구 하나하나(공부 조회·추정·시험 계산·세목 비교) → 세무사님 화면 📒 ⑤·넥스 두 입구(대화창·사건 처리) → 장부 공부 사실', fn: function () {
      if (typeof ledgerLookup_ !== 'function' || typeof ledgerEstimate_ !== 'function' || typeof ledgerCompare_ !== 'function' || typeof ledgerPubPut_ !== 'function') return '공부 조회·추정·세목 비교 함수가 이 판에 없음';
      var lt = (typeof caseProcAiLiveTools_ === 'function' ? caseProcAiLiveTools_() : []).filter(function (t) { return t.name === 'case_ledger'; })[0];
      var ct = (typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).concat(typeof JOB_AI_TOOLS_ !== 'undefined' ? JOB_AI_TOOLS_ : []).filter(function (t) { return t.name === 'case_ledger'; })[0];
      var need = ['lookup', 'estimate', 'compare'], miss = function (t) { var s = t ? JSON.stringify(t.input_schema) : ''; return need.filter(function (k) { return s.indexOf('"' + k + '"') === -1; }); };
      if (miss(lt).length) return '사건 처리 입구 case_ledger에 ' + miss(lt).join('·') + ' 없음';
      if (miss(ct).length) return '대화창 case_ledger에 ' + miss(ct).join('·') + ' 없음';
      if (['ledgerLookup', 'ledgerEstimate', 'ledgerCompare'].some(function (s) { return String(ledgerApi_).indexOf("'" + s + "'") === -1; })) return '세무사님 화면 입구(case_proc step ledgerLookup·Estimate·Compare)가 없음';
      if (String(cpOutsideRun_).indexOf('ledgerPubPut_') === -1) return 'GAS 한 바퀴 바깥 조회 결과가 장부 공부 사실에 안 남음';
      if (String(caseFlowRound_).indexOf('ledgerLookup_') === -1) return 'GAS 규칙(새 필지 → 공부 조회)이 장부 적기에 없음';
      // [2026.10.30] 옛 사건 지휘(caseProcAiTurn_)는 지웠다 — 넥스를 묶던 장치가 되살아났는지는 대화창 넥스 사건 도구 실행(nxCaseChatToolRun_ → caseProcAiLiveExec_)에서 본다
      // [2026.10.31 정리] 전에는 빈 글자('')를 검사해 아래 두 줄이 늘 통과했다 — 실제 함수 글을 본다
      var turn = (typeof nxCaseChatToolRun_ === 'function' ? String(nxCaseChatToolRun_) : '') + (typeof caseProcAiLiveExec_ === 'function' ? String(caseProcAiLiveExec_) : '');
      if (!turn) return '넥스 사건 도구 실행(nxCaseChatToolRun_·caseProcAiLiveExec_)이 이 판에 없음';
      if (typeof caseProcAi_ === 'function' || typeof caseProcAiTurn_ === 'function') return '옛 사건 지휘 길이 되살아남(넥스가 둘)';
      if (turn.indexOf("cut.push('doc_view'") !== -1) return '넥스 도구를 한 바퀴 결과 뒤에 빼는 장치가 다시 들어옴';
      if (/content\.push\(\{\s*type:\s*'tool_use'[^}]*name:\s*'gas_run'/.test(turn)) return '범위를 정하면 gas_run을 강제로 붙이는 장치가 다시 들어옴';
      if (typeof ledgerEvWhere_ !== 'function' || ledgerEvWhere_('토지대장') !== '도구' || ledgerEvWhere_('주민등록초본') !== '고객') return '받을 증빙의 받는 곳(도구·세무사님·고객)을 못 가름';
      return '';
    } },
    { 길: '중요한 순간(가설과 서류가 다름·새 쟁점·새 받을 서류) → 1분 틱이 GAS로 바로 알림(12-30, 넥스 안 깨움·같은 일 한 번) → 세무사님 알림·채팅 기록·작업일지', fn: function () { if (typeof cpNexMomentAdd_ !== 'function' || typeof cpNexMomentRun_ !== 'function' || typeof cpNexMomentWake_ !== 'function') return '중요한 순간 줄·깨우기 함수가 이 판에 없음'; if (String(cpWatchTick_).indexOf('cpNexMomentRun_') === -1) return '1분 틱이 중요한 순간 줄을 안 돌림'; if (String(caseFlowRound_).indexOf('cpNexMomentAdd_') === -1) return '한 바퀴가 중요한 순간을 줄에 안 넣음'; return String(cpNexMomentGas_).indexOf('caseProcAlertTo_') !== -1 && String(cpNexMomentGas_).indexOf('cpNexChatNote_') !== -1 && String(cpNexMomentWake_).indexOf('caseProcAiCall_') === -1 ? '' : '중요한 순간이 세무사님 알림·채팅으로 안 가거나 넥스를 깨움'; } },
    { 길: '사건 장부 바탕(서류 사실·맞대기·칸으로 간 길) → 세무사님 화면', fn: function () { if (typeof ledgerKbSave_ !== 'function' || typeof ledgerKbView_ !== 'function' || typeof ledgerKbLoad_ !== 'function') return '장부 바탕 함수가 이 판에 없음'; if (typeof ledgerKbLink_ !== 'function') return '칸 맞대기 기록 함수 없음'; if (typeof ledgerKbBuild_ !== 'function') return '화면 다시 모으기 입구 없음'; if (typeof ledgerKbRelink_ !== 'function') return '칸↔서류 사실 잇기 함수 없음(장부 하나로)'; var LL = { rows: { 'c0.totalPrice': { v: '100000000', state: '확정' } }, kb: { facts: [{ k: '매매대금', v: '100,000,000', f: 'a.pdf', w: '' }] } }; ledgerKbRelink_(LL); if (!(LL.rows['c0.totalPrice'].fx || []).length) return '칸이 같은 값 서류 사실을 못 가리킴'; var g = ledgerKbGroups_([{ kind: '매매대금', raw: '100,000,000', value: 100000000, src: { file: 'a.pdf', docType: '매매계약서' }, keys: { asset: '가동 1' } }, { kind: '등기 거래가액', raw: '100,000,000', value: 100000000, src: { file: 'b.pdf', docType: '등기부' }, keys: { asset: '가동 1' } }]); return g.some(function (x) { return x.st === '일치'; }) ? '' : '서류끼리 같은 값을 일치로 못 묶음'; } },
    // 넥스 ↔ 개발자(Claude)
    { 길: '넥스 → 개발자 신고(대화창)', fn: function () { var m = need(chatTools(), ['report_capability_gap'], '대화창 도구'); if (m) return m; commGapsFile_(); return ''; } },
    { 길: '고친 신고 → 넥스(장부 답·화면 단추 찾기에 「고친신고」)', fn: function () { return Array.isArray(commGapsFixedLately_()) ? '' : '고친 신고를 모으지 못함'; } },
    { 길: 'GAS 도구 고쳐 쓰기(묶음 PDF 분리선·서류 규칙표·자산 지우기·수도권 권역 — 화면과 넥스 같은 입구)', fn: function () { if (typeof slRedo_ !== 'function' || typeof docRulesStep_ !== 'function' || typeof ledgerAssetDrop_ !== 'function' || typeof cpZone_ !== 'function') return '함수가 이 판에 없음'; var o = docRulesLoad_(true); return o.broken ? o.broken : ''; } },
    { 길: '신고 처리 장부(처리됨·다시 신고)', fn: function () { return Array.isArray(commGapsResolved_()) ? '' : '장부를 못 읽음'; } },
    { 길: '개발자 → 넥스(최근 바뀐 기능)', fn: function () { return commRecentChangesPrompt_() ? '' : '최근 바뀐 기능 기록이 비어 있음'; } },
    { 길: '세무사님 원칙 → 밤 작업(보고서 공통원칙)', fn: function () { return getCommonPrinciplesText_() ? '' : '공통원칙.md를 못 읽음'; } },
    { 길: '이 PC의 밤 작업 실행 기록 → job(대시보드·설정 카드)', fn: function () { var r = commNightRun_(); return r && r.at ? '' : '밤 작업 기록(_셀프혁신_준비.json)을 못 읽음'; } },
    // [2026.10.28] 세무사님 "화면 어디서라도 수시로 기재할 수 있도록 하자" — 어느 화면에서든 ✍ 건의(자리·긴급 포함) → 개선요구사항 원장 → 요청 번호(R…) → 밤 작업. 자리·🚨 머리가 붙어도 원장 읽기가 그대로 되는지
    { 길: '세무사님 건의(어느 화면에서든 ✍·Alt+Q, 자리·🚨 포함) → 개선요구사항 원장 → 요청 번호', fn: function () {
      if (typeof improve_addRequest_ !== 'function') return '건의 저장 함수가 이 판에 없음';
      var it = commLedgerItems_('- [2026-10-28 09:00] 🚨 긴급 — (세액계산 · 사건: 시험 · 세목: 양도소득세) 글\n  둘째 줄\n')[0];
      if (!it || it.text.indexOf('긴급') !== 0 && !/긴급/.test(it.text)) return '자리·긴급 머리가 붙은 원장 줄을 못 읽음';
      return /둘째 줄/.test(it.text) ? '' : '여러 줄 건의가 잘림'; } },
    // [2026.10.28] 요청 처리 내역 — PC Claude 고침(comm_request_done) → 배포 때 반영됨(commAfterDeploy_) → 세무사님 👍/↩. 어느 길이 빠지면 요청이 "접수"에 영원히 남는다
    { 길: '요청 처리 내역(PC 고침 → 배포 때 반영됨 → 👍 확인·↩ 다시 요구)', fn: function () { return typeof commRequestDone_ === 'function' && typeof commAfterDeploy_ === 'function' && typeof commRequestConfirm_ === 'function' ? '' : '처리 내역 함수가 이 판에 없음'; } },
    // [2026.10.22] Claude 세션이 쓴 확인조치사항 판단 대기 ↔ 절세 아이템 [확인 필요] 표시 — 밤 분류 검사가 노하우 화면·개선 후보 보고서로 올린다(KnowHow.js knhClsNightly_)
    { 길: '확인조치사항 판단 대기 ↔ 아이템 표시(분류 검사) → 노하우 화면·보고서', fn: function () { if (typeof knhClsNightly_ !== 'function') return '분류 검사가 이 판에 없음'; return followupFile_() ? '' : '확인조치사항 파일을 못 찾음'; } },
    // 고객·바깥 프로그램 ↔ job(2026-10-22 "다른 프로그램 다른 어플과의 소통")
    { 길: '고객이 보낸 서류(이음챗·카카오 제출 기록표) → 대시보드', fn: function () { return typeof custUploadsRecent_ === 'function' && Array.isArray(custUploadsRecent_(7)) ? '' : '고객이 보낸 서류 목록이 이 판에 없음'; } },
    // [2026.11.30 옛 고객창구 걷음] 고객 쪽 문은 이음챗 하나 — 옛 고객 입구가 다시 열리거나, 주소 든 고객 문자가 되살아나면 알린다
    { 길: '옛 고객창구·rpt 보고서 열람·옛 상담신청 걷음(고객 입구 닫힘 · 주소 든 고객 문자 없음 · 점검표 맞추기 없음)', fn: function () {
      var open = ['login', 'get_checklist_status', 'upload_file', 'get_report_list', 'get_report_file', 'report_access', 'apply'].filter(function (a) { return PUBLIC_ACTIONS_.indexOf(a) !== -1; });
      // [2026-12-23 차례 6] rpt.netax.kr 열람·옛 상담신청(apply)도 닫음 — 고객은 netax.kr 창구(휴대폰 확인) 하나로
      if (typeof report_doPost === 'function' || typeof toolRegisterReportToRpt === 'function') return '걷은 rpt 보고서 열람 함수가 이 판에 다시 있음';
      if (open.length) return '옛 고객창구 고객 입구가 열려 있음: ' + open.join(', ');
      if (typeof my_handleLogin === 'function' || typeof my_handleUploadFile === 'function' || typeof work_sendMyPortalSms === 'function' || typeof portalSyncCase_ === 'function') return '걷은 옛 고객창구 함수가 이 판에 다시 있음';
      if (/netax\.kr\/my\//.test(String(BGQ_HANDLERS_.report_notice)) || /booking_sendSMS/.test(String(BGQ_HANDLERS_.report_notice))) return '발행 때 고객에게 주소 든 문자가 나감';
      return '';
    } },
    { 길: '사건 만들기 길 하나(예약·고객·사건 목록·의뢰메모·넥스 → 줄·달력·장부·폴더)', fn: function () { if (!BGQ_HANDLERS_.case_ledger) return '새 사건 장부 첫 칸 뒷일이 이 판에 없음'; if (String(work_createCase).indexOf('work_createCaseFull_') === -1) return '사건 만들기 입구가 관문을 안 지남'; if (String(work_createCaseFull_).indexOf('case_ledger') === -1) return '새 사건이 장부에 안 닿음'; if (String(toolCreateWorkCase).indexOf('work_createCase') === -1) return '넥스 사건 만들기가 다른 길'; return ''; } },
    { 길: '문자 발송 실패 → 오류 기록(설정 › 운영·개발 탭 「오류 기록」 카드)', fn: function () { return typeof smsFailLog_ === 'function' ? '' : '문자 실패 기록이 이 판에 없음'; } },
    // [2026.11.27 넥스 일감] 세무사님 「스마트폰에서 넥스에게 일 시키고 계속 화면만 지켜보는 사람이 어디 있겠나?」 — 넥스 단계는 서버가 붙잡고 끝까지(화면은 맡기고 묻기만), 화면이 없으면 1분 틱이 이어 감
    { 길: '넥스 일감(화면 nexjob_start/run/poll → 서버 nxChatRound_ 단계마다 저장 → 1분 틱 nxJob_tick_ → 대화에 답 넣기)', fn: function () {
      if (typeof nxJob_start_ !== 'function' || typeof nxJob_tick_ !== 'function') return 'NexJob.js가 이 판에 없음(clasp push 필요)';
      if (typeof nxChatRound_ !== 'function') return '넥스 한 단계 함수(nxChatRound_)가 없음';
      if (String(dispatchClientAction0_).indexOf('nexjob_start') === -1 || String(dispatchClientAction0_).indexOf('nexjob_poll') === -1) return '서버 입구에 넥스 일감 동작이 없음';
      if (String(cpPrereadTick).indexOf('nxJob_tick_') === -1) return '1분 틱이 넥스 일감을 이어 돌리지 않음(화면이 꺼지면 멈춤)';
      if (String(ai_convSave).indexOf('m.nxJob') === -1) return '대화 저장이 넥스 일감 답을 합치지 않음(화면 저장이 덮어 지울 수 있음)';
      return '';
    } },
    // [2026-12-02 넥스 대화 Cloud Run] 세무사님 「나로 하자」·「권장대로 만들고 커푸배하라」 — 넥스 창 대화는 Claude 부르기만 Cloud Run(답이 흘러나옴), 짐 꾸리기·도구·저장은 job 서버, 무료 몫 90%면 지금 길로
    { 길: '넥스 대화 Cloud Run(화면 nexjob_talk → netax-nex-talk /talk → job 서버 nxtalk_begin·step(짐 꾸리기·도구·저장) → 화면에 흘려 보임, 안 되면 넥스 일감 길)', fn: function () {
      if (typeof nxTalk_entry_ !== 'function' || typeof nxTalk_start_ !== 'function') return 'NexTalk.js가 이 판에 없음(clasp push 필요)';
      if (typeof nxJob_applyRes_ !== 'function' || typeof nxJob_body_ !== 'function') return '넥스 일감 단계 함수(nxJob_applyRes_·nxJob_body_)가 없음 — 두 길이 같은 단계를 못 씀';
      if (String(callClaude).indexOf('__remotePrep') === -1 || String(callClaude).indexOf('__remoteResult') === -1) return 'Claude 부르기가 짐 꾸리기·받은 답 처리를 모름';
      if (String(dispatchClientAction0_).indexOf('nexjob_talk') === -1) return '서버 입구에 nexjob_talk가 없음';
      if (String(doPost).indexOf('nxtalk_') === -1) return 'doPost에 Cloud Run 입구(nxtalk_)가 없음';
      if (String(cpPrereadTick).indexOf('nxTalk_tick_') === -1) return '1분 틱이 넥스 대화를 깨우지 않음·쓴 몫을 받아 적지 않음';
      const cfg = nxTalk_cfg_(); if (!cfg.on) return '';
      try { const r = commSeamHealth_(cfg.url + '/health', { method: 'get', muteHttpExceptions: true }); if (r.getResponseCode() !== 200) return '넥스 대화 서비스 HTTP ' + r.getResponseCode(); const j = JSON.parse(r.getContentText()); if (j && j.use) nxTalk_useAdd_('talk', j.use); if (!j || !j.ok) return '넥스 대화 서비스 답 이상'; } catch (e) { return '넥스 대화 서비스에 닿지 못함: ' + String(e && e.message || e).slice(0, 80); }
      return '';
    } },
    // [2026-12-30 다-2] 지난 상담·메모 뜻 찾기
    { 길: '지난 상담 찾기(밤 작업 → doPost rcl_take·put → 드라이브 색인 → 넥스 job_lookup past_talk → 물음만 Cloud Run, 나가는 글은 rclGate_가 막음)', fn: function () {
      if (typeof rclFind_ !== 'function' || typeof rclServe_ !== 'function') return 'NexTalk.js 지난 상담 찾기가 이 판에 없음(clasp push 필요)';
      if (String(doPost).indexOf('rclServe_') === -1) return 'doPost에 밤 작업 입구(rcl_)가 없음';
      if (String(job_lookup_).indexOf('past_talk') === -1) return 'job_lookup에 past_talk가 없음';
      if (String(callClaude).indexOf('rclGate_') === -1) return '다른 고객 상담이 나가는 글에 섞이는 것을 막는 문이 없음';
      if (/01012345678|010-1234-5678/.test(rclMask_('시험 010-1234-5678'))) return '색인에 넣기 전 번호 가리기가 안 됨';
      return '';
    } },
    // [2026-12-24] 세무사님 「근본적인 개선책을 마련하라」 → 「권커푸배」 — 사건·고객 목록 사본
    { 길: '빠른 자리(저장·1분 틱 → 출입증 서버 /mirput → 화면이 /mir로 목록을 바로 받음, 끊기면 예전 길)', fn: function () {
      if (typeof fmSeam_ !== 'function') return 'FastMirror.js가 이 판에 없음(clasp push 필요)';
      try { return fmSeam_(); } catch (e) { return '빠른 자리에 닿지 못함: ' + String(e && e.message || e).slice(0, 80); }
    } },
    // [2026-12-02 파이어베이스 지킴이] 세무사님 「권장대로 만들고 커푸배」 — 출입증 서버가 구글 사용량 기록으로 오늘 몫을 재고 90%면 스위치(ctl/fb)를 끔, 1분 틱이 10분마다 받아 적음
    { 길: '이음챗 파이어베이스 무료 몫 지킴이(1분 틱 10분마다 → 출입증 서버 /fsuse → 구글 사용량 기록 → 90%면 ctl/fb 끔 → 화면 지금 길)', fn: function () {
      if (typeof eumFs_tick_ !== 'function' || typeof eumFs_uwItem_ !== 'function') return 'NexTalk.js 파이어베이스 지킴이 함수가 이 판에 없음(clasp push 필요)';
      if (String(cpPrereadTick).indexOf('eumFs_tick_') === -1) return '1분 틱이 파이어베이스 몫을 받아 적지 않음';
      try { const r = eumFs_tick_(true); if (r && r.error) return '파이어베이스 몫을 재지 못함: ' + r.error; } catch (e) { return '파이어베이스 몫 받아 적기 오류: ' + String(e && e.message || e).slice(0, 80); }
      return '';
    } },
    // [2026-11-25] 세무사님 「1 상담사건」 영수증 → 고객 휴대폰 사진 문자 → 수금관리(밤 훑기와 같은 기록 함수라 두 번 세지 않음) · 넥스 receipt_sms 카드는 창만 엶
    { 길: '현금영수증 사진 문자(1 상담사건 → 고객 휴대폰·수금 바로 기록, 넥스 카드 receipt_sms)', fn: function () {
      if (typeof receiptSms_doPost_ !== 'function') return 'ReceiptSms.js가 이 판에 없음(clasp push 필요)';
      if (typeof receipt_logGroup_ !== 'function') return '수금 기록 함수(receipt_logGroup_)가 없음';
      if (String(runCashReceiptScan_).indexOf('receipt_logGroup_') === -1) return '밤 훑기가 같은 수금 기록 함수를 쓰지 않음(두 번 셀 수 있음)';
      if (typeof JOB_PROPOSE_ACTIONS_ === 'undefined' || !JOB_PROPOSE_ACTIONS_.receipt_sms) return '넥스 제안 길에 receipt_sms 없음';
      // [2026-12-08] 목록을 실제 드라이브에 한 번 물어본다 — 11-28~12-08 글자 검색에 정렬을 함께 걸어 드라이브가 통째로 거절했는데 가짜 서버 시험만 해 열흘 동안 몰랐다
      try { const lr = receiptSms_list_(); if (!lr || lr.success === false) return '영수증 목록을 읽지 못함: ' + ((lr && lr.message) || ''); }
      catch (e) { return '영수증 목록을 드라이브가 거절: ' + String(e.message || e).slice(0, 160); }
      const p = PropertiesService.getScriptProperties();
      return (p.getProperty('SOLAPI_API_KEY') && p.getProperty('SOLAPI_SENDER_PHONE')) ? '' : '솔라피 열쇠·발신번호 없음';
    } },
    // [2026-11-29] 세무사님 「내 휴대폰문자로 알림보내는 것을 봇으로 전환」 — 시스템 → 세무사님 알림이 봇으로, 단추 답이 알림 기록으로(봇 실패 때만 문자)
    { 길: '텔레그램 봇(알림 → 봇·단추 → 알림 기록 · 봇 명령·메모 → 작업일지·넥스 대화 · 봇 질문 → 넥스 일감 → 봇 답 · 음성 → 받아쓰기)', fn: function () {
      if (typeof tg_webhook_ !== 'function' || typeof ownerAlert_ !== 'function') return 'Telegram.js가 이 판에 없음(clasp push 필요)';
      if (String(notifyOwner_).indexOf('tg_sendUrgent_') === -1) return '급한 알림이 봇으로 가지 않음';
      // [2026-11-30 아침 브리핑] 아침 예약 실행 → Briefing.js가 밤 점검·할 일·일정·마감을 모아 봇으로
      if (typeof brfSendMorning_ !== 'function' || String(sendDailyDeadlineDigest).indexOf('brfSendMorning_') === -1) return '아침 브리핑이 이 판에 없음(Briefing.js)';
      if (String(brfSendMorning_).indexOf('tg_send_') === -1) return '아침 브리핑이 봇으로 가지 않음';
      if (String(tg_runCmd_).indexOf('brfBuild_') === -1) return '봇 「브리핑」 명령이 없음';
      if (String(doPost).indexOf('tg_webhook_') === -1) return '서버 입구가 텔레그램 단추를 받지 않음';
      // [2026-11-30] 받는 길 응답이 글자 응답이면 구글이 302로 돌려주고 텔레그램은 실패로 세어 뒤 말을 미룬다 — 화면 응답이어야 한다
      if (String(tg_webhook_).indexOf('HtmlService.createHtmlOutput') === -1) return '받는 길 응답이 302로 나가는 모양(텔레그램이 실패로 셈)';
      if (String(tg_handleUpdate_).indexOf('notifyAnswer_') === -1) return '단추 답이 알림 기록(notifyAnswer_)으로 가지 않음';
      // [2026-11-29 2~5단계] 봇에서 넥스에게 맡긴 일이 봇으로 돌아오는 길·봇 창구 지시문
      // [2026-12-02 넥스 대화 Cloud Run] 봇 답은 마무리 함수(nxJob_end_)로 옮김 — 지금 길(nxJob_run_)과 Cloud Run 길이 같이 부른다
      if (typeof nxJob_create_ !== 'function' || !(String(nxJob_run_).indexOf('tg_jobDone_') !== -1 || (typeof nxJob_end_ === 'function' && String(nxJob_end_).indexOf('tg_jobDone_') !== -1 && String(nxJob_run_).indexOf('nxJob_end_') !== -1))) return '넥스 일감이 끝나도 봇으로 답하지 않음(NexJob.js)';
      if (String(buildContextSystemPrompt).indexOf('ctx.telegram') === -1) return '넥스 지시문에 [텔레그램 창구]가 없음';
      if (String(tg_handleUpdate_).indexOf('tg_nexAsk_') === -1 || String(tg_handleUpdate_).indexOf('tg_transcribe_') === -1) return '봇이 넥스 질문·음성 메시지를 받지 않음';
      // [2026-11-30 미니앱] 봇 단추 → 텔레그램 안 넥스 화면 → 서명 확인 로그인
      if (typeof tg_webappLogin_ !== 'function' || typeof MANAGE_APP_HTTP_FUNCS_ === 'undefined' || !MANAGE_APP_HTTP_FUNCS_.manageApp_tgLogin) return '미니앱 로그인 입구가 이 판에 없음';
      // [2026-12-17] 단추 꾸밈은 tg_markup_ 한 곳으로 옮김(보내기·글 고치기가 같이 씀) — 보내기가 그것을 부르고 그 안에 web_app이 있어야 함
      if (!(String(tg_send_).indexOf('web_app') !== -1 || (typeof tg_markup_ === 'function' && String(tg_send_).indexOf('tg_markup_') !== -1 && String(tg_markup_).indexOf('web_app') !== -1))) return '봇 단추가 미니앱으로 열리지 않음';
      if (typeof tg_menuEnsure_ !== 'function' || String(tg_remindTick_).indexOf('tg_menuEnsure_') === -1) return '늘 떠 있는 「넥스 열기」 단추를 다는 길이 없음';
      const p = PropertiesService.getScriptProperties();
      if (!p.getProperty('TG_BOT_TOKEN')) return ''; // 아직 봇을 잇지 않음 — 알림은 지금처럼 문자(끊김 아님)
      return p.getProperty('TG_CHAT_ID') ? '' : '봇 열쇠는 있는데 대화방이 이어지지 않음(설정 › 연결·열쇠 › 텔레그램 알림 봇 「대화방 잇기」)';
    } },
    // [2026-12-17] 세무사님 「고객글과 넥스글을 직관적으로 구분하는 방법은 없나?」 → 「권장대로 하자」 — 고객 글은 이음챗 봇, 넥스 일은 넥스 봇
    { 길: '이음챗 봇(고객 글·고객 서류·답 없음·서명본 → 이음챗 봇 대화방 · 그 글에 「답장」 → 고객 · 같은 방 2분 안 글은 한 통 · 같은 글 두 번 막기)', fn: function () {
      if (typeof tge_webhook_ !== 'function' || typeof eumTgSend_ !== 'function') return '이음챗 봇 길이 이 판에 없음(clasp push 필요)';
      if (String(doPost).indexOf('tge_webhook_') === -1) return '서버 입구가 이음챗 봇 받는 길(?tge=)을 받지 않음';
      if (String(eumTellText_).indexOf('eumTgSend_') === -1 || String(eumTickTell_).indexOf('eumTgSend_') === -1) return '고객 글·서류 알림이 이음챗 봇 길을 안 거침';
      if (String(tge_handleUpdate_).indexOf('eumTgReply_') === -1 || String(tge_handleUpdate_).indexOf("'e:'") === -1) return '이음챗 봇 「답장」이 고객에게 가지 않음';
      if (String(eumFastFinish_).indexOf('SpreadsheetApp.flush') === -1) return '빠른 마무리가 잠금 풀기 전에 시트를 확정하지 않음 — 같은 고객 글이 두 번 갈 수 있음';
      const p = PropertiesService.getScriptProperties();
      if (!p.getProperty('TG_EUM_TOKEN')) return ''; // 아직 이음챗 봇 없음 — 고객 글은 넥스 봇으로(끊김 아님)
      return p.getProperty('TG_EUM_CHAT') ? '' : '이음챗 봇 열쇠는 있는데 대화방이 이어지지 않음(설정 › 연결·열쇠 › 이음챗 봇 「대화방 잇기」)';
    } },
    // [2026-11-30] 세무사님 「카카오채널을 완전히 없애서 넥스시스템자체로」 — 고객 ↔ 세무사님 대화방. 파일은 조용히 사건에, 대화는 세무사님이(기계가 고객 말에 답하지 않음)
    { 길: '이음챗(고객 글·파일 → 대화방·사건 제출자료·봇 알림 · 세무사님 화면/봇 답장 → 고객 대화방·알림 문자 · 받은 파일 확인 글은 틱이 모아서 한 번)', fn: function () {
      if (typeof eumApi_ !== 'function' || typeof eumAdmin_ !== 'function') return 'EumChat.js가 이 판에 없음(clasp push 필요)';
      if (PUBLIC_ACTIONS_.indexOf('eum_send') === -1 || PUBLIC_ACTIONS_.indexOf('eum_admin') !== -1) return '공개 입구 목록이 어긋남(고객 입구가 없거나 세무사님 입구가 공개로 열림)';
      if (String(dispatchClientAction0_).indexOf('eumApi_') === -1 || String(dispatchClientAction0_).indexOf('eumAdmin_') === -1) return '서버 입구가 이음챗을 받지 않음';
      if (String(cpPrereadTick).indexOf('eumTick_') === -1) return '1분 틱이 이음챗(확인 글·알림 문자)을 돌리지 않음';
      // [2026-11-30] 사건 폴더 밖에 받은 파일도 내용을 읽어 이름을 고침 — 틱이 안 부르거나 올릴 때 줄(rn)에 안 세우면 「그 밖의 PDF 1건」으로만 나간다
      if (typeof eumLooseTick_ !== 'function' || String(cpPrereadTick).indexOf('eumLooseTick_') === -1 || String(eumUpload_).indexOf('m.rn') === -1) return '사건에 이어지지 않은 분의 파일을 읽어 이름 고치는 길이 끊김';
      if (String(eumLooseRenameOne_).indexOf('nxChatRound_') !== -1 || String(eumLooseRenameOne_).indexOf('UrlFetchApp') !== -1) return '받은 파일 이름 고치기가 바깥으로 보내는 길을 탐 — GAS만 써야 함';
      if (String(tg_handleUpdate_).indexOf('eumTgReply_') === -1 || String(tg_handleUpdate_).indexOf('eumTgPick_') === -1) return '봇 답장·「어느 사건?」 단추가 이음챗으로 가지 않음';
      if (String(eumSend_).indexOf('nxChatRound_') !== -1 || String(eumSend_).indexOf('nxJob_create_') !== -1) return '고객 말이 넥스(AI)로 저절로 넘어가는 길이 생김 — 이중구조 어긋남';
      // [2026-11-30 옛 번호 구멍 막기] 번호만 맞으면 방이 열리거나, 알림 문자가 맨 앞(옛) 번호로 가는 판으로 되돌아가면 알린다
      if (String(eumRoomFor_).indexOf('eumRoomNamed_') === -1) return '이음챗 — 번호만 맞으면 대화방이 열림(이름까지 견주는 줄이 빠짐 — 옛 번호를 받은 남이 들어올 수 있음)';
      if (String(eumTickSms_).indexOf('eumRoomCur_') === -1 || typeof eumAdmDropPhone_ !== 'function') return '이음챗 — 알림 문자가 지금 쓰는 번호로 가지 않거나 옛 번호를 떼는 길이 없음';
      if (String(eumAuth_).indexOf('EUM_IDLE_DAYS_') === -1) return '이음챗 — 오래 안 연 기기도 본인 확인 없이 열림(마지막으로 연 때를 따지는 줄이 빠짐)';
      // [2026-12-01] 세무사님이 먼저 여는 방 — 입구가 있고, 고객이 아직 안 들어온 방의 문자에는 글 앞부분이 실리지 않으며, 고객이 들어오면 그 표시가 지워지는지
      if (typeof eumAdmOpen_ !== 'function' || String(eumAdmin_).indexOf("'open'") === -1) return '이음챗 — 세무사님이 고객 방을 먼저 여는 입구가 없음';
      // [2026-12-17] 세무사님 증여 사건 「pdf뷰어 어플이 사용기간 만료」·「당초분만 보고 있었던 것」 → 「ㄱ으로 하자」 — 고객 화면 「열기」는 이음챗 안 보기 창(휴대폰 PDF 앱·다운로드 폴더를 거치지 않음), 같은 이름 다시 보낸 파일은 판 표시
      try { var hp = UrlFetchApp.fetch('https://netax.kr' + '/chat/?t=' + Date.now(), { muteHttpExceptions: true }); if (hp.getResponseCode() === 200) { var hs = hp.getContentText(); if (hs.indexOf('function pvOpen') === -1 || hs.indexOf('function fileVers') === -1) return '이음챗 — 고객 화면 「열기」가 보기 창이 아니라 내려받기로 돌아감(휴대폰 PDF 앱이 없으면 못 엶) 또는 같은 이름 파일 판 표시가 빠짐'; } } catch (e) {}
      // [2026-12-02] 고객관리에 휴대폰이 없는 같은 이름 고객을 열기 전에 여쭙고(새 문의 방으로 갈라지지 않게), 고르시면 그 방을 그분으로 잇는지
      if (typeof eumNoPhoneSameName_ !== 'function' || String(eumAdmOpen_).indexOf('eumNoPhoneSameName_') === -1 || String(eumAdmOpen_).indexOf('eumAdmLink_') === -1) return '이음챗 — 고객관리에 번호 없는 고객으로 방을 열면 사건에 이어지지 않는 새 문의 방이 됨';
      // [2026-12-01] 세무사님 「직권으로 방을 열면 자동으로 안내문자를 보내서 들어오도록 해야지」 — 여는 길이 안내 문자를 부르고, 문자 길이 안내 문자를 고르는지
      if (typeof eumInvite_ !== 'function' || String(eumAdmOpen_).indexOf('eumInvite_') === -1 || String(eumTickSms_).indexOf('m.inv') === -1 || String(eumAdmin_).indexOf("'invite'") === -1) return '이음챗 — 직권으로 연 방에 안내 문자가 가지 않음(고객이 들어오는 길을 모름)';
      // [2026-12-01] 세무사님 「이음챗에서 바로 고객사건을 만들수 있도록 하자」 — 사건 없이 받아 둔 글·파일을 새 사건으로 옮기는 입구
      if (typeof eumAdmAdopt_ !== 'function' || String(eumAdmin_).indexOf("'adopt'") === -1 || String(eumAdmAdopt_).indexOf('eumAdoptMsgs_') === -1 || typeof eumAdmCaseCheck_ !== 'function' || String(eumAdmin_).indexOf("'caseCheck'") === -1) return '이음챗 — 이음챗에서 만든 사건으로 받아 둔 파일을 옮기는 입구, 또는 이미 있는 사건을 먼저 보이는 입구(겹친 사건 막기)가 없음';
      // [2026-12-01] 알림 문자는 세무사님이 정하신 한 줄 하나(글 앞부분 없이, netax.kr 뒤를 띄어 씀) — 글 앞부분을 싣는 판으로 되돌아가면 알린다
      // [2026-12-01] 옛 메모 칸을 지우는 줄(delete mm.smsText)은 남아 있으므로, 문자 보내는 줄에 smsText가 실리는지만 본다(지우는 줄까지 세면 헛경고)
      if (/booking_sendSMS\([^;]*smsText/.test(String(eumTickSms_)) || String(eumTickSms_).indexOf('netax.kr 에서') === -1 || String(eumTickSms_).indexOf('남겼습니다. netax.kr') === -1 || String(eumRoomFor_).indexOf('m.pre') === -1) return '이음챗 — 알림 문자에 세무사님 글 앞부분이 실리거나 바로 가는 주소가 빠짐, 또는 고객이 들어와도 「아직 안 들어옴」 표시가 남음';
      if (typeof eumDayBump_ !== 'function' || String(eumOtpRequest_).indexOf('eumDayBump_') === -1) return '이음챗 — 인증번호 하루 횟수가 날짜 없이(6시간짜리 캐시로) 세어짐';
      // [2026-12-01 최고 속도] 새 글 기다려 받기 · 세무사님 글 빠른 길(작은 서버) — 작은 서버가 붙인 글은 캐시 번호로 기다리는 화면을 깨우고, 방 줄 마무리는 job 서버(replyAfter·1분 틱)가 한다
      if (typeof eumWait_ !== 'function' || typeof eumAdmLight_ !== 'function' || String(eumFastSend_).indexOf('eumVerBump_') === -1 || String(eumAdmFastReply_).indexOf('eumVerBump_') === -1) return '이음챗 — 새 글 기다려 받기 길이 없거나 보낸 글이 기다리는 화면을 깨우지 않음(상대 글이 늦게 뜸)';
      if (String(eumTick_).indexOf('eumFastFinishT_') === -1 || String(eumAdmin_).indexOf("'replyAfter'") === -1) return '이음챗 — 작은 서버로 보낸 세무사님 글의 마무리(알림 문자 때·안읽음·답 기다림 걷기)를 하는 길이 없음';
      // [2026-12-01 파이어베이스 실시간] 화면이 정한 글 번호로 시트에 한 번만 붙이고(실시간 저장소의 글과 같은 번호), 출입증 서버가 묻는 확인 길이 있어야
      if (typeof eumMidSeen_ !== 'function' || typeof eumFbCheck_ !== 'function' || String(eumFastSend_).indexOf('eumMidSeen_') === -1 || String(eumAdmFastReply_).indexOf('eumMidSeen_') === -1 || String(eumAdmLight_).indexOf("'fbok'") === -1) return '이음챗 — 실시간 길(파이어베이스)의 글 번호 맞추기나 출입증 확인 길이 없음(같은 글이 두 번 보이거나 실시간 길이 안 켜짐)';
      // [2026-12-03] 고객이 읽었나 — 고객 화면의 「여기까지 봤음」(eum_seen)을 받아 기기 줄에 적고, 세무사님 화면 방·목록이 그것으로 「읽음」·「고객 안 읽음」을 그려야
      if (typeof eumSeenMark_ !== 'function' || String(eumApi_).indexOf("'eum_seen'") === -1 || EUM_DH_.indexOf('읽음') === -1 || String(eumAdmRoomCore_).indexOf('eumReadAt_') === -1 || String(eumAdmRooms_).indexOf('custUnread') === -1) return '이음챗 — 고객이 읽었는지 받아 적는 길이나 세무사님 화면의 읽음 표시가 없음';
      const p = PropertiesService.getScriptProperties();
      if (!p.getProperty('PUBLIC_PAGE_KEY')) return '공개 화면 열쇠가 없어 고객 화면이 서버에 닿지 못함';
      return (p.getProperty('SOLAPI_API_KEY') && p.getProperty('SOLAPI_SENDER_PHONE')) ? '' : '솔라피 열쇠·발신번호 없음(인증번호·알림 문자를 못 보냄)';
    } },
    // [2026-12-01] 세무사님 「다. 세무사님 손이 줄게 (넥스·GAS 잇기) 는 모두 구현하자」·「대답 초안은 업무별로」·「서류 요청을 이음챗 글로」 — EumWork.js
    // [2026-12-01] 세무사님 「싸인을 해서 보내주고 싸인한 것을 받는 것을 해결할 수 있는 방법」 → 「권장대로 만들어라」 — 수임계약서·위임장을 이음챗에서 손가락 서명(EumSign.js)
    { 길: '서명 받기(보고서 탭 「서명 받기」 → 고객 이음챗 「서명할 문서」 → 서명·서명 기록 → 사건 「보고서」 서명본 · 위임장은 장부 서명일)', fn: function () {
      if (typeof eumAdmSignReq_ !== 'function' || typeof eumSignPut_ !== 'function' || typeof eumSignDone_ !== 'function') return 'EumSign.js가 이 판에 없음(clasp push 필요)';
      if (PUBLIC_ACTIONS_.indexOf('eum_sign_put') === -1 || PUBLIC_ACTIONS_.indexOf('eum_sign_done') === -1 || PUBLIC_ACTIONS_.indexOf('eum_sign_get') === -1) return '고객 서명 입구가 공개 목록에 없음 — 고객이 서명을 못 보냄';
      if (String(dispatchClientAction0_).indexOf('eum_sign_put') === -1 || String(eumApi_).indexOf('eumSignPut_') === -1) return '서버 입구가 서명을 받지 않음';
      if (String(eumAdmin_).indexOf('eumAdmSignReq_') === -1) return '세무사님 화면의 「서명 받기」가 서버에 닿지 않음';
      if (String(eumSignGet_).indexOf('eumDobGate_') === -1 || String(eumFile_).indexOf('eumDobGate_') === -1) return '서명할 문서·보낸 파일 열기에 생년월일 문이 빠짐';
      if (String(eumSignDone_).indexOf('poaSigned_') === -1 || typeof poaSigned_ !== 'function') return '위임장 서명본이 장부(서명일)로 가지 않음';
      if ([eumSignGet_, eumSignPut_, eumSignDone_, eumAdmSignReq_].some(function (f) { var t = String(f); return t.indexOf('UrlFetchApp') !== -1 || t.indexOf('nxChatRound_') !== -1; })) return '서명 길이 바깥 서비스·넥스(AI)를 부름 — 0원·고객 서류 바깥 전송 금지';
      return '';
    } },
    // [2026-12-09] 세무사님 「어제 여의치 않아서 그냥 백지에 자필로 받았다」 → 계획서 「권커푸배」 — 마주 앉아 세무사님 화면에 바로 서명(이음챗 방·사건 없이도)
    { 길: '여기서 서명 받기(보고서 탭 「✍ 여기서 서명 받기」 → 세무사님 화면에 고객 서명 → 서명본 · 사건이면 그 사건 「보고서」, 사건 없으면 「1 상담사건/상담확인서」에 원문과 함께)', fn: function () {
      if (typeof eumAdmSignHere_ !== 'function') return 'EumSign.js의 여기서 서명 받기가 이 판에 없음(clasp push 필요)';
      if (String(eumAdmin_).indexOf('eumAdmSignHere_') === -1) return '세무사님 화면의 「여기서 서명 받기」가 서버에 닿지 않음';
      var t = String(eumAdmSignHere_);
      if (t.indexOf('getConsultSharedFolder_') === -1 || typeof getConsultSharedFolder_ !== 'function') return '사건 없는 상담 고객의 서명본 둘 곳(「1 상담사건」)이 없음';
      if (t.indexOf('getFilesByName') === -1) return '같은 이름 서명본을 덮어쓸 수 있음';
      if (t.indexOf('UrlFetchApp') !== -1 || t.indexOf('nxChatRound_') !== -1) return '여기서 서명 길이 바깥 서비스·넥스(AI)를 부름 — 0원·고객 서류 바깥 전송 금지';
      return '';
    } },
    { 길: '이음챗 ↔ 넥스·GAS(넥스 읽기 eumchat·초안 카드 eum_draft·상담 요약 eum_summary · 받은 서류 → 요청자료 받음 · 답 기다림 → 봇·브리핑 · 처리일지 · 업무별 대답 초안·서류 요청 글)', fn: function () {
      if (typeof eumNexLookup_ !== 'function' || typeof eumEvMark_ !== 'function') return 'EumWork.js가 이 판에 없음(clasp push 필요)';
      if (String(job_lookup_).indexOf("'eumchat'") === -1) return '넥스 조회에 eumchat 없음 — 넥스가 이음챗을 못 읽음';
      if (typeof JOB_PROPOSE_ACTIONS_ === 'undefined' || !JOB_PROPOSE_ACTIONS_.eum_draft || String(JOB_PROPOSE_ACTIONS_.eum_draft.gas).indexOf('client:') !== 0) return '넥스 초안 카드(eum_draft)가 없거나 화면 입력칸이 아닌 서버로 감 — 넥스가 고객에게 바로 보내는 길이 생길 수 있음';
      if (String(job_buildProposal_).indexOf("op: 'summary'") === -1) return '넥스 상담 요약 카드가 op를 서버가 정하지 않음 — 넥스가 다른 이음챗 일(보내기)을 끼울 수 있음';
      if (Object.keys(JOB_PROPOSE_ACTIONS_).some(function (k) { return JOB_PROPOSE_ACTIONS_[k].gas === 'eum_admin' && k !== 'eum_summary'; })) return '넥스 카드에 이음챗 서버 입구를 여는 길이 더 생김(보내기 길일 수 있음)';
      if (typeof NR_READ_TOOLS_ !== 'undefined' && NR_READ_TOOLS_.test('job_lookup')) return '밤 넥스 읽기 도구에 job_lookup(이음챗 읽기 포함)이 들어감 — ㉥ 밤 넥스에게는 안 줌';
      if (String(eumTickAck_).indexOf('eumEvMark_') === -1) return '이음챗으로 받은 서류가 요청자료 「받음」 표시로 이어지지 않음';
      if (String(eumEvMark_).indexOf("'확보됨'") !== -1) return '받음 표시가 요청자료를 「확보됨」으로 바꿈 — 확보 완료는 세무사님이 누르셔야 함(㉦)';
      if (String(eumTick_).indexOf('eumTickWait_') === -1 || String(eumSend_).indexOf('m.wait') === -1 || String(eumAdmReply_).indexOf('m.wait') === -1) return '이음챗 답 기다림 알림이 이어지지 않음(고객 글 → 기다림 → 3시간 봇 → 답하면 걷힘)';
      if (String(brfTodo_).indexOf('eumBriefLine_') === -1) return '아침 브리핑에 이음챗 답 기다림 줄이 없음';
      var miss = ['docReq', 'noReply', 'summary'].filter(function (op) { return String(eumAdmin_).indexOf("'" + op + "'") === -1; });
      if (miss.length) return '이음챗 세무사님 입구에 없는 일: ' + miss.join('·');
      if (typeof eumLogTick_ !== 'function' || String(eumTickWait_).indexOf('booking_sendSMS') !== -1 || String(eumLogTick_).indexOf('booking_sendSMS') !== -1) return '세무사님 손 줄이기 길이 고객에게 문자를 보냄(또는 처리일지 저절로 남기기가 없음) — 고객에게 나가는 것은 세무사님 [보내기]뿐이어야 함';
      return '';
    } },
    // [2026-12-02] 세무사님 「사건에 잇기 전에 들어온 파일은 사건에 이을때 그 사건으로 이관되어야 한다」 / 「채팅내용은 자동으로 관리가 되지 않는 문제」 → 「권장대로 고치고 커푸배하라」
    { 길: '이음챗 ↔ 사건(잇기 = 받아 둔 파일 제출자료로·대화 처리일지에 저절로·넥스 사건 대화 한 줄·장부 근거 「이음챗 고객 글」)', fn: function () {
      if (typeof eumCaseTick_ !== 'function' || typeof eumCaseSync_ !== 'function' || typeof eumNexCaseHint_ !== 'function' || typeof eumQuoteCheck_ !== 'function') return 'EumChat.js·EumWork.js가 이 판에 없음(clasp push 필요)';
      if (String(eumTick_).indexOf('eumCaseTick_') === -1) return '1분 틱이 사건 잇기·처리일지 맞추기를 부르지 않음 — 잇기 전에 받은 파일이 사건으로 안 감';
      if (String(eumCaseTick_).indexOf('eumLogTick_') === -1) return '이음챗 대화가 처리일지에 저절로 남지 않음';
      if (String(eumCaseSync_).indexOf('amb') === -1 || String(eumCaseSync_).indexOf('hold') === -1) return '사건이 여럿일 때 받은 글·파일까지 저절로 잇게 됨 — 세무사님이 고르셔야 함';
      if (String(buildContextSystemPrompt).indexOf('eumNexCaseHint_') === -1) return '넥스 사건 대화에 이음챗 한 줄이 붙지 않음 — 넥스가 이음챗 글이 있는지 모름';
      if (String(ledgerNexSetBasis_).indexOf("'eum'") === -1 || String(ledgerNexGate_).indexOf('eumQuoteCheck_') === -1) return '장부가 이음챗 고객 글을 근거로 받지 않음 — 넥스 값이 「근거 서류 없음」으로 거절되어 비용만 듦';
      if ([eumCaseSync_, eumLogTick_, eumNexCaseHint_].some(function (f) { var t = String(f); return t.indexOf('booking_sendSMS') !== -1 || t.indexOf('UrlFetchApp') !== -1 || t.indexOf('nxChatRound_') !== -1; })) return '사건 잇기·처리일지·한 줄 길이 문자·바깥 서비스·넥스(AI)를 부름 — GAS만·0원이어야 함';
      return '';
    } },
    // [2026-12-22] 세무사님 「좌측에 창을 상하로 나누어 … 하단에는 이음챗」 / 「어느 경우든 넥스창은 연결되어야 한다」 → 「계획서에 반영하고 만들고 커푸배하라」
    //   사건 없는 이음챗 방은 넥스 「사람 대화」(방 번호로 묶음) — 사건이 생기면 그 사건 대화 앞에 이어 붙는다 · 늘 떠 있는 아래 칸이 안 읽음을 마음대로 걷지 않게
    { 길: '왼쪽 위아래(이음챗 늘 아래) — 사건 없는 방 = 넥스 사람 대화 · 사건 생기면 사건 대화로 이어 붙음 · 안 읽음은 보고 계실 때만', fn: function () {
      if (typeof eumNexPersonHint_ !== 'function') return 'EumWork.js 새 판이 이 서버에 없음(clasp push 필요)';
      if (String(buildContextSystemPrompt).indexOf('eumNexPersonHint_') === -1) return '넥스 사람 대화에 그분 이음챗 한 줄이 붙지 않음 — 넥스가 누구와 이야기하는지 모름';
      if (String(ai_convSave).indexOf('roomPid') === -1 || String(ai_convUnify).indexOf('roomPid') === -1) return '넥스 대화가 이음챗 방 번호를 남기지 않음 — 사건 없는 방마다 대화가 갈리지 않거나, 사건이 생겨도 이어 붙지 않음';
      if (String(eumAdmRoom_).indexOf('noSeen') === -1) return '이음챗 방 읽기가 늘 안 읽음을 걷음 — 아래 칸에 떠 있기만 해도 고객 글이 읽은 것으로 됨';
      if (String(eumNexPersonHint_).indexOf('nxChatRound_') !== -1 || String(eumNexPersonHint_).indexOf('UrlFetchApp') !== -1) return '사람 대화 한 줄이 넥스·바깥 서비스를 부름 — GAS만·0원이어야 함';
      return '';
    } },
    // [2026-12-17] 세무사님 「왜 ○○○ 사건이 이음챗과 넥스창이 자동연결되지 않나?」 → 권장 (나) 「권커푸배」 — 고객관리에 번호가 없어 「새 문의」가 된 방을
    //   같은 이름 고객·사건과 텔레그램 단추로 잇는다(저절로 잇지 않음)
    { 길: '이음챗 새 문의 방 ↔ 같은 이름 고객 사건(텔레그램 「이 사건으로 잇기」 → 넥스 창·이음챗이 서로 따라감)', fn: function () {
      if (typeof eumNameAskTick_ !== 'function' || typeof eumTgNameLink_ !== 'function') return 'EumChat.js 새 판이 이 서버에 없음(clasp push 필요)';
      if (String(eumCaseTick_).indexOf('eumNameAskTick_') === -1) return '5분 틱이 새 문의 방을 같은 이름 고객과 견주지 않음 — 번호 없는 고객이 들어오면 사건과 안 이어짐';
      if (String(eumNameAskTick_).indexOf('byT') === -1 || String(eumNameAskTick_).indexOf('nlNo') === -1) return '세무사님이 직접 여신 방·「잇지 않음」 하신 방에도 또 물음';
      if (String(eumNameAskTick_).indexOf('eumAdmLink_') !== -1) return '같은 이름만으로 저절로 이음 — 동명이인이 잘못 이어질 수 있음(세무사님 단추로만)';
      if (String(tg_handleUpdate_).indexOf('eumTgNameLink_') === -1 || String(tge_handleUpdate_).indexOf('eumTgNameLink_') === -1) return '넥스 봇·이음챗 봇이 「이 사건으로 잇기」 단추를 받지 않음';
      if (String(eumTgNameLink_).indexOf('eumAdmLink_') === -1) return '단추가 화면 「이 사건으로 잇기」와 다른 길로 잇는다';
      if (typeof eumNameAutoLink_ !== 'function' || String(eumCaseTick_).indexOf('eumNameAutoLink_') === -1) return '번호·이름 둘 다 같은 새 문의 방을 저절로 잇지 않음(12-22 ㉠)';
      if (String(eumNameAutoLink_).indexOf('c.both') === -1 || String(eumNameCands_).indexOf('byPhone && byName') === -1) return '번호·이름이 둘 다 같지 않은데도 저절로 이음 — 동명이인이 잘못 이어질 수 있음';
      return '';
    } },
    // [2026-12-02] 세무사님 「받은 파일을 반영하여 검토하라고 했는데 뭘 이렇게 헤메고 있나?」 → 「철저히 분석하여 조치하라 … 관련된 파일이 들어오면 자동으로 넥스가 검토를 이어서 하고 결과를 텔레그람으로 보고」
    { 길: '새 서류 ↔ 넥스 이어 하기(보관 폴더 사본은 안 깨움·뒤 일에 사건 형편·넥스가 일하는 동안 뒤 일 미룸·검토서 작성 중이면 저절로 이어 텔레그램 보고)', fn: function () {
      if (typeof nfRun_ !== 'function' || typeof nfNote_ !== 'function' || typeof nfBgContext_ !== 'function' || typeof nfChatBusy_ !== 'function') return 'NexFollow.js가 이 판에 없음(clasp push 필요)';
      if (String(cpWatchCase_).indexOf('nfKeepDir_') === -1) return '보관 폴더(_이전판 등) 사본을 새 서류로 읽음 — 넥스가 옛 결론을 다시 보고함';
      if (String(cpWatchCase_).indexOf('nfNote_') === -1 || String(cpWatchTick_).indexOf('nfRun_') === -1) return '새 서류가 와도 넥스가 검토를 잇지 않음(감시 → 줄 → 1분 틱 길이 끊김)';
      if (String(cpNexPrereadWake_).indexOf('nfBgTail_') === -1) return '뒤에서 도는 넥스가 사건 형편을 받지 못함 — 기다리던 서류를 「무관」으로 적음';
      // [2026-12-15 실사건] 사건 형편에 장부 확정 칸·GAS가 읽은 서류 주소가 실려야 뒤 일 넥스가 확정된 것을 되묻거나 파일 이름만 보고 「못 정한다」며 넘기지 않는다
      if (typeof nfLedgerFacts_ !== 'function' || String(nfBgContext_).indexOf('nfLedgerFacts_') === -1) return '뒤에서 도는 넥스가 장부 확정 칸·서류 주소를 못 받음 — 이미 확정된 것을 되묻고 파일 이름만으로 넘김';
      if (String(nfRun_).indexOf('nfChatBusy_') === -1 || String(cpNexMomentRun_).indexOf('nfChatBusy_') === -1) return '넥스가 일하는 동안 뒤 일 글이 답보다 먼저 끼어듦';
      // [2026-12-31 한 길로] 담당자를 깨우는 자리는 nfStart_ 하나 — 다른 자리가 다시 AI를 깨우면 같은 사건에 두 번 돈이 든다
      if ([cpWatchTick_, cpWatchCase_, nrTick_, nfGather_].some(function (f) { return /cpNexPrereadWake_|caseProcAiCall_|nxJob_create_/.test(String(f)); }) || String(nfStart_).indexOf('cpNexPrereadWake_') === -1) return '담당자를 깨우는 길이 둘로 갈라짐 — 감시·밤 모으기는 사건 받은함에 넣기만 해야 함';
      if (['or_guard_', 'or_actOn_', 'cs_logAdd_', 'cs_note_'].some(function (n) { return String(cpNexPrereadWake_).indexOf(n) === -1; })) return '싼 길에서 대표만 하실 일 막기·주간 통계·담당자 기준이 빠짐';
      if (typeof nfRelate_ !== 'function' || String(nfStart_).indexOf('nfRelate_') === -1) return 'GAS가 새 서류의 관련성을 먼저 가르지 않음 — 무관한 서류에도 넥스 비용이 듦';
      if (String(tg_jobDone_).indexOf('tg.auto') === -1 || String(nxJob_appendToConv_).indexOf("'follow'") === -1) return '저절로 이어 한 결과가 텔레그램·대화에 제대로 가지 않음';
      // [2026-12-23 넥스 봇 글 재검토] 알림 한 줄 — 빠지면 텔레그램에 보고 전체가 다시 가거나 「그대로」까지 오고, 같은 일을 두 번 한다
      if (typeof nfTakeAlert_ !== 'function' || String(nxJob_applyRes_).indexOf('nfTakeAlert_') === -1 || String(nfStart_).indexOf('알림: [바뀜]') === -1) return '이어 하기 보고에서 「알림:」 한 줄을 떼지 않음 — 텔레그램에 긴 글이 다시 감';
      if (typeof nfClaim_ !== 'function' || String(nfRun_).indexOf('nfClaim_') === -1) return '이어 하기 줄을 꺼내기 전에 시작함 — 1분 틱 둘이 겹치면 같은 일을 두 번 함';
      if (typeof tg_trim_ !== 'function' || String(tg_send_).indexOf('tg_trim_') === -1 || typeof brfCompose_ !== 'function' || String(brfBuild_).indexOf('brfCompose_') === -1) return '알림 마지막 다듬기·짧은 아침 브리핑이 이 판에 없음(Telegram.js·Briefing.js)';
      if (String(nxJob_applyRes_).indexOf('nxJob_dropSeenDocs_') === -1) return '원본 첨부가 대화에 끝까지 실려 다님 — 한 번 지시에 비용이 몇 배';
      // [2026-12-08 넥스 답 검문] 답이 세무사님께 나가기 전에 GAS가 재고 거르는 길 — 빠지면 넥스 답이 다시 길어지고 GAS 이야기가 섞인다
      if (typeof nxGateApply_ !== 'function' || typeof nxGateStep_ !== 'function' || String(nxJob_applyRes_).indexOf('nxGateApply_') === -1 || String(nxJob_applyRes_).indexOf('nxGateStep_') === -1) return '넥스 답이 검문(차례별 한도·GAS 이야기 거르기) 없이 나감';
      if (String(nxJob_snap_).indexOf('gate') === -1 || String(nxJob_appendToConv_).indexOf('nxGateForMsg_') === -1) return '검문 결과(회색 GAS 줄·원래 답)가 화면·대화로 가지 않음';
      if (nxGateRun_('근거 확인 ✅4, 세액 대조 일치.\n결론은 그대로입니다.', { kind: 'save' }).text.indexOf('근거 확인') !== -1) return '검문이 GAS 이야기 문장을 거르지 못함';
      // [2026-12-08 말하기 — 오너와 비서] 말하기 답은 「말할 것」과 「물음」으로 갈려 화면에 가야 물음을 하나씩 묻는다
      if (typeof nxGateTalkParts_ !== 'function' || String(nxGateApply_).indexOf('asks') === -1 || String(nxGateForMsg_).indexOf('asks') === -1) return '말하기 답이 말할 것·물음으로 갈리지 않음 — 물음이 한꺼번에 읽힘';
      if ([nfNote_, nfRun_, nfBgContext_, nfChatBusy_].some(function (f) { var t = String(f); return t.indexOf('booking_sendSMS') !== -1 || t.indexOf('UrlFetchApp') !== -1 || t.indexOf('eumAdmReply_') !== -1; })) return '이어 하기 길이 문자·바깥 서비스·고객에게 보내기를 부름 — 고객에게 나가는 것은 세무사님뿐이어야 함';
      return '';
    } },
    // [2026-12-10] 세무사님 「이음챗으로 들어오는 글이나 파일에 모두 반응하도록 하고, 수동으로 폴더에 들어오는 파일도 반응하도록 하라」
    //  / 「마지막 파일이나 글이 들어오고 나서 충분한 시간을 기다렸다가 반응하면 되지 않나?」 → 「권커푸배」
    { 길: '이음챗 고객 글·파일·손으로 넣은 파일 → 사건 기록·장부 기록 → 사건 시계(서류는 조용 20분·한도 2시간, 사실이 적힌 글만 왔으면 저녁 6시 뒤 하루치를 모아) → 사건 담당자 한 번 → 놓친 것은 밤 모으기', fn: function () {
      if (typeof nfEumScan_ !== 'function' || typeof nfTextVerdict_ !== 'function' || typeof nfEumPending_ !== 'function') return 'NexFollow.js 고객 글 길이 이 판에 없음(clasp push 필요)';
      if (String(cpWatchTick_).indexOf('nfEumScan_') === -1) return '1분 틱이 이음챗 고객 글을 훑지 않음 — 글이 사건·넥스·검토서에 닿지 않음';
      if (String(nfRun_).indexOf('NF_SETTLE_MS_') === -1 || String(nfRun_).indexOf('NF_CAP_MS_') === -1) return '사건 시계가 끊김 — 글·서류가 이어 들어오는 동안에도 넥스를 깨움(또는 한도 없이 기다림)';
      if (String(nfStart_).indexOf('nfEumPending_') === -1 || String(cpNexPrereadWake_).indexOf('o.texts') === -1) return '고객 글이 넥스 이어 하기·미리 읽기에 실리지 않음';
      if (typeof nfTextFact_ !== 'function' || nfTextFact_('내일 몇 시에 방문하면 될까요?') || nfTextFact_('서류는 내일 보내드리겠습니다') || !nfTextFact_('작년 3월에 아파트를 5억에 팔았어요') || !nfTextFact_('다른 가구원이 소유한 주택은 없습니다')) return '넥스를 깨울 고객 글 가름이 틀림(약속·재촉은 안 깨우고 사실 글은 깨움, 12-30)';
      if (String(nfGather_).indexOf('nfEumPending_') === -1) return '밤 모으기가 놓친 고객 글을 받은함에 넣지 않음';
      if (String(cpPrereadTick).indexOf('Drive.Changes') === -1) return '다른 폴더에서 옮겨 넣은 파일이 「돌아가며 보기」 차례까지 늦게 잡힘(바뀐 것 목록 안 읽음)';
      if (nfTextVerdict_('네 감사합니다').v !== '무관' || nfTextVerdict_('작년 3월에 아파트를 5억에 팔았어요').v !== '관련') return 'GAS 고객 글 가름이 틀림(인사는 무관·사실 글은 관련)';
      if ([nfEumScan_, nfNoteText_, nfPut_, nfGather_].some(function (f) { var t = String(f); return t.indexOf('booking_sendSMS') !== -1 || t.indexOf('UrlFetchApp') !== -1 || t.indexOf('eumAdmReply_') !== -1 || t.indexOf('caseProcAiCall_') !== -1; })) return '고객 글 훑기가 문자·바깥 서비스·고객에게 보내기·AI를 부름 — GAS만·0원이어야 함';
      return '';
    } },
    // [2026-11-27] 세무사님 「넥스시스템만으로도 완전한 독립적인 업무처리」 — 보기 창·압축·메일 첨부·달력이 화면과 넥스에 같은 입구로
    { 길: '넥스 독립 업무처리(메일 첨부 → 사건 폴더·압축 풀기·파일 보기 창 — 넥스 카드 mail_attach_save·zip_unzip·file_view, 조회 mail_read)', fn: function () {
      if (typeof sf_dispatch_ !== 'function') return 'Standalone.js가 이 판에 없음(clasp push 필요)';
      if (String(dispatchClientAction0_).indexOf('SF_ACTIONS_') === -1) return '서버 입구가 sf_ 묶음을 받지 않음';
      if (typeof JOB_PROPOSE_ACTIONS_ === 'undefined' || !JOB_PROPOSE_ACTIONS_.mail_attach_save || !JOB_PROPOSE_ACTIONS_.zip_unzip || !JOB_PROPOSE_ACTIONS_.file_view) return '넥스 제안 길에 mail_attach_save·zip_unzip·file_view 중 빠진 것';
      if (String(job_lookup_).indexOf("'mail_read'") === -1) return '넥스 조회에 mail_read 없음';
      if (typeof tcUnzip_ !== 'function') return '압축 풀기 함수(tcUnzip_)가 없음(서류 읽기와 같은 함수여야 함)';
      return '';
    } },
    // [2026-12-22] 세무사님 「사건폴더 안에 있는 것을 눌렀다는 것은 … 사건폴더 밖에 있는 것을 눌렀다는 것은, 사건폴더 안으로 가져오려고 하는 것이다」 / 「넥스에 내재되어 있는 기능을 바로 수행하려고 누를 수도 있다」
    { 길: '탐색기 보내기 › 넥스 파일 창(옮기기·가져오기·되돌리기·처리일지 — 화면 FV.panel과 넥스 screen_action이 같은 입구)', fn: function () {
      if (typeof sfFpInfo_ !== 'function' || typeof sfFpMove_ !== 'function' || typeof sfFpUndo_ !== 'function') return 'Standalone.js 파일 창 입구가 이 판에 없음(clasp push 필요)';
      if (['sf_fp_info', 'sf_fp_subs', 'sf_fp_move', 'sf_fp_undo', 'sf_fp_log', 'sf_fp_text'].some(function (a) { return SF_ACTIONS_.indexOf(a) === -1; })) return 'sf_ 묶음에 파일 창 입구가 빠짐';
      var mv = String(sfFpMove_);
      if (mv.indexOf('사건 폴더는 옮기지 않습니다') === -1) return '파일 창이 사건 폴더 자체를 옮기는 것을 막지 않음';
      if (mv.indexOf('makeCopy') === -1 || mv.indexOf('sfFpSystem_') === -1) return '업무관리자·총괄관리자 파일을 옮기지 않고 복사하는 길이 없음';
      if (mv.indexOf('sfFpJournal_') === -1 || mv.indexOf('fp_undo_') === -1) return '파일 창이 처리일지·되돌리기 기록을 남기지 않음';
      if (mv.indexOf('UrlFetchApp') !== -1 || mv.indexOf('callClaude') !== -1) return '파일 창이 바깥 서비스·AI를 부름 — 0원이어야 함';
      return '';
    } },
    // [2026.11.29] 세무사님 「나는 채팅창이 뜨고 오른쪽에 창을 두고 보고 작업하는 것이 대부분이다」 — 저절로 정리: 1분 틱 → 넥스 창이 뒤에서 펴기·나누기 → 채팅 GAS 줄·오른쪽 칸 → 넥스도 같은 되돌리기
    { 길: '서류 저절로 정리(1분 틱 → 넥스 창 뒤 일 → 채팅 GAS 줄·사건 자료 칸, 넥스 doc_organize tidy_*)', fn: function () {
      if (typeof atRun_ !== 'function' || typeof atScreenJob_ !== 'function' || typeof atSplitDone_ !== 'function') return 'AutoTidy.js가 이 판에 없음(clasp push 필요)';
      if (String(cpPrereadTick).indexOf('atRun_') === -1) return '1분 틱이 저절로 정리를 부르지 않음';
      var cpSrc = String(typeof caseProc0_ === 'function' ? caseProc0_ : caseProc_); if (cpSrc.indexOf('autoTidyJob') === -1 || cpSrc.indexOf('autoTidySplitDone') === -1) return '서버 입구에 넥스 창 뒤 일(autoTidyJob·autoTidySplitDone)이 없음';
      if (String(caseProcAiExec_).indexOf('tidy_undo') === -1) return '넥스 doc_organize에 저절로 정리 되돌리기(tidy_undo)가 없음';
      const scr = atProps_(AT_SCREEN_PROP_), old = Object.keys(scr).filter(function (k) { return Date.now() - scr[k] > 3 * 864e5; }).length;
      return old ? '넥스 창이 사흘 넘게 처리하지 못한 사건 ' + old + '개(펴기·나누기 남음) — 넥스 창을 열면 처리됨' : '';
    } },
    // [2026.12.01] 세무사님 「한 사건의 제출자료 폴더를 봐라 … 전혀 정리가 되어 있지 않다」 — 수정 시각이 옛 파일(스캔·PC에서 넣음)도 정리 줄에 오르게
    { 길: '저절로 정리 줄에 오르는 길(만든 시각 검색·서류 변동 감시·진행 사건 돌아보기·배포 뒤 한 번 훑기)', fn: function () {
      if (typeof atWatchNote_ !== 'function' || typeof atSweepPick_ !== 'function' || typeof atBackfillRun_ !== 'function') return '정리 줄에 올리는 함수가 이 판에 없음(clasp push 필요)';
      const tk = String(cpPrereadTick); if (tk.indexOf('createdTime') === -1) return '1분 틱이 「만든 시각」으로 찾지 않음 — 스캔·PC에서 넣은 파일이 빠짐';
      if (tk.indexOf('atSweepPick_') === -1) return '1분 틱이 진행 사건을 돌아가며 보지 않음';
      if (String(cpWatchCase_).indexOf('atWatchNote_') === -1) return '서류 변동 감시가 찾은 새 파일을 정리 줄에 안 넘김';
      if (String(atRun_).indexOf('atBackfillRun_') === -1) return '배포 뒤 한 번 훑기를 안 부름';
      if (String(cpWatchTick_).indexOf("'sweep'") === -1) return '돌아보기만 한 사건에서도 넥스를 깨울 수 있음(비용)';
      return '';
    } },
    // [2026-12-24] 1분 예약 줄이기 — 바뀐 것 목록 하나로 찾기 → 2분 조용하면 한 번에 → 바뀐 파일만 맞춤(TickSlim.js). 헛걸음을 던 자리가 빠지거나 줄이 막히면 여기서 드러난다
    { 길: '1분 예약(바뀐 것 목록 → 조용한 줄 → 사건 기록 맞춤, 첫 바퀴는 밤 한 번)', fn: function () {
      if (typeof tsFind_ !== 'function' || typeof tsDue_ !== 'function' || typeof tsFilesOnly_ !== 'function') return 'TickSlim.js가 이 판에 없음(clasp push 필요)';
      const tk = String(cpPrereadTick); if (tk.indexOf('tsFind_') === -1 || tk.indexOf('tsDue_') === -1) return '1분 틱이 바뀐 것 목록·조용한 줄을 쓰지 않음';
      if (String(cpWatchTick_).indexOf('tsDone_') === -1 || String(cpWatchCase_).indexOf('tsFilesOnly_') === -1) return '맞춘 사건을 조용한 줄에서 빼지 않음';
      if (String(cpFirstPassScan_).indexOf('tsFirstPassPlan_') === -1) return '첫 바퀴 찾기가 밤 한 번·새 진행 사건 규칙을 쓰지 않음';
      const q = tsQuietLoad_(), old = Object.keys(q).filter(function (k) { return Date.now() - q[k].f > 3600000; }).length;
      return old ? '바뀐 서류가 한 시간 넘게 맞춰지지 않은 사건 ' + old + '개' : '';
    } },
    // [2026-12-01] 세무사님 「서식만 만들고 실제 작성은 내가 하거나 넥스에게 시킬 것이다」 — 수임계약서 양식 하나(업무 넷) = 보고서 탭 「수임계약서 만들기」 = 넥스 save_file_to_folder reportKind 수임계약서
    { 길: '수임계약서(보고서 탭·넥스 저장 → 사건 「보고서」 수임계약서_업무.md, 양식 = 보고서템플릿 수임계약서.md)', fn: function () {
      if (!reportKindOf_('수임계약서') || !reportKindOf_('수임계약서_세무조사.md')) return '보고서 종류표에 수임계약서 없음';
      if (JSON.stringify(typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).indexOf('수임계약서') === -1) return '넥스 저장 도구 종류에 수임계약서 없음';
      const f = getReportTemplateFolder_(); if (!f) return '보고서템플릿 폴더를 찾지 못함';
      const it = f.getFilesByName('수임계약서.md'); if (!it.hasNext()) return '보고서템플릿에 수임계약서.md 양식 없음(넥스가 읽을 양식)';
      const t = it.next().getBlob().getDataAsString('UTF-8');
      // [2026-12-02] 업무 24가지(세무사님 「업무별 수임계약서와 제안서 서식을 모두 만들라」) — 화면 reportwriter.html RW_CONTRACT_WORKS_ 와 같은 이름
      const miss = CONTRACT_WORK_KEYS_.filter(function (w) { return t.indexOf('업무:' + w + ' 시작') === -1; });
      if (t.indexOf('갑:법인 시작') === -1) miss.push('갑 법인 칸');
      return miss.length ? '수임계약서 양식에 업무 묶음 없음: ' + miss.join('·') : '';
    } },
    // [2026-12-02] 세무사님 「업무별 수임계약서와 제안서 서식을 모두 만들라」 — 용역제안서(보고서 탭 「제안서 만들기」·넥스 저장 reportKind 용역제안서, 양식 = 보고서템플릿 용역제안서.md, 업무 묶음은 계약서와 같음)
    { 길: '용역제안서(보고서 탭·넥스 저장 → 사건 「보고서」 용역제안서_업무.md, 양식 = 보고서템플릿 용역제안서.md)', fn: function () {
      if (!reportKindOf_('용역제안서') || !reportKindOf_('용역제안서_기장대리.md')) return '보고서 종류표에 용역제안서 없음';
      if (JSON.stringify(typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).indexOf('용역제안서') === -1) return '넥스 저장 도구 종류에 용역제안서 없음';
      const f = getReportTemplateFolder_(); if (!f) return '보고서템플릿 폴더를 찾지 못함';
      const it = f.getFilesByName('용역제안서.md'); if (!it.hasNext()) return '보고서템플릿에 용역제안서.md 양식 없음';
      const t = it.next().getBlob().getDataAsString('UTF-8');
      const miss = CONTRACT_WORK_KEYS_.filter(function (w) { return t.indexOf('업무:' + w + ' 시작') === -1; });
      return miss.length ? '용역제안서 양식에 업무 묶음 없음: ' + miss.join('·') : '';
    } },
    // [2026-12-02] 세무사님 「업무별 위임장은 관련규정상 조금씩 다를 수 있으므로 각각 확인해야 한다」 — 관청 서식(서식표) 23장: 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」 → 양식 = 보고서템플릿 같은 이름 .md, 서명 받기 종류 sform
    { 길: '관청 서식(보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」 → 사건 「보고서」, 양식 = 보고서템플릿 서식 이름 .md, 이음챗 서명 받기)', fn: function () {
      const f = getReportTemplateFolder_(); if (!f) return '보고서템플릿 폴더를 찾지 못함';
      // [2026-12-17] 법제처 원본을 옮긴 서식(REPORT_SFORM_PDF_FROM_ 뒤)은 저장소 판 양식을 받아 쓰므로 드라이브 파일은 손 서식만 본다
      const hand = typeof REPORT_SFORM_PDF_FROM_ === 'number' ? REPORT_SFORM_LABELS_.slice(0, REPORT_SFORM_PDF_FROM_) : REPORT_SFORM_LABELS_;
      const miss = hand.filter(function (l) { return !reportKindOf_(l) || !f.getFilesByName(l + '.md').hasNext(); });
      if (REPORT_SFORM_LABELS_.some(function (l) { return !reportKindOf_(l); })) return '관청 서식 종류표에 없는 이름이 있음';
      // [2026-12-17] 드라이브에 없어도 저장소 판(NXF_TPL_URL_)이 있으면 넥스·화면 모두 받아 쓴다 — 둘 다 없을 때만 끊김. 원본 옮긴 서식은 처음·끝 두 장만 저장소 판 확인
      const pdf = typeof REPORT_SFORM_PDF_FROM_ === 'number' ? REPORT_SFORM_LABELS_.slice(REPORT_SFORM_PDF_FROM_) : [];
      const probe = miss.concat(pdf.length ? [pdf[0], pdf[pdf.length - 1]] : []);
      if (probe.length && typeof NXF_TPL_URL_ === 'string') {
        const rs = UrlFetchApp.fetchAll(probe.map(function (l) { return { url: NXF_TPL_URL_ + encodeURIComponent(l) + '.md', muteHttpExceptions: true }; }));
        const none = probe.filter(function (l, i) { return rs[i].getResponseCode() !== 200 || !NXF_MARK_RE_.test(rs[i].getContentText('UTF-8')); });
        if (none.length) return '관청 서식 양식 없음(드라이브·저장소 판 모두): ' + none.join('·');
      } else if (miss.length) return '관청 서식 양식 없음: ' + miss.join('·');
      if (String(eumAdmSignReq_).indexOf('sform') === -1) return '서명 받기가 관청 서식(sform)을 받지 않음';
      return '';
    } },
    // [2026-12-16] 세무사님 「서식을 만들때 내가 장식용으로 만들었겠냐?」 / 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다」
    //  — 서식 142장 = 넥스 office_form(NexForm.js) = 보고서 탭 「관청 서식 만들기」, 화면 입구 전부 = 넥스 screen_action(NexScreen.js 표), 서식 흉내 글은 저장 거절
    { 길: '넥스가 화면 일 전부 대행(서식 office_form·화면 입구·화면 단추 대장 screen_action·서식 흉내 저장 거절 nxfGate_)', fn: function () {
      if (typeof nxfNexTool_ !== 'function' || typeof nexScreenRun_ !== 'function' || typeof NEX_SCREEN_GEN_ === 'undefined') return 'NexForm.js·NexScreen.js·NexScreenGen.js가 이 판에 없음(clasp push 필요)';
      if (leadTools().indexOf('office_form') === -1) return '사건 대화 도구에 office_form 없음';
      if (!JOB_AI_TOOLS_.some(function (t) { return t.name === 'screen_action'; })) return '넥스 대화 도구에 screen_action 없음';
      if (typeof NR_READ_TOOLS_ !== 'undefined' && (NR_READ_TOOLS_.test('office_form') || NR_READ_TOOLS_.test('screen_action'))) return '쓰는 도구라 밤 넥스 읽기 도구에 넣지 않음';
      var noKind = Object.keys(NEX_SCREEN_GEN_).filter(function (a) { return !nexScreenSpec_(a); });
      if (noKind.length) return '화면 입구 중 넥스가 못 쓰는 것 ' + noKind.length + '개: ' + noKind.slice(0, 6).join(', ');
      // [12-16 「권커푸배」] 화면 단추 대장(화면 조립 때 저절로) — 서버가 읽고, 단추 하나를 [실행] 카드로 내고, 세무사님만 하실 단추는 거절하나
      var btns; try { btns = nexScreenButtons_(true); } catch (e) { return '화면 단추 대장을 못 읽음: ' + e.message; }
      if (btns.length < 800) return '화면 단추 대장이 너무 적음(' + btns.length + '개)';
      var pr = nexScreenPress_('reportwriter|#dlPdf', {}, '');
      if (!pr.card || pr.card.gasAction !== 'client:press') return '화면 단추 누르기 카드가 안 나옴: ' + JSON.stringify(pr).slice(0, 120);
      if (!nexScreenPress_('settings|#stBtnGhToken', {}, '').error) return '세무사님만 하실 단추(깃허브 열쇠)를 넥스가 누르려 함';
      var noForm = REPORT_SFORM_LABELS_.filter(function (f) { var r = nxfResolve_(f); return r.error || r.form !== f; });
      if (noForm.length) return '서식 이름을 넥스가 못 찾음: ' + noForm.slice(0, 5).join(', ');
      if (!nxfGate_('증여세신고서.md', '# 증여세 과세표준신고서 (작성용 초안)') || !nxfGate_('연부연납신청서.md', '# 연부연납허가신청서 초안')) return '서식 흉내 글 저장 거절이 안 걸림';
      if (nxfGate_('종합검토서.md', '# 종합검토서') || nxfGate_('경정청구서.md', '# 경정청구 이유')) return '보고서 저장까지 거절함(헛걸림)';
      if (String(caseProcAiExec_).indexOf("'office_form'") === -1) return '사건 도구 실행에 office_form 갈래 없음';
      if (String(callClaude).indexOf("'screen_action'") === -1 || String(callClaude).indexOf('nxfGate_') === -1) return '넥스 대화 실행에 screen_action·서식 거절 갈래 없음';
      return '';
    } },
    // [2026-12-17] 세무사님 「자동채움 목적으로 이 MD서식을 구현하는 것이다」 — 칸 지도 자동채움 한 함수(SformFill.js)를 보고서 탭(sform_fill)·넥스 office_form이 같이 씀,
    //  못 받은 칸은 장부 「물어볼 것」으로 청함(확보 고리)
    { 길: '서식 칸 지도 자동채움(SformFill.js sfFill_) — 보고서 탭 sform_fill · 넥스 office_form do=get · 장부에 청함', fn: function () {
      if (typeof sfFill_ !== 'function' || typeof sfClassify_ !== 'function') return 'SformFill.js가 이 판에 없음(서버에 올려야 함)';
      if (String(dispatchClientAction0_).indexOf('SFORM_ACTIONS_') === -1) return '서버 입구가 sform_ 묶음을 받지 않음';
      if (String(nxfNexTool_).indexOf('sfFill_') === -1) return '넥스 office_form이 자동채움 함수를 안 씀';
      var a = sfClassify_('신청인 (양도자) 성명'), b = sfClassify_('접수번호'), d = sfClassify_('세무대리인 주민등록번호');
      if (a.kind !== 'fill' || a.field !== 'name' || b.kind !== 'office' || d.party !== 'agent' || d.field !== 'regNo') return '칸 이름 갈래 가르기가 어긋남';
      try { var tp = nxfTemplate_('농어촌주택등취득자에대한과세특례신고서'); if (tp.error) return '법정서식 양식을 못 받음: ' + tp.error; if ((tp.md.match(/⚠\[확인필요:/g) || []).length < 10) return '법정서식 양식에 칸 지도(칸 표시)가 없음'; } catch (e) { return '법정서식 양식 읽기 오류: ' + e; }
      return '';
    } },
    // [2026-12-17] 세무사님 「신고서 본체도 만들어라. 그리고 md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」
    //  — 국세 신고서 본체(증여 10호·상속 9호·양도 84호) md 서식 = 넥스 office_form do=make = 보고서 탭 「관청 서식 만들기」(taxret_make), 목록에 없는 서식은 「없다」
    { 길: '국세 신고서 본체 md 서식(저장된 계산 → 엔진 → 원본 칸 지도 → 양식, NexTaxReturn.js) · 없는 서식은 「없다」', fn: function () {
      if (typeof txrMake_ !== 'function' || typeof txrCodeFns_ !== 'function') return 'NexTaxReturn.js·TxrCodesGen.js가 이 판에 없음(clasp push 필요)';
      var miss = Object.keys(TXR_FORMS_).filter(function (k) { return REPORT_SFORM_LABELS_.indexOf(k) === -1; });
      if (miss.length) return '서식 목록에 신고서 없음: ' + miss.join(', ');
      if (String(dispatchClientAction0_).indexOf('TAXRET_ACTIONS_') === -1) return '서버 입구가 taxret_ 묶음을 받지 않음';
      if (nxfResolve_('증여세신고서').form !== '증여세과세표준신고서' || nxfResolve_('별지 제84호').form !== '양도소득세과세표준신고서') return '신고서 부르는 말을 서식으로 못 찾음';
      // [2026-12-17] 법정서식 471장이 들어와 소득·법인·부가 신고서도 있음 — 「없는 서식」 보기는 지방세 신고서(신고서식은 만들지 않음, 10-02)
      if (!nxfResolve_('취득세신고서').none) return '목록에 없는 신고서를 「없다」고 하지 않음';
      var g1 = nxfGate_('취득세신고서.md', '# 취득세 신고서 초안') || '';
      if (g1.indexOf('없습니다') === -1) return '없는 서식 흉내 글 거절에 「없다」 안내가 없음';
      var g2 = nxfGate_('증여세신고서.md', '# 증여세 신고서 초안') || '';
      if (g2.indexOf('do=make') === -1) return '증여세 신고서 흉내 글 거절이 office_form do=make로 안내하지 않음';
      try { var nf = txrNF_(); if (!nf.mappers['증여10호'] || !nf.mappers['상속9호'] || !nf.mappers['양도84호']) return '원본 서식 출력 모듈에 신고서 칸 지도 없음'; } catch (e) { return '원본 서식 출력 모듈을 못 받음: ' + String(e && e.message || e).slice(0, 80); }
      return '';
    } },
    // [2026-11-27] 세무사님 「그래야 넥스가 위임,해임을 처리할 수 있다」 — 넥스 poa_form = 보고서 탭 「위임장 만들기」 = 같은 서버(Poa.js), 장부 「세무대리 위임」, 규정서식 그리개
    { 길: '세무조사 위임장·위임해지(넥스 poa_form·보고서 탭 단추 → Poa.js → 사건 「보고서」 md·장부 poa.*)', fn: function () {
      if (typeof poa_dispatch_ !== 'function' || typeof poaNexTool_ !== 'function') return 'Poa.js가 이 판에 없음(clasp push 필요)';
      if (String(dispatchClientAction0_).indexOf('POA_ACTIONS_') === -1) return '서버 입구가 poa_ 묶음을 받지 않음';
      if (leadTools().indexOf('poa_form') === -1) return '사건 대화 도구에 poa_form 없음';
      if (typeof NR_READ_TOOLS_ !== 'undefined' && NR_READ_TOOLS_.test('poa_form')) return 'poa_form은 파일·장부에 쓰는 도구라 밤 넥스 읽기 도구에 넣지 않음';
      if (!reportKindOf_('위임장') || !reportKindOf_('위임해지')) return '보고서 종류표에 위임장·위임해지 없음';
      if (TAX_AGENT_SETTINGS_KEYS_.indexOf('taxAgentAddr') === -1) return '설정 세무대리인 정보에 사업장 주소 칸 없음';
      // [2026-12-01] 세무사님 「간단한 것 아닌가?」 — 도구 결과가 넥스에게 {"ok":true}로만 가서 넥스가 파일 목록·읽기로 두 번 더 오갔다.
      //  위임장·금융거래(bank_merge·bank_note)처럼 사건처리 모양이 아닌 결과도 칸이 넘어가는지 본다.
      var sumT = caseProcAiSummarize_('poa_form', { ok: true, name: '위임장.md', 확인할칸: ['조사기간'], 상태: { 상태: '위임 중' }, 안내: '저장했습니다' });
      if (sumT.indexOf('조사기간') === -1 || sumT.indexOf('위임 중') === -1) return '도구 결과 요약이 위임장 결과 칸을 버림 — 넥스가 {"ok":true}만 받음';
      return '';
    } },
    // [2026-12-01 짐 줄이기 ㉡㉢] 계산기는 이름만 두고 도구 찾기로 싣는다 — 찾는 도구가 빠지면 넥스가 계산기를 못 찾아 암산할 수 있다.
    //  AI 서버가 도구 찾기·1시간 받아 두기를 거절하면 Code.js가 6시간 예전 방식으로 돌리고 그 까닭을 nx_toolsearch_off에 남긴다 — 그때는 여기서 알린다.
    { 길: '넥스 계산기 도구 찾기(이름만 둔 계산기 → 도구 찾기로 실음, 거절되면 예전 방식)', fn: function () {
      var off = ''; try { off = CacheService.getScriptCache().get('nx_toolsearch_off') || ''; } catch (e) { }
      if (off) return 'AI 서버가 도구 찾기·1시간 받아 두기를 거절해 6시간 예전 방식(계산기 처음부터 실음)으로 돌고 있음: ' + off.slice(0, 120);
      var pt = callClaude({ __probe: SYS_AUDIT_PROBE_, context: {}, messages: [{ role: 'user', content: 'x' }] }, DEFAULT_MODEL, {}, {}, 1000, { static: '', dynamic: '' }, '');
      var ts = (pt && pt.probeTools) || [];
      if (!ts.some(function (t) { return t.name === 'tool_search_tool_bm25'; })) return '도구 찾기가 넥스 도구 목록에 없음';
      var def = ts.filter(function (t) { return t.defer; }).map(function (t) { return t.name; });
      if (def.indexOf('calculate_transfer_tax') === -1 || def.indexOf('calculate_inheritance_tax') === -1) return '계산기가 이름만 둔 목록에 없음 — 넥스가 찾아도 못 실음';
      if (def.some(function (n) { return !TAX_TOOL_TO_CATEGORY_[n]; })) return '계산기 아닌 도구가 이름만 둔 목록에 들어감';
      return '';
    } },
    // [2026-12-30 가-4] 사건 일은 세목·업무유형·말씀을 보고 GAS가 도구를 미리 꺼내고 나머지는 이름만 둔다(Code.js NX_TOOL_LATER_)
    { 길: '두 답 견주기 — 견주는 동안 사건·장부를 고치지 않고, 넥스가 대신 고르지 못함(설정 › 조직·지침)', fn: function () { // [2026-12-30 나-2]
      if (typeof nxCmpAct_ !== 'function' || typeof nxCmpHold_ !== 'function') return '받칠 서버 함수가 없음';
      if ([caseProcPatch_, caseProcStore_, ledgerMutate_, work_updateCase].some(function (f) { return String(f).indexOf('nxCmpHold_') < 0; })) return '견주는 동안 사건·장부 저장을 막는 줄이 빠짐';
      if (nxCmpTool_('case_ledger', { do: 'set' }) == null || nxCmpTool_('save_file_to_folder', {}) == null) return '견주는 동안 쓰기 도구가 실행될 수 있음';
      if (nexScreenSpec_('nx_compare')[0] !== 'o') return '넥스가 견주기를 켜거나 대신 고를 수 있음';
      return '';
    } },
    { 길: '사건 일의 도구 꺼내기(사건 세목·말씀 → GAS가 미리 실음, 나머지는 이름만 두고 도구 찾기로)', fn: function () {
      if (nxToolPickOff_()) return '도구 꺼내기가 꺼져 있음(스크립트 속성 NX_TOOL_PICK) — 사건 일마다 도구를 모두 싣는 중';
      var on = nxToolPickFor_({ 세목: 'transfer', 업무유형: '신고' }, { messages: [{ role: 'user', content: '이 사건 처리하자' }] }) || [];
      var no = ['calculate_transfer_tax', 'judge_tax_relief', 'yangdo_korea', 'hometax', 'wetax'].filter(function (n) { return on.indexOf(n) === -1; });
      if (no.length) return '양도 신고 사건에 안 꺼내지는 도구: ' + no.join(', ');
      return String(nxJob_body_).indexOf('toolPick') === -1 ? '정한 도구가 일감에 저장되지 않음 — 단계마다 목록이 바뀔 수 있음' : '';
    } },
    // [2026-11-26] 세무사님 "도착 결과를 확인할 수 있게 하자" — 보낸 메시지 번호 → 1분 틱이 솔라피에 결과 묻기 → 영수증 목록·상담 기록·실패는 「답하실 것」+아침 묶음
    { 길: '영수증 문자 도착 확인(1분 틱 → 솔라피 결과 → 목록·상담 기록·실패 알림)', fn: function () {
      if (typeof receiptSms_trackTick_ !== 'function') return 'ReceiptSmsTrack.js가 이 판에 없음(clasp push 필요)';
      if (String(cpPrereadTick).indexOf('receiptSms_trackTick_') === -1) return '1분 틱이 도착 결과를 묻지 않음';
      if (String(receiptSms_send_).indexOf('receiptSms_trackAdd_') === -1 || String(receiptSms_sendMms_).indexOf('receiptSms_parseIds_') === -1) return '보낼 때 메시지 번호를 남기지 않음';
      if (typeof awNoticeAdd_ !== 'function') return '실패 알림 길(awNoticeAdd_)이 없음';
      if (String(dispatchClientAction0_).indexOf("'receipt_sms_status'") === -1) return '서버 입구가 도착 결과 묻기(receipt_sms_status)를 받지 않음 — 창이 결과를 못 받음';
      const wait = receiptSms_trackRead_().filter(function (t) { return t.state === 'wait' && Date.now() - t.at > 10 * 60000; }).length;
      const last = Number(PropertiesService.getScriptProperties().getProperty(RSMS_TICK_LAST_PROP_) || 0);
      return wait && Date.now() - last > 10 * 60000 ? '「확인 중」 문자 ' + wait + '통인데 1분 틱이 10분 넘게 묻지 않음' : '';
    } },
    { 길: '급한 일 → 세무사님 휴대폰·워치 문자, 보통 → 아침 알림', fn: function () { try { ensureDailyReminderTrigger_(); } catch (e) {} return typeof notifyOwner_ !== 'function' ? '알림 통로가 이 판에 없음' : ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendDailyDeadlineDigest'; }) ? '' : '아침 알림 트리거가 없음(밤 작업이 다음에 걺)'; } },
    // [2026.10.28] 세무사님 "캘린더에서 일정색상을 변경하면 예약관리에서 따로 승인을 하지 않아도 승인되도록" — 10분 트리거가 손 설치뿐이라 빠져 있어도 아무도 몰랐음. 없으면 걸고, 못 걸면 ⚠
    { 길: '상담신청 → 캘린더(색 바꾸면 자동 승인, 10분 트리거)', fn: function () { if (typeof booking_ensureCalendarSyncTrigger_ !== 'function') return '자동 승인 트리거 장치가 이 판에 없음'; try { return booking_ensureCalendarSyncTrigger_() === 'installed' ? '트리거가 없어 이번에 걺(이전엔 빠져 있었음)' : ''; } catch (e) { return '트리거를 걸지 못함: ' + (e.message || e); } } },
    { 길: '휴대폰 창구 녹음 → 상담 녹음(받아쓰기·요약 → 사건)', fn: function () { return typeof consult_finish_ === 'function' && typeof consult_chunk_ === 'function' ? '' : '상담 녹음 서버 길이 이 판에 없음'; } },
    { 길: '상담 녹음 → 받아쓰기 서버(netax-stt-kick → Cloud Run 작업 netax-stt → job 서버 stt_…) → 가린 글로 요약 → 사건 폴더(12-30 다-1)', fn: function () {
      if (typeof consult_sttServe_ !== 'function' || typeof consult_sttUrl_ !== 'function') return '받아쓰기 입구가 이 판에 없음';
      if (String(doPost).indexOf('stt_(take') === -1) return 'doPost에 받아쓰기 입구(stt_)가 없음';
      if ((consult_sttServe_({ action: 'stt_take', _idt: 'x' }) || {}).error !== '인증 실패') return '틀린 표로도 받아쓰기 입구가 열림';
      const u = consult_sttUrl_(); if (!u) return ''; // 꺼 둠
      try { const r = commSeamHealth_(u + '/health', { muteHttpExceptions: true }); return r.getResponseCode() === 200 ? '' : '받아쓰기 시작 문 HTTP ' + r.getResponseCode(); } catch (e) { return '받아쓰기 시작 문에 닿지 못함: ' + String(e && e.message || e).slice(0, 80); }
    } },
    // [2026.11.14 메모 한 창 ㉥] 세무사님 "권장대로 하자" — 상담 내용은 사건마다 그 사건 의뢰서 파일 하나에(화면 「메모」 사건에 넣기 · 상담 녹음 요약이 같은 모양으로 맨 앞에 쌓임) → GAS·넥스가 의뢰서를 사건파악용으로 읽음
    { 길: '상담 녹음 요약 → 그 사건 의뢰서 파일 맨 앞 상담기록(녹음 끝 · 보관함에서 옮길 때) → GAS 가설·넥스 첫 응답', fn: function () {
      if (typeof consult_prependToRequest_ !== 'function' || typeof consult_mdSummary_ !== 'function') return '녹음 요약을 의뢰서 파일에 쌓는 함수가 이 판에 없음';
      if (typeof caseProcIsIntakeMemo_ === 'function' && !caseProcIsIntakeMemo_({ name: '의뢰서_상담_시험.md', dir: '' })) return '「의뢰서_상담_고객명.md」가 사건파악용(의뢰서)으로 읽히지 않음';
      const ms = consult_mdSummary_('# 상담내용 — 시험\n\n- 상담 일시: 2026-11-14 10:00\n- 녹음 길이: 약 3분\n\n## 핵심 요약\n가\n\n---\n\n## 녹취록 전문\n\n나\n');
      return ms.when === '2026-11-14 10:00' && /핵심 요약/.test(ms.summary) && ms.summary.indexOf('녹취록') === -1 ? '' : '녹음 요약 뽑기가 어긋남: ' + JSON.stringify(ms).slice(0, 120);
    } },
    // 기기 3종 2차(2026-10-22) — 세무사님 ↔ 시스템(휴대폰·태블릿·워치)
    { 길: '오늘 할 일(대시보드·휴대폰 창구·현황판)', fn: function () { var t = todoList_(); return t && Array.isArray(t.마감) ? '' : '오늘 할 일을 못 만듦'; } },
    { 길: '알림 문자 → 바로 답하기(확인·보류·나중에)', fn: function () { return typeof notifyAnswer_ === 'function' && Array.isArray(notifyLog_()) ? '' : '알림 답하기가 이 판에 없음'; } },
    { 길: '지문 로그인·모든 기기 로그아웃', fn: function () { return typeof MANAGE_APP_HTTP_FUNCS_ !== 'undefined' && MANAGE_APP_HTTP_FUNCS_.manageApp_deviceLogin && typeof sessRevokeAll_ === 'function' ? '' : '지문 로그인 입구가 이 판에 없음'; } },
    { 길: '이어 보기(다른 기기에서 보던 화면·넥스 대화)', fn: function () { return typeof placeGet_ === 'function' ? '' : '이어 보기가 이 판에 없음'; } },
    { 길: '카카오 봇 오류 기록 → 대시보드·주간 보고서', fn: function () { return Array.isArray(kakaoErrorsRecent_(7)) ? '' : '카카오오류 탭을 못 읽음'; } },
    { 길: '고객 카톡 글 → 넥스 사건처리 조회', fn: function () { return typeof kakaoCaseMessages_ === 'function' ? '' : '카톡 글 읽기가 이 판에 없음'; } },
    // [2026.10.23 ㅅ12차 — 점검표 142] 넥스가 묻는 중에 세무사님이 채팅으로 답한 말을 GAS 규칙이 못 알아들으면 → 대화창 넥스가 열린 질문 목록(cpHint)과 함께 받아 caseproc_answer로 넣기를 제안
    { 길: '채팅 답(GAS 규칙 못 알아들음) → 넥스에게 열린 질문 목록과 함께', fn: function () { try { var p = buildContextSystemPrompt('', { context: { cpHint: { caseId: 'seam', caseName: '시험', state: '시험', open: [{ q: 1, qid: 'x', label: '시험 질문', target: 'ov:시험' }] } } }); var ptxt = (p && typeof p === 'object') ? String(p.full || p.dynamic || '') : String(p || ''); /* buildContextSystemPrompt는 {static, dynamic, full} 묶음을 돌려준다 — @1259 점검이 글자로 보고 "안 붙음"으로 오판 */ if (ptxt.indexOf('[사건처리 질문에 대한 답으로 보임]') === -1) return '열린 질문 목록이 넥스 지시문에 안 붙음'; } catch (e) { return '지시문 만들기 실패: ' + (e && e.message || e); } return (typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' && JOB_PROPOSE_ACTIONS_.caseproc_answer) ? '' : '답 넣기 제안(caseproc_answer)이 이 판에 없음'; } },
    // [2026.10.27 10-27 양도 실사건 A·C·경우별] 넥스(채팅 카드·지휘 도구)와 화면이 같은 서버 입구로 — 확정 칸 고치기(세무사님 값 보호)·질문 닫기·경우(안) 계산 저장·경비 글 → 항목
    { 길: '확정 칸 고치기(넥스 카드·지휘 case_ledger set·화면) — 세무사님 값은 넥스가 못 바꿈', fn: function () {
      if (typeof caseProcValueFix_ !== 'function' || typeof caseProcPrevValue_ !== 'function') return '칸 값 고치기 서버 함수가 이 판에 없음';
      if (!(typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' && JOB_PROPOSE_ACTIONS_.caseproc_fix && JOB_PROPOSE_ACTIONS_.caseproc_undo)) return '채팅 넥스 카드(caseproc_fix·caseproc_undo)가 없음';
      const lt = leadTools(); if (lt.length && lt.indexOf('case_ledger') === -1) return '넥스 칸 고치기 길(case_ledger set)이 없음'; if (lt.indexOf('value_set') !== -1) return '옛 value_set이 사건 도구에 다시 생김(11-11 정의 지움 — 고치기는 case_ledger set 한 길)';
      try { const pv = caseProcPrevValue_({ 사건개요: {} }, { trAns: { 'a0.assetType': { v: 'house', src: '세무사님 답(사이드바)', at: '2026-10-27' } } }, 'calc:a0.assetType'); if (!pv || pv.who !== '세무사님') return '세무사님 값 판정이 틀림: ' + JSON.stringify(pv); const pv2 = caseProcPrevValue_({ 사건개요: {} }, { trAns: { costs: { v: { acq: [], tr: [] }, src: '🤖 AI 판단: x' } } }, 'expenses'); if (!pv2 || pv2.who !== '넥스') return '넥스 값 판정이 틀림'; } catch (e) { return '값 주인 판정 실패: ' + (e && e.message || e); }
      return ''; } },
    { 길: '질문 닫기(넥스 카드 caseproc_decide·지휘 close_question·서류 값 기록) → 다음 바퀴에 다시 안 묻기', fn: function () { if (typeof caseProcDecide_ !== 'function') return '질문 닫기 서버 함수가 이 판에 없음'; if (!(typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' && JOB_PROPOSE_ACTIONS_.caseproc_decide)) return '채팅 넥스 카드(caseproc_decide)가 없음'; return need(leadTools(), ['close_question'], '사건 지휘 도구'); } },
    { 길: '경우(안) 세액계산 저장(넥스 카드 calc_scenario·지휘 calc_scenario·세액계산 화면) → 검토서 인용', fn: function () { if (typeof caseProcScenario_ !== 'function' || typeof caseProcCalcCite_ !== 'function') return '경우(안) 계산 서버 함수가 이 판에 없음'; if (!(typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' && JOB_PROPOSE_ACTIONS_.calc_scenario)) return '채팅 넥스 카드(calc_scenario)가 없음'; const m = need(leadTools(), ['calc_scenario'], '사건 지휘 도구'); if (m) return m; try { const lc = caseProcLastCalc_({ 세목: 'transfer', 세액계산결과: [{ id: 'a', 세목: '양도소득세', 최종세액: 1 }, { id: 'b', 세목: '양도소득세', 최종세액: 2, 안: { 이름: '안1' } }] }); if (!lc.last || lc.last.id !== 'a' || !lc.scenarios || lc.scenarios.length !== 1) return '안 저장본이 기본 저장본(최신)을 밀어냄'; } catch (e) { return '저장본 가르기 실패: ' + (e && e.message || e); } return ''; } },
    // [2026.11.01] 세무사님 "넥스플랜이든 뭐든 모든 도구는 넥스가 자유자재로" — 절세플랜 비교 9가지를 화면과 같은 엔진 함수로 넥스가 부름
    { 길: '절세 비교(절세플랜 화면 9가지 = 대화창 넥스 calculate_tax_plan_compare, 같은 엔진 함수) → 사건 연결 시 경우(안) 저장', fn: function () { const ct = chatTools(); if (ct.indexOf('calculate_tax_plan_compare') === -1) return '대화창 넥스 도구에 calculate_tax_plan_compare가 없음'; if (!(typeof BASIC_TOOL_NAMES_ !== 'undefined' && BASIC_TOOL_NAMES_.has('calculate_tax_plan_compare'))) return '절세 비교가 늘 켜진 도구가 아님'; try { const r = runUiEngineCalcTool_('calculate_tax_plan_compare', { kind: 'gen', options: { giftDate: '2026-06-01', amount: 300000000, minor: false } }); if (!r || r.error || !(r.안1_합계 > 0) || !(r.안2_합계 > 0) || !r.가장적은안) return '엔진 절세 비교가 안 돎: ' + JSON.stringify(r || {}).slice(0, 120); } catch (e) { return '엔진 절세 비교 실패: ' + (e && e.message || e); } return ''; } },
    // [2026.11.01 물건 장부] 사건의 물건 목록 — 의뢰 글·서류(caseProcGrasp_) → 사건 장부 obj → 📒 물건 탭(ledgerObjects…) = 넥스 case_ledger do=objects… → 확보할 증빙(소재지 모름) · 양도 자산 칸
    { 길: '물건 목록(의뢰 글·서류 → 사건 장부 물건 줄 ↔ 📒 물건 탭 · 넥스 case_ledger do=objects/object/object_drop/object_sell → 받을 서류·양도 자산 칸)', fn: function () { if (typeof ledgerObjScan_ !== 'function' || typeof ledgerObjSet_ !== 'function' || typeof ledgerObjEvWant_ !== 'function') return '물건 장부 함수가 이 판에 없음'; const tr = String(ledgerToolRun_), ap = String(ledgerApi_); if (tr.indexOf("'objects'") === -1 || tr.indexOf("'object_sell'") === -1) return '넥스 장부 도구에 물건 do가 없음'; if (ap.indexOf('ledgerObjects') === -1 || ap.indexOf('ledgerObjSell') === -1) return '화면 입구(ledgerObjects·ledgerObjSell)가 없음'; if (String(ledgerView_).indexOf('ledgerObjList_') === -1) return '장부 화면이 물건 목록을 안 받음'; if (String(caseProcGrasp_).indexOf('ledgerObjSync_') === -1) return '의뢰 글 읽기가 물건 목록을 안 맞춤'; const sc = ledgerObjScan_('오피스텔 다섯 칸을 보유', '점검'); const n = sc && sc.counts && sc.counts['오피스텔'] ? sc.counts['오피스텔'].n : 0; if (n !== 5) return '"오피스텔 다섯 칸"을 ' + n + '칸으로 읽음'; return ''; } },
    // [2026.11.01] 경우(안) 저장 자리 — 칸(5만 자)에 넘칠 만하면 본문은 사건 장부 폴더 파일, 행 읽기 한 곳에서 다시 붙임
    { 길: '경우(안) 저장 자리(사건 행 칸 ↔ 사건 장부 폴더 <사건ID>.계산저장본.json — 쓰기 work_updateCase, 읽기 work_readRow_)', fn: function () { if (typeof work_calcStoreText_ !== 'function' || typeof work_calcHydrate_ !== 'function') return '저장본 넘기기·다시 붙이기 함수가 이 판에 없음'; const small = [{ id: 'x', 세목: '양도소득세', 최종세액: 1 }]; const st = work_calcStoreText_('점검', small); if (!st || st.error || st.text !== JSON.stringify(small)) return '작은 목록이 칸에 그대로 안 들어감'; if (work_calcHydrate_('점검', small) !== small) return '본문 없는 목록을 다시 붙이려 함'; return ''; } },
    // [2026.10.27 E·F·G] 넥스 질문에 답 칸(target·cands) / 읽을 범위(세무사님 "신고제출 폴더만") / 이미 정하신 값은 다시 묻지 않기
    { 길: '넥스 질문에 답 칸(case_ledger do=ask question·cands → 화면 질문 카드) · 읽을 범위(set_read_scope·caseproc_scope·화면 📂) · 정하신 값 다시 묻지 않기', fn: function () {
      if (typeof caseProcReadScope_ !== 'function' || typeof caseProcScopeView_ !== 'function') return '읽을 범위 서버 함수가 이 판에 없음';
      if (!(typeof JOB_PROPOSE_ACTIONS_ !== 'undefined' && JOB_PROPOSE_ACTIONS_.caseproc_scope)) return '채팅 넥스 카드(caseproc_scope)가 없음';
      const m = need(leadTools(), ['set_read_scope', 'case_ledger'], '사건 지휘 도구'); if (m) return m;
      const au = (typeof caseProcAiLiveTools_ === 'function' ? caseProcAiLiveTools_() : []).filter(function (t) { return t.name === 'case_ledger'; })[0];
      if (!au || JSON.stringify(((au.input_schema || {}).properties || {}).do || {}).indexOf("'ask'") === -1 && JSON.stringify(((au.input_schema || {}).properties || {}).do || {}).indexOf('"ask"') === -1 || !au.input_schema.properties.question || !au.input_schema.properties.cands) return 'case_ledger do=ask에 물음(question)·후보(cands)가 없음 — 화면 질문 카드에 답 칸이 안 생긴다';
      return nxCaseChatGuide_('점검').indexOf('set_read_scope') === -1 ? '지시문에 읽을 범위 도구가 없음' : ''; } },
    // [2026.10.28 읽을 대상 ①~④] 세무사님 원문 "읽을 파일을 체크하여 지정하는 방법은 어떨까?" → "그렇게 만들자." — 판정 함수 하나·체크 목록·목록만 읽기·넥스 파일 단위
    // [2026.10.28] 세무사님 원문: "ai는 포괄적으로 파일에 접근할 수 있어야 하지만 gas는 구체적으로 필요한 것만 콕 집어서 알려주어야 한다" — 넥스 읽기(어떤 파일이든)와 GAS 체크 목록은 다른 길
    // [2026.10.28] 세무사님 원문: "사건폴더의 모든 파일을 모니터링해서 추가 변경된 것을 미리 읽도록 해야 한다"
    // [2026.11.04 혼자 도는 기능 확대 1순위] 고객창구 업로드 → 바로 읽기 줄 / 환경 감시 → 영향 사건 / 밤 점검(기한·미수·멈춘 사건·공유 정리) → 대시보드 「답하실 것」·아침 문자
    { 길: '혼자 도는 점검(AutoWatch) → 「답하실 것」(고객이 보낸 서류 → 미리 읽기 줄 · 법령 개정 → 영향 사건 · 밤 2시 기한·미수·멈춘 사건·공유 정리 → 대시보드 알림·아침 문자)', fn: function () {
      if (typeof awNoticeAdd_ !== 'function' || typeof awNoticeSeen_ !== 'function' || typeof awLawImpact_ !== 'function' || typeof awNightly_ !== 'function' || typeof awDeadlinesFromResult_ !== 'function' || typeof awPortalUploaded_ !== 'function') return '혼자 도는 점검 함수(AutoWatch.js)가 이 판에 없음';
      if (String(runNightlyChiefManager).indexOf('awNightly_') === -1) return '새벽 2시 묶음이 혼자 도는 점검을 안 부름';
      if (typeof eumFiledToCase_ !== 'function' || String(eumFiledToCase_).indexOf('awPortalUploaded_') === -1) return '이음챗으로 받은 서류가 읽기 줄에 안 들어감';
      if (String(envWatchLaws_).indexOf('awLawImpact_') === -1) return '환경 감시가 영향 사건을 안 찾음';
      if (typeof brfDeadline_ !== 'function' || String(brfDeadline_).indexOf('awDeadlineLines_') === -1) return '아침 브리핑에 판정 기한 줄이 없음'; // [2026-11-30] 아침알림 본체가 Briefing.js로 옮겨 감
      if (String(commStatus_).indexOf('autoNotices') === -1) return '대시보드로 가는 알림 칸이 없음';
      const d = awDeadlinesFromResult_({ 묶음: '시험', 신고기한: '2026-12-31', 안쪽: { 납부기한: '2027-01-31', 잠정: true }, 기한: [{ 이름: '청구', 마감: '2026-11-30' }] });
      if (d.length !== 3 || !d.some(function (x) { return x.이름 === '납부기한' && x.잠정; })) return '판정 결과에서 기한 뽑기가 다름(' + d.length + '개)';
      return '';
    } },
    // [2026.11.14 밤 내부검토서 갱신] 세무사님 "생성된 검토서 중 수정할 사항이 있는 경우에 야간작업에서 업데이트" — 화면 흔적 → 밤 틱 → 바뀐 것(GAS) → 넥스 고침(세무사님 문단 지킴) → 사건 기록·채팅 한 줄·「답하실 것」
    { 길: '밤 모으기(job 쓰는 흔적 → 01~05시 30분 틱 → 세무사님이 정하신 값·놓친 서류와 글을 사건 받은함에, 0원 → 1분 틱이 담당자를 한 번) · 세무사님이 쓰신 문단 지키기', fn: function () {
      if (typeof nrNightTick !== 'function' || typeof nfGather_ !== 'function' || typeof nrMarkUse_ !== 'function' || typeof nrNexWroteHook_ !== 'function') return '밤 모으기 서버 함수가 이 판에 없음';
      let trig = false; try { trig = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'nrNightTick'; }); } catch (e) { trig = true; }
      if (!trig) return '밤 모으기 틱 트리거가 없음(nrEnsureTrigger_ — 배포 기록·밤 점검·설정 카드를 열면 걸림)';
      if (String(nfStart_).indexOf('nrProtected_') === -1) return '이어 하기 일감에 세무사님이 쓰신 문단이 실리지 않음';
      const nex = '# 종합검토서\n\n## 결론\n\n가능.\n\n## 확인\n\n취득일 확인.', cur = nex + '\n\n세무사님 메모 문단.';
      const prot = nrProtected_(cur, { text: nex, prot: [] });
      if (prot.length !== 1) return '세무사님 문단 가려내기가 다름(' + prot.length + ')'; if (nrProtected_(cur, null).length) return '넥스판 사본이 없는 검토서를 세무사님 글로 잡음(넥스가 쓴 글로 봐야 함)';
      return '';
    } },
    { 길: '서류 변동 → 넥스 미리 읽기 → 채팅 보고(미리 읽기 틱 모든 파일 감시 → 기록부 파일 지문·서류 변동 → 진행 중 사건 넥스 깨움(밤에도 — 11-14 제한 없앰) → 읽음 기록·알림·채팅 한 줄)', fn: function () {
      if (typeof cpWatchCase_ !== 'function' || typeof cpWatchTick_ !== 'function' || typeof cpNexPrereadWake_ !== 'function' || typeof cpNexChatNote_ !== 'function' || typeof cpNexPrereadSwitch_ !== 'function') return '감시·미리 읽기 서버 함수가 이 판에 없음'; if (typeof cpLedgerStaleRun_ !== 'function' || typeof ledgerKbBuild_ !== 'function') return '서류 변동 → 사건 장부 바로 갱신 함수가 이 판에 없음';
      let trig = false; try { trig = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'cpPrereadTick'; }); } catch (e) { trig = true; }
      if (!trig) return '미리 읽기 틱 트리거가 없음(cpPrereadEnsureTrigger_)';
      const txt = typeof nxCaseChatGuide_ === 'function' ? nxCaseChatGuide_('점검') : '';
      if (txt.indexOf('✓ 전에 읽음') === -1) return '지휘 지시문에 미리 읽기 표시(🆕/✏/✓) 설명이 없음';
      // [2026.11.14 세무사님 "깨우는 제한을 없애라"] 넥스 깨우기(미리 읽기·물음 풀기·중요한 순간)에 밤 미루기가 다시 들어오면 끊김으로 본다
      const nightGate = [cpNexPrereadWake_, nfRun_, typeof cpNexMomentRun_ === 'function' ? cpNexMomentRun_ : null].filter(function (f) { return f && /cpWatchNight_\s*\(/.test(String(f)); });
      if (nightGate.length) return '넥스 깨우기에 밤 미루기가 다시 들어 있음(11-14 세무사님 "깨우는 제한을 없애라")';
      return '';
    } },
    { 길: '넥스 폭넓은 파일 읽기(지휘 case_files/file_read · 대화창 job_lookup case_files/file_read — 체크 목록과 무관, 어떤 파일이든, 토큰 0)', fn: function () {
      if (typeof caseProcNexFileList_ !== 'function' || typeof caseProcNexFileText_ !== 'function') return '넥스 파일 목록·글 읽기 서버 함수가 이 판에 없음';
      const names = (typeof caseProcAiLiveTools_ === 'function' ? caseProcAiLiveTools_() : []).map(function (t) { return t.name; });
      if (names.indexOf('case_files') === -1 || names.indexOf('file_read') === -1) return '지휘 넥스에 case_files/file_read 도구가 없음';
      const lk = (typeof JOB_AI_TOOLS_ !== 'undefined' ? JOB_AI_TOOLS_ : []).filter(function (t) { return t.name === 'job_lookup'; })[0];
      if (lk) { const en = ((lk.input_schema || {}).properties || {}).kind; if (!en || !en.enum || en.enum.indexOf('case_files') === -1 || en.enum.indexOf('file_read') === -1) return '대화창 넥스 job_lookup에 case_files/file_read가 없음'; }
      const txt = typeof nxCaseChatGuide_ === 'function' ? nxCaseChatGuide_('점검') : '';
      if (txt.indexOf('어떤 파일이든') === -1 || txt.indexOf('GAS가 읽을 파일은') === -1) return '지휘 지시문에 넥스 폭넓은 읽기·GAS 체크 목록 구분이 없음';
      return '';
    } },
    { 길: '읽을 파일 체크 목록(화면 📂·⚡ 첫 실행 → step readList/readScope list) · 폴더·파일 판정 하나(⚡·미리 읽기·글자 기억·직결) · 넥스 set_read_scope on/off', fn: function () {
      if (typeof caseProcFolderRule_ !== 'function' || typeof caseProcFileRule_ !== 'function') return '폴더·파일 판정 함수가 이 판에 없음';
      if (typeof caseProcReadList_ !== 'function' || typeof caseProcReadListSave_ !== 'function' || typeof caseProcNewFiles_ !== 'function') return '체크 목록 서버 함수가 이 판에 없음';
      try { if (caseProcFolderRule_('보고서', null, {}).kind !== 'skip' || caseProcFolderRule_('보고서_내부', null, {}).kind !== 'skip' || caseProcFolderRule_('제출자료', null, {}).kind !== 'input') return '폴더 판정이 다름'; const fr = caseProcFileRule_({ name: '사진.jpg', mimeType: 'image/jpeg' }, null, 'input'); if (fr.on || fr.kind !== 'image') return '이미지가 기본 체크됨(10-27 결정 위반)'; if (!caseProcFileRule_({ name: '매매계약서.pdf', mimeType: 'application/pdf' }, null, 'input').on) return 'PDF가 기본 꺼짐'; } catch (e) { return '판정 실행 실패: ' + (e && e.message || e); }
      if (typeof CP_PREREAD_SKIP_DIR_ !== 'undefined') return '미리 읽기가 별도 폴더 규칙을 아직 씀';
      const st = (typeof caseProcAiLiveTools_ === 'function' ? caseProcAiLiveTools_() : []).filter(function (t) { return t.name === 'set_read_scope'; })[0];
      if (!st || !st.input_schema.properties.on || !st.input_schema.properties.off) return '지휘 넥스 set_read_scope에 파일 단위(on/off)가 없음';
      // [2026.10.28 뒤] 세무사님 결정으로 "목록이 없으면 세무사님께 먼저" 문구는 지움(넥스가 읽고 판단해 직접 정함) — 새 지시문 기대: 체크 목록은 GAS 몫 + 읽기 → 판단 → set_read_scope 순서, 도구 설명 "GAS가 읽을 파일"
      const txt = nxCaseChatGuide_('점검');
      if (txt.indexOf('체크 목록은 GAS') === -1) return '지시문에 "체크 목록은 GAS(…)가 읽을 파일을 콕 집어 주는 것"이 없음';
      if (txt.indexOf('case_files로 폴더 파일 목록 보기') === -1 || txt.indexOf('set_read_scope로 GAS에게 체크 목록 지정') === -1) return '지시문에 "case_files 목록 보기 → file_read → 판단 → set_read_scope → gas_run" 순서가 없음';
      if (!/GAS가 읽을 파일/.test(String(st.description || ''))) return 'set_read_scope 설명에 "GAS가 읽을 파일"이 없음(넥스 읽기 범위와 구분)';
      return ''; } },
    { 길: '말로 한 필요경비 → 항목(이름·금액) — 빈 값으로 저장하지 않음', fn: function () { if (typeof cpExpAmountsFromText_ !== 'function') return '경비 글 풀기 함수가 이 판에 없음'; try { const r = cpAnswerValueNorm_('expenses', '취득세교육세 3,583,600원, 등기제비용 426,110원, 법무사수수료 385,000원', { cands: [] }); const d = JSON.parse(r.value || '{}'); if (!d.items || d.items.length !== 3 || d.items[0].amount !== 3583600 || d.items[2].amount !== 385000) return '경비 3건이 항목으로 안 풀림: ' + String(r.value).slice(0, 160); const r2 = cpAnswerValueNorm_('expenses', '경비는 대략 몇백만원쯤 됩니다', { cands: [] }); if (!r2.error) return '못 푼 경비 글이 빈 값(0건)으로 통과함'; const r3 = cpAnswerValueNorm_('expenses', '필요경비 없음', { cands: [] }); if (r3.error || JSON.parse(r3.value).items.length !== 0) return '"없음"이 0건으로 안 들어감'; } catch (e) { return '경비 글 풀기 실패: ' + (e && e.message || e); } return ''; } },
    // [2026.10.23 ㅅ13차 — 점검표 168] 넥스 제안 카드 → GAS 답 넣기: 넥스가 객체로 준 필요경비 값이 그 칸 모양(items)으로 바뀌어 0건이 되지 않는지
    // [2026.10.28 🌐 바깥 조회] 세무사님 "왜 전혀 자료수집을 하지 않느냐" — 소재지가 있는 모든 부동산에 토지대장·토지이용계획·공시가격·건축물대장 묶음이
    //  ⚡(양도·증여·상속)·직결 뒤·세액계산기 버튼·넥스 도구 네 길에서 같은 함수로 돌고, 결과가 반영 현황표 「🌐 바깥 조회」 줄·확보자료 PDF로 돌아오는지
    { 길: '🌐 바깥 조회(토지대장·토지이용계획·공시가격·건축물대장) → ⚡ 양도·증여·상속 기본 단계 · 직결 뒤(t6ApplyRead_) · 계산기 🔍 토지정보 · 넥스 lookup_land_info → 현황표·확보자료', fn: function () {
      var fns = { cpOutsideRun_: typeof cpOutsideRun_, cpOutsideOne_: typeof cpOutsideOne_, trcOutside_: typeof trcOutside_, cpOutsideAfterDirect_: typeof cpOutsideAfterDirect_, cpLandLedger_: typeof cpLandLedger_, cpLandUse_: typeof cpLandUse_, handleLookupLandInfo: typeof handleLookupLandInfo, handleSearchAddressKakao: typeof handleSearchAddressKakao };
      var miss = Object.keys(fns).filter(function (n) { return fns[n] !== 'function'; });
      if (miss.length) return '없는 함수: ' + miss.join(', ');
      try { var src = String(t6ApplyRead_.toString()); if (src.indexOf('cpOutsideAfterDirect_') === -1) return '직결 뒤 바깥 조회가 끊김'; } catch (e) { return '직결 저장 함수를 못 봄'; }
      try { var st = String(caseProcStatus_.toString()); if (st.indexOf('🌐 바깥 조회') === -1) return '반영 현황표에 바깥 조회 줄이 없음'; } catch (e) { return '현황표 함수를 못 봄'; }
      try { var tr = String(trcOverview_.toString()); if (tr.indexOf('trcOutside_') === -1) return '양도 ⚡에서 바깥 조회가 끊김'; } catch (e) { return '양도 처리 함수를 못 봄'; }
      // [2026.10.28 점검 보완] 지역 구분·조정대상지역 이력표·건물 기준시가 입력·층별 용도·허가구역이 묶음 안에 붙어 있는지
      try { var one = String(cpOutsideOne_.toString()); var need = ['cpRegion_', 'caseProcAdjAreaAt_', 'stdStructure', 'floors', 'permit', 'cpEumLand_']; var miss2 = need.filter(function (k) { return one.indexOf(k) === -1; }); if (miss2.length) return '묶음에서 빠짐: ' + miss2.join(','); } catch (e) { return '묶음 함수를 못 봄'; }
      try { var mx = String(trcMixedHouse_.toString()); if (mx.indexOf('S.facts.outside') === -1) return '겸용주택 판단이 바깥 조회 층별 용도를 안 씀'; } catch (e) { return '겸용주택 함수를 못 봄'; }
      return '';
    } },
    { 길: '넥스 제안 카드(답 넣기) → GAS 칸 반영(값 모양 맞추기)', fn: function () { if (typeof cpAnswerValueNorm_ !== 'function') return '값 모양 맞추기가 이 판에 없음'; try { var r = cpAnswerValueNorm_('expenses', { 양도비용: 4480000, 취득비용: 8160000 }, { cands: [{ kind: '양도', label: '중개보수', amount: 4480000, file: '중개보수영수증.pdf' }] }); var d = JSON.parse(r.value); if (!d || !Array.isArray(d.items) || d.items.length !== 2 || d.items[0].label !== '중개보수' || d.items[1].kind !== '취득') return '객체 값이 items 2건으로 안 바뀜: ' + r.value.slice(0, 120); if (/\[object/.test(r.shown)) return '카드 글에 [object Object]'; } catch (e) { return '값 모양 맞추기 실패: ' + (e && e.message || e); } return ''; } },
    // [2026.11.01 종합판정 ①] 비과세·공제·감면 종합판정(1세대1주택) — 넥스 judge_tax_relief·case_ledger do=judge·화면 「판정」(ledgerJudge)이 같은 함수(ledgerJudgeRun_ → 엔진 judgeTaxReliefJS)로 장부 1세대1주택 칸·검토서에 닿는지
    { 길: '종합판정(1세대1주택) — 넥스·화면 같은 함수 → 장부 칸·검토서', fn: function () { var m = need(chatTools(), ['judge_tax_relief'], '대화창 도구'); if (m) return m; if (typeof ledgerJudgeRun_ !== 'function' || typeof ledgerJudgeLabel_ !== 'function') return '장부 판정 함수가 이 판에 없음'; try { var src = String(ledgerToolRun_) + String(ledgerApi_); if (src.indexOf('ledgerJudgeRun_') === -1) return '장부 도구·화면 입구에 판정이 안 이어짐'; if (String(ledgerReviewNotes_).indexOf('ledgerJudgeLabel_') === -1) return '검토서 메모가 판정 글을 안 씀'; } catch (e) { return '장부 함수를 못 봄'; } try { var eng = getUiCalcEngine_(); if (typeof eng.judgeTaxReliefJS !== 'function') return '엔진에 판정 셈 없음'; var r = eng.judgeTaxReliefJS({ 묶음: '1세대1주택', 양도일: '2025-06-01', 대상: { 취득일: '2020-01-01', 양도가액: 500000000, 취득당시조정: false }, 세대: { 거주자: true, 배우자: true }, 물건: [{ 이름: '판정 주택', 종류: '주택', 주택수: '든다', 대상: true }] }); return r && r.결론 === '충족' && !r.잠정 ? '' : '시험 판정이 어긋남: ' + (r && r.표시); } catch (e) { return '엔진 판정 오류: ' + e.message; } } },
    // [2026.11.04 넥스 운영 시험] 넥스 판정 찾기(find_judgment) — 화면 판정 창과 같은 목록(judgeCatalog_)에서 낱말로 묶음을 찾아 judge_tax_relief로 잇는 길
    // [2026.11.04 넥스 운영 시험] 사건 없이 부른 판정 묶음(넥스가 caseId를 안 넣을 때) — 영문 칸을 지우는 매핑 뒤에도 108개 묶음이 judgeMoreRun_로 가야 한다(A~D 넷 다 옛 엔진 오류였던 사고)
    { 길: '넥스 judge_tax_relief 사건 없이 → 판정 묶음(judgeMoreRun_ c=null)', fn: function () { var r = judgeMoreRun_(null, { 묶음: '상속인', facts: { 사망일: '2026-01-10', 배우자: true }, write: false }, '점검'); if (!r || !r.ok || !r.결과 || !/상속인/.test(String(r.결과.묶음 || ''))) return '사건 없는 판정 묶음 길이 끊김: ' + JSON.stringify(r).slice(0, 120); return ''; } },
    { 길: '넥스 판정 찾기(find_judgment) → judge_tax_relief', fn: function () { var m = need(chatTools(), ['find_judgment', 'judge_tax_relief'], '대화창 도구'); if (m) return m; if (typeof nxFindJudgment_ !== 'function') return '판정 찾기 함수 없음(JudgeForm.js nxFindJudgment_)'; var r = nxFindJudgment_({ query: '상속 포기 배우자공제' }); if (!r || !r.ok || !r.판정 || !r.판정.length) return '판정 찾기가 「상속 포기 배우자공제」로 아무 묶음도 못 찾음'; if (!r.판정.some(function (x) { return /상속인|인적공제/.test(x.묶음 + x.이름); })) return '「상속 포기 배우자공제」로 상속인·인적공제 묶음이 안 나옴: ' + r.판정.map(function (x) { return x.묶음; }).join('·'); return ''; } },
    // [2026.11.04 큰일 ④] 화면 판정 창 — 목록·장부 미리 채우기가 넥스와 같은 판정 묶음(JUDGE_MORE_)을 보고, 돌리기·남기기는 넥스와 같은 입구(ledgerJudgeRun_)로
    { 길: '판정 창 — 화면 목록·미리 채우기 → 넥스와 같은 판정 묶음·장부', fn: function () { if (typeof judgeListApi_ !== 'function' || typeof judgePrefill_ !== 'function' || typeof ledgerJudgeRun_ !== 'function') return '판정 창 서버 함수 없음(JudgeForm.js)'; var L = judgeListApi_(); if (!L || !L.판정 || L.판정.length < 20) return '판정 목록이 비거나 너무 적음(' + (L && L.판정 ? L.판정.length : 0) + ')'; var nf = L.판정.filter(function (x) { return !x.따로창 && !x.칸.length; }); return nf.length ? '칸을 못 뽑은 판정: ' + nf.map(function (x) { return x.묶음; }).join('·') : ''; } },
    // [2026.11.01 복잡사건] 고객(가족) 지도·잇기 계산·미래 계획·판정 묶음(8년자경·동거주택·가업상속) — 넥스 case_ledger do=family…plan·judge가 같은 함수로 가족 지도 파일·장부 계산에 닿는지
    { 길: '가족 지도·잇기·미래 계획·판정 묶음 — 넥스 → 가족 지도·장부 계산', fn: function () { if (typeof famView_ !== 'function' || typeof famPlanCompute_ !== 'function' || typeof famChainRun_ !== 'function' || typeof judgeMoreRun_ !== 'function' || typeof judgeIncorp32_ !== 'function') return '가족 지도·판정 묶음 함수가 이 판에 없음'; try { var src = String(ledgerToolRun_); if (src.indexOf('famView_') === -1 || src.indexOf('famPlanRun_') === -1) return '장부 도구에 가족 지도가 안 이어짐'; if (String(ledgerJudgeRun_).indexOf('judgeMoreRun_') === -1) return '판정이 새 묶음으로 안 넘어감'; if (String(ledgerCalcGiftInh_).indexOf('famAutoPriorGift_') === -1) return '증여·상속 계산이 지난 증여를 안 봄'; } catch (e) { return '장부 함수를 못 봄'; } try { var F = { 사람: [{ id: 'p1', 이름: '갑' }, { id: 'p2', 이름: '을' }], 이전: [{ id: 't1', 종류: '증여', 날짜: '2020-03-01', 주는: 'p1', 받는: 'p2', 관계: '직계비속', 금액: 100000000, 산출세액: 5000000 }], 계획: [] }; var pg = famPriorGifts_(F, { date: '2025-03-01', donee: 'p2', donor: 'p1', relation: '직계존속', amount: 50000000 }); if (pg.합계 !== 100000000) return '지난 증여 합산 셈이 어긋남(' + pg.합계 + ')'; var j = judgeCohabit_({}); if (!j || !j.요건) return '판정 묶음 셈이 결과를 안 냄'; } catch (e) { return '가족 지도 셈 오류: ' + e.message; } return ''; } },
    // [2026.11.04 큰일 ⑦] 가족 지도 법인·지분 — 제2차 납세의무·법인거래 판정, 특정법인·일감 계산 도구가 칸이 비면 지도 지분을 읽는지
    { 길: '가족 지도 법인·지분 → 판정·특정법인·일감 도구', fn: function () { if (typeof famHoldings_ !== 'function' || typeof famCorpFill_ !== 'function' || typeof nxFamCorpFill_ !== 'function') return '법인·지분 함수가 이 판에 없음'; try { if (String(judgeMoreRun_).indexOf('famCorpFill_') === -1) return '판정이 지도 지분을 안 읽음'; if (String(toolCalculateSpecificCorporationGiftTax).indexOf('nxFamCorpFill_') === -1 || String(toolCalculateRelatedPartyTransactionGiftTax).indexOf('nxFamCorpFill_') === -1) return '특정법인·일감 도구가 지도 지분을 안 읽음'; if (String(ledgerToolRun_).indexOf('famShareSet_') === -1) return '장부 도구에 지분 적기가 안 이어짐'; var F = { 사람: [{ id: 'p1', 이름: '갑' }, { id: 'p2', 이름: '을' }], 이전: [{ id: 't1', 종류: '증여', 날짜: '2025-01-01', 주는: 'p1', 받는: 'p2', 법인: '가나', 지분: 10 }], 법인: [{ id: 'k1', 이름: '가나' }], 지분: [{ id: 's1', 사람: 'p1', 법인: '가나', 비율: 70, 기준일: '2020-01-01' }] }; var H = famHoldings_(F, '가나', '2026-01-01'); var g = H.주주.filter(function (x) { return x.이름 === '을'; })[0]; if (!g || g.비율 !== 10 || H.합계 !== 70) return '지분 이전 셈이 어긋남'; } catch (e) { return '법인·지분 셈 오류: ' + e.message; } return ''; } },
    // [2026.11.02 쪼개 처리] 도구 결과(계산·계획·판정·조회)를 자문 항목이 인용 · 물건별 모아 보기 · 쟁점별 처리 점검 · 보고서 저장 때 넥스에게 세액 대조
    // [2026.11.02 복잡사건 23] 비사업용 토지 판정 — 넥스 calculate_non_business_land와 화면 판정 창이 같은 엔진 함수(calculateNonBusinessLandJS)를 부르는지
    { 길: '비사업용 토지 판정 — 넥스·화면 같은 엔진 함수', fn: function () { var m = need(chatTools(), ['calculate_non_business_land'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); if (typeof e.calculateNonBusinessLandJS !== 'function') return '엔진에 판정 함수 없음'; var r = e.calculateNonBusinessLandJS({ landType: 'farmland', holdingYears: 8, businessUseYears: 0, transferDate: '2026-10-15', acquisitionCause: 'inheritance', inheritanceDate: '2018-07-01', ancestorFarmed8Years: true }); return r && r.비사업용여부 === false ? '' : '8년 자경 상속 농지가 사업용으로 안 나옴'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 54] 상속재산 재분할 증여 판정 — 넥스 calculate_inheritance_redivision_gift가 엔진 함수에 닿는지
    { 길: '상속재산 재분할 증여 판정 — 넥스 → 엔진 함수', fn: function () { var m = need(chatTools(), ['calculate_inheritance_redivision_gift'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); if (typeof e.calculateInheritanceRedivisionGiftJS !== 'function') return '엔진에 재분할 판정 함수 없음'; var r = e.calculateInheritanceRedivisionGiftJS({ inheritanceDate: '2025-08-20', redivisionDate: '2026-05-15', items: [{ name: '아파트', valueAtRedivision: 1000000000, before: { 장남: 1 }, after: { 장남: 0.6, 차남: 0.4 } }] }); return r && r.증여여부 === true && r.증여자별[0].증여재산가액 === 400000000 ? '' : '신고기한 뒤 재분할 4억이 증여로 안 나옴'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 55] 유류분 부족액·반환 — 넥스 calculate_forced_share_return이 엔진 함수에 닿는지
    { 길: '유류분 부족액·반환 세금 효과 — 넥스 → 엔진 함수', fn: function () { var m = need(chatTools(), ['calculate_forced_share_return'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); if (typeof e.calculateForcedShareReturnJS !== 'function') return '엔진에 유류분 함수 없음'; var r = e.calculateForcedShareReturnJS({ deathDate: '2026-03-10', estateAtDeath: 0, heirs: [{ name: '장남', relation: 'child', legalShare: 0.5, gifts: 1000000000, giftValueAtGiftTime: 1000000000, giftDate: '2014-01-01' }, { name: '차남', relation: 'child', legalShare: 0.5 }] }); return r && r.기초재산 === 1000000000 && r.반환[0] && r.반환[0].증여에서 === 250000000 ? '' : '유류분 2.5억 반환이 안 나옴'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 56] 증여재산 반환·재증여 판정 — 넥스 calculate_gift_return이 엔진 함수에 닿는지
    { 길: '증여재산 반환·재증여 판정 — 넥스 → 엔진 함수', fn: function () { var m = need(chatTools(), ['calculate_gift_return'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); if (typeof e.calculateGiftReturnJS !== 'function') return '엔진에 증여 반환 함수 없음'; var a = e.calculateGiftReturnJS({ giftDate: '2026-03-12', returnDate: '2026-06-20', giftValue: 1000000000 }), b = e.calculateGiftReturnJS({ giftDate: '2026-03-12', returnDate: '2026-09-15', giftValue: 1000000000 }); return a && a.당초증여_과세 === false && b.당초증여_과세 === true && b.반환_과세 === false ? '' : '신고기한 안·뒤 3개월 반환 판정이 틀림'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 57] 사업기회 제공 증여의제 — 넥스 calculate_business_opportunity_gift_tax가 엔진의 배당 공제 산식·제외 법인 관문에 닿는지
    { 길: '사업기회 제공 증여의제(배당 공제·제외 법인) — 넥스 → 엔진 함수', fn: function () { var m = need(chatTools(), ['calculate_business_opportunity_gift_tax'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); var b = { phase: 'initial', profitFromOpportunity: 600000000, shareholderOwnershipRatio: 90, doneeOwnershipRatio: 70, corporateTaxAfterCredit: 120000000, corporateTaxableIncome: 800000000, monthsInInitialYear: 9 }; var a = e.calculateBusinessOpportunityGiftTaxJS(Object.assign({}, b, { dividendIncome: 100000000, distributableProfit: 1000000000 })), x = e.calculateBusinessOpportunityGiftTaxJS(Object.assign({}, b, { providerIsSME: true })); return a && a.배당공제 === 200000000 && a.증여의제이익 === 1200000000 && x.과세대상여부 === false ? '' : '배당 공제 산식이나 중소기업 제외가 안 맞음'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 58] 제사용 재산 필지별 — 넥스 calculate_nontaxable_inheritance_property(items)가 엔진의 면적·받는 사람 판정에 닿는지
    { 길: '넥스 → 제사용 재산 필지별 비과세(금양임야·묘토 면적 한도·제사 주재 상속인)', fn: function () { var m = need(chatTools(), ['calculate_nontaxable_inheritance_property'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); var r = e.calculateNontaxableInheritancePropertyJS({ itemType: 'ancestral_property', ritualHosts: ['갑'], items: [{ kind: 'forest', area: 19800, value: 100000000, inheritor: '갑' }, { kind: 'paddy', area: 1000, value: 10000000, inheritor: '을' }] }); var ok = r && r.비과세금액 === 50000000 && r.물건별 && r.물건별[1].비과세 === 0; return ok ? '' : '면적 한도·받는 사람 판정이 기대와 다름'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 59] 매매계약 해제 — 넥스 judge 「계약해제」가 양도시기 뒤 해제·위약금 기타소득·경정청구 기한을 돌려주는지
    { 길: '넥스 → 매매계약 해제 판정(양도시기 뒤 해제·몰취 계약금 기타소득·경정청구 기한)', fn: function () { try { var r = JUDGE_MORE_['계약해제']({ 잔금일: '2026-03-31', 해제일: '2026-07-10', 해제종류: '법정', 신고함: '예', 입장: '매도인', 받은계약금: 100000000, 돌려준금액: 50000000 }); var ok = r && r.결론 === '충족' && r.기타소득_위약금 === 50000000 && r.할일.length === 1 && r.할일[0].때 === '2026-10-12까지'; return ok ? '' : '해제 판정이 기대와 다름: ' + (r && r.표시); } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 60] 동시사망·태아·실종선고 — 넥스 judge 「상속인」이 배우자 동시사망·태아 공제·실종선고일을 엔진칸으로 돌려주는지
    { 길: '넥스 → 상속인 판정(동시사망 배우자 빼기·태아 미성년자공제·실종선고 상속개시일)', fn: function () { try { var a = JUDGE_MORE_['상속인']({ 사망일: '2026-03-14', 배우자: { 이름: '처', 사망일: '2026-03-14' }, 자녀: [{ 이름: '아들', 태아: '예' }] }); var b = JUDGE_MORE_['상속인']({ 실종기간만료일: '2020-06-01', 실종선고일: '2026-02-20', 자녀: [{ 이름: '딸' }] }); var ok = a.엔진칸.hasSpouse === false && a.엔진칸.minorHeirRemainingYears === 19 && a.엔진칸.childCount === 1 && b.엔진칸.dateOfDeath === '2026-02-20' && b.세법상_상속개시.신고기한 === '2026-08-31'; return ok ? '' : '상속인 판정 엔진칸이 기대와 다름'; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 61] 한정승인 — 넥스 judge 「한정승인」이 채무 초과분을 끊고 사전증여를 더한 과세가액·상속인별 칸·경매 양도 취득가액을 돌려주는지
    { 길: '넥스 → 한정승인 판정(기한·채무 초과분 0·사전증여 가산·경매 양도소득세)', fn: function () { try { var r = JUDGE_MORE_['한정승인']({ 사망일: '2026-04-20', 한정승인신고일: '2026-07-01', 재산: [{ 이름: '상가', 평가액: 600000000, 경매일: '2026-12-10', 경락가: 700000000 }], 채무: 900000000, 사전증여: [{ 받은사람: '아들', 금액: 300000000, 증여일: '2019-05-01', 과세표준: 250000000, 낸증여세: 40000000 }] }); var ok = r.결론 === '충족' && r.엔진칸.taxableEstateAmount === 300000000 && r.엔진칸.priorGiftHeirs[0].heirTaxableAmount === 300000000 && r.경매양도[0].양도차익 === 100000000 && r.한정승인마감 === '2026-07-20'; return ok ? '' : '한정승인 판정이 기대와 다름: ' + r.표시; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.04 복잡사건 123] 신탁상속 — 넥스 judge 「신탁상속」이 유언대용신탁을 상속재산에 넣고 금전신탁만 금융재산·손자 몫 세대생략으로 가르는지
    { 길: '넥스 → 문화유산 상속세 징수유예 판정(상증법 §74)', fn: function () { try { var r = JUDGE_MORE_['문화유산징수유예']({ 상속개시일: '2026-02-10', 담보: '아니오', 재산: [{ 종류: '국가지정', 가액: 2000000000 }, { 종류: '박물관자료', 박물관: '국공립', 전시일: '2026-05-01', 가액: 500000000 }, { 종류: '그림', 가액: 100000000 }], 엔진칸: { taxableEstateAmount: 10000000000, grossEstateValue: 10000000000 } }); var c = r && r.엔진칸 || {}; return r && r.유예재산가액 === 2500000000 && c.culturalPropertyValue === 2500000000 && r.요건못채움 === 100000000 ? '' : '문화유산 징수유예 판정이 유예 대상·엔진칸을 바르게 가르지 못함'; } catch (e) { return '문화유산 징수유예 판정 오류: ' + e; } } },
    { 길: '넥스 → 상속세 외국납부세액공제 판정(상증법 §29·시행령 §21)', fn: function () { try { var r = JUDGE_MORE_['상속외국납부']({ 피상속인거주자: '예', 우리과세표준: 1000000000, 산출세액: 300000000, 나라들: [{ 나라: '미국', 세종류: '상속세', 외국과세표준: 200000000, 외국납부세액: 80000000, 결정상태: '확정' }] }); return r && r.공제액 === 60000000; } catch (e) { return false; } } },
    { 길: '넥스 → 주식 취득분 맞추기 판정(소득세법 시행령 §162⑤ 먼저 산 것 먼저)', fn: function () { try { var r = JUDGE_MORE_['주식취득분']({ 대주주: '예', 중소기업: '아니오', 취득구분분명: '아니오', 매수: [{ 회차: '1', 취득일: '2020-01-10', 주수: 100, 취득가액: 1000000 }, { 회차: '2', 취득일: '2024-01-10', 주수: 100, 취득가액: 5000000 }], 양도: [{ 양도일: '2024-06-10', 주수: 100, 양도가액: 6000000 }] }); return r && r.경우[0].칸.length === 1 && r.경우[0].칸[0].엔진칸.acquisitionPrice === 1000000; } catch (e) { return false; } } },
    { 길: '넥스 → 증여일 판정(상증법 §32·시행령 §24 증여재산 취득시기)', fn: function () { try { var r = JUDGE_MORE_['증여일']({ 증여자관계: '아버지', 재산들: [{ 이름: '아파트', 종류: '부동산', 가액: 500000000, 계약일: '2026-01-20', 등기접수일: '2026-02-03' }] }); return r && r.표[0].증여일 === '2026-02-03' && r.표[0].신고기한 === '2026-05-31'; } catch (e) { return false; } } },
    { 길: '넥스 → 가업승계 주식 증여 특례 판정(조특법 §30의6·조특령 §27의6)', fn: function () { try { var r = JUDGE_MORE_['가업승계증여']({ 증여일: '2026-03-10', 수증자나이: 35, 증여자나이: 65, 수증자거주자: '예', 증여자관계: '아버지', 기업규모: '중소', 계속경영연수: 25, 증여자지분율: 80, 지분보유연수: 25, 대표재직연수: 25, 영위연수: 25, 최대주주등에게서: '아니오', 주식가액: 5000000000, 총자산: 10000000000, 사업무관자산: 1000000000, 종사시작일: '2025-01-01', 대표취임일: '2027-01-01', 처벌: '아니오' }); return r && r.가업자산상당액 === 4500000000 && r.결론 !== '미충족'; } catch (e) { return false; } } },
    { 길: '넥스 → 상속추정재산 판정(상증법 §15·시행령 §11)', fn: function () { try { var r = JUDGE_MORE_['상속추정재산']({ 상속개시일: '2026-06-15', 거래들: [{ 날짜: '2026-01-10', 구분: '인출', 재산종류: '현금예금유가증권', 금액: 300000000, 용도: '미소명' }] }); return r && r.추정액 === 240000000; } catch (e) { return false; } } },
    { 길: '넥스 → 보험금과세 판정(상증법 §8·§34·시행령 §4①)', fn: function () { try { var r = JUDGE_MORE_['보험금과세']({ 상속개시일: '2026-07-15', 피상속인: '부', 계약들: [{ 이름: '가', 계약자: '장남', 피보험자: '부', 수익자: '장남', 사고: '사망', 보험금: 300000000, 납부: [{ 누가: '부', 금액: 60000000 }, { 누가: '장남', 금액: 40000000, 재원: '본인소득' }] }] }); return r && r.상속재산으로보는보험금 === 180000000; } catch (e) { return false; } } },
    { 길: '넥스 → 대여금채권 판정(상증령 §58②·규칙 §18의2②)', fn: function () { try { var r = JUDGE_MORE_['대여금채권']({ 평가기준일: '2026-07-15', 채권들: [{ 이름: '시험', 관계: '남', 원본: 100000000, 약정이자율: 0, 만기일: '2027-01-15' }] }); return !!(r && r.채권평가액 === 100000000); } catch (e) { return false; } } },
    { 길: '넥스 → 사망퇴직금 판정(상증법 §10)', fn: function () { try { var r = JUDGE_MORE_['사망퇴직금']({ 상속개시일: '2026-07-15', 지급들: [{ 이름: '퇴직금', 금액: 100000000, 지급근거법: '회사규정', 명칭: '퇴직금' }, { 이름: '유족연금', 금액: 50000000, 지급근거법: '국민연금법', 명칭: '유족연금' }] }); return !!(r && r.상속재산으로보는금액 === 100000000); } catch (e) { return false; } } },
    { 길: '넥스 → 교차증여 판정(국세기본법 §14③)', fn: function () { try { var r = JUDGE_MORE_['교차증여']({ 증여들: [{ 이름: '가', 증여자: '갑', 수증자: '을2', 관계: '기타친족', 증여일: '2026-03-02', 금액: 100000000, 실질증여자: '을', 실질관계: '직계존속' }, { 이름: '나', 증여자: '을', 수증자: '갑2', 관계: '기타친족', 증여일: '2026-03-02', 금액: 100000000, 실질증여자: '갑', 실질관계: '직계존속' }] }); return !!(r && r.짝 && r.짝.length === 1 && r.경우.length === 2); } catch (e) { return false; } } },
    { 길: '넥스 → 자기주식 판정(소득세법 §17②1호·§94①3호)', fn: function () { try { var r = JUDGE_MORE_['자기주식']({ 거래들: [{ 이름: '시험', 관계: '배우자', 증여일: '2026-01-02', 증여재산가액: 100000000, 넘긴날: '2026-03-02', 받은돈: 100000000, 목적: '소각' }] }); return !!(r && r.거래표 && r.거래표[0].수증자의제배당 === 0); } catch (e) { return false; } } },
    { 길: '넥스 → 합병 의제배당 판정(소득세법 §17②4호·시행령 §27①1호)', fn: function () { try { var r = JUDGE_MORE_['합병의제배당']({ 적격: '아니오', 등기일: '2026-09-01', 주주들: [{ 이름: '시험', 옛주식수: 100, 옛취득가액: 1000000, 새주식수: 100, 새주식시가: 30000, 받은돈: 0 }] }); return !!(r && r.주주표 && r.주주표[0].비적격의제배당 === 2000000); } catch (e) { return false; } } },
    { 길: '넥스 → 공동명의 전환 판정(상증법 §53·소득세법 §97의2①·시행령 §156①)', fn: function () { try { var r = JUDGE_MORE_['공동명의']({ 양도가액: 1700000000, 양도일: '2027-06-01', 취득가액: 500000000, 취득일: '2014-03-01', 증여지분: 0.5, 증여일: '2026-12-01', 증여재산가액: 750000000, 일세대일주택: '예', 거주연수: 10 }); return !!(r && r.증여세과세표준 === 150000000 && r.경우.some(function (c) { return c.엔진칸 && c.엔진칸.wholeHouseTransferPrice === 1700000000; })); } catch (e) { return false; } } },
    { 길: '넥스 → 임대·담보 재산 평가 판정(상증법 §60·§61⑤·§66·시행령 §63)', fn: function () { try { var r = JUDGE_MORE_['임대담보평가']({ 시가: 1000000000, 임대: [{ 보증금: 200000000, 월세: 10000000 }], 담보: [{ 종류: '근저당', 채권액: 480000000, 채권최고액: 600000000 }] }); return !!(r && r.평가액 === 1000000000 && r.환산가액 === 1200000000 && r.제66조가액 === 680000000); } catch (e) { return false; } } },
    { 길: '넥스 → 상속 인적공제·일괄공제 판정(상증법 §20·§21·시행령 §18)', fn: function () { try { var r = JUDGE_MORE_['인적공제']({ 상속개시일: '2026-10-01', 사람: [{ 관계: '배우자' }, { 관계: '자녀', 나이: 67 }, { 관계: '자녀', 나이: 40, 장애인: '예', 기대여명: 38.6 }] }); return !!(r && r.자녀수 === 2 && r.연로자수 === 0 && r.장애인연수합 === 39 && r.엔진칸.some(function (c) { return c && c.childCount === 2; })); } catch (e) { return false; } } },
    { 길: '넥스 → 미분양주택 특례 판정(조특법 §98의2~§98의9)', fn: function () { try { var r = JUDGE_MORE_['미분양주택특례']({ 납세자: '거주자', 계약일: '2009-06-01', 취득일: '2010-03-01', 양도일: '2013-05-01', 상대방: '사업주체최초', 소재지: '과밀억제', 기준일미분양: '예', 대지면적: 300, 전용면적: 120, 입주사실: '아니오', 해제재계약: '아니오', 대체계약: '아니오', 산출세액: 10000000 }); return r && r.고른조문 === '§98의3' && r.감면율 === 60 && r.감면액 === 6000000; } catch (e) { return false; } } },
    { 길: '넥스 → 양도담보권자 물적납세의무 판정(국세기본법 §42)', fn: function () { try { var r = JUDGE_MORE_['양도담보물적납세']({ 국세들: [{ 세목: '양도소득세', 금액: 50000000, 확정: '신고', 신고일: '2023-08-31' }, { 세목: '종합소득세', 금액: 100000000, 확정: '신고', 신고일: '2025-05-31' }], 다른재산징수액: 0, 재산: { 가액: 400000000, 담보설정일: '2025-01-15', 담보의사: '예' } }); return r && r.걷을금액 === 50000000; } catch (e) { return false; } } },
    { 길: '넥스 → 연대납세의무 판정(국세기본법 §25·소득세법 §2의2)', fn: function () { try { var r = JUDGE_MORE_['연대납세의무']({ 원인: '공유물', 본인: '을', 사람들: [{ 이름: '갑', 지분: 50 }, { 이름: '을', 지분: 50 }], 세금들: [{ 세목: '부가가치세', 금액: 10000000 }, { 세목: '양도소득세', 금액: 30000000, 누가: '갑' }] }); return r && r.사람별최대['을'] === 10000000 && r.사람별최대['갑'] === 40000000; } catch (e) { return false; } } },
    { 길: '넥스 → 국세 우선 배당 순위 판정(국세기본법 §35)', fn: function () { try { var r = JUDGE_MORE_['국세우선']({ 매각대금: 300000000, 집행비용: 0, 매각허가결정일: '2026-09-01', 재산종류: '주택', 권리들: [{ 누구: '은행', 종류: '근저당권', 날짜: '2020-01-01', 금액: 200000000 }], 국세들: [{ 세목: '양도소득세', 금액: 150000000, 확정: '신고', 신고일: '2019-05-31' }] }); return r && r.배분 && r.배분[1].배분 === 150000000 && r.배분[2].배분 === 150000000; } catch (e) { return false; } } },
    { 길: '넥스 → 법인의 제2차 납세의무 판정(국세기본법 §40)', fn: function () { try { var r = JUDGE_MORE_['법인제2차납세의무']({ 출자자종류: '과점주주', 집단지분: 70, 경영지배: '예', 납부기간만료일: '2026-03-31', 체납액: 500000000, 출자자재산: 100000000, 사유: '3호', 법인자산시가: 1000000000, 법인부채시가: 400000000, 출자자주식: 5000, 발행주식: 10000 }); return r && r.한도 === 300000000 && r.책임액 === 300000000; } catch (e) { return false; } } },
    { 길: '넥스 → 사업양수인 제2차 납세의무 판정(국세기본법 §41)', fn: function () { try { var r = JUDGE_MORE_['사업양수인']({ 양도일: '2026-05-31', 포괄승계: '예', 특수관계: '예', 세금: [{ 이름: '부가세', 세목: '부가가치세', 확정일: '2026-04-25', 금액: 200000000 }], 양도인충당후부족액: 150000000, 지급액: 100000000, 시가: 500000000, 평가자산: 600000000, 평가부채: 200000000 }); return r && r.한도 === 400000000 && r.책임액 === 150000000; } catch (e) { return false; } } },
    { 길: '넥스 → 청산인·잔여재산 받은 사람 제2차 납세의무 판정(국세기본법 §38)', fn: function () { try { var r = JUDGE_MORE_['청산인제2차납세의무']({ 해산일: '2026-03-31', 세금: [{ 세목: '법인세', 금액: 100000000 }], 법인충당후부족액: 100000000, 받은사람들: [{ 이름: '갑', 받은재산시가: 60000000 }, { 이름: '을', 받은재산시가: 40000000 }] }); return r && r.사람별[0].책임액 === 100000000 && r.사람별[2].책임액 === 40000000; } catch (e) { return false; } } },
    { 길: '넥스 → 무상주 의제배당 판정(소득세법 §17②2호·5호, 시행령 §27)', fn: function () { try { var r = JUDGE_MORE_['무상주']({ 전입들: [{ 재원: '이익잉여금', 금액: 100000000 }], 신규주식수: 20000, 보유주식: 3000, 발행주식: 10000, 액면가: 5000 }); return r && r.의제배당 === 30000000; } catch (e) { return false; } } },
    { 길: '넥스 → 장애인 신탁 불산입·사후관리 판정(상증법 §52의2·시행령 §45의2)', fn: function () { try { var r = JUDGE_MORE_['장애인신탁']({ 종류: '자익', 장애인해당: '예', 재산종류: '금전', 증여일: '2026-04-10', 재산가액: 400000000, 앞선누적: 200000000, 신탁업자: '예', 이익전부수익자: '예', 사망시까지: '예', 신청일: '2026-07-20' }); return r && r.신청기한 === '2026-07-31' && r.불산입액 === 300000000 && r.산입액 === 100000000; } catch (e) { return false; } } },
    { 길: '넥스 → 초과배당 증여 판정(상증법 §41의2·시행령 §31의2)', fn: function () { try { var r = JUDGE_MORE_['초과배당']({ 지급일: '2025-12-20', 총배당: 400000000, 주주: [{ 이름: '아버지', 지분율: 70, 받은배당: 40000000, 최대주주등: '예' }, { 이름: '아들', 지분율: 20, 받은배당: 320000000, 특수관계: '예' }, { 이름: '남', 지분율: 10, 받은배당: 40000000, 특수관계: '아니오' }] }); return r && r.비율_최대주주등과소 === 1 && r.수증자[0].초과배당금액 === 240000000 && r.신고기한 === '2026-03-31'; } catch (e) { return false; } } },
    { 길: '넥스 → 국외전출세 요건·기한·납부유예 잇기(소득세법 §118의9·§118의15·§118의16·§118의17)', fn: function () { try { var r = JUDGE_MORE_['국외전출']({ 출국일: '2026-10-15', 국내거주: [{ 시작: '2010-01-01' }], 대주주: '예', 납세관리인신고: '예', 납세담보: '예', 납부유예: '예', 기준일: '2026-11-05', 엔진입력: { departureMarketValue: 2000000000, acquisitionPrice: 500000000 } }); return r && r.국외전출자 === true && r.거주년수_10년창 >= 5 && r.계산 && r.계산.산출세액 === 359375000; } catch (e) { return false; } } },
    { 길: '넥스 → 가업상속공제 자산 양도 잇기(소득세법 §97의2④·상증법 §18의2⑤⑩)', fn: function () { try { var r = JUDGE_MORE_['가업상속자산양도']({ 가업형태: '개인', 상속개시일: '2024-03-01', 양도일: '2026-09-01', 양도가액: 1500000000, 상속개시당시가액: 1000000000, 피상속인취득일: '2000-01-10', 피상속인취득가액: 100000000, 가업상속공제금액: 1500000000, 가업상속재산가액: 2500000000, 처분비율: 0.6, 기준일: '2026-11-05' }); return r && r.추징 === true && r.위반유형코드 === '01' && r.안분취득가액 === 460000000; } catch (e) { return false; } } },
    { 길: '넥스 → 고액 상속 5년 사후 재산 증가 조사 판정(상증법 §76⑤·시행령 §78)', fn: function () { try { var r = JUDGE_MORE_['고액상속사후조사']({ 결정상속재산가액: 5000000000, 상속개시일: '2023-03-01', 기준일: '2026-11-05', 정상증가율: 10, 상속인들: [{ 이름: '장남', 당시주요재산: 500000000, 지금주요재산: 2500000000, 받은상속재산: 1200000000, 신고소득: 200000000, 처분대가: 0 }] }); return r && r.대상범위 === true && r.표[0].증가 === 800000000 && r.표[0].미입증 === 600000000 && r.표[0].소명 === false; } catch (x) { return false; } } },
    { 길: '넥스 → 납세지·과세 관할 판정(상증법 §6·소득세법 §6·§8·국세기본법 §43)', fn: function () { try { var a = JUDGE_MORE_['납세지']({ 세목: '상속', 피상속인: { 주소지: '서울 송파구' }, 낸세무서: '수원세무서' }); var b = JUDGE_MORE_['납세지']({ 세목: '증여', 수증자: { 주소지: '미국 LA', 거주자: '아니오' }, 증여자: { 주소지: '서울 강남구', 거주자: '예' } }); return a && /송파/.test(a.납세지) && a.요건.some(function (q) { return /낸 세무서/.test(q.이름) && q.결과 === '✘'; }) && b && /강남구.*증여자/.test(b.납세지); } catch (x) { return false; } } },
    { 길: '넥스 → 신의성실·신뢰보호 판정(국세기본법 §15·§18③·시행령 §28①1호)', fn: function () { try { var a = JUDGE_MORE_['신뢰보호']({ 믿은것: '서면질의회신', 회신: { 기관: '국세청', 날짜: '2025-02-01', '내 사실과 같은 사실관계': '예', '사실 숨김·왜곡': '아니오' }, 행위: { 신고일: '2025-05-31' }, 처분: { 날짜: '2026-03-01', 본세: 30000000, 가산세: 6000000 } }); var b = JUDGE_MORE_['신뢰보호']({ 믿은것: '전화상담', 행위: { 신고일: '2025-05-31' }, 처분: { 본세: 30000000, 가산세: 6000000 } }); return a && a.신뢰보호 === true && a.가산세면제 === true && b && b.공적견해 === false && b.신뢰보호 === false; } catch (x) { return false; } } },
    { 길: '넥스 → 납세의무 성립·확정·적용 법령 판정(국세기본법 §21·§22·§22의2·§18②)', fn: function () { try { var r = JUDGE_MORE_['납세의무성립']({ 세목: '양도', 양도일: '2025-11-20', 신고일: '2026-01-31', 신고기한: '2026-01-31', 개정: { 시행일: '2026-01-01', 적용례: '양도분부터' } }); return r && r.성립일 === '2025-12-31' && r.확정일 === '2026-01-31' && r.요건.some(function (q) { return /적용 법령/.test(q.이름) && /옛 법/.test(q.왜); }); } catch (x) { return false; } } },
    { 길: '넥스 → 신고기한 특례·우편 소인·전자 전송·기한 연장 판정(국세기본법 §5·§5의2·§6)', fn: function () { try { var r = JUDGE_MORE_['신고기한특례']({ 종류: '신고', 법정기한: '2026-05-31', 방법: '우편', 우편: { 소인일: '2026-06-01', 도착일: '2026-06-03' } }); return r && r.유효기한 === '2026-06-01' && r.한날 === '2026-06-01' && r.기한안 === true; } catch (x) { return false; } } },
    { 길: '넥스 → 고지서 송달 적법성 판정(국세기본법 §8~§12)', fn: function () { try { var a = JUDGE_MORE_['송달']({ 서류: '납부고지서', 방법: '등기우편', 송달장소: '현주소', 수령자: '동거인', 수령자사리분별: '예', 수령일: '2026-03-10', 기준일: '2026-04-01' }); var b = JUDGE_MORE_['송달']({ 서류: '납부고지서', 방법: '공시', 송달장소: '현주소', 공시: { 사유: '주소불명', 주민등록확인: '아니오', 공고일: '2026-03-01', 공고방법들: ['국세정보통신망'] } }); return a && a.적법 === true && a.도달일 === '2026-03-10' && b && b.하자.length === 2; } catch (x) { return false; } } },
    { 길: '넥스 → 공동사업 현물출자·탈퇴 양도 판정(소득세법 §88 1호·§96·§43)', fn: function () { try { var r = JUDGE_MORE_['공동사업출자']({ 출자: { 출자일: '2026-03-01', 등기접수일: '2026-03-15', 자산: '토지', 출자가액: 800000000, 시가: 800000000, 취득가액: 300000000, 취득일: '2010-01-01', 본인지분율: 0.5, 다른조합원특수관계: '아니오' } }); return r && r.경우.length === 3 && r.경우[0].엔진칸.transferPrice === 800000000 && r.경우[2].엔진칸.transferPrice === 400000000; } catch (x) { return false; } } },
    { 길: '넥스 → 전환사채 이익 증여 판정(상증법 §40·시행령 §30)', fn: function () { try { var r = JUDGE_MORE_['전환사채']({ 단계: '전환', 법인: { 상장: '아니오', 발행주식총수: 100000 }, 당사자: { 지위: '최대주주특수관계주주', 취득처: '법인' }, 전환사채: { 취득가액: 500000000 }, 전환: { 전환일: '2026-05-01', 전환가액: 5000, 교부주식수: 100000, 전환전1주평가액: 20000, 이자손실분: 10000000 } }); return r && Math.abs(r.이익 - 740000000) < 2 && r.과세 === true; } catch (x) { return false; } } },
    { 길: '넥스 → 우리사주 인출·양도 판정(조특법 §88의4·시행령 §82의4)', fn: function () { try { var r = JUDGE_MORE_['우리사주']({ 중소기업: '아니오', 배정들: [{ 이름: 'A', 주수: 1000, 매입가액등: 10000, 출처: '조합원출자', 배정일: '2021-03-01', 의무예탁종료일: '2022-03-01' }], 인출: { 인출일: '2026-06-01', 주수: 1000, 인출일시가: 15000 } }); return r && r.인출금 === 10000000 && r.보유비과세 === 7500000 && r.인출근로소득 === 2500000; } catch (x) { return false; } } },
    { 길: '넥스 → 주식매수선택권 행사·양도 판정(조특법 §16의2~§16의4·소득세법 시행령 §163⑬)', fn: function () { try { var r = JUDGE_MORE_['주식매수선택권']({ 회사: { 벤처: '예', 중소기업: '예', 상장: '아니오' }, 부여근거: '벤처법', 부여일: '2024-03-01', 부여당시시가: 5000, 행사가액: 5000, 행사일: '2026-05-01', 행사당시시가: 35000, 주식수: 10000, 신분: '재직', 양도: { 양도일: '2027-08-01', 양도가액: 500000000 } }); return r && r.행사이익 === 300000000 && r.비과세 === 200000000 && r.취득가액일반 === 350000000 && r.양도차익일반 === 150000000; } catch (x) { return false; } } },
    { 길: '넥스 → 주식매수청구권 행사 양도 판정(소득세법 §94①3호 가목 2)·§104①11호)', fn: function () { try { var a = JUDGE_MORE_['주식매수청구']({ 회사: { 상장: '예', 중소기업: '아니오' }, 사유: '합병', 주주: { 대주주: '아니오', 주식수: 1000, 취득가액: 10000000 }, 매수: { 협의가액: 20000, 대금받은날: '2026-04-10' } }); var b = JUDGE_MORE_['주식매수청구']({ 회사: { 상장: '예' }, 사유: '포괄적교환', 주주: { 대주주: '아니오', 주식수: 1000 }, 매수: { 협의가액: 20000 } }); return a && a.과세 === true && a.총대금 === 20000000 && b && b.과세 === false; } catch (x) { return false; } } },
    { 길: '넥스 → 강제징수 절차·압류금지 판정(국세징수법 §41·§42·§57·§66)', fn: function () { try { var r = JUDGE_MORE_['강제징수']({ 기준일: '2026-11-04', 체납들: [{ 세목: '양도소득세', 금액: 50000000, 지정납부기한: '2026-06-30', 독촉장받은날: '2026-07-08', 독촉기한: '2026-07-25' }], 압류들: [{ 이름: '월급', 종류: '급여', 월급여세후: 8000000 }, { 이름: '예금', 종류: '예금', 예금잔액: 2000000 }] }); return r && r.표[0].압류금지 === 3500000 && r.표[0].압류가능 === 4500000 && r.표[1].압류가능 === 0 && r.해제대상.length === 1; } catch (x) { return false; } } },
    { 길: '넥스 → 연부연납 허가·담보 판정(상증법 §71·국세징수법 §18)', fn: function () { try { var r = JUDGE_MORE_['연부연납']({ 세목: '상속', 납부세액: 300000000, 신청기간년: 10, 신고기한: '2026-09-30', 신청일: '2026-09-20', 담보들: [{ 종류: '토지', 가액: 360000000 }] }); return r && r.연부연납대상 === 272727273 && r.담보필요액.부동산 === 327272728 && r.허가간주 === false && r.요건.some(function (q) { return /담보 가액/.test(q.이름) && q.결과 === '✔'; }); } catch (x) { return false; } } },
    { 길: '넥스 → 증액·감액경정 효력·기한 판정(국세기본법 §22의3·§45의2·§26의2⑥)', fn: function () { try { var r = JUDGE_MORE_['증액경정']({ 법정신고기한: '2022-05-31', 당초신고세액: 50000000, 경정들: [{ 이름: '1차', 종류: '증액', 통지받은날: '2026-03-10', 경정후세액: 80000000 }, { 이름: '2차', 종류: '감액', 통지받은날: '2026-05-02', 경정후세액: 70000000 }], 기준일: '2026-11-04' }); return r && r.기한.length === 3 && r.기한[0].끝 === '2027-05-31' && r.기한[1].끝 === '2026-06-08' && r.기한[2].끝 === '2026-06-10' && r.확정세액 === 70000000; } catch (x) { return false; } } },
    { 길: '넥스 → 무체재산권 평가·기타소득 판정(상증법 §64·시행규칙 §19·소득세법 §21①7호)', fn: function () { try { var r = JUDGE_MORE_['무체재산권']({ 상황: '상속', 평가기준일: '2026-03-01', 권리들: [{ 이름: '특허', 종류: '특허권', 취득가액: 50000000, 감가상각누계: 30000000, 잔여존속연수: 3, 연도별수입: [33000000, 36300000, 39930000] }] }); var s = JUDGE_MORE_['무체재산권']({ 상황: '양도', 양도: { 종류: '특허권', 양도가액: 100000000 } }); return r && r.평가합 === 90000000 && s && s.기타소득금액 === 40000000 && s.원천징수 === 8000000; } catch (x) { return false; } } },
    { 길: '넥스 → 서화·골동품 평가·기타소득 판정(상증법 §62②·소득세법 §21②)', fn: function () { try { var r = JUDGE_MORE_['서화골동품']({ 상황: '양도', 양도: { 양도가액: 300000000, 보유기간년: 12, 생존국내원작자: '아니오', 양수자: '경매', 사업장: '아니오' } }); var e = JUDGE_MORE_['서화골동품']({ 상황: '상속', 물건들: [{ 이름: '산수화', 분야: '서화', 감정들: [{ 가액: 100000000 }, { 가액: 120000000 }], 심의회가액: 130000000 }] }); return r && r.기타소득금액 === 30000000 && r.원천징수 === 6000000 && e && e.평가합 === 130000000; } catch (x) { return false; } } },
    { 길: '넥스 → 국외 재산 평가·환율 판정(상증법 시행령 §58의3·§58의4)', fn: function () { try { var r = JUDGE_MORE_['국외재산평가']({ 종류: '상속', 평가기준일: '2026-02-10', 피상속인거주자: '예', 재산들: [{ 이름: '미국 집', 나라: '미국', 종류: '부동산', 통화: 'USD', 외화금액: 800000, 근거: '감정', 근거날짜: '2026-04-01', 감정기관수: 2, 기준환율: 1400, 다른날환율: 1450 }], 채무들: [{ 이름: '모기지', 통화: 'USD', 외화금액: 300000, 기준환율: 1400 }], 국내재산합계: 1000000000 }); return r && r.국외재산합 === 1120000000 && r.외화채무합 === 420000000 && r.경우.length === 3 && r.경우[0].엔진칸.taxableEstateAmount === 1700000000; } catch (e) { return false; } } },
    { 길: '넥스 → 가족 간 금전 대여 판정(상증법 §41의4·§37②·§45②)', fn: function () { try { var r = JUDGE_MORE_['가족차용']({ 대출일: '2026-03-01', 원금: 300000000, 약정이자율: 0, 대출기간개월: 24, 특수관계: '예', 차용증: '예', 변제기: '2028-02-28', 이자지급흔적: '아니오' }); return r && r.연도.length === 2 && r.연도[0].이익 === 13800000 && r.연도[0].과세 === true && r.경우[0].엔진칸.giftAmount === 13800000; } catch (e) { return false; } } },
    { 길: '넥스 → 시효취득 부동산 양도 판정(민법 §245①·소득세법 시행령 §162①6호·§176의2)', fn: function () { try { var r = JUDGE_MORE_['시효취득']({ 점유개시일: '1998-04-01', 등기접수일: '2024-06-15', 양도일: '2026-09-10', 양도가액: 600000000, 취득기준시가: 40000000, 양도기준시가: 360000000, 등기일기준시가: 320000000, 자산: '토지', 비사업용: '아니오' }); return r && r.취득일 === '1998-04-01' && r.취득가액 === 66666667 && Array.isArray(r.경우) && r.경우.length === 2 && r.경우[1].엔진칸.acquisitionDate === '2024-06-15'; } catch (e) { return false; } } },
    { 길: '넥스 → 대물변제 양도 판정(소득세법 §88 1호·§96·시행령 §151·§167)', fn: function () { try { var r = JUDGE_MORE_['대물변제']({ 넘김: '대물변제', 자산: '토지', 채무원금: 500000000, 시가: 700000000, 특수관계: true, 양도일: '2026-03-10' }); return r && r.양도 === true && r.양도가액 === 700000000 && r.부당행위 === true && Array.isArray(r.경우) && r.경우.length === 3; } catch (e) { return false; } } },
    { 길: '넥스 → 국세 징수권 소멸시효 판정(국세기본법 §27·§28)', fn: function () { try { var r = JUDGE_MORE_['징수권소멸시효']({ 기준일: '2026-11-04', 세금: [{ 이름: '가', 확정방식: '고지', 본세: 100000000, 고지납부기한: '2018-03-31', 확정일: '2018-03-01' }], 사건: [{ 세금: '가', 종류: '분납', 시작: '2019-01-01', 끝: '2019-12-31' }] }); return r && r.줄 && r.줄[0].기간 === '5년' && r.줄[0].정지날수 === 365; } catch (e) { return false; } } },
    { 길: '넥스 → 금융재산 상속공제 범위 판정(상증법 §22②)', fn: function () { try { var r = JUDGE_MORE_['금융재산공제']({ 상속개시일: '2026-03-10', 거주자: '예', 재산: [{ 이름: '예금', 가액: 300000000, 종류: '예금', 취급: '금융회사' }, { 이름: '최대주주 주식', 가액: 900000000, 종류: '주식', 취급: '금융회사', 최대주주: '예' }], 채무: [{ 이름: '대출', 금액: 100000000, 채권자: '금융회사', 증빙: '예' }] }); return r && r.순금융재산 === 200000000 && r.공제액 === 40000000; } catch (e) { return false; } } },
    { 길: '넥스 → 추계 취득가액 순서·요건 판정(시행령 §176의2③)', fn: function () { try { var r = JUDGE_MORE_['추계']({ 취득일: '2010-05-01', 장부: '없음', 기준시가취득: 1500000000, 후보: [{ 이름: '갑', 종류: '매매사례', 가액: 300000000, 날짜: '2010-12-01' }, { 이름: '을', 종류: '감정', 가액: 400000000, 날짜: '2010-06-01', 감정기관수: 1 }, { 이름: '병', 종류: '감정', 가액: 420000000, 날짜: '2010-04-01', 감정기관수: 2 }] }); return r && r.적용가액 === 420000000 && /2호/.test(r.적용방법); } catch (e) { return false; } } },
    { 길: '넥스 → 후발적 경정청구 사유·기한 판정(국세기본법 §45의2②)', fn: function () { try { var r = JUDGE_MORE_['후발적경정청구']({ 기준일: '2026-11-04', 법정신고기한: '2020-05-31', 신고: '기한안', 사유: [{ 이름: '갑', 종류: '판결', 안날: '2026-10-01' }, { 이름: '을', 종류: '판례변경', 안날: '2026-10-01' }] }); return r && r.기한.some(function (x) { return x.마감 === '2027-01-04'; }) && /아님 1/.test(r.결론); } catch (e) { return false; } } },
    { 길: '넥스 → 납부기한등 연장·납부고지 유예 판정(국세징수법 §13·§14)', fn: function () { try { var r = JUDGE_MORE_['납부기한연장']({ 세목: '증여세', 세액: 100000000, 기한: '2026-12-31', 사유: '사업손실', 신청일: '2026-12-10', 담보종류: '토지', 담보가액: 130000000 }); return r && r.간주승인일 === '2026-12-20' && r.담보필요액 === 120000000 && r.최대개월 === 9; } catch (e) { return false; } } },
    { 길: '넥스 → 공익신탁재산 과세가액 불산입 판정(상증법 §17·§52)', fn: function () { try { var r = JUDGE_MORE_['공익신탁']({ 상속개시일: '2026-03-15', 엔진칸: { taxableEstateAmount: 3000000000 }, 신탁: [{ 이름: '갑', 가액: 500000000, 출연자: '상속인', 공익신탁법인가: '예', 목적: '장학', 수익자: '공익법인등', 중도해지: '아니오', 잔여귀속: '국가', 신탁이행일: '2026-08-20' }, { 이름: '을', 가액: 300000000, 공익신탁법인가: '아니오', 목적: '장학', 수익자: '공익법인등', 중도해지: '아니오', 잔여귀속: '국가', 신탁이행일: '2026-08-20' }] }); return r && r.불산입액 === 500000000 && r.경우 && r.경우[0].엔진칸.publicTrustAmount === 500000000 && r.경우[0].엔진 === 'calculate_inheritance_tax'; } catch (e) { return false; } } },
    { 길: '넥스 → 공익법인 출연재산 사후관리 즉시 증여세 판정(상증법 §48②③)', fn: function () { try { var r = JUDGE_MORE_['공익법인사후관리']({ 위반: [{ 이름: '매각', 종류: '매각대금', 매각대금: 2000000000, 매각일: '2022-05-10', 사업연도종료일: '2022-12-31', 사용실적: 1200000000 }, { 이름: '임대', 종류: '무상임대', 출연재산가액: 1500000000, 무상: '예', 사용시작일: '2024-03-01' }] }); return r && r.증여세과세가액합계 === 2100000000 && r.경우 && r.경우[0].엔진칸.relation === '기타' ? '' : '공익법인 사후관리 판정이 증여세 과세가액을 바르게 셈하지 못함'; } catch (e) { return '공익법인 사후관리 판정 오류: ' + e; } } },
    { 길: '넥스 → 유언대용신탁 상속 판정(상증법 §9①·§2 5호)', fn: function () { try { var r = JUDGE_MORE_['신탁상속']({ 상속개시일: '2026-03-10', 신탁: [{ 종류: '유언대용', 재산종류: '금전', 수탁자: '금융회사', 가액: 500000000, 관계: '배우자', 생전수익자: '위탁자' }, { 종류: '유언대용', 재산종류: '부동산', 수탁자: '신탁회사', 가액: 1000000000, 관계: '손자', 생전수익자: '위탁자' }], 엔진칸: { taxableEstateAmount: 1000000000, hasSpouse: true } }); var c = r && r.엔진칸 || {}; return r && r.신탁합계 === 1500000000 && r.금전신탁 === 500000000 && c.taxableEstateAmount === 2500000000 && c.isGenerationSkip === true ? '' : '신탁상속 판정이 신탁재산·금융재산·세대생략을 바르게 가르지 못함'; } catch (e) { return '신탁상속 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 122] 농업법인출자 — 넥스 judge 「농업법인출자」가 출자일로 새 이월과세·옛 감면을 가르고 일반 법인 출자를 막는지
    { 길: '넥스 → 농업법인 현물출자 이월과세·감면 판정(조특법 §66·§68)', fn: function () { try { var b = { 출자일: '2026-05-15', 법인종류: '농업회사법인', 농업법인: '예', 농업인: { 거주: '같은시군구', 경작연수: 10 }, 신청: '예', 자산: [{ 이름: '논', 종류: '농지', 실제경작: '예', 시가: 500000000, 취득가액: 100000000, 취득일: '2010-01-01' }] }; var r = JUDGE_MORE_['농업법인출자'](b); var x = JUDGE_MORE_['농업법인출자'](Object.assign({}, b, { 법인종류: '주식회사' })); return r && r.결론 === '충족' && /이월과세/.test(r.특례) && x && x.결론 === '안 됨' ? '' : '농업법인출자 판정이 새 이월과세·법인 종류를 바르게 가르지 못함'; } catch (e) { return '농업법인출자 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 121] 중소기업통합 — 넥스 judge 「중소기업통합」이 §31 갈래로 가 설립 1년 안 법인+과점주주를 막는지
    { 길: '넥스 → 중소기업 간 통합 이월과세 판정(조특법 §31·시행령 §28)', fn: function () { try { var b = { 특례: '통합', 통합일: '2026-06-30', 통합법인설립일: '2025-12-01', 중소기업: '예', 소비성서비스업: '아니오', 주된자산모두승계: '예', 통합법인주주: '예', 과점주주: '예', 자산: [{ 이름: '공장', 종류: '건물', 시가: 500000000, 사업사용: '예' }], 받은주식가액: 500000000, 적용신청: '예' }; var r = JUDGE_MORE_['중소기업통합'](b); return r && r.결론 === '안 됨' && r.엔진칸 && r.엔진칸.provision === 'sect31' ? '' : '중소기업통합 판정이 §31 갈래·1년 안 과점주주 요건을 못 봄'; } catch (e) { return '중소기업통합 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 120] 공장이전 — 넥스 judge 「공장이전」이 과밀억제권역 이전을 막고 지방 이전은 비율대로 분할세액을 셈하는지
    { 길: '넥스 → 공장 이전 양도소득세 분할납부 판정(조특법 §85의7·§85의8)', fn: function () { try { var b = { 양도일: '2026-03-20', 사업인정고시일: '2025-09-01', 양수자: '사업시행자', 기존공장: { 가동시작: '2012-01-01', 양도가액: 3000000000 }, 신규공장: { 소재: '충북 음성', 산업단지: '예', 예정가액: 1800000000 }, 세액: 100000000 }; var r = JUDGE_MORE_['공장이전'](b); var x = JUDGE_MORE_['공장이전'](Object.assign({}, b, { 신규공장: { 소재: '과밀억제', 예정가액: 1800000000 } })); return r && r.분할 === true && r.분할세액 === 60000000 && x && x.분할 === false ? '' : '공장이전 판정이 지방 이전 분할세액·과밀억제 이전 배제를 바르게 셈하지 못함'; } catch (e) { return '공장이전 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 119] 농지교환 — 넥스 judge 「농지교환」이 시행령 §153④1호 제외 농지(도시 주거지역 편입 3년)를 비과세에서 빼는지
    { 길: '넥스 → 농지 교환·분합 비과세 판정(소득세법 §89①2호·시행령 §153)', fn: function () { try { var r = JUDGE_MORE_['농지교환']({ 교환일: '2026-05-10', 사유: '경작상필요', 넘긴농지: { 시가: 400000000, 농지: '예', 지역: '시동', 용도지역: '주거', 편입일: '2021-03-01', 단서가: '아니오', 단서나: '아니오' }, 받은농지: { 시가: 340000000, 농지: '예' }, 정산금: { 받음: 60000000 }, 경작: { 거주지역: '같은시군구' } }); return r && r.결론 === '안 됨' && r.제외농지 === true && r.엔진칸 && !r.엔진칸.isFarmlandExchange ? '' : '농지교환 판정이 §153④ 제외 농지를 비과세에서 빼지 못함'; } catch (e) { return '농지교환 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 118] 비상장평가 — 넥스 judge 「비상장평가」가 부동산 50% 이상을 2:3으로, 추정이익 네 요건을 가려 엔진칸에 넘기는지(상증령 §54①·§56②)
    { 길: '넥스 → 비상장주식 평가 방법 판정(상증령 §54·§56②·§53)', fn: function () { try { var r = JUDGE_MORE_['비상장평가']({ 원인: '증여', 평가기준일: '2026-06-30', 회사: { 사업개시일: '2019-03-01', 발행주식수: 100000, 순손익: [3000000000, 300000000, 200000000], 자산총액: 10000000000, 부동산등가액: 5500000000, 순자산가액: 8000000000 }, 주주: { 최대주주: '예', 평가할주식수: 20000 }, 추정이익: { '1주당': 3500, 평가기관수: 2, 일시우발사건: '예', 신고: '예', 산정기준일: '2026-06-30', 작성일: '2026-08-20' } }); return r && r.가중치 === '2:3' && r.추정이익사용 === true && r.엔진칸.estimatedProfitPerShare === 3500 ? '' : '비상장평가 판정이 가중치·추정이익을 못 가림'; } catch (e) { return '비상장평가 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 117] 주식교환 — 넥스 judge 「주식교환」이 80% 판정에 교환일 전 2년 안 취득분을 금전으로 보는지(조특령 §35의2⑤)
    { 길: '넥스 → 주식의 포괄적 교환 과세이연 판정(조특법 §38·조특령 §35의2)', fn: function () { try { var r = JUDGE_MORE_['주식교환']({ 교환: { 교환일: '2026-03-31', 양법인1년사업: '예', 자회사사업계속: '예', 지분대로배정: '예' }, 주주: { 취득가액: 300000000, 지배주주: '예' }, 대가: { 모회사주식가액: 2400000000, 금전등: 400000000 }, 보유: { 모회사: '예', 주주: '예' }, 모회사사전취득: { 지배주주: '아니오', '2년안취득지분율': 30, '2년안취득가액': 750000000 } }); return r && r.결론 === '안 됨' && r.금전간주 === 250000000 ? '' : '주식교환 판정이 2년 안 취득분을 금전으로 보지 못함'; } catch (e) { return '주식교환 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 116] 자경산지 — 넥스 judge 「자경산지」가 직접 경영 기간을 취득일이 아니라 산림경영계획인가일부터 세는지
    { 길: '넥스 → 자경산지 감면 판정(조특법 §69의4·조특령 §66의4③)', fn: function () { try { var r = JUDGE_MORE_['자경산지']({ 산지: { 취득일: '1990-04-01', 인가일: '2008-05-01', 양도일: '2026-06-15', 보전산지: '예' }, 사람: { 임업인: '예', 거주지역: '같은 시군구', 경영방법: '상시 종사' } }); return r && r.감면율 === 10 && r.엔진칸.forestManagedYears === 18 ? '' : '자경산지 판정이 인가일부터 경영 기간을 세지 못함'; } catch (e) { return '자경산지 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 115] 법인아닌단체 — 넥스 judge 「법인아닌단체」가 분배 안 하는 종중을 1거주자로, 2005년 전 취득 종중 농지를 비사업용 아님으로 가르는지
    { 길: '넥스 → 법인 아닌 단체(종중) 양도 가르기(소득세법 §2③·국세기본법 §13)', fn: function () { try { var r = JUDGE_MORE_['법인아닌단체']({ 단체: { 이름: '곽씨 종중', 법인승인: '아니오' }, 분배: { 비율정함: '아니오', 사실상분배: '아니오' }, 토지: { 종류: '농지', 취득일: '1990-05-01', 취득가액: 50000000, 양도일: '2026-06-10', 양도가액: 1200000000 } }); return r && r.과세방식 === '1거주자' && r.비사업용 === false && r.경우[0].엔진칸.isNonBusinessLand === undefined ? '' : '법인아닌단체 판정이 1거주자·종중 농지 특례를 바로 가르지 못함'; } catch (e) { return '법인아닌단체 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 114] 재상속 — 넥스 judge 「재상속」이 1년 6개월 뒤 배우자 사망을 「2년 이내 90%」로 날짜로 정하고 미납 전의 상속세를 공과금으로 빼는지
    { 길: '넥스 → 단기재상속 가르기(상증법 §30·시행령 §9①)', fn: function () { try { var r = JUDGE_MORE_['재상속']({ 전상속개시일: '2025-03-10', 상속개시일: '2026-09-20', 이번피상속인지위: '배우자', 전상속세산출세액: 600000000, 전상속재산가액: 3000000000, 전상속세과세가액: 2800000000, 재상속재산: [{ 이름: '아파트', 전가액: 800000000, 남음: '예' }], 이번피상속인몫전상속세: 100000000, 사망전납부액: 40000000, 엔진칸: { taxableEstateAmount: 1500000000, childCount: 2 } }); return r && r.공제율 === 90 && r.미납전상속세 === 60000000 && r.경우[0].엔진칸.priorInheritanceDate === '2025-03-10' ? '' : '재상속 판정이 공제율·미납 전의 상속세를 바로 가르지 못함'; } catch (e) { return '재상속 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 113] 신탁수익권 — 넥스 judge 「신탁수익권」이 위탁자 지위까지 넘긴 수익권 양도를 신탁재산 양도로 가르는지
    { 길: '넥스 → 신탁 수익권 양도 가르기(소득세법 §94①6호·시행령 §159의3)', fn: function () { try { var r = JUDGE_MORE_['신탁수익권']({ 수익권: { 종류: '부동산 관리신탁' }, 양도인지위: '위탁자겸수익자', 지배이전: { 위탁자지위이전: '예' }, 양도일: '2026-05-15', 양도가액: 1200000000, 신탁재산: { 자산: '상가', 취득일: '2015-03-01', 취득가액: 700000000 } }); return r && r.지배권이전 === true && r.경우[0].엔진 === 'calculate_transfer_tax' ? '' : '신탁수익권 판정이 위탁자 지위 이전을 신탁재산 양도로 가르지 못함'; } catch (e) { return '신탁수익권 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 112] 배우자양도추정 — 넥스 judge 「배우자양도추정」이 대가 없이 배우자에게 넘긴 상가를 §44① 증여추정으로 가르는지
    { 길: '넥스 → 배우자·직계존비속 양도 증여추정 가르기(상증법 §44)', fn: function () { try { var r = JUDGE_MORE_['배우자양도추정']({ 관계: '아내', 처분방식: '매매', 자산: '상가', 시가: 900000000, 대가: 0, 양도일: '2026-03-10', 취득일: '2012-05-01', 취득가액: 350000000 }); return r && r.추정 === true ? '' : '배우자양도추정 판정이 대가 없는 배우자 양도를 가르지 못함'; } catch (e) { return '배우자양도추정 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 111] 장기일반감면 — 넥스 judge 「장기일반감면」이 취득 뒤 3개월 넘어 등록한 매입임대를 §97의5 감면에서 빼는지
    { 길: '넥스 → 장기일반민간임대주택 양도소득세 감면 요건 가르기(조특법 §97의5)', fn: function () { try { var r = JUDGE_MORE_['장기일반감면']({ 양도일: '2028-08-20', 거주자: '예', 취득일: '2018-05-10', 등록일: '2018-09-20', 종류: '매입', 계약: [{ 시작: '2018-09-20', 끝: '2028-09-30', 보증금: 200000000 }], 전용면적: 59, 수도권: '예', 임대개시기준시가: 250000000 }); return r && r.적용 === false ? '' : '장기일반감면 판정이 3개월 넘어 등록한 집을 가르지 못함'; } catch (e) { return '장기일반감면 판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 110] 신축주택감면 — 넥스 judge 「신축주택감면」이 6억·85㎡ 둘 다 넘는 주택을 가르는지
    { 길: '넥스 → 2013 신축주택 등 감면 요건 가르기(조특법 §99의2)', fn: function () { try { var r = JUDGE_MORE_['신축주택감면']({ 주택: { 종류: '미분양', 공급자: '사업주체', 계약일: '2013-06-01', 취득일: '2013-08-01', 실거래가액: 700000000, 면적: 110, 날인: '예' }, 해제: { 없음: '예' }, 양도: { 양도일: '2018-06-01' }, 기준일: '2026-11-03' }); return r && r.적용 === false ? '' : '신축주택감면 판정이 6억·85㎡ 둘 다 넘는 주택을 가르지 못함'; } catch (e) { return '신축주택감면 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 109] 축사용지 — 넥스 judge 「축사용지」가 시 동 지역 주거지역 편입 3년 지난 축사용지를 감면에서 빼는지
    { 길: '넥스 → 축사용지 감면 요건 가르기(조특법 §69의2)', fn: function () { try { var r = JUDGE_MORE_['축사용지']({ 양도인: { 거주자: '예', 거주지역: '같은 시', 거주년수: 20, 직접축산: '예', 축산년수: 20 }, 토지: { 취득일: '2000-01-01', 지역: '동', 편입일: '2020-03-01' }, 폐업: { 확인서: '예' }, 양도: { 양도일: '2026-09-15' }, 기준일: '2026-11-03' }); return r && r.적용 === false ? '' : '축사용지 판정이 편입 3년 지난 땅을 가르지 못함'; } catch (e) { return '축사용지 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 108] 재해손실 — 넥스 judge 「재해손실」이 보험금을 빼고 신고기한 뒤 재난을 빼는지
    { 길: '넥스 → 재해손실공제 재산별 가르기(상증법 §23·§54)', fn: function () { try { var r = JUDGE_MORE_['재해손실']({ 종류: '상속', 상속개시일: '2026-02-10', 피상속인거주자: '예', 재산: [{ 이름: 'A', 평가액: 300000000, 재난일: '2026-04-12', 재난종류: '산불', 손실가액: 180000000, 보험금: 50000000 }, { 이름: 'B', 평가액: 900000000, 재난일: '2026-10-02', 재난종류: '화재', 손실가액: 200000000 }], 기준일: '2026-11-03' }); return r && r.재해손실공제 === 130000000 && r.신고기한 === '2026-08-31' ? '' : '재해손실 판정이 보험금·신고기한을 가르지 못함'; } catch (e) { return '재해손실 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 107] 경영회생 — 넥스 judge 「경영회생」이 임차기간 끝난 뒤 환매를 환급에서 빼는지
    { 길: '넥스 → 경영회생 농지 환매 환급 요건 가르기(조특법 §70의2)', fn: function () { try { var r = JUDGE_MORE_['경영회생']({ 양도인: { 농업인: '예', 직접경작: '예' }, 공사양도: { 양도일: '2019-05-10', 면적: 10000, 납부세액: 30000000 }, 임차: { 시작일: '2019-05-10', 끝일: '2026-05-09', 직접경작: '예' }, 환매: { 환매일: '2026-06-01', 면적: 10000 }, 기준일: '2026-11-03' }); return r && r.적용 === false && r.환급액 === 0 ? '' : '경영회생 판정이 임차기간 뒤 환매를 가르지 못함'; } catch (e) { return '경영회생 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 106] 대체주택 — 넥스 judge 「대체주택」이 대체주택 살 때 다른 주택이 있으면 특례에서 빼는지
    { 길: '넥스 → 재건축 사업기간 대체주택 요건 가르기(소득세법 시행령 §156의2⑤)', fn: function () { try { var r = JUDGE_MORE_['대체주택']({ 사업: { 종류: '재건축', 사업시행인가일: '2021-06-15', 완성일: '2024-12-20' }, 취득때주택수: 2, 대체주택: { 취득일: '2021-09-01', 전입일: '2021-09-10', 전출일: '2025-02-01', 양도일: '2026-09-30', 양도가액: 900000000, 취득가액: 500000000 }, 이사: { 전입일: '2025-02-01', 세대전원: '예' }, 기준일: '2026-11-03' }); return r && r.적용 === false && r.경우.length === 2 ? '' : '대체주택 판정이 2채 보유를 가르지 못함'; } catch (e) { return '대체주택 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 105] 농어촌주택 — 넥스 judge 「농어촌주택」이 농어촌주택 뒤에 산 일반주택을 특례 대상에서 빼는지
    { 길: '넥스 → 농어촌주택·고향주택 특례 요건 가르기(조특법 §99의4)', fn: function () { try { var r = JUDGE_MORE_['농어촌주택']({ 종류: '농어촌', 일반주택: { 취득일: '2023-02-01', 양도일: '2026-08-20', 양도가액: 900000000, 취득가액: 700000000 }, 농어촌주택: { 취득일: '2021-04-01', 기준시가: 150000000 }, 소재지: { 읍면동: '면', 수도권: '아니오', 도시지역: '아니오', 조정대상지역: '아니오', 토지거래허가구역: '아니오', 관광단지: '아니오' }, 같은연접: '아니오' }); return r && r.적용 === false && r.경우.length === 2 ? '' : '농어촌주택 판정이 뒤에 산 일반주택을 가르지 못함'; } catch (e) { return '농어촌주택 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 104] 경매 — 넥스 judge 「경매」가 낙찰 취득가액에서 명도비·유치권 합의금·이자를 빼고 본인 재취득을 양도 아님으로 가르는지
    { 길: '넥스 → 경매·공매 양도와 낙찰 취득가액 가르기(집행기준 88-0-2·97-163-15~19)', fn: function () { try { var r = JUDGE_MORE_['경매']({ 양도: [{ 이름: '본인', 낙찰자: '본인', 대금완납일: '2026-03-01', 매각대금: 100000000 }], 취득: [{ 이름: '상가', 대금완납일: '2023-04-14', 낙찰가: 500000000, 취득세등: 23000000, 인수보증금: 80000000, 보증금구상: '불가', 유치권합의금: 20000000, 명도비: 15000000, 이자: 30000000, 양도일: '2026-09-30', 양도가액: 900000000 }], 기준일: '2026-11-03' }); return (r && r.넘어간것[0].양도 === false && r.낙찰받은것[0].인정취득가액 === 603000000 && r.경우.length === 2) ? '' : '경매 판정 결과가 다름'; } catch (e) { return '경매 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 103] 부동산권리 — 넥스 judge 「부동산권리」가 택지 공급권을 분양권이 아닌 취득 권리(엔진 acquire_right)로, 지역주택조합 지위를 두 경우로 가르는지
    { 길: '넥스 → 부동산을 취득할 수 있는 권리 가르기(소득세법 §94①2호가·§88 9·10호)', fn: function () { try { var r = JUDGE_MORE_['부동산권리']({ 권리: [{ 이름: '딱지', 공급대상: '택지', 근거법: '공공주택특별법', 지위: '이주자택지', 취득일: '2020-05-10', 양도일: '2026-06-30', 양도가액: 420000000, 취득가액: 150000000 }, { 이름: '조합', 근거법: '주택법 지역주택조합', 지위: '조합원', 취득일: '2024-03-01', 양도일: '2026-06-30' }], 기준일: '2026-11-03' }); return (r && r.권리별[0].엔진칸.rightOrOtherKind === 'acquire_right' && r.권리별[1].잠정 === true && r.경우.length === 3) ? '' : '부동산권리 판정 결과가 다름'; } catch (e) { return '부동산권리 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 102] 납세의무승계 — 넥스 judge 「납세의무승계」가 사망 전 양도를 피상속인 양도로 가르고 상속인별 몫을 받은 재산 한도로 자르는지
    { 길: '넥스 → 상속인 납세의무 승계(국세기본법 §24·시행령 §11)', fn: function () { try { var r = JUDGE_MORE_['납세의무승계']({ 상속개시일: '2025-04-15', 거래: [{ 이름: '아파트', 잔금일: '2025-03-20', 양도가액: 900000000, 받은대금: 900000000, 양도세: 120000000 }], 상속인: [{ 이름: '배우자', 상속분: '3/7', 자산: 600000000 }, { 이름: '장남', 상속분: '2/7', 자산: 20000000 }, { 이름: '차남', 상속분: '2/7', 자산: 400000000 }], 기준일: '2026-11-03' }); return (r && r.승계세금 === 120000000 && r.상속인별[1].낼세금 === 20000000 && r.상속인별[0].낼세금 === 51428571) ? '' : '납세의무승계 판정 결과가 다름'; } catch (e) { return '납세의무승계 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 101] 납부유예 — 넥스 judge 「납부유예」가 유예 금액과 5년 안 지분 감소 때 전부 징수·이자를 셈하는지
    { 길: '넥스 → 가업상속 상속세 납부유예(상증법 §72의2·시행령 §69의3)', fn: function () { try { var r = JUDGE_MORE_['납부유예']({ 상속개시일: '2024-03-10', 중소기업: '예', 가업상속공제: '아니', 담보: '예', 상속세납부세액: 1000000000, 가업상속재산가액: 6000000000, 총상속재산가액: 10000000000, 사유: [{ 일: '2026-05-20', 종류: '지분' }], 기준일: '2026-11-03' }); return (r && r.유예세액 === 600000000 && r.징수[0].징수세액 === 600000000 && r.징수[0].이자상당액 === 31546849) ? '' : '납부유예 판정 결과가 다름'; } catch (e) { return '납부유예 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 100] 환급가산금 — 넥스 judge 「환급가산금」이 납부일 다음 날부터 결정일까지 그때 이율로 셈하는지
    { 길: '넥스 → 국세환급가산금(국세기본법 §52·시행령 §43의3)', fn: function () { try { var r = JUDGE_MORE_['환급가산금']({ 세목: '양도', 원인: '경정', 환급세액: 10000000, 납부: [{ 일: '2025-05-31', 금액: 10000000 }], 경정청구일: '2025-12-01', 결정일: '2026-01-30', 기준일: '2026-11-03' }); return (r && r.환급가산금 === 207232) ? '' : '환급가산금 판정 결과가 다름'; } catch (e) { return '환급가산금 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 99] 부정행위·가산세 — 넥스 judge 「부정행위」가 다운계약서는 40%, 단순 누락은 10%로 나누는지
    { 길: '넥스 → 부정행위 가르기·신고 가산세(국세기본법 §47의3·조세범 처벌법 §3⑥)', fn: function () { try { var r = JUDGE_MORE_['부정행위']({ 세목: '양도', 법정신고기한: '2026-05-31', 신고: '예', 신고할세액: 100000000, 신고한세액: 40000000, 기준일: '2026-05-31', 항목: [{ 이름: '양도가액 줄임', 과세표준: 150000000, 행위: '다운계약서' }, { 이름: '필요경비 착오', 과세표준: 50000000, 행위: '단순 착오' }] }); return (r && r.가산세 && r.가산세.법대로.가산세 === 18000000 + 1500000) ? '' : '부정행위 판정 결과가 다름'; } catch (e) { return '부정행위 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 98] 부과제척기간 — 넥스 judge 「제척기간」이 기산일을 스스로 찾아 끝난 건·남은 건을 가르는지
    { 길: '넥스 → 부과제척기간 판정(국세기본법 §26의2·시행령 §12의3)', fn: function () { try { var r = JUDGE_MORE_['제척기간']({ 기준일: '2026-11-03', 건: [{ 이름: 'A', 세목: '양도', 거래일: '2018-05-10', 신고: '예' }, { 이름: 'B', 세목: '양도', 거래일: '2019-03-20', 신고: '아니오' }] }); var a = r.건별[0], b = r.건별[1]; return (a.기산일 === '2019-06-01' && a.만료일 === '2024-05-31' && !a.오늘부과 && b.기간_년 === 7 && b.오늘부과) ? '' : '제척기간 판정 결과가 다름'; } catch (e) { return '제척기간 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 97] 장기임대 특례 요건 — 넥스 judge 「장기임대특례」가 임대료 5%·통산 임대를 가르고 엔진칸 경우를 내는지
    { 길: '넥스 → 장기일반민간임대 장특 70% 요건 판정(조특법 §97의3)', fn: function () { try { var 계 = [{ 시작: '2014-03-01', 끝: '2016-02-29', 보증금: 200000000 }, { 시작: '2016-03-01', 끝: '2018-02-28', 보증금: 210000000 }, { 시작: '2018-03-01', 끝: '2020-02-29', 보증금: 220000000 }, { 시작: '2020-03-01', 끝: '2022-02-28', 보증금: 231000000 }, { 시작: '2022-03-01', 끝: '2026-09-30', 보증금: 242550000 }]; var a = JUDGE_MORE_['장기임대특례']({ 양도일: '2026-10-15', 거주자: '예', 등록일: '2014-03-01', 종류: '매입', 계약: 계, 전용면적: 59, 취득일: '2014-01-10' }); var b = JUDGE_MORE_['장기임대특례']({ 양도일: '2026-10-15', 거주자: '예', 등록일: '2014-03-01', 종류: '매입', 계약: 계.map(function (c, i) { return i === 4 ? { 시작: c.시작, 끝: c.끝, 보증금: 245000000 } : c; }), 전용면적: 59, 취득일: '2014-01-10' }); return (a && a.특례율 === 70 && b && b.특례율 === 0) ? '' : '장기임대특례 판정 결과가 다름'; } catch (e) { return '장기임대특례 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 96] 나눠 팔기 감면 한도 합산 — 넥스 judge 「나눠팔기」가 분할 1년·2년·같은 사람(배우자)을 가리고 엔진칸을 묶음별로 내는지, 넥스 양도 도구에 그 칸이 있는지
    { 길: '넥스 → 토지 나눠 팔기 감면 한도 합산 판정(조특법 §133③)', fn: function () { try { var a = JUDGE_MORE_['나눠팔기']({ 이번: { 양도일: '2026-03-10', 산사람: '배씨' }, 앞선: [{ 양도일: '2025-11-20', 산사람: '최씨', 배우자: '예', 분할일: '2025-06-01', 감면세액: 100000000, 감면: '자경' }] }); var b = JUDGE_MORE_['나눠팔기']({ 이번: { 양도일: '2026-03-10', 산사람: '배씨' }, 앞선: [{ 양도일: '2025-11-20', 산사람: '남씨', 분할일: '2025-06-01', 감면세액: 100000000, 감면: '자경' }] }); var src = typeof DRIVE_TOOLS !== 'undefined' ? JSON.stringify(DRIVE_TOOLS) : ''; return (a && a.합산 && a.엔진칸.sect133SameBuyerPriorReduction === 100000000 && b && !b.합산) ? (src && src.indexOf('sect133SameBuyerPriorComp') < 0 ? '넥스 양도 도구에 sect133SameBuyerPriorComp 칸 없음' : '') : '나눠팔기 판정 결과가 다름'; } catch (e) { return '나눠팔기 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 95] 개발제한구역 매수 감면 — 넥스 judge 「개발제한구역」이 넘긴 길·취득 시기·계속 거주(부득이 사유)를 가리는지
    { 길: '넥스 → 개발제한구역 매수·해제 뒤 수용 감면 판정(조특법 §77의3·시행령 §74)', fn: function () { try { var a = JUDGE_MORE_['개발제한구역']({ 방식: '매수청구', 지정일: '1971-07-30', 매수청구일: '2026-03-02', 양도일: '2026-09-15', 취득일: '1998-04-01', 취득원인: '상속', 피상속인취득일: '1965-05-10', 거주: [{ 시작: '1960-01-01', 지역: '같은시군구' }] }); var b = JUDGE_MORE_['개발제한구역']({ 방식: '매수청구', 지정일: '1971-07-30', 매수청구일: '2026-03-02', 양도일: '2026-09-15', 취득일: '2000-05-01', 거주: [{ 시작: '2000-05-01', 끝: '2009-12-31', 지역: '같은시군구' }, { 시작: '2013-01-01', 지역: '같은시군구' }], 부득이: [{ 시작: '2010-01-01', 끝: '2012-12-31', 사유: '직장' }] }); if (!(a.감면 && a.감면율 === 40 && !b.감면)) return '개발제한구역 틀림: ' + a.결론 + ' / ' + b.결론; return ''; } catch (x) { return '개발제한구역 오류: ' + x; } } },
    // [2026.11.03 복잡사건 94] 영농상속공제 — 넥스 judge 「영농상속」이 요건(8년·2년·65세 전 면제)과 2년 영농 사용 재산만 가리고, 추징 도구가 엔진에 닿는지
    { 길: '넥스 → 영농상속공제 판정·사후 추징(상증법 §18의3·시행령 §16)', fn: function () { var m = need(chatTools(), ['calculate_succession_deduction_clawback'], '대화창 도구'); if (m) return m; try { var a = JUDGE_MORE_['영농상속']({ 상속개시일: '2026-06-30', 피상속인: { 영농: [{ 시작: '2010-03-01' }], 거주: '같은시군구', 직접영농: '예', 사망나이: 62 }, 상속인: { 생년월일: '1995-01-01', 거주: '연접', 직접영농: '예' }, 재산: [{ 종류: '농지', 가액: 2000000000, 담보채무: 300000000, 영농사용시작일: '2012-01-01' }, { 종류: '농지', 가액: 500000000, 영농사용시작일: '2025-09-01' }] }); if (!(a.결론 === '공제 1,700,000,000원' && a.제외재산 === 500000000)) return '영농상속 틀림: ' + a.표시; var e = getUiCalcEngine_(); return typeof e.calculateSuccessionDeductionClawbackJS === 'function' ? '' : '엔진에 상속공제 추징 함수 없음'; } catch (x) { return '영농상속 오류: ' + x; } } },
    // [2026.11.03 복잡사건 93] 법인·개인 거래 — 넥스 judge 「법인거래」가 특수관계법인 상여 처분 때 양도가액을 시가로, 법인에서 싸게 산 개인의 나중 취득가액에 처분 금액을 더하는지
    { 길: '넥스 → 법인·개인 부동산 거래 판정(소득세법 §96③·소득령 §163⑩2호)', fn: function () { try { var a = JUDGE_MORE_['법인거래']({ 방향: '개인→법인', 특수관계: '예', 대가: 1500000000, 시가: 1000000000, 처분: '예' }); var b = JUDGE_MORE_['법인거래']({ 방향: '법인→개인', 특수관계: '예', 대가: 600000000, 시가: 1000000000, 처분: '예' }); return a.양도가액 === 1000000000 && b.나중취득가액 === 1000000000 && b.증여재산가액 === 0 ? '' : '법인거래 틀림'; } catch (x) { return '법인거래 오류: ' + x; } } },
    // [2026.11.03 복잡사건 92] 비거주자 양도 — 넥스 judge 「비거주자양도」가 비과세를 끄고 매수 법인 원천징수를 적은 금액으로 셈하는지
    { 길: '넥스 → 비거주자 부동산 양도 판정(소득세법 §121②·§156①5호)', fn: function () { try { var a = JUDGE_MORE_['비거주자양도']({ 거주자: '비거주자', 자산: '주택', '1세대1주택': '예', 출국사유: '그밖', 양도일: '2026-08-20', 양도가액: 900000000, 취득가액: 500000000, 양도비용: 10000000, 취득가액확인: '예', 매수인: '법인' }); return a.비과세예외 === false && a.원천징수 === 78000000 && a.예정신고기한 === '2026-10-31' ? '' : '비거주자양도 틀림'; } catch (x) { return '비거주자양도 오류: ' + x; } } },
    // [2026.11.03 복잡사건 91] 부담부증여 — 넥스 judge 「부담부증여」가 직계존비속 증빙 없는 채무를 빼지 않고, 기준시가 평가면 취득가액도 기준시가로 넘기는지
    { 길: '넥스 → 부담부증여 채무 인정·양도분 판정(상증법 §47③·소득령 §159)', fn: function () { try { var a = JUDGE_MORE_['부담부증여']({ 관계: '직계존속', 채무종류: '담보대출', 채무담보관련: '예', 채무액: 300000000, 인수: '예', 입증: '없음', 평가액: 1000000000 }); var b = JUDGE_MORE_['부담부증여']({ 관계: '직계존속', 채무종류: '담보대출', 채무담보관련: '예', 채무액: 300000000, 인수: '예', 입증: '금융기관', 평가액: 600000000, 평가방법: '기준시가', 취득가액: 450000000, 취득당시기준시가: 200000000 }); return a.채무인정 === false && b.양도분 && b.양도분.취득가액 === 100000000 ? '' : '부담부증여 틀림'; } catch (x) { return '부담부증여 오류: ' + x; } } },
    // [2026.11.03 복잡사건 90] 환산가산세 — 넥스 judge 「환산가산세」가 신축 5년·증축 85㎡·건물분만 가르는지
    { 길: '넥스 → 신축·증축 감정·환산 가산세 판정(소득세법 §114의2)', fn: function () { try { var a = JUDGE_MORE_['환산가산세']({ 건물취득원인: '신축', 사용승인일: '2022-06-20', 양도일: '2026-03-31', 취득가액방법: '환산', 건물분가액: 500000000 }); var b = JUDGE_MORE_['환산가산세']({ 건물취득원인: '증축', 증축면적: 60, 증축일: '2023-01-01', 양도일: '2026-01-01', 취득가액방법: '환산' }); return a.가산세 === 25000000 && b.가산세대상 === false ? '' : '환산가산세 틀림'; } catch (x) { return '환산가산세 오류: ' + x; } } },
    // [2026.11.03 복잡사건 89] 미등기 — 넥스 judge 「미등기」가 등기 안 한 땅을 시행령 §168① 빼 주는 자산과 가르는지
    { 길: '넥스 → 미등기양도자산 판정(소득세법 §104③·시행령 §168①)', fn: function () { try { var e = { assetType: 'land', transferPrice: 900000000, acquisitionPrice: 400000000, acquisitionDate: '2016-05-10', transferDate: '2026-06-30' }; var a = JUDGE_MORE_['미등기']({ 자산: '토지', 등기: '아니오', 사유: '도시개발', 엔진칸: e }); var c = JUDGE_MORE_['미등기']({ 자산: '토지', 취득원인: '매매', 등기: '아니오', 사유: '없음', 엔진칸: e }); return a.미등기 === false && a.빠진호[0] === '6호' && a.경우[0].엔진칸.isUnregisteredTransfer === false && c.미등기 === true && c.경우[0].엔진칸.isUnregisteredTransfer === true ? '' : '미등기 틀림'; } catch (x) { return '미등기 오류: ' + x; } } },
    // [2026.11.03 복잡사건 88] 확정신고 — 넥스 judge 「확정신고」가 따로 한 예정신고 셋을 합산하면 세액이 달라져 확정신고 의무로 보는지
    { 길: '넥스 → 예정신고 뒤 확정신고 의무(소득세법 §110④ 단서·시행령 §173⑤)', fn: function () { try { var t = function (d, a, e) { return { 자산: '토지', 양도일: d, 취득일: a, 예정신고: '예', 예정산출세액: e, 엔진칸: { transferPrice: 1, transferDate: d, assetType: 'land', acquisitionDate: a } }; }; var r = JUDGE_MORE_['확정신고']({ 연도: 2026, 거래: [t('2026-03-15', '2015-05-01', 97860000), t('2026-07-20', '2018-02-01', 57314000)], 합산산출세액: 180486000 }); return r.확정신고의무 === true && r.일호 === true && r.추가산출세액 === 25312000 && r.기한 === '2027-05-31' && r.경우.length === 2 && r.경우[0].엔진칸.preliminaryTaxPaid === 155174000 && UI_ENGINE_CALC_TOOL_ARGS_.calculate_transfer_tax_multi[1]({ transactions: [], preliminaryTaxPaid: 5 })[1].preliminaryTaxPaid === 5 ? '' : '확정신고 틀림'; } catch (e) { return '확정신고 오류: ' + e; } } },
    // [2026.11.03 복잡사건 87] 정비청산 — 넥스 judge 「정비청산」이 정비기반시설 없는 정비구역 협의 현금청산에 §77 감면을 안 붙이는지
    { 길: '넥스 → 정비사업 현금청산의 감면 호·양도가액(조특법 §77①2호)', fn: function () { try { var r = JUDGE_MORE_['정비청산']({ 사업: '재개발', 정비기반시설: '아니오', 상대: '조합', 방식: '협의', 고시일: '2023-05-10', 분양신청: '안함', 취득일: '2012-04-01', 잔금일: '2026-08-20', 주택: '예', 일주택: '예', 청산금: 1650000000, 지연이자: 42000000, 취득가액: 420000000 }); return r.감면 === false && r.양도가액 === 1650000000 && r.경우.length === 3 && !r.경우[0].엔진칸.compensationType ? '' : '정비청산 틀림'; } catch (e) { return '정비청산 오류: ' + e; } } },
    // [2026.11.03 복잡사건 86] 의제취득 — 넥스 judge 「의제취득」이 1985년 전 취득 땅의 취득가액을 의제취득일 현재 가액과 실가+물가상승분 중 많은 것으로 하는지
    { 길: '넥스 → 의제취득일 전 취득 자산의 취득가액(소득세법 시행령 §176의2④)', fn: function () { try { var r = JUDGE_MORE_['의제취득']({ 자산: '토지', 취득일: '1975-03-10', 양도일: '2026-10-20', 양도가액: 1200000000, 양도기준시가: 400000000, 의제기준시가: 12000000, 실지취득가액: 15000000, 물가상승률: 2.1 }); return r.취득가액 === 46500000 && r.고른 === '2호' && r.경우.length === 3 && r.경우[0].엔진칸.comparableTransactionPrice === 46500000 ? '' : '의제취득 틀림'; } catch (e) { return '의제취득 오류: ' + e; } } },
    // [2026.11.03 복잡사건 85] 고가 매매 — 넥스 calculate_low_price_transfer_gift_amount가 판 사람 양도가액(§96③2호가)·산 사람 나중 취득가액(시행령 §167④)을 내는지
    { 길: '넥스 → 가족 간 고가 매매 양쪽 양도가액·취득가액(소득세법 §96③·§101①)', fn: function () { try { var r = toolCalculateLowPriceTransferGiftAmount({ fairMarketValue: 500000000, transferPrice: 800000000 }); return r.매도인_양도가액 === 650000000 && r.매수인_나중양도_취득가액 === 500000000 && r.부당행위계산 === true ? '' : '고가 매매 틀림'; } catch (e) { return '고가 매매 오류: ' + e; } } },
    // [2026.11.03 복잡사건 84] 세대판정 — 넥스 judge 「세대판정」이 주소가 다른 배우자·따로 세대가 못 되는 자녀 주택을 세는지
    { 길: '넥스 → 1세대 범위 판정(소득세법 §88 6호·시행령 §152의3)', fn: function () { try { var r = JUDGE_MORE_['세대판정']({ 양도할: 'A', 양도일: '2026-09-30', 취득일: '2014-05-20', 양도가액: 1300000000, 취득가액: 600000000, 배우자: { 있음: '예', 같은주소: '아니오', 주택: ['B'] }, 가족: [{ 이름: '장남', 관계: '자녀', 나이: 32, 같은주소: '예', 주택: ['C'] }, { 이름: '차녀', 관계: '자녀', 나이: 26, 같은주소: '아니오', 소득요건: '아니오', 주택: ['D'] }, { 이름: '모친', 관계: '부모', 나이: 78, 같은주소: '아니오', 주택: ['E'] }] }); return r.세대주택수 === 4 && r.주민주택수 === 2 && r.경우.length >= 2 ? '' : '세대판정 틀림'; } catch (e) { return '세대판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 83] 중과판정 — 넥스 judge 「중과판정」이 지방 저가 주택을 주택 수에서 빼고 일반주택을 중과에서 빼는지
    { 길: '넥스 → 다주택 중과 판정(소득세법 §104⑦·시행령 §167의3)', fn: function () { try { var r = JUDGE_MORE_['중과판정']({ 양도할: 'A', 양도일: '2026-10-15', 취득일: '2016-06-01', 양도가액: 1500000000, 취득가액: 700000000, 조정대상지역: '예', 주택: [{ 이름: 'A', 지역: '수도권' }, { 이름: 'B', 지역: '지방', 기준시가: 180000000 }, { 이름: 'C', 지역: '광역시', 사유: '상속', 상속일: '2023-02-10' }, { 이름: 'D', 지역: '수도권', 사유: '장기임대', 요건확인: '예' }] }); return r.중과주택수 === 3 && r.중과 === false && r.경우.length === 2 && r.경우[0].엔진칸.isMultiHouseRentalExemption === true ? '' : '중과판정 틀림'; } catch (e) { return '중과판정 오류: ' + e; } } },
    // [2026.11.03 복잡사건 82] 필요경비 — 넥스 judge 「필요경비」가 이자·수선비·증빙 없는 지출을 빼는지
    { 길: '넥스 → 필요경비 인정 판정(소득세법 §97·시행령 §163)', fn: function () { try { var r = JUDGE_MORE_['필요경비']({ 양도가액: 500000000, 양도일: '2025-11-28', 취득가액: 300000000, 취득일: '2016-01-10', 항목: [{ 이름: '대출이자', 금액: 10000000 }, { 이름: '엘리베이터 설치', 금액: 20000000, 증빙: '세금계산서' }, { 이름: '도배', 금액: 3000000, 증빙: '카드' }, { 이름: '양도 중개수수료', 금액: 4000000, 증빙: '현금' }] }); return r.필요경비 === 20000000 && r.합계.안됨 === 17000000 ? '' : '필요경비 판정 틀림'; } catch (e) { return '필요경비 오류: ' + e; } } },
    // [2026.11.03 복잡사건 81] 주택여부 — 넥스 judge 「주택여부」가 주거용 오피스텔을 주택으로 세는지
    { 길: '넥스 → 주택 해당 여부 판정(소득세법 §88 7호·시행령 §152의4)', fn: function () { try { var r = JUDGE_MORE_['주택여부']({ 양도할: 'A', 양도일: '2025-11-20', 취득일: '2018-03-15', 양도가액: 1000000000, 취득가액: 420000000, 건물: [{ 이름: 'A', 공부상: '아파트', 실제: '주거' }, { 이름: 'B', 공부상: '오피스텔', 실제: '주거', 전입: '예' }] }); return r.주택수 === 2 && r.공부상주택수 === 1 && r.경우.length === 2 ? '' : '주택여부 판정 틀림'; } catch (e) { return '주택여부 오류: ' + e; } } },
    // [2026.11.03 복잡사건 80] 부수토지 — 넥스 judge 「부수토지」가 배율을 넘는 땅을 갈라 두 거래로 내는지
    { 길: '넥스 → 주택부수토지 배율 판정(시행령 §154⑦·§168의12)', fn: function () { try { var r = JUDGE_MORE_['부수토지']({ 양도일: '2025-10-20', 취득일: '2014-04-10', 양도가액: 1450000000, 취득가액: 520000000, 토지비율: 0.8, 토지면적: 990, 정착면적: 150, 용도지역: '수도권 주거', '1세대1주택': '예' }); return r.넘는면적 === 540 && r.경우.length === 3 && r.경우[0].엔진칸늘.length === 2 && r.경우[0].엔진칸늘[1].isNonBusinessLand === true ? '' : '부수토지 판정 틀림'; } catch (e) { return '부수토지 오류: ' + e; } } },
    // [2026.11.03 복잡사건 79] 양도시기 — 넥스 judge 「양도시기」가 잔금 전 등기를 양도일로 잡고 자가건설은 임시사용승인일로 잡는지
    { 길: '넥스 → 양도·취득 시기 판정(시행령 §162 각 호)', fn: function () { try { var r = JUDGE_MORE_['양도시기']({ 양도: { 원인: '매매', 잔금일: '2026-01-15', 등기접수일: '2025-12-28' }, 취득: { 원인: '자가건설', 사용승인일: '2019-05-10', 임시사용승인일: '2018-11-01' } }); return r.양도시기.날짜 === '2025-12-28' && r.취득시기.날짜 === '2018-11-01' && r.예정신고기한 === '2026-02-28' ? '' : '양도시기 판정 틀림'; } catch (e) { return '양도시기 오류: ' + e; } } },
    // [2026.11.03 복잡사건 78] 보상금구분 — 넥스 judge 「보상금구분」이 영업손실·주거이전비·지역권을 양도가액에서 빼고 소송 증액 추가신고 기한을 잡는지
    { 길: '넥스 → 수용 보상금 가르기(양도·사업·기타·과세 안 함)', fn: function () { try { var r = JUDGE_MORE_['보상금구분']({ 항목: [{ 종류: '토지', 금액: 820000000 }, { 종류: '영업손실', 금액: 96000000 }, { 종류: '주거이전비', 금액: 18000000 }, { 종류: '지역권설정', 금액: 6000000 }, { 종류: '소송 증액', 금액: 110000000 }], 양도일: '2025-06-10', 취득일: '2008-04-01', 취득가액: 310000000, 사업인정고시일: '2024-02-01', 판결확정일: '2026-09-17' }); return r.합계.양도소득 === 930000000 && r.합계.사업소득 === 96000000 && r.기타소득.기타소득금액 === 2400000 && r.추가신고기한 === '2026-11-30' ? '' : '보상금구분 가르기·기한 틀림'; } catch (e) { return '보상금구분 오류: ' + e; } } },
    // [2026.11.03 복잡사건 77] 대토보상 — 넥스 judge 「대토보상」이 대토 몫 과세이연금액을 셈하고 등기 뒤 3년 안 증여를 이자 없는 §73⑤3호 3개월로 잡는지
    { 길: '넥스 → 대토보상 판정(과세이연금액·추징 기한)', fn: function () { try { var r = JUDGE_MORE_['대토보상']({ 사업인정고시일: '2023-05-10', 취득일: '2005-03-01', 양도일: '2025-08-20', 취득가액: 240000000, 필요경비: 10000000, 총보상액: 1000000000, 대토보상액: 600000000, 대토등기일: '2027-06-30', 사유: '3년내증여', 사유일: '2028-02-01' }); var c = r.경우.filter(function (x) { return x.추징; })[0]; return r.과세이연금액 === 315000000 && c && c.추징.근거 === '§73⑤3호' && c.추징.이자 === false && c.추징.신고납부기한 === '2028-05-31' ? '' : '대토보상 과세이연금액·추징 틀림'; } catch (e) { return '대토보상 오류: ' + e; } } },
    // [2026.11.03 복잡사건 76] 부동산매매업 — 넥스 judge 「부동산매매업」이 반년 과세기간 1취득·2판매를 잡고 비교과세 나목을 기본세율로 셈하는지
    { 길: '넥스 → 부동산매매업 판정(사업성·비교과세)', fn: function () { try { var r = JUDGE_MORE_['부동산매매업']({ 사업경비: 8000000, 다른종합소득금액: 30000000, 거래: [{ 이름: '아', 종류: '주택', 취득일: '2025-07-01', 취득가액: 500000000, 양도일: '2025-09-01', 양도가액: 700000000, 필요경비: 20000000, 중과: '예', 주택수: 3 }, { 이름: '임', 종류: '토지', 취득일: '2022-01-01', 취득가액: 100000000, 양도일: '2025-10-01', 양도가액: 260000000, 필요경비: 5000000, 비사업용토지: '예' }] }); var b = r.경우[1]; return r.사업성 === true && b.종합과세표준 === 355500000 && b.비교과세 && b.비교과세.나목 === 2190000 ? '' : '부동산매매업 사업성·나목 틀림'; } catch (e) { return '부동산매매업 오류: ' + e; } } },
    // [2026.11.03 복잡사건 75] 공동상속 — 넥스 judge 「공동상속」이 지분 같으면 거주자를, 그다음 최연장자를 최대지분자로 고르는지
    { 길: '넥스 → 공동상속주택 소수지분 판정(최대지분·거주·최연장)', fn: function () { try { var r = JUDGE_MORE_['공동상속']({ 상속개시일: '2019-03-15', 납세자: '갑', 상속인: [{ 이름: '갑', 지분: 30, 생년월일: '1960-01-01' }, { 이름: '을', 지분: 30, 거주: '예', 생년월일: '1970-01-01' }, { 이름: '병', 지분: 40 }] }); var r2 = JUDGE_MORE_['공동상속']({ 상속개시일: '2019-03-15', 납세자: '갑', 상속인: [{ 이름: '갑', 지분: 50, 생년월일: '1960-01-01' }, { 이름: '을', 지분: 50, 생년월일: '1970-01-01' }] }); return r.소유로보는사람 === '병' && r2.소유로보는사람 === '갑' && r2.세대주택수에듦 === true ? '' : '공동상속 최대지분자 순서 틀림'; } catch (e) { return '공동상속 오류: ' + e; } } },
    // [2026.11.03 복잡사건 74] 다가구 — 넥스 judge 「다가구」가 옥탑을 주택으로 써 4개 층이면 한 채 인정을 첫 경우로 넘기지 않는지
    { 길: '넥스 → 다가구주택 한 채 판정(층수·면적·세대수)', fn: function () { try { var r = JUDGE_MORE_['다가구']({ 대장주택층수: 3, 실제주택층수: 4, 주택바닥면적: 590, 세대수: 9, 양도가액: 1650000000, 양도일: '2026-10-20', 취득가액: 420000000, 취득일: '2009-05-10', 거주연수: 12, 다른주택수: 0 }); return r.다가구 === false && r.엔진칸 && !r.엔진칸.isOneHouseOneFamily ? '' : '다가구 4개 층을 한 채로 봄'; } catch (e) { return '다가구 오류: ' + e; } } },
    // [2026.11.03 복잡사건 73] 상속채무 — 넥스 judge 「상속채무」가 증빙 없는 개인 채무·갚을 수 있는 보증채무를 빼지 않고 상속세 엔진칸을 넘기는지
    { 길: '넥스 → 상속 채무 공제(증빙·보증·증여채무)', fn: function () { try { var r = JUDGE_MORE_['상속채무']({ 상속개시일: '2026-08-14', 자녀수: 2, 상속재산: 2000000000, 채무: [{ 이름: '대출', 종류: '금융', 금액: 500000000, 증빙: ['부채증명'] }, { 이름: '보증', 종류: '보증', 금액: 300000000, 주채무자변제불능: '아니오' }, { 이름: '차용', 종류: '개인', 금액: 100000000 }] }); var c = r.경우[r.경우.length - 1]; return c && c.엔진칸 && c.엔진칸.taxableEstateAmount === 1500000000 ? '' : '상속채무 확실한 빚만 빼는 경우 안 됨'; } catch (e) { return '상속채무 오류: ' + e; } } },
    // [2026.11.03 복잡사건 72] 토지건물구분 — 넥스 judge 「토지건물구분」이 30% 넘게 다른 계약서 값을 안분가액으로 바꿔 엔진칸에 넘기는지
    { 길: '넥스 → 토지·건물 가액 구분(§100③ 30%)', fn: function () { try { var r = JUDGE_MORE_['토지건물구분']({ 양도: { 합계: 3000000000, 토지: 1200000000, 건물: 1800000000, 날짜: '2026-12-20', 토지기준시가: 1200000000, 건물기준시가: 600000000 }, 취득: { 합계: 1500000000, 토지: 1000000000, 건물: 500000000, 날짜: '2014-05-10', 토지기준시가: 700000000, 건물기준시가: 500000000 } }); var t = r.경우[1].엔진칸.transactions; return r.경우.length === 2 && t[0].transferPrice === 2000000000 && t[1].transferPrice === 1000000000 ? '' : '토지건물구분 안분 안 됨'; } catch (e) { return '토지건물구분 오류: ' + e; } } },
    // [2026.11.03 복잡사건 71] 상속평가 — 넥스 judge 「상속평가」가 기준시가·시가 경우마다 상속세 엔진칸과 양도 취득가액을 같이 넘기는지
    { 길: '넥스 → 상속 평가 고르기(기준시가·감정·양도 취득가액)', fn: function () { try { var r = JUDGE_MORE_['상속평가']({ 상속개시일: '2026-07-15', 자녀수: 2, 다른재산과세가액: 300000000, 대상: [{ 이름: '집', 종류: '단독주택', 기준시가: 900000000, 감정: [{ 가액: 1500000000, 날짜: '2026-10-20' }], 예상양도가: 1650000000, 예상양도일: '2028-05-01' }] }); var ok = r && r.경우 && r.경우.length === 2 && r.경우[1].엔진칸.taxableEstateAmount === 1800000000 && r.경우[1].양도[0].엔진칸.acquisitionPrice === 1500000000 && r.경우[0].양도[0].엔진칸.acquisitionPrice === 900000000; return ok ? '' : '상속 평가 경우·양도 취득가액이 안 맞음'; } catch (e) { return '상속평가 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 70] 증여시기 — 넥스 judge 「증여시기」가 후보일마다 기준시가·10년 합산을 바꿔 엔진칸으로 넘기는지
    { 길: '넥스 → 증여 날짜 고르기(기준시가 고시·10년 합산)', fn: function () { try { var r = JUDGE_MORE_['증여시기']({ 증여자관계: '아버지', 재산: [{ 이름: '땅', 종류: '토지', 지금기준시가: 100000000, 다음기준시가: 120000000, 다음고시일: '2027-05-31' }], 사전증여: [{ 날짜: '2017-03-15', 금액: 50000000 }], 후보일: ['2027-03-15', '2027-06-01'] }); var a = r && r.후보판정; var ok = a && a[0].합산 === 50000000 && a[0].증여재산가액 === 100000000 && a[1].합산 === 0 && a[1].증여재산가액 === 120000000; return ok ? '' : '증여시기 판정 결과가 다름: ' + JSON.stringify(a); } catch (e) { return '증여시기 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 69] 생활비교육비 — 넥스 judge 「생활비교육비」가 비과세(직접 지출)와 과세(예금으로 남음)를 가르는지
    { 길: '넥스 → 생활비·교육비·결혼자금 비과세 판정', fn: function () { try { var r = JUDGE_MORE_['생활비교육비']({ 피부양: '예', 지출: [{ 관계: '어머니', 항목: '교육비', 금액: 9000000, 날짜: '2026-03-01', 직접지출: '예' }, { 관계: '아버지', 항목: '생활비', 금액: 20000000, 날짜: '2026-04-01', 남은재산: '예금' }] }); var ok = r && r.비과세합계 === 9000000 && r.과세합계 === 20000000; return ok ? '' : '생활비교육비 판정 결과가 다름: ' + JSON.stringify(r && r.요건); } catch (e) { return '생활비교육비 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 68] 세무조사절차 — 넥스 judge 「세무조사절차」가 사전통지·조사기간·중복조사·결과통지를 가르는지
    { 길: '넥스 → 세무조사 절차 판정(사전통지·조사기간·중복조사)', fn: function () { try { var r = JUDGE_MORE_['세무조사절차']({ 수입금액: 3000000000, 통지받은날: '2026-09-01', 조사시작일: '2026-09-14', 실제종료일: '2026-10-10' }); var ok = r && r.요건 && r.요건[0].결과 === '✘' && r.요건[1].결과 === '✘'; return ok ? '' : '세무조사절차 판정 결과가 다름: ' + JSON.stringify(r && r.요건); } catch (e) { return '세무조사절차 판정 오류: ' + e.message; } } },
    // [2026.11.03 복잡사건 67] 세금대납 — 넥스 judge 「세금대납」이 연대납부 한도·한도 넘은 대납 증여·증여자 연대납부를 가르는지
    { 길: '넥스 → 세금대납 판정(연대납부 한도·대납 증여)', fn: function () { try { var r = JUDGE_MORE_['세금대납']({ 종류: '상속세', 상속세: { 납부일: '2026-05-10', 상속인: [{ 이름: '갑', 받은자산: 600000000, 몫세액: 100000000, 낸세액: 400000000 }, { 이름: '을', 받은자산: 400000000, 몫세액: 300000000, 낸세액: 0, 대납자와관계: '형제' }] } }); var z = JUDGE_MORE_['세금대납']({ 종류: '증여세', 증여세: { 대신낸금액: 1000000, 수증자상황: '비거주', 증여조문: '§4①1호' } }); var ok = r.상속인판정[0].한도 === 500000000 && r.경우.length === 0 && z.연대납부 === true; return ok ? '' : '세금대납 판정 결과 어긋남'; } catch (e) { return String(e && e.message || e); } } },
    // [2026.11.02 복잡사건 66] 차명계좌 — 넥스 judge 「차명계좌」가 계좌별 증여추정 금액·배제기준·제척기간을 돌려주는지
    { 길: '넥스 → 차명계좌 판정(증여추정·배제기준·제척기간)', fn: function () { try { var r = JUDGE_MORE_['차명계좌']({ 관계: '부모', 실소유입증: '아니오', 계좌: [{ 이름: '가', 금액: 500000000, 명의자입증: 100000000, 입금일: '2018-05-10' }, { 이름: '나', 금액: 300000000, 명의자입증: 250000000, 입금일: '2019-01-02' }] }); var ok = r.증여추정합계 === 400000000 && r.계좌판정[1].증여추정 === false && r.제척기간[0].기산일 === '2018-09-01' && r.엔진칸.relation === '직계존속'; return ok ? '' : '차명계좌 판정이 기대와 다름: ' + r.표시 + ' ' + r.증여추정합계; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 65] 부동산 명의신탁 — 넥스 judge 「부동산명의신탁」이 명의신탁·증여를 가르고 양도 엔진칸을 돌려주는지
    { 길: '넥스 → 부동산 명의신탁 판정(명의신탁·취득 때 증여·양도 납세의무자)', fn: function () { try { var r = JUDGE_MORE_['부동산명의신탁']({ 자산: '토지', 자금: '신탁자', 처분권: '신탁자', 대금귀속: '신탁자', 취득일: '2015-03-10', 취득가액: 300000000, 양도일: '2026-04-20', 양도가액: 900000000 }); var ok = r.명의신탁 === true && r.경우.length === 1 && r.엔진칸.transferPrice === 900000000 && r.엔진칸.assetType === 'general'; return ok ? '' : '부동산 명의신탁 판정이 기대와 다름: ' + r.표시; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 64] 제2차 납세의무 — 넥스 judge 「제2차납세의무」가 세목마다 성립일 현재 과점 여부·사람별 한도를 돌려주는지
    { 길: '넥스 → 과점주주 제2차 납세의무 판정(성립일 지분·사람별 한도)', fn: function () { try { var r = JUDGE_MORE_['제2차납세의무']({ 발행주식: 10000, 법인재산충당: 0, 체납: [{ 세목: '법인세', 과세기간끝: '2025-12-31', 금액: 100000000 }], 주주: [{ 이름: '갑', 관계: '본인', 주식수: 4000 }, { 이름: '을', 관계: '배우자', 주식수: 2000 }, { 이름: '병', 관계: '타인', 주식수: 4000 }] }); var ok = r.결론 === '충족' && r.사람별한도['갑'] === 40000000 && r.사람별한도['을'] === 20000000 && !r.사람별한도['병']; return ok ? '' : '제2차 납세의무 판정이 기대와 다름: ' + r.표시 + ' ' + JSON.stringify(r.사람별한도); } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 63] 특별연고자 분여 — 넥스 judge 「특별연고자」가 청구 기한·관리인 선임 신고기한·경우 셋 엔진칸을 돌려주는지
    { 길: '넥스 → 특별연고자 분여 판정(청구 기한·신고기한·공제 경우 셋)', fn: function () { try { var r = JUDGE_MORE_['특별연고자']({ 사망일: '2025-03-10', 관리인선임일: '2025-06-02', 수색공고만료일: '2026-07-31', 분여청구일: '2026-09-15', 재산합계: 1150000000, 장례비: 15000000, 분여: [{ 이름: '갑', 관계: '사실혼', 금액: 800000000 }] }); var ok = r.결론 === '충족' && r.청구마감 === '2026-09-30' && r.상속세신고기한 === '2025-12-02' && r.경우.length === 3 && r.경우[1].엔진칸.nonHeirBequestAmount === 800000000 && r.국가귀속 === 335000000; return ok ? '' : '특별연고자 판정이 기대와 다름: ' + r.표시 + ' ' + r.청구마감 + ' ' + r.상속세신고기한 + ' ' + r.국가귀속; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 62] 기타자산 — 넥스 judge 「기타자산」이 영업권(부동산과 함께)·회원권은 양도 기타자산 엔진칸으로, 점포 임차권은 기타소득 60%로 가르는지
    { 길: '넥스 → 기타자산 판정(영업권·회원권 엔진칸 misc_other·점포 임차권 기타소득·설비 사업소득)', fn: function () { try { var r = JUDGE_MORE_['기타자산']({ 양도일: '2026-06-30', 복식부기의무자: '예', 품목: [{ 이름: '영업권', 종류: '영업권', 함께양도부동산: '예', 양도가액: 150000000, 취득가액: 30000000, 취득일: '2012-03-01', 가액구분: '예' }, { 이름: '골프', 종류: '회원권', 양도가액: 260000000, 취득가액: 220000000, 취득일: '2025-09-10' }, { 이름: '점포', 종류: '점포임차권', 양도가액: 80000000 }, { 이름: '주방', 종류: '설비', 양도가액: 30000000 }] }); var f = r.품목판정; var ok = f[0].엔진칸.rightOrOtherKind === 'misc_other' && f[1].엔진칸.rightOrOtherKind === 'misc_other' && f[2].기타소득.기타소득금액 === 32000000 && f[3].소득 === '사업소득'; return ok ? '' : '기타자산 판정이 기대와 다름: ' + r.표시; } catch (err) { return '판정 호출 실패: ' + err.message; } } },
    // [2026.11.02 복잡사건 24] 대주주 판정 — 넥스 check_major_shareholder가 엔진 함수(checkMajorShareholderJS)에 닿는지
    { 길: '대주주 판정 — 넥스 → 엔진 함수', fn: function () { var m = need(chatTools(), ['check_major_shareholder'], '대화창 도구'); if (m) return m; try { var e = getUiCalcEngine_(); if (typeof e.checkMajorShareholderJS !== 'function') return '엔진에 대주주 판정 함수 없음'; var r = e.checkMajorShareholderJS({ marketType: 'kospi', transferDate: '2026-03-20', ownRatioPct: 0.8, ownMarketValue: 4160000000, relatedRatioPct: 0.8, relatedMarketValue: 4160000000, isLargestShareholderGroup: true }); return r && r.대주주여부 === true ? '' : '최대주주 가족 합산 1.6%가 대주주로 안 나옴'; } catch (err) { return '엔진 호출 실패: ' + err.message; } } },
    { 길: '쪼개 처리 — 도구 결과 인용(계산·계획·판정·조회) → 자문 장부 물건별·처리점검 → 보고서 저장 때 넥스에게 세액 대조', fn: function () { if (typeof ledgerRefResolver_ !== 'function' || typeof ledgerAdvByObject_ !== 'function' || typeof ledgerAdvGaps_ !== 'function' || typeof ledgerReportCheck_ !== 'function') return '인용 풀이·물건별·처리점검·보고서 점검이 이 판에 없음'; if (String(ledgerAdvBrief_).indexOf('ledgerRefResolver_(') === -1) return '자문 요약이 계산 말고 다른 결과를 인용하지 못함'; if (String(callClaude).indexOf('ledgerReportCheck_(') === -1) return '넥스 보고서 저장 때 세액 대조를 돌려주지 않음'; if (String(nxCaseChatGuide_('x')).indexOf('쪼개 처리') === -1) return '넥스 지시문에 쪼개 처리 규칙이 없음'; return ''; } },
    // [2026.11.03 결산] 화면에만 있던 엔진 계산기 10개를 넥스 도구로 이음 — 도구가 있고 엔진 함수에 닿는지(국외전출세는 실제로 셈)
    { 길: '넥스 → 엔진 계산기 10개(국외전출세·파생상품·기타자산 주식·취득가액 안분·최초 고시 전·1990 전 기준시가·사후관리 셋·사업기회 부문이익)', fn: function () { var m = need(chatTools(), ['calculate_exit_tax', 'calculate_derivative_transfer_tax', 'calculate_controlling_shareholder_stock', 'calculate_acquisition_allocation', 'calculate_pre_notice_standard_price', 'calculate_pre1990_acquisition_standard_price', 'calculate_return_farm_house_clawback', 'calculate_rental_housing_residence_clawback', 'calculate_inherited_house_undivided_registration_clawback', 'calculate_opportunity_segment_profit'], '대화창 도구'); if (m) return m; try { var r = runUiEngineCalcTool_('calculate_exit_tax', { departureDate: '2026-06-30', residenceYearsIn10: 8, isMajorShareholder: true, departureMarketValue: 1000000000, acquisitionPrice: 300000000 }); return r && !r.error ? '' : '국외전출세 도구가 엔진에 안 닿음: ' + JSON.stringify(r).slice(0, 120); } catch (err) { return '국외전출세 도구 호출 실패: ' + err.message; } } },
    // [2026.11.04 고객N11 사건 — 넥스 암산] ① 열람한 계산기 분야가 대화 문맥(browsedCategories)·연결 사건 세목으로 다음 요청에도 열리는지 ② 보고서 저장 때 세액 숫자를 저장본과 대조하는지
    //  ③ 사건분류 「수용 등 공익사업 비과세·감면」이 1세대1주택을 켜지 않는지(토지 0원 사건) ④ 기능 부족 신고가 실제 기록됐을 때만 화면 표(gap_reported)가 가는지
    // [2026.11.04 한 길] 값 넣기 한 길(value_set·tax_calc 사건 대화에서 뺌)·사건 잇기 도구·장부/계산 제안 길 없앰·세무사님 전용 칸 잠정+질문·case_update 계산 저장본 막음 — 배포마다 자동 점검
    { 길: '넥스 도구 한 길 — 값 넣기 case_ledger 하나 · case_link 사건 잇기 · 장부/계산 제안 카드 없음 · 전용 칸 잠정+질문', fn: function () {
      if (['value_set', 'tax_calc'].some(function (x) { return leadTools().indexOf(x) !== -1 || (typeof nxCaseChatToolNames_ === 'function' && nxCaseChatToolNames_().indexOf(x) !== -1); })) return '사건 대화에 value_set·tax_calc가 다시 들어감(값 넣기·계산 길이 둘 — 11-11 정의 지움)';
      if (!BASIC_TOOL_NAMES_.has('case_link') || !DRIVE_TOOLS.some(function (t) { return t.name === 'case_link'; })) return 'case_link 도구 없음';
      if (JOB_CASE_UPDATE_FORBIDDEN_.indexOf('세액계산결과') === -1) return 'case_update가 계산 저장본을 덮어쓸 수 있음';
      const p = job_buildProposal_({ action: 'caseproc_answer', params: { caseId: 'x', qid: 'q', target: 't', value: 'v' } }); if (!p || !p.error || p.error.indexOf('case_ledger') === -1) return '장부 제안 길이 아직 열려 있음';
      if (typeof LEDGER_USER_ONLY_RE_ === 'undefined' || !LEDGER_USER_ONLY_RE_.test('c0.buyer.relation') || LEDGER_USER_ONLY_RE_.test('a0.acquisitionPrice')) return '세무사님 전용 칸 규칙이 다름';
      if (String(ledgerToolRun_).indexOf('LEDGER_USER_ONLY_RE_') === -1) return '장부 넣기가 전용 칸을 안 봄';
      const g = typeof nxCaseChatGuide_ === 'function' ? nxCaseChatGuide_('x') : ''; if (/(^|[^_a-z])(value_set|tax_calc|ask_user|report_tool_gap)([^_a-z]|$)/.test(g)) return '사건 지시문이 없는 도구를 가리킴';
      return '';
    } },
    { 길: '넥스 계산기 열람 → 다음 요청에도 열림(문맥·사건 세목) · 보고서 세액 대조 · 수용 분류 ≠ 1세대1주택 · 신고 표', fn: function () {
      try { var b = String(browsedTaxCategories_.toString()); if (b.indexOf('browsedCategories') === -1 || b.indexOf('BROWSE_CATS_BY_TAX_') === -1) return '열람 분야를 문맥·사건 세목으로 받는 줄이 없음'; } catch (e) { return '열람 분야 함수를 못 봄'; }
      try { var s = browsedTaxCategories_([], { context: { browsedCategories: ['transfer'] } }); if (!s.has('transfer')) return '문맥의 열람 분야가 안 열림'; } catch (e) { return '열람 분야 셈 실패: ' + e.message; }
      if (typeof citeTaxFigures_ !== 'function' || typeof citeTaxNote_ !== 'function') return '보고서 세액 대조 함수가 없음';
      try { var tf = citeTaxFigures_({ 세액계산결과: [{ 최종세액: 87939421 }] }, '| 납부세액 | 87,939,421 |\n| 산출세액 | 79,800,456 |'); if (tf.있음.length !== 1 || tf.없음.length !== 1) return '세액 대조가 저장본 있는/없는 숫자를 못 가름: ' + JSON.stringify(tf.수); } catch (e) { return '세액 대조 실패: ' + e.message; } try { var ty = citeTaxFigures_({ 세액계산결과: [] }, '## 확보 자료\n- 양도코리아 계산명세서 산출세액 12,345,678원'); if (ty.없음.length !== 1) return '세액 대조가 「자료」 절에 옮겨 적은 양도코리아 숫자를 못 잡음(12-16 손셈 검문)'; } catch (e) { return '양코 숫자 대조 실패: ' + e.message; }
      try { var cc = String(callClaude.toString()); if (cc.indexOf('citeTaxFigures_') === -1 || cc.indexOf('tax_unverified') === -1) return '보고서 저장 길에 세액 대조가 안 붙음'; } catch (e) { return '도구 왕복 함수를 못 봄'; }
      try { var st = { transferAssets: [{}], transferContracts: [{ buyers: [{}] }], transferSellers: [{}] }; ledgerApplyClass_(st, '수용 등 공익사업 비과세·감면'); if (st.transferAssets[0].isOneHouseOneFamily) return '수용 분류가 1세대1주택을 켬'; ledgerApplyClass_(st, '1세대1주택 비과세'); if (!st.transferAssets[0].isOneHouseOneFamily) return '1세대1주택 분류가 체크를 안 켬'; } catch (e) { return '사건분류 체크 실패: ' + e.message; }
      try { if (cc.indexOf("type: 'gap_reported'") === -1 || cc.indexOf("type: 'calc_browsed'") === -1) return '신고 표·열람 기억 알림이 화면으로 안 감'; } catch (e) { }
      return '';
    } },
    // [2026-12-03 넥스작업의 GAS화] 세무사님 「현재 넥스가 하는 일 중에 gas로 전환할 수 있는 것들을 전수조사하라」 → 「당장 되거나 보완하면 되는 일은 고치고 커푸배하라」
    //  (총괄관리자/_기록/넥스작업_GAS화_전수조사_20261203.html) — 정해진 규칙으로 되는 몫은 GAS가 하고 넥스는 판단·상의만. 아래 줄이 끊기면 다시 넥스가 그 일을 하며 돈이 든다
    { 길: '넥스작업의 GAS화 T1 — 텔레그램 「오늘 일정은?」·「내일 일정은?」·사건 이름만 → 봇이 0원으로 답(넥스 안 깨움)', fn: function () { if (typeof tg_parseCmd_ !== 'function' || typeof tg_dayText_ !== 'function') return '봇 날짜 명령(tg_dayText_)이 이 판에 없음'; var a = tg_parseCmd_('오늘 일정은?'), b = tg_parseCmd_('내일 일정 알려줘'), c = tg_parseCmd_('오늘 강남 상담 어땠어?'); if (!a || a.k !== 'today') return '「오늘 일정은?」이 명령으로 안 잡힘'; if (!b || b.k !== 'tomorrow') return '「내일 일정 알려줘」가 명령으로 안 잡힘'; if (c) return '「오늘 강남 상담 어땠어?」가 명령으로 잡힘(넥스 질문이어야)'; return String(tg_dayText_).indexOf('toolLookupCalendarEvents') !== -1 ? '' : '「오늘」·「내일」에 달력 일정이 빠짐'; } },
    { 길: '서버 여는 시간 ㉠ — 텔레그램 받는 길을 관리 서버로(짧은 명령은 관리 서버가 답 → 넥스 대화 줄은 job 서버로 · 그 밖은 job 서버로 넘김 · 「지금 사건」은 시트 칸)', fn: function () { if (typeof tg_lightPush_ !== 'function' || typeof tg_curSet_ !== 'function') return '관리 서버 받는 길 코드(tg_lightPush_·tg_curSet_)가 이 판에 없음'; if (String(tg_webhook_).indexOf('__tgNotes') === -1 || String(doPost).indexOf('__tgNotes') === -1) return '관리 서버가 넘기는 넥스 대화 줄을 job 서버가 받지 않음'; if (String(tg_runOnCase_).indexOf('tg_curSet_') === -1 || String(tg_runCmd_).indexOf('tg_curSet_') === -1) return '「지금 사건」이 시트 칸으로 가지 않음(관리 서버가 못 봄)'; if (String(nxPropsMirrorWrite_).indexOf('TG_LIGHT_NONCE') === -1) return '관리 서버에 봇 설정을 넣는 표가 거울 파일에 안 실림'; var p = PropertiesService.getScriptProperties(); if (!p.getProperty('TG_BOT_TOKEN') || !p.getProperty('TG_CHAT_ID') || p.getProperty('TG_HOOK_AT') !== 'light') return ''; var ll = tg_lightLast_(); if (!ll) return '받는 곳이 관리 서버인데 관리 서버가 답하지 않음 — 설정 › 연결·열쇠 › 텔레그램 알림 봇 「job 서버로 받기」'; return ll.ready ? '' : '관리 서버에 봇 설정이 없음 — 「받는 길 다시 걸기」'; } },
    { 길: '넥스작업의 GAS화 T2 — 받을 서류만 생긴 중요한 순간 → GAS가 받을 서류 목록을 세무사님 알림·채팅 기록에 바로(같은 목록 한 번, 넥스 안 깨움)', fn: function () { if (typeof cpNexMomentGas_ !== 'function' || String(cpNexMomentWake_).indexOf('cpNexMomentGas_') === -1) return '중요한 순간 GAS 몫(cpNexMomentGas_)이 이 판에 없음'; var s = String(cpNexMomentGas_); return s.indexOf('caseProcAlertTo_') !== -1 && s.indexOf('cpNexChatNote_') !== -1 && s.indexOf('gasDocsSaid') !== -1 ? '' : 'GAS 받을 서류 알림이 세무사님 알림·채팅으로 안 가거나 같은 목록을 되풀이함'; } },
    { 길: '넥스작업의 GAS화 T3 — 서류 종류 표시·넥스가 넘긴 물음만 바뀐 날은 검토서를 다시 고치지 않음(세무사님이 정하신 값만 셈)', fn: function () { if (typeof nfSets_ !== 'function') return '세무사님이 정하신 값 찾기(nfSets_)가 이 판에 없음'; return String(nfSets_).indexOf("'세무사님'") !== -1 && String(nfSets_).indexOf('(doc|q|chk)') !== -1 ? '' : '서류 종류 표시만 바뀌어도 담당자가 검토서를 다시 고침'; } },
    { 길: '넥스작업의 GAS화 B2 — 글자 판정이 종류를 못 정한 서류 → 파일 이름·첫머리 맞춤표로 잠정 종류(못 맞추면 「기타」 잠정) — 넥스 물음 없이(0원)', fn: function () { if (typeof ledgerDocGuess_ !== 'function' || String(ledgerDocRoles_).indexOf('ledgerDocGuess_') === -1) return '서류 종류 맞춤표(ledgerDocGuess_)가 이 판에 없음'; var g = ledgerDocGuess_('KakaoTalk_20261201_01.jpg', '등기사항전부증명서(말소사항 포함) - 집합건물'); var h = ledgerDocGuess_('홍길동 통장사본.pdf', ''); if (!g || g.kind !== '등기부') return '첫머리 「등기사항전부증명서」를 등기부로 못 맞춤'; return h && h.kind === '입금·통장 내역' ? '' : '파일 이름 「통장사본」을 통장 내역으로 못 맞춤'; } },
    { 길: '넥스작업의 GAS화 B3 — 새 서류가 들어오면 GAS가 종류를 아는 서류는 GAS 한 줄로 「본 것」(넥스 안 깨움), 처음 보는 종류·메모·조사·고지 서류만 넥스가 미리 읽기', fn: function () { if (typeof cpPrereadGasSplit_ !== 'function' || String(nfStart_).indexOf('cpPrereadGasSplit_') === -1) return '미리 읽기 GAS 나누기(cpPrereadGasSplit_)가 이 판에 없음'; return String(cpPrereadGasSplit_).indexOf('CP_PREREAD_NEX_ROLES_') !== -1 && String(cpPrereadGasMark_).indexOf('caseProcLogTo_') !== -1 ? '' : 'GAS가 본 서류가 넥스 몫 표·사건 기록에 안 남음'; } },
    { 길: '넥스작업의 GAS화 B4 — 설정 › 정비도구 탭 「고객 정리」 카드 「사건폴더 조사」의 이름 찾기는 GAS 낱말표(AI 안 부름)', fn: function () { if (typeof client_extractNamesFromFilenames_ !== 'function') return '이름 찾기 함수가 이 판에 없음'; if (/anthropic|UrlFetchApp/.test(String(client_extractNamesFromFilenames_))) return '이름 찾기가 다시 AI를 부름'; var r = client_extractNamesFromFilenames_('홍길동(홍길동)_양도_신고', ['홍길동'], [{ name: '매수인김철수_계약서.pdf' }, { name: '홍길동 등기부등본.pdf' }, { name: '공인중개사 박중개 영수증.pdf' }]); return r.length === 1 && r[0].성명 === '김철수' && r[0].관계 === '매수인' ? '' : '이름 찾기 낱말표가 어긋남: ' + JSON.stringify(r).slice(0, 120); } },
    // [2026.11.11 판정 사실 잇기] 판정이 모르는 요건 → 장부 물음 줄(서류면 받을 서류, 아니면 여쭐 것) → 다시 판정해 풀리면 거둠
    { 길: '사건 상태 「취소」(12-04) — 끝난 사건(완료·취소)을 한 함수로 세어 기한 알림·미리 읽기·브리핑·텔레그램·이음챗·달력에서 빠짐', fn: function () { if (typeof caseClosed_ !== 'function') return '끝난 사건 함수(caseClosed_)가 이 판에 없음'; if (!caseClosed_({ 상태: '취소' }) || !caseClosed_('완료') || caseClosed_({ 상태: '보류' }) || caseClosed_({ 상태: '진행' })) return '끝난 사건 잣대가 어긋남'; var fs = [['기한 알림', typeof awOpen_ === 'function' ? awOpen_ : null], ['이음챗', typeof eumCaseOpen_ === 'function' ? eumCaseOpen_ : null], ['아침 브리핑', typeof brfDeadline_ === 'function' ? brfDeadline_ : null]]; var bad = fs.filter(function (x) { return x[1] && /상태 \|\| ''\)\s*!==\s*'완료'|\.상태 !== '완료'/.test(String(x[1])); }).map(function (x) { return x[0]; }); if (bad.length) return '「완료가 아니면 진행 중」으로 따로 세는 곳이 다시 생김: ' + bad.join('·'); if (work_calSig_({ 상태: '취소', 법정일: '2026-12-31' }) === work_calSig_({ 상태: '진행', 법정일: '2026-12-31' })) return '취소 사건 달력 지우기가 빠짐'; if (typeof awUnpaidCheck_ === 'function' && String(awUnpaidCheck_).indexOf('취소') === -1) return '미수 계산이 취소 사건 청구액을 셈'; return ''; } },
    // [2026-12-23 넥스 앱 Claude 수준 — 세무사님 「권커푸배」] 웹 찾기 새 판·화면 상태 대화 끝·드라이브 찾기/부분 고치기 — 거절되면 옛 길로 돌아가는지까지
    { 길: '넥스 → 웹 찾기·읽기 새 판(거절되면 옛 판) · 화면 상태는 대화 끝(거절되면 지시문) · 드라이브 글자 찾기·파일 한 부분 고치기 · 사건 대화 계산 칸 · 끝내기 전 되짚기 · 긴 일 지난 도구 결과 지우기', fn: function () { try { var cc = String(callClaude); if (cc.indexOf('web_search_20260318') === -1 || cc.indexOf('nx_webnew_off') === -1 || cc.indexOf('__oldWebTools') === -1) return '웹 찾기 새 판·옛 판으로 돌아가는 길이 빠짐'; if (cc.indexOf('nx_midsys_off') === -1 || cc.indexOf('__dynInSystem') === -1) return '화면 상태 대화 끝 — 거절 때 돌아가는 길이 빠짐'; if (cc.indexOf('caseCodeOn_') === -1 || cc.indexOf('__noCaseCode') === -1) return '사건 대화 계산 칸·거절 때 돌아가는 길이 빠짐'; if (cc.indexOf('clear_tool_uses_20250919') === -1 || cc.indexOf('nx_ctxedit_off') === -1) return '긴 일 지난 도구 결과 지우기·거절 때 돌아가는 길이 빠짐'; if (typeof nxJob_finalCheck_ !== 'function' || String(nxJob_applyRes_).indexOf('nxJob_finalCheck_') === -1 || String(nxJob_applyRes_).indexOf('nxJob_planNote_') === -1) return '끝내기 전 되짚기·차례 줄이 넥스 일감에 안 이어짐'; if (typeof toolSearchDriveText_ !== 'function' || typeof toolEditDriveFile_ !== 'function') return '드라이브 찾기·고치기 함수가 없음'; if (!BASIC_TOOL_NAMES_.has('search_drive_text') || !BASIC_TOOL_NAMES_.has('edit_drive_file')) return '기본 도구 목록에 빠짐'; if (!DRIVE_TOOLS.find(function (t) { return t.name === 'search_drive_text'; }) || !DRIVE_TOOLS.find(function (t) { return t.name === 'edit_drive_file'; })) return '넥스 도구 설명표에 빠짐'; if (typeof NR_READ_TOOLS_ !== 'undefined' && NR_READ_TOOLS_.test('edit_drive_file')) return '쓰는 도구가 밤 넥스 읽기 도구에 들어감'; var e1 = toolEditDriveFile_({ fileId: '' }); if (!e1.error) return '빈 파일 ID를 막지 않음'; var s1 = toolSearchDriveText_('a'); if (!s1.error) return '한 글자 찾기를 막지 않음'; return ''; } catch (err) { return '오류: ' + String(err && err.message || err).slice(0, 100); } } },
    { 길: '판정 → 장부 여쭐 것·받을 서류(모르는 요건) → 다시 판정해 풀리면 거둠', fn: function () { try { if (typeof judgeAskSync_ !== 'function' || typeof ledgerAskInner_ !== 'function') return '판정 물음 잇기 함수가 없음'; var L = { rows: {}, log: [] }; judgeAskSync_(L, { 묶음: '점검', 요건: [{ 이름: '거주', 결과: '?', 왜: '주민등록 초본' }, { 이름: '경작', 결과: '?', 왜: '직접 경작했는지' }] }, '', '점검'); var a = L.rows['q:판정:점검:거주'], b = L.rows['q:판정:점검:경작']; if (!a || a.state !== '증빙받을것' || !b || b.state !== '물어볼것') return '물음 줄이 기대와 다름'; judgeAskSync_(L, { 묶음: '점검', 요건: [{ 이름: '거주', 결과: '✔' }, { 이름: '경작', 결과: '?', 왜: '직접 경작했는지' }] }, '', '점검'); if (L.rows['q:판정:점검:거주'] || !L.rows['q:판정:점검:경작']) return '풀린 물음을 거두지 못함'; if (typeof ledgerJudgeEvWant_ === 'function' && Object.keys(ledgerJudgeEvWant_({ rows: { 'q:판정:점검:x': { state: '증빙받을것', label: 'x' } } })).length !== 1) return '받을 서류 목록에 안 들어감'; return ''; } catch (err) { return '오류: ' + String(err && err.message || err).slice(0, 100); } } },
    // [2026-12-23 GAS 전면 재검토] 넥스가 본 이름(가린 계좌번호·저절로 정리 전 이름)으로 파일을 찾고, 장부 질문을 사람이 읽는 이름으로도 닫는다
    { 길: '넥스 파일 찾기(가린 번호·저절로 정리 뒤 이름 따라감) · 장부 질문 닫기(이름으로) — GAS가 한 일을 넥스가 알게', fn: function () {
      if (typeof caseProcNexTidyFollow_ !== 'function') return '저절로 정리(이름 바꿈·나누기·사진 PDF) 뒤 넥스가 옛 이름으로 파일을 찾는 길이 이 판에 없음';
      if (typeof caseProcNexFindFile_ !== 'function' || String(caseProcNexFindFile_).indexOf('caseProcNexTidyFollow_') === -1) return '넥스 파일 찾기가 저절로 정리 기록을 안 따라감';
      if (String(caseProcNexFindFile_).indexOf('\\*') === -1) return '넥스 파일 찾기가 가린 번호(****) 이름을 못 따라감';
      if (typeof ledgerCloseByLabel_ !== 'function' || typeof ledgerFindOpenPath_ !== 'function') return '장부 질문을 이름으로 닫는 길이 이 판에 없음(넥스 close_question이 「없음」만 받음)';
      return ''; } },
    // [2026-12-30 AI 활용 계획서 다-3] 흐린 숫자 여쭙기
    { 길: '흐린 숫자(구글 Vision 확신도 → 글자 기억 low → 세액에 닿는 금액·날짜·지분만 「확인할 것」 흐린 숫자 줄 → 답이 그 칸으로)', fn: function () {
      if (typeof ledgerBlurAsk_ !== 'function' || typeof ledgerBlurAnswer_ !== 'function') return '흐린 숫자 코드가 이 판에 없음';
      if (String(ledgerSet_).indexOf('ledgerBlurAnswer_') === -1) return '답이 칸으로 가는 길이 끊김(ledgerSet_)';
      if (String(caseFlowRound_).indexOf('ledgerBlurAsk_') === -1 || (typeof t6ApplyRead_ === 'function' && String(t6ApplyRead_).indexOf('ledgerBlurAsk_') === -1)) return '사건 한 바퀴·직결 저장이 흐린 숫자를 살피지 않음';
      var lay = tcLayoutFromWords_([{ t: '350', x: 0, y: 0, w: 30, h: 10, c: 0.5, cmin: 0.4, o: [0, 0, 1, 1] }], {});
      return lay.low[0] && lay.low[0].digit && lay.low[0].b ? '' : '가장 흐린 숫자의 표시·그림 자리가 저장되지 않음';
    } },
    // [2026-12-29 S-0270] 공동·개별주택가격 조회 → 환산취득가액 계산 도구 칸
    { 길: '공동·개별주택가격 — 넥스 lookup_official_price(취득일·양도일) → 그날 공시된 가격 둘 → calculate_transfer_tax 환산취득가액 칸', fn: function () {
      if (typeof officialPriceForNex_ !== 'function' || typeof cpOfficialYear_ !== 'function') return '취득일·양도일로 찾는 코드가 이 판에 없음';
      var all = typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : [], prop = function (n) { var t = all.filter(function (x) { return x && x.name === n; })[0]; return (t && t.input_schema && t.input_schema.properties) || {}; };
      if (!prop('lookup_official_price').transferDate) return '넥스 lookup_official_price에 취득일·양도일 칸이 없음';
      var calc = prop('calculate_transfer_tax');
      return calc.acquisitionStandardPriceForConversion && calc.transferStandardPriceForConversion ? '' : 'calculate_transfer_tax에 환산취득가액 칸 이름이 바뀜 — 조회 결과가 이어지지 않음';
    } },
    // [2026-12-24 세무사님 「오피스텔 기준시가 파일을 넥스 조회 도구로 넣어라」] 국세청 고시 오피스텔·상업용 건물 기준시가 — 드라이브 자료(업무관리자/_오피스텔기준시가)
    { 길: '오피스텔·상업용 기준시가 — 넥스 lookup_official_price(officetel)·화면 공시가격 조회(재산평가 카드·서류 탭) → OfficetelPrice.js → 드라이브 국세청 파일', fn: function () {
      if (typeof handleLookupOfficetelPrice !== 'function' || typeof ofcpYearFolders_ !== 'function') return '오피스텔 기준시가 찾기 코드(OfficetelPrice.js)가 이 판에 없음';
      if (String(handleLookupOfficialPrice).indexOf('handleLookupOfficetelPrice') === -1) return '공시가격 입구가 오피스텔 갈래로 안 넘김';
      var opt = (typeof DRIVE_TOOLS !== 'undefined' ? DRIVE_TOOLS : []).filter(function (t) { return t && t.name === 'lookup_official_price'; })[0];
      if (!opt || JSON.stringify(opt.input_schema || {}).indexOf('officetel') === -1) return '넥스 lookup_official_price에 officetel 선택지가 없음';
      var y = ofcpYearFolders_(), ks = Object.keys(y).sort();
      if (!ks.length) return '드라이브 업무관리자/' + OFCP_DIR_ + '에 고시연도 폴더가 없음(tools/officetel-price-build.js로 만든 파일을 올려야 함)';
      var r = handleLookupOfficetelPrice({ pnu: '1168010100107060011', ho: '301', stdrYear: ks[ks.length - 1] });
      if (ks.indexOf('2026') >= 0 && ks[ks.length - 1] === '2026') return r && r.price === 133990500 ? '' : '견본 값이 다름(강남 역삼 706-11 301호 2026 고시 133,990,500원 기대, 받은 ' + JSON.stringify(r).slice(0, 120) + ')';
      return r && r.price > 0 ? '' : '견본 지번 조회 실패: ' + JSON.stringify(r).slice(0, 120);
    } },
    // [2026-12-30 계획서 라-1] 쇼츠 목소리·자막
    { 길: '쇼츠 목소리·자막 — 확인받은 대본 → 구글 음성(고객 정보 없는 공개용 글만) → 편 폴더 「목소리.wav」·「자막.srt」', fn: function () {
      if (typeof shorts_make_ !== 'function' || typeof shorts_ready_ !== 'function') return '쇼츠 목소리 함수가 이 판에 없음';
      if (String(shorts_make_).indexOf('shorts_ready_') === -1 || String(shorts_try_).indexOf('shorts_ready_') === -1) return '확인받지 않은 대본도 소리로 만들어짐';
      if (nexScreenSpec_('shorts_script_confirm')[0] !== 'c') return '대본 확인을 넥스가 세무사님 [실행] 없이 누를 수 있음';
      return '';
    } },
  ];
  // [2026.11.10 판정 서버] 판정만 쓰는 줄은 판정 서버에 한 번에 묻는다(judge-remote/JudgeRemote.js — 직결·시험 도구엔 없음)
  if (typeof bkSeamFilter_ === 'function') seamList = bkSeamFilter_(seamList); // [2026-12-10 기장 서버 나누기] 기장 줄은 기장 서버에 물어 적음(bk-remote/BkRemote.js)
  return typeof jmSeamFilter_ === 'function' ? jmSeamFilter_(seamList) : seamList;
}
