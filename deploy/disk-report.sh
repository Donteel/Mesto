#!/usr/bin/env bash
# Read-only report of what occupies the server disk. Changes nothing.
#
# Usage:  bash disk-report.sh
set -uo pipefail

ROOT=${MESTO_ROOT:-/opt/mesto}
section() { printf '\n== %s\n' "$1"; }

section "Filesystem"
df -h /
section "Docker summary"
docker system df
section "Images"
docker image ls --format '{{.Repository}}:{{.Tag}}\t{{.Size}}\t{{.CreatedSince}}'
section "Containers (all)"
docker ps -a --size --format '{{.Names}}\t{{.Status}}\t{{.Size}}'
section "Container logs (json-file), largest first"
du -sh /var/lib/docker/containers/*/*-json.log 2>/dev/null | sort -rh | head -10
section "Top-level directories"
du -xsh /var/lib/docker /var/lib/containerd /var/log /var/cache /var/tmp /tmp \
  /root /home /usr /opt /snap /swapfile 2>/dev/null | sort -rh
section "$ROOT"
du -xsh "$ROOT"/* 2>/dev/null | sort -rh | head -20
section "$ROOT/releases"
du -xsh "$ROOT"/releases/* 2>/dev/null | sort -rh
section "$ROOT/backups"
du -xsh "$ROOT"/backups 2>/dev/null
section "systemd journal"
journalctl --disk-usage 2>/dev/null
section "apt cache"
du -sh /var/cache/apt 2>/dev/null
section "Docker daemon config"
cat /etc/docker/daemon.json 2>/dev/null || echo "(no /etc/docker/daemon.json)"
docker info --format 'storage={{.Driver}} logging={{.LoggingDriver}}' 2>/dev/null
