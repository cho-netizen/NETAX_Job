// [2026-12-11] 홈택스 화면 사전 → 넥스 도구 「홈택스」 find가 읽는 app/hometax-screens.json
//  원본: 12-10 세무대리인 로그인 깊은 훑기(총괄관리자/_기록/홈택스_화면사전_20261210.json — 보기만 하며 연 491 메뉴의 칸·단추·표).
//  묶음 제목 메뉴(「…하위메뉴 펼치기」)는 화면이 안 바뀌어 앞 화면 제목이 그대로 찍혀 있다 → 빼고, 제목 끝 이름이 메뉴 이름과 맞는 화면만 싣는다.
//  자료(납세자 이름·번호·금액)는 넣지 않는다 — 칸 이름·단추 이름·표 칸 이름·등급만.
// 실행: node tools/build-hometax-dict.js "<홈택스_화면사전_20261210.json 경로>"
const fs = require('fs'), path = require('path');
const src = process.argv[2]; if (!src) { console.error('원본 경로를 주세요'); process.exit(1); }
const j = JSON.parse(fs.readFileSync(src, 'utf8').replace(/^﻿/, ''));
const RRN = /\d{6}-?[1-8]\d{6}/;
const clean = (a) => (a || []).map(String).filter((s) => s && s.length < 60 && !RRN.test(s));
const norm = (s) => String(s || '').replace(/새창열림$/, '').replace(/\s+/g, ' ').trim();
const out = [], unread = [];
(j.screens || []).forEach((x) => {
  const id = String(x.id || '').replace(/\D/g, ''), name = norm(x.menu);
  if (!id || /하위메뉴 (펼치기|접기)$/.test(name)) return;
  const t = norm(x.title), last = t.split('>').pop().trim();
  if (last !== name && t.indexOf(name) < 0) { unread.push([id, name, '화면 제목이 다름']); return; }
  out.push({ id, name, path: t, btn: clean(x.btn).slice(0, 30), sel: clean(x.sel).slice(0, 20), inp: clean(x.inp).slice(0, 20), grid: clean(x.grid).slice(0, 40), tabs: clean(x.tabs).slice(0, 15) });
});
(Array.isArray(j.unread) ? j.unread : []).forEach((u) => { const id = String(u.id || u[0] || '').replace(/\D/g, ''); if (id) unread.push([id, norm(u.menu || u.name || u[1]), String(u.why || u.reason || u.msg || u[2] || '못 읽음').slice(0, 60)]); });
const doc = { made: new Date().toISOString().slice(0, 10), from: '12-10 세무대리인 로그인 깊은 훑기(보기만)', note: '단추 [가] 읽기 · [나] 되돌릴 수 있는 쓰기(임시저장 등) · [다] 늘 승인(신청·발급·제출) · [?] 못 가름', screens: out, unread };
const dst = path.join(__dirname, '..', 'app', 'hometax-screens.json');
fs.writeFileSync(dst, JSON.stringify(doc));
console.log('화면 ' + out.length + ' · 못 읽음·짝 안 맞음 ' + unread.length + ' → app/hometax-screens.json (' + Math.round(fs.statSync(dst).size / 1024) + 'KB)');
