// [2026-12-01] 이음챗 서명 받기(gs-backend/EumSign.js) 단독 시험 — 네트워크·구글 없이, 진짜 EumChat.js·EumSign.js를 흉내 낸 시트·드라이브 위에서 돌린다.
//  쓰는 법: node tools/esign-check.js
//  따라가는 길: 세무사님 서명 요청(signReq) → 고객 읽기(서명 글·상태) → 생년월일 문 → 문서 보기(쪽·자리) → 동의 없이 보내기 막음 → 서명 보내기(기록·고객 글·봇)
//   → 두 번 보내도 한 번 → 서명본 보내기(보고서 「○○_서명본.pdf」·끝·위임장 장부) → 다시 보내도 한 번 → 남의 방 막음 → 거두기 → 도장 설정 → 이음매 줄.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const G = process.env.ESIGN_SRC_DIR || path.join(__dirname, '..', 'gs-backend'); // 망가뜨린 판 시험: ESIGN_SRC_DIR=다른 폴더
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

// ── 흉내: 시트 ──
function mkSheet() {
  const rows = [];
  return {
    rows,
    getLastRow: () => rows.length,
    getRange: (r, c, nr, nc) => ({
      setValues: (v) => { for (let i = 0; i < v.length; i++) rows[r - 1 + i] = v[i].slice(); },
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) out.push((rows[r - 1 + i] || []).slice(c - 1, c - 1 + nc)); return out; },
      setValue: (x) => { rows[r - 1][c - 1] = x; }
    }),
    appendRow: (a) => rows.push(a.slice()), setFrozenRows: () => {}
  };
}
const sheets = {};
const SS = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = mkSheet()) };
// ── 흉내: 드라이브 ──
const files = {}, folders = {}; let fid = 0, did = 0;
function mkFile(blob, parent) { const id = 'F' + (++fid); const f = { id, name: blob.name, mime: blob.mime, bytes: blob.bytes, parent, trashed: false, getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getBlob: () => ({ getBytes: () => f.bytes, getContentType: () => f.mime }), setTrashed: (t) => { f.trashed = t; } }; files[id] = f; return f; }
function mkFolder(name) { const id = 'D' + (++did); const fo = { id, name, getId: () => id, getName: () => name,
  createFile: (blob) => mkFile(blob, id),
  getFilesByName: (n) => { const a = Object.values(files).filter(f => f.parent === id && f.name === n && !f.trashed); let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; },
  createFolder: (n) => { const s = mkFolder(n); s.parentId = id; return s; } }; folders[id] = fo; return fo; }
const caseFolder = mkFolder('홍길동_양도_세무조사');
const b64 = (u8) => Buffer.from(u8).toString('base64');
const props = {}, cache = {};
const tgSent = [], logs = [], ledger = [];
const ctx = {
  console, JSON, Math, Date, Object, Array, String, Number, RegExp, Buffer,
  MY_SHEET_ID: 'S', MY_SHEET_SUB_LOG: 'log',
  SpreadsheetApp: { openById: () => SS },
  DriveApp: { getFolderById: (id) => folders[id], getFileById: (id) => { if (!files[id]) throw new Error('no file ' + id); return files[id]; } },
  Utilities: {
    formatDate: (d, tz, f) => { const x = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyyMM' ? x.slice(0, 4) + x.slice(5, 7) : f === 'yyyy-MM-dd' ? x.slice(0, 10) : f === 'yyyyMMdd-HHmm' ? x.slice(0, 4) + x.slice(5, 7) + x.slice(8, 10) + '-' + x.slice(11, 13) + x.slice(14, 16) : x.slice(0, 10) + ' ' + x.slice(11, 19); },
    base64Encode: (b) => Buffer.from(b).toString('base64'), base64Decode: (s) => Array.from(Buffer.from(s, 'base64')).map(v => v > 127 ? v - 256 : v),
    base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'),
    computeDigest: (alg, v) => Array.from(crypto.createHash('sha256').update(Buffer.from(Array.isArray(v) ? v.map(x => x & 255) : String(v))).digest()).map(x => x > 127 ? x - 256 : x),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    newBlob: (bytes, mime, name) => ({ bytes: bytes, mime: mime, name: name })
  },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
  withLockStrict_: (ms, fn) => fn(), withLock_: (ms, fn) => fn(),
  work_getCases: () => ({ cases: [{ id: 'C1', 사건명: '홍길동 세무조사', 고객명: '홍길동', 고객ID: 'K1', 상태: '진행', 폴더ID: caseFolder.id }] }),
  client_getSheets_: () => ({ clients: { getDataRange: () => ({ getValues: () => [['id', '성명', '전화번호', '주민등록번호암호화'], ['K1', '홍길동', '010-1234-5678', 'ENC']] }) } }),
  client_colMap_: (h) => { const o = {}; h.forEach((x, i) => { o[x] = i; }); return o; }, CLIENT_HEADERS: [],
  client_splitPhoneNumbers_: (s) => String(s || '').split(/[,\/]/), client_decryptRRN_: () => '7003151234567',
  reportFolderOf_: (root, create) => { const it = Object.values(folders).filter(f => f.parentId === root.id && f.name === '보고서'); if (it.length) return it[0]; const r = root.createFolder('보고서'); return r; },
  getOrCreateSubfolder_: (p, n) => { const it = Object.values(folders).filter(f => f.parentId === p.id && f.name === n); return it.length ? it[0] : p.createFolder(n); },
  getConsultSharedFolder_: () => mkFolder('1 상담사건'),
  caseProcLog_: (id, e) => logs.push(e), tg_ready_: () => true, tg_send_: (t) => { tgSent.push(t); return { ok: true, mid: 9 }; }, tg_openBtn_: () => ({}), notifyOwner_: () => {},
  ledgerSet_: (caseId, o) => { ledger.push(o); return { ok: true }; }
};
vm.createContext(ctx);
vm.runInContext((fs.readFileSync(path.join(G, 'Code.js'), 'utf8').match(/\nfunction caseClosed_\(c\) \{[^\n]*\n/) || [''])[0], ctx); // [2026.12.04 취소] 끝난 사건 잣대(Code.js) — 이음챗이 씀
['EumChat.js', 'EumWork.js', 'EumSign.js', 'EumAsk.js', 'EumDesk.js', 'EumDocs.js', 'EumReport.js', 'Poa.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }));
// Poa.js는 함수 정의만 쓴다(poaSigned_)

// 방·기기표 차림
const now = Date.now();
const RH = ctx.EUM_RH_, DH = ctx.EUM_DH_;
ctx.eumAdd_(ctx.eumSheet_(ctx.EUM_R_, RH), RH, { pid: 'r1', 이름: '홍길동', 휴대폰: '010-1234-5678', 고객ID: 'K1', 만든때: now, 마지막때: now, 고객안읽음: 0, 세무사안읽음: 0, 상태: '고객', 메모: JSON.stringify({ cur: '01012345678' }) });
ctx.eumAdd_(ctx.eumSheet_(ctx.EUM_R_, RH), RH, { pid: 'r2', 이름: '남남남', 휴대폰: '010-9999-0000', 고객ID: '', 만든때: now, 마지막때: now, 고객안읽음: 0, 세무사안읽음: 0, 상태: '새 문의', 메모: '{}' });
const tok = 'T'.repeat(48), tok2 = 'U'.repeat(48);
ctx.eumAdd_(ctx.eumSheet_(ctx.EUM_D_, DH), DH, { 표: ctx.eumHash_(tok), pid: 'r1', 만든때: now, 만료때: now + 1e10, 기기: 'x', 생일확인때: '', 본때: now });
ctx.eumAdd_(ctx.eumSheet_(ctx.EUM_D_, DH), DH, { 표: ctx.eumHash_(tok2), pid: 'r2', 만든때: now, 만료때: now + 1e10, 기기: 'x', 생일확인때: '', 본때: now });
const api = (a, o) => ctx.eumApi_(Object.assign({ action: a, token: tok }, o || {}));
const adm = (op, o) => ctx.eumAdmin_(Object.assign({ op: op }, o || {}));

// 1) 서명 요청
const jpg = b64([0xff, 0xd8, 0xff, 1, 2, 3]), pdf = b64(Buffer.from('%PDF-1.4 원본'));
let r = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '위임장', kind: 'poa', pdf: pdf, pages: [jpg, jpg], spots: [{ p: 0, x: 60, y: 200, w: 30, h: 13 }] });
ok(r.success && r.sid && r.doc === '위임장', '서명 요청 만들어짐 ' + JSON.stringify(r).slice(0, 80));
const sid = r.sid;
ok(Object.values(files).some(f => /^위임장_서명요청_\d{8}-\d{4}\.pdf$/.test(f.name)), '원본 PDF가 _서명기록에');
ok(Object.values(folders).some(f => f.name === '_서명기록'), '「보고서/_서명기록」 폴더');
ok(adm('signReq', { pid: 'r1', caseId: 'C1', doc: '위임장', kind: 'poa', pdf: pdf, pages: [jpg], spots: [] }).success === false, '서명 자리 없으면 거절');
ok(adm('signReq', { pid: 'r1', caseId: 'C1', doc: '위임장', pdf: pdf, pages: [jpg], spots: [{ p: 3, x: 1, y: 1, w: 10, h: 10 }] }).success === false, '없는 쪽의 자리는 거절');

// 2) 고객 읽기
r = api('eum_read', { after: 0 });
const sm = r.list.filter(m => m.sign)[0];
ok(sm && sm.sign === sid && /위임장/.test(sm.text), '고객 대화방에 「서명할 문서」 글');
ok(r.signs && r.signs[sid] && r.signs[sid].state === '요청', '읽기 답에 서명 상태 「요청」');


// 3) 생년월일 문
r = api('eum_sign_get', { sid: sid });
ok(r.needDob === true, '생년월일 문(고객관리에 주민번호 있음)');
r = api('eum_sign_get', { sid: sid, dob: '111111' });
ok(r.needDob === true && /맞지/.test(r.message), '틀린 생년월일 거절');
r = api('eum_sign_get', { sid: sid, dob: '700315' });
ok(r.ok && r.pages.length === 2 && r.spots.length === 1 && r.state === '요청', '문서 보기 — 쪽 2·자리 1');
ok(api('eum_sign_get', { sid: sid }).ok === true, '한 번 맞히면 30일 다시 안 물음');
ok(ctx.eumApi_({ action: 'eum_sign_get', token: tok2, sid: sid }).ok === false, '다른 방 고객은 그 문서를 못 엶');

// 4) 서명 보내기
const png = b64(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('sig')]));
ok(api('eum_sign_put', { sid: sid, sig: png }).ok === false, '동의 체크 없으면 거절');
ok(api('eum_sign_put', { sid: sid, sig: b64(Buffer.from('notpng!!!')), agree: true }).ok === false, 'PNG 아니면 거절');
ok(ctx.eumApi_({ action: 'eum_sign_put', token: tok2, sid: sid, sig: png, agree: true }).ok === false, '다른 방 고객은 서명 못 함');
r = api('eum_sign_put', { sid: sid, sig: png, agree: true, ua: 'test' });
ok(r.ok && r.audit && r.audit.name === '홍길동' && /010-····-5678/.test(r.audit.phone) && r.audit.hash.length === 64, '서명 받음 — 기록(이름·가린 번호·원본 고유값)');
ok(r.audit.hash === crypto.createHash('sha256').update(Buffer.from('%PDF-1.4 원본')).digest('hex'), '원본 고유값 = 원본 PDF의 SHA-256');
ok(tgSent.some(t => /서명했습니다/.test(t)), '봇에 「서명했습니다」');
ok(api('eum_sign_put', { sid: sid, sig: png, agree: true }).again === true, '두 번 보내도 한 번');
r = api('eum_sign_get', { sid: sid });
ok(r.ok && r.state === '서명함' && r.sig && r.audit, '서명함 상태로 다시 열면 서명·기록을 돌려줌(마무리 다시 만들기)');
r = ctx.eumAdmin_({ op: 'room', pid: 'r1' });
ok(r.list.some(m => m.mark === 'signed:' + sid && /서명했습니다/.test(m.text)) && r.signs[sid].state === '서명함', '세무사님 화면 — 고객 글·상태 「서명함」');

// 5) 서명본
ok(api('eum_sign_done', { sid: sid, pdf: b64(Buffer.from('nope')) }).ok === false, 'PDF 아니면 거절');
r = api('eum_sign_done', { sid: sid, pdf: b64(Buffer.from('%PDF-1.7 서명본')) });
ok(r.ok && r.name === '위임장_서명본.pdf', '서명본 저장 ' + r.name);
const rep = Object.values(folders).find(f => f.name === '보고서');
ok(Object.values(files).some(f => f.parent === rep.id && f.name === '위임장_서명본.pdf'), '사건 「보고서」에 들어감');
ok(ledger.some(l => l.path === 'poa.signDate'), '위임장 — 장부 서명일');
ok(api('eum_sign_done', { sid: sid, pdf: b64(Buffer.from('%PDF-1.7 또')) }).again === true, '다시 보내도 한 번(파일 하나)');
ok(Object.values(files).filter(f => /_서명본/.test(f.name) && !f.trashed).length === 1, '서명본 파일 하나');
ok(api('eum_read', { after: 0, signs: 1 }).signs[sid].state === '끝', '고객 읽기 — 「끝」');
r = adm('signList', { caseId: 'C1' });
ok(r.success && r.list.length === 1 && r.list[0].state === '끝' && r.list[0].signedId, '사건의 서명 목록');

// 6) 같은 문서 다시 요청 → 서명 전 앞 요청 거둠 / 거두기
const s2 = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '수임계약서_세무조사', kind: 'contract', pdf: pdf, pages: [jpg], spots: [{ p: 0, x: 20, y: 200, w: 36, h: 15 }] }).sid;
const s3 = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '수임계약서_세무조사', kind: 'contract', pdf: pdf, pages: [jpg], spots: [{ p: 0, x: 20, y: 200, w: 36, h: 15 }] });
ok(s3.dropped === 1, '같은 문서 다시 보내면 서명 전 앞 요청 거둠');
ok(api('eum_sign_get', { sid: s2 }).ok === false, '거둔 요청은 안 열림');
ok(adm('signCancel', { sid: s3.sid }).success === true && api('eum_sign_put', { sid: s3.sid, sig: png, agree: true }).ok === false, '세무사님이 거두면 서명 못 함');
ok(adm('signCancel', { sid: sid }).success === false, '끝난 요청은 거둘 수 없음');
// 계약서 서명본 → 장부(위임장 아님)에 안 감, 같은 이름 있으면 덮지 않음
const s4 = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '위임장', kind: 'poa', pdf: pdf, pages: [jpg], spots: [{ p: 0, x: 60, y: 200, w: 30, h: 13 }] }).sid;
api('eum_sign_put', { sid: s4, sig: png, agree: true });
r = api('eum_sign_done', { sid: s4, pdf: b64(Buffer.from('%PDF-1.7 두번째')) });
ok(r.ok && /^위임장_서명본_\d{8}-\d{4}\.pdf$/.test(r.name), '같은 이름 서명본이 있으면 덮지 않고 때 붙인 이름 ' + r.name);

// 6-2) 고객이 적을 칸(갑 빈 칸) — 세무사님 「권장대로 하자」: 고객관리 값 먼저, 그래도 빈 칸은 고객이
r = adm('signPrefill', { caseId: 'C1' });
ok(r.success && r.name === '홍길동' && r.birth === '1970.03.15' && r.phone === '010-1234-5678', '고객관리에서 갑 칸 값(성명·생년월일·연락처) ' + JSON.stringify(r));
// 위임장(세무사님 「위임장도 계약서처럼」 / 「위임장에 사무실정보는 미리 채워라」): 위임자 등록번호는 앞 6자리·뒤 첫 자리까지, 세무대리인은 설정이 비면 사무실 정보
ok(/^700315-[12]\*{6}$/.test(r.regNo || ''), '위임자 사업자(주민)등록번호 가림 ' + r.regNo);
ok(r.agent && r.agent.firm === '이음세무컨설팅' && r.agent.name === '조종호' && r.agent.bizNo === '112-36-31504' && /시민대로 273/.test(r.agent.addr) && r.agent.qual === '세무사', '설정이 비어도 세무대리인 칸은 사무실 정보 ' + JSON.stringify(r.agent));
const s5 = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '수임계약서_신고대리', kind: 'contract', pdf: pdf, pages: [jpg], spots: [{ p: 0, x: 120, y: 200, w: 36, h: 15, k: 'sign' }, { p: 0, x: 40, y: 210, w: 60, h: 6, k: 'text', label: '주소' }] });
ok(s5.success, '적을 칸이 든 요청');
ok(adm('signReq', { pid: 'r1', caseId: 'C1', doc: 'x', pdf: pdf, pages: [jpg], spots: [{ p: 0, x: 40, y: 210, w: 60, h: 6, k: 'text', label: '주소' }] }).success === false, '서명 자리 없이 적을 칸만이면 거절');
r = api('eum_sign_get', { sid: s5.sid });
ok(r.ok && r.spots[1].k === 'text' && r.spots[1].label === '주소', '고객 화면에 적을 칸(주소)');
r = api('eum_sign_put', { sid: s5.sid, sig: png, agree: true });
ok(r.ok === false && /주소/.test(r.message), '적을 칸이 비면 서명 안 받음');
r = api('eum_sign_put', { sid: s5.sid, sig: png, agree: true, fields: { 1: '  경기도 안양시 시민대로 1  ' } });
ok(r.ok && r.audit.fields.length === 1 && r.audit.fields[0].label === '주소' && r.audit.fields[0].value === '경기도 안양시 시민대로 1', '적은 칸이 서명 기록에 ' + JSON.stringify(r.audit && r.audit.fields));
r = api('eum_sign_get', { sid: s5.sid });
ok(r.state === '서명함' && r.audit.fields[0].value === '경기도 안양시 시민대로 1', '마무리 다시 만들 때 적은 값도 돌려줌');

// 6-3) 고를 자리({동의}) — 세무사님 「권장대로 하고 커푸배하라」(2026-12-02): 고객이 항목마다 동의/동의하지 않음을 고른다
const opt2 = [{ t: '동의합니다', x: 40, y: 100, w: 25, h: 5, bx: 41, by: 101, bs: 3 }, { t: '동의하지 않습니다', x: 70, y: 100, w: 32, h: 5, bx: 71, by: 101, bs: 3 }];
const s6 = adm('signReq', { pid: 'r1', caseId: 'C1', doc: '개인정보수집이용동의서', kind: 'sform', pdf: pdf, pages: [jpg], spots: [
  { p: 0, x: 120, y: 120, w: 30, h: 12, k: 'sign' },
  { p: 0, x: 39, y: 99, w: 64, h: 7, k: 'pick', label: '개인정보 수집·이용', opts: opt2 },
  { p: 0, x: 39, y: 140, w: 64, h: 7, k: 'pick', label: '개인정보 제3자 제공', opts: opt2 },
  { p: 0, x: 39, y: 160, w: 64, h: 7, k: 'pick', label: '하나뿐', opts: opt2.slice(0, 1) } ] });
ok(s6.success, '고를 자리가 든 요청');
r = api('eum_sign_get', { sid: s6.sid });
ok(r.ok && r.spots.length === 3 && r.spots[1].k === 'pick' && r.spots[1].opts.length === 2 && r.spots[1].opts[1].t === '동의하지 않습니다', '고객 화면에 고를 자리·고를 것 둘(고를 것 하나뿐인 자리는 버림)');
r = api('eum_sign_put', { sid: s6.sid, sig: png, agree: true, picks: { 1: 0 } });
ok(r.ok === false && /제3자 제공/.test(r.message), '하나라도 안 고르면 서명 안 받음 — ' + (r.message || ''));
r = api('eum_sign_put', { sid: s6.sid, sig: png, agree: true, picks: { 1: 0, 2: 5 } });
ok(r.ok === false, '없는 고를 것 번호는 거절');
r = api('eum_sign_put', { sid: s6.sid, sig: png, agree: true, picks: { 1: 0, 2: 1 } });
ok(r.ok && r.audit.picks.length === 2 && r.audit.picks[0].value === '동의합니다' && r.audit.picks[1].value === '동의하지 않습니다' && r.audit.picks[1].o === 1, '고른 것이 서명 기록에 ' + JSON.stringify(r.audit && r.audit.picks));
r = api('eum_sign_get', { sid: s6.sid });
ok(r.state === '서명함' && r.audit.picks[1].label === '개인정보 제3자 제공', '마무리 다시 만들 때 고른 것도 돌려줌');

// 7) 도장
ok(ctx.eumSealFid_() === ctx.EUM_SEAL_DEFAULT_FID_, '도장 기본 = 세무사님 인장 파일');
ctx.eumAdmin_({ op: 'sealSet', clear: true });
ok(ctx.eumSealFid_() === '' && ctx.eumAdmin_({ op: 'seal' }).none === true, '「찍지 않음」');
const sealF = mkFile({ bytes: [1, 2, 3], mime: 'image/png', name: '도장.png' }, 'x');
r = ctx.eumAdmin_({ op: 'sealSet', fileId: 'https://drive.google.com/file/d/' + sealF.id + 'AAAAAAAAAAAAAAAAAAAAAAAA/view' });
ok(r.success === false, '없는 파일 주소는 거절');
files['A'.repeat(30)] = Object.assign({}, sealF, { getId: () => 'A'.repeat(30) });
r = ctx.eumAdmin_({ op: 'sealSet', fileId: 'https://drive.google.com/file/d/' + 'A'.repeat(30) + '/view' });
ok(r.success && r.b64 === 'AQID', '드라이브 주소로 도장 바꿈·그림 돌려줌');
ctx.eumAdmin_({ op: 'sealSet', reset: true });
ok(ctx.eumSealFid_() === ctx.EUM_SEAL_DEFAULT_FID_, '기본 도장으로 되돌림');

// 7-2) [2026-12-09] 여기서 서명 받기(signHere) — 마주 앉아 받은 서명본 저장. 사건 없으면 「1 상담사건/상담확인서」에 서명본 + 원문, 사건이면 그 사건 「보고서」·처리 기록
{
  const fd0 = ctx.Utilities.formatDate;
  ctx.Utilities.formatDate = (d, tz, f) => { const x = new Date(d.getTime() + 9 * 3600000).toISOString(); return f === 'yyyyMMdd' ? x.slice(0, 4) + x.slice(5, 7) + x.slice(8, 10) : f === 'HHmm' ? x.slice(11, 13) + x.slice(14, 16) : fd0(d, tz, f); };
  const consult = mkFolder('1 상담사건'); ctx.getConsultSharedFolder_ = () => consult;
  vm.runInContext("var WORK_CONSULT_SHARED_FOLDER_NAME_ = '1 상담사건';", ctx);
  const pdfB = b64(Buffer.from('%PDF-1.4 signed here'));
  const inDir = (fo) => Object.values(files).filter(f => f.parent === fo.id && !f.trashed);
  r = ctx.eumAdmin_({ op: 'signHere', doc: '상담확인서', kind: 'sform', name: '홍 길동', pdf: b64(Buffer.from('not a pdf')) });
  ok(r.success === false, '여기서 서명 — PDF가 아니면 거절');
  r = ctx.eumAdmin_({ op: 'signHere', doc: '상담확인서', kind: 'sform', name: '박상담', pdf: pdfB, md: '# 상담 확인서\n본문' });
  const dir = Object.values(folders).filter(f => f.parentId === consult.id && f.name === '상담확인서')[0];
  ok(r.success && /^상담확인서_박상담_\d{8}_서명본\.pdf$/.test(r.name) && dir && inDir(dir).length === 2 && !!r.mdId, '여기서 서명 — 사건 없으면 「1 상담사건/상담확인서」에 서명본 + 원문(.md) · 이름 상담확인서_성명_날짜_서명본.pdf');
  const r2 = ctx.eumAdmin_({ op: 'signHere', doc: '상담확인서', kind: 'sform', name: '박상담', pdf: pdfB, md: 'x' });
  ok(r2.success && r2.name !== r.name && inDir(dir).length === 4, '여기서 서명 — 같은 날 같은 분이 또 서명해도 앞 서명본을 덮어쓰지 않음');
  const logN = logs.length, repN = Object.values(files).filter(f => /_서명본\.pdf$/.test(f.name)).length;
  r = ctx.eumAdmin_({ op: 'signHere', caseId: 'C1', doc: '상담확인서', kind: 'sform', name: '홍길동', pdf: pdfB, md: '사건이면 원문은 따로 안 둠' });
  const rep = Object.values(folders).filter(f => f.parentId === caseFolder.id && f.name === '보고서')[0];
  ok(r.success && !r.mdId && rep && inDir(rep).some(f => f.name === r.name) && logs.length === logN + 1 && /대면 서명/.test(logs[logs.length - 1].what), '여기서 서명 — 사건이면 그 사건 「보고서」에 서명본 · 처리 기록 한 줄 · 원문은 따로 안 둠');
  r = ctx.eumAdmin_({ op: 'signHere', caseId: 'NOPE', doc: '상담확인서', kind: 'sform', name: '홍길동', pdf: pdfB });
  ok(r.success === false && Object.values(files).filter(f => /_서명본\.pdf$/.test(f.name)).length === repN + 1, '여기서 서명 — 없는 사건이면 거절(파일 안 만듦)');
  ctx.Utilities.formatDate = fd0;
}

// 8) 바깥으로 보내는 길 없음(0원)
const src = fs.readFileSync(path.join(G, 'EumSign.js'), 'utf8');
ok(src.indexOf('UrlFetchApp') === -1 && src.indexOf('nxChatRound_') === -1, '서명 길에 바깥 서비스·넥스(AI) 호출 없음');
// 9) 입구 목록
const code = fs.readFileSync(path.join(G, 'Code.js'), 'utf8');
const eumSrc = fs.readFileSync(path.join(G, 'EumChat.js'), 'utf8');
ok(/PUBLIC_ACTIONS_[^\]]*'eum_sign_get', 'eum_sign_put', 'eum_sign_done'/.test(code) && ['get', 'put', 'done'].every(k => eumSrc.indexOf("a === 'eum_sign_" + k + "'") !== -1), '공개 입구·서버 입구에 서명 셋');
ok(!/PUBLIC_ACTIONS_[^\]]*'eum_admin'/.test(code), '세무사님 입구(eum_admin)는 공개 목록에 없음');

console.log(fail ? '\n✗ ' + fail + '개 실패' : '\n모두 통과');
process.exit(fail ? 1 : 0);
