// 자리 이름표 [2026-12-31] — 세무사님 「코드에 팀이름을 박다니 한심하다」
//  프로그램은 자리를 바뀌지 않는 번호(judge·transfer…)로만 부르고, 지금 이름은 이름표에서 읽는다. 업무분장표에서 이름을 고치시면 OrgSync.js가 이름표를 함께 고친다
//  이름표 = 업무관리자 폴더의 _조직연동_이름표.json { ids: {번호: 지금 이름}, was: {옛 이름: 번호 또는 지금 이름} }. 부를 때마다 드라이브를 열지 않게 스크립트 속성에 같은 것을 둔다
var OG_IDFILE_ = '_조직연동_이름표.json', OG_IDPROP_ = 'NEXORG_IDS', OG_IDS_MEMO_ = null, OG_NONAME_ = '(이름표를 읽지 못한 자리)';
function og_ids_() {
  if (OG_IDS_MEMO_) return OG_IDS_MEMO_;
  var p = null, v = null;
  try { p = PropertiesService.getScriptProperties(); v = JSON.parse(p.getProperty(OG_IDPROP_) || 'null'); } catch (e) {}
  if (!v || !v.ids) {
    try { var it = getBusinessManagerFolder_().getFilesByName(OG_IDFILE_); if (it.hasNext()) v = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')); } catch (e) { console.error('자리 이름표를 읽지 못함: ' + (e && e.message || e)); }
    if (v && v.ids) { try { p.setProperty(OG_IDPROP_, JSON.stringify(v)); } catch (e) {} }
  }
  if (!v || !v.ids) { console.error('자리 이름표가 없음 — ' + OG_IDFILE_); return { ids: {}, was: {} }; }
  return (OG_IDS_MEMO_ = { ids: v.ids, was: v.was || {} });
}
function og_nm_(id) { return og_ids_().ids[id] || OG_NONAME_; }
// 장부에 남은 옛 이름 → 지금 이름(모르는 이름은 그대로)
function og_now_(name) { var n = String(name || '').normalize('NFC'), m = og_ids_(), w = Object.prototype.hasOwnProperty.call(m.was, n) ? m.was[n] : ''; return w ? m.ids[w] || w : n; }
function og_idOf_(name) { var n = og_now_(name), m = og_ids_().ids; return Object.keys(m).filter(function (k) { return m[k] === n; })[0] || ''; }
function og_was_(id) { var m = og_ids_(); return [og_nm_(id)].concat(Object.keys(m.was).filter(function (n) { return m.was[n] === id || m.was[n] === m.ids[id]; })); }
function og_tx_(s) { return String(s).replace(/\{\{(\w+)\}\}/g, function (m, id) { return og_nm_(id); }); } // 글 속 {{번호}}
