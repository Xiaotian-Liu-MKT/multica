#!/usr/bin/env bash

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> Fetching upstream"
git -C "$REPO_ROOT" fetch upstream

echo "==> Switching to main"
git -C "$REPO_ROOT" checkout main

echo "==> Merging upstream/main into local main"
git -C "$REPO_ROOT" merge --ff-only upstream/main

echo "==> Pushing updated main to origin"
git -C "$REPO_ROOT" push origin main

echo "==> Rebuilding active CLI"
"$REPO_ROOT/scripts/update-local-cli.sh"
