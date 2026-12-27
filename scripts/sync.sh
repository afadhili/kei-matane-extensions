#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
api=https://api.github.com/repos/keiyoushi/extensions-source/commits/HEAD
catalog_api=https://api.github.com/repos/keiyoushi/extensions/commits/repo
fetch() { curl --fail --silent --show-error --location --retry 3 --connect-timeout 20 --max-time 300 "$@"; }
revision="${UPSTREAM_REVISION:-$(fetch "$api" | python -c 'import json,sys;print(json.load(sys.stdin)["sha"])')}"
catalog_revision="${CATALOG_REVISION:-$(fetch "$catalog_api" | python -c 'import json,sys;print(json.load(sys.stdin)["sha"])')}"
[[ "$revision" =~ ^[0-9a-f]{40}$ && "$catalog_revision" =~ ^[0-9a-f]{40}$ ]]
fetch "https://codeload.github.com/keiyoushi/extensions-source/tar.gz/$revision" -o "$work/upstream.tar.gz"
mkdir "$work/source"
tar -xzf "$work/upstream.tar.gz" -C "$work/source" --strip-components=1
fetch "https://raw.githubusercontent.com/keiyoushi/extensions/$catalog_revision/index.json" -o "$work/catalog.json"
python scripts/port.py --source "$work/source" --catalog "$work/catalog.json" --out generated --revision "$revision"
node -e 'const fs=require("node:fs");const p="generated/coverage.json",j=JSON.parse(fs.readFileSync(p));j.catalogRevision=process.argv[1];fs.writeFileSync(p,JSON.stringify(j,null,2)+"\n")' "$catalog_revision"
node tests/runtime.mjs
# Source code is read, never evaluated. Only the local compiler and adapters are executed.
