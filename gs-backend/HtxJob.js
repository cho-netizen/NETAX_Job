// ============================================================
// [2026-12-11] 넥스 도구 「홈택스」 — job 서버 쪽 대리(가벼움). 몸은 세무관청 서버(gs-gov — Gov.js·HometaxGov.js).
// 세무사님 12-11 「별도서버 승인」 → 「홈택스관련만 모두 진행하라」. job 서버가 크기 한도 가까이라 여기엔 넘김·기다림·되묻기 입구만 둔다.
//  · htx_nex_(input) — 넥스 도구 hometax. find·status는 세무관청 서버에서 바로, status·menu·open·read·fill은 일감을 걸고 커넥터 답을 기다림(40초씩 4번까지).
//    press(다 등급 — 발급·제출)는 넥스가 직접 부르지 못한다 — job_propose_action 카드로 세무사님 [실행] → htx_pressApproved_.
//  · govLinkEntry_ — 세무관청 서버 → job 서버 { action:'__govlink' }: verify · call(GOV_LINK_FNS_만)
//  · htx_keyHas_ — 커넥터 열쇠 지문 확인(위하고 직통 열쇠와 같은 것 — 기장 서버 bkwt_keyHas_)
// ============================================================
var GOV_SERVER_URL_ = 'https://script.google.com/macros/s/AKfycbypDXsLznzO085vBNP-WUECwD2ck-OpTV57N3lz3-k7HkYfY81GcPo2G4gL85GBaE1K/exec'; // 세무관청 서버 웹 앱 주소(/exec) — 세무사님 편집기 첫 배포 뒤 채움(gs-gov/server-url.txt와 같게)
var GOV_LINK_FNS_ = ['htx_keyHas_', 'tg_send_', 'tg_ready_'];

function govLinkKey_() {
  var P = PropertiesService.getScriptProperties(), k = P.getProperty('GOV_LINK_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); P.setProperty('GOV_LINK_KEY', k); }
  return k;
}
function govRemote_(fn, args) {
  if (!GOV_SERVER_URL_) throw new Error('세무관청 서버가 아직 열리지 않았습니다(편집기 첫 배포 뒤 주소를 넣어야 함)');
  var res, d;
  try { res = UrlFetchApp.fetch(GOV_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ __govlink: { lk: govLinkKey_(), fn: fn, a: args || [] } }), muteHttpExceptions: true }); }
  catch (e) { throw new Error('세무관청 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120)); }
  try { d = JSON.parse(res.getContentText()); } catch (e) { throw new Error('세무관청 서버에 닿지 못함: 답 모양이 틀림(' + res.getResponseCode() + ')'); }
  if (d && d.error) throw new Error('세무관청 서버: ' + d.error);
  return d ? d.r : null;
}
function govLinkEntry_(body) {
  var P = PropertiesService.getScriptProperties(), k = P.getProperty('GOV_LINK_KEY');
  if (!k || typeof body.lk !== 'string' || body.lk !== k) return { error: '인증 실패' };
  if (body.op === 'verify') return { ok: true };
  if (body.op === 'call') {
    if (GOV_LINK_FNS_.indexOf(body.fn) === -1) return { error: 'job 서버가 세무관청 서버에 열지 않은 함수: ' + body.fn };
    try { return { r: JSON.parse(JSON.stringify(globalThis[body.fn].apply(null, Array.isArray(body.a) ? body.a : [])) || null) }; }
    catch (e) { return { error: String(e && e.message || e).slice(0, 300) }; }
  }
  return { error: '모르는 요청' };
}
function htx_keyHas_(h) { return bkwt_keyHas_(h) === true; }

// 넥스 도구 hometax
function htx_nex_(input) {
  input = input || {};
  var a = String(input.action || 'status');
  try {
    if (a === 'find') return govRemote_('htx_find_', [input.q || '']);
    if (a === 'press') return { ok: false, error: '발급·제출 단추는 넥스가 바로 누르지 않습니다 — job_propose_action hometax_press 카드로 세무사님 [실행]을 받으세요' };
    var map = { status: 'status', menus: 'menu', open: 'open', read: 'read', fill: 'fill' };
    if (!map[a]) return { ok: false, error: '홈택스 도구가 모르는 action: ' + a };
    if (a === 'open' && !/^\d{10}$/.test(String(input.menu || ''))) return { ok: false, error: 'open에는 menu(메뉴 번호 10자리 — find 결과의 menu)가 필요' };
    var put = govRemote_('htx_put_', [{ op: map[a], menu: String(input.menu || ''), cond: input.cond || null, search: input.search || '', rows: input.rows || 60, q: input.q || '', fields: input.fields || null }]);
    if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
    var r = null, n = 0;
    do { r = govRemote_('htx_wait_', [put.id]); } while (r && r.__htwait && ++n < 4);
    if (r && r.__htwait) return { ok: false, error: '홈택스 일감이 너무 오래 걸립니다 — 잠시 뒤 다시(커넥터가 홈택스 화면을 여는 중일 수 있음)' };
    if (r && r.need === 'login') r.say = '홈택스 로그인이 풀려 있습니다 — 세무사님께 사무실 PC 크롬에서 세무대리인으로 다시 로그인해 달라고 전하세요(인증서 암호는 넥스가 넣지 않음).';
    return r;
  } catch (e) { return { ok: false, error: '홈택스 도구 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}

// 세무사님이 카드 [실행]을 누르셨을 때(로그인 표 확인 뒤 job 서버 카드 실행 길에서) — 승인 표를 만들고 바로 그 단추 한 번
function htx_pressApproved_(p) {
  p = p || {};
  try {
    var ap = govRemote_('htx_approve_', [{ menu: p.menu, button: p.button, what: p.what, by: '세무사님 [실행]' }]);
    if (!ap || !ap.ok) return ap || { ok: false, error: '승인 표를 만들지 못함' };
    var put = govRemote_('htx_put_', [{ op: 'press', menu: String(p.menu || ''), button: String(p.button || ''), ticket: ap.ticket, fields: p.fields || null }]);
    if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
    var r = null, n = 0;
    do { r = govRemote_('htx_wait_', [put.id]); } while (r && r.__htwait && ++n < 4);
    return r && r.__htwait ? { ok: false, error: '홈택스가 답하지 않음 — 홈택스 화면에서 결과를 확인하세요' } : r;
  } catch (e) { return { ok: false, error: '홈택스 승인 실행 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}

// 화면·카드 입구(로그인 표가 있어야 닿는 manageApp_call 길) — Code.js가 HTX_ACTIONS_.indexOf(body.action)만 부름
var HTX_ACTIONS_ = ['htx_status', 'htx_press', 'wtx_press', 'htx_clients'];
// [2026-12-24 셀프개선 S-0149] 넥스 창 /수임납세자 — 「홈택스에서 수임납세자 찾아줘」를 넥스(유료) 없이 GAS가 바로(0원).
//  홈택스 「기장대리 수임납세자 조회」(0612040000) 화면을 조회구분 수임(또는 해임·미동의)으로 열어 표를 읽기만 한다(가 등급 — 저장·발급 단추 안 누름).
//  q가 있으면 그 이름·번호가 든 줄만 돌려준다. 주민번호는 커넥터가 가려서 준다.
var HTX_CLIENTS_MENU_ = '0612040000';
function htx_clients_(body) {
  var kind = /해임|해지/.test(String(body.kind || '')) ? '해임' : (/미동의/.test(String(body.kind || '')) ? '미동의' : '수임');
  var r = htx_nex_({ action: 'open', menu: HTX_CLIENTS_MENU_, cond: { '조회구분': kind }, search: '조회', rows: 300 });
  if (!r || r.ok === false || r.need === 'login' || r.login === true) return r && (r.ok === false || r.need || r.login) ? (r.ok === false ? r : { ok: false, need: 'login', error: r.say || '홈택스 로그인이 풀려 있습니다' }) : { ok: false, error: '홈택스에서 답이 없습니다' };
  var grids = (r.grids || []).filter(function (g) { return g && g.rows && g.rows.length; });
  var g = grids.sort(function (a, b) { return (b.total || 0) - (a.total || 0); })[0] || null;
  var q = String(body.q || '').replace(/s+/g, '');
  var rows = g ? g.rows : [];
  if (q) rows = rows.filter(function (row) { return Object.keys(row).some(function (k) { return String(row[k] || '').replace(/[s-]+/g, '').indexOf(q.replace(/-/g, '')) >= 0; }); });
  return { ok: true, kind: kind, cols: g ? g.cols : [], total: g ? g.total : 0, rows: rows.slice(0, 200), shown: g ? g.rows.length : 0, q: q, note: r.note || [], title: r.title || '' };
}
function htx_dispatch_(body) {
  if (body.action === 'wtx_press') return wtx_pressApproved_(body);
  if (body.action === 'htx_status') { try { return { ok: true, server: GOV_SERVER_URL_ ? govRemote_('htx_status_', []) : null, open: !!GOV_SERVER_URL_ }; } catch (e) { return { ok: false, error: e.message }; } }
  if (body.action === 'htx_press') return htx_pressApproved_(body);
  if (body.action === 'htx_clients') { try { return htx_clients_(body); } catch (e) { return { ok: false, error: '홈택스 수임납세자 조회 오류: ' + String(e && e.message || e).slice(0, 200) }; } }
  return { error: '알 수 없는 작업: ' + body.action };
}
// ============================================================
// [2026-12-11 위택스 2단계] 넥스 도구 「위택스」 — 홈택스와 같은 세무관청 서버·같은 커넥터 줄(gs-gov/WetaxGov.js). 세무사님 「속행하라」 · 「위텍스에 시스템 문의하지 말고 진행하라」
//  · 화면은 주소(/etr·/etq·/tcp/….do — wetax find로 찾음). 가 읽기 status·find·menus·open·read · 나 fill(칸만, 저장·다음 단추 안 누름)
//  · 다(신고·신청·등록·발급)는 넥스 카드 wetax_press → 세무사님 [실행] → 승인 표 → 그 단추 한 번. 납부·결제는 없음.
// ============================================================
function wtx_nex_(input) {
  input = input || {};
  var a = String(input.action || 'status');
  try {
    if (a === 'find') return govRemote_('wtx_find_', [input.q || '']);
    if (a === 'menus') return govRemote_('wtx_menus_', [input.q || '']);
    if (a === 'press') return { ok: false, error: '신고·신청·등록·발급 단추는 넥스가 바로 누르지 않습니다 — job_propose_action wetax_press 카드로 세무사님 [실행]을 받으세요' };
    if (['status', 'open', 'read', 'fill', 'step'].indexOf(a) < 0) return { ok: false, error: '위택스 도구가 모르는 action: ' + a };
    if (a === 'step' && !input.button) return { ok: false, error: 'step에는 button(다음·이전·세액계산·조회 가운데 하나)이 필요' };
    var url = String(input.url || '');
    if ((a === 'open') && !/^\/(etr|etq|tcp)\/[A-Za-z0-9\/]+\.do$/.test(url)) return { ok: false, error: 'open에는 url(wetax find 결과의 url)이 필요' };
    var put = govRemote_('wtx_put_', [{ op: a, url: url, cond: input.cond || null, search: input.search || '', rows: input.rows || 60, fields: input.fields || null, button: String(input.button || '') }]);
    if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
    var r = null, n = 0;
    do { r = govRemote_('wtx_wait_', [put.id]); } while (r && r.__htwait && ++n < 4);
    if (r && r.__htwait) return { ok: false, error: '위택스 일감이 너무 오래 걸립니다 — 잠시 뒤 다시' };
    if (r && r.need === 'login') r.say = '위택스 로그인이 풀려 있습니다 — 세무사님께 사무실 PC 크롬에서 위택스에 세무대리인으로 다시 로그인해 달라고 전하세요(인증서 암호는 넥스가 넣지 않음).';
    return r;
  } catch (e) { return { ok: false, error: '위택스 도구 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}
function wtx_pressApproved_(p) {
  p = p || {};
  try {
    var ap = govRemote_('wtx_approve_', [{ url: p.url, button: p.button, what: p.what, by: '세무사님 [실행]' }]);
    if (!ap || !ap.ok) return ap || { ok: false, error: '승인 표를 만들지 못함' };
    var put = govRemote_('wtx_put_', [{ op: 'press', url: String(p.url || ''), button: String(p.button || ''), ticket: ap.ticket }]);
    if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
    var r = null, n = 0;
    do { r = govRemote_('wtx_wait_', [put.id]); } while (r && r.__htwait && ++n < 4);
    return r && r.__htwait ? { ok: false, error: '위택스가 답하지 않음 — 위택스 화면에서 결과를 확인하세요' } : r;
  } catch (e) { return { ok: false, error: '위택스 승인 실행 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}
