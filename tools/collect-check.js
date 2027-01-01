#!/usr/bin/env node
// [2027-01-02] 세법 정보 모으기·글감 창고 시험 — 가짜 응답으로 빠짐·되풀이·못 읽음을 본다. 사용: node tools/collect-check.js   (실제 누리집으로: --live)
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), cp = require('child_process');
const LIVE = process.argv.includes('--live'), G = (f) => fs.readFileSync(path.join(__dirname, '..', 'gs-backend', f), 'utf8');
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' → ' + JSON.stringify(x))); };
const dec = (s) => String(s).replace(/<!\[CDATA\[|\]\]>/g, '');
const parse = (t) => ({ getRootElement: () => ({ getChildren: (tag) => (t.match(new RegExp('<' + tag + '[ >][\\s\\S]*?</' + tag + '>', 'g')) || []).map((u) => ({ getChildText: (n) => { const m = u.match(new RegExp('<' + n + '>([\\s\\S]*?)</' + n + '>')); return m ? dec(m[1]) : null; } })) }) });
let clock = Date.parse('2027-01-10T04:00:00+09:00'), web = () => ({ code: 200, text: '' }), files = {}, dbs = {}, pulls = {};
class D extends Date { constructor(...a) { a.length ? super(...a) : LIVE ? super() : super(clock); } static now() { return LIVE ? Date.now() : clock; } }
const fmt = (d, z, f) => { const s = new Date(+d + 9 * 36e5).toISOString(); return f === 'yyyyMMdd' ? s.slice(0, 10).replace(/-/g, '') : f === 'yyyy-MM-dd HH:mm' ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); };
const props = {};
const ctx = vm.createContext({ console, Date: D, Math, JSON, Object, String, Number, RegExp, Array, parseInt, isNaN, encodeURIComponent, aiNoKey_: String,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => k === 'LAW_OC' ? (process.env.LAW_OC || 'netax') : props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { formatDate: fmt, computeDigest: (a, s) => crypto.createHash('md5').update(s).digest(), base64EncodeWebSafe: (b) => b.toString('base64url'), DigestAlgorithm: {}, Charset: {} },
  UrlFetchApp: { fetch: (u, o) => { const r = LIVE ? (() => { try { return { code: 200, text: cp.execFileSync('curl', ['-sfL', '-m', '25', '-A', ((o || {}).headers || {})['User-Agent'] || 'Mozilla/5.0', u], { maxBuffer: 5e7 }).toString('utf8') }; } catch (e) { return { code: 599, text: '' }; } })() : web(u); return { getResponseCode: () => r.code, getContentText: () => r.text }; } },
  XmlService: { parse }, DriveApp: { getFolderById: () => folder }, getChiefManagerFolder_: () => ({ getParents: () => ({ hasNext: () => true, next: () => folder }) }), getOrCreateSubfolder_: () => folder, withLockStrict_: (w, fn) => fn(),
  writeFileOverwrite_: (f, n, t) => { files[n] = t; }, ntsMntcRefresh_: () => null, ntfPull_: (kw) => { if (pulls[kw] === 'X') throw new Error('국세법령정보시스템 응답 503'); return { list: (pulls[kw] || []).map((x) => Object.assign({}, x)) }; } });
const folder = { getId: () => 'F', getUrl: () => 'u', isTrashed: () => false, getFilesByName: (n) => { let i = files[n] == null ? 1 : 0; return { hasNext: () => i < 1, next: () => { i++; return { getBlob: () => ({ getDataAsString: () => files[n] }) }; } }; } };
vm.runInContext(G('EnvWatch.js') + '\n' + G('TopicBox.js'), ctx);
ctx.envDbJson_ = (d, n, df) => dbs[n] || df;
const J = (x) => JSON.parse(JSON.stringify(x));

if (LIVE) { // 실제 누리집 — 우리 읽는 코드가 지금 모양을 읽나
  const st = {}, t0 = Date.now(), n = J(ctx.envWatchNews_(st, Date.now() + 60000)), t = J(ctx.topic_collect_());
  console.log('개정 예고·보도자료', n.items.length, '건 · 못 읽음', JSON.stringify(n.broken)); n.items.slice(0, 40).forEach((x) => console.log('  [' + x.단계 + '] ' + x.날짜 + (x.의견마감 ? '~' + x.의견마감 : '') + ' ' + x.곳 + ' — ' + x.제목.slice(0, 70)));
  const L = J(ctx.topic_({ action: 'topic_list', good: 1 })); console.log('글감', JSON.stringify(t)); L.items.slice(0, 20).forEach((x) => console.log('  ' + x.점 + ' [' + x.갈래 + '·' + x.종류 + '] ' + x.제목.slice(0, 70) + ' — ' + x.출처));
  ok('네 곳을 모두 읽음', !n.broken.length && n.items.length > 3, n.broken); ok('글감 세 곳을 모두 읽음', !t.못읽음.length && t.새것 > 3, t); ok('주소가 모두 온전함', n.items.every((x) => /^https?:\/\/\S+$/.test(x.주소)) && L.items.every((x) => /^https?:\/\/\S+$/.test(x.주소)), n.items[0]);
  console.log(Math.round((Date.now() - t0) / 1000) + '초'); if (process.argv.includes('--save')) fs.writeFileSync(process.argv[process.argv.indexOf('--save') + 1], files['_글감.json']); process.exit(bad ? 1 : 0);
}
// ---- 1 판례·고시·예규
const prec = (id, d) => '<prec id="1"><판례일련번호>' + id + '</판례일련번호><사건명><![CDATA[사건' + id + ']]></사건명><사건번호>' + id + '</사건번호><선고일자>' + d + '</선고일자></prec>';
let P = [prec('1', '2026.12.20'), prec('2', '2026.03.01')], A = [], down = '';
web = (u) => { const q = decodeURIComponent((/query=([^&]*)/.exec(u) || [])[1] || ''); if (down && q === down) return { code: 503, text: '' }; if (/target=prec/.test(u)) return { code: 200, text: q === '자경농지' ? '<r>' + P.join('') + '</r>' : '<r></r>' }; if (/target=admrul/.test(u)) return { code: 200, text: '<r>' + (q === '경비율' ? A.join('') : '') + '</r>' }; return { code: 200, text: '<r></r>' }; };
pulls = { 양도: [{ id: 'R1', 번호: '서면-2026-부동산-1', 제목: '가', 날짜: '20261229' }] };
const st = { prec: { lastDate: '20261215', seen: {} } }; let r = J(ctx.envWatchPrecedents_(st, clock + 1e6));
ok('첫날 — 60일 안 것만 알리고 묵은 것은 본 것으로', r.items.length === 1 && r.items[0].번호 === '1' && r.rulings.length === 1, r.items);
P.push(prec('3', '2026.09.01')); A = ['<admrul><행정규칙일련번호>9</행정규칙일련번호><행정규칙명>경비율 고시</행정규칙명><발령일자>20260330</발령일자><발령번호>2026-14</발령번호></admrul>'];
clock += 7 * 864e5; r = J(ctx.envWatchPrecedents_(st, clock + 1e6));
ok('늦게 공개된 9월 판결을 잡음(예전엔 마지막 날짜보다 앞이라 빠짐)', r.items.length === 1 && r.items[0].번호 === '3' && r.items[0].늦게공개, r.items);
ok('늦게 오른 고시도 잡음', r.admrul.length === 1, r.admrul);
clock += 7 * 864e5; ok('같은 것을 다시 알리지 않음', ((x) => !x.items.length && !x.admrul.length && !x.rulings.length)(ctx.envWatchPrecedents_(st, clock + 1e6)));
down = '자경농지'; pulls.상속 = 'X'; P.push(prec('4', '2027.01.05')); clock += 7 * 864e5; r = J(ctx.envWatchPrecedents_(st, clock + 1e6));
ok('못 받은 낱말을 적어 둠', r.못본말.includes('prec|자경농지') && r.못본말.includes('ruling|상속') && r.오류.length === 1, r);
down = ''; pulls.상속 = [{ id: 'R2', 번호: '사전-2', 제목: '나', 날짜: '20270105' }]; clock += 864e5; const pr = J(ctx.envPrecRetry_(st, r, clock + 1e6));
ok('다음 밤에 그 낱말만 이어 받아 더함', pr.items.some((x) => x.번호 === '4') && pr.rulings.some((x) => x.id === 'R2') && !pr.못본말.length, pr);
clock += 864e5; ok('못 본 것이 없으면 이어 받지 않음', ctx.envPrecRetry_(st, pr, clock + 1e6) === pr);
ok('시간이 없으면 하나도 안 잃고 다음으로', J(ctx.envWatchPrecedents_({ prec: J(st.prec) }, clock - 1)).못본말.length === 12 * 3 + 13 + 8);
// ---- 2 서식
const unit = (g, n, tx, fl) => '<별표단위 별표키="1"><별표번호>' + n + '</별표번호><별표가지번호>00</별표가지번호><별표구분>' + g + '</별표구분><별표서식PDF파일링크>/x?flSeq=' + fl + '</별표서식PDF파일링크><별표내용><![CDATA[' + tx + ']]></별표내용></별표단위>';
let body = [unit('별표', '0001', '별표 글', 1), unit('서식', '0001', '서식 글', 2)]; web = () => ({ code: 200, text: '<법령>' + body.join('') + '</법령>' });
dbs['감시목록_서식.json'] = { 항목: [{ id: 'f1', 이름: '별지 1호', 확인: { 관련법령: '소득세법 시행규칙', 별표번호: '서식000100' }, 기준값: ctx.envHash_('서식글') }] };
const fs1 = { laws: { '소득세법 시행규칙': { mst: '1', ef: '20270101' } } };
body = [unit('별표', '0001', '별표 글 바뀜', 11), unit('서식', '0001', '서식 글', 12)];
ok('파일 번호만 바뀌고 글이 같은 서식은 알리지 않음', !ctx.envWatchForms_(fs1, clock + 1e6, [], true).items.length);
body[1] = unit('서식', '0001', '서식 글 새로', 13); ok('서식 글이 바뀌면 알림', /서식 바뀜/.test((ctx.envWatchForms_(fs1, clock + 1e6, [], true).items[0] || {}).구분));
body = []; ok('서식을 하나도 못 읽으면 알림', /못 읽음/.test((ctx.envWatchForms_(fs1, clock + 1e6, [], true).items[0] || {}).오류));
// ---- 3 조견표
dbs['감시목록_조견표.json'] = { 항목: [{ id: 'r1', 이름: '세율', 확인: { 방법: '법제처법령', 관련법령: { 소득세법: ['104'], '소득세법 시행령': [] } } }, { id: 'r2', 이름: '조정지역', 주기: '매주', 기준일: '2027-01-01', 확인: { 방법: '행정규칙', 찾을말: '경비율', 이름꼴: '경비율' }, 기준값: '2026-14(20260330) 경비율 고시' }] };
const law = (js) => [{ 법령: '소득세법', 새로시행: true, 바뀐조문: js.map((x) => ({ 조: x })) }], rs = {}; web = () => ({ code: 200, text: '<r>' + A.join('') + '</r>' });
ok('근거 조문이 안 바뀌면 조용함', !ctx.envWatchRefs_(rs, clock + 1e6, law(['12'])).items.length); let q = J(ctx.envWatchRefs_(rs, clock + 1e6, law(['12', '104'])).items); ok('근거 조문이 바뀌면 조와 함께 알림', q.length === 1 && q[0].새 === '소득세법 §104', q);
clock += 40 * 864e5; A.unshift('<admrul><행정규칙일련번호>10</행정규칙일련번호><행정규칙명>2026년 귀속 경비율 고시</행정규칙명><발령일자>20270330</발령일자><발령번호>2027-9</발령번호></admrul>'); q = J(ctx.envWatchRefs_(rs, clock + 1e6, []).items); ok('새 고시가 나오면 알림', q.length === 1 && /새 공고/.test(q[0].구분) && /2027-9/.test(q[0].새), q);
// ---- 4 개정 예고
web = (u) => ({ code: /mofe/.test(u) ? 500 : 200, text: /moleg/.test(u) ? '<tr>\n<a href="/x?lawSeq=7&lawCd=0" title="소득세법 시행령 일부개정령안 입법예고">…</a><td>재정경제부</td><td class="res_hide">2027-02-20</td><td class="res_hide">2027-03-20</td></tr><tr><a href="/x?lawSeq=8&lawCd=0" title="개인정보 보호법 입법예고"></a></tr>' : /2205/.test(u) ? '<tr><td></td><a href="javascript:;" data-id="5" title="기준시가 고시"  class="nttInfoBtn">a</a><td>국세청고시 제2027-1호</td><td data-table="date">2027.02.20.</td></tr>' : '<div>점검 중</div>' });
const ns = {}; r = J(ctx.envWatchNews_(ns, clock + 1e6)); ok('세법 예고만 담고 단계·의견 마감을 적음', r.items.length === 2 && r.items[0].단계 === '예고' && r.items[0].의견마감 === '2027-03-20' && r.items[1].번호 === '국세청고시 제2027-1호', r.items);
ok('못 읽은 곳을 숨기지 않음', r.broken.length === 2 && /500/.test(r.broken[1].까닭) && /모양/.test(r.broken[0].까닭), r.broken); ok('이튿날 같은 것을 다시 알리지 않고 최근 목록엔 남음', ((x) => !x.items.length && x.최근.length === 2)(ctx.envWatchNews_(ns, clock + 1e6)));
// ---- 5 글감
const item = (t, id, d) => '<item><title><![CDATA[' + t + ']]></title><link><![CDATA[https://blog.naver.com/a/2240' + id + '?fromRss=true&trackingCode=rss]]></link><pubDate>' + (d || fmt(clock, '', '') + ' 10:00:00') + '</pubDate></item>';
let feed = [item('[세무 칼럼] 상속주택, 언제 팔면 좋을까', '01'), item('김 세무사, 공로상 수상', '02'), item('증여세 신고 방법', '03', '2024-01-01 10:00:00'), item('오늘의 날씨', '04')]; web = (u) => ({ code: 200, text: /intn/.test(u) ? '' : '<rss>' + feed.join('') + '</rss>' });
r = J(ctx.topic_collect_()); ok('세금 글감만, 동정·묵은 글은 빼고, 두 곳에 겹친 글은 하나로', r.새것 === 1 && r.좋은후보 === 1 && r.못읽음.length === 1, r);
r = J(ctx.topic_collect_()); ok('다시 돌려도 늘지 않음', r.새것 === 0 && r.모두 === 1, r); const T = (a, b) => J(ctx.topic_(Object.assign({ action: a }, b))); let L = T('topic_list', { good: 1 }), id = L.items[0].id;
ok('주소에서 추적 꼬리를 뗌', L.items[0].주소 === 'https://blog.naver.com/a/224001', L.items[0]);
ok('우수·요지 적기', T('topic_mark', { id, state: '우수', gist: '상속 뒤 5년', use: '칼럼' }).success && T('topic_list', { state: '우수' }).items[0].요지 === '상속 뒤 5년');
ok('책 담기·겹침', T('topic_add', { title: '상속세 실무', kind: '책', publisher: '어느 출판사' }).success && T('topic_add', { title: '상속세 실무', kind: '책', publisher: '어느 출판사' }).이미있음 && !T('topic_add', { title: '주소 없는 글' }).success);
const F = T('topic_fix', { targetKind: '조견표', target: '2부-12', text: '동거주택 줄 보완', topic: id }).item;
ok('바깥 글을 근거로는 확인·반영이 안 됨', !T('topic_fix', { id: F.id, state: '근거 확인됨', basis: '블로그 글' }).success && !T('topic_fix', { id: F.id, state: '반영됨', basis: '상속세 및 증여세법 제23조의2' }).success);
ok('원문 근거를 적으면 확인 → 반영', T('topic_fix', { id: F.id, state: '근거 확인됨', basis: '상속세 및 증여세법 제23조의2' }).success && T('topic_fix', { id: F.id, state: '반영됨' }).success && !T('topic_list').보완.length);
clock += 200 * 864e5; feed = []; web = () => ({ code: 200, text: '<rss>' + item('[기고] 증여세 이렇게', '09') + '</rss>' }); T('topic_add', { title: '새 글 증여', url: 'https://x.kr/1' }); ctx.topic_collect_(); let o = JSON.parse(files['_글감.json']); ok('우수는 오래돼도 창고에 남음', o.글감.some((x) => x.id === id), o.글감.map((x) => x.상태)); ok('고르지 않은 묵은 글은 지난것으로 옮김(지우지 않음)', Object.keys(files).some((n) => /지난것/.test(n) && JSON.parse(files[n]).글감.some((x) => x.제목 === '상속세 실무')), Object.keys(files));
const keep = files['_글감.json']; files['_글감.json'] = '{깨짐'; ok('창고 파일이 깨졌으면 덮어쓰지 않고 멈춤', !T('topic_add', { title: '증여', url: 'https://x.kr/2' }).success && files['_글감.json'] === '{깨짐'); files['_글감.json'] = keep;
ctx.envWatchLast_ = () => ({ news: { items: [{ 단계: '예고', 제목: '소득세법 시행령', 의견마감: '2027-03-20' }], broken: [{ 곳: '국세청', 까닭: 'x' }] }, precedents: { items: [], admrul: [], rulings: [{ 번호: '서면-1', 제목: '가' }] }, topics: { 새것: 3, 좋은후보: 1 } }); const H = J(ctx.envWatchForReport_()); ok('어젯밤 점검 줄에 예고·새 예규·글감·못 읽음이 보임', /아직 법 아님/.test(H.head.join()) && /새 예규 1/.test(H.head.join()) && /글감 새것 3/.test(H.head.join()) && /못 읽음/.test(H.head.join()), H.head);
console.log(bad ? '\n✗ ' + bad + '건 틀림' : '\n모두 맞음'); process.exit(bad ? 1 : 0);
