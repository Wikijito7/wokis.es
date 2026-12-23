#!/usr/bin/env bash
# Build the SvelteKit static SPA in web/ and publish it to the baremetal nginx webroot.
# Does NOT touch nginx configuration, does NOT restart/reload nginx.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
WEB_DIR="$ROOT_DIR/web"

WEBROOT="${WEBROOT:-/var/www/html/wokis/}"
WEBROOT="${WEBROOT%/}"

if [[ -z "$WEBROOT" || "$WEBROOT" == "/" ]]; then
  echo "error: refusing to publish to WEBROOT='${WEBROOT}'" >&2
  exit 1
fi

if [[ ! -d "$WEB_DIR" ]]; then
  echo "error: frontend directory not found: $WEB_DIR" >&2
  exit 1
fi

echo "==> Building frontend in $WEB_DIR"
(
  cd "$WEB_DIR"
  if [[ -f package-lock.json ]]; then
    npm ci
  else
    echo "warning: no package-lock.json found, falling back to npm install"
    npm install
  fi
  npm run build
)

BUILD_DIR="$WEB_DIR/build"
if [[ ! -f "$BUILD_DIR/index.html" ]]; then
  echo "error: build output missing: $BUILD_DIR/index.html" >&2
  exit 1
fi

echo "==> Publishing $BUILD_DIR -> $WEBROOT (no --delete; legacy cleanup is explicit)"
mkdir -p "$WEBROOT"
cp -a "$BUILD_DIR/." "$WEBROOT/"

echo "==> Removing legacy paths from $WEBROOT"
LEGACY_DIRS=(daw stream woolf inforrojo project-finance curriculum new old)
for dir in "${LEGACY_DIRS[@]}"; do
  if [[ -e "$WEBROOT/$dir" ]]; then
    echo "  removing $dir/"
    rm -rf "${WEBROOT:?}/$dir"
  fi
done

LEGACY_FILES=(js/wokis.js project.html)
for file in "${LEGACY_FILES[@]}"; do
  if [[ -f "$WEBROOT/$file" ]]; then
    echo "  removing $file"
    rm -f "${WEBROOT:?}/$file"
  fi
done

echo "==> Done. Static site published to $WEBROOT."
echo "    nginx config was not modified and nginx was not reloaded/restarted."
echo "    /bot/invite/ redirect is handled by nginx and is intentionally untouched."
