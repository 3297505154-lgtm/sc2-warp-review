# 解析、证据与复现 · Internals and verification

[中文](../README.md) · [English](../README.en.md) · [第三方来源 / Provenance](../THIRD_PARTY_NOTICES.txt)

## 为什么用浏览器 · Design

默认发行物是一个可直接打开的 HTML。无需下载其他脚本、启动服务、安装 Python 或把录像传给别人。代价是需要在 JavaScript 中维护受限的 MPQ 和事件解码器。用独立的 Python 参考解析结果做回归测试，可以发现字段对应错误。运行工具无需联网，开发者可单独选择下载公开测试数据。

| 环节 | 文件 | 维护要点 |
| --- | --- | --- |
| 读档 | `src/archive.js`, `vendor/bzip2.js` | 校验 MPQ 表和区块偏移，限制解压长度，支持原始区块、Deflate 和 BZip2。 |
| 解码 | `src/decode.js`, `src/protocol.js` | 读取头部、详情、追踪事件，尝试读取元数据和开局标记。用席位关联玩家。 |
| 对局 | `src/aggregate.js`, `src/catalog.js` | 以单位索引及回收序号关联事件，归并同一兵种的不同状态，区分开工、完成、转型、死亡。保留同一循环内的互换。 |
| 建议 | `src/review.js`, `src/opening.js` | 时间、分段及阈值可检查。建议与观测值分别生成。 |
| 报告 | `src/report.js`, `src/app.js`, `src/loader.js` | 转义自由文本，按当前视角生成表格和 SVG。支持批量文件选择。 |
| 导出 | `src/privacy.js`, `tools/build.mjs` | 按字段选取一局数据，使用构建时的空白战报模板。模板不含录像读取器。 |

### 读数口径

- 仅支持「更快」。每秒 22.4 个循环，显示到整秒向下取整。`f` 和 `last` 为循环数。经济表展示实际采样。图表选取最接近的点，对手时间单独标明。批量整点列缺样本时保留空项。
- `stats` 中 `w` 为活跃工人，`m/g` 为矿气，`mr/gr` 是采集率。人口字段除以 4096，`u` 为已用，`rawC` 为原始上限，`c` 最高取 200。`lm/lg` 为录像的累计军事资源损失，独立于逐条击杀统计。
- `builds` 的 `start/end/dead` 记录开工、完工与消失，初始基地按 0 时完工。第二座基地按累计完工序号计算，含重建。`units` 排除初始单位，记录直接出生和已完成的折跃。`transitions` 单独记形态变化。`tech` 仅使用已识别的完成事件。
- `lost` 只计已识别、由对手造成的损失，`by` 为击杀来源最后已知的单位类型。来源无法匹配时保留空值。在建建筑可计入，未完成单位和部分临时单位不计入。多个战场可能合并，变形、幻象、复活等可能产生偏差。
- 工人损失高峰取最多 15 秒的窗口，至少 3 个才提示。交战按相邻击杀不超过 10 秒、单段不超过 40 秒分组。高存矿提示要求 2 至 10 分钟内、人口低于 180、连续至少 4 次采样存矿达到 800。人口提示要求首分钟后连续至少两次触顶且上限低于 200。采样间距超过 10 秒会中断连续判定。前 6 分钟探机完成间隔至少 24 秒且起点最近一次工人记录少于 45 时提示回看。未满 90 秒只提供短局提示。
- 这些阈值是定位片段的经验规则。高存矿可能为了开矿，探机完成间隔包含生产时间。工具没有还原玩家视野、队列、移动或出击，无法断定卡人口秒数、意图和唯一败因。

### 兼容性

| 范围 | 证据 |
| --- | --- |
| 5.0.15 基础版本 95405、95435、96314、96516、96999 | 公开样本 7 份，追踪事件共 7,408 条。6 份生成双方视角，95405 的团队局只验证解码与拒绝。 |
| 97425、97563、98310、98745 | 在本地完成实录比对。仓库不分发这些录像及其衍生数据，公开测试集尚不能独立复现这部分。 |
| 95299、97364、97425、97563、98310、98745 | 已对照暴雪协议表。协议表相符只证明结构相符，不能代替每个版本的实录。 |
| 其他 5.0 系列或后续版本 | 未单独实测且处于上限内的版本会提示复核。版本超出 5.0.17.98745、缺少必要字段或遇到未知事件会停止。 |

## 复现步骤 · Reproduction

使用 Node.js 22.14+ 或 24，在项目根目录执行。第一组命令离线运行。修改源码后先重新构建。  
Use Node.js 22.14+ or 24 from the project root. The first group runs offline. Rebuild after editing source files. There are no npm dependencies.

```sh
node tools/check.mjs
node tools/build.mjs
node tools/build.mjs --check
```

任选一条命令进行集成测试。第一条只访问固定提交下的 7 个公开文件。第二条从指定目录读取同名文件，不扫描个人录像。  
Choose one integration command. The first fetches only the seven named files at the [pinned sc2reader commit](https://github.com/ggtracker/sc2reader/tree/382b19359d9031ffbc1efe3cda211c8a91fabd09/test_replays/5.0.15). The second reads those filenames from a directory of local copies. Neither searches player accounts.

```sh
node tests/replays.mjs --public
node tests/replays.mjs path/to/public-fixtures
```

The tests check original SHA-256 values, metadata, counts, normalized event digests, truncated inputs, both perspectives and selected example timings. The manifest is in `tests/public.json`. The JavaScript tests execute code from the built HTML. The UI tests use a minimal DOM adapter. They do not replace browser testing.

可选的 Python 参考检查需要按第三方声明所列提交准备 mpyq 和 s2protocol，使其可通过当前 Python 环境导入。程序使用 95299 协议读取公开集，保留追踪事件顺序、时间、事件类型和 `m_` 数据字段，将键排序后计算紧凑 UTF-8 JSON 的 SHA-256。  
For an independent check, make mpyq and s2protocol importable in a separate Python 3.12 environment using the revisions in the notices. The reference script uses schema 95299 for the public suite. It compares canonical UTF-8 JSON of ordered tracker events with sorted keys, retaining loops, event types and the normalized `m_` fields.

```sh
python tools/verify_reference.py path/to/public-fixtures
```

### English implementation notes

The single-file build embeds hashed scripts, CSS, a public example and a blank report template. The bounded MPQ reader supports uncompressed, Deflate and BZip2 members. It reads the header, details and tracker stream, with optional metadata and setup flags. It ignores chat and action streams. Player setup maps slots to IDs. A unit's index and recycle count form its tag. Type transitions stay separate from births, and killer history survives same-loop trades. Report export serializes only allowed fields into a clean template.

Faster uses 22.4 loops per second. Supply is fixed point divided by 4096 with effective capacity capped at 200. Army resource loss comes from the sampled cumulative fields. Kill lists include known enemy-attributed deaths, including unfinished buildings. Unknown sources stay unresolved. Illusions, transformations and special rules can affect attribution. Completions do not imply departure, scouting or queue times.

Cues include at least three worker losses within 15 seconds, four successive samples with at least 800 minerals below 180 supply in minutes two through ten, or two capped samples after minute one below the 200 limit. A gap above ten seconds breaks continuity. Probe completion gaps of at least 24 seconds before minute six with fewer than 45 workers at the start can trigger a check. Fights group adjacent deaths up to ten seconds apart within a 40-second span. Concurrent battles can merge. Games shorter than 90 seconds skip macro coaching.

The public suite covers builds 95405 (team-game rejection), 95435, 96314, 96516 and 96999. Local checks also exercised 97425, 97563, 98310 and 98745. Those games and derived records are excluded from the repository. Schema comparisons alone do not validate a game. Untested in-range builds warn, newer or incomplete inputs fail closed.

### Windows 免安装包 · Portable distribution

修改源码后先构建 HTML，再使用 Python 3.12 标准库运行打包脚本。只收录指定的 HTML、教程、许可证和第三方声明。检查模式不写入文件，会核对文件顺序、内容、权限、CRC 和 SHA-256。压缩库版本可能影响压缩包字节，请以对应版本随附的校验值为准。

After building the HTML, run the following commands with Python 3.12. The packager includes only the HTML, guide, license and notices. The check validates ordering, file bytes, modes, CRC and SHA-256 without modifying files. Compression library versions may affect ZIP bytes. Use the checksums from the matching release.

```sh
python tools/package_windows.py
python tools/package_windows.py --check
```

### 更新协议 · Updating schemas

`tools/schema.py` 使用 Python AST 读取可信的暴雪协议表。更新时先对照结构类型编号和字段，修正断言，然后再生成代码。不要只改版本上限。  
Review field names and type indices first. Update the assertions for a new protocol, regenerate the subset and compare the diff. Add a licensed fixture and verify event parity before raising the ceiling.

```sh
python tools/schema.py path/to/protocol98745.py
node tools/build.mjs
node tools/check.mjs
```

