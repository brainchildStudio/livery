// 서비스 이름이 바뀔 수 있어 화면에 나오는 이름·태그라인·색·저장소 이름은 여기서만 가져온다.
// (엔진 샘플 브랜드 Livery 는 서비스 이름과 별개라 src/engine/brand.ts 에 그대로 둠)
export const SERVICE = {
  name: 'Livery',
  tagline: 'AI가 그린 심볼을 브랜드 킷으로',
  taglineEn: 'Your AI draws the mark. Livery makes the kit.',
  accent: '#e4489b',
  dbName: 'livery',
  studioNo: '04',
} as const
