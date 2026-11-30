// Gate 动作：人类在 Sage tab 点“通过/退回”时，原子更新 run 的 STATE 并记录决策。
// 只做本 run 的写入；不派工、不生成产物。证据检查由 route 负责。

import { readFile } from 'node:fs/promises'
import { createArtifactWriter, nodeFsPort } from './artifact-writer.js'
import { join } from 'node:path'
import { gateById, nextStageAfterGate } from './stage-gates.js'

const writer = createArtifactWriter({ fsPort: nodeFsPort() })

/** 读取 run 的 STATE；不存在/不可解析返回 null。 */
export async function readRunState(runDir) {
  try { return JSON.parse(await readFile(join(runDir, 'STATE.json'), 'utf8')) } catch { return null }
}

/**
 * 通过/退回一个 Gate。
 * @returns {{ok:true,state:object}|{ok:false,error:string}}
 */
export async function decideGate({ runDir, gateId, action, note = '', approver = '' }) {
  const gate = gateById(gateId)
  if (!gate) return { ok: false, error: 'unknown gate: ' + String(gateId) }
  if (action !== 'approve' && action !== 'reject') return { ok: false, error: 'unknown action: ' + String(action) }
  const state = await readRunState(runDir)
  if (!state) return { ok: false, error: 'STATE.json missing' }
  if (state.gate !== gateId || state.status !== 'waiting_human') return { ok: false, error: 'run is not waiting at ' + gateId }
  const next = nextStageAfterGate(gateId, action === 'approve')
  const now = new Date().toISOString()
  state.status = action === 'approve' ? 'running' : 'rework'
  state.phase = next
  state.controllerPhase = next
  state.gate = ''
  state.gateDecision = { gate: gateId, action, at: now, note: String(note).slice(0, 500) }
  if (!Array.isArray(state.gateHistory)) state.gateHistory = []
  state.gateHistory.push({ gate: gateId, action, at: now, approver: String(approver || ''), note: String(note).slice(0, 500), nextStage: next })
  state.updatedAt = now
  await writer.must(join(runDir, 'STATE.json'), JSON.stringify(state, null, 2) + '\n')
  const decisionsPath = join(runDir, 'DECISIONS.md')
  let prev = ''
  try { prev = await readFile(decisionsPath, 'utf8') } catch {}
  await writer.must(decisionsPath, prev + '\n## Gate ' + gateId + ' ' + (action === 'approve' ? '通过' : '退回') + '\n\n- 时间：' + now + '\n' + (approver ? '- 批准人：' + approver + '\n' : '') + (note ? '- 说明：' + note + '\n' : '') + '- 进入阶段：' + next + '\n')
  return { ok: true, state }
}