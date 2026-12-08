// https 앱 출처에서 로컬 브리지 부르기 흉내: 자체 서명 https 서버가 app.livery.brainchild.studio 로 보이게 하고(호스트 매핑),
// 헤드리스 크롬이 http://127.0.0.1 브리지를 fetch 한다. 브리지가 받은 프리플라이트 헤더와 브라우저가 본 결과를 찍음. 배포·외부 접속 없음
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { createServer as https } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createBridge } from '../bridge/index.mjs'

const dir = mkdtempSync(join(tmpdir(), 'livery-tls-'))
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=app.livery.brainchild.studio', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem')], { stdio: 'ignore' })
const seen = []
const { server: bridge, token } = createBridge()
bridge.prependListener('request', (req) => seen.push({ method: req.method, url: req.url, origin: req.headers.origin, pna: req.headers['access-control-request-private-network'], acrm: req.headers['access-control-request-method'] }))
await new Promise((r) => bridge.listen(18791, '127.0.0.1', r))
const page = `<!doctype html><meta charset=utf-8><body>ok`
const app = https({ key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) }, (_q, s) => { s.setHeader('content-type', 'text/html'); s.end(page) })
await new Promise((r) => app.listen(18443, '127.0.0.1', r))
const browser = await chromium.launch({ headless: true, args: ['--ignore-certificate-errors', '--host-resolver-rules=MAP app.livery.brainchild.studio:443 127.0.0.1:18443', '--mute-audio'] })
const p = await browser.newPage()
await p.goto('https://app.livery.brainchild.studio/')
const out = await p.evaluate(async (token) => {
  const r = { origin: location.origin }
  try { const s = await fetch('http://127.0.0.1:18791/status', { headers: { 'x-livery-token': token } }); const j = await s.json(); r.status = { http: s.status, ok: j.ok, agents: Object.fromEntries(Object.entries(j.agents).map(([k, v]) => [k, v.installed])) } } catch (e) { r.status = String(e) }
  try { const a = await fetch('http://127.0.0.1:18791/ask', { method: 'POST', headers: { 'content-type': 'application/json', 'x-livery-token': token }, body: JSON.stringify({ agent: 'claude', prompt: '' }) }); r.ask = { http: a.status, body: await a.json() } } catch (e) { r.ask = String(e) }
  return r
}, token)
console.log(JSON.stringify({ browser: out, bridgeSaw: seen }, null, 1))
await browser.close(); app.close(); bridge.close()
