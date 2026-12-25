// [2026.12.23 S-0021·S-0188] 장부 파일 찾기 안전장치 · 조정대상지역 빈칸 알림 · 증여 칸 이름 앞머리 — 진짜 CaseLedger.js·AdjArea.js를 흉내 드라이브로 돌린다
//   node tools/ledger-file-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };

function mkCtx() {
  const files = {}; let seq = 0; const cache = {};
  const mkFile = (name, body) => { const id = 'F' + (++seq); const f = { id, name, body, trashed: false, getId: () => id, getSize: () => f.body.length, isTrashed: () => f.trashed, getBlob: () => ({ getDataAsString: () => f.body }), setContent: s => { f.body = s; } }; files[id] = f; return f; };
  const folder = { hide: {}, getFilesByName(name) { const l = Object.values(files).filter(f => f.name === name && !f.trashed && !this.hide[name]); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }, createFile(name, body) { return mkFile(name, body); } };
  const ctx = {
    console, JSON, Math, Date, Object, Array, String, Number, RegExp, Error,
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    DriveApp: { getFileById: id => { if (!files[id]) throw new Error('없음'); return files[id]; } },
    Utilities: { sleep() {} },
    getChiefManagerFolder_: () => ({}), getOrCreateSubfolder_: () => folder,
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), caseProcNow_: () => '2026-12-23 12:00',
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend/CaseLedger.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gs-backend/AdjArea.js'), 'utf8'), ctx);
  ctx.ledgerKbAdopt_ = () => {}; ctx.ledgerKbRelink_ = () => {};
  return { ctx, files, folder, mkFile };
}

// 1) 장부 파일 찾기
{
  const { ctx, files, folder, mkFile } = mkCtx();
  const f1 = mkFile('C1.json', JSON.stringify({ rows: { a: 1 }, adv: { 쟁점: [1, 2] }, obj: { list: [1, 2, 3] } }));
  ok(ctx.ledgerFile_('C1', false) === f1, '이름으로 찾음');
  folder.hide['C1.json'] = true; // 이름 찾기가 한 번 빔
  ok(ctx.ledgerFile_('C1', false) === f1, '이름 찾기가 비어도 기억한 번호로 엶');
  ok(ctx.ledgerFile_('C1', true) === f1, '쓰기 때도 새 파일 안 만듦');
  ok(Object.keys(files).length === 1, '파일 하나 그대로');
  // 기억한 번호도 못 열면 쓰기는 멈춤
  f1.trashed = true;
  let threw = false; try { ctx.ledgerFile_('C1', true); } catch (e) { threw = /멈췄습니다/.test(e.message); }
  ok(threw, '기억한 번호를 못 열면 새 빈 장부를 만들지 않고 멈춤');
  ok(Object.keys(files).length === 1, '멈춘 뒤에도 파일 하나');
  // 같은 이름 둘이면 큰 것
  const small = mkFile('C2.json', '{}'), big = mkFile('C2.json', JSON.stringify({ rows: { x: 1 }, adv: { 권고: [1] } }));
  ok(ctx.ledgerFile_('C2', false) === big, '같은 이름 둘이면 쌓인 것이 많은 파일');
  // 처음 보는 사건은 새로
  const n0 = Object.keys(files).length; const nf = ctx.ledgerFile_('C3', true);
  ok(nf && Object.keys(files).length === n0 + 1, '처음 보는 사건은 새 장부');
  ok(ctx.ledgerFile_('C4', false) === null, '없는 사건 읽기는 없음');
  // 쓰기 한 바퀴: 넥스가 쌓은 것 그대로
  const { ctx: c2, folder: fo2, mkFile: mk2 } = mkCtx();
  mk2('C9.json', JSON.stringify({ rows: { 'g.giftAmount': { v: 1 } }, adv: { 쟁점: [{ t: 'a' }] }, obj: { list: [{ id: 'o2' }, { id: 'o3' }] }, taxes: { list: ['양도'] } }));
  c2.ledgerFile_('C9', false); fo2.hide['C9.json'] = true;
  c2.ledgerMutate_('C9', L => { L.rows['g.giftRelation'] = { v: '자' }; });
  const after = JSON.parse(c2.ledgerFile_('C9', false).body);
  ok(after.obj.list.length === 2 && after.adv.쟁점.length === 1 && after.taxes.list[0] === '양도', '이름 찾기가 빈 때 쓰기 뒤에도 물건·자문·세목 그대로');
}

// 2) 증여 칸 이름 앞머리
{
  const { ctx } = mkCtx();
  const r = ctx.ledgerFixPath_('giftDebtAssumed');
  ok(r.path === 'g.giftDebtAssumed' && /옮겨/.test(r.note || ''), 'giftDebtAssumed → g.giftDebtAssumed');
  ok(ctx.ledgerFixPath_('giftAmount').path === 'g.giftAmount', '예전 별칭 그대로');
  ok(!!ctx.ledgerFixPath_('noSuchFieldName').error, '모르는 이름은 그대로 거절');
}

// 3) 조정대상지역 빈칸
{
  const { ctx } = mkCtx();
  const asked = []; ctx.ledgerAsk_ = (id, q) => { asked.push(q); return { ok: true }; };
  const mk = (loc, mh, adj) => ({ state: { transferSellers: [{ multiHouseCount: mh }], transferContracts: [{ id: 'c0', date: '2027-04-30' }], transferAssets: [Object.assign({ assetType: 'house', assetLocation: loc, transferContractId: 'c0' }, adj === undefined ? {} : { isAdjustedArea: adj })] } });
  let cs = mk('경기 안양시 동안구 평촌동', 2);
  let o = ctx.ledgerAdjFill_({ id: 'X' }, cs, '넥스');
  ok(cs.state.transferAssets[0].isAdjustedArea === true && o.info.length === 1 && !o.warn.length, '이력표로 조정 — 계산에 넣음');
  cs = mk('경기 안양 평촌', 2); asked.length = 0;
  o = ctx.ledgerAdjFill_({ id: 'X' }, cs, '넥스');
  ok(cs.state.transferAssets[0].isAdjustedArea === undefined && o.warn.length === 1 && asked.length === 1 && /a0\.isAdjustedArea/.test(asked[0].path), '구 없는 주소 — ⚠ 알림·물어볼 것');
  cs = mk('경기 안양시 동안구 평촌동', 1);
  o = ctx.ledgerAdjFill_({ id: 'X' }, cs, '넥스');
  ok(!o.info.length && !o.warn.length && cs.state.transferAssets[0].isAdjustedArea === undefined, '1주택이면 건드리지 않음');
  cs = mk('경기 안양시 동안구 평촌동', 2, false);
  o = ctx.ledgerAdjFill_({ id: 'X' }, cs, '넥스');
  ok(cs.state.transferAssets[0].isAdjustedArea === false && !o.info.length, '정한 칸(아니오)은 그대로');
  // 주소 맞추기
  const at = (a, d) => ctx.caseProcAdjAreaAt_(a, d).판정;
  ok(at('경기 안양 평촌', '2027-04-30') === '확인 필요', '「안양」만 — 확인 필요(예전엔 비조정)');
  ok(at('경기 의왕 내손동', '2027-04-30') === '조정', '「의왕」만 — 조정');
  ok(at('경기도 남양주시 별내동', '2027-04-30') === '비조정', '남양주를 양주로 잡지 않음');
  ok(at('경기 안양시 만안구 안양동', '2027-04-30') === '비조정', '만안구 그대로');
}

console.log((fail ? '✗ ' : '✓ ') + '장부 파일·조정대상지역·증여 칸 이름 — 통과 ' + pass + ' / 실패 ' + fail);
process.exit(fail ? 1 : 0);
