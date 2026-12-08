import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { brandJSON } from '../engine/files.ts'
import { exportBackup } from './backup.ts'
import { SERVICE } from './brand-meta.ts'
import { createBrand } from './flow.ts'
import { toEngine } from './model.ts'
import { openStore } from './store.ts'

let n = 0
const fresh = () => openStore(`${SERVICE.dbName}-card-${++n}`)
const info = { name: '한소리', role: '디자이너', phone: '010-1234-5678', email: 'secret-card@example.com', web: 'example.com' }

describe('명함 정보 저장', () => {
  it('저장하고 다시 읽음, 규격도 함께, 모르는 규격은 기본으로', async () => {
    const s = await fresh()
    const a = await createBrand(s, 'Alpha', '')
    expect(await s.getCard(a.id)).toBeUndefined()
    await s.putCard(a.id, { info, size: '3.5x2in' })
    expect(await s.getCard(a.id)).toEqual({ info, size: '3.5x2in' })
    await s.putCard(a.id, { info, size: 'zz' as never })
    expect((await s.getCard(a.id))?.size).toBe('90x50')
  })
  it('백업 내보내기와 brand.json 에 명함 정보가 나오지 않음', async () => {
    const s = await fresh()
    const a = await createBrand(s, 'Alpha', '')
    await s.putCard(a.id, { info, size: '90x50' })
    const text = JSON.stringify(await exportBackup(s))
    for (const v of Object.values(info)) expect(text).not.toContain(v)
    const eb = toEngine((await s.getBrand(a.id))!)
    if (eb) for (const v of Object.values(info)) expect(brandJSON(eb, '90x50')).not.toContain(v)
  })
  it('브랜드를 지우면 명함 정보도 지워지고, 전체 지우기도 마찬가지', async () => {
    const s = await fresh()
    const a = await createBrand(s, 'Alpha', ''), b = await createBrand(s, 'Beta', '')
    await s.putCard(a.id, { info, size: '90x50' }); await s.putCard(b.id, { info, size: '90x50' })
    await s.deleteBrand(a.id)
    expect(await s.getCard(a.id)).toBeUndefined()
    expect(await s.getCard(b.id)).toBeDefined()
    await s.clearAll()
    expect(await s.getCard(b.id)).toBeUndefined()
  })
})
