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
  <a href="../../src/core/scanner.ts"><img alt="ZCode Style" src="https://img.shields.io/badge/ui-ZCode_style-3A7BE0?style=flat-square&labelColor=24292F" /></a>
</p>
<p>
  <img alt="DeepSeek Harness" src="../assets/logo-dsh.png" width="22" height="22" align="absmiddle" />
  &nbsp;<strong>DeepSeek Harness</strong>
</p>
<p>
  <a href="../../README.md">简体中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>Deutsch</strong> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
</div>

**Speicheranalyse- und sicheres Bereinigungs-Plugin für DeepSeek Harness (DSH).** Direkt im oberen rechten Header und im `...`-Menü integriert (sowie über `/clean`), visualisiert `dsh-clean` die Belegung von `~/.dsh`, Desktop-Caches und Updater-Paketen im Stil des ZCode Resource Managers.

<p align="center">
  <img alt="Speicherverwaltung Vorschau" src="../../docs/preview.svg" width="100%" />
</p>

## Highlights

- **Einstieg oben rechts**: Kompakter Button neben `...` sowie Eintrag im `...`-Menü (`sessionHeader`) ohne zusätzliche Seitenleiste.
- **9 Kategorien & Laufwerksbalken**: Live-Messung per Node 24 `fs.statfs` und `lstat` (ohne Symlink-Verfolgung), inklusive Drill-Down-Explorer.
- **Intelligenter Schutz**: Referenziert genutzte `.tgz`-Pakete aus `profiles/*/package.json` werden automatisch gesperrt; Zugangsdaten, Kernkonfigurationen, Standardprofile und die aktive Sitzung bleiben geschützt.

## Installation

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.2.tgz
```
