// [2026-12-22 넥스↔GAS 2차 점검 — 세무사님 「권커푸배」] GAS가 넥스를 가두던 다섯 곳을 고친 것을 흉내로 확인한다(이름은 모두 가짜)
//  ① 답 줄이기가 단서(확인 필요·추정·아직 못 함)를 지우지 않는다 · 넥스 기억에는 원래 답
//  ② 장부 문: 값이 원문에 있으면 확정, 맞추지 못하면 막지 않고 잠정 · 가린 값은 막음
//  ③ 넥스(잠정 포함)는 GAS 규칙 값을 고칠 수 있고 세무사님 값은 못 고침
//  ④ 넥스 도구표의 계산기는 모두 분야 표에 있음 · ⑤ 단계 한도가 차면 넥스에게 알림
const fs = require('fs'), path = require('path'), vm = require('vm');
const GB = process.env.NXG_GB || path.join(__dirname, '..', 'gs-backend');
const rd = (f) => fs.readFileSync(path.join(GB, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };

function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('함수 없음: ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  throw new Error('끝 못 찾음: ' + name);
}

// ① 답 줄이기
const ctxG = { console };
vm.createContext(ctxG);
vm.runInContext(rd('NexGate.js'), ctxG);
const raw = [
  '삼성 보험 해지환급금은 7,500만원으로 한도를 넘습니다.',
  '계약일 2019-03-02, 납입 원금 6,200만원이 확인됩니다.',
  '이 숫자는 전환율을 원문으로 확인하기 전의 개략 추정입니다.',
  '피보험자 변경 이력은 서류에 없습니다.',
  '세액은 계산기를 다시 돌리지 않아 아직 비교하지 못했습니다.',
  '보장 내용은 일반 종신형입니다.',
  '수익자는 장남으로 되어 있습니다.',
  '1. 해지 시점을 상속개시 전으로 볼지 정해 주십시오?'
].join('\n');
const r1 = ctxG.nxGateRun_(raw, { kind: 'save', q: '보험 검토해', prior: {}, aiFn: function () { return '삼성 보험 해지환급금은 7,500만원으로 한도를 넘습니다.\n계약일 2019-03-02입니다.\n1. 해지 시점을 상속개시 전으로 볼지 정해 주십시오?'; } });
const r1b = ctxG.nxGateRun_(raw, { kind: 'save', q: '보험 검토해', prior: {}, aiFn: function () { return '삼성 보험 해지환급금은 7,500만원으로 한도를 넘습니다.'; } });
ok(r1b.cut === 'gas' && r1b.text.indexOf('정해 주십시오') !== -1, 'AI가 물음을 빠뜨리면 GAS 자르기로(물음 남김)');
ok(r1.cut === 'ai', '가벼운 AI 줄이기가 쓰여야 함(cut=' + r1.cut + ')');
ok(r1.text.indexOf('개략 추정') !== -1, '줄인 답에 「개략 추정」 단서가 되살아나야 함');
ok(r1.text.indexOf('아직 비교하지 못했습니다') !== -1, '줄인 답에 「아직 비교하지 못했습니다」가 되살아나야 함');
ok(r1.text.indexOf('정해 주십시오') !== -1, '물음 줄은 그대로');
ok(r1.text.indexOf('단서:') < r1.text.indexOf('정하실 것') || r1.text.indexOf('정하실 것') === -1, '단서는 물음 위에');
const r2 = ctxG.nxGateRun_(raw, { kind: 'save', q: '보험 검토해', prior: {}, aiFn: null });
ok(r2.cut === 'gas', 'AI 없으면 GAS가 자름');
ok(r2.text.indexOf('개략 추정') !== -1 && r2.text.indexOf('아직 비교하지') !== -1, 'GAS가 잘라도 단서는 남아야 함');
ok(r2.caveats >= 1, '되살린 단서 수를 적어야 함');
const r3 = ctxG.nxGateRun_('짧은 답입니다. 다만 추정입니다.', { kind: 'case', prior: {} });
ok(r3.text === '짧은 답입니다. 다만 추정입니다.', '짧은 답은 그대로');
const talk = ctxG.nxGateRun_('됩니다. 근거는 소득세법입니다. 계약서 금액은 확인 전 추정입니다. 다만 하나 더 있습니다. 그리고 또 있습니다.', { kind: 'talk', prior: {} });
ok(/확인 전 추정/.test(talk.text), '말하기도 단서 한 문장은 남김');
// 넥스 기억에는 원래 답
const code = rd('Code.js');
const ctxC = {}; vm.createContext(ctxC); vm.runInContext(grab(code, 'aiPlainMessages_'), ctxC);
const mem = ctxC.aiPlainMessages_([{ role: 'user', content: '물음' }, { role: 'assistant', content: '줄인 답', gate: { raw: '원래 답 — 확인 필요' } }, { role: 'assistant', content: [{ type: 'text', text: '블록' }], gate: { raw: 'x' } }]);
ok(mem[1].content === '원래 답 — 확인 필요', '넥스 기억에는 원래 답(gate.raw)');
ok(Array.isArray(mem[2].content), '블록 답은 그대로');
ok(Object.keys(mem[1]).join() === 'role,content', '여분 칸(gate)은 AI 회사로 안 보냄');

// ② 장부 문
const led = rd('CaseLedger.js');
const ctxL = { docText: '' };
ctxL.caseProcAiCheckBasis_ = function (c, value, basis) {
  const t = ctxL.docText.replace(/[\s,]/g, '');
  if (basis.quote) return t.indexOf(String(basis.quote).replace(/\s/g, '')) !== -1 ? { ok: true, why: '서류 대조 맞음', file: basis.file } : { ok: false, why: '근거로 댄 글귀가 원문에 없음 — 지어낸 근거로 보고 넣지 않음', retry: true };
  return t.indexOf(String(value).replace(/[\s,]/g, '')) !== -1 ? { ok: true, why: '값이 원문에 있음', file: basis.file } : { ok: false, why: '그 값이 원문에 없음' };
};
vm.createContext(ctxL); vm.runInContext(grab(led, 'ledgerNexGate_'), ctxL);
const C = { id: 'test-case' };
ctxL.docText = '부동산 중개보수 영수증 금 1,300,000원 위 금액을 영수 합니다.';
let g = ctxL.ledgerNexGate_(C, 1300000, { kind: 'doc', file: '영수증.pdf', quote: '중개보수 금 1,300,000원 이어붙인글' }, 'a0.costs');
ok(g.ok && g.provisional, '글귀가 안 맞아도 막지 않고 잠정으로 받아야 함');
ok(/잠정/.test(g.why) && /세무사님 확인/.test(g.why), '잠정 까닭을 적어야 함');
g = ctxL.ledgerNexGate_(C, '1300000', { kind: 'doc', file: '영수증.pdf', quote: '위 금액을 영수 합니다.' }, 'a0.costs');
ok(g.ok && !g.provisional, '글귀·값이 모두 원문에 있으면 확정');
g = ctxL.ledgerNexGate_(C, '2500000', { kind: 'doc', file: '영수증.pdf', quote: '위 금액을 영수 합니다.' }, 'a0.costs');
ok(g.ok && g.provisional && /값\(2500000\)은 원문에서 찾지 못함/.test(g.why), '글귀만 맞고 값이 없으면 잠정');
g = ctxL.ledgerNexGate_(C, '800101-1******', { kind: 'doc', file: '가족.pdf', quote: '800101' }, 'h1.id');
ok(!g.ok, '가린 값(****)은 계속 막아야 함');
ctxL.docText = '폐업사실증명 (간이과세자) 폐업일 2025-06-30';
g = ctxL.ledgerNexGate_(C, '폐업사실증명', { kind: 'doc', file: '폐업사실증명.pdf', quote: '폐업사실증명 (간이과세자)' }, 'doc:폐업사실증명.pdf.role');
ok(g.ok && g.kind === '넥스', '서류 역할을 넥스가 정할 수 있어야 함');
g = ctxL.ledgerNexGate_(null, '1', {}, '');
ok(g.ok && g.kind === '추정', '근거 없는 값은 추정(예전 그대로)');
g = ctxL.ledgerNexGate_(null, '1', { kind: 'infer' }, '');
ok(!g.ok, '근거 사실 없는 추론은 막음(예전 그대로)');

// ③ 차례 — 넥스(잠정)가 GAS 규칙 값을 고칠 수 있나
const rank = new Function(led.match(/var LEDGER_RANK_ = \{[^}]*\};/)[0] + '; return LEDGER_RANK_;')();
ok(rank['넥스'] > rank['규칙'] && rank['넥스'] > rank['서류'] && rank['세무사님'] > rank['넥스'], '세무사님 > 넥스 > GAS 차례');
ok(/estimate: g\.kind === '넥스' && g\.provisional \? true/.test(led), '잠정으로 받은 넥스 값은 장부에 「추정」 상태로(검토서 표시)');

// ④ 숨은 계산기
const tools = rd('NexTools.html');
const names = [...new Set([...tools.matchAll(/name: *.(calculate_[a-z0-9_]+)./g)].map((m) => m[1]))];
const cat = code.slice(code.indexOf('const TAX_TOOL_CATEGORIES_'), code.indexOf('const TAX_TOOL_TO_CATEGORY_'));
const basic = code.slice(code.indexOf('const BASIC_TOOL_NAMES_'), code.indexOf('const TAX_TOOL_CATEGORIES_'));
const miss = names.filter((n) => cat.indexOf("'" + n + "'") < 0 && basic.indexOf("'" + n + "'") < 0);
ok(names.length > 100 && miss.length === 0, '넥스에게 안 가는 계산기: ' + miss.join(', '));

// ⑤ 단계 한도 알림
const cc = code.slice(code.indexOf('function callClaude('), code.indexOf('\nfunction ', code.indexOf('function callClaude(') + 20));
ok(/body\.forceWrapUp && messages\.length/.test(cc) && /도구 단계 한도가 찼다/.test(cc), '한도가 차면 넥스에게 알리는 줄');
ok(cc.indexOf('도구 단계 한도가 찼다') < cc.indexOf('if (body.__remotePrep)'), '알림은 Cloud Run 길에도 실림(짐 꾸리기 전)');

console.log('넥스↔GAS 풀기 시험: 통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
