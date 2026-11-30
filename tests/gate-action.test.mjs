import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { decideGate } from '../lib/gate-action.js'

let pass = 0
function check(c, m) { if (!c) { console.error('  ✗ ' + m); process.exitCode = 1 } else pass++ }
const dir = mkdtempSync(join(tmpdir(), 'dsh-gate-'))
writeFileSync(join(dir, 'STATE.json'), JSON.stringify({ phase: 'research', status: 'waiting_human', gate: 'H2' }))
const bad = await decideGate({ runDir: dir, gateId: 'H1', action: 'approve' })
check(!bad.ok, '不在 H1 等待时拒绝')
const rej = await decideGate({ runDir: dir, gateId: 'H2', action: 'reject', note: '补调研' })
check(rej.ok && rej.state.status === 'rework' && rej.state.phase === 'research', 'H2 退回 research/rework')
check(readFileSync(join(dir, 'DECISIONS.md'), 'utf8').includes('H2 退回'), '决策落盘')
writeFileSync(join(dir, 'STATE.json'), JSON.stringify({ phase: 'research', status: 'waiting_human', gate: 'H2' }))
const ok = await decideGate({ runDir: dir, gateId: 'H2', action: 'approve' })
check(ok.ok && ok.state.status === 'running' && ok.state.phase === 'design' && ok.state.gate === '', 'H2 通过进 design')
if (process.exitCode) { console.error('✗ gate-action：失败'); process.exit(1) }
console.log('✓ gate-action：全部通过（' + pass + ' 项）')