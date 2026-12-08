// IndexedDB 저장소(이름은 brand-meta 의 dbName). 이름이 바뀌어도 옛 데이터 이전은 하지 않음
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { clampCard, DEFAULT_CARD_SIZE, sizeSpec, type CardOpts } from '../engine/card.ts'
import { SERVICE } from './brand-meta.ts'
import { normProposal, normSnapshot, normVersion, type BrandRec, type Proposal, type Version } from './model.ts'

interface Schema extends DBSchema {
  brands: { key: string; value: BrandRec; indexes: { updatedAt: number } }
  proposals: { key: string; value: Proposal; indexes: { brandId: string } }
  versions: { key: string; value: Version; indexes: { brandId: string } }
  cards: { key: string; value: { id: string } & CardOpts } // 명함 정보는 이 기기에만. 백업·brand.json 에 넣지 않음
}

export interface Store {
  putBrand(b: BrandRec): Promise<void>
  getBrand(id: string): Promise<BrandRec | undefined>
  listBrands(): Promise<BrandRec[]> // 고친 날 최신순
  deleteBrand(id: string): Promise<void>
  putProposals(p: Proposal[]): Promise<void>
  listProposals(brandId: string): Promise<Proposal[]>
  putVersion(v: Version): Promise<void>
  getVersion(id: string): Promise<Version | undefined>
  listVersions(brandId: string): Promise<Version[]> // 최신순
  getCard(brandId: string): Promise<CardOpts | undefined>
  putCard(brandId: string, card: CardOpts): Promise<void>
  clearAll(): Promise<void>
}

export async function openStore(name: string = SERVICE.dbName): Promise<Store> {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(name, 2, {
    upgrade(d, old) {
      if (old >= 1) { d.createObjectStore('cards', { keyPath: 'id' }); return }
      d.createObjectStore('brands', { keyPath: 'id' }).createIndex('updatedAt', 'updatedAt')
      d.createObjectStore('proposals', { keyPath: 'id' }).createIndex('brandId', 'brandId')
      d.createObjectStore('versions', { keyPath: 'id' }).createIndex('brandId', 'brandId')
      d.createObjectStore('cards', { keyPath: 'id' })
    },
  })
  return {
    putBrand: async (b) => { await db.put('brands', b) },
    getBrand: async (id) => { const r = await db.get('brands', id); return r && normSnapshot(r) },
    listBrands: async () => (await db.getAll('brands')).map(normSnapshot).sort((a, b) => b.updatedAt - a.updatedAt),
    deleteBrand: async (id) => {
      const tx = db.transaction(['brands', 'proposals', 'versions', 'cards'], 'readwrite')
      await tx.objectStore('brands').delete(id)
      await tx.objectStore('cards').delete(id)
      for (const n of ['proposals', 'versions'] as const)
        for (const k of await tx.objectStore(n).index('brandId').getAllKeys(id)) await tx.objectStore(n).delete(k)
      await tx.done
    },
    putProposals: async (list) => {
      const tx = db.transaction('proposals', 'readwrite')
      for (const p of list) await tx.store.put(p)
      await tx.done
    },
    listProposals: async (brandId) => (await db.getAllFromIndex('proposals', 'brandId', brandId)).flatMap((p) => normProposal(p) ?? []).sort((a, b) => a.batch - b.batch),
    putVersion: async (v) => { await db.put('versions', v) },
    getVersion: async (id) => { const v = await db.get('versions', id); return v && normVersion(v) },
    listVersions: async (brandId) => (await db.getAllFromIndex('versions', 'brandId', brandId)).map(normVersion).sort((a, b) => b.at - a.at),
    getCard: async (id) => { const r = await db.get('cards', id); return r && { info: clampCard(r.info), size: sizeSpec(r.size ?? DEFAULT_CARD_SIZE).id } },
    putCard: async (id, c) => { await db.put('cards', { id, info: clampCard(c.info), size: sizeSpec(c.size).id }) },
    clearAll: async () => { for (const n of ['brands', 'proposals', 'versions', 'cards'] as const) await db.clear(n) },
  }
}
