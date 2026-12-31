// 화면과 상관없는 흐름 로직: 새 브랜드 -> 6안 -> 고르기 -> 속성 -> 판 저장·되돌리기
import { check, type AiAdapter, type Candidate } from './ai.ts'
import { aiMarkOf, srcOf } from '../engine/mark.ts'
import type { AnyMark, MarkSrc } from '../engine/mark.ts'
import { fromSample, newBrand, snapshotOf, uid, type BrandRec, type Proposal, type Review, type Snapshot, type Version } from './model.ts'
import { extractMarks, type Axis } from './ai-prompt.ts'
import type { Store } from './store.ts'

/** 같은 브랜드의 저장은 한 번에 하나씩. 읽고 합쳐 쓰는 사이에 다른 저장이 끼면 그 값이 사라짐 */
const queues = new Map<string, Promise<unknown>>()
function inTurn<T>(id: string, run: () => Promise<T>): Promise<T> {
  const p = (queues.get(id) ?? Promise.resolve()).then(run, run)
  const done = p.catch(() => {}).then(() => { if (queues.get(id) === done) queues.delete(id) })
  queues.set(id, done)
  return p
}
async function latest(store: Store, id: string): Promise<BrandRec> {
  const now = await store.getBrand(id)
  if (!now) throw new Error('브랜드 없음')
  return now
}

export async function createBrand(store: Store, name: string, line: string): Promise<BrandRec> {
  const rec = newBrand(name, line)
  await store.putBrand(rec)
  return rec
}

export async function openSample(store: Store, slug: string): Promise<BrandRec | null> {
  const rec = fromSample(slug)
  if (!rec) return null
  await store.putBrand(rec)
  await saveVersion(store, rec.id, 'me', '예시에서 열기')
  return (await store.getBrand(rec.id)) ?? null
}

/** 6안을 받아 저장. 화면은 onItem 으로 한 칸씩 채움 */
export async function proposeFor(store: Store, ai: AiAdapter, rec: BrandRec, onItem?: (c: Candidate, i: number) => void): Promise<Proposal[]> {
  const batch = (await store.listProposals(rec.id)).reduce((m, p) => Math.max(m, p.batch), 0) + 1
  const got = await ai.propose({ name: rec.name, line: rec.line, field: rec.field, mood: rec.mood }, onItem)
  const list: Proposal[] = got.map((c) => ({ id: uid(), brandId: rec.id, batch, mark: c.mark, reason: c.reason, errors: c.errors, kind: 'propose' as const }))
  await store.putProposals(list)
  return list
}

/** 탈락한 칸 하나만 다시 받아 같은 자리(같은 id)에 채움. 새 안이 또 탈락해도 이유만 바뀌어 남음 */
export async function rerollSlot(store: Store, ai: AiAdapter, rec: BrandRec, list: Proposal[], id: string): Promise<Proposal[]> {
  const i = list.findIndex((p) => p.id === id)
  if (i < 0 || !list[i].errors.length) return list
  const c = await ai.proposeOne({ name: rec.name, line: rec.line, field: rec.field, mood: rec.mood }, i, list[i].errors.slice(0, 1))
  const next: Proposal = { ...list[i], mark: c.mark, reason: c.reason, errors: c.errors }
  await store.putProposals([next])
  return list.map((p, k) => (k === i ? next : p))
}

/** AI 를 기다리는 동안 바꾼 이름·설명·색을 덮지 않게, 저장 직전에 다시 읽어 마크만 바꿈. 그 사이 지운 브랜드는 되살리지 않음 */
async function putMark(store: Store, from: BrandRec, mark: AnyMark, note: string, reviews?: Review[]): Promise<BrandRec> {
  return inTurn(from.id, async () => {
    // 기다리는 동안 심볼을 바꿨으면 그 심볼을 먼저 판으로 남김
    if (!sameJson((await latest(store, from.id)).mark, from.mark)) await keep(store, from.id, 'AI 적용 전 자동 저장')
    await store.putBrand({ ...await latest(store, from.id), mark: srcOf(structuredClone(mark)), updatedAt: Date.now() })
    return addVersion(store, from.id, 'ai', note, reviews)
  })
}

/** 지시 한 줄을 지금 심볼에 적용해 새 판(by ai, note 에 지시)으로 저장. 새 안이 검사에서 떨어지면 적용하지 않고 던짐 */
export async function instructFor(store: Store, ai: AiAdapter, rec: BrandRec, instruction: string): Promise<BrandRec> {
  const text = instruction.trim()
  const cur = aiMarkOf(rec.mark) // 글자·올린 SVG 심볼은 AI 지시 대상이 아님(LOGO-CARD 4-4)
  if (!cur || !text) return rec
  const c = await ai.revise(cur, text)
  if (c.errors.length) throw new Error(`고친 안이 검사에서 탈락: ${c.errors[0]}`)
  return putMark(store, rec, c.mark, `지시: ${text.length > 24 ? `${text.slice(0, 24)}…` : text}`)
}

/** AI 없이: 사용자가 자기 AI 에서 받아 붙여 넣은 글에서 마크를 뽑아 한 묶음으로 저장. 하나도 못 읽으면 던짐 */
export async function importProposals(store: Store, rec: BrandRec, text: string): Promise<Proposal[]> {
  const marks = extractMarks(text, 'paste').slice(0, 6)
  if (!marks.length) throw new Error('붙여 넣은 글에서 획 JSON 을 읽지 못함')
  const batch = (await store.listProposals(rec.id)).reduce((m, p) => Math.max(m, p.batch), 0) + 1
  const list: Proposal[] = marks.map((m) => { const c = check(m.id, m, m.reason || '붙여 넣은 안'); return { id: uid(), brandId: rec.id, batch, mark: c.mark, reason: c.reason, errors: c.errors, kind: 'propose' as const } })
  await store.putProposals(list)
  return list
}

export async function varyFor(store: Store, ai: AiAdapter, rec: BrandRec, axis?: Axis): Promise<Proposal[]> {
  const cur = aiMarkOf(rec.mark)
  if (!cur) return []
  const batch = (await store.listProposals(rec.id)).reduce((m, p) => Math.max(m, p.batch), 0) + 1
  const got = await ai.vary(cur, axis)
  const list: Proposal[] = got.map((c) => ({ id: uid(), brandId: rec.id, batch, mark: c.mark, reason: c.reason, errors: c.errors, kind: 'vary' as const }))
  await store.putProposals(list)
  return list
}

/** 검사 탈락 안은 고를 수 없음 */
export async function pickProposal(store: Store, rec: BrandRec, p: Proposal): Promise<BrandRec> {
  if (p.errors.length) throw new Error('검사에서 떨어진 안은 고를 수 없음')
  return inTurn(rec.id, async () => {
    // 판에 없는 심볼(글자·올린 SVG 등)은 바꾸기 전에 판으로 남김
    if ((await latest(store, rec.id)).mark) await keep(store, rec.id, '제안 고르기 전 자동 저장')
    await store.putBrand({ ...await latest(store, rec.id), mark: srcOf(structuredClone(p.mark)), updatedAt: Date.now() })
    return addVersion(store, rec.id, 'ai', `제안 고름: ${p.reason.split('.')[0]}`)
  })
}

export type BrandPatch = Partial<Pick<BrandRec, 'name' | 'line' | 'type' | 'finish' | 'mark' | 'bg'>> & { colors?: Partial<BrandRec['colors']> }

/** 바뀐 칸만 저장. 화면이 들고 있던 값이 낡았어도 그 사이 저장된 다른 칸(색은 역할마다)을 덮지 않음 */
export async function editBrand(store: Store, rec: BrandRec, patch: BrandPatch): Promise<BrandRec> {
  return inTurn(rec.id, async () => {
    const now = await latest(store, rec.id)
    const next: BrandRec = { ...now, ...patch, colors: { ...now.colors, ...patch.colors }, updatedAt: Date.now() }
    await store.putBrand(next)
    return next
  })
}

/** 이름을 따라 바뀐 심볼을 저장. 글꼴을 읽는 동안 이름이나 심볼이 또 바뀌었으면 두고 null */
export async function followMark(store: Store, id: string, name: string, from: MarkSrc | null, mark: MarkSrc | null): Promise<BrandRec | null> {
  return inTurn(id, async () => {
    const now = await latest(store, id)
    if (now.name !== name || !sameJson(now.mark, from)) return null
    const next: BrandRec = { ...now, mark, updatedAt: Date.now() }
    await store.putBrand(next)
    return next
  })
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const same = (a: Snapshot, b: Snapshot) => sameJson(a, b)

/** 마지막으로 저장한 판과 다르면 true */
export async function isDirty(store: Store, rec: BrandRec): Promise<boolean> {
  const v = rec.versionId ? await store.getVersion(rec.versionId) : undefined
  return !v || !same(v.snapshot, snapshotOf(rec))
}

/** 지금 상태를 새 판으로 저장. 저장 직전 상태의 판이 부모가 됨 */
export async function saveVersion(store: Store, brandId: string, by: Version['by'], note: string, reviews?: Review[]): Promise<BrandRec> {
  return inTurn(brandId, () => addVersion(store, brandId, by, note, reviews))
}

/** 저장 안 한 변경이 있으면 판으로 남김. inTurn 안에서만 부름 */
async function keep(store: Store, id: string, note: string): Promise<void> {
  if (await isDirty(store, await latest(store, id))) await addVersion(store, id, 'me', note)
}

/** inTurn 안에서만 부름 */
async function addVersion(store: Store, brandId: string, by: Version['by'], note: string, reviews?: Review[]): Promise<BrandRec> {
  const rec = await latest(store, brandId)
  const v: Version = { id: uid(), brandId, parent: rec.versionId ?? undefined, by, note, snapshot: snapshotOf(rec), at: Date.now(), ...(reviews ? { reviews } : {}) }
  await store.putVersion(v)
  const next = { ...rec, versionId: v.id }
  await store.putBrand(next)
  return next
}

/** 한 단계 되돌리기: 저장 안 한 변경이 있으면 마지막 판으로, 없으면 부모 판으로 */
export async function revert(store: Store, rec: BrandRec): Promise<BrandRec> {
  return inTurn(rec.id, async () => {
    const now = await latest(store, rec.id)
    const cur = now.versionId ? await store.getVersion(now.versionId) : undefined
    if (!cur) return now
    const target = (await isDirty(store, now)) ? cur : cur.parent ? await store.getVersion(cur.parent) : undefined
    if (!target) return now
    const next: BrandRec = { ...now, ...structuredClone(target.snapshot), versionId: target.id, updatedAt: Date.now() }
    await store.putBrand(next)
    return next
  })
}

/** 목록에서 고른 판으로 돌아감. 저장 안 한 변경이 있으면 먼저 판으로 남겨 되찾을 수 있게 함 */
export async function restoreVersion(store: Store, rec: BrandRec, v: Version): Promise<BrandRec> {
  return inTurn(rec.id, async () => {
    await keep(store, rec.id, '돌아가기 전 자동 저장')
    const next: BrandRec = { ...await latest(store, rec.id), ...structuredClone(v.snapshot), versionId: v.id, updatedAt: Date.now() }
    await store.putBrand(next)
    return next
  })
}

export const MAX_REVIEW = 2 // 보여 주고 고치게 하는 일은 최대 두 번(IA 6절)

/**
 * AI 고치기: 지금 마크를 그려 AI 에게 보여 주고 고친 획을 받음. 고친 안이 검사를 통과하면 다시 그려 한 번 더(최대 두 번).
 * 마크가 바뀌었으면 마지막 안을 새 판(by ai)으로 저장하고, 초안 → 고침 기록을 판에 붙임. 안 바뀌면 판은 만들지 않음
 */
export async function reviewFor(
  store: Store, ai: AiAdapter, rec: BrandRec, shotsOf: (mark: AnyMark) => Promise<string[]>, onStep?: (reviews: Review[]) => void,
): Promise<{ rec: BrandRec; reviews: Review[] }> {
  const start = aiMarkOf(rec.mark)
  if (!start) return { rec, reviews: [] }
  let mark: AnyMark = start
  const reviews: Review[] = []
  for (let round = 0; round < MAX_REVIEW; round++) {
    const r = await ai.review(mark, await shotsOf(mark), round)
    const found = [...r.found]
    let next: AnyMark | null = null
    if (r.mark) {
      const c = check(r.mark.id, r.mark, '')
      if (c.errors.length) found.push(`고친 안이 검사에서 탈락: ${c.errors[0]}`)
      else next = r.mark
    }
    reviews.push({ round: round as 0 | 1, shots: ['1024', '32'], found, fixed: !!next, mark })
    onStep?.([...reviews])
    if (!next) break
    mark = next
  }
  if (mark === start) return { rec: (await store.getBrand(rec.id)) ?? rec, reviews }
  const saved = await putMark(store, rec, mark, `AI 고치기 ${reviews.filter((x) => x.fixed).length}번`, reviews)
  return { rec: saved, reviews }
}
