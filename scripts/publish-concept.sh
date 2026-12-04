#!/usr/bin/env bash
set -euo pipefail

# Publish one or more daily AuraConcepts markdown entries to GitHub (triggers Vercel auto-deploy).
# Usage:
#   ./scripts/publish-concept.sh /path/to/2026-12-05-example.md
#   ./scripts/publish-concept.sh   # commits any new/modified YYYY-MM-DD-*.md already in repo root

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANCH="${AURA_BRANCH:-main}"

cd "$REPO_DIR"

log() {
  printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

validate_concept_file() {
  local file="$1"
  local base
  base="$(basename "$file")"
  if [[ ! "$base" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}-.+\.md$ ]]; then
    log "ERROR: filename must match YYYY-MM-DD-slug.md: $base" >&2
    return 1
  fi
  if ! grep -qE '^# .+' "$file"; then
    log "ERROR: missing '# Title' heading in $file" >&2
    return 1
  fi
}

log "Syncing $BRANCH from origin..."
git pull --rebase --autostash origin "$BRANCH"

TARGETS=()
if [[ $# -gt 0 ]]; then
  for src in "$@"; do
    if [[ ! -f "$src" ]]; then
      log "ERROR: file not found: $src" >&2
      exit 1
    fi
    validate_concept_file "$src"
    base="$(basename "$src")"
    dest="$REPO_DIR/$base"
    if [[ "$(cd "$(dirname "$src")" && pwd)/$base" != "$dest" ]]; then
      cp "$src" "$dest"
      log "Copied $src -> $base"
    fi
    TARGETS+=("$base")
  done
else
  while IFS= read -r -d '' file; do
    base="$(basename "$file")"
    if [[ "$base" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}-.+\.md$ ]]; then
      validate_concept_file "$file"
      TARGETS+=("$base")
    fi
  done < <(find "$REPO_DIR" -maxdepth 1 -type f -name '*.md' -print0)
fi

if [[ ${#TARGETS[@]} -eq 0 ]]; then
  log "No matching YYYY-MM-DD-*.md files found."
  exit 0
fi

git add -- "${TARGETS[@]}"

if git diff --cached --quiet; then
  log "No new or updated concept files to publish."
  exit 0
fi

CHANGED="$(git diff --cached --name-only | tr '\n' ' ' | sed 's/ $//')"
COMMIT_MSG="chore(concept): publish $CHANGED"

git commit -m "$COMMIT_MSG"
git push origin "$BRANCH"
log "Published to origin/$BRANCH: $CHANGED"
