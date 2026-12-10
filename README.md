<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/hero.svg" />
  <img alt="dsh-clean" src=".github/assets/hero.svg" width="100%" />
</picture>
<p>
  <a href="LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="package.json"><img alt="Node >=24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="src/host/service.ts"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="src/client/StorageModal.tsx"><img alt="DSH Style" src="https://img.shields.io/badge/ui-DSH_style-3A7BE0?style=flat-square&labelColor=24292F" /></a>
</p>
<p>
  <img alt="DeepSeek Harness" src=".github/assets/logo-dsh.png" width="22" height="22" align="absmiddle" />
  &nbsp;<strong>DeepSeek Harness</strong>
</p>
<p>
  <strong>简体中文</strong> ·
  <a href=".github/i18n/README.en.md">English</a> ·
  <a href=".github/i18n/README.ja.md">日本語</a> ·
  <a href=".github/i18n/README.de.md">Deutsch</a> ·
  <a href=".github/i18n/README.es.md">Español</a> ·
  <a href=".github/i18n/README.fr.md">Français</a> ·
  <a href=".github/i18n/README.pt.md">Português</a> ·
  <a href=".github/i18n/README.ru.md">Русский</a>
</p>
<p>
  <a href="#核心架构">01 核心架构</a> &nbsp;&nbsp;
  <a href="#安装与使用">02 安装与使用</a> &nbsp;&nbsp;
  <a href="#能力与界面">03 能力与界面</a> &nbsp;&nbsp;
  <a href="#生态联动">04 生态联动</a> &nbsp;&nbsp;
  <a href="#仓库结构">05 仓库结构</a>
</p>
</div>

面向 **DeepSeek Harness (DSH)** 的**全盘存储占用分析与安全清理插件**。借鉴 **ZCode 资源管理器** 的存储分析体验并采用 **DSH 原生设置风** 界面，直接将入口融入 DSH 对话页右上角 **`...` 菜单**：一键扫描 `~/.dsh` 及 Desktop 渲染缓存与更新包目录，以多色分段进度条、10 大类占比统计、逐项钻取排查与智能引用保护，让你安全精准地释放磁盘空间。

<p align="center">
  <img alt="存储管理界面预览" src="docs/preview.zh.svg" width="100%" />
</p>

> **设计边界与致谢**：插件坚持零自定义会话事件类型与最小侵入原则——入口直接挂载至 DSH 对话页右上角 `...` 菜单（不额外占用顶栏图标与左侧边栏页面），弹窗通过 `shell.overlay` Portal 渲染原生 DSH 风格卡片并自适应亮/暗色主题；所有删除操作均在宿主机经过严格路径边界、符号链接逃逸校验与引用锁定保护。功能灵感致敬 ZCode 资源管理器存储视图，完整归属见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE](LICENSE)。

<img alt="01" src=".github/assets/route-01.svg" width="100%" />

## 核心架构

| 层级 | 核心组件 | 职责说明 |
| --- | --- | --- |
| **扫描与分类引擎** | `src/core/scanner.ts` + `roots.ts` + `format.ts` | 跨平台自动发现 `~/.dsh`、Desktop `userData` 与 `updater` 目录；通过 Node 24 原生 `fs.statfs` 读取卷总容量/剩余空间，以受控并发与不跟随符号链接的 `lstat` 遍历完成 10 大类零重复归类 |
| **安全护栏与清理器** | `src/core/safety.ts` + `cleaner.ts` | 解析全部 `profiles/*/package.json` 的 `file:` 引用锁定活跃 `.tgz`；删除只接受扫描快照或服务器钻取明确标记可清理的路径，使用 `realpath.native` 校验 Windows 路径别名；未知目录、使用中的插件数据与活跃会话受保护 |
| **宿主 RPC 服务** | `src/host/service.ts` + `rpc.ts` | 暴露 `dshClean` Typert 远程服务（`snapshot` / `scan` / `listChildren` / `cleanCategory` / `cleanSafeAll` / `deletePaths`），所有端点仅允许 owner 的 answer 调用 |
| **右上角原生入口与弹窗** | `src/client/index.tsx` + `StorageModal.tsx` + `styles.ts` | 挂载至右上角 `sessionHeader`（`...`）下拉菜单；采用原生 DSH 极简卡片风格，提供分段进度条、分类图例、数据目录复制、多级钻取与二次确认清理弹窗 |

<img alt="02" src=".github/assets/route-02.svg" width="100%" />

## 安装与使用

### 运行要求

| 依赖 | 要求 | 说明 |
| --- | --- | --- |
| <img alt="DSH" src=".github/assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | 同时兼容 CLI、Web 与 Desktop 客户端 |
| Node.js | `>= 24.0.0` | 原生 ESM 运行时、`fs.statfs` 与打包构建 |
| 多插件 / 高频工作区（推荐搭配） | — | 安装的插件、会话历史与附件越多，存储可视化与清理收益越明显 |

### 安装插件

可直接从 [Releases](https://github.com/DDNdles/dsh-clean/releases) 下载 `dsh-clean-0.1.4.tgz`，或从源码自行构建打包：

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**方式一：CLI / Web profile 安装**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.4.tgz
node scripts/verify-profile.mjs --profile web
```

**方式二：Desktop 客户端安装**

在客户端 **设置 → 插件 → 从文件安装** 中选择 `.tgz` 包，或在客户端退出后使用内置 CLI 安装并重启：

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-clean-0.1.4.tgz"
node scripts/verify-profile.mjs --profile desktop
```

安装重启后即刻自动生效：点击对话页右上角 **`...` 菜单 → 存储管理**，即可打开原生 DSH 风格的存储管理器弹窗。

<img alt="03" src=".github/assets/route-03.svg" width="100%" />

## 能力与界面

| 界面 / 能力 | 位置 | 特性说明 |
| --- | --- | --- |
| **右上角 `...` 菜单入口** | 对话右上角 `...` 菜单 | 在右上角 `...` 下拉菜单提供「存储管理」入口，保持顶部与侧边栏零冗余，点击即开原生 DSH 风格存储总览 |
| **分段占比与卷信息** | 存储管理总览顶部卡片 | 展示 DSH 总占用、所在卷剩余/总容量、多色分段进度条（支持悬停提示与点击跳转）、分类图例与一键复制的数据目录路径 |
| **行内快捷清理** | 分类列表右侧 `清理` 按钮 | 临时缓存与更新包、冗余插件安装包缓存、备份与日志三类提供行内 `清理` 与顶部「一键安全清理」，释放空间更省心 |
| **多级明细钻取** | 点击任意分类行 `>` | 按大小/时间/名称排序与搜索过滤；超大目录分批加载；会话目录结合宿主会话元数据显示工作区路径，并可继续钻取查看单条会话或插件子目录 |
| **智能引用锁定** | 宿主机安全护栏 | 自动读取各 Profile 的 `package.json`，将正在引用的 `.tgz` 标记为「使用中」并锁定；同时保护当前活跃会话、标准 Profile、主运行时与核心凭据 |
| **二次确认与占用容错** | 清理确认弹窗 | 删除前清晰预览路径与释放体积；若 Windows 进程正占用某些渲染缓存文件，自动跳过并报告已释放与跳过数量 |

<img alt="04" src=".github/assets/route-04.svg" width="100%" />

## 生态联动

`dsh-clean` 与 DSH 全部官方组件及第三方插件生态（如 [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch)、[`dsh-workflow`](https://github.com/DDNdles/dsh-workflow)、[`dsh-autocompact`](https://github.com/DDNdles/dsh-autocompact)）**自动无缝协同**：

- **插件升级迭代后**：频繁安装/升级本地 `.tgz` 插件会在 `~/.dsh/plugin-cache` 中堆积大量历史版本包。`dsh-clean` 自动识别仍在 `profiles/*/package.json` 中被引用的包并锁定，一键清除所有冗余旧版包而不破坏任何已装 Profile。
- **重度使用多插件与浏览器工具时**：保护已安装插件数据、未识别目录与浏览器登录状态，同时支持快速清理浏览器快照 PNG、请求图片缓存与 Desktop 待安装更新包。

<img alt="05" src=".github/assets/route-05.svg" width="100%" />

## 仓库结构

```text
dsh-clean/
├── src/
│   ├── core/                     # 纯领域引擎：多根目录发现、10 大类扫描、安全护栏、引用检测与优雅删除器
│   ├── host/                     # Cordis 插件入口与 dshClean Typert RPC 远程服务
│   └── client/                   # 右上角 ... 菜单入口、原生 DSH 风格存储管理弹窗、多级钻取与二次确认组件
├── locale/                       # 8 门 DSH 界面语言包（zh / en / ja / de / es / fr / pt / ru）
├── docs/                         # DSH 插件详情页文档与矢量预览图（DETAIL.zh.md / DETAIL.md / preview*.svg）
├── scripts/                      # build / verify / verify-profile
└── tests/                        # 单元测试（扫描分类、引用保护、路径防逃逸、优雅清理）+ 打包激活上下文校验
```

<details>
<summary>展开查看 10 大存储分类一览</summary>

| 分类 | 安全级别 | 说明 |
| --- | --- | --- |
| `cache`（临时缓存与更新包） | 一键安全清理 | `~/.dsh/cache`、`attachments/v1/tmp`、`storages/session_projcache`、`data/browser/snapshots`、Desktop 渲染缓存与更新包 |
| `pluginCache`（插件安装包缓存） | 智能安全清理 | `~/.dsh/plugin-cache/*.tgz`；仅清理未被任何 Profile 引用的历史旧包，引用中自动锁定 |
| `backupsLogs`（备份与运行日志） | 一键安全清理 | Profile 中的 `.bak` / `-backup-` 备份、`settings.yaml.imported*` 与 Desktop 运行日志 |
| `sessions`（会话记录与归档） | 钻取按需删除 | `~/.dsh/sessions/*` 与归档目录；支持按工作区或单条会话钻取删除，当前活跃会话受保护 |
| `attachments`（附件与媒体对象） | 钻取按需删除 | `~/.dsh/attachments/v1/objects/*` 上传的图片与文件对象 |
| `pluginData`（第三方插件数据） | 钻取按需删除 | 已安装插件数据标记「使用中」且不可删除；卸载残留与未知目录默认受保护 |
| `profiles`（运行环境与已装插件） | 谨慎 / 受保护 | 标准 Profile（`desktop`/`web`/`cli`/`acp`/`headless`）受保护，多余自定义 Profile 可按需清理 |
| `runtimes`（预装运行时） | 只读受保护 | `~/.dsh/dsh-runtimes` 托管的 Node / pnpm / Python 运行时 |
| `config`（配置、凭据与技能） | 严格受保护 | `.credentials.yaml`、`.env`、`AGENTS.md`、`skills/`、`.agent-presets/` 等核心配置，禁止删除 |
| `unclassified`（未识别目录） | 只读受保护 | 无法确认归属的 DSH 根目录内容默认不允许删除 |

</details>

## 配置与安全边界

宿主扫描服务可通过 `dshHome` 指定 DSH 数据目录。指定自定义目录时，Desktop 数据扫描默认关闭，可用 `includeDesktopData: true` 开启；未指定目录时会扫描默认 DSH 路径及可发现的 Desktop 缓存。RPC 的 `snapshot`、`scan`、`listChildren`、`cleanCategory`、`cleanSafeAll` 与 `deletePaths` 均要求当前调用者为 owner 且交互权限为 answer。删除请求只接受本次服务端扫描标记为可清理的条目，或由服务端钻取列表授权的子项，并限制每次请求最多 5,000 个路径。

如果清理完成后磁盘视图无法重新扫描，界面仍会显示删除统计，并提示刷新失败。目录无法完整读取时会标记为部分扫描，且不能将不完整条目作为递归删除目标。

发现安全问题时，请通过 GitHub 仓库的 Security Advisories 私下报告；若私下报告入口不可用，请先联系维护者并避免公开漏洞细节。更多变更记录见 [CHANGELOG.md](CHANGELOG.md)。
