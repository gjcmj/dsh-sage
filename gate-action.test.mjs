import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { decideGate } from './lib/gate-action.js'
import { missingGateEvidence } from './lib/gate-evidence.js'
import { mkdirSync } from 'node:fs'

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
check(Array.isArray(ok.state.gateHistory) && ok.state.gateHistory.length === 1 && ok.state.gateHistory[0].gate === 'H2' && ok.state.gateHistory[0].action === 'approve', 'H2 通过后 gateHistory 记录 H2 approve', JSON.stringify(ok.state.gateHistory))
const evRoot = mkdtempSync(join(tmpdir(), 'dsh-gate-ev-'))
const missH1 = await missingGateEvidence(evRoot, 'H1')
check(missH1 && missH1.length === 5, 'H1 缺 5 项证据（含澄清问题/审计）', JSON.stringify(missH1))
mkdirSync(join(evRoot, 'tasks'), { recursive: true })
mkdirSync(join(evRoot, 'research'), { recursive: true })
writeFileSync(join(evRoot, 'tasks', '00-kickoff.md'), 'x')
writeFileSync(join(evRoot, 'AGENTS.md'), 'x')
writeFileSync(join(evRoot, 'research', '00-plan.md'), 'x')
writeFileSync(join(evRoot, 'CLARIFY-QUESTIONS.md'), 'x')
writeFileSync(join(evRoot, 'AUDIT-clarify.md'), 'x')
check((await missingGateEvidence(evRoot, 'H1')).length === 0, 'H1 证据齐通过')
const missH2 = await missingGateEvidence(evRoot, 'H2', join(evRoot, 'team', 'r'))
check(missH2 && missH2.includes('challenge'), 'H2 缺挑战报告被拦', JSON.stringify(missH2))
writeFileSync(join(evRoot, 'research', '00-brief.md'), 'x')
writeFileSync(join(evRoot, 'research', '99-synthesis.md'), 'x')
writeFileSync(join(evRoot, 'research', 'COVERAGE.md'), 'x')
check((await missingGateEvidence(evRoot, 'H2', join(evRoot, 'team', 'r'))).includes('challenge'), 'H2 有调研但缺挑战仍被拦')
check((await missingGateEvidence(evRoot, 'H9')) === null, '未知 Gate 返回 null')
if (process.exitCode) { console.error('✗ gate-action：失败'); process.exit(1) }
console.log('✓ gate-action：全部通过（' + pass + ' 项）')