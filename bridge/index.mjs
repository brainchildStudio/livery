#!/usr/bin/env node
// Livery 로컬 브리지. 앱이 부르면 이 컴퓨터의 claude, codex CLI 를 띄워 글을 돌려줌.
// 실행: npx livery-bridge  또는  pnpm bridge   (기본 포트 8791, 127.0.0.1 에만 bind)
// 시작할 때 무작위 연결 코드를 찍음. 앱 설정의 「연결 코드」 칸에 붙여 넣으면 요청마다 x-livery-token 헤더로 보냄
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { AGENT_IDS, MODEL_RE, askAgent, decodePng, probe } from './agents.mjs'

export const DEFAULT_PORT = 8791
const MAX_BODY = 24 * 1024 * 1024
const MAX_IMAGES = 4
const MAX_PROMPT = 200_000
const DEFAULT_TIMEOUT = 180_000
const MAX_TIMEOUT = 300_000
/** 화면 목록용 모델. id 를 비우면 CLI 기본값을 씀 */
const MODELS = {
  claude: [{ id: '', label: 'CLI 기본값' }, { id: 'sonnet', label: 'Sonnet' }, { id: 'opus', label: 'Opus' }, { id: 'haiku', label: 'Haiku' }],
  codex: [{ id: '', label: 'CLI 기본값' }],
}
const TOKEN_HEADER = 'x-livery-token'
const APP_ORIGINS = ['https://app.livery.brainchild.studio']

const digest = (v) => createHash('sha256').update(String(v)).digest()

/** origins: 개발용으로 더 허용할 출처(env LIVERY_DEV_ORIGINS). localhost 아무 포트는 허용하지 않음 */
export function createBridge({ commands = { claude: 'claude', codex: 'codex' }, maxConcurrent = 2, origins = [], token = randomBytes(16).toString('hex'), log = () => {} } = {}) {
  let active = 0
  const tokenOk = (t) => typeof t === 'string' && timingSafeEqual(digest(t), digest(token))
  const allowed = (o) => !o || APP_ORIGINS.includes(o) || origins.includes(o)
  const hostOk = (h) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h ?? '')

  const send = (res, status, body, origin) => {
    const headers = { 'content-type': 'application/json; charset=utf-8', vary: 'Origin' }
    if (origin && allowed(origin)) headers['access-control-allow-origin'] = origin
    res.writeHead(status, headers)
    res.end(JSON.stringify(body))
  }
  const readBody = (req) => new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) { reject(Object.assign(new Error('요청이 너무 큼'), { status: 413 })); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

  async function status() {
    const agents = {}
    await Promise.all(AGENT_IDS.map(async (id) => {
      const version = await probe(commands[id])
      agents[id] = { installed: !!version, version, models: version ? MODELS[id] : [] }
    }))
    return { ok: true, name: 'livery', agents, busy: active, max: maxConcurrent }
  }

  async function ask(body) {
    if (!AGENT_IDS.includes(body.agent)) throw Object.assign(new Error('agent 는 claude 나 codex'), { status: 400 })
    if (typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > MAX_PROMPT) throw Object.assign(new Error('prompt 가 비었거나 너무 김'), { status: 400 })
    const model = body.model ? String(body.model) : ''
    if (model && !MODEL_RE.test(model)) throw Object.assign(new Error('모델 이름이 올바르지 않음'), { status: 400 })
    const imgs = Array.isArray(body.images) ? body.images : []
    if (imgs.length > MAX_IMAGES) throw Object.assign(new Error(`이미지는 ${MAX_IMAGES}장까지`), { status: 400 })
    let pngs
    try { pngs = imgs.map(decodePng) } catch (e) { throw Object.assign(e, { status: 400 }) }
    const timeoutMs = Math.min(MAX_TIMEOUT, Math.max(1000, Number(body.timeoutMs) || DEFAULT_TIMEOUT))
    if (active >= maxConcurrent) throw Object.assign(new Error('이미 일하는 중. 잠시 뒤 다시'), { status: 429 })
    active++
    const t0 = Date.now()
    try {
      const text = await askAgent({ agent: body.agent, model, prompt: body.prompt, pngs, timeoutMs, commands })
      return { text, ms: Date.now() - t0 }
    } finally { active-- }
  }

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin
    try {
      if (!hostOk(req.headers.host)) return send(res, 403, { error: 'host 거절' })
      if (!allowed(origin)) return send(res, 403, { error: '허용되지 않은 출처' })
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'access-control-allow-origin': origin ?? '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': `content-type, ${TOKEN_HEADER}`,
          'access-control-allow-private-network': 'true',
          'access-control-max-age': '600',
          vary: 'Origin',
        })
        return res.end()
      }
      if (!tokenOk(req.headers[TOKEN_HEADER])) return send(res, 401, { error: '연결 코드가 없거나 맞지 않음' }, origin)
      const path = (req.url ?? '').split('?')[0]
      if (req.method === 'GET' && path === '/status') return send(res, 200, await status(), origin)
      if (req.method === 'POST' && path === '/ask') {
        let body
        try { body = JSON.parse(await readBody(req)) } catch (e) { if (e.status) throw e; throw Object.assign(new Error('JSON 이 아님'), { status: 400 }) }
        const out = await ask(body)
        log(`ask ${body.agent} ${out.ms}ms`)
        return send(res, 200, out, origin)
      }
      return send(res, 404, { error: '없는 주소' }, origin)
    } catch (e) {
      const code = e.status ?? (e.code === 'TIMEOUT' ? 504 : 500)
      // 직접 검사한 거절(4xx)과 시간 초과 말고는 CLI 의 stderr 가 섞일 수 있어 페이지로 돌려주지 않고 로그에만 남김
      if (!e.status && e.code !== 'TIMEOUT') log(`오류: ${e instanceof Error ? e.message : String(e)}`)
      send(res, code, { error: e.status || e.code === 'TIMEOUT' ? e.message : '실행 실패' }, origin)
    }
  })
  return { server, status, ask, token }
}

// npx 는 node_modules/.bin 의 링크로 부르므로 실제 경로로 비교
function isMain() {
  if (!process.argv[1]) return false
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
}

if (isMain()) {
  const port = Number(process.env.LIVERY_BRIDGE_PORT ?? DEFAULT_PORT)
  const extra = (process.env.LIVERY_DEV_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const { server, token } = createBridge({ origins: extra, log: (m) => console.log(m) })
  server.listen(port, '127.0.0.1', () => {
    console.log(`Livery 브리지가 http://127.0.0.1:${port} 에서 기다림 (Ctrl+C 로 끝냄)`)
    console.log(`연결 코드: ${token}`)
    console.log('앱 설정의 「연결 코드」 칸에 붙여 넣기. 코드는 브리지를 켤 때마다 새로 만들어짐')
  })
}
