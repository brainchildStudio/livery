// 그림 한 장씩인 인쇄용 PDF 를 손으로 씀(헤드리스 크롬이 없어도 브라우저에서 만들어짐). 쪽마다 RGB 그림 하나(Flate 압축)
// MediaBox = 재단 + 사방 (재단 여백 + 표시 자리), TrimBox = 재단선, BleedBox = 재단 여백 바깥, 재단선 표시(크롭 마크)는 선으로 그림
import { zlibSync } from 'fflate'

export interface PdfGeom { trimW: number; trimH: number; bleed: number } // mm
export interface PdfPage { w: number; h: number; rgb: Uint8Array } // 재단 여백까지 포함한 그림의 픽셀
/** 재단선 바깥으로 표시가 차지하는 자리(재단 여백 + 이만큼) */
export const MARK_SLUG = 4
const MM = 72 / 25.4
const n = (v: number) => (+v.toFixed(2)).toString()
const enc = new TextEncoder()

export function cardPdf(pages: PdfPage[], g: PdfGeom): Uint8Array {
  const m = g.bleed + MARK_SLUG // 재단선에서 용지 끝까지(mm)
  const MW = (g.trimW + 2 * m) * MM, MH = (g.trimH + 2 * m) * MM
  const t = [m * MM, m * MM, (m + g.trimW) * MM, (m + g.trimH) * MM] // TrimBox (PDF 는 왼쪽 아래 원점)
  const bl = [t[0] - g.bleed * MM, t[1] - g.bleed * MM, t[2] + g.bleed * MM, t[3] + g.bleed * MM]
  // 재단선 표시: 재단 여백 바깥 0.5mm 에서 3mm 길이
  const a = (g.bleed + 0.5) * MM, z = (g.bleed + 3.5) * MM
  const marks: string[] = ['0 G 0.25 w']
  for (const [cx, cy, sx, sy] of [[t[0], t[1], -1, -1], [t[2], t[1], 1, -1], [t[0], t[3], -1, 1], [t[2], t[3], 1, 1]] as const) {
    marks.push(`${n(cx + sx * a)} ${n(cy)} m ${n(cx + sx * z)} ${n(cy)} l S`, `${n(cx)} ${n(cy + sy * a)} m ${n(cx)} ${n(cy + sy * z)} l S`)
  }

  const chunks: Uint8Array[] = []
  let len = 0
  const offsets: number[] = []
  const put = (b: Uint8Array) => { chunks.push(b); len += b.length }
  const text = (s: string) => put(enc.encode(s))
  const obj = (id: number, head: string, stream?: Uint8Array) => {
    offsets[id] = len
    if (!stream) { text(`${id} 0 obj\n${head}\nendobj\n`); return }
    text(`${id} 0 obj\n${head.replace(/>>$/, `/Length ${stream.length}>>`)}\nstream\n`); put(stream); text('\nendstream\nendobj\n')
  }

  text('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  obj(1, '<</Type /Catalog /Pages 2 0 R>>')
  obj(2, `<</Type /Pages /Kids [${kids}] /Count ${pages.length}>>`)
  pages.forEach((p, i) => {
    const pid = 3 + i * 3, cid = pid + 1, iid = pid + 2
    obj(pid, `<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(MW)} ${n(MH)}] /TrimBox [${t.map(n).join(' ')}] /BleedBox [${bl.map(n).join(' ')}] /Resources <</XObject <</Im0 ${iid} 0 R>>>> /Contents ${cid} 0 R>>`)
    const content = `q ${n(bl[2] - bl[0])} 0 0 ${n(bl[3] - bl[1])} ${n(bl[0])} ${n(bl[1])} cm /Im0 Do Q\n${marks.join('\n')}\n`
    obj(cid, '<<>>', enc.encode(content))
    obj(iid, `<</Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode>>`, zlibSync(p.rgb, { level: 6 }))
  })
  const count = 3 + pages.length * 3
  const xref = len
  text(`xref\n0 ${count}\n0000000000 65535 f \n`)
  for (let i = 1; i < count; i++) text(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  text(`trailer\n<</Size ${count} /Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`)

  const out = new Uint8Array(len)
  let o = 0
  for (const c of chunks) { out.set(c, o); o += c.length }
  return out
}
