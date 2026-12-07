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
  <a href="README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#コアアーキテクチャ">01 アーキテクチャ</a> &nbsp;&nbsp;
  <a href="#インストールと使い方">02 インストール</a> &nbsp;&nbsp;
  <a href="#機能とインターフェース">03 機能と UI</a> &nbsp;&nbsp;
  <a href="#エコシステム連携">04 連携</a> &nbsp;&nbsp;
  <a href="#リポジトリ構成">05 構成</a>
</p>
</div>

**DeepSeek Harness (DSH)** 向けの**ストレージ容量分析・安全クリーンアッププラグイン**です。**ZCode リソースマネージャー**の分析体験に **DSH ネイティブ設定風 UI** を組み合わせ、DSH 右上の `...` メニュー（および `/clean` コマンド）に統合。`~/.dsh` や Desktop キャッシュ・更新ファイルを 9 カテゴリで可視化し安全に解放します。

<p align="center">
  <img alt="ストレージ管理プレビュー" src="../../docs/preview.svg" width="100%" />
</p>

> **設計境界と帰属**：ヘッダーや左サイドバーに余計な要素を増やさず、右上の `...` メニューからネイティブ DSH スタイルのモーダルを開きます。すべての削除はホスト側で `realpath` 境界検証とプロファイル参照ロックを実施します。詳細は [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) および [LICENSE](../../LICENSE) をご覧ください。

<img alt="01" src="../assets/route-01.svg" width="100%" />

## コアアーキテクチャ

| レイヤー | コンポーネント | 役割 |
| --- | --- | --- |
| **スキャンと分類** | `src/core/scanner.ts` + `roots.ts` | `~/.dsh`・Desktop `userData`・アップデータを自動検出し、Node 24 `fs.statfs` と `lstat` で 9 カテゴリに重複なく集計 |
| **安全ガードと削除** | `src/core/safety.ts` + `cleaner.ts` | `profiles/*/package.json` を解析して参照中の `.tgz` をロック。認証情報・標準プロファイル・進行中セッションを厳格保護 |
| **ホスト RPC とコマンド** | `src/host/rpc.ts` + `command.ts` | `dshClean` Typert RPC と `/clean` スラッシュコマンドを提供 |
| **右上入口とモーダル UI** | `src/client/index.tsx` + `StorageModal.tsx` | 右上 `...` メニューからネイティブ DSH スタイルのセグメントバーとドリルダウン管理画面を起動 |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## インストールと使い方

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.2.tgz
```

Desktop クライアントでは **設定 → プラグイン → ファイルからインストール** で `.tgz` を選択してください。

<img alt="03" src="../assets/route-03.svg" width="100%" />

## 機能とインターフェース

- **右上 `...` メニュー入口**：会話画面右上の `...` メニュー内「ストレージ管理」から即起動。
- **DSH スタイル・セグメントバー**：ドライブ容量・空き容量・カテゴリ別カラーバー・データディレクトリ一覧を一目で確認。
- **インライン安全削除とドリルダウン**：キャッシュ・ログ・未使用 `.tgz` をワンクリック解放、セッションやプラグインデータは詳細一覧から選択削除可能。

<img alt="04" src="../assets/route-04.svg" width="100%" />

## エコシステム連携

[`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch) や [`dsh-workflow`](https://github.com/DDNdles/dsh-workflow) など多数プラグインを運用する環境で、更新後に残る旧版 `.tgz` やアンインストール済みプラグインのデータ残存を安全に整理できます。

<img alt="05" src="../assets/route-05.svg" width="100%" />

## リポジトリ構成

`src/core/`（スキャン・分類・安全検証・削除）、`src/host/`（Cordis ホスト・RPC・`/clean`）、`src/client/`（右上入口・モーダル UI）、`locale/`（8 言語）、`docs/`、`tests/`。
