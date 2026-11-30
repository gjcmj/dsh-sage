// 9 阶段流水线的三个**人工门禁**（单流水线架构的唯一真源）。
// 与 skills/expert-team/references/PIPELINE.md 对齐；阶段词表仍来自 lib/vocab.js 的 PHASES。
//
// 设计约定：
//   · H1 = clarify 之后：人签章程 + AGENTS + 研究计划；
//   · H2 = research 之后：人评审调研 + 挑战报告；
//   · H3 = 方案确认（进入 implement 之前）：人签 PRD 定稿 + 方案；
//   · 任何 Gate 未通过都不得进入下一阶段；H3 通过才允许 implement。
//   · H2/H3 必须有独立只读挑战者（blocker 不通关）；H1 可选（高风险项目开）。
//
// 本模块只提供**纯规则**（不读写文件）：命令、UI、校验器都从这一份取。

import { PHASES } from './vocab.js'

export const GATES = Object.freeze([
  Object.freeze({
    id: 'H1',
    after: 'clarify',
    before: 'research',
    label: '章程 / AGENTS / 研究计划',
    requires: ['kickoff', 'agents', 'researchPlan', 'clarifyQuestions', 'clarifyAudit'],
    challenger: 'optional',
    rejectTo: 'clarify',
  }),
  Object.freeze({
    id: 'H2',
    after: 'research',
    before: 'design',
    label: '调研评审',
    requires: ['researchBrief', 'researchSynthesis', 'coverageMatrix'],
    challenger: 'required',
    rejectTo: 'research',
  }),
  Object.freeze({
    id: 'H3',
    after: '方案确认',
    before: 'implement',
    label: 'PRD 定稿 / 方案',
    requires: ['prdFinal', 'plan', 'traceMatrix', 'devAgents'],
    challenger: 'required',
    rejectTo: 'design',
  }),
])

export const GATE_IDS = Object.freeze(GATES.map((g) => g.id))

/** 按 id 取门禁；未知 id 返回 null（不猜）。 */
export const gateById = (id) => GATES.find((g) => g.id === id) || null

/** 某阶段结束后要过的门禁；没有则返回 null。 */
export const gateAfter = (stage) => GATES.find((g) => g.after === stage) || null

/** 某阶段开始前必须已通过的门禁；没有则返回 null。 */
export const gateBefore = (stage) => GATES.find((g) => g.before === stage) || null

/** 合法阶段列表（9 阶段，供外部核对）。 */
export const STAGES = Object.freeze([...PHASES])

export const KNOWN_EVIDENCE = Object.freeze({
  kickoff: 'tasks/00-kickoff.md',
  agents: 'AGENTS.md',
  researchPlan: 'research/00-plan.md',
  clarifyQuestions: 'CLARIFY-QUESTIONS.md',
  clarifyAudit: 'AUDIT-clarify.md',
  researchBrief: 'research/00-brief.md',
  researchSynthesis: 'research/99-synthesis.md',
  coverageMatrix: 'research/COVERAGE.md',
  prdFinal: 'docs/PRD.md',
  plan: 'docs/tech-plan/PLAN.md',
  traceMatrix: 'docs/tech-plan/TRACE.md',
  devAgents: 'AGENTS.md#开发期',
})

/**
 * 检查某个 Gate 还缺哪些证据。
 * @param {string} gateId
 * @param {Record<string, boolean>} evidence 已满足的证据键
 * @returns {{ok:boolean, missing:string[]}}
 */
export function missingGateEvidence(gateId, evidence = {}) {
  const gate = gateById(gateId)
  if (!gate) return { ok: false, missing: ['unknown-gate:' + String(gateId)] }
  const missing = gate.requires.filter((k) => evidence[k] !== true)
  return { ok: missing.length === 0, missing }
}

/** Gate 通过后应进入的阶段；未通过则停在 after。 */
export function nextStageAfterGate(gateId, approved) {
  const gate = gateById(gateId)
  if (!gate) return null
  return approved ? gate.before : (gate.rejectTo || gate.after)
}

/** 从 run state 判当前是否卡在门禁（status=waiting_human + gate）。 */
export function gateHoldOf(state) {
  const gateId = state && state.gate ? String(state.gate) : ''
  if (!gateId) return null
  const gate = gateById(gateId)
  if (!gate) return null
  return { gate, waiting: state.status === 'waiting_human', phase: state.phase }
}

/** implement 之前必须已通过 H3（机器可判的硬规则）。 */
export function canEnterImplement(history = {}) {
  return history.H3 === true
}