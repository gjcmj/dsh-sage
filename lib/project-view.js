// 工作流视图载荷：把 deriveWorkflowState 压成客户端稳定字段（看板/dock 共用）。
//
// 客户端只认这些字段；改字段只改这里。`steps` 是过渡兼容字段（旧 dock/strip 用），
// K5 统一看板落地后会改成 `phases`（两者同源，避免两份数据）。

import { dockLine } from "./workflow-state.js";
import { PHASES, PHASE_ZH } from "./vocab.js";
import { GATES, gateAfter } from "./stage-gates.js";

/** 下一步的一句话（人话 + 前两个缺项）。 */
export function nextText(state) {
  if (!state || !state.next) return "";
  const label = state.next.label || state.next.id;
  const missing = (state.next.missing || []).slice(0, 2).join("；");
  return missing ? label + "（缺：" + missing + "）" : label;
}

/** 工作流视图载荷。 */
export function projectPayload(state, run = null) {
  if (!state) return { ok: false, isProject: false };
  const phases = state.phases || [];
  const steps = phases.map((p) => ({
    id: p.id,
    label: p.label,
    ok: p.done === true,
    skipped: p.skipped === true,
    reason: p.skipped ? String(p.reason || "") : "",
    missing: (p.missing || []).slice(0, 4),
  }));
  const prd = state.prd || {};
  return {
    ok: true,
    isProject: state.isProject === true,
    stage: state.next ? state.next.id : "dev",
    stageLabel: state.next ? state.next.label : "实施（team）",
    dock: dockLine(state),
    next: nextText(state),
    phases,
    steps,
    prd: {
      status: prd.status || "unknown",
      version: prd.version || null,
      draftOk: prd.draftOk === true,
      finalOk: prd.finalOk === true,
      openQuestions: prd.openQuestions || 0,
      dimensions: prd.dimensions || { filled: 0, total: 18, missing: [] },
      highlights: prd.highlights || { count: 0, complete: 0 },
      scope: prd.scope || { must: 0, nonGoals: 0 },
      metrics: prd.metrics || { has: false, hasCaliber: false, hasAntiGame: false },
      conflicts: prd.conflicts === true,
      traceRate: prd.traceRate || 0,
    },
    ready: {
      prdCoverage: prd.dimensions ? prd.dimensions.filled + "/" + prd.dimensions.total : "0/18",
      openQuestions: prd.openQuestions || 0,
      highlights: prd.highlights ? prd.highlights.complete : 0,
      conflicts: prd.conflicts === true ? 1 : 0,
      traceRate: prd.traceRate || 0,
    },
    pipeline: pipelineOf(state, run),
    workflow: state.template || null,
    artifacts: state.artifacts || [],
    agents: state.agents || {},
    counts: state.counts || {},
    problems: state.problems || [],
  };
}

/** 9 阶段视图：有 run 用 run 的 phase/gate；没有 run 用项目产物回填（迁移）。 */
export function pipelineOf(state, run) {
  const phases = state.phases || [];
  const prd = state.prd || {};
  const by = new Map(phases.map((p) => [p.id, p]));
  const kick = by.get('kickoff');
  const disc = by.get('discovery');
  const draft = prd.draftOk === true;
  const final = prd.finalOk === true;
  const backfill = {
    clarify: kick ? kick.done === true : false,
    research: disc ? disc.done === true : false,
    design: draft,
    'spec-review': final,
    '方案确认': final,
  };
  const phaseIdx = run ? PHASES.indexOf(String(run.phase || '')) : -1;
  const stages = PHASES.map((id, i) => {
    let done = false;
    let current = false;
    if (run) {
      done = phaseIdx >= 0 && i < phaseIdx;
      current = phaseIdx >= 0 && i === phaseIdx;
    } else {
      done = backfill[id] === true;
    }
    const gate = gateAfter(id);
    let gateState = null;
    if (gate) {
      if (run && run.status === 'waiting_human' && run.gate === gate.id) gateState = 'waiting';
      else if (run ? (phaseIdx >= 0 && i < phaseIdx) : done) gateState = 'passed';
      else gateState = 'pending';
    }
    return { id, label: PHASE_ZH[id] || id, done, current, gate: gate ? gate.id : null, gateState };
  });
  if (run && phaseIdx < 0) stages.forEach((s) => { s.current = false; });
  if (!run) { const impl = stages.find((s) => s.id === 'implement'); if (impl && backfill['方案确认'] === true) impl.current = true; }
  const gates = GATES.map((g) => ({
    id: g.id, label: g.label, after: g.after,
    state: (run && run.status === 'waiting_human' && run.gate === g.id) ? 'waiting' : (stages.find((s) => s.gate === g.id)?.gateState || 'pending'),
  }));
  return {
    stages, gates,
    current: run ? String(run.phase || '') : 'implement',
    waitingGate: run && run.status === 'waiting_human' ? String(run.gate || '') : '',
    run: run ? { runId: run.runId, phase: run.phase, status: run.status, gate: run.gate } : null,
    migrated: run ? false : true,
  };
}
