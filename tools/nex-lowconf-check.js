// ============================================================
// [2026-12-30 AI 활용 계획서 다-3] 흐린 숫자 여쭙기 — 가짜 서류로 고를 것·고르지 않을 것을 견준다(돈 0원·서버 호출 0)
//  진짜 CaseLedger.js(장부)와 Code.js의 Vision 읽기·줄 세우기·저장을 흉내 드라이브·흉내 Vision 응답으로 돌린다. 이름·금액은 모두 지어낸 것.
// 실행: node tools/nex-lowconf-check.js
// ============================================================
const fs = require('fs'), path = require('path'), vm = require('vm');
const GS = path.join(__dirname, '..', 'gs-backend');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const DECL = /^(?:function\s+([\w$]+)|(?:var|const|let)\s+([\w$]+)\s*=)/;
const chunk = (src, name) => { const L = src.split('\n'); const i = L.findIndex((l) => { const m = DECL.exec(l); return m && (m[1] || m[2]) === name; }); if (i < 0) throw new Error('없음 ' + name); let j = i + 1; while (j < L.length && !DECL.test(L[j]) && !/^\/\//.test(L[j])) j++; return L.slice(i, j).join('\n'); };
const bad = []; const say = require.main === module;
const ok = (c, m) => { if (say) console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad.push(m); };
const CODE = read(path.join(GS, 'Code.js'));

function world() {
  const files = {}, store = {}, prop = {}, cache = {}, w = { writes: 0, visionCalls: 0, files, store, prop, cases: [] };
  const mk = (name, body) => { const f = { name, body, getId: () => name, getSize: () => f.body.length, isTrashed: () => false, getBlob: () => ({ getDataAsString: () => f.body }), setContent: (s) => { w.writes++; f.body = s; } }; files[name] = f; return f; };
  const folder = { getFilesByName: (n) => { const l = files[n] ? [files[n]] : []; let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }, createFile: mk };
  const M = vm.createContext({
    or_actor_: () => null, or_actNoDecide_: () => '', or_askOwner_: () => false, // 업무지시 자리에서 부른 것이 아님 — 그 갈래는 delegate-check.js
    console, CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => prop[k] || null }) },
    DriveApp: { getFileById: (id) => files[id] || { getBlob: () => ({ getBytes: () => [1], getContentType: () => 'image/jpeg' }) } },
    Utilities: { sleep() {}, base64Encode: () => '' }, getChiefManagerFolder_: () => ({}), getOrCreateSubfolder_: () => folder,
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), caseProcNow_: () => '2026-12-30 12:00', CASEPROC_FIELD_KO_: { acquisitionPrice: '취득가액', acquisitionDate: '취득일', totalPrice: '양도가액', date: '양도일', costs: '필요경비' },
    UrlFetchApp: { fetch: () => { w.visionCalls++; return { getContentText: () => JSON.stringify(w.vision), getResponseCode: () => 200 }; } },
    TC_BATCH_READ_: true, TC_NO_NEW_OCR_: false, OCRB_TRANSIENT_RE_: /zzz/, tcVisionKey_: () => 'k',
    tcOcrStoreGet_: (k) => (k in store ? store[k] : null), tcOcrStoreSet_: (k, v) => { store[k] = v; },
    caseProcFiles_: () => w.cases, cpOutsideCan_: () => true, caseProcInhFacts_: () => w.inh || null,
  });
  vm.runInContext(read(path.join(GS, 'CaseLedger.js')), M);
  ['CPF_HAN_DIGIT_', 'cpfUnitAmounts_', 'tcLayoutFromWords_', 'tcVisionOcr_', 'tcVisionDocText_'].forEach((n) => vm.runInContext(chunk(CODE, n), M));
  w.M = M; return w;
}
// 가짜 Vision 응답 — 줄마다 [낱말, 낱말 확신, 가장 낮은 글자 확신]
function vision(lines, W = 1000, H = 1400) {
  const words = []; lines.forEach((ln, i) => { let x = 100; ln.forEach(([t, c = 0.99, cmin = c]) => { const wd = t.length * 14, y = 100 + i * 40; words.push({ confidence: c, boundingBox: { vertices: [{ x, y }, { x: x + wd, y }, { x: x + wd, y: y + 20 }, { x, y: y + 20 }] }, symbols: t.split('').map((ch, j) => ({ text: ch, confidence: j === t.length - 1 ? cmin : 0.99, property: j === t.length - 1 ? { detectedBreak: { type: 'SPACE' } } : undefined })) }); x += wd + 14; }); });
  return { responses: [{ fullTextAnnotation: { text: '', pages: [{ width: W, height: H, blocks: [{ paragraphs: [{ words }] }] }] } }] };
}
// 서류 하나 더하기 — 진짜 읽기 길(tcVisionDocText_)로 저장까지
function doc(w, name, lines) { const f = { id: 'ID' + w.cases.length, name, mimeType: 'image/jpeg', modified: 1 }; w.cases.push(f); if (lines) { w.vision = vision(lines); w.M.tcVisionDocText_(f, Date.now() + 1e6); } return f; }
const C = { id: 'V-가상흐림', 세목: 'transfer' };
const put = (w, ops, facts) => { w.M.ledgerBatch_(C.id, ops.map((o) => Object.assign({ kind: '서류', by: 'GAS' }, o))); w.M.ledgerMutate_(C.id, (L) => { L.kb = { facts: (facts || []).map(([k, v, f, t, cp]) => ({ k, v, f, t: t || '', w: '', cp: cp ? 1 : 0 })) }; }); };
const rows = (w) => JSON.parse(JSON.stringify(w.M.ledgerLoad_(C.id, true).rows));
const blur = (w) => { const r = rows(w); return Object.keys(r).filter((p) => p.startsWith('chk:흐림.')).map((p) => Object.assign({ p }, r[p])); };
const open = (w) => blur(w).filter((r) => r.state === '물어볼것');
const run = (w, c) => w.M.ledgerBlurAsk_(c || C, []);
const PRICE = (v) => String(v).replace(/\B(?=(\d{3})+$)/g, ',');

// ── 고를 것 ──
{ const w = world(); // ① 글자 하나만 흐린 금액·날짜(낱말 확신은 높음) + ② 낱말째 흐린 금액(예전엔 저장에서 빠짐)
  doc(w, '취득계약서.jpg', [[['매매대금']], [['금'], ['350,000,000', 0.95, 0.62], ['원']], [['잔금일'], ['2014-03-18', 0.93, 0.71]]]);
  doc(w, '양도계약서.jpg', [[['매매대금']], [['금'], ['860,000,000', 0.55, 0.4], ['원']], [['계약금'], ['80,000,000', 0.6, 0.4]]]);
  put(w, [{ path: 'a0.acquisitionPrice', value: 350000000, file: '취득계약서.jpg' }, { path: 'a0.acquisitionDate', value: '2014-03-18', file: '취득계약서.jpg' }, { path: 'c0.totalPrice', value: 860000000, file: '양도계약서.jpg' }],
    [['매매대금', '350,000,000', '취득계약서.jpg', '매매계약서'], ['매매대금', '860,000,000', '양도계약서.jpg', '매매계약서']]);
  const v0 = w.visionCalls, before = rows(w), calc0 = JSON.stringify(w.M.ledgerCalcState_(C.id).state); run(w);
  const a = open(w); ok(a.length === 3, '흐린 취득가액·취득일·양도가액 셋을 고름: ' + a.map((r) => r.label).join(' / '));
  ok(!a.some((r) => /80,000,000/.test(r.ask)), '계산에 안 쓰인 흐린 숫자(계약금)는 고르지 않음');
  ok(w.visionCalls === v0, 'Vision을 새로 부르지 않음');
  const af = rows(w); ok(['a0.acquisitionPrice', 'a0.acquisitionDate', 'c0.totalPrice'].every((p) => af[p].v === before[p].v && af[p].state === before[p].state) && JSON.stringify(w.M.ledgerCalcState_(C.id).state) === calc0, '칸 값·상태·시험 계산 입력은 그대로');
  ok(a.every((r) => r.group === '흐린 숫자' && r.turn === '세무사님'), '한 묶음(흐린 숫자)·세무사님 차례');
  const q = w.M.ledgerQRead_(C.id).remaining, it = q.filter((x) => x.path === 'chk:흐림.a0.acquisitionPrice')[0];
  ok(it && it.pic && it.pic.id === 'ID0' && it.pic.page === 1 && it.pic.b && Math.abs(it.pic.b[1] - 0.1) < 0.001 && it.ask.cands[0].v === '350000000' && it.ask.input === 'money', '질문 목록에 그 자리 그림 정보와 지금 값이 실림: ' + JSON.stringify(it && it.pic));
  ok(w.M.ledgerRows_(C.id, { state: ['물어볼것'] }).every((r) => r.pic && (r.pic && /금액/.test(r.label) ? /원$/.test(r.값) : true)), '장부 표에도 그림 정보가 실림');
  const wr = w.writes; run(w); run(w); ok(open(w).length === 3 && w.writes === wr, '다시 돌려도 같은 물음 셋 그대로 — 새로 쓰지도 않음');
  // 답
  let r = w.M.ledgerSet_(C.id, { path: 'chk:흐림.a0.acquisitionPrice', value: '350000000', kind: '세무사님', by: '세무사님' });
  ok(r.ok && rows(w)['a0.acquisitionPrice'].src.kind === '세무사님' && !rows(w)['chk:흐림.a0.acquisitionPrice'], '맞다고 하시면 그 칸이 세무사님 값이 되고 물음이 닫힘');
  r = w.M.ledgerSet_(C.id, { path: 'chk:흐림.c0.totalPrice', value: '880,000,000', kind: '세무사님', by: '세무사님' });
  ok(r.ok && rows(w)['c0.totalPrice'].v === 880000000, '다른 값을 넣으시면 그 칸에 들어감');
  w.M.ledgerDecide_(C.id, { path: 'chk:흐림.a0.acquisitionDate', decision: '무시', by: '세무사님' }); run(w);
  ok(!open(w).length, '답·무시하신 것은 다시 여쭙지 않음');
  put(w, [{ path: 'a0.acquisitionPrice', value: 350000001, file: '취득계약서.jpg' }]); run(w); ok(rows(w)['a0.acquisitionPrice'].v === 350000000 && !open(w).length, '세무사님 값은 서류가 못 바꾸고 묻지도 않음');
}
{ const w = world(); // ③ 드라이브 글자인식과 Vision이 한 글자 다르게 읽음
  doc(w, '취득계약서.jpg', [[['매매대금'], ['380,000,000', 0.9, 0.5]]]);
  put(w, [{ path: 'a0.acquisitionPrice', value: 330000000, file: '취득계약서.jpg' }]); run(w);
  const a = open(w); ok(a.length === 1 && a[0].cands.length === 2 && String(a[0].cands[1].v) === '380000000' && rows(w)['a0.acquisitionPrice'].v === 330000000, '두 번 읽은 값이 한 글자 다르면 둘 다 후보로(값은 안 고침)');
}
{ const w = world(); // ④ 지분 — 근거 글에 적힌 지분·나누기 전 금액
  doc(w, '등기부.jpg', [[['공유자'], ['지분'], ['3분의', 0.9, 0.6], ['1']], [['거래가액'], ['금600,000,000원']]]);
  put(w, [{ path: 'a0.acquisitionPrice', value: 200000000, quote: '등기부(등기부.jpg) 순위 3 거래가액 600,000,000원 × 납세자 지분 3분의 1' }]); run(w);
  const a = open(w); ok(a.length === 1 && a[0].blur.kind === '지분' && /3분의 1/.test(a[0].ask), '흐린 지분을 고르고, 또렷한 거래가액은 안 고름: ' + a.map((r) => r.ask.slice(0, 40)));
  let r = w.M.ledgerSet_(C.id, { path: a[0].p, value: '2분의 1', kind: '세무사님' }); ok(!r.ok && /그 칸의 값을 고쳐/.test(r.error), '지분을 다르게 답하면 어느 칸을 고칠지 알림(말없이 삼키지 않음)');
  r = w.M.ledgerSet_(C.id, { path: a[0].p, value: '1/3', kind: '세무사님' }); run(w); ok(r.ok && !open(w).length, '「맞음」이면 닫히고 다시 안 물음');
}
{ const w = world(); // ⑤ 필요경비 한 줄씩
  doc(w, '영수증1.jpg', [[['합계'], ['3,300,000', 0.6, 0.3]]]); doc(w, '영수증2.jpg', [[['합계'], ['1,200,000']]]);
  put(w, [{ path: 'costs', value: { acq: [{ label: '법무사', amount: 3300000, file: '영수증1.jpg' }], tr: [{ label: '중개', amount: 1200000, file: '영수증2.jpg' }] } }]); run(w);
  ok(open(w).length === 1 && /3,300,000/.test(open(w)[0].ask) && w.M.ledgerRows_(C.id, { state: '물어볼것' })[0].cands[0].값 === '3,300,000원', '필요경비는 흐린 한 줄만 고름');
}
{ const w = world(); // ⑥ 상속 합계 칸 — 채무 한 건씩
  doc(w, '잔액증명.jpg', [[['대출잔액'], ['142,000,000', 0.9, 0.5]]]); const c = { id: C.id, 세목: 'inheritance' };
  w.inh = { debts: [{ sure: true, creditorName: '가나은행', amount: 142000000, file: '잔액증명.jpg' }], dues: [], assets: [] };
  put(w, [{ path: 'i.debtAmount', value: 200000000, kind: '규칙', quote: '규칙 — 서류로 확실한 채무 2건' }]); run(w, c);
  ok(open(w).length === 1 && /142,000,000/.test(open(w)[0].ask), '상속 채무 합계를 이루는 흐린 한 건을 고름');
  put(w, [{ path: 'i.debtAmount', value: 150000000, kind: '세무사님', by: '세무사님' }]); run(w, c); ok(!open(w).length, '채무 합계를 세무사님이 정하시면 물음을 거둠');
}
{ const w = world(); // ⑦ 넥스가 서류를 보고 적은 값
  doc(w, '취득계약서.jpg', [[['매매대금'], ['350,000,000', 0.9, 0.5]]]);
  put(w, [{ path: 'a0.acquisitionPrice', value: 350000000, kind: '넥스', by: '넥스', file: '취득계약서.jpg' }]); run(w); ok(open(w).length === 1, '넥스가 흐린 서류를 보고 적은 값도 여쭘');
  w.M.ledgerSet_(C.id, { path: 'chk:흐림.a0.acquisitionPrice', value: '350000000', kind: '넥스', by: '넥스', why: '세무사님 말씀' }); run(w); ok(!open(w).length, '넥스가 받아 적은 답이어도 다시 여쭙지 않음');
}
// ── 고르지 않을 것 ──
const never = (name, docs, ops, facts) => { const w = world(); docs.forEach((d) => doc(w, d[0], d[1])); put(w, ops, facts); run(w); ok(!open(w).length, '고르지 않음 — ' + name + (open(w).length ? ': ' + open(w)[0].ask : '')); return w; };
const BL = ['취득계약서.jpg', [[['매매대금'], ['350,000,000', 0.9, 0.5]]]], AP = { path: 'a0.acquisitionPrice', value: 350000000, file: '취득계약서.jpg' };
never('또렷한 숫자', [['취득계약서.jpg', [[['매매대금'], ['350,000,000']]]]], [AP]);
never('같은 서류 다른 자리에 또렷하게 있음', [['취득계약서.jpg', [[['매매대금'], ['350,000,000', 0.9, 0.5]], [['합계'], ['350,000,000']]]]], [AP]);
never('같은 서류에 「3억5천만원」으로 또렷하게 있음', [['취득계약서.jpg', [[['매매대금'], ['350,000,000', 0.9, 0.5]], [['금'], ['3억5천만원정']]]]], [AP]);
never('다른 서류(등기부)와 맞음', [BL], [AP], [['등기 거래가액', '350,000,000', '등기부.pdf', '등기부등본']]);
never('규칙이 검산으로 맞춘 값', [BL], [Object.assign({}, AP, { kind: '규칙', quote: '양도 계약서(검산 일치) 취득계약서.jpg' })]);
never('흐린 글자가 옆 낱말뿐', [['취득계약서.jpg', [[['전화', 0.4], ['010', 0.5], ['매매대금'], ['350,000,000']]]]], [AP]);
never('세무사님이 정하신 값', [BL], [Object.assign({}, AP, { kind: '세무사님', by: '세무사님' })]);
never('추정(서류에서 읽지 않은 값)', [BL], [Object.assign({}, AP, { kind: '추정', by: 'GAS' })]);
never('Vision 기억이 없는 서류', [['취득계약서.jpg', null]], [AP]);
{ const f = (t, file, cp, k) => { const w = world(); doc(w, ...BL); put(w, [AP], [[k || '매매대금', '350,000,000', file, t, cp]]); run(w); return open(w).length === 1; };
  ok(f('양도소득세 신고서', '신고서.pdf'), '신고서가 같은 값인 것은 근거로 안 침'); ok(f('매매계약서', '취득계약서 사본.jpg', true), '사본이 같은 값인 것은 근거로 안 침'); ok(f('거래내역', '통장.pdf', false, '대출 잔액'), '뜻이 다른 같은 금액은 근거로 안 침'); }
{ const w = world(); doc(w, ...BL); put(w, [AP]); run(w); const n = open(w).length; // 나중에 다른 서류가 들어옴 → 거둠
  put(w, [], [['등기 거래가액', '350,000,000', '등기부.pdf', '등기부등본']]); run(w); ok(n === 1 && !blur(w).length, '나중에 들어온 서류와 맞으면 물음을 거둠');
  put(w, [], []); run(w); w.prop.NX_LOWCONF = '끄기'; run(w); ok(!blur(w).length, '스위치를 끄면 세운 물음도 거둠');
  delete w.prop.NX_LOWCONF; run(w); w.store = {}; Object.keys(w.M).length; const g = w.M.tcOcrStoreGet_; w.M.tcOcrStoreGet_ = () => null; run(w); ok(open(w).length === 1, '글자 기억을 잠깐 못 읽어도 물음이 사라지지 않음'); w.M.tcOcrStoreGet_ = g;
  w.M.cpOutsideCan_ = () => false; ok(run(w) === null, '직결 서비스 안에서는 세우지 않음(저장한 뒤 GAS가)'); }
{ const w = world(); doc(w, ...BL); // 같은 값이 두 칸 — 한 번만
  put(w, [AP, { path: 'c0.totalPrice', value: 350000000, file: '취득계약서.jpg' }]); run(w); const n = open(w).length; w.M.ledgerSet_(C.id, { path: open(w)[0].p, value: '350000000', kind: '세무사님' }); run(w); ok(n === 1 && !open(w).length, '같은 숫자를 쓰는 두 칸은 한 번만 여쭘'); }
{ const w = world(); doc(w, ...BL); // 예전 기억(자리 없음)
  const k = Object.keys(w.store)[0], st = JSON.parse(w.store[k]); st.pages[1].low = st.pages[1].low.map((l) => ({ t: l.t, line: l.line, c: l.c, digit: true })); delete st.pages[1].wh; w.store[k] = JSON.stringify(st); put(w, [AP]); run(w);
  ok(open(w).length === 1 && w.M.ledgerQRead_(C.id).remaining[0].pic.b === null, '예전에 읽은 기억(자리 없음)도 고르고 그림은 쪽 전체로'); }
// ── 흐린 숫자가 아주 많은 쪽(통장·긴 내역서) — 저장 상한 뒤쪽을 「또렷」으로 세지 않는지 ──
const many = (n, tail) => Array.from({ length: n }, (_, i) => [['거래'], [PRICE(1000000 + i * 1111), 0.9, 0.5]]).concat(tail);
const BLURV = [['매매대금'], ['350,000,000', 0.9, 0.5]], CLEARV = [['매매대금'], ['350,000,000']];
const old = (w, i) => { const k = Object.keys(w.store)[i || 0], st = JSON.parse(w.store[k]), pg = st.pages[1]; pg.low = pg.low.slice(0, 80).map((l) => ({ t: l.t, line: l.line, c: l.c, digit: true })); delete pg.wh; delete pg.rot; delete pg.cut; w.store[k] = JSON.stringify(st); }; // 고치기 전 모양(한 쪽 80개까지·자리 없음)
const bank = (lines, oldFmt, value) => { const w = world(); doc(w, '취득계약서.jpg', lines); if (oldFmt) old(w); put(w, [Object.assign({}, AP, value ? { value } : {})]); run(w); return w; };
{ let w = bank(many(80, [BLURV])), a = open(w); ok(a.length === 1 && a[0].blur.b && /확신도 50%/.test(a[0].ask), '한 쪽의 81번째 흐린 숫자도 고름(그림 자리까지)');
  ok(!open(bank(many(80, [CLEARV]))).length, '흐린 숫자 80개 뒤의 또렷한 숫자는 고르지 않음');
  w = bank(many(450, [CLEARV])); a = open(w); ok(a.length === 1 && !/NaN|확신도/.test(a[0].ask), '저장 상한(400개)도 넘은 뒤쪽은 또렷으로 세지 않음(모르는 확신도를 지어내지 않음): ' + (a[0] || {}).ask);
  a = open(bank(many(80, [BLURV]), true)); ok(a.length === 1 && !/NaN|확신도/.test(a[0].ask), '예전 기억(80개로 꽉 참)의 뒤쪽도 또렷으로 세지 않음');
  a = open(bank(many(80, [BLURV]), true, 380000000)); ok(a.length === 1 && a[0].cands.length === 2, '예전 기억의 뒤쪽에서 한 글자 다르게 읽힌 값도 고름');
  ok(!open(bank([CLEARV].concat(many(90, [])), true)).length, '예전 기억이라도 잘린 자리보다 앞의 또렷한 숫자는 고르지 않음');
  ok(!open(bank(many(79, [CLEARV]), true)).length, '예전 기억이 80개를 못 채웠으면 뒤쪽 또렷한 숫자는 그대로 또렷');
  w = world(); doc(w, '취득계약서.jpg', many(80, [BLURV])); { const k = Object.keys(w.store)[0]; old(w); const st = JSON.parse(w.store[k]); st.n = 2; st.pages[2] = { text: '매매대금 350,000,000', low: [{ t: '350,000,000', line: 1, c: 0.5, digit: true }] }; w.store[k] = JSON.stringify(st); }
  put(w, [AP]); run(w); a = open(w); ok(a.length === 1 && a[0].blur.page === 2 && /확신도 50%/.test(a[0].ask), '다른 쪽에 흐리게 있는 같은 값이 잘린 쪽 때문에 또렷으로 덮이지 않음'); }
if (say) { console.log(bad.length ? '\n실패 ' + bad.length : '\n모두 통과'); process.exitCode = bad.length ? 1 : 0; }
module.exports = { bad, world, doc, put, C };
