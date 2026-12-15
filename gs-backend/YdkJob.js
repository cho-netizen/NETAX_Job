// ============================================================
// [2026-12-11] 넥스 도구 「양도코리아」 — job 서버 쪽 대리(가벼움). 몸은 양도코리아 서버(gs-ydk/Ydk.js).
// 세무사님 12-11 「양도코리아관련하여 허락한다」 → 「별도서버에 구축하라」(세무관청 서버 gs-gov 와 따로).
//  · ydk_nex_(input) — 넥스 도구 yangdo_korea. 읽기 + 켜기: status · windows · read · children · uia · start(꺼져 있으면 켬 — 12-15 세무사님 「꺼져있는 양코를 넥스가 켤 수 있어야 한다」).
//    일감을 양도코리아 서버에 걸고(ydk_put_) PC 손 프로그램이 가져가 한 결과를 기다린다(ydk_wait_, 40초씩 4번까지).
//  · ydkLinkEntry_ — 양도코리아 서버 → job 서버 { action:'__ydklink', op:'verify' }: 연결 열쇠 확인만(되묻는 함수 없음)
// 누르기·글쇠·글자 넣기·저장·마감·전자신고 파일 만들기는 이 도구에 없다(양도코리아 서버도 일감으로 받지 않음).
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
function ydkRun_(job) {
  var put = ydkRemote_('ydk_put_', [job]);
  if (!put || !put.ok) return put || { ok: false, error: '일감을 걸지 못함' };
  var r = null, n = 0;
  do { r = ydkRemote_('ydk_wait_', [put.id]); } while (r && r.__ydkwait && ++n < 4);
  if (r && r.__ydkwait) return { ok: false, error: '양도코리아 일감이 너무 오래 걸립니다 — 잠시 뒤 다시(PC 손 프로그램은 30초마다 일감을 묻습니다)' };
  if (r && r.ok === false && r.err && !r.error) r.error = r.err;
  return r;
}

// 넥스 도구 yangdo_korea
function ydk_nex_(input) {
  input = input || {};
  var a = String(input.action || 'status');
  try {
    if (a === 'status') return ydkRemote_('ydk_status_', []);
    if (['windows', 'read', 'children', 'uia', 'start'].indexOf(a) === -1) return { ok: false, error: '양도코리아 도구가 모르는 action: ' + a + ' (status·windows·read·children·uia·start — 누르기·넣기는 없음)' };
    if (a === 'start') return ydkRun_({ op: 'start' });
    var wl = ydkRun_({ op: 'windows' });
    if (!wl || wl.ok === false) return wl;
    if (a !== 'windows' && !(wl.windows || []).length) { var st = ydkRun_({ op: 'start' }); if (!st || st.ok === false) return st || { ok: false, error: '양도코리아를 켜지 못함' }; wl = ydkRun_({ op: 'windows' }); if (!wl || wl.ok === false) return wl; } // 꺼져 있으면 켜고 읽음
    var wins = (wl.windows || []).map(function (w) { return { hwnd: w.hwnd, title: w.title, prog: w.exe, w: w.w, h: w.h }; });
    if (a === 'windows') return { ok: true, windows: wins, note: wins.length ? '' : '양도코리아가 꺼져 있습니다 — action start로 켤 수 있습니다(read 등은 꺼져 있으면 저절로 켜고 읽음)' };
    var hw = Number(input.hwnd) || 0, win = null;
    if (hw) win = wins.filter(function (w) { return Number(w.hwnd) === hw; })[0];
    else if (input.win) { var q = String(input.win); win = wins.filter(function (w) { return String(w.title).indexOf(q) >= 0; })[0]; }
    else win = wins[0];
    if (!win) return { ok: false, error: '그 창이 없습니다 — windows 로 지금 열린 창을 보세요', windows: wins };
    var job = { op: a, hwnd: win.hwnd };
    if (a === 'read') { ['x0', 'x1', 'y0', 'y1', 'scale'].forEach(function (k) { if (input[k] != null) job[k] = input[k]; }); if (input.lines) job.lines = true; }
    var r = ydkRun_(job);
    if (r && Array.isArray(r.lines)) r.lines = r.lines.map(function (l) { return { x: l.x, y: l.y, text: l.text }; }); // 낱말 자리는 덜어 냄(넥스엔 줄 글·자리면 충분)
    if (r && typeof r === 'object') r.window = win;
    return r;
  } catch (e) { return { ok: false, error: '양도코리아 도구 오류: ' + String(e && e.message || e).slice(0, 200) }; }
}
