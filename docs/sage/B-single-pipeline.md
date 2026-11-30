# Sage B 方案：把 team 的 9 阶段引擎改成单流水线（设计稿，待确认）

> 状态：**设计稿，未实施**。确认后才从 main 新建分支，按阶段实现。
> 目标不是给 team 加壳，而是把 team 的工程能力保留下来，替换它的产品定义层。

## 1. 背景：为什么必须改引擎

team 已经证明了自己是一个可靠的“执行引擎”：角色、DAG、任务合同、工件所有权、review/test 修复链、run 隔离、metrics 都在。但它有两个结构性缺陷：

1. **产品定义没有独立位置**：clarify 直接产完整 `SPEC.md`，在 PRD/用户签字之前就把需求定死；pm 可以自填需求，review/test 都围绕这份 SPEC 转。
2. **人工门禁太晚**：只有“方案确认”一次人签；方向错要到写代码前才被拦，研究/设计阶段没有真人检查点。

之前的 Sage 尝试只改了 skill 文本和 UI，没有改引擎契约，结果真实 run 仍然写完整 SPEC、没有 H1，这已经证明：**只换壳一定失败**。因此选 B：改引擎。

## 2. 目标与非目标

### 目标

- 一条 9 阶段流水线，产品定义与执行共用同一份事实源。
- PRD 成为唯一产品事实源；`SPEC.md` 只从 PRD 抽取，不再二次定义需求。
- H1（章程/AGENTS/研究计划）、H2（调研评审）、H3（PRD 定稿/方案）由**引擎状态机强制**，不是 lead 自觉。
- 新项目研究由计划驱动，覆盖缺口可机判；H2/H3 有独立只读挑刺者，blocker 不通关。
- 保留 team 的所有工程优点：12 角色、档位、DAG、任务合同、工件所有权、review/test 修复链、run 隔离/恢复/metrics。
- 真实 run 可自动验收：H1/H2/H3 暂停、通过、退回、证据缺失、挑战缺失、迁移。

### 非目标

- 不在本阶段做最终 UI；UI 等引擎稳定后按真实状态重建。
- 不重写 review/test 的修复链；保留 team 现有实现。
- 不改 CDI；真实链路测试只用合成项目。
- 不为了让流程“看起来新”而删掉 team 的成员/任务/看板。

## 2.5 Stop-the-line：跑偏立即停，不许闷头做

这是本项目最高优先级的执行纪律，优先级高于“把阶段跑完”。

### 触发条件（任一命中立即停）

1. 当前产物与 PRD/章程/decisions 冲突；
2. 出现新范围/新需求，但没有用户签字变更；
3. 研究证据与关键假设矛盾，或关键缺口无法补；
4. Gate 证据缺失、挑战报告有 blocker；
5. review/test 连续返工且没有收敛迹象；
6. 实现偏离 SPEC/PLAN，或开始“先做了再说”；
7. 用户指令、skill、文档之间互相冲突；
8. 工具/引擎限制导致只能“假装完成”（如没有真实验证却报通过）。

### 动作（不是继续，而是暂停+上报）

- 立即把当前阶段标 `blocked`（或 Gate 的 `reject`），不再自动进入下一阶段；
- 写 `BLOCKED.md` 或在 `decisions.md` 记：触发条件、证据、已尝试动作、可选方案；
- 用一屏能看完的中文向用户提问，给 2–3 个选项和推荐，不替用户做产品决定；
- 绝不“先按默认跑完再解释”，也绝不把跑偏留到用户自己发现。

### 引擎如何强制

- 每次阶段转移前做 drift check：PRD 条目 ↔ 当前产物 ↔ 测试是否仍对齐；
- 发现冲突 ⇒ `STATE.status=blocked` + `blockedReason`，转移函数拒绝前进；
- Gate 未通过、挑战 blocker 未清、证据缺失 ⇒ 引擎拒绝；
- UI 必须把 blocked/等待原因放在流程节点上，而不是只在日志里。

### 对我（实现者）同样适用

- 设计/实现过程中发现与已确认方案冲突、范围膨胀、测试证明假设错误 ⇒ **先停**，说明证据和选项；
- 不把“已经写了一半”当作继续的理由；返工成本由停下这一刻承担，而不是拖到用户发现。

### 2.6 发现问题必须改计划，不许带坑继续

- 任何实现/验证中发现新坑（接口不成立、假设被推翻、成本失控、会返工），**先停**，给出：
  1. 问题陈述 + 证据；
  2. **推荐方案**（不是只报问题）；
  3. 备选方案与影响；
  4. 对已确认范围/分阶段计划/文档的具体改动。
- 用户确认后，**先同步设计文档与阶段计划，再继续实现**；不得“先按原计划写下去，等以后补”。
- 发现坑而不改计划，等于把返工成本推迟到用户发现那一刻，视为严重流程违规。
- 这条与 2.5 同级：**跑偏即停，发现问题即给方案并改文档**。

### 2.7 阶段内容边界：技术决策不得前移到 clarify

真实 run 暴露出：clarify 问了“技术栈/鉴权/数据/交付物”，这些属于**方案阶段**，不该在 kickoff/PRD 之前拍板。

| 阶段 | 只能问/产出 | 明确禁止 |
|---|---|---|
| clarify | 产品问题、用户/角色、范围、非目标、验收口径、约束、未知与风险、研究计划 | 技术栈、框架、DB、鉴权实现、部署形态、交付脚本等**实现选择** |
| research | 用户/现状/替代/竞品/合规/可行性**证据** | 用调研当借口提前冻结技术方案；可行性只作为证据 |
| design | PRD 草案、原型/技术方案、技术选型（栈/鉴权/数据/部署）、SPEC/PLAN | 在 PRD 未定稿前实现；把技术选择伪装成“澄清” |
| H3 | 人签 PRD 定稿 + 方案批准 | 未签就 implement |

**规则**：clarify 一旦出现技术选型问题，PM 必须把它移到 design，并标记为“待 design 决策”，不得用提问在 clarify 逼用户提前选栈。违反即 stop-the-line。
## 3. 保留 team 的优点（明确不可隐藏）

| 能力 | 处理 |
|---|---|
| 12 角色 / 档位 | 保留；档位仍裁角色与独立环节，但**不裁 H1/H2/H3 与验收面** |
| DAG 派工 / 任务合同 | 保留；implement/review/test 继续按 dependsOn 与 acceptance 跑 |
| 工件所有权 / 写盘门禁 | 保留；新增项目文档的 owner 也要登记到 artifact ownership |
| review → repair → review 链 | 保留；轮次上限/升级用户不变 |
| test 自愈 / 真实证据 | 保留；验收标准改从 PRD/SPEC 追溯 |
| run 隔离 / 恢复 / metrics / 日志 | 保留；STATE/ROSTER/TASKS 继续是 run 级事实 |
| 成员 / 任务 / 看板 UI | 保留，但收进 implement/review 的执行视图，不再做项目流程顶层页签 |
| 权威表 / 越界拦截 / 写入锁 | 保留，并扩展到项目文档 |

## 4. 总体架构

```
一条流水线（9 阶段，引擎强制）

0 preflight（自动）
  目录骨架 + git 基线 + 方案版 AGENTS 占位
① clarify      → 章程草案 + AGENTS 草案 + 研究计划 + SPEC/TASKS 骨架
                → H1【引擎暂停】人签章程/AGENTS/研究计划
② research     → 研究计划执行（2–6 项）+ 简报 + 合成 + 覆盖矩阵 + RESEARCH.md
                → H2【引擎暂停】人评审 + 独立挑刺
③ design       → PRD 草案（18 维）+（可选）原型/技术方案 + 从 PRD 抽取 SPEC + PLAN + TASKS
④ spec-review  → PRD/SPEC/PLAN 一致性 + 沉默清单 + TRACE + 独立挑刺
⑤ 方案确认      → H3【引擎暂停】人签 PRD 定稿 + 方案批准；生成开发版 AGENTS
⑥ implement    → 代码 + TASKS 状态 + first-runnable
⑦ review       → REVIEW + findings/verdict + repair 链
⑧ test         → TEST + 真实执行证据 + 自愈
⑨ deliver      → SUMMARY + 按 PRD 验收条件收尾 + RETRO/LEARNINGS
```

### 单一事实源规则

```
docs/PRD.md            ← 产品事实源；H3 人签后冻结
   ↑ 派生
SPEC.md                ← 只从 PRD 抽取的执行规格；不得另写一套需求
PLAN.md                ← 技术设计/契约；implement 只读
TASKS.json             ← 任务拆解；从 SPEC/PLAN 派生
research/              ← 研究证据；PRD 的引用来源
decisions.md           ← 跨阶段/跨 run 决策
AGENTS.md              ← 方案版（H1）/开发版（H3 后）
```

**禁止**：clarify 写完整 SPEC；design 之前出现完整 SPEC；PRD 与 SPEC 各自定义需求。

## 5. 9 阶段契约（交付物、优点、缺点、保留/改变）

### ① clarify

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | `SPEC.md`（完整 Ultra Spec）、`PLAN.md` 骨架、`TASKS.json` 初稿 | `tasks/00-kickoff.md` 草案、`AGENTS.md` 方案版、`research/00-plan.md`、`SPEC.md`/`PLAN.md`/`TASKS.json` **骨架** |
| 优点 | 快；边界十问细 | 保留边界十问；增加章程/AGENTS/研究计划；产品定义不被提前写死 |
| 缺点/修正 | 无 PRD、无 H1、pm 自填需求 | H1 暂停；章程由 input agent 起草、人改；未签不进 research |
| 保留 | 边界十问、权限/拒绝码 | 全部保留 |
| Gate | 无 | **H1**：章程 + AGENTS + 研究计划；证据缺失拒绝通过 |

### ② research

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | `RESEARCH.md`（代码定位/依赖/环境/存量约束） | `research/00-brief.md` + 2–6 个研究项 + `99-synthesis.md` + `COVERAGE.md` + `RESEARCH.md` |
| 优点 | 存量代码不盲写 | 保留技术调研；新增用户/替代/竞品/合规/可行性等按缺口裁剪 |
| 缺点/修正 | 纯新项目可跳过；无覆盖/证据等级/挑刺 | 新项目也必须有研究计划；N/A 必须写理由；H2 用覆盖矩阵验收 |
| 保留 | 只读、环境检查、代码定位 | 全部保留 |
| Gate | 无 | **H2**：简报/合成/覆盖矩阵 + `CHALLENGE-H2.md`；blocker 清零 |

### ③ design

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | `PLAN.md` 设计段、`TASKS.json` 细化 | `docs/PRD.md` 草案（18 维）+ 可选原型/技术方案 + `SPEC.md`（从 PRD 抽取）+ `PLAN.md` + `TASKS.json` |
| 优点 | 契约冻结到签名级，适合并行 | 保留契约冻结；先产品后技术，PRD 与 SPEC 不打架 |
| 缺点/修正 | 没有 PRD；产品/技术混在一起 | PRD 是唯一源；SPEC 只做抽取；原型/技术方案是 design 的 kind 变体 |
| 保留 | JSON Schema/数据契约/依赖 | 全部保留 |
| Gate | 无（到方案确认才人签） | 进入 spec-review；H3 才人签 |

### ④ spec-review

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | `REVIEW-SPEC.md` + 沉默清单 + 反向推导 | 同上 + PRD↔SPEC 一致性 + TRACE（PRD 条目→任务→测试）+ `CHALLENGE-H3.md` 输入 |
| 优点 | 多视角、能抓安全/边界 | 保留；增加产品目标覆盖检查 |
| 缺点/修正 | 围绕 SPEC；无独立挑刺 | 围绕 PRD/SPEC 双查；独立只读挑刺者出 blocker |
| 保留 | 沉默清单、反向推导、撤销率 | 全部保留 |
| Gate | 无 | H3 前必须挑战报告 + TRACE |

### ⑤ 方案确认（H3）

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | 中文执行方案 + `pendingDecision` | 同上 + PRD 定稿签字 + `decisions.md` + 开发版 AGENTS |
| 优点 | 写代码前真人拍板 | 保留；门禁前移到 H1/H2，H3 只签产品与方案 |
| 缺点/修正 | 太晚；没有 PRD 签字 | H3 是 PRD 定稿唯一门禁；未签禁止 implement |
| 保留 | ask_user_question、pendingDecision、决策日志 | 全部保留 |
| Gate | 有（但仅一次） | **H3**：PRD 18 维/开放问题 0/挑战清零/证据齐 |

### ⑥ implement

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | 代码、TASKS 状态、first-runnable、verify 证据 | 不变；只认 H3 冻结的 PRD/SPEC/PLAN |
| 优点 | DAG 并行、真实命令验收 | 全部保留 |
| 缺点/修正 | 可能绕过 PRD | 引擎硬门禁：H3 未过不能进 implement |
| Gate | 方案确认 | H3 后置条件 |

### ⑦ review

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | REVIEW.md、findings、verdict、repair 链 | 不变；追加 PRD 验收条目核对 |
| 优点 | 独立代码审查、返工链、轮次上限 | 全部保留 |
| 缺点/修正 | 审 SPEC 不审 PRD | review 必须引用 PRD 验收条件 |
| Gate | verdict=pass | 保留 |

### ⑧ test

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | TEST.md、真实执行证据、TDD 自愈 | 不变；测试用例追溯 PRD 验收 |
| 优点 | 不靠推断、失败自愈 | 全部保留 |
| 缺点/修正 | 验收口径来自 SPEC | 验收口径来自 PRD；SPEC 只做拆解 |
| Gate | 全部通过/升级 | 保留 |

### ⑨ deliver

| 项 | team 现状 | B 之后 |
|---|---|---|
| 交付物 | SUMMARY、TASK 收尾、RETRO/LEARNINGS | 不变；追加 PRD 验收报告 |
| 优点 | 闭环、复盘 | 全部保留 |
| 缺点/修正 | 无用户验收门禁；run 级归档 | 交付报告对照 PRD；项目文档留在工作区，不随 run 消失 |
| Gate | 最终校验 | 保留 |

## 6. 引擎级 Gate（不再靠 skill 自觉）

### STATE 字段

```json
{
  "phase": "research",
  "status": "waiting_human",
  "gate": "H2",
  "gateHistory": [
    { "gate": "H1", "action": "approve", "at": "...", "approver": "...", "artifacts": ["tasks/00-kickoff.md", "AGENTS.md", "research/00-plan.md"] }
  ],
  "gateDecision": { "gate": "H2", "action": "approve", "note": "" }
}
```

### 转移规则（引擎强制）

- `clarify` 完成 → `waiting_human / H1`；H1 通过 → `research`，退回 → `clarify`。
- `research` 完成 → `H2`；通过 → `design`，退回 → `research`。
- `design` → `spec-review` → `H3`；通过 → `implement`，退回 → `design/spec-review`。
- H3 未通过时，任何进入 implement 的请求都被拒绝。
- 所有 Gate 动作写 `decisions.md` + `gateHistory`，失败返回 missing 清单。

### 6.1 服务器驱动：phase 只能由 run controller 写

P2 采用服务器驱动，不再靠 lead/skill 自觉推进。

```
lead/角色：执行阶段、产出工件、写 STAGE-RESULT.json（阶段结果 + 产物清单）
run controller（插件进程内）：唯一允许写 STATE.phase 的一方
  · 读 STAGE-RESULT.json + 校验工件 → 置 waiting_human / gate
  · 只接受 /gate 通过后推进到下一阶段
  · 发现 phase 被非 controller 改写 → 回滚 + blocked + 记录
```

#### 阶段完成信号

- 每阶段结束，由该阶段 owner 在 run 目录写 `STAGE-RESULT.json`：
  ```json
  { "phase": "clarify", "done": true, "artifacts": ["tasks/00-kickoff.md", "AGENTS.md"], "at": "..." }
  ```
- controller 校验：
  - phase 必须等于当前阶段；
  - done=true；
  - artifacts 必须存在且属于该阶段；
  - 缺证据/挑战 ⇒ 不进入 waiting_human，置 blocked 并说明。
- controller 写 `STATE.status=waiting_human`、`gate=H*`、`gateHistory` 不变；lead 不得写 phase。

#### 推进与拒绝

- `/gate approve` 只对 `waiting_human` 与正确 gateId 生效；通过后 controller 写下一阶段；
- `/gate reject` 回到 rejectTo；
- H3 未通过时，controller 拒绝任何 phase=implement 的写入；
- 任何未经 controller 的 phase 变化 ⇒ 回滚到上一个合法阶段 + `status=blocked` + `BLOCKED.md`。

#### 实现位置

- `lib/run-controller.js`：纯函数校验 + 周期扫描（`ctx.effect` 内，2s）；
- `lib/gate-action.js`：只做 gate 决策，不直接写 phase（由 controller 调用）；
- `STAGE-RESULT.json` schema 与校验测试。

#### 风险

- 文件扫描有竞态：以 STAGE-RESULT 的 `at` 与 controller 序号做幂等；
- lead 仍可能用 bash 绕过写 phase：controller 检测并回滚，记录违规；
- 不能做到绝对防绕过，但能保证**合法路径必须过 Gate**，违规路径被记录/阻断。

### 证据与挑战校验

- H1：`tasks/00-kickoff.md`、`AGENTS.md`、`research/00-plan.md`
- H2：`research/00-brief.md`、`research/99-synthesis.md`、`research/COVERAGE.md`、`CHALLENGE-H2.md`
- H3：`docs/PRD.md`（定稿）、开发版 `AGENTS.md`、`CHALLENGE-H3.md`
- 缺失 → 409 + missing；不允许“缺证据签字”。

## 7. 独立挑刺者

- H2/H3 强制；H1 可选（高风险项目开）。
- 只读子代理，不能是当前作者；固定 rubric；输出 `CHALLENGE-H{gate}.md`。
- finding：blocker/major/minor + 依据 + 要求；作者写 `RESPONSE.md`。
- blocker 未清 ⇒ Gate 不得通过；major 可带风险通过但写 decisions。
- 引擎检查挑战文件是否存在；不是 prompt 口号。

### 7.1 阶段审计者（每个阶段，不只 H2/H3）

真实 run 反复证明：等人发现“clarify 问了技术方案”已经太晚。因此每个阶段结束都要有独立只读审计者：

- **stage-auditor**：不能是作者，只读；输入 = 当前阶段产物 + `STAGE-RESULT.json` + 前面 Gate 的 decisions；
- 固定 rubric：阶段内容边界、产物齐全、是否提前做后续阶段决策、是否绕过 Gate/挑战、是否与 PRD/decisions 冲突；
- 产出 `AUDIT-<phase>.md`：blocker/major/minor + 证据 + 要求；blocker 未清 ⇒ `STAGE-RESULT` 不得被 controller 接受；
- clarify 必须先把问题写进 `CLARIFY-QUESTIONS.md`，auditor 逐条检查“产品问题 vs 技术选型”；出现技术选型 ⇒ blocker，移到 design；
- H2/H3 的挑战者是**内容挑刺**；stage-auditor 是**流程挑刺**，两者都要有，不互相替代。
## 8. 研究计划

`research/00-plan.md` 包含：

- 决策问题 → 研究项（id/问题/方法/证据目标 A–D/时间盒/产出）；
- 计划覆盖的 PRD 维度；
- N/A 项与理由；
- 2–6 项，按项目类型裁剪；通用软件默认用户/替代/竞品/可行性，内部工具默认去掉行业/竞品。

H2 验收：覆盖矩阵 + 证据等级 + N/A 理由 + 关键未知“有证据或显式假设”。

## 9. 命令与迁移

- 正式命令：`/sage`；`/team` 仅兼容别名，不新增功能。
- 旧 run 迁移：
  - **默认不自动回填**：已有 PRD 定稿 + kickoff + AGENTS + research 也必须在新的 run 里真正停 H1/H2/H3；
  - 只有显式 `--migrate-existing`（一次性、列证据、写 `gateHistory: migrated-existing`）才允许回填；
  - **禁止**“台账校验替代确认”：这是 2026-11-30 真实 run 跑偏的根因；
  - PRD 草案：H3 待签；
  - 进行中旧 run：按 phase 映射，不回溯补 Gate；
  - 旧 SPEC：只读兼容，design 后新 SPEC 覆盖。
- 分支：从 `main` 新建 `sage/B-engine`；当前 `sage/v0.1`、`sage/v0.2-pipeline` 只归档，不合并。

## 10. 现有 UI 怎么处理

**当前 Sage UI 套壳（9 阶段壳、gate 卡片、旧 run 面板）不继续投资。**  
视觉语言可保留，数据层要重做：

- 引擎阶段稳定后，UI 只从 `STATE + artifacts + gateHistory` 生成；
- 旧 run 详情（成员/任务/看板）保留 team 的好东西，但收进 **implement/review 的执行视图**，不做项目流程顶层页签；
- 全屏画布与侧栏 tab 共用同一数据源，不再两套分支；
- 项目文档用宿主文档预览；Gate 用统一卡片（通过/退回/挑战/证据）。

## 11. 分阶段实现

### P1：引擎骨架与状态机（不改 UI）
- STATE gate 字段、转移函数、gateHistory、/gate 校验；
- 单测：H1/H2/H3 转移、证据/挑战缺失、H3 前拒绝 implement。

### P2：服务器驱动控制器 + clarify/research 契约
- `run-controller` 成为唯一 phase 写者；`STAGE-RESULT.json` schema；
- 非 controller 的 phase 写入被回滚 + blocked；
- clarify 只产 kickoff/AGENTS/research plan + 骨架；
- research 计划驱动 + 覆盖矩阵；
- H1/H2 真实 run 暂停测试（合成项目，自动化点 Gate）。

### P3：design/spec-review/H3
- PRD 草案 + 从 PRD 抽 SPEC + PLAN；
- TRACE、挑战 H3、H3 人签、开发版 AGENTS。

### P4：implement/review/test/deliver 追溯
- 验收条件从 PRD 拉；review/test 必须引用 PRD 验收；
- 旧项目迁移与旧 run 兼容。

### P5：UI 重建
- 统一 9 阶段 + Gate + 执行视图；旧浮层/双 tab 移除。

每阶段验收：单测 + 合成项目真实 `/sage` run（H1/H2/H3 暂停/通过/退回），不靠人工点。

## 12. 风险与回滚

- 风险：改 clarify/design 契约会影响 team 现有 run → 用旧 run 只读兼容 + 新 run 新契约。
- 风险：H1/H2/H3 增加时长 → 用档位只裁角色，不裁 Gate；高风险项目 H1 才开挑战。
- 风险：PRD/SPEC 双源回归 → 引擎拒绝 design 前出现完整 SPEC；测试钉死。
- 回滚：保留 `main` 与旧分支；B 分支失败可整体退回，不影响现有 team 安装。

## 13. 待你确认

1. **是否按 B 从 main 新开 `sage/B-engine`**（当前分支只归档）？
2. **是否接受“P1–P4 先不做 UI，P5 再重建”**？
3. **是否确认这批保留项**（12 角色/档位/DAG/审查测试/成员看板/metrics 全部保留）？
4. **H3 是否仍只保留一个 PRD 人签**（H1/H2 是前置检查点）？

确认后我按 P1 开工，每阶段先给测试与真实 run 证据。
