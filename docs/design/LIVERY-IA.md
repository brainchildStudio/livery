# Livery IA (설계, 2026-12-07)

구현 전 설계. 킬른 `KILN-IA.md` 와 같은 틀. 레이아웃은 핀치 편집기(왼쪽 자산, 가운데 장면, 오른쪽 설정)를 따른다.
핀치 근거: pinch.brainchild.studio 첫 화면·How it works·Editor 캡처(12-07). 핀치 레포는 이 맥에 없어 화면 기준으로만 맞춤.
기획: `plan.md`. 조사: `research-external.md`.

## 0. 표기
- 화면 코드: LD 랜딩, HM 홈, ED 편집기, EX 내보내기 시트, GD 가이드, ST 설정
- [AI] 는 사용자 AI 연결이 있어야 되는 것. 없으면 F12 로 보냄
- 「심볼」= 그림 마크, 「로고」= 심볼 + 이름 글자 짝, 「킷」= 내려받는 zip 전체

## 1. 한 줄 정의와 핵심 과업
「Your AI draws the mark. Livery makes the kit.」 한 문장을 넣으면 사용자 컴퓨터의 Claude·Codex 가 심볼을 획 코드로 쓰고, Livery 가 평면·3D 로 그려 출시 킷으로 묶는다.
- K1 만들기: 문장 → 심볼 6안 → 하나 고르기
- K2 다듬기: 변형, 색·글꼴·재질, 점검
- K3 받기: 킷 zip, 가이드 웹·PDF, brand.json
- K4 다시 열기: 이 기기에 저장된 브랜드 이어서

## 2. IA 트리
```
LD 랜딩 livery.brainchild.studio
├ 첫 화면: 흐름 줄(Sentence → AI → Livery → Kit) · 한 줄 · Open Livery · 오른쪽 무대(문장 입력 → 획이 그어짐 → 3D 아이콘 → 독)
├ How it works: 1 Say it(문장 + Claude·Codex, 획 JSON 미리보기) → 2 AI 가 자기 렌더를 봄(32px·1024, 초안·고침·최종) → 3 킷이 나옴(파일 트리)
├ Playground: 예시 브랜드 셋을 재질·색만 바꿔 보기(AI 없이)
├ Editor: 편집기 한 장 캡처와 세 칸 설명
└ 끝: No login, no API key · GitHub(MIT) · BrainChild Studio 여섯 색 막대

앱 app.livery.brainchild.studio
├ HM 홈
│  ├ 새 브랜드(문장 칸 하나 + 이름 칸)
│  ├ 이 기기 브랜드 목록(아이콘 · 이름 · 고친 날)
│  └ 예시로 열어 보기(3개, AI 없이)
├ ED 편집기 /b/:id
│  ├ 위 줄: 마크 · 단계(1 Describe › 2 Refine › 3 Export) · 가운데 브랜드 이름 칩 · 점수·남은 점검 · 공유 링크 없음 · Export 버튼
│  ├ 왼쪽 「Marks」 패널
│  │  ├ 탭: AI 제안 · 글자(모노그램·엠블럼·워드마크) · 올리기(SVG)
│  │  ├ AI 제안: 안 6개 카드(평면 심볼 + 이유 한 줄), 고른 안 아래 변형 4
│  │  └ 아래 고정: 「다시 제안」 문장 칸 [AI]
│  ├ 가운데 장면
│  │  ├ 보기 탭: 심볼 · 앱 아이콘(3D) · 로고(가로·세로) · 작은 크기(16·32·64) · 공유 카드(OG) · 홈 화면 격자
│  │  ├ 밝은·어두운 바탕 전환
│  │  └ 아래 도구 줄: 확대·축소 · 되돌리기 · AI 고치기 · 평면/3D · 돌리기 · 실제 크기 · 각도 값
│  ├ 오른쪽 「Refine」 패널, 탭 넷
│  │  ├ 속성: 획(굵기·끝 모양·모서리) · 색(역할 넷: 주·보조·글자·바탕, 추천 짝) · 글꼴(제목·본문 짝) · 재질(유리·유약·사틴·클레이) · 바탕 · 각도 · 빛
│  │  ├ 점검: 16px 뭉개짐 · 대비 · 획 겹침 · 여백 · 단색 판 · 「안전한 것 고치기」
│  │  ├ AI: 지시 한 줄 · AI 가 본 렌더와 고친 기록(초안 → 고침 → 최종) [AI]
│  │  └ 판: 판 목록(AI·내가 고침), 되돌리기
│  └ 아래 상태 줄: 이 기기에 저장됨 · 지금 판 · 남은 점검 · AI 연결 상태 · 언어
├ EX 내보내기 시트(편집기 위)
│  ├ 킷 조각 체크(심볼·로고·앱 아이콘·웹·색·글꼴·가이드·brand.json), 기본 전부
│  ├ 남은 점검이 있으면 위에 경고(받기는 막지 않음)
│  └ zip 받기 · 가이드 열기
├ GD 가이드 /g/:id (이 기기에서 열리는 읽기 화면, 인쇄하면 PDF)
└ ST 설정
   ├ AI 연결: 로컬 브리지(Claude Code · Codex) 상태·여는 법 · 모델 고르기
   ├ 언어 · 이 기기 데이터 지우기 · 브랜드 백업 내보내기·가져오기(JSON)
   └ 정보: 라이선스(MIT), 글꼴 라이선스, GitHub
```

### 같은 일을 하는 진입점 (겹침 표)
| 일 | 진입점 |
|---|---|
| 새 심볼 받기 | HM 새 브랜드, ED 왼쪽 「다시 제안」 |
| 고치기 | ED 점검 「안전한 것 고치기」(AI 없음), ED 도구 줄 「AI 고치기」, AI 탭 지시 |
| 내보내기 | ED 위 Export, 단계 3 |
| 판 되돌리기 | 도구 줄 되돌리기(한 단계), 판 탭(여러 단계) |

## 3. 데이터 모델 (IndexedDB `livery`)
```ts
Brand {
  id, name, line, field?, mood: string[],
  mark: { kind: 'strokes' | 'monogram' | 'emblem' | 'wordmark' | 'svg',
          strokes?: Stroke[], text?: string, svg?: string },
  colors: { primary, secondary, ink, paper },   // 사용자가 고른 값. AI 는 역할만 씀
  type: { head: FontId, body: FontId },
  look: { finish: 'glass' | 'glaze' | 'satin' | 'clay', angle: [y, x, z], light: 'soft' | 'studio' | 'rim', bg: 'solid' | 'gradient' },
  stroke: { width: 6, cap: 'butt' | 'round', join: 'miter' | 'round' },
  versionId, createdAt, updatedAt
}
Proposal { id, brandId, batch, mark: Stroke[], reason, review?: Review }   // AI 6안·변형
Version  { id, brandId, parent?, by: 'ai' | 'me' | 'fix', note, snapshot: Brand['mark' | 'colors' | 'type' | 'look' | 'stroke'], meta?: { model, ms } }
Review   { round: 0 | 1 | 2, shots: ['32', '1024'], found: string[], fixed: boolean }
Stroke   { start: [x, y], ops: (['L', x, y] | ['A', cx, cy, r, a0, a1])[], lit?: [x0, y0, x1, y1] }  // 어제 pen 문법 그대로
```
- 격자 56, 각도는 도·y 아래쪽(harness-v2/marks.mjs 와 같음). 색은 hex 가 아니라 역할 이름(핀치와 같음).
- 킷은 저장하지 않는다. 받을 때마다 Brand 에서 다시 만든다.

## 4. 상태 (화면마다 꼭 그릴 것)
- HM: 처음(목록 없음) · 목록 있음 · AI 연결 없음 배너
- ED 왼쪽: 제안 전 · 제안 중(6칸 자리 잡고 차오름, 핀치의 「새 아이콘 칸」 방식) · 6안 도착 · 일부 실패(검사 탈락 칸은 이유) · 고른 안 + 변형
- ED 가운데: 보기 탭 6개 각각 · 3D 그리는 중 · 실제 크기
- ED 오른쪽: 속성 · 점검 0개 · 점검 있음 · AI 기록(초안·고침·최종) · 판 목록
- EX: 기본 · 남은 점검 경고 · 묶는 중 · 끝
- ST: 브리지 꺼짐 · 켜짐(모델 이름) · 오류
- 폰 폭: 편집기는 세 칸 대신 가운데 장면 + 아래 시트(Marks·Refine 를 시트로)

## 5. 주소
| 주소 | 화면 |
|---|---|
| `/` | HM |
| `/b/:id?view=mark|icon|logo|small|og|home&v=` | ED, 보기와 판 |
| `/b/:id/export` | EX 시트 열린 ED |
| `/g/:id` | GD |
| `/settings` | ST |
| `/wire/<id>?state=` | 와이어 등록(킬른과 같은 자리, 설계 단계용) |

## 6. AI 계약
- 연결: 핀치처럼 사용자 컴퓨터의 Claude Code·Codex 를 로컬 브리지로 부름. 로그인·API 키 없음. 어댑터 인터페이스는 킬른 `src/agent/types.ts` 를 따르고 `local-cli` 구현을 먼저 둠.
- 일 셋
  1. `propose(brief) → Proposal[6]`: 이름·한 줄·분야·느낌 → 획 JSON 6개 + 이유
  2. `vary(mark, axis) → Proposal[4]`: 굵기·끝·기울기·닫힘 중 하나
  3. `review(mark, shots) → { found, mark? }`: Livery 가 그린 32px·1024 그림을 보고 고침. 최대 두 번(핀치와 같음)
- 앱이 받는 즉시 검사: 격자 밖, 획 1~4개 초과, 자기 교차, 32px 에서 획 사이 2px 미만이면 그 안은 버리고 이유 표시
- 프롬프트 예시는 우리 심볼(스튜디오 다섯 작업 + harness-v2 MARKS)만

## 7. 다음 단계 자리 (그리지 않음)
- 좌표 손편집, Apple Icon Composer 레이어, 명함·SNS 커버, 여러 브랜드 묶음, 브라우저 키(킬른식 `api`) 연결

## 8. 결정 (12-07 확정)
1. AI 연결: 로컬 브리지만(핀치식)으로 시작. 킬른식 브라우저 키는 7절로 미룸
2. 3D 렌더: Blender 없이 브라우저 three.js(어제 scene.js). 핀치와 달리 Blender 설치 필요 없음
3. 글자 탭(모노그램·엠블럼·워드마크)과 SVG 올리기, 바탕·그라데이션(설계 `LOGO-CARD.md`)
4. 킷 받기는 점검이 남아도 막지 않음(킬른 굽기와 다름). 경고만
