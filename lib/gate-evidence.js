// Gate 通过前的证据检查：缺文件就拒绝通过（fail loud，不让人在缺证据时签）。
// 只做存在性检查；内容质量由 H1/H2/H3 的检查表与挑刺负责。

import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { KNOWN_EVIDENCE } from './stage-gates.js'

const REQUIRED = Object.freeze({
  H1: ['kickoff', 'agents', 'researchPlan'],
  H2: ['researchBrief', 'researchSynthesis', 'coverageMatrix'],
  H3: ['prdFinal', 'devAgents'],
})

async function exists(p) { try { await access(p); return true } catch { return false } }

/** 返回缺失的证据键（空数组=齐）。未知 Gate 返回 null。 */
export async function missingGateEvidence(root, gateId) {
  const keys = REQUIRED[gateId]
  if (!keys) return null
  const missing = []
  for (const k of keys) {
    const rel = KNOWN_EVIDENCE[k]
    if (!rel) { missing.push(k); continue }
    const clean = String(rel).split('#')[0]
    if (!(await exists(join(root, clean)))) missing.push(k)
  }
  return missing
}