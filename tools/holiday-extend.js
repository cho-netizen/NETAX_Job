#!/usr/bin/env node
// [2027-01-02 성능정비 08] 공휴일 표(조견표 1부-02) 늘리기 — 규정과 음력 달력으로 셈해 넣고, 월력요항이 나오면 맞춰 본다.
//  왜: 표가 2027년에서 끝나 2028년부터 설·추석에도 예약이 열리고 기한이 이르게 나왔다. 밤 점검(LongRun.js lrHolidayIssues_)과 올리기 전 검문(longrun-check.js)이 표가 모자라면 알린다.
//  돌리기: node tools/holiday-extend.js            — 지금 표와 셈을 견주기만(2024년~표 끝)
//          node tools/holiday-extend.js --to=2031   — 2031년까지 셈해 넣기(계산으로 넣은 해로 표시)
//          node tools/holiday-extend.js --ok=2028   — 2028년을 월력요항과 맞춰 봤음(계산 표시를 뗌. 다른 날이 있으면 표를 먼저 고칠 것)
//  넣은 뒤: node tools/build-app.js (HolidayDates.js도 같이 만들어짐)
//  근거: 관공서의 공휴일에 관한 규정 §2·§3, 공직선거법 §34(임기만료 선거일 — 공휴일이 바로 앞·뒷날이면 다음 주 수요일). 임시공휴일은 셈할 수 없다.
'use strict';
const fs = require('fs'), path = require('path');
const F = path.join(__dirname, '..', 'reftables', '1부-02.json');
const iso = (d) => d.toISOString().slice(0, 10), D = (s) => new Date(s + 'T00:00:00Z'), plus = (s, n) => iso(new Date(D(s).getTime() + n * 86400000));
const WD = ['일', '월', '화', '수', '목', '금', '토'], dow = (s) => D(s).getUTCDay();
const lunarFmt = new Intl.DateTimeFormat('en-u-ca-dangi', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
// 양력 해 y 안에서 음력 m월 d일인 날(윤달 제외)
function lunar(y, m, d) {
  for (let s = y + '-01-01'; s.slice(0, 4) === String(y); s = plus(s, 1)) {
    const p = {}; lunarFmt.formatToParts(D(s)).forEach((x) => { p[x.type] = x.value; });
    if (p.month === String(m) && p.day === String(d)) return s;
  }
  throw new Error(y + '년 음력 ' + m + '.' + d + '을 못 찾음');
}
// 공직선거법 §34 — [이름, 임기가 끝나는 날, 며칠 전부터]
const ELECT = { 2028: [['국회의원 선거일', '2028-05-29', 50]], 2030: [['대통령 선거일', '2030-06-03', 70], ['지방선거일', '2030-06-30', 30]] };
function compute(y) {
  const rows = [], add = (구분, 시작, 이름, 대체, 조) => rows.push({ 구분, 시작, 이름, 대체, 조 });
  add('1월 1일', y + '-01-01', '1월 1일', '', '제2조제3호');
  const seol = lunar(y, 1, 1), chu = lunar(y, 8, 15);
  [[-1, '설날 전날'], [0, '설날'], [1, '설날 다음 날']].forEach(([n, t]) => add('설날', plus(seol, n), t, '연휴', '제2조제4호'));
  add('국경일', y + '-03-01', '3·1절', '토일', '제2조제2호');
  if (y >= 2026) add('노동절', y + '-05-01', '노동절', '토일', '공휴일에 관한 법률 §2');
  add('어린이날', y + '-05-05', '어린이날', '토일', '제2조제7호');
  add('부처님 오신 날', lunar(y, 4, 8), '부처님 오신 날', '토일', '제2조제5호');
  add('현충일', y + '-06-06', '현충일', '', '제2조제8호');
  if (y >= 2026) add('국경일', y + '-07-17', '제헌절', '토일', '제2조제2호');
  add('국경일', y + '-08-15', '광복절', '토일', '제2조제2호');
  [[-1, '추석 전날'], [0, '추석'], [1, '추석 다음 날']].forEach(([n, t]) => add('추석', plus(chu, n), t, '연휴', '제2조제9호'));
  add('국경일', y + '-10-03', '개천절', '토일', '제2조제2호');
  add('국경일', y + '-10-09', '한글날', '토일', '제2조제2호');
  add('기독탄신일', y + '-12-25', '기독탄신일', '토일', '제2조제10호');
  (ELECT[y] || []).forEach(([이름, end, n]) => {
    let s = plus(end, -n); while (dow(s) !== 3) s = plus(s, 1);
    const near = (x) => rows.some((r) => r.시작 === x); if (near(s) || near(plus(s, -1)) || near(plus(s, 1))) s = plus(s, 7);
    add('선거일', s, 이름, '', '제2조제10호의2 · 공직선거법 §34');
  });
  const set = {}; rows.forEach((r) => { set[r.시작] = (set[r.시작] || 0) + 1; });
  const subs = [], done = {};
  rows.slice().sort((a, b) => (a.시작 < b.시작 ? -1 : a.시작 > b.시작 ? 1 : 0)).forEach((r) => {
    const w = dow(r.시작), hit = r.대체 && (w === 0 || (r.대체 === '토일' && w === 6) || (set[r.시작] > 1 && !done[r.시작]));
    if (!hit) return;
    if (set[r.시작] > 1) done[r.시작] = 1;
    // 연휴는 연휴가 끝난 다음부터
    let s = r.대체 === '연휴' ? plus(r.구분 === '설날' ? seol : chu, 2) : plus(r.시작, 1);
    while (dow(s) === 0 || dow(s) === 6 || set[s]) s = plus(s, 1);
    set[s] = 1; subs.push({ 구분: '대체공휴일', 시작: s, 이름: '대체공휴일(' + (r.대체 === '연휴' ? r.구분 : r.이름) + ')', 원인: r.시작 + '(' + WD[w] + ') ' + r.이름, 조: '제3조' });
  });
  return rows.concat(subs).sort((a, b) => (a.시작 < b.시작 ? -1 : a.시작 > b.시작 ? 1 : 0));
}
function diff(t, y) { // 표에만 있는 날(임시공휴일은 뺌) · 셈에만 있는 날
  const have = {}, mine = {}; t.행.filter((r) => String(r.시작).slice(0, 4) === String(y) && !/임시|선거/.test(r.구분 + JSON.stringify(r.값 || ''))).forEach((r) => { have[r.시작] = r; });
  compute(y).filter((r) => r.구분 !== '선거일').forEach((r) => { mine[r.시작] = r; });
  return { 표만: Object.keys(have).filter((d) => !mine[d]), 셈만: Object.keys(mine).filter((d) => !have[d]) };
}
module.exports = { compute, diff };
if (require.main === module) {
  const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? Number(a.split('=')[1]) : 0; };
  const t = JSON.parse(fs.readFileSync(F, 'utf8')), last = Number(t.행.map((r) => r.시작).sort().pop().slice(0, 4)), to = arg('to'), ok = arg('ok');
  for (let y = 2024; y <= last; y++) console.log(y, JSON.stringify(diff(t, y)));
  if (to > last) {
    for (let y = last + 1; y <= to; y++) compute(y).forEach((r) => {
      const w = dow(r.시작), 값 = { 요일: WD[w], 이름: r.이름 }; if (r.원인) 값.대체원인 = r.원인;
      t.행.push({ 구분: r.구분, 시작: r.시작, 끝: r.시작, 값, 조건: '국세기본법 §5①: 기한 끝날이 이 날이면 다음 날로 미룸' + (w === 0 || w === 6 ? '(' + WD[w] + '요일과 겹침)' : ''), 근거조문: (r.조.indexOf('제') === 0 ? '관공서의 공휴일에 관한 규정 ' : '') + r.조 + (r.조.indexOf('공휴일에 관한 법률') === -1 ? ' / 공휴일에 관한 법률 §2·§3' : ''), 서식칸: '해당 없음(기한·가산세 날수 계산용)', 출처: 'tools/holiday-extend.js(규정과 음력 달력으로 셈)', 확인: '계산 — 그해 월력요항(전해 6월 발표)과 아직 맞춰 보지 않음' });
    });
    t.계산해 = (t.계산해 || []).concat(Array.from({ length: to - last }, (_, i) => last + 1 + i));
    t.이름 = t.이름.replace(/~\d{4}\)/, '~' + to + ')');
  }
  if (ok) { t.계산해 = (t.계산해 || []).filter((y) => y !== ok); t.행.forEach((r) => { if (String(r.시작).slice(0, 4) === String(ok) && /^계산/.test(r.확인)) r.확인 = '계산한 값을 월력요항과 맞춰 봄(' + new Date().toISOString().slice(0, 10) + ')'; }); }
  if (to > last || ok) { fs.writeFileSync(F, JSON.stringify(t, null, 2)); console.log('적음 — 계산으로 넣은 해: ' + ((t.계산해 || []).join('·') || '없음')); }
}
