// 가짜 CLI 로 브리지의 spawn 인자·CORS·타임아웃·거절을 확인
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { codexEnv } from './agents.mjs'
import { createBridge } from './index.mjs'

const dir = mkdtempSync(join(tmpdir(), 'livery-fake-'))
const rec = join(dir, 'rec.json')
const fake = (name, body) => { const f = join(dir, name); writeFileSync(f, `#!/usr/bin/env node\n${body}`); chmodSync(f, 0o755); return f }
// 인자와 stdin 을 rec.json 에 적고, 모드에 따라 답함
const common = `
const fs=require('fs');const a=process.argv.slice(2);
if(a[0]==='--version'){console.log('fake 1.0');process.exit(0)}
let inp='';process.stdin.on('data',d=>inp+=d);process.stdin.on('end',()=>{
fs.writeFileSync(${JSON.stringify(rec)},JSON.stringify({args:a,stdin:inp,cwd:process.cwd()}));
`
const claude = fake('claude', `${common}
if(inp.includes('SLEEP')){setTimeout(()=>{},60000);return}
if(a.includes('stream-json')){console.log(JSON.stringify({type:'result',result:'IMG-OK',is_error:false}));return}
process.stdout.write('TEXT-OK')})`)
const codex = fake('codex', `${common}
const o=a[a.indexOf('-o')+1];fs.writeFileSync(o,'CODEX-OK')})`)

let server, base
const DEV = 'http://localhost:5173'
const bridge = createBridge({ commands: { claude, codex }, maxConcurrent: 1, origins: [DEV] })
const TK = { 'x-livery-token': bridge.token }
beforeAll(async () => { server = bridge.server; await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}` })
afterAll(() => server.close())
const post = (body, headers = {}) => fetch(`${base}/ask`, { method: 'POST', headers: { 'content-type': 'application/json', ...TK, ...headers }, body: JSON.stringify(body) })
const last = () => JSON.parse(readFileSync(rec, 'utf8'))
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

describe('브리지', () => {
  it('상태: 설치된 CLI·버전·모델', async () => {
    const j = await (await fetch(`${base}/status`, { headers: TK })).json()
    expect(j.agents.claude).toMatchObject({ installed: true, version: 'fake 1.0' })
    expect(j.agents.claude.models.map((m) => m.id)).toContain('sonnet')
  })
  it('claude: 프롬프트는 stdin, 인자는 배열, 임시 폴더 cwd, 모델 전달', async () => {
    const r = await post({ agent: 'claude', model: 'sonnet', prompt: '안녕; rm -rf / $(x)' })
    expect((await r.json()).text).toBe('TEXT-OK')
    const x = last()
    expect(x.stdin).toBe('안녕; rm -rf / $(x)')
    expect(x.args).toEqual(['-p', '--tools', '', '--no-session-persistence', '--disable-slash-commands', '--setting-sources', '', '--model', 'sonnet', '--output-format', 'text'])
    expect(x.cwd).toContain('livery-agent-')
    expect(existsSync(x.cwd)).toBe(false) // 끝나면 지움
  })
  it('claude + 이미지: stream-json 입력에 base64 가 들어감', async () => {
    const r = await post({ agent: 'claude', prompt: 'p', images: [`data:image/png;base64,${PNG}`] })
    expect((await r.json()).text).toBe('IMG-OK')
    const x = last()
    expect(x.args).toContain('stream-json')
    const m = JSON.parse(x.stdin)
    expect(m.message.content[0]).toMatchObject({ type: 'image', source: { data: PNG } })
    expect(m.message.content.at(-1)).toMatchObject({ type: 'text', text: 'p' })
  })
  it('codex: read-only, ephemeral, -i 이미지, 모델 -m', async () => {
    const r = await post({ agent: 'codex', model: 'gpt-x', prompt: 'hi', images: [PNG] })
    expect((await r.json()).text).toBe('CODEX-OK')
    const a = last().args
    expect(a.slice(0, 5)).toEqual(['exec', '--skip-git-repo-check', '-s', 'read-only', '--ephemeral'])
    expect(a).toContain('-i')
    expect(a[a.indexOf('-m') + 1]).toBe('gpt-x')
    expect(a.at(-1)).toBe('-')
  })
  it('나쁜 입력 거절: 모델 이름, PNG 아님, 없는 agent', async () => {
    expect((await post({ agent: 'claude', model: '--tools', prompt: 'x' })).status).toBe(400)
    expect((await post({ agent: 'claude', prompt: 'x', images: ['AAAA'] })).status).toBe(400)
    expect((await post({ agent: 'rm', prompt: 'x' })).status).toBe(400)
    expect((await post({ agent: 'claude', prompt: '' })).status).toBe(400)
  })
  it('연결 코드: 없거나 틀리면 401, 맞으면 통과', async () => {
    expect((await fetch(`${base}/status`)).status).toBe(401)
    expect((await fetch(`${base}/status`, { headers: { 'x-livery-token': 'x'.repeat(32) } })).status).toBe(401)
    expect((await fetch(`${base}/status`, { headers: { 'x-livery-token': 'x' } })).status).toBe(401)
    expect((await fetch(`${base}/ask`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: 'claude', prompt: 'x' }) })).status).toBe(401)
    expect((await fetch(`${base}/status`, { headers: TK })).status).toBe(200)
    expect(bridge.token).toMatch(/^[0-9a-f]{32}$/)
  })
  it('CORS: 허용 출처만 헤더, 그 밖은 403, 프리플라이트(localhost 아무 포트는 허용 안 함)', async () => {
    const ok = await fetch(`${base}/status`, { headers: { origin: DEV, ...TK } })
    expect(ok.headers.get('access-control-allow-origin')).toBe(DEV)
    const app = await fetch(`${base}/status`, { headers: { origin: 'https://app.livery.brainchild.studio', ...TK } })
    expect(app.status).toBe(200)
    const bad = await fetch(`${base}/status`, { headers: { origin: 'https://evil.example', ...TK } })
    expect(bad.status).toBe(403)
    expect(bad.headers.get('access-control-allow-origin')).toBeNull()
    for (const o of ['http://localhost:3000', 'http://127.0.0.1:9999']) expect((await fetch(`${base}/status`, { headers: { origin: o, ...TK } })).status).toBe(403)
    const pre = await fetch(`${base}/ask`, { method: 'OPTIONS', headers: { origin: DEV } })
    expect(pre.status).toBe(204)
    expect(pre.headers.get('access-control-allow-private-network')).toBe('true')
    expect(pre.headers.get('access-control-allow-headers')).toContain('x-livery-token')
    expect((await fetch(`${base}/ask`, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } })).status).toBe(403)
  })
  it('CLI 오류의 stderr 는 페이지로 돌려주지 않음', async () => {
    const failing = fake('claude-fail', `process.stdin.resume();process.stdin.on('end',()=>{console.error('SECRET-STDERR-private-path');process.exit(3)})`)
    const b2 = createBridge({ commands: { claude: failing, codex: failing }, token: 't'.repeat(32) })
    await new Promise((r) => b2.server.listen(0, '127.0.0.1', r))
    const r = await fetch(`http://127.0.0.1:${b2.server.address().port}/ask`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-livery-token': 't'.repeat(32) }, body: JSON.stringify({ agent: 'claude', prompt: 'x' }) })
    const j = await r.json()
    b2.server.close()
    expect(r.status).toBe(500)
    expect(j.error).toBe('실행 실패')
    expect(JSON.stringify(j)).not.toContain('SECRET')
  })
  it('codex 환경: 필요한 것만 넘김', () => {
    const e = codexEnv({ PATH: '/bin', HOME: '/h', CODEX_HOME: '/c', AWS_SECRET_ACCESS_KEY: 's', GITHUB_TOKEN: 'g', OPENAI_API_KEY: 'o', LANG: 'ko_KR.UTF-8', TMPDIR: '/t' })
    expect(Object.keys(e).sort()).toEqual(['CODEX_HOME', 'HOME', 'LANG', 'OPENAI_API_KEY', 'PATH', 'TMPDIR'])
  })
  it('https 앱 출처의 프리플라이트: CORS·Private Network 응답이 맞음', async () => {
    const app = 'https://app.livery.brainchild.studio'
    // 브라우저가 https 페이지에서 127.0.0.1 로 POST 하기 전에 보내는 프리플라이트(Chrome 은 PNA 헤더를 더함)
    const pre = await fetch(`${base}/ask`, {
      method: 'OPTIONS',
      headers: { origin: app, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type, x-livery-token', 'access-control-request-private-network': 'true' },
    })
    expect(pre.status).toBe(204)
    expect(pre.headers.get('access-control-allow-origin')).toBe(app) // * 가 아니라 그 출처
    expect(pre.headers.get('access-control-allow-private-network')).toBe('true')
    expect(pre.headers.get('access-control-allow-methods')).toContain('POST')
    expect(pre.headers.get('access-control-allow-headers')).toContain('content-type')
    expect(pre.headers.get('access-control-allow-headers')).toContain('x-livery-token')
    expect(pre.headers.get('vary')).toContain('Origin')
    // 실제 요청도 같은 출처로 허용되고 응답에 CORS 헤더가 붙음
    const st = await fetch(`${base}/status`, { headers: { origin: app, ...TK } })
    expect(st.headers.get('access-control-allow-origin')).toBe(app)
    const ask = await post({ agent: 'claude', prompt: 'x' }, { origin: app })
    expect(ask.status).toBe(200)
    expect(ask.headers.get('access-control-allow-origin')).toBe(app)
    // 비슷한 출처는 거절: http, 다른 하위 도메인, 접미사 속임
    for (const bad of ['http://app.livery.brainchild.studio', 'https://livery.brainchild.studio', 'https://app.livery.brainchild.studio.evil.example']) {
      const r = await fetch(`${base}/ask`, { method: 'OPTIONS', headers: { origin: bad, 'access-control-request-private-network': 'true' } })
      expect(r.status).toBe(403)
      expect(r.headers.get('access-control-allow-origin')).toBeNull()
    }
    // DNS 리바인딩: 허용 출처라도 Host 가 로컬이 아니면 거절
    const code = await new Promise((resolve, reject) => {
      const rq = httpRequest(`${base}/status`, { headers: { origin: app, host: 'evil.example', ...TK } }, (r) => { r.resume(); resolve(r.statusCode) })
      rq.on('error', reject); rq.end()
    })
    expect(code).toBe(403)
  })
  it('timeout 과 동시 실행 한도(429)', async () => {
    const slow = post({ agent: 'claude', prompt: 'SLEEP', timeoutMs: 1500 })
    await new Promise((r) => setTimeout(r, 400))
    expect((await post({ agent: 'claude', prompt: 'x' })).status).toBe(429)
    const r = await slow
    expect(r.status).toBe(504)
    expect((await r.json()).error).toContain('안에 끝나지 않음')
    expect((await post({ agent: 'claude', prompt: 'x' })).status).toBe(200) // 한도 풀림
  }, 10000)
  it('임시 폴더가 남지 않음', () => {
    expect(readdirSync(tmpdir()).filter((n) => n.startsWith('livery-agent-')).length).toBe(0)
  })
})

describe('npx 처럼 링크로 실행', () => {
  it('node_modules/.bin 링크로 불러도 서버가 뜸', async () => {
    const { spawn } = await import('node:child_process')
    const { symlinkSync } = await import('node:fs')
    const { fileURLToPath } = await import('node:url')
    const base = mkdtempSync(join(tmpdir(), 'livery-bin-'))
    const link = join(base, 'livery-bridge')
    symlinkSync(fileURLToPath(new URL('./index.mjs', import.meta.url)), link)
    const child = spawn(process.execPath, [link], { env: { ...process.env, LIVERY_BRIDGE_PORT: '0' } })
    try {
      const out = await new Promise((resolve, reject) => {
        let buf = ''
        const t = setTimeout(() => reject(new Error(`시작 안 함: ${buf}`)), 5000)
        child.stdout.on('data', (d) => { buf += d; if (buf.includes('127.0.0.1')) { clearTimeout(t); resolve(buf) } })
        child.on('exit', (c) => { clearTimeout(t); reject(new Error(`바로 끝남(${c}): ${buf}`)) })
      })
      expect(out).toContain('브리지')
    } finally { child.kill() }
  })
})
