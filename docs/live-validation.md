# Initial live metadata checks
Checked 28 December 2026 WIB, against direct upstream revision b7e8d357b1ede708f592bac9c6256c49302af900. No page images downloaded.

| Source | Result |
|---|---|
| Shinigami | Popular, latest, search, details, 40 chapters, 16 page URLs passed |
| Manhwalist ID | Popular (30), details, 639 chapters passed |
| Kanzenin | HTTP 403 from runner |
| Manhwaland Baby | HTTP 403 from runner |
| Kuromanga | HTTP 404 on popular endpoint from runner |

A 403 may be a site-side challenge or network policy; actual desktop behavior is not guaranteed. A 404 requires further diagnosis. All generated packages must pass the QuickJS fixture tests before publish, but fixture tests are not live site certification. See coverage.json for compiler coverage.
