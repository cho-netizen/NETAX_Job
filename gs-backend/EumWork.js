// [2026-12-01] 이음챗 — 세무사님 손 줄이기(넥스·GAS 잇기)
//  세무사님 「대답 초안은 업무별로 만들어 주라」 / 「다. 세무사님 손이 줄게 (넥스·GAS 잇기) 는 모두 구현하자」 / 「서류 요청을 이음챗 글로. 이것도 구현하자」
//  계획서 총괄관리자/_기록/이음챗_활용도_극대화_계획서_20261201.html — 나1·나2·다1~다4, 정할 것 ㉢㉥㉦㉧은 권장안대로.
//
//  지키는 것(11-30 이중구조):
//   · 고객에게 나가는 글은 세무사님이 [보내기]를 누르신 것뿐이다. 여기 있는 것은 모두 「입력칸에 넣기」까지 — 대답 초안·서류 요청 글·넥스 초안.
//   · 넥스에게 주는 것은 읽기(job_lookup eumchat)와 초안을 세무사님 입력칸에 넣는 카드(eum_draft), 상담 요약을 의뢰서에 남기는 카드(eum_summary)뿐. 밤 넥스에게는 안 줌.
//   · 받은 서류를 요청자료에 「받음」으로 표시하는 것은 넥스 화면 표시만 — 「확보 완료」는 세무사님이 누르신다(㉦).
//   · 답 기다림 알림은 세무사님께만(텔레그램·아침 브리핑) — 고객에게는 아무것도 안 나감(㉧).
//   · GAS만 도는 것은 모두 0원. 넥스는 세무사님이 부르실 때만(유료).

// ── 나2 대답 초안 — 업무별 ─────────────────────────────────────
var EUM_QUICK_SEED_PROP_ = 'EUM_QUICK_SEEDED';
var EUM_GROUPS_ = ['공통', '양도', '증여', '상속', '세무조사', '불복·경정', '가족법인'];
var EUM_SEND_HOW_ = '준비되는 대로 아래 「촬영 제출」이나 「파일 제출」로 보내 주세요.';
// 기본 초안 — 서류 목록은 의뢰서 템플릿의 「구비서류 체크」(gs-backend/templates/의뢰서/*.md) 그대로. 세법 판단·금액·계좌는 넣지 않는다(세무사님이 고쳐 쓰시는 틀).
var EUM_QUICK_DEFAULT_ = [
  { g: '공통', t: '접수 인사', x: '안녕하세요, 이음세무컨설팅입니다. 남겨 주신 말씀 잘 보았습니다. 확인한 뒤 다시 말씀드리겠습니다.' },
  { g: '공통', t: '서류 받고 검토', x: '보내 주신 서류 잘 받았습니다. 살펴보고 더 필요한 것이 있으면 이 대화방으로 말씀드리겠습니다.' },
  { g: '공통', t: '상담 예약', x: '자세한 말씀은 상담으로 나누면 좋겠습니다. 편하신 날짜와 시간을 두세 가지 알려 주시면 맞춰 예약해 드리겠습니다.' },
  { g: '공통', t: '보내는 법', x: '서류는 아래 「촬영 제출」로 한 장씩 찍어 보내 주시거나, 파일이 있으면 「파일 제출」로 보내 주세요. 글자가 잘 보이게 밝은 곳에서 찍어 주시면 됩니다.' },
  { g: '공통', t: '신고 마침', x: '신고를 마쳤습니다. 신고서와 납부서를 보내 드립니다. 납부서에 적힌 기한까지 납부해 주세요.' },
  { g: '양도', t: '서류 안내', x: '양도소득세 처리에 아래 서류가 필요합니다.\n1. 등기사항전부증명서(말소사항 포함)\n2. 매매(취득) 계약서\n3. 매매(양도) 계약서 또는 예정 계약서\n4. 취득세 납부 영수증\n5. 필요경비 관련 영수증·세금계산서\n6. 주민등록초본(거주이력 확인용)\n' + EUM_SEND_HOW_ },
  { g: '증여', t: '서류 안내', x: '증여세 처리에 아래 서류가 필요합니다.\n1. 증여재산 관련 등기부등본·잔고증명·주식평가자료 등\n2. 감정평가서(필요한 경우)\n3. 가족관계증명서\n4. 지난 증여세 신고 자료(있는 경우)\n5. 채무 관련 서류(부담부증여인 경우)\n' + EUM_SEND_HOW_ },
  { g: '상속', t: '서류 안내', x: '상속세 처리에 아래 서류가 필요합니다.\n1. 가족관계증명서, 제적등본\n2. 사망진단서(또는 기본증명서)\n3. 부동산 등기부등본\n4. 금융거래내역(사망일 전후 계좌거래내역)\n5. 채무 관련 서류(대출계약서, 임대차계약서 등)\n6. 사전증여 신고 이력\n' + EUM_SEND_HOW_ },
  { g: '세무조사', t: '서류 안내(세무조사)', x: '세무조사 대응에 아래 서류가 필요합니다.\n1. 세무조사 사전통지서\n2. 최근 3~5년 신고서 및 첨부서류 사본\n3. 장부 및 증빙서류(세금계산서·계약서·통장거래내역 등)\n4. 위임장 및 납세자 신분증 사본\n' + EUM_SEND_HOW_ },
  { g: '세무조사', t: '서류 안내(해명자료)', x: '해명자료 준비에 아래 서류가 필요합니다.\n1. 해명안내문(과세예고통지 포함) 사본\n2. 관련 계약서·세금계산서·거래내역 등 증빙자료\n3. 관련 신고서 사본(해당하는 경우)\n4. 위임장 및 납세자 신분증 사본\n' + EUM_SEND_HOW_ },
  { g: '세무조사', t: '서류 안내(자금출처)', x: '자금출처 소명에 아래 서류가 필요합니다.\n1. 자금출처 자료제출안내문 사본\n2. 예금잔고증명·통장거래내역\n3. 대출계약서 및 상환내역\n4. 기존 재산 처분 관련 계약서(해당하는 경우)\n5. 증여·상속세 신고 이력(해당하는 경우)\n6. 위임장 및 납세자 신분증 사본\n' + EUM_SEND_HOW_ },
  { g: '불복·경정', t: '서류 안내(불복)', x: '불복 청구에 아래 서류가 필요합니다.\n1. 결정통지서(고지서, 세액산출근거 포함)\n2. 과세예고통지서 또는 세무조사결과통지서\n3. 신고서 사본(해당 세목)\n4. 관련 증빙자료(계약서·영수증·거래내역 등)\n5. 위임장 및 납세자 신분증 사본\n' + EUM_SEND_HOW_ },
  { g: '불복·경정', t: '서류 안내(경정청구)', x: '경정청구에 아래 서류가 필요합니다.\n1. 원신고서 및 신고서 접수증 사본\n2. 원신고 때 제출한 첨부서류 사본\n3. 경정청구 사유를 뒷받침하는 증빙자료\n4. 위임장 및 납세자 신분증 사본\n' + EUM_SEND_HOW_ }
];
// 사건 → 업무 갈래(세목·업무유형). 세무조사·해명자료·자금출처는 「세무조사」, 이의·심사·심판·소송·경정·과세적부는 「불복·경정」
function eumCaseGroup_(c) {
  if (!c) return '공통';
  var t = String(c.업무유형 || ''), s = String(c.세목 || '');
  if (/세무조사|해명|자금출처/.test(t)) return '세무조사';
  if (/가족법인|가업승계/.test(t)) return '가족법인';
  if (/이의|심사|심판|소송|경정|과세적부|불복/.test(t) || s === 'objection') return '불복·경정';
  if (s === 'transfer' || /양도/.test(s)) return '양도';
  if (s === 'gift' || /증여/.test(s)) return '증여';
  if (s === 'inheritance' || /상속/.test(s)) return '상속';
  return '공통';
}
// 방의 사건들이 한 갈래면 그 갈래, 아니면 공통 — 대답 초안 창이 처음 열 탭
function eumRoomGroup_(own) {
  var gs = {}; (own || []).forEach(function (c) { gs[eumCaseGroup_(c)] = 1; });
  var k = Object.keys(gs); return k.length === 1 ? k[0] : '공통';
}
function eumQuickNorm_(x) {
  var g = String(x && x.g || '공통'); if (EUM_GROUPS_.indexOf(g) === -1) g = '공통';
  var o = { g: g, t: String(x && x.t || '').slice(0, 30), x: String(x && x.x || '').slice(0, 1500) }; if (x && x.d) o.d = 1; return o;
}
// 읽기 — 처음 한 번만 기본 초안을 더한다(세무사님이 지우신 기본 초안은 다시 넣지 않음). 예전 글(갈래 없음)은 「공통」
// [2026-12-02] 나중에 더한 기본 초안 — 이미 한 번 채운 운영에도 한 번만 더한다(지우시면 다시 안 넣음). 계획서 ㉤ 「홈택스 수임동의 안내」
//  (세무사님 「신고 장부쪽은 홈택스 수임동의를 받아서 처리한다」 → 「권장대로 만들고 커푸배하라」)
var EUM_QUICK_ADD2_ = [
  { g: '공통', t: '홈택스 수임동의', x: '홈택스에서 세무대리인 수임동의 요청을 보냈습니다. 홈택스(손택스)에서 이음세무컨설팅(세무사 조종호)의 요청을 확인하시고 「동의」를 눌러 주세요. 동의가 끝나야 신고에 필요한 자료를 저희가 홈택스에서 볼 수 있습니다. 업무를 마치면 수임은 해지해 드립니다.' }
];
// [2026-12-02] 「사무소」 걷기 — 세무사님 「<사무소>는 너무 촌스럽고 유치하다」 → 「권장대로 하고 커푸배하라」. 이미 운영에 들어간 초안 글도 한 번만 바꾼다(그 낱말만)
var EUM_QUICK_FIX3_ = [['저희 사무소(이음세무컨설팅 세무사 조종호)', '이음세무컨설팅(세무사 조종호)']];
// [2026-12-23 차례 3] 창구 — 자문 의뢰 안내 하나·거절 글 넷(계획서 ㉲·2-아). 이미 채운 운영에도 한 번만
var EUM_QUICK_ADD4_ = [
  { g: '공통', t: '자문 의뢰 안내', x: '자문은 netax.kr 「자문 의뢰」에서 의뢰서를 남겨 주시면, 자료를 살펴본 뒤 안내드립니다. 메뉴에서 「자문 의뢰」를 눌러 주십시오.' },
  { g: '공통', t: '거절 — 분야', x: '의뢰해 주셔서 고맙습니다. 이 일은 저희가 맡기 어려운 분야입니다. 다른 전문가와 상의해 주시기 바랍니다.' },
  { g: '공통', t: '거절 — 일정', x: '의뢰해 주셔서 고맙습니다. 지금은 일정상 새 의뢰를 받기 어렵습니다. 양해 부탁드립니다.' },
  { g: '공통', t: '거절 — 자료 먼저', x: '자료를 먼저 보내 주시면 검토하겠습니다. 가지고 계신 자료를 이 방으로 보내 주십시오.' },
  { g: '양도', t: '거절 — 양도 전 비과세', x: '양도 전 비과세 여부 판단은 맡지 않습니다. 양도 뒤 신고는 도와 드립니다.' }
];
function eumQuickRead_() {
  var p = PropertiesService.getScriptProperties();
  var list = (eumJson_(p.getProperty(EUM_QUICK_PROP_), []) || []).map(eumQuickNorm_).filter(function (x) { return x.t && x.x; });
  var seed1 = !p.getProperty(EUM_QUICK_SEED_PROP_), seed2 = !p.getProperty(EUM_QUICK_SEED_PROP_ + '_2');
  if (seed1 || seed2) {
    var have = {}; list.forEach(function (x) { have[x.g + '|' + x.t] = 1; });
    (seed1 ? EUM_QUICK_DEFAULT_ : []).concat(EUM_QUICK_ADD2_).forEach(function (d) { if (!have[d.g + '|' + d.t]) { list.push({ g: d.g, t: d.t, x: d.x, d: 1 }); have[d.g + '|' + d.t] = 1; } });
    p.setProperty(EUM_QUICK_PROP_, JSON.stringify(list)); p.setProperty(EUM_QUICK_SEED_PROP_, '1'); p.setProperty(EUM_QUICK_SEED_PROP_ + '_2', '1');
  }
  if (!p.getProperty(EUM_QUICK_SEED_PROP_ + '_3')) {
    list = list.map(function (x) { var y = x.x; EUM_QUICK_FIX3_.forEach(function (f) { y = y.split(f[0]).join(f[1]); }); return y === x.x ? x : Object.assign({}, x, { x: y }); });
    p.setProperty(EUM_QUICK_PROP_, JSON.stringify(list)); p.setProperty(EUM_QUICK_SEED_PROP_ + '_3', '1');
  }
  if (!p.getProperty(EUM_QUICK_SEED_PROP_ + '_4')) {
    var h4 = {}; list.forEach(function (x) { h4[x.g + '|' + x.t] = 1; });
    EUM_QUICK_ADD4_.forEach(function (d) { if (!h4[d.g + '|' + d.t]) list.push({ g: d.g, t: d.t, x: d.x, d: 1 }); });
    p.setProperty(EUM_QUICK_PROP_, JSON.stringify(list)); p.setProperty(EUM_QUICK_SEED_PROP_ + '_4', '1');
  }
  return list;
}

// ── 나1 서류 요청 글 — 그 사건 요청자료에서 골라 입력칸에(㉢) ──────────────
function eumReqOpen_(e) { return e && e.source === 'requested' && String(e.status || '') !== '확보됨'; }
function eumAdmDocReq_(b) {
  var rr = eumRoom_(String(b.pid || '')); if (!rr) return { success: false, error: '그 대화방을 찾지 못했습니다.' };
  var own = eumCasesOf_(rr.room.고객ID, eumCases_()).own;
  var cases = own.map(function (c) {
    var ev = Array.isArray(c.증빙목록) ? c.증빙목록 : [];
    return { id: String(c.id), name: eumCaseLabel_(c), group: eumCaseGroup_(c),
      items: ev.filter(function (e) { return e && e.source === 'requested'; }).map(function (e) { return { id: String(e.id || ''), label: String(e.label || ''), got: String(e.status || '') === '확보됨', 제안: e.제안 ? 1 : 0, 받음: e.받음 || null, 보임: eumDocsSeenIn_(e, String(b.pid)) ? 1 : 0, 냄: eumDocsArr_(e.고객냄).length ? eumDocsSentDay_(e) : '' }; }) };
  });
  return { success: true, name: String(rr.room.이름 || ''), cases: cases };
}

// ── 다2 받은 서류 ↔ 요청자료 — 읽어 낸 서류 종류가 요청자료 하나와 맞으면 「받음(이음챗 날짜)」 표시만(㉦) ─────
// 같은 서류를 부르는 다른 이름 — 한 묶음 안의 낱말이 나오면 같은 종류로 본다. 묶음에 없는 이름은 글자를 견줘(한쪽이 다른 쪽을 품고 4자 넘을 때만)
var EUM_DOC_SYN_ = [
  ['등기사항전부증명서', '등기사항증명서', '등기부등본', '등기부'], ['가족관계증명서'], ['기본증명서'], ['제적등본'], ['사망진단서', '시체검안서'],
  ['주민등록초본', '초본'], ['주민등록등본', '주민등록표등본'], ['건축물대장'], ['토지대장', '임야대장'], ['취득세'], ['감정평가서'], ['잔고증명', '잔액증명'],
  ['임대차계약서'], ['대출계약서', '여신거래약정'], ['사전통지서'], ['결정통지서', '고지서', '납부고지서'], ['과세예고통지서'], ['세무조사결과통지서', '조사결과통지'],
  ['해명안내문'], ['자료제출안내문'], ['위임장'], ['신분증', '주민등록증', '운전면허증'], ['통장거래내역', '거래내역', '계좌거래내역'], ['접수증']
];
function eumDocNorm_(s) { return String(s || '').replace(/\([^)]*\)|（[^）]*）/g, '').replace(/[^가-힣A-Za-z0-9]/g, ''); }
function eumDocKey_(s) {
  var n = eumDocNorm_(s); if (!n) return '';
  for (var i = 0; i < EUM_DOC_SYN_.length; i++) for (var j = 0; j < EUM_DOC_SYN_[i].length; j++) if (n.indexOf(EUM_DOC_SYN_[i][j]) !== -1) return '#' + i;
  return n;
}
function eumDocSame_(label, base) {
  var a = eumDocKey_(label), b = eumDocKey_(base); if (!a || !b) return false;
  if (a.charAt(0) === '#' || b.charAt(0) === '#') return a === b;
  return a.length >= 4 && b.length >= 4 && (a.indexOf(b) !== -1 || b.indexOf(a) !== -1);
}
// bases: 읽어 낸 서류 종류 이름들(eumDocBases_) · 한 종류가 아직 안 받은 요청자료 둘 이상과 맞으면(매매계약서 → 취득·양도) 자신 없어 표시하지 않는다
function eumEvMark_(caseId, bases, when) {
  if (!caseId || !bases || !bases.length) return 0;
  var c = null; eumCases_().forEach(function (x) { if (String(x.id) === String(caseId)) c = x; });
  if (!c || !Array.isArray(c.증빙목록)) return 0;
  var list = c.증빙목록.map(function (e) { return e; }), hit = 0, day = Utilities.formatDate(new Date(when || eumNow_()), 'Asia/Seoul', 'yyyy-MM-dd');
  bases.forEach(function (base) {
    var idx = []; list.forEach(function (e, i) { if (eumReqOpen_(e) && !e.받음 && eumDocSame_(e.label, base)) idx.push(i); });
    if (idx.length !== 1) return;
    list[idx[0]] = Object.assign({}, list[idx[0]], { 받음: { via: '이음챗', at: day, doc: String(base).slice(0, 40) } }); hit++;
  });
  if (!hit) return 0;
  var wb = typeof WORK_WRITE_BY_ !== 'undefined' ? WORK_WRITE_BY_ : null;
  try { if (wb !== null) WORK_WRITE_BY_ = 'GAS'; work_updateCase({ id: c.id, 증빙목록: list }); } finally { if (wb !== null) WORK_WRITE_BY_ = wb; }
  return hit;
}

// ── 다3 답 못 한 글 — 낮(8~21시)에 온 고객 글에 3시간 답이 없으면 텔레그램 한 번, 밤에 온 글은 아침 브리핑에만(㉧) ─────
var EUM_WAIT_HOURS_ = 3;
function eumDayHour_(t) { var h = Number(Utilities.formatDate(new Date(Number(t)), 'Asia/Seoul', 'H')); return h >= 8 && h < 21; }
function eumWaitDue_(m, now) { return !!(m.wait && !m.waitTold && eumDayHour_(m.wait) && eumDayHour_(now) && now - Number(m.wait) >= EUM_WAIT_HOURS_ * 3600000); }
function eumWaitAgo_(t, now) { var h = Math.floor((now - Number(t)) / 3600000); return h >= 24 ? Math.floor(h / 24) + '일' : h >= 1 ? h + '시간' : Math.max(1, Math.floor((now - Number(t)) / 60000)) + '분'; }
function eumTickWait_(pid) {
  var x = eumRoom_(pid); if (!x) return false;
  var m = eumRoomMemo_(x.room), now = eumNow_(); if (!eumWaitDue_(m, now)) return false;
  // [2026-12-17 봇 글 줄이기 ④] 고객의 마지막 말이 짧은 대답·인사(「넵」「감사합니다」「반가워~~」)면 답할 필요가 없다 — 알리지 않고 기다림만 접는다
  if (m.last && m.last.w === 'c' && eumAckOnly_(m.last.t)) { withLockStrict_(5000, function () { var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room); if (mm.wait) { mm.waitTold = now; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); } }); return false; }
  var own = eumCasesOf_(x.room.고객ID).own;
  var line = '⏰ 이음챗 ' + x.room.이름 + ' (' + eumRoomTag_(x.room, own) + ') — 고객 글에 ' + eumWaitAgo_(m.wait, now) + '째 답이 없습니다' + (m.last && m.last.w === 'c' ? '\n「' + String(m.last.t || '').slice(0, 60) + '」' : '');
  var sent = false;
  if (typeof tg_ready_ === 'function' && tg_ready_()) { var r = tg_send_(line, { bot: 'eum', topic: 'work', buttons: [[eumOpenBtn_(x.room, own)]] }); sent = !!(r && r.ok); } // [2026-12-17] 이음챗 봇으로
  if (!sent) { try { notifyOwner_('normal', line.replace(/\n/g, ' '), own.length === 1 ? String(own[0].id) : ''); } catch (e) {} }
  withLockStrict_(5000, function () { var y = eumRoom_(pid); if (!y) return; var mm = eumRoomMemo_(y.room); if (mm.wait) { mm.waitTold = now; y.room.메모 = JSON.stringify(mm); eumPut_(y.sh, EUM_RH_, y.room); } });
  return true;
}
// 답할 필요 없는 짧은 대답·인사인가(12자 안 — 네·넵·감사·알겠·안녕·반가·좋아요·ㅎㅎ 등만, 물음표가 있으면 아님)
function eumAckOnly_(t) {
  var s = String(t || '').replace(/[\s~!.^ㅎㅋ♡❤😊🙏👍]+/g, '');
  if (!s || s.length > 12 || /[?？]/.test(String(t || ''))) return !s;
  return /^(네|넵|넹|예|응|ㅇㅇ|ㅇㅋ|오케이|ok|알겠습니다|알겠어요|알았습니다|알았어요|감사합니다|감사해요|감사드립니다|고맙습니다|고마워요|수고하세요|수고하셨습니다|안녕하세요|안녕허세요|안녕하십니까|반가워|반갑습니다|좋아요|좋습니다|넵감사합니다|네감사합니다|네알겠습니다|확인했습니다|확인감사합니다)$/i.test(s);
}
// 세무사님이 「답 안 해도 됨」을 누르심 — 기다림 표시만 걷는다(고객에게는 아무것도 안 나감)
function eumAdmNoReply_(b) {
  var pid = String(b.pid || '');
  withLockStrict_(5000, function () { var x = eumRoom_(pid); if (!x) return; var m = eumRoomMemo_(x.room); delete m.wait; delete m.waitTold; x.room.메모 = JSON.stringify(m); eumPut_(x.sh, EUM_RH_, x.room); });
  return { success: true };
}
// 아침 브리핑 한 줄 — 답 기다리는 방(사람 이름·지난 시간)
function eumBriefLine_() {
  var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_();
  var w = R.rows.map(function (r) { var m = eumRoomMemo_(r); return m.wait ? { n: String(r.이름 || ''), t: Number(m.wait) } : null; }).filter(Boolean).sort(function (a, b) { return a.t - b.t; });
  if (!w.length) return null;
  return { n: w.length, text: '· 💬 이음챗 답 기다리는 방 ' + w.length + ': ' + w.slice(0, 6).map(function (x) { return x.n + '(' + eumWaitAgo_(x.t, now) + ')'; }).join(', ') + (w.length > 6 ? ' 외 ' + (w.length - 6) : '') };
}

// ── 다4 대화를 사건 기록으로 — 처리일지(GAS 0원)·의뢰서 상담기록(넥스가 쓴 요약, 세무사님 [실행]) ─────
function eumMsgLine_(m, room) {
  var who = m.누가 === 'c' ? String(room.이름 || '고객') : m.누가 === 't' ? '세무사' : '';
  var fs = eumJson_(m.파일, []), files = fs.length ? '📎 ' + fs.map(function (f) { return String(f.nm || f.name || '파일'); }).slice(0, 4).join(', ') + (fs.length > 4 ? ' 외 ' + (fs.length - 4) : '') : '';
  var t = String(m.글 || '').replace(/\s+/g, ' ').trim();
  return '[이음챗] ' + eumHm_(m.때) + ' ' + who + ': ' + [t, files].filter(Boolean).join(' ');
}
// [2026-12-02 세무사님 「파일은 이렇게 관리가 되는데, 채팅내용은 자동으로 관리가 되지 않는 문제가 있구나」 → 「권장대로 고치고 커푸배하라」]
//  처리일지에 저절로 남긴다(예전 사건 화면 「처리일지에 남기기」 단추를 대신 — 단추는 걷음). 5분마다(eumCaseTick_), GAS만·0원.
//  대화 한 덩어리 = 30분 동안 글이 없으면 끝 → 그 덩어리를 처리일지 한 줄(앞 500자, 전문은 이음챗 방)로. 남긴 글은 표시 칸에 「|lg」.
//  예전 단추로 남긴 것(방 메모 logged[사건ID] 시각까지)은 다시 남기지 않는다. 사건 표시가 붙은 글만(사건 없는 글은 사건에 이을 때 표시가 붙은 뒤 남김).
var EUM_LOG_QUIET_ = 30 * 60000, EUM_LOG_LINE_ = 500, EUM_LOG_MAX_ = 60;
function eumLogChunkText_(list, room) {
  var who = function (m) { return m.누가 === 'c' ? String(room.이름 || '고객') : '세무사'; };
  var parts = list.map(function (m) {
    var fs = eumJson_(m.파일, []), files = fs.length ? '📎 ' + String(fs[0].nm || fs[0].name || '파일') + (fs.length > 1 ? ' 외 ' + (fs.length - 1) + '개' : '') : '';
    return who(m) + ': ' + [String(m.글 || '').replace(/\s+/g, ' ').trim(), files].filter(Boolean).join(' ');
  });
  var a = Number(list[0].때), z = Number(list[list.length - 1].때);
  var head = '[이음챗 ' + eumHm_(a) + (z - a >= 60000 ? '~' + eumHm_(z).slice(-5) : '') + '] ';
  var t = head + parts.join(' / ');
  return t.length > EUM_LOG_LINE_ ? t.slice(0, EUM_LOG_LINE_ - 16) + '…(나머지는 이음챗 방)' : t;
}
function eumLogTick_(all, M) {
  all = all || eumCases_(); M = M || eumRows_(EUM_M_, EUM_MH_);
  var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(), byCase = {}, lines = 0;
  R.rows.forEach(function (r) {
    if (!r.고객ID) return;
    var own = eumCasesOf_(r.고객ID, all).own, ids = own.map(function (c) { return String(c.id); }); if (!ids.length) return;
    var logged = eumRoomMemo_(r).logged || {};
    var mine = M.rows.filter(function (m) {
      var cid = String(m.사건ID || ''), mk = String(m.표시 || '');
      return m.pid === r.pid && m.누가 !== 's' && cid && ids.indexOf(cid) !== -1 && mk.indexOf('|lg') === -1 && mk.indexOf('|hid') === -1 && !/^fast/.test(mk) && Number(m.때) > Number(logged[cid] || 0);
    }).sort(function (a, b) { return Number(a.때) - Number(b.때); });
    ids.forEach(function (cid) {
      var xs = mine.filter(function (m) { return String(m.사건ID) === cid; }), chunk = [];
      var flush = function (done) { if (chunk.length && done) (byCase[cid] = byCase[cid] || []).push({ room: r, list: chunk }); chunk = []; };
      xs.forEach(function (m) { if (chunk.length && Number(m.때) - Number(chunk[chunk.length - 1].때) > EUM_LOG_QUIET_) flush(true); chunk.push(m); });
      if (chunk.length) flush(now - Number(chunk[chunk.length - 1].때) > EUM_LOG_QUIET_); // 아직 이어지는 대화는 다음 차례에
    });
  });
  var marked = [];
  Object.keys(byCase).forEach(function (cid) {
    if (lines >= EUM_LOG_MAX_) return;
    var c = null; all.forEach(function (x) { if (String(x.id) === cid) c = x; }); if (!c) return;
    var chunks = byCase[cid].sort(function (a, b) { return Number(a.list[0].때) - Number(b.list[0].때); }).slice(0, EUM_LOG_MAX_ - lines);
    var add = chunks.map(function (k, i) { return { id: 'log_eum_' + now + '_' + cid + '_' + i, date: Utilities.formatDate(new Date(Number(k.list[0].때)), 'Asia/Seoul', 'yyyy-MM-dd'), text: eumLogChunkText_(k.list, k.room), dueDate: '' }; });
    var up = null; try { up = work_updateCase({ id: c.id, 작업일지: (Array.isArray(c.작업일지) ? c.작업일지 : []).concat(add) }); } catch (e) { up = { success: false }; }
    if (up && up.success === false) return; // 못 적었으면 표시도 안 남긴다(다음 차례에 다시)
    if (up && up.case && Array.isArray(up.case.작업일지)) c.작업일지 = up.case.작업일지; else c.작업일지 = (Array.isArray(c.작업일지) ? c.작업일지 : []).concat(add);
    lines += add.length;
    chunks.forEach(function (k) { k.list.forEach(function (m) { marked.push(m.mid); }); });
  });
  if (marked.length) withLockStrict_(15000, function () {
    var M2 = eumRows_(EUM_M_, EUM_MH_);
    M2.rows.forEach(function (m) { if (marked.indexOf(m.mid) !== -1 && String(m.표시 || '').indexOf('|lg') === -1) { m.표시 = String(m.표시 || '') + '|lg'; eumPut_(M2.sh, EUM_MH_, m); } });
  });
  return { lines: lines, msgs: marked.length };
}
// [2026-12-02] 넥스 사건 대화에 붙이는 한 줄 — 이 사건 고객의 이음챗 대화가 있으면 글 수·마지막·넥스가 지난번 읽은 뒤 새 글(Code.js buildContextSystemPrompt).
//  전문은 싣지 않는다(대화마다 짐이 늘지 않게) — 넥스가 job_lookup eumchat으로 읽는다(읽으면 그 시각을 방 메모 nexAt에 남김).
function eumCaseRooms_(caseId, all) {
  return eumRows_(EUM_R_, EUM_RH_).rows.filter(function (r) { return r.고객ID && eumCasesOf_(r.고객ID, all).own.some(function (c) { return String(c.id) === String(caseId); }); });
}
function eumMsgOfCase_(m, caseId, roomOwnN) { return m.누가 !== 's' && !eumHid_(m) && (String(m.사건ID || '') === String(caseId) || (!String(m.사건ID || '') && roomOwnN === 1)); }
function eumNexCaseHint_(caseId) {
  if (!caseId) return '';
  var all = eumCases_(), rooms = eumCaseRooms_(caseId, all); if (!rooms.length) return '';
  var M = eumRows_(EUM_M_, EUM_MH_), n = 0, fresh = 0, last = null, everRead = false;
  rooms.forEach(function (r) {
    var ownN = eumCasesOf_(r.고객ID, all).own.length, mm = eumRoomMemo_(r), seen = Number((mm.nexAt || {})[caseId] || (mm.nexAt || {})['*'] || 0);
    if (seen) everRead = true;
    M.rows.forEach(function (m) {
      if (m.pid !== r.pid || !eumMsgOfCase_(m, caseId, ownN)) return;
      n++; if (Number(m.때) > seen) fresh++;
      if (!last || Number(m.때) > Number(last.m.때)) last = { m: m, r: r };
    });
  });
  if (!n) return '';
  var who = last.m.누가 === 'c' ? String(last.r.이름 || '고객') : '세무사님';
  return '[이음챗] 이 사건 고객 대화방(' + rooms.map(function (r) { return String(r.이름 || ''); }).join('·') + ') — 글 ' + n + '개 · 마지막 ' + eumHm_(last.m.때) + '(' + who + ')'
    + (everRead ? (fresh ? ' · 네가 지난번 읽은 뒤 새 글 ' + fresh + '개' : ' · 지난번 읽은 뒤 새 글 없음') : ' · 아직 읽지 않음')
    + '. 일을 시작할 때와 새 글이 있을 때 job_lookup kind=eumchat caseId=' + caseId + '로 읽고, 고객이 말한 사실(취득일·금액·세대·출국 등)은 case_ledger do=set에 from=eum·quote=고객 글 그대로(4자 이상)로 넣는다(고객 진술 — 잠정, 받을 서류로 확인).';
}
// [2026-12-22 왼쪽 위아래 — 세무사님 「사건이 없거나 이음챗이 없으면 그 창을 최소한으로 하여 1줄로 왜 없는지 알려주면 되지 않나?」·「어느 경우든 넥스창은 연결되어야 한다」]
//  사건 없는 방(새 문의·이을 사건 없음)의 넥스 「사람 대화」 — 그분이 누구인지·대화가 얼마나 있는지·받아 둔 파일 자리를 한 줄로(0원)
function eumNexPersonHint_(pid) {
  pid = String(pid || ''); if (!pid) return '';
  var R = eumRows_(EUM_R_, EUM_RH_), r = R.rows.filter(function (x) { return x.pid === pid; })[0]; if (!r) return '';
  var all = eumCases_(), cs = r.고객ID ? eumCasesOf_(r.고객ID, all) : { own: [] };
  var M = eumRows_(EUM_M_, EUM_MH_), n = 0, cn = 0, last = null;
  M.rows.forEach(function (m) { if (m.pid !== pid || eumHid_(m)) return; n++; if (m.누가 === 'c') cn++; if (!last || Number(m.때) > Number(last.때)) last = m; });
  var nm = String(r.이름 || '이름 없음');
  return '[이 대화의 이음챗 고객] 「' + nm + '」 님 대화방(pid ' + pid + ') — ' + (!r.고객ID ? '고객관리와 이어지지 않은 새 문의 방' : '고객관리 고객(고객ID ' + r.고객ID + ')·진행 사건 ' + cs.own.length + '건')
    + ' · 글 ' + n + '개(고객 ' + cn + ')' + (last ? ' · 마지막 ' + eumHm_(last.때) + '(' + (last.누가 === 'c' ? '고객' : '세무사님') + ')' : '')
    + '. 아직 이 대화와 이어진 사건이 없다 — 이 분 일은 job_lookup kind=eumchat pid=' + pid + '로 대화 원문·받은 파일(「1 상담사건/이음챗/' + nm + '_…」에 받아 둠)을 읽고 답한다. 사건을 만들자고 하시면 세무사님이 방 위 「사건 만들기」로 만드신다 — 그러면 이 대화는 그 사건 대화 앞에 저절로 이어진다.';
}
// [2026-12-02 세무사님 「권장대로 고치고 커푸배하라」] 장부 근거 「이음챗 고객 글」 — 넥스가 적은 문구가 이 사건 고객의 이음챗 글에 그대로 있는지(GAS·0원). CaseLedger.js ledgerNexGate_가 부른다.
function eumQuoteCheck_(caseId, quote) {
  var q = String(quote || '').replace(/\s+/g, '');
  if (q.length < 4) return { ok: false, why: '이음챗 근거 문구(quote)가 없거나 4자 미만 — 고객 글을 그대로 4자 이상 붙여 다시' };
  var all = eumCases_(), rooms = eumCaseRooms_(caseId, all); if (!rooms.length) return { ok: false, why: '이 사건에 이어진 이음챗 대화방이 없음' };
  var M = eumRows_(EUM_M_, EUM_MH_), hit = null;
  rooms.forEach(function (r) {
    var ownN = eumCasesOf_(r.고객ID, all).own.length;
    M.rows.forEach(function (m) { if (!hit && m.pid === r.pid && m.누가 === 'c' && eumMsgOfCase_(m, caseId, ownN) && String(m.글 || '').replace(/\s+/g, '').indexOf(q) !== -1) hit = { m: m, r: r }; });
  });
  return hit ? { ok: true, why: '이음챗 고객 글(' + String(hit.r.이름 || '고객') + ' ' + eumHm_(hit.m.때) + ') — 고객 진술(잠정, 서류로 확인할 것)' }
    : { ok: false, why: '그 문구가 이 사건 고객의 이음챗 글에 없음 — 고객 글을 그대로(4자 이상) 붙여 다시. 서류로 확인한 값이면 file·quote로' };
}
function eumNexRead_(pids, caseId) { // 넥스가 이음챗을 읽은 시각 — 다음 한 줄의 「새 글」을 셀 잣대
  try { withLockStrict_(5000, function () { var R = eumRows_(EUM_R_, EUM_RH_), now = eumNow_(); R.rows.forEach(function (r) { if (pids.indexOf(r.pid) === -1) return; var mm = eumRoomMemo_(r); mm.nexAt = mm.nexAt || {}; mm.nexAt[caseId || '*'] = now; r.메모 = JSON.stringify(mm); eumPut_(R.sh, EUM_RH_, r); }); }); } catch (e) {}
}
// 넥스가 쓴 상담 요약을 그 사건 의뢰서 맨 앞 「## 상담기록(날짜 · 이음챗)」으로 — 상담 녹음 요약(consult_prependToRequest_)과 같은 모양. 넥스 카드 eum_summary의 [실행]
function eumAdmSummary_(b) {
  var caseId = String(b.caseId || ''), text = String(b.summary || '').replace(/\r/g, '').trim().slice(0, 6000);
  if (!text) return { success: false, error: '남길 요약이 없습니다.' };
  var c = null; eumCases_().forEach(function (x) { if (String(x.id) === caseId) c = x; });
  if (!c) return { success: false, error: '사건을 찾지 못했습니다.' };
  if (!c.폴더ID) return { success: false, error: '이 사건에는 폴더가 없어 의뢰서에 남길 수 없습니다.' };
  var folder = DriveApp.getFolderById(String(c.폴더ID)), target = null, tUpd = 0, it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (/^의뢰서_.*\.md$/i.test(f.getName())) { var u = f.getLastUpdated().getTime(); if (!target || u > tUpd) { target = f; tUpd = u; } } }
  var when = Utilities.formatDate(new Date(eumNow_()), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var entry = '## 상담기록 (' + when + ' · 이음챗' + (b.range ? ' ' + String(b.range).slice(0, 40) : '') + ')\n\n' + text.replace(/^(#{1,2}) /gm, '### ') + '\n\n- 원문: 이음챗 대화방(넥스시스템 💬 이음챗)\n';
  if (target) { target.setContent(entry + '\n---\n\n' + target.getBlob().getDataAsString('UTF-8')); return { success: true, file: target.getName(), message: '의뢰서(' + target.getName() + ') 맨 앞에 남겼습니다' }; }
  var name = '의뢰서_상담_' + String(c.고객명 || c.사건명 || '').trim() + '.md';
  folder.createFile(Utilities.newBlob(entry, 'text/markdown', name));
  return { success: true, file: name, message: '의뢰서가 없어 새 파일(' + name + ')을 만들어 남겼습니다' };
}

// ── 다1 넥스가 이음챗을 읽게 — job_lookup kind=eumchat(읽기 전용, 토큰 0). 보내기 길은 넥스에게 없다(㉥) ─────
function eumNexLookup_(input) {
  input = input || {};
  var R = eumRows_(EUM_R_, EUM_RH_), all = eumCases_(), now = eumNow_();
  var brief = function (r) { var m = eumRoomMemo_(r), own = eumCasesOf_(r.고객ID, all).own; return { pid: r.pid, 이름: String(r.이름 || ''), 사건: own.map(function (c) { return { id: String(c.id), 이름: eumCaseLabel_(c) }; }), 새문의: !r.고객ID, 마지막: r.마지막때 ? eumHm_(r.마지막때) : '', 안읽음: Number(r.세무사안읽음 || 0), 답기다림: m.wait ? eumWaitAgo_(m.wait, now) : '', 고객아직안들어옴: m.pre ? 1 : 0 }; };
  var pick = R.rows;
  if (input.pid) pick = R.rows.filter(function (r) { return r.pid === String(input.pid); });
  else if (input.caseId) pick = R.rows.filter(function (r) { return r.고객ID && eumCasesOf_(r.고객ID, all).own.some(function (c) { return String(c.id) === String(input.caseId); }); });
  else if (input.search) { var k = eumNameKey_(input.search); pick = R.rows.filter(function (r) { return eumNameKey_(r.이름).indexOf(k) !== -1; }); }
  else return { 방: R.rows.sort(function (a, b) { return Number(b.마지막때 || 0) - Number(a.마지막때 || 0); }).slice(0, 30).map(brief), 안내: '한 분의 대화를 보려면 pid·caseId·search(이름) 중 하나를 주어 다시 부른다.' };
  if (!pick.length) return { 방: [], 안내: '그 조건의 이음챗 대화방이 없습니다.' };
  var M = eumRows_(EUM_M_, EUM_MH_), max = Math.min(Number(input.max) || 40, 120);
  var rooms = pick.slice(0, 5).map(function (r) {
    var msgs = M.rows.filter(function (m) { return m.pid === r.pid && !eumHid_(m); }) // [2026-12-17] 세무사님이 숨기신 고객 글은 넥스에게도 안 보인다
     .sort(function (a, b) { return Number(a.때) - Number(b.때); }).slice(-max);
    var o = brief(r);
    o.대화 = msgs.map(function (m) { var fs = eumJson_(m.파일, []); return { 때: eumHm_(m.때), 누가: m.누가 === 'c' ? '고객' : m.누가 === 't' ? '세무사님' : '받은 파일 확인 글(저절로)', 글: String(m.글 || '').slice(0, 1500), 파일: fs.map(function (f) { return String(f.nm || f.name || ''); }), 사건ID: String(m.사건ID || '') }; });
    return o;
  });
  eumNexRead_(pick.slice(0, 5).map(function (r) { return r.pid; }), input.caseId ? String(input.caseId) : ''); // [2026-12-02] 넥스 사건 대화 한 줄의 「새 글」 잣대
  var out = { 방: rooms, 안내: '읽기 전용이다. 고객에게 보내는 길은 너에게 없다 — 세무사님이 보내신다. 답 초안을 써 달라시면 job_propose_action eum_draft{pid, text}(그 방 입력칸에 넣기만, 보내기는 세무사님). 상담 요약으로 정리해 달라시면 eum_summary{caseId, summary, range}(의뢰서 맨 앞 상담기록 — 세무사님 [실행]). 서류를 요청하는 글은 job_lookup checklist로 요청자료를 보고 쓴다. 대화 원문의 사실은 서류와 다르면 그 사실만 말씀드린다. 고객이 말한 사실을 장부에 넣을 때는 case_ledger do=set에 from=eum·quote=고객 글 그대로(4자 이상) — 고객 진술(잠정)로 받고, 받을 서류로 확인한다(file에 「이음챗」을 적지 않는다).' };
  return JSON.parse(typeof cxMask_ === 'function' ? cxMask_(JSON.stringify(out)) : JSON.stringify(out));
}
