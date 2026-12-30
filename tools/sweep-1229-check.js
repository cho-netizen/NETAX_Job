// 2026-12-29 개선후보 일소 — 실거래 0건 안내·개편 전 코드로 다시 찾기, 넥스 파일 고치기에서 이름·경로로 찾기 (진짜 서버 함수, 가짜 드라이브)
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../gs-backend/Code.js'), 'utf8').replace(/\r/g, '');
const cut = n => { const i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error(n + ' 없음'); return src.slice(i, src.indexOf('\n}', i) + 2); };
let bad = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' — ' + JSON.stringify(x))); if (!c) bad++; };
const it = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const F = (id, name) => ({ getId: () => id, getName: () => name, isTrashed: () => false });
const D = (name, files, dirs) => ({ getName: () => name, getFilesByName: n => it(files.filter(f => f.getName() === n)), getFoldersByName: n => it(dirs.filter(d => d.getName() === n)), getFolders: () => it(dirs) });
const root = D('사건', [F('ID_A', '메모.md')], [D('보고서', [F('ID_B', '종합검토서.md'), F('ID_C', '겹침.md')], []), D('제출자료', [F('ID_D', '겹침.md')], []), D('_이전판', [F('ID_E', '종합검토서.md')], [])]);
const got = [], ctx = { console, asked: [],
  DriveApp: { getFolderById: () => root, getFileById: id => { got.push(id); throw new Error('여기까지'); } },
  editInputFix_: x => x, rePriceOnce_: null };
vm.createContext(ctx);
const konst = /const RE_ICN_OLD_ = .*/.exec(src)[0];
vm.runInContext(konst + ['reOldLawd_', 'reEmptyNote_', 'toolLookupRealEstatePrice', 'nxFileByName_', 'toolEditDriveFile_'].map(cut).join(''), ctx);
const price = (f, l, ym) => { ctx.asked = []; ctx.rePriceOnce_ = (t, c, y) => { ctx.asked.push(c); return f(c); }; return ctx.toolLookupRealEstatePrice('apt', l, ym); };
let r = price(c => ({ items: c === '28140' ? [{ aptNm: '가' }] : [] }), '28999', '202605');
ok('새 인천 코드 0건 → 개편 전 코드로 찾음', r.items.length === 1 && ctx.asked[0] === '28999' && ctx.asked.includes('28140'), [r, ctx.asked]);
r = price(() => ({ items: [] }), '11680', '202605');
ok('다른 지역 0건 → 한 번만 묻고 까닭 안내', r.items.length === 0 && !!r.note && ctx.asked.length === 1, [r, ctx.asked]);
r = price(() => ({ items: [{}] }), '28999', '202605');
ok('거래가 있으면 다시 안 물음', ctx.asked.length === 1 && r.items.length === 1, ctx.asked);
r = price(() => ({ error: '열쇠' }), '28999', '202605');
ok('오류는 그대로', r.error === '열쇠', r);
const edit = id => { got.length = 0; return ctx.toolEditDriveFile_({ fileId: id, old_text: '가나', new_text: '다라' }, { caseFolderId: 'x' }); };
edit('보고서/종합검토서.md'); ok('경로로 하나 찾음', got[0] === 'ID_B', got);
edit('종합검토서.md'); ok('이름만 — 「_」 보관 폴더는 안 봄', got[0] === 'ID_B', got);
r = edit('겹침.md'); ok('둘이면 고치지 않고 후보', got.length === 0 && r.후보.length === 2, r);
r = edit('없는것.md'); ok('없으면 까닭', got.length === 0 && /찾지 못했다/.test(r.error), r);
edit('1AbC_d-9xyzABCDEFGHIJKLMN'); ok('파일 번호는 그대로', got[0] === '1AbC_d-9xyzABCDEFGHIJKLMN', got);
// S-0154 — 웹 도구와 넥스 도구를 같이 부른 차례
vm.runInContext(['aiPairServerTools_', 'aiServerToolWaiting_', 'aiDropToolSearch_'].map(cut).join(''), ctx);
const U = { role: 'user', content: '물음' }, W = { type: 'server_tool_use', id: 's1', name: 'web_fetch' }, T = { type: 'tool_use', id: 't1', name: 'x' }, R = { type: 'tool_result', tool_use_id: 't1', content: '값' }, N = { type: 'text', text: '되새김' }, WR = { type: 'web_fetch_tool_result', tool_use_id: 's1' };
const A = (...c) => ({ role: 'assistant', content: c }), Q = (...c) => ({ role: 'user', content: c }), ty = m => m.map(x => Array.isArray(x.content) ? x.content.map(b => b.type).join('+') : 'str').join(' / ');
const pair = (m, on) => ty(ctx.aiPairServerTools_(m, on));
ok('기다리는 웹 도구 — 덧붙인 글만 뺌', pair([U, A(W, T), Q(R, N)], true) === 'str / server_tool_use+tool_use / tool_result', pair([U, A(W, T), Q(R, N)], true));
ok('이어 받은 뒤에도 그 자리 글 없음', pair([U, A(W, T), Q(R, N), A(WR, N), Q(N)], true) === 'str / server_tool_use+tool_use / tool_result / web_fetch_tool_result+text / text', 0);
ok('도구를 거둔 요청이면 부름을 걷음', pair([U, A(W, T), Q(R, N)], false) === 'str / tool_use / tool_result+text', 0);
ok('끝내 안 온 옛 부름은 걷음', pair([U, A(W), Q(N)], true) === 'str / text / text', 0);
ok('짝 있는 것은 그대로', pair([U, A(W, WR, T), Q(R, N)], true) === 'str / server_tool_use+web_fetch_tool_result+tool_use / tool_result+text', 0);
// [2026-12-30] 단계 한도 마무리 — 도구 찾기 자취(tool_reference)만 걷고 웹 도구·넥스 도구는 그대로
{ const S = { type: 'server_tool_use', id: 's9', name: 'tool_search_tool_bm25' }, SR = { type: 'tool_search_tool_result', tool_use_id: 's9', content: {} };
  ok('도구 찾기 자취만 걷음', ty(ctx.aiDropToolSearch_([U, A(S, SR, W, WR, T), Q(R)])) === 'str / server_tool_use+web_fetch_tool_result+tool_use / tool_result', 0);
  ok('자취뿐인 차례는 글 한 줄로', ty(ctx.aiDropToolSearch_([U, A(S, SR)])) === 'str / text', 0); }
ok('기다림 알아봄', ctx.aiServerToolWaiting_([U, A(W, T), Q(R)]) && !ctx.aiServerToolWaiting_([U, A(W, WR, T), Q(R)]), 0);
// S-0270 — 공동주택가격 조회가 환산취득가액 계산 칸으로 이어짐
vm.runInContext(['assemblePnu_', 'cpOfficialYear_', 'officialPriceForNex_'].map(cut).join(''), ctx);
const table = { 2009: 210000000, 2010: 230000000, 2026: 540000000 }; let years = [];
ctx.handleLookupOfficialPrice = b => { years.push(b.stdrYear); return table[b.stdrYear] ? { price: table[b.stdrYear], stdrYear: b.stdrYear } : b.stdrYear ? { error: '자료 없음' } : { price: 1, stdrYear: '2026' }; };
const op = x => { years = []; return ctx.officialPriceForNex_(Object.assign({ priceKind: 'apartment', admCd: '9999900100', mtYn: '0', lnbrMnnm: '77', ho: '804' }, x)); };
r = op({ acquisitionDate: '2010-03-11', transferDate: '2026-08-20' });
ok('취득일이 그해 공시 전이면 앞해 값·두 칸 채움', years.join() === '2009,2026' && r.next.tool === 'calculate_transfer_tax' && r.next.fields.acquisitionStandardPriceForConversion === 210000000 && r.next.fields.transferStandardPriceForConversion === 540000000 && !r.missing.length, r);
r = op({ acquisitionDate: '2001-07-02', transferDate: '2026-08-20' });
ok('최초 공시 전 취득 — 양도 쪽은 살리고 환산 도구 안내', years.join() === '2026' && !('acquisitionStandardPriceForConversion' in r.next.fields) && r.next.fields.transferStandardPriceForConversion === 540000000 && /calculate_pre_notice_standard_price/.test(r.missing[0]), r);
r = op({ acquisitionDate: '2012-07-02', transferDate: '2026-08-20' });
ok('하나 실패하면 까닭을 싣고 지어내지 않음', /2012년 공시/.test(r.missing[0]) && Object.keys(r.next.fields).length === 1, r);
r = op({ acquisitionDate: '12.7.2' }); ok('둘 다 못 찾으면 오류로', !!r.error && !r.next, r);
r = op({}); ok('날짜 없으면 예전처럼 한 해 값 + 다음 도구', r.price === 1 && years.length === 1 && r.next.tool === 'calculate_transfer_tax', r);
r = op({ priceKind: 'officetel', stdrYear: '2026' }); ok('오피스텔은 그대로', r.price === 540000000 && !r.next, r);
r = op({ admCd: '' }); ok('주소가 없으면 안 물음', !!r.error && !years.length, r);
const nt = fs.readFileSync(path.join(__dirname, '../gs-backend/NexTools.html'), 'utf8');
ok('계산 도구에 그 칸이 실제로 있음', ['acquisitionStandardPriceForConversion', 'transferStandardPriceForConversion'].every(k => nt.includes('        ' + k + ': {')), 0);
// S-0210 — 작은 서버 연결이 끊긴 첫 번은 적지 않고 job 서버로, 서버 오류 글·두 번째부터는 적음
const gb = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/gasbridge.html'), 'utf8').replace(/\r/g, '');
const cutIn = (s, a) => { const i = s.indexOf(a), ind = /^ */.exec(s.slice(s.lastIndexOf('\n', i) + 1))[0]; return s.slice(i, s.indexOf('\n' + ind + '}', i) + ind.length + 2); };
const netLine = /function sideNetCut\(err\)\{.*\}/.exec(gb)[0], postFn = cutIn(gb, 'function post(fnName, args){');
const sideRun = async errs => { const c = { window: {}, setTimeout: () => 0, clearTimeout: () => {}, SIDE_HEDGE_MS: 9, isBkAction: () => false, SOLO_ACTIONS: {}, shadowCheck: () => {}, sv: { fails: 0 }, logs: [], jobs: 0, Promise, Number, String };
  c.sideServerFor = () => c.sv.off ? null : c.sv; c.sideLog = (s, w) => c.logs.push(w); c.viaSide = () => Promise.reject(new Error(errs.shift())); c.send = a => { c.jobs++; a[0].resolve('답'); }; c.queue = []; c.BATCH_MAX = 1; c.flush = () => { c.queue.splice(0).forEach(q => q.resolve('답')); };
  vm.createContext(c); vm.runInContext(netLine + '\n' + postFn, c); const n = errs.length, res = []; for (let i = 0; i < n; i++) res.push(await c.post('manageApp_call', ['work_get_cases', {}, 't'])); return { logs: c.logs.length, res, off: !!c.sv.off }; };
// S-0148 — 고칠 문서를 모르는 수정안
const ai = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/aichat.html'), 'utf8').replace(/\r/g, '');
const pro = (file, text) => { const c = { toasts: [], opened: [], shown: 0, nxAiPreviewFile: file, nxAiPreviewText: text, nxAiPanes_: () => true, nxAiOpenBig_: () => {}, nxAiPvShowTab_: () => { c.shown++; }, nxAiToast_: m => c.toasts.push(m), nxAiEl_: () => null, nxAiPvTextMode_: () => {}, nxAiOpenPreview_: f => { c.opened.push(f.name); return Promise.resolve(); } };
  vm.createContext(c); vm.runInContext(cutIn(ai, 'function nxAiShowProposal_('), c); let e = ''; try { c.nxAiShowProposal_(null, '새 글'); } catch (x) { e = x.message; } return { e, t: c.toasts, o: c.opened, s: c.shown }; };
r = pro(null, null); ok('고칠 문서를 모르면 오류 대신 알림', !r.e && r.t.length === 1 && !r.o.length, r);
r = pro({ id: 'x', name: '가.md' }, '옛 글'); ok('연 문서가 있으면 거기에 띄움', !r.e && r.s === 1 && !r.o.length, r);
(async () => {
  let s = await sideRun(['Failed to fetch']); ok('연결 끊김 한 번 — 답은 받고 오류로 안 적음', s.logs === 0 && s.res[0] === '답' && !s.off, s);
  s = await sideRun(['signal is aborted without reason', 'Failed to fetch']); ok('연달아 두 번 — 적고 그 서버를 끔', s.logs === 1 && s.off && s.res[1] === '답', s);
  s = await sideRun(['시트를 찾지 못했습니다']); ok('서버가 준 오류 글은 처음부터 적음', s.logs === 1 && s.res[0] === '답', s);
  console.log(bad ? '실패 ' + bad : '모두 통과'); process.exit(bad ? 1 : 0);
})();
