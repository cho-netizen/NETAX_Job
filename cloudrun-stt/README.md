# 상담·통화 녹음 받아쓰기 (다-1)

지금 상태: **구글 서버 올림**(2026-12-31, 판 v1). 진짜 녹음으로 돌린 적은 아직 없다.

녹음 화면 → job 서버가 원본을 드라이브에 저장 → 시작 문(`netax-stt-kick`)을 부름 → 받아쓰기 작업(`netax-stt`)이 할 일을 받아 받아쓰고 구간마다 돌려줌 → job 서버가 요약해 사건 폴더에 「상담내용」 저장.

- 고객이 녹음에 동의했다는 표시가 있는 것만 받아쓴다. 없으면 원본만 저장한다.
- 소리와 글은 사무소 구글 안에만 있다. 요약할 때만 번호를 가린 글을 Claude로 보낸다. 가림은 숫자 모양만 잡으므로 이름과, 말로 읽은 번호(공일공…)는 가려지지 않는다.
- 받아쓰기 계정에는 그 녹음 파일 하나만 「보기」로 열고, 끝나면 거둔다.
- 말한 사람은 구분하지 못한다(Whisper에 없는 기능).

## 떼어 쓰는 부분: 소리 파일 → 시각 붙은 글 (`core.js`)

    transcribe({ file, lang:'ko', talk:true, parts, segSec:600, onLength(초), onPart(구간) })

- 입력: `file` 소리 파일 길(ffmpeg가 읽는 모양). `talk` true=상담(방송 끝말을 [불명확]으로), false=대본(그대로). `parts`=이미 끝난 구간(이어 할 때). 콜백이 false를 돌려주면 멈춘다.
- 출력: `{ ok, stopped, lang, model, durationSec, segments:[{ start, end, text, unclear }], dropped:{ silence, repeat } }`. 시각은 파일 처음부터의 초.
- 혼자 돌리기: `node core.js 소리파일 결과.json [script]`

## 준비와 배포 (세무사님 말씀이 있을 때만, 저장소 루트에서)

순서: ① job 서버 코드 반영 → ② 아래 1~5 → ③ 6(켜기). 6을 하기 전에는 지금과 똑같이 움직인다. 1은 한 번만.

1. 저장소와 계정

       gcloud artifacts repositories create netax-stt --repository-format=docker --location=asia-northeast3 --project=netax-job
       gcloud iam service-accounts create nex-stt --display-name="녹음 받아쓰기" --project=netax-job
       gcloud iam service-accounts create nex-stt-kick --display-name="받아쓰기 시작 문" --project=netax-job

   두 계정에 프로젝트 권한은 주지 않는다. 드라이브 API(`drive.googleapis.com`)와 Cloud Run API(`run.googleapis.com`)가 켜져 있어야 한다([확인 필요] 이 PC의 구글 로그인이 풀려 있어 지금 상태를 못 봄).

2. 이미지 만들기(이때 모델 574MB를 받는다)

       gcloud builds submit --config cloudrun-stt/cloudbuild.yaml --substitutions _V=v1 --project=netax-job cloudrun-stt

3. 받아쓰기 작업(`GAS_URL`은 지금 쓰는 job 서버 `/exec` 주소)

       gcloud run jobs deploy netax-stt --image asia-northeast3-docker.pkg.dev/netax-job/netax-stt/job:v1 --region asia-northeast3 --project=netax-job --service-account nex-stt@netax-job.iam.gserviceaccount.com --cpu 4 --memory 4Gi --tasks 1 --parallelism 1 --max-retries 1 --task-timeout 6h --set-env-vars GAS_URL=<job 서버 /exec 주소>

4. 시작 문

       gcloud run deploy netax-stt-kick --image asia-northeast3-docker.pkg.dev/netax-job/netax-stt/kick:v1 --region asia-northeast3 --project=netax-job --service-account nex-stt-kick@netax-job.iam.gserviceaccount.com --cpu 1 --memory 512Mi --concurrency 10 --timeout 60 --min-instances 0 --max-instances 1 --no-invoker-iam-check --set-env-vars JOB=projects/netax-job/locations/asia-northeast3/jobs/netax-stt

   문: 인증 없이 받기(--no-invoker-iam-check, 조직 정책 때문에 allow-unauthenticated는 안 됨). 서비스 안에서 구글 ID 토큰의 발급자·받는 이·이메일(cho@netax.kr)을 확인하고, 틀리면 401.

5. 시작 문이 그 작업 하나만 시작할 수 있게

       gcloud run jobs add-iam-policy-binding netax-stt --region asia-northeast3 --project=netax-job --member serviceAccount:nex-stt-kick@netax-job.iam.gserviceaccount.com --role roles/run.invoker

6. 켜기: 시작 문 주소는 `gs-backend/Consult.js` 기본값(`CONSULT_STT_URL_DEFAULT_`)에 적혀 있다. 다른 주소로 바꿀 때만 job 스크립트 속성 `CONSULT_STT_URL`

## 끄기와 되돌리기

- 끄기: 스크립트 속성 `CONSULT_STT` = `끄기`. 예전 길로 돌아간다(무료 제미니 열쇠면 원본만 저장).
- 앞 판으로: 3·4의 이미지 끝을 앞 판 이름으로 바꿔 다시 올린다.
- 없애기: `gcloud run jobs delete netax-stt`, `gcloud run services delete netax-stt-kick`(둘 다 `--region asia-northeast3 --project=netax-job`).

## 비용 (2026-12-30 공식 가격표, 1달러 1,400원은 어림)

- 작업 서울 단가: CPU 1개 1초 $0.0000216, 메모리 1GiB 1초 $0.0000024. 4개·4GiB면 1시간 돌 때 약 $0.35(약 480원).
- 무료 몫: 월 24만 CPU초·45만 GiB초이지만 싼 지역 값으로 쳐서 깎아 주므로 **서울에서는 CPU 약 20만 초**. 청구 계정 전체가 함께 쓴다.
- 상한: 녹음 15시간 또는 돈 시간 45,000초(CPU 18만 초) 가운데 먼저 닿는 쪽에서 멈춘다. 다른 작업이 남은 몫을 넘지 않으면 받아쓰기는 0원.
- 15시간을 다 쓰려면 녹음 1시간을 50분 안에 처리해야 한다. **속도는 아직 안 재 봤다.** 느리면 15시간 전에 멈춘다.
- 따로 드는 것: 요약(Sonnet 5.6, 쓴 만큼), 이미지 보관(Artifact Registry), 이미지 만들기(Cloud Build). 뒤의 둘은 값을 확인하지 않음 [확인 필요].

## 올린 뒤 처음 볼 것

1. 지어낸 말로 녹음한 시험 파일 세 개(고객 녹음 아님)로 이름·금액·날짜를 원본과 맞대 본다.
2. 녹음 길이와 돈 시간을 견줘 속도를 적는다(서버 속성 `CONSULT_STT_USE_연월`의 `sec`·`run`).
3. [불명확]이 너무 많거나 적으면 작업 환경값 `P_LOW`(0.35)·`P_NUM`(0.6)을 바꾼다. 지금 값은 한국어로 재지 않은 어림이다.
4. 메모리 4GiB가 모자라면 8Gi로 올린다(이 모델의 메모리는 재지 않음).

## 출처

- 가격·무료 몫 https://cloud.google.com/run/pricing
- 작업 만들기·시간 한도·실행 권한 https://docs.cloud.google.com/run/docs/create-jobs , /configuring/task-timeout , /execute/jobs
- 받아쓰는 프로그램(MIT, v1.9.6) https://github.com/ggml-org/whisper.cpp
- 모델(MIT, large-v3-turbo q5_0, 574,041,195바이트) https://huggingface.co/ggerganov/whisper.cpp
- 말소리 고르기(MIT, silero v6.2.0, 885,098바이트) https://huggingface.co/ggml-org/whisper-vad

시험: `node tools/consult-stt-check.js`(ffmpeg·Whisper·구글·Claude는 모두 가짜)
