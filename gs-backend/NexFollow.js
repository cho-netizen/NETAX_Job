// ============================================================
// [2026-12-02] 넥스 이어 하기 — 뒤에서 도는 넥스가 사건 형편을 알게, 검토서 작성 중 새 서류가 오면 넥스가 스스로 검토를 이어 텔레그램으로 보고
//  세무사님 12-02 「신규주택의 취득계약서가 필요하다고 해서 이음챗으로 받았고 받은 파일을 반영하여 검토하라고 했는데 뭘 이렇게 헤메고 있나?」
//  → 「이런 문제가 생기지 않도록 철저히 분석하여 조치하라 … 작성중인 검토서에 관련된 파일이 들어오면 자동으로 넥스가 검토를 이어서 하고 결과를 텔레그람으로 보고하도록 해달라」
//  실사건(12-02 20:30~23:20)에서 본 것:
//   ① 기다리던 계약서가 왔는데 뒤 일(물음 풀기·중요한 순간)이 「납세자가 당사자가 아니라 무관」으로 세 번 적음 — 뒤 일은 물음 목록·파일만 받고
//      장부 물건(배우자 소유 신규주택)·받기로 한 증빙·이음챗 요청·세무사님 말씀을 받지 못했다 → nfBgContext_(사건 형편)를 세 갈래 모두에 붙인다
//   ② 대화 넥스가 일하는 18분 동안 뒤 일 글이 답보다 먼저 끼어듦 → nfChatBusy_(그 사건 일감이 도는 중이면 뒤 일을 미룸)
//   ③ 넥스가 검토서를 갱신하자 「_이전판」 사본을 새 서류로 읽어 옛 결론을 다시 보고 → nfKeepDir_(보관 폴더 파일은 넥스를 깨우지 않음, Code.js cpWatchCase_)
//   ④ 세무사님이 「들어왔다, 검토하라」고 시키실 때까지 아무도 검토를 잇지 않음 → nfNote_·nfRun_(저절로 이어 하기)
//  저절로 이어 하기 길: 서류 변동 감시(cpWatchCase_)가 새·바뀐 서류를 찾으면, 그 사건 「보고서」 폴더에 검토서(.md)가 있을 때 줄에 적는다(nfNote_).
//   1분 틱(cpWatchTick_ → nfRun_)이 4분 조용해지길 기다려(저절로 정리의 사진→PDF·이름 바꾸기가 끝나게) 넥스 일감을 만든다(텔레그램 봇이 맡기는 길과 같은 nxJob_create_).
//   넥스는 새 서류를 읽고 관련 없으면 한 줄로 끝내고, 관련 있으면 장부·물음·검토서를 그 서류로 달라지는 만큼만 고친다. 끝나면 tg_jobDone_이 텔레그램으로 보고하고 대화에도 남는다.
//  [2026-12-02 둘째] 세무사님 「검토중인 검토서와의 관련성을 gas가 가려낼 수는 없나?」 → 「권장대로 만들고 커푸배하라」
//   넥스를 부르기 전에 GAS가 서류마다 관련·무관·모름으로 가른다(nfRelate_, 0원 — 새 글자인식 없이 이미 읽힌 글로):
//   관련 = 받기로 한 증빙·열린 물음·검토서 「확인 필요 사항」과 서류 종류가 맞거나, 장부 물건의 소재지·세대원 이름이 서류에 나옴 → 넥스가 검토를 이음(일감 글에 GAS가 본 근거)
//   무관 = 글이 읽혔고 종류도 아는데 어느 것과도 안 겹침 → 넥스를 부르지 않고 대화에 한 줄만(텔레그램 없음). 모름 = 글을 못 읽었거나 종류를 모름 → 넥스가 읽어 보고 정함
//   납세자 본인 이름은 거의 모든 서류에 나오므로 겹침으로 치지 않는다.
//   하루 사건당 NF_DAY_MAX_번까지(비용 울타리). 끄기: 스크립트 속성 NF_FOLLOW_OFF = 1, 사건별로는 「넥스 미리 읽기 끔」.
// ============================================================
var NF_PROP_ = 'NF_FOLLOW', NF_OFF_PROP_ = 'NF_FOLLOW_OFF';
// [2026-12-10 모두 반응] 세무사님 「이음챗으로 들어오는 글이나 파일에 모두 반응하도록 하고, 수동으로 폴더에 들어오는 파일도 반응하도록 하라」
//  / 「야간에 1회로 만족해야만 하는가? … 마지막 파일이나 글이 들어오고 나서 충분한 시간을 기다렸다가 반응하면 되지 않나?」 → 「권커푸배」
//  (계획서 총괄관리자/_기록/이음챗글_손파일_모두반응_계획서_20261210.html — ㉠ 검토서 없는 사건은 넥스 미리 읽기 ㉡ 조용 10분·한도 1시간 ㉢ 인사·짧은 대답 거름 ㉣ 하루 4번 ㉤ 드라이브 바뀐 것 목록)
//  사건마다 시계 하나 — 이음챗 글·이음챗 파일·손으로 넣은 파일이 들어올 때마다 다시 센다. 마지막 것 뒤 10분 조용하면(이어 들어오면 첫 것부터 1시간에) 모아서 넥스 한 번.
var NF_SETTLE_MS_ = 10 * 60000;     // 마지막 것 뒤 이만큼 조용해야 시작(예전 4분 — 고객이 글·사진을 나눠 보내는 것을 한 번에 묶게)
var NF_CAP_MS_ = 60 * 60000;        // 끝없이 이어 들어와도 첫 것에서 이만큼 지나면 그때까지 것으로 한 번
var NF_EUM_SEEN_PROP_ = 'NF_EUM_SEEN'; // 사건 기록에 올린 이음챗 고객 글 번호(글 번호 → 때)
var NF_EUM_DAYS_ = 7;               // 이 날수 안 글만 본다(사건 꼬리표를 나중에 고르셔도 잡히게)
var NF_WAIT_MAX_MS_ = 20 * 60000;   // 사진이 PDF로 바뀌기를 기다리는 한도
var NF_KEEP_MS_ = 6 * 3600000;      // 줄에 이만큼 묵으면 버림
var NF_DAY_MAX_ = 4;                // 사건당 하루 저절로 이어 하기 횟수
var NF_KEEP_DIR_RE_ = /^(_이전판|_보관|이전버전|_원본사진|_나누기전|_글자인식기억|_사건처리점검)$/;
var NF_DOC_EXT_RE_ = /\.(pdf|jpe?g|png|heic|heif|webp|bmp|tiff?|gif|hwpx?|docx?|xlsx?|csv)$/i;
var NF_IMG_EXT_RE_ = /\.(jpe?g|png|heic|heif|webp|bmp|tiff?|gif)$/i;

// 보관 폴더(직전 판·변환 전 원본·나누기 전 묶음) 안의 파일인가 — 사본이라 넥스를 깨우지 않는다
function nfKeepDir_(dir) { return String(dir || '').split('/').some(function (s) { return NF_KEEP_DIR_RE_.test(s); }); }
// 밖에서 들어온 서류인가 — 보관 폴더·보고서·도구·시스템 폴더가 아니고, 서류 꼴 파일이고, 넥스가 저장한 것이 아님
function nfIncoming_(x) {
  if (!x || x.by === '넥스') return false;
  const dir = String(x.dir || ''), top = dir.split('/')[0], name = String(x.name || '');
  if (nfKeepDir_(dir) || /^_/.test(top) || /^(보고서|보고서_내부|보고서_외부|도구)$/.test(top)) return false;
  return !/^_|^~\$/.test(name) && NF_DOC_EXT_RE_.test(name);
}
// 작성 중인 검토서 — 「보고서」 폴더들의 이름에 「검토서」가 든 글 파일(보관 폴더 것은 뺌), 최근 고친 것부터
function nfReviews_(files) {
  return (files || []).filter(function (f) {
    const dir = String(f && f.dir || '');
    return f && /검토서/.test(String(f.name || '')) && /\.(md|txt)$/i.test(String(f.name || '')) && /^보고서/.test(dir.split('/')[0]) && !nfKeepDir_(dir) && !/^_/.test(String(f.name || ''));
  }).sort(function (a, b) { return (Number(b.modified) || 0) - (Number(a.modified) || 0); });
}
function nfOff_() { try { return String(PropertiesService.getScriptProperties().getProperty(NF_OFF_PROP_) || '') === '1'; } catch (e) { return false; } }
function nfGet_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(NF_PROP_) || '{}') || {}; } catch (e) { return {}; } }
function nfSet_(o) { const p = PropertiesService.getScriptProperties(); if (Object.keys(o).length) p.setProperty(NF_PROP_, JSON.stringify(o)); else p.deleteProperty(NF_PROP_); }
function nfDrop_(caseId) { try { withLockStrict_(8000, function () { const o = nfGet_(); if (o[caseId]) { delete o[caseId]; nfSet_(o); } }); } catch (e) {} }
// [2026-12-23 같은 일 두 번] 12-20~12-22에 같은 사건·같은 서류로 넥스가 4~36초 사이에 두 번씩 돈 까닭: 1분 틱 둘이 겹쳐 돌면서
//  앞 틱이 일감을 만들기 전에 뒤 틱도 같은 줄을 읽었다. 그래서 시작하기 전에 잠금 안에서 줄에서 꺼내고(먼저 꺼낸 틱만 함), 도는 동안 5분 표시를 둔다.
function nfClaim_(caseId) {
  let e = null;
  withLockStrict_(8000, function () {
    const cc = CacheService.getScriptCache(), key = 'nf_go_' + caseId;
    if (cc.get(key)) return;
    const o = nfGet_(); if (!o[caseId]) return;
    e = o[caseId]; delete o[caseId]; nfSet_(o); cc.put(key, '1', 300);
  });
  return e;
}
function nfFree_(caseId) { try { CacheService.getScriptCache().remove('nf_go_' + caseId); } catch (e) {} }
// 아직 못 시작한 것(사진이 PDF로 바뀌길 기다림)은 되돌려 놓는다 — 그사이 새로 온 것과 합친다
function nfPutBack_(caseId, e) {
  withLockStrict_(8000, function () {
    const o = nfGet_(), n = o[caseId], uniq = function (a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }).slice(-30); };
    o[caseId] = n ? Object.assign({}, n, { at: Math.min(n.at || e.at, e.at || n.at), last: Math.max(n.last || 0, e.last || 0), ids: uniq((e.ids || []).concat(n.ids || [])), msgs: uniq((e.msgs || []).concat(n.msgs || [])) }) : e;
    nfSet_(o);
  });
}
// ---------- 넥스 보고 → 알림 한 줄 ----------
// 넥스가 보고 맨 끝에 따로 쓴 「알림: [바뀜] …」 줄을 떼어 job.alert에 두고, 대화에 남는 보고에서는 뺀다(답 검문이 글을 줄이기 전에 부른다 — NexJob.js).
//  표시가 없으면: 관련 없음 → 그대로 / 장부·검토서를 실제로 고쳤으면(job.did) 바뀜 / 물음이 있으면 여쭘 / 아니면 그대로
var NF_ALERT_RE_ = /^[\s*_`>#🤖•-]*알림\s*[*_]*\s*[:：][*_\s]*\[?\s*(바뀜|여쭘|그대로)\s*\]?[\s*_—:·-]*(.*)$/u;
function nfTakeAlert_(job) {
  const raw = String(job.reply || ''), keep = []; let k = '', t = '';
  raw.split('\n').forEach(function (l) { const m = NF_ALERT_RE_.exec(l); if (m) { k = m[1]; t = m[2]; } else keep.push(l); });
  const plain = function (s) { return String(s || '').replace(/[*_`#|]+/g, '').replace(/^[\s>•·-]+/, '').trim(); };
  const rest = keep.join('\n').replace(/\n{3,}/g, '\n\n').trim(), lines = rest.split('\n').map(plain).filter(Boolean), did = job.did || {};
  if (!k) k = tg_unrelated_(rest) ? '그대로' : (did.save || did.work || /바뀌었|달라졌|고쳤|수정했|반영했/.test(rest)) ? '바뀜' : lines.some(function (l) { return /[?？]\s*$|(?:주세요|주십시오|주시기 바랍니다)[.\s]*$/.test(l); }) ? '여쭘' : '그대로';
  t = plain(t) || lines[0] || '';
  if (t.length > 90) t = t.slice(0, 89) + '…';
  if (rest) job.reply = rest; else if (t) job.reply = t;
  job.alert = { k: k, t: t };
  return job.alert;
}
function nfHolds_(caseId) { try { return !!nfGet_()[String(caseId || '')]; } catch (e) { return false; } }

// 감시가 변동을 찾은 자리에서(Code.js cpWatchCase_) — 검토서가 있는 진행 사건에 새·바뀐 서류가 오면 줄에 적는다(0원)
function nfNote_(c, files, changes) {
  if (!c || !c.id || nfOff_() || String(c.상태 || '') !== '진행') return false;
  const inc = (changes || []).filter(function (x) { return x && (x.kind === '새' || x.kind === '바뀜') && nfIncoming_(x); });
  if (!inc.length || !nfReviews_(files).length) return false;
  if (typeof awVirtual_ === 'function' && awVirtual_(c)) return false;
  const now = Date.now();
  withLockStrict_(8000, function () {
    const o = nfGet_(), e = o[c.id] || { at: now, ids: [] };
    inc.forEach(function (x) { if (e.ids.indexOf(x.id) === -1) e.ids.push(x.id); });
    e.ids = e.ids.slice(-30); e.last = now; o[c.id] = e;
    const ks = Object.keys(o); if (ks.length > 30) ks.sort(function (a, b) { return (o[a].last || 0) - (o[b].last || 0); }).slice(0, ks.length - 30).forEach(function (k) { delete o[k]; });
    nfSet_(o);
  });
  return true;
}

// ── [2026-12-10 모두 반응] 이음챗 고객 글 ─────────────────────────────────
// 고객 글 하나 — 관련·무관·모름(GAS, 0원). 무관 = 인사·짧은 대답·이모티콘·일정만 묻는 글(넥스를 깨우지 않음 — 사건 기록·처리일지에는 남음)
function nfTextVerdict_(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim(), core = t.replace(/[^가-힣A-Za-z0-9]/g, '');
  if (!core) return { v: '무관', why: '글자 없음(이모티콘·기호)' };
  const num = /\d/.test(t) && /\d\s*(원|만|억|천|년|월|일|㎡|평|번지|호|동|층|%|세|살|채|건|명)/.test(t);
  const word = /(주택|아파트|빌라|오피스텔|다세대|단독|토지|땅|농지|임야|건물|상가|분양|입주권|분양권|재건축|재개발|계약|잔금|중도금|등기|취득|양도|매도|매수|매매|팔았|팔려|샀|증여|상속|사망|돌아가|별세|임대|임차|전세|월세|보증금|대출|융자|담보|세대|전입|전출|이사|거주|살았|살고|명의|지분|공동|배우자|남편|아내|부인|아들|딸|자녀|자식|부모|아버지|어머니|형제|며느리|사위|손자|주소|공시|감정|시가|매출|사업자|폐업|개업|급여|연봉|소득|신고|고지|세금|가산세|납부|환급|조사|통지|증명서|확인서|영수증|통장|이체|송금|부채|채무|비용|수리|인테리어|공사)/.test(t);
  if (num || word) return { v: '관련', why: num ? '금액·날짜·면적 같은 숫자가 있음' : '재산·가족·세금 낱말이 있음' };
  if (/^(네|넵|넹|예|응|ㅇㅇ|ㅇㅋ|ok|오케이|알겠습니다|알겠어요|알았습니다|알았어요|감사합니다|감사해요|고맙습니다|고마워요|수고하세요|수고하셨습니다|확인했습니다|확인했어요|확인|좋습니다|좋아요|그렇게 해주세요|그렇게 해 주세요|그렇게 할게요|부탁드립니다|부탁드려요|안녕하세요|안녕히 계세요|ㅎ+|ㅋ+)([\s.!~?ㅎㅋ^]*(네|감사합니다|감사해요|고맙습니다|수고하세요|부탁드립니다|좋습니다|알겠습니다))*[\s.!~?ㅎㅋ^]*$/i.test(t)) return { v: '무관', why: '인사·짧은 대답' };
  if (/(방문|찾아뵙|몇\s*시|언제|일정|약속|주차|위치|어디로|전화\s*(드|주|부탁)|통화)/.test(t) && core.length <= 40) return { v: '무관', why: '일정·방문·연락만 묻는 글' };
  if (core.length < 8) return { v: '무관', why: '짧은 글' };
  return { v: '모름', why: '넥스가 읽고 정함' };
}
// 넥스가 아직 보지 않은 고객 글(무관 뺌)
function nfEumPending_(sv) { return (Array.isArray(sv && sv.eumIn) ? sv.eumIn : []).filter(function (x) { return x && !x.seen && x.v !== '무관'; }); }
// 사건 시계 — 넥스가 아직 못 본 새·바뀐 서류와 고객 글의 마지막 때·첫 때. wait = 아직 조용하지 않음(마지막 뒤 10분 안이고 첫 것부터 1시간 안)
function nfQuiet_(sv, now) {
  now = now || Date.now();
  const ts = [];
  try { (typeof cpWatchPending_ === 'function' ? cpWatchPending_(sv) : []).forEach(function (x) { const t = typeof nrTs_ === 'function' ? nrTs_(x.at) : 0; if (t) ts.push(t); }); } catch (e) {}
  nfEumPending_(sv).forEach(function (x) { if (Number(x.at)) ts.push(Number(x.at)); });
  if (!ts.length) return { wait: false, n: 0 };
  const last = Math.max.apply(null, ts), first = Math.min.apply(null, ts);
  return { wait: now - last < NF_SETTLE_MS_ && now - first < NF_CAP_MS_, n: ts.length, mins: Math.max(0, Math.round((now - last) / 60000)) };
}
// 고객 글을 저절로 이어 하기 줄에 — 시계는 글이 들어온 때로(훑은 때가 아님)
function nfNoteText_(c, items) {
  if (!c || !c.id || nfOff_() || !items || !items.length) return false;
  withLockStrict_(8000, function () {
    const o = nfGet_(), now = Date.now(), e = o[c.id] || { at: now, ids: [] };
    e.msgs = e.msgs || [];
    items.forEach(function (x) { if (e.msgs.indexOf(x.mid) === -1) e.msgs.push(x.mid); });
    e.msgs = e.msgs.slice(-40);
    const ats = items.map(function (x) { return Number(x.at) || now; });
    e.at = Math.min(Number(e.at) || now, Math.min.apply(null, ats));
    e.last = Math.max(Number(e.last) || 0, Math.max.apply(null, ats));
    o[c.id] = e;
    const ks = Object.keys(o); if (ks.length > 30) ks.sort(function (a, b) { return (o[a].last || 0) - (o[b].last || 0); }).slice(0, ks.length - 30).forEach(function (k) { delete o[k]; });
    nfSet_(o);
  });
  return true;
}
// 1분 틱(cpWatchTick_)에서 — 이음챗 고객 글 중 사건에 이어진 것을 사건 기록(eumIn)·사건 장부 기록(고객)에 올리고, 관련·모름 글은 저절로 이어 하기 줄에.
//  사건 꼬리표가 없는 글(사건 둘 이상·사건 없음)은 세무사님이 고르실 때까지 그대로 — 고르시면 다음 틱에 잡힌다(7일 안).
//  처음 한 번은 지금까지의 글을 표시만 한다(배포하자마자 지난 글로 넥스를 깨우지 않게).
function nfEumScan_(started, DEADLINE) {
  const lines = [];
  if (typeof eumRows_ !== 'function' || typeof EUM_M_ === 'undefined') return lines;
  let M; try { M = eumRows_(EUM_M_, EUM_MH_); } catch (e) { return lines; }
  const props = PropertiesService.getScriptProperties(), raw = props.getProperty(NF_EUM_SEEN_PROP_);
  let seen = {}; try { seen = JSON.parse(raw || '{}') || {}; } catch (e) { seen = {}; }
  const now = Date.now(), from = now - NF_EUM_DAYS_ * 86400000, by = {};
  const isText = function (m) { return m && m.누가 === 'c' && String(m.글 || '').trim() && !/^(fast|ask)/.test(String(m.표시 || '')); }; // [2026-12-23] ask = 창구 자문 의뢰 글(입금 전엔 넥스가 읽지 않음)
  if (raw === null) {
    M.rows.forEach(function (m) { if (isText(m) && Number(m.때) >= from) seen[m.mid] = Number(m.때); });
    props.setProperty(NF_EUM_SEEN_PROP_, JSON.stringify(seen));
    lines.push('처음 — 지금까지의 고객 글 ' + Object.keys(seen).length + '개는 표시만(반응 안 함)');
    return lines;
  }
  M.rows.forEach(function (m) {
    if (!isText(m) || seen[m.mid] || Number(m.때) < from) return;
    const cid = String(m.사건ID || ''); if (!cid) return; // 사건 꼬리표 전 — 고르시면 그때
    (by[cid] = by[cid] || []).push(m);
  });
  Object.keys(by).forEach(function (cid) {
    if (Date.now() - started > DEADLINE - 60000) return;
    const msgs = by[cid].sort(function (a, b) { return Number(a.때) - Number(b.때); });
    const c = typeof akReadCase_ === 'function' ? akReadCase_(cid) : null;
    msgs.forEach(function (m) { seen[m.mid] = Number(m.때); });
    if (!c || String(c.상태 || '') !== '진행' || (typeof awVirtual_ === 'function' && awVirtual_(c))) return; // 끝난·가상 사건 — 표시만
    const items = msgs.map(function (m) { const vv = nfTextVerdict_(m.글); return { mid: m.mid, at: Number(m.때), t: String(m.글).replace(/\s+/g, ' ').trim().slice(0, 400), v: vv.v, why: vv.why }; });
    const act = items.filter(function (x) { return x.v !== '무관'; });
    try {
      caseProcPatch_(cid, function (sv) {
        sv.eumIn = (Array.isArray(sv.eumIn) ? sv.eumIn : []).filter(function (x) { return !items.some(function (y) { return y.mid === x.mid; }); }).concat(items).slice(-80);
        caseProcLogTo_(sv, { by: 'GAS', what: '이음챗 고객 글', detail: (items.length + '개(관련·모름 ' + act.length + ') — ' + items.map(function (x) { return x.v + ' 「' + x.t.slice(0, 30) + '」'; }).join(' · ')).slice(0, 240) });
      });
    } catch (e) { lines.push(cid + ': 사건 기록 못 함 — ' + String(e && e.message || e).slice(0, 60)); return; }
    try { if (typeof ledgerMutate_ === 'function') ledgerMutate_(cid, function (L) { ledgerLogTo_(L, { by: '고객', what: '이음챗 글', detail: items.map(function (x) { return x.t.slice(0, 70) + (x.v === '무관' ? '(무관)' : ''); }).join(' / ') }); }); } catch (e) {}
    if (act.length) { try { nfNoteText_(c, act); } catch (e) { lines.push(cid + ': 반응 줄에 적지 못함 — ' + String(e && e.message || e).slice(0, 60)); return; } }
    lines.push(String(c.사건명 || cid).slice(0, 24) + ': 고객 글 ' + items.length + '개' + (act.length ? ' — 반응 줄에 ' + act.length + '개' : ' — 모두 인사·대답(넥스 안 깨움)'));
  });
  const ks = Object.keys(seen).filter(function (k) { return seen[k] >= from - 86400000; }).sort(function (a, b) { return seen[b] - seen[a]; }).slice(0, 800), keep = {};
  ks.forEach(function (k) { keep[k] = seen[k]; });
  props.setProperty(NF_EUM_SEEN_PROP_, JSON.stringify(keep));
  return lines;
}

// 그 사건의 넥스 일감(대화·텔레그램·저절로 이어 하기)이 지금 도는 중인가 — 도는 동안 뒤 일(물음 풀기·미리 읽기·중요한 순간)은 미룬다
function nfChatBusy_(caseId) {
  const id = String(caseId || ''); if (!id) return false;
  let ids = []; try { ids = nxJob_openList_(); } catch (e) { return false; }
  const cache = CacheService.getScriptCache();
  for (let i = ids.length - 1; i >= 0; i--) {
    let s = null; try { s = JSON.parse(cache.get('nxjob_st_' + ids[i]) || 'null'); } catch (e) { s = null; }
    if (!s || s.caseId === undefined) { let j = null; try { j = nxJob_load_(ids[i]); } catch (e) { j = null; } if (!j) continue; s = { status: j.status, caseId: j.caseId || '', c0: j.createdMs || 0 }; }
    if (s.status === 'run' && String(s.caseId || '') === id && Date.now() - (Number(s.c0) || 0) < 2 * 3600000) return true;
  }
  return false;
}

// 사건 형편 — 뒤에서 도는 넥스(물음 풀기·미리 읽기·중요한 순간)와 저절로 이어 하기의 첫 글에 붙인다(GAS만, 0원). 부르는 쪽이 가린다(caseProcAiMask_)
function nfBgContext_(c, opt) {
  opt = opt || {};
  const cut = function (s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const out = [];
  try {
    const objs = ((ledgerObjList_(c) || {}).물건 || []).slice(0, 8);
    if (objs.length) out.push('· 세대·물건(장부): ' + objs.map(function (o, i) { return (i + 1) + ') ' + [cut(o.소유자, 24), cut(o.종류, 10), cut(o.소재지, 44), o.취득일 ? '취득 ' + cut(o.취득일, 44) : ''].filter(String).join(' · '); }).join(' / '));
  } catch (e) {}
  // [2026-12-15 실사건 세무사님 "제출되었거나 확보된 파일로부터 정보를 제대로 익숙하지 못하고 엉뚱한 소리를 하거나 질문을 하고 있다"]
  //  뒤에서 도는 넥스(물음 풀기·미리 읽기·중요한 순간)가 장부에 이미 확정된 칸과 GAS가 서류에서 읽은 물건 주소를 먼저 보게 한다 —
  //  예전엔 이걸 안 받아 「같은 물건 계약서인지 확인해 달라」·「어느 호실 것인지 파일 이름만으로 못 정한다」를 되물었다(장부엔 확정·서류엔 다른 물건 호실이 이미 있었음)
  try { const bf = nfLedgerFacts_(c, cut); if (bf) out.push(bf); } catch (e) {}
  const sv = opt.sv || (function () { try { return caseProcLoad_(c.id) || {}; } catch (e) { return {}; } })();
  try {
    const dec = sv.decisions || {};
    const open = (sv.remaining || []).filter(function (it) { return it && !(dec[it.id] && dec[it.id].d); });
    const need = open.filter(function (it) { return /증빙|서류|계약서|영수증|신고서|확인서|받/.test(String(it.text || '') + String(it.id || '')); });
    const pick = need.concat(open.filter(function (it) { return need.indexOf(it) === -1; })).slice(0, 6);
    if (pick.length) out.push('· 받기로 한 증빙·열린 물음(' + open.length + '개 중):\n' + pick.map(function (it) { return '  - ' + cut(it.text || it.id, 170); }).join('\n'));
  } catch (e) {}
  try {
    const files = opt.files || caseProcNexAllFiles_(c) || [];
    const rv = nfReviews_(files).slice(0, 3);
    if (rv.length) out.push('· 작성 중인 검토서: ' + rv.map(function (f) { return (f.dir ? f.dir + '/' : '') + f.name; }).join(', '));
  } catch (e) {}
  try {
    if (typeof eumCaseRooms_ === 'function') {
      const all = eumCases_(), rooms = eumCaseRooms_(c.id, all);
      if (rooms.length) {
        const M = eumRows_(EUM_M_, EUM_MH_); let msgs = [];
        rooms.forEach(function (r) { const ownN = eumCasesOf_(r.고객ID, all).own.length; M.rows.forEach(function (m) { if (m.pid === r.pid && eumMsgOfCase_(m, c.id, ownN)) msgs.push(m); }); });
        msgs = msgs.sort(function (a, b) { return Number(a.때) - Number(b.때); }).slice(-5);
        if (msgs.length) out.push('· 이음챗 최근(고객 대화방):\n' + msgs.map(function (m) { const fs = eumJson_(m.파일, []).map(function (f) { return String(f.nm || f.name || ''); }).filter(String); return '  - ' + eumHm_(m.때) + ' ' + (m.누가 === 'c' ? '고객' : '세무사님') + ': ' + (cut(m.글, 130) || '(글 없음)') + (fs.length ? ' [파일 ' + fs.slice(0, 4).join(', ') + ']' : ''); }).join('\n'));
      }
    }
  } catch (e) {}
  try {
    const said = nfOwnerSaid_(c.id, 2);
    if (said.length) out.push('· 세무사님이 넥스 창에서 최근 하신 말씀: ' + said.map(function (s) { return '「' + cut(s, 160) + '」'; }).join(' / '));
  } catch (e) {}
  if (!out.length) return '';
  return ('[사건 형편 — 서버가 붙임(지금 장부·대화 그대로)]\n' + out.join('\n')
    + '\n· 읽는 법: 서류의 당사자가 납세자 본인이 아니어도 위 세대원·물건·받기로 한 증빙·이음챗 요청과 맞으면 이 사건 서류다. 「무관」「기타」로 정하거나 「무슨 서류인지 알려 달라」고 넘기기 전에 위와 맞대어 보고, 맞으면 어느 물음을 푸는 서류인지 적는다. 이미 세무사님이 말씀하신 것을 되묻지 않는다. 장부에 확정된 칸은 다시 묻거나 「확인해 달라」고 하지 않는다. 서류가 어느 물건·어느 거래 것인지는 파일 이름이 아니라 위 「GAS가 서류에서 읽은 물건 주소」로 가르고, 거기 없으면 file_read로 서류를 읽어 가른다 — 서류를 읽지 않고 「파일 이름만으로 못 정한다」며 세무사님께 넘기지 않는다.').slice(0, 3200);
}
// [2026-12-15] 장부에서 확정된 칸(서류 근거) + GAS가 서류에서 읽은 물건 주소(같은 주소끼리 파일 묶음) — 사건 형편 한 묶음 글(GAS만, 0원)
function nfLedgerFacts_(c, cut) {
  if (typeof ledgerLoad_ !== 'function') return '';
  const L = ledgerLoad_(c.id) || {}, rows = L.rows || {}, out = [];
  const done = Object.keys(rows).filter(function (k) { const r = rows[k]; return r && r.state === '확정' && !/^(q:|doc:)/.test(k) && r.v !== '' && r.v != null; }).slice(0, 14);
  if (done.length) out.push('· 장부에 확정된 칸(서류 근거가 있어 다시 묻지 않음): ' + done.map(function (k) {
    const r = rows[k], v = typeof r.v === 'number' ? r.v.toLocaleString('ko-KR') : cut(r.v, 50);
    return cut(r.label || k, 16) + ' ' + v + (r.src && r.src.file ? '(' + cut(r.src.file, 34) + ')' : '');
  }).join(' / '));
  const facts = ((L.kb || {}).facts) || [], byLoc = {}, order = [];
  facts.forEach(function (x) {
    if (!x || !x.f || !/소재지|과세물건|부동산의\s*표시|물건의\s*표시|과세대상|소재/.test(String(x.k || ''))) return;
    if (/초본|등본|주민등록|가족관계|인감/.test(String(x.f))) return; // 사람 주소 이력은 물건 주소가 아님
    const loc = String(x.v || '').replace(/^소재지\s*[|:]\s*/, '').replace(/\s+/g, ' ').trim(); if (loc.length < 6) return;
    const key = loc.replace(/\([^)]*\)/g, '').replace(/^경기도|^서울특별시|^[가-힣]{2,3}광역시/, '').replace(/번지|제(?=\d)|\s/g, '').slice(0, 24); // 띄어쓰기·번지·제 차이는 같은 주소로
    if (!byLoc[key]) { byLoc[key] = { loc: loc, fs: [] }; order.push(key); }
    if (byLoc[key].fs.indexOf(x.f) === -1) byLoc[key].fs.push(x.f);
  });
  if (order.length) out.push('· GAS가 서류에서 읽은 물건 주소(주소 → 그 주소가 적힌 파일):\n' + order.sort(function (a, b) { return byLoc[b].fs.length - byLoc[a].fs.length; }).slice(0, 16).map(function (k) {
    const fs = byLoc[k].fs; return '  - ' + cut(byLoc[k].loc, 60) + ' → ' + fs.slice(0, 5).map(function (f) { return cut(f, 40); }).join(', ') + (fs.length > 5 ? ' 외 ' + (fs.length - 5) + '개' : '');
  }).join('\n'));
  return out.join('\n');
}
// 그 사건 넥스 대화에서 세무사님이 최근 하신 말(뒤에서부터 n개, 오래된 순)
function nfOwnerSaid_(caseId, n) {
  const e = nfConvEntry_(caseId); if (!e || !e.fileId) return [];
  let conv = null; try { conv = JSON.parse(DriveApp.getFileById(e.fileId).getBlob().getDataAsString('UTF-8')) || null; } catch (err) { conv = null; }
  return ((conv && conv.messages) || []).filter(function (m) { return m && m.role === 'user' && typeof m.content === 'string' && m.content.trim() && !m.nfAuto; }).slice(-(n || 2)).map(function (m) { return m.content; });
}
function nfConvEntry_(caseId) {
  const list = ai_convReadIndex_(ai_convFolder_()).list.filter(function (e) { return e && String(e.caseId || '') === String(caseId || '') && !e.archived; });
  list.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
  return list[0] || null;
}

// ── GAS 관련성 판정 ─────────────────────────────────────────
function nfNorm_(s) { return String(s || '').replace(/\([^)]*\)|（[^）]*）/g, '').replace(/[^가-힣A-Za-z0-9]/g, ''); }
// 서류 종류 이름이 그 글(물음·증빙 이름·검토서 대목)에 맞는가 — 이음챗 「받음」 표시가 쓰는 맞대기(eumDocSame_)를 먼저, 없으면 종류 이름이 글에 그대로 있는지
function nfKindIn_(kind, text) {
  const k = nfNorm_(kind), t = nfNorm_(text); if (k.length < 3 || !t) return false;
  if (t.indexOf(k) !== -1) return true;
  try { if (typeof eumDocSame_ === 'function' && t.length <= 40 && eumDocSame_(text, kind)) return true; } catch (e) {}
  return false;
}
// 소재지에서 그 물건을 가리키는 낱말(동·리·길 이름, 단지 이름, 동·호·번지) — 시·도·구·군 같은 넓은 이름은 뺌
function nfPlaceTokens_(addr) {
  const out = [];
  String(addr || '').replace(/\([^)]*\)/g, ' ').split(/[\s,]+/).forEach(function (w) {
    w = w.replace(/^제(?=\d)/, '');
    if (w.length < 2 || /^\d{1,2}$/.test(w) || /(특별시|광역시|특별자치시|특별자치도|[시도구군])$/.test(w) || /^(잠정|등기|접수|대한민국)$/.test(w)) return;
    if (out.indexOf(w) === -1) out.push(w);
  });
  return out.slice(0, 8);
}
// 사건마다 한 번 모으는 맞댈 거리 — 받기로 한 증빙 이름, 열린 물음 글, 검토서 「확인 필요 사항」 대목, 장부 물건(소재지 낱말·세대원 이름)
function nfRelateBase_(c, sv, review) {
  const b = { ev: [], open: [], need: '', objs: [], names: [] };
  try { (Array.isArray(c.증빙목록) ? c.증빙목록 : []).forEach(function (e) { if (e && e.source === 'requested' && String(e.status || '') !== '확보됨' && !e.받음 && e.label) b.ev.push(String(e.label)); }); } catch (e) {}
  try { if (typeof ledgerLoad_ === 'function') { const rows = (ledgerLoad_(c.id) || {}).rows || {}; Object.keys(rows).forEach(function (k) { const r = rows[k]; if (r && r.state === '증빙받을것') b.ev.push(String(r.label || k) + ' ' + String(r.ask || '')); }); } } catch (e) {}
  try { const dec = (sv && sv.decisions) || {}; ((sv && sv.remaining) || []).forEach(function (it) { if (it && !(dec[it.id] && dec[it.id].d)) b.open.push(String(it.text || it.id || '')); }); } catch (e) {}
  try {
    if (review && review.id) {
      const t = String(DriveApp.getFileById(review.id).getBlob().getDataAsString('UTF-8') || '');
      const m = /#+\s*[^\n]*(확인\s*필요|확인할\s*사항|받을\s*서류|남는\s*위험)[^\n]*\n([\s\S]*?)(?=\n#+\s|$)/g; let x, acc = '';
      while ((x = m.exec(t)) && acc.length < 6000) acc += x[2] + '\n';
      b.need = acc.slice(0, 6000);
    }
  } catch (e) {}
  try {
    ((ledgerObjList_(c) || {}).물건 || []).forEach(function (o, i) { const tk = nfPlaceTokens_(o.소재지); if (tk.length) b.objs.push({ n: i + 1, tokens: tk, addr: String(o.소재지 || '') }); });
    if (typeof tcCaseKnownNames_ === 'function') b.names = tcCaseKnownNames_(c);
  } catch (e) {}
  const caseNames = (String(c.사건명 || '') + ' ' + String(c.고객명 || '') + ' ' + String(c.납세자 || '')).match(/[가-힣]{2,4}/g) || [];
  b.names = b.names.filter(function (n) { return caseNames.indexOf(n) === -1; }); // 납세자 본인 이름은 거의 모든 서류에 나온다 — 겹침으로 치지 않음
  return b;
}
// 서류 하나 — { v: '관련'|'무관'|'모름', kind: 서류 종류, why: [근거] }. 새 글자인식은 하지 않는다(이미 읽힌 글만 — 0원)
function nfRelate_(c, f, base) {
  let t = '';
  const prev = typeof TC_NO_NEW_OCR_ !== 'undefined' ? TC_NO_NEW_OCR_ : null;
  try { if (prev !== null) TC_NO_NEW_OCR_ = true; t = String(tc_docText_(f) || ''); } catch (e) { t = ''; } finally { if (prev !== null) TC_NO_NEW_OCR_ = prev; }
  if (t.replace(/[^가-힣0-9]/g, '').length < 30) return { v: '모름', kind: '', why: ['글자가 읽히지 않음'] };
  let kind = '';
  try { const p = docParseText_(t); if (p && p.type && !/^out:/.test(String(p.type))) kind = String(caseProcScanName_({ t: p.type, l: p.label || '' }) || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); } catch (e) { kind = ''; }
  const why = [], flat = t.replace(/\s+/g, '');
  if (kind) {
    const ev = base.ev.filter(function (l) { return nfKindIn_(kind, l); })[0];
    if (ev) why.push('받기로 한 증빙 「' + String(ev).replace(/\s+/g, ' ').trim().slice(0, 40) + '」와 서류 종류(' + kind + ')가 맞음');
    const op = base.open.filter(function (l) { return nfKindIn_(kind, l); })[0];
    if (op) why.push('열린 물음 「' + String(op).replace(/\s+/g, ' ').trim().slice(0, 50) + '…」에 이 서류 종류(' + kind + ')가 나옴');
    if (nfKindIn_(kind, base.need)) why.push('검토서 「확인 필요 사항」에 이 서류 종류(' + kind + ')가 나옴');
  }
  base.objs.forEach(function (o) {
    const hit = o.tokens.filter(function (w) { return flat.indexOf(w.replace(/\s+/g, '')) !== -1; });
    if (hit.length >= Math.min(2, o.tokens.length)) why.push('서류의 소재지가 장부 물건 ' + o.n + '번(' + o.addr.slice(0, 36) + ')과 겹침: ' + hit.slice(0, 4).join('·'));
  });
  const nm = base.names.filter(function (n) { return flat.indexOf(n) !== -1; });
  if (nm.length) why.push('세대원 이름이 서류에 나옴: ' + nm.slice(0, 3).join('·'));
  if (why.length) return { v: '관련', kind: kind, why: why };
  if (!kind) return { v: '모름', kind: '', why: ['서류 종류를 알아보지 못함'] };
  return { v: '무관', kind: kind, why: ['서류 종류 ' + kind + ' — 받기로 한 증빙·열린 물음·검토서 확인 사항·장부 물건·세대원과 겹치는 것이 없음'] };
}

// 1분 틱(cpWatchTick_)에서 — 조용해진 사건의 저절로 이어 하기를 시작한다
function nfRun_(started, DEADLINE) {
  const lines = []; if (nfOff_()) return lines;
  const o = nfGet_(), now = Date.now();
  Object.keys(o).forEach(function (caseId) {
    if (Date.now() - started > DEADLINE - 60000) return;
    const e = o[caseId] || {};
    if (now - (e.at || 0) > NF_KEEP_MS_) { nfDrop_(caseId); return; }
    if (now - (e.last || 0) < NF_SETTLE_MS_ && now - (e.at || now) < NF_CAP_MS_) return; // [2026-12-10] 조용 10분, 이어 들어오면 첫 것부터 1시간
    if (nfChatBusy_(caseId)) return; // 세무사님이 이미 시키셨거나 앞 이어 하기가 도는 중 — 끝난 뒤 넥스가 읽지 않은 서류만 다시 본다
    let mine = null; try { mine = nfClaim_(caseId); } catch (err) { mine = null; }
    if (!mine) return; // 다른 틱이 먼저 꺼냄(또는 잠금을 못 얻음 — 다음 틱에)
    let r = null; try { r = nfStart_(caseId, mine); } catch (err) { r = { why: '오류: ' + String(err && err.message || err).slice(0, 100) }; }
    if (r && r.wait) { try { nfPutBack_(caseId, mine); } catch (err) {} nfFree_(caseId); return; }
    nfFree_(caseId);
    lines.push(String((r && r.name) || caseId).slice(0, 30) + ': ' + (r && r.job ? '시작(' + r.files + '개 서류' + (r.texts ? '·고객 글 ' + r.texts + '개' : '') + (r.skipped ? ', 무관 ' + r.skipped + '개는 뺌' : '') + ')' : '안 함 — ' + String((r && r.why) || '')));
  });
  return lines;
}
function nfStart_(caseId, e) {
  const c = akReadCase_(caseId); if (!c) return { why: '사건 없음' };
  const name = String(c.사건명 || c.고객명 || '');
  if (String(c.상태 || '') !== '진행') return { name: name, why: '진행 중 사건이 아님' };
  if (typeof awVirtual_ === 'function' && awVirtual_(c)) return { name: name, why: '가상·모의 사건' };
  const sv = caseProcLoad_(c.id) || {};
  if (sv.nexPreread && sv.nexPreread.off) return { name: name, why: '이 사건은 넥스 미리 읽기 끔' };
  try { if (String(PropertiesService.getScriptProperties().getProperty('AI_LEAD') || '') === '끄기') return { name: name, why: 'AI 지휘 꺼짐' }; } catch (err) {}
  const files = caseProcNexAllFiles_(c) || [], byId = {}; files.forEach(function (f) { byId[f.id] = f; });
  // [2026-12-10 모두 반응] 이 줄에 실린 고객 글 중 넥스가 아직 안 본 것(무관 뺌)
  const texts = nfEumPending_(sv).filter(function (x) { return (e.msgs || []).indexOf(x.mid) !== -1; });
  const reviews = nfReviews_(files);
  if (!reviews.length) {
    // 검토서가 없는 사건 — 고객 글은 넥스 미리 읽기(중요한 순간)로(㉠). 그 사이 쌓인 새 서류도 같이 본다
    if (texts.length && typeof cpNexPrereadWake_ === 'function') {
      let r = null; try { r = cpNexPrereadWake_(c, {}); } catch (err) { r = { error: String(err && err.message || err).slice(0, 80) }; }
      return { name: name, why: '검토서 없음 — 고객 글 ' + texts.length + '개를 넥스 미리 읽기로(' + String((r && (r.skipped || r.error)) || ('읽음 ' + ((r && r.read) || 0) + (r && r.impact ? ' · 보고' : '') + ' · ' + ((r && r.won) || 0) + '원')) + ')' };
    }
    return { name: name, why: '작성 중인 검토서 없음' };
  }
  let cur = (e.ids || []).map(function (id) { return byId[id]; }).filter(function (f) { return f && nfIncoming_({ name: f.name, dir: f.dir }); });
  // 사진은 저절로 정리가 PDF로 바꾼 뒤에 읽는다 — 바뀌길 기다렸다가(한도까지), 끝내 사진이면 뺀다
  const imgs = cur.filter(function (f) { return NF_IMG_EXT_RE_.test(String(f.name || '')); });
  if (imgs.length && typeof atOn_ === 'function' && atOn_('photo') && Date.now() - (e.last || 0) < NF_WAIT_MAX_MS_) return { wait: true };
  cur = cur.filter(function (f) { return imgs.indexOf(f) === -1; });
  // 넥스가 그사이 읽은 서류(세무사님이 먼저 시키신 일에서)는 뺀다
  const rd = sv.nexRead || {};
  cur = cur.filter(function (f) { const r = rd[f.id]; return !(r && !r.unread && Number(r.m) === (Number(f.modified) || 0)); });
  // [2026-12-23] 앞서 저절로 이어 하기에 넘긴 서류(그 뒤 안 바뀐 것)는 다시 맡기지 않는다
  const ran = {}; ((sv.nexFollow && sv.nexFollow.runs) || []).forEach(function (r) { (r.ids || []).forEach(function (k) { ran[k] = 1; }); });
  const verOf = function (f) { return f.id + '@' + (Number(f.modified) || 0); };
  cur = cur.filter(function (f) { return !ran[verOf(f)]; });
  if (!cur.length && !texts.length) return { name: name, why: '넥스가 이미 읽었거나 읽을 서류가 남지 않음' };
  const review = reviews[0], reviewPath = (review.dir ? review.dir + '/' : '') + review.name;
  const pathOf = function (f) { return (f.dir ? f.dir + '/' : '') + f.name; };
  // [2026-12-02 둘째] GAS가 먼저 가른다 — 무관은 넥스에게 보내지 않는다
  const base = nfRelateBase_(c, sv, review), rel = {};
  cur.forEach(function (f) { try { rel[f.id] = nfRelate_(c, f, base); } catch (err) { rel[f.id] = { v: '모름', kind: '', why: ['판정하지 못함'] }; } });
  const none = cur.filter(function (f) { return rel[f.id].v === '무관'; });
  cur = cur.filter(function (f) { return rel[f.id].v !== '무관'; });
  if (none.length) {
    const nids = none.map(function (f) { return f.id; });
    caseProcPatch_(c.id, function (sv2) {
      (Array.isArray(sv2.fileChanges) ? sv2.fileChanges : []).forEach(function (x) { if (nids.indexOf(x.id) !== -1) x.nexSeen = true; }); // 넥스를 부르지 않기로 한 서류 — 미리 읽기도 깨우지 않는다
      caseProcLogTo_(sv2, { by: 'GAS', what: '새 서류 관련성', detail: ('검토서 ' + review.name + '와 겹치는 것 없음 — ' + none.map(function (f) { return f.name + '(' + rel[f.id].kind + ')'; }).join(', ')).slice(0, 240) });
    });
    try { cpNexChatNote_(c, '새 서류 ' + none.slice(0, 4).map(function (f) { return '「' + f.name + '」(' + rel[f.id].kind + ')'; }).join(', ') + (none.length > 4 ? ' 외 ' + (none.length - 4) + '개' : '') + '가 들어왔습니다. 작성 중인 검토서(' + review.name + ')의 확인 사항·받기로 한 증빙·장부 물건과 겹치는 것이 없어 검토를 잇지 않았습니다. 반영이 필요하면 시켜 주세요.', 'GAS 새 서류 확인'); } catch (err) {}
  }
  if (!cur.length && !texts.length) return { name: name, why: 'GAS가 보기에 검토서와 무관(' + none.length + '개) — 대화에 한 줄만' };
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const runsToday = ((sv.nexFollow && sv.nexFollow.runs) || []).filter(function (r) { return String(r.at || '').slice(0, 10) === today; }).length;
  const fileLines = cur.slice(0, 12).map(pathOf);
  const textLines = texts.slice(0, 12).map(function (x) { return '- ' + (typeof eumHm_ === 'function' ? eumHm_(x.at) : '') + ' 「' + String(x.t || '').slice(0, 300) + '」 — GAS 판정 ' + x.v + (x.why ? '(' + x.why + ')' : ''); });
  const what = [cur.length ? '새 서류 ' + cur.length + '개' : '', texts.length ? '고객 글 ' + texts.length + '개' : ''].filter(String).join('·');
  const relLines = cur.slice(0, 12).map(function (f) { const r = rel[f.id]; return '- ' + pathOf(f) + ' — GAS 판정 ' + r.v + (r.kind ? '(' + r.kind + ')' : '') + ': ' + r.why.slice(0, 3).join(' / '); });
  if (runsToday >= NF_DAY_MAX_) {
    try { cpNexChatNote_(c, what + '(' + (fileLines.slice(0, 3).join(', ') || texts.slice(0, 2).map(function (x) { return '「' + String(x.t).slice(0, 30) + '」'; }).join(', ')) + ')가 들어왔습니다. 오늘 저절로 이어 하기를 ' + NF_DAY_MAX_ + '번 했으므로 이번 것은 밤 검토서 갱신이나 시키실 때 검토하겠습니다.', '넥스 이어 하기'); } catch (err) {}
    return { name: name, why: '오늘 ' + NF_DAY_MAX_ + '번을 넘음' };
  }
  let ctxText = ''; try { ctxText = nfBgContext_(c, { sv: sv, files: files }); } catch (err) { ctxText = ''; }
  const prompt = '[저절로 이어 하기 — 세무사님이 지금 시키신 것이 아니라, 검토서를 쓰는 중인 사건에 새 서류·고객 글이 들어와 마지막 것 뒤 조용해지자 서버가 너를 깨웠다]\n'
    + (cur.length ? '새로 들어온 서류(' + cur.length + '개 — GAS가 서류 종류·소재지·이름을 장부와 검토서에 맞대어 본 결과. 「관련」은 그 근거부터 확인하고, 「모름」은 네가 읽어 보고 정한다):\n' + relLines.join('\n') + (cur.length > 12 ? '\n… 외 ' + (cur.length - 12) + '개' : '') + '\n' : '')
    + (texts.length ? '새로 온 고객 이음챗 글(' + texts.length + '개 — GAS가 숫자·재산·가족·세금 낱말을 보고 인사·짧은 대답은 뺐다):\n' + textLines.join('\n') + (texts.length > 12 ? '\n… 외 ' + (texts.length - 12) + '개' : '') + '\n' : '')
    + '작성 중인 검토서: ' + reviewPath + '\n\n' + (ctxText ? ctxText + '\n\n' : '')
    + '할 일:\n'
    + '① 새 서류를 file_read로 읽는다(글자가 읽히면 원본 통째 읽기 read_drive_file raw는 쓰지 않는다 — 비용이 크다). 검토서를 file_read로 읽어 「확인 필요 사항」·남은 위험과, 위 받기로 한 증빙·열린 물음·이음챗 요청에 맞대어 관련 서류인지 정한다.\n'
    + '② 관련이 없으면 아무것도 고치지 말고 「관련 없음 — 까닭 한 줄」로 끝낸다.\n'
    + '③ 관련이 있으면 그 서류로 확인된 사실만큼만 검토를 잇는다: 서류 역할이 틀렸으면 바로잡고 → 장부(case_ledger)에 근거 문구와 함께 적고 → 풀린 물음을 닫고 → 판정이 달라지면 판정 도구로 다시 보고 → 검토서를 같은 이름으로 갱신한다(save_file_to_folder, 결론·바뀐 점·남은 확인 사항). 이번 서류와 상관없는 새 쟁점을 넓게 찾아 나서지 않는다. 서류에 없는 것은 추측으로 채우지 않는다.\n'
    + '④ 서류를 읽지 못했으면(글자 없음) 고치지 말고 읽지 못했다고 알린다.\n'
    + (texts.length ? '④-2 고객 글에 사실(날짜·금액·주택·가족·거주 등)이 있으면 그 사실만큼 ③처럼 잇는다 — 장부에는 case_ledger로 from=eum, quote에 고객 글을 그대로 적는다(고객 진술·잠정, 서류로 확인되기 전엔 확정값이 아니다 — 받을 증빙에 올린다). 고객의 물음·부탁이면 검토서는 그대로 두고 세무사님께 한 줄로 알린다. 고객에게 직접 답하지 않는다(이음챗으로 보내지 않음).\n' : '')
    + '⑤ 답은 한국어로만 쓴다(서류나 도구 결과가 영어여도). 보고는 넥스 대화에 남는다: 첫 줄에 검토서 결론이 어떻게 됐는지(바뀌었으면 무엇에서 무엇으로), 이어 근거 한두 줄, 남은 확인 사항(자세한 것은 검토서에).\n'
    + '⑥ 보고 맨 끝에 빈 줄 하나를 두고 따로 한 줄을 쓴다 — 세무사님 휴대폰에는 이 한 줄만 간다: 「알림: [바뀜] …」·「알림: [여쭘] …」·「알림: [그대로] …」 가운데 하나. '
    + '바뀜 = 결론·세액·장부 값·남은 할 일이 달라짐(무엇이 어떻게), 여쭘 = 세무사님이 정하시거나 하셔야 이어짐(무엇을), 그대로 = 달라진 것도 여쭐 것도 없음. 60자 안, 파일 이름·도구 이름·사건 이름은 쓰지 않는다.';
  let convId = ''; try { convId = tg_convIdFor_(c.id, name); } catch (err) { convId = ''; }
  const id = 'nf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const q = '[저절로 이어 하기] ' + (cur.length ? '새 서류 ' + fileLines.slice(0, 3).join(', ') + (cur.length > 3 ? ' 외 ' + (cur.length - 3) + '개' : '') : '') + (texts.length ? (cur.length ? ' · ' : '') + '고객 글 ' + texts.length + '개' : '');
  const head = name + ' · ' + [cur.length ? '서류 ' + cur.length + '개' : '', texts.length ? '고객 글 ' + texts.length + '개' : ''].filter(String).join('·'); // 알림 머리 — 파일 이름은 넥스 대화에
  const made = nxJob_create_({ jobId: id, convId: convId, q: q, kind: 'follow', maxRounds: 16, messages: [{ role: 'user', content: caseProcAiMask_(prompt) }],
    context: { telegram: true, aiPanel: 'telegram', currentView: '저절로 이어 하기', linkedCase: { id: String(c.id), name: name } },
    tg: { thread: '', auto: true, head: head } });
  if (made && made.error) return { name: name, why: '일감을 만들지 못함: ' + made.error };
  const ids = cur.map(function (f) { return f.id; }), mids = texts.map(function (x) { return x.mid; }), now = caseProcNow_();
  caseProcPatch_(c.id, function (sv2) {
    (Array.isArray(sv2.fileChanges) ? sv2.fileChanges : []).forEach(function (x) { if (ids.indexOf(x.id) !== -1) x.nexSeen = true; }); // 미리 읽기가 같은 서류로 또 깨어나지 않게
    (Array.isArray(sv2.eumIn) ? sv2.eumIn : []).forEach(function (x) { if (mids.indexOf(x.mid) !== -1) { x.seen = true; x.by = '이어 하기'; } }); // [2026-12-10] 넘긴 고객 글 — 미리 읽기가 또 깨어나지 않게
    sv2.nexFollow = sv2.nexFollow || {}; sv2.nexFollow.runs = (sv2.nexFollow.runs || []).concat([{ at: now, job: id, files: fileLines.slice(0, 8), ids: cur.slice(0, 30).map(verOf), review: reviewPath }]).slice(-30);
    caseProcLogTo_(sv2, { by: '넥스', what: '저절로 이어 하기', detail: (what + ' ' + fileLines.slice(0, 3).join(', ') + ' → ' + review.name + ' (일감 ' + id + ')').slice(0, 240) });
  });
  try { if (typeof tg_jobsAdd_ === 'function') { tg_jobsAdd_(id); tg_kickSoon_(); } } catch (err) {} // 곧바로 돌림 — 못 걸면 1분 틱(nxJob_tick_)이 이어 간다
  return { name: name, job: id, files: cur.length, texts: texts.length, skipped: none.length };
}
