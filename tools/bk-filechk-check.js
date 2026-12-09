// 위하고 7단계 신고 점검(gs-backend/BizVatJob.js bkfile_check_)·납부서 파일 없을 때 위하고 신고서 세액으로 납부 안내 글(BookkeepDocs.js bkdoc_whPayText_·bkdoc_payPrep_) — node tools/bk-filechk-check.js
// 거래처 이름은 가짜. 서버 코드를 그대로 읽어 돌린다.
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
const rows = [
  { key: 'v1', bid: 'B1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026년 1기', due: '2026-12-25', stage: '검토', amt: '631299', calc: '631299', check: '', read: '위하고 신고서(마감) 631,299원', fid: 'F1' },
  { key: 'v2', bid: 'B1', name: '가나상사', tax: '부가가치세 확정신고', period: '2026년 2기', due: '2026-12-25', stage: '', amt: '', calc: '', check: '', read: '', fid: 'F1' },
  { key: 'w1', bid: 'B2', name: '다라식당', tax: '원천세 신고·납부', period: '2026-11월 지급분', due: '2026-12-10', stage: '위하고 입력', amt: '185000', calc: '180000', check: '세액 다름', read: '위하고 원천세 신고서(작성 중) 185,000원 · 2명 5,000,000원', fid: '' },
  { key: 'c1', bid: 'B2', name: '다라식당', tax: '법인세 신고', period: '2025년 사업연도', due: '2026-03-31', stage: '신고', amt: '-16940', calc: '', check: '', read: '위하고 법인세 세액조정계산서(마감) -16,940원', fid: '' },
  { key: 'x1', bid: 'B1', name: '가나상사', tax: '민원증명', period: '', due: '', stage: '', amt: '', read: '' }
];
const book = [{ id: 'B1', name: '가나상사', ceo: '홍길동', clientId: 'C1' }, { id: 'B2', name: '다라식당', clientId: '' }];
const ctx = { console, bk_str_: (v, n) => String(v == null ? '' : v).slice(0, n), bk_book_: () => ({}), bk_today_: () => '2026-12-09',
  bkcal_rows_: () => rows.map((r, i) => Object.assign({ _row: i + 2 }, r)), bk_rows_: () => book,
  BKCAL_STAGES_: ['', '자료 요청', '자료 받음', '위하고 입력', '검토', '신고', '납부서 전달', '끝', '해당 없음'], BKCAL_DONE_: ['끝', '해당 없음'],
  withLock_: (ms, fn) => fn(), DriveApp: {}, MimeType: {}, PropertiesService: {}, CacheService: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BizVatJob.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend/BookkeepDocs.js'), 'utf8'), ctx);
ctx.bkdoc_read_ = () => ({ docs: [] }); // 기간 폴더에 납부서 파일 없음

// ① 납부 안내 글
let t = ctx.bkdoc_whPayText_(book[0], rows[0]);
eq('안내 글 ok', t.ok, true);
eq('대표님·세액·기한', /홍길동 대표님, 2026년 1기 부가가치세 확정신고 신고를 마쳤습니다\.\n- 부가가치세 확정신고 631,299원 \(납부기한 12월 25일까지\)/.test(t.text), true);
eq('부가세엔 지방소득세 말 없음', /지방소득세/.test(t.text), false);
eq('신고서 안 읽었으면 거절', /위하고 신고서도 아직 읽지 않았습니다/.test(ctx.bkdoc_whPayText_(book[0], rows[1]).error), true);
eq('마감 전이면 거절', /마감 전/.test(ctx.bkdoc_whPayText_(book[1], rows[2]).error), true);
eq('환급이면 거절', /환급·0원/.test(ctx.bkdoc_whPayText_(book[1], rows[3]).error), true);
const w2 = Object.assign({}, rows[2], { read: '위하고 원천세 신고서(마감) 185,000원' });
eq('원천세엔 지방소득세 말', /위택스에서 따로/.test(ctx.bkdoc_whPayText_(book[1], w2).text), true);
eq('담당자님(대표자 없음)', /다라식당 담당자님/.test(ctx.bkdoc_whPayText_(book[1], w2).text), true);
let p = ctx.bkdoc_payPrep_({ key: 'v1' });
eq('납부서 없으면 신고서 세액 글', [p.ok, p.fromWh, p.files.length, p.clientId], [true, true, 0, 'C1']);
p = ctx.bkdoc_payPrep_({ key: 'v2' });
eq('신고서도 없으면 거절 글 둘 다', p.ok === false && /납부서를 찾지 못했고, 위하고 신고서도/.test(p.error), true);
ctx.bkdoc_read_ = () => ({ none: true }); // 기간 폴더가 아예 없을 때(진짜 시험 서버에서 찾은 결함)
p = ctx.bkdoc_payPrep_({ key: 'v1' });
eq('기간 폴더 없어도 신고서 세액 글', [p.ok, p.fromWh], [true, true]);
ctx.bkdoc_read_ = () => ({ docs: [] });

// ③ 신고 점검
let r = ctx.bkfile_check_({ key: 'v1' });
eq('부가세 다 맞음 → ready', [r.ok, r.ready, r.code, r.part], [true, true, 'SAVQ0101', '회계']);
eq('맞춘 줄 모두 ✓', r.checks.every((c) => c.ok === 1), true);
eq('안내: 세무사님이 직접', /「신고 준비」를 누르면 위하고 「부가가치세전자신고」 제작 창까지.*인증서 암호는 세무사님이 직접/.test(r.안내), true);
r = ctx.bkfile_check_({ key: 'w1' });
eq('원천세 마감 전·계산 다름·검토 칸 → 안 됨', [r.ready, r.code], [false, 'SWER0101']);
eq('빨간 줄 셋', r.checks.filter((c) => c.ok === -1).length, 3);
r = ctx.bkfile_check_({ key: 'c1' });
eq('법인 기한 지남 → 안 됨', r.ready, false);
eq('기한후신고 말', r.checks.some((c) => /기한후신고/.test(c.t)), true);
eq('이미 신고 단계 △', r.checks.some((c) => c.ok === 0 && /이미 신고했는지/.test(c.t)), true);
eq('넥스 계산 없음은 △', r.checks.some((c) => c.ok === 0 && /넥스 계산이 없어/.test(c.t)), true);
eq('법인 화면 코드', r.code, 'SCIH0101');
const w3 = Object.assign({}, rows[2], { read: '위하고 원천세 신고서(마감) 185,000원', calc: '185000', check: '', stage: '위하고 입력', due: '2026-12-10' }); rows.push(Object.assign({}, w3, { key: 'w3' }));
r = ctx.bkfile_check_({ key: 'w3' });
eq('원천세 다 맞음 → ready·안내 변환파일 비밀번호', [r.ready, r.code, /변환파일 비밀번호·파일 제작·홈택스 제출/.test(r.안내)], [true, 'SWER0101', true]);
rows.pop();
const WPx = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/bookkeep.html'), 'utf8');
eq('화면 신고 준비가 네 화면 모두', ['SAVQ0101', 'SWER0101', 'SRER0101', 'SCIH0101'].every((c) => new RegExp(c + "\\s*:\\s*\\{\\s*kind").test(WPx)), true);
eq('신고 줄 아니면 거절', ctx.bkfile_check_({ key: 'x1' }).ok, false);
eq('없는 줄 거절', ctx.bkfile_check_({ key: 'zz' }).ok, false);
const before = JSON.stringify(rows); ctx.bkfile_check_({ key: 'v1' }); eq('점검은 아무것도 안 바꿈', JSON.stringify(rows), before);

// ④ 신고상태 적기(bkfile_state_ — 커넥터가 읽은 위하고 전자신고 신고상태)
const put = []; ctx.bkcal_tab_ = () => ({}); ctx.bkcal_put_ = (sh, at, y) => put.push([at, JSON.parse(JSON.stringify(y))]); ctx.bkwt_log_ = () => {};
eq('글자가 아니면 거절', ctx.bkfile_state_({ key: 'v2', state: '아무글' }).ok, false);
eq('부가세 줄만', ctx.bkfile_state_({ key: 'w1', state: '제작완료' }).ok, false);
let s = ctx.bkfile_state_({ key: 'v2', state: '제작완료' });
eq('제작완료 — 단계 그대로·글 남김', [s.ok, s.staged, s.row.stage, /^위하고 전자신고 제작완료/.test(s.row.read)], [true, false, '', true]);
s = ctx.bkfile_state_({ key: 'v2', state: '제출확인' });
eq('제출확인 — 단계 신고', [s.ok, s.staged, s.row.stage], [true, true, '신고']);
eq('적힌 자리는 그 줄', put[put.length - 1][0], 3);
const r1 = Object.assign({}, rows[0], { read: '위하고 전자신고 제작완료 12-08 / 위하고 신고서(마감) 631,299원' }); rows[0] = r1;
s = ctx.bkfile_state_({ key: 'v1', state: '검증완료' });
eq('앞 상태 글은 바꾸고 신고서 글은 남김', s.row.read, '위하고 전자신고 검증완료 12-09 / 위하고 신고서(마감) 631,299원');
const rD = Object.assign({}, rows[1], { stage: '끝' }); rows[1] = rD;
eq('끝난 줄은 단계 안 바꿈', ctx.bkfile_state_({ key: 'v2', state: '제출확인' }).row.stage, '끝');
const WP = fs.readFileSync(path.join(__dirname, '../gs-backend/manage/bookkeep.html'), 'utf8');
eq('화면에 제출·검증 누르는 코드 없음', /전자파일 제출'|전자파일 검증'|홈택스 자동 전자신고'\)/.test(WP.replace(/title="[^"]*"/g, '')), false);

console.log((bad ? '✗ ' : '✓ ') + ok + ' 맞음' + (bad ? ', ' + bad + ' 틀림' : ''));
process.exit(bad ? 1 : 0);
