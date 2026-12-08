import { zipSync, unzipSync, type Zippable } from 'fflate'

export type Files = Record<string, string | Uint8Array>
const enc = new TextEncoder()

/** 킷 파일 모음을 `<root>/…` 아래에 넣은 zip 으로 묶음 */
export function zipKit(root: string, files: Files): Uint8Array {
  const z: Zippable = {}
  for (const [p, v] of Object.entries(files)) z[`${root}/${p}`] = typeof v === 'string' ? enc.encode(v) : v
  return zipSync(z, { level: 6 })
}
export const zipList = (zip: Uint8Array): string[] => Object.keys(unzipSync(zip)).sort()
