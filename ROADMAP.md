# 更新计划 · Roadmap

以下是拟开展的工作，优先级会根据真实问题调整，未承诺日期。  
These are proposed priorities. Timing depends on reproducible issues and available public evidence.

| 顺序 / Priority | 计划 / Work | 完成条件 / Acceptance |
| --- | --- | --- |
| 1 | 补充新版实录 / Expand public replay coverage | 获得可合法使用且适合公开的新版样本，核对协议、事件和失败路径，再提高版本上限。 Verify provenance, event parity and failure behavior before raising the build ceiling. |
| 2 | 强化神族对局练习 / Improve Protoss practice | 支持自定开局节点，对照每局实际时间；缺少节点时保留空项。 Allow editable targets with explicit missing values. |
| 3 | 减少大文件等待 / Improve responsiveness | 评估 Web Worker 的离线可用性，测试取消和大批量切换，保持单文件运行。 Benchmark cancellable parsing while preserving the single-file experience. |
| 4 | 提高可访问性 / Improve accessibility | 复核键盘操作、高对比度、屏幕阅读器和小屏表格。 Test keyboard use, high contrast, screen readers and narrow tables. |

## 每次准备发版时 · Release checklist

1. 复核协议来源与许可证，先添加回归用例。Check schema provenance and licensing. Add regression tests.
2. 运行离线和公开样本测试。Build, check reproducibility and run the pinned fixture suite.
3. 在浏览器实测示例、选边、导入、重置和重新打开导出战报。Exercise real browser flows, including reopening an export.
4. 审阅发布文件列表、隐私边界和版本说明。Review the entire file list, export boundary and notes.
5. 核对标签指向的提交与下载包校验值。Verify the tag target and downloaded artifact digest.

