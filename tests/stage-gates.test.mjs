import assert from 'node:assert/strict'
import { GATES, GATE_IDS, gateAfter, gateBefore, missingGateEvidence, nextStageAfterGate, gateHoldOf, canEnterImplement, STAGES } from '../lib/stage-gates.js'

let pass = 0
function check(cond, msg, got) { if (!cond) { console.error('  ✗ ' + msg + (got !== undefined ? ' — ' + String(got) : '')); process.exitCode = 1 } else pass++ }

check(STAGES.length === 9 && GATE_IDS.join(',') === 'H1,H2,H3', '9 阶段 + H1/H2/H3', STAGES.length)
check(gateAfter('clarify')?.id === 'H1', 'H1 在 clarify 之后')
check(gateAfter('research')?.id === 'H2', 'H2 在 research 之后')
check(gateAfter('方案确认')?.id === 'H3', 'H3 在 方案确认 之后')
check(gateBefore('implement')?.id === 'H3', 'implement 之前必须过 H3')
check(gateBefore('design')?.id === 'H2', 'design 之前必须过 H2')
check(gateBefore('research')?.id === 'H1', 'research 之前必须过 H1')
check(GATES.find((g) => g.id === 'H2')?.challenger === 'required' && GATES.find((g) => g.id === 'H3')?.challenger === 'required', 'H2/H3 必须挑战者')
check(GATES.find((g) => g.id === 'H1')?.challenger === 'optional', 'H1 挑战者可选')
check(missingGateEvidence('H3', { prdFinal: true, plan: true }).missing.join(',') === 'traceMatrix,devAgents', 'H3 缺什么如实报', missingGateEvidence('H3', { prdFinal: true, plan: true }).missing)
check(missingGateEvidence('H3', { prdFinal: true, plan: true, traceMatrix: true, devAgents: true }).ok === true, 'H3 证据齐通过')
check(missingGateEvidence('H9', {}).missing[0].startsWith('unknown-gate:'), '未知 Gate 不猜')
check(nextStageAfterGate('H1', true) === 'research' && nextStageAfterGate('H1', false) === 'clarify', 'H1 通过与退回目标')
check(nextStageAfterGate('H3', true) === 'implement' && nextStageAfterGate('H3', false) === 'design', 'H3 通过与退回目标')
check(gateHoldOf({ phase: 'clarify', status: 'waiting_human', gate: 'H1' })?.gate.id === 'H1', 'waiting_human 能解析 Gate')
check(gateHoldOf({ phase: 'design', status: 'running' }) === null, 'running 无 Gate 不误报')
check(canEnterImplement({ H3: true }) === true && canEnterImplement({}) === false, 'H3 未过不能 implement')

if (process.exitCode) { console.error('✗ stage-gates：失败'); process.exit(1) }
console.log('✓ stage-gates：全部通过（' + pass + ' 项）')