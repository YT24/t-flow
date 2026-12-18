# 运行约定

命令用 `node <t-flow>/scripts/yt.mjs --change <id> <命令>`。根目录为 cwd 或 TFLOW_RUN_ROOT，active 仅为默认选择。产物在 docs/t-flow/change/<id>/，状态在 .t-flow/runs/t-flow/<id>/state.json。同一变更加写锁，跨变更共享源码须协调。

## 模式与确认

局部修复、样式、文案或小逻辑且无新功能、权限、接口契约、数据结构变化，用 `init <id> --lite <理由>`。轻量 specify → plan → execute → verify → archive，只确认需求与交付。范围扩大 promote <原因>，保留文件、撤销旧确认并回到 clarify。

其他情况 init <id>。完整模式澄清、PRD、ADR、UI、Design 逐份生成，每份 check 后展示并停下等待真实用户确认。收到后 `approve <阶段> <原文> --advance`，禁止批量确认或提前生成后续文档。无 UI 可 skip ui，跳过设计须先 skip design 提出理由，确认后 approve skip-design <原文>。已确认且未变不重复问。交付单独 approve archive 再 archive。

## 读取与产物

恢复用 context --compact，按需加任务 id、--missing、--failed 或 --changed。优先采用返回的段落行号与摘要，不重复加载未变文件。长任务可在阶段间切会话，不重新 init。异常才 doctor，审计才 status --json。非确认节点直接 advance，失败按提示修正。上游变化先 reopen 最早受影响节点，后续文档只能到对应阶段修改。协议变化先 migrate --preview。

Markdown 仅记录本阶段新增决定，跨文档用编号引用。JSON 放 plan/tasks.json、verify/test-results.json、archive/spec-sync.json，原型 prototypes/，截图 screenshots/。验证只保存最新结果与输入指纹。禁止创建或引用 evidence/、logs/、attempts/，不要用 tee、重定向或测试报告插件另存原始输出。

## 质量和安全

表结构变更必须走完整模式。PRD 单独一行写 `database: true`。Design 按需生成 `design/database.md`，随技术设计一起确认，不得跳过。表间只用逻辑关联，禁止在建表、迁移、回滚或 ORM 中创建数据库外键。

按影响范围验证，复用已有定向测试。前端文案与样式做构建、静态或页面检查，复杂计算、权限和状态机可复用已有单元或组件测试，不默认安装框架。构建和 mock 不能替代已确认的真实操作。后端保留定向单测。任何全量测试含 Shell、脚本和子任务都须先展示具体命令和原因并等待用户确认，一次一用。execute/verify 共用 verification.md，仅真实浏览器需要时读 e2e.md。

凭证不得进入产物、命令或输出。泄露先轮换再脱敏，历史清理须另行授权。强制中断遗留锁须核实主机、PID 和子进程均已停止。归档中断按原 change 重试 archive，冲突查 recovery.md，不手动删源目录。不自动提交、发布或合并。
