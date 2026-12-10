// [2026-12-10] 「제출자료」 묶음 PDF 나누기 후보 잣대 시험 — 세무사님 (실사건 상속 사건 「제출자료」 묶음 PDF가 안 나뉨) → 「원인 찾아서 고쳐라. gas가 자동으로 처리하는 조건을 상세하게 검토하라」
//  원인: 줄에 세우는 잣대가 사건처리 「읽기」 구간(docBundleSplit_)이라 사망 서류·장례 묶음·원천징수영수증이 든 PDF는 일부러 빈 구간 → 한 번도 줄에 못 섬, 까닭도 안 남음.
//  진짜 서버 코드 전부를 불러(구글 서비스만 흉내) 가족관계증명서+사망진단서+초본 두 통(가짜 이름) 글자로 옛 잣대·새 잣대를 견주고,
//  「안 나눔」 기록·같은 판 다시 안 봄·파일이 바뀌면 다시 봄·넥스 창 쪽 「안 갈림」 기록·화면 상태·배포 뒤 다시 훑기를 본다.
//  쓰는 법: node tools/tidy-split-check.js   (고치기 전 판으로: TIDY_SRC_DIR=옛 gs-backend 폴더)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = process.env.TIDY_SRC_DIR || path.join(__dirname, '..', 'gs-backend');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

const props = {}, svs = {};
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = {
  console: { log: () => {}, error: () => {} }, Math, Date, JSON, RegExp, String, Number, Array, Object, Error, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
  Utilities: stub, DriveApp: stub, Drive: stub, SpreadsheetApp: stub, LockService: stub, UrlFetchApp: stub, Session: stub, ScriptApp: stub, HtmlService: stub, ContentService: stub,
  Logger: stub, MailApp: stub, GmailApp: stub, CalendarApp: stub, DocumentApp: stub, XmlService: stub, Charts: stub, FormApp: stub, Maps: stub,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) },
};
vm.createContext(ctx);
for (const f of fs.readdirSync(G).filter((f) => f.endsWith('.js'))) { try { vm.runInContext(fs.readFileSync(path.join(G, f), 'utf8'), ctx, { filename: f }); } catch (e) {} }
const R = (s) => vm.runInContext(s, ctx);
if (typeof ctx.atSplitCand_ !== 'function') { console.log('✗ 나누기 후보 잣대(atSplitCand_)가 없음 — 고치기 전 판'); process.exit(1); }
// 사건 기록부·장부 흉내
R('caseProcLoad_ = function (id) { return JSON.parse(JSON.stringify(__svs[id] || {})); }; caseProcPatch_ = function (id, fn) { const s = __svs[id] || (__svs[id] = {}); fn(s); }; atScreenMark_ = function () {};');
ctx.__svs = svs;

const bundle = fs.readFileSync(path.join(__dirname, 'fixtures', 'tidy-split-bundle.txt'), 'utf8');
const single = '주민등록표 초본\n이 초본은 개인별 주민등록표의 원본내용과 틀림없음을 증명합니다.\n성명 홍가상\n발급확인번호: 1111-2222-' + '3333-4444\n번호 주소 전입일 변동사유\n1 경기도 가상시 가상로 1 1990-01-01 전입\n[다음장없음]';

console.log('— 원인: 읽기 구간은 사망 서류가 든 묶음을 일부러 비운다');
ctx.__t = bundle;
const whole = R('docParseText_(__t)');
ok(whole.type === 'death', '묶음 전체가 사망 서류로 읽힘 (' + whole.type + ')');
ok(R('docBundleSplit_(__t, "' + whole.type + '").length') === 0, '옛 잣대(읽기 구간)는 0 — 그래서 줄에 못 섰다');

console.log('— 새 잣대(atSplitCand_)');
const c1 = R('atSplitCand_(__t)');
ok(c1.ok && c1.titles.length >= 3, '같은 묶음이 나누기 후보 (' + (c1.titles || []).join(' / ') + ')');
ctx.__t = single; const c2 = R('atSplitCand_(__t)');
ok(!c2.ok && /서류 하나로 읽힘/.test(c2.why), '한 서류는 후보 아님·까닭 (' + c2.why + ')');
ctx.__t = '   '; const c3 = R('atSplitCand_(__t)');
ok(!c3.ok && /글자를 읽지 못함/.test(c3.why), '글자 없음도 까닭으로 (' + c3.why + ')');
ctx.__t = single + '\n' + single.replace('1111-2222-' + '3333-4444', '9999-8888-' + '7777-6666').replace('홍가상', '홍일남');
const c4 = R('atSplitCand_(__t)');
ok(c4.ok, '같은 종류(초본)라도 발급확인번호가 둘이면 후보 (' + (c4.titles || []).join(' / ') + ')');

console.log('— 「안 나눔」 기록');
R('atSplitNo_({ id: "C1" }, "F1", "우체국 입출금 내역서.pdf", "서류 하나로 읽힘", 1000)');
const no = svs.C1.autoSplitNo.F1;
ok(no && no.why === '서류 하나로 읽힘' && no.v === ctx.AT_SPLIT_RULE_V_ && no.m === 1000, '까닭·잣대 판·수정 시각을 남김');
ok(R('atSplitNoFresh_(__svs.C1.autoSplitNo.F1, { modified: 1000 })') === true, '같은 판·같은 파일이면 다시 안 봄');
ok(R('atSplitNoFresh_(__svs.C1.autoSplitNo.F1, { modified: 2000 })') === false, '파일이 바뀌면 다시 봄');
svs.C1.autoSplitNo.F1.v = '20261201';
ok(R('atSplitNoFresh_(__svs.C1.autoSplitNo.F1, { modified: 1000 })') === false, '잣대 판이 바뀌면 다시 봄');

console.log('— 넥스 창 쪽에서 빠질 때도 까닭');
svs.C2 = { autoSplitQ: { F9: { name: '묶음.pdf' } } };
R('atSplitDrop_({ id: "C2" }, "F9", null, "쪽 글로 다시 보니 서류가 둘 이상으로 갈리지 않음")');
ok(!svs.C2.autoSplitQ.F9 && svs.C2.autoSplitSkip.F9 && /갈리지 않음/.test(svs.C2.autoSplitNo.F9.why) && svs.C2.autoSplitNo.F9.name === '묶음.pdf', '줄에서 빼고 「안 나눔」에 이름·까닭');
svs.C3 = { autoSplitQ: { F8: { name: 'x.pdf' } } };
R('atSplitDrop_({ id: "C3" }, "F8", { kind: "split-unsure", orig: "F8", name: "x.pdf", why: ["짐작"] })');
ok(!(svs.C3.autoSplitNo || {}).F8 && (svs.C3.autoTidy || []).some((r) => r.kind === 'split-unsure'), '「나눌지 모름」은 예전처럼 기록 줄로(안 나눔에 겹치지 않음)');

console.log('— 화면 상태(autoTidyStatus)');
svs.C4 = { autoSplitNo: { A: { name: 'a.pdf', why: 'w', at: new Date().toISOString(), v: ctx.AT_SPLIT_RULE_V_ }, B: { name: 'b.pdf', why: 'w', at: new Date().toISOString(), v: ctx.AT_SPLIT_RULE_V_ }, OLD: { name: 'o.pdf', why: 'w', at: '2020-01-01T00:00:00Z' } }, autoSplitQ: { B: { name: 'b.pdf' } } };
R('atOn_ = function () { return true; }');
const st = R('atStatus_({ id: "C4" })');
ok(Array.isArray(st.splitNo) && st.splitNo.length === 1 && st.splitNo[0].id === 'A', '「안 나눔」 줄 — 줄에 다시 선 것·60일 넘은 것은 빼고 (' + (st.splitNo || []).map((x) => x.id).join(',') + ')');

console.log('— 배포 뒤 한 번 더 훑기(잣대가 바뀜)');
ok(ctx.AT_BACKFILL_PROP_ !== 'AUTOTIDY_BACKFILL_20261201', '훑기 속성 이름이 바뀜(옛 판에서 끝난 훑기를 다시) — ' + ctx.AT_BACKFILL_PROP_);
R('atActiveCases_ = function () { return [{ id: "C5", 상태: "진행", 폴더ID: "CF" }, { id: "C6", 상태: "진행", 폴더ID: "CF6" }]; }; atFolderOfFile_ = function (id) { return "FOLDER_" + id; };');
svs.C5 = { fileFp: { P1: { n: '제출서류.pdf', d: '제출자료', m: 5 } } }; // 옛 잣대로는 한 번도 안 선 묶음
svs.C6 = { fileFp: { P2: { n: '통장.pdf', d: '제출자료', m: 7 } }, autoSplitNo: { P2: { v: ctx.AT_SPLIT_RULE_V_, m: 7, why: '서류 하나로 읽힘', at: new Date().toISOString() } } }; // 이번 잣대로 이미 봄
R('atBackfillRun_(Date.now(), 270000)');
const q = JSON.parse(props.AUTOTIDY_PENDING || '{}');
ok(q.FOLDER_P1, '옛 잣대로 못 선 「제출자료」 PDF 폴더를 다시 줄에');
ok(!q.FOLDER_P2, '이번 잣대로 이미 「안 나눔」인 것은 다시 안 세움');

console.log(fail ? '\n실패 ' + fail : '\n모두 통과');
process.exit(fail ? 1 : 0);
