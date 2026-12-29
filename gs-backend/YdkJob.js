// ============================================================
// [2026-12-11] 넥스 도구 「양도코리아」 — job 서버 쪽 대리(가벼움). 몸은 양도코리아 서버(gs-ydk/Ydk.js).
// 세무사님 12-11 「양도코리아관련하여 허락한다」 → 「별도서버에 구축하라」(세무관청 서버 gs-gov 와 따로).
//  · ydk_nex_(input) — 넥스 도구 yangdo_korea. 넥스가 양도코리아를 부림(12-15 세무사님 「모두 알아서 해야 하는데」·「을지문덕 사건 처리하면서
//    양도코리아로 신고하라 라고 하면 임무 완수를 할 수 있나?」 → 「맞다」): status · windows · read · children · uia · start
//    · open(글자 누르기)·tap(자리 누르기)·fill(칸 이름으로 값)·type·pick(고르기)·key·close·esc·scroll.
//    마감·전자신고 파일·지우기·백업/복원·업데이트는 넥스가 바로 못 누름 → job_propose_action yangdo_press 카드 → 세무사님 [실행] → ydk_pressApproved_.
//    일감을 양도코리아 서버에 걸고(ydk_put_) PC 손 프로그램이 가져가 한 결과를 기다린다(ydk_wait_, 40초씩 4번까지).
//  · ydkLinkEntry_ — 양도코리아 서버 → job 서버 { action:'__ydklink', op:'verify' }: 연결 열쇠 확인만(되묻는 함수 없음)
// 비밀번호·인증서 칸에는 넣지 않는다(파일 비밀번호·인증서 암호는 세무사님). 주민번호는 서류로 확인된 장부 값일 때만(12-15 「맞다」 — 넥스 지시문).
// ============================================================
var YDK_SERVER_URL_ = 'https://script.google.com/macros/s/AKfycbxsrnDBpsN4F-HZwrqM93GWjxcQS40aZP8gWD3M_KwALA0VXjwhiV6ufwmW8RgdPMs2/exec'; // 양도코리아 서버 웹 앱 주소(/exec) — 세무사님 편집기 첫 배포 뒤 채움(gs-ydk/server-url.txt와 같게)

function ydkLinkKey_() {
  var P = PropertiesService.getScriptProperties(), k = P.getProperty('YDK_LINK_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); P.setProperty('YDK_LINK_KEY', k); }
  return k;
}
function ydkRemote_(fn, args) {
  if (!YDK_SERVER_URL_) throw new Error('양도코리아 서버가 아직 열리지 않았습니다(편집기 첫 배포 뒤 주소를 넣어야 함)');
  var res, d;
  try { res = UrlFetchApp.fetch(YDK_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ __ydklink: { lk: ydkLinkKey_(), fn: fn, a: args || [] } }), muteHttpExceptions: true }); }
  catch (e) { throw new Error('양도코리아 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120)); }
  try { d = JSON.parse(res.getContentText()); } catch (e) { throw new Error('양도코리아 서버에 닿지 못함: 답 모양이 틀림(' + res.getResponseCode() + ')'); }
  if (d && d.error) throw new Error('양도코리아 서버: ' + d.error);
  return d ? d.r : null;
}
function ydkLinkEntry_(body) {
  var k = PropertiesService.getScriptProperties().getProperty('YDK_LINK_KEY');
  if (!k || typeof body.lk !== 'string' || body.lk !== k) return { error: '인증 실패' };
  if (body.op === 'verify') return { ok: true };
  return { error: '모르는 요청' };
}

// 일감 하나 걸고 답 받기
// [12-16 가상사건] 새 창이 뜬 직후 윈도가 그 창을 아직 앞으로 못 가져오면 손이 「맨 앞 창이 양도코리아가 아님」으로 아무것도 안 하고 돌려줌 — 한 번만 잠깐 기다렸다 다시
function ydkRun_(job) {
  var r = ydkRun1_(job);
  if (r && r.ok === false && /맨 앞 창이.*아님/.test(String(r.error || r.err || ''))) { try { Utilities.sleep(2500); } catch (e) {} r = ydkRun1_(job); }
  return r;
}
function ydkRun1_(job) {
  var put = ydkRemote_('ydk_put_', [job]);
  if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
  var r = null, n = 0;
  do { r = ydkRemote_('ydk_wait_', [put.id]); } while (r && r.__ydkwait && ++n < 4);
  if (r && r.__ydkwait) return { ok: false, error: '양도코리아 일감이 너무 오래 걸립니다 — 잠시 뒤 다시(PC 손 프로그램은 30초마다 일감을 묻습니다)' };
  if (r && r.ok === false && r.err && !r.error) r.error = r.err;
  return r;
}

// 넥스 도구 yangdo_korea
var YDK_NEX_ACTS_ = ['find', 'plan', 'autorun', 'htx_upload', 'htx_verify', 'windows', 'read', 'children', 'gettext', 'uia', 'start', 'open', 'tap', 'fill', 'type', 'pick', 'key', 'close', 'esc', 'scroll'];
function ydk_nex_(input) {
  input = input || {};
  var a = String(input.action || 'status');
  try {
    if (a === 'status') return ydkRemote_('ydk_status_', []);
    if (a === 'find') return ydk_find_(input.q);
    if (a === 'htx_upload') return ydk_htxUpload_(input);
    if (a === 'htx_verify') return ydk_htxVerify_(input);
    if (a === 'plan') return ydk_plan_(input.caseId, { filingDate: input.filingDate });
    if (a === 'autorun') return ydk_autorun_(input.caseId, { dryRun: input.dryRun !== false, partial: !!input.partial, save: !!input.save, from: input.from, filingDate: input.filingDate });
    if (YDK_NEX_ACTS_.indexOf(a) === -1) return { ok: false, error: '양도코리아 도구가 모르는 action: ' + a + ' (' + YDK_NEX_ACTS_.join('·') + ')' };
    if (a === 'start') return ydkRun_({ op: 'start' });
    var wl = ydkRun_({ op: 'windows' });
    if (!wl || wl.ok === false) return wl;
    if (a !== 'windows' && !(wl.windows || []).length) { var st = ydkRun_({ op: 'start' }); if (!st || st.ok === false) return st || { ok: false, error: '양도코리아를 켜지 못함' }; wl = ydkRun_({ op: 'windows' }); if (!wl || wl.ok === false) return wl; } // 꺼져 있으면 켜고 읽음
    var wins = (wl.windows || []).map(function (w) { return { hwnd: w.hwnd, title: w.title, prog: w.exe, w: w.w, h: w.h }; });
    if (a === 'windows') return { ok: true, windows: wins, note: wins.length ? '' : '양도코리아가 꺼져 있습니다 — action start로 켤 수 있습니다(read 등은 꺼져 있으면 저절로 켜고 읽음)' };
    var hw = Number(input.hwnd) || 0, win = null;
    if (hw) win = wins.filter(function (w) { return Number(w.hwnd) === hw; })[0];
    else if (input.win) { win = ydk_winPick_(wins, input.win); }
    else win = wins[0];
    if (!win) return { ok: false, error: ydk_winNone_(wins), windows: wins };
    var job = { op: a === 'scroll' ? 'wheel' : a, hwnd: win.hwnd };
    ['text', 'label', 'value', 'option', 'key', 'nth', 'wait', 'x', 'y', 'x0', 'x1', 'y0', 'y1', 'n', 'double', 'tab', 'clear'].forEach(function (k) { if (input[k] != null && a !== 'read' && a !== 'scroll') job[k] = input[k]; });
    if (a === 'scroll') { job.n = Number(input.n) || -5; if (input.x != null) job.x = input.x; if (input.y != null) job.y = input.y; }
    if (a === 'read') { ['x0', 'x1', 'y0', 'y1', 'scale'].forEach(function (k) { if (input[k] != null) job[k] = input[k]; }); if (input.lines) job.lines = true; }
    var r = ydkRun_(job);
    if (r && Array.isArray(r.lines)) r.lines = r.lines.map(function (l) { return { x: l.x, y: l.y, text: l.text }; }); // 낱말 자리는 덜어 냄(넥스엔 줄 글·자리면 충분)
    if (r && typeof r === 'object') r.window = win;
    if (r && Array.isArray(r.windows)) r.windows = r.windows.map(function (w) { return { hwnd: w.hwnd, title: w.title, prog: w.exe, w: w.w, h: w.h }; }); // 누른 뒤 열린 창
    return r;
  } catch (e) { return { ok: false, error: '양도코리아 도구 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}

// 화면 사전(app/ydk-screens.json — 12-15 손 프로그램으로 양도코리아 화면을 한 번에 훑은 것: 창·탭·칸 이름·단추 자리·하는 일·등급, 고객 자료 없음)
var YDK_DICT_URL_ = 'https://job.netax.kr/app/ydk-screens.json';
// 창 찾기 — 그대로 든 것 먼저, 없으면 띄어쓰기를 빼고 견준다. 비슷한 창을 대신 고르지는 않는다(다른 납세자 창에 적을 위험). [2026.12.29 S-0211]
function ydk_winPick_(wins, name) {
  var q = String(name || ''), sq = q.replace(/\s/g, ''); if (!sq) return null;
  return wins.filter(function (w) { return String(w.title).indexOf(q) >= 0; })[0] || wins.filter(function (w) { return String(w.title).replace(/\s/g, '').indexOf(sq) >= 0; })[0] || null;
}
function ydk_winNone_(wins) {
  var t = (wins || []).map(function (w) { return String(w.title || '').trim(); }).filter(Boolean).slice(0, 8);
  return '그 창이 없습니다 — ' + (t.length ? '지금 열린 창: ' + t.join(' / ') : '지금 열린 양도코리아 창이 없습니다(프로그램을 켜고 로그인해 두셔야 합니다)');
}
function ydk_dict_() {
  var c = CacheService.getScriptCache(), n = Number(c.get('ydk_dict_n') || 0), parts = [];
  if (n) { for (var i = 0; i < n; i++) { var p = c.get('ydk_dict_' + i); if (p == null) { parts = null; break; } parts.push(p); } if (parts) try { return JSON.parse(parts.join('')); } catch (e) {} }
  var r = UrlFetchApp.fetch(YDK_DICT_URL_ + '?v=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('YDK_DICT_NONE'); // [2026.12.29 S-0211] 사전 파일이 없으면 「없는 쪽」 글을 JSON으로 읽다 알 수 없는 오류가 났음
  var txt = r.getContentText();
  var d = JSON.parse(txt), step = 90000, k = Math.ceil(txt.length / step);
  try { for (var j = 0; j < k; j++) c.put('ydk_dict_' + j, txt.slice(j * step, (j + 1) * step), 21600); c.put('ydk_dict_n', String(k), 21600); } catch (e) {}
  return d;
}
function ydk_find_(q) {
  var s = String(q || '').replace(/\s/g, ''); if (!s) return { ok: false, error: 'q(화면·칸·단추 이름 일부)가 필요' };
  var d; try { d = ydk_dict_(); } catch (e) {
    var m = String(e && e.message || e);
    if (/YDK_DICT_NONE/.test(m)) return { ok: false, error: '양도코리아 화면 사전이 아직 없습니다 — 화면 이름을 찾지 말고, windows 로 지금 열린 창을 본 뒤 read 로 그 창을 읽어 칸과 단추를 찾으세요' };
    return { ok: false, error: '화면 사전을 읽지 못함: ' + m.slice(0, 100) + ' — windows 와 read 로 화면을 직접 읽으세요' };
  }
  var hit = (d.screens || []).filter(function (x) { return JSON.stringify([x.title, x.path, x.labels, x.buttons]).replace(/\s/g, '').indexOf(s) >= 0; }).slice(0, 8);
  return { ok: true, count: hit.length, made: d.made, note: d.note, screens: hit };
}
// 장부 → 양도코리아 칸 짝 표(12-15 끝 기준 1번 「장부 값을 양도코리아 칸에 짝짓는다」) — 사건 장부를 읽어 어느 창 어느 칸에 무슨 값을 넣을지 차례대로.
//  넥스는 이 표대로 open·fill·pick 을 부르고, 넣은 뒤 read 로 다시 읽어 맞는지 본다. 값이 없거나 잠정이면 missing(세무사님께 여쭐 것).
//  주민등록번호는 장부에서 서류로 확정된 값(또는 세무사님이 넣으신 값)일 때만 — 12-15 세무사님 「맞다」.
// 장부 코드값(assetType house·presale_right·other × assetKind land·building·land_building·stock·other, c#.transferCause) → 양도코리아 「개별신고서 작성」 자산 단추. 확신 없으면 sure:false(세무사님께 확인)
function ydkAssetBtn_(a, c) {
  var t = String(a.assetType || ''), k = String(a.assetKind || ''), loc = String(a.assetLocation || '') + ' ' + String(a.assetName || '');
  if (String((c || {}).transferCause || '') === 'gift_burden') return { btn: '부담부증여', sure: true };
  if (t === 'presale_right') return { btn: '부동산을 취득할수 있는권리', sure: true };
  if (/입주권/.test(loc)) return { btn: '재개발/재건축 입주권', sure: true };
  if (t === 'house') { if (/아파트/.test(loc) || a.assetDong || a.assetHo) return { btn: '아파트', sure: !!/아파트/.test(loc), note: /아파트/.test(loc) ? '' : '동·호가 있어 공동주택으로 봄 — 연립·다세대도 「아파트」 단추인지 확인' }; return { btn: '건물(용도변경)', sure: false, note: '단독·다가구 주택 — 양도코리아 어느 단추로 넣는지 확인' }; }
  if (k === 'land') return { btn: '토지', sure: true };
  if (k === 'stock') return { btn: '상장주식', sure: false, note: '상장/비상장 갈래 확인' };
  if (k === 'building' || k === 'land_building') return { btn: '상업용건물/ 오피스텔', sure: false, note: '주택 아닌 건물 — 상가·오피스텔이면 이 단추, 주택+상가면 「추택+상가」' };
  return null;
}
function ydkDocOk_(r) { return !!(r && r.state === '확정' && r.v !== '' && r.v != null && r.src && (r.src.kind === '서류' || r.src.kind === '세무사님' || r.src.file)); }
// [2026-12-25 바깥프로그램 실무] 증여세·상속세 차례표 — 12-11 양도코리아 화면 지도(설명서·기신고 읽기) 차례 그대로.
//  양도처럼 칸 자리(YDK_SCREEN_MAP_)가 아직 없어 넥스가 화면 사전(find)·open·fill·read 로 칸마다 넣는다(GAS 한 번에 넣기는 양도만).
//  값은 장부(확정·추정)에서만 · 주민번호는 서류로 확정된 것만 · 전화번호·비밀번호·인증서 암호는 늘 세무사님 몫 · 마감저장·전자신고 파일은 yangdo_press 카드.
function ydkMonthEndPlus_(ymd, months) { // 그 날이 속하는 달의 말일부터 n개월 되는 날(달의 말일)
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '')); if (!m) return '';
  var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + months + 1, 0));
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
function ydkKindStep_(steps, scr, base, months, law, filingDate) {
  var due = ydkMonthEndPlus_(base, months);
  if (!due) { steps.push({ screen: scr, field: '신고구분', value: '', how: 'manual', note: '기준일이 없어 신고기한을 못 셈 — ' + law }); return; }
  var fd = /^\d{4}-\d{2}-\d{2}$/.test(String(filingDate || '')) ? String(filingDate) : Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  var late = fd > due;
  steps.push({ screen: scr, field: '신고구분', value: late ? '기한후' : '일반', how: 'pick', path: '기준일',
    note: '신고기한 ' + due + '(' + law + ', 토·일·공휴일이면 다음 날) · 신고일 ' + fd + (late ? ' — 기한후: 가산세(상세)·감면은 세무사님 확인' : '') });
}
function ydkPlanGift_(caseId, L, c, popts) {
  var rows = L.rows || {}, steps = [], missing = [];
  var val = function (p) { var r = rows[p]; return r && (r.state === '확정' || r.state === '추정') && r.v !== '' && r.v != null ? r : null; };
  var put = function (screen, field, path, v, how, note) {
    var r = rows[path];
    if (v === '' || v == null || v === 0) { missing.push({ screen: screen, field: field, path: path, why: '장부에 값 없음' }); return; }
    var o = { screen: screen, field: field, value: v, how: how || 'fill', path: path, state: r ? r.state : '계산', 잠정: !!(r && r.state === '추정') };
    if (note) o.note = note; steps.push(o);
  };
  var gv = function (P, k) { var r = val(P + k) || (P === 'g.' ? val('g0.' + k) : null); return r ? r.v : ''; };
  var dg = function (x) { return Number(String(x == null ? '' : x).replace(/[^\d]/g, '')) || 0; };
  var base = String((val('기준일') || {}).v || (c && c.기준일) || '').slice(0, 10);
  var nos = [0]; Object.keys(rows).forEach(function (p) { var m = /^g(\d+)\./.exec(p); if (m && Number(m[1]) > 0 && nos.indexOf(Number(m[1])) === -1) nos.push(Number(m[1])); });
  nos.sort(function (a, b) { return a - b; });
  nos.forEach(function (k) {
    var P = k ? 'g' + k + '.' : 'g.', tag = nos.length > 1 ? '(증여 ' + (k + 1) + ')' : '';
    var who = '증여세 › 납세자 관리' + tag;
    put(who, '수증자 성명', P + 'giftDoneeName', gv(P, 'giftDoneeName'));
    var rn = rows[P + 'giftDoneeRegNo'];
    if (ydkDocOk_(rn)) steps.push({ screen: who, field: '수증자 주민번호', value: rn.v, how: 'fill', path: P + 'giftDoneeRegNo', state: '확정' });
    else missing.push({ screen: who, field: '수증자 주민번호', path: P + 'giftDoneeRegNo', why: '서류로 확정된 값 없음 — 세무사님 몫' });
    var ad = gv(P, 'giftDoneeAddress');
    if (ad) steps.push({ screen: who, field: '수증자 주소', value: ad, how: ydkRoadKey_(ad) ? 'addr' : 'manual', road: ydkRoadKey_(ad), path: P + 'giftDoneeAddress', note: '주소 옆 찾기 창 — 도로명 「' + (ydkRoadKey_(ad) || '?') + '」로 찾아 고름' });
    else missing.push({ screen: who, field: '수증자 주소', path: P + 'giftDoneeAddress', why: '장부에 값 없음' });
    missing.push({ screen: who, field: '수증자 전화번호', path: '', why: '전화번호는 넣지 않음 — 세무사님 몫' });
    put(who, '증여일자', '기준일', base);
    var rel0 = String(gv(P, 'giftRelation') || ''), rel = rel0 && typeof ledgerEnumGuess_ === 'function' ? ledgerEnumGuess_('giftRelation', rel0) : rel0;
    put(who, '증여자와의 관계', P + 'giftRelation', rel, 'pick', rel0 && rel !== rel0 ? '장부 글 「' + rel0 + '」' : '');
    var yes = function (x) { return x === true || /^(true|1|예|해당|맞)/.test(String(x == null ? '' : x).trim()); };
    if (yes(gv(P, 'isMarriageGift'))) steps.push({ screen: who, field: '추가공제', value: '혼인', how: 'pick', path: P + 'isMarriageGift', note: '혼인일 칸도 — 장부에 혼인일 칸이 없으면 세무사님께' });
    if (yes(gv(P, 'isBirthGift'))) steps.push({ screen: who, field: '추가공제', value: '출산', how: 'pick', path: P + 'isBirthGift' });
    if (/2촌\s*이상|조부|손자|손녀|세대\s*생략/.test(rel0)) steps.push({ screen: who, field: '세대생략', value: '예', how: 'tap', path: P + 'giftRelation' });
    put(who, '증여자 성명', P + 'giftDonorName', gv(P, 'giftDonorName'));
    var dn = rows[P + 'giftDonorRegNo'];
    if (ydkDocOk_(dn)) steps.push({ screen: who, field: '증여자 주민번호', value: dn.v, how: 'fill', path: P + 'giftDonorRegNo', state: '확정' });
    else missing.push({ screen: who, field: '증여자 주민번호', path: P + 'giftDonorRegNo', why: '서류로 확정된 값 없음 — 세무사님 몫' });
    var dad = gv(P, 'giftDonorAddress');
    if (dad) steps.push({ screen: who, field: '증여자 주소', value: dad, how: ydkRoadKey_(dad) ? 'addr' : 'manual', road: ydkRoadKey_(dad), path: P + 'giftDonorAddress' });
    steps.push({ screen: who, field: '세무대리인', value: '이음 세무컨설팅', how: 'manual', note: '「…」 고르기 창 → 이음 세무컨설팅 줄을 먼저 누르고 「확인」(그림 단추라 마우스로)' });
    var ev = '증여세 › 재산평가(일반)' + tag;
    put(ev, '증여재산가액(합)', P + 'giftAmount', dg(gv(P, 'giftAmount')), 'manual', '재산마다 줄(종류·소재지·평가방법·가액) — 장부 재산 줄을 넥스가 나눠 넣음, 합이 이 값과 같아야 함');
    if (dg(gv(P, 'giftPriorAmount'))) put('증여세 › 재산평가(사전증여)' + tag, '10년 내 사전증여 가액', P + 'giftPriorAmount', dg(gv(P, 'giftPriorAmount')), 'manual', '증여일·가액·기납부세액 줄 — 같은 수증자 앞 신고가 양도코리아에 있으면 「자동반영」');
    var tx = '증여세 › 세액' + tag;
    var debtOk = String(gv(P, 'giftDebtProven') == null ? '' : gv(P, 'giftDebtProven')).trim();
    if (dg(gv(P, 'giftDebtAssumed'))) {
      if (debtOk !== '' && !/없|아니|미입증|false|^0$/.test(debtOk)) put(tx, '채무(부담부증여)', P + 'giftDebtAssumed', dg(gv(P, 'giftDebtAssumed')));
      else missing.push({ screen: tx, field: '채무(부담부증여)', path: P + 'giftDebtProven', why: '인수 채무 입증 서류 확인 전 — 세무사님 확인' });
    }
    if (dg(gv(P, 'giftPriorPaidTax'))) put(tx, '기납부세액', P + 'giftPriorPaidTax', dg(gv(P, 'giftPriorPaidTax')));
    if (dg(gv(P, 'giftAppraisalFee'))) put(tx, '감정평가수수료', P + 'giftAppraisalFee', dg(gv(P, 'giftAppraisalFee')));
    ydkKindStep_(steps, tx, base, 3, '상증법 §68① — 증여일이 속하는 달의 말일부터 3개월', popts.filingDate);
  });
  return { ok: true, caseId: caseId, 세목: '증여', steps: steps, missing: missing, gaps: [],
    차례: '① 증여세 › 납세자 관리(수증자·증여정보·증여자·세무대리인) 저장 ② 재산평가(일반·사전증여) ③ 세액 화면 신고구분·채무·기납부·감정평가수수료 ④ 계산 → read 로 세액 화면을 읽어 넥스 계산(case_ledger 계산 저장본)과 맞댐 ⑤ 다르면 멈추고 세무사님께 · 마감저장·전자신고 파일은 yangdo_press 카드',
    주의: '세액 화면은 재산평가를 고친 뒤 다시 계산되지 않을 때가 있음(12-11 시험) — 재산평가를 고쳤으면 세액 화면을 닫았다 다시 열어 읽는다. 잠정(추정) 값은 넣기 전에 세무사님께 확인. GAS 한 번에 넣기는 아직 양도만이라 넥스가 칸마다 fill·read 로 넣는다.' };
}
function ydkPlanInh_(caseId, L, c, popts) {
  var rows = L.rows || {}, steps = [], missing = [];
  var val = function (p) { var r = (typeof ledgerAliasRow_ === 'function' ? ledgerAliasRow_(L, p) : rows[p]); return r && (r.state === '확정' || r.state === '추정') && r.v !== '' && r.v != null ? r : null; };
  var dg = function (x) { return Number(String(x == null ? '' : x).replace(/[^\d]/g, '')) || 0; };
  var put = function (screen, field, path, v, how, note) {
    var r = val(path);
    if (v === '' || v == null || v === 0) { missing.push({ screen: screen, field: field, path: path, why: '장부에 값 없음' }); return; }
    var o = { screen: screen, field: field, value: v, how: how || 'fill', path: path, state: r ? r.state : '계산', 잠정: !!(r && r.state === '추정') };
    if (note) o.note = note; steps.push(o);
  };
  var v = function (p) { var r = val(p); return r ? r.v : ''; };
  var base = String(v('기준일') || (c && c.기준일) || '').slice(0, 10);
  var who = '상속세 › 납세자 관리';
  put(who, '피상속인 성명', 'i.deceasedName', v('i.deceasedName'));
  missing.push({ screen: who, field: '피상속인 주민번호', path: '', why: '주민번호는 넣지 않음 — 세무사님 몫' });
  put(who, '상속개시일', '기준일', base);
  var nos = []; Object.keys(rows).forEach(function (p) { var m = /^i\.heir(\d+)\.\w+$/.exec(p); if (m && nos.indexOf(Number(m[1])) === -1) nos.push(Number(m[1])); });
  nos.sort(function (a, b) { return a - b; });
  if (!nos.length) missing.push({ screen: who, field: '상속인 줄', path: 'i.heir0.name', why: '장부에 상속인 줄 없음' });
  nos.forEach(function (k) {
    var P = 'i.heir' + k + '.';
    put(who + '(상속인 ' + (k + 1) + ')', '성명', P + 'name', v(P + 'name'));
    put(who + '(상속인 ' + (k + 1) + ')', '관계', P + 'relation', v(P + 'relation'), 'pick', '구분: 상속인 1~2 · 수유자 3 · 기타 4');
    missing.push({ screen: who + '(상속인 ' + (k + 1) + ')', field: '주민번호', path: '', why: '주민번호는 넣지 않음 — 세무사님 몫' });
  });
  steps.push({ screen: who, field: '세무대리인', value: '이음 세무컨설팅', how: 'manual', note: '「…」 고르기 창 → 이음 세무컨설팅 줄을 먼저 누르고 「확인」(그림 단추라 마우스로)' });
  var ev = '상속세 › 1 재산평가';
  if (dg(v('i.realEstateAmount'))) put(ev, '부동산(합)', 'i.realEstateAmount', dg(v('i.realEstateAmount')), 'manual', '물건마다 줄(소재지·평가방법·가액·상속인 몫)');
  if (dg(v('i.financialAmount'))) put(ev, '금융재산(합)', 'i.financialAmount', dg(v('i.financialAmount')), 'manual', '계좌·상품마다 줄 — 계좌번호는 넣지 않음');
  if (!dg(v('i.realEstateAmount')) && !dg(v('i.financialAmount'))) missing.push({ screen: ev, field: '상속재산', path: 'i.financialAmount·i.realEstateAmount', why: '장부에 값 없음' });
  if (dg(v('i.priorGiftHeirAmount'))) put(ev + '(사전증여)', '상속인 10년 내', 'i.priorGiftHeirAmount', dg(v('i.priorGiftHeirAmount')), 'manual');
  if (dg(v('i.priorGiftOtherAmount'))) put(ev + '(사전증여)', '상속인 아닌 분 5년 내', 'i.priorGiftOtherAmount', dg(v('i.priorGiftOtherAmount')), 'manual');
  var sp = '상속세 › 3 재산분할';
  nos.forEach(function (k) { var P = 'i.heir' + k + '.'; if (dg(v(P + 'inherited'))) put(sp, (v(P + 'name') || '상속인' + (k + 1)) + ' 받는 몫', P + 'inherited', dg(v(P + 'inherited')), 'manual'); });
  steps.push({ screen: sp, field: '지분검증', value: '일치', how: 'manual', note: '「지분검증」 눌러 「일치」가 나와야 다음 — 불일치면 몫 합을 맞춤(끝수 1~2원은 한 분에게)' });
  var dd = '상속세 › 4 상속공제';
  if (dg(v('i.debtAmount'))) put(dd, '채무', 'i.debtAmount', dg(v('i.debtAmount')));
  if (dg(v('i.duesAmount'))) put(dd, '공과금', 'i.duesAmount', dg(v('i.duesAmount')));
  if (dg(v('i.funeralAmount'))) put(dd, '장례비', 'i.funeralAmount', dg(v('i.funeralAmount')));
  if (dg(v('i.nicheAmount'))) put(dd, '봉안시설', 'i.nicheAmount', dg(v('i.nicheAmount')));
  var isSp = String(v('i.isSpouse') == null ? '' : v('i.isSpouse'));
  if (isSp !== '') steps.push({ screen: dd, field: '배우자', value: /^(true|1|예|있)/.test(isSp) ? '있음' : '없음', how: 'manual', path: 'i.isSpouse', note: '배우자 상속공제는 실제 받는 몫과 법정 한도로 — 화면 값과 넥스 계산을 맞댐' });
  if (dg(v('i.childCount'))) put(dd, '자녀 수', 'i.childCount', dg(v('i.childCount')));
  var tx = '상속세 › 5 세액';
  if (dg(v('i.appraisalFeeAmount'))) put(tx, '감정평가수수료', 'i.appraisalFeeAmount', dg(v('i.appraisalFeeAmount')));
  ydkKindStep_(steps, tx, base, 6, '상증법 §67① — 상속개시일이 속하는 달의 말일부터 6개월(피상속인·상속인 전원 비거주자면 9개월)', popts.filingDate);
  return { ok: true, caseId: caseId, 세목: '상속', steps: steps, missing: missing, gaps: [],
    차례: '① 상속세 › 납세자 관리(피상속인·상속개시일·상속인과 수유자·세무대리인) 저장 ② 1 재산평가 ③ 2 과세가액 ④ 3 재산분할 → 지분검증 「일치」 ⑤ 4 상속공제 ⑥ 5 세액 ⑦ 계산 → read 로 세액·상속인별 납부할세액을 읽어 넥스 계산과 맞댐 ⑧ 다르면 멈추고 세무사님께 · 마감저장·전자신고 파일은 yangdo_press 카드',
    주의: '주민번호·전화번호는 넣지 않음(세무사님 몫). 지분검증이 「일치」가 아니면 세액 화면으로 가지 않는다. 잠정(추정) 값은 넣기 전에 세무사님께 확인. GAS 한 번에 넣기는 아직 양도만이라 넥스가 칸마다 fill·read 로 넣는다.' };
}
function ydk_plan_(caseId, popts) {
  popts = popts || {};
  caseId = String(caseId || ''); if (!caseId) return { ok: false, error: 'caseId 가 필요' };
  var L, cs;
  var c0 = null;
  try { c0 = typeof akReadCase_ === 'function' ? akReadCase_(caseId) : null; } catch (e) { c0 = null; }
  if (!c0) try { c0 = typeof job_findCase_ === 'function' ? job_findCase_(caseId) : null; } catch (e) { c0 = null; }
  var tk = String(c0 && c0.세목 || '');
  if (tk === 'gift' || tk === 'inheritance') {
    try { L = ledgerLoad_(caseId); } catch (e) { return { ok: false, error: '장부를 읽지 못함: ' + String(e && e.message || e).slice(0, 120) }; }
    return tk === 'gift' ? ydkPlanGift_(caseId, L, c0, popts) : ydkPlanInh_(caseId, L, c0, popts);
  }
  try { L = ledgerLoad_(caseId); cs = ledgerCalcState_(caseId); } catch (e) { return { ok: false, error: '장부를 읽지 못함: ' + String(e && e.message || e).slice(0, 120) }; }
  var rows = L.rows || {}, st = cs.state, steps = [], missing = [];
  var val = function (p) { var r = rows[p]; return r && (r.state === '확정' || r.state === '추정') && r.v !== '' && r.v != null ? r : null; };
  var put = function (screen, field, path, v, how) {
    var r = rows[path];
    if (v === '' || v == null || v === 0) { missing.push({ screen: screen, field: field, path: path, why: '장부에 값 없음' }); return; }
    steps.push({ screen: screen, field: field, value: v, how: how || 'fill', path: path, state: r ? r.state : '계산', 잠정: !!(r && r.state === '추정') });
  };
  var sellers = st.transferSellers.length ? st.transferSellers : [{}], multi = sellers.length > 1;
  sellers.forEach(function (sx, si) {
    var pre = si ? 'seller' + si + '.' : 'seller.', who = '납세자 관리' + (multi ? '(양도인 ' + (si + 1) + ')' : '');
    var nm = sx.name || (si === 0 ? (val('trTransferorName') || {}).v : '') || '';
    put(who, '성명', sx.name || si ? pre + 'name' : 'trTransferorName', nm);
    var rrnRow = rows[pre + 'regNo'] || (si === 0 ? rows['trTransferorRegNo'] : null);
    if (ydkDocOk_(rrnRow)) put(who, '주민등록번호', rows[pre + 'regNo'] ? pre + 'regNo' : 'trTransferorRegNo', rrnRow.v);
    else missing.push({ screen: who, field: '주민등록번호', path: pre + 'regNo', why: rrnRow && rrnRow.v ? '서류로 확정되지 않은 값 — 넣지 않음(등본·가족관계증명서로 확인하거나 세무사님께 여쭘)' : '장부에 값 없음' });
    var addr = sx.address || (si === 0 ? (val('trTransferorAddress') || {}).v : '') || '';
    // [12-16 가상사건] 납세자 관리 주소는 「도로명 주소」 창 — 도로명+건물번호(「세종대로 209」)로 찾아 목록에서 고름
    var rk = addr ? ydkRoadKey_(addr) : '';
    if (addr && rk) steps.push({ screen: who + ' › 주소 찾기', field: '주소', value: addr, key: rk, how: 'road', path: pre + 'address' });
    else if (addr) steps.push({ screen: who + ' › 주소 찾기', field: '주소', value: addr, how: '주소 찾기 창에 도로명 넣고 목록에서 고름(장부 주소에서 도로명·건물번호를 못 뽑음)', path: pre + 'address' });
    else missing.push({ screen: who, field: '주소', path: pre + 'address', why: '장부에 값 없음' });
    missing.push({ screen: who, field: '전화번호', path: '', why: '장부 칸 없음 — 고객관리 전화번호로 넣거나 세무사님께 여쭘' });
  });
  if (multi) steps.push({ screen: '안내', field: '공동양도', value: sellers.length + '명', how: '양도인마다 납세자로 등록하고 각자 신고서를 만든다(소득세법 §2의2⑤ 각자 납세의무) — 아래 신고서 칸은 양도인마다 되풀이, 금액은 지분대로' });
  st.transferContracts.forEach(function (c, ci) {
    st.transferAssets.filter(function (a) { return a.transferContractId === c.id; }).forEach(function (a, k) {
      var ai = st.transferAssets.indexOf(a), scr = '신고서(' + (ci + 1) + '번째 계약' + (k ? ' 자산 ' + (k + 1) : '') + ')';
      var ab = ydkAssetBtn_(a, c);
      // [12-16 가상사건] 자산 단추를 누르면 「쌍방실가 / 일방실가」 고르기가 뜸 — 취득가액이 장부에 있으면 쌍방실가(양도·취득 모두 실지거래가액), 없으면 일방실가(잠정 — 환산취득가액)
      if (ab) steps.push({ screen: '양도소득세 › 개별신고서 작성', field: '자산 단추', value: ab.btn, sil: a.acquisitionPrice ? '쌍방실가' : '일방실가', how: 'open(text=자산 이름) — 누르면 실가 고르기 → 새 신고서', path: 'a' + ai + '.assetType·assetKind', 잠정: !ab.sure || !a.acquisitionPrice, note: (ab.note || '') + (a.acquisitionPrice ? '' : ' 취득가액이 장부에 없어 일방실가(환산) — 확인') }); else missing.push({ screen: scr, field: '자산 종류', path: 'a' + ai + '.assetKind', why: '장부 과세대상 구분·자산 종류가 비어 양도코리아 단추를 정하지 못함' });
      var al = String(a.sellerAllocations || '').trim();
      if (multi) steps.push({ screen: scr, field: '지분', value: al || '(장부에 지분 나눔 없음)', how: '양도인마다 따로 신고서 — 그 양도인 몫 지분(화면 사전에서 지분 칸 찾기)', path: 'a' + ai + '.sellerAllocations', 잠정: !al });
      put(scr, '양도일자', 'c' + ci + '.date', c.date);
      put(scr, '양도가액', 'c' + ci + '.totalPrice', c.totalPrice);
      put(scr, '취득일자', 'a' + ai + '.acquisitionDate', a.acquisitionDate);
      put(scr, '취득가액', 'a' + ai + '.acquisitionPrice', a.acquisitionPrice);
      // [12-16 가상사건] 신고서 소재지 찾기 창은 「지번 주소」뿐(동·읍·면·리 이름으로 찾고 번지·호·아파트·동·호를 따로 넣음) — 장부 공부 조회의 지번 → 주소 검색(juso) 지번 → 장부 소재지가 지번 꼴이면 그대로
      if (a.assetLocation) {
        var jb = ydkJibun_(a, L);
        if (jb.ok) steps.push({ screen: scr, field: '소재지', value: a.assetLocation, how: 'jibun', jibun: jb, path: 'a' + ai + '.assetLocation', note: '지번 ' + jb.text + '(' + jb.src + ')' });
        else steps.push({ screen: scr, field: '소재지', value: a.assetLocation, how: '소재지 옆 찾기 단추 → 지번 주소 창(동 이름·번지)', path: 'a' + ai + '.assetLocation', note: jb.why });
      } else missing.push({ screen: scr, field: '소재지', path: 'a' + ai + '.assetLocation', why: '장부에 값 없음' });
      if (a.assetArea) put(scr, '전용면적', 'a' + ai + '.assetArea', a.assetArea);
      // [12-16 가상사건] 신고서 「필요경비」 칸은 상세 창 합계를 보여 주는 칸 — 바로 넣어도 0으로 남음(실제 창). 취득세·등록세는 「취득가액 상세」(실거래 취득가액) 창 줄에,
      //  법무사·중개수수료·양도비(직접지출비용) 등은 상세 창마다 거래상대방·지급일자·증빙 줄이라 넥스가 장부 증빙으로 마저 넣음(manual)
      var acqIt = a.acquisitionExpenseItems || [], trIt = k === 0 ? (c.totalExpenseItems || []) : [];
      var tax = 0, reg = 0, rest = [];
      acqIt.forEach(function (x) { var lb = String(x.label || ''), v = Number(x.amount) || 0; if (!v) return; if (/취득세|농어촌특별세|농특세|지방교육세/.test(lb)) tax += v; else if (/등록(면허)?세/.test(lb)) reg += v; else rest.push({ label: lb, amount: v, side: '취득' }); });
      trIt.forEach(function (x) { var v = Number(x.amount) || 0; if (v) rest.push({ label: String(x.label || ''), amount: v, side: '양도' }); });
      if (a.acquisitionPrice && (tax || reg)) steps.push({ screen: scr, field: '취득가액 상세', value: Number(a.acquisitionPrice) + tax + reg, how: 'acqdetail', rows: { 매입가액: Number(a.acquisitionPrice), 취득세: tax, 등록세: reg }, path: 'a' + ai + '.acquisitionExpenseItems' });
      if (rest.length) steps.push({ screen: scr, field: '필요경비 상세', value: rest.reduce(function (s, x) { return s + x.amount; }, 0), how: '취득가액 「…」 기타 부대비용(법무사·중개수수료) 줄 「상세」·필요경비 「…」(자본적지출·양도비 직접지출비용 「상세」) — 거래상대방·지급일자·증빙 줄', items: rest, path: 'a' + ai + '.costs' });
      if (a.isUnregisteredTransfer != null) steps.push({ screen: scr, field: '등기여부', value: a.isUnregisteredTransfer ? '미등기' : '등기', how: 'open(text=값)', path: 'a' + ai + '.isUnregisteredTransfer' });
      if (a.isNonBusinessLand != null) steps.push({ screen: scr, field: '비사업용토지여부', value: a.isNonBusinessLand ? '예' : '아니오', how: '그 줄의 예·아니오(tap — find 자리)', path: 'a' + ai + '.isNonBusinessLand' });
      // [12-16 가상사건] 「비과세주택여부」는 칸 옆 「…」 창에서 고름(고르기 칸이 아님 — pick 은 옆 「주택수 및 과세특례」의 「과세특례」 글자를 잡았음). 과세면 비워 둠
      if (a.isOneHouseOneFamily) steps.push({ screen: scr, field: '비과세주택여부', value: '1세대1주택 비과세', how: '비과세주택여부 옆 「…」(988,188) 창에서 1세대1주택 비과세 고름', path: 'a' + ai + '.isOneHouseOneFamily' });
      ydkFilingSteps_(steps, missing, scr, c, popts.filingDate);
    });
  });
  return { ok: true, caseId: caseId, steps: steps, missing: missing, gaps: cs.gaps || [],
    차례: '① 양도소득세 창 › 납세자 관리(성명·주민번호·주소 찾기·전화) 저장 ② 납세자 선택 ③ 개별신고서 자산 단추 ④ 신고서 칸 ⑤ 계산·저장 → read 로 계산명세서 읽어 넥스 계산(case_ledger 계산)과 맞댐 ⑥ 같은 해 여러 건이면 합산 신고서 ⑦ 마감·전자신고 파일은 yangdo_press 카드',
    주의: '잠정(추정) 값은 넣기 전에 세무사님께 확인. 넣은 뒤 read 로 다시 읽어 칸 값이 맞는지 본다(화면 글자 읽기라 한두 자 틀릴 수 있음).' };
}
// GAS가 양도코리아를 차례표대로 부림(12-16 세무사님 「양코를 부리는것은 gas만으로도 대부분 가능할 것으로 보인다」) — 넥스가 칸마다 도구를 부르지 않고
//  ydk_plan_ 차례표를 GAS가 한 번에 손 프로그램에 넘긴다(토큰 0). 넣은 칸은 손이 돌려준 got(칸에 실제로 든 글)과 맞대고, 어긋나거나 칸을 못 찾으면 거기서 멈춤.
//  · 넣기만 하고 저장은 opts.save 일 때만(저장 묻는 창은 손이 popup 으로 돌려줌) · 마감·전자신고 파일·지우기는 여기서 안 함(yangdo_press 카드 → 세무사님 [실행])
//  · 주소 찾기·경비 명세처럼 따로 뜨는 창은 manual 로 남김(넥스가 화면 사전·read 로 마저 하거나 세무사님께) · missing 이 있으면 opts.partial 없이는 시작하지 않음
//  · dryRun(기본 true) — 일감 목록만 돌려줌(손에 안 보냄)
// [12-16] 신고 구분·신고일자·무신고가산세 감면 — 세무사님 「가산세 감면은 신고기한과 신고일이 정해지면 자동으로 정해지는 거지」 / 「양코가 자동이 아니면 넥스에 반영해야지」
//  양도코리아는 신고일자를 넣어도 신고불성실 가산세 창 「④ 가산세 감면」이 「5.감면없음」 그대로이고 사람이 고르게 되어 있다(12-16 실제 창) → 넥스 계산기(transferFilingKindJS —
//  국세기본법 §48②2호·3호라목, 신고기한은 §105①·§110①·§5①)로 정한 값을 넣는다. 신고일 = 지금 신고하는 날(넥스가 filingDate로 주거나 오늘). 납부일도 같은 날로 둔다.
function ydkTodayKst_() { return String(Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd')).slice(0, 10); }
function ydkFilingSteps_(steps, missing, scr, c, filingDate) {
  var fd = String(filingDate || '').slice(0, 10) || ydkTodayKst_();
  if (!c || !c.date) { missing.push({ screen: scr, field: '신고구분', path: 'c.date', why: '양도일이 없어 신고 구분·가산세 감면을 정하지 못함' }); return; }
  var r;
  try { r = getUiCalcEngine_().transferFilingKindJS({ transferDate: String(c.date).slice(0, 10), filingDate: fd, landPermitDate: c.landPermitDate || '' }); } catch (e) { r = { error: String(e && e.message || e).slice(0, 120) }; }
  if (!r || r.error) { missing.push({ screen: scr, field: '신고구분', path: 'c.date', why: '신고 구분을 셈하지 못함: ' + (r && r.error || '') }); return; }
  steps.push({ screen: scr, field: '신고구분', value: r.신고구분, how: 'radio', path: 'filing', note: '예정신고기한 ' + r.예정신고기한 + ' · 확정신고기한 ' + r.확정신고기한 + ' · 신고일 ' + fd });
  steps.push({ screen: scr, field: '신고일자', value: fd, how: 'fill', path: 'filing.date' });
  if (/기한후/.test(r.신고구분)) {
    steps.push({ screen: scr, field: '가산세 감면', value: r.양코감면, how: 'penalty', path: 'filing.reduction', 감면율: r.감면율, 적용조문: r.적용조문, 주의: r.양코감면_주의, note: (r.양코감면_주의 ? r.양코감면_주의 + ' · ' : '') + '양도코리아 「④ 가산세 감면」은 저절로 안 고름 — 넥스 계산 ' + (r.감면율 ? Math.round(r.감면율 * 100) + '% 감면' : '감면 없음') + '(' + r.적용조문 + ')' });
    // [12-16] 세무사님 「납부지연일수가 넥스계산이 맞는 것으로 법령검토를 마쳤으면 소신있게 하라」 — 국세기본법 §47의4①1호(법률 제21212호, 2026.7.1 시행)는
    //  「법정납부기한의 다음 날부터 납부일의 전날까지」. 양도코리아 납부불성실 창은 납부일 그날까지 세므로(실제 창 102일) 칸에는 납부일 전날을 넣어
    //  미납기간·미납일수·가산세가 법과 같게 함(실제 창: 2026-12-10 → 2026.09.01~2026.12.10 101일 951,815원). 2026.6.30 이전 납부는 종전 법(납부일까지)대로 그날.
    // [2026.12.23 2027 개정] 법률 제22143호 부칙 제5조① — 법정납부기한이 2027.1.1. 이후면 법도 다시 「납부일까지」라 그날 그대로.
    var lawDl_ = String((/예정/.test(r.신고구분) ? r.예정신고기한 : r.확정신고기한) || '');
    var yp = (fd >= '2026-07-01' && !(lawDl_ >= '2027-01-01')) ? new Date(Date.UTC(Number(fd.slice(0, 4)), Number(fd.slice(5, 7)) - 1, Number(fd.slice(8, 10)) - 1)).toISOString().slice(0, 10) : fd;
    steps.push({ screen: scr, field: '납부일', value: yp, how: 'paylate', path: 'filing.paidDate', 실제납부일: fd, note: '납부지연 가산세 창 납부일 칸 — 실제 납부일 ' + fd + (yp !== fd ? '의 전날 ' + yp + '을 넣음(양도코리아는 칸의 날까지 셈, 법은 납부일 전날까지 — 국세기본법 §47의4①1호)' : '') });
  }
}
function ydkNorm_(s) { return String(s == null ? '' : s).replace(/[\s,\-.]/g, ''); }
// 도로명 주소에서 「도로명 건물번호」만(양도코리아 도로명 주소 창 검색어) — 「서울특별시 종로구 세종대로 209 가상아파트」 → 「세종대로 209」. 못 뽑으면 ''
function ydkRoadKey_(addr) {
  var m = /([가-힣A-Za-z0-9·]+(?:로|길))\s*(\d+(?:-\d+)?)/.exec(String(addr || ''));
  return m ? m[1] + ' ' + m[2] : '';
}
// 지번 주소 글 → { si, gu, dong, san, bon, bu } — 「서울특별시 종로구 세종로 77-6」. 동·읍·면·리·가 이름 다음 번지
function ydkParseJibun_(s) {
  var t = String(s || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  var m = /(?:^|\s)([가-힣0-9]+(?:동|읍|면|리|가|로))\s+(산\s*)?(\d+)(?:-(\d+))?(?:\s|번지|$)/.exec(t);
  if (!m) return null;
  var head = t.slice(0, m.index).trim().split(' '), gu = '', si = '';
  for (var i = head.length - 1; i >= 0; i--) { if (!gu && /(구|군|시)$/.test(head[i])) { gu = head[i]; continue; } if (gu && !si) { si = head[i]; break; } }
  return { si: si, gu: gu, dong: m[1], san: !!m[2], bon: m[3], bu: m[4] || '' };
}
// 신고서 소재지(지번 주소 창)에 넣을 지번 — ① 장부 공부 조회가 남긴 지번 ② 주소 검색(juso.go.kr, 열쇠 있을 때) ③ 장부 소재지가 이미 지번 꼴. 아파트명·동·호는 장부 칸·소재지 글에서
function ydkJibun_(a, L) {
  var loc = String(a.assetLocation || ''), jb = '', src = '';
  try { var pr = ((L || {}).pub || {})[ledgerPubKey_(loc)]; if (pr && pr.v && pr.v.jibun) { jb = String(pr.v.jibun); src = '장부 공부 조회'; } } catch (e) {}
  var p = jb ? ydkParseJibun_(jb) : null, apt = '';
  if (!p && typeof handleSearchAddress === 'function') {
    try {
      var s = handleSearchAddress({ keyword: ydkRoadKey_(loc) || loc }), j = s && !s.error && (s.juso || [])[0];
      if (j && j.jibunAddr) { p = ydkParseJibun_(j.jibunAddr); src = '주소 검색(juso)'; jb = j.jibunAddr; apt = j.bdNm || ''; if (p) { p.si = j.siNm || p.si; p.gu = j.sggNm || p.gu; p.dong = j.emdNm || p.dong; if (j.lnbrMnnm) { p.bon = String(j.lnbrMnnm); p.bu = j.lnbrSlno && j.lnbrSlno !== '0' ? String(j.lnbrSlno) : ''; } p.san = j.mtYn === '1'; } }
      else if (s && s.error) src = '주소 검색 못 함: ' + String(s.error).slice(0, 60);
    } catch (e) { src = '주소 검색 오류'; }
  }
  if (!p && !ydkRoadKey_(loc)) { p = ydkParseJibun_(loc); if (p) { jb = loc; src = '장부 소재지(지번 꼴)'; } }
  if (!p) return { ok: false, why: '지번을 못 찾음 — 양도코리아 소재지는 지번 주소로만 찾음(장부 소재지가 도로명 「' + loc.slice(0, 40) + '」·' + (src || '공부 조회 지번 없음') + ')' };
  if (p.san) return { ok: false, why: '산 번지(' + jb + ') — 지번 주소 창 「특수지」를 사람이 고름' };
  var am = /(\S+(?:아파트|빌라|맨션|타운|오피스텔))/.exec(loc), dm = /(\d+)\s*동\s*(\d+)\s*호/.exec(loc);
  return { ok: true, src: src, text: jb, si: p.si, gu: p.gu, dong: p.dong, bon: p.bon, bu: p.bu,
    apt: String(a.assetBuildingName || apt || (am ? am[1] : '')).slice(0, 40), adong: String(a.assetDong || (dm ? dm[1] : '')).replace(/동$/, ''), aho: String(a.assetHo || (dm ? dm[2] : '')).replace(/호$/, '') };
}
// 칸 이름이 그림 글자라 글자 읽기로 못 찾는 창의 자리 지도(12-16 실제 창에서 잼 — 창 안 자리, 창 963×691일 때만 씀)
//  양도 「납세자 관리」: 칸 이름(성명·주민등록번호·전화번호 등)이 그림이라 fill(label)이 못 찾음 → 칸 가운데를 눌러(tap) 넣고(type) 그 줄을 다시 읽어 맞댐
var YDK_SCREEN_MAP_ = {
  '납세자 관리': { w: 963, h: 691, 신규등록: { x: 743, y: 95 },
    fields: { 성명: { x: 384, y: 210 }, 주민등록번호: { x: 624, y: 210, secret: true }, 전화번호: { x: 384, y: 290 }, 전자우편: { x: 624, y: 290 }, 홈택스ID: { x: 864, y: 290 } } },
  // 양도 신고서 창(제목 「【양도코리아】 이름 ▶ 자산 ▶ …」, 1020×772) — 12-16 화면을 찍어 맞댐. 칸에 넣은 값은 다른 탭(양도계산명세)으로 넘어갈 때 저장됨(넣고 바로 닫으면 안 남음).
  //  마감된 신고서(오른쪽 위 빨간 「마감」)는 칸이 안 옮겨져 첫 칸에 들어감 → 마감해제(「지방세 신고서」 탭 「메모 및 마감」 오른쪽 초록 그림 단추)는 세무사님 [실행] 뒤에만
  //  취득가액은 칸에 바로 넣어도 남음. 필요경비 칸은 상세 창 합계라 바로 넣으면 0으로 남음(12-16 가상사건) — 취득세·등록세는 취득가액 「…」 상세 창 줄에 넣고 「저장」(ydkAcqJob_), 그 밖 경비는 상세 창마다 거래상대방·증빙 줄
  '신고서(양도)': { w: 1020, h: 772, tabY: 63, tabs: { 구분: 44, 환산정보: 95, 건물기준시가계산서: 190, 양도계산명세: 298, '양도세 신고서': 382, '지방세 신고서': 472, '인쇄 및 전자신고': 575 },
    fields: { 양도일자: { x: 221, y: 198 }, 양도가액: { x: 549, y: 198 }, 취득일자: { x: 221, y: 278 }, 취득가액: { x: 221, y: 430 }, 필요경비: { x: 549, y: 430 }, 전용면적: { x: 221, y: 542 }, 토지면적: { x: 549, y: 542 }, 공용면적: { x: 221, y: 582 } },
    radios: { 등기여부: { 등기: { x: 870, y: 272 }, 미등기: { x: 942, y: 272 } }, 비사업용토지여부: { 아니오: { x: 870, y: 311 }, 예: { x: 944, y: 311 } } },
    // 그림 단추(글자 읽기에 안 잡히거나 이름 없는 「…」) — 누르면 따로 창이 뜸. 저장 단추는 그 창 안에 있음
    // [12-16] 「양도세 신고서」 탭 — 신고 구분 라디오(y144)·신고일자 칸·가산세 줄 ▼ 단추(누르면 가산세 창)
    onTab: { 신고구분: '양도세 신고서', 신고일자: '양도세 신고서' },
    filing: { 신고구분: { 예정신고: { x: 38, y: 144 }, 확정신고: { x: 127, y: 144 }, 수정신고: { x: 215, y: 144 }, 예정기한후신고: { x: 303, y: 144 }, 확정기한후신고: { x: 432, y: 144 } },
      신고일자: { x: 892, y: 494 }, 신고불성실: { x: 485, y: 522 }, 납부지연: { x: 485, y: 549 } },
    buttons: { 비과세주택여부: { x: 988, y: 188 }, 주택수및과세특례: { x: 988, y: 230 }, 취득원인: { x: 621, y: 370 }, 취득가액상세: { x: 292, y: 432 }, 필요경비상세: { x: 621, y: 432 }, 감면내용: { x: 988, y: 432 }, 마감해제: { x: 968, y: 393, tab: '지방세 신고서', approval: true }, 마감저장: { x: 908, y: 393, tab: '지방세 신고서', approval: true }, 일괄출력: { x: 836, y: 108, tab: '인쇄 및 전자신고' }, 전자신고오류확인: { x: 940, y: 108, tab: '인쇄 및 전자신고' }, 전자신고파일작성: { x: 921, y: 677, tab: '인쇄 및 전자신고', approval: true }, 원격접속: { x: 66, y: 741, never: true } } }
};
// 그냥 알리는 안내 창(누르면 닫힘) — 「확인」을 눌러 넘어감. 마감·전자신고·지우기를 묻는 창은 여기 없음(손 프로그램 문이 따로 막음)
// 가산세 창(12-16 실제 창에서 잼) — 신고불성실: 「계산입력」을 누르면 기준금액 창(698 넓이)이 뜨고 그 「저장」으로 ① 기준금액이 채워짐, ④ 감면은 고르기 칸
YDK_SCREEN_MAP_['신고불성실 가산세'] = { w: 622, h: 570, 계산입력: { x: 228, y: 188 }, 감면: { x: 600, y: 447 }, 확인: { x: 515, y: 536 }, 기준금액창: { w: 698, 저장: { x: 578, y: 432 } } };
YDK_SCREEN_MAP_['납부불성실 가산세'] = { w: 622, h: 507, 납부일: { x: 465, y: 287 }, 확인: { x: 499, y: 456 } };
function ydkFindWin_(wins, w, h) { return (wins || []).filter(function (x) { return Math.abs(Number(x.w) - w) <= 8 && (!h || Math.abs(Number(x.h) - h) <= 8); })[0] || null; }
var YDK_NOTICE_RE_ = /동일 양도인이 여러번|저장하기를\s*눌러|저장하기를 들려/;
// [12-16] 창(win — 창 목록 한 줄, x·y 는 화면 자리) 안 자리 at(창 기준)에 놓인 글 칸(TextBox·Edit)의 글을 그대로 읽음 — 읽기만. 없거나 못 읽으면 null
function ydkEditTextAt_(win, at) {
  try {
    var ch = ydkRun_({ op: 'children', hwnd: win.hwnd }) || {};
    var sx = Number(win.x) + Number(at.x), sy = Number(win.y) + Number(at.y);
    var c = (ch.children || []).filter(function (k) { return /TextBox|Edit/i.test(String(k.cls)) && sx >= k.x - 2 && sx <= k.x + k.w + 2 && sy >= k.y - 4 && sy <= k.y + k.h + 4; }).sort(function (a, b) { return a.w * a.h - b.w * b.h; })[0];
    if (!c) return null;
    var g = ydkRun_({ op: 'gettext', hwnd: c.hwnd }) || {};
    return g.ok === false || g.text == null ? null : String(g.text);
  } catch (e) { return null; }
}
// 글자 읽기로 다시 읽은 값이 넣은 값과 맞는지 — 글자 읽기가 한두 자 틀릴 수 있어 차례대로 맞는 글자 75% 넘으면 맞음(대강)
function ydkLooseMatch_(got, want) {
  var g = ydkNorm_(got), w = ydkNorm_(want); if (!w) return { ok: true }; if (g.indexOf(w) >= 0) return { ok: true };
  var k = 0; for (var i = 0; i < g.length && k < w.length; i++) if (g.charAt(i) === w.charAt(k)) k++;
  return k / w.length >= 0.75 ? { ok: true, loose: true } : { ok: false };
}
// 가산세 창 하나를 열어 넣고 「확인」 — 열린 창은 크기로 찾음(제목이 「양도코리아 2.0」뿐). 어긋나면 「닫기」 없이 멈춤(창은 사람이 봄)
function ydkPenaltyJob_(j, sheet) {
  // [12-16] 표 칸 ▼는 첫 누름에 칸만 고르고(다른 칸이 글 넣는 중이면 그것부터 끝냄) 두세 번째에 창이 열림 — 실제 양코 창에서 확인
  var M = YDK_SCREEN_MAP_[j.op === 'penalty' ? '신고불성실 가산세' : '납부불성실 가산세'], d = null;
  for (var tr = 0; tr < 3 && !d; tr++) {
    var o = ydkRun_({ op: 'tap', hwnd: sheet.hwnd, x: j.at.x, y: j.at.y, wait: 2500 }) || {}; if (o.ok === false) return o;
    var wl = ydkRun_({ op: 'windows' }) || {}; d = ydkFindWin_(wl.windows, M.w, M.h);
  }
  if (!d) return { ok: false, error: (j.op === 'penalty' ? '신고불성실' : '납부불성실') + ' 가산세 창이 안 열림(크기 ' + M.w + '×' + M.h + ')' };
  var r;
  if (j.op === 'penalty') {
    r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.계산입력.x, y: M.계산입력.y, wait: 2000 }) || {}; if (r.ok === false) return r;
    var wl2 = ydkRun_({ op: 'windows' }) || {}, b = ydkFindWin_(wl2.windows, M.기준금액창.w);
    if (!b) return { ok: false, error: '기준금액 창이 안 열림' };
    r = ydkRun_({ op: 'tap', hwnd: b.hwnd, x: M.기준금액창.저장.x, y: M.기준금액창.저장.y, wait: 2000 }) || {}; if (r.ok === false) return r;
    r = ydkRun_({ op: 'pick', hwnd: d.hwnd, x: M.감면.x, y: M.감면.y, option: j.option }) || {}; if (r.ok === false) return r;
  } else {
    // [12-16] 납부일 칸은 「____-__-__」 틀 칸 — 「-」를 넣으면 거절되고 숫자 8자리만 받음(실제 양코 창에서 확인)
    r = ydkRun_({ op: 'type', hwnd: d.hwnd, x: M.납부일.x, y: M.납부일.y, text: String(j.value).replace(/\D/g, ''), tab: true }) || {}; if (r.ok === false) return r;
  }
  var rd = ydkRun_({ op: 'read', hwnd: d.hwnd, lines: true }) || {}, txt = (rd.lines || []).map(function (l) { return l.text; }).join(' / ').slice(0, 400);
  if (j.op === 'penalty' && ydkNorm_(txt).indexOf(ydkNorm_(String(j.option).slice(0, 2))) < 0) return { ok: false, error: '감면 칸에 「' + j.option + '」이 안 보임 — 창을 열어 둔 채 멈춤', got: txt };
  // [12-16 가상사건] 감면 고르기 목록이 열린 채면 첫 「확인」이 목록을 닫는 데 쓰여 창이 남고 신고서 가산세가 0 — 창이 남아 있으면 한 번 더 누르고, 신고서 그 줄을 다시 읽음
  for (var k = 0; k < 2; k++) {
    r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.확인.x, y: M.확인.y, wait: 1500 }) || {}; if (r.ok === false) return r;
    var wl3 = ydkRun_({ op: 'windows' }) || {}; if (!(wl3.windows || []).some(function (w) { return String(w.hwnd) === String(d.hwnd); })) break;
    if (k === 1) return { ok: false, error: '「확인」을 두 번 눌러도 가산세 창이 안 닫힘 — 창을 열어 둔 채 멈춤', got: txt };
  }
  var sl = ydkRun_({ op: 'read', hwnd: sheet.hwnd, scale: 3, lines: true, y0: j.at.y - 12, y1: j.at.y + 12 }) || {};
  var amt = (sl.lines || []).map(function (l) { return (l.words || []).filter(function (w) { return w.x > 380; }).map(function (w) { return w.t; }).join(' '); }).join(' ').trim();
  return { ok: true, msg: (j.op === 'penalty' ? '감면 「' + j.option + '」 고르고 확인' : '납부일 ' + j.value + ' 넣고 확인') + ' · 신고서 그 줄 「' + amt.slice(0, 60) + '」', got: txt, amount: amt };
}
// [12-16 가상사건] 새로 뜬 창 — 누르기 전 창 목록(before)에 없던 것 중 가장 큰 것(작은 알림 창은 따로)
// 단추를 눌러 새 창을 엶 — 칸에 글을 넣던 중이면 첫 누름은 그 칸만 끝내고 창이 안 뜸(12-16 실제 창) → 세 번까지
function ydkOpenDlg_(win, at, pick) {
  var wl0 = ydkRun_({ op: 'windows' }) || {}, nw = null;
  for (var k = 0; k < 3; k++) {
    var r = ydkRun_({ op: 'tap', hwnd: win.hwnd, x: at.x, y: at.y, wait: 3000 }) || {}; if (r.ok === false) return { err: r };
    nw = ydkNewWins_(wl0.windows); var d = pick(nw); if (d) return { d: d, nw: nw };
  }
  return { nw: nw };
}
function ydkNewWins_(before) {
  var had = {}; (before || []).forEach(function (w) { had[String(w.hwnd)] = 1; });
  var wl = ydkRun_({ op: 'windows' }) || {}, nw = (wl.windows || []).filter(function (w) { return !had[String(w.hwnd)] && (!w.exe || /^yk_|YDKOREA/.test(String(w.exe))); });
  nw.sort(function (a, b) { return (b.w * b.h) - (a.w * a.h); });
  return { all: wl.windows || [], big: nw[0] || null, small: nw.filter(function (w) { return w.w < 400 && w.h < 300; }) };
}
// 칸 하나에 글을 넣고 그 칸 글(TextBox)을 그대로 읽어 맞댐 — 안 맞으면 한 번 더
function ydkTypeCheck_(win, x, y, text) {
  // [12-16 실제 지번 창] 자리 넣기(type x·y)는 막 뜬 창에서 엉뚱한 칸(옆 줄 「호」)에 들어가거나 글 끝에 찌꺼기가 남음 —
  // 칸을 따로 누르고 → 글쇠로 칸 글을 모두 지우고 → 숫자는 글쇠로, 한글은 지금 칸에 글자로 넣은 뒤 그 칸 글을 다시 읽어 맞댐(세 번까지)
  var t = String(text), g = null, num = /^[0-9.-]*$/.test(t);
  for (var k = 0; k < 3; k++) {
    if (k) { try { Utilities.sleep(1500); } catch (e) {} }
    var r = ydkRun_({ op: 'tap', hwnd: win.hwnd, x: x, y: y, wait: 300 }) || {}; if (r.ok === false) return r;
    r = ydkRun_({ op: 'keys', hwnd: win.hwnd, keys: '{END}+{HOME}{DEL}' + (num ? t : ''), wait: 300 }) || {}; if (r.ok === false) return r;
    if (!num && t) { r = ydkRun_({ op: 'type', hwnd: win.hwnd, text: t, wait: 500 }) || {}; if (r.ok === false) return r; }
    g = ydkEditTextAt_(win, { x: x, y: y });
    if (g == null || ydkNorm_(g) === ydkNorm_(t)) return { ok: true, got: g };
  }
  return { ok: false, error: '칸(' + x + ',' + y + ')에 「' + t + '」이 안 들어감', got: g };
}
var YDK_ADDR_MAP_ = {
  // 납세자 관리 「주소」 옆 찾기 단추 → 「도로명 주소」 창(12-16 실제 창): 검색어 칸·검색·첫 줄·확인. 창이 뜰 때 숨은 알림(「검색할 주소명을 입력해주세요」)이 남아 있으면 Enter 로 닫음
  road: { open: { x: 676, y: 249 }, key: { x: 200, y: 166 }, search: { x: 662, y: 166 }, row: { x: 300, y: 250 }, ok: { x: 626, y: 688 } },
  // 신고서 「소재지」 옆 돋보기 → 「주소 및 소재지 검색」(지번 주소, 741×710): 주소명(동 이름)·검색·목록 줄·번지·호·아파트명·동·호·확인
  jibun: { open: { x: 621, y: 317 }, key: { x: 230, y: 170 }, search: { x: 398, y: 170 }, rows: { y0: 236, y1: 470, x: 300, h: 20 }, bon: { x: 381, y: 574 }, bu: { x: 461, y: 574 }, apt: { x: 193, y: 613 }, adong: { x: 381, y: 613 }, aho: { x: 461, y: 613 }, ok: { x: 626, y: 688 } }
};
function ydkAddrJob_(j, win) {
  var M = YDK_ADDR_MAP_[j.kind], r;
  var o = ydkOpenDlg_(win, M.open, function (nw) { return nw.big && nw.big.w >= 500 ? nw.big : null; }); if (o.err) return o.err;
  ((o.nw || {}).small || []).forEach(function (s) { ydkRun_({ op: 'key', hwnd: s.hwnd, key: 'ENTER', wait: 800 }); });
  var d = o.d; if (!d) return { ok: false, error: '주소 찾기 창이 안 열림(세 번 누름)' };
  var key = j.kind === 'road' ? j.key : j.jibun.dong;
  r = ydkTypeCheck_(d, M.key.x, M.key.y, key); if (r.ok === false) return r;
  r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.search.x, y: M.search.y, wait: 3500 }) || {}; if (r.ok === false) return r;
  var rowY = M.row ? M.row.y : null, rowsTxt = '';
  if (j.kind === 'jibun') {
    // 같은 동 이름이 여러 시·군에 있음 — 목록 줄 가운데 구·군 이름(장부 지번)이 든 줄
    var rd = ydkRun_({ op: 'read', hwnd: d.hwnd, scale: 3, lines: true, y0: M.rows.y0, y1: M.rows.y1 }) || {}, ls = (rd.lines || []).filter(function (l) { return Number(l.y) >= M.rows.y0 && Number(l.y) <= M.rows.y1; });
    // [12-16 실제 지번 창] 글자 읽기는 표 칸마다 따로 한 줄(「1」·「서울특별시」·「종로구」·「세종로」) — 높이가 같은 조각을 한 줄로 묶음
    var grp = [];
    ls.slice().sort(function (p, q) { return Number(p.y) - Number(q.y); }).forEach(function (l) { var g = grp[grp.length - 1]; if (g && Math.abs(Number(l.y) - g.y) <= 6) { g.text += ' ' + l.text; } else grp.push({ y: Number(l.y), h: Number(l.h || 16), text: String(l.text || '') }); });
    ls = grp;
    rowsTxt = ls.map(function (l) { return l.text; }).join(' / ').slice(0, 300);
    var hit = ls.filter(function (l) { return j.jibun.gu && ydkLooseMatch_(l.text, j.jibun.gu).ok && ydkNorm_(l.text).indexOf(ydkNorm_(j.jibun.dong).slice(0, 1)) >= 0; })[0];
    if (!hit && ls.length === 1) hit = ls[0];
    if (!hit) return { ok: false, error: '지번 주소 목록에서 「' + j.jibun.gu + ' ' + j.jibun.dong + '」 줄을 못 찾음 — 창을 열어 둔 채 멈춤', got: rowsTxt };
    rowY = Math.round(Number(hit.y) + Number(hit.h || 16) / 2);
  }
  r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: (M.row || M.rows).x, y: rowY, wait: 1200 }) || {}; if (r.ok === false) return r;
  if (j.kind === 'jibun') {
    var J = j.jibun, put = [['bon', J.bon], ['bu', J.bu], ['apt', J.apt], ['adong', J.adong], ['aho', J.aho]];
    for (var q = 0; q < put.length; q++) { if (!put[q][1]) continue; r = ydkTypeCheck_(d, M[put[q][0]].x, M[put[q][0]].y, put[q][1]); if (r.ok === false) return r; }
  }
  r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.ok.x, y: M.ok.y, wait: 2000 }) || {}; if (r.ok === false) return r;
  var wl2 = ydkRun_({ op: 'windows' }) || {};
  if ((wl2.windows || []).some(function (w) { return String(w.hwnd) === String(d.hwnd); })) return { ok: false, error: '「확인」 뒤에도 주소 창이 남음 — 창을 열어 둔 채 멈춤', got: rowsTxt };
  var shown = j.kind === 'jibun' ? ydkEditTextAt_(win, { x: 390, y: 317 }) : null;
  if (j.kind === 'jibun' && shown != null && ydkNorm_(shown).indexOf(ydkNorm_(J.bon)) < 0) return { ok: false, error: '소재지 칸에 번지 「' + J.bon + '」이 안 보임', got: shown };
  return { ok: true, msg: (j.kind === 'road' ? '주소 「' + key + '」 찾아 넣음' : '소재지 지번 「' + j.jibun.text + '」 넣음'), got: shown || '' };
}
// 신고서 「취득가액」 옆 「…」 → 「실거래 취득가액」 상세 창(642×601 표): 매입가액·취득세·등록세 줄에 넣고 「저장」 → 신고서 취득가액이 합계로 바뀜(12-16 실제 창)
var YDK_ACQ_MAP_ = { open: { x: 292, y: 432 }, w: 642, h: 601, rows: { 매입가액: { x: 507, y: 157 }, 취득세: { x: 507, y: 186 }, 등록세: { x: 507, y: 215 } }, save: { x: 521, y: 576 } };
function ydkAcqJob_(j, win) {
  var M = YDK_ACQ_MAP_, r;
  var o = ydkOpenDlg_(win, M.open, function (nw) { return ydkFindWin_(nw.all, M.w, M.h); }); if (o.err) return o.err;
  var d = o.d; if (!d) return { ok: false, error: '취득가액 상세 창이 안 열림(세 번 누름)' };
  for (var k in M.rows) {
    if (!(k in j.rows)) continue;
    r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.rows[k].x, y: M.rows[k].y, wait: 400 }) || {}; if (r.ok === false) return r;
    r = ydkRun_({ op: 'keys', hwnd: d.hwnd, keys: '{END}+{HOME}{DEL}' + Math.round(Number(j.rows[k]) || 0) + '{ENTER}', wait: 500 }) || {}; if (r.ok === false) return r;
  }
  r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: M.save.x, y: M.save.y, wait: 2500 }) || {}; if (r.ok === false) return r;
  var wl2 = ydkRun_({ op: 'windows' }) || {};
  if ((wl2.windows || []).some(function (w) { return String(w.hwnd) === String(d.hwnd); })) ydkRun_({ op: 'close', hwnd: d.hwnd, wait: 1200 });
  var g = ydkEditTextAt_(win, YDK_SCREEN_MAP_['신고서(양도)'].fields.취득가액);
  if (g != null && ydkNorm_(g) !== ydkNorm_(String(j.value))) return { ok: false, error: '저장 뒤 신고서 취득가액이 합계와 다름', got: g };
  return { ok: true, msg: '취득가액 상세(' + Object.keys(j.rows).map(function (k) { return k + ' ' + j.rows[k]; }).join('·') + ') 저장 → 취득가액 ' + (g || '?'), got: g || '' };
}
// 본 창 「납세자 선택」(822,63) → 선택 창 목록에서 이름 줄을 두 번 눌러 고름(12-16 실제 창). 글자 읽기로 이름 줄을 못 찾으면 멈춤
function ydkSelectJob_(j, win) {
  var o = ydkOpenDlg_(win, { x: 822, y: 63 }, function (nw) { return nw.big; }); if (o.err) return o.err;
  var d = o.d, r; if (!d) return { ok: false, error: '납세자 선택 창이 안 열림' };
  var rd = ydkRun_({ op: 'read', hwnd: d.hwnd, scale: 3, lines: true }) || {}, ls = (rd.lines || []).filter(function (l) { return Number(l.y) > 120; });
  var hits = ls.filter(function (l) { return ydkNorm_(l.text).indexOf(ydkNorm_(j.name)) >= 0; });
  if (!hits.length) hits = ls.filter(function (l) { return (l.words || []).some(function (w) { var lm = ydkLooseMatch_(w.t, j.name); return lm.ok && ydkNorm_(w.t).length <= ydkNorm_(j.name).length + 1; }); });
  if (hits.length !== 1) return { ok: false, error: '납세자 선택 창에서 「' + j.name + '」 줄을 ' + (hits.length ? hits.length + '개 찾음(같은 이름)' : '못 찾음') + ' — 창을 열어 둔 채 멈춤', got: ls.map(function (l) { return l.text; }).join(' / ').slice(0, 300) };
  r = ydkRun_({ op: 'tap', hwnd: d.hwnd, x: 71, y: Math.round(Number(hits[0].y) + Number(hits[0].h || 16) / 2), double: true, wait: 3000 }) || {}; if (r.ok === false) return r;
  return { ok: true, msg: '납세자 「' + j.name + '」 고름(신고서 창 제목으로 다시 확인)' };
}
function ydk_autorun_(caseId, opts) {
  opts = opts || {};
  var plan = ydk_plan_(caseId, { filingDate: opts.filingDate }); if (!plan || !plan.ok) return plan || { ok: false, error: '차례표를 만들지 못함' };
  if (plan.세목 === '증여' || plan.세목 === '상속') return { ok: false, need: 'manual', plan: plan, note: plan.세목 + '세는 GAS 한 번에 넣기가 아직 없음(칸 자리 지도는 양도만) — 넥스가 차례표(plan)대로 open·fill·read 로 칸마다 넣는다' };
  if (plan.missing.length && !opts.partial) return { ok: false, need: 'missing', missing: plan.missing, note: '빈 값·서류로 확정 안 된 값이 있어 시작하지 않음 — 세무사님께 묶어 여쭙거나 partial:true(있는 값만 넣기)' };
  var jobs = [], manual = [], lastScreen = '', curTab = '', lastName = '';
  var endGroup = function () { if (/^신고서/.test(lastScreen)) { var sm = YDK_SCREEN_MAP_['신고서(양도)']; jobs.push({ op: 'tap', win: '__dialog', map: '신고서(양도)', x: sm.tabs['양도계산명세'], y: sm.tabY, wait: 2500, again: true, why: lastScreen + ' 칸을 남기려고 「양도계산명세」 탭으로 넘김(넘어갈 때 저장됨)' }); }
    if (/^납세자 관리/.test(lastScreen)) {
      if (!opts.save) { jobs.push({ op: 'stop', why: lastScreen + ' 칸을 넣음 — 화면을 읽어 맞으면 save:true 로 저장하고 이어서' }); return; }
      // [12-16 가상사건] 저장 → 닫기 → 본 창 「납세자 선택」에서 그 납세자를 골라야 자산 단추가 그 사람 신고서를 만듦
      jobs.push({ op: 'open', win: '__dialog', text: '저장', wait: 2500, why: lastScreen + ' 저장' });
      jobs.push({ op: 'open', win: '__dialog', text: '닫기', wait: 1500, why: lastScreen + ' 닫기' });
      if (lastName) jobs.push({ op: 'select', win: '양도소득세', name: lastName, why: '본 창 「납세자 선택」 › ' + lastName });
    } };
  plan.steps.forEach(function (s) {
    if (s.screen === '안내') { manual.push(s); return; }
    var grp = String(s.screen).split(' › ')[0]; // 「납세자 관리 › 주소 찾기」는 같은 납세자 관리 창
    if (grp !== lastScreen) {
      endGroup(); curTab = '';
      if (/^납세자 관리/.test(grp)) {
        jobs.push({ op: 'open', win: '양도소득세', text: '납세자 관리', wait: 2500, why: s.screen + ' 열기' });
        var nm0 = YDK_SCREEN_MAP_['납세자 관리'];
        jobs.push({ op: 'tap', win: '__dialog', x: nm0.신규등록.x, y: nm0.신규등록.y, wait: 1500, map: '납세자 관리', why: s.screen + ' › 신규등록' });
      }
    }
    lastScreen = grp;
    var sheetM = /^신고서/.test(grp) && YDK_SCREEN_MAP_['신고서(양도)'];
    var mapF = /^납세자 관리/.test(grp) ? YDK_SCREEN_MAP_['납세자 관리'].fields[s.field] : (sheetM ? sheetM.fields[s.field] : null);
    var rad = sheetM && sheetM.radios[s.field] && sheetM.radios[s.field][String(s.value)];
    var fm = sheetM && sheetM.filing, onTab = sheetM && sheetM.onTab[s.field === '가산세 감면' || s.field === '납부일' ? '신고구분' : s.field];
    if (onTab && onTab !== curTab) { jobs.push({ op: 'tap', win: '__dialog', map: '신고서(양도)', x: sheetM.tabs[onTab], y: sheetM.tabY, wait: 2000, again: true, why: s.screen + ' › 「' + onTab + '」 탭' }); curTab = onTab; }
    if (fm && s.how === 'radio' && fm.신고구분[String(s.value)]) { var fr = fm.신고구분[String(s.value)]; jobs.push({ op: 'tap', win: '__dialog', map: '신고서(양도)', x: fr.x, y: fr.y, wait: 800, why: s.screen + ' › 신고구분 ' + s.value, path: s.path }); return; }
    if (fm && s.field === '신고일자') { jobs.push({ op: 'put', win: '__dialog', map: '신고서(양도)', at: { x: fm.신고일자.x, y: fm.신고일자.y }, value: String(s.value), why: s.screen + ' › 신고일자', path: s.path }); return; }
    if (fm && s.how === 'penalty') { jobs.push({ op: 'penalty', win: '__dialog', map: '신고서(양도)', at: fm.신고불성실, option: String(s.value), why: s.screen + ' › 신고불성실 가산세 감면 ' + s.value, path: s.path }); return; }
    if (fm && s.how === 'paylate') { jobs.push({ op: 'paylate', win: '__dialog', map: '신고서(양도)', at: fm.납부지연, value: String(s.value), why: s.screen + ' › 납부지연 가산세 납부일 ' + s.value, path: s.path }); return; }
    if (s.field === '성명') lastName = String(s.value);
    if (s.how === 'road' && /^납세자 관리/.test(grp)) { jobs.push({ op: 'addr', kind: 'road', key: s.key, win: '__dialog', map: '납세자 관리', why: s.screen + ' › 「' + s.key + '」', path: s.path }); return; }
    if (s.how === 'jibun' && sheetM) { jobs.push({ op: 'addr', kind: 'jibun', jibun: s.jibun, win: '__dialog', map: '신고서(양도)', why: s.screen + ' › 소재지 지번 ' + s.jibun.text, path: s.path }); return; }
    if (s.how === 'acqdetail' && sheetM) { jobs.push({ op: 'acq', rows: s.rows, value: s.value, win: '__dialog', map: '신고서(양도)', why: s.screen + ' › 취득가액 상세(' + Object.keys(s.rows).join('·') + ')', path: s.path }); return; }
    if (s.field === '자산 단추') {
      jobs.push({ op: 'open', win: '양도소득세', text: String(s.value), wait: 2500, why: '자산 단추 ' + s.value, note: s.note || '' });
      if (s.sil) jobs.push({ op: 'open', win: '양도소득세', text: s.sil, wait: 4000, titleName: lastName, why: '실가 고르기 ' + s.sil + (s.잠정 ? '(잠정)' : '') });
    }
    else if (rad) jobs.push({ op: 'tap', win: '__dialog', map: '신고서(양도)', x: rad.x, y: rad.y, wait: 600, why: s.screen + ' › ' + s.field + ' ' + s.value, path: s.path });
    else if ((s.how === 'fill' || mapF) && mapF) jobs.push({ op: 'put', win: '__dialog', map: sheetM ? '신고서(양도)' : '납세자 관리', at: { x: mapF.x, y: mapF.y }, secret: !!mapF.secret, value: String(s.value), why: s.screen + ' › ' + s.field, path: s.path });
    else if (s.how === 'fill') jobs.push({ op: 'fill', win: '__dialog', label: s.field, value: String(s.value), check: true, why: s.screen + ' › ' + s.field, path: s.path });
    else if (s.how === 'pick') jobs.push({ op: 'pick', win: '__dialog', label: s.field, option: String(s.value), why: s.screen + ' › ' + s.field, path: s.path });
    else manual.push(s);
  });
  endGroup();
  // 신고서 창은 「저장」 단추가 따로 없음 — endGroup 이 「양도계산명세」 탭으로 넘겨 남김(12-16 실제 창: 탭을 넘긴 뒤 닫아도 값이 남고, 넘기지 않고 닫으면 안 남음)
  if (opts.save && !/^신고서/.test(lastScreen)) jobs.push({ op: 'open', win: '__dialog', text: '저장', wait: 2500, why: '신고서 저장' });
  var out = { ok: true, caseId: caseId, dryRun: opts.dryRun !== false, jobs: jobs, manual: manual, done: [], gaps: plan.gaps };
  if (out.dryRun) { out.note = '일감 ' + jobs.length + '개·손으로 남길 것 ' + manual.length + '개 — dryRun:false 로 부르면 손 프로그램이 차례대로 함'; return out; }
  var t0 = Date.now();
  for (var i = 0; i < jobs.length; i++) {
    if (Date.now() - t0 > 270000) { out.ok = false; out.stopAt = i; out.error = '시간이 모자라 여기서 멈춤 — 같은 호출에 from:' + i + ' 로 이어서'; break; }
    if (opts.from && i < Number(opts.from)) continue;
    if (opts.to != null && i > Number(opts.to)) { out.stopAt = i; out.note = 'to:' + opts.to + ' 까지 함'; break; }
    var j = jobs[i];
    if (j.op === 'stop') { out.stopAt = i; out.paused = true; out.note = j.why; return out; }
    var wl = ydkRun_({ op: 'windows' });
    if (!wl || wl.ok === false) { out.ok = false; out.stopAt = i; out.error = (wl && wl.error) || '창 목록을 못 읽음'; break; }
    var wins = wl.windows || [], win = j.win === '__dialog' ? wins.filter(function (w) { return String(w.title).indexOf('양도소득세') < 0 && (!w.exe || w.exe === 'yk_yd14'); }).sort(function (a, b) { return (b.w * b.h) - (a.w * a.h); })[0] : wins.filter(function (w) { return String(w.title).indexOf(j.win) >= 0; })[0]; // 「__dialog」 = 본 창(… - 양도소득세) 위에 뜬 창(납세자 관리·신고서)
    if (!win) { out.ok = false; out.stopAt = i; out.error = '「' + (j.win === '__dialog' ? '뜬 창(납세자 관리·신고서)' : j.win) + '」 창이 없음 — ' + j.why; out.windows = wins.map(function (w) { return w.title; }); break; }
    if (j.map) { var mp = YDK_SCREEN_MAP_[j.map]; if (mp && (Math.abs(Number(win.w) - mp.w) > 6 || Math.abs(Number(win.h) - mp.h) > 6)) { out.ok = false; out.stopAt = i; out.error = '「' + j.map + '」 창 크기(' + win.w + '×' + win.h + ')가 자리 지도(' + mp.w + '×' + mp.h + ')와 달라 자리로 누르지 않음 — ' + j.why; break; } }
    var r;
    if (j.op === 'penalty' || j.op === 'paylate') r = ydkPenaltyJob_(j, win);
    else if (j.op === 'addr') r = ydkAddrJob_(j, win);
    else if (j.op === 'acq') r = ydkAcqJob_(j, win);
    else if (j.op === 'select') r = ydkSelectJob_(j, win);
    else if (j.op === 'put') {
      // 칸 가운데를 누르고 → 그 줄 글을 바꿔 넣고 → 그 칸 둘레를 글자 읽기로 다시 읽어 맞댐
      r = ydkRun_({ op: 'tap', hwnd: win.hwnd, x: j.at.x, y: j.at.y }) || { ok: false, error: '답 없음' };
      // [12-16] type 에도 x·y — 손 2026-12-16a 부터는 같은 차례 안에서 그 칸을 다시 누르고 넣음(신고서 창은 앞으로 올 때마다 커서를 첫 칸으로 돌림). 옛 손은 x·y 를 모름 → 앞의 tap 그대로
      if (r.ok !== false) r = ydkRun_({ op: 'type', hwnd: win.hwnd, text: j.value, clear: true, x: j.at.x, y: j.at.y }) || { ok: false, error: '답 없음' };
      if (r.ok !== false) {
        var rd = ydkRun_({ op: 'read', hwnd: win.hwnd, scale: 3, lines: true, y0: j.at.y - 18, y1: j.at.y + 10 }) || {};
        var got = (rd.lines || []).map(function (l) { return (l.words || []).filter(function (w) { return w.x >= j.at.x - 64 && w.x <= j.at.x + 62 && w.y >= j.at.y - 18 && w.y <= j.at.y + 10; }).map(function (w) { return w.t; }).join(''); }).join('');
        var mt = ydkLooseMatch_(got, j.value);
        // [12-16 가상사건 시험] 글자 읽기가 한글 이름을 틀리게 읽음(「윤길남」→「O기L」) — 그 자리에 글 칸(TextBox)이 있으면 칸 글을 그대로 읽어 맞댐(읽기만)
        if (!mt.ok && !j.secret) { var ex = ydkEditTextAt_(win, j.at); if (ex != null) { got = ex; mt = { ok: String(ex).replace(/[\s,]/g, '') === String(j.value).replace(/[\s,]/g, ''), loose: false }; } }
        r = { ok: mt.ok, msg: mt.ok ? ('넣음' + (mt.loose ? '(글자 읽기로 대강 맞음 — 화면 확인)' : '')) : '넣은 뒤 다시 읽은 글이 다름(넣을 값 ' + j.value.length + '자)' + (j.map === '신고서(양도)' ? ' — 마감된 신고서면 칸이 안 옮겨져 첫 칸(양도일자)에 들어감: 오른쪽 위 빨간 「마감」 표시를 보고 마감해제는 세무사님 [실행] 뒤에' : ''), got: j.secret ? '' : got };
      }
    } else {
      var job = { op: j.op, hwnd: win.hwnd };
      ['text', 'label', 'value', 'option', 'wait', 'x', 'y'].forEach(function (k) { if (j[k] != null) job[k] = j[k]; });
      r = ydkRun_(job) || { ok: false, error: '답 없음' };
      // [12-16 가상사건] 칸에 글을 넣는 중이면 탭 첫 누름은 칸만 끝냄 — 한 번 더(이미 넘어갔으면 같은 탭이라 그대로)
      if (j.again && r.ok !== false) r = ydkRun_(job) || r;
      // 실가 고르기 뒤 신고서 창 제목(「【양도코리아】 이름 ▶ 자산 ▶ 실가」)으로 고른 납세자를 맞댐 — 글자 읽기가 아닌 창 제목이라 정확
      if (j.titleName && r.ok !== false) { var tw = ((ydkRun_({ op: 'windows' }) || {}).windows || []).filter(function (w) { return /【양도코리아】/.test(String(w.title)); })[0]; if (!tw || ydkNorm_(tw.title).indexOf(ydkNorm_(j.titleName)) < 0) r = { ok: false, error: '신고서 창 제목에 「' + j.titleName + '」이 없음(' + (tw ? String(tw.title).slice(0, 40) : '신고서 창 없음') + ') — 다른 납세자로 열렸을 수 있어 멈춤' }; else r.msg = (r.msg || '') + ' · 창 제목 ' + String(tw.title).replace(/\s+/g, ' ').slice(0, 40); }
    }
    // 그냥 알리는 안내 창이면 「확인」으로 닫고 넘어감
    if (r.popup && r.popup.hwnd && YDK_NOTICE_RE_.test(String(r.popup.text || ''))) { var pc = ydkRun_({ op: 'open', hwnd: r.popup.hwnd, text: '확인', wait: 800 }) || {}; if (pc.ok !== false) { r.popupClosed = true; } }
    var rec = { i: i, why: j.why, ok: r.ok !== false, msg: r.msg || r.err || r.error || '' };
    if (j.op === 'put' && r.got) rec.got = r.got;
    if (r.popupClosed) rec.msg += ' · 안내 창 「확인」';
    if (r.need === 'approval') { rec.ok = false; out.ok = false; out.stopAt = i; out.need = 'approval'; out.error = '「' + (r.what || j.text) + '」는 세무사님 [실행] 뒤에만'; out.done.push(rec); break; }
    if (r.popup) rec.popup = String(r.popup.text || '').slice(0, 200);
    if (j.check && r.ok !== false) { rec.got = r.got; if (ydkNorm_(r.got).indexOf(ydkNorm_(j.value)) < 0) { rec.ok = false; rec.msg = '넣은 뒤 칸 글이 다름(넣을 값 ' + j.value.length + '자)'; } }
    out.done.push(rec);
    if (!rec.ok) { out.ok = false; out.stopAt = i; out.error = j.why + ' — ' + rec.msg; break; }
  }
  out.note = out.ok ? ('일감 ' + jobs.length + '개 마침' + (opts.save ? '·저장' : '(저장 안 함 — 화면을 읽어 맞으면 save:true)') + (manual.length ? ' · 손으로 남긴 것 ' + manual.length + '개' : '')) : out.error;
  return out;
}
// 홈택스 신고 화면 파일 칸에 올리기(12-15 세무사님 「검토서에서 정해지거나 넥스에게 개별적으로 지정해준 파일을 홈택스신고시 파일첨부하기로 올리는 것도」)
//  files: [{ enc: 'C:\\ERSDATA 안 전자신고 파일 이름' } | { id: 드라이브 파일 ID(사건 폴더 파일) }] → PC 경로로 바꿔 세무관청 서버 일감(op upload) → NX 커넥터가 그 홈택스 화면 파일 칸에 넣음.
//  제출 단추는 이 길로 누르지 않는다(hometax_press 카드 — 세무사님 [실행]). 드라이브 파일은 사무실 PC에 「J:\\내 드라이브」로 동기화돼 있는 것을 씀.
function ydkDrivePath_(id) {
  var f = DriveApp.getFileById(String(id)), parts = [f.getName()], p = f.getParents(), n = 0;
  while (p.hasNext() && n++ < 25) { var d = p.next(), up = d.getParents(); if (!up.hasNext()) { parts.unshift('내 드라이브'); return 'J:\\' + parts.join('\\'); } parts.unshift(d.getName()); p = up; }
  throw new Error('내 드라이브 안 파일이 아님(공유 드라이브·남의 파일은 PC 경로를 모름): ' + f.getName());
}
function ydk_htxUpload_(input) {
  var list = Array.isArray(input.files) ? input.files.slice(0, 10) : [];
  if (!list.length) return { ok: false, error: 'files 가 필요 — [{enc:"파일이름.enc"}] 또는 [{id:드라이브 파일 ID}]' };
  var paths = [];
  for (var i = 0; i < list.length; i++) {
    var x = list[i] || {};
    if (x.enc) { var nm = String(x.enc).replace(/^.*[\\\/]/, ''); if (!/^[^\\\/:*?"<>|]{1,120}$/.test(nm)) return { ok: false, error: '전자신고 파일 이름이 이상함: ' + nm }; paths.push('C:\\ERSDATA\\' + nm); }
    else if (x.id) { try { paths.push(ydkDrivePath_(x.id)); } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; } }
    else return { ok: false, error: 'files 의 줄마다 enc 또는 id 가 필요' };
  }
  if (typeof govRemote_ !== 'function') return { ok: false, error: '이 판에 세무관청 서버 길이 없음' };
  var menu = String(input.menu || '').replace(/\D/g, '').slice(0, 10);
  var r = ydkHtxJob_({ op: 'upload', menu: menu, files: paths, near: String(input.near || '').slice(0, 40) });
  if (r && r.ok && input.verify) return { ok: true, upload: r, verify: ydk_htxVerify_({ menu: menu, button: input.verify }) };
  if (r && r.need === 'fileaccess') r.say = '크롬 확장프로그램 화면에서 NX 커넥터의 「파일 URL에 대한 액세스 허용」을 켜 주셔야 PC 파일을 올릴 수 있다고 세무사님께 전하세요';
  if (r && r.need === 'login') r.say = '홈택스 로그인이 풀려 있습니다 — 세무사님께 세무대리인으로 다시 로그인해 달라고 전하세요';
  return r;
}
// 홈택스 일감 하나 걸고 답 기다리기(40초씩 네 번까지)
function ydkHtxJob_(job) {
  var put = govRemote_('htx_put_', [job]);
  if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
  var r = null, n = 0;
  do { r = govRemote_('htx_wait_', [put.id]); } while (r && r.__htwait && ++n < 4);
  if (r && r.__htwait) return { ok: false, error: '홈택스 일감이 너무 오래 걸립니다 — 잠시 뒤 다시' };
  return r;
}
// 홈택스 「파일검증」까지만(12-25 세무사님 「홈택스는 파일검증까지 만이다」) — 검증 단추(형식검증·내용검증·검증결과 조회)만 누르고 결과 화면을 읽어 돌려줌.
//  제출·신고·발급 낱말이 든 단추는 세무관청 서버와 커넥터가 둘 다 거절한다 — 제출은 세무사님이 직접(또는 승인 카드).
function ydk_htxVerify_(input) {
  input = input || {};
  if (typeof govRemote_ !== 'function') return { ok: false, error: '이 판에 세무관청 서버 길이 없음' };
  var b = String(input.button || '형식검증하기').replace(/\s+/g, ' ').trim();
  var r = ydkHtxJob_({ op: 'verify', menu: String(input.menu || '').replace(/\D/g, '').slice(0, 10), button: b, rows: 120 });
  if (r && r.need === 'login') r.say = '홈택스 로그인이 풀려 있습니다 — 세무사님께 세무대리인으로 다시 로그인해 달라고 전하세요';
  if (r && r.ok) r.next = '검증 결과(오류 건수·내용)를 읽어 세무사님께 말씀드리고 여기서 멈춘다 — 제출은 세무사님 몫';
  return r;
}
// 세무사님이 카드 [실행]을 누르셨을 때(로그인 표 확인 뒤 job 서버 카드 실행 길) — [실행] 표를 만들고 그 누르기 한 번
function ydk_pressApproved_(p) {
  p = p || {};
  try {
    var tx = String(p.text || '').trim(); if (!tx) return { ok: false, error: '누를 곳 글자(text)가 필요' };
    var ap = ydkRemote_('ydk_approve_', [{ text: tx, what: p.what, by: '세무사님 [실행]' }]);
    if (!ap || !ap.ok) return ap || { ok: false, error: '[실행] 표를 만들지 못함' };
    var wl = ydkRun_({ op: 'windows' }); if (!wl || wl.ok === false) return wl;
    var wins = wl.windows || [], hw = Number(p.hwnd) || 0, win = null;
    if (hw) win = wins.filter(function (w) { return Number(w.hwnd) === hw; })[0];
    else if (p.win) { var q = String(p.win); win = wins.filter(function (w) { return String(w.title).indexOf(q) >= 0; })[0]; }
    if (!win) return { ok: false, error: '그 양도코리아 창이 지금 없습니다', windows: wins.map(function (w) { return { hwnd: w.hwnd, title: w.title }; }) };
    var job = { op: p.x != null && p.y != null ? 'tap' : (p.key ? 'key' : 'open'), hwnd: win.hwnd, ticket: ap.ticket, wait: 3000 };
    if (job.op === 'tap') { job.x = p.x; job.y = p.y; } else if (job.op === 'key') job.key = p.key; else { job.text = tx; if (p.nth) job.nth = p.nth; }
    return ydkRun_(job);
  } catch (e) { return { ok: false, error: '양도코리아 [실행] 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}
// 화면·카드 입구(로그인 표가 있어야 닿는 manageApp_call 길) — Code.js가 YDK_ACTIONS_.indexOf(body.action)만 부름
// [12-16] 차례표(ydk_plan)·차례표 실행(ydk_autorun)도 화면·GAS가 바로(토큰 0) — 넥스가 부르는 도구는 세무사님 화면에서도 직접 누를 수 있게(공통원칙 1절).
//  실행은 넣기까지만(마감·전자신고 파일·지우기는 손 프로그램 문이 [실행] 표 없이는 거절), dryRun 기본 true
var YDK_ACTIONS_ = ['ydk_press', 'ydk_plan', 'ydk_autorun'];
function ydk_dispatch_(body) {
  if (body.action === 'ydk_press') return ydk_pressApproved_(body);
  if (body.action === 'ydk_plan') return ydk_plan_(body.caseId, { filingDate: body.filingDate });
  if (body.action === 'ydk_autorun') return ydk_autorun_(body.caseId, { dryRun: body.dryRun !== false, partial: !!body.partial, save: !!body.save, from: body.from, filingDate: body.filingDate });
  return { error: '알 수 없는 작업: ' + body.action };
}
