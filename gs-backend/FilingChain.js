// [2026-12-25] 「갑 사건 처리하자」 신고 차례표(토큰 0) — 넥스 도구 filing_chain
//  세무사님 12-24 「양도코리아에 있는 모든 기능이 흡수되었으니 갑 사건 처리하자 라고 하면 신고사건이면 신고내용을 자체적으로 돌려
//  검토서와 신고서첨부용 참고조서를 작성하고 나서 홈택스신고시 제출할 파일을 정리하여 신고제출폴더에 복사해 넣고 양도코리아에 입력하면서
//  그 결과물을 확인하면서 홈택스와 위택스로 신고서 제출(직전)까지 수행할 수 있어야 한다」
//  12-25 「검토조서 맞다. 위하고가 맞다. 홈택스는 파일검증까지 만이다. 위택스는신고앞」 → 「권커푸배」
//  · GAS가 사건 폴더·계산 저장본·보고서 폴더·_신고제출 폴더를 보고 일곱 차례 가운데 끝난 것·다음 것·쓸 도구를 돌려준다.
//  · 양도코리아·홈택스·위택스 차례는 GAS가 바깥 화면을 볼 수 없어, 넥스가 그 도구로 확인한 뒤 mark로 적는다(맞댄 숫자를 note에).
//  · 이 도구는 아무것도 누르지 않는다. 홈택스는 파일 검증까지, 위택스는 신고 단추 앞까지 — 제출·신고는 세무사님(그 뒤 단계는 다음 판).
var NXFC_STEPS_ = [
  { k: 'calc', name: '세액 계산(사건 장부 → 계산 저장본)', how: '장부 칸이 채워졌는지 보고 calc_scenario(사건 지휘) 또는 세액계산 도구로 계산·저장. 넥스가 머릿속으로 세액을 쓰지 않는다.' },
  { k: 'review', name: '검토서(종합검토서·개별검토서 — 사무소 안)', how: 'report_parts do=template label="종합검토서" → 계산 저장본 숫자를 인용해 쓴 뒤 save_file_to_folder(reportKind 종합검토서)로 「보고서」 폴더에.' },
  { k: 'memo', name: '검토조서(세무서에 신고와 함께 내는 참고 문서)', how: 'report_parts do=template label="검토조서" → 틀 작성 안내대로 → save_file_to_folder(reportKind 검토조서). 이미 있으면 세무사님 말씀 없이 덮어쓰지 않는다.' },
  { k: 'submit', name: '_신고제출 폴더에 제출 서류 복사(홈택스 첨부 기준)', how: 'case_files로 PDF를 보고 doc_organize do=submit_plan ids=[넣을 PDF 파일 ID 순서대로]로 묶음 안 → 세무사님 화면 확인 뒤 _신고제출에 복사.' },
  { k: 'ydk', name: '양도코리아 입력·결과 맞대기', how: 'yangdo_korea action=plan(caseId) → 빈 값은 묶어 여쭘 → action=autorun(caseId, dryRun:false) → 신고서 화면을 action=read로 읽어 납부세액을 계산 저장본과 맞댄다 → 같으면 filing_chain action=mark step=ydk note="양코 납부 ○원 = 넥스 계산 ○원". 마감저장·전자신고 파일 만들기 비밀번호는 세무사님 몫.' },
  { k: 'htx', name: '홈택스 전자신고 파일 올리기·파일 검증(제출 안 함)', how: 'yangdo_korea action=htx_upload files=[{enc:"양도코리아가 만든 파일 이름.enc"}] verify="형식검증하기" (또는 따로 yangdo_korea action=htx_verify button=형식검증하기 → 내용검증하기) — 검증 단추만 넥스가 누르고 결과(오류 수)를 읽음 → 오류 0이면 mark step=htx. 「전자파일 제출」은 누르지 않는다.' },
  { k: 'wtx', name: '위택스 지방소득세 신고서 칸 채우기(신고 단추 앞까지)', how: 'wetax action=find q="양도소득분" → open → fill(계산 저장본의 지방소득세 숫자) → read로 칸이 들어갔는지 확인 → step(button="다음"·"세액계산")으로 마지막 확인 화면까지 넘기며 read로 숫자 맞대기 → mark step=wtx. 「신고」 단추는 누르지 않는다(신고·납부는 세무사님).' }
];
var NXFC_MARK_KEYS_ = ['ydk', 'htx', 'wtx', 'submit', 'review', 'memo', 'calc'];

function nxfc_(input) {
  input = input || {};
  var a = String(input.action || 'status');
  var caseId = String(input.caseId || '').trim();
  if (!caseId) return { ok: false, error: 'caseId가 필요(사건 번호)' };
  if (a === 'mark' || a === 'unmark') return nxfcMark_(caseId, String(input.step || ''), a === 'mark', input.note);
  if (a !== 'status') return { ok: false, error: '신고 차례표가 모르는 action: ' + a + ' (status·mark·unmark)' };
  return nxfcStatus_(caseId);
}

function nxfcProps_() { return PropertiesService.getScriptProperties(); }
function nxfcMarks_(caseId) { try { var o = JSON.parse(nxfcProps_().getProperty('nxfc_' + caseId) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }

function nxfcMark_(caseId, step, on, note) {
  if (NXFC_MARK_KEYS_.indexOf(step) === -1) return { ok: false, error: 'step은 ' + NXFC_MARK_KEYS_.join('·') + ' 가운데 하나' };
  if (!nxfcCase_(caseId)) return { ok: false, error: '사건 번호 ' + caseId + '를 사건 목록에서 못 찾음' };
  var m = nxfcMarks_(caseId);
  if (on) m[step] = { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), note: String(note || '').slice(0, 300) };
  else delete m[step];
  var key = 'nxfc_' + caseId;
  if (Object.keys(m).length) nxfcProps_().setProperty(key, JSON.stringify(m)); else nxfcProps_().deleteProperty(key);
  try { if (typeof caseProcLog_ === 'function') caseProcLog_(caseId, { by: '넥스', what: '신고 차례 ' + (on ? '끝냄' : '되돌림'), key: step, detail: String(note || '').slice(0, 200) }); } catch (e) { }
  return { ok: true, step: step, marked: on, marks: m };
}

function nxfcCase_(caseId) {
  var c = null;
  try { c = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null; } catch (e) { c = null; }
  if (!c) try { c = typeof job_findCase_ === 'function' ? job_findCase_(caseId) : null; } catch (e) { c = null; }
  return c;
}

function nxfcStatus_(caseId) {
  var c = nxfcCase_(caseId);
  if (!c) return { ok: false, error: '사건을 찾지 못함: ' + caseId };
  var label = (typeof CASEPROC_TAX_LABEL_ !== 'undefined' && CASEPROC_TAX_LABEL_[c.세목]) || String(c.세목 || '');
  var upType = String(c.업무유형 || '');
  var marks = nxfcMarks_(caseId);
  var done = {}, info = {};
  // 1 계산 — 사건의 세액계산결과(기본·경우(안))
  try {
    var lc = typeof caseProcLastCalc_ === 'function' ? caseProcLastCalc_(c) : null;
    if (lc && (lc.last || (lc.scenarios || []).length)) {
      done.calc = true;
      info.calc = lc.last ? ('기본 계산 납부세액 ' + Number(lc.last.최종세액 || 0).toLocaleString('ko-KR') + '원') : ('경우(안) ' + lc.scenarios.length + '개 — 기본 계산 저장본은 없음');
      if (lc.last) info.calcTax = Number(lc.last.최종세액 || 0);
    }
  } catch (e) { info.calc = '계산 저장본을 읽지 못함: ' + String(e.message || e).slice(0, 80); }
  // 2·3·4 — 사건 폴더
  var folder = null;
  try { if (String(c.폴더ID || '').trim()) folder = DriveApp.getFolderById(String(c.폴더ID).trim()); } catch (e) { }
  if (!folder) info.folder = '사건 폴더를 열지 못함 — 검토서·검토조서·_신고제출 차례는 확인 못 함';
  else {
    try {
      var rf = typeof reportFolderOf_ === 'function' ? reportFolderOf_(folder, false) : null, rev = [], memo = [];
      if (rf) { var it = rf.getFiles(); while (it.hasNext()) { var f = it.next(); if (f.isTrashed()) continue; var n = f.getName(); if (/^(종합검토서|개별검토서)/.test(n)) rev.push(n); else if (/^검토조서/.test(n)) memo.push(n); } }
      if (rev.length) { done.review = true; info.review = rev.slice(0, 5).join(', '); }
      if (memo.length) { done.memo = true; info.memo = memo.slice(0, 5).join(', '); }
    } catch (e) { info.review = '보고서 폴더를 읽지 못함'; }
    try {
      var sub = folder.getFoldersByName(typeof WORK_SUBFOLDER_FILING_ !== 'undefined' ? WORK_SUBFOLDER_FILING_ : '_신고제출'), files = [];
      if (sub.hasNext()) { var it2 = sub.next().getFiles(); while (it2.hasNext() && files.length < 40) { var f2 = it2.next(); if (!f2.isTrashed()) files.push(f2.getName()); } }
      if (files.length) { done.submit = true; info.submit = files.length + '개 — ' + files.slice(0, 8).join(', ') + (files.length > 8 ? ' …' : ''); }
      else info.submit = '_신고제출 폴더가 비었거나 없음';
    } catch (e) { info.submit = '_신고제출 폴더를 읽지 못함'; }
  }
  // 5·6·7 — 넥스가 바깥 화면에서 확인하고 적은 것(그 밖 차례도 넥스가 mark로 끝낼 수 있다)
  NXFC_MARK_KEYS_.forEach(function (k) { if (marks[k]) { done[k] = true; info[k + '_mark'] = marks[k].at + (marks[k].note ? ' — ' + marks[k].note : ''); } });
  var notes = [];
  if (!/신고/.test(upType)) notes.push('이 사건 업무유형은 「' + (upType || '빈칸') + '」 — 신고 사건이 아니면 5~7 차례는 세무사님 말씀이 있을 때만.');
  if (label !== '양도소득세') {
    notes.push(label + ' 사건 — 양도코리아 자동 입력 차례표는 아직 양도소득세만(증여·상속은 만드는 중). 5번은 yangdo_korea 화면 도구(find·open·read)로 하나씩, 위택스 지방소득세 차례(7)는 양도소득세에만 해당.');
  }
  var steps = NXFC_STEPS_.map(function (s, i) {
    var na = (s.k === 'wtx' && label !== '양도소득세');
    return { 차례: i + 1, step: s.k, 일: s.name, 상태: na ? '해당 없음' : (done[s.k] ? '끝남' : '아직'), 근거: info[s.k] || info[s.k + '_mark'] || '', 쓸도구: s.how };
  });
  var next = steps.filter(function (s) { return s.상태 === '아직'; })[0] || null;
  return {
    ok: true, 사건: String(c.사건명 || c.고객명 || caseId), 세목: label, 업무유형: upType, steps: steps,
    다음: next ? (next.차례 + '. ' + next.일 + ' — ' + next.쓸도구) : '일곱 차례가 모두 끝났습니다 — 홈택스 「전자파일 제출」·위택스 「신고」는 세무사님이 누르십니다.',
    계산세액: info.calcTax == null ? null : info.calcTax, 알림: notes,
    지킬것: '제출·신고·납부 단추는 누르지 않는다. 비밀번호·인증서 암호·주민등록번호는 넣지 않는다. 끝난 차례는 mark(step, note=맞댄 숫자)로 적는다.'
  };
}
