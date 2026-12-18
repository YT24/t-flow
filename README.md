# t-flow

可恢复研发工作流，默认按影响范围验证、共享套件、最小上下文读取。

```text
完整：clarify → specify → adr → ui → design → plan → execute → verify → archive
轻量：          specify →               plan → execute → verify → archive
```

完整模式用于新功能、权限/接口契约、架构或数据迁移。轻量模式用于不改变这些契约的局部修复、文案、样式和小型逻辑调整；保留需求与交付两次确认、任务状态和真实测试结果。范围扩大用 promote 升级，不能借轻量模式跳过已确认验收。

## 安装

需要 Node.js 18+；UI 检索需要 Python 3（无第三方依赖，缺 Python 时可人工检索 CSV）。

```sh
node install.mjs --project /path/to/project            # 预览
node install.mjs --project /path/to/project --apply    # 安装
node install.mjs --global --apply                     # 全局安装
node install.mjs --project /path/to/project --update --apply
```

实体安装到 `.agents/skills/`，并为所有分发 Skill 在 `.claude/skills/` 建符号链接；`--no-link-claude` 可关闭。全局安装使用对应用户目录。目标由参数决定，不自动猜测。

`.t-flow-manifest.json` 保存安装文件 hash。更新覆盖未修改旧文件、移除未修改的废弃文件；本地修改保留并报告冲突，不写入新清单。确认要覆盖本地修改时才使用 `--force`。协议更新后对进行中变更执行 migrate，产物变化会回退到最早受影响节点。

## 使用

向 agent 说 `/t-flow <需求>`；继续已有任务时指定 change，或在目标明确时说“继续”。下例以源码仓库运行，安装后将脚本路径替换为 `.agents/skills/t-flow/scripts/yt.mjs`。

```sh
node skills/t-flow/scripts/yt.mjs init add-rbac
node skills/t-flow/scripts/yt.mjs init fix-label --lite '局部文案，无权限/接口/数据结构变化'
node skills/t-flow/scripts/yt.mjs --change fix-label context
node skills/t-flow/scripts/yt.mjs --change fix-label promote '需求新增权限规则'
node skills/t-flow/scripts/yt.mjs status --all
node skills/t-flow/scripts/yt.mjs help
```

多会话每条命令固定 `--change <id>`；active 只是默认选择。change 的状态、产物互相隔离，业务代码共享，修改同一文件仍需协调。`use`/`resume` 改写默认选择；`status`/`context`/`changes` 只读。

## 更少等待与文档

- 轻量模式只需 `prd.md`、`plan.md`、`plan/tasks.json`、`test-report.md`、`verify/test-results.json`、`archive-report.md`。PRD 合并范围、约束和 AC；不生成澄清纪要、ADR、原型、技术设计、Spec 增量与同步文件。
- 完整模式逐份生成澄清纪要、PRD、ADR、UI 和 Design；每份完成后展示并停止等待用户确认，再 approve 当前节点并 advance。禁止合并确认、使用 approve scope 或提前一次生成后续文档。运行器阻断提前创建或修改的后续文档，回退保留的旧文档只能在对应阶段修改。
- UI 默认 `ui-ux-pro-max`，沿用用户偏好，不再单独询问工具选择；`ui-use` 记录实际工具，原型仍须确认。不可用时 ensure-skills 补齐，兜底 frontend-design 并说明原因。两者随包分发。
- 无界面需求可 skip ui；无架构/迁移/新接口的小型变更可用 skip design 提出原因；必须展示理由并等待用户确认，再用 approve skip-design <用户原文> 跳过。确认只记录真实用户原文，产物变动使确认失效。
- `context [任务id]` 一次返回当前任务、相关 AC 行号、建议读取路径、任务状态、测试结果及下一步，异常时才 doctor，审计才 status --json。长任务按节点切新会话，直接说“继续”并用 context 恢复，不携带长调试历史。
- 公共规则集中在 runtime-contract.md；验证规则在 verification.md；仅需 E2E 或异常恢复时加载相应参考文档。同会话未变文件不重复读取。必需产物和运行输出有凭证扫描，命中只显示规则名；已落盘凭证先轮换再脱敏，Git 历史清理不自动执行。
- advance 自带校验；非确认节点无需无变化地先 check 再 advance。check 用于展示待确认产物或诊断。

## 表结构设计与迁移

新增或调整表、字段、索引、约束时使用完整模式。只读写已有表且无结构变更时，无需创建数据库设计文档。

1. **Specify** 在 PRD 中独立一行写 `database: true`，说明字段、唯一性和业务关联。轻量变更先用 `promote` 升级。
2. **Design** 按 [数据库设计模板](skills/t-flow/templates/database.md) 编写 `design/database.md`，在 `design.md` 中用 `[数据库设计](design/database.md)` 链接。填写表与字段、索引与逻辑关联、迁移与规范核对、正向 DDL、回滚 SQL。每个脚本用独立的 `sql path=db/migration/001_change.sql` 围栏代码块，路径按目标项目调整，使用正斜杠。正向、回滚文件分开，均需完整 SQL。展示表结构和脚本后一起确认 Design。禁止跳过设计，修改后须重新确认。
3. **Plan / Execute** 将每个脚本路径明确列在任务 `modules` 中。执行阶段原样写入已确认 SQL。运行器比较文件内容时统一换行并忽略首尾空白，发现差异会阻断执行或交付。涉及需求范围变化时先回退需求阶段。
4. **Verify / Archive** 在隔离库检查实际字段、索引、迁移、回滚和应用层关联行为，核对 ORM 生成 SQL 及数据库元数据，再同步正式规范。运行器不自动执行迁移。

**禁止数据库外键。** 仅用逻辑关联，在应用层校验关联对象、处理事务并发、删除及孤立数据。运行器检查设计稿中的 SQL 代码块、任务实现范围内的 `.sql` 文件（含目录）和显式传入的 SQL 文件，拒绝 `FOREIGN KEY` 与列级 `REFERENCES`。静态检查无法覆盖所有数据库方言、动态拼接或 ORM 自动生成的 SQL，这些仍须实测。

## 按任务恢复与增量验证

新建变更采用状态版本 2。默认编号规则下，每个 REQ 至少有一条 AC，AC-NN-N 的第一段数字与 REQ-NN 对应。每条 AC 在 PRD 中只定义一行，同一 REQ 可以关联多个表格行。跨文档引用编号，避免重复描述。指定验证方式可在 AC 行标注 `[unit]` 等，或在任务上填 level，或用套件声明。方式为 static、build、unit、component、integration、e2e、manual。涉及多个层级时按 AC 拆分。旧状态仍可读取；自定义需求编号项目按原配置核对需求覆盖。

任务数组见 [tasks.json](skills/t-flow/templates/tasks.json)。suites 可省略。共享套件只定义一次，tasks 列参与任务，默认当前任务。command 用参数数组，inputs 必须包含测试文件、配置和额外依赖。先检查命令和输入再执行。每个声明的套件均需通过，关联任务的实现自动绑定。同一必测套件不能同时关联前置及依赖任务。手工验证用 manual 任务，实际操作后填写观察。

以下命令均接在 `node skills/t-flow/scripts/yt.mjs --change <id>` 之后，按当前阶段使用。

| 操作 | 用途 |
|---|---|
| `coverage` | 只读检查 PRD 和已有任务映射，异常返回非零 |
| `approve specify <原文> --advance` | 一次确认当前阶段并推进，归档仍单独确认 |
| `task start T-01` | 标记进行中并返回任务上下文 |
| `context T-01 --compact` | 查看 AC、相关计划和设计行号、源文件及验证摘要 |
| `context --missing`、`--changed`、`--failed` | 分别过滤缺口、过期和失败记录 |
| `run-suite S-01` | 用计划命令执行目标套件，保留范围与审批检查 |
| `run T-01 --complete --input tests/a.js -- node tests/a.js` | 已审查改动时验证并尝试完成任务，缺少覆盖仍阻断 |
| `affected` | 查看有效、失败、失效原因及缺失任务与 AC |
| `verify-missing` | 只列出待补项和计划套件命令，由执行者核实后运行 |
| `report --generate --check` | 在 verify 更新报告并校验交付条件 |
| `migrate --preview` | 只读预览回退阶段、保留审批、失效记录和缺失产物，缺失项仍须先处理 |
| `metrics` | 按阶段统计产物字符数，汇总写命令、执行耗时、失败、重复失败、共享结果及回退次数 |

编码前先定位同类实现、调用方与现有测试。缺陷优先复现失败，修复后复验。任务完成前审查实际差异和新增文件，关注异常、权限、事务、兼容性及直接调用方。审查结论由执行者负责，CLI 不判断代码语义。

审批继续绑定阶段产物。新版执行记录分开计算实现输入与验收指纹，后者包含相关任务范围、AC 行、套件定义和 PRD 公共约束。单条 AC 变化只影响覆盖它的套件，公共约束变化保守失效。设计或计划叙述调整须重新确认，若改变了实际验证条件，同步修改 AC、任务或套件并重测。跨任务仅凭相同 AC 不能复用。失败摘要含类别与相同失败次数，不保存失败正文。

报告生成只刷新生成行，保留自填用例。人工项默认 not_run，先运行入口验证，再按实际观察更新 JSON 的 status 和 observation，移除过期 reason 后重建报告。手写 Markdown 默认不覆盖，确认可重建后才加 `--replace-markdown`。已有结果与外部环境是否一致仍须人工核实。

宿主可选择按当前阶段累计增量，如 `metrics --add inputTokens=500 outputTokens=120`。可选字段还有 readChars、outputChars、repeatedReads、cliCalls、reusedRuns、firstPassFixes、fixes。只传非负整数，不记录会话或日志。没有宿主数据时不会虚构 Token 数或节省比例。

## 精简验证与套件复用

前端按风险选择验证。文案、样式用静态检查、构建或目标页面检查，复杂逻辑可复用已有定向单元测试或组件测试，不默认安装框架。后端保留定向单测，真实交互仍须实际验收。

默认采用最低有效验证层级，只运行受影响测试与直接依赖回归；同一次真实套件可覆盖多条相关 AC，不为登记重复执行。公共模块改动前置为独立任务，后续任务等待依赖完成。输入或环境变化时只重跑受影响文件、测试类或用例。人工观察对实现、测试、环境或验收条件的变化敏感，变化后须重新观察并更新报告。verify 根据 --ac 或用例 acceptance 关联任务，不再默认绑定全部任务模块；局部 fix 用 --ac 和具体实现 --input 只更新本次覆盖的 AC，复用其余有效结果。

最终测试经 run 或 run-suite 执行，最新状态与输入指纹覆盖保存在已有 state.json；普通 Shell 用于调试。run 成功只显示摘要，失败在终端显示必要错误片段，不创建 logs/、evidence/、attempts/，无需证据引用或 reuse。测试报告只记录逐条 AC 的实际结果、失败或未测原因及总结果。机器结果示例：

```json
{
  "changeId": "example",
  "tests": [{"id": "REQ-01-login", "required": true, "acceptance": ["AC-01-1"], "status": "passed"}]
}
```

所有 failed 和必测 not_run 阻断，未知 AC、重复用例 id、遗漏 AC 同样阻断；可选未测不能满足覆盖。无 AC 的旧 PRD 保持 REQ 校验，不使用编号的项目可设置 requireCoverage:false（不关闭已声明 AC 校验）。验证修复回退超过三次要求用户方向决定，用 decide 记录。

任何全量测试都必须先说明原因与具体命令，等待用户确认；配置 SQL、权限、迁移和“无法确定范围”都不自动豁免。`run/fix <id> --full <原因> ... -- <命令>` 只提交请求，收到用户确认后 `approve full-test <用户原文>`，重试原命令才执行。授权绑定命令、参数与输入且一次一用。排除集成用例、-q 和 tail 不代表定向范围；普通 Shell、脚本及子任务遵守同一规则。

## 执行验证

```sh
node skills/t-flow/scripts/yt.mjs --change example run T-01 --input tests/order.test.js \
  --expect 'pass [1-9]' --reject 'fail [1-9]' -- node --test --test-reporter=tap tests/order.test.js
node skills/t-flow/scripts/yt.mjs --change example task T-01 done
```

run 只在 execute/verify 可用；execute id 必须属于任务列表，任务 modules 在执行时须存在。SUMMARY 返回真实退出码、signal、耗时与包装器断言统计，包装器断言数不是测试用例数。run 不保存原始输出或独立执行记录；输入变化使旧结果失效，失败或中断必须重测，不能靠修改报告通过。

重复 --expect 为全部满足，A|B 是任选；--reject 命中即失败，--min-output 限定输出长度。Bash 自动启用 errexit/pipefail。参数在执行前校验，不能用 echo OK 或打印数量替代断言。

UI 声明 ui-scope（mode、files、affected、prototypes）；new 实现路径在 UI 阶段可尚不存在，verify/archive 时须存在。原型与评审截图参与确认指纹，修改后须重新确认。

## E2E 与人工测试

默认不新增 E2E；只有用户要求或 AC 必须真实浏览器操作时加载 [E2E 指南](skills/t-flow/reference/e2e.md)。同一页面相关 AC 共用套件、启动、登录与浏览器会话；失败或人工评审才查看截图。本地隔离服务优先，发布开发环境需要按指南选择、精确提交并核实部署 commit；凭证不得进入脚本、命令行、日志或仓库。

冒烟默认可选；实际执行则记录实际结果。人工记录按观察填写。未测必测项不能通过修改 required 来消除。

## 恢复与归档

状态在 `.t-flow/runs/t-flow/<id>/state.json`，产物在 `docs/t-flow/change/<id>/`。协议变更 migrate，产物变化 reopen 最早受影响阶段；轻量范围升级 promote，保留已有文件但撤销确认，回到完整流程 clarify。

修改命令按 change 加 write.lock，覆盖测试执行。正常结束释放；强制中断留下锁须核实主机/PID和子进程停止后再清理，不能只因等待时间长抢锁。

归档需真实验收与用户确认。完整模式还须核对正式 Spec 同步；轻量不要求 Spec 文件，但契约变化必须升级模式。archive-pending.json 保存恢复记录与摘要，归档中断重试指定 change 的 archive，不手工删除源目录；遇到冲突保留现场。归档不改变 active，不自动提交、发布或合并。

根目录只保留阶段 Markdown；JSON 放 plan/verify/archive，原型放 prototypes/，截图 screenshots/。散文件只告警，不自动删除。测试脚本放项目测试位置。运行器不会生成 evidence/、logs/ 或 attempts/，也不要求提供这些文件。切换任务状态时会去掉任务清单中的旧证据和日志引用，重建报告或同步快速修复结果时会去掉旧用例的 evidence、runId、reuse 及日志路径等字段，保留备注和人工观察。旧文件不会自动删除，手写文档和已归档内容不会被批量改写。外部测试工具的文件输出需在工具自身关闭。

已有未归档 change 的独立快速修复仍可显式 `/t-flow-fix <change-id> <问题描述>`：普通“修复”请求不会自动启用此命令。execute/verify/archive 使用 `fix <任务id> --repair <项目内 Bash 脚本> [验证参数] -- <测试命令>`，在同一 change 锁内修复并验证，共用最新结果与输入指纹。只更新受影响结果，不推进阶段、不改任务状态或审批原文；修复脚本不得改写需求、设计、计划或工作流状态，范围变化回到对应阶段重新确认。verify/archive 只同步已有报告的结果，不创建或追加 fix-log.md。历史记录保留，不生成 logs/evidence；代码变化后旧交付验收须重新确认。新建小任务仍优先轻量模式。

## 边界与校验

运行器保证结构、状态流转、指纹和声明一致，不能判断测试语义是否忠实、外部环境是否改变或确认原文是否真实。测试结果由执行者如实记录，运行器不再校验原始日志或证据。Spec 同步也只校验 hash 与 reviewed 声明。

```sh
node --test tests/workflow.test.mjs
```

测试使用临时项目，覆盖节点确认、结果覆盖、安装与归档恢复。

建议提交 docs/t-flow；单机可提交 .t-flow，多人多机通常忽略状态目录以免冲突。原有状态无 profile 字段按完整模式兼容。

## 目录与许可

skills/t-flow 是入口/运行器/协议/模板/参考文档，t-flow-<阶段> 为阶段规则，t-flow-status 为只读查询，t-flow-fix 为独立修复。

分发依赖：grill-me/grilling 来自 [mattpocock/skills](https://github.com/mattpocock/skills)，frontend-design 来自 [anthropics/skills](https://github.com/anthropics/skills)（Apache-2.0），ui-ux-pro-max 来自 [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（MIT，见包内 LICENSE）。其余内容为 MIT。
