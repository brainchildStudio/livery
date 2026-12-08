// Livery IA 판 데이터. 정본: docs/design/LIVERY-IA.md (2026-12-07 설계판)
// 칸 문구는 문서 문구 그대로. 화면 코드와 떼어 두고 ia-data.test.ts 가 화살표 대상을 검사한다.
// LD 랜딩은 별도 사이트라 열에 넣지 않고 IA_ROUTES 에만 적는다.

/** 상시 · 조건([AI]) · 시트 · 앱에서만(Livery 는 안 씀) · 다음 단계 */
export type Kind = 'now' | 'cond' | 'sheet' | 'app' | 'plan'

export interface Go {
  /** 칸 id, 그룹 id, 열 id 중 하나 */
  to: string
  label: string
}

export interface IaCell {
  id: string
  t: string
  kind: Kind
  /** 칸 오른쪽 위 표기. 예: [AI] */
  tag?: string
  /** 진입점(← 뒤) */
  from?: string
  lines?: string[]
  go?: Go[]
  /** 8절 결정 필요 번호 */
  q?: number[]
  kids?: IaCell[]
}

export interface IaGroup {
  id: string
  title?: string
  sub?: string
  /** 열 안에서 놓일 세로줄(0부터). 기본 0 */
  lane?: number
  cells: IaCell[]
}

export interface IaColumn {
  id: string
  label: string
  route?: string
  tag?: string
  question?: string
  lanes?: number
  groups: IaGroup[]
}

const c = (id: string, t: string, x: Partial<IaCell> = {}): IaCell => ({ id, t, kind: 'now', ...x })
const ai = (id: string, t: string, x: Partial<IaCell> = {}): IaCell => c(id, t, { kind: 'cond', tag: '[AI]', ...x })
const sheet = (id: string, t: string, x: Partial<IaCell> = {}): IaCell => c(id, t, { kind: 'sheet', ...x })
const plan = (id: string, t: string, x: Partial<IaCell> = {}): IaCell => c(id, t, { kind: 'plan', tag: '[다음]', ...x })

export const IA_COLUMNS: IaColumn[] = [
  {
    id: 'HM',
    label: 'HM 홈',
    route: '/',
    question: '이어서 열 브랜드가 뭐고, 새로 하나 시작하려면 어디를 누르나',
    groups: [
      {
        id: 'HM-main',
        cells: [
          c('HM-new', '새 브랜드(문장 칸 하나 + 이름 칸)', { go: [{ to: 'ED-L-cards', label: 'ED 왼쪽 6안' }] }),
          c('HM-list', '이 기기 브랜드 목록(아이콘 · 이름 · 고친 날)', { go: [{ to: 'ED', label: 'ED' }] }),
          c('HM-example', '예시로 열어 보기(3개, AI 없이)', { go: [{ to: 'ED-L-cards', label: 'ED (예시 6안)' }] }),
          c('HM-noai', 'AI 연결 없음 배너', {
            lines: ['보이되 막지 않음'],
            go: [{ to: 'ST-ai', label: 'ST AI 연결' }],
            q: [1],
          }),
          plan('HM-bundle', '여러 브랜드 묶음'),
        ],
      },
    ],
  },
  {
    id: 'ED',
    label: 'ED 편집기',
    route: '/b/:id',
    question: '지금 마크가 뭐고, 무엇을 바꾸거나 점검하고, 내보낼 수 있나',
    lanes: 3,
    groups: [
      {
        id: 'ED-T',
        title: 'ED-T 위 줄',
        lane: 0,
        cells: [
          c('ED-T-mark', '마크'),
          c('ED-T-step', '단계(1 Describe › 2 Refine › 3 Export)', { go: [{ to: 'EX', label: 'EX (단계 3)' }] }),
          c('ED-T-name', '가운데 브랜드 이름 칩'),
          c('ED-T-score', '점수 · 남은 점검', { go: [{ to: 'ED-R-check', label: 'ED-R 점검 탭' }] }),
          c('ED-T-share', '공유 링크 없음'),
          c('ED-T-export', 'Export 버튼', { go: [{ to: 'EX', label: 'EX' }], q: [4] }),
        ],
      },
      {
        id: 'ED-L',
        title: 'ED-L 왼쪽 「Marks」 패널',
        lane: 0,
        cells: [
          c('ED-L-tabs', '탭: AI 제안 · 글자(모노그램 · 엠블럼 · 워드마크) · 올리기(SVG)', {
            lines: ['글자 · 올리기는 AI 없이 씀'],
            q: [3],
          }),
          ai('ED-L-cards', 'AI 제안: 안 6개 카드(평면 심볼 + 이유 한 줄)', {
            kids: [ai('ED-L-vary', '고른 안 아래 변형 4', { lines: ['축 하나: 굵기 · 끝 · 기울기 · 닫힘'] })],
          }),
          ai('ED-L-ask', '아래 고정: 「다시 제안」 문장 칸', {
            lines: ['연결이 없으면'],
            go: [{ to: 'ED-S-sheet', label: 'ED-S AI 연결 필요' }],
            q: [1],
          }),
        ],
      },
      {
        id: 'ED-S',
        title: 'ED-S AI 연결 필요 시트',
        sub: '편집기 위',
        lane: 0,
        cells: [
          sheet('ED-S-sheet', 'AI 연결 필요', {
            tag: '[시트]',
            from: '[AI] 버튼, 브리지 꺼짐',
            lines: ['Claude Code · Codex 중 있는 것, 브리지 켜는 명령 한 줄 복사', '연결 확인 → 자동으로 누르던 일 이어 감'],
            go: [{ to: 'ST-ai', label: 'ST AI 연결' }],
            q: [1],
          }),
        ],
      },
      {
        id: 'ED-C',
        title: 'ED-C 가운데 장면',
        lane: 1,
        cells: [
          c('ED-C-view', '보기 탭: 심볼 · 앱 아이콘(3D) · 로고(가로 · 세로) · 작은 크기(16 · 32 · 64) · 공유 카드(OG) · 홈 화면 격자', {
            lines: ['3D 는 브라우저에서 그림'],
            q: [2],
          }),
          c('ED-C-bg', '밝은 · 어두운 바탕 전환'),
          c('ED-C-tools', '아래 도구 줄', {
            lines: ['확대 · 축소 · 되돌리기 · AI 고치기 · 평면/3D · 돌리기 · 실제 크기 · 각도 값'],
            go: [
              { to: 'ED-R-ai', label: 'AI 고치기 → ED-R AI 탭' },
              { to: 'ED-R-ver', label: '되돌리기(한 단계) → 판 탭' },
            ],
          }),
        ],
      },
      {
        id: 'ED-B',
        title: 'ED-B 아래 상태 줄',
        lane: 1,
        cells: [
          c('ED-B-bar', '이 기기에 저장됨 · 지금 판 · 남은 점검 · AI 연결 상태 · 언어', {
            go: [{ to: 'ST', label: 'ST' }],
          }),
        ],
      },
      {
        id: 'ED-next',
        title: 'ED 다음 단계',
        sub: '그리지 않음',
        lane: 1,
        cells: [plan('ED-next-edit', '좌표 손편집'), plan('ED-next-icon', 'Apple Icon Composer 레이어')],
      },
      {
        id: 'ED-R-props',
        title: 'ED-R 속성 탭',
        sub: '오른쪽 「Refine」 패널, 탭 넷',
        lane: 2,
        cells: [
          c('ED-R-stroke', '획', { lines: ['굵기 · 끝 모양 · 모서리'] }),
          c('ED-R-color', '색', { lines: ['역할 넷: 주 · 보조 · 글자 · 바탕', '추천 짝'] }),
          c('ED-R-font', '글꼴', { lines: ['제목 · 본문 짝'] }),
          c('ED-R-finish', '재질', { lines: ['유리 · 유약 · 사틴 · 클레이'] }),
          c('ED-R-look', '바탕 · 각도 · 빛'),
        ],
      },
      {
        id: 'ED-R-check',
        title: 'ED-R 점검 탭',
        sub: '오른쪽 「Refine」 패널, 탭 넷',
        lane: 2,
        cells: [
          c('ED-R-items', '점검 항목', { lines: ['16px 뭉개짐 · 대비 · 획 겹침 · 여백 · 단색 판'] }),
          c('ED-R-fixsafe', '「안전한 것 고치기」', {
            lines: ['AI 없음'],
            go: [{ to: 'ED-R-ver', label: '「고침」 판 생김' }],
          }),
        ],
      },
      {
        id: 'ED-R-ai',
        title: 'ED-R AI 탭',
        sub: '오른쪽 「Refine」 패널, 탭 넷',
        lane: 2,
        cells: [
          ai('ED-R-instr', '지시 한 줄'),
          ai('ED-R-log', 'AI 가 본 렌더와 고친 기록(초안 → 고침 → 최종)', {
            go: [{ to: 'ED-R-ver', label: '최종은 새 판' }],
          }),
        ],
      },
      {
        id: 'ED-R-ver',
        title: 'ED-R 판 탭',
        sub: '오른쪽 「Refine」 패널, 탭 넷',
        lane: 2,
        cells: [c('ED-R-list', '판 목록(AI · 내가 고침)'), c('ED-R-undo', '되돌리기', { lines: ['여러 단계'] })],
      },
    ],
  },
  {
    id: 'EX',
    label: 'EX 내보내기 시트',
    route: '/b/:id/export',
    tag: '[시트]',
    question: '킷에 무엇을 넣고, 남은 점검이 있어도 받을 수 있나',
    groups: [
      {
        id: 'EX-main',
        sub: '편집기 위',
        cells: [
          sheet('EX-parts', '킷 조각 체크(심볼 · 로고 · 앱 아이콘 · 웹 · 색 · 글꼴 · 가이드 · brand.json), 기본 전부'),
          sheet('EX-warn', '남은 점검이 있으면 위에 경고(받기는 막지 않음)', { q: [4] }),
          sheet('EX-zip', 'zip 받기'),
          sheet('EX-guide', '가이드 열기', { go: [{ to: 'GD', label: 'GD' }] }),
          plan('EX-next', '명함 · SNS 커버'),
        ],
      },
    ],
  },
  {
    id: 'GD',
    label: 'GD 가이드',
    route: '/g/:id',
    question: '이 브랜드를 어떻게 쓰라는 건지 한 장으로 어디서 보나',
    groups: [
      {
        id: 'GD-main',
        cells: [
          c('GD-read', '이 기기에서 열리는 읽기 화면'),
          c('GD-order', '순서: 한 줄 → 심볼 · 로고 → 색 → 글꼴 → 적용 예 → 쓰지 마세요'),
          c('GD-pdf', '인쇄하면 PDF', { lines: ['같은 PDF 가 zip 의 guide/ 에도 있음'] }),
        ],
      },
    ],
  },
  {
    id: 'ST',
    label: 'ST 설정',
    route: '/settings',
    question: 'AI 가 어떻게 연결돼 있고, 이 기기에 무엇이 저장돼 있나',
    groups: [
      {
        id: 'ST-main',
        cells: [
          ai('ST-ai', 'AI 연결: 로컬 브리지(Claude Code · Codex) 상태 · 여는 법 · 모델 고르기', { q: [1] }),
          c('ST-data', '언어 · 이 기기 데이터 지우기 · 브랜드 백업 내보내기 · 가져오기(JSON)'),
          c('ST-info', '정보: 라이선스(MIT), 글꼴 라이선스, GitHub'),
          plan('ST-next', '브라우저 키(킬른식 api) 연결'),
        ],
      },
    ],
  },
]

/** 칸 아래 칸까지 펼친 목록 */
export function flattenCells(cells: IaCell[]): IaCell[] {
  return cells.flatMap((x) => [x, ...flattenCells(x.kids ?? [])])
}

export const allIaCells = (): IaCell[] => IA_COLUMNS.flatMap((col) => col.groups.flatMap((g) => flattenCells(g.cells)))

/** 화살표가 가리킬 수 있는 id: 열, 그룹, 칸 */
export const iaTargetIds = (): Set<string> =>
  new Set([
    ...IA_COLUMNS.map((col) => col.id),
    ...IA_COLUMNS.flatMap((col) => col.groups.map((g) => g.id)),
    ...allIaCells().map((x) => x.id),
  ])

// 0절 표기
export const IA_LEGEND: { kind: Kind; mark: string; text: string }[] = [
  { kind: 'now', mark: '표기 없음', text: '첫 공개에 들어감' },
  { kind: 'cond', mark: '[AI]', text: '사용자 AI 연결이 있어야 됨. 없으면 F12 로 보냄' },
  { kind: 'sheet', mark: '[시트]', text: '편집기 위에 뜨는 시트' },
  { kind: 'plan', mark: '[다음]', text: '다음 단계. 자리만 잡아 두고 그리지 않음' },
]

// 2절 겹침 표
export const IA_OVERLAPS: { job: string; entry: string; note: string }[] = [
  { job: '새 심볼 받기', entry: 'HM 새 브랜드 / ED 왼쪽 「다시 제안」', note: '' },
  { job: '고치기', entry: 'ED 점검 「안전한 것 고치기」 / ED 도구 줄 「AI 고치기」 / AI 탭 지시', note: '「안전한 것 고치기」는 AI 없음' },
  { job: '내보내기', entry: 'ED 위 Export / 단계 3', note: '' },
  { job: '판 되돌리기', entry: '도구 줄 되돌리기 / 판 탭', note: '도구 줄은 한 단계, 판 탭은 여러 단계' },
]

// 3절 데이터 모델 (IndexedDB `livery`)
export const IA_VERSION_MODEL: { field: string; meaning: string }[] = [
  {
    field: '`Brand`',
    meaning:
      '`id` · `name` · `line` · `field?` · `mood` · `mark`(`kind`: strokes · monogram · emblem · wordmark · svg) · `colors`(primary · secondary · ink · paper) · `type`(head · body) · `look`(finish · angle · light · bg) · `stroke`(width · cap · join) · `versionId` · `createdAt` · `updatedAt`',
  },
  { field: '`Proposal`', meaning: '`id` · `brandId` · `batch` · `mark` · `reason` · `review?`. AI 6안 · 변형' },
  { field: '`Version`', meaning: '`id` · `brandId` · `parent?` · `by`(ai · me · fix) · `note` · `snapshot` · `meta?`(model · ms)' },
  { field: '`Review`', meaning: '`round`(0 · 1 · 2) · `shots`(32 · 1024) · `found` · `fixed`' },
  { field: '`Stroke`', meaning: '`start` · `ops`(L · A) · `lit?`. 어제 pen 문법 그대로' },
  { field: '격자 · 색', meaning: '격자 56, 각도는 도 · y 아래쪽. 색은 hex 가 아니라 역할 이름(핀치와 같음)' },
  { field: '킷', meaning: '저장하지 않는다. 받을 때마다 Brand 에서 다시 만든다' },
]

// 4절 상태
export const IA_STATES: { screen: string; states: string }[] = [
  { screen: 'HM', states: '처음(목록 없음) · 목록 있음 · AI 연결 없음 배너' },
  { screen: 'ED 왼쪽', states: '제안 전 · 제안 중(6칸 자리 잡고 차오름) · 6안 도착 · 일부 실패(검사 탈락 칸은 이유) · 고른 안 + 변형' },
  { screen: 'ED 가운데', states: '보기 탭 6개 각각 · 3D 그리는 중 · 실제 크기' },
  { screen: 'ED 오른쪽', states: '속성 · 점검 0개 · 점검 있음 · AI 기록(초안 · 고침 · 최종) · 판 목록' },
  { screen: 'EX', states: '기본 · 남은 점검 경고 · 묶는 중 · 끝' },
  { screen: 'ST', states: '브리지 꺼짐 · 켜짐(모델 이름) · 오류' },
  { screen: '폰 폭', states: '편집기는 세 칸 대신 가운데 장면 + 아래 시트(Marks · Refine 를 시트로)' },
]

// 5절 주소
export const IA_ROUTES: { path: string; screen: string }[] = [
  { path: 'livery.brainchild.studio', screen: 'LD 랜딩(별도 사이트, 이 판에는 그리지 않음)' },
  { path: '/', screen: 'HM' },
  { path: '/b/:id?view=mark|icon|logo|small|og|home&v=', screen: 'ED, 보기와 판' },
  { path: '/b/:id/export', screen: 'EX 시트 열린 ED' },
  { path: '/g/:id', screen: 'GD' },
  { path: '/settings', screen: 'ST' },
  { path: '/wire/<id>?state=', screen: '와이어 등록(킬른과 같은 자리, 설계 단계용)' },
]

// 7절 다음 단계 자리 (칸에는 [다음] 으로 붙어 있음)
export const IA_LATER: string[] = [
  '좌표 손편집, Apple Icon Composer 레이어, 명함 · SNS 커버, 여러 브랜드 묶음, 브라우저 키(킬른식 api) 연결.',
]

// 8절 결정 (제안, 확인 필요)
export const IA_DECISIONS: { n: number; what: string; proposal: string }[] = [
  {
    n: 1,
    what: 'AI 연결',
    proposal: '로컬 브리지만(핀치식)으로 시작. 킬른식 브라우저 키는 7절로 미룸',
  },
  {
    n: 2,
    what: '3D 렌더',
    proposal: 'Blender 없이 브라우저 three.js(어제 scene.js). 핀치와 달리 Blender 설치 필요 없음',
  },
  {
    n: 3,
    what: '글자 탭과 SVG 올리기',
    proposal: '글자 탭(모노그램 · 엠블럼 · 워드마크)과 SVG 올리기, 바탕 · 그라데이션',
  },
  {
    n: 4,
    what: '킷 받기와 남은 점검',
    proposal: '킷 받기는 점검이 남아도 막지 않음(킬른 굽기와 다름). 경고만',
  },
]
