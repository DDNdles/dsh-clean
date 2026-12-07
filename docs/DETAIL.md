![DSH top-right Storage Manager entry leading to the native DSH-style categorized storage overview and safe cleanup panel](preview.svg)

## Highlights

- **Top-right `...` menu entry**: Integrated directly into the conversation top-right `...` overflow menu (plus `/clean`), keeping both the header bar and left sidebar uncluttered while opening a native DSH-style Storage Manager modal on demand.
- **Native DSH-style storage overview & segmented drive bar**: Scans `~/.dsh`, Desktop renderer caches, and pending updater archives, reading live volume free/total capacity with a color-coded segmented bar, category legend, and copyable data root list.
- **9-bucket classification & deep drill-down**: Breaks down caches, sessions, preinstalled runtimes, profiles, third-party plugin data, attachments, plugin tarballs, backups/logs, and protected configs—with search, sort, multi-select, and subdirectory inspection.
- **Smart protection & 2-step safe cleanup**: Inspects `profiles/*/package.json` references to lock active `.tgz` tarballs, guards the active session, standard profiles, primary runtimes, and credentials/configs, and requires 2-step confirmation before removing any file.
