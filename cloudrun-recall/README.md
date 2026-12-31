# 지난 상담 찾기 (다-2) — 구글 서버 올림(2026-12-31)

아래 명령은 2026-12-31에 실행했다(이미지 5cf6abe2). 다시 올릴 때도 이 차례로 한다.

## 하는 일
- 밤 작업(`index.js`): job 서버가 번호를 가려 준 새것·바뀐 것만 bge-m3로 숫자로 바꿔 돌려준다. 드라이브 권한 없음, 글을 남기지 않음.
- 서비스(`server.js`): 찾는 순간 물음 한 줄만 숫자로 바꾼다.
- 견주기·색인은 job 서버(`gs-backend/NexTalk.js` 「다-2」)와 드라이브 `_AI대화기록/_지난상담색인.json`. 색인과 고객 글이 Cloud Run에 머물지 않고, 지운 사건을 그 자리에서 거를 수 있어서 이렇게 나눴다.
- 넥스는 `job_lookup`의 `past_talk`로 부른다(새 도구 없음). 서비스가 없거나 무료 몫 90%에 닿으면 낱말로 찾고 그렇게 밝힌다.

## 모델
- [BAAI/bge-m3](https://huggingface.co/BAAI/bge-m3) MIT. 쓰는 것은 줄인 변환판 [Xenova/bge-m3](https://huggingface.co/Xenova/bge-m3) MIT, 569,694,530바이트 + 글자표 17,082,821바이트. BAAI 공식 변환판은 아니다.
- 내려받기는 구글 Cloud Build가 이미지를 지을 때 한 번 하고 지문(sha256)을 맞춰 본다. PC에는 받지 않는다.

## 배포 명령
job 서버 코드(gs-backend)를 먼저 올린다. `<태그>`는 git short sha, `<exec주소>`는 job 서버 웹앱 주소(…/exec).

```
gcloud iam service-accounts create nex-recall --display-name "nex-recall" --project netax-job
gcloud artifacts repositories create netax-nex-recall --repository-format docker --location asia-northeast3 --project netax-job
gcloud builds submit --config cloudbuild.yaml --substitutions _TAG=<태그> --project netax-job .
```
짓기 기록에서 `near`·`far`(뜻 가름)·`secPerChunk`(토막당 초)·`peakMB`(메모리)를 읽는다. `peakMB`가 3500을 넘으면 메모리를 8Gi로 올린다.

```
gcloud run deploy netax-nex-recall --image asia-northeast3-docker.pkg.dev/netax-job/netax-nex-recall/netax-nex-recall:<태그> --region asia-northeast3 --project netax-job --service-account nex-recall@netax-job.iam.gserviceaccount.com --cpu 2 --memory 4Gi --concurrency 1 --min-instances 0 --max-instances 1 --timeout 60 --no-invoker-iam-check --set-env-vars ALLOWED_EMAILS=cho@netax.kr,ID_AUDIENCE=638504746086-826uq73k9hj7ikingvmuub8o240ddfjt.apps.googleusercontent.com
```
주소는 `gs-backend/NexTalk.js` 기본값(`RCL_URL_DEFAULT_`)에 적혀 있다. 다른 주소로 바꿀 때만 스크립트 속성 `RECALL_URL`에 넣는다(끝의 `/` 없이).

```
gcloud run jobs deploy netax-nex-recall-index --image asia-northeast3-docker.pkg.dev/netax-job/netax-nex-recall/netax-nex-recall:<태그> --region asia-northeast3 --project netax-job --service-account nex-recall@netax-job.iam.gserviceaccount.com --cpu 2 --memory 4Gi --tasks 1 --max-retries 0 --task-timeout 3600 --command node --args index.js --set-env-vars GAS_URL=<exec주소>
gcloud run jobs execute netax-nex-recall-index --region asia-northeast3 --project netax-job --wait
```
첫 실행이 되는 것을 본 뒤 밤 예약(02:40)을 건다.

```
gcloud run jobs add-iam-policy-binding netax-nex-recall-index --region asia-northeast3 --project netax-job --member serviceAccount:nex-recall@netax-job.iam.gserviceaccount.com --role roles/run.invoker
gcloud scheduler jobs create http nex-recall-nightly --location asia-northeast3 --project netax-job --schedule "40 2 * * *" --time-zone Asia/Seoul --http-method POST --uri https://run.googleapis.com/v2/projects/netax-job/locations/asia-northeast3/jobs/netax-nex-recall-index:run --oauth-service-account-email nex-recall@netax-job.iam.gserviceaccount.com
```

## 비용·무료 몫 (모두 어림, 재지 않음)
| 일 | 한 달 양 | 무료 몫 |
|---|---|---|
| 밤 작업 | 3,600 CPU초(하루 최소 1분 × 2 CPU) + 녹음 15시간치 색인 약 2,100 = 약 6,000 | 작업 24만 초 |
| 물음 | 하루 30번 × 20초 × 2 CPU = 36,000 CPU초 | 요청형 18만 초(넥스 대화와 같은 칸) |
| 이미지 보관 | 1~1.5GB | 0.5GiB, 넘는 몫 월 약 $0.1 |
| 예약 1개 | | 결제 계정당 3개, 넘으면 월 $0.10 |

- 무료 몫 안이면 월 $0.1~0.2, 무료 몫을 다른 일이 다 쓴 달이라도 약 $2.
- 토막당 2초, 녹음 1시간 35토막으로 잡았다.
- **다-1 받아쓰기와 함께**: 색인은 작업 몫의 약 2.5~3.5%. 받아쓰기가 24만 초를 끝까지 쓰면 그만큼 넘친다. 받아쓰기 상한에서 1만 CPU초(약 40분치)를 비워 두면 함께 들어간다.
- **서울 단가**: 무료 몫은 1등급 지역 값으로 친 할인이고 서울은 2등급이라, 서울에서는 24만 초를 다 못 쓴다. 배율이 1.2~1.4배면 약 17만~20만 초. 서울 「작업」 단가는 공식 표에서 읽지 못함 [확인 필요].
- 출처: [Cloud Run](https://cloud.google.com/run/pricing) · [Scheduler](https://cloud.google.com/scheduler/pricing) · [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) · [Cloud Build](https://cloud.google.com/build/pricing)

## 끄기·되돌리기
- 바로 끄기: 스크립트 속성 `RECALL_ON` = `끄기`(찾기와 밤 작업 모두 멈춤). 서버에 못 닿으면 낱말로 찾는다.
- 예약 멈춤: `gcloud scheduler jobs pause nex-recall-nightly --location asia-northeast3 --project netax-job`
- 색인 다시 만들기: 드라이브의 `_지난상담색인.json`을 휴지통에 넣고 밤 작업을 한 번 돌린다.

## 재는 법
세무사님이 아시는 지난 상담 열 건을, 그때 적힌 낱말을 쓰지 않고 넥스에 묻는다. 맞는 사건이 답 다섯 줄 안에 나온 것을 센다(기준 여덟 건). 상담내용 파일이 열 건 넘게 쌓인 뒤에만 뜻이 있다.

## 시험
`node test.js` (= `node tools/recall-check.js`). 가짜 상담·가짜 모델이라 길과 막음만 본다.

남은 틈: `package-lock.json`이 없다(만들려면 꾸러미를 내려받아야 함). 허락이 나면 `npm install --package-lock-only`로 만들어 같이 넣는다.
