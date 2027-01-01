// 금융거래 거래장과 고침 목록 — 드라이브에 두고 꺼내기 [2026.12.25]
//  세무사님: 「수정을 해도 받아들여지지도 않는다」 / 「잘못해도 사용자가 고쳐줄 수가 없는 상황이다」 / 「주인인 내가 읽는 중에는 갱신이 멈춰야」
//  · 고치신 것은 _금융거래_고침.json 하나에만 쌓는다. 보관 파일(_금융거래_검토.json)에는 섞지 않는다 — 그래야 언제든 하나씩 되돌린다.
//  · 화면은 _금융거래_거래장.json(재료 사본)을 본다. 밤에 새로 셈해도 이 사본은 바꾸지 않고 _새.json에 두었다가 세무사님이 누르실 때만 바꾼다.
var FIN_LG_FIX_ = '_금융거래_고침.json', FIN_LG_NOW_ = '_금융거래_거래장.json', FIN_LG_NEW_ = '_금융거래_거래장_새.json';

function finLgRead_(folder, name) {
  var it = folder.getFilesByName(name); if (!it.hasNext()) return null;
  var f = it.next(), t = f.getBlob().getDataAsString('UTF-8');
  if (!t.trim()) return null;
  return JSON.parse(t); // 깨진 파일이면 오류를 드러낸다 — 빈 목록으로 읽으면 고치신 것을 덮어쓴다
}
function finLgWrite_(folder, name, o) {
  var t = JSON.stringify(o), it = folder.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(t); else folder.createFile(name, t, 'application/json');
}
function finLgDrop_(folder, name) { var it = folder.getFilesByName(name); while (it.hasNext()) it.next().setTrashed(true); }
function finFixLoad_(folder) { var j = finLgRead_(folder, FIN_LG_FIX_) || {}; return { fix: Array.isArray(j.fix) ? j.fix : [], n: Number(j.n) || 0 }; }
function finFixHash_(fix) { return (fix || []).length ? finHash32_(JSON.stringify(fix)) : ''; }

// ── 피상속인이 누구인가 — 사건 장부·폴더 이름·통장 예금주를 맞댄다 ──
function finLgName_(s) { return String(s || '').replace(/\(.*?\)|\s/g, ''); }
/** 두 이름이 같은 사람일 수 있는가(통장의 가린 이름 「가*다」 포함) */
function finLgSame_(a, b) {
  a = finLgName_(a); b = finLgName_(b); if (!a || !b) return false; if (a === b) return true;
  if (!/[*○Oo＊]/.test(a + b) || a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a.charAt(i) !== b.charAt(i) && !/[*○Oo＊]/.test(a.charAt(i) + b.charAt(i))) return false;
  return true;
}
/** @returns {이름, 어디서, 물음} — 서로 다르면 물음을 붙인다(통장 예금주와 맞는 쪽을 먼저 쓴다) */
function finLgWho_(book, folderName, client, R, 남) {
  if (남) book = finLgName_(client); // 상속이 아닌 사건은 고객이 곧 계좌 주인
  var paren = 남 ? '' : (/\(([^)]+)\)/.exec(String(folderName || '')) || [])[1] || '', cnt = {};
  (R || []).forEach(function (r) { var h = finLgName_(r.holder); if (/^[가-힣*○＊]{2,5}$/.test(h)) cnt[h] = (cnt[h] || 0) + 1; });
  var hold = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
  var L = [{ v: finLgName_(book), s: 남 ? '사건 고객' : '사건 장부' }, { v: finLgName_(paren), s: '사건 폴더 이름' }].filter(function (x) { return x.v; });
  // 서류를 잘못 읽어 사람 이름이 아닌 글자가 장부에 든 때(「재발급」 등) — 뒤로 돌리고 고를 것에서 뺀다
  var odd = function (v) { return /^(재발급|발급|원본|사본|등본|초본|성명|이름|피상속인|망인|고인|상속인|본인|미상|확인|모름)$/.test(v); };
  L.sort(function (a, b) { return (odd(a.v) ? 1 : 0) - (odd(b.v) ? 1 : 0); });
  var hit = L.filter(function (x) { return hold.some(function (h) { return finLgSame_(h, x.v); }); })[0];
  var top = hold.filter(function (h) { return !/[*○＊]/.test(h); })[0] || '';
  var pick = hit || (hold.length && top ? { v: top, s: '통장 예금주' } : L[0]) || { v: String(client || '').replace(/[\\/:*?"<>|]/g, '').slice(0, 20), s: '고객 이름' };
  var other = []; L.concat(top ? [{ v: top, s: '통장 예금주' }] : []).forEach(function (x) { if (!finLgSame_(x.v, pick.v) && !other.some(function (o) { return o.v === x.v; })) other.push(x); });
  var ask = null;
  // 폴더 괄호가 상속인 이름인 사건도 있으므로 통장·장부가 서로 맞으면 폴더 이름만 다른 것은 묻지 않는다
  var sure = hit && hit.s === '사건 장부' && other.every(function (o) { return o.s === '사건 폴더 이름'; });
  if (pick.s === '고객 이름' || (other.length && !sure) || (hold.length && !hit && L.length) || odd(pick.v))
    ask = { 무엇: '피상속인', 글: '피상속인이 누구인지 서류마다 다릅니다. 지금은 「' + pick.v + '」(' + pick.s + ')으로 셈했습니다.' + other.map(function (o) { return ' ' + o.s + '에는 「' + o.v + '」.'; }).join(''),
      지금: pick.v, 고를것: [pick.v].concat(other.map(function (o) { return o.v; })).filter(function (v) { return !odd(v); }) };
  if (ask && pick.s === '고객 이름') ask.글 = '피상속인 이름을 서류에서 찾지 못했습니다. 지금은 고객 이름 「' + pick.v + '」으로 셈했습니다.';
  if (남) ask = hit || !hold.length ? null : { 무엇: '피상속인', 글: '통장 예금주(' + hold.slice(0, 3).join(' · ') + ')가 사건 고객 「' + finLgName_(client) + '」과 다릅니다. 지금은 「' + pick.v + '」의 계좌로 보고 셈했습니다. 누구의 계좌를 볼지 정해 주세요.', 지금: pick.v, 고를것: [pick.v].concat(other.map(function (o) { return o.v; })) };
  return { 이름: pick.v, 어디서: pick.s, 물음: ask };
}
/** 사건 장부에 적힌 피상속인(확정·잠정) — 장부가 없으면 빈 글 */
function finLgBook_(caseId) {
  try {
    var it = ledgerFolder_().getFilesByName(String(caseId || '').replace(/[^\w-]/g, '_') + '.json'); if (!it.hasNext()) return '';
    var r = ((JSON.parse(it.next().getBlob().getDataAsString('UTF-8')) || {}).rows || {})['i.deceasedName'];
    return r && r.v && !/모름|제외/.test(String(r.state || '')) ? String(r.v) : '';
  } catch (e) { console.warn('사건 장부를 읽지 못함: ' + (e && e.message)); return ''; }
}
/** 사망일 — 사건에 적힌 상속개시일이 서류 짐작보다 먼저. 서로 다르면 묻는다 */
function finLgDay_(c, U) {
  if (U.상속아님) return null;
  var d = String((c || {}).기준일 || '').slice(0, 10); if (!/상속/.test(String((c || {}).세목 || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  var g = U.guess || {}, was = String(g.D || '').slice(0, 10), base = String((U.base || {}).상속개시일 || '').trim();
  if (!was) U.guess = Object.assign({}, g, { D: d, from: '사건에 적힌 상속개시일' });
  return !base && was && was !== d ? { 무엇: '상속개시일', 글: '돌아가신 날이 서류에는 ' + was + ', 사건에는 ' + d + '로 적혀 있습니다.', 지금: was, 고를것: [d, was] } : null;
}

// ── 고침이 보관 파일에 굳지 않게 ──
/** 고침을 덧입힌 V로 시트를 쓴 뒤: 시트에 보인 고침 값을 적어 둔다(다음 거두기 때 세무사님이 시트에 적으신 것으로 오해하지 않게) */
function finFixShown_(U, V) {
  var s = { rows: {}, rel: {}, base: {} }, u = U.rows || {}, v = V.rows || {}, rel = {};
  Object.keys(v).forEach(function (k) { ['상대', '성격', '소명액'].forEach(function (f) { var a = String((u[k] || {})[f] == null ? '' : (u[k] || {})[f]), b = String((v[k] || {})[f] == null ? '' : (v[k] || {})[f]); if (b && a !== b) (s.rows[k] = s.rows[k] || {})[f] = b; }); });
  (U.rel || []).forEach(function (x) { rel[finRvNorm_(x.이름)] = x; });
  (V.rel || []).forEach(function (x) { var n = finRvNorm_(x.이름), o = rel[n], z = {}; ['갈래', '관계', '별칭'].forEach(function (f) { if (x[f] && String(x[f]) !== String((o || {})[f] || '')) z[f] = String(x[f]); }); if (!o) z._새 = 1; if (Object.keys(z).length) s.rel[n] = z; });
  Object.keys(V.base || {}).forEach(function (k) { if (String(V.base[k] || '') !== String((U.base || {})[k] || '')) s.base[k] = String(V.base[k]); });
  var vis = {}; (V.rel || []).forEach(function (x) { vis[finRvNorm_(x.이름)] = 1; });
  s.hid = {}; Object.keys(rel).forEach(function (n) { if (!vis[n]) s.hid[n] = 1; });
  return s;
}
/** 거두기 뒤: 시트 값이 「고침으로 보였던 값」 그대로면 거두기 전 값으로 돌려놓는다. 다르면 세무사님이 시트에 새로 적으신 것이라 그대로 둔다 */
function finFixUnbake_(U, before) {
  var s = U.fxShown; if (!s) return;
  var back = function (o, f, shown, was) { if (!o || String(o[f] == null ? '' : o[f]).trim() !== String(shown).trim()) return; if (was === undefined || was === null || was === '') delete o[f]; else o[f] = was; };
  Object.keys(s.rows || {}).forEach(function (k) {
    var b = (before.rows || {})[k] || {}; Object.keys(s.rows[k]).forEach(function (f) { back(U.rows[k], f, s.rows[k][f], b[f]); });
    if (U.rows[k] && !Object.keys(U.rows[k]).length) delete U.rows[k];
  });
  var was = {}; (before.rel || []).forEach(function (x) { was[finRvNorm_(x.이름)] = x; });
  U.rel = (U.rel || []).filter(function (x) {
    var n = finRvNorm_(x.이름), z = (s.rel || {})[n]; if (!z) return true;
    ['갈래', '관계', '별칭'].forEach(function (f) { if (z[f]) back(x, f, z[f], (was[n] || {})[f]); });
    return !(z._새 && !was[n] && !x.갈래 && !x.관계 && !x.별칭);
  });
  // 고침 때문에 표에서 빠졌던 사람(지점 이름 등)은 시트에 없었을 뿐 지우신 것이 아니다
  var now = {}; U.rel.forEach(function (x) { now[finRvNorm_(x.이름)] = 1; });
  (before.rel || []).forEach(function (x) { if (!now[finRvNorm_(x.이름)] && (s.hid || {})[finRvNorm_(x.이름)]) U.rel.push(x); });
  Object.keys(s.base || {}).forEach(function (k) { back(U.base, k, s.base[k], (before.base || {})[k]); });
}

// ── 거래장 사본 ──
function finLgKeep_(U) { var o = {}; Object.keys(U).forEach(function (k) { if (!/^(sum|at|mod|outHash|lnHash|ver|fxHash|fxShown|sheetId|natShown|relShown|exScan|docsAt)$/.test(k)) o[k] = U[k]; }); return o; }
function finLgPack_(R, U, taxpayer, notTx, learn, asks) {
  var o = { R: R, U: finLgKeep_(U), taxpayer: taxpayer, notTx: notTx || [], learn: learn || null, 물음: (asks || []).filter(Boolean) };
  // 사람 후보는 셈할 때마다 차례가 달라질 수 있어, 달라졌는지는 줄과 정해진 값으로만 본다
  o.지문 = finHash32_(JSON.stringify([R.map(function (r) { return [r.k, r.in, r.out, r.acct, r.상대, r.내용]; }), o.U.rows || {}, o.U.base || {}, (o.U.guess || {}).D || '', (o.U.rel || []).filter(function (x) { return x.갈래 || x.관계; }).map(function (x) { return [x.이름, x.갈래, x.관계, x.별칭]; }), taxpayer, FIN_RV_VER_, FIN_FIX_VERSION_ + (U.상속아님 ? '·상속아님' : '')]));
  o.판 = FIN_FIX_VERSION_; o.at = new Date().toISOString(); return o;
}
/** B에만 있는 거래 수 — 앞에 거래가 끼어들면 뒷줄 잔액이 바뀌므로 잔액·번호를 떼고 통장·날짜·시각·금액으로 견준다 */
function finLgNewN_(A, B) {
  var n = {}, 새 = 0, base = function (r) { return String(r.k).replace(/#\d+$/, '').split('|').slice(0, 5).join('|'); };
  A.forEach(function (r) { var k = base(r); n[k] = (n[k] || 0) + 1; });
  B.forEach(function (r) { var k = base(r); if (n[k]) n[k]--; else 새++; });
  return 새;
}
/** 새 재료를 놓는다 — 처음이면 거래장, 보시던 것이 있고 달라졌으면 「새」 자리에 */
function finLgPut_(folder, P) {
  var now = finLgRead_(folder, FIN_LG_NOW_);
  if (!now) { finLgWrite_(folder, FIN_LG_NOW_, P); return { 처음: true }; }
  if (now.지문 === P.지문) { finLgDrop_(folder, FIN_LG_NEW_); return { 같음: true }; }
  P.새줄 = finLgNewN_(now.R || [], P.R); P.없어진줄 = finLgNewN_(P.R, now.R || []);
  finLgWrite_(folder, FIN_LG_NEW_, P); return { 새: true, 새줄: P.새줄 };
}
function finLgNews_(N) { return N ? { 새줄: N.새줄 || 0, 없어진줄: N.없어진줄 || 0, at: N.at, 글: N.새줄 ? '새 거래 ' + N.새줄 + '줄이 있습니다' : '새로 셈한 결과가 있습니다' } : null; }
/** 거래장이 아직 없는 사건 — 합친 시트를 읽어 만든다(시트는 쓰지 않음) */
function finLgBuild_(c, folder) {
  var last = finStateLoad_(folder).s.last; if (!last || !last.url) return null;
  var id = (/\/d\/([\w-]+)/.exec(last.url) || [])[1]; if (!id) return null;
  var X = finRvRead_(SpreadsheetApp.openById(id)); if (!X) return null;
  var U = finRvLoad_(folder).U; finKindSet_(c, folder.getName(), U);
  var who = finLgWho_(finLgBook_(c.id), folder.getName(), c.고객명 || c.사건명, X.R, U.상속아님), day = finLgDay_(c, U), LN = null;
  try { LN = finLnLoad_().agg; } catch (e) { console.warn('배운 것을 읽지 못함: ' + (e && e.message)); }
  var P = finLgPack_(finFixClone_(X.R), U, who.이름, (last.확인 || []).filter(function (k) { return k.종류 === '거래내역 아님'; }), LN, [who.물음, day]);
  finLgWrite_(folder, FIN_LG_NOW_, P); return P;
}
function finLgFolder_(b) { var c = finCase_((b || {}).caseId); return { c: c, folder: DriveApp.getFolderById(c.폴더ID) }; }
function finLgLock_(fn) { var L = LockService.getScriptLock(); if (!L.tryLock(20000)) return { error: '다른 고침을 저장하는 중입니다. 잠시 뒤 다시 눌러 주세요.' }; try { return fn(); } finally { L.releaseLock(); } }

function finLedgerGet_(b) {
  if ((b || {}).목록만) { var F0 = finLgFolder_(b); return { ok: true, fix: finFixLoad_(F0.folder).fix.map(function (f) { return { id: f.id, 적음: finFixSay_(f), 누가: f.by }; }) }; } // 넥스가 고치신 목록만 볼 때
  var F = finLgFolder_(b), P = finLgRead_(F.folder, FIN_LG_NOW_) || finLgBuild_(F.c, F.folder);
  if (!P) return { ok: true, empty: true, 글: '아직 합친 거래가 없습니다. 통장 파일을 사건 폴더에 넣으시고 「지금 다시 셈」을 눌러 주세요.' };
  var last = finStateLoad_(F.folder).s.last || {};
  return { ok: true, D: { words: finWordsLoad_().words, R: P.R, U: P.U, taxpayer: P.taxpayer, notTx: P.notTx, learn: P.learn }, at: P.at, 물음: P.물음 || [], fix: finFixLoad_(F.folder).fix, 새: finLgNews_(finLgRead_(F.folder, FIN_LG_NEW_)), url: last.url || '' };
}
/** 고침 하나 더하기 — 세무사님(화면)과 넥스(도구)가 같은 길. 결과로 바뀐 줄과 금액을 답한다 */
function finFixAdd_(b) {
  var f = finFixClone_((b || {}).fix || {}), bad = finFixBad_(f); if (bad) return { error: bad };
  var F = finLgFolder_(b);
  return finLgLock_(function () {
    var J = finFixLoad_(F.folder);
    if (f.id && J.fix.some(function (x) { return x.id === f.id; })) return { ok: true, fix: J.fix, 이미: true }; // 같은 요청이 두 번 온 것
    f.id = String(f.id || '').replace(/[^\w-]/g, '').slice(0, 40) || 'f' + Date.now().toString(36) + (J.n + 1); f.at = new Date().toISOString(); f.by = (b || {}).by === '넥스' ? '넥스' : '세무사님';
    var next = J.fix.concat([f]), out = { ok: true, id: f.id, 적음: finFixSay_(f) };
    if (b.답) { // 넥스·말로 고칠 때는 서버가 셈해 답한다(화면은 스스로 셈한다)
      var P = finLgRead_(F.folder, FIN_LG_NOW_) || finLgBuild_(F.c, F.folder); if (!P) return { error: '아직 합친 거래가 없습니다.' };
      P.words = finWordsLoad_().words;
      var df = finFixDiff_(finFixRun_(P, J.fix), finFixRun_(P, next), [f]); out.줄 = df.줄; out.말 = df.말; out.금액 = df.금액;
      if (f.종류 === '흐름') { var has_ = {}; finFixRun_(P, J.fix).rows.forEach(function (r) { has_[r.k] = 1; }); var no_ = f.keys.filter(function (k) { return !has_[k]; });
        if (no_.length) return { error: '거래장에 없는 줄 열쇠 ' + no_.length + '개 — 거래장을 다시 읽고 그 열쇠로 적으세요: ' + no_.slice(0, 3).join(', ') }; }
      if (f.종류 !== '기준' && f.종류 !== '흐름' && !f.흐름 && !df.줄 && !df.금액.length) return { error: f.by === '넥스' ? '맞는 거래가 없거나 세무사님이 이미 정하신 것이라 적지 않았습니다.' : '이 말씀에 맞는 거래가 없어 적지 않았습니다.', 적음: out.적음 };
    }
    finLgWrite_(F.folder, FIN_LG_FIX_, { fix: next, n: J.n + 1 }); out.fix = next; return out;
  });
}
function finFixUndo_(b) {
  var F = finLgFolder_(b);
  return finLgLock_(function () {
    var J = finFixLoad_(F.folder), its = J.fix.filter(function (x) { return x.id === (b || {}).id; })[0];
    if (its && (b || {}).by === '넥스' && its.by !== '넥스') return { error: '세무사님이 고치신 것입니다 — 되돌리라고 하실 때만 되돌립니다.' };
    var left = J.fix.filter(function (x) { return x.id !== (b || {}).id; });
    if (left.length === J.fix.length) return { ok: true, fix: J.fix, 이미: true };
    finLgWrite_(F.folder, FIN_LG_FIX_, { fix: left, n: J.n }); return { ok: true, fix: left };
  });
}
/** 「새로 셈한 결과」로 바꾸기 — 세무사님이 누르실 때만 */
function finLedgerTake_(b) {
  var F = finLgFolder_(b);
  var r = finLgLock_(function () { var N = finLgRead_(F.folder, FIN_LG_NEW_); if (N) { delete N.새줄; delete N.없어진줄; finLgWrite_(F.folder, FIN_LG_NOW_, N); finLgDrop_(F.folder, FIN_LG_NEW_); } return null; });
  return r || finLedgerGet_(b);
}
