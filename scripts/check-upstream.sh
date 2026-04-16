#!/usr/bin/env bash

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> Fetching upstream"
git -C "$REPO_ROOT" fetch upstream

echo
echo "==> Remotes"
git -C "$REPO_ROOT" remote -v

echo
echo "==> Upstream commits not in local main"
git -C "$REPO_ROOT" log --oneline main..upstream/main || true

echo
echo "==> Local commits not in upstream main"
git -C "$REPO_ROOT" log --oneline upstream/main..main || true

echo
echo "==> Diff summary"
git -C "$REPO_ROOT" diff --stat main upstream/main || true
