#!/usr/bin/env node
// [2026-12-16 양코 포섭] 옛 해 건물 기준시가 — 조견표 2부-08(국세청 건물 기준시가 고시 2001~2026, 2000.12.31. 이전 취득 기준율)을
//  계산 엔진(gs-backend/manage/taxcalc-engine.html)의 BLDG_HIST_ 묶음으로 옮긴다. 「전년과 같음」은 앞 해 값으로 풀어 넣는다.
//  세무사님(12-15) 「양코를 완벽하게 포섭하기 위해서는 양코의 계산구조를 정확하게 분석하여 … 넥스시스템의 세액계산 구조도 양코로 부터 배어서 반영할 것은 반영해야 한다」
//  — 양코는 2001.1.1. 전·옛 해 건물의 취득당시 기준시가를 그해 고시로 셈하는데 넥스 엔진은 2026 고시 한 해분만 있었다.
//  사용: node tools/build-bldg-hist.js        (엔진 파일의 BLDG_HIST_ 줄을 새로 씀, 바뀌면 "바뀜" 출력)
//        node tools/build-bldg-hist.js --check (바뀔 것이 있으면 종료 코드 1)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'reftables', '2부-08.json');
const ENGINE = path.join(ROOT, 'gs-backend', 'manage', 'taxcalc-engine.html');
const j = JSON.parse(fs.readFileSync(SRC, 'utf8'));

// "200,000원 이상~500,000원 미만" → 윗값(미만) 원. 끝 구간("5,000,000원 이상")은 Infinity(0으로 적음)
function upperOf(s) {
  const m = String(s).match(/([\d,]+)\s*원\s*미만/);
  return m ? Number(m[1].replace(/,/g, '')) : 0;
}
const short = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

const years = {};
let prev = null;
j.행.forEach((row) => {
  const v = row.값 || {};
  if (!v.신축가격기준액) return; // 0행 = 기준율 표
  const y = Number(String(v.시행일).slice(0, 4));
  const take = (k) => (Array.isArray(v[k]) || (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]) && k !== '잔가율') ? v[k] : null);
  const s = Array.isArray(v.구조지수) ? v.구조지수.map((x) => [short(x.구조, 80), x.지수]) : (prev && prev.s);
  const u = Array.isArray(v.용도지수) ? v.용도지수.map((x) => [x.번호, x.지수 == null ? null : x.지수, short(x.대상, 46)]) : (prev && prev.u);
  const l = Array.isArray(v.위치지수) ? v.위치지수.map((x) => [upperOf(x.구간), x.지수]) : (prev && prev.l);
  const gRaw = v.잔가율 && Array.isArray(v.잔가율.그룹) ? v.잔가율.그룹 : null;
  const g = gRaw ? gRaw.map((x) => [x.그룹, x.내용연수, x.최종잔가율, short(x.구조, 160)]) : (prev && prev.g);
  if (!s || !u || !l || !g) throw new Error(y + '년 고시 칸을 풀지 못함(앞 해에도 없음)');
  const o = { b: v.신축가격기준액, s, u, l, g };
  if (v.소득세법고시_신축가격기준액) o.bT = v.소득세법고시_신축가격기준액; // 양도(소득세법 고시)가 상증법 고시와 다른 해
  years[y] = o; prev = o;
  void take;
});
const r0 = j.행[0].값;
const rate = {};
Object.keys(r0.표).forEach((g) => { rate[g] = { life: r0.표[g].내용연수, t: r0.표[g].표_신축연도별_취득연도별 }; });

// 같은 배열은 앞 해를 가리키게(크기 줄이기)
const pool = { s: [], u: [], l: [], g: [] };
const out = {};
Object.keys(years).forEach((y) => {
  const o = years[y], c = { b: o.b };
  if (o.bT) c.bT = o.bT;
  ['s', 'u', 'l', 'g'].forEach((k) => {
    const key = JSON.stringify(o[k]);
    let i = pool[k].findIndex((x) => JSON.stringify(x) === key);
    if (i < 0) { pool[k].push(o[k]); i = pool[k].length - 1; }
    c[k] = i;
  });
  out[y] = c;
});
const data = { v: '2부-08 ' + (j.갱신 ? '' : '') + new Date().toISOString().slice(0, 10), y: out, p: pool, r: rate, missing: (j.확인필요 || []).filter((x) => /2016/.test(x)).length ? [2016] : [] };
const line = '  const BLDG_HIST_ = ' + JSON.stringify(data).replace(/"v":"[^"]*"/, '"v":"조견표 2부-08"') + ';';
let eng = fs.readFileSync(ENGINE, 'utf8');
const B = '/* BLDG_HIST_BEGIN */', E = '/* BLDG_HIST_END */';
const bi = eng.indexOf(B), ei = eng.indexOf(E);
if (bi < 0 || ei < 0) { console.error('엔진에 ' + B + ' … ' + E + ' 자리가 없음'); process.exit(2); }
const eol = eng.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const next = eng.slice(0, bi + B.length) + eol + line + eol + '  ' + eng.slice(ei);
if (next === eng) { console.log('같음 (' + Math.round(line.length / 1024) + 'KB)'); process.exit(0); }
if (process.argv.indexOf('--check') >= 0) { console.log('바뀔 것 있음 — node tools/build-bldg-hist.js'); process.exit(1); }
fs.writeFileSync(ENGINE, next);
console.log('바뀜 — BLDG_HIST_ ' + Math.round(line.length / 1024) + 'KB, 해 ' + Object.keys(out).join(','));
