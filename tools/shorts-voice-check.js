// [2026-12-30 계획서 라-1] 쇼츠 목소리·자막 — 가짜 드라이브·가짜 구글 음성으로 대본 확인 → 들어보기 → 만들기 → 다시 만들기. 실행: node tools/shorts-voice-check.js
//  지키는 것: 확인받지 않은(확인 뒤 바뀐) 대본은 소리로 만들지 않음 · 자막 시각이 실제 소리 길이와 맞음 · 확인 포인트는 읽지 않음 · 게시 링크가 확인 기록을 지우지 않음
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const code = fs.readFileSync(path.join(__dirname, '..', 'gs-backend', 'Code.js'), 'utf8').replace(/\r\n/g, '\n');
const from = code.indexOf('function shorts_root_()'), src = code.slice(from, code.indexOf('\n// =====', from));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } };
const props = { SHORTS_FOLDER_ID: 'root', VISION_API_KEY: 'k' }, files = {}, folders = {}; let seq = 0, calls = [], reply = null;
const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const mkFile = (dir, name, data, mime) => { const f = { id: 'f' + (++seq), dir, name, data, mime, trash: false }; files[f.id] = f; return wrap(f); };
const wrap = (f) => ({ getId: () => f.id, getName: () => f.name, getMimeType: () => f.mime, isTrashed: () => f.trash, setTrashed: (v) => { f.trash = v; }, setContent: (v) => { f.data = v; }, getBlob: () => ({ getDataAsString: () => String(f.data) }) });
const inDir = (d) => Object.values(files).filter((f) => f.dir === d && !f.trash);
const mkDir = (id, name, parent) => folders[id] = { getId: () => id, getName: () => name, getUrl: () => 'u/' + id, isTrashed: () => false, getParents: () => iter(parent ? [folders[parent]] : []), getFolders: () => iter(Object.values(folders).filter((x) => x.p === id)), p: parent, getFiles: () => iter(inDir(id).map(wrap)), getFilesByName: (nm) => iter(inDir(id).filter((f) => f.name === nm).map(wrap)), createFile: (b) => mkFile(id, b.name, b.data, b.mime) };
mkDir('root', '쇼츠'); mkDir('ep', '01_집한채', 'root'); mkDir('other', '02_남의폴더');
// 가짜 소리 — 글자 하나에 0.1초(+홀수 바이트 머리 덩어리), 표본 값은 부른 차례. 머리 길이가 44가 아닐 때도 본다
const wav = (text, k) => { const pcm = Buffer.alloc(text.length * 4800 + 2 * (k % 3)); for (let i = 0; i < pcm.length; i += 2) pcm.writeInt16LE(k + 1, i); const extra = k % 2 ? Buffer.concat([Buffer.from('LIST'), Buffer.from([4, 0, 0, 0]), Buffer.from('abcd')]) : Buffer.alloc(0); const h = Buffer.alloc(36); h.write('RIFF', 0); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); const d = Buffer.alloc(8); d.write('data', 0); d.writeUInt32LE(pcm.length, 4); return Buffer.concat([h, extra, d, pcm]); };
const S = vm.createContext({ console: { log: console.log, error: () => {} }, Date, JSON, Math,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = String(v); } }) },
  DriveApp: { getFolderById: (id) => { if (!folders[id]) throw new Error('없음'); return folders[id]; }, getFileById: (id) => { if (!files[id]) throw new Error('없음'); return wrap(files[id]); } },
  Utilities: { formatDate: (d, z, f) => (f === 'yyyy-MM' ? '2026-12' : '2026-12-30 21:00'), DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, t) => crypto.createHash('md5').update(t).digest(), base64Encode: (b) => Buffer.from(Array.from(b, (x) => x & 255)).toString('base64'), base64Decode: (s) => Array.from(new Int8Array(Buffer.from(s, 'base64'))), newBlob: (data, mime, name) => ({ data, mime, name }) },
  UrlFetchApp: { fetchAll: (rs) => rs.map((r) => { const b = JSON.parse(r.payload); calls.push({ url: r.url, h: r.headers, b }); const a = reply || { code: 200, body: { audioContent: wav(b.input.text, calls.length).toString('base64') } }; return { getResponseCode: () => a.code, getContentText: () => JSON.stringify(a.body) }; }) },
  withLockStrict_: (w, fn) => fn(), tcVisionKey_: () => props.VISION_API_KEY || '', exportGoogleDocText: () => '',
  readFileIfExists_: (d, nm) => { const f = inDir(d.getId()).find((x) => x.name === nm); return f ? f.data : null; },
  writeFileOverwrite_: (d, nm, t, m) => { const f = inDir(d.getId()).find((x) => x.name === nm); if (f) f.data = t; else mkFile(d.getId(), nm, t, m); } });
vm.runInContext(src, S);
const J = (x) => JSON.parse(JSON.stringify(x));
const MD = '## 1편. 집 한 채\n\n**클립보드 질문:** 집 한 채만 있는데 세금 없죠?\n\n**순돌이:** "집이 딱 한 채뿐이에요. 팔아도 세금 없는 거 맞죠?"\n\n**세무사:**\n"대부분은 맞습니다. 다만 조건이 있어요.\n첫째, 집 한 채를 **2년 이상 보유**해야 합니다.\n그리고 \'한 채\'는 나 혼자가 아니라 **같이 사는 가족 전체 기준**이라는 점, 꼭 기억하세요."\n\n**큰 자막 숫자:** 2년 보유 · 12억\n\n**순돌이 정리:** "집 한 채도 조건부 비과세! 팔기 전에 꼭 확인! 🐶"\n\n> 세무사님 확인 포인트: 2017.8.3 이후 취득분\n';
const DOG = 'ko-KR-Chirp3-HD-Kore', ANS = 'ko-KR-Chirp3-HD-Charon';
// 1 대본 읽기
let p = J(S.shorts_parse_(MD));
ok(!p.error && p.parts.map((x) => x.who).join() === '질문,답,정리', '질문·답·정리 차례'); const all = p.parts.map((x) => x.text).join('\n');
ok(!/[*"🐶]|클립보드|12억|2017/.test(all), '꾸밈 글자·화면 글자·큰 자막 숫자·확인 포인트는 읽지 않음'); ok(/2017\.8\.3/.test(p.notes.join()), '확인 포인트는 따로 보임');
ok(J(S.shorts_parse_('**순돌이**: 질문?\n**세무사님**: 답.\n세무사님 확인 포인트: 가\n나')).parts.map((x) => x.text).join('|') === '질문?|답.', '굵은 글씨 모양이 달라도·「>」 없는 확인 포인트도');
ok(S.shorts_parse_(MD + MD).error && S.shorts_parse_('그냥 글').error, '두 편이 한 파일이거나 모양이 다르면 까닭을 알림');
ok(J(S.shorts_sents_('2017.8.3 이후 1.5배입니다. 맞죠?')).length === 2, '숫자 안의 점에서 자르지 않음');
ok(J(S.shorts_cut_('그리고 한 채는 나 혼자가 아니라 같이 사는 가족 전체 기준이라는 점, 꼭 기억하세요.')).every((c) => c.length <= 18), '자막 한 장 18자 안');
ok(J(S.shorts_cut_('셋째, 파는 금액이 12억 원을 넘으면, 넘는 부분만큼은 세금이 나옵니다.')).some((c) => /12억 원을/.test(c)) && J(S.shorts_cut_('돌아가시기 전 1년 안에 2억 원 이상, 또는 2년 안에')).some((c) => /2억 원 이상/.test(c)), '숫자와 단위를 다른 장으로 떼지 않음');
// 2 확인 전에는 막힘
const scr = mkFile('ep', '대본.md', MD, 'text/markdown');
let r = J(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS })); ok(/확인하신 대본이 아닙니다/.test(r.error) && !calls.length, '확인 전 만들기 막힘(구글을 부르지도 않음)');
r = J(S.shorts_try_({ folderId: 'ep', who: '답', voice: ANS })); ok(r.error && !calls.length, '확인 전 들어보기 막힘');
let g = J(S.shorts_voiceGet_({ folderId: 'ep' })); ok(g.ok && !g.확인 && g.voices.length === 37 && g.key, '처음 열기');
ok(J(S.shorts_confirm_({ folderId: 'ep', hash: 'x' })).changed, '화면이 본 대본과 다르면 확인 안 됨'); ok(S.shorts_confirm_({ folderId: 'ep', hash: g.hash }).ok && S.shorts_voiceGet_({ folderId: 'ep' }).확인, '확인');
// 3 들어보기·만들기
r = J(S.shorts_try_({ folderId: 'ep', who: '답', voice: ANS, rate: 1.1 })); ok(r.audio && calls.length === 1 && calls[0].b.input.text === '대부분은 맞습니다. 다만 조건이 있어요.' && calls[0].b.audioConfig.speakingRate === 1.1, '들어보기는 앞 두 문장만');
ok(calls[0].h['x-goog-api-key'] === 'k' && !/key=/.test(calls[0].url), '열쇠를 주소에 싣지 않음'); ok(/골라/.test(J(S.shorts_make_({ folderId: 'ep', dog: 'x', ans: ANS })).error), '표에 없는 목소리 막음');
mkFile('ep', '세무사님녹음.m4a', 'm', 'audio/mp4'); calls = [];
r = J(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS, rate: 1 })); ok(r.ok, '만들기: ' + r.error);
ok(calls.map((c) => c.b.voice.name === DOG ? 'd' : 'a').join('') === 'ddaaaadd', '순돌이·세무사 목소리 나눔: ' + calls.map((c) => c.b.voice.name === DOG ? 'd' : 'a').join(''));
let st = JSON.parse(inDir('ep').find((f) => f.name === '_상태.json').data).목소리, w = Buffer.from(inDir('ep').find((f) => f.name === '목소리.wav').data.map((x) => x & 255));
ok(w.toString('latin1', 0, 4) === 'RIFF' && w.readUInt32LE(4) === w.length - 8 && w.readUInt32LE(40) === w.length - 44 && Math.abs((w.length - 44) / 48000 - st.sec) < 0.06, 'WAV 머리와 길이');
// 자막 시각 ↔ 실제 소리: 각 자막 한가운데의 표본 값이 그 문장의 소리(부른 차례 + 1)여야 한다
const at = (t) => w.readInt16LE(44 + Math.round(t * 24000) * 2), sent = calls.map((c) => c.b.input.text.replace(/\s/g, ''));
let si = 0, acc = ''; const exact = st.cues.every((c) => { const v = at((c.s + c.e) / 2); acc += c.t.replace(/[\s'‘’]/g, ''); const good = v === si + 2 && at(c.s + 0.002) === v && at(c.e - 0.002) === v; if (acc === sent[si]) { si++; acc = ''; } return good; });
ok(exact && si === sent.length, '자막마다 그 문장의 소리와 시각이 맞음(문장 ' + si + '/' + sent.length + ')'); ok(st.cues.every((c, i) => !i || c.s >= st.cues[i - 1].e), '자막이 겹치지 않음');
const srt = inDir('ep').find((f) => f.name === '자막.srt').data; ok(/^1\n00:00:00,\d{3} --> 00:00:0\d,\d{3}\n집이 딱/.test(srt) && srt.split(' --> ').length - 1 === st.cues.length, '자막 파일 모양');
// 4 목록·게시·다시 만들기
const ep = () => J(S.shorts_list_()).episodes[0]; let e = ep(); ok(e.목소리.length === 1 && e.녹음.length === 1, '만든 소리와 세무사님 녹음을 가름');
S.shorts_setPosted_({ folderId: 'ep', url: 'https://youtu.be/x' }); ok(ep().게시 && S.shorts_voiceGet_({ folderId: 'ep' }).확인 && S.shorts_voiceGet_({ folderId: 'ep' }).made, '게시 링크가 확인·목소리 기록을 지우지 않음');
r = J(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: 'self', rate: 1 })); ok(r.ok && inDir('ep').map((f) => f.name).sort().join() === ['_상태.json', '대본.md', '목소리_순돌이_정리.wav', '목소리_순돌이_질문.wav', '세무사님녹음.m4a'].sort().join(), '직접 녹음 — 순돌이 말만, 지난 것 치움, 녹음은 그대로');
const before = inDir('ep').length; reply = { code: 403, body: { error: { details: [{ reason: 'SERVICE_DISABLED' }] } } }; r = J(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS })); ok(/꺼져 있습니다/.test(r.error) && inDir('ep').length === before, '구글 음성이 꺼져 있으면 까닭을 알리고 지난 것을 지우지 않음');
reply = { code: 403, body: { error: { details: [{ reason: 'API_KEY_SERVICE_BLOCKED' }] } } }; ok(/허용 목록/.test(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS }).error), '열쇠가 막혔을 때'); reply = null;
// 5 확인 뒤 대본이 바뀌면 · 몫 · 끄기 · 남의 폴더
scr.setContent(MD.replace('2년 이상', '3년 이상')); calls = []; g = J(S.shorts_voiceGet_({ folderId: 'ep' })); ok(!g.확인 && g.다시확인 && g.대본바뀜, '대본이 바뀌면 다시 확인'); ok(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS }).error && !calls.length, '바뀐 대본은 막힘');
S.shorts_confirm_({ folderId: 'ep', hash: g.hash }); props.SHORTS_VOICE_USE = JSON.stringify({ m: '2026-12', n: 899990 }); ok(/무료 몫/.test(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS }).error) && !calls.length, '무료 몫 앞에서 멈춤');
props.SHORTS_VOICE_USE = JSON.stringify({ m: '2026-11', n: 899990 }); ok(S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS }).ok, '달이 바뀌면 다시 셈');
props.SHORTS_VOICE = '끄기'; ok(S.shorts_voiceGet_({ folderId: 'ep' }).off && !S.shorts_list_().voice && S.shorts_make_({ folderId: 'ep', dog: DOG, ans: ANS }).error, '끄기'); delete props.SHORTS_VOICE;
let threw = ''; try { S.shorts_voiceGet_({ folderId: 'other' }); } catch (x) { threw = x.message; } ok(/편 폴더가 아닙니다/.test(threw), '쇼츠 밖 폴더 막음');
console.log(bad ? '쇼츠 목소리·자막 시험 실패 ' + bad + '/' + n : '쇼츠 목소리·자막 시험 통과 ' + n + '/' + n); process.exit(bad ? 1 : 0);
