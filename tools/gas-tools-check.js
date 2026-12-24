// [2026-12-24] GAS 도구 고쳐 쓰기 — 권역 판정·잘못 읽힌 자산 지우기/되살리기·서류 규칙표·단추 결과 (node tools/gas-tools-check.js, 가짜 자료만)
const fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..', 'gs-backend'), rd = (f) => fs.readFileSync(path.join(G, f), 'utf8').replace(/\r\n/g, '\n');
let bad = 0, n = 0; const ok = (c, w, g) => { n++; if (!c) { bad++; console.log('✗', w, g === undefined ? '' : JSON.stringify(g).slice(0, 300)); } };
const J = (o) => JSON.parse(JSON.stringify(o));
const fn = (src, name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('없음 ' + name); const j = src.indexOf('\n}', i); const one = src.slice(i + 1, src.indexOf('\n', i + 1)); return /\}\s*(\/\/.*)?$/.test(one) && (one.match(/{/g) || []).length === (one.match(/}/g) || []).length ? one : src.slice(i + 1, j + 2); };
const code = rd('Code.js'), led = rd('CaseLedger.js');
// ① 권역
{
  const x = vm.createContext({}); vm.runInContext(fn(code, 'cpZone_'), x);
  const t = (j, s, g) => x.cpZone_(j, s, g);
  let r = t('서울특별시 종로구 청운동 1', '서울특별시', '종로구'); ok(r.zone === '과밀억제권역' && r.sure, '서울', r);
  r = t('경기도 시흥시 정왕동 1', '경기도', '시흥시'); ok(r.zone === '과밀억제권역' && !r.sure && r.note, '시흥 — 확인 필요', r);
  r = t('경기도 안산시 단원구 고잔동 1', '경기도', '안산시'); ok(r.zone === '성장관리권역' && r.sure, '안산', r);
  r = t('경기도 가평군 가평읍 1', '경기도', '가평군'); ok(r.zone === '자연보전권역', '가평', r);
  r = t('부산광역시 해운대구 우동 1', '부산광역시', '해운대구'); ok(r.zone === '' && r.sure, '부산', r);
  r = t('경기도 남양주시 산1', '경기도', '남양주시'); ok(!r.sure, '남양주 동 모름', r);
  r = t('경기도 남양주시 평내동 1', '경기도', '남양주시'); ok(r.zone === '과밀억제권역' && r.sure, '남양주 평내동', r);
}
// ② 자산 지우기
{
  let L, sv, cse; const x = vm.createContext({ console });
  ['ledgerGoneSame_', 'ledgerAssetGone_', 'ledgerShiftKeys_', 'ledgerCutKeys_', 'ledgerGoneFilter_', 'ledgerAssetDrop_', 'ledgerAssetRows_'].forEach((f) => vm.runInContext(fn(led, f), x));
  Object.assign(x, { tcLocSame_: (a, b) => String(a).replace(/\s/g, '') === String(b).replace(/\s/g, ''), ledgerLoad_: () => L, ledgerLogTo_: (l, o) => { (l.log = l.log || []).push(o); }, caseProcNow_: () => 'T', trcHash_: (s) => JSON.stringify(s).length + 'h',
    ledgerMutate_: (id, f) => { const c = J(L), r = f(c); if (r && r.ok !== false) L = c; return r; }, caseProcPatch_: (id, f) => { f(sv); }, work_updateCase: (o) => { cse.사건개요 = J(o.사건개요); return { success: true, case: { 수정일: 'M2' } }; } });
  const row = (v, k) => ({ v, src: { kind: k || '서류' } }), LOC = ['가나시 다동 1', '가나시 다동 2', '가나시 다동 3'];
  const reset = () => { L = { rows: {} }; LOC.forEach((l, i) => { L.rows['a' + i + '.assetLocation'] = row(l); L.rows['a' + i + '.transferPrice'] = row(String(100 + i)); }); L.rows['x.y'] = row('그대로');
    sv = { trCalc: { state: { transferAssets: LOC.map((l, i) => ({ assetLocation: l, transferPrice: 100 + i })), transferContracts: [{ d: 1 }] }, src: { 'a0.transferPrice': 's0', 'a1.transferPrice': 's1', 'a2.transferPrice': 's2' }, hash: '' } };
    cse = { id: 'C', 수정일: 'M1', 사건개요: { 물건목록: LOC.map((l) => ({ assetLocation: l })), 물건수: '3' } }; };
  reset(); const L0 = J(L.rows), S0 = J(sv.trCalc.state), Q0 = J(sv.trCalc.src);
  let r = x.ledgerAssetDrop_(cse, { id: 'a1', why: '잘못 읽음' }, '넥스');
  ok(r.ok && Object.keys(L.rows).filter((k) => /^a/.test(k)).length === 4 && L.rows['a1.assetLocation'].v === LOC[2], '가운데 자산 지우고 번호 당김', r);
  ok(sv.trCalc.state.transferAssets.length === 2 && sv.trCalc.src['a1.transferPrice'] === 's2' && !sv.trCalc.src['a2.transferPrice'], '계산기 입력도 같이', sv.trCalc);
  ok(cse.사건개요.물건목록.length === 2 && cse.사건개요.물건수 === '2', '처리개요 물건도 같이', cse.사건개요);
  ok(L.rows['x.y'].v === '그대로', '다른 줄 그대로');
  const S = { state: { transferAssets: LOC.map((l) => ({ assetLocation: l })) }, src: J(Q0) };
  ok(x.ledgerGoneFilter_('C', S) === 1 && S.state.transferAssets.length === 2 && S.src['a1.transferPrice'] === 's2', '서류를 다시 읽어도 안 살아남', S);
  r = x.ledgerAssetDrop_(cse, { undo: true }, '세무사님');
  ok(r.ok && JSON.stringify(Object.keys(L.rows).sort().map((k) => [k, L.rows[k].v])) === JSON.stringify(Object.keys(L0).sort().map((k) => [k, L0[k].v])), '되살리면 장부가 처음과 같음', L.rows);
  ok(JSON.stringify(sv.trCalc.state.transferAssets) === JSON.stringify(S0.transferAssets) && JSON.stringify(Object.entries(sv.trCalc.src).sort()) === JSON.stringify(Object.entries(Q0).sort()), '계산기 입력도 처음과 같음', sv.trCalc.src);
  ok(cse.사건개요.물건목록.length === 3 && x.ledgerGoneFilter_('C', { state: J(S0), src: {} }) === 0, '되살린 뒤엔 안 거름');
  reset(); L.rows['a1.transferPrice'] = row('777', '세무사님');
  r = x.ledgerAssetDrop_(cse, { id: 'a1' }, '넥스'); ok(r.ok === false && L.rows['a1.transferPrice'].v === '777', '세무사님 칸이 있으면 넥스가 못 지움', r);
  ok(x.ledgerAssetDrop_(cse, { id: 'a1' }, '세무사님').ok, '세무사님은 지움'); ok(x.ledgerAssetDrop_(cse, { undo: true }, '넥스').ok === false, '세무사님이 지운 것은 넥스가 못 되살림');
  ok(x.ledgerAssetDrop_(cse, { id: 'a9' }, '세무사님').ok === false && x.ledgerAssetDrop_(cse, {}, '세무사님').ok === false, '없는 번호·빈 번호 거절');
  reset(); L.rows['a1.assetLocation'] = row(LOC[0]); sv.trCalc.state.transferAssets[1].assetLocation = LOC[0]; cse.사건개요.물건목록[1].assetLocation = LOC[0];
  x.ledgerAssetDrop_(cse, { id: 'a1' }, '세무사님'); const S2 = { state: { transferAssets: [LOC[0], LOC[0], LOC[2]].map((l) => ({ assetLocation: l })) }, src: {} };
  x.ledgerGoneFilter_('C', S2); ok(S2.state.transferAssets.length === 2 && S2.state.transferAssets[0].assetLocation === LOC[0], '같은 소재지가 둘이던 것은 하나만 거름', S2.state);
}
// ③ 서류 규칙표
{
  let txt = null, kept = null, cache = {}, rows = { 'doc:f1.role': { v: '기타', src: { file: '가가나나확인서.pdf', kind: '규칙' } }, 'doc:f2.role': { v: '계약서', src: { file: '매매계약서.pdf', kind: '규칙' } } };
  const file = { getBlob: () => ({ getDataAsString: () => txt }), setContent: (t) => { txt = t; } }, it = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  const kf = { getBlob: () => ({ getDataAsString: () => kept }), setContent: (t) => { kept = t; } };
  const dir = { getFilesByName: (nm) => /보관/.test(nm) ? it(kept === null ? [] : [kf]) : it(txt === null ? [] : [file]), createFile: (nm, t) => { if (/보관/.test(nm)) { kept = t; return kf; } txt = t; return file; } };
  const x = vm.createContext({ console, CacheService: { getScriptCache: () => ({ get: (k) => cache[k] === undefined ? null : cache[k], put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    getNetaxRootFolder_: () => ({ getFoldersByName: () => it([dir]) }), ledgerLoad_: () => ({ rows }), caseProcLoad_: () => ({}), caseProcLog_() {} });
  vm.runInContext(rd('DocRules.js'), x); const c = { id: 'C1', 사건명: '가상' }, s = (b) => x.docRulesStep_(c, b);
  let r = s({ do: 'preview', kind: 'doctype', word: '가가나나 확인서', to: '사실확인서', scope: 'all' }); ok(r.ok && r.n === 1 && txt === null, '저장 전 — 몇 줄 바뀌는지만 보임', r);
  r = s({ do: 'save', kind: 'doctype', word: '가가나나 확인서', to: '사실확인서', scope: 'all' }); ok(r.ok, '저장', r);
  r = s({ do: 'save', kind: 'title', word: '별지 확인란', scope: 'case' }); ok(r.ok && x.docRulesFor_('C1').title.length === 1 && x.docRulesFor_('C2').title.length === 0 && x.docRulesFor_('C2').doctype.length === 1, '이 사건만/모든 사건', x.docRulesFor_('C2'));
  ok((x.docRulesGuess_(x.docRulesFor_('C2'), '가가나나확인서.pdf', '') || {}).kind === '사실확인서', '종류 맞춤');
  ok(s({ do: 'save', kind: 'doctype', word: '가가나나 확인서', to: '계약서', scope: 'all', by: '넥스' }).error, '세무사님 규칙은 넥스가 못 바꿈');
  ok(s({ do: 'save', kind: 'title', word: '가', scope: 'all' }).error && s({ do: 'save', kind: 'title', word: '900101' + '-' + '1234567', scope: 'all' }).error, '한 글자·주민번호 거절');
  r = s({ do: 'back' }); ok(r.ok && r.items.length === 1, '직전 판으로', r); r = s({ do: 'back' }); ok(r.ok && r.items.length === 0, '처음과 같음', r);
  s({ do: 'save', kind: 'title', word: '새 제목', scope: 'all' }); const keep = txt; txt = '{깨짐'; cache = {}; vm.runInContext('DOCRULES_MEMO_ = null', x);
  ok(x.docRulesFor_('C1').title.length === 0 && s({ do: 'list' }).broken, '깨지면 원래 규칙으로·화면에 알림'); ok(s({ do: 'save', kind: 'title', word: '다른 제목', scope: 'all' }).error && txt === '{깨짐', '깨진 표는 덮지 않음');
  r = s({ do: 'back' }); ok(r.ok && txt === keep, '깨진 표를 저장본으로 되살림', r);
}
console.log(bad ? '✗ ' + bad + '/' + n : '통과 ' + n); process.exit(bad ? 1 : 0);
