---
name: t-flow-specify
description: 仅由 t-flow 入口路由到本阶段时使用。
---

# t-flow-specify

PRD 写范围、约束、REQ-NN 和 AC-NN-N。每条 AC 独占一行，写前置条件、动作、可观察结果和 [验证方式]，编号只声明一次。表格可重复关联同一 REQ。内部组合由共享测试覆盖。完整模式另写 spec-delta.md，轻量模式只写 prd.md。

新增、修改或删除表、列、索引、约束等表结构时，PRD 独立一行写 `database: true`，轻量变更先 promote。记录业务字段、唯一性、关联对象与删除规则，DDL 留在 Design。仅读写现有表时无需标记。

check 后展示 PRD，等用户确认后 approve specify <原文> --advance。
