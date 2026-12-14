# 参与开发 · Contributing

## 报告问题

写明工具版本、浏览器大版本、游戏基础版本、双方种族、预期结果、实际结果和一个匿名化的时间点。优先用「看公开示例」复现。请勿附私人录像、账号信息、截图中的玩家名、路径、完整日志或私人战报。安全问题请看 [SECURITY.md](SECURITY.md)。

## 提交改动

1. 在 `src/`、`tools/` 或 `tests/` 修改源文件。请勿只改生成的 HTML。
2. 为错误添加最小合成用例。新样本须有可核对的公开来源和使用授权，明确数据范围。不要提交原始录像。固定来源提交和哈希值，附独立比对结果。
3. 执行 `node tools/build.mjs` 和 `node tools/check.mjs`，解析逻辑改动再执行 `node tests/replays.mjs --public`。离线替代方法见[技术说明](docs/architecture.md)。
4. 打开生成文件，核对公开示例、双方视角和导出战报。审阅变更列表，保留版权声明。请说明实测范围、推断和未覆盖情况。

## English

For an issue, give app and browser versions, game build, matchup, expected and observed behavior and one redacted time. Reproduce with the public example if possible. Never post private games, player names, account details, paths or full logs. See [SECURITY.md](SECURITY.md) for sensitive reports.

Edit source files and add a minimal regression test. Use synthetic data first. A proposed public fixture needs documented provenance, permission, a pinned revision, a checksum and independent reference results. Do not commit raw games. Rebuild with `node tools/build.mjs` and run `node tools/check.mjs`. Parser changes also require the [fixture checks](docs/architecture.md). Test the generated file and a reopened report in a browser. Review the file list and notices. Describe actual coverage and limitations in the pull request.

