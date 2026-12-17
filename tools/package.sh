#!/usr/bin/env bash
# Builds dist/rigun-adventure-web.zip — upload as an HTML5 game (itch.io, etc.)
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/stage
cp -r index.html src dist/stage/
mkdir -p dist/stage/assets && cp -r assets/fonts assets/icon.png dist/stage/assets/
(cd dist/stage && zip -qr ../rigun-adventure-web.zip .)
rm -rf dist/stage
echo "dist/rigun-adventure-web.zip ($(du -h dist/rigun-adventure-web.zip | cut -f1))"
