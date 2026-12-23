// ============================================================
// [2026-12-17 셀프혁신] 증여 계산 — 장부에 증여재산가액은 있고 관계만 빈 사건에서 넥스가 가정(over)으로 relation만 주면
//  예전엔 「장부에 계산기 필수 칸이 없음: g.giftRelation」으로 거절(12-16 같은 사건 5번). 이제 over 값으로 빈 칸만 채워 계산한다(장부는 그대로).
//  돈 0원·서버 호출 0 — 계산 엔진 부르기 앞에서 멈춰 넘긴 입력만 본다.
// 실행: node tools/ledger-gift-over-check.js
// ============================================================
const fs = require('fs'), path = require('path'), vm = require('vm');
const GS = path.join(__dirname, '..', 'gs-backend');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const DECL = /^(?:function\s+([\w$]+)|(?:var|const|let)\s+([\w$]+)\s*=)/;
const chunk = (src, name) => { const L = src.split('\n'); const i = L.findIndex((l) => { const m = DECL.exec(l); return m && (m[1] || m[2]) === name; }); if (i < 0) throw new Error('없음 ' + name); let j = i + 1; while (j < L.length && !DECL.test(L[j]) && !/^\/\//.test(L[j])) j++; return L.slice(i, j).join('\n'); };
const cl = read(path.join(GS, 'CaseLedger.js'));
const M = vm.createContext({ console }); M.globalThis = M;
['LEDGER_ENUMS_', 'LEDGER_GKO_', 'LEDGER_PATH_ALIAS_', 'LEDGER_PATH_NO_ROW_', 'ledgerFixPath_', 'ledgerEnumGuess_', 'ledgerLabel_', 'ledgerAliasRow_', 'ledgerGiftInput_', 'ledgerInhInput_', 'ledgerCalcGiftInh_'].forEach((n) => vm.runInContext(chunk(cl, n), M));
let LEDGER, seen;
Object.assign(M, {
  CASEPROC_FIELD_KO_: {}, ledgerHeirs_: () => [], ledgerLoad_: () => LEDGER, ledgerQuestions_: () => [], ledgerReviewNotes_: () => [],
  runUiEngineCalcTool_: (tool, input) => { seen = JSON.parse(JSON.stringify(input)); return { error: 'STUB' }; }
});
const calc = (over) => { seen = null; return vm.runInContext('ledgerCalcGiftInh_', M)({ id: 'V-시험', 세목: 'gift', 기준일: '2026-12-01' }, { over: over || [] }, 'gift'); };
const bad = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad.push(m); };
const R = (v) => ({ v, state: '확정' });

// ① 가액만 있고 관계 빈칸 — over 없이는 지금처럼 거절
LEDGER = { rows: { 'g.giftAmount': R(690000000) }, judge: {} };
let r = calc();
ok(!r.ok && /필수 칸이 없음: g\.giftRelation/.test(r.error || ''), 'over 없으면 지금처럼 「관계」 빈칸으로 거절');
// ② over로 relation만 — 이제 계산까지 감(엔진 앞 가짜에서 멈춤)
r = calc([{ path: 'relation', value: '기타친족' }]);
ok(seen && seen.giftAmount === 690000000 && seen.relation === '기타친족', 'relation만 주면 장부 가액 + 가정 관계로 엔진까지 감: ' + JSON.stringify(seen && { a: seen.giftAmount, r: seen.relation }));
ok(/계산 실패: STUB/.test(r.error || ''), '거절 글이 아니라 엔진 단계까지 옴');
// ③ 세대생략 관계도 할증 표시가 붙음
calc([{ path: 'relation', value: '직계존속(2촌 이상, 조부모 등→손자녀·세대생략)' }]);
ok(seen && seen.isGenerationSkip === true && seen.relation === '직계존속', '세대생략 관계면 할증 표시·엔진 낱말 「직계존속」: ' + (seen && seen.relation));
// ④ 부르는 말(아버지)은 짐작 안 하고 지금처럼 거절
r = calc([{ path: 'relation', value: '아버지' }]);
ok(!seen && /필수 칸이 없음/.test(r.error || ''), '「아버지」 같은 부르는 말은 넣지 않고 거절');
// ⑤ 관계는 있고 가액이 빈 장부 — over giftAmount만
LEDGER = { rows: { 'g.giftRelation': R('배우자') }, judge: {} };
calc([{ path: 'giftAmount', value: 300000000 }]);
ok(seen && seen.giftAmount === 300000000 && seen.relation === '배우자', '가액만 주면 장부 관계 + 가정 가액으로 계산');
// ⑥ 장부 값은 그대로(over로 채운 것이 장부에 안 들어감)
ok(!LEDGER.rows['g.giftAmount'], '장부 줄은 바뀌지 않음');
// ⑦ 두 칸 모두 장부에 있으면 예전과 같음
LEDGER = { rows: { 'g.giftAmount': R(100000000), 'g.giftRelation': R('직계존속(1촌, 부모 등→자녀)') }, judge: {} };
calc();
ok(seen && seen.relation === '직계존속' && seen.giftAmount === 100000000 && !seen.isGenerationSkip, '장부 칸이 다 있으면 예전 그대로');
// ⑧ [2026-12-24 셀프개선 S-0189] 상속 — 재산 금액·상속인 수가 빈 장부, over 없이는 거절하고 장부 넣기·over 길을 알려 줌
const calcI = (over) => { seen = null; return vm.runInContext('ledgerCalcGiftInh_', M)({ id: 'V-시험', 세목: 'inheritance', 기준일: '2026-12-01' }, { over: over || [] }, 'inheritance'); };
LEDGER = { rows: { 'i.debtAmount': R(10000000) }, judge: {} };
r = calcI();
ok(!r.ok && /financialAmount·realEstateAmount·heirCount/.test(r.error || ''), '상속 over 없으면 거절 + 길 안내: ' + (r.error || '').slice(0, 60));
// ⑨ over로 재산 금액·상속인 수만 — 장부 채무는 그대로 빼고 엔진까지
r = calcI([{ path: 'realEstateAmount', value: 800000000 }, { path: 'i.heirCount', value: 2 }]);
ok(seen && seen.taxableEstateAmount === 790000000 && /계산 실패: STUB/.test(r.error || ''), '재산 over → 과세가액 790,000,000(채무 뺌): ' + (seen && seen.taxableEstateAmount));
ok(!LEDGER.rows['i.realEstateAmount'], '상속도 장부 줄은 바뀌지 않음');
// ⑩ taxableEstateAmount 통째 over는 예전 그대로
calcI([{ path: 'taxableEstateAmount', value: 500000000 }]);
ok(seen && seen.taxableEstateAmount === 500000000, '과세가액 통째 over 예전 그대로');
console.log(bad.length ? '\n실패 ' + bad.length : '\n모두 통과');
process.exit(bad.length ? 1 : 0);
