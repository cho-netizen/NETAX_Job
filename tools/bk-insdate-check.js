// 고용·산재 보수총액 신고일 — 바뀌기 전 해와 뒤 해 견줌(gs-backend/BookkeepCal.js) — node tools/bk-insdate-check.js
// 근거(법제처 원문, 2026-12-30 확인): 고용산재보험료징수법 법률 제21472호(2026.3.17. 공포, 2027.1.1. 시행) §16의10①·§48의2④·부칙 제2조, 옛 §16의10①
//  2026년 보수분까지 다음 해 3월 15일 → 2027년 보수부터 근로자는 매월 신고(다음 달 말일, 간이지급명세서가 대신하므로 줄 대신 알림 — 시행령 §19의7)
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } };
const ctx = { console }; vm.createContext(ctx);
['HolidayDates.js', 'BookkeepCal.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8'), ctx));
const NAME = '고용·산재 보수총액 신고', HI = '건강보험 보수총액 통보';
const run = (Y, o) => ctx.bkcal_rules_(Object.assign({ entity: '영리법인', vatType: '일반과세자', whtCycle: '매월', fiscalEnd: '12', staff: '2' }, o), Y);
const row = (Y, tax, o) => run(Y, o).items.filter(x => x.tax === tax).map(x => [x.period, x.raw, ctx.bkcal_roll_(x.raw).ymd]);
const note = (Y, o) => run(Y, o).notes.filter(n => /고용·산재 보수 신고/.test(n));

eq('2025년(토요일 → 월요일)', row(2025, NAME), [['2024년 보수', '2025-03-15', '2025-03-17']]);
eq('2026년(일요일 → 월요일)', row(2026, NAME), [['2025년 보수', '2026-03-15', '2026-03-16']]);
eq('2027년 — 부칙 제2조, 마지막', row(2027, NAME), [['2026년 보수', '2027-03-15', '2027-03-15']]);
[2028, 2029, 2030].forEach(Y => eq(Y + '년 — 없어짐', row(Y, NAME), []));
const b = Y => run(Y).items.find(x => x.tax === NAME).basis;
eq('2026년 근거는 옛 규정', /§16의10①\(전년도에 지급한 보수총액 등을 매년 3월 15일까지\)/.test(b(2026)), true);
eq('2027년 근거는 부칙', /부칙\(제21472호\) 제2조/.test(b(2027)), true);
eq('알림 2026 없음', note(2026).length, 0);
[2027, 2028].forEach(Y => { eq('알림 ' + Y, note(Y).length, 1); eq('알림 ' + Y + ' 기한은 다음 달 말일(시행령 §19의7)', /다음 달 말일\(일용은 다음 달 15일\)/.test(note(Y)[0]), true); });
eq('직원 없으면 줄·알림 없음', [row(2027, NAME, { staff: '0' }), note(2028, { staff: '0' })], [[], []]);
// 건강보험은 그대로(국민건강보험법 시행령 §35①, 2027.1.1. 시행판도 같음)
[2026, 2027, 2028].forEach(Y => eq('건강 ' + Y, row(Y, HI).map(x => x[1]), [Y + '-03-31']));
// 고용·산재 줄 말고는 해가 바뀌어도 줄 이름이 그대로
const names = Y => [...new Set(run(Y).items.map(x => x.tax))].filter(t => t !== NAME).sort();
eq('다른 줄 그대로', names(2028), names(2027));
console.log(bad ? '✗ ' + bad + '개 틀림, 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
