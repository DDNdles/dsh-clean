![DSH top-right Storage Manager entry leading to the native DSH-style categorized storage overview and safe cleanup panel](preview.svg)

## Highlights

- **Top-right `...` menu entry**: Integrated directly into the conversation top-right `...` overflow menu, keeping the header bar, slash commands, and left sidebar uncluttered while opening a native DSH-style Storage Manager modal on demand.
- **Native DSH-style storage overview & segmented drive bar**: Scans `~/.dsh`, Desktop renderer caches, and pending updater archives, reading live volume free/total capacity with a color-coded segmented bar, category legend, and copyable data root list.
- **10-bucket classification & deep drill-down**: Breaks down caches, sessions, preinstalled runtimes, profiles, installed plugin data, attachments, plugin tarballs, backups/logs, protected configs, and unclassified directories. Large directories load in pages.
- **Smart protection & 2-step safe cleanup**: Inspects `profiles/*/package.json` references to lock active `.tgz` tarballs. Unknown directories, installed plugin data, browser state, active sessions, standard profiles, primary runtimes, and credentials/configs are protected. Deletion targets must be authorized by a server scan or drill-down listing.
