#!/usr/bin/env node
// [2026-12-16 양코 포섭] 옛 해 건물 기준시가(calculateBuildingStandardPriceByDateJS) 점검
//  ① 표 경로로 2026년을 셈하면 기존 2026 함수(calculateBuildingStandardPriceJS)와 모든 경우가 같아야 한다(표 옮김이 맞다는 증거)
//  ② 2001~2025 각 해 고시로 셈이 되고(2016 빼고), 2016은 [확인 필요] 알림
//  ③ 2000년 이전 취득 = 2001 고시 값 × 기준율(시행령 §164⑤), 1985 이전 취득은 「1985이전」 열
//  ④ 엔진의 BLDG_HIST_ 줄이 조견표 2부-08과 같은지(tools/build-bldg-hist.js --check)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'gs-backend', 'manage', 'taxcalc-engine.html'), 'utf8').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
const w = {}; new Function('window', src)(w);
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('✗ ' + msg); } };

// ①
const lands = [15000, 90000, 450000, 1500000, 4200000, 9500000, 30000000];
const yrs = [2026, 2020, 2010, 2000, 1990, 1980, 1976, 1970, 1960];
let same = 0, tot = 0;
for (const s of w.BUILDING_STRUCTURE_TABLE) for (const u of [1, 2, 29, 41, 48, 52]) for (const L of lands) for (const by of yrs) for (const tt of ['transfer', 'inheritance_gift']) {
  const a = w.calculateBuildingStandardPriceJS(s.name, u, L, by, 100, tt);
  const b = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2026-05-01', structureName: s.name, useNo: u, officialLandPricePerSqm: L, builtYear: by, floorAreaSqm: 100, taxType: tt, _viaTable: 1 });
  tot++; if ((a.error ? 'E' : a.건물기준시가) === (b.error ? 'E' : b.건물기준시가)) same++;
}
ok(same === tot, '2026 표 경로 ≠ 2026 함수: ' + (tot - same) + '/' + tot);

// ①-2 [2027-01-02] 2027.1.1. 이후는 2027 고시(국세청고시 제2026-40호) — 손셈 값과 맞대고, 표 경로와도 모든 경우가 같아야 한다
{
  const f = (s, u, L, by, tt, d, adj) => { const r = w.calculateBuildingStandardPriceJS(s, u, L, by, 100, tt || 'transfer', adj || [], d); return r.error || r['㎡당_금액']; };
  // 철근콘크리트 근생(41번 100) · 공시지가 650만원(27번 132) · 2017 신축(0.820): 890,000 × 1 × 1 × 1.32 × 0.82 = 963,336 → 963,000
  ok(f('철근콘크리트조', 41, 6500000, 2017, 'transfer', '2027-01-01') === 963000, '2027 근생 손셈 다름: ' + f('철근콘크리트조', 41, 6500000, 2017, 'transfer', '2027-01-01'));
  // 같은 건물 2026.12.31. 양도: 860,000 × 1 × 0.95 × 1.30 × 0.838 = 890,039.8 → 890,000
  ok(f('철근콘크리트조', 41, 6500000, 2017, 'transfer', '2026-12-31') === 890000, '2026 근생 손셈 다름: ' + f('철근콘크리트조', 41, 6500000, 2017, 'transfer', '2026-12-31'));
  // 시멘트벽돌조(93) 주택(2번 100) · 90,000원(5번 87) · 1987 신축(Ⅱ 0.100): 890,000 × 0.93 × 1 × 0.87 × 0.1 = 72,009.9 → 72,000
  ok(f('시멘트벽돌조', 2, 90000, 1987, 'transfer', '2027-06-01') === 72000, '2027 시멘트벽돌 손셈 다름: ' + f('시멘트벽돌조', 2, 90000, 1987, 'transfer', '2027-06-01'));
  // 상속: 조정률 4번(5층 이하 90) — 890,000 × 1.32 × 0.82 × 0.9 = 867,002.4 → 867,000
  ok(f('철근콘크리트조', 41, 6500000, 2017, 'inheritance_gift', '2027-03-01', [4]) === 867000, '2027 상속 조정률 손셈 다름: ' + f('철근콘크리트조', 41, 6500000, 2017, 'inheritance_gift', '2027-03-01', [4]));
  ok(f('철근콘크리트조', 41, 6500000, 2017, 'transfer', '2028-01-05') === 963000, '아직 고시가 없는 해는 가장 새 고시여야 함');
  let a2 = 0, t2 = 0;
  for (const s of w.BUILDING_STRUCTURE_TABLE) for (const u of [1, 2, 29, 41, 53]) for (const L of lands.concat([6500000, 7500000, 8500000])) for (const by of [2027, 2026, 2017, 1987, 1977, 1960]) {
    const a = w.calculateBuildingStandardPriceJS(s.name, u, L, by, 100, 'transfer', [], '2027-05-01'), b = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2027-05-01', structureName: s.name, useNo: u, officialLandPricePerSqm: L, builtYear: by, floorAreaSqm: 100, taxType: 'transfer', _viaTable: 1 });
    t2++; if (!a.error && a.건물기준시가 === b.건물기준시가) a2++;
  }
  ok(a2 === t2, '2027 표 경로 ≠ 2027 함수: ' + (t2 - a2) + '/' + t2);
  ok(w.listBuildingPriceTablesByYearJS(2027).신축가격기준액 === 890000, '2027 표 목록');
}

// ②
for (let y = 2001; y <= 2025; y++) {
  const r = w.calculateBuildingStandardPriceByDateJS({ baseDate: y + '-06-30', structureName: '철근콘크리트조', useNo: ((w.listBuildingPriceTablesByYearJS(y).용도 || []).find((x) => /단독주택/.test(x.대상)) || { 번호: 1 }).번호, officialLandPricePerSqm: 800000, builtYear: 1999, floorAreaSqm: 100 });
  if (y === 2016) { ok(!!r.error && /2016/.test(r.error), '2016은 [확인 필요] 알림이어야 함'); continue; }
  if (r.error && /여럿/.test(r.error)) { const t = w.listBuildingPriceTablesByYearJS(y); const u = t.용도.find((x) => /단독주택/.test(x.대상)); const r2 = w.calculateBuildingStandardPriceByDateJS({ baseDate: y + '-06-30', structureName: '철근콘크리트조', useNo: u.번호, officialLandPricePerSqm: 800000, builtYear: 1999, floorAreaSqm: 100 }); ok(!r2.error && r2.건물기준시가 > 0, y + '년 셈 안 됨: ' + r2.error); continue; }
  ok(!r.error && r.건물기준시가 > 0 && r.적용고시.indexOf(String(y)) === 0, y + '년 셈 안 됨: ' + (r.error || r.적용고시));
}
// 같은 건물은 해가 갈수록 잔가율이 줄어든다 — 2005 고시 잔가율 > 2015 고시 잔가율
{
  const a = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2005-03-01', structureName: '철근콘크리트조', useNo: 1, officialLandPricePerSqm: 800000, builtYear: 2000, floorAreaSqm: 100 });
  const b = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2015-03-01', structureName: '철근콘크리트조', useNo: 1, officialLandPricePerSqm: 800000, builtYear: 2000, floorAreaSqm: 100 });
  ok(!a.error && !b.error && a.입력값.경과연수별잔가율 > b.입력값.경과연수별잔가율, '잔가율이 해마다 줄지 않음');
}
// ③ 2001 고시 손셈: 400,000 × 100% × 100% × 위치지수 × 잔가율(1990 신축, Ⅰ그룹 50년·0.1) → ㎡당 1,000원 미만 버림 × 300㎡ × 기준율(Ⅰ 1990신축·1998취득)
{
  const r = w.calculateBuildingStandardPriceByDateJS({ baseDate: '1998-05-01', structureName: '철근콘크리트조', useKeyword: '단독주택, 아파트', officialLandPricePerSqm: 500000, builtYear: 1990, floorAreaSqm: 300 });
  const g01 = w.listBuildingPriceTablesByYearJS(2001).잔가율그룹.find((x) => x.그룹 === r.기준율.그룹); // 2001 고시 그 그룹 내용연수·최종잔가율
  const resid = Math.round(Math.max(g01.최종잔가율, 1 - (1 - g01.최종잔가율) * (2001 - 1990) / g01.내용연수) * 10000) / 10000;
  ok(!r.error && r.기준율 && r.기준율.취득연도 === '1998', '2000년 이전 기준율 못 씀: ' + (r.error || ''));
  if (!r.error) {
    const per = Math.floor(400000 * (r.입력값.위치지수 / 100) * resid / 1000) * 1000;
    ok(r.고시_2001년_기준시가 === per * 300, '2001 고시 손셈 다름: ' + r.고시_2001년_기준시가 + ' ≠ ' + per * 300);
    ok(r.건물기준시가 === Math.floor(Math.round(per * 300 * r.기준율.율 * 1e4) / 1e4), '기준율 곱 다름');
  }
  const r85 = w.calculateBuildingStandardPriceByDateJS({ baseDate: '1980-05-01', structureName: '시멘트블럭조', useKeyword: '단독주택, 아파트', officialLandPricePerSqm: 120000, builtYear: 1970, floorAreaSqm: 60 });
  ok(!r85.error && r85.기준율.취득연도 === '1985이전', '1984 이전 취득은 「1985이전」 열이어야 함');
}
// 화면 고르기 칸처럼 줄 전체 구조명·덧말 다른 구조명
{
  const r1 = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2004-04-30', structureName: '철근콘크리트조, 석조, P.C조, 목구조', useNo: 2, officialLandPricePerSqm: 350000, builtYear: 1995, floorAreaSqm: 100 });
  ok(!r1.error, '줄 전체 구조명 못 받음: ' + r1.error);
  const r2 = w.calculateBuildingStandardPriceByDateJS({ baseDate: '2026-04-30', structureName: '철골조 중 조립식패널(EPS패널)', useNo: 1, officialLandPricePerSqm: 350000, builtYear: 2010, floorAreaSqm: 100, _viaTable: 1 });
  ok(!r2.error, '덧말 다른 구조명 못 받음: ' + r2.error);
}
// ④
try { cp.execFileSync(process.execPath, [path.join(__dirname, 'build-bldg-hist.js'), '--check'], { stdio: 'pipe' }); ok(true, ''); }
catch (e) { ok(false, '엔진 BLDG_HIST_ 줄이 조견표 2부-08과 다름 — node tools/build-bldg-hist.js'); }

console.log((fail ? '✗ ' : '✓ ') + '건물 기준시가 연도별 점검 ' + (n - fail) + '/' + n + ' (2026 대조 ' + same + '/' + tot + ')');
process.exit(fail ? 1 : 0);
