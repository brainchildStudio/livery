# 이어 하기 (2026-12-07)

## M2 실제 AI 연결 + ST 설정 (12-07 밤)
- 브리지 `bridge/`(`index.mjs` 서버, `agents.mjs` CLI 호출). `npx livery-bridge`(npm 묶음은 `bridge/package.json`, 개발 중에는 `pnpm bridge`, 소스에서는 `node bridge/index.mjs`). **포트 8791**(env `LIVERY_BRIDGE_PORT`), 127.0.0.1 에만 bind. `GET /status`(설치·버전·모델), `POST /ask`({agent, model, prompt, images[PNG base64], timeoutMs})
  - 보안: spawn 인자 배열, 프롬프트는 stdin, 모델 이름 정규식, PNG 매직 확인, 시작할 때마다 새로 만드는 연결 코드(`x-livery-token` 헤더, timingSafeEqual)와 Host·Origin 검사(app.livery.brainchild.studio 만, 개발용 추가는 env `LIVERY_DEV_ORIGINS`), CLI 오류 출력은 페이지에 돌려주지 않고 터미널에만 남김, codex 에는 필요한 환경변수만 넘김, Private Network 프리플라이트 허용, 동시 2개(넘으면 429), 기본 180초·최대 300초 타임아웃, 임시 폴더는 끝나면 지움
- 앱: `bridge.ts`(연결 상태 훅·고른 AI·모델은 localStorage), `ai.ts` `makeLocalAdapter(ask)`, `ai-prompt.ts`(프롬프트·JSON 뽑기, 예시는 엔진 샘플 + 하네스 v2 a·d), `session.ts` `getAdapter()`(연결되면 로컬, 없으면 null, 개발용 `localStorage livery:ai=fake` 면 가짜). 가짜 어댑터는 시험과 M1 스크립트(addInitScript 로 fake)에 씀
  - propose: 3개씩 두 번 병렬 호출(서로 다른 방향) -> 받는 즉시 엔진 검사 -> 칸이 모자라면 모자란 만큼만 한 번 더(`MAX_PROPOSE_RETRY`=1). 검사 탈락 안은 칸에 이유와 함께 남김(재시도 대상 아님)
  - vary(mark, axis?): 축 없으면 4축 하나씩, 있으면 그 축으로 4개. review: `reviewFor`(flow.ts)가 평면 1024 와 32px 8배 확대 PNG(`shots.ts`)를 보여 주고 고친 획을 받음, 최대 두 번, Version.reviews 에 초안·고침 기록. 고친 안이 검사에서 떨어지면 적용 안 함
  - 편집기: 제안 중 n/6(도착 순서), 도구 줄 AI 고치기와 오른쪽 AI 탭 켬, 왼쪽 「AI 없이 쓰기」(프롬프트 복사 -> JSON 붙여 넣기 `ManualAi.tsx`), 연결 없음이면 설정 링크 안내. 스타일은 `ai-ui.css`(`ai2-`) 최소
- ST `/settings`(`Settings.tsx`, `st2-`): 브리지 상태(꺼짐·켜짐(AI와 모델)·오류), 여는 법 복사, AI·모델 고르기(기본 제안 Claude Sonnet, Codex CLI 기본값), 언어, 이 기기 데이터 지우기(2단계 확인), 백업 내보내기·가져오기(`backup.ts`), 정보(MIT·글꼴 OFL·GitHub 자리). 홈 배너·헤더는 실제 브리지 상태(`?ai=off` 는 캡처용으로 남김), 설정 링크
- 실측 `node scripts/m2-live.mjs [claude|codex] [모델]` -> `out/m2/`(report.json, 캡처 8장). claude sonnet: propose 17초(6안, 통과 4·탈락 2), review 13초(2호출)
- 남은 것: 설정 화면 디자인, F12 연결 시트(지금은 문구 안내만, 연결 뒤 자동 이어가기 없음), AI 탭 지시 한 줄, 영어 사전, codex 로 propose·review 전체는 안 돌려 봄(CLI 한 줄 호출만 확인), 탈락 칸 「이 칸만 다시」

## 이름 변경 (12-07 밤)
- 서비스 이름 Coil(옛 가제) -> **Livery(리버리)**. 레포 brainchildStudio/livery, 도메인 livery.brainchild.studio · app.livery.brainchild.studio, 태그라인 「Your AI draws the mark. Livery makes the kit.」, IndexedDB `livery`, 브리지 명령 `npx livery-bridge`
- 엔진 샘플 심볼도 새로 그림: 도색 줄무늬 두 줄이 같은 중심의 호로 꺾여 L(`src/engine/brand.ts`, id livery-stripes). 후보 A(두 줄 호) · B(직각 세 줄) · C(L 한 줄과 덧칠) 비교는 `node scripts/mark-options.mjs` -> `out/livery-mark-options.png`(kit:sample 이 out 을 지우니 그 뒤에 다시 돌릴 것). A 채택: 16px 에서도 두 줄이 갈라져 보이고 3D 이음(chainStrokes)이 안쪽 두 획을 한 줄로 합침
- plan.md 3·10줄에 옛 가제 Coil 기록을 역사로 남김. 남은 coil 문자열은 그 두 줄과 이 절뿐

## 된 것
- 설계 문서 `docs/design/` (LIVERY-IA · LIVERY-FLOW · WIRE-STATES · plan · research), 설계판 `/design/ia`·`/design/flow`, 와이어 33장
- **M0 샘플 (12-07)**: 손으로 쓴 획 JSON 3개(Livery · Pellam · Tidewell)로 킷 zip 이 끝까지 나옴
  - 엔진 `src/engine/`: `stroke.ts`(획 타입·검사·SVG) · `svg.ts`(로고 짝·웹 파일) · `scene3d.ts`(three.js 클레이·유리, 바닥 비침) · `kit.ts`(킷 조각 렌더) · `guide.ts`(가이드 6쪽) · `files.ts`(palette·brand.json·README·파일 목록) · `zip.ts`
  - `pnpm kit:sample`: Vite 개발 서버 + 헤드리스 크롬(swiftshader WebGL)에서 같은 브라우저 코드를 돌려 `out/<slug>-brand-kit/` 폴더, zip, 가이드 PDF, `out/contact-sheet.png` 를 만듦
  - 킷 파일 34개(plan 5절 그대로). 글꼴 파일은 넣지 않음(Geist · Pretendard, OFL)
- `pnpm test` 45개, `pnpm build` 통과
- LIVERY-IA 8절 확정: 로컬 브리지만 · three.js(Blender 없음) · 킷 받기는 점검이 남아도 막지 않음

## M1 1단계 앱 뼈대 (12-07)
화면 디자인은 아직 아님(구조·기능 확인용 최소 스타일). 다음 단계에서 designer 가 화면별로.
- 주소: `/` HM · `/b/:id?view=mark|icon|logo|small|og|home&v=<판>` ED · `/b/:id/export` EX 시트 · `/g/:id` GD. `/design/*`·`/wire/*` 그대로. 라우터는 `src/router.tsx` 에 `useSearch`·`navigate` 만 더함. 화면 클래스는 와이어와 겹쳐 `ap-` 접두사
- 서비스 이름·태그라인·색·DB 이름은 `src/app/brand-meta.ts` 한 곳(지금 Livery). 엔진 샘플 Livery 는 별개(같은 이름이지만 데이터가 따로). 한·영은 `src/app/i18n.ts`(영어 사전 비어 있음, 전환 버튼만)
- 저장: `src/app/store.ts` IndexedDB(idb) brands·proposals·versions. 모델은 `model.ts`(IA 3절). 엔진 Brand 는 `toEngine`
- 흐름 로직은 화면과 분리: `flow.ts`(새 브랜드 → proposeFor → pickProposal → editBrand → saveVersion·revert·restoreVersion), `checks.ts`(남은 점검)
- AI 자리: `ai.ts` 의 `AiAdapter`(propose·vary·review)와 `makeFakeAdapter`. 손으로 쓴 6안은 `ai-samples.ts`(마지막 안은 일부러 뭉개짐 탈락). vary 는 굵기(그림을 줄임)·끝·기울기·닫힘 4개를 코드로. M2 에서 같은 인터페이스로 로컬 브리지로 교체
- 킷: `kit-build.ts` 가 엔진 buildKit 을 브라우저에서 돌려 zip. **브라우저에서는 가이드 PDF 를 못 만들어 zip 은 33개**(plan 34개에서 `guide/brand-guide.pdf` 만 빠짐, 가이드 화면에서 인쇄). 헤드리스 `pnpm kit:sample` 만 34개
- 확인: `pnpm shell:flow` 가 홈부터 zip·가이드·예시까지 돌려 `out/m1-shell/` 에 캡처 20장 저장
- 남은 것: 화면 디자인, ST 설정(주소 `/settings` 없음), 폰 폭, 실제 AI 어댑터(M2), PDF(34번째 파일), 3D 렌더는 보기 전환마다 새로 그림(느릴 수 있음)

## M1 2단계 화면 디자인 (12-07)
designer 가 화면별로(같은 틀 안 씌움). 레퍼런스는 핀치 캡처 `docs/ref/pinch-*.png` 와 와이어 캡처, design-resources.md 에는 맞는 것 없었음.
- HM `Home.tsx`·`home.css`·`home-icon.tsx`(클래스 `lv-`): 왼쪽 헤드라인 「심볼은 AI가, 킷은 Livery가.」 + 입력, 오른쪽 3D 무대(예시 3개), 아래 이 기기 브랜드 목록. AI 없음 배너는 지금 `?ai=off` 로만 켬(연결 확인 코드 없음)
- ED `Editor.tsx`·`editor.css`(클래스 `ev-`, 와이어 `.ed-` 와 겹쳐 바꿈): 핀치식 세 칸, 860 이하는 장면 + 아래 도크·시트. 기능 없는 자리(확대, AI 고치기, 획·각도·빛, 글자·올리기 탭, AI 탭, 안전한 것 고치기)는 비활성
- EX `ExportSheet.tsx`·`export.css`(`xs-`): 조각 체크가 실제 zip 에 반영, 경고는 접힘, 상태 기본·경고·묶는 중·끝·오류. 390 은 아래 시트
- GD `Guide.tsx`·`guide-body.tsx`·`guide.css`(`gdr-`): iframe 대신 React 읽기 화면, 브랜드 색·글꼴을 따름, 왼쪽 차례, `@media print` 6쪽
- 캡처: `out/m1-design/`(HM·ED·EX·GD, 1440·390). 스크립트 `scripts/hm-design-shots.mjs`·`ed-shots.mjs`·`exgd-shots.mjs`(포트 4291). `pnpm shell:flow` 새 선택자로 통과
- 화면 문구 조사 붙여 씀(「AI가」, 「PDF로」). 설계 문서·와이어는 옛 띄어쓰기 그대로
- 남은 흠: 영어 사전 비어 있음, ST 설정 없음(배너 「연결 방법」 버튼 뺌), 홈 느낌 칩 없음(createBrand 가 안 받음), 폰에서 바탕 전환 숨김, 보기 탭 키보드 이동 없음, GD 390 대비표 가로 스크롤

## ST 설정 디자인 (12-07)
- `Settings.tsx`·`settings.css`(`st2-`): 왼쪽 목차 + 구역 넷, 꺼짐이면 「터미널에서 이 한 줄」 안내 패널, 켜짐이면 AI·모델·버전 세 칸. 캡처 `out/m2-design/ST-*.png`(`node scripts/st-shots.mjs`, 브리지 상태는 page.route 로 가로챔)
- M2 남은 것은 아래 「M2 남은 것 처리」로 끝남(실제 브라우저 PNA 확인만 남음)

## M2 남은 것 처리 (12-07 밤)
- **프롬프트**: `ai-prompt.ts` RULES 에 「흔한 UI 아이콘·이모지·클립아트 금지(목록), 업종의 문자 그대로의 물체도 금지, 이름·뜻에서 나온 모양, 한 답 안의 안끼리 다른 방향」, `ai.ts` ANGLES 를 글자·추상 / 은유 둘로. 전후(Sonnet, 같은 브리프 Switchly 스마트홈) `out/m2b/prompt-before-after.png`: 전 6안 중 전원 버튼 2·집 2·위 화살표 1(5/6 흔한 아이콘), 후 두 번 모두 전원·집 없음. 남은 흠: S 글자가 매번 첫 안, 두 번째 후 실행에 와이파이 모양 부채꼴 둘(하나는 탈락) -> 「신호 부채꼴·계단」을 금지 목록에 더했으나 그 뒤로는 안 돌려 봄. 통과율은 전 6/6, 후 4/6(탈락은 뭉개짐·교차)
- **F12 시트**: `ConnectSheet.tsx`(`ai2-sheet`), 연결 안내는 `connect.tsx`(`Copy`·`ConnectGuide`)로 나눠 설정 화면과 같이 씀. 맡긴 일은 `resume.ts`(`Job`·`takeJob`), 편집기는 상태 확인 결과가 올 때마다 보고 연결됐으면 한 번만 이어 감(맡기는 순간의 낡은 연결 값으로는 돌리지 않음, 처음 구현은 이 때문에 시트가 깜빡이며 돌았음). 6안은 시트 안에서 AI 없이 쓰기(프롬프트 복사·JSON 붙여 넣기), 변형·고치기는 연결 필요 안내. 홈은 AI 꺼짐이면 새 브랜드 만들기를 막아 둠(그대로)
- **지시 한 줄**: AI 탭 입력 -> `AiAdapter.revise` -> `flow.instructFor`(검사 탈락이면 적용 안 하고 오류, 통과면 판 by ai note 「지시: ...」)
- **이 칸만 다시**: 탈락 카드 버튼 -> `AiAdapter.proposeOne` -> `flow.rerollSlot`(같은 id·같은 자리 교체, 또 탈락하면 이유만 바뀜)
- **codex 실측**(`node scripts/m2-live.mjs codex`, `out/m2b/codex/`): propose 78초(두 호출 37·78초 병렬, 6안 중 통과 2·탈락 4: 뭉개짐 둘·격자 밖·교차), review 9초(1호출, 「찾은 것 없음」). 끝까지 동작함. 탈락이 많아 「이 칸만 다시」가 쓸모 있음. 기본 모델(CLI 기본값)이라 느림
- **https 앱 -> 브리지**: `bridge.test.mjs` 프리플라이트 시험(허용 출처 헤더·PNA·거절 출처 셋·Host 바꿔치기) + `node scripts/https-bridge-check.mjs`(자체 서명 https 로 app.livery.brainchild.studio 흉내, 헤드리스 크롬이 127.0.0.1 브리지를 fetch: 상태·POST 모두 통과). 이 크롬은 PNA 프리플라이트 헤더를 보내지 않아 실제 Chrome 의 PNA 허용 창은 못 봄 -> 배포 뒤 실제 Chrome·Safari·Firefox 에서 확인 필요(Safari 는 https 페이지의 http 요청을 막을 수 있음, 미확인)
- 캡처 `out/m2b/`(스크립트 `scripts/m2b-shots.mjs`, 브리지는 page.route 흉내): 시트 1440·390, 이어 가기, 칸 다시, 지시, 판
- 아직: 영어 사전, 지시 결과 미리보기 비교(적용 전 안 보기), 시트 안 AI 없이 쓰기는 6안만

## M3 랜딩 (12-07, B안 선택, 레포에 넣음, 배포 전)
- 레포 `landing/` 이 B안 정적 사이트(`index.html`, `img/`, `fonts/`, `vercel.json`, `README.md`). 앱 빌드·tsconfig·vitest 와 섞이지 않음. 보기: `cd landing && python3 -m http.server`
- 편집기 캡처는 `pnpm shots:landing`(`scripts/landing-shots.mjs`): 예시 Pellam 을 열어 가짜 어댑터(livery:ai=fake)로 6안을 받고 하나 고른 뒤 3D 아이콘 보기, 1440·390 x 영어·한국어 -> `editor.png`·`editor-m.png`(EN) · `editor-ko.png`·`editor-m-ko.png`(KO). 랜딩 KO 전환 때 그림도 바뀜. 앱 영어 사전(`src/app/i18n.ts`)은 편집기 화면 문구만 채움(그 밖 화면은 아직 한국어로 되돌아감). 글꼴 라이선스 `landing/fonts/LICENSES.md`
- 링크: Open Livery = https://app.livery.brainchild.studio (**앱은 아직 배포 전**, 지금은 열면 없음). GitHub 버튼은 레포가 비공개라 「곧 공개」 표시만(링크 없음). 예시 주소는 pellam.example · tidewell.example
- 배포 순서(안 함): 1) 앱을 app.livery.brainchild.studio 로 배포(별도 Vercel 프로젝트) 2) Vercel 프로젝트 `livery-landing` 새로 만들고 Root Directory=`landing/`, 도메인 livery.brainchild.studio 연결 3) 레포 공개 때 GitHub 링크 채움
- 12-07 보강: og·twitter 메타·canonical·favicon png 추가(og 이미지 img/livery-og.png 1200x630), Pretendard 2.1MB -> `PretendardSubset.woff2` 78KB(fonttools `pyftsubset`, 페이지 글자만. 문구를 고치면 다시 만들 것: index.html 글자 + ASCII 로 subset). 1440·390 x EN·KO 확인(콘솔 오류·깨진 그림·가로 넘침 0, 부분 글꼴 빠진 글자 0)
- 남은 흠: 편집기 캡처 속 6안 설명은 가짜 어댑터 샘플 문구(영어는 사전 번역). 6번째 안은 일부러 검사 탈락 샘플이라 회색으로 보임. og:image 는 절대 주소라 배포 뒤에야 미리보기에 뜸

## L1 글자·올리기 (12-08, LOGO-CARD L1 단계)

- 모델: `MarkSrc`(strokes, monogram, emblem, wordmark, svg) + `bg`. 옛 기록·백업은 읽을 때 획으로 바꿈(`readMark`, store·backup·version 모두).
- 엔진은 `markSVG`(평면)와 `markShapes`(3D 용 면, 브라우저 전용)만 거침. 획은 `symbolSVG` 와 바이트가 같음(킷 PDF 만 날짜로 다름).
- 글자: `glyph.ts`(opentype 윤곽선, Geist SemiBold·Pretendard Bold). 모노그램 1자, 엠블럼 3자, 워드마크 16자. 파비콘은 엠블럼·워드마크도 첫 글자 모노그램.
- 올리기: `svg-clean.ts`(200KB, 스크립트·외부 참조 제거, 글자 든 파일 거절, 색은 currentColor 로 통일).
- 3D: `scene3d.ts` 는 `buildFlat` 분기만 추가. 작은 글자는 두께를 줄임(구멍이 막혀 보여서).
- AI 고치기·변형은 획 종류만. 화면: `SymbolTabs.tsx`(글자, 올리기).
- 확인: `pnpm test`(110), `pnpm build`, `pnpm shell:flow`, 캡처 `node scripts/l1-shots.mjs` -> `out/l1/`(1440·390).
- 흠: 킷 zip 을 글자·SVG 종류로 브라우저에서 끝까지 돌려 보지 않음(순수 함수 테스트만). `kit-entry.ts` 는 샘플만. 3D 에서 작은 글자 구멍(o)이 클레이 질감에서 얕게 보임. bg 고르는 화면 없음(L1 범위 밖).

## L2 명함 (12-08, LOGO-CARD L2 단계)

- 편집기에 `view=card` 탭(「명함」). 이름·직함·전화·메일·웹 주소 폼과 앞·뒤 미리보기, 크기 셋(90x50 기본, 85x55, 3.5x2in), 안전선 보기, 넘침 경고. 화면 `src/app/screens/CardView.tsx`·`card.css`(접두사 `cd-`).
- 명함 정보는 이 기기 IndexedDB `cards` 저장소(DB v2)에만 둠. brand.json·백업·BrandRec 에 들어가지 않음(테스트 `card-store.test.ts`). 브랜드 삭제·전체 지우기 때 같이 지워짐.
- 엔진 `src/engine/card.ts`(배치·SVG), `card-pdf.ts`(PDF 손으로 씀), `card-kit.ts`(브라우저 캔버스로 PNG·PDF). 글자는 윤곽선이라 글꼴 의존 없음.
- 킷 `card/`: 앞·뒤 PNG(재단 크기 300dpi)와 `card-print.pdf`(2쪽, 재단 여백 3mm, 재단선 표시, 600dpi 그림, TrimBox·BleedBox 지정). 명함 이름이 있을 때만 들어감. `kit:sample` 은 샘플 정보로 항상 만듦. `kitPaths(withCard)`, `brandJSON(b, cardSize)`(규격만), `readme(b, withCard)`.
- 가이드 5쪽 적용 예에 자리표시 글(「이름」「직함」) 명함 앞·뒤. 가이드는 여전히 6쪽(PDF 확인). 앱 가이드 화면(`guide-body.tsx`)도 같음.
- 내보내기 시트: 명함 정보가 있으면 「명함」 조각이 생기고, 없으면 명함 보기로 가는 안내.
- PDF 는 두 가지: 가이드 PDF 는 여전히 헤드리스 전용(브라우저에서는 인쇄). 명함 PDF 는 브라우저에서도 만들어짐(그림 한 장씩, 글자는 그림 안).
- 확인: `node scripts/l2-shots.mjs` -> `out/l2/`(1440·390). 

### L2 알려진 흠
- 명함 PDF 는 RGB 그림이라 인쇄소 CMYK 변환 때 색이 조금 다를 수 있음(README 에 적음). 글자가 벡터가 아니라 그림이라 확대하면 600dpi 한계.
- 명함에 QR·뒷면 로고 배치 선택·양면 색 바꾸기 없음. 앞면 구성은 한 가지.
- 영문 번역(i18n)은 명함 문구에 아직 없어 EN 에서도 한국어로 나옴.
- 390 폭 캡처는 입력칸 포커스 때문에 스크롤 위치가 어긋나 보일 수 있음(화면 문제 아님).

## L2 명함 (12-08, LOGO-CARD L2 단계)

- 편집기에 `view=card` 탭(「명함」). 이름·직함·전화·메일·웹 주소 폼과 앞·뒤 미리보기, 크기 셋(90x50 기본, 85x55, 3.5x2in), 안전선 보기, 넘침 경고. 화면 `src/app/screens/CardView.tsx`·`card.css`(접두사 `cd-`).
- 명함 정보는 이 기기 IndexedDB `cards` 저장소(DB v2)에만 둠. brand.json·백업·BrandRec 에 들어가지 않음(테스트 `card-store.test.ts`). 브랜드 삭제·전체 지우기 때 같이 지워짐.
- 엔진 `src/engine/card.ts`(배치·SVG), `card-pdf.ts`(PDF 손으로 씀), `card-kit.ts`(브라우저 캔버스로 PNG·PDF). 글자는 윤곽선이라 글꼴 의존 없음.
- 킷 `card/`: 앞·뒤 PNG(재단 크기 300dpi)와 `card-print.pdf`(2쪽, 재단 여백 3mm, 재단선 표시, 600dpi 그림, TrimBox·BleedBox 지정). 명함 이름이 있을 때만 들어감. `kit:sample` 은 샘플 정보로 항상 만듦. `kitPaths(withCard)`, `brandJSON(b, cardSize)`(규격만), `readme(b, withCard)`.
- 가이드 5쪽 적용 예에 자리표시 글(「이름」「직함」) 명함 앞·뒤. 가이드는 여전히 6쪽(PDF 확인). 앱 가이드 화면(`guide-body.tsx`)도 같음.
- 내보내기 시트: 명함 정보가 있으면 「명함」 조각이 생기고, 없으면 명함 보기로 가는 안내.
- PDF 는 두 가지: 가이드 PDF 는 여전히 헤드리스 전용(브라우저에서는 인쇄). 명함 PDF 는 브라우저에서도 만들어짐(그림 한 장씩, 글자는 그림 안).
- 확인: `node scripts/l2-shots.mjs` -> `out/l2/`(1440·390). 

### L2 알려진 흠
- 명함 PDF 는 RGB 그림이라 인쇄소 CMYK 변환 때 색이 조금 다를 수 있음(README 에 적음). 글자가 벡터가 아니라 그림이라 확대하면 600dpi 한계.
- 명함에 QR·뒷면 로고 배치 선택·양면 색 바꾸기 없음. 앞면 구성은 한 가지.
- 영문 번역(i18n)은 명함 문구에 아직 없어 EN 에서도 한국어로 나옴.
- 390 폭 캡처는 입력칸 포커스 때문에 스크롤 위치가 어긋나 보일 수 있음(화면 문제 아님).

## 첫 배포 (12-08, 사용자 「배포」)

- 앱: Cloudflare Pages `brainchild-livery-app`(12-27 에 Vercel 에서 옮김, 명령은 맨 아래 「고치고 내보내는 법」). `vercel.json` 의 SPA 되돌림·보안 헤더는 배포 도구가 읽어 옮기므로 지우지 않음. 주소 https://app.livery.brainchild.studio
- 랜딩: Cloudflare Pages `brainchild-livery`(12-27 에 옮김). 주소 https://livery.brainchild.studio
- 남은 확인: 실제 Chrome·Safari·Firefox 에서 https 앱 -> 127.0.0.1 브리지(PNA) 연결, og:image 미리보기.

## 남은 흠 넷 처리 (12-08)

- 면(v2) 마크 변형·지시·AI 고치기: `src/app/ai-v2.ts`(코드 변형 4개, 네 방향 대칭이면 돌림 대신 크기·색 자리), 프롬프트 `ai-prompt.ts`, 로컬 어댑터가 v2 를 `check-v2` 로 검사. 버튼 다시 보임. 테스트 `ai-v2.test.ts`.
- 명함 영어: 명함 탭·내보내기 조각·가이드 명함 문구를 `i18n.ts` 에. EN 자리표시는 Jamie·Designer.
- 클레이 작은 글자 구멍: `scene3d.ts` buildFlat 의 깊이·베벨을 구멍 크기에 맞춰 줄임.
- 바탕 고르기: 다듬기 속성에 「아이콘 바탕」(어둡게·밝게·브랜드 색, 단색·그라데이션). 3D 타일·바닥 색이 따라감(`tileStops`, `floorColor`), 킷·가이드도 반영. 테스트 `svg-bg.test.ts`.
- 번호: 스튜디오 사이트에 웨지가 06 으로 먼저 올라 Livery 는 **No.07**(brand-meta, 샘플, 랜딩 라벨에 Wedge 추가).
- 캡처 `node scripts/fix4-shots.mjs` -> `out/fix4/`.

### 남은 흠
- 브랜드 색 바탕에서 주 색 심볼은 대비가 약함(같은 색 계열). 자동으로 글자색·흰색으로 바꾸는 규칙 없음.
- 3D 바닥 비침·광택 줄기·바닥 색 번짐은 12-08 사용자 요청으로 전부 뺌. 바닥에는 물체 그림자만 남음(밝은 바탕에서 가로로 길게 보임).
- 변형 카드 미리보기는 단색 회색으로 그려 색 자리 바꿈이 카드에서는 잘 안 보임.
- 랜딩 화면 캡처 이미지 안의 번호는 옛 것 그대로일 수 있음.

## M0 에서 알려진 흠
- 12-07 고침: 3D 이음매(이어지는 획을 한 몸 메시로, `chainStrokes`) · 가이드 6쪽 레이아웃과 최소 글자 13px · 파비콘 16·32 전용 렌더(`faviconSmallSVG`, 정수 굵기·격자 맞춤)와 favicon.svg 굵게 · 로고 SVG 글자 윤곽선(`outline.ts`, opentype.js, Geist SemiBold 은 윤곽만 쓰고 킷에 안 넣음) · 재질 4종(클레이·유리·유약·사틴), 샘플은 Livery 클레이 · Pellam 유약 · Tidewell 유리
- 유리(Tidewell)는 이전보다 밝고 굴절 띠가 보이나 아직 「맑게 비치는」 정도는 아님. 어두운 방이라 비칠 것이 없어 뒤에 보이지 않는 밝은 판(`glassBackdrop`)을 둠. 사틴·유약은 클레이와 차이가 작음(재질 시험 카드 `out/<slug>-materials.png`)
- 이음매에서 강조색(lit)은 부드럽게 넘어가지만 색 단계 자체는 남음(SVG 와 같은 설계). 한 줄로 합친 획 안에는 lit 선이 하나만 지원
- 16px 파비콘은 Livery 처럼 말림이 촘촘하면 여전히 뭉침(굵기를 키우면 틈이 막힘)
- 32px 점검은 「획 사이 틈 3.5 미만」 휴리스틱뿐. 막힌 안쪽 공간·획 겹침 면적은 보지 않음. 이음매 근처는 검사에서 뺌
- 가이드의 글꼴은 웹판이 CDN 링크, PDF 는 로컬 글꼴. PDF 는 1200x800 쪽 6장
- 예시 브랜드 이름(Pellam · Tidewell)의 실제 회사 겹침 미확인
- 전후 비교: `.before-out/` 에 이전 out 사본을 두고 `node scripts/fixes-check.mjs` -> `out/fixes-check.png`

## 집에서 볼 것
1. `pnpm kit:sample` 후 `out/contact-sheet.png`, `out/*-brand-kit/guide/brand-guide.html`
2. 3D 결(클레이 거칠기, 유리 짙음)이 스튜디오 결과 맞는지
3. `pnpm dev` 로 `/`, 예시 열기 → 편집기 → 내보내기 → 가이드를 실제 GPU 에서 눈 확인(3D 속도 포함)
4. ST 의 브리지 명령 `npx livery-bridge`, 모델 목록, GitHub 링크

## 남은 결정
- 기본 모델
- 공개 레포 첫 커밋 뒤 랜딩의 GitHub 링크 확인
- M1 화면 디자인 끝(12-07). 다음은 집에서 눈 확인 뒤 ST 설정·M2(로컬 브리지 AI)

## v2 면 심볼 연결 (feat/stroke-v2)

- 모델: `MarkSrc` 에 `kind: 'shapes'`(= MarkV2 + kind). `readMark` 가 `version: 2` 도 읽음. 옛 기록은 그대로 열림. `Colors.accent` 는 선택이고 없으면 `accentOf`(주 색상 +150도)로 만듦.
- 그리기: `markSVG` 한 곳이 `symbolSVGv2` 로 위임. 색 역할은 `markColors(brand)`(primary, secondary, accent, ink). 16·32px 는 `faviconSmallSVGv2`.
- 3D: `scene3d.ts` 의 `buildV2` 가 `v2Pieces` + `extrudeSoftV2`, 역할별 재질(결은 기존 4개). 너무 어두운 역할 색은 밝기만 올림. 획(v1) 경로는 그대로.
- 판(외곽선): `plateRegions` 가 두께에 맞춰 줄이고, polygon-clipping 이 던지면 미세 흔들림으로 다시 시도.
- AI: 제안 프롬프트는 면 중심(+획 한두 개), 변형·지시·고치기 프롬프트는 획(v1) 전용. `extractMarks` 가 v1·v2 모두 읽고 `check` 가 둘 다 검사. 가짜 6안 = `FIXED_PROPOSALS`(면 셋, 획 셋, 마지막만 탈락).
- 라이브러리: `LIBRARY_V2`(marks-v2 34개). 킷 샘플: `src/engine/samples-v2.ts`(Fennel, Sealight, Quadro)가 `pnpm kit:sample` 에 같이 돎.
- 캡처: `node scripts/v2/sheet.mjs`(out/v2/sheet.png), `node scripts/v2-app-shots.mjs`(out/v2-app/, 1440·390).
- 남은 것: 면 마크에는 변형·지시·AI 고치기가 아직 없음(버튼 숨김). 다색 샘플의 경고(역할 겹침, 16px 구멍)는 일부 남음. ring-diamond 3D 는 밝아졌지만 별이 어두운 타일에서 약함.

## 번호 04 로 바꿈 (12-08)

스튜디오 사이트가 작업 순서를 다시 매겨 Livery 는 **No.04**(Harness 01 · Kiln 02 · Pinch 03 · Livery 04 · Wedge 05 · Tech Radar 06 · type-to-make 07). brand-meta, 샘플, 랜딩 라벨 순서까지 맞춤.

## 공개 레포와 합침 (12-08 밤)

- 공개 레포 brainchildStudio/livery 의 첫 판(11419f0·28add2f)은 ccccba2 에서 잘려 보안 작업이 따로 들어가 있었음: 브리지 연결 코드(`x-livery-token`), 출처를 앱 주소만으로 좁힘(개발용 `LIVERY_DEV_ORIGINS`), CSP·`security.test.ts`·`scripts/csp-check.mjs`·`DevRoutes.tsx`, 문서의 개인 경로 걸러 냄. 이걸 이 레포로 3-way 로 들여옴.
- 설치 명령은 그 판의 「git clone 뒤 node bridge/index.mjs」 대신 `npx livery-bridge` 로 되돌림(사용자 결정). 연결 코드는 그대로.
- 맞추는 법(사용자 결정): 이 레포(비공개 전체 기록)에서 작업하고, 공개 레포에는 지금 판을 새 커밋 하나로 올림. 공개에서 빼는 파일: `docs/design/research-internal.md`, `docs/ref/pinch-editor.png`.

## 브리지 npm 묶음 (12-08 밤)

- `npx livery-bridge` 는 npm 묶음 이름이 `livery-bridge` 여야 함(`livery` 는 남이 씀). 그래서 `bridge/package.json` 을 따로 둠: 이름 livery-bridge 0.1.0, 의존성 없음, files 는 index.mjs·agents.mjs·README·LICENSE(테스트 뺌, 6.1kB), node>=18, MIT.
- 진입 확인을 웨지 0.1.1 과 같은 실제 경로 비교(`realpathSync`)로 바꿈. 링크 실행 테스트 추가(bridge 테스트 10개 통과).
- 확인: `npm pack` 뒤 빈 프로젝트에 설치, `npx livery-bridge` 로 켜고 `/status` 200·CORS 헤더·claude·codex 감지까지 봄.
- 연결 코드 판으로 다시 묶어 확인: 코드 없이 `/status` 401, 코드와 함께 200.

## 다음 세션 시작점 (12-08 밤, 3차)

12-08 밤 끝난 것: 공개 레포와 합침(공개 8d1b937), 앱 재배포(b71f474 판), npm `livery-bridge` 0.1.0 게시(사용자)와 `npx -y livery-bridge@0.1.0` 실행 확인(코드 없이 401, 있으면 200). 첫 게시 때 생긴 0.0.0-stage 자리표시는 지울 수 없으니 무시.

### 사용자가 12-09 에 볼 것 (눈 확인)
1. 터미널에서 `npx livery-bridge` -> 창에 나온 연결 코드를 https://app.livery.brainchild.studio 설정의 「연결 코드」 칸에 붙여 넣기 -> 연결됨 표시. Chrome·Safari·Firefox 각각(https 앱 -> 127.0.0.1, Private Network Access 허용 창이 뜨는지).
2. 연결된 채로 브랜드 하나 만들어 AI 6안이 실제로 오는지.
3. https://livery.brainchild.studio 링크를 메신저에 붙여 og:image 미리보기.
4. 막히면 브리지 창 로그와 브라우저 콘솔 오류를 다음 세션에 그대로 전달.

### 그 뒤 할 일
- 확인 결과로 고칠 것 처리.
- 남은 흠 셋: 브랜드 색 바탕에서 주 색 심볼 대비, 밝은 바탕의 긴 그림자, 변형 카드 회색 미리보기.

### 고치고 내보내는 법 (정해진 것)
- 작업은 이 레포(origin brainchildStudio/livery-archive)에서만. 다른 세션이 같은 폴더에서 동시에 커밋할 수 있으니 커밋 전 `git log` 확인.
- 공개 레포 brainchildStudio/livery 는 지금 판을 새 커밋 하나로 올림: 공개 레포를 따로 clone -> `git rm -r .` -> `git archive HEAD | tar -x` -> `docs/design/research-internal.md`·`docs/ref/pinch-editor.png` 지움 -> `git add -A` 와 `git add -f out/v2/sheet.png`(공개 .gitignore 가 out/ 을 무시) -> 개인 경로·사내 이름 grep 뒤 커밋·푸시.
- 배포는 Cloudflare Pages(12-27 부터). Vercel 에 올리면 주소에 반영되지 않음. 레포 루트에서:
  - 앱: `pnpm build` 뒤 `node ~/Works_jiyu/.claude/scripts/cf-pages.mjs dist brainchild-livery-app --config vercel.json`
  - 랜딩: `node ~/Works_jiyu/.claude/scripts/cf-pages.mjs landing brainchild-livery`
  - 끝에 `--dry` 를 붙이면 올리지 않고 만들 폴더만 봄. `wrangler login` 은 하지 않음(팀 로그인을 덮어씀, 토큰은 도구가 키체인에서 읽음).
- 브리지를 고치면 `bridge/package.json` 버전을 올리고 게시는 사용자가 맥 터미널에서 `cd lab/livery/bridge && npm publish`(계정 brainchild-studio, 브라우저 승인). 브리지와 앱의 연결 방식(헤더·주소)을 바꾸면 앱 재배포도 같이.
