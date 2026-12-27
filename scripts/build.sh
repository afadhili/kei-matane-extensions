#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
revision=1d70471df6fd867b0d2b9ba9f9163a2b0eb16b0b
archive="$work/community.tar.gz"
curl --fail --location --silent --show-error --retry 3 "https://codeload.github.com/sikocak221/extensions-source/tar.gz/$revision" -o "$archive"
echo "ad3559bd24200a61c687a6c92822e0445c2be19622849f07449cdda4b9d991e8  $archive" | sha256sum -c -
mkdir "$work/source"
tar -xzf "$archive" -C "$work/source" --strip-components=1
(
  cd "$work/source"
  git apply --check "$root/patches/shinigami-v1.0.1.patch"
  git apply "$root/patches/shinigami-v1.0.1.patch"
  ln -s "$root/node_modules" node_modules
)
rm -rf "$root/public"
"$root/node_modules/.bin/mr-ext" repo build "$work/source"/src/*/* --out "$root/public" --name 'Kei Matane Extensions' --unsigned
node scripts/restore-signature.mjs
"$root/node_modules/.bin/mr-ext" repo verify "$root/public" --public-key "$(cat signed/public-key.txt)"
cp LICENSE public/LICENSE
cp NOTICE.md public/NOTICE.md
cp scripts/index.html public/index.html
touch public/.nojekyll
