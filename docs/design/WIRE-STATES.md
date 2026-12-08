# 와이어 화면 · 상태 약속 (2026-12-07)

와이어 등록(`src/wire/<id>/index.tsx`)과 Flow 판 캡처(`flow-data.ts` 의 `shot`)가 함께 쓰는 이름. 바꾸면 둘 다 고친다.
캡처 파일 이름은 `<id>-<state>` (예: `ED-proposing`).

| 화면 id | 상태 key (첫 번째가 기본) |
|---|---|
| HM | `first` 처음(목록 없음) · `list` 목록 있음 · `noai` AI 연결 없음 배너 · `new` 새 브랜드 칸 채우는 중 |
| ED | `proposed` 6안 도착 · `empty` 제안 전 · `proposing` 제안 중(6칸 차오름) · `partial` 일부 탈락 · `vary` 고른 안 + 변형 4 · `letters` 글자 탭 · `upload` 올리기 탭 · `view-icon` 앱 아이콘 3D · `view-logo` 로고 · `view-small` 작은 크기 · `view-og` 공유 카드 · `view-home` 홈 화면 격자 · `rendering` 3D 그리는 중 · `actual` 실제 크기 · `props` 오른쪽 속성 · `checks-zero` 점검 0개 · `checks` 점검 있음 · `ai-log` AI 기록 · `versions` 판 목록 · `need-ai` AI 연결 필요 시트 · `mobile` 폰 폭 |
| EX | `default` 기본 · `warn` 남은 점검 경고 · `packing` 묶는 중 · `done` 끝 |
| GD | `default` 가이드 |
| ST | `off` 브리지 꺼짐 · `on` 켜짐(모델 이름) · `error` 오류 |
