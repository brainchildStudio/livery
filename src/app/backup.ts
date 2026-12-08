// 브랜드 백업: 이 기기의 브랜드·제안·판을 JSON 한 파일로 내보내고 가져옴
import { checkColors, normProposal, normSnapshot, normVersion, type BrandRec, type Proposal, type Version } from './model.ts'
import type { Store } from './store.ts'

export interface Backup {
  app: 'livery'
  version: 1
  exportedAt: number
  brands: BrandRec[]
  proposals: Proposal[]
  versions: Version[]
}

export async function exportBackup(store: Store): Promise<Backup> {
  const brands = await store.listBrands()
  const proposals: Proposal[] = [], versions: Version[] = []
  for (const b of brands) {
    proposals.push(...(await store.listProposals(b.id)))
    versions.push(...(await store.listVersions(b.id)))
  }
  return { app: 'livery', version: 1, exportedAt: Date.now(), brands, proposals, versions }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** 글을 백업으로 읽음. 모양이 다르면 이유와 함께 던짐 */
export function parseBackup(text: string): Backup {
  let j: unknown
  try { j = JSON.parse(text) } catch { throw new Error('JSON 파일이 아님') }
  if (!isObj(j) || j.app !== 'livery') throw new Error('Livery 백업 파일이 아님')
  if (j.version !== 1) throw new Error('지원하지 않는 백업 버전')
  const arr = (k: string) => (Array.isArray(j[k]) ? (j[k] as unknown[]) : null)
  const brands = arr('brands'), proposals = arr('proposals'), versions = arr('versions')
  if (!brands || !proposals || !versions) throw new Error('백업 내용이 비어 있거나 깨짐')
  for (const b of brands) if (!isObj(b) || typeof b.id !== 'string' || typeof b.name !== 'string' || !isObj(b.colors) || !isObj(b.type)) throw new Error('브랜드 기록이 깨짐')
  for (const p of proposals) if (!isObj(p) || typeof p.id !== 'string' || typeof p.brandId !== 'string' || !isObj(p.mark)) throw new Error('제안 기록이 깨짐')
  for (const v of versions) if (!isObj(v) || typeof v.id !== 'string' || typeof v.brandId !== 'string' || !isObj(v.snapshot)) throw new Error('판 기록이 깨짐')
  for (const b of brands) if (!checkColors((b as Record<string, unknown>).colors)) throw new Error('색 값이 깨짐')
  for (const v of versions) if (!checkColors(((v as Record<string, unknown>).snapshot as Record<string, unknown>).colors)) throw new Error('색 값이 깨짐')
  // 마크는 읽을 때마다 다시 세움(올린 SVG 는 정리를 다시 거치고, 획·면의 좌표는 유한한 숫자만 남김)
  const out = j as unknown as Backup
  const proposalsOut: Proposal[] = []
  for (const p of out.proposals) { const n = normProposal(p); if (!n) throw new Error('제안 기록이 깨짐'); proposalsOut.push(n) }
  return { ...out, brands: out.brands.map(normSnapshot), proposals: proposalsOut, versions: out.versions.map(normVersion) }
}

/** 같은 id 는 덮어쓰고 나머지는 그대로 둠. 가져온 개수를 돌려줌 */
export async function importBackup(store: Store, b: Backup): Promise<{ brands: number; versions: number }> {
  for (const r of b.brands) await store.putBrand(r)
  await store.putProposals(b.proposals)
  for (const v of b.versions) await store.putVersion(v)
  return { brands: b.brands.length, versions: b.versions.length }
}
