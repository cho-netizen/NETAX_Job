// 기장대행 × 이음챗(gs-backend/BookkeepEum.js) — node tools/bk-eum-check.js
// 진짜 서버 코드(Bookkeep·BookkeepCal·BookkeepEum)를 가짜 시트·가짜 이음챗·가짜 봇으로 돌린다.
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, bad = 0;
function eq(n, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('✗', n, '받음', JSON.stringify(a), '기대', JSON.stringify(b)); } }
function sheet(rows) {
  return { data: rows, getLastRow() { return this.data.length; }, getLastColumn() { return this.data[0].length; },
    getRange(r, c, nr, nc) { const s = this; nr = nr || 1; nc = nc || 1; const api = {
      getDisplayValues() { const o = []; for (let i = 0; i < nr; i++) { const row = s.data[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] == null ? '' : String(row[c - 1 + j]).replace(/^'/, ''))); } return o; },
      setNumberFormat() { return api; }, setFontWeight() { return api; }, setHorizontalAlignment() { return api; }, setBackground() { return api; },
      clearContent() { for (let i = 0; i < nr; i++) s.data.splice(r - 1, 1); return api; },
      getValue() { return (s.data[r - 1] || [])[c - 1] == null ? "" : s.data[r - 1][c - 1]; },
      setValue(v) { s.data[r - 1] = s.data[r - 1] || []; s.data[r - 1][c - 1] = v; return api; },
      setValues(v) { v.forEach((row, i) => { s.data[r - 1 + i] = s.data[r - 1 + i] || []; row.forEach((x, j) => { s.data[r - 1 + i][c - 1 + j] = x; }); }); return api; } }; return api; } };
}
const props = { BK_SHEET_ID: 'x' }, cache = {};
let NOW = new Date('2026-12-08T10:00:00+09:00'), tg = [], sentEum = [], moved = [], finCalls = [], setStage = [];
const fmt = (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3).toISOString(); return f === 'H' ? String(+k.slice(11, 13)) : f === 'MM-dd HH:mm' ? k.slice(5, 10) + ' ' + k.slice(11, 16) : k.slice(0, 10); };
const RealDate = Date;
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  Utilities: { formatDate: fmt }, withLock_: (ms, fn) => fn(), withLockStrict_: (ms, fn) => fn(), console,
  Date: class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW.getTime()); } static now() { return NOW.getTime(); } },
  EUM_R_: 'r', EUM_RH_: [], rooms: [],
  eumRoomMemo_: r => r.memo || {},
  eumAdmOpen_: b => { const pid = 'p' + (ctx.rooms.length + 1); ctx.rooms.push({ pid, 이름: b.name, 휴대폰: String(b.phone).replace(/\D/g, ''), memo: { pre: 1 } }); return { success: true, pid, invite: 'sent' }; },
  eumAdmReply_: b => { sentEum.push({ pid: b.pid, text: b.text }); return { success: true }; },
  eumAdmSendFile_: b => { sentEum.push({ pid: b.pid, text: b.text, files: b.fileIds }); return { success: true }; },
  tg_send_: (text, opt) => { tg.push({ text, buttons: (opt && opt.buttons) || [] }); return { ok: true }; },
  getOrCreateSubfolder_: (parent, name) => ({ id: parent.id + '/' + name }),
  DriveApp: { getFileById: id => ({ getName: () => '통장.xlsx', moveTo: f => moved.push([id, f.id]) }) },
  finProxyCall_: (a, p) => { finCalls.push([a, p]); return { ok: true, 만든: [{}, {}] }; },
  bkdoc_payPrep_: b => ({ ok: true, text: '[이음세무컨설팅] 가나상사 대표님, 신고를 마쳤습니다. 납부서를 보내 드립니다.', files: [{ id: 'F1', name: '납부서.pdf' }] }),
};
ctx.eumRows_ = () => ({ rows: ctx.rooms });
vm.createContext(ctx);
['Bookkeep.js', 'BookkeepCal.js', 'BookkeepEum.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../gs-backend', f), 'utf8'), ctx));
const G = n => vm.runInContext(n, ctx);
// [2027-01-01] 시계를 세워 둔 시험이라 같은 때 만든 안내 둘의 번호가 우연히(1,296번에 한 번) 겹치면 엉뚱하게 실패했다 — 뽑는 수를 차례대로 준다(운영은 만들 때마다 시각이 달라 겹치지 않음)
let rnd = 0; G('Math').random = () => (rnd = (rnd + 1) % 1296) / 1296;
const BK_HEAD = G('BK_HEAD_'), BK_KEYS = G('BK_KEYS_'), CAL_HEAD = G('BKCAL_HEAD_'), CAL_KEYS = G('BKCAL_KEYS_');
const row = (keys, o) => keys.map(k => o[k] == null ? '' : o[k]);
const book = { ss: {}, url: '', sh: sheet([BK_HEAD,
  row(BK_KEYS, { id: 'B-0001', name: '가나상사', ceo: '김대표', entity: '영리법인', vatType: '일반과세자', status: '진행', bizAccount: '국민 1234', bizCard: '신한 5678', staff: '2', folderId: 'CF1' }),
  row(BK_KEYS, { id: 'B-0002', name: '다라식당', ceo: '박사장', entity: '개인사업자', status: '진행', folderId: 'CF2', autoGuide: '예' })]),
  ppl: sheet([G('BK_PEOPLE_HEAD_'), ['B-0001', '임원', '김대표', '', '대표이사', '', '', '', ''], ['B-0001', '주주', '이주주', '50', '', '', '', '', '']]),
  hist: sheet([G('BK_HIST_HEAD_')]), con: sheet([G('BKE_CON_HEAD_')]), log: sheet([G('BKE_LOG_HEAD_')]), cal: sheet([CAL_HEAD,
    row(CAL_KEYS, { key: 'B-0001|부가가치세 확정신고|2026년 2기', bid: 'B-0001', name: '가나상사', tax: '부가가치세 확정신고', period: '2026년 2기', due: '2026-12-20', stage: '' }),
    row(CAL_KEYS, { key: 'B-0001|원천세 신고·납부|2026-11월 지급분', bid: 'B-0001', name: '가나상사', tax: '원천세 신고·납부', period: '2026-11월 지급분', due: '2026-12-10', stage: '신고', amt: '21130' })]) };
ctx.bk_book_ = () => book; ctx.bke_book_ = () => book; ctx.bkcal_tab_ = () => book.cal;
ctx.bkcal_clientFolder_ = (b, o) => ({ id: o.folderId }); ctx.bkcal_folder_ = () => ({ folderId: 'PF' });
ctx.bkcal_set_ = b => { setStage.push([b.key.split('|')[1], b.stage]); const r = G('bkcal_rows_')(book).find(x => x.key === b.key); book.cal.data[r._row - 1][CAL_KEYS.indexOf('stage')] = b.stage; return { ok: true }; };
ctx.bkcal_draft_ = b => ({ ok: true, text: '[이음세무컨설팅] 김대표 대표님, 2026년 2기 부가가치세 확정신고 준비를 위해 아래 자료를 보내 주세요.' });

// 1 관계자 저장·방 열기·임원 가져오기
eq('1 번호 틀리면 거절', ctx.bke_save_({ id: 'B-0001', contacts: [{ name: '최경리', phone: '02-123' }] }).ok, false);
eq('1 저장', ctx.bke_save_({ id: 'B-0001', contacts: [{ name: '김대표', title: '대표', phone: '01011112222', guide: '납부 안내' }, { name: '최경리', title: '경리', phone: '010-3333-4444', guide: '자료 요청' }] }).n, 2);
eq('1 다른 거래처 저장해도 남음', (ctx.bke_save_({ id: 'B-0002', contacts: [{ name: '최경리', title: '실무', phone: '01033334444' }] }), ctx.bke_list_({ id: 'B-0001' }).contacts.length), 2);
eq('1 번호 모양', ctx.bke_list_({ id: 'B-0001' }).contacts[1].phone, '010-3333-4444');
const o1 = ctx.bke_open_({ id: 'B-0001', i: 1 }); eq('1 방 열기', [o1.ok, o1.pid, o1.invite], [true, 'p1', 'sent']);
eq('1 방 상태', ctx.bke_list_({ id: 'B-0001' }).contacts.map(c => c.room), ['', '아직 안 들어옴']);
eq('1 다시 저장해도 방 이어짐', (ctx.bke_save_({ id: 'B-0001', contacts: ctx.bke_list_({ id: 'B-0001' }).contacts }), ctx.bke_list_({ id: 'B-0001' }).contacts[1].pid), 'p1');
eq('1 임원 가져오기 — 이미 있는 이름 뺌', ctx.bke_import_({ id: 'B-0001' }).add.length, 0);
eq('1 번호 없으면 방 못 엶', ctx.bke_open_({ id: 'B-0001', i: 5 }).ok, false);

// 2 관계자 방 → 거래처(한 분이 두 업체) · 꼬리표
const room1 = ctx.rooms[0];
eq('2 꼬리표', ctx.bke_roomLabel_(room1), '가나상사 · 경리');
const t = ctx.bke_eumTarget_(room1, '통장거래내역.xlsx'); eq('2 폴더·줄', [t.bid, t.key.split('|')[1], t.asks.map(a => a.name)], ['B-0001', '부가가치세 확정신고', ['다라식당']]);
eq('2 파일 이름에 상호면 그 업체', ctx.bke_eumTarget_(room1, '다라식당 통장.pdf').bid, 'B-0002');
eq('2 관계자 아닌 방', ctx.bke_eumTarget_({ pid: 'zz', 휴대폰: '01099998888' }, 'a.pdf'), null);
ctx.bke_fileIn_(t, 'FID1', '통장거래내역.xlsx'); ctx.bke_fileIn_(t, 'FID2', 'KakaoTalk_1.jpg');
eq('2 어느 업체 단추', tg[0].buttons[0][0].data, 'bk|mv|FID1|B-0002');
eq('2 옮기기', [ctx.bke_tgButton_(['bk', 'mv', 'FID2', 'B-0002']).ok, moved[0][0]], [true, 'FID2']);

// 3 들어온 파일 저절로 처리 — 10분 조용한 묶음만
eq('3 아직 10분 안 됨', ctx.bke_fileRun_(), '');
NOW = new Date(NOW.getTime() + 11 * 60000); tg = [];
eq('3 묶음 하나', ctx.bke_fileRun_(), '가나상사 받은 자료 1개');
eq('3 위하고 엑셀 부름', [finCalls.length, finCalls[0][0], finCalls[0][1].folderId], [1, 'fin_bk_wehago', 'PF']);
eq('3 봇 글', [/통장 1/.test(tg[0].text), /위하고 엑셀 2개/.test(tg[0].text), /아직 안 온 것: 카드 사용내역/.test(tg[0].text)], [true, true, true]);
eq('3 다른 업체 묶음', ctx.bke_fileRun_(), '다라식당 받은 자료 1개');
eq('3 줄 비움', props.bke_q, '[]');

// 4 안내 셋 — 준비사항 먼저, 그다음 받을 서류·세금 납부(받을 안내대로) · 초안은 봇 [보내기]
tg = []; sentEum = [];
eq('4 첫 바퀴 = 준비사항(가나상사는 초안·다라식당은 저절로)', ctx.bke_guideRun_(), 2);
eq('4 초안 단추', tg[0].buttons[0].map(b => b.data.slice(0, 6)), ['bk|go|', 'bk|no|']);
eq('4 저절로 보낸 것', [sentEum.length, sentEum[0].pid, /최경리님/.test(sentEum[0].text), /다라식당/.test(sentEum[0].text)], [1, 'p1', true, true]);
const gid = tg[0].buttons[0][0].data.split('|')[2];
eq('4 봇 보내기', ctx.bke_tgButton_(['bk', 'go', gid]).ok, true);
eq('4 받는 분 = 자료 요청 담당만', [sentEum.length, sentEum[1].pid, /홈택스 세무대리 수임동의/.test(sentEum[1].text), /직원 명단/.test(sentEum[1].text)], [2, 'p1', true, true]);
eq('4 두 번 누르면 거절', ctx.bke_tgButton_(['bk', 'go', gid]).ok, false);
tg = [];
eq('4 둘째 바퀴 = 받을 서류(납부 담당은 방이 없어 납부 안내 없음)', ctx.bke_guideRun_(), 1);
eq('4 받을 서류 글', /\{이름\}님|최경리님/.test(tg[0].text) && /부가가치세 확정신고/.test(tg[0].text), true);
ctx.bke_open_({ id: 'B-0001', i: 0 }); tg = [];
eq('4 대표 방을 열면 납부 안내', ctx.bke_guideRun_(), 1);
const pg = tg[0].buttons[0][0].data.split('|')[2]; sentEum = [];
eq('4 납부 안내 보내기 — 파일·단계', [ctx.bke_guide_act_({ gid: pg, act: 'go' }).ok, sentEum[0].pid, sentEum[0].files, setStage[setStage.length - 1]], [true, 'p2', ['F1'], ['원천세 신고·납부', '납부서 전달']]);
const dg = ctx.bke_list_({ id: 'B-0001' }).log.find(l => l.kind === '받을 서류');
eq('4 건너뛰기', [ctx.bke_guide_act_({ gid: dg.gid, act: 'no' }).ok, ctx.bke_list_({ id: 'B-0001' }).log.find(l => l.gid === dg.gid).state], [true, '건너뜀']);
tg = []; eq('4 같은 안내 다시 안 만듦', ctx.bke_guideRun_(), 0);
// 납부 기한 전날 다시 알림
NOW = new Date('2026-12-09T10:00:00+09:00'); tg = [];
eq('4 기한 전날 납부 다시 알림', [ctx.bke_guideRun_(), /세금 납부\(다시\)/.test(tg[0].text)], [1, true]);

eq('4 저절로 보내기 켜기 — 다른 칸 그대로', [ctx.bke_auto_({ id: 'B-0001', on: true }).autoGuide, G('bk_rows_')(book)[0].autoGuide, G('bk_rows_')(book)[0].name, ctx.bke_auto_({ id: 'B-0001', on: false }).autoGuide], ['예', '예', '가나상사', '']);
// 5 틱 — 밤에는 안내를 만들지 않음 · 글 틀
NOW = new Date('2026-12-09T22:30:00+09:00'); delete props.bke_tick_at;
eq('5 밤', ctx.bke_tick_(NOW.getTime(), 300000), '');
eq('5 글 틀 고침', (ctx.bke_tpl_set_({ tpl: { docs2: '다시 부탁드립니다 {이름}님' } }), ctx.bke_tpl_get_().tpl.docs2), '다시 부탁드립니다 {이름}님');
eq('5 비우면 기본 글', (ctx.bke_tpl_set_({ tpl: { docs2: '' } }), ctx.bke_tpl_get_().tpl.docs2 === G('BKE_TPL_DEF_').docs2), true);
eq('5 종류 가르기', ['통장거래내역.pdf', '카드 이용내역.xls', '급여대장.xlsx', 'KakaoTalk_2.jpg'].map(ctx.bke_kind_), ['통장', '카드', '급여', '종류 모름']);

// 6 잠금·보내기 실패 — 두 번 나가지 않고, 못 보내면 초안으로 돌아온다
{ const K = G('BKE_LOG_KEYS_'), put = gid => book.log.data.push(K.map(k => ({ gid, state: '초안', to: JSON.stringify([{ name: '최경리', pid: 'p1' }]), files: '[]', text: '{이름}님', bid: 'B-0001' })[k] || ''));
  const st = gid => G('bke_logs_')(book).find(r => r.gid === gid).state, n0 = sentEum.length, wl = ctx.withLock_;
  put('T1'); ctx.withLock_ = () => ({ error: '바쁨' });
  eq('6 잠금 못 얻으면 안 보냄', [ctx.bke_sendRec_(book, 'T1').ok, sentEum.length - n0, st('T1')], [false, 0, '초안']); ctx.withLock_ = wl;
  const rep = ctx.eumAdmReply_; ctx.eumAdmReply_ = () => ({ success: false, error: '방 없음' });
  eq('6 못 보내면 초안으로', [ctx.bke_sendRec_(book, 'T1').ok, st('T1')], [false, '초안']); ctx.eumAdmReply_ = rep;
  eq('6 다시 보내기', [ctx.bke_sendRec_(book, 'T1').ok, st('T1')], [true, '보냄']);
  eq('6 두 번째는 안 나감', [ctx.bke_sendRec_(book, 'T1').ok, sentEum.length - n0], [false, 1]); }

console.log(bad ? `통과 ${ok} · 실패 ${bad}` : `모두 통과 ${ok}`); process.exit(bad ? 1 : 0);
