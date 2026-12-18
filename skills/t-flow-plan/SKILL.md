---
name: t-flow-plan
description: 仅由 t-flow 入口路由到本阶段时使用。
---

# t-flow-plan

写短 plan.md，说明公共依赖、影响范围映射和未结构化的最小验证命令。plan/tasks.json 按模板列 id、title、dependsOn、modules、acceptance、level、status。路径精确，可规划尚未创建的文件。共享改动作为前置任务，依赖方列 dependsOn。

逐 AC 选层级。可复用套件在任一任务的 suites 定义一次，列 id、tasks、acceptance、level、inputs、command 参数数组。包含测试脚本、配置、依赖，禁止凭证。相关任务与 AC 都要匹配；避免将互相依赖的任务绑定到同一必测套件。局部变更不得触发全量测试。

有 design/database.md 时，将正向与回滚脚本的精确路径逐个列入前置任务 modules，安排实体映射、应用层关联校验和定向迁移测试。禁止以目录替代脚本路径。

确认依赖和测试范围后 advance。仅需诊断时 coverage，不在 Markdown 重抄 JSON。
