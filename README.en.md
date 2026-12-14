# WarpReview · 折跃复盘

[简体中文](README.md) · [Windows walkthrough](docs/guide.md) · [Internals](docs/architecture.md) · [Roadmap](ROADMAP.md)

WarpReview reads StarCraft II replay files offline and gives players a short list of moments to revisit. The interface and reports are in Simplified Chinese. It prioritizes Protoss openings and lets you switch perspectives.

**[Download the portable Windows ZIP](https://github.com/3297505154-lgtm/sc2-warp-review/raw/refs/heads/main/dist/WarpReview-1.0.0-Windows.zip)** · [Latest release](https://github.com/3297505154-lgtm/sc2-warp-review/releases/latest) · [SHA-256 checksums](dist/SHA256SUMS.txt)

Extract the ZIP, then double-click WarpReview.html in a recent Edge or Chrome browser. Alternatively open [WarpReview.html](WarpReview.html) on GitHub and use **Download raw file**. Click **看公开示例** to try the built-in example or drag in a `.SC2Replay`. No server, login, game installation or package manager is required.

## A review you can check

In the [public White Rabbit LE fixture](https://github.com/ggtracker/sc2reader/blob/382b19359d9031ffbc1efe3cda211c8a91fabd09/test_replays/5.0.15/96516_1.SC2Replay), Protoss loses 30 probes from 06:05 to 06:19. Tracker events attribute 20 to Siege Tanks, nine to Liberators and one to an SCV. Active worker counts fall from 51 at 06:04 to 21 at 06:25. Rewind to 05:50 with player vision enabled and look for the first warning and a safe retreat. The counts and the advice have different sources.

- Compare expansion timings, Warp Gate research and transitions, production, Fleet Beacon and carrier completions.
- Inspect worker counts, supply, resources and collection rates at actual samples. Review possible supply pressure and gaps between probe completions.
- Expand time-grouped losses to inspect individual records. Unknown killers stay unknown.
- Compare up to 20 games per batch, 16 MiB per file. In mirror matches, explicitly choose your side.
- Export one interactive HTML report or JSON record with names and original filenames removed. Match details can still identify a game. Review before sharing.

## Scope and development

Designed for regular Faster 1v1 games with tracker data in the 5.0 series through 5.0.17.98745. The app warns about untested base builds. Ladder-related flags alone cannot establish whether players queued ranked. Team games, campaigns, special maps and newer protocols are outside scope. Sampled data cannot establish exact idle time, orders or vision.

Use Node.js 22.14+ or 24. No package installation is needed. Run `node tools/check.mjs` offline. Optionally run `node tests/replays.mjs --public` to fetch seven pinned, hash-checked fixtures. Six should produce reports for both sides and one team game should be rejected. See the [protocol and testing notes](docs/architecture.md).

[Contributing](CONTRIBUTING.md) · [Security and privacy](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.txt)

An independent community project. StarCraft II and associated trademarks belong to their respective owners. No affiliation with Blizzard Entertainment.

