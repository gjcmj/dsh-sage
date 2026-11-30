// Gate 通过前的证据检查：缺文件就拒绝通过（fail loud，不让人在缺证据时签）。
// 项目文档在 workspace 根；挑战报告由只读挑刺者写在 run 目录。

import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { KNOWN_EVIDENCE } from './stage-gates.js'

const REQUIRED = Object.freeze({
  H1: ['kickoff', 'agents', 'researchPlan', 'clarifyQuestions', 'clarifyAudit'],
  H2: ['researchBrief', 'researchSynthesis', 'coverageMatrix'],
  H3: ['prdFinal', 'devAgents'],
})
const CHALLENGE = Object.freeze({ H2: 'CHALLENGE-H2.md', H3: 'CHALLENGE-H3.md' })

async function exists(p) { try { await access(p); return true } catch { return false } }

/** 返回缺失的证据键（空数组=齐）。未知 Gate 返回 null。 */
export async function missingGateEvidence(root, gateId, runDir = '') {
  const keys = REQUIRED[gateId]
  if (!keys) return null
  const missing = []
  for (const k of keys) {
    const rel = KNOWN_EVIDENCE[k]
    if (!rel) { missing.push(k); continue }
    const clean = String(rel).split('#')[0]
    const ok = (runDir && await exists(join(runDir, clean))) || await exists(join(root, clean))
    if (!ok) missing.push(k)
  }
  const challenge = CHALLENGE[gateId]
  if (challenge) {
    const ok = (runDir && await exists(join(runDir, challenge))) || await exists(join(root, challenge))
    if (!ok) missing.push('challenge')
  }
  return missing
}