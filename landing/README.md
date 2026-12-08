# Livery landing page

A static page for Livery. No build step: `index.html` is the whole page. It is independent of the app (root `tsconfig`, Vite and Vitest do not touch this folder).

- `img/`: renders, example brand assets and the editor captures. `fonts/`: Pretendard (page-only subset), Geist, Geist Mono (SIL OFL 1.1, see `fonts/LICENSES.md`).
- View: `cd landing && python3 -m http.server`
- Editor captures (`img/editor*.png`, EN and KO) are made from the real app with the example brand Pellam: `pnpm shots:landing` (from the repo root).
- Links: "Open Livery" goes to https://app.livery.brainchild.studio. The GitHub button is a "coming soon" label until the repo is public. Example addresses on the page use `.example`.
- Deploy: Vercel project `livery-landing` (brainchild-projects), run `vercel deploy --prod --scope brainchild-projects` from this folder. Domain `livery.brainchild.studio`. First deployed 12-08.

---

# Livery 소개 페이지

빌드 없이 쓰는 정적 페이지입니다. `index.html` 한 장이 전부이고, 앱의 tsconfig·Vite·Vitest 는 이 폴더를 건드리지 않습니다.

- `img/` 에 렌더, 예시 브랜드 그림, 편집기 캡처가 있고 `fonts/` 에 글꼴(Pretendard, Geist, 모두 SIL OFL 1.1)이 있습니다.
- 보기: `cd landing && python3 -m http.server`
- 편집기 캡처는 실제 앱에서 예시 브랜드 Pellam 을 열어 다시 찍습니다: 레포 루트에서 `pnpm shots:landing`.
- 링크: Open Livery 는 https://app.livery.brainchild.studio, GitHub 버튼은 레포 공개 전까지 「곧 공개」 표시만 둡니다. 페이지 안 예시 주소는 `.example` 입니다.
- 배포: Vercel 프로젝트 `livery-landing`(brainchild-projects), 이 폴더에서 `vercel deploy --prod --scope brainchild-projects`. 도메인 `livery.brainchild.studio`. 12-08 첫 배포.
