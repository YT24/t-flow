---
name: t-flow-verify
description: 仅由 t-flow 入口路由到本阶段时使用。
---

# t-flow-verify

沿用 reference/verification.md。verify-missing 查看缺项，affected 检查失效原因。仅运行受影响套件，输入与环境未变时复用通过结果。

report --generate --check 写 test-report.md 和 verify/test-results.json，只保留逐条 AC 的实际结果、失败或未测原因。人工项按真实观察补充 status、observation，再生成并校验。核对业务层级与确认范围后 advance。失败回退执行并定向重测。
