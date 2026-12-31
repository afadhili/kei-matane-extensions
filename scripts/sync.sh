#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
source scripts/resolve.sh
fetch() { curl --fail --silent --show-error --location --retry 3 --connect-timeout 20 --max-time 300 "$@"; }
revision=$(resolve_revision extensions-source main "${UPSTREAM_REVISION:-}")
catalog_revision=$(resolve_revision extensions repo "${CATALOG_REVISION:-}")
unset GH_TOKEN
echo "Source $revision / catalog $catalog_revision"
fetch "https://codeload.github.com/keiyoushi/extensions-source/tar.gz/$revision" -o "$work/upstream.tar.gz"
mkdir "$work/source"
tar -xzf "$work/upstream.tar.gz" -C "$work/source" --strip-components=1
fetch "https://raw.githubusercontent.com/keiyoushi/extensions/$catalog_revision/index.json" -o "$work/catalog.json"
python scripts/port.py --source "$work/source" --catalog "$work/catalog.json" --out generated --revision "$revision"
node -e 'const fs=require("node:fs");const p="generated/coverage.json",j=JSON.parse(fs.readFileSync(p));j.catalogRevision=process.argv[1];fs.writeFileSync(p,JSON.stringify(j,null,2)+"\n")' "$catalog_revision"
node scripts/retain.mjs
node tests/runtime.mjs
# Source code is read, never evaluated. Only the local compiler and adapters are executed.
