#!/bin/bash
# Puts Playwright's WebKit in /tmp/shelf-webkit for ENGINE=webkit (see engine.cjs). Needs root, once per sandbox, about a minute.
# Its usual download host is blocked in the cloud sandbox, so it comes out of Microsoft's official Playwright image, which carries the same build.
set -euo pipefail
PW=$(npm root -g)/playwright VERSION=$(node -p "require('$(npm root -g)/playwright/package.json').version")
OUT=/tmp/shelf-webkit REPO=https://mcr.microsoft.com/v2/playwright
mkdir -p $OUT && cd $OUT
manifest() { curl -fsS -H "Accept: application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json" "$REPO/manifests/$1"; }
AMD64=$(manifest "v$VERSION-noble" | node -p 'JSON.parse(require("fs").readFileSync(0)).manifests.find((m) => m.platform.architecture === "amd64").digest')
# Each browser is its own layer; WebKit's is one of the last. Try from the end until one has it.
for DIGEST in $(manifest "$AMD64" | node -p 'JSON.parse(require("fs").readFileSync(0)).layers.map((l) => l.digest).reverse().join("\n")'); do
  curl -fsSL "$REPO/blobs/$DIGEST" -o layer.tgz
  echo "${DIGEST#sha256:}  layer.tgz" | sha256sum -c --quiet
  if tar xzf layer.tgz --wildcards 'ms-playwright/webkit-*' 2>/dev/null; then break; fi
done
rm -f layer.tgz
ln -sfn "$(ls -d ms-playwright/webkit-*/ | head -1 | xargs basename)" ms-playwright/webkit
apt-get update -qq && node "$PW/cli.js" install-deps webkit >/dev/null
echo "WebKit is ready: ENGINE=webkit node test/visual/flows.cjs 4173"
