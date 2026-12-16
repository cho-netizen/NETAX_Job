// [2026-12-16] 넥스 서식 도구(office_form)·화면 일 대행(screen_action)·서식 흉내 막기 흉내 시험 — 진짜 서버 코드(NexForm.js·NexScreen.js·NexScreenGen.js)를 가짜 드라이브·시트로
//  돌리기: node tools/nex-forms-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const be = path.join(__dirname, '..', 'gs-backend');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const code = fs.readFileSync(path.join(be, 'Code.js'), 'utf8');
const labels = vm.runInNewContext(code.match(/const REPORT_SFORM_LABELS_ = (\[[^\n]*\]);/)[1]);
// 가짜 드라이브 폴더
function Folder(name) { this.name = name; this.files = []; this.folders = []; }
Folder.prototype.getFilesByName = function (n) { const a = this.files.filter((f) => f.name === n); let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
Folder.prototype.getFoldersByName = function (n) { const a = this.folders.filter((f) => f.name === n); let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
Folder.prototype.createFolder = function (n) { const f = new Folder(n); this.folders.push(f); return f; };
Folder.prototype.createFile = function (blob) { const f = { name: blob.name, content: blob.data, getId: () => 'f_' + blob.name, setContent(c) { this.content = c; }, getBlob() { const s = this; return { getDataAsString: () => s.content }; } }; this.files.push(f); return f; };
const caseFolder = new Folder('가상_증여_신고'), report = caseFolder.createFolder('보고서');
const logs = [], dispatched = [];
const ctx = {
  console, REPORT_SFORM_LABELS_: labels,
  Utilities: { newBlob: (d, t, n) => ({ data: d, name: n }), formatDate: () => '20261216-2300' },
  UrlFetchApp: { fetch: (u) => { if (/nex-buttons\.json/.test(u)) { ctx.__btnFetch = (ctx.__btnFetch || 0) + 1; const b = fs.readFileSync(path.join(be, '..', 'app', 'nex-buttons.json'), 'utf8'); return { getResponseCode: () => 200, getContentText: () => b }; } const n = decodeURIComponent(u.split('/').pop()); const p = path.join(be, 'templates', '보고서', n); return { getResponseCode: () => fs.existsSync(p) ? 200 : 404, getContentText: () => fs.readFileSync(p, 'utf8') }; } },
  handleGetReportTemplate: () => ({ found: false }), // 드라이브 판이 없으면 저장소 판
  akReadCase_: (id) => id === 'c1' ? { id: 'c1', 고객명: '홍길동', 사건명: '가상_증여', 고객ID: 'k1', 폴더ID: 'F1' } : null,
  eumAdmSignPrefill_: () => ({ success: true, name: '홍길동', addr: '경기도 안양시 동안구 경수대로610번길 39', phone: '010-1234-5678', birth: '1987-08-11', regNo: '870811-1******', agent: { phone: '032-342-9354', birth: '' } }),
  reportSaveTarget_: (c, spec) => ({ ok: true, folder: report, caseFolder, name: spec.kind + (spec.detail ? '_' + spec.detail : '') + '.md' }),
  reportFolderOf_: () => report,
  reportKindOf_: (x) => { const s = String(x || ''); return ['종합검토서', '개별검토서', '자문보고서', '경정청구서', '불복청구서', '수임계약서', '용역제안서', '위임장', '위임해지'].indexOf(s) >= 0 ? { code: 'x', label: s } : (labels.indexOf(s) >= 0 ? { code: 'sform', label: s } : null); },
  workAppendLog_: (b) => logs.push(b),
  caseProcAiMask_: (s) => String(s).replace(/(01[016789])\s*-?\s*\d{3,4}\s*-?\s*(\d{4})/g, '$1-****-$2'),
  MANAGE_APP_RPT_ADMIN_ACTIONS_: ['admin_list'], MANAGE_APP_MY_ADMIN_ACTIONS_: [],
  CacheService: { getScriptCache: () => ({ _m: (ctx.__cm = ctx.__cm || {}), get(k) { return this._m[k] == null ? null : this._m[k]; }, getAll(ks) { const o = {}; ks.forEach((k) => { if (this._m[k] != null) o[k] = this._m[k]; }); return o; }, putAll(o) { Object.assign(this._m, o); } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'X' }) },
  dispatchClientAction_: (body) => { dispatched.push(body); return { getContent: () => JSON.stringify({ success: true, echo: body.action }) }; }
};
vm.createContext(ctx);
['NexForm.js', 'NexTaxReturn.js', 'NexScreenGen.js', 'NexScreen.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(be, f), 'utf8'), ctx, { filename: f }));
const T = (i) => ctx.nxfNexTool_('c1', i);

// 서식 찾기
ok(ctx.nxfResolve_('연부연납신청서').form === '연부연납허가신청서', '연부연납신청서 → 연부연납허가신청서');
ok(ctx.nxfResolve_('연부연납 허가 신청서').form === '연부연납허가신청서', '띄어 쓴 이름');
ok(!!ctx.nxfResolve_('없는서식이름').error, '없는 서식은 오류');
labels.forEach((f) => ok(ctx.nxfResolve_(f).form === f, '서식 이름 그대로 찾기: ' + f));
ok(T({ do: 'list', q: '연부연납' }).서식.indexOf('연부연납허가신청서') >= 0, 'list q');
// get — 미리 채우기·작성 안내 떼기
const g = T({ do: 'get', form: '연부연납허가신청서' });
ok(g.양식 && /<!--\s*서식표/.test(g.양식), 'get 양식에 서식표 표시');
ok(g.양식.indexOf('작성 안내(화면·인쇄에는 안 보임)') < 0 && /작성 안내/.test(g.작성안내), '작성 안내는 따로');
ok(g.양식.indexOf('홍길동') >= 0 && g.양식.indexOf('870811-1******') >= 0 && g.양식.indexOf('경수대로610번길') >= 0, '고객 칸 미리 채움(등록번호는 가림)');
ok(g.양식.indexOf('⚠[확인필요: 고객 성명]') < 0, '채운 칸 ⚠ 지워짐');
ok(g.양식.length < 9000, 'get 양식 길이 ' + g.양식.length + '자(사건 도구 결과 한도 안)');
// save — 넥스가 값만 채운 글(가린 전화가 돌아옴)
let filled = g.양식.replace('| **⑧ 신고(고지납부)기한** |  |', '| **⑧ 신고(고지납부)기한** | 2026.12.31. |').replace('| **⑨ 총 납부세액** |  |', '| **⑨ 총 납부세액** | 55,188,150 |').split('010-1234-5678').join('010-****-5678');
const s1 = T({ do: 'save', form: '연부연납허가신청서', content: filled, detail: '홍길동' });
ok(s1.ok && s1.name === '연부연납허가신청서_홍길동.md', 'save 정식 이름 ' + (s1.name || s1.error));
const saved = report.files.find((f) => f.name === '연부연납허가신청서_홍길동.md');
ok(saved && saved.content.indexOf('55,188,150') >= 0, '값 들어감');
ok(saved && saved.content.indexOf('작성 안내(화면·인쇄에는 안 보임)') >= 0, '작성 안내 다시 붙음');
ok(saved && saved.content.indexOf('010-****-5678') < 0, '가린 전화 → 진짜로');
ok(logs.length === 1 && /연부연납허가신청서/.test(logs[0].text), '작업일지 한 줄');
// 덮어쓰지 않음·고치라 하셨을 때만
const s2 = T({ do: 'save', form: '연부연납허가신청서', content: filled, detail: '홍길동' });
ok(!!s2.error && /덮어쓰지 않았/.test(s2.error), '같은 이름 덮어쓰기 막음');
const s3 = T({ do: 'save', form: '연부연납허가신청서', content: filled.replace('55,188,150', '55,188,151'), detail: '홍길동', overwrite: true });
ok(s3.ok && saved.content.indexOf('55,188,151') >= 0, 'overwrite:true면 고침');
ok(report.folders.some((f) => f.name === '_이전판' && f.files.length === 1), '직전 판 _이전판');
// 칸 이름을 바꾸면 거절·새 글 지으면 거절
const bad = filled.replace('**⑨ 총 납부세액**', '**총세액**');
ok(/칸 이름·제목이 바뀌었거나/.test(T({ do: 'save', form: '연부연납허가신청서', content: bad, detail: '김영희' }).error || ''), '칸 이름 바꾼 글 거절');
ok(/서식표 표시/.test(T({ do: 'save', form: '연부연납허가신청서', content: '# 연부연납허가신청서 (작성용 초안)\n| 회차 | 금액 |', detail: '김영희' }).error || ''), '지어낸 글 거절');
ok(!!ctx.nxfNexTool_('', { do: 'get', form: '연부연납허가신청서' }).error, '사건 없으면 오류');
// 모든 서식 get → 그대로 save 통과(뼈대 대조가 원본 양식에서 헛걸리지 않는지)
// 국세 신고서 본체 3장은 저장된 계산이 있어야 채움 — tools/tax-return-check.js에서 따로 본다
const plain = labels.filter((f) => !ctx.txrIsForm_(f));
ok(plain.length === labels.length - 3, '신고서 본체 3장');
let allOk = 0;
plain.forEach((f) => { const gg = T({ do: 'get', form: f }); if (!gg.양식) { ok(false, 'get 실패 ' + f + ' ' + gg.error); return; } const r = T({ do: 'save', form: f, content: gg.양식, detail: '시험' }); if (r.ok) allOk++; else ok(false, '양식 그대로 저장 거절 ' + f + ': ' + r.error); });
ok(allOk === plain.length, '서식 ' + plain.length + '장 모두 get→save 통과 ' + allOk);
// [2026-12-17] 법정서식 전부 md(원본 PDF를 옮긴 서식) — 빈 값 칸·고객 성명 칸을 채워 저장해도 받아 주는지(칸 이름은 그대로)
{
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, 'sform-pdf', 'catalog.json'), 'utf8'));
  ok(cat.every((c) => labels.indexOf(c.label) !== -1), '법정서식 ' + cat.length + '장 모두 서버 목록에');
  let filledOk = 0, tried = 0;
  cat.filter((c, i) => i % 15 === 0).forEach((c) => {
    const gg = T({ do: 'get', form: c.label }); if (!gg.양식) return;
    let n = 0; const body = gg.양식.split('\n').map((l) => { if (n < 3 && /^\|/.test(l) && /\|\s+\|/.test(l) && !/%\d/.test(l)) { n++; return l.replace(/\|\s+\|/, '| 시험값 |'); } return l; }).join('\n').split('⚠[확인필요: 고객 성명]').join('홍길동');
    tried++; const r = T({ do: 'save', form: c.label, content: body, detail: '채움시험' }); if (r && !r.error) filledOk++; else ok(false, '채워 저장 거절 ' + c.label + ' ' + (r && r.error));
  });
  ok(filledOk === tried && tried > 20, '법정서식 ' + tried + '장 값 채워 저장 통과 ' + filledOk);
}
ok(/저장된 증여세 계산이 없습니다/.test(T({ do: 'get', form: '증여세과세표준신고서' }).error || ''), '계산 저장 없으면 신고서 금액을 짓지 않고 거절');
// 서식 흉내 막기
// [2026-12-17] 신고서 본체도 md 서식 — PDF가 아니라 office_form do=make, 목록에 없는 서식은 「없다」
ok(/do=make/.test(ctx.nxfGate_('증여세신고서.md', '# 증여세 과세표준신고 (작성용 초안)') || '') && !/print_pdf\{/.test(ctx.nxfGate_('증여세신고서.md', '# 증여세') || ''), '증여세신고서.md → office_form do=make 안내(PDF 아님)');
ok(/없습니다/.test(ctx.nxfGate_('취득세신고서.md', '# 취득세 신고서 초안') || '') && ctx.nxfResolve_('취득세신고서').none === true, '없는 서식은 「없다」고 하고 멈춤');
ok(/연부연납허가신청서/.test(ctx.nxfGate_('연부연납신청서.md', '# 초안') || ''), '연부연납신청서.md → office_form 길 안내');
ok(/office_form do=save/.test(ctx.nxfGate_('연부연납허가신청서.md', g.양식) || ''), '양식 채운 글을 저장 도구로 → office_form으로');
ok(!ctx.nxfGate_('종합검토서.md', '# 종합검토서') && !ctx.nxfGate_('개별검토서_증여건_검토.md', 'x') && !ctx.nxfGate_('경정청구서.md', 'x') && !ctx.nxfGate_('서류목록.md', 'x') && !ctx.nxfGate_('수임계약서_세무조사.md', 'x'), '보고서·글은 그대로');
ok(!!ctx.nxfGate_('양도소득세과세표준신고서.md', 'x') && !!ctx.nxfGate_('상담확인서.md', 'x'), '다른 서식 이름도 막음');

// 화면 일 대행
const f1 = ctx.nexScreenRun_({ find: '진행판 일정' }, '');
ok(f1.result && f1.result.입구.some((r) => r.입구 === 'bkcal_make'), 'find 진행판 일정 → bkcal_make');
const r1 = ctx.nexScreenRun_({ action: 'bkcal_make', payload: { year: 2027 } }, 'c1');
ok(r1.result && r1.result.echo === 'bkcal_make' && dispatched.slice(-1)[0].year === 2027, '넥스가 바로 — 같은 입구로');
const r2 = ctx.nexScreenRun_({ action: 'client_send_sms', payload: { id: 'k1', message: '안녕하세요' }, why: '서류 요청' }, '');
ok(r2.card && r2.card.gasAction === 'client_send_sms' && r2.card.type === 'confirm_action' && dispatched.slice(-1)[0].action !== 'client_send_sms', '문자는 카드만(실행 안 함)');
ok(/세무사님만/.test(String(ctx.nexScreenRun_({ action: 'key_set', payload: {} }).error) + '보안') && /보안/.test(ctx.nexScreenRun_({ action: 'key_set' }).error), '열쇠는 거절');
ok(!!ctx.nexScreenRun_({ action: 'place_save' }).error, '화면 안 일은 거절');
ok(!!ctx.nexScreenRun_({ action: 'no_such' }).error, '없는 입구 거절');
const r3 = ctx.nexScreenRun_({ action: 'eum_admin', payload: { op: 'rooms' } }, '');
ok(r3.result && r3.result.echo === 'eum_admin', '이음챗 방 목록은 바로');
const r4 = ctx.nexScreenRun_({ action: 'eum_admin', payload: { op: 'reply', pid: 'p', text: 'x' } }, '');
ok(!!r4.card, '이음챗 보내기는 카드');
const r5 = ctx.nexScreenRun_({ action: 'tax_gap_from_case', payload: { note: 'x' } }, 'c1');
ok(dispatched.slice(-1)[0].caseId === 'c1', '사건 대화면 caseId 채움');
ok(Object.keys(ctx.NEX_SCREEN_GEN_).every((a) => ctx.NEX_SCREEN_ACTS_[a]), '화면 입구 ' + Object.keys(ctx.NEX_SCREEN_GEN_).length + '개 모두 갈래');
const kinds = {}; Object.keys(ctx.NEX_SCREEN_ACTS_).forEach((a) => { const k = ctx.NEX_SCREEN_ACTS_[a][0]; kinds[k] = (kinds[k] || 0) + 1; });
console.log('갈래', JSON.stringify(kinds));
// [12-16 「권커푸배」] 표에 없는 새 입구도 저절로 넥스 길 · 화면 단추 대장으로 단추 누르기
ctx.NEX_SCREEN_GEN_.zz_new_save = { f: ['bookkeep'], k: ['id'] }; ctx.NEX_SCREEN_GEN_.zz_list_things = { f: ['bookkeep'], k: [] };
const a1 = ctx.nexScreenRun_({ action: 'zz_new_save', payload: { id: 1 } }, '');
ok(a1.card && a1.card.gasAction === 'zz_new_save', '표에 없는 새 쓰기 입구 → 저절로 [실행] 카드');
const a2 = ctx.nexScreenRun_({ action: 'zz_list_things' }, '');
ok(a2.result && a2.result.echo === 'zz_list_things', '표에 없는 새 조회 입구 → 저절로 바로');
delete ctx.NEX_SCREEN_GEN_.zz_new_save; delete ctx.NEX_SCREEN_GEN_.zz_list_things;
const fb = ctx.nexScreenRun_({ find: '인쇄용 PDF' }, '');
ok(fb.result.단추.some((b) => b.단추 === 'btn:reportwriter|#dlPrintPdf'), 'find에 화면 단추(인쇄용 PDF) 나옴');
const fc = ctx.nexScreenRun_({ find: '부동산 주식등' }, '');
ok(fc.result.찾은단추 >= 0, 'find 단추 낱말 여럿');
const ft = ctx.nexScreenRun_({ find: '토지정보' }, '');
const tbtn = ft.result.단추.find((b) => /토지정보/.test(b.글자));
ok(!!tbtn && tbtn.화면 === 'taxcalc', '세액계산 화면 단추(토지정보)도 대장에 — 서버 입구 없이 화면이 하는 일');
const pr = ctx.nexScreenRun_({ action: tbtn.단추, payload: { fill: { 주소: '서울' } }, why: '토지정보 확인' }, 'c1');
ok(pr.card && pr.card.gasAction === 'client:press' && pr.card.payload.v === 'taxcalc' && pr.card.payload.caseId === 'c1' && pr.card.payload.fill.주소 === '서울', '단추 누르기 → [실행] 카드(화면·사건·채울 칸)');
const po = ctx.nexScreenRun_({ action: 'btn:settings|#stBtnGhToken' }, '');
ok(!!po.error && /보안/.test(po.error), '세무사님만 하실 단추(깃허브 열쇠) 거절');
ok(!!ctx.nexScreenRun_({ action: 'btn:없는|단추' }).error, '대장에 없는 단추 거절');
const before = ctx.__btnFetch; ctx.nexScreenRun_({ find: 'PDF' }, ''); ok(ctx.__btnFetch === before, '대장은 한 번 읽고 기억(다시 안 받음)');
const bl = JSON.parse(fs.readFileSync(path.join(be, '..', 'app', 'nex-buttons.json'), 'utf8')).b;
ok(bl.length > 1000 && bl.every((b) => b[0] && (b[2] || b[3])), '대장 ' + bl.length + '개 모두 이름·글자 있음');
console.log((fail ? '✗ ' : '✓ ') + '통과 ' + pass + ' / 실패 ' + fail);
process.exit(fail ? 1 : 0);
