import { describe, expect, test } from 'vitest'
import { IA_COLUMNS, IA_DECISIONS, allIaCells, iaTargetIds } from './ia-data'

describe('IA 데이터', () => {
  test('칸 id 는 겹치지 않는다', () => {
    const ids = [...IA_COLUMNS.map((c) => c.id), ...IA_COLUMNS.flatMap((c) => c.groups.map((g) => g.id)), ...allIaCells().map((x) => x.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('모든 화살표의 대상이 존재한다', () => {
    const targets = iaTargetIds()
    const gos = allIaCells().flatMap((x) => (x.go ?? []).map((g) => ({ from: x.id, to: g.to })))
    expect(gos.length).toBeGreaterThan(10)
    for (const g of gos) expect(targets.has(g.to), `${g.from} -> ${g.to}`).toBe(true)
  })

  test('결정 필요 4개가 모두 어느 칸에 붙어 있다', () => {
    expect(IA_DECISIONS.map((d) => d.n)).toEqual([1, 2, 3, 4])
    const used = new Set(allIaCells().flatMap((x) => x.q ?? []))
    for (const d of IA_DECISIONS) expect(used.has(d.n), `결정 ${d.n}`).toBe(true)
  })

  test('열은 HM · ED · EX · GD · ST 다섯 개(LD 랜딩은 별도 사이트)', () => {
    expect(IA_COLUMNS.map((c) => c.id)).toEqual(['HM', 'ED', 'EX', 'GD', 'ST'])
  })

  test('다음 단계 칸은 plan 이고 [다음] 표기가 붙는다', () => {
    const plans = allIaCells().filter((x) => x.kind === 'plan')
    expect(plans.length).toBe(5)
    for (const p of plans) expect(p.tag, p.id).toBe('[다음]')
  })

  test('[AI] 칸은 cond 이고 [AI] 표기가 붙는다', () => {
    const ais = allIaCells().filter((x) => x.kind === 'cond')
    expect(ais.length).toBeGreaterThan(3)
    for (const a of ais) expect(a.tag, a.id).toBe('[AI]')
  })
})
