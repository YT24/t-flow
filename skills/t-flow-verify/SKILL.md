---
name: t-flow-verify
description: 仅由 t-flow 入口路由到本阶段时使用。
---

# t-flow-verify

沿用 reference/verification.md。verify-missing 查看缺项，affected 检查失效原因。仅运行受影响套件，输入与环境未变时复用通过结果。

有表结构变更时在隔离测试库验证迁移、字段、索引、回滚及应用层关联校验，检查实际元数据和 ORM 生成 SQL，确认没有新增外键。验证不存在的关联对象、并发删除和孤立数据。缺环境记 not_run，文本检查不能替代实际迁移。

report --generate --check 写 test-report.md 和 verify/test-results.json，只保留逐条 AC 的实际结果、失败或未测原因。人工项按真实观察补充 status、observation，再生成并校验。核对业务层级与确认范围后 advance。失败回退执行并定向重测。
