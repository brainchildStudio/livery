# Livery

BrainChild Studio No.07 브랜드 킷 서비스. 설계 문서와 와이어가 있고, M0(손으로 쓴 획 JSON 샘플 3개로 킷 zip 출력)까지 구현됨.

- 설계 정본: `docs/design/LIVERY-IA.md` · `LIVERY-FLOW.md` · `plan.md`. 레이아웃 참고 `docs/ref/pinch-*.png`(Pinch 화면 캡처 둘)
- 판: `/design/ia` · `/design/flow`, 와이어 `/wire/<id>?state=` (`src/wire/<id>/index.tsx` 가 등록). 개발 서버(`pnpm dev`)에서만 열리고 배포 빌드에는 들어가지 않음
- 확인: `pnpm test` (테스트), `pnpm build` (타입 검사와 빌드), `pnpm shots:wire` (와이어 캡처)
- 엔진: `src/engine/`(획 검사·SVG·three.js 3D·킷·가이드). 샘플 킷: `pnpm kit:sample` -> `out/`(gitignore, contact-sheet.png 포함)
- 공개 MIT 레포. 출처를 알 수 없는 코드·그림·글꼴을 넣지 않는다
