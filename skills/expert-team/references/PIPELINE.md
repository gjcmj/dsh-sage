# 阶段流水线与门控

顺序固定，每阶段有门控。门控未过不得进入下一阶段；返工只回退到受影响的角色，不整队重来。

| 阶段 | 执行者 | 输入 | 产出 | 门控（进入下一阶段的条件） |
|---|---|---|---|---|
| clarify | pm | TASK.md | `tasks/00-kickoff.md`、`AGENTS.md`（方案版）、`research/00-plan.md`、`CLARIFY-QUESTIONS.md`、SPEC/PLAN/TASKS 骨架 | **H1 人签**：章程 + AGENTS + 研究计划；SPEC 验收逐条可测；歧义已问或标假设。**禁止问技术栈/鉴权/DB/部署/交付脚本**（属于 design） |
| research | researcher（可多子代理） | kickoff、research plan | `research/` 简报 + 各研究项 + `99-synthesis.md` + `RESEARCH.md` | **H2 人评审 + 独立挑刺**：计划项全覆盖；关键未知有证据或显式假设；N/A 有理由；blocker 清零 |
| design | architect(+dba) | SPEC、RESEARCH、H2 已过 | `docs/PRD.md` 草案（18 维）+ 由 PRD 抽取的 `SPEC.md` + `PLAN.md` 设计段 + TASKS.json | PRD 草案齐 18 维；SPEC 从 PRD 抽取（不另写一套）；契约冻结到签名级；每任务 owner+acceptance+dependsOn |
| **spec-review** | reviewer + sec(+性能补位) | PRD、SPEC、PLAN | REVIEW-SPEC.md（对 PRD/SPEC 的交叉审查） | PRD 维度/亮点/失败定义/指标可检验；SPEC 与 PRD 一致；TRACE 矩阵；验证者反向推导剔除幻觉 |
| **方案确认（H3）** | lead + 人 | PRD、SPEC、PLAN、TASKS、挑战报告 | 中文「执行方案」+ `ask_user_question` + `decisions.md` 签字；生成开发版 AGENTS | **H3 人签**：PRD 定稿 + 方案批准 + 挑战 blocker 清零；未签不得 implement |
| implement | backend/frontend(+ui/dba 按需)，**按 DAG 并行** | PLAN 契约、TASKS.json、UI.md | 工作区代码改动、TASKS.json 状态更新 | 每任务 `verify` 命令通过 + `changedPaths` 落在 `inScope` 内 + acceptance 证据齐；无未解决 blocker/choices |
| review | reviewer | SPEC、PLAN、代码 diff、最新 attempt | REVIEW.md + TASKS.json verdict | `verdict=pass` 才 `completed`；`needs_revision/reject` 必须 `failed` 且带 ≥1 finding；lead 自动开 `repair-N` + `review-N+1` |
| test | qa(+ui验证补位) | 代码 + 验收标准 | TEST.md（含证据） | **TDD 自愈闭环**：qa 先自动生成用例→运行；失败项自动新建 `repair-N`（kind=`verification`，依赖指向对应实现）→ 实现角色修复 → 重跑，直到通过或 `maxTestRounds`（默认 2），到顶升级用户；测试失败不得当通过 |
| deliver | lead | 全部工件 + 代码 | TASK.md 交付结论、STATE.json=complete、RETRO.md、LEARNINGS 追加 | 最终校验通过 + 无未关 blocker；到 `maxReviewRounds` 仍非 pass 的项已升级 |


## 三段人工门禁（H1/H2/H3，必须暂停）

单流水线的合法暂停点只有三个；`STATE.json` 写入 `status:"waiting_human"` + `gate` 后，lead 必须 `ask_user_question` 等真人回答，**不得自动继续**。

| Gate | 位置 | 人看什么 | 通过条件 | 退回目标 |
|---|---|---|---|---|
| H1 | clarify 结束 | 章程、AGENTS 方案版、研究计划、范围/验收草案 | 章程要素齐；研究计划（问题/方法/证据目标/N-A 理由）；可编辑后通过 | clarify |
| H2 | research 结束 | 简报 + 各研究项 + 综合 + 覆盖矩阵 + 挑战报告 | 计划项全覆盖或显式假设；关键未知有证据；blocker 清零 | research |
| H3 | 方案确认 | PRD 草案、SPEC/PLAN、TRACE、挑战报告、执行方案 | PRD 定稿齐 18 维；开放问题 0；方案批准；blocker 清零；开发版 AGENTS 就位 | design / spec-review |

- 通过：写入 `DECISIONS.md`（Gate ID / 时间 / 批准人 / 产物版本），`STATE.status` 回 `running`，进入下一阶段。
- **既有签字工件不能自动替代 H1/H2/H3**：已有 kickoff/AGENTS/PRD 也必须让新 run 真正停在 Gate；只有显式 `--migrate-existing` 可一次性回填，并在 `gateHistory` 记 `migrated-existing` + 证据清单。禁止“台账校验替代确认”。
- 退回：必须写原因与目标阶段；`STATE.status=rework`，保留既有产物，不整队重来。
- 研究计划由 clarify 产出、H1 一并批准：`research/00-plan.md` 声明研究项（2–6 项）、方法、证据目标 A–D、时间盒、产出、计划覆盖的 PRD 维度、N/A 与理由。

## 独立挑刺（只读子智能体）

- H2/H3 **强制**：单独派一个只读子代理（不能是当前作者），按固定 rubric 审查；产出 `CHALLENGE-<gate>.md`，作者必须 `RESPONSE.md` 回应。
- 严重度：blocker / major / minor；blocker 未解决 ⇒ Gate 不得通过；major 可带风险通过但必须写进 `DECISIONS.md`。
- H1 可选（高风险项目开）；review 阶段按风险开独立挑战，默认由现有 reviewer/qa 覆盖。
- 证据引用必须指向具体产物/行；禁止“我觉得”；反向推导剔除误报（沿用 spec-review 的撤销率纪律）。

## 产物单一真源

- 产品文档：`tasks/00-kickoff.md`、`AGENTS.md`、`research/`、`docs/PRD.md`、`decisions.md`；
- 执行文档：`SPEC.md`（**从 PRD 抽取**，不得另写一套需求）、`PLAN.md`、`TASKS.json`、`REVIEW*.md`、`TEST.md`、`SUMMARY.md`；
- 挑战文档：`CHALLENGE-H2/H3.md` + `RESPONSE.md`；
- `STATE.json` 只由运行时/lead 按协议更新；角色不得改别人的工件。
## 门控判定原则

- **clarify**：任何会让开发/验收产生歧义的点，pm 必须 `ask_user_question`；拿不准就不进入 design。
- **research**：涉及存量代码的任务先调研；调研员只读 + 只读环境检查，产出 RESEARCH.md，让 architect/实现者不盲写。
- **design**：接口/DML 契约必须精确到 JSON Schema（字段/类型/错误语义）并**冻结为签名级基准**，实现端只读它——否则并行 backend/frontend 会产生字段/状态机交叉分歧（历史教训：曾一次返工 15 项）。涉及量表/迁移/报表的任务同时派 `dba` 出数据契约（PLAN.md 数据段），与接口契约双向核对后再冻结。
- **spec-review（Spec 交叉审查）**：写代码前对 Spec 做多视角并行审查——架构师视角查模块边界/接口，reviewer 视角查正确性，`sec` 视角查权限/注入/敏感数据，性能补位视角查风险；再用「验证者反向推导」剔除幻觉误报。Spec 是最大杠杆，这里多花一点省后面几倍返工。
- **方案确认（用户拍板，必须）**：spec-review 通过后，lead 用**中文**汇总成一份「执行方案」（范围/关键决策/任务清单/风险），`ask_user_question` 让用户选「执行」或「修改方案」。**未确认不得 implement**；用户要求修改 → 回 pm/architect 改 `SPEC/PLAN/TASKS` 再确认。这是防止「没确认就开工」的关键门控。
- **implement**：按 `TASKS.json` 的 `dependsOn` 排成 **DAG 顺序**派工（不是无脑并行）——无依赖的并行，有依赖的按序。共享工件（TASKS.json）由各实现者「只改自己的条目」更新，避免互踩；跨模块接口冲突由 lead 裁决。
- **大工件安全返回**：不要把超大交付物（整份 schema、长设计文）塞进 one-shot workflow 的聚合返回——会被截断、丢失后段角色。改用子角色 `send_message` 单发，或拆成多个小 workflow；关键字段先确认非截断（历史教训：曾整段丢失 backend/frontend/reviewer/qa 与 architect 尾部）。
- **契约只读并行**：implement 开始时，实现者先读冻结的 PLAN.md 契约；跨角色要改契约（字段/状态机）必须先提给 lead 仲裁，不得各自临时改——否则并行出分歧（历史教训）。
- **模糊选择拍板**：实现中遇到「算法用哪个 / 兼容是降级还是报错」这类模糊选择，lead 抛候选项 `ask_user_question` 让用户拍板，不让 AI 闷头猜。
- **review→rework**：reviewer 只读审代码（正确性/安全/性能/架构一致性），盯逻辑错误、别纠结样式；只把受影响任务标 `rework` 并重跑对应实现角色。
- **test**：必须真实执行（bash），结果+证据写进 TEST.md，不凭推断；有 UI 的任务加 ui验证补位做端到端。
- **deliver**：lead 亲自做最后一次构建/测试校验，写交付结论 + RETRO.md，把可复用经验追加进 LEARNINGS.md。

## 回退规则

- spec-review 发现 Spec 有误 → 回 clarify/design（pm/architect 改 Spec）。
- implement 发现契约有误 → 不回退全队，写 blocker 交 lead 转 architect，只重定契约后重跑受影响实现者。
- review 非 pass → 不重跑旧 review：lead 自动建 `repair-N`（依赖指向被审的实现任务，不依赖 failed 的 review）+ 新 `review-N+1`（针对最新 attempt），直到 pass 或 `maxReviewRounds`，到顶升级到用户。

## 质量门禁与自动调度（机器可判定）

“直到共识”不是“几个角色都说没问题”，而是下列**全部**满足（详见 `WORKSPACE.md`）：

```
所有必需门禁 pass + 所有 acceptance 通过 + 无 blocker/high finding
+ 最新 attempt 已被独立 reviewer 审查 + 声明的 verify 命令通过 + changedPaths 在 inScope 内
```

- **任务 kind 与合同**：`requirements / research / design / implementation / verification / review / repair / integration / work / quality`（**阶段即 kind**：research 阶段给 researcher 的调研任务写 `kind=research`，design 阶段给 architect 的设计任务写 `kind=design`；不要自造词表外的 kind——写了不阻断门禁，但会告警且该任务没有 kind 专属门禁）。实现/修复任务必须带 `objective/acceptance/inScope/verify`，才能建；没有合同的实现任务不要创建。
- **状态机**：`pending → claimed → in_progress → completed | failed | cancelled`；`rework` 为 review 返工过渡态。依赖只认上游 `completed`，`failed/cancelled` 永不解锁下游。
- **attempt/attemptId**：每次派工/转派递增 attempt、设新 attemptId；成员回报带当前 attemptId，旧 attemptId 的迟到写入一律拒绝；转派先使旧 attempt 失效。
- **空闲自动领题**：persist 模式下，成员 idle 后自动领下一个依赖已满足的 `pending` 任务；一成员一次最多 1 个未完成任务；冷启动对残留开放 attempt 自动重试一次。
- **自动修复链**：review 非 pass → `repair-N` + `review-N+1`（独立、针对最新 attempt），`round` 递增至 `maxReviewRounds`，到顶升级到用户，不无限互审。
  - **轮次上限是代码强制，不是口号**（2026-09-11 起）：`maxReviewRounds` / `maxTestRounds` 落在 `lib/validate.js` 的 `ROUND_LIMITS`（`export const ROUND_LIMITS` @ :108；`DEFAULT_ROUND_LIMITS` @ :106；`lib/command.js` 只 import 它，不是它的家）（默认 **2/2**（成本优先；可在设置里调高）；`config.limits` 或 env `DSH_EXPERT_TEAM_MAX_REVIEW_ROUNDS` / `DSH_EXPERT_TEAM_MAX_TEST_ROUNDS` 可改）。四道机判：① 读侧 `/team check` 报 **`REWORK_LOOP_UNESCALATED`**（超过上限且无 `pendingDecision`）；② 读侧报 **`FINDING_REOPENED`**（同一 finding 连续两轮未闭环 ⇒ 判为**规格歧义**，应升级裁定而非再派修复）；③ 写侧**新建**超限质量任务且无 `pendingDecision` ⇒ **落盘前拒绝** `REWORK_LOOP_LIMIT`（fail loud，不静默截断）；④ METRICS 出「评审效率（轮次/撤销率）」。
  - **到顶的正确动作是「升级用户」，不是「再来一轮」**——想继续必须先把 `pendingDecision` 立起来（用户点「继续」后再临时调高上限）。
  - ⚠️ **诚实边界（不要高估写侧拦截）**：写侧 `REWORK_LOOP_LIMIT` 只挡**经插件路由**的写入，且实际可达的只有 **`/plan/approve`** 一处（`/plan` 因 `normalizeDraft` 钉死 `round:1` 而不可达；面板的任务路由只按 id 改既有任务、无新增面，故不需要守卫）。**`TASKS.json` 的写者按 §2**：由产出它的角色落盘；lead 没有 `write`，用 `/team task <id> <状态>` 命令回写状态（命令由宿主执行）。⚠️ 这道写侧守卫只拦**经插件路由**的写入，**任何文件工具写入（`write`/`edit`）都不经过插件**，因此同样绕过它——而回写 `TASKS.json` 正是本 skill 的常规动作。⇒ **真正的强制点是读侧**：`checkTasks` 在**每次 `/state` 轮询**与 `/team check` 都会重算违规并推到浮层红条，绕不过去。另：`POST /plan` 因 `normalizeDraft` 把 `round` 钉死为 1，**本来就造不出**超限任务（该路由不可达属预期，不是漏洞）。
  - 收敛口径：只有 **P1/P2 + 可机判项**阻塞 `pass`；**P3/文字项不阻塞**（进 backlog）；`verify` 未实跑不得计 pass。
- **coverage matrix**：design 阶段把用户每个显式约束映射到 ≥1 条任务并在 PLAN/看板锁定。
- **reviewer 守界**：只读；不给修复任务标 pass；不审自己刚写的实现/修复。
- **完成时越界审计**：实现者回报 `changedPaths`，lead 对照 `inScope`，越界不得标 `completed`。
