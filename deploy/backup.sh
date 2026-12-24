#!/usr/bin/env bash
# Back up the wokis SQLite database and uploads into a dated archive, rotating old archives.
# Intended to be run daily from cron (see README "Backups").
# Does NOT modify crontab, nginx, docker, or the live database files.
set -euo pipefail

DB_PATH="${DB_PATH:-/data/projects.db}"
UPLOAD_DIR="${UPLOAD_DIR:-/data/uploads}"
BACKUP_DIR="${BACKUP_DIR:-/data/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
KEEP_COUNT="${KEEP_COUNT:-7}"

log() {
  printf '%s %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*"
}

die() {
  printf '%s ERROR: %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*" >&2
  exit 1
}

if [[ -z "$BACKUP_DIR" || "$BACKUP_DIR" == "/" ]]; then
  die "refusing to use BACKUP_DIR='${BACKUP_DIR}'"
fi

for _var in RETENTION_DAYS KEEP_COUNT; do
  [[ "${!_var}" =~ ^[0-9]+$ ]] || die "$_var must be a non-negative integer, got '${!_var}'"
done

if [[ ! -f "$DB_PATH" ]]; then
  die "database not found: $DB_PATH"
fi

mkdir -p "$BACKUP_DIR"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/wokis-backup.XXXXXX")"
TMP_ARCHIVE=""
cleanup() {
  rm -rf "$TMP_DIR"
  if [[ -n "$TMP_ARCHIVE" ]]; then
    rm -f -- "$TMP_ARCHIVE"
  fi
}
trap cleanup EXIT

STAGE_DIR="$TMP_DIR/stage"
mkdir -p "$STAGE_DIR"
ITEMS=()

log "Backing up database: $DB_PATH"
if command -v sqlite3 >/dev/null 2>&1; then
  # Consistent online snapshot, safe while the API is writing.
  sqlite3 "$DB_PATH" ".backup '$STAGE_DIR/projects.db'" \
    || die "sqlite3 .backup failed for $DB_PATH"
  log "Using sqlite3 .backup snapshot for database"
  ITEMS+=("projects.db")
else
  log "WARNING: sqlite3 CLI not found; falling back to file copy (WAL consistency NOT guaranteed)"
  cp -p "$DB_PATH" "$STAGE_DIR/projects.db"
  ITEMS+=("projects.db")
  for suffix in -wal -shm; do
    if [[ -f "${DB_PATH}${suffix}" ]]; then
      cp -p "${DB_PATH}${suffix}" "${STAGE_DIR}/projects.db${suffix}"
      ITEMS+=("projects.db${suffix}")
      log "Copied sibling ${DB_PATH}${suffix}"
    fi
  done
fi

if [[ -d "$UPLOAD_DIR" ]]; then
  log "Including uploads directory: $UPLOAD_DIR"
  cp -a "$UPLOAD_DIR" "$STAGE_DIR/uploads"
  ITEMS+=("uploads")
else
  log "WARNING: uploads directory not found: $UPLOAD_DIR (archiving database only)"
fi

ARCHIVE_NAME="wokis-backup-$(date '+%Y-%m-%d').tar.gz"
ARCHIVE_PATH="$BACKUP_DIR/$ARCHIVE_NAME"
# Stage inside BACKUP_DIR so the final rename is same-filesystem and atomic.
# The dotfile + .tmp suffix keeps it out of the wokis-backup-*.tar.gz rotation glob.
TMP_ARCHIVE="$(mktemp "$BACKUP_DIR/.wokis-backup-XXXXXX.tmp")"

log "Creating archive: $ARCHIVE_PATH"
tar -czf "$TMP_ARCHIVE" -C "$STAGE_DIR" "${ITEMS[@]}" \
  || die "tar failed while creating $ARCHIVE_PATH"
mv -f "$TMP_ARCHIVE" "$ARCHIVE_PATH"
TMP_ARCHIVE=""
log "Archive created: $ARCHIVE_PATH ($(wc -c < "$ARCHIVE_PATH" | tr -d ' ') bytes)"

# Rotation: delete archives older than RETENTION_DAYS days, then trim to newest KEEP_COUNT.
log "Rotating old backups in $BACKUP_DIR (retention: ${RETENTION_DAYS} days, keep ${KEEP_COUNT})"
while IFS= read -r -d '' old; do
  log "Removing expired backup: $old"
  rm -f -- "$old"
done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'wokis-backup-*.tar.gz' \
  -mtime "+$((RETENTION_DAYS - 1))" -print0)

ARCHIVES=()
while IFS= read -r archive; do
  if [[ -n "$archive" ]]; then
    ARCHIVES+=("$archive")
  fi
done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'wokis-backup-*.tar.gz' -print | sort)
if (( ${#ARCHIVES[@]} > KEEP_COUNT )); then
  excess=$(( ${#ARCHIVES[@]} - KEEP_COUNT ))
  for (( i = 0; i < excess; i++ )); do
    log "Removing excess backup (keeping newest ${KEEP_COUNT}): ${ARCHIVES[$i]}"
    rm -f -- "${ARCHIVES[$i]}"
  done
fi

log "Backup complete."
