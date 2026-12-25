// 위하고 개인조정 종합소득세신고서(SRTP0102) 소득세액의 계산 ↔ 진행판 종합소득세 확정신고 줄 맞대기(gs-backend/BizVatJob.js bkinc_fromWh_) — node tools/bk-incwh-check.js
// 커넥터(incRead) 답 모양·금액은 12-09 시험 거래처 위하고 화면에서 읽은 것 그대로, 거래처 이름은 가짜
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
const rows = [
  { key: 'i1', name: '가나상사', tax: '종합소득세 확정신고(+개인지방소득세)', period: '2025년 귀속', stage: '', amt: '', calc: '7204803', check: '', read: '', fid: 'F1' },
  { key: 'i2', name: '가나상사', tax: '종합소득세 확정신고(+개인지방소득세)', period: '2024년 귀속', stage: '', amt: '', calc: '', check: '', read: '', fid: '' },
  { key: 'v1', name: '가나상사', tax: '부가가치세 확정신고', period: '2025-2기(7~12월)', stage: '', amt: '', calc: '', check: '', read: '', fid: '' }
];
const files = {};
const folder = { getFilesByName: (n) => { const f = files[n]; let g = !!f; return { hasNext: () => g, next: () => { g = false; return f; } }; },
  createFile: (n, t) => { files[n] = { txt: t, setContent: (s) => { files[n].txt = s; }, getUrl: () => 'u:' + n }; return files[n]; } };
const notices = [];
const ctx = { console, DriveApp: { getFolderById: () => folder }, MimeType: { PLAIN_TEXT: 't' },
  bk_str_: (v, n) => String(v == null ? '' : v).slice(0, n), bk_book_: () => ({}), bkcal_tab_: () => ({}), bk_today_: () => '2026-12-09',
  bkcal_rows_: () => rows.map((r, i) => Object.assign({ _row: i + 2 }, r)), bkcal_put_: (sh, at, y) => { Object.assign(rows[at - 2], y); },
  BKCAL_STAGES_: ['', '자료 요청', '자료 받음', '위하고 입력', '신고', '납부'], BKCAL_DONE_: ['납부'],
  withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), awNoticeAdd_: (a, b) => notices.push(b) };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BizVatJob.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepCal.js'), 'utf8').match(/function bkcal_amt(?:In|Flag|Check)_\([\s\S]*?\n}/g).join('\n'), ctx); // 손으로 적은 세액을 지키는 함수는 진짜 것으로

const L = (label, v, group) => ({ label, group: group || '', 종합소득세: v, 농특세: 0 });
const wh = { period: '2025.01.01 ~ 2025.12.31', closed: true, rows: [L('종합소득금액', 99440280), L('소득공제계', 18753600), L('과세표준', 80686680), L('세율', null), L('산출세액', 13604803),
  L('세액감면', 0), L('세액공제', 1270000), L('종합과세(23-24-25)', 12334803, '결정세액'), L('가산세', 0), L('기납부세액계', 5130000), L('납부(환급)할총세액', 7204803),
  L('신고기한내납부할세액(33-34+35-36)', 7204803), L('충당후납부(환급)할세액', 7204803)] };

const lines = ctx.bkinc_whLines_(wh.rows);
eq('과세표준', lines.과세표준, 80686680); eq('결정세액', lines.결정세액, 12334803); eq('기납부', lines.기납부세액, 5130000); eq('신고기한내 납부', lines.신고기한내납부할세액, 7204803);
let r = ctx.bkinc_fromWh_({ key: 'i1', wh, by: '세무사님' });
eq('같음 ok', r.ok, true); eq('세액 칸', rows[0].amt, '7204803'); eq('깃발 없음', r.flag, ''); eq('마감 → 단계 신고', rows[0].stage, '신고');
eq('읽음 줄', /^위하고 종합소득세신고서\(마감\) 7,204,803원 · 과세표준 80,686,680원/.test(rows[0].read), true);
eq('읽은 줄 파일', Object.keys(files), ['위하고_종합소득세신고서_2025년귀속.json']);
rows[0].calc = '7000000'; r = ctx.bkinc_fromWh_({ key: 'i1', wh });
eq('다르면 깃발', /넥스 계산 세액 7,000,000원 ≠ 위하고 서류 세액 7,204,803원/.test(r.flag), true); eq('알림', notices.length, 1);
eq('읽음 줄 하나만', (rows[0].read.match(/위하고 종합소득세신고서/g) || []).length, 1);
rows[0].calc = '7204803'; r = ctx.bkinc_fromWh_({ key: 'i1', wh });
eq('다시 같으면 깃발 걷힘', rows[0].check, '');
r = ctx.bkinc_fromWh_({ key: 'i2', wh });
eq('귀속연도 다르면 거절', r.ok === false && /2025년\(기수\) — 이 줄은 2024년 귀속/.test(r.error), true); eq('거절 땐 안 씀', rows[1].amt, '');
r = ctx.bkinc_fromWh_({ key: 'v1', wh }); eq('종소 줄 아니면 거절', r.ok, false);
r = ctx.bkinc_fromWh_({ key: 'i1', wh: { period: wh.period, rows: [L('과세표준', 1)] } }); eq('납부 칸 없으면 거절', r.ok, false);
const plain = Object.assign({}, wh, { closed: false, rows: wh.rows.filter((x) => !/신고기한내/.test(x.label)) });
rows[0].stage = ''; r = ctx.bkinc_fromWh_({ key: 'i1', wh: plain });
eq('신고기한내 칸 없으면 납부할총세액', r.final, 7204803); eq('작성 중이면 단계 그대로', rows[0].stage, '');

// 법인 — 12-09 법인 수임처 실제 화면(결손·원천납부만) 그대로의 줄
rows.push({ key: 'c1', name: '라마테크', tax: '법인세 신고', period: '2025년 사업연도', stage: '', amt: '', calc: '-16940', check: '', read: '', fid: 'F2' },
  { key: 'c2', name: '라마테크', tax: '법인세 신고', period: '2024.7~2025.6 사업연도', stage: '', amt: '', calc: '', check: '', read: '', fid: '' });
const N = (no, v) => ({ no, name: '', 값: v });
const cw = { period: '2025.06.09 ~ 2025.12.31', closed: true, rows: [N('101', -71518373), N('102', 4913253), N('107', -66605120), N('113', -66605120), N('115', null), N('120', null), N('128', 16940), N('132', 16940), N('134', -16940), N('155', -16940)] };
const cl = ctx.bkcorp_whLines_(cw.rows);
eq('법인 과세표준', cl.과세표준, -66605120); eq('법인 기납부', cl.기납부세액, 16940); eq('법인 산출세액 빈칸은 안 넣음', '산출세액' in cl, false);
r = ctx.bkcorp_fromWh_({ key: 'c1', wh: cw });
const c1 = rows.find((x) => x.key === 'c1');
eq('법인 ok', r.ok, true); eq('법인 세액 = 차감납부세액(환급 음수)', c1.amt, '-16940'); eq('법인 깃발 없음', r.flag, ''); eq('법인 단계 신고', c1.stage, '신고');
eq('법인 읽은 파일', Object.keys(files).some((n) => /^위하고_법인세세액조정계산서_2025년사업연도/.test(n)), true);
r = ctx.bkcorp_fromWh_({ key: 'c2', wh: cw }); eq('사업연도 끝 해 같으면 받음(2025)', r.ok, true);
r = ctx.bkcorp_fromWh_({ key: 'c1', wh: Object.assign({}, cw, { period: '2024.01.01 ~ 2024.12.31' }) }); eq('사업연도 다르면 거절', r.ok, false);
r = ctx.bkcorp_fromWh_({ key: 'i1', wh: cw }); eq('법인 줄 아니면 거절', r.ok, false);
r = ctx.bkcorp_fromWh_({ key: 'c1', wh: { period: cw.period, rows: [N('155', null), N('134', -5)] } }); eq('155 빈칸이면 134', r.final, -5);

console.log(bad ? '실패 ' + bad + ' / 통과 ' + ok : '모두 통과 ' + ok);
process.exit(bad ? 1 : 0);
