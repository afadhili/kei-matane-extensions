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
bash scripts/sync.sh
node_modules/.bin/mr-ext repo build generated/ports/* --out public --unsigned --name 'Kei Matane Direct'
node_modules/.bin/mr-ext repo verify public
node tests/live-shinigami.mjs # optional, public API metadata only
```
The fixture gate is not a guarantee that every external site is currently online. Advanced filters, exact localized date semantics, custom authentication and arbitrary Kotlin/Android code are not generally translated. Multisrc theme changes pause publication pending review and a new reviewed theme fingerprint. Update the port revision in scripts/port.py when runtime code changes. New or changed unsupported ports require an adapter, not a fabricated implementation.

See [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE).
