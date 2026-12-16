// [2026-12-17] 국세 신고서 본체 md 서식(NexTaxReturn.js) 흉내 시험 — 진짜 서버 코드(NexForm.js·NexTaxReturn.js·TxrCodesGen.js)·진짜 엔진(manage/taxcalc-engine.html)·
//  진짜 원본 서식 출력 모듈(app/formprint/mappers.js)을 가짜 드라이브·사건으로 돌린다. 돌리기: node tools/tax-return-check.js
//  세무사님 원문(12-17): 「신고서 본체도 만들어라. 그리고 md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), be = path.join(root, 'gs-backend');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const code = fs.readFileSync(path.join(be, 'Code.js'), 'utf8');
const labels = vm.runInNewContext(code.match(/const REPORT_SFORM_LABELS_ = (\[[^\n]*\]);/)[1]);
let esrc = fs.readFileSync(path.join(be, 'manage', 'taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
const E = {}; new Function('window', esrc)(E);
const engine = (tool, i) => tool === 'calculate_gift_tax' ? E.calculateGiftTaxJS(i) : tool === 'calculate_inheritance_tax' ? E.calculateInheritanceTaxJS(i)
  : tool === 'calculate_transfer_tax_multi' ? E.calculateTransferTaxMultiJS(i.transactions, {}) : tool === 'calculate_transfer_tax' ? E.calculateTransferTaxSingleJS(i) : { error: 'x' };
// 가짜 드라이브
function Folder(name) { this.name = name; this.files = []; this.folders = []; }
Folder.prototype.getFilesByName = function (n) { const a = this.files.filter((f) => f.name === n); let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
Folder.prototype.getFoldersByName = function (n) { const a = this.folders.filter((f) => f.name === n); let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
Folder.prototype.createFolder = function (n) { const f = new Folder(n); this.folders.push(f); return f; };
Folder.prototype.createFile = function (blob) { const f = { name: blob.name, content: blob.data, getId: () => 'f_' + blob.name, setContent(c) { this.content = c; }, getBlob() { const s = this; return { getDataAsString: () => s.content }; } }; this.files.push(f); return f; };
const caseFolder = new Folder('홍길동_증여_신고'), report = caseFolder.createFolder('보고서');
// 사건 — 실사건과 같은 크기의 값: 증여 3억4,500만·기타친족·감정평가수수료 52만5천(경우(안)), 장부 계산(수수료 빠짐)
const giftIn = { giftAmount: 345000000, relation: '기타친족', isGenerationSkip: false, giftDate: '2026-09-01', isDoneeResident: true };
const giftIn2 = Object.assign({}, giftIn, { appraisalFeeAmount: 525000 });
const ihIn = { taxableEstateAmount: 2500000000, netFinancialAssets: 0, dateOfDeath: '2026-05-01', hasSpouse: true, childCount: 2, isDecedentResident: true };
const trTx = [{ transferPrice: 900000000, acquisitionPrice: 500000000, acquisitionDate: '2015-03-01', transferDate: '2026-06-01', assetType: 'house', assetLocation: '서울특별시 송파구 가상로 1', necessaryExpenses: 10000000, multiHouseCount: 2 }];
const cases = {
  c1: { id: 'c1', 고객명: '홍길동', 사건명: '홍길동_증여_신고', 세목: 'gift', 고객ID: 'k1', 폴더ID: 'F1', 세액계산결과: [
    { id: 'tc_1', 세목: '증여세', 구분: '장부 계산(서버)', 납세자: '홍길동', 최종세액: engine('calculate_gift_tax', giftIn).납부세액, 계산일: '2026-12-16', 저장값: { ledger: true, tax: 'gift', 납세자: '홍길동', inputs: giftIn } },
    { id: 'tc_2', 세목: '증여세', 구분: '경우(안) 장부 계산', 안: { 이름: '감정평가수수료 반영' }, 납세자: '홍길동', 최종세액: engine('calculate_gift_tax', giftIn2).납부세액, 계산일: '2026-12-16', 저장값: { scenario: true, inputs: giftIn2 } }
  ] },
  c2: { id: 'c2', 고객명: '홍길동', 사건명: '홍길동_상속_신고', 세목: 'inheritance', 고객ID: 'k1', 폴더ID: 'F2', 기준일: '2026-05-01', 세액계산결과: [
    { id: 'tc_3', 세목: '상속세', 구분: '장부 계산(서버)', 납세자: '홍길동', 저장값: { ledger: true, tax: 'inheritance', inputs: ihIn } } ] },
  c3: { id: 'c3', 고객명: '홍길동', 사건명: '홍길동_양도_신고', 세목: 'transfer', 고객ID: 'k1', 폴더ID: 'F3', 세액계산결과: [
    { id: 'tc_4', 세목: '양도소득세', 구분: '장부 계산(서버)', 납세자: '홍길동', 저장값: { ledger: true, 납세자: '홍길동', inputs: { transactions: trTx } } } ] },
  c4: { id: 'c4', 고객명: '김없음', 사건명: '김없음_증여', 세목: 'gift', 세액계산결과: [] }
};
const ledgers = {
  c1: { rows: { 'g.giftDoneeName': { v: '홍길동', state: '확정' }, 'g.giftDonorName': { v: '홍부모', state: '확정' }, 'g.giftDonorRegNo': { v: '550101-1******', state: '확정' }, 'g.giftDonorAddress': { v: '서울특별시 종로구 가상길 2', state: '추정' } } },
  c2: { rows: { 'i.deceasedName': { v: '홍아버지', state: '확정' }, 'i.heir0.name': { v: '홍길동', state: '확정' }, 'i.heir0.relation': { v: '자', state: '확정' } } },
  c3: { rows: {} }, c4: { rows: {} }
};
const logs = [];
const ctx = {
  console, REPORT_SFORM_LABELS_: labels, POA_OFFICE_: { name: '조종호', firm: '이음세무컨설팅', bizNo: '112-36-31504', addr: '경기도 안양시', qual: '세무사' },
  Utilities: { newBlob: (d, t, n) => ({ data: d, name: n }), formatDate: (d, z, f) => f === 'yyyy-MM-dd' ? '2026-12-17' : '20261217-1200' },
  UrlFetchApp: { fetch: (u) => {
    if (/formprint\/mappers\.js/.test(u)) { ctx.__mapFetch = (ctx.__mapFetch || 0) + 1; const b = fs.readFileSync(path.join(root, 'app', 'formprint', 'mappers.js'), 'utf8'); return { getResponseCode: () => 200, getContentText: () => b }; }
    const m = /templates\/[^/]+\/(.+)\.md$/.exec(decodeURIComponent(u)); if (m) { const p = path.join(be, 'templates', '보고서', m[1] + '.md'); return fs.existsSync(p) ? { getResponseCode: () => 200, getContentText: () => fs.readFileSync(p, 'utf8') } : { getResponseCode: () => 404, getContentText: () => '' }; }
    return { getResponseCode: () => 404, getContentText: () => '' }; } },
  handleGetReportTemplate: () => ({ found: false }),
  akReadCase_: (id) => cases[id] || null,
  ledgerLoad_: (id) => ledgers[id] || { rows: {} },
  eumAdmSignPrefill_: () => ({ success: true, name: '홍길동', addr: '경기도 안양시 동안구 경수대로610번길 39', phone: '010-1234-5678', birth: '1987-08-11', regNo: '870811-1******', agent: { name: '조종호', phone: '031-111-2222' } }),
  poaAgent_: () => ({ name: '조종호', bizNo: '112-36-31504', phone: '031-111-2222' }),
  getTaxAgentSettings_: () => ({ taxAgentMgmtNo: '' }),
  runUiEngineCalcTool_: engine,
  reportSaveTarget_: (c, spec) => ({ ok: true, folder: report, caseFolder, name: spec.kind + (spec.detail ? '_' + spec.detail : '') + '.md' }),
  reportFolderOf_: () => report,
  reportKindOf_: (x) => { const s = String(x || ''); return ['종합검토서', '개별검토서', '경정청구서'].indexOf(s) >= 0 ? { code: 'x' } : null; },
  workAppendLog_: (b) => logs.push(b),
  caseProcAiMask_: (s) => String(s).replace(/(01[016789])\s*-?\s*\d{3,4}\s*-?\s*(\d{4})/g, '$1-****-$2')
};
vm.createContext(ctx);
['NexForm.js', 'NexTaxReturn.js', 'TxrCodesGen.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(be, f), 'utf8'), ctx, { filename: f }));
const T = (cid, i) => ctx.nxfNexTool_(cid, i);

// 1) 양식·이름
['증여세과세표준신고서', '상속세과세표준신고서', '양도소득세과세표준신고서'].forEach((f) => {
  ok(labels.indexOf(f) >= 0, '서식 목록에 ' + f);
  const p = path.join(be, 'templates', '보고서', f + '.md');
  ok(fs.existsSync(p) && /<!--\s*서식표/.test(fs.readFileSync(p, 'utf8')), '양식 파일 ' + f);
});
ok(ctx.nxfResolve_('증여세신고서').form === '증여세과세표준신고서', '증여세신고서 → 증여세과세표준신고서');
ok(ctx.nxfResolve_('증여세 과세표준신고 및 자진납부계산서').form === '증여세과세표준신고서', '원본 서식 제목으로도');
ok(ctx.nxfResolve_('상속세신고서').form === '상속세과세표준신고서' && ctx.nxfResolve_('양도세신고서').form === '양도소득세과세표준신고서', '상속·양도 부르는 말');
ok(ctx.nxfResolve_('별지 제10호서식').form === '증여세과세표준신고서', '별지 제10호');
// 2) 없으면 없다
// [2026-12-17] 법정서식 전부 md 뒤로는 소득·법인·부가 서식도 있음 — 없는 보기는 지방세 신고서(만들지 않기로 정함, 10-02)
['취득세신고서', '재산세신고서', '등록면허세신고서'].forEach((f) => { const r = ctx.nxfResolve_(f); ok(r.none === true || /후보/.test(r.error || ''), f + ' — 없음/후보만(지어내지 않음): ' + JSON.stringify(r).slice(0, 80)); });
const g0 = ctx.nxfGate_('취득세신고서.md', '# 취득세 신고서 초안') || '';
ok(/md 서식은 넥스에 없습니다/.test(g0) && /멈춘다/.test(g0), '없는 신고서 흉내 글 → 「없다」 말씀드리고 멈춤');
ok(/do=make/.test(ctx.nxfGate_('증여세신고서.md', '# 증여세 신고서 초안') || ''), '증여세 신고서 흉내 글 → office_form do=make 안내');
ok(/없습니다/.test((T('c1', { do: 'get', form: '취득세신고서' }).error) || ''), 'office_form으로 없는 서식 → 없다');

// 3) 증여 — 계산 저장본이 둘이면 고르라고
const e1 = T('c1', { do: 'make', form: '증여세과세표준신고서' });
ok(/2개입니다/.test(e1.error || '') && (e1.계산저장본 || []).length === 2, '저장본 둘 → calcId로 고르라고: ' + (e1.error || '').slice(0, 60));
// get — 경우(안) 저장본(수수료 반영)
const g = T('c1', { do: 'get', form: '증여세과세표준신고서', calcId: 'tc_2' });
ok(g.신고서 && g.calcId === 'tc_2', 'get 신고서 ' + (g.error || ''));
const md = g.신고서 || '';
ok(md.indexOf('345,000,000') >= 0, '⑰ 증여재산가액 345,000,000');
ok(md.indexOf('55,188,150') >= 0, '㊿ 자진납부할 세액 55,188,150(실사건 크기 값)');
ok(md.indexOf('525,000') >= 0, '㉝ 감정평가수수료 525,000');
ok(md.indexOf('| 20% |') >= 0, '㉟ 세율 20%');
ok(md.indexOf('[√] 기한 내 신고') >= 0 && md.indexOf('[√] 거주자') >= 0, '체크 칸 기한 내 신고·거주자');
ok(md.indexOf('홍길동') >= 0 && md.indexOf('경수대로610번길') >= 0, '수증자 = 고객관리 값');
ok(md.indexOf('홍부모') >= 0 && md.indexOf('550101-1******') >= 0 && md.indexOf('종로구 가상길') >= 0, '증여자 = 장부 값');
ok(md.indexOf('조종호') >= 0 && md.indexOf('112-36-31504') >= 0, '세무대리인');
ok(md.indexOf('⚠[확인필요: ⑦]') >= 0, '⑦ 관계(기타친족이라 계산기가 못 정함) ⚠로 남김');
ok(md.indexOf('⚠[확인필요: 서명~관할 세무서 이름("세무서장" 앞)]') >= 0, '관할 세무서 ⚠');
ok(md.indexOf('⚠[확인필요: ⑫~전화번호(자택) (증여자)]') < 0 && md.indexOf('⚠[확인필요: ⑫~전화번호(휴대전화) (증여자)]') >= 0, '전화 두 칸 중 하나만 ⚠');
ok(md.indexOf('⚠[확인필요: ㊲]') < 0 && md.indexOf('⚠[확인필요: 51~') < 0, '금액 칸·안 쓰는 납부 줄은 ⚠ 없음');
ok(md.indexOf('⚠[확인필요: 53~납부방법 — 신고납부 납부 및 신청일]') >= 0, '신고납부 날짜 ⚠');
ok(md.indexOf('계산저장본: tc_2') >= 0, '계산저장본 표시');
ok(md.indexOf('2026') >= 0 && md.indexOf('12') >= 0, '신고일');
// 연부연납 금액을 주면 51·53이 나뉨
const gi = T('c1', { do: 'get', form: '증여세과세표준신고서', calcId: 'tc_2', installment: 50000000 });
ok((gi.신고서 || '').indexOf('50,000,000') >= 0 && (gi.신고서 || '').indexOf('5,188,150') >= 0, '연부연납 50,000,000 → 신고납부 5,188,150');
// save — ⚠ 칸만 채우면 저장, 금액을 바꾸면 거절
const filled = md.replace('⚠[확인필요: ⑦]', '조카').replace('⚠[확인필요: 서명~관할 세무서 이름("세무서장" 앞)]', '동안양');
const s1 = T('c1', { do: 'save', form: '증여세과세표준신고서', content: filled, detail: '홍길동' });
ok(s1.ok && s1.name === '증여세과세표준신고서_홍길동.md', 'save ' + (s1.name || s1.error));
const sv = report.files.find((f) => f.name === '증여세과세표준신고서_홍길동.md');
ok(sv && sv.content.indexOf('작성 안내(화면·인쇄에는 안 보임)') >= 0 && sv.content.indexOf('증여자의 ( 조카 )') >= 0, '저장 글(작성 안내 다시 붙음·관계 칸)');
const bad = filled.replace('55,188,150', '45,188,150');
ok(/금액 칸이 계산저장본/.test(T('c1', { do: 'save', form: '증여세과세표준신고서', content: bad, detail: '홍길동2' }).error || ''), '금액을 바꾼 글 거절');
ok(/계산저장본 표시가 없습니다/.test(T('c1', { do: 'save', form: '증여세과세표준신고서', content: filled.replace(/ · 계산저장본: [^)]*\)/, ''), detail: '홍길동3' }).error || ''), '계산저장본 표시 지운 글 거절');
// make — GAS가 바로 저장(장부 계산 저장본)
const m1 = T('c1', { do: 'make', form: '증여세과세표준신고서', calcId: 'tc_1', detail: '장부' });
ok(m1.ok && m1.calcId === 'tc_1', 'make 바로 저장 ' + (m1.error || ''));
const mv = report.files.find((f) => f.name === '증여세과세표준신고서_장부.md');
ok(mv && mv.content.indexOf(Number(cases.c1.세액계산결과[0].최종세액).toLocaleString('en-US')) >= 0, 'make 금액 = 장부 저장본 세액');
// 계산이 없으면 짓지 않음
ok(/저장된 증여세 계산이 없습니다/.test(T('c4', { do: 'make', form: '증여세과세표준신고서' }).error || ''), '계산 없으면 거절');
// 화면 입구
const sc = ctx.taxretMake_({ caseId: 'c1', form: '증여세과세표준신고서', list: true });
ok(sc.success && sc.계산저장본.length === 2, '화면 입구 목록');
const sc2 = ctx.taxretMake_({ caseId: 'c1', form: '증여세과세표준신고서', calcId: 'tc_2', detail: '화면' });
if (process.env.TXR_DUMP) { const f = report.files.find((x) => x.name === '증여세과세표준신고서_화면.md'); fs.writeFileSync(process.env.TXR_DUMP, JSON.stringify({ result: sc2, content: f ? f.content : '' })); } // 화면 시험 사본이 쓸 서버 답
ok(sc2.success && /증여세과세표준신고서_화면\.md/.test(sc2.name), '화면 입구 저장 ' + (sc2.error || ''));
ok(ctx.TAXRET_ACTIONS_.indexOf('taxret_make') >= 0, '입구 이름');

// 4) 상속
const h = T('c2', { do: 'get', form: '상속세과세표준신고서' });
const hm = h.신고서 || '';
ok(!!h.신고서, '상속 get ' + (h.error || ''));
const ih = engine('calculate_inheritance_tax', ihIn);
ok(hm.indexOf(Number(ih.납부세액).toLocaleString('en-US')) >= 0, '상속 ㊶ 납부할 세액 ' + ih.납부세액);
ok(hm.indexOf('홍아버지') >= 0 && hm.indexOf('피상속인의 ( 자 )') >= 0, '피상속인·관계(장부)');
ok(hm.indexOf('2026-05-01') >= 0 && hm.indexOf('[√] 기한 내 신고') >= 0, '상속개시일·신고구분');
ok(hm.indexOf('⚠[확인필요: ⑨]') >= 0, '피상속인 주민번호 모름 ⚠');

// 5) 양도
const t = T('c3', { do: 'get', form: '양도소득세과세표준신고서', filing: '예정신고' });
const tm = t.신고서 || '';
ok(!!t.신고서, '양도 get ' + (t.error || ''));
const tr = engine('calculate_transfer_tax_multi', { transactions: trTx });
ok(tm.indexOf(Number(tr.산출세액_합계).toLocaleString('en-US')) >= 0, '양도 ⑩ 산출세액 ' + tr.산출세액_합계);
ok(tm.indexOf('[√] 예정신고') >= 0 && tm.indexOf('[√] 내국인') < 0, '신고구분 체크(주민번호 가려져 내·외국인은 못 정함)');
ok(tm.indexOf('( 2026 년귀속)') >= 0, '귀속연도');
ok(md.indexOf('관할 세무서: ⚠') >= 0, '관할 세무서 줄');
ok(/\| 1 - 10 \|/.test(tm), '③ 세율구분 코드 1-10');
ok(tm.indexOf('⚠[확인필요: ②@성명]') >= 0, '양수인 모름 ⚠');
ok(ctx.__mapFetch === 1, '원본 서식 출력 모듈은 한 번만 받음(' + ctx.__mapFetch + ')');

// 6) 화면 코드 함수 = 화면 계산기와 같은 글
const tc = fs.readFileSync(path.join(be, 'manage', 'taxcalc.html'), 'utf8'), gen = fs.readFileSync(path.join(be, 'TxrCodesGen.js'), 'utf8');
['trRateClassCode1_', 'trAssetTypeCode1_', 'trHoldingYearsSimple_'].forEach((n) => { const i = tc.indexOf('function ' + n + '('); ok(i >= 0 && gen.indexOf(tc.slice(i, i + 300).split('\n')[0]) >= 0, n + ' 옮겨 적은 판이 화면과 같음(화면 조립을 다시 돌려야 함)'); });

console.log((fail ? '✗' : '✓') + ' 통과 ' + pass + ' / 실패 ' + fail);
process.exitCode = fail ? 1 : 0;
