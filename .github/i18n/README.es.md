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
  <a href="README.de.md">Deutsch</a> ·
  <strong>Español</strong> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
</div>

**Analizador de almacenamiento y limpiador seguro de disco para DeepSeek Harness (DSH).** Accesible desde la esquina superior derecha y el menú `...` (además de `/clean`), ofrece una vista al estilo del Administrador de Recursos de ZCode para inspeccionar y liberar espacio con seguridad.

<p align="center">
  <img alt="Vista previa del gestor de almacenamiento" src="../../docs/preview.svg" width="100%" />
</p>

## Características

- **Entrada superior derecha**: Botón compacto junto a `...` y entrada en el menú desplegable (`sessionHeader`) sin recargar la barra lateral.
- **9 categorías y barra segmentada**: Escaneo asíncrono de `~/.dsh`, cachés de Desktop y paquetes del actualizador con desglose navegable.
- **Protección inteligente**: Bloquea paquetes `.tgz` referenciados por `profiles/*/package.json`, credenciales, configuraciones, perfiles estándar y la sesión activa.

## Instalación

```bash
git clone https://github.com/DDNdles/dsh-clean.git
cd dsh-clean
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-clean-0.1.2.tgz
```
