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
// ── 文件型控制器：STAGE-RESULT → waiting_human / next phase ───────────────
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createArtifactWriter, nodeFsPort } from './artifact-writer.js'
import { missingGateEvidence } from './gate-evidence.js'
const ctlWriter = createArtifactWriter({ fsPort: nodeFsPort() })

async function readJson(p) { try { return JSON.parse(await readFile(p, 'utf8')) } catch { return null } }

/** 应用一个 run 的 STAGE-RESULT（幂等：同一 at 只应用一次）。 */
export async function applyStageResult(runDir) {
  if (!runDir) return { ok: false, error: 'runDir required' }
  const state = await readJson(join(runDir, 'STATE.json'))
  if (!state) return { ok: false, error: 'STATE.json missing' }
  if (state.status === 'waiting_human') return { ok: true, skipped: 'waiting_human' }
  if (['complete', 'completed', 'failed', 'cancelled', 'canceled', 'discarded'].includes(String(state.status))) return { ok: true, skipped: 'terminal' }
  const result = await readJson(join(runDir, 'STAGE-RESULT.json'))
  if (!result) return { ok: true, skipped: 'no_result' }
  const v = validateStageResult(result, state.phase)
  if (!v.ok) return { ok: false, error: v.error }
  const decision = completeStage(String(state.phase))
  if (decision.action === 'blocked') return { ok: false, error: decision.reason }
  const now = new Date().toISOString()
  state.stageResultAppliedAt = String(result.at || now)
  if (decision.action === 'wait_gate') {
    const root = join(runDir, '..', '..')
    const missing = await missingGateEvidence(root, decision.gate, runDir)
    if (missing && missing.length) {
      state.status = 'blocked'
      state.blockedReason = 'gate ' + decision.gate + ' evidence missing: ' + missing.join(', ')
      state.updatedAt = now
      await ctlWriter.must(join(runDir, 'STATE.json'), JSON.stringify(state, null, 2) + '\n')
      return { ok: false, error: state.blockedReason, missing }
    }
    state.status = 'waiting_human'
    state.gate = decision.gate
    state.controllerPhase = String(state.phase)
  } else {
    state.status = 'running'
    state.phase = decision.phase
    state.controllerPhase = decision.phase
  }
  state.updatedAt = now
  await ctlWriter.must(join(runDir, 'STATE.json'), JSON.stringify(state, null, 2) + '\n')
  return { ok: true, action: decision.action, gate: decision.gate || '', phase: state.phase }
}

/** 检测未经 controller 的 phase 改写并回滚（幂等）。 */
export async function guardRunPhase(runDir) {
  const state = await readJson(join(runDir, 'STATE.json'))
  if (!state) return { ok: false, error: 'STATE.json missing' }
  const ctl = String(state.controllerPhase || '')
  const phase = String(state.phase || '')
  if (!ctl || ctl === phase || state.status === 'waiting_human') return { ok: true }
  const now = new Date().toISOString()
  const from = phase
  state.phase = ctl
  state.status = 'blocked'
  state.blockedReason = 'phase changed without controller: ' + from
  state.updatedAt = now
  await ctlWriter.must(join(runDir, 'STATE.json'), JSON.stringify(state, null, 2) + '\n')
  return { ok: false, error: 'phase rollback', from, to: ctl }
}

// ── 口头过门护栏：RUN.log 声称 Gate 已过，但 STATE 没有等待/历史 ⇒ blocked ──
/**
 * 检测“gate:H1/H2/H3”日志但不处于 waiting/无 gateHistory 的跑偏。
 * 只读；发现即把 run 置 blocked（不回滚产物）。
 */
export async function guardGateClaims(runDir) {
  let state = null, log = ''
  try { state = JSON.parse(await readFile(join(runDir, 'STATE.json'), 'utf8')) } catch { return { ok: false, error: 'STATE missing' } }
  try { log = await readFile(join(runDir, 'RUN.log.md'), 'utf8') } catch { return { ok: true } }
  const claimed = []
  for (const id of ['H1', 'H2', 'H3']) {
    const re = new RegExp('gate:' + id + '\\b')
    if (re.test(log)) claimed.push(id)
  }
  if (!claimed.length) return { ok: true }
  const history = Array.isArray(state.gateHistory) ? state.gateHistory : []
  const bad = claimed.filter((id) => !history.some((h) => h && h.gate === id && h.action === 'approve'))
  if (!bad.length) return { ok: true }
  if (state.status === 'blocked') return { ok: false, error: 'already blocked' }
  const now = new Date().toISOString()
  state.status = 'blocked'
  state.blockedReason = 'gate claimed without approval: ' + bad.join(',')
  state.updatedAt = now
  await ctlWriter.must(join(runDir, 'STATE.json'), JSON.stringify(state, null, 2) + '\n')
  return { ok: false, error: state.blockedReason, gates: bad }
}
