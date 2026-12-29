// [2026-12-03 셀프혁신 ② 말씀 대장] 세무사님 「이력을 잘 파악하여 방향설정을 잘 하라」
//  이 PC의 Claude 대화 기록(.jsonl)에서 세무사님이 직접 치신 말을 뽑아 방향 말씀 18 갈래로 세고,
//  드라이브 고객사건/_AI대화기록/_말씀대장.json에 갈래별 수(모두·최근 7일·처음 날·달별)만 적는다 — 말씀 글 자체는 싣지 않음(고객 이름 섞임 막기).
//  job 서버 밤 맞추기(SelfInnov.js sv_cands_)가 읽어, 최근 7일 같은 갈래가 8번 넘고 그 주 말씀 가운데 그 갈래 몫이 앞 기간 몫의 1.5배를 넘으면 셀프개선 장부에 줄을 올린다.
//  돌리는 법: node tools/words-ledger.js [--out 경로] [--root 대화기록 폴더]   (PC 밤 셀프혁신 작업이 날마다 처음에 돌림)
const fs = require('fs'), path = require('path'), os = require('os');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const ROOT = arg('--root') || path.join(os.homedir(), '.claude', 'projects');
const OUT = arg('--out') || 'J:/내 드라이브/고객사건/_AI대화기록/_말씀대장.json';
const DIR = /해야|하라|하자|해라|중요|원칙|기본|항상|절대|목적|되어야|돼야|말아야|마라|안된다|안 된다|필요하다|원한다|원하는/;
const T = [
  ['목적·대리인·고급 자문', /대리인|대행|고급\s*자문|고급역량|자문|목적|분신|비서/],
  ['GAS 먼저·AI는 판단에', /gas|GAS|상수|변수담당|ai없이|AI없이/],
  ['비용·토큰·저가·무료', /비용|토큰|저가|유료|무료|0원|돈을|돈이|요금|아끼/],
  ['소통', /소통|물어보|묻지|묻고|질문|상의|알려|보고하/],
  ['정형화·템플릿·서식', /템플릿|서식|양식|정형|루틴|틀을|약속/],
  ['정보 한 곳·자동 채움·중복 없애기', /자동으로 채|채워지|공유|연동|중복|한곳|한 곳|다시 입력|일일이|하나로 합|통합/],
  ['쓰는 사람 자리·편의성', /사용자|편의|불편|보이지|안 보|찾을 수|찾기|지저분|깔끔|한눈|필드|칸|버튼|단추/],
  ['속도', /속도|느리|느려|오래 걸|빨리|기다리|버벅/],
  ['오류·저장·멈춤', /오류|에러|저장이|저장되|저장 안|안 되|안되|먹통|멈춰|멈춤|날아|사라/],
  ['스스로 개선·새 기술', /셀프|스스로|최신|새로운 기능|새 기술|발전|업그레이드|진화|성장/],
  ['먼저 제안·추천', /추천|제안해|제안하|권해|좋은 기능|모르던|아이디어/],
  ['이력·기억·순서 잊지 않기', /잊어|잊지|기억|이력|순서|앞에서|아까|전에 말|이미 말|몇 번|몇번/],
  ['사실대로 보고·확인', /확인했|확인 했|거짓|뻥|사기|됐다고|완료했|직접 확인|찍어/],
  ['원인분석·전체를 보기', /원인|전수|전체적|빙산|예시|숲|근본|구조/],
  ['세법·세액 정확', /세법|조문|법령|세액|시행령|정확/],
  ['사후관리·기한', /사후관리|기한|마감|납부기한|신고기한/],
  ['고객 접점', /고객|의뢰인|카톡|카카오|문자/],
  ['기기(폰·태블릿·워치)', /휴대폰|스마트폰|폰에서|태블릿|워치|플립/]
];
const MID = /The user sent a new message while you were working:\n([\s\S]*?)\n\nThis is how Claude Code surfaces/g;
function clean(t) {
  t = String(t || '');
  if (/^<(command-|local-command|system-reminder|user-memory-input|bash-|task-notification)/.test(t.trim())) return '';
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<pasted_content[\s\S]*?<\/pasted_content[^>]*>/g, '');
  if (/^(Caveat:|\[Request interrupted|Base directory for this skill)/.test(t.trim())) return '';
  return t.trim();
}
const files = [];
(function walk(d) { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const n of es) { const p = path.join(d, n.name); if (n.isDirectory()) { if (n.name !== 'subagents' && n.name !== 'tool-results' && n.name !== 'memory') walk(p); } else if (n.name.endsWith('.jsonl')) files.push(p); } })(ROOT);
// [2026-12-29 셈 방식 고침] 세무사님이 치신 말만 센다. 예전엔 대화가 요약될 때 붙는 요약글(한 주 천 번 넘게, 한 번에 만 자)과 자동 알림·다른 세션 글까지 말씀으로 세어
//  거의 모든 갈래가 「몫이 몇 배로 늘었다」로 떴다(장부 S-0090~0217 열여덟 줄). 몫은 나눠 갖는 것이라 모든 갈래가 함께 몇 배로 늘 수 없다.
const MAXLEN = 2500; // 이보다 긴 글은 Claude가 쓴 지시문·붙여 넣은 글
function typed(o, t) { // 이 줄이 세무사님이 손으로 치신 말인가
  if (o.isMeta || o.isCompactSummary || o.isSidechain) return false;
  if (o.origin && o.origin.kind && o.origin.kind !== 'human') return false;
  return !/^(This session is being continued|Stop hook feedback|Tool loaded\.?$|<agent-message|<cross-session-message|<side-sessions-event|<ci-monitor-event|\[SYSTEM NOTIFICATION)/.test(t) && t.length <= MAXLEN;
}
const seen = new Set(), rows = [];
const add = (ts, text) => { if (!text || text.length < 2) return; const k = text.slice(0, 200); if (seen.has(k)) return; seen.add(k); rows.push({ ts: ts || '', text }); };
// 한 파일이 512MB를 넘으면 통째로 못 읽어 말없이 빠졌다 — 한 줄씩 읽는다
async function readOne(f) {
  const rl = require('readline').createInterface({ input: fs.createReadStream(f), crlfDelay: Infinity });
  for await (const line of rl) {
    const isUser = line.indexOf('"type":"user"') >= 0, isMid = line.indexOf('new message while you were working') >= 0;
    if ((!isUser && !isMid) || line.length > 5e6) continue;
    let o; try { o = JSON.parse(line); } catch (e) { continue; }
    const ts = o.timestamp || '', say = t => { t = clean(t); if (t && typed(o, t)) add(ts, t); };
    const mid = x => { const ss = (typeof x === 'string' ? x : JSON.stringify(x || '')).replace(/\\n/g, '\n'); let m; MID.lastIndex = 0; while ((m = MID.exec(ss))) { const t = clean(m[1]); if (t && t.length <= MAXLEN) add(ts, t); } };
    if (o.type === 'user' && o.message) {
      const c = o.message.content;
      if (typeof c === 'string') say(c);
      else if (Array.isArray(c)) for (const b of c) { if (b.type === 'text') say(b.text); if (b.type === 'tool_result' && isMid) mid(b.content); }
    }
    if ((o.type === 'attachment' || o.type === 'system') && isMid) mid(o);
  }
}
(async () => {
for (const f of files) { try { await readOne(f); } catch (e) { console.error('못 읽음', path.basename(f), e.message); } }
rows.sort((a, b) => (a.ts < b.ts ? -1 : 1));
const now = Date.now(), wk = now - 7 * 86400000;
const kst = t => new Date(Date.parse(t) + 9 * 3600000).toISOString();
const recentAll = rows.filter(r => Date.parse(r.ts) >= wk).length, prevAll = rows.length - recentAll;
const themes = T.map(([name, re]) => {
  const dir = rows.filter(r => re.test(r.text) && DIR.test(r.text));
  const byMonth = {}; dir.forEach(r => { const m = kst(r.ts).slice(0, 7); byMonth[m] = (byMonth[m] || 0) + 1; });
  const recent = dir.filter(r => Date.parse(r.ts) >= wk);
  const firstT = dir[0] ? Date.parse(dir[0].ts) : now, weeksBefore = Math.max(1, (wk - firstT) / (7 * 86400000));
  const prevWeekly = Math.round((dir.length - recent.length) / weeksBefore * 10) / 10; // 최근 7일 앞 기간의 한 주 평균
  // 말씀이 많은 주는 모든 갈래가 함께 늘어 — 그 주 말씀 가운데 이 갈래가 차지한 몫이 앞 기간 몫보다 얼마나 커졌나(몫 배수)
  const share7 = recentAll ? recent.length / recentAll : 0, sharePrev = prevAll ? (dir.length - recent.length) / prevAll : 0;
  const shareRise = sharePrev ? Math.round(share7 / sharePrev * 100) / 100 : (recent.length ? 9 : 0);
  return { name, all: rows.filter(r => re.test(r.text)).length, dir: dir.length, recent7: recent.length, prevWeekly, shareRise, first: dir[0] ? kst(dir[0].ts).slice(0, 10) : '', last: dir.length ? kst(dir[dir.length - 1].ts).slice(0, 10) : '', byMonth };
});
const out = { at: kst(new Date().toISOString()).slice(0, 16).replace('T', ' '), files: files.length, total: rows.length, dirTotal: rows.filter(r => DIR.test(r.text)).length, recent7: rows.filter(r => Date.parse(r.ts) >= wk).length, themes };
if (process.argv.includes('--dry')) { console.log(JSON.stringify(out, null, 1)); return; }
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('말씀 대장 — 대화 ' + files.length + '개 · 말씀 ' + rows.length + ' · 최근 7일 ' + out.recent7 + ' · 다시 늘어난 갈래(7일 8번 넘고 말씀 가운데 몫이 앞 기간의 1.5배): ' + themes.filter(t => t.recent7 >= 8 && t.shareRise >= 1.5).map(t => t.name + ' ' + t.recent7 + '번·몫 ' + t.shareRise + '배').join(', ') + ' → ' + OUT);
})();
