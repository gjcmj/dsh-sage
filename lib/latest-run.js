// 读取项目最近一次 team run 的 STATE 摘要（只读；供 /project 的 9 阶段视图）。

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function latestRunSummary(root) {
  if (!root) return null
  let names = []
  try { names = readdirSync(join(root, 'team')) } catch { return null }
  const rows = []
  for (const n of names) {
    if (n.startsWith('.')) continue
    const dir = join(root, 'team', n)
    try { const st = statSync(join(dir, 'STATE.json')); rows.push({ n, dir, mtime: st.mtimeMs }) } catch {}
  }
  if (!rows.length) return null
  rows.sort((a, b) => b.mtime - a.mtime)
  for (const row of rows) {
    try {
      const s = JSON.parse(readFileSync(join(row.dir, 'STATE.json'), 'utf8'))
      return { runId: row.n, phase: String(s.phase || ''), status: String(s.status || ''), gate: String(s.gate || ''), updatedAt: String(s.updatedAt || '') }
    } catch {}
  }
  return null
}