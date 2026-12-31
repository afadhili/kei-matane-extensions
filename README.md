# Kei Matane Direct

Direct Keiyoushi-to-Matane source port pipeline. No dependency on a third-party port collection. The previous community snapshot is replaced with a fresh namespace (`kei-<language>-<module>`); existing installations are not silently migrated.

## Install
```
https://afadhili.github.io/kei-matane-extensions/
```
After migration, re-trust the new publisher key in Matane if prompted. The old extensions use different IDs; back up your library before manually migrating sources.

## How it works

- Fetch the current Keiyoushi source revision and official released JSON index directly.
- Read Kotlin and Gradle *as data*, never execute them.
- Compile recognized single-source Madara, MadaraNoAjax and MangaThemesia classes with literal supported overrides into Matane source bundles. Use official Matane CMS templates plus independently written behavior derived from Kotlin.
- Manually adapt complex APIs, beginning with Shinigami. Fingerprint the adapter's upstream source so changed contracts require review.
- Preserve conservative content flags, upstream IDs in coverage metadata, and versionCode-derived package versions.
- Reject unknown syntax/overrides, unsupported classes and ambiguous metadata. See [coverage report](https://afadhili.github.io/kei-matane-extensions/coverage.json) for precise reasons.
- Test every generated bundle in Matane's actual QuickJS runtime against synthetic fixtures, sign with the owner's Ed25519 key, verify every archive, and reject unexpected removals, key rotation and version regressions.
- GitHub Actions checks for updates daily at 03:17 UTC (10:17 WIB), on push, and on manual dispatch.

## Handling upstream changes

The workflow resolves commits with the read-only GitHub token and falls back to Git ref lookup if needed. The sync step requires access to the existing Pages deployment. It verifies the previous index against the pinned publisher key, validates each retained archive against its signed SHA-256, and runs the same sandbox tests on retained bundles. Unexpected removals, incompatible identities, stricter content flags on a held package or a failed integrity check stop deployment. A new signing key requires a deliberate change to the public key pin and migration checks.

In coverage.json, `rebuiltCount` is the fresh build count. Entries with `retained: true` carry their last published version, reason, and last build revision. New unsupported sources remain unpublished. Review the upstream diff before updating theme-lock.json or registry.json. The 31 December 2026 review covers Keiyoushi revision `de7742e161c23445efffa8891caeefe93f9a9784`. The two themes changed Android implementation details. Shinigami now requests up to 100 chapters per cursor page.

## Setup signing (once)

Generate a private key locally:
```sh
npx --yes --package=@matane/extension-cli@0.3.0 mr-ext repo keygen --out publisher.pem
```
Keep it private. Set the whole PEM as repository Actions secret `MR_REPO_KEY`. Do not commit it. Run the Pages workflow manually after setting the secret. A missing key stops publication, never falls back to an unsigned repo.

## Local verification

Requires Python 3, Node.js 24, curl and tar.
```sh
npm ci
python -m unittest discover -s tests -p 'test_*.py'
node --test tests/retain.test.mjs
bash scripts/sync.sh
node_modules/.bin/mr-ext repo keygen --out test-publisher.pem
node_modules/.bin/mr-ext repo build generated/ports/* --out public --key test-publisher.pem --name 'Kei Matane Direct'
node_modules/.bin/mr-ext repo verify public
node tests/live-shinigami.mjs # optional, public API metadata only
```
The fixture gate is not a guarantee that every external site is currently online. Advanced filters, exact localized date semantics, custom authentication and arbitrary Kotlin/Android code are not generally translated. When a theme or adapter changes beyond the compiler's reviewed rules, only the affected ports are held for review. Update the port revision in scripts/port.py when runtime code changes. New or changed unsupported ports require an adapter, not a fabricated implementation.

See [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE).
