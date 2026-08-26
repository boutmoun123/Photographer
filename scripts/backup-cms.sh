#!/usr/bin/env bash

set -Eeuo pipefail

VOLUME_NAME="${CMS_VOLUME_NAME:-yazan_cms_data}"
APP_CONTAINER="${CMS_APP_CONTAINER:-yazan-portfolio-app}"
BACKUP_DIR="${CMS_BACKUP_DIR:-/var/backups/yazan-cms}"
RETENTION_DAYS="${CMS_BACKUP_RETENTION_DAYS:-7}"
BACKUP_IMAGE="${CMS_BACKUP_IMAGE:-alpine:3.22}"

fail() {
  printf 'Backup failed: %s\n' "$*" >&2
  exit 1
}

command -v docker >/dev/null 2>&1 || fail "docker is not installed"
command -v tar >/dev/null 2>&1 || fail "tar is not installed"
command -v sha256sum >/dev/null 2>&1 || fail "sha256sum is not installed"

[[ "$VOLUME_NAME" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]+$ ]] || fail "invalid volume name"
[[ "$APP_CONTAINER" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]+$ ]] || fail "invalid container name"
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || fail "retention must be a whole number of days"
(( RETENTION_DAYS >= 1 )) || fail "retention must be at least one day"
[[ "$BACKUP_DIR" == /* ]] || fail "backup directory must be an absolute path"
[[ "$BACKUP_DIR" != "/" ]] || fail "refusing to use / as the backup directory"

docker info >/dev/null 2>&1 || fail "cannot connect to the Docker daemon"
docker volume inspect "$VOLUME_NAME" >/dev/null 2>&1 || fail "Docker volume $VOLUME_NAME does not exist"

mkdir -p -- "$BACKUP_DIR"
chmod 700 -- "$BACKUP_DIR"
BACKUP_DIR="$(cd -- "$BACKUP_DIR" && pwd -P)"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
archive_name="cms-${timestamp}.tar.gz"
archive_path="${BACKUP_DIR}/${archive_name}"
checksum_path="${archive_path}.sha256"

[[ ! -e "$archive_path" ]] || fail "backup $archive_path already exists"

app_stopped_by_script=false

restart_app() {
  if [[ "$app_stopped_by_script" == true ]]; then
    docker start "$APP_CONTAINER" >/dev/null || printf 'Warning: could not restart %s\n' "$APP_CONTAINER" >&2
    app_stopped_by_script=false
  fi
}

trap restart_app EXIT INT TERM

container_state="$(docker inspect --format '{{.State.Status}}' "$APP_CONTAINER" 2>/dev/null || true)"
if [[ "$container_state" == "running" ]]; then
  printf 'Stopping %s briefly for a consistent backup...\n' "$APP_CONTAINER"
  docker stop --time 30 "$APP_CONTAINER" >/dev/null
  app_stopped_by_script=true
fi

docker run --rm \
  --network none \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --mount "type=volume,src=${VOLUME_NAME},dst=/source,readonly" \
  --mount "type=bind,src=${BACKUP_DIR},dst=/backup" \
  "$BACKUP_IMAGE" \
  sh -eu -c 'tar -C /source -czf "/backup/$1" .' sh "$archive_name"

restart_app

tar -tzf "$archive_path" >/dev/null
(
  cd -- "$BACKUP_DIR"
  sha256sum "$archive_name" > "${archive_name}.sha256"
)
chmod 600 -- "$archive_path" "$checksum_path"

find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name 'cms-*.tar.gz' -o -name 'cms-*.tar.gz.sha256' \) \
  -mtime "+${RETENTION_DAYS}" -delete

printf 'Backup created and verified: %s\n' "$archive_path"
printf 'Checksum: %s\n' "$checksum_path"
