// ============================================================
// [2026-12-23 GAS 전면 재검토] 실제 넥스 일감 기록에서 찾은 GAS 결함 고침을 흉내로 확인한다(이름은 모두 가짜, 돈 0원·서버 호출 0)
//  ① 넥스가 본 가린 숫자(*) 이름으로 파일을 찾는다(12-21 거래내역 폴더 6번 「없음」)
//  ② 저절로 정리가 이름을 바꾸거나 나눈 파일을 기록으로 따라간다(12-07 등기부 3번 「없음」)
//  ③ 질문 닫기가 장부 질문(「서류 역할 — 파일」·잘린 이름)도 닫는다(12-04~12-23 다섯 번 「목록에 없음」)
//  ④ 장부 문: 서류 역할 설명 글에 가린 번호가 섞여도 받고, 값이 가린 번호 자체면 막는다(12-23 13:00)
// 실행: node tools/gas-review-check.js [gs-backend 폴더 — 비우면 이 저장소 판]
// ============================================================
const fs = require('fs'), path = require('path'), vm = require('vm');
const GB = process.argv[2] || path.join(__dirname, '..', 'gs-backend');
const rd = (f) => fs.readFileSync(path.join(GB, f), 'utf8').replace(/\r\n/g, '\n');
const DECL = /^(?:function\s+([\w$]+)|(?:var|const|let)\s+([\w$]+)\s*=)/;
const chunk = (src, name) => { const L = src.split('\n'); const i = L.findIndex((l) => { const m = DECL.exec(l); return m && (m[1] || m[2]) === name; }); if (i < 0) return ''; let j = i + 1; while (j < L.length && !DECL.test(L[j])) j++; return L.slice(i, j).join('\n'); };
const code = rd('Code.js'), led = rd('CaseLedger.js'), live = rd('AiLeadLive.js');
const M = vm.createContext({ console, JSON, Object, Array, String, RegExp, Number }); M.globalThis = M;
let src = '';
['nfc_', 'nfcFile_', 'caseProcNexFindFile_', 'caseProcNexTidyFollow_', 'caseProcNexSimilar_'].forEach((n) => { src += chunk(code, n) + '\n'; });
['ledgerFindOpenPath_', 'ledgerCloseByLabel_', 'ledgerNexGate_'].forEach((n) => { src += chunk(led, n) + '\n'; });
vm.runInContext(src, M);
let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) { ok++; console.log('✓ ' + name); } else { bad++; console.log('✗ ' + name); } };
const has = (n) => typeof M[n] === 'function';

// ① 가린 숫자 이름
const F = (id, dir, name) => ({ id, dir, name });
M.FILES = [F('x1', '제시자료/거래내역/갑/농협_계좌번호_211074-56-123456', '갑_농협_682163_2018년.xls'), F('x2', '제시자료/거래내역/갑/농협_계좌번호_356-1234-5678-90', '갑_농협_341391_2018년.xls'), F('x3', '제시자료/거래내역/갑/농협_계좌번호_356-1234-5678-90', '갑_농협_341391_2026년.xls')];
vm.runInContext('caseProcNexAllFiles_ = function () { return FILES; }; caseProcLoad_ = function () { return SV; }; SV = {};', M);
const find = (ref) => { try { const r = M.caseProcNexFindFile_({ id: 'c' }, ref); return r == null ? null : r.여러개 ? 'many' : r.id; } catch (e) { return 'ERR ' + e.message; } };
t('① 가린 계좌 폴더 이름(211074-**-******)으로 그 파일', find('제시자료/거래내역/갑/농협_계좌번호_211074-**-******/갑_농협_682163_2018년.xls') === 'x1');
t('① 가린 계좌 폴더 이름(356-****-******)으로 2026년 파일', find('제시자료/거래내역/갑/농협_계좌번호_356-****-******/갑_농협_341391_2026년.xls') === 'x3');
t('① 가린 이름이라도 없는 파일은 없음', find('제시자료/거래내역/갑/농협_계좌번호_999-**-******/갑_농협_000000_2018년.xls') === null);
t('① 그대로 이름은 예전처럼', find('갑_농협_682163_2018년.xls') === 'x1');

// ② 저절로 정리 기록 따라가기
M.FILES = [F('r1', '제출자료', '등기부_호계동 1-2 아파트 308-507_20261207.pdf'), F('p1', '제출자료', '등기부_갑_20261207.pdf'), F('p2', '제출자료', '매매계약서_갑_20180101.pdf'), F('o1', '제출자료/_나누기전', '스캔묶음.pdf'), F('k1', '제출자료', '초본_갑_20261201.pdf')];
M.SV = { autoTidy: [
  { kind: 'rename', id: 'r1', old: '20261207093011.pdf', name: '등기부_호계동 1-2 아파트 308-507_20261207.pdf' },
  { kind: 'split', orig: 'o1', name: '등기부_호계동 1-2 아파트 308-507_20261207 원본.pdf', parts: [{ id: 'p1', name: '등기부_갑_20261207.pdf' }, { id: 'p2', name: '매매계약서_갑_20180101.pdf' }] },
  { kind: 'photo', pdfId: 'k1', name: '초본_갑_20261201.pdf', src: [{ id: 's1', name: 'KakaoTalk_20261201_101010_01.jpg' }] }] };
vm.runInContext('SV = ' + JSON.stringify(M.SV), M);
t('② 옛 이름(이름 바뀜) → 지금 파일', find('제출자료/20261207093011.pdf') === 'r1');
t('② 나뉜 PDF 옛 이름 → 조각 후보(골라라)', find('등기부_호계동 1-2 아파트 308-507_20261207 원본.pdf') === 'many');
t('② 나뉜 PDF 조각 이름(묶음 1-2)으로 물어도 조각 후보', find('등기부_호계동 1-2 아파트 308-507_20261207 원본 (묶음 1-2).pdf') === 'many');
t('② 사진 이름 → 묶은 PDF', find('KakaoTalk_20261201_101010_01.jpg') === 'k1');
t('② 기록에도 없으면 없음', find('전혀없는파일.pdf') === null);
let fr = null; try { fr = M.caseProcNexFindFile_({ id: 'c' }, '20261207093011.pdf'); } catch (e) {}
t('② 따라간 까닭을 넥스에게 알림', !!(fr && fr.따라감 && /이름을 바꿈/.test(fr.따라감)));

// ③ 장부 질문 닫기
const QS = [{ path: 'doc:건축물대장_811 호계2차현대홈타운 1호.pdf.role', label: '서류 역할 — 건축물대장_811 호계2차현대홈타운 1호.pdf' }, { path: 'doc:건축물대장_811 호계2차현대홈타운 2호.pdf.role', label: '서류 역할 — 건축물대장_811 호계2차현대홈타운 2호.pdf' }, { path: 'i.debtAmount', label: '채무' }, { path: 'doc:등기부_서울 1902호.pdf.role', label: '서류 역할 — 등기부_서울 1902호.pdf' }];
const decided = [];
vm.runInContext('ledgerQuestions_ = function () { return QS; }; ledgerDecide_ = function (id, i) { DEC.push(i); return i.decision === "확인" && /2호/.test(i.path) ? { ok: false, error: "값이 없어 확인으로 닫지 못합니다" } : { ok: true, row: { label: i.path } }; };', Object.assign(M, { QS, DEC: decided }));
const fp = (q) => has('ledgerFindOpenPath_') ? M.ledgerFindOpenPath_('c', q) : 'NOFN';
t('③ 질문 이름 그대로(「서류 역할 — 파일」) → 그 칸', fp('서류 역할 — 건축물대장_811 호계2차현대홈타운 1호.pdf') === 'doc:건축물대장_811 호계2차현대홈타운 1호.pdf.role');
t('③ 잘린 경로(「…1902호.p」) → 그 칸', fp('doc:등기부_서울 1902호.p') === 'doc:등기부_서울 1902호.pdf.role');
t('③ 둘에 맞는 앞부분(「서류 역할 — 건축물대장_811」)은 닫지 않음', fp('서류 역할 — 건축물대장_811') === null);
t('③ 파일 이름만 → 서류 역할 칸', fp('건축물대장_811 호계2차현대홈타운 2호.pdf') === 'doc:건축물대장_811 호계2차현대홈타운 2호.pdf.role');
let cl = null; try { cl = M.ledgerCloseByLabel_('c', ['서류 역할 — 건축물대장_811 호계2차현대홈타운 1호.pdf', '서류 역할 — 건축물대장_811 호계2차현대홈타운 2호.pdf', '없는 질문'], 'done', '건축HUB 표제부', '넥스'); } catch (e) { cl = null; }
t('③ 묶어 닫기 — 닫은 1·값 없어 거절 1·못 찾음은 그대로', !!cl && cl.closed.length === 1 && cl.refused.length === 1 && decided.length === 2);
t('③ 질문 닫기 도구가 못 찾은 것을 장부에서 닫음', /ledgerCloseByLabel_\(/.test(live));
t('③ case_ledger do=decide도 없는 경로면 열린 질문으로 찾음', /ledgerFindOpenPath_\(c\.id, dp\)/.test(led));

// ④ 가린 번호 든 설명 글
vm.runInContext('caseProcAiCheckBasis_ = function () { return { ok: true, why: "근거 서류 원문에 그 문구", file: "f" }; };', M);
const gate = (v, p) => { try { return M.ledgerNexGate_({ id: 'c' }, v, { kind: 'doc', file: 'f.pdf' }, p); } catch (e) { return { ok: false, why: 'ERR ' + e.message }; } };
t('④ 서류 역할 설명 글 속 가린 계좌 → 받음', gate('피상속인 농협 계좌(***-**-**3795) 발급일(2026-12-23) 현재 잔액증명서 — 보강 확인용', 'doc:농협잔액증명서.pdf.role').ok === true);
t('④ 값이 가린 주민번호 자체 → 막음', gate('710212-2******', 'seller0.regNo').ok === false);
t('④ 서류 역할이라도 가린 번호뿐이면 막음', gate('***-**-**3795', 'doc:농협잔액증명서.pdf.role').ok === false);

// ⑤ 금융 시트 다시 쓰기 — 쓰다 끊겨도 「거래」 탭이 남고, 다음 번에 이어 써서 바꿔 끼우는지(가짜 시트)
{
  const FIN = process.argv[3] || path.join(GB, '..', 'gs-fin');
  const fr = fs.readFileSync(path.join(FIN, 'FinRun.js'), 'utf8').replace(/\r\n/g, '\n');
  const F2 = vm.createContext({ console, JSON, Object, Array, String, Math, Number, Date }); F2.globalThis = F2;
  vm.runInContext(chunk(fr, 'finWriteSheet_'), F2);
  const mkSS = () => {
    const ss = { sheets: [], killAt: -1, ins: 0 };
    const mkSh = (name) => { const sh = { name, rows: 0, getName: () => sh.name, setName: (n) => { if (ss.sheets.some((x) => x !== sh && x.name === n)) throw new Error('같은 이름 탭: ' + n); sh.name = n; }, getRange: (r, c, nr) => { const g = { setNumberFormat: () => g, setValues: (v) => { sh.rows = Math.max(sh.rows, r - 1 + v.length); return g; }, setFontWeight: () => g, setBackground: () => g, setHorizontalAlignment: () => g, getA1Notation: () => 'A1' }; return g; }, getRangeList: () => ({ setNumberFormat: () => {} }), setFrozenRows: () => {}, getLastRow: () => sh.rows }; return sh; };
    ss.getSheets = () => ss.sheets.slice();
    ss.getSheetByName = (n) => ss.sheets.filter((x) => x.name === n)[0] || null;
    ss.insertSheet = (n, i) => { if (ss.killAt >= 0 && ss.ins++ === ss.killAt) throw new Error('구글 6분 끊김(흉내)'); if (ss.getSheetByName(n)) throw new Error('같은 이름 탭: ' + n); const sh = mkSh(n); if (i == null) ss.sheets.push(sh); else ss.sheets.splice(i, 0, sh); return sh; };
    ss.deleteSheet = (sh) => { ss.sheets = ss.sheets.filter((x) => x !== sh); };
    ss.setActiveSheet = () => {}; ss.getUrl = () => 'https://docs.google.com/spreadsheets/d/S1/edit'; ss.getId = () => 'S1';
    ['여쭐 것', '계좌 목록', '거래', '겹쳐서 한 번만 센 줄', '확인할 것', '칸 대응표', '원본_농협_1111', '분석대상자'].forEach((n) => { const sh = mkSh(n); if (n === '거래') sh.rows = 100; ss.sheets.push(sh); });
    return ss;
  };
  let SS = mkSS(), harv = 0, clock = 0;
  Object.assign(F2, {
    SS, Utilities: { formatDate: () => '20261223' }, MimeType: { GOOGLE_SHEETS: 'g' },
    SpreadsheetApp: { openById: () => F2.SS, create: () => F2.SS },
    DriveApp: { getFileById: () => ({ moveTo: () => {} }) },
    FIN_OUT_PREFIX_: '금융거래_', FIN_LEDGER_HDR_: ['거래일자', '시간', '기관', '계좌', '입금', '출금', '잔액'], FIN_RV_KEY_COL_: '열쇠',
    finRvLoad_: () => ({ U: {} }), finRvHarvest_: () => { harv++; return true; }, finRvSave_: () => {},
    finAcctSummary_: (a) => ({ 기관: '농협', 계좌: a.n, 파일: [], 서식: [] }), finLedgerRows_: (m) => m.rows.map(() => ['', '', '', '', 0, 0, 0]),
    finLedgerHdrPaint_: () => {}, finSheetFitCols_: () => { clock += 100; }, finFormats_: () => [], finYmdShort_: (x) => x, finLink_: (u, l) => l, finHash32_: () => 'abcd1234',
  });
  F2.Date = Object.assign(function () { return new Date(); }, { now: () => clock });
  const m = { accts: [1, 2, 3].map((n) => ({ n, 끝4: String(n), 기관: '농협', 원본: [{ src: { name: 'f' + n }, 머리글: ['일자'], rows: [['1']] }] })), rows: [1, 2, 3].map(() => ({ g: {} })), dups: [], checks: [], newFormats: [] };
  const run = (opt) => { try { return F2.finWriteSheet_({ getFilesByType: () => ({ hasNext: () => true, next: () => ({ getName: () => '금융거래_갑_20261223', getId: () => 'S1', setName: () => {} }) }) }, '갑', m, opt); } catch (e) { return { err: e.message }; } };
  const names = () => F2.SS.getSheets().map((x) => x.name);
  // (가) 쓰다가 두 번째 탭(거래)에서 끊김 — 실제 시트 모양과 같음(구글 6분 흉내)
  F2.SS.killAt = 1; const r1 = run({ fp: 'abcd1234', deadline: 1e12 });
  t('⑤ 쓰다 끊겨도 옛 「거래」 탭이 남음(2단계·넥스 답 다시 셈이 됨)', !!r1.err && !!F2.SS.getSheetByName('거래') && F2.SS.getSheetByName('거래').rows > 1);
  t('⑤ 쓰다 끊겨도 첫 탭이 「_숫자」로 바뀌지 않음', !names().some((n) => /^_\d+$/.test(n)));
  // (나) 다음 번 — 시간이 모자라 몇 탭만 쓰고 멈춤
  F2.SS.killAt = -1; clock = 0; const r2 = run({ fp: 'abcd1234', deadline: 250 });
  t('⑤ 시간이 모자라면 「이어서」로 돌아오고 옛 탭 그대로', !!r2 && r2.more === true && !!F2.SS.getSheetByName('거래') && !!F2.SS.getSheetByName('여쭐 것'));
  // (다) 그다음 번 — 끝까지 써서 바꿔 끼움
  clock = 0; const r3 = run({ fp: 'abcd1234', deadline: 1e12 });
  const fin = names();
  t('⑤ 다 쓰면 새 탭으로 바꿔 끼움(「거래」·「계좌 목록」·원본 셋, ⏳ 없음)', !!r3 && !r3.more && !r3.err && fin.indexOf('거래') !== -1 && fin.indexOf('계좌 목록') !== -1 && fin.filter((n) => /^원본_/.test(n)).length === 3 && !fin.some((n) => /^⏳|^_\d+$/.test(n)));
  t('⑤ 바꿔 끼우기 전에 세무사님 ✎를 옛 거래 탭에서 거둠', harv >= 1);
}

// ⑥ 보고서 세부명칭 — 사건명 낱말과 같아도 통째로 사라지지 않음(12-21 「개별검토서_이의신청」 두 번 거절)
{
  const R = vm.createContext({ console, JSON, Object, Array, String, RegExp, Number }); R.globalThis = R;
  vm.runInContext(['REPORT_SFORM_LABELS_', 'REPORT_KINDS_', 'reportKindOf_', 'reportCleanDetail_', 'reportCanonName_'].map((n) => chunk(code, n)).join('\n'), R);
  const drop = ['김갑순', '김갑순_불복_이의신청', '이의신청'];
  const r1 = R.reportCanonName_({ kind: '개별검토서', detail: '이의신청', name: '개별검토서_이의신청.md', dropNames: drop });
  t('⑥ 사건명과 같은 세부명칭 「이의신청」도 저장됨', !!r1.ok && r1.name === '개별검토서_이의신청.md');
  const r2 = R.reportCanonName_({ kind: '개별검토서', detail: '김갑순 자경감면', dropNames: drop });
  t('⑥ 고객 이름은 여전히 빠짐(김갑순 자경감면 → 자경감면)', !!r2.ok && r2.name === '개별검토서_자경감면.md');
  const r3 = R.reportCanonName_({ kind: '개별검토서', detail: '김갑순', dropNames: drop });
  t('⑥ 고객 이름뿐이면 여전히 세부명칭을 물음', !r3.ok && !!r3.needDetail);
}

// ⑦ 묶음 값(필요경비 여러 줄) 근거 대조 — 「[object Object]」 판단 값으로 거절되지 않고 금액마다 원문과 맞댐
{
  const ai = rd('AiLead.js');
  const A = vm.createContext({ console, JSON, Object, Array, String, RegExp, Number, Math, isFinite }); A.globalThis = A;
  vm.runInContext(['caseProcAiValueForms_', 'caseProcAiHasWhole_', 'caseProcAiNorm_', 'caseProcAiCheckBasis_'].map((n) => chunk(ai, n)).join('\n'), A);
  vm.runInContext("CASEPROC_AI_LAST_ITEMS_ = {}; CP_SECURED_LOG_ = []; caseProcAiFindFile_ = function () { return { id: 'd1', name: '취득세 영수증.pdf', mimeType: 'application/pdf' }; }; tc_docText_ = function () { return '취득세 2,880,000원 교육세 288,000원 납부 영수증'; };", A);
  const v = { acq: [{ label: '취득세', amount: 2880000 }, { label: '교육세', amount: 288000 }] };
  const c1 = A.caseProcAiCheckBasis_({ id: 'c' }, v, { kind: 'doc', file: '취득세 영수증.pdf' }, 'a0.costs', 'c');
  t('⑦ 묶음 금액이 모두 원문에 있으면 받음', !!c1.ok);
  const c2 = A.caseProcAiCheckBasis_({ id: 'c' }, { acq: [{ label: '취득세', amount: 2880000 }, { label: '중개', amount: 1300000 }] }, { kind: 'doc', file: '취득세 영수증.pdf' }, 'a0.costs', 'c');
  t('⑦ 원문에 없는 금액은 그 금액을 짚어 알려 줌', !c2.ok && /1,300,000/.test(c2.why) && !/object Object/.test(c2.why));
}

// ⑧ 형식표가 틀린 파일(한컴 오피스가 올린 엑셀) — 이름 끝으로 엑셀로 알아봄(12-22 「친척 도움금액 정리.xlsx」 application/haansoftxlsx 못 읽음)
{
  const X = vm.createContext({ console, JSON, Object, String, RegExp }); X.globalThis = X;
  vm.runInContext(chunk(code, 'TC_EXT_MIME_') + '\n' + chunk(code, 'tcMimeFix_'), X);
  const fx = (n, m) => (X.tcMimeFix_ ? X.tcMimeFix_({ id: 'q', name: n, mimeType: m }) : { mimeType: m });
  t('⑧ 한컴 형식표 엑셀 → 엑셀로', /spreadsheetml/.test(fx('친척 도움금액 정리.xlsx', 'application/haansoftxlsx').mimeType));
  t('⑧ 형식표 없는(octet-stream) PDF → PDF로', fx('계약서.pdf', 'application/octet-stream').mimeType === 'application/pdf');
  t('⑧ 바른 형식표·구글 시트는 그대로', fx('a.xlsx', 'application/vnd.ms-excel').mimeType === 'application/vnd.ms-excel' && fx('a.xlsx', 'application/vnd.google-apps.spreadsheet').mimeType === 'application/vnd.google-apps.spreadsheet');
  t('⑧ 글 읽기가 맨 앞에서 형식표를 바로잡음', /function tc_docText_\(f\) \{[^]{0,400}f = tcMimeFix_\(f\)/.test(code));
}

// ⑨ 바깥 조회 실패 글에 열쇠가 실리지 않음(12-16·12-21 공시가격 조회 실패 글에 key= 값이 그대로 넥스에게 감)
t('⑨ 공시가격 조회 실패 글이 열쇠 값을 가림', /조회 API 호출\/응답 해석 실패: ' \+ String\(e && e\.message \|\| e\)\.replace\(\/\(\[\?&\]\(\?:key/.test(code));

console.log((bad ? '✗' : '✓') + ' GAS 전면 재검토 고침 점검: ' + ok + ' 통과 · ' + bad + ' 실패');
process.exit(bad ? 1 : 0);
