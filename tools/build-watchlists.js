// [2027-01-02] 서식·조견표 감시 목록 만들기 — 밤 감시(EnvWatch.js envWatchForms_·envWatchRefs_)가 읽는 두 장을 저장소 reftables에서 만든다.
//  서식: 시행규칙 별지마다 지금 판 글의 지문을 기준값으로 둔다(파일 번호는 판마다 모두 바뀌어 못 씀). 부표는 본표와 한 장이므로 본표 번호로 본다.
//  조견표: 근거법령의 법과 조를 뽑아 「그 조문이 바뀔 때만」, 고시로 정하는 표는 법제처 행정규칙의 가장 새 고시로, 나머지는 사람이 볼 때를 적는다.
//  조견표를 더하거나 근거법령을 고쳤으면 다시 돌린다. 실행: node tools/build-watchlists.js [--dry]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const LAW = 'J:/내 드라이브/0 NETAX/업무관리자/법령', OUT = LAW + '/_감시', DRY = process.argv.includes('--dry'), OC = process.env.LAW_OC || 'netax';
const DIR = path.join(__dirname, '..', 'reftables'), key = (s) => String(s).replace(/\s/g, '');
const hash = (s) => crypto.createHash('md5').update(s, 'utf8').digest('base64url').slice(0, 12); // EnvWatch.js envHash_와 같은 값(base64 앞 12자)
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (r.ok) return await r.text(); } catch (e) { } } throw new Error('받기 실패 ' + u.replace(/OC=[^&]+/, 'OC=…')); };
const ABBR = { 소득법: '소득세법', 상증법: '상속세 및 증여세법', 상증세법: '상속세 및 증여세법', 조특법: '조세특례제한법', 국기법: '국세기본법', 소득령: '소득세법 시행령', 상증령: '상속세 및 증여세법 시행령', 조특령: '조세특례제한법 시행령', 국기령: '국세기본법 시행령', 징수법: '고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률' };

// 근거법령 글에서 { 법: [조…] } — 「같은 법 시행령」·「시행령」은 앞 법을 이어받는다
function lawsOf(list, known) {
  const names = known.concat(Object.keys(ABBR)).sort((a, b) => b.length - a.length), out = {}; let base = '';
  const re = new RegExp('(' + names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')).join('|') + ')|((?:같은\\s*법\\s*)?(?:시행령|시행규칙))|(?:§\\s*|제\\s*)(\\d+)(?:조)?(?:\\s*의\\s*(\\d+))?', 'g');
  for (const t of list) {
    let cur = ''; const line = String(t).replace(/부칙[^,;]*/g, '');
    for (const m of line.matchAll(re)) {
      if (m[1]) { cur = known.find((n) => key(n) === key(m[1])) || ABBR[key(m[1])]; base = cur.replace(/ (시행령|시행규칙)$/, ''); out[cur] = out[cur] || []; }
      else if (m[2]) { const n = base + ' ' + m[2].replace(/같은\s*법\s*/, ''); if (known.includes(n)) { cur = n; out[cur] = out[cur] || []; } else cur = ''; }
      else if (cur) { const n = m[3] + (m[4] ? '의' + m[4] : ''); if (!out[cur].includes(n)) out[cur].push(n); }
    }
  }
  return out;
}
module.exports = { lawsOf, hash };
if (require.main !== module) return;

// 고시로 정해지는 표 — 법제처 행정규칙에서 가장 새 고시가 바뀌면 알린다
const ADM = { '1부-01': ['조정대상지역', '^조정대상지역'], '1부-06': ['투기과열지구', '^투기과열지구'], '1부-07': ['인구감소지역', '^인구감소지역'], '2부-08': ['건물 기준시가', '건물 ?기준시가 계산방법'], '2부-74': ['경비율 고시', '경비율'] };
// 법제처에 안 올라오거나 여러 기관이 내는 것 — 사람이 볼 때
const MAN = { '1부-02': '매년:7', '1부-03': '매월', '1부-04': '매월', '1부-05': '매월', '1부-08': '매년:1', '1부-09': '매월', '1부-10': '매년:5', '1부-11': '매년:1', '1부-12': '매월' };
(async () => {
  const known = JSON.parse(fs.readFileSync(OUT + '/감시목록_법령.json', 'utf8')).항목.map((x) => x.이름), idx = JSON.parse(fs.readFileSync(LAW + '/_본문/색인.json', 'utf8')).법령;
  const files = fs.readdirSync(DIR).filter((f) => /\.json$/.test(f)).map((f) => [f, JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))]), today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  // ---- 서식
  const forms = {}, out = [], odd = [];
  for (const [f, j] of files) {
    if (!/^서식_/.test(f)) continue;
    const m = /^(.+?시행규칙)\s*\[별지 제(\d+)호(?:의(\d+))?서식/.exec(j.서식번호 || ''), law = m && known.find((n) => key(n) === key(m[1]));
    if (!law) { odd.push(f + ' — ' + j.서식번호); continue; }
    const no = '서식' + m[2].padStart(4, '0') + String(m[3] || 0).padStart(2, '0'), id = '서식:' + key(law) + ':' + no;
    (forms[id] = forms[id] || { id, 종류: '서식', 이름: law + ' 별지 제' + m[2] + '호' + (m[3] ? '의' + m[3] : '') + '서식', 확인: { 방법: '법제처법령', 관련법령: law, 별표번호: no }, 주기: '매주', 기준값: '', 기준일: '', 영향: [], 담당: '세법개정팀' }).영향.push('서식 조견표 ' + f.replace(/\.json$/, ''));
  }
  const laws = [...new Set(Object.values(forms).map((x) => x.확인.관련법령))];
  await Promise.all(laws.map(async (law) => {
    const e = idx[key(law)], d = JSON.parse(zlib.gunzipSync(fs.readFileSync(LAW + '/_본문/' + key(law) + '/' + e.현행 + '.json.gz')));
    const t = await get('https://www.law.go.kr/DRF/lawService.do?OC=' + OC + '&target=eflaw&type=XML&MST=' + d.MST + '&efYd=' + d.시행일), cur = {};
    for (const u of t.match(/<별표단위[^>]*>[\s\S]*?<\/별표단위>/g) || []) { const g = (n) => (u.match(new RegExp('<' + n + '>(?:<!\\[CDATA\\[)?([^<\\]]*)')) || [])[1] || ''; cur[g('별표구분') + g('별표번호') + g('별표가지번호')] = ((u.match(/<별표내용>([\s\S]*?)<\/별표내용>/) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>|\s/g, ''); }
    for (const x of Object.values(forms)) if (x.확인.관련법령 === law) { const c = cur[x.확인.별표번호]; if (!c) { out.push(x.이름 + ' — 지금 시행규칙에서 못 찾음'); continue; } x.기준값 = hash(c); x.판 = (c.match(/<(?:개정|신설)[^>]*>/) || [])[0] || ''; }
  }));
  // ---- 조견표
  const refs = [], late = [];
  for (const [f, j] of files) {
    if (!/^\d부-\d+/.test(f) || j.번호 === '1부-13') continue; // 1부-13 환율은 볼 때마다 받아 옴
    const base = { 종류: '조견표', 이름: j.번호 + ' ' + j.이름, 기준일: today, 영향: (j.쓰는곳 || []).map((u) => (u && u.곳) || u).filter((u) => typeof u === 'string').slice(0, 5), 담당: '세법개정팀' };
    const L = lawsOf([].concat(j.근거법령 || []), known); let any = false;
    if (Object.values(L).some((v) => v.length)) Object.keys(L).forEach((k) => { if (!L[k].length) delete L[k]; }); // 조가 적힌 법이 있으면 이름만 나온 법은 뺀다(그 법이 바뀔 때마다 헛알림)
    if (Object.keys(L).length) { refs.push(Object.assign({ id: '조견표:' + j.번호 }, base, { 확인: { 방법: '법제처법령', 관련법령: L }, 주기: '매일' })); any = true; }
    if (ADM[j.번호]) {
      const [q, re] = ADM[j.번호], t = await get('https://www.law.go.kr/DRF/lawSearch.do?OC=' + OC + '&target=admrul&type=XML&display=50&sort=ddes&query=' + encodeURIComponent(q));
      const a = (t.match(/<admrul [\s\S]*?<\/admrul>/g) || []).map((x) => { const g = (n) => (x.match(new RegExp('<' + n + '>(?:<!\\[CDATA\\[)?([^<\\]]*)')) || [])[1] || ''; return { 제목: g('행정규칙명'), 번호: g('발령번호'), 날짜: g('발령일자') }; }).filter((x) => new RegExp(re).test(x.제목))[0];
      if (!a) out.push(j.번호 + ' — 고시를 못 찾음'); else if (!JSON.stringify(j).includes(a.번호)) late.push(j.번호 + ' ' + j.이름 + ' — 가장 새 고시 ' + a.번호 + '(' + a.날짜 + ') ' + a.제목 + '이 표에 안 적혀 있음');
      refs.push(Object.assign({ id: '고시:' + j.번호 }, base, { 확인: { 방법: '행정규칙', 찾을말: q, 이름꼴: re }, 주기: '매주', 기준일: '', /* 비워야 첫 밤에 바로 견준다(오늘로 적으면 한 주 뒤에야 봄) */ 기준값: a && !JSON.stringify(j).includes(a.번호) ? '표에 적힌 고시보다 새 고시' : a ? a.번호 + '(' + a.날짜 + ') ' + a.제목 : '' })); any = true;
    }
    if (MAN[j.번호]) { const u = [].concat(j.출처 || []).map((s) => s.주소 || '').find((s) => /^https/.test(s) && !/law\.go\.kr/.test(s)) || ''; refs.push(Object.assign({ id: '사람:' + j.번호 }, base, { 확인: { 방법: '사람확인', 주소: u }, 주기: MAN[j.번호] })); any = true; }
    if (!any) out.push(j.번호 + ' — 지켜볼 근거를 못 뽑음');
  }
  const F = Object.values(forms);
  console.log('서식', F.length, '· 조견표', refs.length, '(법 ' + refs.filter((x) => x.확인.방법 === '법제처법령').length + ' · 고시 ' + refs.filter((x) => x.확인.방법 === '행정규칙').length + ' · 사람 ' + refs.filter((x) => x.확인.방법 === '사람확인').length + ')');
  if (odd.length) console.log('법령 별지가 아니라 뺀 것 ' + odd.length + ':\n  ' + odd.join('\n  ')); if (out.length) console.log('확인할 것 ' + out.length + ':\n  ' + out.join('\n  ')); if (late.length) console.log('표가 늦은 것 ' + late.length + ':\n  ' + late.join('\n  '));
  if (DRY) return;
  for (const [n, 설명, 항목] of [['서식', '서식 개정 감시 목록', F], ['조견표', '조견표 근거 감시 목록', refs]]) {
    const p = OUT + '/감시목록_' + n + '.json'; if (fs.existsSync(p)) fs.copyFileSync(p, LAW + '/_이전판/감시목록_' + n + '_' + Date.now() + '.json');
    fs.writeFileSync(p, JSON.stringify({ 설명: 설명 + ' — 담당 세법개정팀. node tools/build-watchlists.js가 저장소 reftables에서 만든다. EnvWatch가 밤마다 읽는다.', 만든날: today, 항목 }, null, 1)); console.log('저장', p);
  }
})().catch((e) => { console.error(e); process.exit(1); });
