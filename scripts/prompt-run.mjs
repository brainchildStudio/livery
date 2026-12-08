// 프롬프트 실측: 실제 AI 로 propose 한 번(2호출) -> out/m2b/prompt-<라벨>.json. 사용: node scripts/prompt-run.mjs <라벨> [claude|codex] [모델]
import { writeFileSync, mkdirSync } from 'node:fs'
import { createBridge } from '../bridge/index.mjs'
import { makeLocalAdapter } from '../src/app/ai.ts'

const [label = 'run', agent = 'claude', model = agent === 'claude' ? 'sonnet' : ''] = process.argv.slice(2)
const brief = { name: 'Switchly', line: '집 안 기기를 한 번에 켜고 끄는 스마트홈 앱', field: '스마트홈', mood: ['단순함', '믿음직함'] }
const { ask } = createBridge()
const ai = makeLocalAdapter(async (req) => (await ask({ agent, model, prompt: req.prompt, timeoutMs: 240_000 })).text)
const t0 = Date.now()
const list = await ai.propose(brief)
const sec = +((Date.now() - t0) / 1000).toFixed(1)
mkdirSync('out/m2b', { recursive: true })
writeFileSync(`out/m2b/prompt-${label}.json`, JSON.stringify({ label, agent, model, brief, sec, list }, null, 1))
console.log(label, agent, `${sec}s`, `통과 ${list.filter((c) => !c.errors.length).length}/${list.length}`)
list.forEach((c) => console.log(' -', c.errors.length ? '[탈락]' : '[통과]', c.reason))
