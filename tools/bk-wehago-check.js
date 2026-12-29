// 기장 위하고 순서표·위하고 준비(gs-backend/BookkeepWehago.js) — node tools/bk-wehago-check.js
// 진행판 줄 이름은 BookkeepCal.js 규칙이 실제로 만드는 것을 그대로 씀. 시트는 흉내(가짜 값)
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (a === b) ok++; else { bad++; console.log('✗', n, '받음', a, '기대', b); } }
function sheet(rows) {
  return { data: rows, getLastRow() { return this.data.length; }, getLastColumn() { return this.data[0].length; },
    getRange(r, c, nr, nc) { const s = this; nr = nr || 1; nc = nc || 1; return {
      getDisplayValues() { const o = []; for (let i = 0; i < nr; i++) { const row = s.data[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] == null ? '' : String(row[c - 1 + j]))); } return o; },
      setNumberFormat() { return this; }, setFontWeight() { return this; }, setHorizontalAlignment() { return this; }, setBackground() { return this; },
      setValues(v) { v.forEach((row, i) => { s.data[r - 1 + i] = s.data[r - 1 + i] || []; row.forEach((x, j) => { s.data[r - 1 + i][c - 1 + j] = x; }); }); return this; } }; } };
}
const props = { BK_SHEET_ID: 'x' };
const ctx = { PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { formatDate: () => '2026-12-04' }, withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), console };
vm.createContext(ctx);
['Bookkeep.js', 'BookkeepCal.js', 'BookkeepWehago.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8'), ctx));
const R = (o, Y) => ctx.bkcal_rules_(o, Y).items.map(i => i.tax);

// 1 실제 규칙이 만드는 신고 이름 → 갈래
const indiv = R({ entity: '개인사업자', vatType: '일반과세자', whtCycle: '매월', staff: '2', incomeFiling: '복식부기·성실신고확인' }, 2027);
const kinds = {}; indiv.forEach(t => { kinds[t] = ctx.bkwh_kind_(t); });
eq('1 부가 확정', kinds['부가가치세 확정신고'], 'vat'); eq('1 예정고지 없음', kinds['부가가치세 예정고지 납부(고지서)'], '');
eq('1 원천세', kinds['원천세 신고·납부'], 'wht'); eq('1 지급명세서', kinds['지급명세서 제출(근로·퇴직·사업)'], 'ye');
eq('1 간이지급', kinds['간이지급명세서(근로)'], 'sim');
const incT = indiv.find(t => /^종합소득세 확정신고/.test(t)); eq('1 종소', ctx.bkwh_kind_(incT), 'inc');
eq('1 중간예납 없음', ctx.bkwh_kind_(indiv.find(t => /중간예납/.test(t)) || '종합소득세 중간예납(고지서)'), '');
const simple = R({ entity: '개인사업자', vatType: '간이과세자' }, 2027); eq('1 간이', ctx.bkwh_kind_(simple.find(t => /확정신고\(간이\)/.test(t))), 'vatS');
const corp = R({ entity: '영리법인', vatType: '일반과세자', fiscalEnd: '12' }, 2027);
eq('1 법인세', ctx.bkwh_kind_(corp.find(t => /^법인세 신고/.test(t))), 'corp'); eq('1 법인 예정신고', ctx.bkwh_kind_('부가가치세 예정신고'), 'vat');
eq('1 사업장현황', ctx.bkwh_kind_(R({ entity: '개인사업자', vatType: '면세사업자' }, 2027).find(t => /사업장현황/.test(t))), 'biz');
eq('1 일 더하기 줄 없음', ctx.bkwh_kind_('4대보험 취득 신고 — 홍길동'), '');
eq('1 해산 법인세는 있음', ctx.bkwh_kind_('법인세 신고(해산 사업연도)'), 'corp');

// 2 거래처 칸으로 거르기 — 성실신고·반기
const xInc = { tax: '종합소득세 확정신고(+개인지방소득세)' };
eq('2 성실 단계 있음', ctx.bkwh_steps_(xInc, { incomeFiling: '복식부기·성실신고확인' }).some(s => s.id === 'sincere'), true);
eq('2 성실 단계 없음', ctx.bkwh_steps_(xInc, { incomeFiling: '복식부기·외부조정' }).some(s => s.id === 'sincere'), false);
eq('2 반기 설정 단계', ctx.bkwh_steps_({ tax: '원천세 신고·납부(반기)' }, {}).some(s => s.id === 'cyc'), true);
eq('2 매월은 설정 단계 없음', ctx.bkwh_steps_({ tax: '원천세 신고·납부' }, { whtCycle: '매월' }).some(s => s.id === 'cyc'), false);
// 모든 갈래: 열쇠가 겹치지 않고 소문자·숫자
Object.keys(ctx.BKWH_FLOWS_).forEach(k => { const ids = ctx.BKWH_FLOWS_[k].map(s => s.id); eq('2 ' + k + ' 열쇠 겹침 없음', new Set(ids).size, ids.length); eq('2 ' + k + ' 열쇠 모양', ids.every(i => /^[a-z0-9]+$/.test(i)), true); eq('2 ' + k + ' 할 일 있음', ctx.BKWH_FLOWS_[k].every(s => s.step), true); });

// 3 위하고 준비
let rd = ctx.bkwh_readyList_({ kind: '기장', entity: '영리법인', staff: '3', whtCycle: '' });
eq('3 회사코드', rd.some(t => /위하고 회사코드/.test(t)), true); eq('3 결산월', rd.some(t => /결산월/.test(t)), true); eq('3 원천세 주기', rd.some(t => /직원 수 3명/.test(t)), true);
rd = ctx.bkwh_readyList_({ kind: '기장', entity: '개인사업자', wehagoCode: '1001', hometaxConsent: '2026-01-02', bizCard: '신한 1234', bizAccount: '국민 5678', staff: '0' });
eq('3 다 갖춤', rd.length, 0);
eq('3 조정만은 수임동의만', ctx.bkwh_readyList_({ kind: '조정만' }).length, 1);

// 4 단계 표시 → 진행판 칸·단계 「위하고 입력」
const KEYS = ctx.BK_KEYS_, HEAD = ctx.BK_HEAD_, CK = ctx.BKCAL_KEYS_, CH = ctx.BKCAL_HEAD_;
eq('4 진행판 끝 칸', CK.slice(-4).join(','), 'steps,close,amtBy,amtDoc'); eq('4 머리 칸 수', CH.length, CK.length);
const client = KEYS.map(k => ({ id: 'B-0001', name: '가나', entity: '개인사업자', incomeFiling: '복식부기·외부조정' }[k] || ''));
const board = sheet([CH, CK.map(k => ({ key: 'B-0001|부가가치세 확정신고|2027-1기(1~6월)', bid: 'B-0001', name: '가나', tax: '부가가치세 확정신고', period: '2027-1기(1~6월)', due: '2027-07-26', stage: '자료 받음' }[k] || ''))]);
const book = { sh: sheet([HEAD, client]), ss: { getSheetByName: n => n === '진행판' ? board : null } };
ctx.bk_book_ = () => book; ctx.bk_tab_ = (ss, name) => board;
let r = ctx.bkwh_step_({ key: 'B-0001|부가가치세 확정신고|2027-1기(1~6월)', id: 'push', on: true });
eq('4 저장', r.ok, true); eq('4 칸', r.steps, 'push:12-04'); eq('4 단계 바뀜', r.stage, '위하고 입력');
eq('4 순서표에 표시', r.flow.steps.find(s => s.id === 'push').done, '12-04');
r = ctx.bkwh_step_({ key: 'B-0001|부가가치세 확정신고|2027-1기(1~6월)', id: 'efile', on: true }); eq('4 둘째', r.steps, 'push:12-04,efile:12-04');
r = ctx.bkwh_step_({ key: 'B-0001|부가가치세 확정신고|2027-1기(1~6월)', id: 'push', on: false }); eq('4 지우기', r.steps, 'efile:12-04');
eq('4 없는 단계 막음', ctx.bkwh_step_({ key: 'B-0001|부가가치세 확정신고|2027-1기(1~6월)', id: 'sincere', on: true }).ok, false);
const l = ctx.bkcal_list_({}); eq('4 목록 단계 수', l.rows[0].flowN, ctx.BKWH_FLOWS_.vat.length);
// 5 고객센터 답변 알림
eq('5 종소 수정신고 알림', /정기신고서가 있어야 수정신고서/.test(ctx.bkwh_flowOf_(book, { key: 'k', bid: 'B-0001', tax: '종합소득세 확정신고(+개인지방소득세)', steps: '' }).notes.join(' ')), true);
eq('5 원천세 대표자 알림', /사업장가입자자격취득신고서/.test(ctx.bkwh_flowOf_(book, { key: 'k', bid: 'B-0001', tax: '원천세 신고·납부', steps: '' }).notes.join(' ')), true);
eq('5 부가세엔 없음', ctx.bkwh_flowOf_(book, { key: 'k', bid: 'B-0001', tax: '부가가치세 확정신고', steps: '' }).notes.length, 1);
console.log(bad ? '✗ ' + bad + '개 틀림, 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
