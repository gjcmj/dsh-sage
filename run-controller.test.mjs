import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { validateStageResult, completeStage, guardPhaseWrite, advanceAfterGate, applyStageResult, guardRunPhase, guardGateClaims } from './lib/run-controller.js'
import { decideGate } from './lib/gate-action.js'
import { mkdirSync } from 'node:fs'
let pass = 0
function check(c, m) { if (!c) { console.error('  ✗ ' + m); process.exitCode = 1 } else pass++ }

check(validateStageResult({ phase: 'clarify', done: true, artifacts: ['a'], at: 't' }, 'clarify').ok, '合法 stage result')
check(!validateStageResult({ phase: 'research', done: true, artifacts: ['a'], at: 't' }, 'clarify').ok, '阶段不一致拒绝')
check(!validateStageResult({ phase: 'clarify', done: false, artifacts: ['a'], at: 't' }, 'clarify').ok, '未完成拒绝')
check(!validateStageResult({ phase: 'clarify', done: true, artifacts: [], at: 't' }, 'clarify').ok, '无产物拒绝')
check(completeStage('clarify').action === 'wait_gate' && completeStage('clarify').gate === 'H1', 'clarify 完成停 H1')
check(completeStage('research').gate === 'H2', 'research 完成停 H2')
check(completeStage('implement').action === 'advance', 'implement 完成无 Gate 直接推进')
check(!guardPhaseWrite({ phase: 'clarify', gateHistory: [] }, 'research').ok, '无 H1 不许进 research')
check(guardPhaseWrite({ phase: 'clarify', gateHistory: [] }, 'research').blocked === true, 'guard 不标记 blocked?')
check(guardPhaseWrite({ phase: 'clarify', gateHistory: [{ gate: 'H1', action: 'approve' }] }, 'research').ok, 'H1 通过可进 research')
check(!guardPhaseWrite({ phase: '方案确认', gateHistory: [] }, 'implement').ok, '无 H3 不许 implement')
check(guardPhaseWrite({ phase: '方案确认', gateHistory: [{ gate: 'H3', action: 'approve' }] }, 'implement').ok, 'H3 通过可 implement')
check(advanceAfterGate('H1', true) === 'research' && advanceAfterGate('H1', false) === 'clarify', 'Gate 推进/退回映射')
const dir = mkdtempSync(join(tmpdir(), 'dsh-ctl-'))
writeFileSync(join(dir, 'STATE.json'), JSON.stringify({ phase: 'clarify', controllerPhase: 'clarify', status: 'running' }))
writeFileSync(join(dir, 'STAGE-RESULT.json'), JSON.stringify({ phase: 'clarify', done: true, artifacts: ['x'], at: 't1' }))
const a1 = await applyStageResult(dir)
check(a1.ok && a1.action === 'wait_gate' && a1.gate === 'H1', 'STAGE-RESULT 后停 H1')
const s1 = JSON.parse(readFileSync(join(dir, 'STATE.json'), 'utf8'))
check(s1.status === 'waiting_human' && s1.gate === 'H1' && s1.stageResultAppliedAt === 't1', 'STATE 写入 waiting/H1 且幂等标记')
writeFileSync(join(dir, 'STATE.json'), JSON.stringify({ phase: 'research', controllerPhase: 'clarify', status: 'running' }))
const g = await guardRunPhase(dir)
check(!g.ok && JSON.parse(readFileSync(join(dir, 'STATE.json'), 'utf8')).phase === 'clarify', '非 controller phase 被回滚')
// 全链路（合成）：clarify → STAGE-RESULT → H1 → approve → research
const root = mkdtempSync(join(tmpdir(), 'dsh-ctl-flow-'))
mkdirSync(join(root, 'tasks'), { recursive: true })
mkdirSync(join(root, 'research'), { recursive: true })
writeFileSync(join(root, 'tasks', '00-kickoff.md'), 'x')
writeFileSync(join(root, 'AGENTS.md'), 'x')
writeFileSync(join(root, 'research', '00-plan.md'), 'x')
const run = join(root, 'team', 'r')
mkdirSync(run, { recursive: true })
writeFileSync(join(run, 'STATE.json'), JSON.stringify({ phase: 'clarify', controllerPhase: 'clarify', status: 'running' }))
writeFileSync(join(run, 'STAGE-RESULT.json'), JSON.stringify({ phase: 'clarify', done: true, artifacts: ['tasks/00-kickoff.md'], at: 't2' }))
const flow = await applyStageResult(run)
check(flow.ok && flow.gate === 'H1', '全链路：clarify 完成停 H1')
const gateOk = await decideGate({ runDir: run, gateId: 'H1', action: 'approve', note: 'ok' })
check(gateOk.ok && gateOk.state.phase === 'research', '全链路：H1 通过进 research')
const logDir = mkdtempSync(join(tmpdir(), 'dsh-ctl-log-'))
writeFileSync(join(logDir, 'STATE.json'), JSON.stringify({ phase: 'clarify', status: 'running', gateHistory: [] }))
writeFileSync(join(logDir, 'RUN.log.md'), '- gate:H1 — 台账校验替代\n')
const g1 = await guardGateClaims(logDir)
check(!g1.ok && JSON.parse(readFileSync(join(logDir, 'STATE.json'), 'utf8')).status === 'blocked', '口头 gate:H1 被 blocked')
writeFileSync(join(logDir, 'STATE.json'), JSON.stringify({ phase: 'research', status: 'running', gateHistory: [{ gate: 'H1', action: 'approve' }] }))
check((await guardGateClaims(logDir)).ok === true, '有 gateHistory approve 不误伤')
if (process.exitCode) { console.error('✗ run-controller：失败'); process.exit(1) }
console.log('✓ run-controller：全部通过（' + pass + ' 项）')