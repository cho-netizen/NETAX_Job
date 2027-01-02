#!/usr/bin/env node
// [2026-12-30 다-1] 상담 녹음 받아쓰기 흉내 시험 — 진짜 Consult.js(가짜 드라이브·시트)와 진짜 받아쓰기 작업(cloudrun-stt/job.js)을 맞물려 돌린다.
//  ffmpeg·Whisper·구글·Claude는 가짜다. 한국어를 얼마나 잘 알아듣는지는 여기서 재지 않는다. 녹음·이름·번호는 모두 지어낸 것.
//  node tools/consult-stt-check.js
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sttck-'));
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log('✗ ' + n + (x === undefined ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 500))); };

// ── 가짜 ffmpeg·Whisper ──
const FAKE = path.join(TMP, 'fake.js');
fs.writeFileSync(FAKE, `
const fs=require('fs'),kind=process.argv[2],a=process.argv.slice(3),v=k=>a[a.indexOf(k)+1],ctl=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(TMP, 'ctl.json'))},'utf8'));
if(kind==='ffmpeg'){
  if(a.includes('-af')){ if(/-35dB/.test(v('-af')))(ctl.quiet||[]).forEach(q=>console.error('[silencedetect] silence_start: '+q[0]+'\\n[silencedetect] silence_end: '+q[1]+' | silence_duration: 1')); process.exit(0); }
  const out=a[a.length-1];
  if(a.includes('-ss')) fs.writeFileSync(out,JSON.stringify({a:+v('-ss'),len:+v('-t')}));
  else { const f=fs.openSync(out,'w'); fs.ftruncateSync(f,44+JSON.parse(fs.readFileSync(v('-i'),'utf8')).sec*32000); fs.closeSync(f); }
} else {
  const s=JSON.parse(fs.readFileSync(v('-f'),'utf8')); fs.appendFileSync(${JSON.stringify(path.join(TMP, 'heard.txt'))},s.a+'+'+s.len+'\\n');
  if(ctl.failFrom!==undefined&&s.a>=ctl.failFrom){ if(ctl.failTimes!==undefined){ctl.failTimes--; if(ctl.failTimes<=0)delete ctl.failFrom; fs.writeFileSync(${JSON.stringify(path.join(TMP, 'ctl.json'))},JSON.stringify(ctl));} process.exit(3); }
  const tr=[]; for(let g=Math.floor(s.a/10)*10; g<s.a+s.len; g+=10){ const st=Math.max(g,s.a),en=Math.min(g+9,s.a+s.len); if(en-st<1)continue; const x=' 줄'+g/10; tr.push({offsets:{from:Math.round((st-s.a)*1000),to:Math.round((en-s.a)*1000)},text:x,tokens:[{text:'[_BEG_]',p:1},{text:x,p:.9}]}); }
  if(ctl.say)tr.forEach((q,i)=>{ if(ctl.say[i]){q.text=' '+ctl.say[i];q.tokens=[{text:' '+ctl.say[i],p:.9}];} });
  fs.writeFileSync(v('-of')+'.json',JSON.stringify({transcription:tr}));
}`);
const ctl = o => fs.writeFileSync(path.join(TMP, 'ctl.json'), JSON.stringify(o || {}));
const heard = () => { try { return fs.readFileSync(path.join(TMP, 'heard.txt'), 'utf8').trim().split('\n').filter(Boolean); } catch (e) { return []; } };
const heard0 = () => { try { fs.unlinkSync(path.join(TMP, 'heard.txt')); } catch (e) {} };

// ── 1. 따로 떼어 둔 받아쓰기 부분 ──
const core = require(path.join(ROOT, 'cloudrun-stt/core.js'));
{
  let c = core.nextCut(0, 1500, [[100, 105], [585, 586], [610, 613], [640, 660]]); t('10분 근처 가장 긴 조용한 곳에서 자름', c.to === 611.5 && !c.hard, c);
  c = core.nextCut(0, 1500, []); t('조용한 곳이 없으면 10분에 자르고 겹쳐 듣기 표시', c.to === 600 && c.hard, c);
  c = core.nextCut(600, 1250, []); t('마지막 1분 안쪽 자투리는 앞 구간에 붙임', c.to === 1250, c);
  t('끝이 안 닫힌 조용한 곳', JSON.stringify(core.parseSilence('silence_start: 3\nsilence_end: 5 |\nsilence_start: 9', 12)) === '[[3,5],[9,12]]');
  const b = Buffer.from('한'), half = JSON.stringify({ transcription: [{ offsets: { from: 1000, to: 2000 }, text: ' XX말', tokens: [{ text: ' XX', p: 0.9 }, { text: 'YY', p: 0.9 }, { text: '말', p: 0.9 }] }] });
  let raw = Buffer.from(half); const put = (tag, by) => { const i = raw.indexOf(tag); raw = Buffer.concat([raw.subarray(0, i), by, raw.subarray(i + 2)]); };
  put('XX', b); put('XX', b.subarray(0, 2)); put('YY', b.subarray(2));
  const w = core.parseWhisper(raw, 600); t('쪼개진 한글 바이트를 도로 붙임', w[0].words[0].text === '한말' && w[0].start === 601, w);
  const S = (s, e, x, p, words) => ({ start: s, end: e, text: x, words: words || [{ text: x, avg: p === undefined ? 0.9 : p, min: p === undefined ? 0.9 : p }] });
  let r = core.clean([S(0, 5, '감사합니다'), S(10, 15, '네')], [[9, 16]], true); t('소리가 없는 곳에서 나온 글은 버림', r.segments.length === 1 && r.dropped.silence === 1, r);
  r = core.clean([S(0, 5, '시청해 주셔서 감사합니다')], [], true); t('상담에 나올 리 없는 방송 끝말은 [불명확]', r.segments[0].text === '[불명확]', r);
  r = core.clean([S(0, 5, '구독과 좋아요 부탁드립니다')], [], false); t('쇼츠 대본에서는 그 말을 그대로 둠', /구독/.test(r.segments[0].text), r);
  r = core.clean([S(0, 2, '네'), S(2, 4, '네'), S(4, 6, '네'), S(6, 8, '네'), S(8, 9, '맞습니다')], [], true); t('같은 줄 되풀이는 셋째부터 버리고 표시', r.segments.length === 3 && r.dropped.repeat === 2 && /불명확/.test(r.segments[1].text) && r.segments[1].end === 8, r);
  r = core.clean([S(0, 5, '그래서 그래서 그래서 그래서 그래서 그래서')], [], true); t('한 줄 안 되풀이도 줄이고 표시', r.segments[0].text === '그래서 [불명확]', r);
  r = core.clean([S(0, 5, '집을 삼억에 샀어요', 0, [{ text: '집을', avg: 0.2, min: 0.1 }, { text: '3억2천만원에', avg: 0.7, min: 0.4 }, { text: '샀어요', avg: 0.9, min: 0.8 }])], [], true);
  t('못 알아들은 말은 [불명확], 흐린 숫자는 남기고 표시', r.segments[0].text === '[불명확] 3억2천만원에[불명확] 샀어요' && r.segments[0].unclear, r);
  const J = core.join([{ from: 600, to: 900, segments: [{ start: 600, end: 604, text: '같은 말' }, { start: 605, end: 607, text: '뒤' }] }, { from: 0, to: 600, segments: [{ start: 598, end: 602, text: '같은 말.' }] }]);
  t('이음매의 같은 줄은 하나만, 순서대로', J.segments.map(x => x.text).join() === '같은 말.,뒤', J);
}

// ── 2. 진짜 Consult.js를 가짜 구글에 ──
const SA = 'nex-stt@netax-job.iam.gserviceaccount.com', AUD = 'https://job.netax.kr/stt', code = rd('gs-backend/Consult.js'), nx = rd('gs-backend/NexTalk.js'), cx = rd('gs-backend/CrossCheck.js');
const grab = (s, name) => { const i = s.indexOf('function ' + name + '('), e = s.indexOf('\n}', i); if (i < 0) throw new Error(name); return s.slice(i, e + 2); };
function mk(o) {
  o = Object.assign({ on: true }, o); let n = 0; const files = {}, folders = {}, props = { ANTHROPIC_API_KEY: 'AK', GEMINI_API_KEY: 'GK', CONSULT_STT_URL: 'https://kick.test' }, trig = [], calls = [], cache = {}, notes = [];
  if (!o.on) props.CONSULT_STT = '끄기';
  const mkFile = (name, data, par) => { const id = 'f' + (++n), f = { id, name, data: Buffer.isBuffer(data) ? data : Buffer.from(String(data)), viewers: [], trashed: false, par, getId: () => id, getName: () => f.name, getUrl: () => 'u/' + id, getSize: () => f.data.length, setTrashed(v) { f.trashed = v; }, setContent(s) { f.data = Buffer.from(s); }, getBlob: () => ({ getDataAsString: () => f.data.toString(), bytes: f.data }), addViewer(e) { if (!f.viewers.includes(e)) f.viewers.push(e); f.everShared = true; }, removeViewer(e) { f.viewers = f.viewers.filter(x => x !== e); }, getLastUpdated: () => new Date(0), moveTo(p) { f.par = p.id; } }; files[id] = f; return f; };
  const it = a => ({ hasNext: () => a.length > 0, next: () => a.shift() });
  const mkFolder = (name, par) => { const id = 'd' + (++n), d = { id, name, par, getId: () => id, createFile: (a, b) => typeof a === 'string' ? mkFile(a, b, id) : mkFile(a.name, a.bytes, id), getFiles: () => it(Object.values(files).filter(f => f.par === id && !f.trashed)), getFilesByName: x => it(Object.values(files).filter(f => f.par === id && f.name === x && !f.trashed)), getFoldersByName: x => it(Object.values(folders).filter(f => f.par === id && f.name === x)) }; folders[id] = d; return d; };
  const root = mkFolder('고객사건'), caseF = mkFolder('가상상담1', root.id), row = ['c1', '가상상담1', caseF.id, '홍가상'];
  const col = { id: 0, 사건명: 1, 폴더ID: 2, 고객명: 3 };
  let now = o.now || Date.parse('2027-01-10T01:00:00Z');
  const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
  const resp = (c, b, h) => ({ getResponseCode: () => c, getContentText: () => typeof b === 'string' ? b : JSON.stringify(b), getAllHeaders: () => h || {} });
  let up = null;
  const ctx = { console: { log() {}, error() {} }, Date: D, files, props, trig, calls, caseF, root, notes, cache,
    tick: ms => { now += ms; },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] === undefined ? null : props[k], setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('속성 9KB 넘음'); props[k] = String(v); }, getProperties: () => Object.assign({}, props), deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => ctx.lockFree !== 0 ? (ctx.lockFree > 0 && ctx.lockFree--, true) : false, waitLock() {}, releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => trig.slice(), deleteTrigger: x => { trig.splice(trig.indexOf(x), 1); }, getOAuthToken: () => 'OT', getIdentityToken: () => 'IDT' },
    DriveApp: { getFileById: id => { if (!files[id]) throw new Error('파일 없음'); return files[id]; }, getFolderById: id => folders[id] },
    Utilities: { base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'), base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), DigestAlgorithm: {}, computeDigest: (a, s) => require('crypto').createHash('sha256').update(s).digest(), newBlob: (d, m, name) => ({ name, bytes: Buffer.isBuffer(d) ? d : Buffer.from(d) }), sleep() {},
      formatDate: (d, z, f) => { const k = new Date(new Date(d).getTime() + 9 * 3600000).toISOString(); return f.replace('yyyy', k.slice(0, 4)).replace('MM', k.slice(5, 7)).replace('dd', k.slice(8, 10)).replace('HH', k.slice(11, 13)).replace('mm', k.slice(14, 16)); } },
    UrlFetchApp: { fetch: (url, q) => { calls.push({ url, q });
      if (/upload\/drive/.test(url)) { up = { name: JSON.parse(q.payload).name, par: JSON.parse(q.payload).parents[0], b: [] }; return resp(200, '', { Location: 'https://up.test' }); }
      if (url === 'https://up.test') { up.b.push(q.payload.bytes); return resp(200, { id: mkFile(up.name, Buffer.concat(up.b), up.par).id }); }
      if (url === 'https://kick.test/start') return resp(ctx.kickCode || 200, '{}');
      if (/tokeninfo/.test(url)) { const k = decodeURIComponent(url.split('id_token=')[1])[0]; return k === 'G' || k === 'W' || k === 'A' ? resp(200, { iss: 'https://accounts.google.com', aud: k === 'A' ? 'https://job.netax.kr/nxtalk' : AUD, email: k === 'W' ? 'nex-talk@netax-job.iam.gserviceaccount.com' : SA, email_verified: 'true', exp: String(Math.floor(now / 1000) + 3600) }) : resp(400, '{}'); }
      if (/anthropic/.test(url)) { if (ctx.aiBad) return resp(529, { error: { message: 'Overloaded' } }); return resp(200, { stop_reason: 'end_turn', usage: {}, content: [{ type: 'thinking', thinking: '생각' }, { type: 'text', text: '## 핵심 요약\n요약글' }] }); }
      throw new Error('모르는 주소 ' + url); } },
    getDefaultFolder: () => root, my_getOrCreateSubfolder_: (p, name) => Object.values(folders).find(f => f.par === p.id && f.name === name) || mkFolder(name, p.id),
    work_getSheet_: () => ({ getDataRange: () => ({ getValues: () => [['id']] }) }), work_colMap_: () => col, work_findCaseRow_: (s, c, id) => id === 'c1' ? { row } : null, work_readRow_: () => ({ 작업일지: [], 수정일: 'x' }), work_updateCase: u => { notes.push(u.작업일지[u.작업일지.length - 1].text); return { success: true }; },
    soonTrigger_: (fn, ms) => { if (!trig.some(x => x.fn === fn)) trig.push({ fn, ms, getHandlerFunction: () => fn }); return true; },
    runLease_: () => ({ ok: true, renew() {}, release() {} }), withLockStrict_: (ms, fn) => fn(), geminiClientDataAllowed_: () => !!o.paid, GEMINI_CLIENT_BLOCK_MSG_: '무료 열쇠', ai_logPaid_() {}, buildClaudeUsageInfo_: () => ({ costUsd: 0.05 }), MODEL_CONFIG: {}, DEFAULT_MODEL: 'claude-sonnet-5-6', LIGHT_MODEL: 'x', NXTALK_SA_: 'nex-talk@netax-job.iam.gserviceaccount.com', NXTALK_AUD_: 'https://job.netax.kr/nxtalk' };
  vm.createContext(ctx); vm.runInContext(rd('gs-backend/FileSafe.js') + '\n' + grab(cx, 'cxMask_') + '\n' + grab(nx, 'nxTalk_verify_') + '\n' + code, ctx);
  ctx.G = 'G'.repeat(120);
  ctx.stt = (action, b) => JSON.parse(JSON.stringify(ctx.consult_sttServe_(Object.assign({ action, _idt: ctx.G, exec: 'e1', use: 0 }, b || {}))));
  ctx.rec = (id, sec, b) => { const data = Buffer.from(JSON.stringify({ sec })); ctx.consult_chunk_({ id, index: 0, base64: data.toString('base64') }); return ctx.consult_finish_(Object.assign({ id, total: 1, mimeType: 'audio/webm', caseId: 'c1', durationSec: 0, startedAt: now }, b || {})); };
  ctx.run = () => ctx.consult_runQueue_(); ctx.job = id => ctx.consult_status_({ id }).job; ctx.md = () => Object.values(files).filter(f => /^상담내용_/.test(f.name)); ctx.audio = () => Object.values(files).filter(f => /^상담녹음_/.test(f.name));
  ctx.kicked = () => calls.filter(c => /kick\.test/.test(c.url)).length; ctx.ai = () => calls.filter(c => /anthropic/.test(c.url));
  return ctx;
}
// ── 3. 진짜 작업(job.js)을 따로 띄워 그 서버에 붙임 ──
let G = null;
const srv = http.createServer((q, r) => { let s = ''; q.on('data', d => { s += d; }); q.on('end', () => {
  const out = (c, b) => { r.writeHead(c); r.end(b); };
  if (/\/identity\?/.test(q.url)) return out(200, G.G);
  if (/\/token\?/.test(q.url)) return out(/drive\.readonly/.test(decodeURIComponent(q.url)) ? 200 : 400, '{"access_token":"DT"}');
  if (/\/drive\/v3\/files\//.test(q.url)) { const f = G.files[q.url.split('/files/')[1].split('?')[0]]; return f && f.viewers.includes(SA) && q.headers.authorization === 'Bearer DT' ? out(200, f.data) : out(404, ''); }
  if (q.url === '/gas') { const b = JSON.parse(s); G.sent = (G.sent || []).concat(b); return out(200, JSON.stringify(G.consult_sttServe_(b))); }
  out(404, '');
}); });
let base = '';
const work = exec => new Promise(ok => {
  const p = spawn(process.execPath, ['-e', `const c=require(${JSON.stringify(path.join(ROOT, 'cloudrun-stt/core.js'))});c.CFG.ffmpeg=[process.execPath,${JSON.stringify(FAKE)},'ffmpeg'];c.CFG.whisper=[process.execPath,${JSON.stringify(FAKE)},'whisper'];require(${JSON.stringify(path.join(ROOT, 'cloudrun-stt/job.js'))}).main().then(()=>process.exit(0),e=>{console.error(e.message);process.exit(e.final?0:1)})`],
    { env: Object.assign({}, process.env, { GAS_URL: base + '/gas', META_HOST: base, DRIVE_HOST: base, CLOUD_RUN_EXECUTION: exec || 'e1', WAIT_MS: '10' }) });
  let log = ''; p.stdout.on('data', d => { log += d; }); p.stderr.on('data', d => { log += d; }); p.on('close', c => ok({ code: c, log }));
});

(async () => {
  await new Promise(r => srv.listen(0, r)); base = 'http://127.0.0.1:' + srv.address().port;
  // 처음부터 끝까지(25분 녹음, 세 구간)
  let g = G = mk(); ctl({ quiet: [[604, 606]] }); heard0();
  g.rec('a1', 1500, { consent: true }); g.run();
  t('원본은 사건 폴더의 상담녹음에', g.audio().length === 1 && Object.values(g.files).filter(f => /\.part$/.test(f.name) && !f.trashed).length === 0);
  t('동의한 녹음은 받아쓰기 서버를 부름', g.kicked() === 1 && g.job('a1').status === 'working', g.job('a1'));
  t('부를 때 신분 표를 보임', g.calls.find(c => /kick/.test(c.url)).q.headers.Authorization === 'Bearer IDT');
  g.run(); g.run(); t('방금 불렀으면 또 부르지 않음', g.kicked() === 1);
  t('휴대폰이 꺼져도 다시 볼 예약', g.trig.some(x => x.fn === 'consultSttWatch'));
  let w = await work(); let j = g.job('a1');
  t('작업이 끝까지 돎', w.code === 0 && j.step === '요약하는 중', w.log);
  t('구간 셋으로 나눔', heard().length === 3 && heard()[0] === '0+605', heard());
  t('기록에 받아쓴 글 없음', !/줄\d/.test(w.log), w.log);
  t('녹음 파일 보기 권한을 거둠', g.audio()[0].everShared && g.audio()[0].viewers.length === 0);
  g.run(); j = g.job('a1'); let md = g.md()[0].data.toString();
  const lines = md.split('## 녹취록 전문')[1].match(/줄\d+/g);
  t('150줄이 빠짐·겹침 없이 차례대로', lines.length === 150 && lines.every((x, i) => x === '줄' + i), lines.length);
  t('상담내용 파일이 사건 폴더에', j.status === 'done' && g.md()[0].par === g.caseF.id && /요약글/.test(j.brief), j);
  t('동의·길이가 파일에 남음', /녹음 동의: 받음\(2027-01-10 10:00, 녹음 화면에서 표시\)/.test(md) && /약 25분/.test(md), md.slice(0, 400));
  t('시각이 녹음 전체 기준', /\(24:50\) 줄149/.test(md));
  t('작업일지·의뢰서에도', g.notes.some(x => /상담녹음/.test(x)) && Object.values(g.files).some(f => /^의뢰서_상담_/.test(f.name)));
  t('의뢰서에 넣는 요약에서 머리말은 뺌', !/녹음 동의/.test(g.consult_mdSummary_(md).summary));
  const u = JSON.parse(g.props.CONSULT_STT_USE_202701); t('쓴 몫: 녹음 1500초, 돈 시간은 적어도 1분', u.sec === 1500 && u.n === 1 && u.run >= 59.9, u);
  t('넥스 대화의 무료 몫 칸은 안 건드림', !Object.keys(g.props).some(k => /^NXTALK_USE_/.test(k)));

  // 같은 녹음을 다시 보내도
  g.consult_finish_({ id: 'a1', total: 1, consent: true }); g.run(); t('다시 보내도 파일이 늘지 않음', g.md().length === 1);

  // 조용한 곳이 없을 때 겹쳐 듣고 잇기
  g = G = mk(); ctl({}); heard0(); g.rec('b1', 1500, { consent: true }); g.run(); await work(); g.run();
  const l2 = g.md()[0].data.toString().match(/줄\d+/g); t('조용한 곳이 없어도 이음매가 맞음', heard()[1] === '597+606' && l2.length === 150 && new Set(l2).size === 150, { h: heard(), n: l2.length });

  // 실패 뒤 다시 하기
  g = G = mk(); ctl({ failFrom: 500, failTimes: 1 }); heard0(); g.rec('c1x', 1500, { consent: true }); g.run(); w = await work(); g.run();
  t('한 번 실패하면 끝낸 구간 다음부터', w.code === 0 && g.job('c1x').status === 'done' && heard().filter(x => /^0\+/.test(x)).length === 1 && heard().length === 4, heard());
  t('다시 해도 몫은 한 번만 뗌', JSON.parse(g.props.CONSULT_STT_USE_202701).sec === 1500);
  g = G = mk(); ctl({ failFrom: 0 }); heard0(); g.rec('c2', 300, { consent: true }); g.run(); await work(); j = g.job('c2');
  t('세 번 못 하면 멈추고 까닭을 말함', j.status === 'error' && /3번/.test(j.error) && heard().length === 3 && g.audio()[0].viewers.length === 0, j);
  ctl({}); g.consult_finish_({ id: 'c2', total: 1, again: true }); g.run(); await work(); g.run(); t('「다시 해 보기」로 이어짐', g.job('c2').status === 'done');
  // 작업이 중간에 죽음: 다른 실행은 쥔 시간이 지나야, 같은 실행은 바로
  g = G = mk(); g.rec('d1', 1500, { consent: true }); g.run(); const tk = g.stt('stt_take'); g.stt('stt_len', { id: 'd1', durationSec: 1500 }); g.stt('stt_seg', { id: 'd1', part: { i: 0, from: 0, to: 600, hard: false, segments: [{ start: 1, end: 2, text: '첫' }] } });
  t('할 일에 사건·고객 이름이 없음', tk.id === 'd1' && !/가상/.test(JSON.stringify(tk)), tk);
  t('쥔 동안 다른 실행은 못 집음', !g.stt('stt_take', { exec: 'e2' }).id && g.stt('stt_seg', { id: 'd1', exec: 'e2', part: {} }).stop === true);
  t('같은 실행은 끝낸 구간과 함께 다시 집음', g.stt('stt_take').parts.length === 1);
  g.tick(41 * 60000); g.run(); t('멎으면 다시 부름', g.kicked() === 2); t('쥔 시간이 지나면 다른 실행이 이어 함', g.stt('stt_take', { exec: 'e2' }).parts.length === 1);
  t('빠진 구간이 있으면 끝으로 치지 않음', g.stt('stt_done', { id: 'd1', exec: 'e2', durationSec: 1500 }).ok === false && g.job('d1').status !== 'done');
  // 서버를 못 부름
  g = G = mk(); g.kickCode = 500; g.rec('d2', 100, { consent: true }); for (let i = 0; i < 7; i++) { g.run(); g.tick(5 * 60000); } j = g.job('d2'); t('서버가 안 열리면 다섯 번 뒤 멈춤', g.kicked() === 5 && j.status === 'error' && /500/.test(j.error), j);
  // 요약 실패
  g = G = mk(); g.aiBad = true; ctl({}); g.rec('d3', 60, { consent: true }); g.run(); await work(); g.run(); g.run(); g.run(); t('요약을 세 번 못 하면 녹취록만이라도 저장', g.ai().length === 3 && g.job('d3').status === 'done' && /줄5/.test(g.md()[0].data.toString()) && /요약하지 못했습니다/.test(g.md()[0].data.toString()));
  g = G = mk(); g.lockFree = 1; ctl({}); g.rec('d4', 60, { consent: true }); g.run(); const lk = g.LockService.getScriptLock, busy = { n: 2 }; g.LockService.getScriptLock = () => ({ tryLock: () => busy.n-- <= 0, releaseLock() {} }); w = await work(); g.LockService.getScriptLock = lk; g.run(); t('잠금이 바쁘면 기다렸다 이어 함', w.code === 0 && g.job('d4').status === 'done', w.log);

  // 가림
  g = G = mk(); ctl({ say: ['제 번호는 010-1234' + '-5678이고 800101' + '-1234567입니다'] }); g.rec('m1', 60, { consent: true }); g.run(); await work(); g.run();
  const sent = g.ai()[0].q.payload; t('Claude로 가는 글은 번호를 가림', !/1234-5678|1234567/.test(sent) && /010-\*\*\*\*/.test(sent) && /claude-sonnet-5-6/.test(sent), sent.slice(-300)); t('사건 폴더의 녹취록은 원문 그대로', /010-1234-5678/.test(g.md()[0].data.toString()));

  // 동의
  g = G = mk(); g.rec('n1', 60, {}); g.run(); j = g.job('n1'); t('동의 표시가 없으면 원본만 저장', j.status === 'nocon' && g.audio().length === 1 && g.kicked() === 0 && !g.audio()[0].everShared, j);
  t('동의 없는 것은 작업도 못 받음', !g.stt('stt_take').id); g.rec('n2', 60, { consent: 'true' }); g.run(); t('참이 아닌 값은 동의로 안 침', g.job('n2').status === 'nocon');
  g.consult_finish_({ id: 'n1', total: 1, again: true }); g.run(); t('동의 없이 다시 눌러도 그대로', g.job('n1').status === 'nocon');
  ctl({}); g.consult_finish_({ id: 'n1', total: 1, again: true, consent: true }); g.run(); await work(); g.run(); t('나중에 동의를 표시하면 이어 함', g.job('n1').status === 'done' && g.audio().length === 2);
  g = G = mk({ on: false, paid: true }); g.rec('n3', 60, {}); g.run(); t('예전 길에서도 동의가 먼저', g.job('n3').status === 'nocon');

  // 상한
  g = G = mk(); g.props.CONSULT_STT_USE_202701 = JSON.stringify({ sec: 15 * 3600 - 1000, run: 100, n: 9 }); g.rec('p1', 1500, { consent: true }); g.run(); await work(); j = g.job('p1');
  t('15시간을 넘길 녹음은 시작하지 않음', j.status === 'held' && /15시간/.test(j.step) && JSON.parse(g.props.CONSULT_STT_USE_202701).sec === 15 * 3600 - 1000 && g.audio()[0].viewers.length === 0, j);
  ctl({}); g.rec('p2', 600, { consent: true }); g.tick(5 * 60000); g.run(); await work(); g.run(); t('남은 몫에 드는 녹음은 됨', g.job('p2').status === 'done', g.job('p2'));
  g.tick(25 * 86400000); g.run(); await work(); g.run(); t('달이 바뀌면 이어 함', g.job('p1').status === 'done' && JSON.parse(g.props.CONSULT_STT_USE_202702).sec === 1500, g.job('p1'));
  g = G = mk(); g.props.CONSULT_STT_USE_202701 = JSON.stringify({ sec: 54000, run: 0, n: 1 }); g.rec('p3', 60, { consent: true }); g.run(); t('다 썼으면 서버를 부르지도 않음', g.kicked() === 0 && g.job('p3').status === 'held');
  g = G = mk(); g.rec('p4', 1500, { consent: true }); g.run(); g.stt('stt_take'); g.stt('stt_len', { id: 'p4', durationSec: 1500 }); const sg = g.stt('stt_seg', { id: 'p4', use: 45000, part: { i: 0, from: 0, to: 600, segments: [] } }); t('서버가 돈 시간이 상한이면 도는 중에도 멈춤', sg.stop === true && g.job('p4').status === 'held', sg);
  g = G = mk(); g.rec('p5', 1500, { consent: true }); g.run(); g.stt('stt_take'); g.stt('stt_len', { id: 'p5', durationSec: 1500 }); g.props.CONSULT_STT = '끄기'; t('스위치를 끄면 도는 중에도 멈춤', g.stt('stt_seg', { id: 'p5', part: { i: 0, from: 0, to: 600, segments: [] } }).stop === true);
  g = G = mk({ on: false }); g.rec('p6', 60, { consent: true }); g.run(); t('안 켰으면 예전 그대로(원본 저장 뒤 막힘)', g.job('p6').status === 'error' && /무료 열쇠/.test(g.job('p6').error) && g.audio().length === 1, g.job('p6'));

  // 권한 없는 부름
  g = G = mk(); g.rec('q1', 60, { consent: true }); g.run(); const no = i => g.stt('stt_take', { _idt: i }).error === '인증 실패';
  t('표 없음·짧은 표·가짜 표 막음', no(undefined) && no('x') && no('X'.repeat(120))); t('다른 서비스 계정의 표 막음', no('W'.repeat(120))); t('다른 곳에 쓰는 표 막음', no('A'.repeat(120))); t('막힌 부름은 아무것도 안 바꿈', g.job('q1').status === 'working' && !g.props.CONSULT_STT_USE_202701);
  t('다른 단계의 일감은 못 건드림', g.stt('stt_done', { id: 'q1', durationSec: 60 }).stop === true); t('Code.js 입구가 이어져 있음', /\^stt_\(take\|len\|seg\|done\|fail\|use\)\$/.test(rd('gs-backend/Code.js')));

  // 시작 문
  const kick = require(path.join(ROOT, 'cloudrun-stt/kick/server.js')); let who = {}, ran = [];
  kick.deps.verify = async x => { if (x === 'bad') throw new Error('서명 틀림'); return who; };
  const F = global.fetch; global.fetch = async (url, q) => /metadata/.test(url) ? { ok: true, json: async () => ({ access_token: 'T' }) } : /run\.googleapis/.test(url) ? (ran.push([url, q.body]), { ok: true }) : F(url, q);
  await new Promise(r => kick.server.listen(0, r)); const kb = 'http://127.0.0.1:' + kick.server.address().port, go = async h => (await F(kb + '/start', { method: 'POST', headers: h || {} })).status;
  t('시작 문: 표 없으면 401', await go() === 401); t('시작 문: 서명이 틀리면 401', await go({ Authorization: 'Bearer bad' }) === 401);
  who = { iss: 'https://accounts.google.com', email: 'someone@gmail.com', email_verified: true }; t('시작 문: 다른 사람이면 401', await go({ Authorization: 'Bearer ok' }) === 401);
  who = { iss: 'https://evil.test', email: 'cho@netax.kr', email_verified: true }; t('시작 문: 발급자가 다르면 401', await go({ Authorization: 'Bearer ok' }) === 401); t('막힌 부름으로는 작업이 안 돎', ran.length === 0);
  who = { iss: 'https://accounts.google.com', email: 'cho@netax.kr', email_verified: true }; t('시작 문: 맞으면 작업을 돌림', await go({ Authorization: 'Bearer ok' }) === 200 && ran.length === 1 && ran[0][1] === '{}');
  kick.server.close(); global.fetch = F;

  srv.close(); fs.rmSync(TMP, { recursive: true, force: true });
  console.log((fail ? '실패 ' + fail + ' · 통과 ' : '모두 통과 ') + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
