// [2026-12-03 셀프개선 장부] 흉내 시험 — node tools/selfimprove-check.js [실제 _개선후보.json 경로]
//  SelfImprove.js를 그대로 싣고 시트·속성·드라이브·텔레그램을 흉내 낸다:
//  새로 → 고치는 중 → 반영됨([개선#S-]·고친 커밋) → 효과 확인(7일) · 다시 생김 · 안 보임(14일) · 되살아남 · 요청 흐름 · 씨앗 · 넘김/닫음 까닭 · 긴급 텔레그램 · 브리핑 줄
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SRC = fs.readFileSync(path.join(root, 'gs-backend/SelfImprove.js'), 'utf8');

function env() {
  const props = {}, tg = [], files = {};
  let grid = []; // 시트 값(머리줄 포함)
  let today = '2026-12-03', routineLast = { date: '2026-11-30' };
  const range = (r, c, nr, nc) => ({
    setValues: v => { for (let i = 0; i < nr; i++) { grid[r - 1 + i] = grid[r - 1 + i] || []; for (let j = 0; j < nc; j++) grid[r - 1 + i][c - 1 + j] = v[i][j]; } return range(r, c, nr, nc); },
    getDisplayValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(String(((grid[r - 1 + i] || [])[c - 1 + j]) ?? '')); o.push(row); } return o; },
    clearContent: () => { for (let i = 0; i < nr; i++) if (grid[r - 1 + i]) for (let j = 0; j < nc; j++) grid[r - 1 + i][c - 1 + j] = ''; },
    setNumberFormat: () => range(r, c, nr, nc), setFontWeight: () => range(r, c, nr, nc), setHorizontalAlignment: () => range(r, c, nr, nc), setBackground: () => range(r, c, nr, nc), setDataValidation: () => {}
  });
  const sheet = { _name: 'Sheet1', setName(n) { this._name = n; }, getLastRow: () => { let n = 0; grid.forEach((r, i) => { if (r && r.some(x => String(x ?? '') !== '')) n = i + 1; }); return n; }, getRange: range, setFrozenRows() {}, setColumnWidth() {} };
  const ss = { getId: () => 'SS1', getUrl: () => 'https://docs.google.com/spreadsheets/d/SS1', getSheetByName: n => (sheet._name === n ? sheet : null), getSheets: () => [sheet] };
  const ctx = {
    JSON, Math, Number, String, Object, Array, RegExp, Date, console, isNaN,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { formatDate: (d, tz, f) => (f === 'yyyy-MM-dd' ? today : today + ' 02:10') },
    SpreadsheetApp: { create: () => ss, openById: id => { if (id !== 'SS1') throw new Error('없음'); return ss; }, newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } }) },
    DriveApp: { getFileById: () => ({ moveTo() {} }) },
    or_actor_: () => null, // 업무지시 자리에서 부른 것이 아님 — 그 갈래는 delegate-check.js
    getChiefManagerFolder_: () => ({}),
    ai_convFolder_: () => ({ getFilesByName: n => ({ hasNext: () => n in files, next: () => ({ setContent: t => { files[n] = t; } }) }), createFile: (n, t) => { files[n] = t; } }),
    commRoutineLog_: () => ({ last: routineLast }),
    withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), tg_ready_: () => true, tg_send_: t => { tg.push(t); return { ok: true }; }
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  return { ctx, props, tg, files, grid: () => grid, day: d => { today = d; }, rows: () => ctx.si_read_(ctx.si_book_().sh), patch: (fp, ch) => { const sh = ctx.si_book_().sh, rs = ctx.si_read_(sh); rs.forEach(o => { if (o.fp === fp) Object.assign(o, ch); }); ctx.si_write_(sh, rs); }, routine: r => { routineLast = r; } };
}
const byFp = (e, fp) => e.rows().filter(o => o.fp === fp)[0];
const err = (m, n) => ({ kind: 'js', where: 'dashboard', message: m, count: n || 2 });
const R = o => Object.assign({ requestsOk: true, requests: [], requestsAwaitingConfirm: [], errors: [], selfCheck: { fails: [] }, paid: { repeats: [] }, headline: [] }, o || {});

// 1. 처음 — 씨앗 20줄 + 후보
let e = env();
let s = e.ctx.si_sync_(R({ errors: [err('표가 없음 12')], requests: [{ id: 'R2611161717', at: '2026-11-16 17:17', text: '증여세 사건에서 엉뚱한 세목 계산', urgent: true, status: '접수' }] }));
let rows = e.rows();
ok(rows.filter(o => /^man:gasify:/.test(o.fp)).length === 20, '씨앗 20줄 ' + rows.filter(o => /^man:gasify:/.test(o.fp)).length);
ok(rows.filter(o => /^man:gasify:[TB]/.test(o.fp) && o.status === '고치는 중' && o.commit === 'aea03342').length === 9, '당장 됨·보완하면 됨 9줄 고치는 중');
ok(rows.filter(o => /^man:gasify:[NX]/.test(o.fp) && o.status === '닫음' && /넥스 몫/.test(o.why)).length === 11, '불가능·절대 안 됨 11줄 닫음');
const errFp = 'err:js|dashboard|표가 없음 #';
ok(byFp(e, errFp) && byFp(e, errFp).status === '새로' && byFp(e, errFp).pri === 2, '오류 새로·보통');
const req = byFp(e, 'req:R2611161717');
ok(req && req.pri === 1 && req.req === 'R2611161717', '긴급 건의 급함 1');
ok(/^S-\d{4}$/.test(req.id), '번호 S-0000 꼴 ' + req.id);
ok(new Set(rows.map(o => o.id)).size === rows.length, '번호 겹침 없음');
ok(s.open >= 2 && s.urgent === 1 && s.top.length >= 1 && s.top[0].id === req.id, '요약 위 줄 = 긴급 건의 ' + JSON.stringify(s.top[0]));
ok(e.files['_셀프개선_요약.json'] && JSON.parse(e.files['_셀프개선_요약.json']).top.length >= 1, 'PC 세션용 요약 파일');
ok(e.tg.length === 0 && req.first === '2026-11-16', '처음 본 날 = 건의 날짜(11-16) — 봇 독촉은 안 보냄(12-17 봇 글 줄이기, 아침 브리핑에) ' + req.first);
// 2. 같은 날 다시 — 새 줄·본 횟수 그대로(멱등)
const n1 = e.rows().length;
e.ctx.si_sync_(R({ errors: [err('표가 없음 99')], requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
ok(e.rows().length === n1 && byFp(e, errFp).seen === 1, '같은 날 다시 돌려도 같음');
// 3. 다음 날 — 본 횟수 오름
e.day('2026-12-04'); e.ctx.si_sync_(R({ errors: [err('표가 없음 7')], requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
ok(byFp(e, errFp).seen === 2 && byFp(e, errFp).last === '2026-12-04', '다음 날 본 횟수 2');
// 4. 긴급 3일 넘게 새로 → 하루 한 번 텔레그램
e.day('2026-12-06'); e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }], errors: [err('표가 없음 1')] }));
e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }], errors: [err('표가 없음 1')] }));
ok(e.tg.length === 0, '긴급 건의가 묵어도 날마다 봇 독촉 안 함(17일 14통 — 12-17 봇 글 줄이기) ' + e.tg.length);
e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }], errors: [err('표가 없음 1')] }), { tg: true });
ok(e.tg.length <= 1 && (e.tg.length === 0 || /긴급 건의/.test(e.tg[0])), '일부러 부르면(opt.tg) 예전 알림 함수는 그대로 ' + e.tg.length);
let e6 = env(); e6.ctx.si_sync_(R({ requests: [{ id: 'R9', at: '2026-12-02 10:00', text: '새 긴급', urgent: true, status: '접수' }] })); ok(e6.tg.length === 0, '3일 안 된 긴급은 알림 없음');
// 끝 빈칸 지문 — 같은 날 두 번 맞춰도 줄이 늘지 않음
let e7 = env(); const tail = { kind: 'tool', where: 'case_ledger', message: '넣지 않음 — 근거 서류 원문에 그 문구가 없음 긴 글 ' + 'ㄱ'.repeat(10) + ' 끝', count: 3 }; e7.ctx.si_sync_(R({ errors: [tail, err('공백 끝 메시지' + ' '.repeat(5) + '꼬리')] })); const k7 = e7.rows().length; e7.ctx.si_sync_(R({ errors: [tail, err('공백 끝 메시지' + ' '.repeat(5) + '꼬리')] })); ok(e7.rows().length === k7, '같은 날 두 번 맞춰도 줄 수 같음');
// 5. 배포 기록 — [개선#S-] 커밋 → 반영됨
const errId = byFp(e, errFp).id;
let n = e.ctx.si_markShipped_([{ sha: 'abcdef1234567', msg: '대시보드 표 고침 [개선#' + errId + ']' }]);
ok(n === 1 && byFp(e, errFp).status === '반영됨' && byFp(e, errFp).commit === 'abcdef1' && byFp(e, errFp).shipped === '2026-12-06', '커밋 번호로 반영됨');
// 6. 고친 커밋 칸(씨앗 aea03342) → 반영됨
n = e.ctx.si_markShipped_([{ sha: 'aea03342ffff', msg: '넥스작업의 GAS화 — 당장 되는 넷·보완하면 되는 넷을 GAS로' }]);
ok(n === 9 && e.rows().filter(o => /^man:gasify:[TB]/.test(o.fp) && o.status === '반영됨').length === 9, '고친 커밋 칸으로 9줄 반영됨 ' + n);
ok(e.rows().filter(o => /^man:gasify:[NX]/.test(o.fp) && o.status === '닫음').length === 11, '닫은 줄은 그대로');
// 7. 반영 뒤 7일 안 보이면 효과 확인(씨앗 손 줄은 밤 셈으로 안 바뀜)
e.day('2026-12-13'); e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
ok(byFp(e, errFp).status === '효과 확인' && byFp(e, errFp).confirmed === '2026-12-13', '7일 안 보임 → 효과 확인');
ok(/효과 잼: 반영 전 [\d.]+ → 반영 뒤 0/.test(byFp(e, errFp).why), '효과 확인에 전·후 값 — ' + byFp(e, errFp).why);
// [12-24 RSI 고침] 다시 잴 잣대가 없는 손 줄은 날짜만으로 「효과 확인」이 되지 않는다
{ const T = e.rows().filter(o => /^man:gasify:T/.test(o.fp)); ok(T.length === 4 && T.every(o => o.status === '반영됨' && /효과 못 잼/.test(o.why)), '손 줄은 못 쟀다고 적고 그대로'); }
{ const S = e.ctx.si_summary_(); ok(S.okMonth === e.rows().filter(o => o.status === '효과 확인' && /효과 잼:/.test(o.why)).length && S.loopMonth === 0, '끝까지 간 수는 잰 것만 · 고리로 끝난 것 0'); }
// 일감 열 줄 — 말씀 집계·다른 분 몫 없음
{ const W = e.ctx.si_summary_().work; ok(Array.isArray(W) && W.length <= 10 && W.every(w => { const o = e.rows().filter(x => x.id === w.id)[0]; return o.who === 'Claude' && !/^sv:(word|loop):/.test(o.fp); }), '일감은 고칠 수 있는 줄만 ' + W.length); }
// 8. 효과 확인 뒤 또 보이면 다시 생김
e.day('2026-12-14'); e.ctx.si_sync_(R({ errors: [err('표가 없음 3')], requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
{ // 출처를 못 잰 보고서면 효과로 세지 않음
  ok(e.ctx.si_measured_('perf:느린도구', { perf: { n: 0 } }) === false && e.ctx.si_measured_('perf:느린도구', { perf: { n: 5, median: 1.2 } }) === true && e.ctx.si_measured_('err:x', {}) === false && e.ctx.si_measured_('man:x', { errors: [] }) === false, '재지 못한 출처 가름');
}
ok(byFp(e, errFp).status === '다시 생김' && /또 보임/.test(byFp(e, errFp).why), '다시 생김 ' + byFp(e, errFp).status);
s = e.ctx.si_summary_(); ok(s.again === 1 && e.rows()[0].fp === errFp, '다시 생김이 맨 앞');
// 9. 14일 안 보이면 안 보임 → 다시 나오면 같은 번호로 새로
e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }], errors: [err('새 오류 하나')] }));
e.day('2026-12-29'); e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
ok(byFp(e, errFp).status === '안 보임' && byFp(e, 'err:js|dashboard|새 오류 하나').status === '안 보임', '14일 안 보임');
e.day('2026-12-30'); e.ctx.si_sync_(R({ errors: [err('표가 없음 5')], requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '접수' }] }));
ok(byFp(e, errFp).status === '새로' && byFp(e, errFp).id === errId, '같은 번호로 되살아남');
// 10. 요청 흐름 — 반영됨(확인 기다림) → 목록에서 사라짐 = 세무사님 「잘 됨」 → 효과 확인 · 재오픈 → 다시 생김
e.ctx.si_sync_(R({ requestsAwaitingConfirm: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '반영됨' }] }));
ok(byFp(e, 'req:R2611161717').status === '반영됨', '요청 반영됨');
e.day('2026-12-31'); e.ctx.si_sync_(R({ requests: [{ id: 'R2611161717', text: '증여세', urgent: true, status: '재오픈' }] }));
ok(byFp(e, 'req:R2611161717').status === '다시 생김', '재오픈 → 다시 생김');
e.ctx.si_sync_(R({}));
ok(byFp(e, 'req:R2611161717').status === '효과 확인', '요청이 목록에서 사라짐 → 효과 확인');
// 요청을 못 읽은 밤(requestsOk false)엔 건드리지 않음
let e2 = env(); e2.ctx.si_sync_(R({ requests: [{ id: 'R1', text: 'x', status: '접수' }] }));
e2.day('2026-12-04'); e2.ctx.si_sync_({ requestsOk: false, requests: [] });
ok(byFp(e2, 'req:R1').status === '새로', '요청 못 읽은 밤엔 그대로');
// 11. 넘김·닫음 까닭 필수 · 다시 열기 · 넘김은 밤 셈이 안 바꿈
let r = e.ctx.si_set_({ id: errId, status: '넘김', why: '' });
ok(r.ok === false && /까닭/.test(r.error), '까닭 없이 넘김 못 함');
r = e.ctx.si_set_({ id: errId, status: '넘김', why: '바깥 서비스 고장 — 기다림' });
ok(r.ok && byFp(e, errFp).status === '넘김' && /바깥/.test(byFp(e, errFp).why), '넘김');
e.day('2027-01-02'); e.ctx.si_sync_(R({ errors: [err('표가 없음 8')] }));
ok(byFp(e, errFp).status === '넘김' && byFp(e, errFp).seen >= 2, '넘긴 줄은 다시 보여도 넘김(횟수만)');
r = e.ctx.si_set_({ id: errId, status: '새로' }); ok(r.ok && byFp(e, errFp).status === '새로', '다시 열기');
ok(e.ctx.si_set_({ id: 'S-9999', status: '닫음', why: 'x' }).ok === false, '없는 번호');
ok(e.ctx.si_set_({ id: errId, status: '엉뚱' }).ok === false, '없는 상태');
// 12. 세무사님이 시트에서 고친 상태 존중(고치는 중)
const g = e.grid(), ri = g.findIndex(x => x && x[0] === errId); g[ri][6] = '고치는 중';
e.day('2027-01-20'); e.ctx.si_sync_(R({}));
ok(byFp(e, errFp).status === '고치는 중', '고치는 중은 14일 지나도 그대로');
// 13. 급함 기준표·누가
let e3 = env(); e3.ctx.si_sync_(R({ deployCheck: { ok: false, items: [{ name: '사건 목록', ok: false, msg: '읽기 실패' }] }, selfCheck: { fails: ['양도 사례 3: 세액 다름'] },
  errors: [err('브이월드 502 Bad Gateway')], perf: { median: 14, max: 40 }, auditPending: '📚 지침 점검: 규칙 문제 2건', guideWorkCount: 5,
  gasify: { repeats: [{ kind: 'caseproc-ai', label: '사건처리 AI', pattern: '사건처리AI판단', count: 9, krw: 1300, sample: '사건처리 AI 판단 — [고객]' }] },
  headline: ['정답지 점검 불일치(사건 12) — 다른 칸 3', '🔧 모델 ID 없어짐 경고 — claude-x']
}));
const all = e3.rows().filter(o => !/^man:/.test(o.fp));
const f = (re) => all.filter(o => re.test(o.fp))[0] || {};
ok(f(/^deploy:/).pri === 1 && f(/^self:/).pri === 1, '배포 직후 점검·자가점검 급함 1');
ok(f(/^grp:vworld/).who === '바깥', '바깥 서비스 오류는 바깥(브이월드 묶음)');
ok(f(/^perf:/).pri === 3, '화면 속도 나중');
ok(f(/^audit:/).who === '지침' && f(/^knh:/).who === '지침', '지침 정비는 지침(세무사님) — 알림 줄도 장부에 남김');
ok(f(/^paid:caseproc-ai/).src === '넥스작업 GAS화', '모든 넥스 일 그물 — 사건처리 AI 줄');
ok(!all.some(o => /정답지/.test(o.text)), '정답지 점검은 장부에 안 들어감(㉤)');
ok(f(/^env:/).pri === 1, '모델 ID 없어짐 급함 1');
// 14. 브리핑 줄 — 오늘 새로 생긴 급함만
ok(/셀프개선 급함 새로/.test(e3.ctx.si_briefLine_()), '브리핑 줄 ' + e3.ctx.si_briefLine_());
e3.day('2026-12-04'); e3.ctx.si_sync_(R({})); ok(e3.ctx.si_briefLine_() === '', '다음 날엔 새 급함 없으면 줄 없음');
// 15. 주간 루틴 안 돎 주 수
let e4 = env(); e4.routine({ date: '2026-11-12' }); s = e4.ctx.si_sync_(R({})); ok(s.routine && s.routine.weeks === 3, '주간 루틴 3주째 ' + JSON.stringify(s.routine));
// 15-2. 씨앗 — 그 커밋이 이미 운영에 반영됐으면 처음부터 반영됨
let e8 = env(); e8.ctx.commRecentChanges_ = () => [{ at: '2026-12-03', sha: 'aea0334', msg: '넥스작업의 GAS화' }];
e8.ctx.si_sync_(R({})); ok(e8.rows().filter(o => /^man:gasify:[TB]/.test(o.fp) && o.status === '반영됨' && o.shipped === '2026-12-03').length === 9, '이미 반영된 커밋 씨앗은 반영됨');
// 16. 화면 목록 받기 — 지문은 안 보냄
const got = e.ctx.si_get_({}); ok(got.ok && got.rows.length && got.rows.every(o => !('fp' in o)) && got.summary.url, '화면 목록');
// 17. 실제 보고서(있으면) — 묶임 확인
const real = process.argv[2];
if (real && fs.existsSync(real)) {
  const rep = JSON.parse(fs.readFileSync(real, 'utf8'));
  rep.requestsOk = true;
  const e5 = env(); const cs = e5.ctx.si_cands_(rep), sum = e5.ctx.si_sync_(rep);
  const by = {}; cs.forEach(c => { by[c.src] = (by[c.src] || 0) + 1; });
  console.log('실제 보고서 ' + rep.generatedAt + ': 후보 ' + cs.length + '줄 — ' + JSON.stringify(by) + ' · 머리줄 ' + (rep.headline || []).length + ' · 장부 ' + sum.total + '줄(씨앗 20 포함) · 열린 것 ' + sum.open + ' · 급함 ' + sum.urgent);
  console.log('위 3줄: ' + sum.top.map(t => t.id + ' ' + t.src + ' — ' + t.text.slice(0, 50)).join(' | '));
  ok(!cs.some(c => /정답지/.test(c.text)), '실제 보고서에서도 정답지 줄 빠짐');
  ok(new Set(cs.map(c => c.fp)).size === cs.length, '실제 보고서 지문 겹침 없음');
}
// [2026-12-23 설정 탭 일소 B4] 반영 전에 난 오류가 7일 묶음에 남아 있어도 「다시 생김」으로 세지 않는다(S-0030·S-0129 헛판정)
{
  const eb = env(); eb.day('2026-12-18');
  const e1 = { kind: 'js', where: 'b4', message: '반영 전 오류', count: 3, first: '2026-12-17 09:00', last: '2026-12-18 10:00' };
  eb.ctx.si_sync_(R({ errors: [e1] }));
  const fpB = 'err:js|b4|반영 전 오류';
  const idB = byFp(eb, fpB).id;
  eb.ctx.si_set_({ id: idB, status: '반영됨' });
  eb.day('2026-12-20'); eb.ctx.si_sync_(R({ errors: [e1] }));
  ok(byFp(eb, fpB).status === '반영됨', '반영 전(12-18)에 마지막으로 난 오류는 그대로 반영됨 — ' + byFp(eb, fpB).status);
  eb.day('2026-12-21'); eb.ctx.si_sync_(R({ errors: [Object.assign({}, e1, { last: '2026-12-21 08:00' })] }));
  ok(byFp(eb, fpB).status === '다시 생김', '반영 뒤(12-21)에 또 나면 다시 생김 — ' + byFp(eb, fpB).status);
}
// [2026-12-23 F5·F6] 원인이 풀린 세 줄 한 번 닫기 — 까닭 적고, 두 번째 맞추기에선 다시 안 건드림
{
  const many = []; for (let i = 0; i < 210; i++) many.push(err('오류 ' + String.fromCharCode(0xAC00 + i)));
  const es = env(); es.props.SELFIMP_SWEEP_1223 = '1'; es.props.SELFIMP_SWEEP_1223B = '1'; es.props.SELFIMP_SWEEP_1223C = '1'; es.props.SELFIMP_SWEEP_1223D = '1'; es.ctx.si_sync_(R({ errors: many }));
  const ids = es.rows().filter(o => o.status === '새로').slice(0, 3).map(o => o.id);
  delete es.props.SELFIMP_SWEEP_1223; es.day('2026-12-24');
  const src = es.ctx.si_sync_.toString(); ok(/S-0085/.test(src) && /S-0088/.test(src) && /S-0199/.test(src), '닫을 세 줄 번호가 코드에 있음');
  es.ctx.si_sync_(R({ errors: many }));
  const g = id => es.rows().filter(o => o.id === id)[0];
  ok(['S-0085', 'S-0088', 'S-0199'].every(id => g(id).status === '닫음' && g(id).why), '세 줄 닫음·까닭 — ' + ['S-0085', 'S-0088', 'S-0199'].map(id => g(id).status).join(','));
  ok(g('S-0084').status === '새로', '옆 줄(S-0084)은 그대로');
  ok(es.props.SELFIMP_SWEEP_1223 === '1', '한 번 돈 표시');
  ok(ids.every(id => es.rows().filter(o => o.id === id)[0].status === '새로'), '다른 번호 줄은 그대로');
}
// [2026-12-23 A8] 장부 훑기로 가른 「닫을 것」 41줄 한 번 닫기 — 닫을 것만, 열린 것만, 한 번만
{
  const many = []; for (let i = 0; i < 210; i++) many.push(err('오류 ' + String.fromCharCode(0xAC00 + i)));
  const es = env(); es.props.SELFIMP_SWEEP_1223 = '1'; es.props.SELFIMP_SWEEP_1223B = '1'; es.props.SELFIMP_SWEEP_1223C = '1'; es.props.SELFIMP_SWEEP_1223D = '1'; es.ctx.si_sync_(R({ errors: many }));
  const g = id => es.rows().filter(o => o.id === id)[0];
  delete es.props.SELFIMP_SWEEP_1223B; es.day('2026-12-24'); es.ctx.si_sync_(R({ errors: many }));
  ok(['S-0026', 'S-0086', 'S-0182', 'S-0200'].every(id => g(id).status === '닫음' && g(id).why), '닫을 줄 닫음·까닭 — ' + ['S-0026', 'S-0086', 'S-0182', 'S-0200'].map(id => g(id).status).join(','));
  ok(['S-0021', 'S-0056', 'S-0140', 'S-0188'].every(id => g(id).status === '새로'), '고칠 것·여쭐 것 줄은 그대로');
  ok(es.props.SELFIMP_SWEEP_1223B === '1', '한 번 돈 표시');
}
// [2026-12-23 다시 안 쌓이게] ① 고칠 일 아닌 알림 안 넣음 ② 원인 같은 줄 하나로 ③ 「다시 나면 다시 엶」 ④ 남은 102줄 한 번 쓸기
{
  const e = env(); e.props.SELFIMP_SWEEP_1223 = '1'; e.props.SELFIMP_SWEEP_1223B = '1'; e.props.SELFIMP_SWEEP_1223C = '1'; e.props.SELFIMP_SWEEP_1223D = '1';
  e.ctx.sv_cands_ = () => [{ src: '말씀 대장', fp: 'sv:word:소통', text: '세무사님 「소통」 말씀이 최근 7일 22번', who: 'Claude', pri: 1, effect: '' }];
  e.ctx.si_sync_(R({ guideWorkCount: 9, auditPending: '📚 지침 점검', templates: { 새문단후보: [1] },
    headline: ['📜 예규·판례·고시 신착 1건(주간)', '🛰️ 새로 가능해진 기술 후보 4건(주간)', '⏳ 산업재해보상보험법 공포됨·시행 예정 20270330', '⏳ 소득세법 공포됨·시행 예정 20270101 — 바뀔 조문 34개', '📅 전월세 전환율 기준금리 표 확인 범위가 지남', '🔧 브이월드 토지대장(ladfrlList) 응답 이상 — 502', '🔧 브이월드 토지이용계획(getLandUseAttr) 응답 이상 — 502'],
    errors: [err('관리 서버 — todo_list 실패 → job 서버로'), err('관리 서버 — work_get_cases 실패 → job 서버로'), err('공동주택가격 조회 API 호출/응답 해석 실패: vworld')] }));
  const rs = e.rows().filter(o => !/^man:/.test(o.fp)), has = re => rs.some(o => re.test(o.text));
  // [12-23 조치 흐름] 알림 줄은 빼지 않는다 — 조치는 갈래·기한 넘김 알림이 끌고 감
  ok(rs.some(o => o.src === '말씀 대장'), '말씀 대장 줄도 장부에 남김');
  ok(has(/^📜|^🛰️/) && has(/산업재해/) && has(/소득세법 공포/), '주간 소식·법 공포 줄도 남김');
  ok(has(/전월세 전환율/), '고칠 일인 감시 줄은 그대로');
  const vw = rs.filter(o => o.fp === 'grp:vworld');
  ok(vw.length === 1 && /3가지/.test(vw[0].text) && vw[0].who === '바깥', '브이월드 셋이 한 줄 — ' + (vw[0] || {}).text);
  const lf = rs.filter(o => o.fp === 'grp:light-fallback');
  ok(lf.length === 1 && /2가지/.test(lf[0].text), '빠른 서버 넘김 둘이 한 줄');
  ok(!rs.some(o => /브이월드|관리 서버 —/.test(o.text) && !/^grp:/.test(o.fp)), '묶인 것의 낱줄 없음');
  // ③ 「다시 나면 다시 엶」
  const fp = rs.filter(o => o.fp === 'grp:light-fallback')[0];
}
{
  const e = env(); e.props.SELFIMP_SWEEP_1223 = '1'; e.props.SELFIMP_SWEEP_1223B = '1'; e.props.SELFIMP_SWEEP_1223C = '1'; e.props.SELFIMP_SWEEP_1223D = '1';
  const x = err('검색 중 오류: 시험 X'); e.ctx.si_sync_(R({ errors: [x] }));
  const fpX = e.rows().filter(o => /시험 X/.test(o.text))[0].fp;
  e.day('2026-12-05'); e.ctx.si_sync_(R({ errors: [] }));
  e.setRow && 0;
  const rows = e.rows(); const o = rows.filter(r => r.fp === fpX)[0];
  // 닫음 + 「다시 나면 다시 엶」으로 적은 뒤 다시 남
  e.patch(fpX, { status: '닫음', why: '다시 나면 다시 엶 — 시험', changed: '2026-12-05' });
  e.day('2026-12-09'); e.ctx.si_sync_(R({ errors: [Object.assign({}, x, { last: '2026-12-09 10:00' })] }));
  ok(byFp(e, fpX).status === '다시 생김', '다시 나면 다시 엶 — ' + byFp(e, fpX).status);
  e.patch(fpX, { status: '닫음', why: '다시 나면 다시 엶 — 시험', changed: '2026-12-10' });
  e.day('2026-12-11'); e.ctx.si_sync_(R({ errors: [Object.assign({}, x, { last: '2026-12-09 10:00' })] }));
  ok(byFp(e, fpX).status === '닫음', '닫은 날 전에 난 것은 다시 안 엶');
  e.patch(fpX, { status: '닫음', why: '세무사님 닫음', changed: '2026-12-10' });
  e.day('2026-12-12'); e.ctx.si_sync_(R({ errors: [Object.assign({}, x, { last: '2026-12-12 10:00' })] }));
  ok(byFp(e, fpX).status === '닫음', '그냥 닫은 줄은 그대로 닫음');
}
{
  const many = []; for (let i = 0; i < 210; i++) many.push(err('오류 ' + String.fromCharCode(0xAC00 + i)));
  const es = env(); es.props.SELFIMP_SWEEP_1223 = '1'; es.props.SELFIMP_SWEEP_1223B = '1'; es.props.SELFIMP_SWEEP_1223C = '1'; es.props.SELFIMP_SWEEP_1223D = '1'; es.ctx.si_sync_(R({ errors: many }));
  const g = id => es.rows().filter(o => o.id === id)[0];
  // [12-23 줄마다 검토 뒤] 묶음 줄로 옮김·반영됨·되풀이 줄 다시 엶 — 검토 없이 닫는 줄은 없다
  ['S-0026', 'S-0168', 'S-0085'].forEach(id => es.patch(g(id).fp, { status: '닫음', why: '결함 아님 — 시험' }));
  delete es.props.SELFIMP_SWEEP_1223D; es.day('2026-12-24'); es.ctx.si_sync_(R({ errors: many }));
  ok(['S-0077', 'S-0024', 'S-0065', 'S-0056', 'S-0137', 'S-0183'].every(id => g(id).status === '닫음' && /묶음 줄\(grp:/.test(g(id).why)), '원인 같은 낱줄은 묶음 줄로 옮김');
  ok(g('S-0195').status === '반영됨' && g('S-0055').status === '반영됨', '12-23 고친 줄은 반영됨(7일 뒤 효과 확인)');
  ok(['S-0168', 'S-0085'].every(id => g(id).status === '다시 생김'), '「결함 아님」으로 닫았던 되풀이 줄 다시 엶');
  ok(g('S-0026').status === '반영됨' && /@1632/.test(g('S-0026').why) && g('S-0110').status === '반영됨', '이미 고친 되풀이 줄은 반영됨(효과 확인 기다림)');
  ok(['S-0090', 'S-0082', 'S-0080', 'S-0136', 'S-0185', 'S-0204', 'S-0021', 'S-0188', 'S-0035'].every(id => g(id).status !== '닫음'), '검토표 ①②의 다른 줄은 닫지 않음');
  ok(es.props.SELFIMP_SWEEP_1223D === '1', '한 번 돈 표시');
  // 기한 넘김
  const sum = es.ctx.si_summarize_(es.rows(), '2026-12-24', '', []);
  ok(sum.overdue.length > 0 && sum.overdue.every(t => /^S-\d+ /.test(t)), '기한 넘긴 고칠 것 — ' + sum.overdue.length);
  es.props.SELFIMP_SUM = JSON.stringify(Object.assign(sum, { at: '2026-12-24 05:00' }));
}
// [12-23 조치 흐름] 되풀이 줄은 「결함 아님」만으로 닫지 않음
{
  const es = env(); es.props.SELFIMP_SWEEP_1223 = '1'; es.props.SELFIMP_SWEEP_1223B = '1'; es.props.SELFIMP_SWEEP_1223C = '1'; es.props.SELFIMP_SWEEP_1223D = '1';
  const x = err('검색 중 오류: 시험 Y'); es.ctx.si_sync_(R({ errors: [x] }));
  const o = es.rows().filter(r => /시험 Y/.test(r.text))[0]; es.patch(o.fp, { seen: '5' });
  let r = es.ctx.si_set_({ id: o.id, status: '닫음', why: '결함 아님' });
  ok(!r.ok && /되풀이/.test(r.error), '5번 되풀이 줄 「결함 아님」 닫기 막음');
  r = es.ctx.si_set_({ id: o.id, status: '닫음', why: '결함 아님 — 고친 커밋 abc1234' });
  ok(r.ok, '고친 커밋을 적으면 닫힘');
}
// 넘기기·미룸·닫기 거절·효과
{
  const e = env(); ['SELFIMP_SWEEP_1223', 'SELFIMP_SWEEP_1223B', 'SELFIMP_SWEEP_1223C', 'SELFIMP_SWEEP_1223D'].forEach(k => e.props[k] = '1');
  e.day('2026-12-03'); e.ctx.si_sync_(R({ errors: [err('표가 없음 1', 9), err('칸이 없음', 4), err('값이 없음', 3)] }));
  e.ctx.si_markIds_(e.rows().filter(o => /^man:gasify:T/.test(o.fp)).map(o => o.id), 'abc1234'); e.day('2026-12-14');
  const W = e.ctx.si_summary_().work, a = W[0].id, b = W[1].id, tm = e.rows().filter(o => /^man:gasify:T/.test(o.fp)).map(o => o.id);
  const get = id => e.rows().filter(o => o.id === id)[0];
  let r = e.ctx.si_night_([{ sid: a, do: '바깥', why: '짧음' }, { sid: 'S-9999', do: '미룸', why: '없는 줄을 미뤄 봄' }]); ok(r.n === 0 && r.refused.length === 2, '까닭 없음·없는 줄 거절');
  r = e.ctx.si_night_([{ sid: a, do: '바깥', why: '구글 서버 탓이라 우리 코드로 못 고침' }]); ok(r.n === 1 && get(a).who === '바깥' && !e.ctx.si_summary_().work.some(w => w.id === a), '넘긴 줄은 일감에서 빠짐');
  r = e.ctx.si_night_([{ sid: b, do: '미룸', why: '다음 주 배포 뒤에 다시 봄' }]); ok(r.n === 1 && !e.ctx.si_summary_().work.some(w => w.id === b), '미룬 줄은 이레 동안 빠짐');
  r = e.ctx.si_night_([{ sid: tm[0], do: '효과', why: '횟수를 다시 셈' }]); ok(r.n === 0 && /숫자 없음/.test(r.refused[0]), '숫자 없는 효과 거절');
  r = e.ctx.si_night_([{ sid: tm[0], do: '효과', before: 12, after: 12 }]); ok(get(tm[0]).status === '다시 생김' && /효과 없음/.test(get(tm[0]).why), '효과 없는 고침 → 다시 생김');
  r = e.ctx.si_night_([{ sid: tm[1], do: '효과', before: 12, after: 1 }]); ok(get(tm[1]).status === '효과 확인' && /반영 전 12 → 반영 뒤 1/.test(get(tm[1]).why), '나아진 고침 → 효과 확인');
  const u = e.rows().filter(o => +o.pri === 1 && ['새로', '고치는 중', '다시 생김'].includes(o.status))[0]; if (u) { r = e.ctx.si_night_([{ sid: u.id, do: '닫음', why: '고친 커밋 abc1234가 운영에 있음' }]); ok(r.n === 0, '급함 1은 닫지 못함'); }
}
// [2026-12-25] 반영 전 신고·7일 묶음 셈을 「다시 생김」으로 세지 않음(12-24 고친 줄 9건 헛판정)
{
  const e = env(); ['SELFIMP_SWEEP_1223', 'SELFIMP_SWEEP_1223B', 'SELFIMP_SWEEP_1223C', 'SELFIMP_SWEEP_1223D'].forEach(k => e.props[k] = '1');
  const gap = at => ({ at, 요청: '시험 달력 일정 등록' }), paid = { repeats: [{ kind: 'pre', label: '미리 읽기', pattern: 'p1', count: 113, krw: 4392, sample: '시험' }] };
  const rep = gaps => R({ gaps, gasify: paid });
  const G = () => e.rows().filter(o => /^gap:/.test(o.fp))[0], P = () => e.rows().filter(o => /^paid:pre/.test(o.fp))[0];
  e.day('2026-12-23'); e.ctx.si_sync_(rep([gap('2026-12-14 21:50')]));
  e.day('2026-12-24'); e.ctx.si_markIds_([G().id, P().id], 'abc1234');
  e.day('2026-12-25'); e.ctx.si_sync_(rep([gap('2026-12-14 21:50')]));
  ok(G().status === '반영됨', '반영 전 신고(12-14)만 있으면 다시 생김 아님 — ' + G().status);
  ok(P().status === '반영됨', '7일 묶음은 반영 뒤 이레까지 다시 생김 아님 — ' + P().status);
  // 이미 헛으로 다시 열린 줄은 거둔다 — 다른 까닭(효과 없음 등)으로 열린 줄은 그대로
  e.patch(G().fp, { status: '다시 생김', why: '반영(2026-12-24) 뒤 또 보임' }); e.patch(P().fp, { status: '다시 생김', why: '효과 없음 — 12 → 12' });
  e.day('2026-12-26'); e.ctx.si_sync_(rep([gap('2026-12-14 21:50')]));
  ok(G().status === '반영됨', '헛 「다시 생김」 거둠 — ' + G().status); ok(P().status === '다시 생김', '다른 까닭으로 열린 줄은 그대로 — ' + P().status);
  // 반영 뒤 새 신고면(옛 신고가 뒤에 섞여 있어도) 다시 생김
  e.day('2026-12-27'); e.ctx.si_sync_(rep([gap('2026-12-26 10:00'), gap('2026-12-14 21:50')]));
  ok(G().status === '다시 생김', '반영 뒤 새 신고는 다시 생김 — ' + G().status);
  e.patch(P().fp, { status: '반영됨', why: '' }); e.day('2026-12-31'); e.ctx.si_sync_(rep([]));
  ok(P().status === '다시 생김', '이레가 지나도 되풀이면 다시 생김 — ' + P().status);
}
// [2026-12-29 일괄처리 주기] 설정에서 고른 주기 — 기본 월요일·요일 여럿·매일·쉬기·아침 8시 앞뒤·저장 검증·실행 기록 없음 판정
{
  const ec = env(), C = ec.ctx, at = (s) => new Date(s + '+09:00').getTime();
  const c0 = C.si_cycleOf_('', at('2026-12-29T21:00')); // 화요일 밤
  ok(c0.label === '매주 월요일' && !c0.saved && !c0.due && c0.next === '2027-01-04' && c0.lastDue === '2026-12-28', '고른 적 없으면 매주 월요일 ' + JSON.stringify(c0));
  const m = C.si_cycleOf_('', at('2027-01-04T07:59')), m2 = C.si_cycleOf_('', at('2027-01-04T08:01')), m3 = C.si_cycleOf_('', at('2027-01-04T10:00'));
  ok(m.due && m.next === '2027-01-04' && m2.next === '2027-01-11' && m2.lastDue === '2026-12-28' && m3.lastDue === '2027-01-04', '월요일 8시·10시 앞뒤');
  const w = C.si_cycleOf_({ mode: 'week', days: [4, 1] }, at('2026-12-29T09:00'));
  ok(w.label === '매주 월·목요일' && w.next === '2026-12-31' && w.nextDay === '목' && !w.due, '요일 여럿 ' + JSON.stringify(w));
  const d = C.si_cycleOf_({ mode: 'day' }, at('2026-12-29T09:00')); ok(d.label === '매일' && d.due && d.next === '2026-12-30', '매일');
  const o = C.si_cycleOf_({ mode: 'off' }, at('2026-12-28T09:00')); ok(o.label === '쉬기' && !o.due && !o.next && !o.lastDue, '쉬기');
  ok(C.si_cycleOf_('{깨진 글', at('2026-12-29T09:00')).label === '매주 월요일', '저장 글이 깨지면 매주 월요일');
  ok(!C.si_set_({ cycle: { mode: 'week', days: [] } }).ok && !C.si_set_({ cycle: { mode: '아무거나' } }).ok && !ec.props.IMPROVE_CYCLE, '빈 요일·모르는 주기는 저장 안 함');
  const sv = C.si_set_({ cycle: { mode: 'week', days: [3, 3, 9, 5] } });
  ok(sv.ok && sv.cycle.label === '매주 수·금요일' && sv.cycle.saved && C.si_get_({}).cycle.label === '매주 수·금요일', '저장하고 다시 읽음 ' + JSON.stringify(sv));
  // 실행 기록 없음 판정 — Federation.js 본체를 그대로
  const fed = fs.readFileSync(path.join(root, 'gs-backend/Federation.js'), 'utf8').replace(/\r/g, ''), i = fed.indexOf('function commRoutineLog_('), body = fed.slice(i, fed.indexOf('\n}', i) + 2);
  const run = (cy, date) => { const X = { GH_REPO_: 'x/y', si_cycle_: () => cy, UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify([{ date }]) }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) }, Utilities: {}, console }; vm.createContext(X); vm.runInContext(body, X); return X.commRoutineLog_(); };
  const thu = C.si_cycleOf_({ mode: 'week', days: [4], at: '2026-12-29' }, at('2026-12-31T11:00'));
  ok(run(thu, '2026-12-28').missing === true && run(thu, '2026-12-31').missing === false, '고른 날 10시가 지났는데 기록이 없으면 알림');
  ok(run(C.si_cycleOf_({ mode: 'week', days: [1], at: '2026-12-29' }, at('2026-12-30T11:00')), '2026-11-30').missing === false, '주기를 바꾸기 전 날짜는 새 주기로 안 따짐');
  const of = run(C.si_cycleOf_({ mode: 'off', at: '2026-12-29' }, at('2027-01-20T11:00')), '2026-11-30'); ok(of.off === '2026-12-29' && !of.missing, '쉬기면 안 알림');
  // 클라우드 실행자가 부르는 도구 — 정한 날이 아니면 끝냄
  process.env.NX_IMPROVE_TEST = '1'; const { notDue } = require('./improve-report.js'); const n = (c, s, f) => notDue(c, new Date(at(s)), f);
  ok(/처리하는 날이 아닙니다/.test(n(w, '2026-12-29T08:05')) && !n(w, '2026-12-29T18:00') && !n(w, '2026-12-29T08:05', true) && !n(d, '2026-12-29T08:05') && !n(undefined, '2026-12-29T08:05') && !!n(o, '2026-12-28T08:05'), '정한 날이 아니면 바로 끝냄(직접 돌림·--now·옛 서버 답은 그대로)');
  // 처리 시각·열쇠·「지금 처리」 — Claude 쪽은 가짜(실제로 부르지 않음)
  const e2 = env(), T = e2.ctx || e2.C || e2, P = T.PropertiesService.getScriptProperties(), g = k => P.getProperty(k), hh = (h, t, days) => T.si_cycleOf_({ mode: 'week', days: days || [2], hour: h }, at(t));
  ok(hh(14, '2026-12-29T13:59').next === '2026-12-29' && hh(14, '2026-12-29T14:00').next === '2027-01-05' && hh(14, '2026-12-29T15:59').lastDue === '2026-12-22' && hh(14, '2026-12-29T16:00').lastDue === '2026-12-29', '시각마다 다음·지난 처리일');
  ok(hh(23, '2026-12-30T00:30').lastDue === '2026-12-22' && hh(23, '2026-12-30T01:00').lastDue === '2026-12-29' && hh(22, '2026-12-30T00:00').lastDue === '2026-12-29', '밤 시각은 자정 넘겨 셈');
  ok(!T.si_set_({ cycle: { mode: 'day', hour: 14 } }).ok && T.si_set_({ cycle: { mode: 'day', hour: 8 } }).ok && !T.si_set_({ cycle: { mode: 'day', hour: 24 } }).ok, '열쇠 없으면 아침 8시만');
  ok(T.si_set_({ fireNow: 1 }).needKey === true, '열쇠 없이 「지금 처리」는 안 부름');
  const key = 'sk-ant-' + 'oat01-' + 'x'.repeat(24);
  ok(!T.si_set_({ fireToken: 'abc' }).ok && !g('ROUTINE_FIRE_TOKEN'), '열쇠 모양이 아니면 거절');
  const kr = T.si_set_({ fireToken: ' ' + key + ' ' }); ok(kr.ok && g('ROUTINE_FIRE_TOKEN') === key && kr.cycle.hasKey === true && !JSON.stringify([kr, T.si_get_({})]).includes(key), '열쇠는 넣기만 하고 돌려주지 않음');
  const pub = T.si_cycle_(1); ok(!('hasKey' in pub) && !('fire' in pub), '로그인 없는 보고서 답에는 열쇠 유무·시작 기록 없음');
  let calls = [], code = 200; T.UrlFetchApp = { fetch: (u, q) => { calls.push([u, q]); return { getResponseCode: () => code, getContentText: () => JSON.stringify({ claude_code_session_url: 'https://claude.ai/code/s1' }) }; } };
  const f1 = T.si_set_({ fireNow: 1 }), f2 = T.si_set_({ fireNow: 1 });
  ok(f1.ok && f1.url === 'https://claude.ai/code/s1' && calls.length === 1 && /\/fire$/.test(calls[0][0]) && calls[0][1].headers.Authorization === 'Bearer ' + key && !f2.ok && /이미 시작/.test(f2.error), '「지금 처리」 한 번 시작·10분 겹침 막음 ' + JSON.stringify(f2));
  const set = (o, t) => { P.setProperty('IMPROVE_CYCLE', JSON.stringify(Object.assign({ ts: at(t || '2026-12-01T00:00') }, o))); P.deleteProperty('ROUTINE_FIRE_DAY'); P.deleteProperty('ROUTINE_FIRE'); calls = []; }, tick = t => T.si_fireTick_(at(t));
  set({ mode: 'week', days: [2], hour: 14 });
  ok(tick('2026-12-29T13:59') === '' && tick('2026-12-29T14:00') === 'fired' && tick('2026-12-29T14:01') === '' && tick('2026-12-30T14:00') === '' && calls.length === 1, '고른 날 고른 시각에 한 번만');
  set({ mode: 'day', hour: 14 }, '2026-12-29T14:30'); ok(tick('2026-12-29T14:31') === '' && tick('2026-12-30T14:00') === 'fired', '시각이 지난 뒤 고르면 다음 처리일부터');
  set({ mode: 'day', hour: 8 }); ok(tick('2026-12-29T08:00') === '' && !calls.length, '아침 8시는 Claude 쪽 예약 몫');
  set({ mode: 'off', hour: 14 }); ok(tick('2026-12-29T14:00') === '' && !calls.length, '쉬기면 안 부름');
  set({ mode: 'day', hour: 14 }); P.setProperty('ROUTINE_FIRE', JSON.stringify({ ms: at('2026-12-29T13:50'), ok: true })); ok(tick('2026-12-29T14:00') === 'skip' && !calls.length, '방금 「지금 처리」 했으면 겹치지 않음');
  set({ mode: 'day', hour: 14 }); code = 401; const tg0 = (e2.tg || []).length; ok(tick('2026-12-29T14:00') === 'fail' && /열쇠가 맞지/.test(T.si_fireLast_().err) && (!e2.tg || e2.tg.length === tg0 + 1) && tick('2026-12-29T14:01') === '', '실패하면 알리고 되풀이 안 함');
  ok(T.si_set_({ fireToken: '' }).cleared && !g('ROUTINE_FIRE_TOKEN'), '열쇠 지움');
  const c14 = hh(14, '2026-12-29T08:05'); ok(/시각이 아닙니다/.test(n(c14, '2026-12-29T08:05')) && !n(c14, '2026-12-29T14:01') && !n(c14, '2026-12-29T08:05', true), '다른 시각이면 아침 예약은 바로 끝, 그 시각·--now는 진행');
}
console.log(fail ? '실패 ' + fail + ' · 통과 ' + pass : '모두 통과 ' + pass);
process.exit(fail ? 1 : 0);
