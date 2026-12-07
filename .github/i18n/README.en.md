<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/hero-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="../assets/hero-en.svg" />
  <img alt="dsh-clean" src="../assets/hero-en.svg" width="100%" />
</picture>
<p>
  <a href="../../LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../package.json"><img alt="Node >=24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="../../package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../src/host/service.ts"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="../../src/client/StorageModal.tsx"><img alt="DSH Style" src="https://img.shields.io/badge/ui-DSH_style-3A7BE0?style=flat-square&labelColor=24292F" /></a>
</p>
<p>
  <img alt="DeepSeek Harness" src="../assets/logo-dsh.png" width="22" height="22" align="absmiddle" />
  &nbsp;<strong>DeepSeek Harness</strong>
</p>
<p>
  <a href="../../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#install--usage">02 Install &amp; Usage</a> &nbsp;&nbsp;
  <a href="#capabilities--ui">03 Capabilities &amp; UI</a> &nbsp;&nbsp;
  <a href="#ecosystem-integration">04 Integration</a> &nbsp;&nbsp;
  <a href="#repository-layout">05 Repository</a>
</p>
</div>

**Storage usage analyzer and safe disk cleaner for DeepSeek Harness (DSH).** Combining the storage analysis workflow of **ZCode Resource Manager** with a **native DSH Settings-style UI**, `dsh-clean` mounts directly into DSH's **top-right `...` menu** (plus `/clean`), scanning `~/.dsh`, Desktop renderer caches, and pending updater archives into a color-coded segmented usage bar with drill-down inspection and reference-aware safe cleanup.

<p align="center">
  <img alt="Storage Manager UI preview" src="../../docs/preview.svg" width="100%" />
</p>

> **Design scope & attribution**: Zero custom session event types and zero extra header/sidebar clutter—the entry lives cleanly inside DSH's top-right `...` menu, opening a native DSH-style, theme-aware portal modal via `shell.overlay`. All deletions enforce strict `realpath` containment and active-reference protection on the host. Storage breakdown workflow is inspired by ZCode's Resource Manager; see [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) and [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Layer | Core Components | Responsibility |
| --- | --- | --- |
| **Scanner & Classifier** | `src/core/scanner.ts` + `roots.ts` + `format.ts` | Cross-platform discovery of `~/.dsh`, Desktop `userData`, and updater directories; native Node 24 `fs.statfs` volume metrics and bounded-concurrency `lstat` traversal (no symlink following) into 9 non-overlapping buckets |
| **Safety Guard & Cleaner** | `src/core/safety.ts` + `cleaner.ts` | Parses `profiles/*/package.json` `file:` references to lock active `.tgz` archives; enforces `realpath` containment and locked subtrees for credentials, configs, runtimes, standard profiles, and active sessions; skips locked files gracefully |
| **Host RPC & Command** | `src/host/service.ts` + `rpc.ts` + `command.ts` | Exposes the `dshClean` Typert remote service (`snapshot`, `scan`, `listChildren`, `cleanCategory`, `cleanSafeAll`, `deletePaths`) with owner authorization checks on mutating calls, plus the `/clean` slash command |
| **Top-Right Entry & UI** | `src/client/index.tsx` + `StorageModal.tsx` + `styles.ts` | Registers into the top-right `sessionHeader` (`...`) menu; delivers a native DSH-style segmented drive card, category list with inline `Clean` buttons, drill-down explorer, and 2-step confirmation |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Install & Usage

### Requirements

| Dependency | Requirement | Notes |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatible with CLI, Web, and Desktop clients |
| Node.js | `>= 24.0.0` | Native ESM runtime, `fs.statfs`, and build toolchain |
| Multi-plugin / heavy workspaces (recommended) | — | The more plugins, sessions, and attachments accumulate, the bigger the cleanup payoff |

### Installation

Download `dsh-clean-0.1.2.tgz` from [Releases](https://github.com/DDNdles/dsh-clean/releases) or build from source:

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Option 1: CLI / Web profile**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.2.tgz
node scripts/verify-profile.mjs --profile web
```

**Option 2: Desktop client**

Choose the `.tgz` in **Settings → Plugins → Install from file**, or install via the bundled CLI after closing Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-clean-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Capabilities & UI

| Capability / Surface | Location | Details |
| --- | --- | --- |
| **Top-Right `...` Menu Entry** | Conversation top-right `...` menu | Adds **Storage Manager** inside the top-right `...` dropdown, keeping both header bar and sidebar uncluttered |
| **Segmented Volume Card** | Storage Manager overview | Displays total DSH usage, volume free/total capacity, interactive color-coded usage bar, category legend, and copyable data root paths |
| **Inline Quick Clean** | Category rows & header button | Offers 1-click safe cleanup for caches/updates, orphan plugin tarballs, and backups/logs |
| **Multi-Level Drill-Down** | Click any category row `>` | Filter, sort by size/date/name, decode session workspace names, and inspect subdirectories (e.g. individual sessions or plugin folders) |
| **Reference-Aware Protection** | Host safety engine | Automatically locks referenced `.tgz` tarballs, active sessions, standard profiles, primary runtimes, and credentials |
| **2-Step Confirmation** | Modal alert dialog | Previews exact paths and bytes to be freed, gracefully skipping OS-locked files and reporting totals |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecosystem Integration

`dsh-clean` works seamlessly alongside [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-workflow`](https://github.com/DDNdles/dsh-workflow), [`dsh-autocompact`](https://github.com/DDNdles/dsh-autocompact), and every other DSH plugin:

- **After iterative plugin updates**: Automatically distinguishes active `.tgz` files referenced in `profiles/*/package.json` from older orphan tarballs in `~/.dsh/plugin-cache`.
- **Across plugin data & browser tools**: Tags third-party plugin folders in `~/.dsh` as **In Use** or **Cleanable** (leftover) and clears browser snapshot caches and Desktop pending installers in one click.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository Layout

```text
dsh-clean/
├── src/
│   ├── core/                     # Root discovery, 9-bucket async scanner, safety guard, reference inspector, graceful cleaner
│   ├── host/                     # Cordis entry, dshClean Typert RPC service, and /clean slash command
│   └── client/                   # Top-right ... menu entry, native DSH-style Storage Manager modal, drill-down & confirm UI
├── locale/                       # 8 DSH interface locales (zh / en / ja / de / es / fr / pt / ru)
├── docs/                         # DSH plugin detail docs & vector previews (DETAIL.zh.md / DETAIL.md / preview*.svg)
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Unit tests (scanner, safety, tarball refs, cleaner) + packed tarball activation check
```

<details>
<summary>Show the 9 storage categories & /clean command</summary>

| Category / Command | Safety Tier | Scope |
| --- | --- | --- |
| `cache` | Safe Quick Clean | `~/.dsh/cache`, `attachments/v1/tmp`, `storages/session_projcache`, `data/browser/snapshots`, Desktop caches & updater |
| `pluginCache` | Smart Safe Clean | `~/.dsh/plugin-cache/*.tgz` (locks referenced tarballs; quick-cleans unreferenced archives only) |
| `backupsLogs` | Safe Quick Clean | Profile `.bak` / `-backup-` copies, `settings.yaml.imported*`, and Desktop logs |
| `sessions` | Selective Drill-Down | `~/.dsh/sessions/*` & archives (active session protected) |
| `attachments` | Selective Drill-Down | `~/.dsh/attachments/v1/objects/*` uploaded images and files |
| `pluginData` | Selective Drill-Down | Third-party plugin data directories under `~/.dsh` |
| `profiles` | Selective / Guarded | Standard profiles (`desktop`/`web`/`cli`/`acp`/`headless`) protected; extra custom profiles selectable |
| `runtimes` | Protected | Managed Node.js / pnpm / Python under `~/.dsh/dsh-runtimes` |
| `config` | Strictly Protected | `.credentials.yaml`, `.env`, `AGENTS.md`, `skills/`, `.agent-presets/`, core configs |
| `/clean` | CLI / Web / Desktop | `status` / `scan` / `safe` (dry-run) / `safe --yes` (execute); opens Storage Manager modal in UI |

</details>
