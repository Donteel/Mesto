#!/usr/bin/env bash
# Free server disk by removing old Mesto releases from Docker.
#
# Keeps: the release /opt/mesto/current points to, every release with a running
# container, and the KEEP newest other releases (rollback targets, default 1).
# Removes for the rest: their stopped containers, compose networks, the
# mesto:<tag> image, the unpacked release directory /opt/mesto/releases/<tag>
# (source and its copy of .env.production) and the uploaded /opt/mesto/<tag>.tar.
# Then clears all unused Docker build cache and dangling layers.
# Never touches volumes (Caddy certificates), the database, /opt/mesto/backups,
# the proxy files or the directories of kept releases.
#
# Intended to run automatically at the end of a successful switch, so that the
# server keeps exactly "current + one rollback" and no build cache between
# deploys. Then the next build has room without a manual step.
#
# Usage:  bash prune-releases.sh            # dry run, prints the plan
#         bash prune-releases.sh --apply    # actually removes
#         KEEP=2 bash prune-releases.sh --apply
set -euo pipefail

ROOT=${MESTO_ROOT:-/opt/mesto}
KEEP=${KEEP:-1}
APPLY=0
[[ ${1:-} == --apply ]] && APPLY=1
[[ $KEEP =~ ^[0-9]+$ ]] || { echo "KEEP must be a number" >&2; exit 2; }

run() {
  if ((APPLY)); then "$@"; else printf '  would run:'; printf ' %q' "$@"; echo; fi
}

current=$(basename "$(readlink -f "$ROOT/current")")
[[ -n $current && -d $ROOT/releases/$current ]] || {
  echo "Cannot resolve $ROOT/current, stopping." >&2
  exit 1
}

echo "Disk before:"; df -h / | tail -1
echo "Current release: $current"

# Releases with an image, newest image first.
mapfile -t tags < <(docker image ls mesto --format '{{.CreatedAt}}\t{{.Tag}}' |
  sort -r | cut -f2 | grep -vx '<none>' || true)

declare -A keep_tag=() drop_tag=()
kept=0
for tag in "${tags[@]}"; do
  project="release-$tag"
  running=$(docker ps -q --filter "label=com.docker.compose.project=$project")
  if [[ $tag == "$current" ]]; then
    echo "keep  $tag (current)"; keep_tag[$tag]=1; continue
  fi
  if [[ -n $running ]]; then
    echo "keep  $tag (has running containers)"; keep_tag[$tag]=1; continue
  fi
  if ((kept < KEEP)); then
    kept=$((kept + 1)); echo "keep  $tag (rollback)"; keep_tag[$tag]=1; continue
  fi
  echo "drop  $tag"; drop_tag[$tag]=1
  mapfile -t containers < <(docker ps -aq --filter "label=com.docker.compose.project=$project")
  ((${#containers[@]})) && run docker rm "${containers[@]}"
  mapfile -t networks < <(docker network ls -q --filter "label=com.docker.compose.project=$project")
  ((${#networks[@]})) && run docker network rm "${networks[@]}"
  run docker image rm "mesto:$tag"
done

# Release directories and uploaded archives whose image is gone (dropped above
# or by an earlier cleanup). A directory without an image cannot be rolled back
# to anyway; it only holds source and an old copy of the secrets.
for dir in "$ROOT"/releases/*/; do
  [[ -d $dir ]] || continue
  tag=$(basename "$dir")
  [[ $tag == "$current" || -n ${keep_tag[$tag]:-} ]] && continue
  if [[ ${dir%/} -nt $ROOT/releases/$current ]]; then
    echo "keep  dir $tag (newer than current: a release being staged)"; continue
  fi
  if [[ -z ${drop_tag[$tag]:-} ]] && docker image inspect "mesto:$tag" >/dev/null 2>&1; then
    echo "keep  dir $tag (image still present)"; continue
  fi
  echo "drop  dir $tag"; drop_tag[$tag]=1
  run rm -rf -- "${dir%/}"
done
# Only archives of releases dropped above; any other *.tar is left alone.
for tag in "${!drop_tag[@]}"; do
  for tar in "$ROOT/$tag.tar" "$ROOT/$tag.tar.gz" "$ROOT/releases/release-$tag.tar"; do
    [[ -f $tar ]] || continue
    echo "drop  archive ${tar#"$ROOT"/}"
    run rm -f -- "$tar"
  done
done

run docker builder prune -af   # all unused build cache; nothing is building now
run docker image prune -f      # dangling layers only, never tagged images

echo "Disk after:"; df -h / | tail -1
((APPLY)) || echo "Dry run. Re-run with --apply to remove."
