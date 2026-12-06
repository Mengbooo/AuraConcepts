#!/usr/bin/env bash
set -euo pipefail

# Publish one or more daily AuraConcepts markdown entries:
#   1) Validate YYYY-MM-DD-slug.md filename & heading (normalizing leading ### -> # if needed)
#   2) Commit locally to main
#   3) Deploy directly to Vercel production via VERCEL_TOKEN (scripts/deploy-vercel.mjs)
#   4) Best-effort push to origin/main when GitHub is reachable (set AURA_SKIP_GIT_PUSH=1 to skip)
#
# Usage:
#   ./scripts/publish-concept.sh /path/to/2026-12-05-example.md
#   ./scripts/publish-concept.sh --force-deploy   # deploy even if no new git commit
#   ./scripts/publish-concept.sh                  # commits any new/modified YYYY-MM-DD-*.md in repo root

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANCH="${AURA_BRANCH:-main}"
FORCE_DEPLOY=0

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
  if ! grep -qE '^#{1,3} .+' "$file"; then
    log "ERROR: missing markdown title heading in $file" >&2
    return 1
  fi
}

ARGS=()
for arg in "$@"; do
  if [[ "$arg" == "--force-deploy" ]]; then
    FORCE_DEPLOY=1
  else
    ARGS+=("$arg")
  fi
done

# Best-effort sync from origin if remote exists and is reachable
if git remote get-url origin >/dev/null 2>&1 && [[ "${AURA_SKIP_GIT_PULL:-0}" != "1" ]]; then
  if git pull --rebase --autostash origin "$BRANCH" >/dev/null 2>&1; then
    log "Synced $BRANCH from origin."
  else
    log "WARN: git pull from origin/$BRANCH skipped (remote unreachable or blocked); continuing locally."
  fi
fi

TARGETS=()
if [[ ${#ARGS[@]} -gt 0 ]]; then
  for src in "${ARGS[@]}"; do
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
    # Ensure H1 heading if a generator accidentally emitted ### Title
    if ! grep -qE '^# .+' "$dest" && grep -qE '^### .+' "$dest"; then
      sed -i.bak -E '1,5s/^### /# /' "$dest" && rm -f "$dest.bak"
      log "Normalized H3 title to H1 in $base"
    fi
    TARGETS+=("$base")
  done
else
  while IFS= read -r -d '' file; do
    base="$(basename "$file")"
    if [[ "$base" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}-.+\.md$ ]]; then
      validate_concept_file "$file"
      if ! grep -qE '^# .+' "$file" && grep -qE '^### .+' "$file"; then
        sed -i.bak -E '1,5s/^### /# /' "$file" && rm -f "$file.bak"
        log "Normalized H3 title to H1 in $base"
      fi
      TARGETS+=("$base")
    fi
  done < <(find "$REPO_DIR" -maxdepth 1 -type f -name '*.md' -print0)
fi

if [[ ${#TARGETS[@]} -eq 0 && "$FORCE_DEPLOY" != "1" ]]; then
  log "No matching YYYY-MM-DD-*.md files found."
  exit 0
fi

COMMITTED=0
if [[ ${#TARGETS[@]} -gt 0 ]]; then
  git add -- "${TARGETS[@]}"
  if ! git diff --cached --quiet; then
    CHANGED="$(git diff --cached --name-only | tr '\n' ' ' | sed 's/ $//')"
    git commit -m "chore(concept): publish $CHANGED"
    log "Committed locally: $CHANGED"
    COMMITTED=1
  else
    log "No new or updated concept files to commit."
  fi
fi

if [[ "$COMMITTED" == "0" && "$FORCE_DEPLOY" != "1" ]]; then
  log "Nothing to deploy."
  exit 0
fi

# Direct deploy to Vercel production (primary publishing path)
if [[ "${AURA_SKIP_VERCEL:-0}" != "1" ]]; then
  log "Deploying directly to Vercel production..."
  node "$REPO_DIR/scripts/deploy-vercel.mjs"
fi

# Best-effort GitHub push (does not fail publish while GitHub is unavailable)
if git remote get-url origin >/dev/null 2>&1 && [[ "${AURA_SKIP_GIT_PUSH:-0}" != "1" ]]; then
  if git push origin "$BRANCH" >/dev/null 2>&1; then
    log "Pushed to origin/$BRANCH."
  else
    log "WARN: git push to origin/$BRANCH failed (GitHub unavailable); Vercel deployment already succeeded."
  fi
fi
