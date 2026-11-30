import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { latestRunSummary } from '../lib/latest-run.js'

let pass = 0
function check(c, m) { if (!c) { console.error('  ✗ ' + m); process.exitCode = 1 } else pass++ }

const root = mkdtempSync(join(tmpdir(), 'dsh-latest-run-'))
check(latestRunSummary(root) === null, '无 team 目录时返回 null')
mkdirSync(join(root, 'team', 'r1'), { recursive: true })
writeFileSync(join(root, 'team', 'r1', 'STATE.json'), JSON.stringify({ phase: 'research', status: 'waiting_human', gate: 'H2', updatedAt: '2026-01-01T00:00:00Z' }))
const s = latestRunSummary(root)
check(s?.runId === 'r1' && s.phase === 'research' && s.status === 'waiting_human' && s.gate === 'H2', '读到 phase/status/gate')
mkdirSync(join(root, 'team', 'r2'), { recursive: true })
writeFileSync(join(root, 'team', 'r2', 'STATE.json'), JSON.stringify({ phase: 'implement', status: 'running' }))
const s2 = latestRunSummary(root)
check(s2?.phase === 'implement' && s2.gate === '', '取更新的一次 run')

if (process.exitCode) { console.error('✗ latest-run：失败'); process.exit(1) }
console.log('✓ latest-run：全部通过（' + pass + ' 项）')