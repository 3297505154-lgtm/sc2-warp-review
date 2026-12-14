# 安全与隐私 · Security and privacy

## 玩家须知

- 离线工具只读用户主动选择的文件，不读取聊天事件，不登录战网，不向远程服务发请求，不用本地数据库持久化对局。关闭页面不会删除已经下载的报告。
- 本地选择器会显示文件名、玩家名，报告会显示地图。不要直接公开截图。导出仅保留当局的战况字段，隐藏玩家名、原始文件名、地图标题和未知升级。对手数据、时间线、版本、席位、胜负和罕见战况仍可能被关联。请先自行核对。
- 请把 HTML 战报当作可以执行脚本的文件。仅打开可信来源，浏览器保持更新。打印前关闭页眉页脚。浏览器扩展、系统下载记录、云盘同步和已修改的第三方副本不受本工具控制。
- 出错时可在公开问题中填写版本、浏览器大版本、错误类别和能复现的公开样本编号。请勿附私人录像、账号、文件路径、完整日志、未裁剪截图或私人导出。
- 安全问题请优先使用仓库 Security 页面中可用的私密报告入口。若没有此入口，只公开请求联系维护者，勿贴敏感细节。请使用合成数据复现问题。

## For users and maintainers

The offline app reads selected files only. It does not request chat events, authenticate, make remote requests or persist games in a database. Local filenames, maps and player names may be visible on screen. Downloads remain after closing the tab. Exported reports retain gameplay, both sides, slot numbers, match results and timings. Redaction cannot guarantee anonymity.

HTML reports contain executable JavaScript. Only open trusted files in an updated browser. Disable print headers and footers. Browser extensions, OS history, synced folders and modified copies are outside the app's control.

For public bug reports, share only version numbers, an error category and a public fixture ID. Avoid raw replays, private exports, names, paths, logs and unredacted screenshots. For a security issue, use private vulnerability reporting under Security if available. Otherwise ask publicly for a private channel without disclosing details. Prefer synthetic examples.

## 维护边界 · Maintenance boundary

The parser limits archive and member sizes, nesting, event counts and match length. The HTML build hashes its scripts and styles in a restrictive Content Security Policy. Export uses a clean build-time shell and explicit field selection. These controls limit risk but cannot guarantee safety for arbitrary or malformed files. The optional developer fixture download is separate from the offline app.

