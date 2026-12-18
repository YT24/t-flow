---
name: t-flow
description: 用户调用 /t-flow 或要求继续相关未归档变更时使用；只问状态转 t-flow-status。
---

# t-flow

首次读取 reference/runtime-contract.md，未变不重读。

1. 只问进度转 t-flow-status。明确继续目标直接 context --compact，目标不明才 changes。新任务独立 init。
2. 按运行约定选完整或轻量模式，告知理由，无需单独确认。仅按 NEXT 加载当前阶段，保留逐阶段展示和确认。
3. 用户指定流程优先。确认用宿主问答工具或文字，记录真实原文。范围升级 promote，产物漂移 reopen，异常才读 recovery.md。归档单独 archive。
