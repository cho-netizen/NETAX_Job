// ============================================================
// [2026-12-24] 빠른 자리 — 사건·고객 목록에 보이는 칸의 사본을 넣는 쪽(GAS)
//  세무사님 「땜빵만 하려말고 근본적인 개선책을 마련하라」 → 「권커푸배」. 계획서 총괄관리자/_기록/속도_근본개선_계획서_20261224.html 1단계
//  원본은 늘 작업관리·고객관리 시트. 받는 쪽은 cloudrun-eum/mirror.js(출입증 서버), 읽는 쪽은 manage/script.html nxMir_
//   ① 화면에서 저장하면 그 줄만 바로(fmAfter_ — manageApp_call 끝)
//   ② 그 밖의 길(넥스·예약·다른 서버)로 시트가 바뀌면 1분 틱이 알아채 전부 맞댐(3분에 한 번까지) — 안 바뀐 때는 읽지 않는다
//   ③ 10분마다 살아 있음 표시 + 시트 고친 때 다시 확인(②를 놓쳤을 때) — 40분 끊기면 화면은 스스로 예전 길로 간다
//   ④ 새벽 4시 전부 맞대 어긋난 줄 수를 적고, 있으면 아침 브리핑에 한 줄
//  끄기: 스크립트 속성 FM_OFF=1 (다음 틱에 화면이 모두 예전 길로). 주민번호·계좌·사건개요는 보내지 않는다(아래 FM_LISTS_의 칸만)
// ============================================================
const FM_LISTS_ = {
  cases: { f: ['id', '고객ID', '고객명', '사건명', '세목', '업무유형', '담당자', '의뢰일', '기준일', '법정일', '완료전법정일', '납세자', '상태', '생성일', '수정일'],
    sheet: function () { return WORK_SHEET_ID; }, read: function () { const r = work_getCases({}); return r && r.success !== false && Array.isArray(r.cases) ? r.cases : null; } },
  clients: { f: ['id', '성명', '전화번호', '구분', '등록일', '수정일'],
    sheet: function () { return CLIENT_SHEET_ID; }, read: function () { const r = client_getClients({}); return r && r.success !== false && Array.isArray(r.clients) ? r.clients : null; } }
};
const FM_SAVE_ = { work_create_case: ['cases', 'case'], work_update_case: ['cases', 'case'], work_delete_case: ['cases', ''], client_create_client: ['clients', 'client'], client_update_client: ['clients', 'client'], client_delete_client: ['clients', ''] };
const FM_GAP_MS_ = 180000; // 전부 맞대기 사이 가장 짧은 간격(1분 틱 시간을 아낌)

function fmOff_() { return /^(1|true|on|켬)$/i.test(String(PropertiesService.getScriptProperties().getProperty('FM_OFF') || '').trim()); }
function fmPut_(q) {
  const p = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache(), key = 't6_idtoken_v1'; // 직결과 같은 신분 토큰(50분 기억)
  const url = String(p.getProperty('EUMFS_URL') || EUMFS_URL_DEFAULT_).trim().replace(/\/+$/, '');
  for (let i = 0; i < 2; i++) {
    let tok = i ? null : c.get(key); if (!tok) { tok = ScriptApp.getIdentityToken(); try { c.put(key, tok, 3000); } catch (e) {} }
    const r = UrlFetchApp.fetch(url + '/mirput', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify(q), muteHttpExceptions: true });
    if (r.getResponseCode() === 403 && !i) continue; // 기억한 토큰이 낡음 — 새로 받아 한 번 더
    let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
    if (!j) throw new Error('빠른 자리 HTTP ' + r.getResponseCode());
    return j;
  }
}
function fmLite_(list, row) { const o = {}; FM_LISTS_[list].f.forEach(function (k) { o[k] = row[k]; }); return o; }
function fmHash_(row) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(row), Utilities.Charset.UTF_8)); }
function fmStat_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('FM_STAT') || '{}') || {}; } catch (e) { return {}; } }
function fmStatPut_(s) { try { PropertiesService.getScriptProperties().setProperty('FM_STAT', JSON.stringify(s)); } catch (e) {} }

// ① 저장 답에 담긴 그 줄만 — 저장을 늦추거나 막지 않는다(실패하면 ②가 1~3분 안에 맞춤)
function fmAfter_(action, body, res) {
  const m = FM_SAVE_[action]; if (!m || !res || res.success === false || res.error || fmOff_()) return;
  try {
    const row = m[1] ? res[m[1]] : null, id = body && body.id;
    if (m[1] ? !(row && row.id) : !id) return;
    fmPut_(m[1] ? { op: 'rows', list: m[0], rows: [fmLite_(m[0], row)] } : { op: 'rows', list: m[0], del: [String(id)] });
  } catch (e) { try { console.log('[빠른 자리] 바로 넣기 실패(1분 틱이 맞춤): ' + (e && e.message || e)); } catch (e2) {} }
}
// 드라이브 「바뀐 것 목록」(1분 틱)이 지나가며 알려 준다 — 읽는 값 없음
function fmSeen_(fileId) {
  Object.keys(FM_LISTS_).forEach(function (l) { if (fileId === FM_LISTS_[l].sheet()) { try { CacheService.getScriptCache().put('fm_need_' + l, '1', 21600); } catch (e) {} } });
}
function fmFull_(list, st) {
  const t0 = Date.now(), rows = FM_LISTS_[list].read(); if (!rows) return null;
  const j = fmPut_({ op: 'full', list: list, readAt: t0, rows: rows.map(function (r) { const o = fmLite_(list, r); o._h = fmHash_(r); return o; }) });
  if (!j || !j.ok) { if (j && j.guard) return j; throw new Error('빠른 자리가 받지 않음: ' + JSON.stringify(j).slice(0, 80)); }
  st[list] = { at: t0, n: j.n, chg: (j.diff || {}).chg + (j.diff || {}).add + (j.diff || {}).del, ms: Date.now() - t0 };
  return j;
}
function fmTick_(force) {
  const p = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache(), st = fmStat_(), now = Date.now(), out = {};
  if (fmOff_()) { if (!st.off) { try { fmPut_({ op: 'beat', off: true }); st.off = true; fmStatPut_(st); } catch (e) {} } return { off: true }; }
  const hm = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), day = hm.slice(0, 10), night = hm.slice(11, 13) === '04' && st.night !== day;
  const slow = force || night || st.off || now - (st.beat || 0) > 570000;
  let dirty = false;
  try {
    let mis = 0;
    Object.keys(FM_LISTS_).forEach(function (l) {
      const s = st[l] || {}, k = 'fm_need_' + l; let need = force || !s.at || c.get(k) === '1', calm = false;
      if (slow) { const lu = DriveApp.getFileById(FM_LISTS_[l].sheet()).getLastUpdated().getTime(); if (lu > (s.at || 0) - 5000) need = true; else calm = true; }
      if (night) need = true;
      if (!need || (!force && !night && now - (s.at || 0) < FM_GAP_MS_)) return;
      c.remove(k); const j = fmFull_(l, st); out[l] = j; dirty = true;
      if (!j) c.put(k, '1', 21600);
      else if (night && calm && j.diff) mis += j.diff.chg + j.diff.add + j.diff.del; // 시트가 그대로인데 사본이 달랐던 줄 = 진짜 어긋남
    });
    if (night) { st.night = day; st.mis = mis; dirty = true; }
    if (slow) { fmPut_({ op: 'beat', off: false }); st.beat = now; delete st.off; dirty = true; }
    if (st.err) { delete st.err; delete st.errAt; dirty = true; }
  } catch (e) { st.err = String(e && e.message || e).slice(0, 120); if (!st.errAt) st.errAt = now; dirty = true; out.error = st.err; Object.keys(FM_LISTS_).forEach(function (l) { try { c.put('fm_need_' + l, '1', 21600); } catch (e2) {} }); }
  if (dirty) fmStatPut_(st);
  return out;
}
// 아침 브리핑 — 탈이 있는 날만 한 줄
function fm_briefLine_() {
  const st = fmStat_(); if (fmOff_()) return '';
  if (st.err && Date.now() - (st.errAt || 0) > 2400000) return '· 목록 사본이 멈춤(화면은 예전 길로 느리게 뜸): ' + st.err.slice(0, 60);
  return st.mis > 0 ? '· 목록 사본과 원본이 새벽에 ' + st.mis + '줄 달라 맞춤' : '';
}
function fmSeam_() {
  if (fmOff_()) return '';
  if (String(manageApp_call).indexOf('fmAfter_') === -1) return '저장한 줄을 빠른 자리에 바로 넣지 않음';
  if (String(cpPrereadTick).indexOf('fmTick_') === -1) return '1분 틱이 빠른 자리를 맞추지 않음';
  const j = fmPut_({ op: 'beat' }); if (!j || (!j.ok && !j.guard)) return '빠른 자리가 받지 않음: ' + String(j && j.error || '');
  const st = fmStat_(); return st.err ? '빠른 자리 맞추기 오류: ' + st.err : '';
}
