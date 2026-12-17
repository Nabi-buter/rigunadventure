#!/usr/bin/env bash
# Builds dist/rigun-adventure-web.zip — ready to upload to itch.io (HTML game) or any static host.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/stage
cp index.html dist/stage/
cp -r src dist/stage/
mkdir -p dist/stage/assets && cp -r assets/fonts assets/icon.png dist/stage/assets/
(cd dist/stage && zip -qr ../rigun-adventure-web.zip .)
rm -rf dist/stage
ls -la dist
