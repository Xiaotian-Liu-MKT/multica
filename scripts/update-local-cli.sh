#!/usr/bin/env bash

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_LINK="/opt/homebrew/bin/multica"
SOURCE_BIN="$REPO_ROOT/server/bin/multica"

echo "==> Updating fork checkout"
git -C "$REPO_ROOT" pull --ff-only

echo "==> Building multica from fork"
make -C "$REPO_ROOT" build

if [[ ! -x "$SOURCE_BIN" ]]; then
  echo "Build succeeded but binary was not found at $SOURCE_BIN" >&2
  exit 1
fi

echo "==> Pointing $TARGET_LINK to fork build"
ln -sf "$SOURCE_BIN" "$TARGET_LINK"

echo "==> Verifying active multica"
"$TARGET_LINK" version
