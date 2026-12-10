# Third-Party Notices

The Storage Manager layout (segmented drive usage bar, category legend, data directory summary,
and inline safe-clean drill-down list) in `dsh-clean` draws inspiration from the Resource Manager
storage view of [zai-org/ZCode](https://github.com/zai-org/ZCode), licensed under the Apache License 2.0.

All disk scanning, DSH data-root classification, profile tarball reference protection, symlink-safe
containment checks, and RPC/UI integration code in `dsh-clean` were authored specifically for
DeepSeek Harness.

`lucide-react` 0.468.0 is distributed in the client bundle under the ISC License.

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

React and ReactDOM are supplied by the DeepSeek Harness client at runtime. They are not
distributed again by this plugin.
