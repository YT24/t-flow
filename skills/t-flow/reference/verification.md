# 验证与结果

## 选择与复用

先定位调用方、相关测试与配置。默认按文件、类或用例执行，排除项、-q、tail、模块名都不代表定向。普通 Shell 用于调试；最终结果经 run 或 run-suite 写入现有 state.json。多个 AC 可共享一次真实运行。执行输出只在终端查看，任务、验收和归档不附日志路径、证据路径或 runId，不把旧文件当作验证输入。

- 已计划套件用 run-suite <id>，先核实 command 和 inputs。手动运行用 run <任务或用例 id> [--ac AC] [--level 层级] --input <测试文件> --expect <成功条件> --reject <失败条件> -- <命令>。execute 用任务 id，verify 指定 --ac 或用例映射。--ac 和 --input 可重复。选择最小且完整的源码、测试、配置与依赖。目录跟踪增删。实现路径执行时必须存在。
- 多个 --expect 要全部命中，A|B 任选，Bash 自动启用 errexit/pipefail。禁止占位命令、echo、打印数量或检查文件存在冒充业务断言。用例数取框架统计。
- 全量先用 run、run-suite 或 fix 加 --full <原因> 提交请求，展示命令、范围和定向无法替代的原因并停止。收到确认后 approve full-test <用户原文>，重试原命令。确认绑定命令、阶段与输入。自定义脚本须核实实际范围。
- affected 显示有效、缺失、失败与失效原因，verify-missing 只列待补项和套件命令。代码、测试、配置、验收条件或环境变化时仅重测受影响项。外部环境需人工判断。失败或中断重测原范围，禁止修改报告消除。连续相同失败先诊断再重试。verify 失败需改代码时 reopen execute，超过上限后展示原因并等用户 decide。

## 交付

report --generate --check 汇总结果。每条 AC 都需通过必测项，用例 id 含对应 REQ，acceptance 完整列 AC。未测填 not_run，任何失败或必测未完成均阻断。人工项的可执行入口仍经 run，实际观察写入 JSON 的 observation 和 status，复核后再生成。命令只验证声明、退出码和指纹，交付前逐项检查测试对象、层级、断言和环境。用户手写 Markdown 默认保留。结果报告不抄命令、日志或原始输出。
