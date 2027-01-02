// ============================================================
// [2026.10.15] 상담 음성메모 — 접는 폰 커버화면에서 아래로 밀어 여는 녹음 화면(manage/aichat.html nxCm*)의 서버 쪽.
// 세무사님 요청: 시작·일시정지·다시 시작·종료로 납세자 상담을 녹음하고, 종료하면 글로 요약해 사건 폴더에
// 상담내용 .md로 저장. 사건 연결은 화면에서 후보 버튼을 골라 확정한다(말로 들은 대로 자동 연결하지 않음).
//
// 흐름
//  1) consult_chunk  — 녹음 파일을 2MB 조각으로 받는다(휴대폰 통신이 잠깐 끊겨도 그 조각만 다시 보냄). 임시 폴더에 보관.
//  2) consult_finish — 조각을 합쳐 사건 폴더/상담녹음/에 원본 음성으로 저장하고, 처리 작업을 줄에 세운 뒤 1초 뒤 트리거를 건다.
//  3) consult_runQueue_(트리거) — 제미니에 음성을 한 번 올리고, 10분 구간씩 받아쓴 뒤(긴 상담을 한 번에 받아쓰면 응답이
//     너무 길어 서버 제한 시간에 걸린다), 모은 녹취록으로 요약을 만들어 사건 폴더에 상담내용_날짜_시각.md(요약+녹취록) 저장.
//     한 번 실행은 4분 30초까지만 하고 남으면 다음 트리거로 이어간다(Apps Script 실행 6분 제한).
//  4) consult_status — 화면이 진행 상황을 묻는다. 휴대폰이 꺼져 있어도 서버 처리는 계속된다.
//  [2026-12-30 다-1] 3)의 받아쓰기는 이제 사무소 구글 서버의 Whisper가 한다(아래 「받아쓰기를 사무소 구글 서버 안에서」). 고객이 동의한 녹음만 받아쓴다.
// 비용은 유료질문 기록(kind 'consult')에 남는다. 받아쓰기는 들린 것만 — 안 들리면 [불명확]으로 적고 추측하지 않는다.
// ============================================================
const CONSULT_MODEL_ = 'gemini-3.6-flash';
const CONSULT_SEG_SEC_ = 600;          // 받아쓰기 구간 10분
const CONSULT_RUN_BUDGET_MS_ = 270000; // 한 번 실행 4분 30초
const CONSULT_TMP_FOLDER_ = '_상담녹음임시';
const CONSULT_INBOX_FOLDER_ = '_상담녹음보관함'; // 사건 없이 녹음한 것
const CONSULT_JOB_PREFIX_ = 'CONSULT_JOB_';

function consult_tmpFolder_() { return my_getOrCreateSubfolder_(getDefaultFolder(), CONSULT_TMP_FOLDER_); }
function consult_saveJob_(job) { PropertiesService.getScriptProperties().setProperty(CONSULT_JOB_PREFIX_ + job.id, JSON.stringify(job)); }
function consult_loadJob_(id) {
  const raw = PropertiesService.getScriptProperties().getProperty(CONSULT_JOB_PREFIX_ + String(id || ''));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}
// 녹취록은 드라이브 임시 파일에 쌓는다 — 서버 설정 저장소(속성)는 한 칸 9KB 한도라 10분 녹취록도 못 담는다
function consult_trFile_(job) {
  if (job.trId) { try { return DriveApp.getFileById(job.trId); } catch (e) { } }
  const f = consult_tmpFolder_().createFile(job.id + '_녹취록.txt', '', 'text/plain');
  job.trId = f.getId();
  return f;
}
function consult_readTr_(job) { return job.trId ? DriveApp.getFileById(job.trId).getBlob().getDataAsString('UTF-8') : ''; }
function consult_appendTr_(job, text) {
  const f = consult_trFile_(job);
  const cur = f.getBlob().getDataAsString('UTF-8');
  f.setContent((cur ? cur + '\n' : '') + text);
}
// 제미니에 알릴 형식 — 크롬 녹음(webm)은 제미니 음성 형식 목록에 없어 영상 형식(video/webm, 지원)으로 넘긴다(소리만 있어도 받아씀)
function consult_geminiMime_(mime) {
  if (/webm/.test(mime)) return 'video/webm';
  if (/mp4|m4a/.test(mime)) return 'video/mp4';
  return mime;
}
function consult_safeId_(id) { return String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40); }

// 1) 조각 받기 — 같은 조각이 두 번 와도(다시 보내기) 덮어쓴다.
function consult_chunk_(body) {
  const id = consult_safeId_(body.id);
  const idx = Number(body.index);
  if (!id || !(idx >= 0) || !body.base64) return { error: '녹음 조각 정보가 없습니다.' };
  const folder = consult_tmpFolder_();
  const name = id + '_' + ('0000' + idx).slice(-4) + '.part';
  const old = folder.getFilesByName(name);
  while (old.hasNext()) old.next().setTrashed(true);
  folder.createFile(Utilities.newBlob(Utilities.base64Decode(body.base64), 'application/octet-stream', name));
  return { success: true, index: idx };
}

// 2) 조각이 다 왔는지 확인하고 작업 등록 — 무거운 일(합쳐 저장·제미니 올리기)은 트리거가 한다.
//    (1시간 녹음이면 15MB — 서버에서 한 덩어리로 합치면 메모리가 모자랄 수 있어, 조각을 하나씩 이어 올린다)
function consult_finish_(body) {
  const id = consult_safeId_(body.id);
  const total = Number(body.total);
  if (!id || !(total > 0)) return { error: '녹음 정보가 없습니다.' };
  const already = consult_loadJob_(id);
  if (already) { if (body.again === true) consult_again_(already, body); return { success: true, job: consult_publicJob_(already) }; } // 다시 보낸 요청 — 이미 등록됨(again이면 멈춘 것을 다시)
  const tmp = consult_tmpFolder_();
  const partIds = [];
  let totalBytes = 0;
  for (let i = 0; i < total; i++) {
    const it = tmp.getFilesByName(id + '_' + ('0000' + i).slice(-4) + '.part');
    if (!it.hasNext()) return { error: '녹음 조각 ' + (i + 1) + '/' + total + '이 서버에 없습니다. 다시 올려 주세요.', missing: i };
    const f = it.next();
    partIds.push(f.getId());
    totalBytes += f.getSize();
  }
  const mime = String(body.mimeType || 'audio/webm').split(';')[0];
  const startedAt = body.startedAt ? new Date(body.startedAt) : new Date();
  let folderId = '', caseName = '';
  if (body.caseId) {
    try {
      const sheet = work_getSheet_();
      const data = sheet.getDataRange().getValues();
      const col = work_colMap_(data[0]);
      const found = work_findCaseRow_(sheet, col, body.caseId);
      // [2026.10.18 탭연결 2번] 폴더 없는 상담 사건이어도 사건명은 남긴다 — 보관함에 저장돼도 상담내용 제목·작업일지로 어느 사건 것인지 알 수 있게
      if (found) caseName = String(found.row[col.사건명] || '');
      if (found && found.row[col.폴더ID]) folderId = String(found.row[col.폴더ID]);
    } catch (e) { folderId = ''; }
  }
  const inInbox = !folderId;
  if (!folderId) folderId = my_getOrCreateSubfolder_(getDefaultFolder(), CONSULT_INBOX_FOLDER_).getId();
  const job = {
    id: id, status: 'queued', step: '녹음 저장 대기', caseId: body.caseId || '', caseName: caseName,
    folderId: folderId, inInbox: inInbox, partIds: partIds, totalBytes: totalBytes, audioId: '', mime: mime,
    stamp: Utilities.formatDate(startedAt, 'Asia/Seoul', 'yyyyMMdd_HHmm'),
    startedAt: startedAt.getTime(), durationSec: Math.max(1, Math.round(Number(body.durationSec) || 0)),
    segDone: 0, trId: '', geminiFile: '', usd: 0, createdAt: Date.now(), consent: consult_consent_(body), phase: ''
  };
  consult_saveJob_(job);
  consult_scheduleRun_();
  return { success: true, job: consult_publicJob_(job) };
}

// 조각들을 드라이브에 한 파일로 이어 올린다(드라이브 재개 업로드 — 조각은 256KB의 배수여야 해서 화면이 2MB로 자른다)
function consult_saveAudio_(job) {
  const folder = DriveApp.getFolderById(job.folderId);
  const audioFolder = my_getOrCreateSubfolder_(folder, '상담녹음');
  const ext = /mp4|m4a|aac/.test(job.mime) ? 'm4a' : (/ogg/.test(job.mime) ? 'ogg' : 'webm');
  const token = ScriptApp.getOAuthToken();
  const start = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, 'X-Upload-Content-Type': job.mime, 'X-Upload-Content-Length': String(job.totalBytes) },
    payload: JSON.stringify({ name: '상담녹음_' + job.stamp + '.' + ext, parents: [audioFolder.getId()], mimeType: job.mime })
  });
  const loc = consult_header_(start, 'location');
  if (!loc) throw new Error('녹음 저장 시작 실패(' + start.getResponseCode() + '): ' + start.getContentText().slice(0, 200));
  let offset = 0, last = null;
  job.partIds.forEach(function (pid) {
    const blob = DriveApp.getFileById(pid).getBlob();
    const end = offset + DriveApp.getFileById(pid).getSize() - 1;
    last = UrlFetchApp.fetch(loc, {
      method: 'put', muteHttpExceptions: true, contentType: job.mime,
      headers: { Authorization: 'Bearer ' + token, 'Content-Range': 'bytes ' + offset + '-' + end + '/' + job.totalBytes },
      payload: blob
    });
    const code = last.getResponseCode();
    if (code !== 308 && code !== 200 && code !== 201) throw new Error('녹음 저장 실패(' + code + '): ' + last.getContentText().slice(0, 200));
    offset = end + 1;
  });
  const res = JSON.parse(last.getContentText() || '{}');
  if (!res.id) throw new Error('녹음 저장 결과를 받지 못했습니다.');
  return res.id;
}

function consult_header_(resp, name) {
  const h = resp.getAllHeaders();
  let v = '';
  Object.keys(h).forEach(function (k) { if (k.toLowerCase() === name) v = String(h[k]); });
  return v;
}

function consult_scheduleRun_() {
  // [2026-12-17] 예약 손잡이는 _ 없는 consultRunQueue — _ 붙은 이름은 구글 예약 실행이 부르지 못해, 옛 이름 예약이 남아 있으면 「이미 있음」으로 보고 다시 안 걸어 대기열이 영영 멈췄다. 옛 이름은 치운다.
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'consult_runQueue_') ScriptApp.deleteTrigger(t); });
  soonTrigger_('consultRunQueue', 1000); // [2026.12.24] 「사용 중지됨」으로 남은 예약은 지우고 다시 겁니다(BgQueue.js)
}

function consult_publicJob_(job) {
  return {
    id: job.id, status: job.status, consent: !!job.consent, step: job.step, caseName: job.caseName, durationSec: job.durationSec,
    segDone: job.segDone, segTotal: Math.max(1, Math.ceil(job.durationSec / CONSULT_SEG_SEC_)),
    mdId: job.mdId || '', mdUrl: job.mdUrl || '', brief: job.brief || '', error: job.error || '', usd: job.usd || 0
  };
}

// 4) 진행 상황 — 대기 중인데 트리거가 없으면(실패 등) 다시 건다
function consult_status_(body) {
  const job = consult_loadJob_(consult_safeId_(body.id));
  if (!job) return { error: '녹음 작업을 찾을 수 없습니다.' };
  if ((job.status === 'queued' || job.status === 'working') && !(job.phase === 'stt' && consult_sttBusy_(job)) && !CacheService.getScriptCache().get('consult_running')) { try { consult_scheduleRun_(); } catch (e) { } }
  return { success: true, job: consult_publicJob_(job) };
}

// 3) 트리거 — 줄 선 작업을 차례로 처리
function consultRunQueue() { return consult_runQueue_(); }
function consult_runQueue_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { const h = t.getHandlerFunction(); if (h === 'consult_runQueue_' || h === 'consultRunQueue') ScriptApp.deleteTrigger(t); });
  // 서버 전체 잠금(LockService)은 쓰지 않는다 — 받아쓰기는 몇 분 걸려서, 그동안 job의 다른 저장(withLock_)이 모두 막힌다.
  // 같은 처리가 두 번 겹치지 않게만 녹음 처리 전용 표시(10분 뒤 자동 해제)를 둔다. [2026.12.24] 제 것일 때만 지움(BgQueue.js runLease_)
  const lease = runLease_('consult_running', 600);
  if (!lease.ok) return;
  const t0 = Date.now();
  let more = false;
  try {
    const props = PropertiesService.getScriptProperties().getProperties();
    const jobs = Object.keys(props).filter(function (k) { return k.indexOf(CONSULT_JOB_PREFIX_) === 0; })
      .map(function (k) { try { return JSON.parse(props[k]); } catch (e) { return null; } })
      .filter(function (j) { return j && (j.status === 'queued' || j.status === 'working' || (j.status === 'held' && j.heldYm !== consult_sttYm_() && !consult_sttStop_(0))); }) // 상한에 걸린 것은 달이 바뀌면 이어 한다
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
    for (let i = 0; i < jobs.length; i++) {
      const j = consult_loadJob_(jobs[i].id); if (!j) continue; // 도는 동안 받아쓰기 작업이 고쳤을 수 있어 새로 읽는다
      if (j.status === 'held') { j.status = 'queued'; j.error = ''; j.sttTries = 0; j.kicks = 0; j.kickAt = 0; consult_saveJob_(j); }
      const left = consult_work_(j, t0);
      if (left) { more = true; break; }
    }
    consult_cleanupOld_(props);
    if (jobs.some(function (j) { const n = consult_loadJob_(j.id); return n && n.phase === 'stt' && /^(queued|working)$/.test(n.status); })) soonTrigger_('consultSttWatch', 20 * 60000);
  } finally {
    lease.release();
  }
  if (more) consult_scheduleRun_();
}

// 한 작업을 시간 예산 안에서 진행 — 남으면 true
function consult_work_(job, t0) {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  try {
    if (job.phase === 'stt') { consult_sttPush_(job.id); return false; }
    if (job.phase === 'sum') return consult_sttSum_(job);
    job.status = 'working';
    if (!job.audioId) {
      job.step = '녹음 저장 중';
      consult_saveJob_(job);
      job.audioId = consult_saveAudio_(job);
      consult_saveJob_(job);
    }
    // [2026-12-30 다-1] 동의받은 녹음만, 사무소 구글 서버에서 받아쓴다. 조각은 원본으로 합쳐 저장했으니 치운다
    const stt = consult_sttUrl_();
    if (stt || geminiClientDataAllowed_()) {
      if (!job.consent) {
        (job.partIds || []).forEach(function (pid) { try { DriveApp.getFileById(pid).setTrashed(true); } catch (e) { } });
        job.partIds = []; job.status = 'nocon'; job.step = '동의 표시가 없어 원본 녹음만 저장했습니다';
        consult_saveJob_(job); return false;
      }
    }
    if (stt) {
      (job.partIds || []).forEach(function (pid) { try { DriveApp.getFileById(pid).setTrashed(true); } catch (e) { } });
      job.partIds = []; job.phase = 'stt'; job.step = '받아쓰기 대기';
      consult_saveJob_(job); consult_sttPush_(job.id); return false;
    }
    if (!key) throw new Error('GEMINI_API_KEY가 스크립트 속성에 없습니다.');
    // [2026.10.19 보안] 상담 녹음은 고객 자료 — 무료 제미니 키로는 올리지 않는다. 원본 녹음은 위에서 사건 폴더에 저장됐다.
    if (!geminiClientDataAllowed_()) {
      (job.partIds || []).forEach(function (pid) { try { DriveApp.getFileById(pid).setTrashed(true); } catch (e) { } });
      job.partIds = [];
      throw new Error('받아쓰기·요약을 하지 않았습니다 — ' + GEMINI_CLIENT_BLOCK_MSG_);
    }
    if (!job.geminiFile) {
      job.step = '음성 올리는 중';
      consult_saveJob_(job);
      job.geminiFile = consult_geminiUpload_(job, key);
      (job.partIds || []).forEach(function (pid) { try { DriveApp.getFileById(pid).setTrashed(true); } catch (e) { } });
      job.partIds = [];
      consult_saveJob_(job);
    }
    const segTotal = Math.max(1, Math.ceil(job.durationSec / CONSULT_SEG_SEC_));
    while (job.segDone < segTotal) {
      if (Date.now() - t0 > CONSULT_RUN_BUDGET_MS_) { consult_saveJob_(job); return true; }
      job.step = '받아쓰는 중 (' + (job.segDone + 1) + '/' + segTotal + ')';
      consult_saveJob_(job);
      const from = job.segDone * CONSULT_SEG_SEC_, to = Math.min(job.durationSec, from + CONSULT_SEG_SEC_);
      const part = consult_transcribeSeg_(job, from, to, segTotal, key);
      consult_appendTr_(job, part.text);
      job.usd += part.usd;
      job.segDone++;
      consult_saveJob_(job);
    }
    if (Date.now() - t0 > CONSULT_RUN_BUDGET_MS_) { consult_saveJob_(job); return true; }
    job.step = '요약하는 중';
    consult_saveJob_(job);
    const transcript = consult_readTr_(job);
    const sum = consult_summarize_(job, transcript, key);
    job.usd += sum.usd;
    consult_writeOut_(job, sum.text, transcript, CONSULT_MODEL_);
    return false;
  } catch (err) {
    job.status = 'error'; job.step = '오류'; job.error = String(err && err.message || err).slice(0, 300);
    consult_saveJob_(job);
    return false;
  }
}

// 상담내용 파일을 사건 폴더에 붙이고, 작업일지·의뢰서에 남긴다(두 받아쓰기 길이 같이 쓴다)
function consult_writeOut_(job, summary, transcript, model) {
    const sum = { text: summary };
    const folder = DriveApp.getFolderById(job.folderId);
    const md = consult_buildMd_(job, sum.text, transcript);
    const file = folder.createFile(Utilities.newBlob(md, 'text/markdown', '상담내용_' + job.stamp + '.md'));
    job.mdId = file.getId(); job.mdUrl = file.getUrl();
    job.brief = consult_brief_(sum.text);
    job.status = 'done'; job.step = '완료';
    try { DriveApp.getFileById(job.trId).setTrashed(true); } catch (e) { } // 녹취록은 상담내용 파일에 들어갔다
    consult_saveJob_(job);
    // [2026.10.18 탭연결 2번] 사건을 골라 녹음했으면 그 사건 작업일지에 한 줄 남긴다 — 예전엔 사건 화면 어디에도 상담 요약이 안 보였다
    if (job.caseId) {
      try {
        consult_logToCase_(job.caseId, '[상담녹음] ' + Math.round(job.durationSec / 60) + '분 상담 정리됨 — ' + String(job.brief || '').slice(0, 200) +
          (job.inInbox ? ' (사건 폴더가 없어 보관함 「' + CONSULT_INBOX_FOLDER_ + '」에 저장 — 처리개요 📝 메모의 「🎙 보관함 녹음 가져오기」로 이 사건에 옮길 수 있음)' : '') +
          (job.mdUrl ? ' ' + job.mdUrl : ''));
      } catch (e) { console.log('상담녹음 작업일지 기록 실패: ' + e.message); }
      // [2026.11.14 메모 한 창 ㉥] 사건 폴더에 바로 저장된 녹음이면 요약을 그 사건 의뢰서 파일 맨 앞에도(보관함 녹음은 사건으로 옮길 때 consult_inboxMove_가)
      if (!job.inInbox) {
        try {
          let cust = '';
          try { const sh = work_getSheet_(); const cl = work_colMap_(sh.getDataRange().getValues()[0]); const fr = work_findCaseRow_(sh, cl, job.caseId); if (fr) cust = String(fr.row[cl.고객명] || ''); } catch (e2) { }
          consult_prependToRequest_(folder, cust, Utilities.formatDate(new Date(job.startedAt), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), sum.text, '상담내용_' + job.stamp + '.md');
        } catch (e) { console.log('상담녹음 의뢰서 파일 쌓기 실패: ' + e.message); }
      }
    }
    try { ai_logPaid_({ entry: { kind: 'consult', model: model, usd: job.usd, q: '상담 음성메모 — ' + (job.caseName || '사건 없음') + ' ' + Math.round(job.durationSec / 60) + '분' } }); } catch (e) { }
}

// 제미니 파일 올리기(재개 가능 업로드) — 48시간 보관, 여러 구간 받아쓰기에 같은 파일을 쓴다.
function consult_geminiUpload_(job, key) {
  const start = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {
      'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(job.totalBytes), 'X-Goog-Upload-Header-Content-Type': consult_geminiMime_(job.mime)
    },
    payload: JSON.stringify({ file: { display_name: 'consult_' + job.id } })
  });
  const uploadUrl = consult_header_(start, 'x-goog-upload-url');
  if (!uploadUrl) throw new Error('제미니 업로드 시작 실패(' + start.getResponseCode() + '): ' + start.getContentText().slice(0, 200));
  // 드라이브에 합쳐 저장한 원본을 한 번에 보낸다 — Blob을 그대로 넘겨 큰 배열을 만들지 않는다(메모리 보호)
  const resp = UrlFetchApp.fetch(uploadUrl, {
    method: 'post', muteHttpExceptions: true, contentType: consult_geminiMime_(job.mime),
    headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' },
    payload: DriveApp.getFileById(job.audioId).getBlob()
  });
  if (resp.getResponseCode() !== 200) throw new Error('제미니 업로드 실패(' + resp.getResponseCode() + '): ' + resp.getContentText().slice(0, 200));
  const res = JSON.parse(resp.getContentText() || '{}');
  if (!res.file || !res.file.uri) throw new Error('제미니 업로드 결과 없음: ' + resp.getContentText().slice(0, 200));
  let file = res.file;
  for (let i = 0; i < 30 && file.state && file.state !== 'ACTIVE'; i++) {
    if (file.state === 'FAILED') throw new Error('제미니가 음성 파일을 처리하지 못했습니다.');
    Utilities.sleep(2000);
    const g = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/' + file.name, { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
    file = JSON.parse(g.getContentText() || '{}');
  }
  return file.uri;
}

function consult_gemini_(parts, key, maxTokens) {
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + CONSULT_MODEL_ + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({
      contents: [{ role: 'user', parts: parts }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.1, thinkingConfig: { thinkingBudget: 0 } }
    })
  });
  const json = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() !== 200) throw new Error('제미니 오류: ' + ((json.error && json.error.message) || res.getResponseCode()));
  const cand = (json.candidates || [])[0] || {};
  const text = ((cand.content && cand.content.parts) || []).map(function (p) { return p.text || ''; }).join('');
  const u = json.usageMetadata || {};
  const cfg = MODEL_CONFIG[CONSULT_MODEL_] || { input: 0, output: 0 };
  const usd = ((u.promptTokenCount || 0) / 1e6) * cfg.input + (((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) / 1e6) * cfg.output;
  return { text: text.trim(), usd: usd };
}

function consult_mmss_(s) { s = Math.max(0, Math.round(s)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); }

function consult_transcribeSeg_(job, from, to, segTotal, key) {
  const range = segTotal > 1 ? ('이 음성의 ' + consult_mmss_(from) + '부터 ' + consult_mmss_(to) + '까지 구간만 받아써라(앞뒤 구간은 다른 요청에서 처리한다). ') : '';
  const prompt = '세무사 사무실의 납세자 상담 녹음이다. ' + range +
    '한국어로 들린 그대로 받아써라. 규칙:\n' +
    '- 말하는 사람이 바뀔 때마다 줄을 바꾸고 앞에 [세무사] 또는 [고객](다른 사람이면 [동석자])을 붙인다. 누군지 모르면 [화자?].\n' +
    '- 각 줄 맨 앞에 시작 시각을 (분:초)로 붙인다. 시각은 녹음 전체 기준이다.\n' +
    '- 금액·날짜·지번·이름은 들린 그대로 정확히. 잘 안 들리면 [불명확]이라고 쓰고 추측해서 채우지 마라.\n' +
    '- 요약하거나 고치지 말고, 받아쓴 내용만 출력하라. 머리말·설명 금지.';
  return consult_gemini_([{ file_data: { mime_type: consult_geminiMime_(job.mime), file_uri: job.geminiFile } }, { text: prompt }], key, 16000);
}

function consult_sumPrompt_(job, transcript, extra) {
  const when = Utilities.formatDate(new Date(job.startedAt), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  return '아래는 세무사 사무실의 납세자 상담 녹취록이다(' + when + ', 약 ' + Math.round(job.durationSec / 60) + '분' +
    (job.caseName ? ', 사건: ' + job.caseName : '') + '). 세무사가 나중에 사건 처리에 바로 쓸 수 있게 마크다운으로 정리하라.\n' +
    docGuard_().trim() + '\n형식(제목은 그대로):\n' +
    '## 핵심 요약\n(3~5줄)\n' +
    '## 사실관계\n(인적사항·재산·거래의 날짜·금액·지번 등 — 녹취록에 나온 것만, 시각 (분:초) 근거 표시)\n' +
    '## 쟁점과 세무사 안내 내용\n' +
    '## 고객 요청·약속한 것\n(세무사가 할 일 / 고객이 할 일을 나눠서)\n' +
    '## 추가로 받을 자료\n' +
    '## 확인 필요\n([불명확]으로 받아쓴 부분, 서로 다르게 말한 숫자 등 — 추측으로 채우지 말 것)\n' +
    '녹취록에 없는 내용은 절대 만들지 마라.\n' + (extra || '') + '\n[녹취록]\n' + transcript;
}
function consult_summarize_(job, transcript, key) { return consult_gemini_([{ text: consult_sumPrompt_(job, transcript) }], key, 6000); }

function consult_buildMd_(job, summary, transcript) {
  const when = Utilities.formatDate(new Date(job.startedAt), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  return '# 상담내용 — ' + (job.caseName || '사건 미지정') + '\n\n' +
    '- 상담 일시: ' + when + '\n- 녹음 길이: 약 ' + Math.round(job.durationSec / 60) + '분\n' +
    '- 원본 음성: 상담녹음/상담녹음_' + job.stamp + '\n- 녹음 동의: ' + (job.consent ? '받음(' + job.consent.at + ', ' + job.consent.by + '에서 표시)' : '표시 없음') +
    '\n- 정리: 자동 받아쓰기·요약(' + (job.phase === 'sum' ? '사무소 구글 서버 Whisper · 요약 Claude, 말한 사람 표시 없음' : '제미니') + ') — 숫자·이름은 원본 음성으로 확인 후 사용\n\n' +
    summary + '\n\n---\n\n## 녹취록 전문\n\n' + transcript + '\n';
}

function consult_brief_(summary) {
  const m = String(summary || '').match(/## 핵심 요약\s*([\s\S]*?)(\n## |$)/);
  return (m ? m[1] : String(summary || '')).replace(/[#*`>-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}

// 끝난 지 3일 지난 작업 기록은 지운다(속성 저장소 용량 보호)
function consult_cleanupOld_(props) {
  const sp = PropertiesService.getScriptProperties();
  Object.keys(props).forEach(function (k) {
    if (k.indexOf(CONSULT_JOB_PREFIX_) !== 0) return;
    try {
      const j = JSON.parse(props[k]);
      const age = Date.now() - (j.createdAt || 0);
      if (((j.status === 'done' || j.status === 'error') && age > 3 * 86400000) || (/^(nocon|held)$/.test(j.status) && age > CONSULT_HOLD_DAYS_ * 86400000)) sp.deleteProperty(k);
    } catch (e) { sp.deleteProperty(k); }
  });
}

// ============================================================
// [2026-12-30 다-1] 받아쓰기를 사무소 구글 서버 안에서 — Cloud Run 「작업」 netax-stt(cloudrun-stt/)가 Whisper로 받아쓴다. 녹음과 글은 구글 밖으로 나가지 않는다.
//  차례: 원본 저장(phase '') → 받아쓰기(phase 'stt', 작업이 stt_take·len·seg·done으로 구간마다 돌려줌) → 요약(phase 'sum', 번호를 가린 글만 Claude로) → 상담내용 파일
//  켜짐(2026-12-31 구글 서버 올림): 시작 문(netax-stt-kick) 주소는 아래 기본값, 바꾸려면 스크립트 속성 CONSULT_STT_URL. 끄기: CONSULT_STT = 끄기(예전 길로 — 무료 제미니 열쇠면 원본만 저장)
//  상한: 한 달 녹음 15시간, 그리고 작업이 돈 시간 4만 5천 초(4 vCPU로 18만 vCPU초 = 서울에서 쓰는 무료 몫 20만의 90%). 넥스 대화의 무료 몫(NXTALK_USE_)과 다른 칸에 센다
//  [값의 근거 2026-12-30 cloud.google.com/run/pricing] 작업 무료 몫 24만 vCPU초는 1등급 값(0.000018달러)으로 깎아 주므로 서울(0.0000216달러)에서는 20만 초다
// ============================================================
const CONSULT_STT_SA_ = 'nex-stt@netax-job.iam.gserviceaccount.com'; // 받아쓰기 작업의 서비스 계정 — 이 계정의 표만 받고, 녹음 파일 하나만 보기로 열어 준다
const CONSULT_STT_URL_DEFAULT_ = 'https://netax-stt-kick-721297467805.asia-northeast3.run.app';
const CONSULT_STT_AUD_ = 'https://job.netax.kr/stt';
const CONSULT_STT_CAP_SEC_ = 15 * 3600;
const CONSULT_STT_CAP_RUN_ = 45000;
const CONSULT_STT_LEASE_MS_ = 40 * 60000; // 구간 하나(10분 녹음)를 끝낼 때마다 늘린다
const CONSULT_STT_KICK_MS_ = 4 * 60000;   // 부른 뒤 이만큼은 다시 부르지 않는다
const CONSULT_STT_TRIES_ = 3, CONSULT_STT_KICKS_ = 5;
const CONSULT_HOLD_DAYS_ = 40;            // 동의 표시를 기다리거나 상한에 걸린 것은 이만큼 남겨 둔다

function consult_sttUrl_() {
  const p = PropertiesService.getScriptProperties();
  if (/^(끄기|끔|0|off|false)$/i.test(String(p.getProperty('CONSULT_STT') || '').trim())) return '';
  return String(p.getProperty('CONSULT_STT_URL') || CONSULT_STT_URL_DEFAULT_).trim().replace(/\/+$/, '');
}
function consult_sttYm_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMM'); }
function consult_sttUse_() {
  try { return Object.assign({ sec: 0, run: 0, n: 0 }, JSON.parse(PropertiesService.getScriptProperties().getProperty('CONSULT_STT_USE_' + consult_sttYm_()) || '{}')); } catch (e) { return { sec: 0, run: 0, n: 0 }; }
}
function consult_sttUseSave_(u) { PropertiesService.getScriptProperties().setProperty('CONSULT_STT_USE_' + consult_sttYm_(), JSON.stringify(u)); }
// 더 받아써도 되나 — ''이면 됨. addSec = 새로 더할 녹음 길이, counted = 이미 몫을 뗀 녹음(이어 하기)
function consult_sttStop_(addSec, counted) {
  if (!consult_sttUrl_()) return '받아쓰기를 꺼 두었습니다';
  const u = consult_sttUse_(), h = function (s) { return Math.round(s / 360) / 10; };
  if (counted) { /* 길이는 이미 셌음 — 서버가 돈 시간만 본다 */ } else if (u.sec + (addSec || 0) > CONSULT_STT_CAP_SEC_ || (!addSec && u.sec >= CONSULT_STT_CAP_SEC_)) return '이번 달 받아쓰기 ' + h(CONSULT_STT_CAP_SEC_) + '시간 가운데 ' + h(u.sec) + '시간을 썼습니다' + (addSec ? '(이 녹음 ' + h(addSec) + '시간)' : '') + '. 다음 달에 새로 녹음하거나 「다시 해 보기」를 누르면 이어 합니다';
  if (u.run >= CONSULT_STT_CAP_RUN_) return '이번 달 받아쓰기 서버의 무료 몫을 다 썼습니다. 다음 달에 새로 녹음하거나 「다시 해 보기」를 누르면 이어 합니다';
  return '';
}
function consult_consent_(body) {
  return body && body.consent === true ? { at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), by: String(body.consentBy || '녹음 화면').slice(0, 20) } : null;
}
// 끝나지 않고 멈춘 녹음(동의 표시 기다림·상한·오류)을 다시 — 녹음 화면의 단추가 consult_finish에 again을 실어 부른다. 원본은 이미 저장돼 있다
function consult_again_(job, body) {
  if (!/^(nocon|held|error)$/.test(job.status)) return;
  const c = consult_consent_(body); if (c) job.consent = c;
  job.status = 'queued'; job.step = '다시 시작 대기'; job.error = '';
  job.sttTries = 0; job.kicks = 0; job.kickAt = 0; job.sumTries = 0; job.lease = null;
  consult_saveJob_(job);
  consult_scheduleRun_();
}
// 받아쓰기 작업의 계정에 그 녹음 파일 하나만 보기로 열고(on) 끝나면 거둔다
function consult_sttShare_(job, on) {
  if (!job.audioId || !!job.shared === !!on) return;
  const f = DriveApp.getFileById(job.audioId);
  if (on) f.addViewer(CONSULT_STT_SA_); else { try { f.removeViewer(CONSULT_STT_SA_); } catch (e) { console.error('받아쓰기 계정의 보기 권한을 거두지 못함(' + job.id + '): ' + (e && e.message)); return; } }
  job.shared = !!on;
}
function consult_sttParts_(job) { try { return JSON.parse(consult_readTr_(job) || '[]'); } catch (e) { return []; } }
function consult_sttBusy_(job) { return !!(job.lease && job.lease.until > Date.now()) || Date.now() - (job.kickAt || 0) < CONSULT_STT_KICK_MS_; }

// 받아쓰기로 넘기기·다시 부르기 — 작업이 쥐고 있거나 방금 불렀으면 그대로 둔다
function consult_sttPush_(id) {
  const go = withLockStrict_(20000, function () {
    const job = consult_loadJob_(id);
    if (!job || job.phase !== 'stt' || !/^(queued|working)$/.test(job.status) || consult_sttBusy_(job)) return false;
    const stop = consult_sttStop_(0, job.counted);
    if (stop) { consult_sttHold_(job, stop); return false; }
    if ((job.kicks || 0) >= CONSULT_STT_KICKS_) { job.status = 'error'; job.step = '오류'; job.error = '받아쓰기 서버를 ' + CONSULT_STT_KICKS_ + '번 불렀는데 시작되지 않았습니다.' + (job.kickErr ? ' ' + job.kickErr : ''); consult_sttShare_(job, false); consult_saveJob_(job); return false; }
    consult_sttShare_(job, true);
    job.status = 'working'; job.step = job.segDone ? '받아쓰기 이어 하는 중' : '받아쓰기 서버 여는 중';
    job.kicks = (job.kicks || 0) + 1; job.kickAt = Date.now();
    consult_saveJob_(job);
    return true;
  });
  if (!go) return;
  let err = '';
  try {
    const r = UrlFetchApp.fetch(consult_sttUrl_() + '/start', { method: 'post', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getIdentityToken() } });
    if (r.getResponseCode() !== 200) err = '(' + r.getResponseCode() + ')';
  } catch (e) { err = String(e && e.message || e).slice(0, 80); }
  if (err) withLockStrict_(20000, function () { const j = consult_loadJob_(id); if (j && j.phase === 'stt') { j.kickErr = err; consult_saveJob_(j); } });
}
function consult_sttHold_(job, why) {
  job.status = 'held'; job.step = why; job.error = why; job.lease = null; job.heldYm = consult_sttYm_();
  consult_sttShare_(job, false); consult_saveJob_(job);
}
// 휴대폰이 꺼져 있어도 멎은 받아쓰기를 다시 부르게 — 기다리는 녹음이 있을 때만 20분 뒤 한 번
function consultSttWatch() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'consultSttWatch') ScriptApp.deleteTrigger(t); });
  consult_runQueue_();
}

// 받아쓰기 작업 → job 서버(Code.js doPost의 stt_…). 로그인 없는 입구지만 그 서비스 계정의 구글 표가 있어야 열린다
//  stt_take 할 일 받기 · stt_len 녹음 길이(여기서 상한을 보고 몫을 뗀다) · stt_seg 구간 하나 · stt_done 끝 · stt_fail 못 함 · stt_use 쓴 시간만
function consult_sttServe_(body) {
  if (!nxTalk_verify_(body && body._idt, CONSULT_STT_SA_, CONSULT_STT_AUD_)) return { error: '인증 실패' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { wait: true };
  try {
    const run = Math.max(0, Math.min(86400, Number(body.use) || 0));
    if (run) { const u = consult_sttUse_(); u.run = Math.round((u.run + run) * 10) / 10; consult_sttUseSave_(u); }
    if (body.action === 'stt_use') return { ok: true };
    const exec = String(body.exec || '').slice(0, 80);
    if (!exec) return { error: '실행 이름 없음' };
    if (body.action === 'stt_take') return consult_sttTake_(exec);
    const job = consult_loadJob_(consult_safeId_(body.id));
    if (!job) return { error: '일감 없음' };
    if (job.phase !== 'stt' || !job.lease || job.lease.by !== exec) return { stop: true, why: '이 실행이 쥔 일감이 아님' };
    job.lease.until = Date.now() + CONSULT_STT_LEASE_MS_;
    if (body.action === 'stt_len') return consult_sttLen_(job, Number(body.durationSec));
    if (body.action === 'stt_seg') return consult_sttSeg_(job, body.part);
    if (body.action === 'stt_done') return consult_sttDone_(job, Number(body.durationSec));
    if (body.action === 'stt_fail') {
      job.lease = null; job.sttErr = String(body.error || '').slice(0, 200);
      consult_saveJob_(job); return { ok: true }; // 같은 실행이 곧 다시 집는다(세 번까지, 끝낸 구간부터)
    }
    return { error: '모르는 동작' };
  } catch (e) { return { error: '받아쓰기 처리 오류: ' + String(e && e.message || e).slice(0, 200) }; }
  finally { lock.releaseLock(); }
}
function consult_sttTake_(exec) {
  const props = PropertiesService.getScriptProperties().getProperties();
  const jobs = Object.keys(props).filter(function (k) { return k.indexOf(CONSULT_JOB_PREFIX_) === 0; }).map(function (k) { try { return JSON.parse(props[k]); } catch (e) { return null; } })
    .filter(function (j) { return j && j.phase === 'stt' && /^(queued|working)$/.test(j.status) && j.consent && j.audioId && !(j.lease && j.lease.until > Date.now() && j.lease.by !== exec); })
    .sort(function (a, b) { return a.createdAt - b.createdAt; });
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i], stop = consult_sttStop_(0, job.counted);
    if (stop) { consult_sttHold_(job, stop); continue; }
    if ((job.sttTries || 0) >= CONSULT_STT_TRIES_) {
      job.status = 'error'; job.step = '오류'; job.lease = null; job.error = '받아쓰기를 ' + CONSULT_STT_TRIES_ + '번 했지만 끝내지 못했습니다' + (job.sttErr ? ': ' + job.sttErr : '');
      consult_sttShare_(job, false); consult_saveJob_(job); continue;
    }
    consult_sttShare_(job, true);
    job.sttTries = (job.sttTries || 0) + 1; job.kicks = 0; job.kickErr = ''; job.status = 'working';
    job.lease = { by: exec, until: Date.now() + CONSULT_STT_LEASE_MS_ };
    job.step = '받아쓰는 중';
    consult_saveJob_(job);
    return { id: job.id, fileId: job.audioId, size: job.totalBytes, segSec: CONSULT_SEG_SEC_, parts: consult_sttParts_(job) };
  }
  return { why: '받아쓸 것 없음' };
}
function consult_sttLen_(job, sec) {
  if (!(sec > 0)) return { error: '녹음 길이가 이상함' };
  job.durationSec = Math.max(1, Math.round(sec));
  if (!job.counted) { // 몫은 한 녹음에 한 번만 뗀다(다시 해도 그대로)
    const stop = consult_sttStop_(sec);
    if (stop) { consult_sttHold_(job, stop); return { stop: true, why: stop }; }
    const u = consult_sttUse_(); u.sec += Math.round(sec); u.n++; consult_sttUseSave_(u); job.counted = true;
  }
  job.step = consult_sttStep_(job);
  consult_saveJob_(job); return { ok: true };
}
function consult_sttStep_(job) { const n = Math.max(1, Math.ceil(job.durationSec / CONSULT_SEG_SEC_)); return '받아쓰는 중 (' + Math.min(n, (job.segDone || 0) + 1) + '/' + n + ')'; }
function consult_sttSeg_(job, p) {
  if (!p || !(p.to > p.from) || !Array.isArray(p.segments)) return { error: '구간 모양이 이상함' };
  const parts = consult_sttParts_(job).filter(function (x) { return x.from < p.from - 0.02; }); // 같은 구간이 다시 오면 덮어쓴다
  parts.push(p);
  consult_trFile_(job).setContent(JSON.stringify(parts));
  job.segDone = parts.length; job.step = consult_sttStep_(job);
  const u = consult_sttUse_(), stop = !consult_sttUrl_() ? '받아쓰기를 꺼 두었습니다' : u.run >= CONSULT_STT_CAP_RUN_ && p.to < job.durationSec - 1 ? consult_sttStop_(0, true) : '';
  if (stop) { consult_sttHold_(job, stop); return { stop: true, why: stop }; }
  consult_saveJob_(job); return { ok: true };
}
function consult_sttDone_(job, sec) {
  const parts = consult_sttParts_(job); let at = 0;
  parts.forEach(function (p) { if (Math.abs(p.from - at) < 0.05) at = p.to; });
  if (!parts.length || Math.abs(at - sec) > 1) { job.lease = null; job.sttErr = '빠진 구간이 있음'; consult_saveJob_(job); return { ok: false }; }
  job.phase = 'sum'; job.lease = null; job.step = '요약하는 중';
  consult_sttShare_(job, false);
  consult_saveJob_(job); consult_scheduleRun_();
  return { ok: true };
}
// 구간들을 이어 녹취록 글로. 이음매에서 겹쳐 들은 같은 줄은 하나만(cloudrun-stt/core.js join과 같은 규칙)
function consult_sttText_(parts) {
  const out = [], flat = function (s) { return String(s).replace(/[\s.,!?~…]/g, ''); };
  parts.forEach(function (p) { p.segments.forEach(function (s, i) {
    const last = out[out.length - 1];
    if (i === 0 && last && s.text !== '[불명확]' && flat(last.text) === flat(s.text) && s.start < last.end + 0.01) return;
    out.push(s);
  }); });
  return out.map(function (s) { return '(' + consult_mmss_(s.start) + ') ' + s.text; }).join('\n');
}
// 요약 — 주민번호·전화·계좌를 가린 글만 보낸다. 글이 없으면 부르지 않는다
function consult_sttSummarize_(job, transcript) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Claude 열쇠가 없습니다');
  const prompt = cxMask_(consult_sumPrompt_(job, transcript, '녹취록에는 말한 사람 표시가 없다. 누가 한 말인지는 글에서 분명할 때만 적고, 아니면 [화자 확인 필요]로 적어라. *로 가린 번호는 그대로 둔다.\n'));
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: DEFAULT_MODEL, max_tokens: 16000, output_config: { effort: 'medium' }, messages: [{ role: 'user', content: prompt }] }) });
  let json = {}; try { json = JSON.parse(res.getContentText()); } catch (e) {}
  if (json.error || res.getResponseCode() !== 200) throw new Error('요약 실패(' + res.getResponseCode() + ') ' + ((json.error && json.error.message) || ''));
  let usd = 0;
  try { usd = buildClaudeUsageInfo_(json, MODEL_CONFIG[DEFAULT_MODEL], DEFAULT_MODEL, null, { kind: '상담 녹음 요약', q: '상담 녹음 요약', caseId: job.caseId || '', caseName: job.caseName || '' }).costUsd || 0; } catch (e) {}
  const text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
  if (!text) throw new Error('요약이 비어 있습니다');
  return { text: text + (json.stop_reason === 'max_tokens' ? '\n\n(요약이 길어 끝이 잘렸습니다)' : ''), usd: usd };
}
// phase 'sum' — 남으면 true(요약을 다시). 세 번 못 하면 요약 없이 녹취록만이라도 저장한다
function consult_sttSum_(job) {
  const transcript = consult_sttText_(consult_sttParts_(job));
  let sum;
  if (!transcript) sum = { text: '## 핵심 요약\n(말소리를 찾지 못했습니다. 원본 녹음을 들어 보세요.)', usd: 0 };
  else try { sum = consult_sttSummarize_(job, transcript); }
  catch (e) {
    job.sumTries = (job.sumTries || 0) + 1;
    if (job.sumTries < 3) { job.step = '요약 다시 하는 중'; consult_saveJob_(job); return true; }
    sum = { text: '## 핵심 요약\n(요약하지 못했습니다: ' + String(e && e.message || e).slice(0, 150) + '. 아래 녹취록을 보세요.)', usd: 0 };
  }
  job.usd += sum.usd;
  consult_writeOut_(job, sum.text, transcript || '(없음)', DEFAULT_MODEL);
  return false;
}
// 설정 › 점검·쓰임 탭 「무료 몫」 카드 한 줄(UsageWatch.js)
function consult_sttUwItem_() {
  const u = consult_sttUse_(), pct = Math.round(Math.max(u.sec / CONSULT_STT_CAP_SEC_, u.run / CONSULT_STT_CAP_RUN_) * 1000) / 10;
  return { id: 'consult_stt', group: '드라이브·클라우드', name: '상담 녹음 받아쓰기(이번 달 15시간)', unit: '%', quota: 100, used: pct,
    stops: '다 쓰면 받아쓰기만 멈춤(원본 녹음은 저장, 다음 달 첫 녹음 때 이어 함)', note: '녹음 ' + Math.round(u.sec / 60) + '분 · ' + u.n + '건 · 서버가 돈 시간 ' + Math.round(u.run / 60) + '분' + (consult_sttUrl_() ? '' : ' · 꺼짐'),
    more: function (l) { return l == null ? '' : '녹음 약 ' + Math.floor(Math.max(0, CONSULT_STT_CAP_SEC_ - u.sec) / 60) + '분 더'; } };
}

// ============================================================
// [2026.10.18 탭연결 2번] 상담 녹음 ↔ 사건 연결
//  - 사건을 골라 녹음하면 끝날 때 그 사건 작업일지에 한 줄(요약·파일 링크)을 남긴다(consult_logToCase_)
//  - 사건 없이(또는 폴더 없는 상담 사건으로) 녹음해 「_상담녹음보관함」에 쌓인 것을 처리개요 📝 메모 카드에서 골라
//    그 사건 폴더로 옮긴다(consult_inbox_list → consult_inbox_move). 고른 것만 옮기고 지우는 것은 없다.
// ============================================================
function consult_logToCase_(caseId, text) {
  const sheet = work_getSheet_();
  const col = work_colMap_(sheet.getDataRange().getValues()[0]);
  const found = work_findCaseRow_(sheet, col, caseId);
  if (!found) return;
  const c = work_readRow_(col, found.row);
  const log = (Array.isArray(c.작업일지) ? c.작업일지 : []).concat([{ id: 'log_' + Date.now(), date: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), text: String(text || '').slice(0, 900), dueDate: '' }]);
  // 기대수정일을 같이 보내 그 사이 다른 저장이 있었으면 덮어쓰지 않는다 — 한 번만 다시 읽어 재시도
  let up = work_updateCase({ id: caseId, 작업일지: log, 기대수정일: c.수정일 });
  if (up && up.conflict && up.case) {
    const log2 = (Array.isArray(up.case.작업일지) ? up.case.작업일지 : []).concat([log[log.length - 1]]);
    up = work_updateCase({ id: caseId, 작업일지: log2, 기대수정일: up.case.수정일 });
  }
  return up;
}

// [2026.11.14 메모 한 창 ㉥] 녹음 요약을 그 사건 의뢰서 파일(사건 폴더 바로 아래 의뢰서_….md, 여럿이면 가장 최근에 고친 것) 맨 앞에
//  「## 상담기록(시각 · 녹음)」으로 쌓는다 — 상담 내용을 사건마다 한 파일로(화면 「메모」의 「사건에 넣기」와 같은 모양, 최신이 앞).
//  녹취 전문·원본 음성은 지금처럼 「상담내용_….md」·「상담녹음」 폴더에 그대로 두고 이름만 적어 잇는다. 의뢰서 파일이 없으면 「의뢰서_상담_고객명.md」를 새로.
function consult_prependToRequest_(caseFolder, customerName, when, summary, mdName) {
  let target = null, tUpd = 0;
  const it = caseFolder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (/^의뢰서_.*\.md$/i.test(f.getName())) { const u = f.getLastUpdated().getTime(); if (!target || u > tUpd) { target = f; tUpd = u; } }
  }
  const body = String(summary || '').trim().replace(/^(#{1,2}) /gm, '### '); // 요약 안 제목은 한 단계 낮춰 상담기록 아래로
  const entry = '## 상담기록 (' + when + ' · 녹음)\n\n' + (body || '(요약 없음)') + '\n\n- 녹취 전문: ' + mdName + ' (이 사건 폴더) · 원본 음성: 상담녹음 폴더\n';
  if (target) { target.setContent(entry + '\n---\n\n' + target.getBlob().getDataAsString('UTF-8')); return target.getName(); }
  const name = '의뢰서_상담_' + String(customerName || '').trim() + '.md';
  caseFolder.createFile(Utilities.newBlob(entry, 'text/markdown', name));
  return name;
}
// 「상담내용_….md」 글에서 요약 부분(녹취록 전문 앞)과 상담 일시를 뽑는다
function consult_mdSummary_(md) {
  const s = String(md || '');
  const cut = s.indexOf('\n---\n\n## 녹취록 전문');
  const head = cut >= 0 ? s.slice(0, cut) : s;
  const when = (/상담 일시:\s*([^\n]+)/.exec(head) || [])[1] || '';
  const sum = head.replace(/^# 상담내용 — [^\n]*\n+/, '').replace(/^- (상담 일시|녹음 길이|원본 음성|녹음 동의|정리):[^\n]*\n?/gm, '').trim();
  return { when: when.trim(), summary: sum };
}

function consult_inboxFolder_() { return my_getOrCreateSubfolder_(getDefaultFolder(), CONSULT_INBOX_FOLDER_); }

// 보관함 목록 — 상담내용_날짜_시각.md와 같은 시각의 원본 음성(상담녹음/상담녹음_날짜_시각.*)을 한 묶음으로
function consult_inboxList_() {
  const inbox = consult_inboxFolder_();
  const items = {};
  const it = inbox.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = /^상담내용_(\d{8}_\d{4})\.md$/.exec(f.getName());
    if (!m) continue;
    const head = String(f.getBlob().getDataAsString('UTF-8') || '').slice(0, 400);
    const t = /^# 상담내용 — (.*)$/m.exec(head);
    const when = /상담 일시:\s*([^\n]+)/.exec(head);
    items[m[1]] = { stamp: m[1], mdId: f.getId(), mdUrl: f.getUrl(), caseName: t ? t[1].trim() : '', when: when ? when[1].trim() : m[1], audio: [] };
  }
  const af = inbox.getFoldersByName('상담녹음');
  if (af.hasNext()) {
    const ai = af.next().getFiles();
    while (ai.hasNext()) {
      const f = ai.next();
      const m = /^상담녹음_(\d{8}_\d{4})\./.exec(f.getName());
      if (!m) continue;
      if (!items[m[1]]) items[m[1]] = { stamp: m[1], mdId: '', mdUrl: '', caseName: '', when: m[1], audio: [] };
      items[m[1]].audio.push({ id: f.getId(), name: f.getName() });
    }
  }
  const list = Object.keys(items).map(function (k) { return items[k]; }).sort(function (a, b) { return a.stamp < b.stamp ? 1 : -1; });
  return { success: true, items: list.slice(0, 40), total: list.length };
}

// 고른 묶음(stamps)을 사건 폴더로 옮긴다 — 상담내용은 사건 폴더 바로 안(처리개요 📝 메모가 세는 곳), 음성은 사건 폴더/상담녹음/
function consult_inboxMove_(body) {
  const stamps = Array.isArray(body.stamps) ? body.stamps.map(String) : [];
  if (!stamps.length) return { error: '옮길 녹음을 고르세요.' };
  const sheet = work_getSheet_();
  const col = work_colMap_(sheet.getDataRange().getValues()[0]);
  const found = work_findCaseRow_(sheet, col, body.caseId);
  if (!found) return { error: '사건을 찾을 수 없습니다.' };
  const folderId = String(found.row[col.폴더ID] || '');
  if (!folderId) return { error: '이 사건은 아직 사건 폴더가 없습니다 — 업무유형을 정해 폴더를 먼저 만들어 주세요.', noFolder: true };
  const caseFolder = DriveApp.getFolderById(folderId);
  const inbox = consult_inboxFolder_();
  let moved = 0, audioFolder = null;
  const names = [];
  stamps.forEach(function (st) {
    if (!/^\d{8}_\d{4}$/.test(st)) return;
    const md = inbox.getFilesByName('상담내용_' + st + '.md');
    while (md.hasNext()) {
      const mf = md.next(); mf.moveTo(caseFolder); moved++; names.push('상담내용_' + st + '.md');
      // [2026.11.14 ㉥] 옮긴 녹음의 요약을 그 사건 의뢰서 파일 맨 앞에 상담기록으로
      try { const ms = consult_mdSummary_(mf.getBlob().getDataAsString('UTF-8')); consult_prependToRequest_(caseFolder, String(found.row[col.고객명] || ''), ms.when || st, ms.summary, mf.getName()); } catch (e) { console.log('상담녹음 의뢰서 파일 쌓기 실패: ' + e.message); }
    }
    const af = inbox.getFoldersByName('상담녹음');
    if (af.hasNext()) {
      const ai = af.next().getFiles();
      while (ai.hasNext()) {
        const f = ai.next();
        if (f.getName().indexOf('상담녹음_' + st + '.') !== 0) continue;
        if (!audioFolder) audioFolder = my_getOrCreateSubfolder_(caseFolder, '상담녹음');
        f.moveTo(audioFolder); moved++;
      }
    }
  });
  if (!moved) return { error: '고른 녹음을 보관함에서 찾지 못했습니다(이미 옮겼을 수 있습니다).' };
  try { consult_logToCase_(body.caseId, '[상담녹음] 보관함에서 이 사건으로 옮김: ' + names.join(', ')); } catch (e) { }
  return { success: true, moved: moved };
}
