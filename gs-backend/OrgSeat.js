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

// ---- 밤에 저절로 도는 일마다 결과를 볼 자리 [2027-01-02] — 세무사님 「종전처럼 담당도 없이 일이 돌아가는 것이 남아 있는지 점검해 보라」 → 「제대로 고쳐라」
//  돌리는 것은 프로그램이지만, 안 돌거나 이상이 나오면 아래 자리가 처리한다. 밤 일을 새로 더하면 여기에도 한 줄(tools/night-team-check.js가 빠진 것을 잡는다)
var OG_NIGHT_ = {
  '야간 점검': 'law', '개선요구사항 처리': 'innov', '현금영수증 자동 인식': 'contract', '예약 연결 후보 점검': 'client', '아침 알림 트리거 확인': 'secretary', '자가점검': 'maint', '서류 회귀시험': 'docs',
  '환경 감시 트리거 확인': 'taxlaw', '서류 미리 읽기 트리거 확인': 'docs', 'AI 회의 트리거 확인': 'hr', '지침 AI 점검 트리거 확인': 'law', '지침·템플릿 정비 판정': 'law', '노하우 색인 맞추기': 'law',
  '개선 후보 보고서 예약': 'innov', '홈택스 수금 가져오기': 'contract', '보고서 인덱스 재구성': 'report', '혼자 도는 점검': 'cases'
};
// 「어젯밤 점검」 줄 이름 → 자리
var OG_NIGHT_ROW_ = [[/야간 자동점검/, 'maint'], [/시스템 자기점검/, 'law'], [/빠진 기능 감시/, 'maint'], [/개선 후보/, 'innov'], [/승인 대기 수정안/, 'maint'], [/환경 감시/, 'taxlaw'], [/자가점검/, 'maint'], [/템플릿 점검/, 'report']];
// 혼자 도는 점검(AutoWatch.js awNightly_)의 갈래 → 자리
var OG_NIGHT_AW_ = { 정리: 'cases', 기한: 'cases', 미수: 'contract', 멈춤: 'cases', 질문정리: 'cases', 공유거둠: 'security', 공유: 'security', 장부건강: 'cases' };
function og_nightRow_(label) { var h = OG_NIGHT_ROW_.filter(function (x) { return x[0].test(String(label || '')); })[0]; return og_nm_(h ? h[1] : 'maint'); }
// 밤 일 하나가 실패하면 맡은 자리와 함께 남긴다(전에는 서버 기록에만 남아 아무도 몰랐다)
var OG_NIGHT_BAD_ = [];
function og_nightFail_(label, err) { var m = String(err && err.message || err).slice(0, 160); console.error(label + ' 실패: ' + m); OG_NIGHT_BAD_.push({ label: label, id: OG_NIGHT_[label] || 'maint', msg: m }); og_nightSave_(); }
function og_nightSave_() { try { PropertiesService.getScriptProperties().setProperty('OG_NIGHT_FAIL', JSON.stringify({ at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), bad: OG_NIGHT_BAD_.slice(0, 20) })); } catch (e) {} }
function og_nightItem_() {
  var f = null; try { f = JSON.parse(PropertiesService.getScriptProperties().getProperty('OG_NIGHT_FAIL') || 'null'); } catch (e) {}
  if (!f || !f.at) return null;
  var b = f.bad || [], t = []; b.forEach(function (x) { var n = og_nm_(x.id); if (t.indexOf(n) === -1) t.push(n); });
  return { label: '밤 일 실패', ok: !b.length, failLabel: '실패 ' + b.length + '건', date: f.at.slice(0, 10), team: t.join(', '), message: b.length ? b.map(function (x) { return og_nm_(x.id) + ' — ' + x.label + ': ' + x.msg; }).join('\n') : f.at + ' — 새벽 2시 일이 모두 끝까지 돎' };
}
