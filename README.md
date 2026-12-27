# Kei Matane Extensions

Independent extension repository for Matane, built from existing community ports of Keiyoushi sources.

## Install
Add this repository URL in Matane's extension repository settings:

```text
https://afadhili.github.io/kei-matane-extensions/
```

The machine-readable index is at [index.json](https://afadhili.github.io/kei-matane-extensions/index.json).

## Snapshot
- 831 compatible extension packages across 149 language tags, including 73 Indonesian and 295 English extensions.
- Shinigami 1.0.1: updated API host, pagination, and error handling.
- Matane CLI verifies the signed index and every package hash before deployment.
- Content flags are preserved. Package verification does not guarantee every third-party source is currently reachable.
- This is a collection of existing Matane ports, not an Android APK loader or a full conversion of every Keiyoushi package.

## Build
Requires Bash, Git, curl, Node.js 24 and npm.
```sh
npm ci
bash scripts/build.sh
```
The build downloads the pinned MIT source, verifies its SHA-256, applies the Shinigami patch, builds the packages, restores the snapshot signature, and verifies all artifacts. Output is in `public/`. GitHub Actions deploys the verified output to Pages.

The signature is specific to this immutable snapshot. A new snapshot must be explicitly reviewed and signed with a publisher-controlled Ed25519 key; do not commit private signing keys. Consumers should verify a new key before accepting any key rotation.

## Attribution
See [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE). The upstream source is pinned at commit `1d70471df6fd867b0d2b9ba9f9163a2b0eb16b0b`.
