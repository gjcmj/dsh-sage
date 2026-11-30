// 服务器驱动 run controller 的纯规则：谁可以写 phase、阶段完成后是否进 Gate。
// 不读写磁盘；watcher/route 只调用这里的判定。

import { STAGES as PHASES, gateAfter, gateById, nextStageAfterGate } from './stage-gates.js'

export const STAGE_RESULT_SCHEMA = Object.freeze({
  phase: 'string', done: 'boolean', artifacts: 'string[]', at: 'string',
})

/** 阶段完成后应停在哪个 Gate；没有 Gate 返回 null。 */
export const gateForCompletedPhase = (phase) => gateAfter(phase)

/** 校验 STAGE-RESULT 的形状与阶段一致性（不查文件存在性，route/watcher 另行检查）。 */
export function validateStageResult(result, currentPhase) {
  if (!result || typeof result !== 'object') return { ok: false, error: 'missing stage result' }
  if (result.done !== true) return { ok: false, error: 'stage result not done' }
  if (!PHASES.includes(String(result.phase || ''))) return { ok: false, error: 'unknown phase: ' + String(result.phase) }
  if (String(result.phase) !== String(currentPhase)) return { ok: false, error: 'stage result phase mismatch: ' + String(result.phase) + ' != ' + String(currentPhase) }
  if (!Array.isArray(result.artifacts) || result.artifacts.length === 0) return { ok: false, error: 'artifacts required' }
  return { ok: true }
}

/**
 * 阶段完成后的 controller 决策：进 Gate（等待人）或 blocked。
 * @returns {{action:'wait_gate', gate:string}|{action:'blocked', reason:string}|{action:'advance', phase:string}}
 */
export function completeStage(phase) {
  const gate = gateForCompletedPhase(phase)
  if (gate) return { action: 'wait_gate', gate: gate.id }
  const idx = PHASES.indexOf(phase)
  if (idx < 0 || idx >= PHASES.length - 1) return { action: 'blocked', reason: 'terminal or unknown phase' }
  return { action: 'advance', phase: PHASES[idx + 1] }
}

/**
 * 守卫任何 phase 写入：只有 controller 在合法 Gate 通过后才可推进。
 * @returns {{ok:boolean, error?:string, blocked?:boolean}}
 */
export function guardPhaseWrite(state, nextPhase) {
  const cur = String((state && state.phase) || '')
  const next = String(nextPhase || '')
  if (!PHASES.includes(cur) || !PHASES.includes(next)) return { ok: false, error: 'unknown phase', blocked: true }
  if (next === cur) return { ok: true }
  const ci = PHASES.indexOf(cur)
  const ni = PHASES.indexOf(next)
  if (ni <= ci) return { ok: true } // 退回/原地由 Gate reject 处理
  const gate = gateAfter(cur)
  if (gate) {
    const history = (state && Array.isArray(state.gateHistory)) ? state.gateHistory : []
    const approved = history.some((h) => h && h.gate === gate.id && h.action === 'approve')
    if (!approved) return { ok: false, error: 'gate ' + gate.id + ' not approved', blocked: true }
  }
  if (next === 'implement') {
    const history = (state && Array.isArray(state.gateHistory)) ? state.gateHistory : []
    const h3 = history.some((h) => h && h.gate === 'H3' && h.action === 'approve')
    if (!h3) return { ok: false, error: 'H3 not approved; implement blocked', blocked: true }
  }
  return { ok: true }
}

/** Gate 通过后的下一阶段（controller 唯一允许的推进来源）。 */
export const advanceAfterGate = (gateId, approved) => nextStageAfterGate(gateId, approved)

/** 仅供测试/诊断：gate 定义。 */
export { gateById }