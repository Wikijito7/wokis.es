# wokis.es

Personal site and projects portal: a static SvelteKit SPA frontend, a Ktor API backend, and deployment scripts.

## Repository layout

| Path      | What it is |
|-----------|------------|
| `web/`    | SvelteKit static SPA (built to `web/build/`). |
| `server/` | Standalone Gradle Ktor API (fat jar via `./gradlew buildFatJar`). Serves `/health` and API routes. |
| `deploy/` | `Dockerfile.api`, `docker-compose.yml` (API only), `.env.example`, `publish.sh` (frontend publish to baremetal nginx webroot). |

Legacy static files at the repo root (`index.html`, `css/`, `img/`, `daw/`, `stream/`, `woolf/`, `inforrojo/`, `project-finance/`, `curriculum/`, `new/`, `old/`, `js/`, `project.html`) remain tracked in the repository, but are excluded from the published bundle/webroot: after publishing the new build, `deploy/publish.sh` overwrites `index.html`, `css/`, and `img/` with the build output (the bundle contains byte-identical assets), and removes the 8 named legacy directories (`daw/`, `stream/`, `woolf/`, `inforrojo/`, `project-finance/`, `curriculum/`, `new/`, `old/`), `js/wokis.js`, and `project.html` from the webroot.

## Local development

Frontend:

```bash
cd web
npm ci
npm run dev
```

Backend:

```bash
cd server
./gradlew run
# or build and run the fat jar:
./gradlew buildFatJar
java -jar build/libs/*-all.jar
```

The API binds `0.0.0.0:8080`; locally it is reachable at `http://127.0.0.1:8080`. In production, compose publishes it on `127.0.0.1:8080` only, and nginx proxies `/api/` to it (stripping the `/api` prefix) and serves the SPA from `/var/www/html/wokis/` with an `index.html` fallback.

## Build and publish

Frontend (builds `web/` and syncs `web/build/` into `${WEBROOT:-/var/www/html/wokis/}`):

```bash
./deploy/publish.sh
```

The script copies files with `cp -a` (no `--delete`), then removes only the known legacy paths. It does not modify nginx configuration or restart/reload nginx.

Backend (Docker, localhost-only port binding):

```bash
cp deploy/.env.example deploy/.env   # then fill in real values
docker compose -f deploy/docker-compose.yml up -d --build
```

The container stores its SQLite database in the named volume `wokis-data` mounted at `/data`.

### Uploads and project pages

- **Image uploads**: admins upload images with `POST /api/admin/uploads`. Files are stored under `UPLOAD_DIR` (`/data/uploads` in the container, persisted in the `wokis-data` volume) and served publicly at `/api/uploads/<uuid>.<ext>` (via the nginx `/api` proxy, which strips the prefix before reaching Ktor's `/uploads/<uuid>.<ext>` route).
- **Project detail pages**: `/projects/<slug>` renders a single project, backed by `GET /api/projects/<slug>`.

### Backup

No automated backup exists yet. Back up both the database and uploads from the `wokis-data` volume:

```bash
docker compose -f deploy/docker-compose.yml exec api sh -c \
  'sqlite3 /data/projects.db ".backup /data/projects-backup.db"'
docker run --rm -v wokis-data:/data -v "$PWD:/backup" alpine \
  tar czf /backup/wokis-data-$(date +%F).tar.gz -C /data projects-backup.db uploads
```

Uploads larger than ~1 MB go through nginx first: verify `client_max_body_size` on the VPS (the stock default `1m` would return `413` before the request ever reaches Ktor) and raise it as needed.

## Environment variables

Set in `deploy/.env` (git-ignored; see `deploy/.env.example`):

| Variable         | Purpose |
|------------------|---------|
| `ADMIN_PASSWORD` | Password for admin operations. |
| `SESSION_SECRET` | Secret used to sign sessions. |
| `DB_PATH`        | SQLite path inside the container. Defaults to `/data/projects.db` (pinned by compose). |
| `UPLOAD_DIR`     | Uploaded images directory inside the container. Defaults to `./data/uploads`; compose pins `/data/uploads`. |

Secrets are never committed.

## Rollback

- **Static frontend**: the previous site is preserved in git history on `master`. Check out the previous commit's tree contents (for example `git checkout <prev-commit> -- index.html css img ...`) or restore the files from a backup of `/var/www/html/wokis/`. To roll back just the SPA to an earlier `web/` state, check out the desired commit and re-run `./deploy/publish.sh`.
- **API**: check out the previous commit and rebuild the image (`docker compose -f deploy/docker-compose.yml up -d --build`). Alternatively, tag the working image before upgrading (`docker tag ...:latest ...:previous`) and roll back to that tag. The database lives in the `wokis-data` volume and is unaffected by image rollbacks.

## CI

`.github/workflows/ci.yml` runs on push and pull requests: web check + build, server build via Gradle, and web/server test jobs running the frontend and backend test suites.
