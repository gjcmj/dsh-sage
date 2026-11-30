import assert from 'node:assert/strict'
import { validateStageResult, completeStage, guardPhaseWrite, advanceAfterGate } from './lib/run-controller.js'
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
if (process.exitCode) { console.error('✗ run-controller：失败'); process.exit(1) }
console.log('✓ run-controller：全部通过（' + pass + ' 项）')