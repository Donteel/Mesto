#!/usr/bin/env bash
# Free server disk by removing old Mesto releases from Docker.
#
# Keeps: the release /opt/mesto/current points to, every release with a running
# container, and the KEEP newest other releases (rollback targets, default 1).
# Removes for the rest: their stopped containers, compose networks and the
# mesto:<tag> image. Then clears the Docker build cache.
# Never touches volumes (Caddy certificates), the database or /opt/mesto files.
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

kept=0
for tag in "${tags[@]}"; do
  project="release-$tag"
  running=$(docker ps -q --filter "label=com.docker.compose.project=$project")
  if [[ $tag == "$current" ]]; then
    echo "keep  $tag (current)"; continue
  fi
  if [[ -n $running ]]; then
    echo "keep  $tag (has running containers)"; continue
  fi
  if ((kept < KEEP)); then
    kept=$((kept + 1)); echo "keep  $tag (rollback)"; continue
  fi
  echo "drop  $tag"
  mapfile -t containers < <(docker ps -aq --filter "label=com.docker.compose.project=$project")
  ((${#containers[@]})) && run docker rm "${containers[@]}"
  mapfile -t networks < <(docker network ls -q --filter "label=com.docker.compose.project=$project")
  ((${#networks[@]})) && run docker network rm "${networks[@]}"
  run docker image rm "mesto:$tag"
done

run docker builder prune -f
run docker image prune -f   # dangling layers only, never tagged images

echo "Disk after:"; df -h / | tail -1
((APPLY)) || echo "Dry run. Re-run with --apply to remove."
