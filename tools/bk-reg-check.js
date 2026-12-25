// 기장 대장 — 밤 사업자 상태·이음챗 사업자등록증/법인 등기부 → 대장 빈칸 잠정(gs-backend/Bookkeep.js) — node tools/bk-reg-check.js
// 글자는 법정 서식 칸 이름만 본뜬 가짜 값(실제 거래처 자료 아님). 시트·국세청·속성은 흉내
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (a === b) ok++; else { bad++; console.log('✗', n, '받음', a, '기대', b); } }
function sheet(rows) { // rows: 머리줄 포함 2차원
  return {
    data: rows,
    getLastRow() { return this.data.length; }, getLastColumn() { return this.data[0].length; },
    getRange(r, c, nr, nc) { const s = this; nr = nr || 1; nc = nc || 1; return {
      getDisplayValues() { const o = []; for (let i = 0; i < nr; i++) { const row = s.data[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] == null ? '' : String(row[c - 1 + j]))); } return o; },
      setNumberFormat() { return this; },
      setValues(v) { v.forEach((row, i) => { s.data[r - 1 + i] = s.data[r - 1 + i] || []; row.forEach((x, j) => { s.data[r - 1 + i][c - 1 + j] = x; }); }); return this; },
      setValue(x) { s.data[r - 1] = s.data[r - 1] || []; s.data[r - 1][c - 1] = x; return this; } }; }
  };
}
const props = { BK_SHEET_ID: 'x' }, notices = [];
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  Utilities: { formatDate: () => '2026-12-04' },
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), awNoticeAdd_: (k, t, c, key) => { notices.push({ k, t, key }); return true; },
  console
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/Bookkeep.js'), 'utf8'), ctx);
const KEYS = vm.runInContext('BK_KEYS_', ctx), HEAD = vm.runInContext('BK_HEAD_', ctx);
const row = o => KEYS.map(k => o[k] || '');
function makeBook(list) { const sh = sheet([HEAD].concat(list.map(row))); const b = { sh }; ctx.bk_book_ = () => b; return b; }
const col = k => KEYS.indexOf(k);

// 1 사업자등록증(개인) 읽기 — 칸 이름 사이에 띄어쓰기·줄바꿈이 섞여도
const reg1 = '사 업 자 등 록 증\n( 일반과세자 )\n등록번호 : 123-45-67890\n상 호 : 가나 상사\n성 명 : 홍길동\n개 업 연 월 일 : 2020 년 03 월 02 일\n생 년 월 일 : 1970 년 01 월 01 일\n사업장 소재지 : 서울특별시 중구 세종대로 1, 2층\n사업의 종류 : 업태 도매 및 소매업 종목 문구\n발 급 사 유 : 신규\n공동사업자 :\n사업자 단위 과세 적용사업자 여부 : 여( ) 부( √ )\n전자세금계산서 전용 전자우편주소 :\n2020 년 03 월 05 일\n중부세무서장';
let p = ctx.bk_regParse_(reg1);
eq('1 종류', p.kind, '사업자등록증'); eq('1 번호', p.fields.bno, '123-45-67890'); eq('1 상호', p.fields.name, '가나 상사'); eq('1 대표', p.fields.ceo, '홍길동');
eq('1 개업일', p.fields.openDate, '2020-03-02'); eq('1 주소', p.fields.addr, '서울특별시 중구 세종대로 1, 2층'); eq('1 업태', p.fields.bizType, '도매 및 소매업'); eq('1 종목', p.fields.bizItem, '문구');
eq('1 과세유형', p.fields.vatType, '일반과세자'); eq('1 개인', p.fields.entity, '개인사업자');
// 2 사업자등록증(법인) — 법인등록번호가 등록번호로 섞이지 않음
const reg2 = '사업자등록증\n(법인사업자)\n등록번호 : 220-81-12345\n법인명(단체명) : 주식회사 다라\n대 표 자 : 김대표\n개 업 연 월 일 : 2021 년 7 월 1 일\n법인등록번호 : 110111-0012345\n사업장 소재지 : 서울특별시 강남구 테헤란로 2\n본 점 소 재 지 : 서울특별시 강남구 테헤란로 2\n사업의 종류 : 업태 서비스 종목 소프트웨어 개발\n발 급 사 유 : 신규';
p = ctx.bk_regParse_(reg2);
eq('2 번호', p.fields.bno, '220-81-12345'); eq('2 법인명', p.fields.name, '주식회사 다라'); eq('2 대표', p.fields.ceo, '김대표'); eq('2 법인번호', p.fields._corp, '110111-0012345');
eq('2 개인 아님', p.fields.entity, undefined); eq('2 과세유형 안 채움', p.fields.vatType, undefined); eq('2 종목', p.fields.bizItem, '소프트웨어 개발');
// 3 사업자등록증명(민원 증명)·신청서는 사업자등록증이 아님
eq('3 증명 아님', ctx.bk_regParse_('사업자등록증명 등록번호 123-45-67890 상호 가나').kind, '');
eq('3 신청서 아님', ctx.bk_regParse_('사업자등록신청서 사업자등록증 발급').kind, '');
// 4 법인 등기부
const reg4 = '등기사항전부증명서(현재 유효사항)\n- 법인 -\n등기번호 012345\n등록번호 110111-0054321\n상 호 주식회사 마바 2021.07.01 변경 2021.07.05 등기\n본 점 서울특별시 강남구 테헤란로 3 2021.07.01 등기\n공고방법 서울시내에서 발행하는 일간 매일경제신문에 게재한다.\n1주의 금액 금 5,000 원\n발행할 주식의 총수 100,000 주\n발행주식의 총수와 그 종류 및 각각의 수 발행주식의 총수 10,000 주 보통주식 10,000 주\n자본금의 액 금 50,000,000 원\n목 적 1. 소프트웨어 개발업\n임원에 관한 사항\n사내이사 김대표\n회사성립연월일 2021 년 07 월 01 일\n등기기록의 개설 사유 및 연월일 설립';
p = ctx.bk_regParse_(reg4);
eq('4 종류', p.kind, '법인등기부'); eq('4 상호', p.fields.name, '주식회사 마바'); eq('4 법인 종류', p.fields.corpType, '주식회사'); eq('4 영리', p.fields.entity, '영리법인');
eq('4 설립일', p.fields.openDate, '2021-07-01'); eq('4 자본금', p.fields.capital, '50000000'); eq('4 법인번호', p.fields._corp, '110111-0054321'); eq('4 본점', p.fields._hq, '서울특별시 강남구 테헤란로 3');
eq('4 상관없는 글', ctx.bk_regParse_('통장 거래내역 입금 출금').kind, '');
// 5 대장 빈칸만 채움·메모 잠정 — 세무사님이 적으신 상호는 그대로
let book = makeBook([{ id: 'B-0001', clientId: 'C1', name: '가나상사(세무사님 적음)', status: '진행' }]);
let r = ctx.bk_regApply_(book, 'C1', ctx.bk_regParse_(reg1), '등록증.jpg');
const r1 = book.sh.data[1];
eq('5 상호 그대로', r1[col('name')], '가나상사(세무사님 적음)'); eq('5 번호 채움', r1[col('bno')], '123-45-67890'); eq('5 개업일', r1[col('openDate')], '2020-03-02');
eq('5 과세유형', r1[col('vatType')], '일반과세자'); eq('5 메모 잠정', /^\[잠정 2026-12-04 이음챗 사업자등록증에서 채움: 대표자·사업자등록번호/.test(r1[col('memo')]), true);
eq('5 고친 이', r1[col('updatedBy')], 'GAS(이음챗 사업자등록증)'); eq('5 알림 글', /대장 빈칸을 이음챗 사업자등록증에서 미리 채움\(잠정\)/.test(r.note), true); eq('5 상호 안 채움', r.filled.indexOf('상호'), -1);
// 6 같은 서류 다시 — 빈칸이 없으니 바뀌는 것 없음
r = ctx.bk_regApply_(book, 'C1', ctx.bk_regParse_(reg1), '등록증.jpg'); eq('6 다시 채운 칸 없음', r.filled.length, 0); eq('6 알림 없음', r.note, '');
// 7 번호가 대장과 다르면 아무것도 안 채움
book = makeBook([{ id: 'B-0002', clientId: 'C2', name: '을', bno: '999-99-99999', status: '진행' }]);
r = ctx.bk_regApply_(book, 'C2', ctx.bk_regParse_(reg1), 'x.pdf');
eq('7 안 채움', book.sh.data[1][col('ceo')], ''); eq('7 다름 알림', /사업자등록번호 123-45-67890가 대장 999-99-99999와 다름/.test(r.note), true);
// 8 다른 거래처에 같은 번호 — 안 채움
book = makeBook([{ id: 'B-0003', clientId: 'C3', name: '병', status: '진행' }, { id: 'B-0004', clientId: 'C4', name: '정', bno: '123-45-67890', status: '진행' }]);
r = ctx.bk_regApply_(book, 'C3', ctx.bk_regParse_(reg1), 'x.pdf'); eq('8 겹침 안 채움', book.sh.data[1][col('bno')], ''); eq('8 겹침 알림', /다른 거래처에 있음/.test(r.note), true);
// 9 대장에 없는 고객 — 아무 일 없음
r = ctx.bk_regApply_(book, 'C9', ctx.bk_regParse_(reg1), 'x.pdf'); eq('9 없음', r.note, '');
// 10 법인 등기부로 법인 줄 채움
book = makeBook([{ id: 'B-0005', clientId: 'C5', name: '', status: '진행' }]);
r = ctx.bk_regApply_(book, 'C5', ctx.bk_regParse_(reg4), '등기부.pdf');
eq('10 상호', book.sh.data[1][col('name')], '주식회사 마바'); eq('10 법인 종류', book.sh.data[1][col('corpType')], '주식회사'); eq('10 자본금', book.sh.data[1][col('capital')], '50000000');
eq('10 메모 법인번호', /읽은 것 법인등록번호 110111-0054321, 본점 서울특별시 강남구 테헤란로 3/.test(book.sh.data[1][col('memo')]), true);

// 11 밤 사업자 상태 — 바뀜·처음 휴업·과세유형 어긋남만 알림, 칸에 적음
book = makeBook([
  { id: 'B-0010', name: '갑', bno: '111-11-11111', status: '진행', vatType: '일반과세자', ntsStatus: '계속사업자 · 부가가치세 일반과세자 (2026-12-03)' },
  { id: 'B-0011', name: '을', bno: '222-22-22222', status: '진행', vatType: '일반과세자', ntsStatus: '' },
  { id: 'B-0012', name: '병', bno: '333-33-33333', status: '진행', vatType: '일반과세자', ntsStatus: '계속사업자 · 부가가치세 일반과세자 (2026-12-03)' },
  { id: 'B-0013', name: '정', bno: '444-44-44444', status: '해임', ntsStatus: '' },
  { id: 'B-0014', name: '무', bno: '', status: '진행' }
]);
let asked = [];
ctx.toolLookupBusinessStatus = list => { asked = list; return { data: [
  { b_no: '1111111111', b_stt: '휴업자', tax_type: '부가가치세 일반과세자' },
  { b_no: '2222222222', b_stt: '계속사업자', tax_type: '부가가치세 간이과세자' },
  { b_no: '3333333333', b_stt: '계속사업자', tax_type: '부가가치세 일반과세자' }] }; };
notices.length = 0;
r = ctx.bk_nightStatus_();
eq('11 물어본 수(해임·번호 없음 뺌)', asked.length, 3); eq('11 읽음', r.read, 3);
eq('11 갑 칸', book.sh.data[1][col('ntsStatus')], '휴업자 · 부가가치세 일반과세자 (2026-12-04)');
eq('11 갑 바뀜 알림', notices.some(n => /갑\(B-0010\) 사업자 상태가 바뀜 — 「계속사업자 · 부가가치세 일반과세자」 → 「휴업자/.test(n.t)), true);
eq('11 을 과세유형 어긋남', notices.some(n => /을\(B-0011\) 과세유형이 다름 — 대장 「일반과세자」 · 국세청 「부가가치세 간이과세자」/.test(n.t)), true);
eq('11 병 알림 없음', notices.some(n => /병\(/.test(n.t)), false); eq('11 알림 수', notices.length, 2);
// 12 대장이 없으면 조용히
delete props.BK_SHEET_ID; eq('12 장부 없음', ctx.bk_nightStatus_().none, true); props.BK_SHEET_ID = 'x';
// 13 국세청 오류면 칸 안 고침
ctx.toolLookupBusinessStatus = () => ({ error: 'API 호출 실패' }); eq('13 오류', ctx.bk_nightStatus_().ok, false);
console.log(bad ? '실패 ' + bad + ' / 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
