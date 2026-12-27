#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${MR_REPO_KEY:?Configure the MR_REPO_KEY repository secret first}"
key="$(mktemp)"
trap 'rm -f "$key"' EXIT
chmod 600 "$key"
printf '%s\n' "$MR_REPO_KEY" > "$key"
unset MR_REPO_KEY
rm -rf public
node_modules/.bin/mr-ext repo build generated/ports/* --key "$key" --name 'Kei Matane Direct' --out public
node_modules/.bin/mr-ext repo verify public
cp generated/coverage.json public/coverage.json
cp LICENSE NOTICE.md public/
cp scripts/index.html public/index.html
touch public/.nojekyll
node scripts/check-update.mjs
