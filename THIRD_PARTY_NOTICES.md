# Third-Party Notices

The Storage Manager layout (segmented drive usage bar, category legend, data directory summary,
and inline safe-clean drill-down list) in `dsh-clean` draws inspiration from the Resource Manager
storage view of [zai-org/ZCode](https://github.com/zai-org/ZCode), licensed under the Apache License 2.0.

All disk scanning, DSH data-root classification, profile tarball reference protection, symlink-safe
containment checks, and RPC/UI integration code in `dsh-clean` were authored specifically for
DeepSeek Harness.

Dependencies retain their respective licenses. React and ReactDOM are supplied by the DeepSeek
Harness client at runtime; this plugin does not distribute a second React runtime.
