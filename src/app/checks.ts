// 남은 점검: 마크 검사(오류·경고) + 색 대비가 쓰기 어려운 짝
import { contrastRows } from '../engine/guide.ts'
import { markReport } from '../engine/mark-check.ts'
import { toEngine, type BrandRec } from './model.ts'

export function brandChecks(rec: BrandRec): string[] {
  const b = toEngine(rec)
  if (!b) return []
  const r = markReport(b.mark)
  const out = [...r.errors, ...r.warnings]
  for (const row of contrastRows(b)) if (row.level === '쓰지 않음') out.push(`${row.pair} 대비 ${row.ratio} : 1, 읽기 어려움`)
  return out
}
