// Livery Flow 판 데이터. 정본: docs/design/LIVERY-FLOW.md (2026-12-07 설계판)
// 칸 문구는 문서 문구 그대로. flow-data.test.ts 가 단계 수 합계와 칩의 대상 흐름을 검사한다.

/** flow: 다른 흐름으로 이어짐(노랑) · out: 바깥(회색) · note: 덧붙임(흰) */
export type ChipKind = 'flow' | 'out' | 'note'

export interface Chip {
  k: ChipKind
  text: string
  /** k 가 flow 일 때 이어지는 흐름 번호. 예: F8 */
  to?: string
  /** 그 흐름 안의 단계 번호 */
  step?: number
}

export interface FlowStep {
  /** 흐름 안 단계 번호 */
  n: number
  /** 화면 ID. HM · ED · ED-T · ED-L · ED-C · ED-R · ED-B · ED-S · EX · GD · ST */
  sid: string
  /** 문서의 화면 칸 문구 */
  screen: string
  route: string
  tap?: string
  chips: Chip[]
  /** 와이어 캡처 `<화면 id>-<상태 key>`. 비면 화면 ID 이름표를 보여 준다 */
  shot?: string
}

export interface Flow {
  id: string
  title: string
  /** 흐름 목록 표의 단계 수 */
  stepCount: number
  tasks: string
  spine: boolean
  who?: string
  /** 찍기 위한 상태 */
  shootState?: string
  /** 끝나는 곳 */
  ends?: string
  steps: FlowStep[]
}

const to = (text: string, flow: string, step?: number): Chip => ({ k: 'flow', text, to: flow, step })
const out = (text: string): Chip => ({ k: 'out', text })
const note = (text: string): Chip => ({ k: 'note', text })

const s = (n: number, sid: string, shot: string, screen: string, route: string, tap: string | undefined, chips: Chip[] = []): FlowStep => ({
  n,
  sid,
  shot,
  screen,
  route,
  tap,
  chips,
})


export const FLOWS: Flow[] = [
  {
    id: 'F1',
    title: '첫 방문 · 예시로 열어 보기',
    stepCount: 5,
    tasks: 'K1',
    spine: false,
    who: 'LD 「Open Livery」을 누른 첫 방문자. AI 연결이 없다.',
    shootState: '예시 브랜드 셋은 고정 데이터. 기기 저장 비움, AI 연결 없음.',
    ends: '예시를 「내 브랜드로 복사」하거나 HM 으로 돌아감.',
    steps: [
      s(1, 'HM', 'HM-first', 'HM 처음', '/', 'LD 「Open Livery」', [
        out('LD 에서 옴'),
        note('AI 연결 없음 배너는 보이되 막지 않음'),
      ]),
      s(2, 'HM', 'HM-first', 'HM 예시 카드', '/', '예시 카드 셋 중 하나'),
      s(3, 'ED', 'ED-proposed', 'ED 예시 · AI 제안 탭', '/b/:id', '(자동) 예시 6안이 이미 있음'),
      s(4, 'ED', 'ED-view-icon', 'ED 보기 탭', '/b/:id?view=icon', '보기 탭 넘겨 봄', [to('끼워 보기 → F8', 'F8')]),
      s(5, 'ED', 'ED-proposed', 'ED 예시 끝', '/b/:id', '「내 브랜드로 복사」 또는 HM 으로 돌아감'),
    ],
  },
  {
    id: 'F2',
    title: '새 브랜드 · 문장으로 6안 받기 [AI]',
    stepCount: 4,
    tasks: 'K1',
    spine: true,
    ends: '6칸 모두 도착 또는 탈락 표시. 첫 안이 가운데 장면에 놓임.',
    steps: [
      s(1, 'HM', 'HM-new', 'HM 새 브랜드', '/', '이름 + 한 문장, 느낌 칩 선택 → 「만들기」', [to('연결 없음 → F12', 'F12')]),
      s(2, 'ED', 'ED-proposing', 'ED 왼쪽 · 6칸 차오름', '/b/:id', '(자동) 6칸이 자리 잡고 차오름', [
        note('도착하는 대로 평면 심볼 + 이유'),
        note('멈추기를 누르면 받은 것까지만 남김'),
      ]),
      s(3, 'ED', 'ED-partial', 'ED 왼쪽 · 검사 탈락 칸', '같은 곳', '「이 칸만 다시」', [
        note('검사 탈락 칸은 이유 표시'),
        note('6개 다 탈락 → 「다시 제안」과 문장 고치기 권함'),
      ]),
      s(4, 'ED', 'ED-proposed', 'ED 6안 도착', '같은 곳', '(자동) 첫 안이 가운데 장면에 놓임'),
    ],
  },
  {
    id: 'F3',
    title: 'AI 없이 · 글자 로고나 SVG 로 시작',
    stepCount: 3,
    tasks: 'K1',
    spine: false,
    ends: '고른 것이 지금 마크가 되고 판 하나 생김.',
    steps: [
      s(1, 'ED-L', 'ED-letters', 'ED-L 글자 탭', '/b/:id', '탭 「글자」', [
        note('모노그램(첫 글자) · 엠블럼(세 글자까지) · 워드마크 중 고름'),
      ]),
      s(2, 'ED-L', 'ED-upload', 'ED-L 올리기 탭', '같은 곳', '탭 「올리기」 → SVG 하나 올림', [
        note('검사: 크기 · 경로 수'),
        note('SVG 가 읽히지 않음 → 이유 한 줄, 판 안 만듦'),
      ]),
      s(3, 'ED-R', 'ED-versions', 'ED-R 판 탭', '같은 곳', '(자동)', [note('고른 것이 지금 마크가 되고 판 하나 생김')]),
    ],
  },
  {
    id: 'F4',
    title: '고르기 · 변형 받기 [AI]',
    stepCount: 4,
    tasks: 'K1',
    spine: true,
    ends: '고른 안이 지금 판. 이전 안은 판 탭에 남음.',
    steps: [
      s(1, 'ED-L', 'ED-proposed', 'ED-L 6안 카드', '/b/:id', '6안 중 하나 누름', [note('가운데에 놓임')]),
      s(2, 'ED-L', 'ED-proposed', 'ED-L 변형 축', '같은 곳', '「변형」 축 하나 고름(굵기 · 끝 · 기울기 · 닫힘)'),
      s(3, 'ED-L', 'ED-vary', 'ED-L 변형 4칸', '같은 곳', '4칸 도착 → 하나 고름'),
      s(4, 'ED-R', 'ED-versions', 'ED-R 판 탭', '같은 곳', '(자동)', [note('고른 안이 지금 판. 이전 안은 판 탭에 남음')]),
    ],
  },
  {
    id: 'F5',
    title: '색 · 글꼴 · 재질 맞추기',
    stepCount: 5,
    tasks: 'K2',
    spine: true,
    ends: '바꿀 때마다 가운데가 바로 바뀜. 손을 멈추면 1초 뒤 판 저장.',
    steps: [
      s(1, 'ED-R', 'ED-props', 'ED-R 속성 탭 · 색', '/b/:id', '색 역할 넷(주 · 보조 · 글자 · 바탕)', [
        note('추천 짝 8에서 고르거나 직접'),
        to('대비 부족 색 → 점검 탭 수에 바로 반영 (F6)', 'F6'),
      ]),
      s(2, 'ED-R', 'ED-props', 'ED-R 속성 탭 · 글꼴', '같은 곳', '글꼴 짝 6'),
      s(3, 'ED-R', 'ED-view-icon', 'ED-R 속성 탭 · 재질', '같은 곳', '재질 넷(유리 · 유약 · 사틴 · 클레이)'),
      s(4, 'ED-R', 'ED-view-icon', 'ED-R 속성 탭 · 바탕 · 각도 · 빛', '같은 곳', '바탕 · 각도 · 빛'),
      s(5, 'ED-C', 'ED-versions', 'ED-C 가운데 장면', '같은 곳', '(자동) 손을 멈추면 1초 뒤 판 저장', [
        note('바꿀 때마다 가운데가 바로 바뀜'),
      ]),
    ],
  },
  {
    id: 'F6',
    title: '점검 읽기 · 안전한 것 고치기',
    stepCount: 4,
    tasks: 'K2',
    spine: false,
    ends: '고친 결과가 「고침」 판으로 하나 생김.',
    steps: [
      s(1, 'ED-T', 'ED-checks', 'ED-T 점수', '/b/:id', '위 줄 점수나 점검 탭'),
      s(2, 'ED-R', 'ED-checks', 'ED-R 점검 항목', '같은 곳', '항목 하나', [note('항목마다 무엇 · 어디(작은 크기 그림에 표시)')]),
      s(3, 'ED-R', 'ED-checks', 'ED-R 점검 탭 · 고치기', '같은 곳', '「안전한 것 고치기」', [note('굵기 올림, 대비 맞춤, 여백')]),
      s(4, 'ED-R', 'ED-versions', 'ED-R 판 탭', '같은 곳', '(자동)', [note('고친 결과가 「고침」 판으로 하나 생김')]),
    ],
  },
  {
    id: 'F7',
    title: 'AI 에게 고쳐 달라기 · 자기 렌더 보고 고침 [AI]',
    stepCount: 5,
    tasks: 'K2',
    spine: true,
    ends: '최종이 새 판. 마음에 안 들면 판 탭에서 되돌림.',
    steps: [
      s(1, 'ED-R', 'ED-ai-log', 'ED-R AI 탭 지시 한 줄', '/b/:id', '도구 줄 「AI 고치기」 또는 AI 탭 지시 한 줄', [to('연결 없음 → F12', 'F12')]),
      s(2, 'ED', 'ED-rendering', 'ED Livery 가 그림', '같은 곳', '(자동) 32px · 1024 를 그려 AI 에게 줌'),
      s(3, 'ED-R', 'ED-ai-log', 'ED-R AI 탭 · 고침', '같은 곳', '(자동) AI 가 찾은 것과 고친 획', [
        note('다시 그려 한 번 더(최대 두 번)'),
      ]),
      s(4, 'ED-R', 'ED-ai-log', 'ED-R AI 탭 · 기록', '같은 곳', '초안 · 고침 · 최종 세 칸 확인'),
      s(5, 'ED-R', 'ED-versions', 'ED-R 판 탭', '같은 곳', '(자동)', [
        note('최종이 새 판'),
        to('마음에 안 들면 판 탭에서 되돌림 → F11', 'F11'),
      ]),
    ],
  },
  {
    id: 'F8',
    title: '끼워 보기 (홈 화면 · 탭 · 공유 카드 · 다크)',
    stepCount: 4,
    tasks: 'K2',
    spine: false,
    ends: '보기만, 데이터 안 바뀜.',
    steps: [
      s(1, 'ED-C', 'ED-view-home', 'ED-C 홈 화면 격자', '/b/:id?view=home', '보기 탭 「홈 화면 격자」', [note('다른 앱 아이콘 사이')]),
      s(2, 'ED-C', 'ED-view-small', 'ED-C 작은 크기', '/b/:id?view=small', '보기 탭 「작은 크기」', [note('브라우저 탭 16px')]),
      s(3, 'ED-C', 'ED-view-og', 'ED-C 공유 카드', '/b/:id?view=og', '보기 탭 「공유 카드」'),
      s(4, 'ED-C', 'ED-view-logo', 'ED-C 다크 · 라이트', '같은 곳', '밝은 · 어두운 바탕 전환', [note('보기만, 데이터 안 바뀜')]),
    ],
  },
  {
    id: 'F9',
    title: '킷 받기',
    stepCount: 5,
    tasks: 'K3',
    spine: true,
    ends: '<name>-brand-kit.zip 저장, 시트에 「가이드 열기」.',
    steps: [
      s(1, 'ED-T', 'ED-props', 'ED-T Export', '/b/:id', '위 Export 또는 단계 3'),
      s(2, 'EX', 'EX-default', 'EX 킷 조각 체크', '/b/:id/export', '조각 체크(기본 전부)'),
      s(3, 'EX', 'EX-warn', 'EX 남은 점검 경고', '같은 곳', '(자동) 남은 점검이 있으면 경고 줄', [note('받기는 막지 않음(IA 8절 4)')]),
      s(4, 'EX', 'EX-packing', 'EX 묶는 중', '같은 곳', '「받기」', [
        note('3D 크기별 렌더'),
        note('3D 렌더 실패 → 그 조각만 빼고 묶고 이유 표시'),
      ]),
      s(5, 'EX', 'EX-done', 'EX 끝', '같은 곳', '「가이드 열기」(선택)', [
        note('<name>-brand-kit.zip 저장'),
        to('가이드 → F10', 'F10'),
      ]),
    ],
  },
  {
    id: 'F10',
    title: '가이드 보기 · PDF',
    stepCount: 3,
    tasks: 'K3',
    spine: false,
    ends: '같은 PDF 가 zip 의 guide/ 에도 있음.',
    steps: [
      s(1, 'EX', 'EX-done', 'EX 가이드 열기', '/b/:id/export', '「가이드 열기」 또는 ED 메뉴'),
      s(2, 'GD', 'GD-default', 'GD 가이드', '/g/:id', '(자동) 한 줄 → 심볼 · 로고 → 색 → 글꼴 → 적용 예 → 쓰지 마세요'),
      s(3, 'GD', 'GD-default', 'GD 인쇄', '같은 곳', '브라우저 인쇄 → PDF', [note('같은 PDF 가 zip 의 guide/ 에도 있음')]),
    ],
  },
  {
    id: 'F11',
    title: '다시 열기 · 판 되돌리기',
    stepCount: 4,
    tasks: 'K4',
    spine: false,
    ends: '판은 지우지 않음(지우기는 브랜드 단위).',
    steps: [
      s(1, 'HM', 'HM-list', 'HM 목록', '/', '이 기기 브랜드 목록의 카드'),
      s(2, 'ED', 'ED-proposed', 'ED 마지막 판 · 보기', '/b/:id', '(자동) 마지막 판 · 보기로 열림'),
      s(3, 'ED-R', 'ED-versions', 'ED-R 판 탭', '같은 곳', '이전 판 누름', [note('미리보기')]),
      s(4, 'ED-R', 'ED-versions', 'ED-R 「이 판으로」', '같은 곳', '「이 판으로」', [note('새 판으로 복사. 판은 지우지 않음')]),
    ],
  },
  {
    id: 'F12',
    title: 'AI 연결이 없을 때 · 연결하고 돌아오기 [AI]',
    stepCount: 5,
    tasks: 'K1 · K2',
    spine: false,
    ends: '연결되면 상태 줄 「AI 연결됨 · 모델」.',
    steps: [
      s(1, 'ED-S', 'ED-need-ai', 'ED-S AI 연결 필요 시트', '/b/:id 위', '[AI] 버튼을 누름, 브리지 꺼짐', [
        note('Claude Code · Codex 중 있는 것'),
        to('둘 다 없음 → F3(AI 없이) 권함', 'F3'),
      ]),
      s(2, 'ED-S', 'ED-need-ai', 'ED-S 켜는 명령', '같은 곳', '브리지 켜는 명령 한 줄 복사'),
      s(3, 'ST', 'ST-off', 'ST AI 연결 · 꺼짐', '/settings', '연결 확인'),
      s(4, 'ST', 'ST-on', 'ST AI 연결 · 켜짐', '같은 곳', '(자동) 모델 이름 표시'),
      s(5, 'ED-B', 'ED-proposing', 'ED-B 아래 상태 줄', '/b/:id', '(자동) 누르던 일 이어 감', [note('상태 줄 「AI 연결됨 · 모델」')]),
    ],
  },
]

/** 척추 흐름 순서 */
export const SPINE = ['F2', 'F4', 'F5', 'F7', 'F9']

export const FLOW_TOTAL_NOTE = '합계 12흐름 · 51단계. 척추는 F2 → F4 → F5 → F7 → F9.'

/** 시트 칸 여부: 내보내기 시트(EX)와 AI 연결 필요 시트(ED-S) */
export const isSheet = (sid: string): boolean => sid === 'EX' || sid === 'ED-S'

/** 와이어 상태 약속(docs/design/WIRE-STATES.md 표). shot 은 `<화면 id>-<상태 key>` 로 이 안의 이름만 쓴다 */
export const WIRE_STATE_KEYS: Record<string, string[]> = {
  HM: ['first', 'list', 'noai', 'new'],
  ED: [
    'proposed', 'empty', 'proposing', 'partial', 'vary', 'letters', 'upload', 'view-icon', 'view-logo', 'view-small',
    'view-og', 'view-home', 'rendering', 'actual', 'props', 'checks-zero', 'checks', 'ai-log', 'versions', 'need-ai', 'mobile',
  ],
  EX: ['default', 'warn', 'packing', 'done'],
  GD: ['default'],
  ST: ['off', 'on', 'error'],
}
