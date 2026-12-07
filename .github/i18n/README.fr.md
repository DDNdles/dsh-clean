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
  <a href="README.ja.md">日本語</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <strong>Français</strong> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
</div>

**Analyseur d'espace disque et nettoyeur sécurisé pour DeepSeek Harness (DSH).** Intégré dans le menu `...` en haut à droite (ainsi que via `/clean`), `dsh-clean` offre une interface native au style DSH pour inspecter et libérer l'espace en toute confiance.

<p align="center">
  <img alt="Aperçu du gestionnaire de stockage" src="../../docs/preview.svg" width="100%" />
</p>

## Points clés

- **Accès en haut à droite** : Entrée dédiée dans le menu `...` (`sessionHeader`), sans encombrer la barre supérieure ni la barre latérale.
- **9 catégories & barre segmentée** : Analyse `~/.dsh`, les caches Desktop et les paquets de mise à jour avec exploration détaillée.
- **Protection intelligente** : Verrouille les archives `.tgz` référencées par `profiles/*/package.json`, les identifiants, les profils standard et la session active.

## Installation

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.2.tgz
```
