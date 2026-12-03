// [2026-12-03] 기장 A 자·차·카 — 계획서 5-2절(총괄관리자/_기록/기장조정_위하고_계획서_20261203.html, 세무사님 「권장대로, 커푸배」 → 「계속」)
//  자 사업자의 일생 — 창업(사업자등록·창업 감면 판정) → 등록사항 변경 → 휴업·폐업(폐업 부가세 확정신고·지급명세서·폐업한 해 종소세)을 진행판 줄로
//  차 민원증명·금융기관 제출 묶음 — 용도별 묶음표(장부 시트 탭 「증명 묶음표」, 세무사님이 고쳐 쓰심) → 진행판 한 줄 → 거래처 폴더에 받은 증명을 묶어 이음챗으로(보내기는 세무사님)
//  카 세무서 자료요구(환급 뒤 해명 등) — 받은 날·기한·낼 자료를 진행판 한 줄로. 업무유형 「해명자료」·서식 해명자료_부가/소득/법인과 같은 일
//  기한·근거 조문은 2026-12-03 업무관리자/법령 읽기용 원문으로 확인:
//   부가가치세법 §8①(사업 개시일부터 20일 이내 사업자등록 신청, 개시 전에도 가능) · §8⑧(휴업·폐업·등록사항 변경은 지체 없이 신고)
//   §5③(폐업 과세기간 = 개시일~폐업일) · §49①(폐업하면 폐업일이 속한 달의 다음 달 25일까지 확정신고) · §67①(간이과세자도 같음)
//   §10⑥(폐업 때 남은 자기생산·취득재화는 자기에게 공급한 것으로 봄) · §10⑨2호(사업 양도는 재화의 공급이 아님 — 요건은 시행령)
//   소득세법 §164①(지급명세서 — 휴업·폐업일이 속하는 달의 다음다음 달 말일, 일용근로는 다음 달 말일) · §70①·§70의2②(종소세 5월·성실 6월)
//   조특법 §6(창업중소기업 세액감면 — 판정 묶음 「창업감면」 JudgeMore.js judgeStartupReduction_)
//  증명 묶음표의 「신용보증기금 기한연장」은 기장 거래처 폴더에 받아 둔 신보 안내문(2025-12) 그대로,
//  은행 대출·입찰·정부지원은 기관 안내문이 아직 없어 「후보」로만 둔다(세무사님이 기관 안내문을 받으면 탭에서 고치심) — 지어내지 않음.

var BKX_KINDS_ = ['민원증명', '세무서 자료요구', '창업', '휴업', '폐업', '등록사항 변경'];
var BKCERT_HEAD_ = ['묶음', '증명·서류', '언제(조건)', '누가 떼나', '파일 찾는 말', '출처'];
var BKCERT_KEYS_ = ['bundle', 'cert', 'when', 'who', 'find', 'src'];
var BKCERT_SRC_SB_ = '신보 안내문(정기-기장대행 거래처 폴더 「신용보증기금 요구자료」 2025-12)';
var BKCERT_SRC_CAND_ = '후보 — 기관 안내문을 받으면 이 탭에서 고치세요';
var BKCERT_SEED_ = [
  ['보증기관(신용보증기금 기한연장)', '법인등기사항전부증명서', '법인일 때', '고객(인터넷등기소)', '등기', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '주주명부(주주현황)', '법인일 때', '세무사(장부)', '주주', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '당기 비교식 재무제표(표준재무제표증명)', '', '세무사(홈택스)', '재무제표|재무상태표|손익계산서', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '최근 2개년 부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '사업자등록증 사본·임대차계약서 사본', '사업장이 바뀌었을 때', '고객', '사업자등록|임대차', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '주민등록등본·임대차계약서 사본', '사는 집이 바뀌었을 때', '고객', '등본|주민등록', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '국세 납세증명서', '보증 이용 금액 합계 3억원 초과일 때', '세무사(홈택스)', '납세증명', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '4대보험 완납증명서', '보증 이용 금액 합계 3억원 초과일 때', '고객 또는 세무사(사회보험)', '완납', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '법인 인감증명서·인감도장', '법인 — 인감을 바꿨거나 갱신 보증일 때', '고객', '인감', BKCERT_SRC_SB_],
  ['보증기관(신용보증기금 기한연장)', '대표 신분증', '본인 확인', '고객', '신분증', BKCERT_SRC_SB_],
  ['은행 대출', '부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_CAND_],
  ['은행 대출', '표준재무제표증명(법인·복식부기) 또는 소득금액증명(개인)', '', '세무사(홈택스)', '재무제표|소득금액증명', BKCERT_SRC_CAND_],
  ['은행 대출', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['은행 대출', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['입찰·조달', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['입찰·조달', '지방세 납세증명서', '', '고객(위택스·주민센터)', '지방세', BKCERT_SRC_CAND_],
  ['입찰·조달', '4대보험 완납증명서', '', '고객 또는 세무사(사회보험)', '완납', BKCERT_SRC_CAND_],
  ['입찰·조달', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['정부지원사업', '사업자등록증명', '', '세무사(홈택스)', '사업자등록', BKCERT_SRC_CAND_],
  ['정부지원사업', '부가가치세 과세표준증명', '', '세무사(홈택스)', '과세표준증명', BKCERT_SRC_CAND_],
  ['정부지원사업', '국세 납세증명서', '', '세무사(홈택스)', '납세증명', BKCERT_SRC_CAND_],
  ['정부지원사업', '지방세 납세증명서', '', '고객(위택스·주민센터)', '지방세', BKCERT_SRC_CAND_]
];

// ---- 증명 묶음표 탭 ----
function bkcert_tab_(book) {
  var sh = bk_tab_(book.ss, '증명 묶음표', BKCERT_HEAD_, [210, 260, 220, 150, 170, 330]);
  if (sh.getLastRow() < 2) sh.getRange(2, 1, BKCERT_SEED_.length, BKCERT_HEAD_.length).setNumberFormat('@').setValues(BKCERT_SEED_);
  return sh;
}
function bkcert_rows_(book) { return bk_readTab_(bkcert_tab_(book), BKCERT_KEYS_).filter(function (x) { return x.bundle && x.cert; }); }
function bkcert_bundles_(book) {
  var out = [], idx = {};
  bkcert_rows_(book).forEach(function (x) { if (idx[x.bundle] == null) { idx[x.bundle] = out.length; out.push({ name: x.bundle, items: [] }); } out[idx[x.bundle]].items.push({ cert: x.cert, when: x.when, who: x.who, find: x.find, src: x.src }); });
  out.forEach(function (b) { b.candidate = b.items.every(function (i) { return /^후보/.test(i.src); }); });
  return out;
}
function bkcert_list_(body) { var book = bk_book_(), gid = ''; try { gid = '#gid=' + bkcert_tab_(book).getSheetId(); } catch (e) { gid = ''; } return { ok: true, bundles: bkcert_bundles_(book), url: book.url + gid }; }

// 고객 이음챗 글에서 「○○ 제출용」 같은 말 → 묶음 이름(0원, 글자만 봄). 봇 알림에 한 줄 덧붙일 때만 씀 — 고객에게 저절로 나가는 말 없음
function bkcert_guess_(text) {
  var t = String(text || '');
  if (!/제출|서류|증명|떼|발급|필요/.test(t)) return '';
  if (/신용보증|신보|기술보증|기보|보증\s*(기한|연장|갱신)|신용보증재단|보증재단/.test(t)) return '보증기관(신용보증기금 기한연장)';
  if (/입찰|조달|나라장터|적격\s*심사/.test(t)) return '입찰·조달';
  if (/지원\s*사업|정책\s*자금|바우처|소상공인|중진공|지원금/.test(t)) return '정부지원사업';
  if (/대출|은행|여신|기한\s*연장/.test(t)) return '은행 대출';
  return '';
}

// ---- 날짜 ----
function bkx_add_(ymd, days) { var p = String(ymd).split('-'); return bkcal_ymd_(+p[0], +p[1], +p[2] + days); }
function bkx_nextM25_(ymd) { var p = String(ymd).split('-'); return bkcal_ymd_(+p[0], +p[1] + 1, 25); }
function bkx_okDate_(v) { var s = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }

// 종류마다 만들 줄 — { items:[{tax, period, raw, roll, basis, memo}], notes } 또는 { error }
function bkx_items_(kind, o, b, book) {
  var items = [], notes = [], today = bk_today_(), d = bkx_okDate_(b.date);
  var indiv = (o.entity || '개인사업자') === '개인사업자', simple = /간이/.test(o.vatType || ''), exempt = /면세/.test(o.vatType || '');
  var staff = parseInt(String(o.staff || '').replace(/\D/g, ''), 10) || 0;
  function add(tax, period, raw, basis, memo, roll) { items.push({ tax: tax, period: period, raw: raw, basis: basis, memo: memo || '', roll: roll !== false }); }
  if (kind === '민원증명') {
    var name = bk_str_(b.bundle, 80); if (!name) return { error: '어느 묶음인지 고르세요' };
    var bd = bkcert_bundles_(book).filter(function (x) { return x.name === name; })[0];
    if (!bd) return { error: '증명 묶음표에 「' + name + '」이 없습니다' };
    var due = bkx_okDate_(b.due) || bkx_add_(today, 7);
    var corp = !indiv;
    var list = bd.items.filter(function (i) { return corp || !/^법인/.test(i.when); }).map(function (i) { return i.cert + (i.when ? '(' + i.when + ')' : ''); });
    add('민원증명 — ' + name, '요청 ' + (d || today), due, (bkx_okDate_(b.due) ? '고객이 기관에 낼 날' : '낼 날을 안 적어 1주 뒤로 잡음') + ' · 묶음표 출처: ' + (bd.candidate ? BKCERT_SRC_CAND_ : bd.items[0].src),
      '필요: ' + list.join(' · ') + (b.memo ? ' / ' + bk_str_(b.memo, 300) : ''), false);
    if (bd.candidate) notes.push('「' + name + '」 묶음은 기관 안내문을 받기 전 후보입니다 — 안내문을 받으면 장부 시트 「증명 묶음표」 탭에서 고치세요');
  } else if (kind === '세무서 자료요구') {
    var what = bk_str_(b.what, 80); if (!what) return { error: '무엇에 대한 요구인지(예: 2026년 1기 부가세 환급) 적으세요' };
    var due2 = bkx_okDate_(b.due); if (!due2) return { error: '세무서 안내문의 제출 기한을 적으세요' };
    add('세무서 자료요구 — ' + what, '받음 ' + (d || today), due2, '세무서 안내문 기한(법정 기한 아님) · 업무유형 「해명자료」 · 서식 해명자료_부가/소득/법인',
      (b.need ? '낼 자료: ' + bk_str_(b.need, 600) : '낼 자료: 안내문을 보고 적으세요') + ' · 통장 합치기·매입 대조는 금융거래·위하고 엑셀 그대로', false);
  } else if (kind === '창업') {
    if (!d) return { error: '사업 개시일(법인은 설립등기일)을 적으세요' };
    add('사업자등록 신청', '창업 ' + d, bkx_add_(d, 20), '부가가치세법 §8①(사업 개시일부터 20일 이내 — 개시 전에도 신청 가능) · 관청 서식 사업자등록신청서(개인)·법인설립신고및사업자등록신청서');
    add('창업중소기업 감면 판정', '창업 ' + d, d, '조특법 §6 — 진행판 「판정」 또는 넥스 판정 묶음 「창업감면」 · 감면은 과세표준신고 때 세액감면신청서(조특령 §5㉖)', '', false);
    notes.push('창업 감면은 업종(§6③)·지역·대표자 나이로 정해집니다 — 「판정」 단추로 보세요');
  } else if (kind === '휴업') {
    if (!d) return { error: '휴업일을 적으세요' };
    add('휴업 신고', '휴업 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 휴업폐업신고서', b.memo ? bk_str_(b.memo, 300) : '', false);
  } else if (kind === '등록사항 변경') {
    if (!d) return { error: '바뀐 날을 적으세요' };
    add('등록사항 변경 신고', '변경 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 사업자등록정정신고서', '바뀐 것: ' + (bk_str_(b.what, 200) || '적지 않음'), false);
  } else if (kind === '폐업') {
    if (!d) return { error: '폐업일을 적으세요' };
    var transfer = b.transfer === true || b.transfer === 'true';
    add('폐업 신고', '폐업 ' + d, d, '부가가치세법 §8⑧(지체 없이 신고) · 관청 서식 휴업폐업신고서', transfer ? '사업 양도 — 양수인 사업자등록·포괄양수도 계약서' : '', false);
    if (!exempt) add('부가가치세 확정신고(폐업' + (simple ? ', 간이' : '') + ')', '폐업 ' + d, bkx_nextM25_(d),
      (simple ? '부가가치세법 §67①' : '부가가치세법 §49①') + '(폐업일이 속한 달의 다음 달 25일) · 과세기간은 개시일~폐업일(§5③)',
      '남은 재화는 자기에게 공급한 것으로 봄(§10⑥ — 잔존재화)' + (transfer ? ' · 사업 양도로 넘긴 것은 재화의 공급이 아님(§10⑨2호 — 요건은 부가가치세법 시행령 [확인 필요])' : ''));
    else notes.push('면세사업자 — 폐업 때 사업장현황신고 기한은 이 묶음에 아직 없음 [확인 필요: 소득세법 §78]');
    if (staff > 0 || /매월|반기/.test(o.whtCycle || '')) add('지급명세서 제출(폐업)', '폐업 ' + d, bkcal_eom_(+d.slice(0, 4), +d.slice(5, 7) + 2), '소득세법 §164①(휴업·폐업일이 속하는 달의 다음다음 달 말일)', '일용근로자 지급명세서는 폐업일이 속하는 달의 다음 달 말일(§164① 단서)');
    if (indiv) {
      var Y = +d.slice(0, 4), seong = /성실/.test(o.incomeFiling || '');
      add('종합소득세 확정신고(+개인지방소득세)', Y + '년 귀속', (Y + 1) + (seong ? '-06-30' : '-05-31'), (seong ? '소득세법 §70의2②' : '소득세법 §70①') + ' — 폐업한 해 소득도 다음 해에 확정신고 · 개인지방소득세도 같은 날(지방세법 §95①)');
    } else notes.push('법인 해산·청산 신고 기한은 이 묶음에 아직 없음 [확인 필요: 법인세법 해산 의제 사업연도]');
    // 폐업일 뒤 기한인 정기 줄 — 지우지 않고 알려만 드림(세무사님이 「해당 없음」으로)
    var after = !book ? 0 : bkcal_rows_(book).filter(function (x) { return x.bid === o.id && x.due > bkx_nextM25_(d) && BKCAL_DONE_.indexOf(x.stage) === -1 && !/^(종합소득세 확정신고|민원증명|세무서 자료요구)/.test(x.tax); }).length;
    if (after) notes.push('폐업일 뒤 기한인 정기 줄 ' + after + '개 — 진행판에서 「해당 없음」으로 바꾸세요(저절로 지우지 않음). 대장의 상태도 「해임」으로');
  } else return { error: '종류는 ' + BKX_KINDS_.join('·') + ' 가운데서' };
  return { items: items, notes: notes };
}

// 진행판에 일 더하기 — 이미 있는 줄(같은 거래처·신고·기간)은 그대로
function bkx_add_row_(body) {
  var kind = bk_str_(body && body.kind, 20), id = bk_str_(body && body.id, 20);
  if (!id) return { ok: false, error: '거래처를 고르세요' };
  return withLock_(20000, function () {
    var book = bk_book_(), o = bk_rows_(book).filter(function (r) { return r.id === id; })[0];
    if (!o) return { ok: false, error: '거래처가 대장에 없습니다' };
    var r = bkx_items_(kind, o, body || {}, book); if (r.error) return { ok: false, error: r.error };
    var sh = bkcal_tab_(book), have = {}, today = bk_today_(), next = sh.getLastRow() + 1, added = [], skip = 0;
    bkcal_rows_(book).forEach(function (x) { have[x.key] = 1; });
    r.items.forEach(function (it) {
      var key = o.id + '|' + it.tax + '|' + it.period; if (have[key]) { skip++; return; }
      var rl = it.roll ? bkcal_roll_(it.raw) : { ymd: it.raw, moved: false };
      var x = { key: key, bid: o.id, name: o.name, tax: it.tax, period: it.period, due: rl.ymd, rawDue: it.raw,
        basis: it.basis + (rl.moved ? ' → 토·일·공휴일이라 ' + rl.ymd.slice(5) + '(국세기본법 §5①)' : ''), stage: '', docs: '', memo: it.memo, updated: today, by: String(body.by || '세무사님') };
      bkcal_put_(sh, next++, x); have[key] = 1; added.push(x);
    });
    return { ok: true, added: added.length, skipped: skip, rows: added, notes: r.notes };
  });
}

// ---- 증명 묶음 보내기 준비(차) — 그 줄의 기간 폴더에 넣은 증명을 묶음표 「파일 찾는 말」로 맞대어 있는 것·없는 것 ----
function bkcert_prep_(body) {
  var key = bk_str_(body && body.key, 200), book = bk_book_();
  var x = bkcal_rows_(book).filter(function (r) { return r.key === key; })[0]; if (!x) return { ok: false, error: '진행판에 그 줄이 없습니다' };
  if (!/^민원증명 — /.test(x.tax)) return { ok: false, error: '민원증명 줄이 아닙니다' };
  var name = x.tax.replace(/^민원증명 — /, ''), o = bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] || {};
  var bd = bkcert_bundles_(book).filter(function (b) { return b.name === name; })[0] || { items: [] };
  var corp = (o.entity || '개인사업자') !== '개인사업자';
  var need = bd.items.filter(function (i) { return corp || !/^법인/.test(i.when); });
  var f = bkcal_folder_({ key: key }); if (!f || !f.ok) return { ok: false, error: (f && f.error) || '폴더를 열지 못했습니다' };
  var folder = DriveApp.getFolderById(f.folderId), it = folder.getFiles(), files = [];
  while (it.hasNext()) { var g = it.next(), nm = g.getName(); if (/\.(pdf|jpe?g|png|heic)$/i.test(nm) && !/^_/.test(nm)) files.push({ id: g.getId(), name: nm, url: g.getUrl() }); }
  var used = {}, found = [], missing = [];
  need.forEach(function (i) {
    var re = null; try { re = i.find ? new RegExp(i.find) : null; } catch (e) { re = null; }
    var hit = re ? files.filter(function (q) { return re.test(q.name.replace(/\s/g, '')); }) : [];
    if (hit.length) { hit.forEach(function (q) { used[q.id] = 1; }); found.push({ cert: i.cert, files: hit }); }
    else missing.push({ cert: i.cert, when: i.when, who: i.who });
  });
  var extra = files.filter(function (q) { return !used[q.id]; });
  var sendFiles = found.reduce(function (a, z) { return a.concat(z.files); }, []).concat(extra);
  var hasRoom = false;
  if (o.clientId && typeof eumRows_ === 'function') { try { hasRoom = eumRows_(EUM_R_, EUM_RH_).rows.some(function (q) { return String(q.고객ID || '') === String(o.clientId); }); } catch (e) { hasRoom = false; } }
  var text = '[이음세무컨설팅] ' + (o.ceo ? o.ceo + ' 대표님' : (o.name || x.name) + ' 담당자님') + ', ' + name.replace(/\(.*?\)/g, '') + ' 제출용 서류를 보내 드립니다.\n'
    + sendFiles.map(function (q) { return '- ' + q.name; }).join('\n')
    + (missing.length ? '\n아직 준비 중이거나 직접 준비하실 것: ' + missing.map(function (m) { return m.cert; }).join(', ') : '')
    + '\n기관 안내문에 더 적힌 서류가 있으면 알려 주세요.';
  return { ok: true, folderUrl: f.url, found: found, missing: missing, extra: extra, files: sendFiles, text: text, clientId: o.clientId || '', name: o.name || x.name, hasRoom: hasRoom };
}

// ---- 창업 감면 판정(자) — 진행판 「판정」이 부름. 판정은 판정 서버의 같은 묶음(넥스와 같은 셈), 결과 한 줄은 그 줄 메모에 ----
function bkx_judge_(body) {
  var key = bk_str_(body && body.key, 200), facts = (body && body.facts) || {};
  var book = bk_book_(), x = key ? bkcal_rows_(book).filter(function (r) { return r.key === key; })[0] : null;
  if (body && body.prefill) {
    var o = x ? bk_rows_(book).filter(function (r) { return r.id === x.bid; })[0] : null; if (!o) return { ok: false, error: '거래처를 찾지 못했습니다' };
    var start = /^창업 (\d{4}-\d{2}-\d{2})/.exec(x.period || '');
    return { ok: true, facts: { 창업일: start ? start[1] : (o.openDate || ''), 창업형태: (o.entity || '개인사업자') === '개인사업자' ? '개인' : '법인', 업종: [o.bizType, o.bizItem].filter(String).join(' '), 중소기업: o.sme || '', 주소: o.addr || '' } };
  }
  if (typeof judgeStartupReduction_ !== 'function') return { ok: false, error: '창업 감면 판정 묶음이 이 판에 없습니다' };
  var r = judgeStartupReduction_(facts);
  if (x && body.save) {
    withLock_(15000, function () {
      var sh = bkcal_tab_(book), y = bkcal_rows_(book).filter(function (q) { return q.key === key; })[0]; if (!y) return false;
      var line = '판정 ' + bk_today_().slice(5) + ': ' + (r.표시 || '') + (r.감면율 != null ? ' · 감면율 ' + r.감면율 + '%' : '') + (r.감면세액 != null ? ' · 감면세액 ' + Number(r.감면세액).toLocaleString('ko-KR') + '원' : '');
      y.memo = (line + (y.memo ? ' / ' + y.memo : '')).slice(0, 1000); y.updated = bk_today_(); y.by = '세무사님(판정)';
      if (!y.stage) y.stage = '검토';
      var at = y._row; delete y._row; bkcal_put_(sh, at, y); return true;
    });
  }
  return { ok: true, result: r };
}
// 신고서를 읽을 일이 없는 줄(1분 틱 서류 읽기에서 뺌 — BookkeepDocs.js bkdoc_tick_)
var BKX_EVENT_RE_ = /^(민원증명 — |세무서 자료요구 — |창업중소기업 감면 판정|사업자등록 신청|휴업 신고|폐업 신고|등록사항 변경 신고)/;
