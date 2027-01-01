// 설정 「제미나이 자문」(gs-backend/GemList.js) 흉내 시험 — node tools/gemini-jobs-check.js  (가짜 저장소·가짜 장부, 바깥으로 아무것도 안 보냄)
//  세 갈래·켜고 끄기·맡기는 방법 → 업무지시의 길 → 일하다 묻기 → 무료 밤일 → 횟수. 번호가 밀리지 않았는지도 본다(고르신 것이 번호로 저장됨)
const fs = require('fs'), vm = require('vm'), path = require('path'), S = require('./org-seat-fix.js'), ids = S.ids;
const src = f => fs.readFileSync(path.join(__dirname, '../gs-backend/' + f + '.js'), 'utf8');
const props = {}, asked = []; let logs = [];
const ctx = { DEFAULT_MODEL: 'S', HIGH_MODEL: 'O', CASEPROC_AI_LIGHT_MODEL_: 'H', console: { log() {}, error() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) }, Utilities: { newBlob: t => ({ getBytes: () => Buffer.from(t) }), formatDate: () => '2027-01-01' },
  SpreadsheetApp: { flush() {} }, withLock_: (ms, fn) => fn(), geminiAsk_: i => { asked.push(i); return { ok: true }; } };
vm.createContext(ctx); S.put(ctx); ['NexOrders', 'NexOrderWays', 'NexOrderGuard', 'GemList', 'GemDesk', 'GemHow'].forEach(f => vm.runInContext(src(f), ctx));
ctx.or_book_ = () => ({ sh: 1 }); ctx.or_read_ = () => logs;
ctx.or_teams_ = () => Object.keys(ids).map(k => ({ name: ids[k], dept: '시험부', ai: k === 'pr' ? '젬내무' : '클내중', ready: true }));
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : (bad++, console.log('✗ ' + n + (x === undefined ? '' : ' — ' + JSON.stringify(x).slice(0, 1500)))); };
const api = (a, b) => ctx.gm_(Object.assign({ action: 'gm_' + a }, b)), all = () => api('list').groups.flatMap(g => g.rows.map(r => Object.assign({ seat: g.seat }, r)));
const fresh = () => { ctx.GM_MEMO_ = null; }, via = (seat, text, more) => { fresh(); return ctx.or_viaFor_(Object.assign({ team: ids[seat], text }, more), ctx.or_teams_()); };
const one = id => all().find(x => x.id === id), byT = s => all().find(x => x.t === s);

// 1. 세 갈래
let A = all(); const R = api('list').groups.flatMap(g => g.rest.map(x => Object.assign({ seat: g.seat }, x))), items = () => { fresh(); return ctx.gm_items_(); }, find = x => items().find(y => y.t === x);
t('체크리스트에는 맡겨도 되는 것만', A.length === 105 && A.every(x => x.g < 2 || x.id === 'review4') && R.length === 130, [A.length, R.length]);
t('나머지 갈래', [0, 2, 3].map(c => R.filter(x => x.c === c).length).join() === '9,50,71' && R.filter(x => x.c === 3).every(x => x.why), [0, 2, 3].map(c => R.filter(x => x.c === c).length));
t('모든 자리를 갈랐음', Object.keys(ids).every(k => items().some(x => x.seat === k)));
t('처음 켬은 권장대로', A.every(x => x.on === x.rec));
t('이름이 겹치는 일 없음', new Set(items().map(x => x.seat + x.t)).size === items().length);
t('번호가 밀리지 않음', one('secretary1').t === '이달의 신고와 납부 일정을 안내 글로 정리' && one('review2').t === '빠진 단서와 예외 찾기' && one('security2').t === '개인정보 동의서와 처리방침 문구 점검');
t('세법 쟁점은 통째로 못 맡김', A.filter(x => x.g === 1 && (x.w0 === 'op' || x.w0 === 'rb')).every(x => !x.ways.some(w => /rs|df|dp/.test(w))));

// 2. 업무지시의 길
t('초안은 자동 흐름', via('content', '종부세 쇼츠 대본 하나 써 줘') === 'flow');
t('노트북은 붙여 넣는 길', via('law', '집행기준과 우리 지침에서 일시적 2주택 근거 자리 찾아 줘') === 'hand');
{ const w = (seat, text) => { fresh(); return ctx.gm_win_({ team: ids[seat], text: text }); }; // 전용창 — 일마다 여는 법
  t('카본으로 따질 일은 바로 보냄', w('appeal', '큰 쟁점을 카본으로 깊이 따지기').k === 'go'); t('틀과 사진은 자료를 먼저 올림', w('contract', '수임계약서와 위임장 틀에서 빠진 조항 보기').k === 'up' && w('perf', '가짜 자료 화면에서 잘린 글과 겹친 단추 찾기').k === 'up');
  t('그림과 영상은 저장 없이', w('content', '글에 넣을 그림').k === 'pic' && w('content', '짧은 영상').k === 'pic'); t('노트북은 전용창에 안 넣음', w('law', '집행기준과 우리 지침에서 근거 자리 찾기').k === 'nt');
  t('전용창 일 13가지가 모두 갈래를 가짐', items().filter(x => x.w0 === 'hd' && x.c === 1).map(x => { fresh(); return ctx.gm_win_({ team: ids[x.seat], text: x.t }); }).every(x => x.t && /^(go|up|pic)$/.test(x.k) && (x.k !== 'up' || x.give)), items().filter(x => x.w0 === 'hd' && x.c === 1).map(x => x.id + ':' + (fresh(), ctx.gm_win_({ team: ids[x.seat], text: x.t }).k))); }
t('목록에 없는 일은 팀 표시가 제미나이여도 담당이', via('content', '지난달 글 몇 개 올렸나') === 'nex' && via('pr', '무엇이든 다른 일') === 'nex');
t('사건이 딸리거나 앞 결과를 받으면 담당이', via('content', '종부세 쇼츠 대본', { caseId: 'c1' }) === 'nex' && via('content', '종부세 쇼츠 대본', { wait: '지시-0001' }) === 'nex');
t('의견과 반박은 담당이 맡음', via('review', '검토서 결론의 약한 곳 찾기') === 'nex' && via('appeal', '조사관이 물을 질문 뽑기') === 'nex');
t('맡기면 안 되는 일이 섞이면 담당이', via('store', '리뷰 답글 초안 써서 답글과 소식 게시') === 'nex' && via('book', '부가세 자료 안내 글 쓰고 세액 계산해 줘') === 'nex' && via('pr', '홈페이지 소개 문구 초안 써서 발송') === 'nex');
t('양도세 계산은 잠긴 일로', (fresh(), ctx.gm_match_({ team: ids.transfer, text: '양도세 금액 계산해 줘' }).c === 3) && via('transfer', '양도세 금액 계산해 줘') === 'nex');
t('없는 팀도 멈추지 않음', ctx.or_viaFor_({ team: '없는자리', text: '쇼츠 대본' }, []) === 'nex');
const sc = byT('쇼츠 대본');
t('끄기', api('set', { id: sc.id, on: false }).success && via('content', '종부세 쇼츠 대본') === 'nex' && (fresh(), /자문을 끈 일 「쇼츠 대본」/.test(ctx.gm_note_({ team: ids.content, text: '쇼츠 대본' }, 'nex'))));
t('방법 바꾸기', api('set', { id: sc.id, on: true, way: 'dp' }).success && via('content', '종부세 쇼츠 대본') === 'free' && api('set', { id: sc.id, on: true, way: 'op' }).success && via('content', '종부세 쇼츠 대본') === 'nex');
fresh(); t('조사는 조사로', ctx.gm_isResearch_({ team: ids.taxlaw, text: '개정 예고와 보도자료 모으기' }) && !ctx.gm_isResearch_({ team: ids.content, text: '쇼츠 대본' }));

// 모델 — 무거운 일 카본·보통 네온·가벼운 일 헬륨, 세무사님이 바꾸심
t('처음 모델', one('appeal1').m === 'C' && one('review4').m === 'C' && one('content2').m === 'N' && byT('명함과 안내장 문안').m === 'H' && one('review4').ways.join() === 'rb');
t('모델 바꾸기', api('set', { id: 'content2', on: true, model: 'C' }).success && one('content2').m === 'C' && one('content2').w === 'hd' && !api('set', { id: 'content2', on: true, model: 'X' }).success && api('set', { id: 'content2', on: true, model: 'N' }).success && !(JSON.parse(props.GEMINI_JOBS).v.content2));

// 3. 잠금
t('맡기면 안 되는 일·안 맡겨도 되는 일·길 없는 일은 켤 길이 없음', items().filter(x => !x.can).every(x => !api('set', { id: x.id, on: true, sure: true }).success) && items().filter(x => !x.can).every(x => !x.on));
t('저장된 글을 손대도 잠긴 일은 안 켜짐', (() => { const k = items().find(x => x.c === 3); props.GEMINI_JOBS = JSON.stringify({ v: { [k.id]: [1, 'dp'] }, add: [{ id: 'my9', s: 'pr', t: '고객 편지 읽기', w: 'dp', g: 3 }] }); const r = items().filter(x => x.id === k.id || x.id === 'my9').every(x => !x.on); delete props.GEMINI_JOBS; return r; })());
t('쟁점을 초안으로 못 바꿈', !api('set', { id: byT('양도 쟁점에 반대 의견').id, on: true, way: 'dp' }).success);

// 4. 더하기·지우기·되돌리기
t('더하기(꺼진 채로)', api('add', { seat: 'partner', text: '회계사 모임 인사말 쓰기', way: 'df' }).success && byT('회계사 모임 인사말 쓰기').on === false);
t('같은 일·세액 자리·안 되는 일은 못 더함', !api('add', { seat: 'partner', text: '회계사 모임 인사말 쓰기', way: 'df' }).success && !api('add', { seat: 'calc', text: '가산세 규정 풀이', way: 'op' }).success && !api('add', { seat: 'pr', text: '홍보 문자 발송', way: 'df' }).success && !api('add', { seat: 'pr', text: '홍보 문구 만들기', way: 'zz' }).success);
const my = byT('회계사 모임 인사말 쓰기');
t('더한 일 켜기', api('set', { id: my.id, on: true }).success && via('partner', '회계사 모임 인사말 하나') === 'flow');
t('처음 목록은 못 지움', !api('drop', { id: sc.id }).success);
t('되돌리면 더한 일은 남고 꺼짐', api('reset').success && one(my.id) && !one(my.id).on && one(sc.id).w === 'df');
t('지우기', api('drop', { id: my.id }).success && !byT('회계사 모임 인사말 쓰기'));

// 5. 일하다 묻기
const ask = (what, seat, text) => { fresh(); return ctx.gm_ask_({ do: what }, seat && { team: ids[seat], text: text || '' }); };
t('켜 둔 법령 일은 무료 쪽으로는 안 간다', /무료 제미나이에 묻지 않습니다/.test(ask('rebut', 'review').why || '')); t('켜 두면 묻는다', ask('result', 'review').ok && ask('night', 'pr').ok && /무료 제미나이에 묻지/.test(ask('issue', 'review').why || ''));
t('넥스창(업무지시 아님)에서는 무엇도 묻지 않는다', ['issue', 'rebut', 'general', 'research', 'result', 'night'].every(w => ask(w).보냄 === false && /업무지시로 팀에/.test(ask(w).why)));
t('켠 일이 없는 팀은 묻지 않는다', ask('issue', 'calc').보냄 === false && ask('rebut', 'transfer').보냄 === false);
t('제미나이를 짚으시면 묻는다', ask('issue', 'transfer', '제미나이에게 물어보고 답해').ok);
t('켜면 묻는다', api('set', { id: byT('양도 쟁점에 반대 의견').id, on: true }).success && !/켜 두신 일이 아니라/.test(ask('rebut', 'transfer').why || ''));
fresh(); t('켠 팀에 묻는 도구를 꺼내 줌', /gemini_ask/.test(ctx.gm_tools_({ t: 'a' }, ids.transfer).t) && ctx.gm_tools_({ t: 'a' }, ids.calc).t === 'a' && ctx.gm_tools_(null, ids.transfer) === null);
all().filter(x => x.w === 'rb' && x.on).forEach(x => api('set', { id: x.id, on: false }));
t('모두 끄면 대화에서도 묻지 않는다', ask('rebut').보냄 === false && ask('rebut', 'review').보냄 === false);
fresh(); t('지시문', /자문역이다/.test(ctx.gm_line_({ team: ids.review, text: '' })) && !/약한 곳/.test(ctx.gm_line_({ team: ids.review, text: '' })) && /이 지시는 「빠진 단서와 예외 찾기」/.test(ctx.gm_line_({ team: ids.review, text: '빠진 단서와 예외 찾기' })) && ctx.gm_line_({ team: ids.calc, text: '' }) === '');

// 6. 밤일
fresh(); t('밤일 켜짐', ['guide', 'case', 'doc'].every(k => ctx.gm_nightOn_(k)));
api('set', { id: byT('가짜 서류 만들기').id, on: false }); fresh(); t('밤일 하나 끄기', !ctx.gm_nightOn_('doc') && ctx.gm_nightOn_('case'));
t('밤일이 이 설정을 본다', /gm_nightOn_\(k\)\) continue/.test(src('FreeAi')));

// 7. 횟수 — 기다리느라 거듭 적힌 시작은 한 번
api('reset'); fresh(); const L = '01-01 10:00 시작(' + ctx.gm_note_({ team: ids.content, text: '쇼츠 대본' }, 'flow') + ')', V = '01-01 10:00 시작(' + ctx.gm_note_({ team: ids.review, text: '빠진 단서와 예외 찾기' }, 'nex') + ', 다른 말)';
logs = [{ team: ids.content, log: [L, L, '01-01 10:03 확인 기다림', '01-01 11:00 말씀을 덧붙여 다시', L, '01-01 11:01 넥스가 하기로 — 고객을 알아볼 말', '01-01 11:02 막힘 — 다른 까닭'].join('\n') }, { team: ids.review, log: V + '\n01-01 10:09 막힘 — 서류 없음' }];
t('횟수', JSON.stringify(byT('쇼츠 대본').s) === '{"n":2,"b":1,"r":1}' && JSON.stringify(byT('빠진 단서와 예외 찾기').s) === '{"n":1,"b":0,"r":0}', [byT('쇼츠 대본').s, byT('빠진 단서와 예외 찾기').s, L, V]);

// 8. 저장된 글이 깨지면 밖으로 보내지 않는다
props.GEMINI_JOBS = '{깨짐'; t('깨지면 모두 담당이', via('content', '쇼츠 대본') === 'nex' && !!api('list').warn && !api('set', { id: sc.id, on: true }).success && props.GEMINI_JOBS === '{깨짐');

// 9. 지시 → 시작 → 제미나이까지 이어지나(진짜 or_startNext_·or_runWay_, 보내는 자리만 가짜)
delete props.GEMINI_JOBS; props[ctx.OR_OPEN_PROP_] = '1'; fresh();
const out = []; let gate = true;
Object.assign(ctx, { or_deleCan_: () => '', or_dueCan_: () => '', or_put_() {}, or_kick_() {}, or_after_() {}, nfChatBusy_: () => false, tg_jobsAdd_() {}, tg_kickSoon_() {}, toolLoadBusinessManager: () => ({ content: '# 매뉴얼' }), caseProcAiMask_: s => s,
  aiFreeGate_: () => ({ ok: gate, why: '이름 꼴' }), freeGateMask_: s => ({ text: s }), geminiAsk_flow_: (k, q) => { out.push([k, q.question]); return { ok: true, 번호: 'Q27010110000011' }; }, nxJob_create_: b => { out.push(['nex', b.messages[0].content]); return { success: true }; } });
const go = (seat, text) => { out.length = 0; fresh(); logs = [{ id: '지시-0001', text, team: ids[seat], status: '받음', out: '답', due: '2027-01-02', pri: '보통', wait: '', caseId: '', log: '', job: '', result: '', why: '', files: '', help: '', par: '' }]; ctx.or_startNext_(false); return logs[0]; };
let g = go('content', '종부세 쇼츠 대본 써 줘'); t('초안은 자동 흐름으로 나감', out.length === 1 && out[0][0] === 'general' && /^flow_Q/.test(g.job) && /제미나이 자문 「쇼츠 대본」 초안/.test(g.log), g.log);
go('taxlaw', '개정 예고와 보도자료 모으기'); t('소식은 조사로 나감', out.length === 1 && out[0][0] === 'research', out.map(x => x[0]));
gate = false; g = go('content', '종부세 쇼츠 대본 써 줘'); t('고객을 알아볼 말이 있으면 담당으로', out.length === 1 && out[0][0] === 'nex' && /넥스가 하기로/.test(g.log) && byT('쇼츠 대본').s.b === 1, g.log); gate = true;
g = go('review', '이 검토서의 빠진 단서와 예외 찾기'); t('의견은 담당이 시작하고 묻는 법이 실림', out[0][0] === 'nex' && g.status === '하는 중' && /do=issue로 한 번 묻고/.test(out[0][1]) && /자문 「빠진 단서와 예외 찾기」 의견/.test(g.log), g.log);
api('set', { id: sc.id, on: false }); g = go('content', '종부세 쇼츠 대본 써 줘'); t('끄면 담당이 혼자', out.length === 1 && out[0][0] === 'nex' && /자문을 끈 일/.test(g.log), g.log);
// 10. 맡기는 법 — 체크리스트 모두에 있고, 가림 검사에 걸리지 않고, 나가는 글에 실린다
{ api('reset'); const H = ctx.GM_HOW_, L = all(), keys = Object.keys(H);
  t('체크리스트마다 맡기는 법이 있음', L.every(x => H[x.id]) && keys.length === L.length, [L.filter(x => !H[x.id]).map(x => x.id), keys.length, L.length]);
  t('네 칸이 모두 참', keys.every(k => H[k].split('|').length === 4 && H[k].split('|').every(v => v.length > 3)));
  const g = { console }; vm.createContext(g); const C = src('Code'), pk = re => re.exec(C)[0];
  vm.runInContext(pk(/^var CPF_SURNAME_ = .*$/m) + '\n' + pk(/^var CPF_SURNAME2_ = .*$/m) + '\n' + src('NameWords') + '\n' + src('FreeGate') + '\n' + /^var AI_CLIENT_DATA_RE_ = .*$/m.exec(src('Federation'))[0], g);
  const hit = L.filter(x => { fresh(); const a = ctx.gm_howAsk_({ team: ids[x.seat], text: x.t }); return !g.freeGateCheck_(a || H[x.id], { mode: 'issue', names: ['홍길동'] }).ok; });
  t('가림 검사에 걸리는 글이 없음', !hit.length, hit.map(x => x.id + ' ' + (fresh(), g.freeGateCheck_(ctx.gm_howAsk_({ team: ids[x.seat], text: x.t }) || H[x.id], { mode: 'issue', names: ['홍길동'] }).words || []).join(',')));
  go('content', '종부세 쇼츠 대본 써 줘'); t('나가는 글에 실림', /\[맡기는 법\][\s\S]*40초 안팎[\s\S]*\[지시\]/.test(JSON.stringify(out[0]).replace(/\\n/g, '\n')) && !/소리 내어 읽어/.test(JSON.stringify(out[0])), out[0]);
  t('글 초안 물음: 오늘 날짜가 맨 앞, 매뉴얼도 실림', out[0][0] === 'general' && /^오늘은 /.test(out[0][1]) && /매뉴얼\]/.test(out[0][1]), out[0]);
  go('hold', '부동산 정책과 규제지역 소식 모아 줘'); t('소식 모으기 물음: 오늘 날짜가 맨 앞, 매뉴얼은 빠지고 지시가 있음(2027-01-01 지시-0053)', out[0][0] === 'research' && /^오늘은 /.test(out[0][1]) && !/매뉴얼/.test(out[0][1]) && /\[지시\]\n부동산 정책/.test(out[0][1]), out[0]);
  go('review', '이 검토서의 빠진 단서와 예외 찾기'); t('담당에게도 실림', /물을 때 줄 것: 쟁점, 적용한 조문/.test(out[0][1]) && /받은 뒤 확인/.test(out[0][1]));
  t('화면에 하나씩 보임', api('list', { id: 'content5' }).how.form.includes('40초') && api('list', { id: 'my1' }).how.ask.length > 5);
}
console.log((bad ? '실패 ' + bad + ' · ' : '') + '통과 ' + ok); process.exit(bad ? 1 : 0);
