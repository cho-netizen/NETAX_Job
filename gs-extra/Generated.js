// 자동 생성 파일 — 직접 고치지 말 것. 원본: gs-backend/*.js, 생성: tools/build-light.js
// 조회 시작점: handleListFolder, handleGetNetaxRootPath, handleListCaseTemplates, handleGetCaseTemplateContent, handleListGeneralMemos, handleListAllReports, handleGetLatestTemplateReview, jsonResponse
// 포함한 최상위 선언 55개 (시트 쓰기가 들어 있는 것: ai_convFolder_, getOrCreateSubfolder_, work_getSheet_)

// [2026.08] 예전엔 여기(서버)에 도구 왕복 루프 상한(MAX_TOOL_LOOPS)과 Apps Script 실행시간
// 상한(약 6분)에 대비한 시간 예산(TOOL_LOOP_TIME_BUDGET_MS)이 있었다. 이제 루프 자체를 클라이언트
// (chat.js의 CLIENT_MAX_TOOL_ROUNDS)로 옮겨서 이 함수는 매 요청마다 API를 딱 1번만 부르므로
// 더 이상 필요 없다 — 자세한 배경은 callClaude() 함수 위 주석 참고.

const DEFAULT_FOLDER_ID_PROPERTY = 'NX_DEFAULT_FOLDER_ID';

// ============================================================
// [2026.10.08] job AI탭 — 대화 저장소
// ------------------------------------------------------------
// work.netax.kr은 사건 폴더마다 _대화기록.json 하나만 두는 방식이라 사건당 대화가 1개뿐이었고,
// 사건이 아닌 일반 대화는 저장되지 않았다. job AI탭은 대화마다 파일 1개를 기본폴더(사건 폴더들이
// 있는 곳) 아래 "_AI대화기록" 폴더에 두고, 목록은 같은 폴더의 _목록.json 하나로 관리한다.
// 대화마다 사건(caseId·폴더ID)을 연결할 수 있고 한 사건에 여러 대화도 가능하다. "_"로 시작하는
// 폴더라 AI의 자동참조 대상에서도 빠진다.
// ============================================================
const AI_CONV_FOLDER_NAME_ = '_AI대화기록';

function ai_convFolder_() {
  const root = getDefaultFolder();
  const it = root.getFoldersByName(AI_CONV_FOLDER_NAME_);
  return it.hasNext() ? it.next() : root.createFolder(AI_CONV_FOLDER_NAME_);
}

/**
 * 스크립트 속성에 폴더/파일 ID를 넣을 때, 구글드라이브 "링크 복사"로 얻은 전체 주소를
 * 그대로 붙여넣어서 끝에 "?usp=drive_link" 같은 꼬리표가 같이 들어가는 실수가 흔하다
 * (실제로 이 문제 때문에 업무관리자 폴더 연결이 계속 조용히 실패하고 있었다 — DriveApp.
 * getFolderById()는 순수 ID만 받아들이고, 꼬리표가 붙어 있으면 그냥 오류를 내며 null로
 * 처리돼버려서 겉으로는 "설정 안 한 것"과 똑같아 보였다). 전체 링크가 들어와도, 순수 ID만
 * 들어와도 항상 깨끗한 ID 하나만 뽑아내서 이런 실수를 자동으로 허용한다.
 */
function sanitizeDriveId_(raw) {
  if (!raw) return raw;
  let s = String(raw).trim();
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return s.split('?')[0].split('#')[0].split('/')[0].trim();
}

function getDefaultFolder() {
  const defId = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(DEFAULT_FOLDER_ID_PROPERTY));
  if (defId) {
    try {
      return DriveApp.getFolderById(defId);
    } catch (err) {
    }
  }
  return DriveApp.getRootFolder();
}

function getPathFromRoot(folder) {
  const rootId = DriveApp.getRootFolder().getId();
  const names = [];
  let current = folder;
  let guard = 0;
  while (current.getId() !== rootId && guard < 50) {
    names.unshift(current.getName());
    const parents = current.getParents();
    if (!parents.hasNext()) break;
    current = parents.next();
    guard++;
  }
  return names;
}

function handleListFolder(body) {
  let folder;
  let pathArr;

  // [2026.09] folderId(실제 Drive 폴더ID)가 오면 이름 기반 경로탐색 없이 그대로 연다 — 사건
  // 폴더의 서브폴더처럼 이름이 나중에 바뀔 수 있는 곳을 안정적으로 찾을 때 쓴다(work_getCaseSubfolders 참고).
  if (body.folderId) {
    try {
      folder = DriveApp.getFolderById(body.folderId);
    } catch (err) {
      return { error: '폴더를 찾을 수 없습니다: ' + err.message };
    }
    pathArr = getPathFromRoot(folder);
  } else if (body.path === undefined || body.path === null) {
    folder = getDefaultFolder();
    pathArr = getPathFromRoot(folder);
  } else {
    folder = DriveApp.getRootFolder();
    pathArr = Array.isArray(body.path) ? body.path.map(String) : [];
    for (let i = 0; i < pathArr.length; i++) {
      const name = pathArr[i];
      const subIter = folder.getFoldersByName(name);
      if (!subIter.hasNext()) {
        return { error: '폴더를 찾을 수 없습니다: ' + pathArr.slice(0, i + 1).join(' / ') };
      }
      folder = subIter.next();
    }
  }

  const folders = [];
  const folderIter = folder.getFolders();
  while (folderIter.hasNext()) {
    const f = folderIter.next();
    folders.push({ id: f.getId(), name: f.getName(), type: 'folder' });
  }
  folders.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });

  const files = [];
  const fileIter = folder.getFiles();
  while (fileIter.hasNext()) {
    const f = fileIter.next();
    files.push({
      id: f.getId(),
      name: f.getName(),
      type: 'file',
      mimeType: f.getMimeType(),
      modifiedDate: Utilities.formatDate(f.getLastUpdated(), 'Asia/Seoul', 'yyyy.MM.dd HH:mm:ss'),
      sizeBytes: f.getSize(),
      url: f.getUrl()
    });
  }
  files.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });

  return { path: pathArr, folderId: folder.getId(), folders: folders, files: files };
}

// [2026.09 신규] 일반메모 본문검색+노트북(하위폴더) — 파일명·내용 검색과 태그 필터를 노트북이
// 늘어나도 전체를 한꺼번에 훑을 수 있어야 해서, "일반메모" 폴더 전체를 하위폴더까지 재귀적으로
// 한 번에 읽어 반환한다(개인용 메모함이라 파일 수가 많지 않다는 전제 — 수백 건 이상으로 늘면
// 별도 색인 방식으로 바꿔야 함). notebooks는 조플린 노트북처럼 쓸 수 있는 하위폴더 목록(경로
// 배열), files 각각의 notebookPath로 어느 노트북 소속인지 알 수 있다.
function handleListGeneralMemos(body) {
  let rootFolder;
  try {
    rootFolder = resolveFolderByPath(body.path);
  } catch (err) {
    return { files: [], notebooks: [] }; // 폴더가 아직 없으면 빈 목록(첫 메모 저장 전 정상 상태)
  }
  const files = [];
  const notebooks = [];
  function walk(folder, relPath) {
    const fileIter = folder.getFiles();
    while (fileIter.hasNext()) {
      const f = fileIter.next();
      let content = '';
      try { content = f.getBlob().getDataAsString('UTF-8'); } catch (err) { content = ''; }
      files.push({
        id: f.getId(),
        name: f.getName(),
        modifiedDate: f.getLastUpdated().getTime(),
        content: content,
        notebookPath: relPath.slice()
      });
    }
    const subIter = folder.getFolders();
    while (subIter.hasNext()) {
      const sub = subIter.next();
      const subPath = relPath.concat([sub.getName()]);
      notebooks.push(subPath);
      walk(sub, subPath);
    }
  }
  walk(rootFolder, []);
  files.sort(function (a, b) { return b.modifiedDate - a.modifiedDate; });
  return { files: files, notebooks: notebooks };
}

function resolveFolderByPath(pathArr) {
  let folder = DriveApp.getRootFolder();
  const arr = Array.isArray(pathArr) ? pathArr.map(String) : [];
  for (let i = 0; i < arr.length; i++) {
    const subIter = folder.getFoldersByName(arr[i]);
    if (!subIter.hasNext()) {
      throw new Error('폴더를 찾을 수 없습니다: ' + arr.slice(0, i + 1).join(' / '));
    }
    folder = subIter.next();
  }
  return folder;
}

const BUSINESS_MANAGER_FOLDER_ID_PROPERTY = 'BUSINESS_MANAGER_FOLDER_ID';

function getBusinessManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(BUSINESS_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    const folder = DriveApp.getFolderById(id);
    // [2026-08-01 정비] BUSINESS_MANAGER_FOLDER_ID는 "업무관리자" 폴더 자체가 아니라 그
    // 한 단계 위("0 NETAX")를 가리키도록 설정돼 있다(세무사님 확인, 2026.07 — 아래
    // getNetaxRootFolder_ 주석 참고). 그런데 이 사실을 반영한 보정 로직이 getCaseTemplateFolder_
    // 에만 있고, 정작 이 함수를 직접 쓰는 toolListBusinessManagers/toolLoadBusinessManager/
    // toolAuditBusinessManagers(야간점검)/toolProposeNewBusinessManager 4곳은 "0 NETAX"
    // 바로 밑에서 .md 파일을 찾고 있었다 — 실제 파일은 그 안의 "업무관리자" 하위폴더에 있어서
    // 에러 없이 그냥 항상 "없음"으로만 나오는 상태였다. 여기서 한 번에 보정해서 4곳 모두 고친다.
    const nested = folder.getFoldersByName('업무관리자');
    return nested.hasNext() ? nested.next() : folder;
  } catch (err) {
    return null;
  }
}

// "0 NETAX" — 넥스 시스템 운영을 위한 환경설정값들이 들어있는 폴더로, <고객사건>(기본 작업
// 폴더, NX_DEFAULT_FOLDER_ID가 가리키는 곳 — 사건만 다루는 폴더)과는 완전히 별개의 최상위
// 폴더다. [패치 2026.07] 예전엔 프론트엔드가 이 둘을 같은 것으로 잘못 취급해서(일반메모가
// <고객사건>/일반메모에 저장되던 버그), "0 NETAX"의 진짜 경로를 알려주는 전용 액션을 추가했다.
const NETAX_ROOT_FOLDER_ID_PROPERTY = 'NETAX_ROOT_FOLDER_ID';

function getNetaxRootFolder_() {
  // 확인된 사실: <0 NETAX> = BUSINESS_MANAGER_FOLDER_ID가 가리키는 바로 그 폴더(세무사님 확인,
  // 2026.07). 별도 속성을 새로 만들 필요 없이 이미 있는 값을 그대로 쓴다. NETAX_ROOT_FOLDER_ID를
  // 굳이 따로 설정해두셨다면 그쪽을 우선한다(예: 나중에 폴더 구조가 바뀌는 경우 대비).
  //
  // [2026-08-01 주의] getBusinessManagerFolder_()를 그대로 재활용하지 않는다 — 그 함수는
  // 이제 "업무관리자" 하위폴더까지 한 단계 더 들어간 값을 돌려주도록 고쳤기 때문에(바로 위
  // 함수 참고), 여기서는 BUSINESS_MANAGER_FOLDER_ID 원본 값을 직접 다시 읽어서 "0 NETAX"
  // 자체를 돌려준다.
  const explicitId = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(NETAX_ROOT_FOLDER_ID_PROPERTY));
  if (explicitId) {
    try { return DriveApp.getFolderById(explicitId); } catch (err) { }
  }
  const businessManagerRawId = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(BUSINESS_MANAGER_FOLDER_ID_PROPERTY));
  if (businessManagerRawId) {
    try { return DriveApp.getFolderById(businessManagerRawId); } catch (err) { }
  }
  return null;
}

function handleGetNetaxRootPath(body) {
  const folder = getNetaxRootFolder_();
  if (!folder) {
    return { error: '"0 NETAX" 폴더를 찾을 수 없습니다. BUSINESS_MANAGER_FOLDER_ID(또는 NETAX_ROOT_FOLDER_ID)가 스크립트 속성에 올바르게 설정되어 있는지 확인해주세요.' };
  }
  try {
    return { path: getPathFromRoot(folder), folderId: folder.getId() };
  } catch (err) {
    return { error: '"0 NETAX" 폴더 경로 확인 중 오류: ' + err.message };
  }
}

// ===== 총괄관리자 폴더 (체크리스트·개선요구사항·점검리포트·생성파일을 여기서 다 주고받는다) =====
const CHIEF_MANAGER_FOLDER_ID_PROPERTY = 'CHIEF_MANAGER_FOLDER_ID';

function getChiefManagerFolder_() {
  const id = sanitizeDriveId_(PropertiesService.getScriptProperties().getProperty(CHIEF_MANAGER_FOLDER_ID_PROPERTY));
  if (!id) return null;
  try {
    return DriveApp.getFolderById(id);
  } catch (err) {
    return null;
  }
}

function getOrCreateSubfolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

// ===== 의뢰서 템플릿(2026.07 추가, 2026.09 "사건개시템플릿"에서 이름 변경) =====
// 업무관리자 폴더 안의 "의뢰서템플릿" 하위폴더에 세목·업무유형별(양도·증여·상속·불복·
// 세무조사·해명자료·자금출처소명·경정청구 등) 상담 의뢰서 템플릿 파일(엑셀 또는
// 텍스트/마크다운)을 미리 넣어두면, 새 사건을 만들 때 이름이 맞는 파일을 자동으로 그 사건
// 폴더에 복사해 넣는다(work_seedCaseTemplateIfAny_). 텍스트/마크다운 템플릿은 내용 그대로
// 복사되어 증빙관리 파일뷰어에서 바로 채워 쓸 수 있고, 엑셀처럼 미리보기·편집이 안 되는
// 형식은 파일째로 복사된다.
const CASE_TEMPLATE_SUBFOLDER_NAME = '의뢰서템플릿';

const TEXT_TEMPLATE_EXT_REGEX_ = /\.(md|txt)$/i;

// [2026.09.17] 의뢰서템플릿 폴더의 파일은 전부 "의뢰서_" 접두어를 붙이는 이름규칙으로 통일함
// (예: "증여신고.md" → "의뢰서_증여신고.md").
const CASE_TEMPLATE_NAME_PREFIX_ = '의뢰서_';

/**
 * 의뢰서템플릿 폴더 = 업무관리자 폴더(getBusinessManagerFolder_) 안의 "의뢰서템플릿"
 * 하위폴더(2026.09 이전 이름: "사건개시템플릿"). getBusinessManagerFolder_ 자체가 이제
 * "0 NETAX vs 업무관리자" 한 단계 보정을 전담하므로, 여기서는 그 결과를 그대로 믿고
 * 하위폴더만 하나 더 내려가면 된다.
 * (2026-08-01: 예전에 이 함수 안에서 같은 보정을 중복으로 하다가 여러 번 고치면서 서로
 * 모순되는 주석 세 겹이 쌓였던 걸 정리 — 보정 로직은 getBusinessManagerFolder_ 한 곳에만
 * 있고, 이 함수는 그걸 그대로 쓰기만 한다.)
 */
function getCaseTemplateFolder_() {
  // [2026-08-01 정비] "업무관리자" 하위폴더 보정 로직을 getBusinessManagerFolder_ 쪽으로
  // 옮겼으므로(그 함수를 쓰는 다른 도구들도 다 같은 문제였음), 여기서는 더 이상 따로
  // getFoldersByName('업무관리자')를 반복할 필요가 없다. 이미 보정된 폴더를 그대로 쓴다.
  const folder = getBusinessManagerFolder_();
  if (!folder) return null;
  return getOrCreateSubfolder_(folder, CASE_TEMPLATE_SUBFOLDER_NAME);
}

/** 의뢰서템플릿 폴더 안의 파일 목록을, 화면에서 바로 고를 수 있게 정리해서 돌려준다. */
function handleListCaseTemplates(body) {
  const folder = getCaseTemplateFolder_();
  if (!folder) {
    return { error: '"0 NETAX" 폴더를 찾을 수 없습니다. BUSINESS_MANAGER_FOLDER_ID가 스크립트 속성에 올바르게 설정되어 있는지 확인해주세요.' };
  }
  try {
    const templates = [];
    const iter = folder.getFiles();
    while (iter.hasNext()) {
      const f = iter.next();
      const rawName = f.getName();
      const extMatch = rawName.match(/\.[a-zA-Z0-9]+$/);
      const ext = extMatch ? extMatch[0] : '';
      const nameWithoutExt = ext ? rawName.slice(0, -ext.length) : rawName;
      templates.push({
        id: f.getId(),
        name: nameWithoutExt, // 사건분류로 그대로 쓰임 (예: "양도")
        ext: ext,
        mimeType: f.getMimeType(),
        isText: TEXT_TEMPLATE_EXT_REGEX_.test(rawName)
      });
    }
    templates.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    // 문제가 생겼을 때 "지금 실제로 어느 폴더를 보고 있는지" 바로 확인할 수 있도록,
    // 목록이 비어 있을 때는 특히 실제 조회 경로를 함께 돌려준다.
    let folderPathText = '';
    try { folderPathText = getPathFromRoot(folder).join(' / '); } catch (e2) {}
    // 배포가 제대로 갱신됐는지 바로 확인할 수 있도록 코드 버전 표시를 함께 돌려준다
    // (이 값이 바뀌지 않으면 Apps Script 배포가 아직 최신 코드로 갱신되지 않은 것).
    return { templates: templates, folderPath: folderPathText, codeVersion: 'caseTemplate-v5-2026-08-01-nested-confirmed' };
  } catch (err) {
    return { error: '의뢰서템플릿 목록 조회 중 오류: ' + err.message };
  }
}

/** 텍스트/마크다운 템플릿 하나의 원문 내용을 가져온다(화면에서 채워 넣을 수 있도록). */
function handleGetCaseTemplateContent(body) {
  if (!body.fileId) return { error: 'fileId가 없습니다.' };
  try {
    const file = DriveApp.getFileById(body.fileId);
    if (!TEXT_TEMPLATE_EXT_REGEX_.test(file.getName())) {
      return { error: '텍스트로 미리보기할 수 없는 파일 형식입니다(엑셀 등은 그대로 복사됩니다).' };
    }
    return { content: file.getBlob().getDataAsString('UTF-8') };
  } catch (err) {
    return { error: '템플릿 내용을 읽는 중 오류: ' + err.message };
  }
}

// 파일이 있으면 내용을 그대로, 없으면 null을 돌려준다(오류로 취급하지 않음 — 아직 안 만든 파일일 수 있어서).
function readFileIfExists_(folder, name) {
  const iter = folder.getFilesByName(name);
  if (!iter.hasNext()) return null;
  return iter.next().getBlob().getDataAsString('UTF-8');
}

// 같은 이름 파일 있으면 덮어쓰고, 없으면 새로 만든다.
function writeFileOverwrite_(folder, name, content, mimeType) {
  const iter = folder.getFilesByName(name);
  if (iter.hasNext()) {
    const f = iter.next();
    f.setContent(content);
    return f;
  }
  return folder.createFile(Utilities.newBlob(content, mimeType || 'text/plain', name));
}

// ============================================================
// [2026.09 신규] "보고서 모음" 화면 — 모아보기 / 템플릿다듬기 / 글감만들기
// ============================================================

// [2026.09.16 재설계] 실사용 지적 — "왜 일부 문서만 보이나, PDF는 왜 보이나, 사건폴더 내
// 모든 파일이 다 조회돼야 하는 거 아닌가." 원래는 딱 두 하위폴더 이름("내부보고서"/"보고서")
// 바로 안만 보고, 그 안에 있는 파일이면 확장자 상관없이 다 보여줬다 — 그래서 그 두 폴더 밖에
// 저장된 진짜 보고서는 안 보이고, 반대로 그 폴더 안에 실수로 들어간 PDF 등은 보였다. 이제는
// 위치가 아니라 "파일 형식"으로 판단한다 — 사건 폴더 전체(하위폴더 전부 재귀 탐색)에서
// 실제로 보고서 형식인 파일(.md/.html·구글문서, .ppt·구글슬라이드)만 골라낸다.
const RH_REPORT_EXT_RE_ = /\.(md|markdown|html?|pptx?)$/i;

const RH_REPORT_MIME_ALLOW_ = {
  'application/vnd.google-apps.presentation': true // 구글 슬라이드(확장자 없음) = PPT 취급
};

// [2026.09.17 신규] "의뢰내용류 파일은 보고서 모음에 띄우지 말라" — 사건 생성 시 의뢰서템플릿
// 폴더에서 그대로 복사돼 들어오는 "OOO_의뢰내용.md" 같은 파일은 실제 보고서가 아니라 상담
// 접수 당시 원문(사건의뢰서)이라, 확장자만으로는 걸러지던 기존 규칙에서 명시적으로 제외한다.
const RW_INTAKE_FILENAME_PATTERN_ = /의뢰내용/;

const RW_INTAKE_CANONICAL_NAME_ = '사건의뢰서';

// [2026.09.18 버그수정] 세무사님 지적 — "의뢰서정비를 했는데도 왜 파일명에 증여신고·상속신고
// 같은 이름이 계속 보이나?" 실제 원인: work_seedCaseTemplateIfAny_(새 사건 생성 시 의뢰서템플릿
// 자동복사)는 위의 "OOO_의뢰내용.md" 패턴이 아니라 템플릿 파일명을 그대로("증여신고.md" 등)
// 복사해 넣는다 — 이건 이 관리 앱 전용의 더 최근 메커니즘이라 위 정규식이 애초에 이 경우를
// 고려하지 못했다. "의뢰서템플릿" 폴더에 실제로 있는(또는 접두어 도입 전 있었던) 파일명과
// 정확히 같은 이름의 사건 폴더 파일은 전부 의뢰서 원문으로 간주해 같은 방식으로 제외한다.
let rh_intakeTemplateBaseNamesCache_ = null;

function rh_getIntakeTemplateBaseNames_() {
  if (rh_intakeTemplateBaseNamesCache_) return rh_intakeTemplateBaseNamesCache_;
  const names = {};
  try {
    const folder = getCaseTemplateFolder_();
    if (folder) {
      const iter = folder.getFiles();
      while (iter.hasNext()) {
        const raw = iter.next().getName();
        const base = raw.replace(/\.[a-zA-Z0-9]+$/, '');
        names[base] = true;
        // "의뢰서_증여신고" 템플릿이 있으면, 접두어 도입 전에 이미 사건 폴더에 복사돼 있던
        // 옛 이름("증여신고") 사본도 같은 것으로 인식해야 한다.
        if (base.indexOf(CASE_TEMPLATE_NAME_PREFIX_) === 0) names[base.slice(CASE_TEMPLATE_NAME_PREFIX_.length)] = true;
      }
    }
  } catch (err) {
    // 템플릿 폴더 조회가 실패해도 나머지 판정(의뢰내용 패턴 등)은 그대로 동작해야 한다.
  }
  rh_intakeTemplateBaseNamesCache_ = names;
  return names;
}

function rh_isIntakeLikeFile_(name) {
  const n = String(name || '');
  if (RW_INTAKE_FILENAME_PATTERN_.test(n)) return true;
  const base = n.replace(/\.[a-zA-Z0-9]+$/, '');
  // [2026.11.27 사용자 관점 점검] 사건 의뢰서는 「의뢰서_」+세목·업무로 만들어진다 — 의뢰서템플릿 폴더에 같은 이름 틀이 없는 조합
  //  (상속·양도 세무조사, 사업 가족법인·가업승계, 불복 자금출처소명 …)도 보고서 「모아보기」에 초안으로 섞이지 않게
  if (base.indexOf(CASE_TEMPLATE_NAME_PREFIX_) === 0) return true;
  if (base === RW_INTAKE_CANONICAL_NAME_) return true;
  return !!rh_getIntakeTemplateBaseNames_()[base];
}

function rh_isReportFile_(name, mimeType) {
  if (rh_isIntakeLikeFile_(name)) return false;
  if (RH_REPORT_MIME_ALLOW_[mimeType]) return true;
  return RH_REPORT_EXT_RE_.test(name);
}

// 사건 폴더 하나를 하위폴더까지 전부 재귀적으로 훑어 보고서 형식 파일만 모은다. 폴더 깊이가
// 무한정 깊어질 일은 없는 구조(사건 폴더 안엔 몇 단계 하위폴더뿐)라 별도 깊이제한은 안 둔다.
// [2026.09.16 버그수정] kind에 folder.getName()을 그대로 넣고 화면(reporthub.html)에서
// "kind === '보고서'"로 발행 여부를 판단했는데, 그 사이 실제 폴더명이 '보고서'→'보고서_외부'로
// 바뀌면서(MY_SUBFOLDER_REPORT) 문자열이 어긋나 발행된 보고서도 전부 "초안"으로 잘못 표시되고
// 있었다 — 지금 시점의 실제 상수와 직접 비교한 published를 별도로 내려준다.
function rh_collectReportFilesInFolder_(folder, out, caseId, 고객명, 사건명) {
  const fIter = folder.getFiles();
  const folderName = folder.getName();
  while (fIter.hasNext()) {
    const f = fIter.next();
    if (!rh_isReportFile_(f.getName(), f.getMimeType())) continue;
    out.push({
      id: f.getId(), name: f.getName(), mimeType: f.getMimeType(),
      modifiedDate: f.getLastUpdated().getTime(), caseId: caseId, 고객명: 고객명, 사건명: 사건명,
      kind: folderName, published: reportIsCustomerVisible_(f.getName()) // [2026.11.14 보고서 한 폴더] 폴더 이름이 아니라 외부보고서 .html인가로
    });
  }
  const subIter = folder.getFolders();
  while (subIter.hasNext()) {
    const sf = subIter.next();
    if (caseIsFiledReturnFolder_(sf.getName())) continue; // 이미 낸 신고서 보관 폴더(보고서 아님)
    rh_collectReportFilesInFolder_(sf, out, caseId, 고객명, 사건명);
  }
}

// [2026.09.16 재설계] 모아보기를 열 때마다 사건 전체를 실시간으로 재스캔해(사건마다 드라이브
// 폴더를 하위폴더까지 재귀 탐색) 사건이 쌓일수록 매번 점점 느려지던 문제 — "_보고서인덱스"
// 폴더(총괄관리자 폴더 하위)에 미리 만들어둔 index.json을 읽기만 하는 방식으로 바꾼다.
// 인덱스 자체는 (1) 문서를 저장/발행할 때 그 건만 즉시 갱신되고(handleUploadFile의
// reportMeta 처리 참고), (2) 혹시 놓친 변경(수동 삭제 등)이 있어도 매일 밤(runNightlyChiefManager)
// 전체 재구성으로 스스로 바로잡는다. 총괄관리자 폴더가 아예 설정 안 돼 있거나 인덱스 파일이
// 아직 한 번도 안 만들어졌으면(최초 1회) 예전처럼 전체 스캔으로 채운다 — 그 결과가 그대로
// 인덱스로도 저장되므로 다음 호출부터는 빨라진다.
function rh_indexFolder_() {
  const chief = getChiefManagerFolder_();
  if (!chief) return null;
  return getOrCreateSubfolder_(chief, '_보고서인덱스');
}

function rh_loadReportIndex_() {
  const folder = rh_indexFolder_();
  if (!folder) return null;
  const raw = readFileIfExists_(folder, 'index.json');
  if (raw === null) return null;
  try { return JSON.parse(raw); } catch (err) { return null; }
}

function rh_saveReportIndex_(list) {
  const folder = rh_indexFolder_();
  if (!folder) return;
  writeFileOverwrite_(folder, 'index.json', JSON.stringify(list), 'application/json');
}

function rh_rebuildReportIndexFull_() {
  const sheet = work_getSheet_();
  const data = sheet.getDataRange().getValues();
  const col = work_colMap_(data[0]);
  const files = [];
  for (let i = 1; i < data.length; i++) {
    const caseId = data[i][col.id];
    const folderId = data[i][col.폴더ID];
    if (!caseId || !folderId) continue;
    let caseFolder;
    try { caseFolder = DriveApp.getFolderById(folderId); } catch (err) { continue; }
    rh_collectReportFilesInFolder_(caseFolder, files, caseId, data[i][col.고객명], data[i][col.사건명]);
  }
  rh_saveReportIndex_(files);
  return files;
}

function handleListAllReports(body) {
  // [2026.09.18] body.forceRebuild가 true면 캐시를 그냥 읽지 않고 사건 폴더 전체를 다시 훑는다 —
  // rh_isReportFile_/rh_isIntakeLikeFile_ 판정 로직 자체가 바뀐 직후처럼, 기존에 이미 캐시에
  // 잘못 들어간 항목(예: 의뢰서 원문인데 보고서로 잘못 분류된 옛 항목)을 다음 야간 재구성까지
  // 기다리지 않고 바로 걷어내야 할 때 쓴다.
  let files = (body && body.forceRebuild) ? null : rh_loadReportIndex_();
  if (files === null) files = rh_rebuildReportIndexFull_();
  files.sort(function (a, b) { return b.modifiedDate - a.modifiedDate; });
  return { files: files };
}

// 템플릿다듬기: 이미 매일 밤 도는 runTemplateReview_()의 결과 파일을 그대로 읽어 보여준다
// (새 점검 로직을 또 만들지 않고 기존 야간작업을 재사용) + "지금 다시 점검" 버튼용 즉시실행.
// [2026.10.13] 템플릿다듬기 화면 — 먼저 야간 규칙 통계(토큰 0, 개선후보 보고서 templates)를 보여 주고, 예전 AI 점검 결과가 있으면 그 아래에.
function tplStatsMarkdown_(tp) {
  if (!tp || tp.error) return '## 📚 템플릿 사용 통계(야간·토큰 0)\n\n아직 통계가 없습니다' + (tp && tp.error ? ' — ' + tp.error : '') + '.\n';
  var L = ['## 📚 템플릿 사용 통계(야간 자동·AI 미사용) — ' + tp.기간 + ' 사본 ' + tp.사본수 + '건', ''];
  (tp.템플릿별 || []).forEach(function (x) {
    if (!(x.공통추가제목 || []).length && !(x.늘빈칸 || []).length) return;
    L.push('### ' + x.종류 + ' · ' + x.템플릿 + ' (사본 ' + x.사본수 + '건)');
    if ((x.공통추가제목 || []).length) L.push('- 여러 사본에 공통으로 새로 생긴 제목(템플릿에 넣을 후보): ' + x.공통추가제목.join(', '));
    if ((x.늘빈칸 || []).length) L.push('- 거의 늘 비어 있는 칸(뺄 후보): ' + x.늘빈칸.join(', '));
    L.push('');
  });
  if ((tp.새문단후보 || []).length) L.push('### 새 쟁점 문단 후보(자주 나오는데 문단 라이브러리에 없음)', tp.새문단후보.map(function (x) { return x.낱말 + '(' + x.사본 + '건)'; }).join(', '), '');
  if ((tp.문단사용 || []).length) L.push('### 쟁점 문단 사용 횟수', tp.문단사용.map(function (x) { return x.문단.replace(/\.md$/, '') + ' ' + x.사용 + '회'; }).join(', '), '');
  L.push('_매주 웹 Claude Code 루틴이 이 통계로 템플릿 수정안(PR)을 올립니다 → 깃허브에서 승인(Merge) → 설정 › 운영·반영 탭 「운영 버전·오류 기록」 카드의 「수정 반영」 때 드라이브 템플릿 갱신(드라이브에서 직접 고친 파일은 덮지 않음)._');
  return L.join('\n');
}

function handleGetLatestTemplateReview(body) {
  var statsMd = '';
  try { var rep = getImprovementReport_().report; statsMd = tplStatsMarkdown_(rep && rep.templates) + (rep && rep.generatedAt ? '\n\n_통계 생성: ' + rep.generatedAt + '_' : ''); } catch (e) {}
  const chiefFolder = getChiefManagerFolder_();
  if (!chiefFolder) return { date: null, content: statsMd || '총괄관리자 폴더가 설정되어 있지 않습니다.' };
  const folder = getOrCreateSubfolder_(chiefFolder, '_템플릿점검');
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  for (let back = 0; back < 35; back++) {
    const d = new Date(Date.now() - back * 86400000);
    const dateStr = Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd');
    const content = readFileIfExists_(folder, '템플릿점검_' + dateStr + '.md');
    if (content) return { date: dateStr, content: (statsMd ? statsMd + '\n\n---\n\n## 예전 AI 점검 결과(유료, 버튼으로만 실행)\n\n' : '') + content };
  }
  return { date: null, content: statsMd || '아직 점검 결과가 없습니다 — "지금 다시 점검하기"를 눌러 새로 만들 수 있습니다.' };
}

// =========================================================
// work 모듈 — 작업관리(사건별 세부업무 트리 + 법정기한 자동계산 + 캘린더 연동) (2026.08 신규)
// 사건 1행 = Cases 시트 한 줄. 하위업무는 my_ 모듈의 체크리스트/제출상태와 같은 방식으로
// 한 셀에 JSON 트리(children 배열, 깊이 제한 없음)로 저장한다.
// =========================================================
const WORK_SHEET_ID = '1JtgBpcrlThAiYHU0m74wSxZmyZPxUtmSTspZzHycZX4';

const WORK_SHEET_CASES = 'Cases';

const WORK_HEADERS = ['id', '고객ID', '고객명', '사건명', '세목', '업무유형', '담당자', '의뢰일', '기준일', '법정일', '완료전법정일', '납세자', '상태', '개요', '하위업무', '생성일', '수정일', '처리방향', '처리대상', '작업일지', '법령예규판례', '증빙목록', 'my_report_id', '폴더ID', '세액계산결과', '사건개요'];

// 시트를 열고, 처음 만드는 거면 헤더까지 써준다. 이미 있는 시트인데 WORK_HEADERS에 새 컬럼이
// 추가된 상태(예: 고객ID 신규 도입)면, 기존 데이터는 그대로 두고 빠진 헤더만 뒤에 이어붙인다
// — work_colMap_이 이름으로 컬럼을 찾으므로 위치가 중간이 아니어도 문제없다.
function work_getSheet_() {
  const ss = SpreadsheetApp.openById(WORK_SHEET_ID);
  let sheet = ss.getSheetByName(WORK_SHEET_CASES);
  if (!sheet) {
    sheet = ss.insertSheet(WORK_SHEET_CASES);
    sheet.appendRow(WORK_HEADERS);
    return sheet;
  }
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const missing = WORK_HEADERS.filter(function (h) { return existingHeaders.indexOf(h) === -1; });
  if (missing.length > 0) {
    sheet.getRange(1, existingHeaders.length + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function work_colMap_(headers) {
  const map = {};
  WORK_HEADERS.forEach(function (name) { map[name] = headers.indexOf(name); });
  return map;
}

// [2026-12-02] 관청 서식(서식표) 이름 — 화면 mdrender.html NX_SFORMS_와 같은 목록(양식 = 보고서템플릿의 같은 이름 .md)
const REPORT_SFORM_LABELS_ = ['증여세과세표준신고서', '상속세과세표준신고서', '양도소득세과세표준신고서', '과세전적부심사청구서', '과세전적부심사청구서(국세청장)', '이의신청서', '심사청구서', '조세심판청구서', '대리인선임변경해임서', '지방세과세전적부심사청구서', '지방세이의신청서', '지방세심판청구서', '결정경정청구서', '지방세경정청구서', '사전증여재산확인신청서', '안심상속위임장', '상속인금융거래조회위임장', '사업자등록위임장(법인)', '사업자등록위임장(개인)', '사업자등록신청내용확인서', '해명자료_상속증여', '해명자료_양도', '해명자료_소득', '해명자료_부가', '해명자료_법인', '국세증명발급위임장', '일반위임장', '기한연장승인신청서', '가산세감면등신청서', '납부기한등연장신청서', '납부고지유예신청서', '연부연납허가신청서', '물납신청서', '양도소득세분할납부신청서', '상속인대표자신고서', '납세관리인신고서', '송달장소신고서', '국세환급금신청서', '계좌개설신고서', '국세환급금충당청구서', '국세환급금양도요구서', '물납재산환급신청서', '주택가격평가신청서', '토지가격평가신청서', '명의신탁주식실제소유자확인신청서', '양도신고확인서발급신청서', '비거주자양도소득세확인신청서', '세무조사연기신청서', '권리보호심의요청서', '권리보호요청서', '조기결정신청서', '납세자보호위원회의견진술신청서', '의견진술신청서', '항변서', '심사청구취하서', '심사심판참가신청서', '심사심판결정경정신청서', '고충민원신청서', '정보공개청구서', '정보공개위임장', '사업자등록정정신고서', '휴업폐업신고서', '법인설립신고및사업자등록신청서', '사업자등록신청서(개인)', '간이과세적용포기신고서', '사업자단위과세등록신청서', '사업자단위과세포기신고서', '주사업장총괄납부신청포기신고서', '보수견적서', '상담확인서', '개인정보수집이용동의서', '홈택스수임동의안내문', '자료요청서', '자료수령증', '사실확인서', '업무범위변경합의서', '보수청구서', '업무완료확인서', '자료반환확인서', '수임해지통지서', '주식양도양수계약서', '사업포괄양수도계약서', '현물출자계약서', '금전소비대차계약서', '증여계약서', '상속재산분할협의서', '주주총회의사록', '정관주식회사', '정관유한회사', '정관사단법인', '정관재단법인', '주식인수증', '발기인총회의사록', '창립총회의사록', '이사회의사록', '신주발행이사회의사록', '자본감소주주총회의사록', '이익배당주주총회의사록', '자기주식취득주주총회의사록', '임원변경주주총회의사록', '사업용계좌신고서', '원천징수세액반기별납부승인신청서', '법인세신고기한연장신청서', '법인으로보는단체승인신청서', '법인으로보는단체대표자선임신고서', '기부금영수증', '기부금영수증발급합계표', '사업장(적용)신고서', '자격취득신고서', '자격상실신고서', '기준소득월액보수월액변경신청서', '피부양자자격신고서', '직장가입자보수총액통보서', '고용산재보수총액신고서', '고용보험료지원신청서', '표준근로계약서(기간의정함없음)', '표준근로계약서(기간의정함있음)', '연소근로자표준근로계약서', '건설일용근로자표준근로계약서', '단시간근로자표준근로계약서', '임금명세서', '기장기본사항면담표', 'CMS자동이체동의서', '기장인수인계점검표', '자료제출안내문', '민원증명발급요청서', '신고결과안내문', '월간기장보고서', '결산보고서', '기장료변경안내', '동업계약서', '주주명부', '임원보수규정', '임원퇴직금지급규정', '가지급금정리약정서', '법인설립운영자문수임계약서', '법무사연계의뢰서', '단체결산보고서', '회계감사대응자료목록', '비영리법인설립허가신청서', '해산결의주주총회의사록', '청산종결주주총회의사록', '공익법인출연재산보고서', '공익법인결산서류공시', '공익법인등추천신청서', '1세대1주택과세특례(인구감소지역주택·준공후미분양주택취득자)신고서', '1세대3주택이상자의장기임대주택등일반세율적용신청서', '개발제한구역지정에따른매수대상토지등에대한세액감면신청서', '경영회생지원을위한농지매매등에대한양도소득세환급신청서', '공익사업용토지등에대한세액감면신청서', '과세이연신청서', '구조조정대상부동산등세액감면신청서', '국외전출자국내주식등보유현황신고서', '국외전출자납부유예신청서', '국외전출자양도소득세세액공제신청서등', '농어촌주택등취득자에대한과세특례신고서', '농어촌주택소유자1세대1주택특례적용신고서', '대주주신고서', '무주택세대소유나지의비사업용토지제외신청서', '미분양주택과세특례적용신고서', '벤처기업(물류기업)주식교환등주식양도차익과세이연신청서', '벤처기업등주식교환ㆍ현물출자주식양도차익과세이연신청서', '벤처기업복수의결권주식취득에따른양도차익과세이연신청서', '벤처기업재투자주식양도차익과세이연신청서등', '보상채권만기보유특약체결자의보상명세서등', '부동산매각의뢰신청서', '비거주자유가증권양도소득신고서', '비거주자유가증권양도소득정산신고서', '사업전환(예정)명세서', '사업전환완료보고서', '상생임대주택에대한특례적용신고서', '신축주택취득신고서', '양도소득세간편신고서(소명자료제출서)(예정신고·확정신고·기한후신고·소명자료제출서)', '양도소득세물납신청서', '양도소득세특례세율적용신청서', '연금계좌납입에대한양도소득세세액공제신청서', '이월과세적용신청서', '장기일반민간임대주택등에대한과세특례적용신청서', '장기임대주택에대한과세특례적용신청서', '장기임대주택에대한양도소득세액감면신청서', '장기저당담보주택에대한특례적용신고서', '조합원입주권또는분양권소유자1세대1주택특례적용신고서', '주식거래내역서', '주식등양도소득세간편신고서(소명자료제출서)(예정신고·확정신고·기한후신고·소명자료제출서)', '주택임대사업자의거주주택1세대1주택특례적용신고서', '주택임대신고서', '주택차액등연금계좌납입신청서(주택차액납입용·연금부동산양도차액납입용)', '질병등으로인한농지의비사업용토지제외신청서', '천재ㆍ지변등으로인한농지의비사업용토지제외신청서', '축산기간및폐업확인서', '해외부동산취득ㆍ보유ㆍ투자운용(임대)및처분명세서', '현물출자과세특례신청서', '현물출자과세특례신청서(조특)', '현물출자등에대한세액감면(면제)신청서', '현물출자명세서', '현물출자명세서(조특)', '가업승계주식등증여세과세특례적용신청서', '가업승계증여세과세특례추징사유신고및자진납부계산서', '가업승계증여세납부유예신청서', '납부유예사후관리추징사유신고및자진납부계산서', '영농자녀증여농지등의세액감면신청서', '영농자녀증여세감면위반사유신고및자진납부계산서', '증여세과세표준신고및자진납부계산서(창업자금및가업승계주식등특례세율적용증여재산신고용)', '증여세과세표준신고및자진납부계산서(초과배당에따른이익의증여재산신고용)', '증여세과세표준신고및자진납부계산서(특수관계법인과의거래를통한증여의제이익신고용)', '증여세과세표준신고및자진납부계산서(특수관계법인으로부터제공받은사업기회로발생한증여의제이익신고용)', '증여세과세표준신고및자진납부계산서(특정법인과의거래를통한증여의제이익신고용)', '창업자금(특례신청서·사용내역서)', '창업자금증여세과세특례위반사유신고및자진납부계산서', '가업상속공제신고서', '가업상속납부유예신청서', '금융재산상속공제신고서', '동거주택상속공제신고서', '문화재등상속세물납(철회)신청서', '물납재산재평가신청서', '배우자상속재산미분할신고서', '영농상속공제신고서', '임신사실확인서', '장애인증명서', '징수유예국가지정문화재등(보유현황명세서·양도거래신고서)', '과세표준수정신고서및추가자진납부계산서', '납세지변경신고서', '납세지신고서', '납세지지정신청서', '상속세(증여세)과세표준및세액의결정(경정)청구서', '외국납부세액공제신청서(상속세·증여세)', '외국납부세액공제신청서등', '재해손실공제신고서(상속세·증여세)', '1세대1주택자보유기간계산특례(변경)신청서', '1세대1주택자판단시주택수산정제외(변경)신청서', '공공건설ㆍ매입임대주택의부속토지합산배제(변동)신고서', '공항소음대책지역매수청구주택합산배제(변동)신고서', '기숙사합산배제(변동)신고서', '기업구조조정부동산투자회사소유미분양주택합산배제(변동)신고서', '노인복지주택합산배제(변동)신고서', '등록문화유산주택합산배제(변동)신고서', '법인주택분종합부동산세일반누진세율적용(변경)신고서등', '별도합산토지분과세대상물건명세서', '사원용주택합산배제(변동)신고서', '세부담상한초과세액계산명세서등', '세율적용시주택수산정제외(변경)신청서', '송전설비주변매수청구주택합산배제(변동)신고서', '시공자대물변제미분양주택합산배제(변동)신고서', '어린이집용주택합산배제(변동)신고서', '의견조회서', '의견회신서', '임대주택합산배제(변동)신고서', '임대주택합산배제(변동)신고서(종부)', '장기민간임대주택의부속토지합산배제(변동)신고서', '재산세변동분종합부동산세조정자료(주택)통보명세서(조정전·조정후)등', '재산세부과자료(주택)통보명세서등', '전통사찰보존지내주택의부속토지합산배제(변동)신고서', '정기분종합부동산세과세자료(종합합산토지)통보명세서등', '정기분종합부동산세과세자료(주택)통보명세서', '정부출연연구기관보유주택합산배제(변동)신고서', '조사원증(종부)', '종합부동산세공동명의1주택자특례(변경)신청서', '종합부동산세분납신청서', '종합부동산세신고서(정기신고·수정신고·경정청구)등', '종합합산토지분과세대상물건명세서', '주택건설사업목적멸실예정주택합산배제(변동)신고서', '주택건설사업자미분양주택합산배제(변동)신고서', '주택도시기금등이출자한부동산투자회사의재매입권리부여주택합산배제(변동)신고서', '주택분과세대상물건명세서', '주택분종합부동산세액납부유예(허가·불허가)통지', '주택분종합부동산세액납부유예신청서', '주택분종합부동산세액납부유예허가취소통지', '준공후미분양주택확인날인(종부)', '준공후미분양주택확인대장(종부)', '지분적립형분양주택합산배제(변동)신고서', '토지임대부분양주택의부속토지등주택의합산배제(변동)신고서', '합산배제임대주택멸실ㆍ리모델링에따른임대기간합산신고서', '(일반·간이)과세전환시의재고품등신고서', '간이과세자부가가치세(예정신고서·신고서·기한후과세표준신고서)', '간이과세자부가가치세간편신고서(부동산임대사업자용)등', '간이과세자부가가치세간편신고서(부동산임대업종외사업자용)등', '거래사실확인신청서(매입자발행세금계산서발급용)', '건물관리명세서', '건물등감가상각자산취득명세서', '공제받지못할매입세액명세서', '과세사업전환감가상각자산신고서', '내국신용장ㆍ구매확인서전자발급명세서', '다단계판매원(등록ㆍ폐업)현황신고서', '대손세액공제(변제)신고서(갑·을·병)', '동물진료용역매출대장', '동물진료용역매출명세서', '매입자발행세금계산서', '매입자발행세금계산서합계표', '매입처별세금계산서합계표', '매출처별세금계산서합계표', '면세(포기·적용)신고서', '법인합병신고서', '법정대리인동의서', '부가가치세대리납부신고서', '부가가치세대리납부신고서(사업양수자용)', '부동산임대공급가액명세서', '사업양도신고서', '사업자단위과세의사업장별부가가치세과세표준및납부세액(환급세액)신고명세서', '사업자등록증등', '사업장별부가가치세과세표준및납부세액(환급세액)신고명세서', '사업장현황명세서', '세금계산서', '수정수입세금계산서발급신청서', '수출실적명세서', '신용카드매출전표등발행금액집계표', '신용카드매출전표등수령명세서(갑·을)', '영세율매출명세서', '영세율첨부서류제출명세서', '월별거래명세(게시판을이용한판매중개자료)(갑·을)', '월별거래명세(결제대금예치자료)(갑·을)', '월별거래명세(결제대행자료)(갑·을)', '월별거래명세(소액외환송금자료)(갑·을)', '월별거래명세(판매대행자료)(갑·을)', '의제매입세액공제신고서', '일반과세자부가가치세(예정·확정·기한후과세표준·영세율등조기환급)신고서', '임시사업장개설신고서', '임시사업장폐쇄신고서', '자금출처명세서', '재무구조개선계획서', '재화의수입에대한부가가치세납부유예요건확인(요청)서', '재화의수입에대한부가가치세납부유예적용신청서', '전자세금계산서발급세액공제신고서', '전자적용역거래명세서', '전자화폐결제명세서', '주사업장총괄납부변경신청서', '하치장설치신고서', '현금매출명세서', '(국내)파생상품거래명세서(금융투자업자제출용-연간)', '(국내)파생상품거래명세서(금융투자업자제출용)', '(국외)파생상품거래명세서(금융투자업자제출용-연간)', '(국외)파생상품거래명세서(금융투자업자제출용)', '(보험차익금·국고보조금)으로취득한자산에대한필요경비산입조정명세서', '1주택확인서', '간이지급명세서(근로소득)(지급자보관용·지급자제출용)등', '간편장부소득금액계산서등', '감면세액조정명세서', '거래사실확인신청서(매입자발행계산서발급용)', '거주자의사업소득지급명세서(발행자보고용)등', '결손금소급공제세액환급신청서', '경비등의송금명세서', '계산서', '공동사업자별분배명세서', '공동사업장등이동신고서', '공익단체추천서', '과목별소득금액조정명세서', '과세이연계좌신고서', '교육비납입증명서', '국고보조금사용계획서', '국내원천소득제한세율적용신청서(비거주자용)', '국외주식등거래명세서(금융투자업자제출용)', '국외투자기구신고서등', '국외특수관계인간주식양도가액검토서', '국채등(이자소득·양도소득)에대한비과세적용을위한경정청구서(비거주자용)', '국채및통화안정증권(이자소득·양도소득)에대한비과세신청서', '근무지(변동)신고서', '기부금명세서', '기부금모금액및활용실적명세서', '기부금조정명세서', '기업업무추진비조정명세서', '기장세액공제신청서', '납세조합영수증', '납입확인서', '내용연수신고서(승인ㆍ변경승인신청서)및감가상각방법신고서(감가상각방법변경신청서)', '노동조합회계공시결과확인서', '농어촌특별세과세대상감면세액합계표', '대부업자수입금액검토표', '대손충당금및대손금조정명세서', '대주주의주식등의거래명세서(금융투자업자제출용)', '대표신고자일괄신고동의서', '매입자발행계산서(공급자보관용·공급받는자보관용)', '매입자발행계산서합계표(갑·을)', '매출처별계산서합계표등', '방과후학교수업용도서구입증명서(학교외구입분)', '보정요구서', '보험금사용계획서', '보험료납입증명서(보장성보험·장애인전용보장성보험)', '부동산(주택제외)임대보증금등의총수입금액조정명세서', '비거주연예인등의용역제공소득지급명세서', '비과세사업소득(농어가부업ㆍ어로어업ㆍ양식어업소득)계산명세서등', '비과세사업소득(작물재배업소득)계산명세서', '비과세외국연예등법인에대한원천징수세액환급신청서', '사업소득세액연말정산신청(포기)서', '사업장제공자등의과세자료제출명세서(제출자보관용·제출자보고용)', '사업장현황신고서', '선급비용조정명세서', '성실납세방식적용의적격여부에대한소명안내', '세액공제액조정명세서', '소득구분계산서', '소득금액변동통지서', '소득금액조정합계표', '소득세원천징수세액조정신청서', '소득자별근로소득원천징수부등', '소득ㆍ세액공제신고서·근로소득자소득ㆍ세액공제신고서(소득에대한연말정산용)등', '손해배상청구소송결과통보서', '수익자명부변동상황명세서등', '수입명세서', '실손의료보험금지급결과통보서', '양도소득세물납결정상황통지서', '업무용승용차관련비용등명세서', '연금계좌이연퇴직소득현황명세서', '연금계좌이체명세서(가입자보관용·발행자보관용·접수자보관용)', '연금보험료등소득ㆍ세액공제확인서', '연금소득자소득ㆍ세액공제신고서', '연금수령개시및해지명세서', '연예인수입금액검토표', '영수증수취명세서', '외국인근로소득세액감면신청서', '외국항행사업소득세액감면신청서', '외화평가차손익조정명세서', '원천징수세액반기별납부승인통지서', '원천징수이행상황신고서등', '원천징수특례사전승인신청서', '원천징수특례적용을위한경정청구서', '유보소득조정명세서', '의료비부담명세서', '의료비인출신청서', '의료비지급명세서', '의료업자수입금액검토표(일반병의원ㆍ한의원공통)', '이자에대한원천징수부등', '이자ㆍ배당소득지급명세서등', '일시퇴거자동거가족상황표', '일인별수입금액명세서', '임대주택명세서', '장기주택저당차입금이자상환증명서', '장기채권분리과세철회신청서', '장기채권이자소득분리과세신청서', '장애인증명서(소득)', '재고자산등평가방법(변경)신고서', '재고자산평가조정명세서', '재해손실세액공제신청서', '적격외국금융회사등승인신청서및승인서', '전자계산서발급세액공제신고서', '제세공과금조정명세서', '제한세율적용을위한경정청구서', '조사원증', '조세조약상비과세ㆍ면제적용을위한경정청구서', '조세조약에따른(소득세·법인세)비과세ㆍ면제신청서(이자소득·배당소득·사용료소득·인적용역소득·기타소득)등', '조정계산서', '조정반(지정·변경지정)신청서', '조정반(지정서·변경지정서)', '종교인소득세액연말정산신청(포기)서', '종합소득세과세표준등결정(경정)통지', '종합소득세ㆍ농어촌특별세과세표준확정신고및납부계산서등', '주식등의거래명세서(금융투자업자제출용)', '주식매수선택권등거래명세서', '주요경비지출명세서', '주택담보노후연금이자비용증명서', '주택임대사업자수입금액검토표', '주택자금상환등증명서', '준공후미분양주택확인날인', '준공후미분양주택확인대장', '중간예납추계액신고서', '지급이자조정명세서', '채권등매출확인서', '총수입금액조정명세서등', '최저한세조정계산서', '추가납부세액계산서', '추계소득금액계산서', '토지등매매차익예정신고서및납부계산서등', '퇴직급여충당금조정명세서', '퇴직소득세과세표준확정신고및정산계산서', '퇴직소득원천징수영수증·지급명세서(소득자보관용·발행자보관용·발행자보고용)등', '퇴직연금부담금조정명세서', '특별비용조정명세서', '특별재난지역자원봉사용역등에대한기부금확인서', '파견근로자근로계약명세서', '파견외국법인에대한원천징수세액환급신청서', '폐업·부도기업원천징수세액환급금지급신청서', '표준손익계산서', '표준원가명세서', '표준재무상태표', '표준합계잔액시산표', '피상속인의소득금액에대한상속인별소득세과세표준및세액통지서', '학원사업자수입금액검토표', '(국고보조금등·공사부담금·보험차익)상당액손금산입조정명세서', '(국고보조금등·공사부담금)사용계획서', '(기능통화·해외사업장)과세표준계산방법신고(변경신청)서', '(연결법인·연결집단)최저한세조정계산서', '(재고자산)(유가증권)평가조정명세서', '(책임준비금·비상위험준비금·해약환급금준비금)명세서', '(화폐성외화자산등·특별계정·환매금지형집합투자기구보유자산·특별계정평가방법변경신고서)평가방법신고서', '가산세액계산서', '가상자산거래명세서(가상자산사업자제출용-분기별)', '가상자산거래집계표(가상자산사업자제출용-연간)', '가지급금등의인정이자조정명세서(갑)등', '각연결사업연도의소득에대한법인세과세표준및세액신고서', '간접투자회사등의외국납부세액환급금납부계산서', '감가상각방법신고서등', '건설자금이자조정명세서', '경비등의송금명세서(법인)', '고유목적사업준비금조정명세서(갑·을)', '공익법인등의무이행준수서약서', '공익법인등추천서', '공제감면세액및추가납부세액합계표(갑·을)등', '국내사업장이없는외국법인의인적용역소득신고서', '국내원천소득제한세율적용신청서(외국법인용)', '국외특수관계인간주식양도가액검토서(법인)', '국제선박양도차익의손금산입조정명세서', '국채등(이자소득·양도소득)에대한비과세적용을위한경정청구서(외국법인용)', '국채및통화안정증권(이자소득·양도소득)에대한비과세신청서(외국법인용)', '기부금명세서(법인)', '기부금영수증(법인)', '기부금영수증발급합계표(법인)', '기부금조정명세서(법인)', '기부자별발급명세서', '기업업무추진비조정명세서(갑·을)', '납세지(변경)신고서', '농어촌특별세과세대상감면세액합계표(법인)', '농어촌특별세과세표준및세액신고서', '농어촌특별세과세표준및세액조정계산서', '대손충당금및대손금조정명세서(법인)', '대차거래채권매매거래원천세액환급신청서', '대차거래채권확인서', '동업기업과세특례적용및동업자과세여부확인서', '물적분할과세특례신청서', '미환류소득에대한법인세신고서', '법인과세신탁재산의수탁자변경신고서', '법인명ㆍ소재지및대표자변경신고서', '법인세과세표준및세액신고서', '법인세과세표준및세액조정계산서등', '법인세중간예납신고납부계산서', '법인세ㆍ농어촌특별세과세표준(조정계산)및세액신고서(이자소득만있는비영리법인신고용)등', '보정요구서(법인)', '보조금등수취명세서', '보험차익사용계획서', '분할과세특례신청서', '비과세소득명세서', '비영리내국법인의양도소득과세표준예정신고서등', '비영리법인의수익사업개시신고서(사업자등록증발급신청서)', '비영리법인의수익사업수입명세서(배당ㆍ주식처분익및유형자산처분익만있는비영리법인신고용)', '사실과다른회계처리로인하여과다납부한금액의세액공제명세서', '사업연도변경신고서', '성실신고확인서등', '소급공제법인세액환급신청서', '소득공제신청서등', '소득공제조정명세서', '소득구분계산서(법인)', '소득금액조정합계표등', '소득자료(인정상여·인정배당·기타소득)명세서등', '수입금액조정명세서', '수입배당금액명세서', '신탁재산에대한원천징수세액확인서', '실질귀속자특례국외투자기구신고서', '업무무관부동산등에관련한차입금이자조정명세서', '업무용승용차관련비용명세서', '연간기부금모금액및활용실적명세서', '연결(모ㆍ자)법인별기본사항및법인세신고서', '연결납세방식적용신청서등', '연결납세방식포기신고서', '연결법인가산세액계산서(갑·을)', '연결법인간이연대상자산양도소득조정명세서', '연결법인간이연대상자산양도손실조정명세서', '연결법인간출자현황신고서및연결법인간거래명세서', '연결법인기부금조정명세서(갑·을)', '연결법인기업업무추진비조정명세서(갑·을)', '연결법인농어촌특별세과세표준및세액신고서', '연결법인농어촌특별세과세표준및세액조정계산서(연결법인별)', '연결법인농어촌특별세과세표준및세액조정계산서(연결집단)', '연결법인법인세중간예납신고납부계산서', '연결법인변경신고서', '연결법인별법인세과세표준및세액조정계산서', '연결법인소득구분계산서', '연결법인수입배당금액조정명세서(갑)등', '연결법인이월결손금등명세서', '연결법인중소기업등기준검토표(연결집단용)', '연결법인채권에대한대손충당금상당액조정명세서', '연결소득금액조정명세서', '연결집단법인세과세표준및세액조정계산서', '외국법인연락사무소현황명세서', '외국법인유가증권양도소득신고서', '외국법인유가증권양도소득정산신고서', '외국법인증여소득신고서', '외국자회사수입배당금액명세서', '외화자산등평가차손익조정명세서(갑)등', '원천납부세액명세서(갑·을)', '원천징수세액본점일괄납부신고서', '유형자산감가상각비(정률법)등', '익금불산입조정명세서', '임대보증금등의간주익금조정명세서', '자본금과적립금조정명세서(갑·을·병)', '자산교환명세서', '자산교환에따른양도차익의손금산입조정명세서', '자산의양도차익에관한명세서(갑)등', '자산조정계정명세서(갑)등', '재고자산등평가방법신고(변경신고)서등', '재고자산평가차익익금불산입신청서', '재해손실세액공제신청서(법인)', '전문모금기관요건충족여부등점검결과통보서', '전환이익익금불산입신청서', '제한세율적용을위한경정청구서(법인)', '조사원증(법인)', '조세조약상비과세ㆍ면제적용을위한경정청구서(법인)', '조정반(지정·변경지정)신청서(법인)', '조정반(지정서·변경지정서)(법인)', '조정후수입금액명세서', '주식등변동상황명세서등', '주요계정명세서(갑)등', '주주등의명세서', '중소기업등기준검토표', '지점유보소득금액계산서', '지출증명서류합계표(일반법인·금융ㆍ보험ㆍ증권업법인)', '청산소득에대한법인세과세표준및세액신고서등', '총지출금액계산서', '최저한세조정계산서(법인)', '퇴직급여충당금조정명세서(법인)', '퇴직연금부담금조정명세서(법인)', '특별비용조정명세서(법인)', '특수관계인간거래명세서(갑)(매출및매입거래등)등', '표준손익계산서(일반법인용)등', '표준재무상태표(일반법인용)등', '피합병법인으로부터양도받은자산및연결취득자법인의자산처분손실조정명세서', '합병과세특례신청서', '해외한국학교요건충족여부등점검결과통보서', '현물출자과세특례신청서(법인)', '환매조건부채권매매거래원천세액환급신청서', '환매조건부채권매매거래확인서'];

const REPORT_KINDS_ = [
  { code: 'review', label: '종합검토서', use: '내부', detail: '선택' },
  { code: 'review_specific', label: '개별검토서', use: '내부', detail: '필수' },
  { code: 'advisory', label: '자문보고서', use: '외부', detail: '선택' },
  { code: 'filing', label: '신고보고서', use: '외부', detail: '선택' },
  { code: 'progress', label: '진행보고서', use: '외부', detail: '선택' },
  { code: 'summary', label: '요약보고서', use: '외부', detail: '선택' },
  { code: 'reference', label: '검토조서', use: '외부', detail: '선택' },
  { code: 'appeal_petition', label: '불복청구서', use: '외부', detail: '선택' },
  { code: 'audit_opinion', label: '조사의견서', use: '외부', detail: '선택' }, // [2026-11-27 목적점검 3차 4절 ⑥ — 세무사님 "권장대로 하자"] 세무조사 중 조사반에 내는 의견서
  { code: 'explanation', label: '소명서', use: '외부', detail: '선택' }, // 해명자료·자금출처 소명 요구에 답하는 문서
  { code: 'refund_claim', label: '경정청구서', use: '외부', detail: '선택' }, // 국세기본법 §45의2 경정청구 이유서
  { code: 'translation', label: '번역서', use: '외부', detail: '선택' },
  // [2026-11-27] 세무조사 위임장·위임해지 — 조사사무처리규정 별지 제13호·제13-1호(Poa.js가 칸을 채워 만듦, 화면이 규정서식 모양으로 그림). 세무서 제출용
  { code: 'poa', label: '위임장', use: '외부', detail: '선택' },
  { code: 'poa_revoke', label: '위임해지', use: '외부', detail: '선택' },
  // [2026-12-01] 수임계약서 — 사무소와 고객이 맺는 업무 위임 계약서(양식 하나 + 업무 넷, 세부명칭 = 업무 이름). 고객과 2통 작성
  { code: 'contract', label: '수임계약서', use: '외부', detail: '선택' },
  // [2026-12-02] 세무사님 「업무별 수임계약서와 제안서 서식을 모두 만들라」 / 「업무별 위임장은 관련규정상 조금씩 다를 수 있으므로 각각 확인해야 한다」 → 「권장대로 만들고 커푸배하라」
  //  용역제안서(수임 전 제안서 — 업무 묶음은 수임계약서와 같음) · 관청 서식(서식표 — 불복·경정 청구서, 상속 조회 위임장, 사업자등록 위임장란, 해명자료 등. 이름 = 서식 이름 그대로)
  { code: 'proposal', label: '용역제안서', use: '외부', detail: '선택' }
].concat(REPORT_SFORM_LABELS_.map(function (l) { return { code: 'sform', label: l, use: '외부', detail: '선택' }; }));

// 종류 찾기 — 코드('review')·명칭('종합검토서')·파일 이름('개별검토서_자경감면.md') 무엇을 줘도 된다. 파일 이름은 정식 이름일 때만 알아본다.
function reportKindOf_(x) {
  const s = String(x || '').trim(); if (!s) return null;
  const byCode = REPORT_KINDS_.filter(function (k) { return k.code === s || k.label === s; })[0];
  if (byCode) return byCode;
  const base = s.replace(/\.(md|html?|htm|txt|pdf|gdoc|docx)$/i, '');
  return REPORT_KINDS_.filter(function (k) { return base === k.label || base.indexOf(k.label + '_') === 0; })[0] || null;
}

// 고객 창구에 보여도 되나 — 외부보고서 정식 이름의 .html 발행본만(종합·개별검토서는 .html이 있어도 안 보임)
function reportIsCustomerVisible_(name) {
  const n = String(name || '');
  if (!/\.html?$/i.test(n)) return false;
  const k = reportKindOf_(n);
  return !!(k && k.use === '외부');
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function caseIsFiledReturnFolder_(name) { return /^\s*양도\s*코리아\s*$/.test(String(name || '')); }

// ============================================================
// [2026.10.09] 개선 후보 보고서 — 세무사님 지시: "사용하면서 고치는 작업"을 자동(주1회)·수동 모두로.
// ① 수집·정리는 job이 매일 밤(토큰 0): 오류기록·유료AI 질문기록·자가점검·화면 속도를 7일치 모아 같은 것끼리 묶고 횟수를 센다.
// ② 대시보드 "야간 자동작업"·설정 › 운영·반영 탭 「운영 버전·오류 기록」 카드에 "개선 후보 N건"으로 보인다.
// ③④ 분석·수정은 Claude Code(세무사님 PC, 구독요금): 매주 월요일 예약작업이 이 보고서를 읽어 수정안을 준비하고,
//    세무사님이 "진행"하면 고쳐서 실제 확인 후 반영한다(운영 반영 전 사람 확인 — 자동 수정은 하지 않음).
//    수동은 언제든 Claude Code에게 "개선 후보 처리해줘". 읽는 도구: NETAX_Job/tools/improve-report.js
//    [갱신] 실제 운영 흐름은 웹 Claude Code 루틴(trig_01K6EHE36YV1H7sAUsNzguY3, 매주 월 08시) → 깃허브 PR → 승인 → 「수정 반영」(gh_deployApply_).
// 시험 중 생긴 기록("[점검 중", "zz_", "[시험]")은 빼고 센다.
// ============================================================
const IMPROVE_REPORT_NAME_ = '_개선후보.json';

function improve_reportFile_() {
  const folder = ai_convFolder_();
  const it = folder.getFilesByName(IMPROVE_REPORT_NAME_);
  return it.hasNext() ? it.next() : folder.createFile(IMPROVE_REPORT_NAME_, '{}', 'application/json');
}

function getImprovementReport_() {
  let report = null;
  try { report = JSON.parse(improve_reportFile_().getBlob().getDataAsString('UTF-8') || 'null'); } catch (e) { report = null; }
  if (report && !report.generatedAt) report = null;
  return { success: true, report: report };
}
