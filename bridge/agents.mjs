// 사용자 컴퓨터의 claude, codex CLI 를 한 번 띄워 글 하나를 받아 옴. API 키·로그인 없음.
// 쉘 문자열을 만들지 않고 spawn 인자 배열만 씀. 프롬프트는 stdin, 임시 폴더는 끝나면 지움
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const AGENT_IDS = ['claude', 'codex']
/** 모델 이름은 CLI 옵션 값으로만 쓰므로 안전한 글자만 받음 */
export const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:\-\[\]]{0,63}$/

export function run(cmd, args, { input = '', cwd, env, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = '', done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      child.kill('SIGKILL')
      const e = new Error(`${cmd} 가 ${Math.round(timeoutMs / 1000)}초 안에 끝나지 않음`)
      e.code = 'TIMEOUT'
      reject(e)
    }, timeoutMs)
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))
    child.on('error', (e) => { if (done) return; done = true; clearTimeout(timer); reject(new Error(`${cmd} 를 실행하지 못함: ${e.message}`)) })
    child.on('close', (code) => { if (done) return; done = true; clearTimeout(timer); resolve({ code, stdout, stderr }) })
    child.stdin.on('error', () => {})
    child.stdin.end(input)
  })
}

/** 첫 줄 버전 글. 없으면 null */
export async function probe(cmd) {
  try {
    const r = await run(cmd, ['--version'], { timeoutMs: 8000 })
    return r.code === 0 ? r.stdout.trim().split('\n')[0] : null
  } catch { return null }
}

const PNG_MAGIC = '89504e470d0a1a0a'
/** base64 또는 data URL 을 PNG 바이트로. PNG 가 아니면 던짐 */
export function decodePng(s) {
  const raw = String(s).replace(/^data:image\/png;base64,/, '')
  const buf = Buffer.from(raw, 'base64')
  if (buf.subarray(0, 8).toString('hex') !== PNG_MAGIC) throw new Error('이미지는 PNG 만 받음')
  return buf
}

export function claudeInput(prompt, pngs) {
  const content = [
    ...pngs.map((b) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b.toString('base64') } })),
    { type: 'text', text: prompt },
  ]
  return JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n'
}

export function claudeResultText(stdout) {
  for (const line of stdout.split('\n').reverse()) {
    if (!line.startsWith('{')) continue
    let j
    try { j = JSON.parse(line) } catch { continue }
    if (j.type === 'result') {
      if (j.is_error) throw new Error(String(j.result ?? '').slice(0, 300))
      return String(j.result ?? '')
    }
  }
  return ''
}

/** codex 에 넘기는 환경: 실행·로그인·네트워크에 필요한 것만(나머지 비밀 값은 넘기지 않음) */
const CODEX_ENV = ['PATH', 'HOME', 'USER', 'LOGNAME', 'LANG', 'LC_ALL', 'TERM', 'TMPDIR', 'TMP', 'TEMP', 'SHELL', 'CODEX_HOME', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'https_proxy', 'http_proxy', 'no_proxy', 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'NODE_EXTRA_CA_CERTS', 'SystemRoot', 'USERPROFILE', 'APPDATA']
export function codexEnv(src = process.env) {
  const env = {}
  for (const k of Object.keys(src)) if (CODEX_ENV.includes(k) || k.startsWith('OPENAI_') || k.startsWith('LC_')) env[k] = src[k]
  return env
}

/** commands: { claude, codex } 실행 파일 이름(시험에서는 가짜 CLI 경로) */
export async function askAgent({ agent, model, prompt, pngs = [], timeoutMs, commands = { claude: 'claude', codex: 'codex' } }) {
  const dir = mkdtempSync(join(tmpdir(), 'livery-agent-'))
  try {
    if (agent === 'claude') {
      // 도구·스킬·설정(훅 포함)을 모두 끄고 글만 받음. 중첩 실행 표시는 지움
      const env = { ...process.env }
      for (const k of Object.keys(env)) if (k.startsWith('CLAUDE_CODE') || k === 'CLAUDECODE') delete env[k]
      const base = ['-p', '--tools', '', '--no-session-persistence', '--disable-slash-commands', '--setting-sources', '', ...(model ? ['--model', model] : [])]
      if (pngs.length) {
        const r = await run(commands.claude, [...base, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose'], { input: claudeInput(prompt, pngs), cwd: dir, timeoutMs, env })
        const text = claudeResultText(r.stdout)
        if (r.code !== 0 || !text.trim()) throw new Error(`claude 실패(코드 ${r.code}): ${(r.stderr || r.stdout).trim().slice(0, 300)}`)
        return text
      }
      const r = await run(commands.claude, [...base, '--output-format', 'text'], { input: prompt, cwd: dir, timeoutMs, env })
      if (r.code !== 0 || !r.stdout.trim()) throw new Error(`claude 실패(코드 ${r.code}): ${(r.stderr || r.stdout).trim().slice(0, 300)}`)
      return r.stdout
    }
    const out = join(dir, 'last.txt')
    const files = pngs.map((b, i) => { const f = join(dir, `shot${i}.png`); writeFileSync(f, b); return f })
    const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', '--ephemeral', '-o', out, ...(model ? ['-m', model] : []), ...files.flatMap((f) => ['-i', f]), '-']
    const r = await run(commands.codex, args, { input: prompt, cwd: dir, timeoutMs, env: codexEnv() })
    let text = ''
    try { text = readFileSync(out, 'utf8') } catch { /* 아래에서 실패로 처리 */ }
    if (r.code !== 0 || !text.trim()) throw new Error(`codex 실패(코드 ${r.code}): ${(r.stderr || r.stdout).trim().slice(-300)}`)
    return text
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
