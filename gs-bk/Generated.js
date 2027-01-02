// 자동 생성 — 직접 고치지 말 것. 원본: gs-backend/*.js, 생성: tools/build-bk.js
// 기장 파일(src/)이 쓰는 job 서버 함수 사본 62개 + job 서버로 되묻는 대리 함수 16개 + 판정 서버 대리 함수 2개

/**
 * 스크립트 속성에 폴더/파일 ID를 넣을 때, 구글드라이브 "링크 복사"로 얻은 전체 주소를
 * 그대로 붙여넣어서 끝에 "?usp=drive_link" 같은 꼬리표가 같이 들어가는 실수가 흔하다
 * (실제로 이 문제 때문에 업무관리자 폴더 연결이 계속 조용히 실패하고 있었다 — DriveApp.
 * getFolderById()는 순수 ID만 받아들이고, 꼬리표가 붙어 있으면 그냥 오류를 내며 null로
 * 처리돼버려서 겉으로는 "설정 안 한 것"과 똑같아 보였다). 전체 링크가 들어와도, 순수 ID만
 * 들어와도 항상 깨끗한 ID 하나만 뽑아내서 이런 실수를 자동으로 허용한다.
 */
function sanitizeDriveId_(raw) {
  if (!raw) return raw;
  let s = String(raw).trim();
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return s.split('?')[0].split('#')[0].split('/')[0].trim();
}

/**
 * 같은 파일(fileId)을 여러 기기·탭에서 거의 동시에 저장할 때 뒤에 쓰는 쪽이
 * 앞선 내용을 통째로 덮어써버리는 문제(레이스컨디션)를 막기 위한 잠금 헬퍼.
 * 최대 waitMs만큼 대기하다가 잠금을 못 얻으면 { error: ... } 를 돌려주고,
 * 잠그는 데 성공하면 fn()을 실행한 뒤 반드시 잠금을 해제한다.
 */
function withLock_(waitMs, fn) {
  const lock = LockService.getScriptLock();
  // [2026.10.16] 잠금을 쥔 작업 이름·시각을 남겨, 막혔을 때 "무엇이 쥐고 있는지" 알린다(「수정 반영」 단추이 이유 없이 거듭 막혔음)
  let holder = '';
  try { holder = (String(new Error().stack || '').split('\n').map(function (l) { const m = /at\s+([A-Za-z_$][\w$]*)/.exec(l); return m ? m[1] : ''; }).filter(function (n) { return n && n !== 'withLock_' && n !== 'Error'; })[0]) || ''; } catch (e) {}
  try {
    lock.waitLock(waitMs || 8000);
  } catch (err) {
    let who = '';
    try { const h = JSON.parse(CacheService.getScriptCache().get('nx_lock_holder') || 'null'); if (h) who = ' (지금 잠금을 쥔 작업: ' + h.who + ', ' + Math.round((Date.now() - h.at) / 1000) + '초째)'; } catch (e) {}
    return { error: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해주세요.' + who };
  }
  try { CacheService.getScriptCache().put('nx_lock_holder', JSON.stringify({ who: holder || '알 수 없음', at: Date.now() }), 600); } catch (e) {}
  try {
    return fn();
  } finally {
    try { CacheService.getScriptCache().remove('nx_lock_holder'); } catch (e) {}
    lock.releaseLock();
  }
}

// [2026.11.12 고객N8 사건] 잠금을 못 얻으면 예외를 던지는 판 — 돌려주는 값을 보지 않고 "하고 끝" 식으로 부르는 자리용.
//  withLock_는 잠금 실패를 { error }로 돌려주기만 해서, 결과를 안 보는 호출(뒷일 case_folder의 폴더ID 적기 등)은 실패를 "잘 끝남"으로
//  넘겼다 — 고객N8 사건의 폴더·고객창구는 만들어졌는데 사건 줄에 폴더ID가 안 적혀 채팅창에 폴더가 뜨지 않았고 실패 목록에도 안 남음.
function withLockStrict_(waitMs, fn) {
  const r = withLock_(waitMs, function () { return { __ok: true, v: fn() }; });
  if (!r || r.__ok !== true) { const why = (r && r.error) || '저장 잠금을 얻지 못했습니다.'; console.error('withLockStrict_: ' + why); throw new Error(why); }
  return r.v;
}

const BUSINESS_MANAGER_FOLDER_ID_PROPERTY = 'BUSINESS_MANAGER_FOLDER_ID';

function getBusinessManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(BUSINESS_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    const folder = DriveApp.getFolderById(id);
    // [2026-08-01 정비] BUSINESS_MANAGER_FOLDER_ID는 "업무관리자" 폴더 자체가 아니라 그
    // 한 단계 위("0 NETAX")를 가리키도록 설정돼 있다(세무사님 확인, 2026.07 — 아래
    // getNetaxRootFolder_ 주석 참고). 그런데 이 사실을 반영한 보정 로직이 getCaseTemplateFolder_
    // 에만 있고, 정작 이 함수를 직접 쓰는 toolListBusinessManagers/toolLoadBusinessManager/
    // toolAuditBusinessManagers(야간점검)/toolProposeNewBusinessManager 4곳은 "0 NETAX"
    // 바로 밑에서 .md 파일을 찾고 있었다 — 실제 파일은 그 안의 "업무관리자" 하위폴더에 있어서
    // 에러 없이 그냥 항상 "없음"으로만 나오는 상태였다. 여기서 한 번에 보정해서 4곳 모두 고친다.
    const nested = folder.getFoldersByName('업무관리자');
    return nested.hasNext() ? nested.next() : folder;
  } catch (err) {
    return null;
  }
}

// ===== 총괄관리자 폴더 (체크리스트·개선요구사항·점검리포트·생성파일을 여기서 다 주고받는다) =====
const CHIEF_MANAGER_FOLDER_ID_PROPERTY = 'CHIEF_MANAGER_FOLDER_ID';

function getChiefManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(CHIEF_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    return DriveApp.getFolderById(id);
  } catch (err) {
    return null;
  }
}

function getOrCreateSubfolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

// [2026.10.09] 구글 드라이브 무료 글자인식(OCR) — 이미지·PDF를 구글 문서로 복사하면 드라이브가 글자를 읽어준다.
// AI 비용 0원. 임시 문서는 읽자마자 휴지통으로 보낸다.
// [2026.10.16] 변환용 임시 사본을 둘 곳 — 업무관리자 "_글자인식기억" 폴더(실행이 끊겨 못 지워도 고객 사건 폴더에 남지 않게). 못 찾으면 빈 값(예전처럼 원본 옆).
function tcTmpMeta_(meta) { try { const fo = tcOcrStoreFolder_(); if (fo) meta.parents = [fo.getId()]; } catch (e) {} return meta; }

function ocrFileText_(fileId, tblKey) {
  // [2026.10.16] 임시 문서는 고객 사건 폴더가 아니라 업무관리자 "_글자인식기억" 폴더에 만든다 — 실행 시간 초과로 지우기 전에 끊기면
  //  고객 폴더에 "_ocr_tmp_….gdoc"가 남았다(고객X 사건). 기억 폴더를 못 찾으면 예전처럼 원본 옆에.
  let copy = null;
  try { copy = Drive.Files.copy(tcTmpMeta_({ name: '_ocr_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), fileId, { ocrLanguage: 'ko', fields: 'id' }); }
  catch (e0) {
    // [2026.10.19 3번 읽기 — 확보율 재측정 "읽기 실패"] 드라이브 글자인식이 거절한 파일:
    //  ① 너무 큰 사진(13MB 휴대폰 사진 "Request Too Large" — 고객Q 고객Q 관계인1.jpg)·변환 안 되는 그림 형식(webp) → 드라이브가 만든 축소본(2400px)으로 읽음(일괄 안에서만)
    //  ② 암호 걸린 PDF("Bad Request" — 고객AG 사망보험금 지급증명서는 비밀번호 없이는 안 열림) → 이유를 알아볼 수 있게 바꿔 던짐(비밀번호를 풀어 다시 받아야 함)
    const em = String(e0 && e0.message || e0);
    let mt0 = ''; try { mt0 = String(DriveApp.getFileById(fileId).getMimeType() || ''); } catch (e1) {}
    if (TC_BATCH_READ_ && /^image\//.test(mt0) && /Too Large|not supported|conversion/i.test(em)) {
      const th = tcThumbBytes_(fileId, 2400), tb2 = [];
      for (let k = 0; k < th.length; k++) tb2.push(th[k] > 127 ? th[k] - 256 : th[k]);
      return String(tcOcrBlob_(Utilities.newBlob(tb2, th[0] === 0x89 ? 'image/png' : 'image/jpeg', 'img')) || '');
    }
    if (/pdf/.test(mt0) && /Bad Request/i.test(em)) {
      let enc = false; try { const s0 = DriveApp.getFileById(fileId).getBlob().getDataAsString('ISO-8859-1'); enc = /\/Encrypt\s/.test(s0.slice(-4000)) || /\/Encrypt\s/.test(s0.slice(0, 4000)); } catch (e2) {}
      if (enc) throw new Error('암호 걸린 PDF — 비밀번호를 풀어 다시 올려 주셔야 읽을 수 있음(' + em.slice(0, 60) + ')');
    }
    throw e0;
  }
  try {
    const body = DocumentApp.openById(copy.id).getBody();
    // [2026.10.18 3번 세션 실험③] 드라이브는 글자층 PDF·워드를 바꿀 때 표(TABLE)를 만든다 — getText()는 칸마다 줄을 바꿔 줄·칸 연결이 사라진다
    //  (고객A 임대명세서: 층·호·면적·상호·사업자번호·보증금·월세가 한 줄씩 흩어짐). 같은 변환에서 칸 자리 지킨 표 글도 기억(ocrtbl1_)에 남긴다.
    //  메모 글(getText)은 그대로라 기존 정리 규칙 영향 없음. 칸 자리가 필요한 쪽은 tcDocTableText_로 받는다
    if (tblKey) { try { const tb = tcDocTableAware_(body); tcOcrStorePut_(tblKey, tb.tables ? tb.text : ''); } catch (e) {} }
    const got = body.getText();
    // [2026.10.19 3번 읽기 — 확보율 재측정] 글자가 모양(그림)으로만 찍힌 PDF — "Microsoft Print to PDF"로 저장한 웹 화면(국세법령정보 예규 등)은 글꼴은 있는데
    //  글자 표가 깨져 드라이브가 그 깨진 글자층을 그대로 써서 0자가 된다(개발용 22개 — 고객BD 관련예규 9·고객I 5·고객AF 4). 서버는 PDF를 그림으로 못 그리므로
    //  드라이브가 만든 첫 쪽 그림(축소본 2400px)을 글자인식(0원)한다 — 첫 쪽만이라 표시를 붙임. 일괄 안에서만(사이드바는 느려지지 않게)
    //  쪽당 글자로 본다 — 깨진 글자층에서 몇십 자만 건지는 것(고객AD 질의회신 20여 개, 2~5쪽에 46~120자)도 같은 경우라 쪽당 30자 미만이면
    const gotN = String(got || '').replace(/[^가-힣0-9]/g, '').length;
    let lowPdf = false;
    if (TC_BATCH_READ_ && gotN < 150) {
      try {
        const df0 = DriveApp.getFileById(fileId);
        if (/pdf/.test(String(df0.getMimeType() || ''))) { const np = (df0.getBlob().getDataAsString('ISO-8859-1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length || 1; lowPdf = gotN < 30 || gotN / np < 30; }
      } catch (e) {}
    }
    if (lowPdf) {
      try {
        {
          const th = tcThumbBytes_(fileId, 2400), tb2 = [];
          for (let k = 0; k < th.length; k++) tb2.push(th[k] > 127 ? th[k] - 256 : th[k]);
          const tt = String(tcOcrBlob_(Utilities.newBlob(tb2, th[0] === 0x89 ? 'image/png' : 'image/jpeg', 'p1')) || '').trim();
          if (tt.replace(/[^가-힣0-9]/g, '').length >= 30) return String(got || '') + '\n[1쪽 — 글자가 그림 모양으로만 찍힌 PDF라 드라이브가 그린 첫 쪽 그림으로 읽음, 뒷쪽은 못 읽음]\n' + tt;
        }
      } catch (e) {}
    }
    return got;
  } finally {
    try { DriveApp.getFileById(copy.id).setTrashed(true); } catch (e) { /* 정리 실패는 무시 */ }
  }
}

// ============================================================
// [2026.10.09] 세액계산 "AI 자동채우기" 새 경로 — 예전 경로(taxcalc.html runFolderAiExtraction)는 work에서 옮겨오며
// job에 없는 GAS_URL·NX_CONFIG를 참조해 시작하자마자 "GAS_URL is not defined"로 실패하고 있었다(실사용 점검 중 발견).
// 게다가 AI 채팅 전체(지시문·도구 수십 개)를 태워 AI가 파일을 하나씩 열어 읽는 비싼 방식이었다.
// 새 방식(세무사님 원칙 — 단순 읽기는 토큰 0, AI는 판단에만):
//  ① 사건 폴더의 서류를 구글 무료 OCR로 글자로 만든다(0원, 현금영수증 64장 시험에서 숫자 정확) — 6시간 기억해 다시 돌릴 땐 즉시.
//  ② AI(Sonnet)에게는 그 글자와 채울 칸 목록만 한 번에 보낸다(도구·긴 지시문 없음) — "어느 숫자가 양도가액인가" 같은 판단만 맡긴다.
// ============================================================
// (서류에서 계산 칸 찾기 상수 셋은 12-03 그 입구와 함께 걷음)
// [2026.10.15 일괄점검 ①] 글자인식 결과 영구 기억 — 6시간 캐시만으로는 서류 200개짜리 사건을 매번 처음부터 다시 읽어야 해서(한 건 10~40초)
//  폴더 서류를 다 읽지 못하고 잘랐다. 업무관리자 폴더의 "_글자인식기억"에 파일ID+수정시각 이름으로 글자를 남겨 두고 다음부터 그대로 쓴다(토큰 0).
function tcOcrStoreFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('OCR_STORE_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const bm = getBusinessManagerFolder_();
  if (!bm) return null;
  const it = bm.getFoldersByName('_글자인식기억');
  const f = it.hasNext() ? it.next() : bm.createFolder('_글자인식기억');
  props.setProperty('OCR_STORE_FOLDER_ID', f.getId());
  return f;
}

function tcOcrStoreGet_(key) {
  try { const fo = tcOcrStoreFolder_(); if (!fo) return null; const it = fo.getFilesByName(key + '.txt'); return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : null; } catch (e) { return null; }
}

function tcOcrStorePut_(key, text) {
  try { const fo = tcOcrStoreFolder_(); if (fo && !fo.getFilesByName(key + '.txt').hasNext()) fo.createFile(key + '.txt', String(text || ''), 'text/plain'); } catch (e) {}
}

// [2026.10.18 3번 세션 — 읽기] 이미 있는 기억 글을 고쳐 쓴다(그림 쪽 글자인식 보충) — 없으면 새로 만든다. 6시간 캐시도 지운다
function tcOcrStoreSet_(key, text) {
  try {
    const fo = tcOcrStoreFolder_(); if (!fo) return;
    const it = fo.getFilesByName(key + '.txt'); let any = false;
    while (it.hasNext()) { it.next().setContent(String(text || '')); any = true; } // 같은 이름이 둘 이상이면(동시 쓰기) 모두 — 어느 것을 읽어도 같게
    if (!any) fo.createFile(key + '.txt', String(text || ''), 'text/plain');
    try { CacheService.getScriptCache().remove(key); } catch (e) {}
  } catch (e) {}
}

var OCRB_TRANSIENT_RE_ = /rate limit|too many|Rate Limit|Backend Error|Internal Error|서버 오류|Service invoked too many|timed out|시간 초과|Bad Gateway|Service Unavailable|503|500 /;

// =========================================================
// [2026.10.18 3번 세션 — 읽기] 글자층 PDF 속 스캔 그림 쪽 글자인식 보충.
//  드라이브는 글자가 든 PDF를 문서로 바꿀 때 글자층만 쓰고 그림 쪽은 글자인식을 하지 않는다 — 인터넷 발급 등기부 뒤에 신탁원부 스캔 20쪽을 붙인
//  고객U 「등기부등본_인덕원센트럴푸르지오.pdf」(30쪽)가 1~9쪽만 읽히고 10~29쪽은 쪽 번호("10/30")만 남았다.
//  PDF를 직접 풀어(순수 JavaScript, 압축 풀기는 hwp 읽개의 tcInflateRaw_) 쪽마다 글자 그리기 명령 수와 큰 그림을 세고,
//  글자가 거의 없고(쪽 번호 정도) 큰 그림(JPEG·팩스·압축 그림)이 있는 쪽만 그 그림을 꺼내 따로 글자인식해 글 끝에 "[N쪽 그림 쪽 글자인식]" 머리와 함께 붙인다(이미 기억된 글의 자리는 그대로).
//  모든 쪽이 그림뿐인 스캔 PDF는 드라이브가 이미 글자인식하므로 건드리지 않는다. 토큰 0.
// =========================================================
var TC_PDF_IMG_MARK_ = '[그림 쪽 글자인식]', TC_PDF_IMG_LEFT_ = '[⚠ 그림 쪽 글자인식 남음';

// PDF 값 읽개 — 사전 {D:{}}, 배열 [], 이름 {N:''}, 참조 {R:번호}, 글자 {S:''}, 숫자·참거짓·null
function tcPdfTok_(s, p) {
  const n = s.length;
  const ws = function () {
    for (;;) {
      while (p < n && /[\s\0]/.test(s[p])) p++;
      if (s[p] === '%') { while (p < n && s[p] !== '\n' && s[p] !== '\r') p++; } else return;
    }
  };
  const delim = /[\s\0\/\[\]<>(){}%]/;
  const val = function () {
    ws();
    const c = s[p];
    if (c === '<' && s[p + 1] === '<') {
      p += 2; const d = {};
      for (;;) { ws(); if (s[p] === '>' && s[p + 1] === '>') { p += 2; return { D: d }; } if (p >= n) return { D: d }; const k = val(); const v = val(); if (k && k.N !== undefined) d[k.N] = v; }
    }
    if (c === '[') { p++; const a = []; for (;;) { ws(); if (s[p] === ']') { p++; return a; } if (p >= n) return a; a.push(val()); } }
    if (c === '<') { const e = s.indexOf('>', p); const h = s.slice(p + 1, e).replace(/\s/g, ''); p = e + 1; let t = ''; for (let i = 0; i < h.length; i += 2) t += String.fromCharCode(parseInt((h.substr(i, 2) + '0').slice(0, 2), 16)); return { S: t }; }
    if (c === '(') { let dep = 0, t = ''; p++; while (p < n) { const ch = s[p++]; if (ch === '\\') { t += s[p++] || ''; continue; } if (ch === '(') dep++; else if (ch === ')') { if (!dep) break; dep--; } t += ch; } return { S: t }; }
    if (c === '/') { let e = p + 1; while (e < n && !delim.test(s[e])) e++; const nm = s.slice(p + 1, e); p = e; return { N: nm }; }
    if (c === ']' || c === '>' || c === ')' || c === '}') { p++; return null; }
    let e = p; while (e < n && !delim.test(s[e])) e++;
    const w = s.slice(p, e); p = e;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      if (/^\d+$/.test(w)) { const m = /^\s+(\d+)\s+R(?=[\s\0\/\[\]<>()%]|$)/.exec(s.slice(p, p + 24)); if (m) { p += m[0].length; return { R: Number(w) }; } }
      return Number(w);
    }
    if (w === 'true') return true; if (w === 'false') return false;
    if (!w) p++;
    return null;
  };
  const v = val();
  return { v: v, p: p };
}

// Uint8Array → 한 글자 = 한 바이트인 글(정규식으로 PDF 구조를 찾기 위해)
function tcBytesLatin1_(u) { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, i + 8192))); return s; }

// PDF를 열어 쪽마다 {p, textOps, imgs:[{w,h,filter,start,len}]} — 못 열면 null(암호 PDF는 내용 흐름이 암호화돼 글자 명령을 못 셈 → null)
function tcPdfPages_(u, s0) {
  const s = s0 || tcBytesLatin1_(u);
  if (/\/Encrypt\s/.test(s.slice(-4096)) || /trailer[\s\S]{0,400}\/Encrypt/.test(s)) return null;
  const objs = {}, re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  while ((m = re.exec(s))) {
    const r = tcPdfTok_(s, m.index + m[0].length), o = { v: r.v };
    let q = r.p; while (q < s.length && /[\s\0]/.test(s[q])) q++;
    if (s.substr(q, 6) === 'stream') {
      q += 6; if (s[q] === '\r') q++; if (s[q] === '\n') q++;
      const L = r.v && r.v.D && r.v.D.Length;
      let end = typeof L === 'number' && s.substr(q + L, 40).indexOf('endstream') !== -1 ? q + L : s.indexOf('endstream', q);
      if (end < 0) end = s.length;
      o.start = q; o.len = end - q;
      if (typeof L !== 'number') { while (o.len > 0 && /[\r\n]/.test(s[q + o.len - 1])) o.len--; }
      re.lastIndex = end;
    } else re.lastIndex = Math.max(re.lastIndex, r.p);
    objs[m[1]] = o;
  }
  const get = function (v) { let k = 0; while (v && v.R !== undefined && k++ < 20) { const o = objs[v.R]; v = o ? o.v : null; } return v; };
  const nm = function (v) { v = get(v); return v && v.N !== undefined ? v.N : (Array.isArray(v) ? v.map(nm).join(',') : ''); };
  const decode = function (o) {
    const f = nm(o.v.D.Filter), raw = u.subarray(o.start, o.start + o.len);
    if (!f) return raw;
    if (f === 'FlateDecode') return tcInflateRaw_(raw.subarray(2));
    return null;
  };
  // 압축된 객체 묶음(ObjStm) — 바로 적힌 객체가 없는 번호만 채운다
  Object.keys(objs).forEach(function (k) {
    const o = objs[k]; if (!o.v || !o.v.D || nm(o.v.D.Type) !== 'ObjStm' || o.start === undefined) return;
    let d; try { d = decode(o); } catch (e) { d = null; } if (!d) return;
    const t = tcBytesLatin1_(d), N = get(o.v.D.N), first = get(o.v.D.First);
    const hd = t.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < N; i++) { const num = hd[2 * i], off = hd[2 * i + 1]; if (objs[num]) continue; try { objs[num] = { v: tcPdfTok_(t, first + off).v }; } catch (e) {} }
  });
  let root = null; { const rs = s.match(/\/Root\s+(\d+)\s+\d+\s+R/g) || []; for (let i = rs.length - 1; i >= 0 && !root; i--) { const rv = get({ R: Number(/(\d+)/.exec(rs[i])[1]) }); if (rv && rv.D && rv.D.Pages) root = rv; } }
  if (!root) return null;
  const pages = [];
  const content = function (c) {
    const cv = get(c), parts = Array.isArray(cv) ? cv : [c]; let out = ''; // 참조 하나(흐름 객체)는 참조 그대로, 참조가 배열을 가리키면 그 배열
    parts.forEach(function (x) { const o = x && x.R !== undefined ? objs[x.R] : null; if (!o || o.start === undefined) return; let d = null; try { d = decode(o); } catch (e) {} if (d) out += tcBytesLatin1_(d) + '\n'; });
    return out;
  };
  // 좌표 변환(cm) 곱 — 그림이 쪽에 그려질 때의 방향·크기(스캔 그림은 옆으로 누운 채 저장되고 cm으로 돌려 그리는 일이 흔함)
  const mul = tcMatMul_;
  const scan = function (cs, res, pg, depth, ctm0) {
    pg.textOps += (cs.match(/(?:\)|>|\])\s*(?:T[Jj]|'|")/g) || []).length;
    const rr = get(res), xo = rr && rr.D ? get(rr.D.XObject) : null;
    const re2 = /\/([^\s\/\[\]<>()]+)\s+Do\b|(?<![\w.#])([-+]?(?:\d+\.?\d*|\.\d+))(?=[\s\[\]\/<>()]|$)|\b(q|Q|cm|BT|ET)\b/g; let mm, nums = [], ctm = ctm0, stack = [], inText = false;
    while ((mm = re2.exec(cs))) {
      if (mm[2] !== undefined) { if (!inText) { nums.push(Number(mm[2])); if (nums.length > 6) nums.shift(); } continue; }
      if (mm[3]) {
        if (mm[3] === 'BT') inText = true; else if (mm[3] === 'ET') inText = false;
        else if (mm[3] === 'q') stack.push(ctm); else if (mm[3] === 'Q') ctm = stack.pop() || ctm0;
        else if (mm[3] === 'cm' && nums.length === 6) ctm = mul(nums, ctm);
        nums = []; continue;
      }
      nums = [];
      const ref = xo && xo.D ? xo.D[mm[1]] : null, o = ref && ref.R !== undefined ? objs[ref.R] : null;
      if (!o || !o.v || !o.v.D) continue;
      const st = nm(o.v.D.Subtype);
      if (st === 'Image') pg.imgs.push({ w: get(o.v.D.Width) || 0, h: get(o.v.D.Height) || 0, filter: nm(o.v.D.Filter), start: o.start, len: o.len, ctm: ctm, d: o.v.D });
      else if (st === 'Form' && depth < 3) { let d = null; try { d = decode(o); } catch (e) {} const fm = get(o.v.D.Matrix); if (d) scan(tcBytesLatin1_(d), o.v.D.Resources || res, pg, depth + 1, Array.isArray(fm) && fm.length === 6 ? mul(fm.map(get), ctm) : ctm); }
    }
  };
  const walk = function (node, res, depth, box) {
    node = get(node); if (!node || !node.D || depth > 30 || pages.length > 3000) return;
    const r = node.D.Resources || res, mb = get(node.D.MediaBox), b = Array.isArray(mb) && mb.length === 4 ? mb.map(get) : box;
    if (node.D.Kids) { (get(node.D.Kids) || []).forEach(function (k) { walk(k, r, depth + 1, b); }); return; }
    const pg = { p: pages.length + 1, textOps: 0, imgs: [], box: b || [0, 0, 595, 842], rot: get(node.D.Rotate) || 0 };
    pages.push(pg);
    try { scan(content(node.D.Contents), r, pg, 0, [1, 0, 0, 1, 0, 0]); } catch (e) { pg.err = String(e && e.message || e); }
  };
  walk(root.D.Pages, null, 0, null);
  pages.get = get; pages.nm = nm;
  return pages;
}

// 글자층 PDF의 그림 쪽 — 글자 그리기 명령이 3개 이하(쪽 번호 정도)이고 큰 그림(60만 점 이상)이 있는 쪽. 글자층이 아예 없는 PDF는 [](드라이브가 이미 글자인식)
function tcPdfImgPageList_(pages) {
  if (!pages || !pages.some(function (p) { return p.textOps > 3; })) return [];
  // 스캔 한 쪽을 가로띠 여러 장으로 잘라 넣은 PDF도 있다(고객BD 세무자문자료 1쪽 — 2573×360 띠 여러 장) → 넓이 합으로 보고 그림 전부를 한 쪽에 옮긴다
  return pages.filter(function (p) { return p.textOps <= 3 && !p.err && p.imgs.reduce(function (sm, im) { return sm + im.w * im.h; }, 0) >= 600000; }).map(function (p) {
    const big = p.imgs.slice().sort(function (a, b) { return b.w * b.h - a.w * a.h; })[0];
    return { p: p.p, img: big, imgs: p.imgs.slice(0, 60) };
  });
}

// 그림만 든 한 쪽짜리 PDF를 만든다(원래 쪽의 크기·방향·그림 위치 그대로) — 드라이브는 글자층 없는 PDF는 쪽을 그려서 글자인식하므로
//  옆으로 누운 채 저장된 스캔 그림도 바로 선 모양으로 읽힌다. JPEG·팩스(CCITT)·압축 그림 모두 원래 바이트를 그대로 옮긴다. 못 만들면 null
function tcPdfOnePage_(u, pages, pg, imgs) {
  const get = pages.get;
  const ser = function (v, dep) {
    if (dep > 6) throw new Error('깊음');
    if (v && v.R !== undefined) return ser(get(v), dep + 1);
    if (typeof v === 'number') return String(Math.round(v * 10000) / 10000);
    if (typeof v === 'boolean') return String(v);
    if (v === null || v === undefined) return 'null';
    if (v.N !== undefined) return '/' + v.N;
    if (Array.isArray(v)) return '[' + v.map(function (x) { return ser(x, dep + 1); }).join(' ') + ']';
    if (v.D) { if (v.D.JBIG2Globals) throw new Error('JBIG2'); return '<<' + Object.keys(v.D).map(function (k) { return '/' + k + ' ' + ser(v.D[k], dep + 1); }).join(' ') + '>>'; }
    throw new Error('글자 값');
  };
  const xdict = function (img) {
  const d = img.d;
  let cs = get(d.ColorSpace), csTxt = '';
  if (cs && cs.N !== undefined) csTxt = '/' + cs.N;
  else if (Array.isArray(cs) && get(cs[0]) && get(cs[0]).N === 'ICCBased') { const st = get(cs[1]), n = st && st.D ? get(st.D.N) : 3; csTxt = n === 1 ? '/DeviceGray' : n === 4 ? '/DeviceCMYK' : '/DeviceRGB'; }
  else if (!get(d.ImageMask)) {
    if (img.filter !== 'DCTDecode') return null; // 색 목록(Indexed) 등 — 옮기기 어려움
    let nc = 3; for (let i = img.start + 2; i < img.start + Math.min(img.len, 65536) - 9; i++) { if (u[i] === 0xFF && (u[i + 1] === 0xC0 || u[i + 1] === 0xC1 || u[i + 1] === 0xC2)) { nc = u[i + 9]; break; } }
    csTxt = nc === 1 ? '/DeviceGray' : nc === 4 ? '/DeviceCMYK' : '/DeviceRGB';
  }
  try {
    return '<< /Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h + ' /BitsPerComponent ' + (get(d.BitsPerComponent) || (get(d.ImageMask) ? 1 : 8)) +
      (csTxt ? ' /ColorSpace ' + csTxt : '') + (d.Filter ? ' /Filter ' + ser(d.Filter, 0) : '') + (d.DecodeParms ? ' /DecodeParms ' + ser(d.DecodeParms, 0) : '') +
      (d.Decode ? ' /Decode ' + ser(d.Decode, 0) : '') + (get(d.ImageMask) ? ' /ImageMask true' : '') + ' /Length ' + img.len + ' >>';
  } catch (e) { return null; }
  };
  const dicts = imgs.map(xdict);
  if (!dicts.length || dicts.some(function (x) { return !x; })) return null;
  const body = imgs.map(function (img, i) { return 'q ' + img.ctm.map(function (x) { return Math.round(x * 10000) / 10000; }).join(' ') + ' cm /Im' + i + ' Do Q'; }).join('\n');
  const bx = pg.box.map(function (x) { return Math.round(x * 100) / 100; }).join(' ');
  // 객체: 1 목록 · 2 쪽 묶음 · 3 쪽 · 4 내용 · 5… 그림. 조각 [글 또는 그림, 객체 시작이면 1]
  const xo = imgs.map(function (img, i) { return '/Im' + i + ' ' + (5 + i) + ' 0 R'; }).join(' ');
  const parts = [['%PDF-1.4\n'], ['1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 1], ['2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n', 1],
    ['3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [' + bx + ']' + (pg.rot ? ' /Rotate ' + pg.rot : '') + ' /Resources << /XObject << ' + xo + ' >> >> /Contents 4 0 R >>\nendobj\n', 1],
    ['4 0 obj\n<< /Length ' + body.length + ' >>\nstream\n' + body + '\nendstream\nendobj\n', 1]];
  imgs.forEach(function (img, i) { parts.push([(5 + i) + ' 0 obj\n' + dicts[i] + '\nstream\n', 1]); parts.push([img]); parts.push(['\nendstream\nendobj\n']); });
  const offs = [], out = []; let pos = 0;
  parts.forEach(function (pt) {
    if (pt[1]) offs.push(pos);
    const p = pt[0];
    if (typeof p !== 'string') { const src = p.bytes || u, st0 = p.bytes ? 0 : p.start; for (let k = 0; k < p.len; k++) out.push(src[st0 + k]); pos += p.len; return; } // p.bytes: 따로 만든 그림 바이트(PNG 조각 이음 등)
    for (let k = 0; k < p.length; k++) out.push(p.charCodeAt(k) & 255); pos += p.length;
  });
  const pad = function (n) { return ('0000000000' + n).slice(-10); };
  const tail = 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return pad(o) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + pos + '\n%%EOF\n';
  for (let k = 0; k < tail.length; k++) out.push(tail.charCodeAt(k));
  for (let k = 0; k < out.length; k++) if (out[k] > 127) out[k] -= 256; // GAS 바이트는 -128~127
  return out;
}

// 좌표 변환(cm) 곱
function tcMatMul_(m, n) { return [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]]; }

// 드라이브 축소본(JPEG) 바이트 — 긴 변 px
function tcThumbBytes_(fileId, px) {
  const meta = Drive.Files.get(fileId, { fields: 'thumbnailLink' });
  const link = meta && meta.thumbnailLink; if (!link) throw new Error('축소본 없음');
  const res = UrlFetchApp.fetch(String(link).replace(/=s\d+(-[a-z0-9-]+)?$/i, '') + '=s' + px, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('축소본 받기 실패 ' + res.getResponseCode());
  const b = res.getBlob().getBytes(), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b[k] & 255; return u;
}

// 큰 사진 → 드라이브가 만든 축소본(thumbnailLink, =s3000)을 받아 글자인식. 축소본이 없으면 원래 오류를 낸다
function tcOcrBigImage_(fileId) {
  const meta = Drive.Files.get(fileId, { fields: 'thumbnailLink' });
  const link = meta && meta.thumbnailLink; if (!link) throw new Error('큰 사진 — 축소본 없음');
  const url = String(link).replace(/=s\d+(-[a-z0-9-]+)?$/i, '') + '=s3000';
  const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('큰 사진 — 축소본 받기 실패 ' + res.getResponseCode());
  const b = res.getBlob(); b.setName('big.jpg');
  return tcOcrBlob_(b);
}

// 구글 문서 본문 → 글. 표(TABLE)는 한 줄 = 표 한 줄, 칸은 " | "로(getText()는 칸마다 줄을 바꿔 줄·칸 연결이 사라진다). {text, tables}
function tcDocTableAware_(bodyEl) {
  const lines = []; let tables = 0;
  const n = bodyEl.getNumChildren();
  for (let i = 0; i < n; i++) {
    const ch = bodyEl.getChild(i), ty = String(ch.getType());
    if (ty === 'TABLE') {
      tables++;
      const tb = ch.asTable(), rows = tb.getNumRows();
      lines.push('[표 ' + tables + ']');
      for (let r = 0; r < rows; r++) { const row = tb.getRow(r), cells = []; for (let c = 0; c < row.getNumCells(); c++) cells.push(row.getCell(c).getText().replace(/\s*\n\s*/g, ' ').trim()); lines.push('| ' + cells.join(' | ') + ' |'); }
    } else if (ty === 'PARAGRAPH') lines.push(ch.asParagraph().getText());
    else if (ty === 'LIST_ITEM') lines.push(ch.asListItem().getText());
  }
  return { text: lines.join('\n'), tables: tables };
}

// 그림 한 장(blob) → 드라이브 무료 글자인식 글
function tcOcrBlob_(blob) {
  const doc = Drive.Files.create(tcTmpMeta_({ name: '_ocr_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), blob, { ocrLanguage: 'ko', fields: 'id' });
  try { return DocumentApp.openById(doc.id).getBody().getText(); }
  finally { try { DriveApp.getFileById(doc.id).setTrashed(true); } catch (e) {} }
}

// 드라이브가 읽은 글(text)에 그림 쪽 글자를 끼운다. deadline(ms 시각)을 넘으면 남은 쪽을 ⚠ 줄로 남긴다(다음 보충 때 이어서).
//  이미 끼운 쪽("[N쪽 그림 쪽 글자인식]")은 건너뛴다. 끼울 쪽이 없으면 text 그대로
function tcPdfImgFill_(fileId, text, deadline, blob) {
  text = String(text || '');
  // 바이트는 한 글자 = 한 바이트 글로 받는다 — getBytes()는 숫자 배열이라 30MB PDF(고객S 붙임서류 411쪽)면 메모리가 수백 MB가 된다
  const s = (blob || DriveApp.getFileById(fileId).getBlob()).getDataAsString('ISO-8859-1'); // blob: 압축 파일 안 PDF
  const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
  const pages = tcPdfPages_(u, s);
  const list = tcPdfImgPageList_(pages);
  text = text.replace(/\n?\[⚠ 그림 쪽 글자인식 남음[^\]\n]*\]\s*$/, '');
  if (!list.length) return text;
  const left = [];
  list.forEach(function (it) {
    const tag = '[' + it.p + '쪽 ' + TC_PDF_IMG_MARK_.slice(1);
    if (text.indexOf(tag) !== -1) return;
    if (Date.now() > deadline) { left.push(it.p); return; }
    let t = '';
    const one = tcPdfOnePage_(u, pages, pages[it.p - 1], it.imgs);
    if (one) {
      try { t = String(tcOcrBlob_(Utilities.newBlob(one, 'application/pdf', 'p' + it.p + '.pdf')) || '').trim(); } catch (e) { left.push(it.p); return; }
      if (!t) t = '(글자 없음)';
    } else t = '(그림 형식 ' + (it.img.filter || '알 수 없음') + ' — 꺼내 읽지 못함)';
    // 끝에만 붙인다 — 중간에 끼우면 이미 기억된 글의 자리(묶음 서류 구간 "#s시작-끝", 서류 정리 기억)가 말없이 어긋난다(재점검 9)
    text += '\n' + tag + '\n' + t;
  });
  if (left.length) text += '\n' + TC_PDF_IMG_LEFT_ + ': ' + left.join(',') + '쪽 — 서버 글자인식 일괄이 이어서 읽음]';
  return text;
}

// =========================================================
// [2026.10.18 3번 세션 — 읽기] 압축 파일(zip) 안 서류 — 서버 안에서 풀어(사건 폴더엔 아무것도 안 만듦) 하나씩 글자로 읽는다.
//  사건 폴더 30개 zip(고객S 은행 거래내역 2018.zip·20212024.zip, 고객A attachments.zip의 사망진단서·가족관계증명서·신한은행 엑셀 등)을 아무도 못 읽었다.
//  같은 이름·같은 크기 파일이 사건 폴더에 이미 풀려 있으면(고객S "2018/" 폴더 등) 다시 읽지 않고 그 자리만 적는다(같은 서류를 두 번 세지 않게).
//  안쪽 파일 글은 하나씩 영구 기억(ocrzip1_<zipID>_<수정시각>_<번호>)에 남겨 시간이 모자라 끊겨도 다음에 이어 읽는다. 7z·rar·암호 zip은 못 읽음 표시. 토큰 0.
// =========================================================
var TC_ZIP_LEFT_ = '[⚠ 압축 안 서류 남음';

var TC_ZIP_FAIL_RE_ = /^\[⚠ 압축 파일을 풀지 못함/; // [2026.10.19 3번 세션] 풀기 실패 기억(비밀번호 걸림 "[⚠ 비밀번호가 걸린 압축"은 아님)

// 이름으로 형식을 보고 blob 하나를 글로 — 압축 안 압축은 depth 2까지
function tcBlobText_(blob, name, depth, deadline) {
  const n = String(name || '').toLowerCase(), ext = (/\.([a-z0-9]+)$/.exec(n) || [0, ''])[1];
  const mtOf = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword' };
  if (mtOf[ext]) {
    blob.setContentType(mtOf[ext]);
    let t = String(tcOcrBlob_(blob) || '');
    if (ext === 'pdf') { try { t = tcPdfImgFill_('', t, Math.min(deadline, Date.now() + 25000), blob); } catch (e) {} }
    return t;
  }
  if (ext === 'xlsx' || ext === 'xls') {
    blob.setContentType(ext === 'xls' ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const cp = Drive.Files.create(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), blob, { fields: 'id' });
    try { return tcSheetText_(SpreadsheetApp.openById(cp.id)); } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  // [2026.10.19 3번 세션] 압축 안 rtf·pptx(고객S 「files.zip」 심판청구서 RTF판, 고객N 「files.zip」 발표자료 4개) — 사건 폴더의 같은 형식처럼 구글 문서·프레젠테이션으로 바꿔 읽고 바로 지움
  if (ext === 'rtf' || ext === 'pptx') {
    blob.setContentType(ext === 'rtf' ? 'application/rtf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    const cp = Drive.Files.create(tcTmpMeta_({ name: '_' + ext + '_tmp_' + Date.now(), mimeType: ext === 'rtf' ? 'application/vnd.google-apps.document' : 'application/vnd.google-apps.presentation' }), blob, { fields: 'id' });
    try {
      if (ext === 'rtf') return DocumentApp.openById(cp.id).getBody().getText();
      return SlidesApp.openById(cp.id).getSlides().map(function (sl, i) { return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n'); }).join('\n');
    } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  if (ext === 'hwp') return tcHwpBytesText_(blob.getBytes());
  if (ext === 'hwpx') return tcHwpxText_('', blob);
  if (/^(txt|csv|md|json|xml|html?|mmd)$/.test(ext)) {
    const t = blob.getDataAsString('UTF-8');
    return t.indexOf('�') !== -1 ? blob.getDataAsString('MS949') : t; // 옛 한국어 인코딩(EUC-KR/CP949) 글
  }
  if (ext === 'zip' && depth < 2) return tcZipBlobsText_(tcUnzip_(blob), '', depth + 1, deadline, null, {}).text; // 안의 zip도 같은 풀기(이름 CP949·비밀번호 알림)
  return null;
}

// 압축 안 blob 목록 → {text, left}. keyBase가 있으면 안쪽 파일마다 영구 기억, sib는 {이름|크기: 사건 폴더 안 경로}
function tcZipBlobsText_(blobs, keyBase, depth, deadline, out0, sib) {
  const out = [], left = [];
  blobs.forEach(function (b, i) {
    const nm = String(b.getName() || ''); if (!nm || /\/$/.test(nm) || /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(nm)) return;
    const base = nm.split('/').pop(), head = '=== [압축 안] ' + nm + ' ===';
    let size = 0; try { size = b.getBytes().length; } catch (e) {}
    if (sib[base + '|' + size]) { out.push(head + '\n(같은 이름·같은 크기 파일이 사건 폴더에 이미 있음: ' + sib[base + '|' + size] + ' — 그 파일로 읽음)'); return; }
    const key = keyBase ? keyBase + '_' + i : '';
    let t = key ? tcOcrStoreGet_(key) : null;
    if (t === null) {
      if (Date.now() > deadline) { left.push(nm); return; }
      try { t = tcBlobText_(b, base, depth, deadline); } catch (e) { const m = String(e && e.message || e); if (OCRB_TRANSIENT_RE_.test(m)) { left.push(nm); return; } t = '(읽기 실패: ' + m.slice(0, 80) + ')'; }
      if (t === null) t = '(글자로 못 바꾸는 형식)';
      t = String(t);
      if (key) tcOcrStorePut_(key, t);
    }
    out.push(head + '\n' + t);
  });
  return { text: out.join('\n\n'), left: left };
}

// 사건 폴더 안 이름|크기 → 경로(zip이 있는 폴더부터 위로 한 단계, 아래로 3단계)
function tcZipSibs_(folder, rel, depth, sib) {
  if (depth > 3) return;
  const it = folder.getFiles(); while (it.hasNext()) { const f = it.next(); if (!/\.zip$/i.test(f.getName())) sib[f.getName() + '|' + f.getSize()] = (rel ? rel + '/' : '') + f.getName(); }
  const sub = folder.getFolders(); while (sub.hasNext()) { const sf = sub.next(); tcZipSibs_(sf, (rel ? rel + '/' : '') + sf.getName(), depth + 1, sib); }
}

// [2026.10.19 3번 세션 — 못 읽던 형식] 압축 풀기: Utilities.unzip이 먼저, 실패하거나 안 파일 이름이 깨지면(�) zip 목록을 직접 읽어 푼다.
//  은행·관공서·윈도 압축은 안 파일 이름이 옛 한국어 인코딩(CP949, "UTF-8" 표시 없음)이다 — 고객 폴더 zip 30개의 안 파일 214개 중 101개.
//  직접 풀기: 끝 목록(central directory) → 이름(UTF-8 표시가 있거나 UTF-8로 맞으면 UTF-8, 아니면 MS949) → 저장(0)·deflate(8)는 tcInflateRaw_(hwp와 같은 것).
//  비밀번호 걸린 안 파일(국민은행 거래내역 zip 7개)은 풀 수 없으므로 그 사실을 이유로 알린다(비밀번호를 짐작해 넣지 않음).
function tcUnzip_(blob) {
  let bs = null, err = null;
  try { bs = Utilities.unzip(blob.setContentType('application/zip')); } catch (e) { err = e; }
  // 이름 깨짐: �가 있거나, 한글은 하나도 없이 라틴 확장 글자(Ã·±·¿ 등 — CP949 바이트를 라틴 글자로 읽은 모양)가 있으면
  if (bs && !bs.some(function (b) { const nm = String(b.getName() || ''); return /�/.test(nm) || (/[\u0080-ÿ]/.test(nm) && !/[가-힣]/.test(nm)); })) return bs;
  let own = null;
  try { own = tcZipOwn_(blob.getBytes()); } catch (e) { if (!bs) throw err || e; return bs; }
  if (own.enc && !own.files.length) throw new Error('비밀번호가 걸린 압축(안 파일 ' + own.enc + '개) — 비밀번호를 풀어 다시 저장해 주세요');
  const out = own.files.map(function (x) { return Utilities.newBlob(x.bytes, '', x.name); });
  if (own.enc) out.push(Utilities.newBlob([], 'text/plain', '(비밀번호 걸린 안 파일 ' + own.enc + '개 — 못 읽음).txt'));
  return out;
}

// zip 바이트 → {files:[{name, bytes(0~255 수 배열이 아니라 -128~127, GAS blob용)}], enc, total}. 이름 디코딩은 tcZipName_
function tcZipOwn_(bytes) {
  const u = new Uint8Array(bytes.length); for (let i = 0; i < bytes.length; i++) u[i] = bytes[i] & 255;
  const r16 = function (p) { return u[p] | (u[p + 1] << 8); }, r32 = function (p) { return (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0; };
  let e = -1; for (let p = u.length - 22; p >= Math.max(0, u.length - 22 - 65557); p--) { if (u[p] === 0x50 && u[p + 1] === 0x4b && u[p + 2] === 5 && u[p + 3] === 6) { e = p; break; } }
  if (e < 0) throw new Error('zip 끝 목록 없음');
  const cnt = r16(e + 10), files = []; let off = r32(e + 16), enc = 0;
  for (let j = 0; j < cnt; j++) {
    if (r32(off) !== 0x02014b50) break;
    const fl = r16(off + 8), meth = r16(off + 10), csz = r32(off + 20), nl = r16(off + 28), el = r16(off + 30), cl = r16(off + 32), lo = r32(off + 42);
    const name = tcZipName_(u.subarray(off + 46, off + 46 + nl), !!(fl & 0x800));
    off += 46 + nl + el + cl;
    if (/\/$/.test(name)) continue;
    if (fl & 1) { enc++; continue; }
    const ds = lo + 30 + r16(lo + 26) + r16(lo + 28), raw = u.subarray(ds, ds + csz);
    let data; if (meth === 0) data = raw; else if (meth === 8) data = tcInflateRaw_(raw); else continue; // 그 밖의 압축 방식(bzip2·lzma 등)은 건너뜀
    const b = new Array(data.length); for (let i = 0; i < data.length; i++) b[i] = data[i] > 127 ? data[i] - 256 : data[i];
    files.push({ name: name, bytes: b });
  }
  return { files: files, enc: enc, total: cnt };
}

function tcZipName_(raw, utf8Flag) {
  const ascii = !Array.prototype.some.call(raw, function (c) { return c > 127; });
  const b = Array.prototype.map.call(raw, function (c) { return c > 127 ? c - 256 : c; });
  if (ascii) return String.fromCharCode.apply(null, Array.prototype.slice.call(raw));
  const blob = Utilities.newBlob(b);
  const t = blob.getDataAsString('UTF-8');
  if (utf8Flag || t.indexOf('�') === -1) return t;
  return blob.getDataAsString('MS949');
}

function tcZipText_(f, deadline) {
  const file = DriveApp.getFileById(f.id);
  if (file.getSize() > 45 * 1024 * 1024) return '[⚠ 압축 파일이 너무 큼(45MB 넘음) — 풀어서 넣어 주세요]';
  let blobs;
  try { blobs = tcUnzip_(file.getBlob()); }
  catch (e) { const m = String(e && e.message || e); return /비밀번호/.test(m) ? '[⚠ ' + m + ']' : '[⚠ 압축 파일을 풀지 못함(암호가 걸렸거나 zip이 아님): ' + m.slice(0, 80) + ']'; }
  const sib = {};
  try { const ps = file.getParents(); if (ps.hasNext()) { const p = ps.next(); tcZipSibs_(p, '', 0, sib); } } catch (e) {}
  const r = tcZipBlobsText_(blobs, 'ocrzip1_' + f.id + '_' + (f.modified || ''), 0, deadline, null, sib);
  return r.text + (r.left.length ? '\n' + TC_ZIP_LEFT_ + ': ' + r.left.length + '개 — 서버 글자인식 일괄이 이어서 읽음]' : '');
}

// 한글 hwpx(압축된 XML) — 본문 section*.xml의 글자만 꺼낸다(무료, 변환 없음). 옛 hwp(이진 파일)는 tcHwpText_가 읽는다.
function tcHwpxText_(fileId, blob0) {
  const blob = (blob0 || DriveApp.getFileById(fileId).getBlob()).setContentType('application/zip'); // blob0: 압축 파일 안 hwpx
  const num = function (b) { return Number((/(\d+)\.xml$/i.exec(b.getName()) || [0, 0])[1]); };
  const parts = Utilities.unzip(blob).filter(function (b) { return /Contents\/section\d+\.xml$/i.test(b.getName()); }).sort(function (a, b) { return num(a) - num(b); });
  return parts.map(function (b) {
    return b.getDataAsString('UTF-8').replace(/<\/hp:p>/g, '\n').replace(/<hp:tab[^>]*\/>/g, '\t').replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}

// [2026.10.18 1번 세션] 옛 한글(hwp, HWP 5.0 이진 형식) — 본문 글자를 직접 꺼낸다(무료·토큰 0, 외부 변환 없음). 고객 사건 폴더의 옛 hwp 73개를
//  아무도 못 읽고 "hwpx나 PDF로 저장해 주세요"로만 남겼다. 순서: OLE 복합 문서(CFB) 풀기 → FileHeader(압축·암호) → BodyText/Section0..N
//  (압축이면 raw deflate 풀기) → 레코드 중 문단 글자(HWPTAG_PARA_TEXT)만 모은다. 암호 걸린 문서는 '' (글자 없음으로 처리됨).
function tcHwpText_(fileId) {
  return tcHwpBytesText_(DriveApp.getFileById(fileId).getBlob().getBytes());
}

// 바이트 배열(GAS는 -128~127, 0~255로 바꿔 씀) → 본문 글자
function tcHwpBytesText_(bytes) {
  const u = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) u[i] = bytes[i] & 255;
  const cfb = tcCfbOpen_(u);
  if (!cfb) return ''; // OLE 복합 문서가 아님(HWP 3.0 등 더 옛 형식) — 못 읽음
  const fh = cfb.read('FileHeader');
  if (!fh || fh.length < 40) return '';
  const prop = (fh[36] | (fh[37] << 8) | (fh[38] << 16) | (fh[39] << 24)) >>> 0;
  if (prop & 2) return ''; // 암호 걸린 문서
  const zipped = !!(prop & 1);
  // [2026.10.18 1번 세션] 배포용 문서(bit2)는 본문이 ViewText에 암호화돼 있다 — 미리보기 글(PrvText, 앞부분 1천 자 남짓)이라도 읽는다
  if (prop & 4) { const pv = cfb.read('PrvText'); return pv ? tcHwpCleanText_(tcUtf16le_(pv, 0, pv.length)) : ''; }
  const out = [];
  for (let s = 0; ; s++) {
    let sec = cfb.read('BodyText/Section' + s);
    if (!sec) break;
    if (zipped) sec = tcInflateRaw_(sec);
    out.push(tcHwpSectionText_(sec));
  }
  return tcHwpCleanText_(out.join('\n'));
}

function tcHwpCleanText_(t) { return tcHwpPuaFix_(String(t)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }

// 한컴 전용 글자(U+F0000~, 한컴 글꼴에만 있는 기호)는 다른 곳에서 □로 깨진다. 서식의 번호 기호를 보통 글자로 바꾼다 —
//  종합소득세 신고서의 칸 번호(⑯대리구분·⑰관리번호·⑲소득금액·⑳소득공제·㉑과세표준…)·신고유형 [11]자기조정 [12]외부조정 [14]성실신고확인 [20]간편장부
//  [31]추계-기준율 [35]분리과세 [40]비사업자·첨부 ⓫소득공제명세서~⓲추계소득금액계산서로 맞춰 본 두 자리 번호(십의 자리 글자+일의 자리 글자):
//  동그라미 십 F0288+십·일 F0292+일, 검은 동그라미 십 F029C+십·일 F02A6+일, 네모 한 자리 F02B0+수·십 F02B9+십·일 F02C3+일. 우편 기호 F0095=〒.
//  그 밖의 한컴 전용 글자는 뜻을 모르므로 지운다(깨진 글자를 남기지 않음)
function tcHwpPuaFix_(t) {
  const cp = function (ch) { return ch.codePointAt(0) - 0xF0000; };
  const circ = function (n) { return n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : n >= 21 && n <= 35 ? String.fromCharCode(0x3251 + n - 21) : n >= 36 && n <= 50 ? String.fromCharCode(0x32B1 + n - 36) : '(' + n + ')'; };
  const neg = function (n) { return n >= 1 && n <= 10 ? String.fromCharCode(0x2776 + n - 1) : n >= 11 && n <= 20 ? String.fromCharCode(0x24EB + n - 11) : '(' + n + ')'; };
  return t
    .replace(/([\u{F0289}-\u{F0291}])([\u{F0292}-\u{F029B}])/gu, function (m, a, b) { return circ((cp(a) - 0x288) * 10 + cp(b) - 0x292); })
    .replace(/([\u{F029D}-\u{F02A5}])([\u{F02A6}-\u{F02AF}])/gu, function (m, a, b) { return neg((cp(a) - 0x29C) * 10 + cp(b) - 0x2A6); })
    .replace(/([\u{F02BA}-\u{F02C2}])([\u{F02C3}-\u{F02CC}])/gu, function (m, a, b) { return '[' + ((cp(a) - 0x2B9) * 10 + cp(b) - 0x2C3) + ']'; })
    .replace(/[\u{F02B1}-\u{F02B9}]/gu, function (m) { return '[' + (cp(m) - 0x2B0) + ']'; })
    .replace(/\u{F0095}/gu, '〒')
    .replace(/[\u{F0000}-\u{FFFFD}]/gu, '');
}

function tcUtf16le_(u, from, to) {
  const cs = [];
  for (let i = from; i + 1 < to; i += 2) cs.push(u[i] | (u[i + 1] << 8));
  let s = '';
  for (let i = 0; i < cs.length; i += 4096) s += String.fromCharCode.apply(null, cs.slice(i, i + 4096));
  return s.replace(/\u0000+$/, '');
}

// 한 구역(Section)의 레코드 → 글자. 머리 32비트 = 태그 10비트·레벨 10비트·크기 12비트(0xFFF면 다음 32비트가 크기)
function tcHwpSectionText_(u) {
  const paras = [], lastAt = {};
  let p = 0;
  while (p + 4 <= u.length) {
    const h = (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;
    p += 4;
    const tag = h & 0x3FF, lv = (h >>> 10) & 0x3FF;
    let size = (h >>> 20) & 0xFFF;
    if (size === 0xFFF) { if (p + 4 > u.length) break; size = (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0; p += 4; }
    const end = Math.min(u.length, p + size);
    if (tag === 67) { const q = { s: tcHwpParaText_(u, p, end), fill: [] }; paras.push(q); lastAt[lv] = q; } // HWPTAG_PARA_TEXT(0x10+51) — 표 칸 글자도 이 레코드로 나온다
    // 글자 겹침(제어 23, 'tcps') — 겹친 글자(①·⑥ 등)는 문단 글자가 아니라 뒤따르는 컨트롤 머리(HWPTAG_CTRL_HEADER, 71)에 있다.
    //  빼면 "시행령 제154조 제⑥항"이 "제항"이 된다(고객AF 의뢰인확인서). 같은 레벨의 바로 앞 문단 글자 자리에 차례로 채운다
    else if (tag === 71 && end - p >= 6 && u[p] === 0x73 && u[p + 1] === 0x70 && u[p + 2] === 0x63 && u[p + 3] === 0x74 && lastAt[lv]) {
      const n = u[p + 4] | (u[p + 5] << 8);
      lastAt[lv].fill.push(tcUtf16le_(u, p + 6, Math.min(end, p + 6 + n * 2)).replace(/[\u0000-\u001f]/g, ''));
    }
    p = end;
  }
  return paras.map(function (q) { let k = 0; return q.s.replace(/\u0017/g, function () { return q.fill[k++] || ''; }); }).join('\n');
}

// 문단 글자(UTF-16LE). 0~31은 제어 문자: 확장·인라인 제어는 8글자(16바이트) 차지, 문자 제어는 1글자. 9=탭, 10·13=줄끝
function tcHwpParaText_(u, from, to) {
  const cs = [];
  let i = from;
  while (i + 1 < to) {
    const c = u[i] | (u[i + 1] << 8);
    if (c >= 32) { cs.push(c); i += 2; continue; }
    if (c === 9) { cs.push(9); i += 16; continue; }                                   // 탭(인라인 제어)
    if (c === 10 || c === 13) { cs.push(10); i += 2; continue; }                      // 줄바꿈·문단 끝
    if (c === 0 || (c >= 24 && c <= 29)) { if (c === 24) cs.push(45); i += 2; continue; } // 쓸 수 없음·하이픈·예약
    if (c === 30 || c === 31) { cs.push(32); i += 2; continue; }                      // 묶음 빈칸·고정폭 빈칸
    if (c === 23) { cs.push(23); i += 16; continue; }                                 // 글자 겹침 자리 — 겹친 글자는 tcHwpSectionText_가 채움
    i += 16;                                                                          // 확장 제어(표·그림·각주 등)·인라인 제어
  }
  let s = '';
  for (let k = 0; k < cs.length; k += 4096) s += String.fromCharCode.apply(null, cs.slice(k, k + 4096));
  return s.replace(/\n+$/, '');
}

// OLE 복합 문서(CFB) — 머리(512바이트)·FAT·DIFAT·미니 FAT·디렉터리 항목을 읽어 경로("BodyText/Section0")로 스트림을 꺼낸다
function tcCfbOpen_(u) {
  const SIG = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
  if (u.length < 512) return null;
  for (let i = 0; i < 8; i++) if (u[i] !== SIG[i]) return null;
  const u16 = function (o) { return u[o] | (u[o + 1] << 8); };
  const u32 = function (o) { return (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0; };
  const secSize = 1 << u16(0x1E), miniSize = 1 << u16(0x20);
  const nFat = u32(0x2C), dirStart = u32(0x30), cutoff = u32(0x38), miniFatStart = u32(0x3C), nMiniFat = u32(0x40);
  let difatSec = u32(0x44), nDifat = u32(0x48);
  const END = 0xFFFFFFFE, FREE = 0xFFFFFFFF;
  const off = function (sid) { return (sid + 1) * secSize; };
  // FAT 섹터 번호 목록(머리 109개 + DIFAT 섹터 사슬)
  const fatSecs = [];
  for (let i = 0; i < 109 && fatSecs.length < nFat; i++) { const v = u32(0x4C + i * 4); if (v !== FREE) fatSecs.push(v); }
  for (let g = 0; nDifat > 0 && difatSec < END && g < 100000; g++, nDifat--) {
    const o = off(difatSec); if (o + secSize > u.length) break;
    for (let i = 0; i < secSize / 4 - 1 && fatSecs.length < nFat; i++) { const v = u32(o + i * 4); if (v !== FREE) fatSecs.push(v); }
    difatSec = u32(o + secSize - 4);
  }
  const fat = [];
  fatSecs.forEach(function (s) { const o = off(s); for (let i = 0; i < secSize / 4; i++) fat.push(o + i * 4 + 4 <= u.length ? u32(o + i * 4) : FREE); });
  const chain = function (start, tbl) {
    const r = [];
    for (let s = start; s < END && s < tbl.length && r.length <= tbl.length; s = tbl[s]) r.push(s);
    return r;
  };
  const readChain = function (start, size, src, unit, tbl, base) {
    const out = new Uint8Array(size);
    let w = 0;
    const sids = chain(start, tbl);
    for (let k = 0; k < sids.length && w < size; k++) {
      const o = base(sids[k]), n = Math.min(unit, size - w, Math.max(0, src.length - o));
      if (n <= 0) break;
      out.set(src.subarray(o, o + n), w); w += n;
    }
    return w < size ? out.subarray(0, w) : out;
  };
  const readBig = function (start, size) { return readChain(start, size, u, secSize, fat, off); };
  // 디렉터리 항목(128바이트씩)
  const dirSids = chain(dirStart, fat), ents = [];
  dirSids.forEach(function (s) {
    const o0 = off(s);
    for (let k = 0; k < secSize / 128; k++) {
      const o = o0 + k * 128; if (o + 128 > u.length) return;
      const nl = u16(o + 0x40);
      ents.push({ name: tcUtf16le_(u, o, o + Math.min(64, Math.max(0, nl - 2))), type: u[o + 0x42],
        left: u32(o + 0x44), right: u32(o + 0x48), child: u32(o + 0x4C), start: u32(o + 0x74), size: u32(o + 0x78) });
    }
  });
  if (!ents.length || ents[0].type !== 5) return null;
  // 경로 붙이기 — 형제는 좌우 나무, 하위는 child
  const paths = {}, seen = {};
  const walk = function (id, prefix) {
    const st = [id];
    while (st.length) {
      const e = st.pop();
      if (e >= ents.length || seen[e]) continue;
      seen[e] = 1;
      const d = ents[e], p = prefix + d.name;
      paths[p] = d;
      st.push(d.left, d.right);
      if (d.type === 1) walk(d.child, p + '/');
    }
  };
  walk(ents[0].child, '');
  const root = ents[0];
  let mini = null, miniFat = null;
  return {
    paths: paths,
    read: function (path) {
      const d = paths[path];
      if (!d || d.type !== 2) return null;
      if (d.size < cutoff) { // 작은 스트림은 미니 스트림(루트 항목의 스트림) 안에 64바이트 단위로
        if (!mini) {
          mini = readBig(root.start, root.size);
          miniFat = [];
          const mb = readBig(miniFatStart, nMiniFat * secSize);
          for (let i = 0; i + 4 <= mb.length; i += 4) miniFat.push((mb[i] | (mb[i + 1] << 8) | (mb[i + 2] << 16) | (mb[i + 3] << 24)) >>> 0);
        }
        return readChain(d.start, d.size, mini, miniSize, miniFat, function (s) { return s * miniSize; });
      }
      return readBig(d.start, d.size);
    }
  };
}

// raw deflate 풀기(zlib 머리 없음 — GAS Utilities에는 없음). 저장·고정 허프만·동적 허프만 블록
function tcInflateRaw_(src) {
  let out = new Uint8Array(Math.max(4096, src.length * 4)), op = 0;
  let pos = 0, buf = 0, cnt = 0, over = 0;
  const need = function (n) {
    while (cnt < n) {
      if (pos < src.length) buf |= src[pos++] << cnt;
      else if (++over > 8) throw new Error('hwp 압축 자료가 끝에서 잘림');
      cnt += 8;
    }
  };
  const bits = function (n) { need(n); const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v; };
  const room = function (n) { if (op + n > out.length) { const b = new Uint8Array(Math.max(out.length * 2, op + n)); b.set(out.subarray(0, op)); out = b; } };
  // 부호 길이 → 빠른 찾기표(낮은 비트부터 읽은 값 → 기호<<4 | 길이)
  const build = function (lens) {
    let max = 0; lens.forEach(function (l) { if (l > max) max = l; });
    if (!max) return { tbl: new Int32Array(2), max: 1 };
    const blc = new Array(16).fill(0); lens.forEach(function (l) { if (l) blc[l]++; });
    const next = new Array(16).fill(0); let code = 0;
    for (let b = 1; b <= 15; b++) { code = (code + blc[b - 1]) << 1; next[b] = code; }
    const tbl = new Int32Array(1 << max).fill(-1);
    lens.forEach(function (l, sym) {
      if (!l) return;
      let c = next[l]++, r = 0;
      for (let k = 0; k < l; k++) { r = (r << 1) | (c & 1); c >>= 1; }
      for (let j = r; j < (1 << max); j += (1 << l)) tbl[j] = (sym << 4) | l;
    });
    return { tbl: tbl, max: max };
  };
  const sym = function (h) {
    need(h.max);
    const v = h.tbl[buf & ((1 << h.max) - 1)];
    if (v < 0) throw new Error('hwp 압축 부호가 잘못됨');
    const l = v & 15; buf >>>= l; cnt -= l;
    return v >> 4;
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let fixL = null, fixD = null, last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) { // 저장 블록 — 바이트 경계로 맞춘 뒤 길이만큼 그대로
      bits(cnt & 7);
      const len = bits(16); bits(16);
      room(len);
      let k = 0;
      while (cnt >= 8 && k < len) { out[op++] = bits(8); k++; }
      if (pos + (len - k) > src.length) throw new Error('hwp 압축 저장 블록이 잘림');
      out.set(src.subarray(pos, pos + len - k), op); op += len - k; pos += len - k;
      continue;
    }
    let hl, hd;
    if (type === 1) {
      if (!fixL) {
        const l = []; for (let i = 0; i < 288; i++) l.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8);
        fixL = build(l); fixD = build(new Array(30).fill(5));
      }
      hl = fixL; hd = fixD;
    } else if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
      const cl = new Array(19).fill(0);
      for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
      const ch = build(cl), lens = [];
      while (lens.length < nl + nd) {
        const s = sym(ch);
        if (s < 16) lens.push(s);
        else if (s === 16) { if (!lens.length) throw new Error('hwp 압축 부호 길이 잘못됨'); const pv = lens[lens.length - 1]; for (let r = bits(2) + 3; r > 0; r--) lens.push(pv); }
        else if (s === 17) { for (let r = bits(3) + 3; r > 0; r--) lens.push(0); }
        else { for (let r = bits(7) + 11; r > 0; r--) lens.push(0); }
      }
      hl = build(lens.slice(0, nl)); hd = build(lens.slice(nl, nl + nd));
    } else throw new Error('hwp 압축 블록 형식이 잘못됨');
    for (;;) {
      const s = sym(hl);
      if (s < 256) { room(1); out[op++] = s; continue; }
      if (s === 256) break;
      const li = s - 257; if (li >= 29) throw new Error('hwp 압축 길이 부호가 잘못됨');
      const len = LB[li] + bits(LE[li]);
      const di = sym(hd); if (di >= 30) throw new Error('hwp 압축 거리 부호가 잘못됨');
      const dist = DB[di] + bits(DE[di]);
      if (dist > op) throw new Error('hwp 압축 거리가 앞을 넘음');
      room(len);
      for (let k = 0; k < len; k++, op++) out[op] = out[op - dist];
    }
  }
  return out.subarray(0, op);
}

// 파워포인트(pptx) — 구글 프레젠테이션으로 바꿔 상자 글자를 읽는다
function tcPptxText_(fileId) {
  const cp = Drive.Files.copy(tcTmpMeta_({ name: '_ppt_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.presentation' }), fileId, { fields: 'id' });
  try {
    return SlidesApp.openById(cp.id).getSlides().map(function (sl, i) {
      return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n');
    }).join('\n');
  } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
}

// [2026.10.15 1단계 ①] 표 계산기는 모든 시트·모든 줄을 읽는다(예전: 앞 3시트·200줄에서 말없이 잘림). 빈 칸·빈 줄은 뺀다.
function tcSheetText_(ss, keepCols) {
  return ss.getSheets().map(function (sh) {
    // [2026.10.18 정밀분석 원인2] keepCols — 빈 칸도 자리를 지킨다(끝쪽 빈 칸만 뗌). 통장 엑셀은 "찾으신금액/맡기신금액" 중 한 칸이 비어 있어
    //  빈 칸을 지우면 출금·입금·잔액 칸이 한 칸씩 당겨졌다(고객E 피상속인·고객BF·고객C·고객O 엑셀 통장). 메모로 읽는 글(기본)은 예전대로 빈 칸을 뺀다
    return sh.getName() + '\n' + sh.getDataRange().getDisplayValues().map(function (r) {
      if (!keepCols) return r.filter(String).join('\t');
      var e = r.length; while (e > 0 && !String(r[e - 1]).trim()) e--;
      return e ? r.slice(0, e).map(function (v) { return String(v).replace(/[\t\r\n]+/g, ' '); }).join('\t') : '';
    }).filter(String).join('\n');
  }).join('\n\n');
}

// [2026.10.18 정밀분석 원인2] 표 계산기(엑셀·구글 시트)를 칸 자리를 지킨 글로 — 통장 표 정리(caseProcTableBankDocs_)용. 메모 글(tc_docText_)과 기억을 따로 둔다.
//  비싼 변환(엑셀 → 구글 시트)은 통장으로 보이는 파일에서만 한 번 하고 영구 기억에 남긴다
// [2026.10.18 1번 세션 — 최대 수집] 엑셀을 글로 바꾸는 김에(같은 변환, 추가 비용 없음) 칸 자리를 지킨 표 글도 기억에 남긴다 — 사실 목록(cpfSheetRows_)이
//  통장이 아닌 표(임대 현황·지분표·분배표 등)도 한 줄 = 사실 한 건으로 읽게. 이미 있으면 그대로 둔다
function tcSheetGridKeep_(f, ss) {
  try {
    if (!f || !f.modified) return;
    const key = 'ocrgrid1_' + f.id + '_' + f.modified;
    if (tcOcrStoreGet_(key) !== null) return;
    const g = String(tcSheetText_(ss, true) || '').slice(0, 400000);
    tcOcrStorePut_(key, g);
    if (g.length <= 30000) { try { CacheService.getScriptCache().put(key, g, 21600); } catch (e) {} }
  } catch (e) {}
}

// [2026.10.16] 정답지 점검이 증빙 단계(글자인식 한도 있음)를 마친 뒤에는 새 글자인식을 하지 않게 하는 스위치 — 서류가 한도보다 많은 사건(고객A 299개)은
//  그 뒤 상속 사실 정리·메모 읽기가 넘친 서류를 하나씩 새로 글자인식해 서버 6분 한도를 넘겼다. 기억에 있는 글자는 그대로 쓴다.
var TC_NO_NEW_OCR_ = false;

// [2026.10.18 3번 세션] 서버 글자인식 일괄(cpOcrBatch_) 안에서만 켜는 스위치 — 오래 걸리는 새 읽기(PDF 그림 쪽 보충·zip 풀어 읽기)는 일괄에서만 한다.
//  사이드바(사건처리)에서 기억 없는 PDF마다 그림 쪽 보충으로 최대 25초가 늘던 것을 막는다(세무사님 실사용). 사이드바는 일괄이 남긴 기억을 그대로 쓴다
var TC_BATCH_READ_ = false;

// [2026.10.18 정밀분석 14] 글자 상한에서 잘린 표시 · 통장 거래내역으로 보이는 글(머리의 거래내역·입출금·계좌번호 낱말 + 날짜 줄 50개 이상)
var TC_TEXT_CUT_MARK_ = '[⚠ 글자 상한';

function tcLooksBankText_(t) {
  t = String(t || '');
  if (t.length <= 60000 || !/거\s*래\s*내\s*역|입\s*출\s*금|계\s*좌\s*번\s*호|예\s*금\s*주|거\s*래\s*일\s*시|찾\s*으\s*신\s*금\s*액|맡\s*기\s*신\s*금\s*액|출\s*금\s*액|입\s*금\s*액/.test(t.slice(0, 5000))) return false;
  return (t.slice(0, 60000).match(/(?:19|20)\d{2}[.\-/]\s?\d{1,2}[.\-/]\s?\d{1,2}/g) || []).length >= 50;
}

var TC_EXT_MIME_ = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', csv: 'text/csv', txt: 'text/plain' };

function tcMimeFix_(f) {
  if (!f || typeof f !== 'object') return f;
  const mt = String(f.mimeType || ''), ext = (/\.([a-z0-9]{2,5})$/i.exec(String(f.name || '')) || [])[1];
  const want = ext && TC_EXT_MIME_[ext.toLowerCase()];
  if (!want || mt === want || /^application\/vnd\.google-apps\./.test(mt)) return f;
  const known = /spreadsheetml|ms-excel|wordprocessingml|msword|presentationml|^application\/pdf$|^image\/|^text\//.test(mt);
  return known ? f : Object.assign({}, f, { mimeType: want, mimeOrig: mt });
}

function tc_docText_(f) {
  // [2026-12-23 GAS 전면 재검토] 파일 형식표가 이름과 안 맞으면(한컴 오피스·휴대폰이 올린 엑셀 「application/haansoftxlsx」·「application/octet-stream」)
  //  어느 읽는 길에도 안 걸려 글자 0 — 12-22 「친척 도움금액 정리.xlsx」를 넥스가 못 읽고 「사진·스캔이면 글자인식 뒤에」로 거절됨. 이름 끝(확장자)으로 형식을 바로잡는다
  f = tcMimeFix_(f);
  // [2026.10.17] 묶음 파일을 서류별로 나눈 구간(caseProcBundleParts_ — id "원본ID#s시작-끝")은 원본 글자의 그 부분
  //  (거래 서류는 떨어진 구간 여럿을 "시작-끝_시작-끝"으로 — 이어서 붙인다)
  const vm = /^(.+)#s(\d+-\d+(?:_\d+-\d+)*)$/.exec(String((f && f.id) || ''));
  if (vm) {
    const pt = tc_docText_({ id: vm[1], name: f.bundleOf || f.name, mimeType: f.mimeType, modified: f.modified });
    return pt ? vm[2].split('_').map(function (rg) { const q = rg.split('-'); return String(pt).slice(Number(q[0]), Number(q[1])); }).join('\n') : pt;
  }
  // 쪽마다 나뉜 파일을 이어 붙인 한 서류(caseProcJoinPages_ — id "m#ID1+ID2+…") — 쪽 순서대로 글자를 잇는다(한 쪽이라도 아직 글자가 없으면 빈 글자)
  if (/^m#/.test(String((f && f.id) || ''))) {
    const ts = String(f.id).slice(2).split('+').map(function (s) { const q = s.split('~'); return tc_docText_({ id: q[0], name: f.name, mimeType: 'application/pdf', modified: Number(q[1]) || '' }); });
    return ts.every(function (x) { return x; }) ? ts.join('\n') : '';
  }
  const cache = CacheService.getScriptCache();
  // 표 계산기만 기억 이름을 바꿔 새 규칙(모든 시트)으로 다시 읽게 한다 — 다른 서류의 글자인식 기억은 그대로 쓴다
  const sheetLike = /spreadsheet|ms-excel/.test(String(f.mimeType || ''));
  const key = (sheetLike ? 'ocrtxt3_' : 'ocrtxt_') + f.id + '_' + (f.modified || '');
  const hit = cache.get(key);
  if (hit !== null && !(TC_BATCH_READ_ && TC_ZIP_FAIL_RE_.test(hit))) return hit; // [2026.10.19 3번 세션] 압축 풀기 실패 글은 일괄에서 캐시도 건너뜀
  let text = '';
  const mt = String(f.mimeType || '');
  const fname = String(f.name || '');
  // 비싼 변환(글자인식·엑셀·한글·파워포인트)은 영구 기억에서 먼저 찾는다(수정시각이 같을 때만)
  const isZip = /\.zip$/i.test(fname) || /^application\/(x-)?zip(-compressed)?$/.test(mt); // [2026.10.18 3번 세션] 압축 파일 안 서류도 읽는다(tcZipText_)
  const costly = !!f.modified && (/pdf|^image\/|officedocument|msword|spreadsheetml|ms-excel/.test(mt) || /\.(hwpx|hwp|pptx)$/i.test(fname) || isZip); // [2026.10.18 1번 세션] 옛 한글 hwp도 영구 기억
  // [2026.10.19 3번 세션] 압축 파일의 "풀지 못함" 기억(이름이 CP949라 풀기에 실패하던 때 남은 것)은 일괄 안에서 다시 읽는다 — 비밀번호 걸림 기억은 그대로 씀
  let zipRetry = false;
  if (costly) { const st = tcOcrStoreGet_(key); if (st !== null && isZip && TC_BATCH_READ_ && TC_ZIP_FAIL_RE_.test(st)) zipRetry = true; else if (st !== null) { try { cache.put(key, st, 21600); } catch (e) {} return st; } }
  if (costly && TC_NO_NEW_OCR_) return '';
  if (/\.hwpx$/i.test(fname)) text = tcHwpxText_(f.id);
  else if (isZip) { if (!TC_BATCH_READ_) return null; text = tcZipText_(f, Date.now() + 60000); } // 일괄에서만 풀어 읽음(1분까지, 남은 안쪽 파일은 다음 번에 — 안쪽 글은 하나씩 기억). 사이드바는 예전처럼 "글자로 못 바꿈"
  else if (/\.hwp$/i.test(fname)) text = tcHwpText_(f.id); // [2026.10.18 1번 세션] 옛 한글 hwp — 이진 파일을 직접 풀어 읽는다(토큰 0)
  else if (/presentationml/.test(mt) || /\.pptx$/i.test(fname)) text = tcPptxText_(f.id);
  else if (mt === 'application/vnd.google-apps.document') text = DocumentApp.openById(f.id).getBody().getText();
  else if (mt === 'application/vnd.google-apps.spreadsheet') {
    const ss = SpreadsheetApp.openById(f.id);
    text = tcSheetText_(ss);
    tcSheetGridKeep_(f, ss);
  }
  // [2026.10.18 3번 세션 재점검 6] 구글 프레젠테이션(.gslides 자문보고서 등)·rtf(심판청구서)·html(태그째 읽히던 것)·mmd·url — 예전엔 못 읽거나 태그째
  else if (mt === 'application/vnd.google-apps.presentation') text = SlidesApp.openById(f.id).getSlides().map(function (sl, i) { return '[' + (i + 1) + '쪽] ' + sl.getShapes().map(function (sh) { try { return sh.getText().asString().trim(); } catch (e) { return ''; } }).filter(String).join('\n'); }).join('\n');
  else if (/\.rtf$/i.test(fname) || /rtf/.test(mt)) {
    const cp = Drive.Files.copy(tcTmpMeta_({ name: '_rtf_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }), f.id, { fields: 'id' });
    try { text = DocumentApp.openById(cp.id).getBody().getText(); } finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  else if (/html/.test(mt) || /\.html?$/i.test(fname)) {
    text = DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<\/t[dh]>/gi, '\t').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  }
  else if (/^text\/|json|csv|markdown/.test(mt) || /\.(mmd|url|txt|csv|md)$/i.test(fname)) { const b = DriveApp.getFileById(f.id).getBlob(); text = b.getDataAsString('UTF-8'); if (text.indexOf('�') !== -1) text = b.getDataAsString('MS949'); } // 옛 한국어 인코딩 글도
  else if (/pdf|^image\/|officedocument\.wordprocessingml|msword/.test(mt)) {
    Utilities.sleep(800);
    try { text = ocrFileText_(f.id, f.modified ? 'ocrtbl1_' + f.id + '_' + f.modified : ''); }
    catch (e) {
      // [2026.10.18 3번 세션] 너무 큰 사진(고객Q 「고객Q 관계인1.jpg」 13MB — "Request Too Large")은 드라이브 축소본(긴 변 3,000점)으로 읽는다. 글자 크기는 충분
      if (!/^image\//.test(mt) || !/Too Large|too large|크기/.test(String(e && e.message || e))) throw e;
      text = tcOcrBigImage_(f.id);
    }
    // [2026.10.18 3번 세션] 글자층 PDF 속 스캔 그림 쪽 보충 — 일괄 안에서만(1분까지, 남은 쪽은 ⚠ 줄로 남기고 일괄 뒷단계가 이어서). 사이드바에서는 하지 않는다
    if (/pdf/.test(mt) && TC_BATCH_READ_) { try { text = tcPdfImgFill_(f.id, text, Date.now() + 60000); } catch (e) {} }
  }
  // [2026.10.15 1:1] 엑셀(.xlsx·.xls) — 구글 시트로 바꿔 읽는다(세무사님: "폴더 안 파일은 스펀지처럼 다 흡수" — 상담 메모 엑셀을 말없이 건너뛰던 문제)
  else if (/spreadsheetml|ms-excel/.test(mt)) {
    // 형식표가 틀린 파일(한컴 「haansoftxlsx」 등)은 드라이브가 그대로 변환하지 못할 수 있어 바른 형식표를 붙인 사본으로 변환
    const cp = f.mimeOrig ? Drive.Files.create(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), DriveApp.getFileById(f.id).getBlob().setContentType(f.mimeType), { fields: 'id' })
      : Drive.Files.copy(tcTmpMeta_({ name: '_xls_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.spreadsheet' }), f.id, { fields: 'id' });
    try {
      const ss = SpreadsheetApp.openById(cp.id); text = tcSheetText_(ss);
      // [2026.10.18 3번 세션] 같은 변환에서 칸 자리 지킨 표 글(tcSheetGridText_와 같은 기억)도 남긴다 — 통장 말고도 임대 현황·지분표 등
      //  빈 칸을 지우면 칸이 한 칸씩 당겨진다. 변환을 한 번 더 하지 않게 여기서 함께
      if (f.modified) { const gk = 'ocrgrid1_' + f.id + '_' + f.modified; if (tcOcrStoreGet_(gk) === null) tcOcrStorePut_(gk, String(tcSheetText_(ss, true) || '').slice(0, 400000)); }
    }
    finally { try { DriveApp.getFileById(cp.id).setTrashed(true); } catch (e) {} }
  }
  else return null; // 압축파일 등은 글자로 못 바꿈
  // [2026.10.11] 글자는 잘라 쓰기 전 전체(최대 6만 자)를 기억 — 서류 자동정리 규칙은 여러 장짜리 등기부·초본 전체가 필요하다
  // [2026.10.18 정밀분석 14] 통장 거래내역(거래 줄 서류)은 끝까지 읽는다(상한 40만 자) — 6만 자에서 잘려 고객S 국민은행 127쪽 중 앞 20쪽·기업은행 앞 23쪽만 읽혀
  //  불복 대사표 50줄 중 2020~2024년 약 40줄이 "통장에 없음"이 됐다. 그 밖의 서류도 잘렸으면 끝에 표시를 남겨 정리 결과에 ⚠로 밝힌다(말없이 자르지 않음)
  // [2026.10.18 3번 세션 재점검 6] 그 밖의 서류도 6만 자 → 20만 자(긴 감정평가서·심판청구 붙임서류가 뒤쪽을 잃었다). 잘리면 여전히 표시를 남김
  { const full = String(text || ''), cap = tcLooksBankText_(full) || isZip ? 400000 : 200000; text = full.length > cap ? full.slice(0, cap) + '\n' + TC_TEXT_CUT_MARK_ + ' ' + cap + '자에서 잘림 — 뒤쪽 ' + (full.length - cap) + '자는 못 읽음(서류를 기간·쪽으로 나눠 넣어 주세요)]' : full; }
  if (isZip && text.indexOf(TC_ZIP_LEFT_) !== -1) return text; // 덜 읽은 압축 파일은 기억에 굳히지 않는다 — 다음 번에 남은 안쪽 파일부터 이어서
  if (isZip && TC_ZIP_FAIL_RE_.test(text)) return text; // [2026.10.19 3번 세션] 풀기 실패도 굳히지 않는다(고친 뒤 다시 읽게) — 비밀번호 걸림은 굳힘
  try { cache.put(key, text, 21600); } catch (e) {}
  if (costly) { if (zipRetry) tcOcrStoreSet_(key, text); else tcOcrStorePut_(key, text); }
  return text;
}

// ============================================================
// [2026-11-30 이음챗] 고객 대화방 — 세무사님 「카카오채널을 완전히 없애서 넥스시스템자체로 해결하는 방안」 → 「권장대로 만들고 커푸배하라」
//  계획서: 총괄관리자/_기록/카카오채널_대체_계획서_20261130.html
//  뼈대(세무사님 말씀 그대로)
//   · 이중구조 — 「파일만 확보하고 대화는 나에게 맡기는」: 파일은 넥스가 조용히 사건에 넣고, 대화는 세무사님이 하신다.
//     고객의 말에 기계가 답하지 않는다. 저절로 나가는 것은 「받은 파일 확인 글」 하나뿐(충분히 기다렸다가 모두 합쳐 한 번).
//   · 1인 1방 — 한 사람에게 방 하나, 한 방에는 그분과 세무사님 둘뿐.
//   · 홈페이지는 아무나, 대화방은 자격(휴대폰 번호 확인 한 번)을 갖춘 분만. 문자로 주소를 보내 누르게 하지 않는다.
//   · 대화는 사람에, 서류와 기록은 사건에 — 글·파일마다 사건 꼬리표(고객 눈에는 안 보임).
//  저장: 고객 창구 시트(MY_SHEET_ID)에 탭 셋 — 「이음챗_방」·「이음챗_글」·「이음챗_기기」. 숫자 6자리는 캐시(5분).
//  입구: 고객 화면(홈페이지 /chat/)은 공개 화면 열쇠로 eum_* (PUBLIC_ACTIONS_), 세무사님 화면은 로그인 표로 eum_admin.
// ============================================================
var EUM_R_ = '이음챗_방', EUM_M_ = '이음챗_글', EUM_D_ = '이음챗_기기';

var EUM_RH_ = ['pid', '이름', '휴대폰', '고객ID', '만든때', '마지막때', '고객안읽음', '세무사안읽음', '상태', '메모'];

// 자동 생성 — tools/build-holidays.js가 조견표 1부-02(reftables/1부-02.json)에서 뽑음. 직접 고치지 말 것.
// 법정 공휴일·대체공휴일·임시공휴일 (2015~2030) · 날짜 454개(2005-01-01~2030-12-25)
var NX_HOLIDAY_DATES_ = ["2005-01-01","2005-02-08","2005-02-09","2005-02-10","2005-03-01","2005-04-05","2005-05-05","2005-05-15","2005-06-06","2005-07-17","2005-08-15","2005-09-17","2005-09-18","2005-09-19","2005-10-03","2005-12-25","2006-01-01","2006-01-28","2006-01-29","2006-01-30","2006-03-01","2006-05-05","2006-06-06","2006-07-17","2006-08-15","2006-10-03","2006-10-05","2006-10-06","2006-10-07","2006-12-25","2007-01-01","2007-02-17","2007-02-18","2007-02-19","2007-03-01","2007-05-05","2007-05-24","2007-06-06","2007-07-17","2007-08-15","2007-09-24","2007-09-25","2007-09-26","2007-10-03","2007-12-19","2007-12-25","2008-01-01","2008-02-06","2008-02-07","2008-02-08","2008-03-01","2008-04-09","2008-05-05","2008-05-12","2008-06-06","2008-08-15","2008-09-13","2008-09-14","2008-09-15","2008-10-03","2008-12-25","2009-01-01","2009-01-25","2009-01-26","2009-01-27","2009-03-01","2009-05-02","2009-05-05","2009-06-06","2009-08-15","2009-10-02","2009-10-03","2009-10-04","2009-12-25","2010-01-01","2010-02-13","2010-02-14","2010-02-15","2010-03-01","2010-05-05","2010-05-21","2010-06-02","2010-06-06","2010-08-15","2010-09-21","2010-09-22","2010-09-23","2010-10-03","2010-12-25","2011-01-01","2011-02-02","2011-02-03","2011-02-04","2011-03-01","2011-05-05","2011-05-10","2011-06-06","2011-08-15","2011-09-11","2011-09-12","2011-09-13","2011-10-03","2011-12-25","2012-01-01","2012-01-22","2012-01-23","2012-01-24","2012-03-01","2012-04-11","2012-05-05","2012-05-28","2012-06-06","2012-08-15","2012-09-29","2012-09-30","2012-10-01","2012-10-03","2012-12-19","2012-12-25","2013-01-01","2013-02-09","2013-02-10","2013-02-11","2013-03-01","2013-05-05","2013-05-17","2013-06-06","2013-08-15","2013-09-18","2013-09-19","2013-09-20","2013-10-03","2013-10-09","2013-12-25","2014-01-01","2014-01-30","2014-01-31","2014-02-01","2014-03-01","2014-05-05","2014-05-06","2014-06-04","2014-06-06","2014-08-15","2014-09-07","2014-09-08","2014-09-09","2014-09-10","2014-10-03","2014-10-09","2014-12-25","2015-01-01","2015-02-18","2015-02-19","2015-02-20","2015-03-01","2015-05-05","2015-05-25","2015-06-06","2015-08-14","2015-08-15","2015-09-26","2015-09-27","2015-09-28","2015-09-29","2015-10-03","2015-10-09","2015-12-25","2016-01-01","2016-02-07","2016-02-08","2016-02-09","2016-02-10","2016-03-01","2016-04-13","2016-05-05","2016-05-06","2016-05-14","2016-06-06","2016-08-15","2016-09-14","2016-09-15","2016-09-16","2016-10-03","2016-10-09","2016-12-25","2017-01-01","2017-01-27","2017-01-28","2017-01-29","2017-01-30","2017-03-01","2017-05-03","2017-05-05","2017-05-09","2017-06-06","2017-08-15","2017-10-02","2017-10-03","2017-10-04","2017-10-05","2017-10-06","2017-10-09","2017-12-25","2018-01-01","2018-02-15","2018-02-16","2018-02-17","2018-03-01","2018-05-05","2018-05-07","2018-05-22","2018-06-06","2018-06-13","2018-08-15","2018-09-23","2018-09-24","2018-09-25","2018-09-26","2018-10-03","2018-10-09","2018-12-25","2019-01-01","2019-02-04","2019-02-05","2019-02-06","2019-03-01","2019-05-05","2019-05-06","2019-05-12","2019-06-06","2019-08-15","2019-09-12","2019-09-13","2019-09-14","2019-10-03","2019-10-09","2019-12-25","2020-01-01","2020-01-24","2020-01-25","2020-01-26","2020-01-27","2020-03-01","2020-04-15","2020-04-30","2020-05-05","2020-06-06","2020-08-15","2020-08-17","2020-09-30","2020-10-01","2020-10-02","2020-10-03","2020-10-09","2020-12-25","2021-01-01","2021-02-11","2021-02-12","2021-02-13","2021-03-01","2021-05-05","2021-05-19","2021-06-06","2021-08-15","2021-08-16","2021-09-20","2021-09-21","2021-09-22","2021-10-03","2021-10-04","2021-10-09","2021-10-11","2021-12-25","2022-01-01","2022-01-31","2022-02-01","2022-02-02","2022-03-01","2022-03-09","2022-05-05","2022-05-08","2022-06-01","2022-06-06","2022-08-15","2022-09-09","2022-09-10","2022-09-11","2022-09-12","2022-10-03","2022-10-09","2022-10-10","2022-12-25","2023-01-01","2023-01-21","2023-01-22","2023-01-23","2023-01-24","2023-03-01","2023-05-05","2023-05-27","2023-05-29","2023-06-06","2023-08-15","2023-09-28","2023-09-29","2023-09-30","2023-10-02","2023-10-03","2023-10-09","2023-12-25","2024-01-01","2024-02-09","2024-02-10","2024-02-11","2024-02-12","2024-03-01","2024-04-10","2024-05-05","2024-05-06","2024-05-15","2024-06-06","2024-08-15","2024-09-16","2024-09-17","2024-09-18","2024-10-01","2024-10-03","2024-10-09","2024-12-25","2025-01-01","2025-01-27","2025-01-28","2025-01-29","2025-01-30","2025-03-01","2025-03-03","2025-05-05","2025-05-06","2025-06-03","2025-06-06","2025-08-15","2025-10-03","2025-10-05","2025-10-06","2025-10-07","2025-10-08","2025-10-09","2025-12-25","2026-01-01","2026-02-16","2026-02-17","2026-02-18","2026-03-01","2026-03-02","2026-05-01","2026-05-05","2026-05-24","2026-05-25","2026-06-03","2026-06-06","2026-07-17","2026-08-15","2026-08-17","2026-09-24","2026-09-25","2026-09-26","2026-10-03","2026-10-05","2026-10-09","2026-12-25","2027-01-01","2027-02-06","2027-02-07","2027-02-08","2027-02-09","2027-03-01","2027-05-01","2027-05-03","2027-05-05","2027-05-13","2027-06-06","2027-07-17","2027-07-19","2027-08-15","2027-08-16","2027-09-14","2027-09-15","2027-09-16","2027-10-03","2027-10-04","2027-10-09","2027-10-11","2027-12-25","2027-12-27","2028-01-01","2028-01-26","2028-01-27","2028-01-28","2028-03-01","2028-04-12","2028-05-01","2028-05-02","2028-05-05","2028-06-06","2028-07-17","2028-08-15","2028-10-02","2028-10-03","2028-10-04","2028-10-05","2028-10-09","2028-12-25","2029-01-01","2029-02-12","2029-02-13","2029-02-14","2029-03-01","2029-05-01","2029-05-05","2029-05-07","2029-05-20","2029-05-21","2029-06-06","2029-07-17","2029-08-15","2029-09-21","2029-09-22","2029-09-23","2029-09-24","2029-10-03","2029-10-09","2029-12-25","2030-01-01","2030-02-02","2030-02-03","2030-02-04","2030-02-05","2030-03-01","2030-03-27","2030-05-01","2030-05-05","2030-05-06","2030-05-09","2030-06-06","2030-06-12","2030-07-17","2030-08-15","2030-09-11","2030-09-12","2030-09-13","2030-10-03","2030-10-09","2030-12-25"];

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

// ---- job 서버로 되묻는 대리 함수(Bk.js bkJob_ — 연결 열쇠로) ----
function akReadCase_() { return bkJob_("akReadCase_", Array.prototype.slice.call(arguments)); }
function awNoticeAdd_() { return bkJob_("awNoticeAdd_", Array.prototype.slice.call(arguments)); }
function caseProcLog_() { return bkJob_("caseProcLog_", Array.prototype.slice.call(arguments)); }
function client_addConsultLog() { return bkJob_("client_addConsultLog", Array.prototype.slice.call(arguments)); }
function client_getConsultLogs() { return bkJob_("client_getConsultLogs", Array.prototype.slice.call(arguments)); }
function envWatchLast_() { return bkJob_("envWatchLast_", Array.prototype.slice.call(arguments)); }
function eumAdmOpen_() { return bkJob_("eumAdmOpen_", Array.prototype.slice.call(arguments)); }
function eumAdmReply_() { return bkJob_("eumAdmReply_", Array.prototype.slice.call(arguments)); }
function eumAdmSendFile_() { return bkJob_("eumAdmSendFile_", Array.prototype.slice.call(arguments)); }
function eumRoomMemo_() { return bkJob_("eumRoomMemo_", Array.prototype.slice.call(arguments)); }
function eumRows_() { return bkJob_("eumRows_", Array.prototype.slice.call(arguments)); }
function finProxyCall_() { return bkJob_("finProxyCall_", Array.prototype.slice.call(arguments)); }
function tg_ready_() { return bkJob_("tg_ready_", Array.prototype.slice.call(arguments)); }
function tg_send_() { return bkJob_("tg_send_", Array.prototype.slice.call(arguments)); }
function toolLookupBusinessStatus() { return bkJob_("toolLookupBusinessStatus", Array.prototype.slice.call(arguments)); }
function work_updateCase() { return bkJob_("work_updateCase", Array.prototype.slice.call(arguments)); }

// ---- 판정 서버 대리 함수(job 서버 judge-remote/JudgeRemote.js와 같은 길) ----
var JUDGE_SERVER_URL_ = "https://script.google.com/macros/s/AKfycbxTdcIUxP9_tBV_ZXLHHS8VOFVcK030cIfzre-5Hbeajawib8-yZ3OeyR8p23L5_myv/exec";
function jmRemote_(body) {
  if (!JUDGE_SERVER_URL_) throw new Error('판정 서버 주소가 없음(tools/build-judge.js — gs-judge/server-url.txt)');
  var res, d;
  try { res = UrlFetchApp.fetch(JUDGE_SERVER_URL_, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(body), muteHttpExceptions: true }); }
  catch (e) { throw new Error('판정 서버에 닿지 못함: ' + String(e && e.message || e).slice(0, 120)); }
  try { d = JSON.parse(res.getContentText()); } catch (e) { throw new Error('판정 서버에 닿지 못함: 답 모양이 틀림(' + res.getResponseCode() + ')'); }
  if (d && d.error) throw new Error('판정 서버: ' + d.error);
  return d ? d.r : null;
}
function judgeCharityAnnualDuty_(p) { return jmRemote_({ fn: "judgeCharityAnnualDuty_", p: p }); }
function judgeStartupReduction_(p) { return jmRemote_({ fn: "judgeStartupReduction_", p: p }); }

var BK_JOB_URL_ = "https://script.google.com/macros/s/AKfycbyFbvXiV6rSzCvhtc_T2WrzNF5ZxhOFWtSSsgzSavzPbjv4LBGhjXhu_Q2_8m-PDj8s/exec";
var BK_PROP_NAMES_ = ["BKCAL_AUTO_Y","BKE_TPL","BKWT_AUTO_LAST","BKWT_AUTO_OFF","BKWT_CONN","BKWT_DASH","BKWT_DASH_RAW","BKWT_LOGIN_TOLD","BKWT_SNAP","BK_REGQ","BK_SHEET_ID","BUSINESS_MANAGER_FOLDER_ID","CHIEF_MANAGER_FOLDER_ID","OCR_STORE_FOLDER_ID","bkdoc_tick_at","bke_q","bke_tick_at"]; // 이 이름들과 BK·bk로 시작하는 속성을 처음 한 번 job 서버에서 옮김
var BK_FNS_ = ["bkDispatch_","bkNight_","bkTick_","bk_bno_","bk_book_","bk_check_status_","bk_folder_","bk_get_","bk_histAppend_","bk_history_add_","bk_list_","bk_nextId_","bk_nightStatus_","bk_ntsCore_","bk_ntsText_","bk_people_save_","bk_readTab_","bk_regApply_","bk_regLab_","bk_regParse_","bk_regQueue_","bk_regTick_","bk_rows_","bk_safe_","bk_save_","bk_str_","bk_tab_","bk_today_","bkadj_nexCalc_","bkap_claim_","bkap_put_","bkbiz_caseSave_","bkbiz_periodLabel_","bkcal_amtCheck_","bkcal_amtFlag_","bkcal_amtIn_","bkcal_autoYear_","bkcal_bookIfAny_","bkcal_brief_","bkcal_clientFolder_","bkcal_draft_","bkcal_eom_","bkcal_eumMark_","bkcal_eumTargetOf_","bkcal_eumTarget_","bkcal_fixedBeyond_","bkcal_folder_","bkcal_holidays_","bkcal_list_","bkcal_make_","bkcal_needsDocs_","bkcal_norm_","bkcal_pad_","bkcal_periodFolderName_","bkcal_put_","bkcal_roll_","bkcal_rootFolder_","bkcal_rows_","bkcal_rules_","bkcal_set_","bkcal_soon_","bkcal_tab_","bkcal_ymd_","bkcert_bundles_","bkcert_guess_","bkcert_list_","bkcert_prep_","bkcert_rows_","bkcert_tab_","bkclose_approve_","bkclose_result_","bkclose_wh_","bkcorp_fromWh_","bkcorp_nexCalc_","bkcorp_whApi_","bkcorp_whLines_","bkdoc_apply_","bkdoc_incDetail_","bkdoc_numAt_","bkdoc_num_","bkdoc_parse_","bkdoc_payPrep_","bkdoc_payText_","bkdoc_read_","bkdoc_rowFolder_","bkdoc_sameTax_","bkdoc_save_","bkdoc_scaleFlags_","bkdoc_scan_","bkdoc_tick_","bkdoc_whPayText_","bkdoc_ymd_","bke_auto_","bke_bookIfAny_","bke_book_","bke_cons_","bke_digits_","bke_dueText_","bke_eumTarget_","bke_fileIn_","bke_fileRun_","bke_fill_","bke_gid_","bke_guideRun_","bke_guide_act_","bke_import_","bke_json_","bke_kind_","bke_list_","bke_logAdd_","bke_logState_","bke_logs_","bke_make_","bke_moveFile_","bke_ofRoom_","bke_open_","bke_prepList_","bke_putRows_","bke_recipients_","bke_resolve_","bke_roomLabel_","bke_roomLabels_","bke_roomPhones_","bke_rooms_","bke_save_","bke_sendRec_","bke_tgButton_","bke_tick_","bke_tpl_","bke_tpl_get_","bke_tpl_set_","bkfee_add_","bkfee_calc_","bkfee_list_","bkfee_logs_","bkfee_num_","bkfile_approve_","bkfile_card_","bkfile_check_","bkfile_result_","bkfile_state_","bkfile_tgButton_","bkinc_fromWh_","bkinc_nexCalc_","bkinc_whApi_","bkinc_whLines_","bkins_nexCalc_","bkjong_caseSave_","bkjong_nexCalc_","bkpay_build_","bkpay_collect_","bkpay_fromWh_","bkpay_kinds_","bkpay_nexCollect_","bkpay_period_","bkpay_wehagoPay_","bkpay_wehagoRows_","bkpay_wehagoSaupRows_","bkpay_whApi_","bkpay_whCompare_","bkpay_whDed_","bkpay_xlsxSaup_","bkpay_xlsx_","bktb_autoIfNew_","bktb_check_","bktb_find_","bktb_fromWh_","bktb_has_","bktb_name_","bktb_num_","bktb_parse_","bktb_prev_","bktb_scan_","bktb_sum_","bktb_vatBase_","bktb_won_","bkvat_compare_","bkvat_fileName_","bkvat_fromWh_","bkvat_load_","bkvat_mergeFlag_","bkvat_nexCalc_","bkvat_nexLookup_","bkvat_nonZero_","bkvat_save_","bkvat_whApi_","bkvat_whLines_","bkvat_whRange_","bkwh_corp_","bkwh_count_","bkwh_flowOf_","bkwh_flow_","bkwh_join_","bkwh_kind_","bkwh_parse_","bkwh_readyList_","bkwh_ready_","bkwh_step_","bkwh_steps_","bkwht_fromWh_","bkwht_nexCalc_","bkwht_whApi_","bkwht_whPay_","bkwt_acct_","bkwt_adopt_","bkwt_agentIn_","bkwt_agentMap_","bkwt_agentSave_","bkwt_autoDone_","bkwt_autoDue_","bkwt_autoSlot_","bkwt_brief_","bkwt_client_","bkwt_conds_","bkwt_connSeen_","bkwt_conn_","bkwt_csv_","bkwt_dashGet_","bkwt_dashIn_","bkwt_dashLine_","bkwt_dashPeek_","bkwt_dashSave_","bkwt_dict_","bkwt_done_","bkwt_export_","bkwt_findDict_","bkwt_findIn_","bkwt_find_","bkwt_fit_","bkwt_flow_","bkwt_gr_","bkwt_hash_","bkwt_keyHas_","bkwt_key_","bkwt_keys_","bkwt_logTab_","bkwt_log_","bkwt_menuIn_","bkwt_menuSave_","bkwt_menuTab_","bkwt_n_","bkwt_nexResume_","bkwt_nexWait_","bkwt_nex_","bkwt_nm_","bkwt_note_","bkwt_now_","bkwt_pendText_","bkwt_pendingForScreen_","bkwt_pending_","bkwt_save_","bkwt_screenOut_","bkwt_status_","bkwt_tabOn_","bkwt_trim_","bkx_add_","bkx_add_row_","bkx_items_","bkx_judgeCharity_","bkx_judge_","bkx_nextM25_","bkx_okDate_","bkye_nexCalc_","envWatchWehago_","wkbBig_","wkbBriefLines_","wkbLoad_","wkbNexLookup_","wkbNorm_","wkbRecent_","wkbSearch_","wkbUrl_"]; // job 서버가 연결 열쇠로 부를 수 있는 기장 함수(이것 말고는 거절)
