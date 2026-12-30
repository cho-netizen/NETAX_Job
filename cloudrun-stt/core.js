'use strict';
// 소리 파일 → 시각이 붙은 글. 이 파일은 사건·드라이브·job 서버를 모른다 — 상담 녹음(job.js)과 쇼츠 자막(라-1)이 같이 쓴다.
//  넣는 것: transcribe({ file, lang, talk, parts, segSec, onLength, onPart })
//    file 소리·영상 파일 길 · lang 'ko' · talk true(상담 녹음: 방송 끝말을 지어낸 것으로 봄) / false(대본을 읽은 소리)
//    parts 지난번에 끝낸 구간(이어 하기) · onLength(초) · onPart(구간) — 돌려준 값이 false면 그 자리에서 멈춘다
//  나오는 것: { ok, stopped, lang, model, durationSec, segments: [{ start, end, text, unclear }], dropped: { silence, repeat } }
//    start·end는 파일 처음부터의 초(소수 둘째 자리). 구간 하나는 { i, from, to, hard, segments, dropped }.
//  혼자 돌리기: node core.js 소리파일 결과.json [script]
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');

const CFG = {
  ffmpeg: process.env.FFMPEG || 'ffmpeg', whisper: process.env.WHISPER || 'whisper-cli',
  model: process.env.WHISPER_MODEL || '/models/ggml-large-v3-turbo-q5_0.bin', vad: process.env.VAD_MODEL || '/models/ggml-silero-v6.2.0.bin',
  threads: Number(process.env.THREADS || 4), segSec: 600, slack: 30, overlap: 3,
  // 확신이 낮은 말의 기준. 한국어 녹음으로 재서 고칠 값이다(아직 안 잼)
  low: Number(process.env.P_LOW || 0.35), numLow: Number(process.env.P_NUM || 0.6)
};
const UNCLEAR = '[불명확]';

function run(cmd, args) {
  return new Promise((ok, no) => {
    const c0 = [].concat(cmd), p = spawn(c0[0], c0.slice(1).concat(args), { stdio: ['ignore', 'ignore', 'pipe'] }); let err = '';
    p.stderr.on('data', d => { err = (err + d).slice(-4000000); });
    p.on('error', no);
    p.on('close', c => c === 0 ? ok(err) : no(new Error(path.basename(c0[0]) + ' 실패(' + c + ')'))); // 녹음 내용이 섞일 수 있는 출력은 오류 글에 싣지 않는다
  });
}

// ── 구간 나누기 ──────────────────────────────────────────────
function parseSilence(log, dur) {
  const out = []; let s = null;
  String(log).split(/\r?\n/).forEach(l => {
    let m = /silence_start:\s*(-?[\d.]+)/.exec(l); if (m) s = Math.max(0, +m[1]);
    m = /silence_end:\s*([\d.]+)/.exec(l); if (m && s !== null) { out.push([s, +m[1]]); s = null; }
  });
  if (s !== null) out.push([s, dur]);
  return out;
}
// 10분 앞뒤 30초 안에서 가장 긴 조용한 곳에서 자른다. 없으면 10분에 자르고 양쪽을 3초씩 겹쳐 듣는다(hard)
function nextCut(from, dur, silences, segSec, slack) {
  segSec = segSec || CFG.segSec; slack = slack === undefined ? CFG.slack : slack;
  const target = from + segSec;
  if (dur - target < slack * 2) return { from, to: dur, hard: false };
  let best = null;
  silences.forEach(([a, b]) => { const mid = (a + b) / 2; if (mid >= target - slack && mid <= target + slack && (!best || b - a > best.len)) best = { mid, len: b - a }; });
  return best ? { from, to: Math.round(best.mid * 100) / 100, hard: false } : { from, to: target, hard: true };
}

// ── whisper.cpp 결과 읽기 ────────────────────────────────────
// 한글 한 글자가 토큰 둘로 갈리면 바이트가 깨져 나온다. 바이트 그대로 읽어 붙인 뒤에 글자로 바꾼다
function parseWhisper(buf, offset) {
  const j = JSON.parse(Buffer.from(buf).toString('latin1')), ko = s => Buffer.from(s, 'latin1').toString('utf8');
  return (j.transcription || []).map(s => {
    const words = [];
    (s.tokens || []).forEach(t => {
      if (/^\[_/.test(t.text) || /^<\|/.test(t.text)) return;
      if (!words.length || /^\s/.test(t.text)) words.push({ raw: '', p: [] });
      const w = words[words.length - 1]; w.raw += t.text; w.p.push(Number(t.p));
    });
    return { start: r2(offset + s.offsets.from / 1000), end: r2(offset + s.offsets.to / 1000), text: ko(s.text).trim(),
      words: words.map(w => ({ text: ko(w.raw).trim(), avg: w.p.reduce((a, b) => a + b, 0) / w.p.length, min: Math.min.apply(null, w.p) })).filter(w => w.text) };
  });
}
const r2 = x => Math.round(x * 100) / 100;

// ── 지어낸 말 막기 ───────────────────────────────────────────
//  앞에서: 말소리만 골라 듣기(VAD) · 앞 구간 글을 넘기지 않기 · 다시 지어내기 끄기. 여기서는 그래도 나온 것을 거른다
const NUM = /\d|[일이삼사오육칠팔구십백천]+\s*(원|만|억|평|년|월|일|퍼센트|프로|분의)/;
const BROADCAST = /시청해\s*주셔서|구독과?\s*,?\s*좋아요|좋아요와?\s*,?\s*구독|알림\s*설정|한글\s*자막|자막\s*(제공|by|제작)|(MBC|KBS|SBS|YTN|JTBC)\s*뉴스|다음\s*영상에서/i;
const flat = s => s.replace(/[\s.,!?~…]/g, '');
function markWords(seg) {
  if (!seg.words || !seg.words.length) return { text: seg.text, unclear: false };
  let un = false;
  const out = seg.words.map(w => {
    if (NUM.test(w.text) && w.min < CFG.numLow) { un = true; return w.avg < CFG.low ? UNCLEAR : w.text + UNCLEAR; } // 숫자는 들린 대로 남기고 표시
    if (w.avg < CFG.low) { un = true; return UNCLEAR; }
    return w.text;
  }).join(' ').replace(/(\[불명확\])(\s*\[불명확\])+/g, '$1');
  return { text: out, unclear: un };
}
function covered(a, b, sil) { let n = 0; sil.forEach(([s, e]) => { n += Math.max(0, Math.min(b, e) - Math.max(a, s)); }); return b > a ? n / (b - a) : 1; }
// segs: parseWhisper 결과 · dead: 소리가 아예 없는 곳(-50dB)
function clean(segs, dead, talk) {
  const out = [], dropped = { silence: 0, repeat: 0 }; let same = 0;
  segs.forEach(s => {
    if (!s.text) return;
    if (covered(s.start, s.end, dead) >= 0.9) { dropped.silence++; return; } // 소리가 없는데 나온 글
    let { text, unclear } = markWords(s);
    if (talk && BROADCAST.test(text)) { text = UNCLEAR; unclear = true; }
    const loop = text.replace(/(.{2,20}?)(?:\s*\1){4,}/g, (m, a) => a.trim() + ' ' + UNCLEAR); // 한 줄 안에서 같은 말이 다섯 번 넘게
    if (loop !== text) { text = loop; unclear = true; }
    const prev = out[out.length - 1];
    if (prev && flat(prev.raw) === flat(s.text)) {
      if (++same >= 2) { // 같은 줄이 셋째부터는 되풀이로 본다
        dropped.repeat++; prev.end = s.end; prev.unclear = true; if (prev.text.indexOf(UNCLEAR) < 0) prev.text += ' ' + UNCLEAR; return;
      }
    } else same = 0;
    out.push({ start: s.start, end: s.end, text, unclear, raw: s.text });
  });
  out.forEach(s => { delete s.raw; });
  return { segments: out, dropped };
}

// ── 잇기 ─────────────────────────────────────────────────────
// 겹쳐 들은 자리는 줄의 한가운데가 어느 구간에 드는지로 나누고, 이음매에서 같은 줄이 두 번이면 하나만
const inPart = (segs, c, dur) => segs.filter(s => { const m = (s.start + s.end) / 2; return m >= c.from && (m < c.to || c.to >= dur); });
function join(parts) {
  const segments = [], dropped = { silence: 0, repeat: 0 };
  parts.slice().sort((a, b) => a.from - b.from).forEach(p => {
    p.segments.forEach((s, i) => {
      const last = segments[segments.length - 1];
      if (i === 0 && last && s.text !== UNCLEAR && flat(last.text) === flat(s.text) && s.start - last.end < 1 && s.start < last.end + 0.01) return;
      segments.push(s);
    });
    Object.keys(dropped).forEach(k => { dropped[k] += (p.dropped && p.dropped[k]) || 0; });
  });
  return { segments, dropped };
}

async function transcribe(o) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stt-')), wav = path.join(dir, 'all.wav'), talk = o.talk !== false, lang = o.lang || 'ko';
  try {
    await run(CFG.ffmpeg, ['-nostdin', '-v', 'error', '-y', '-i', o.file, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
    const dur = r2(Math.max(0, fs.statSync(wav).size - 44) / 32000);
    if (dur < 0.5) throw new Error('소리가 없는 파일');
    const res = (parts, stopped) => Object.assign({ ok: !stopped, stopped: !!stopped, lang, model: path.basename(CFG.model), durationSec: dur }, join(parts));
    if (o.onLength && await o.onLength(dur) === false) return res([], true);
    const sil = async (db, d) => parseSilence(await run(CFG.ffmpeg, ['-nostdin', '-hide_banner', '-i', wav, '-af', 'silencedetect=noise=' + db + 'dB:d=' + d, '-f', 'null', '-']), dur);
    const quiet = await sil(-35, 0.4), dead = await sil(-50, 0.5);
    const parts = []; let at = 0;
    (o.parts || []).slice().sort((a, b) => a.from - b.from).forEach(p => { if (Math.abs(p.from - at) < 0.02) { parts.push(p); at = p.to; } }); // 앞에서부터 빈틈없이 이어진 것만 믿는다
    while (at < dur - 0.02) {
      const c = nextCut(at, dur, quiet, o.segSec), pad = parts.length && parts[parts.length - 1].hard ? CFG.overlap : 0;
      const a = Math.max(0, c.from - pad), b = Math.min(dur, c.to + (c.hard ? CFG.overlap : 0)), sw = path.join(dir, 'p.wav'), base = path.join(dir, 'p');
      await run(CFG.ffmpeg, ['-nostdin', '-v', 'error', '-y', '-ss', String(a), '-t', String(r2(b - a)), '-i', wav, '-c:a', 'pcm_s16le', sw]);
      try { fs.unlinkSync(base + '.json'); } catch (e) {}
      await run(CFG.whisper, ['-m', CFG.model, '-f', sw, '-l', lang, '-t', String(CFG.threads), '-ojf', '-of', base, '-np', '-sns', '-nf', '-mc', '0', '--vad', '-vm', CFG.vad]);
      const raw = fs.existsSync(base + '.json') ? parseWhisper(fs.readFileSync(base + '.json'), a) : []; // 말소리가 하나도 없으면 파일이 없을 수 있다
      const cl = clean(inPart(raw, c, dur), dead, talk), part = { i: parts.length, from: c.from, to: c.to, hard: c.hard, segments: cl.segments, dropped: cl.dropped };
      parts.push(part); at = c.to;
      if (o.onPart && await o.onPart(part) === false) return res(parts, true);
    }
    return res(parts, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

module.exports = { transcribe, parseSilence, nextCut, parseWhisper, clean, inPart, join, CFG, UNCLEAR };
if (require.main === module) {
  const [file, out, mode] = process.argv.slice(2);
  if (!file || !out) { console.error('node core.js 소리파일 결과.json [script]'); process.exit(2); }
  transcribe({ file, talk: mode !== 'script' }).then(r => fs.writeFileSync(out, JSON.stringify(r, null, 1)), e => { console.error(e.message); process.exit(1); });
}
