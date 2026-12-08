// 면 마크(v2) 샘플 브랜드 셋. 킷 샘플 시트에서 획 마크 샘플 옆에 나란히 보이려고 둠(마크는 src/library/marks-v2 에서 옮긴 것)
import type { Brand } from './brand.ts'

export const SAMPLES_V2: Brand[] = [
  {
    slug: 'fennel', name: 'Fennel', field: '허브 정원 키트 구독', mood: ['싱싱함', '정돈됨', '따뜻함'],
    line: '네 방향으로 자라는 허브를 한 상자에 담는 정원 키트',
    colors: { primary: '#2f8f6b', secondary: '#9bd9b8', ink: '#10261d', paper: '#f1f6f1' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'clay',
    mark: {
      kind: 'shapes', version: 2, id: 'leaf-cross', reason: '잎 넷이 네 방향으로 도는 꽃',
      fills: [{ mod: 'leaf', at: [4, 4], s: 22, repeat: { n: 4 } }, { start: [33, 28], ops: [['A', 28, 28, 5, 0, 180], ['A', 28, 28, 5, 180, 360]], ink: 'accent' }],
    },
  },
  {
    slug: 'sealight', name: 'Sealight', field: '문서 서명·공증 서비스', mood: ['믿음직함', '또렷함', '단정함'],
    line: '서명한 순간을 도장처럼 남기는 전자 서명',
    colors: { primary: '#6a3df0', secondary: '#c8b8ff', ink: '#1c1140', paper: '#f5f2ff', accent: '#ff7aa8' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'glaze',
    mark: {
      kind: 'shapes', version: 2, id: 'seal-twelve', reason: '열두 꼭지 도장에 구멍과 점',
      fills: [
        { start: [28, 2], ops: [['L', 32.918, 9.647], ['L', 41, 5.483], ['L', 41.435, 14.565], ['L', 50.517, 15], ['L', 46.353, 23.082], ['L', 54, 28], ['L', 46.353, 32.918], ['L', 50.517, 41], ['L', 41.435, 41.435], ['L', 41, 50.517], ['L', 32.918, 46.353], ['L', 28, 54], ['L', 23.082, 46.353], ['L', 15, 50.517], ['L', 14.565, 41.435], ['L', 5.483, 41], ['L', 9.647, 32.918], ['L', 2, 28], ['L', 9.647, 23.082], ['L', 5.483, 15], ['L', 14.565, 14.565], ['L', 15, 5.483], ['L', 23.082, 9.647]], minus: [{ start: [37, 28], ops: [['A', 28, 28, 9, 0, 180], ['A', 28, 28, 9, 180, 360]] }] },
        { start: [32.5, 28], ops: [['A', 28, 28, 4.5, 0, 180], ['A', 28, 28, 4.5, 180, 360]], ink: 'accent' },
      ],
    },
  },
  {
    slug: 'quadro', name: 'Quadro', field: '할 일 네 칸 플래너', mood: ['균형', '선명함', '가벼움'],
    line: '하루를 네 칸으로 나눠 채우는 플래너',
    colors: { primary: '#1f2a44', secondary: '#7d9cf0', ink: '#0d1220', paper: '#eff2f9', accent: '#f08a4b' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'satin',
    mark: {
      kind: 'shapes', version: 2, id: 'quad-pie', reason: '사분원 넷이 네 색으로 틈을 두고 모임',
      fills: [
        { mod: 'quarter', at: [4, 4], s: 22, rot: 180 }, { mod: 'quarter', at: [30, 4], s: 22, rot: 270, ink: 'secondary' },
        { mod: 'quarter', at: [30, 30], s: 22, ink: 'accent' }, { mod: 'quarter', at: [4, 30], s: 22, rot: 90, ink: 'ink' },
      ],
    },
  },
]
