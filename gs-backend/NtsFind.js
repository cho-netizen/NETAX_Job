// ============================================================
// [2026.12.25] 예규·판례를 잘 찾아내기 + 지워진 예규 가려내기 (토큰 0)
//  - 계획서: 총괄관리자/_기록/택스캔버스_기능흡수_계획서_20261225.html (흡수 8·1·2)
//  - 말 풀기(쟁점 → 찾을 말 여럿)와 마지막 고르기는 넥스 몫, 여러 번 찾기·겹침 합치기·쟁점 가까운 순으로 줄 세우기는 GAS 몫.
//  - 자료는 국세법령정보시스템(예규·판례·심판례 전부, 로그인 없는 공개 찾기). 부르는 간격·하루 한도는 CiteCheck.js ntsPost_가 지킨다.
//  - 지워진 예규 = 같은 누리집의 「세법해석정비」 목록. 드라이브 업무관리자/_지워진예규.json 한 장에 두고 매주 새 것만 더한다.
// ============================================================
var NTF_PAGE_ = 300;          // 한 번에 받는 글 수
var NTF_WORDS_MAX_ = 6;       // 한 쟁점에 바꿔 찾는 말 수
var NTF_TAX_ = { 법인: '303', 종소: '305', 종합소득: '305', 소득: '305', 상증: '306', 상속: '306', 증여: '306', 양도: '307', 부가: '308', 종부: '311', 원천: '312', 기타: '999' };
var NTF_WIN_ = /^(국패|일부국패|인용|일부인용|채택|일부채택|취소|경정)/;   // 납세자 쪽(일부 포함)
var NTF_LOSE_ = /^(국승|기각|각하|불채택)/;                                  // 과세관청 쪽
var NTF_JOSA_ = /(으로서|으로써|에서의|으로|에서|에게|부터|까지|이라는|라는|이란|하는|하여|되는|된|의|을|를|은|는|이|가|에|와|과|로|도|한|할)$/;
var NTF_STOP_ = /^(여부|경우|해당|관련|대한|대하여|따른|있는|없는|아니|판단|적용|기준|방법|쟁점|청구|처분|당부|주장|사실|이건|그리고|또는|및|수|것|등)$/;

function ntfSide_(r) { r = String(r || ''); return NTF_WIN_.test(r) ? '납세자' : NTF_LOSE_.test(r) ? '과세관청' : ''; }
// 말 → 낱말(조사 뗌, 두 글자 이상)
function ntfTokens_(s) {
  const seen = {};
  return String(s || '').replace(/제\s*(\d+)\s*조/g, '제$1조').split(/[^가-힣A-Za-z0-9]+/).map(function (w) {
    w = w.trim(); const c = w.replace(NTF_JOSA_, ''); return c.length >= 2 ? c : w;
  }).filter(function (w) { if (w.length < 2 || NTF_STOP_.test(w) || seen[w]) return false; seen[w] = 1; return true; });
}
// 찾을 말에서 사람을 알아볼 숫자(주민번호·전화·계좌)를 뺀다
function ntfSafe_(s) { return String(s || '').replace(/\d{6}\s*-\s*\d{5,7}/g, ' ').replace(/01\d[-\s]?\d{3,4}[-\s]?\d{4}/g, ' ').replace(/\d{9,}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }

// 창고 찾기 한 번 — kind 'case'(판례·심판례·심사·이의·적부) | 'ruling'(예규·해석례)
function ntfPull_(kw, kind, o) {
  const pd = { startCount: 1, viewCount: o.count || NTF_PAGE_, schDtBase: 'DCM_RGT_DTM', bltnStrtDt: o.from || '', bltnEndDt: o.to || '', dcmClCdCtl: [], exclVcbCtl: [], icldVcbCtl: Array.isArray(kw) ? kw.map(String) : [String(kw)], ntstTlawClCdList: o.taxCd ? [o.taxCd] : [], sortField: o.sort || 'DCM_RGT_DTM/DESC', dcsThanRsltClCtl: [] };
  if (o.lawCd) pd.rltnStttCtl = [String(o.lawCd)]; // 조문으로 거르기(NtsSets.js) — 법령번호_조가지_
  if (kind === 'case') Object.assign(pd, { collectionName: 'precedent,precedent_gr', prtsPrdcOrgnClCtl: ['51', '52', '53', '54'], prtsHpnnClCtl: ['01', '02', '03'], prtsDcsTypeClCtl: ['', '01', '10', '11', '12', '22', '23', '24', '99'], prtsAttrYrCtl: ['', ''], prtsPrgrStatCtl: ['', '', ''] });
  else Object.assign(pd, { collectionName: 'question,question_gr', qstnPrdcOrgnClCtl: ['01', '02', '03', '06'] });
  const d = ntsPost_('ASIPDI002PR01', pd);
  let 건수 = 0;
  (d.top || []).forEach(function (t) { (((t || {}).categoryMap || {}).SUB_ID_CATEGORY || []).forEach(function (c) { 건수 += Number(c.count) || 0; }); });
  const list = (d.body || []).map(function (x) { return x && x.dcm; }).filter(function (m) { return m && m.DOC_ID; }).map(function (m) {
    return {
      id: String(m.DOC_ID), 번호: ntsClean_(m.NTST_DCM_DSCM_CNTN), 제목: ntsClean_(m.TTL || ''), 요지: ntsClean_(m.GIST_CNTN || '').slice(0, 700), 몸: ntsClean_(String(m.CNTN || '') + ' ' + String(m.FILE_CN || '')).slice(0, 1500),
      결과: ntsClean_(m.NTST_DCM_DCS_CL_NM || ''), 세목: ntsClean_(m.NTST_TLAW_CL_SHRG_NM || m.NTST_TLAW_CL_NM || ''), 종류: ntsClean_(m.NTST_DCM_CL_NM || ''), 귀속: ntsClean_(m.ATTR_YR || ''), 확정: String(m.NTST_LWS_DFNT_YN || '') === 'Y',
      날짜: String(m.DCM_RGT_DTM_S || m.NTST_DCM_RGT_DT || '').replace(/\D/g, '').slice(0, 8),
      조문: o.sets ? String(m.RFRN_QUT_NTST_DCM_ID || '').split(',').map(function (c) { return c.trim(); }).filter(Boolean) : undefined
    };
  });
  return { 건수: Math.max(건수, list.length), list: list };
}

// 줄 세우기 — 쟁점 낱말이 제목·요지·원문 토막에 얼마나 들었나(드문 낱말일수록 무겁게) + 몇 가지 말에 걸렸나
function ntfRank_(pool, toks) {
  const N = Math.max(1, pool.length);
  const w = toks.map(function (t) { const df = pool.filter(function (x) { return (x.제목 + ' ' + x.요지).indexOf(t) !== -1; }).length; return Math.log(1 + N / (1 + df)); });
  const full = w.reduce(function (a, b) { return a + b * 5; }, 0) || 1;
  pool.forEach(function (x) {
    let v = 0, has = 0;
    toks.forEach(function (t, i) {
      const a = x.제목.indexOf(t) !== -1, b = x.요지.indexOf(t) !== -1, c = x.몸.indexOf(t) !== -1;
      if (a || b || c) has++;
      v += w[i] * ((a ? 3 : 0) + (b ? 2 : 0) + (!a && !b && c ? 0.7 : 0));
    });
    x.점 = Math.round(100 * (0.8 * v / full + 0.1 * has / Math.max(1, toks.length) + 0.1 * Math.min(1, (x.걸림 - 1) / 3)));
  });
  pool.sort(function (a, b) { return b.점 - a.점 || b.날짜.localeCompare(a.날짜); });
  return pool;
}

// 한 갈래(판례 또는 예규)를 여러 말로 찾아 합치고 줄 세운다
function ntfOne_(kind, words, o) {
  const map = {}, 찾은말 = [], errs = [];
  const add = function (r, kw) {
    찾은말.push({ 말: kw, 건수: r.건수 });
    r.list.forEach(function (x) { const k = ntsKey_(x.번호) || x.id; if (map[k]) map[k].걸림++; else { x.걸림 = 1; map[k] = x; } });
  };
  words.forEach(function (kw) { try { add(ntfPull_(kw, kind, o), kw); } catch (e) { errs.push(String(e && e.message || e).slice(0, 100)); } });
  const toks = ntfTokens_(words.concat(o.must || []).join(' '));
  let pool = Object.keys(map).map(function (k) { return map[k]; });
  ntfRank_(pool, toks);
  // 한 번 더 넓히기 — 맨 위 여덟 건에 거듭 나오는데 우리가 안 쓴 낱말을 붙여 다시 찾는다(비슷한 사건을 다르게 부른 말)
  if (o.expand !== false && pool.length && toks.length && !errs.length) {
    const cnt = {}, top = pool.slice(0, 8);
    top.forEach(function (x) { ntfTokens_(x.제목 + ' ' + x.요지.slice(0, 250)).forEach(function (t) { if (!/\d/.test(t) && toks.every(function (q) { return t.indexOf(q) === -1 && q.indexOf(t) === -1; })) cnt[t] = (cnt[t] || 0) + 1; }); });
    const base = toks.slice().sort(function (a, b) { return top.filter(function (x) { return (x.제목 + x.요지).indexOf(b) !== -1; }).length - top.filter(function (x) { return (x.제목 + x.요지).indexOf(a) !== -1; }).length; })[0];
    const more = Object.keys(cnt).filter(function (t) { return cnt[t] >= 3; }).map(function (t) { const df = pool.filter(function (x) { return (x.제목 + ' ' + x.요지).indexOf(t) !== -1; }).length; return { t: t, v: cnt[t] * Math.log(1 + pool.length / (1 + df)) }; }).sort(function (a, b) { return b.v - a.v; })[0];
    if (more && base) { const kw = base + ' ' + more.t; try { add(ntfPull_(kw, kind, o), kw); pool = Object.keys(map).map(function (k) { return map[k]; }); ntfRank_(pool, toks); } catch (e) { } }
  }
  (o.must || []).forEach(function (t) { pool = pool.filter(function (x) { return (x.제목 + ' ' + x.요지 + ' ' + x.몸).indexOf(t) !== -1; }); });
  const best = pool.length ? pool[0].점 : 0, near = pool.filter(function (x) { return x.점 >= Math.max(12, best * 0.45); });
  const 결과별 = {}; let win = 0, lose = 0;
  near.forEach(function (x) { if (!x.결과) return; 결과별[x.결과] = (결과별[x.결과] || 0) + 1; const s = ntfSide_(x.결과); if (s === '납세자') win++; else if (s === '과세관청') lose++; });
  const want = String(o.result || '').trim();
  const pick = want && kind === 'case' ? pool.filter(function (x) { return want === '납세자' || want === '과세관청' ? ntfSide_(x.결과) === want : x.결과 === want; }) : pool;
  const out = { 찾은말: 찾은말, 모은글: pool.length, 가까운글: near.length, 목록: pick.slice(0, o.limit).map(function (x) {
    const r = { 번호: x.번호, 날짜: ntsYmd_(x.날짜), 종류: x.종류, 세목: x.세목, 제목: x.제목.slice(0, 160), 요지: x.요지.slice(0, o.gist), 점: x.점, id: x.id };
    if (x.결과) r.결과 = x.결과 + (x.종류 === '판례' && !x.확정 ? '(확정 아님)' : '');
    if (kind === 'ruling') { const h = ntsMntcHit_(x.번호); if (h && !h.같은번호가능) r.지워짐 = ntsMntcText_(h); else if (h) r.주의 = '같은 번호의 지워진 예규가 있음 — ' + h.제목.slice(0, 50) + '과 같은 글인지 볼 것'; }
    return r;
  }) };
  if (kind === 'case') out.결과별 = { 납세자쪽: win, 과세관청쪽: lose, 자세히: 결과별 };
  if (errs.length) out.못찾은말 = errs;
  return out;
}

// 넥스 도구 find_tax_cases · 「예규·판례」 탭 — { words:[…], must:[…], kind:'모두|판례|예규', tax, result, from, to, limit }
function ntsFind_(a) {
  a = a || {};
  if (a.recent) return { ok: true, 목록: ntxRecent_() };   // 지난 검색어(넥스·세무사님)
  if (a.sets) return ntsSets_(a);                       // 여러 벌 찾기(NtsSets.js)
  if (a.ids) return ntsDocs_(a.ids);                    // 전문 여럿 읽기
  if (a.paste) return ntsPasteCheck_(a.paste);          // 붙여 넣은 글의 번호 맞대기
  let words = (Array.isArray(a.words) ? a.words : String(a.words || a.q || '').split(/[\n,;]+/)).map(ntfSafe_).filter(function (w) { return w.length >= 2; });
  words = words.filter(function (w, i) { return words.indexOf(w) === i; }).slice(0, NTF_WORDS_MAX_);
  if (!words.length) return { ok: false, error: '찾을 말을 주세요(예: 배우자 주식 이월과세 / 자기주식 소각 부당행위)' };
  const kind = /예규|해석/.test(String(a.kind || '')) ? 'ruling' : /판례|심판|결정/.test(String(a.kind || '')) ? 'case' : 'all';
  const day = function (s, end) { const t = String(s || '').replace(/\D/g, ''); return t.length >= 8 ? t.slice(0, 8) : t.length === 4 ? t + (end ? '1231' : '0101') : ''; };
  const taxKey = Object.keys(NTF_TAX_).filter(function (k) { return String(a.tax || '').indexOf(k) !== -1; })[0];
  const o = { taxCd: taxKey ? NTF_TAX_[taxKey] : '', from: day(a.from), to: day(a.to, true), result: String(a.result || '').replace(/\s+/g, ''), limit: Math.min(40, Math.max(3, Number(a.limit) || 12)), gist: Math.min(700, Number(a.gist) || 260), expand: a.expand, must: (Array.isArray(a.must) ? a.must : String(a.must || '').split(/[\n,;]+/)).map(ntfSafe_).filter(Boolean).slice(0, 3) };
  // 하루 한도 — 다른 근거 확인이 쓸 몫은 남겨 둔다
  if (ntsDayCount_(0) + words.length * 2 + 2 > NTS_DAY_MAX_ - 40) return { ok: false, error: '오늘 국세법령정보시스템 찾기 몫을 거의 다 썼습니다 — 번호로 하나씩 보기만 됩니다. 내일 다시 찾아 주세요' };
  const ck = 'ntf2|' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([words, kind, o]), Utilities.Charset.UTF_8)), cache = CacheService.getScriptCache();
  try { const hit = cache.get(ck); if (hit) return JSON.parse(hit); } catch (e) { }
  const out = { ok: true, 출처: '국세법령정보시스템', 조건: { 세목: taxKey || '모두', 결과: o.result || '모두', 기간: (o.from || o.to) ? o.from + '~' + o.to : '모두' } };
  if (kind !== 'ruling') out.판례 = ntfOne_('case', words, o);
  if (kind !== 'case') out.예규 = ntfOne_('ruling', words, o);
  const got = (out.판례 ? out.판례.모은글 : 0) + (out.예규 ? out.예규.모은글 : 0);
  const err = [].concat((out.판례 || {}).못찾은말 || [], (out.예규 || {}).못찾은말 || []);
  if (!got && err.length) return { ok: false, error: err[0] };
  if (!got) out.안내 = '걸린 글이 없음 — 말을 줄이거나(두세 낱말), 법령에 적힌 말·조문 번호로 바꿔 다시 찾을 것';
  if (!err.length) try { const js = JSON.stringify(out); if (js.length < 40000) cache.put(ck, js, 21600); } catch (e) { }
  return out;
}
// 원문 한 건 — 「예규·판례」 탭 오른쪽(목록의 id로)
function ntsFindDoc_(id) {
  id = String(id || '').replace(/[^\d_A-Za-z]/g, '');
  if (!id) return { ok: false, error: '글을 고르세요' };
  try {
    const f = ntxFull_(id); // 전문 그대로 — 예전엔 요지 1,200·회신 1,500자에서 잘렸다
    if (!f) return { ok: false, error: '원문을 읽지 못함' };
    const d = { id: f.id, 번호: f.번호, 제목: f.제목, 날짜: f.날짜, 관련법령: f.관련법령, 하급심: f.하급심, 요지: f.요지, 회신: f.전문, 원문: f.원문 };
    ntxReadMark_([f.번호]);
    const h = ntsMntcHit_(d.번호);
    return { ok: true, 글: d, 지워짐: h && !h.같은번호가능 ? ntsMntcText_(h) : '' };
  } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 120) }; }
}

// ---------- 지워진 예규(세법해석정비) ----------
var NTM_FILE_ = '_지워진예규.json';
var NTM_MEM_ = null;
function ntmFile_() {
  const sub = function (f, n) { const it = f && f.getFoldersByName(n); return it && it.hasNext() ? it.next() : null; };
  const c = CacheService.getScriptCache(), id = c.get('ntm_file1');
  if (id) try { return DriveApp.getFileById(id); } catch (e) { }
  const dir = sub(getNetaxRootFolder_(), '업무관리자'), it = dir && dir.getFilesByName(NTM_FILE_);
  const f = it && it.hasNext() ? it.next() : null;
  if (f) try { c.put('ntm_file1', f.getId(), 21600); } catch (e) { }
  return f;
}
function ntmKey_(no) { return ntsKey_(String(no || '').replace(/^\s*\[[^\]]*\]\s*/, '')); }
function ntmSplit_(s) { return String(s || '').split(',').map(function (x) { return x.replace(/^\s*\[[^\]]*\]\s*/, '').trim(); }).filter(Boolean); }
function ntmIndex_(rows) {
  const by = {};
  rows.forEach(function (r) { if (r.g && r.g !== '정비') return; ntmSplit_(r.x).forEach(function (n) { const k = ntmKey_(n); if (/\d$/.test(k) && (!by[k] || by[k].d < r.d)) by[k] = r; }); });
  return by;
}
function ntmLoad_() {
  if (NTM_MEM_) return NTM_MEM_;
  const f = ntmFile_();
  if (!f) return { at: '', rows: [], by: {}, 없음: true };
  const j = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
  NTM_MEM_ = { at: j.at || '', rows: j.rows || [], by: ntmIndex_(j.rows || []) };
  return NTM_MEM_;
}
// 번호에 해가 들어 있으면(서면-2015-…, 재일46014-981은 문서번호라 하나뿐) 그 번호가 곧 그 글. 「재산세과-766」처럼 해마다 되풀이되는 번호는 같은 번호의 다른 글일 수 있다
function ntmUnique_(k) { return /-(19|20)\d{2}-/.test(k) || /\d{4,5}-\d+/.test(k) || /\d{2,}\d*\.\d+/.test(k); }
function ntsMntcHit_(no) {
  let M; try { M = ntmLoad_(); } catch (e) { return null; }
  const k = ntmKey_(no), r = k && M.by[k];
  if (!r) return null;
  const 대신 = ntmSplit_(r.k).map(function (n) { const again = M.by[ntmKey_(n)]; return n + (again && again !== r ? '(이것도 ' + ntsYmd_(again.d) + ' 지워짐' + (again.k ? ' → ' + ntmSplit_(again.k)[0] : '') + ')' : ''); });
  return { 번호: String(no), 정비일: ntsYmd_(r.d), 제목: String(r.t || '').trim(), 까닭: String(r.r || '').replace(/\(.*$/, '').trim(), 대신: 대신, 같은번호가능: !ntmUnique_(k) };
}
function ntsMntcText_(h) { return '⛔ 지워진 예규(' + h.정비일 + ' 정비' + (h.까닭 ? ' · ' + h.까닭 : '') + ')' + (h.대신.length ? ' — 대신 볼 해석: ' + h.대신.slice(0, 3).join(', ') : ' — 대신할 해석은 적혀 있지 않음'); }

// 매주 신착 볼 때 — 새 정비분만 받아 표에 더하고, 새로 지워진 예규가 지침·사건 보고서에 있는지 찾아 돌려준다
function ntsMntcRefresh_(deadline) {
  const f = ntmFile_();
  if (!f) return { error: '지워진 예규 표(업무관리자/' + NTM_FILE_ + ')가 없음' };
  const j = JSON.parse(f.getBlob().getDataAsString('UTF-8')), have = {}, fresh = [];
  if (!Array.isArray(j.rows) || j.rows.length < 500) return { error: '지워진 예규 표가 깨진 것으로 보임 — 고치지 않음' };
  const sig = function (r) { return r.d + '|' + r.t + '|' + (r.x || ''); };
  j.rows.forEach(function (r) { have[sig(r)] = 1; });
  for (let p = 1; p <= 5; p++) {
    const d = ntsPost_('ASIQTF001MR01', { pageIndex: p, recordCountPerPage: 100, ntstItrpMntcClCd: '01', bltnStrtDt: '', bltnEndDt: '', cntsPrtsNo: '', stttInfpClCdList: ['01', '06'] });
    const L = (d.itlMntcDVOList || []).map(function (x) { return { d: x.frsRgtDtm, s: x.ntstTlawClNm, g: x.ntstItrpMntcSchuNm, t: x.ntstItrpMntcTtl, r: x.ntstItrpMntcCntn, k: x.mntnCase, x: x.dltCase }; });
    const nw = L.filter(function (r) { return r.d && !have[sig(r)]; });
    nw.forEach(function (r) { have[sig(r)] = 1; fresh.push(r); });
    if (nw.length < L.length || L.length < 100) break; // 이미 아는 줄이 나오면 그 앞은 다 아는 것
  }
  j.at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  if (fresh.length) j.rows = fresh.concat(j.rows);
  f.setContent(JSON.stringify(j)); NTM_MEM_ = null;
  const nos = []; fresh.filter(function (r) { return !r.g || r.g === '정비'; }).forEach(function (r) { ntmSplit_(r.x).forEach(function (n) { if (/\d$/.test(n) && ntmUnique_(ntmKey_(n))) nos.push({ 번호: n, r: r }); }); });
  const used = [];
  nos.slice(0, 40).forEach(function (o) {
    if (deadline && Date.now() > deadline) return;
    try {
      const it = DriveApp.searchFiles('trashed = false and fullText contains "\\"' + o.번호.replace(/["\\]/g, '') + '\\""'); let n = 0;
      while (it.hasNext() && n++ < 10) { const x = it.next(), nm = x.getName(); if (nm.charAt(0) === '_' || !/\.(md|html)$/i.test(nm)) continue; const ps = x.getParents(), pn = ps.hasNext() ? ps.next().getName() : ''; if (/^_/.test(pn)) continue; used.push({ 번호: o.번호, 파일: nm, 폴더: pn, 대신: ntmSplit_(o.r.k).slice(0, 2).join(', ') }); }
    } catch (e) { }
  });
  // 아침 브리핑이 이레 동안 한 줄로 보인다(Briefing.js)
  if (used.length) try { PropertiesService.getScriptProperties().setProperty('NTM_USED', JSON.stringify({ at: j.at, used: used.slice(0, 12) }).slice(0, 8000)); } catch (e) { }
  return { at: j.at, 모두: j.rows.length, 새정비: fresh.slice(0, 30).map(function (r) { return { 날짜: ntsYmd_(r.d), 세목: r.s, 제목: String(r.t || '').slice(0, 120), 지워짐: ntmSplit_(r.x).slice(0, 5).join(', '), 대신: ntmSplit_(r.k).slice(0, 3).join(', ') }; }), 쓰인곳: used };
}
