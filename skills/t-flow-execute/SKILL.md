---
name: t-flow-execute
description: 仅由 t-flow 入口路由到本阶段时使用。
---

# t-flow-execute

首次读 reference/verification.md。依赖完成后 task start <id>，按返回的 AC、设计行号与路径工作。

1. 先定位同类实现、公共能力、直接调用方和现有测试。有 .codegraph/ 先用 CodeGraph，否则按符号检索，按需扩大范围，不生成探索文档。
2. 可复现缺陷先用定向用例观察修复前失败，最小修改后验证通过并检查直接回归。无法自动复现时说明原因与实际检查。
3. run 或 run-suite 验证，审查本任务实际 diff（含新文件）。排查无关改动、重复实现、过度抽象、异常边界、兼容性及测试遗漏。权限检查各入口和授权上限，数据库检查事务、并发与回滚，公共模块核对调用方，异步检查幂等，UI 检查失败与重复提交。
4. 发现问题按文件位置修复并仅重测受影响项，审查通过后 task <id> done。已先完成审查时可用 run <id> --complete。全部任务完成后 advance。不自动委派或提交。
