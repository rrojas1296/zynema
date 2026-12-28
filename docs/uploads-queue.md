# Resilient media uploads

Implemented scope: navigating within the web app does not stop a transfer; local storage and compatible S3 multipart uploads resume confirmed chunks; PostgreSQL and **pg-boss 12** finalize uploads in a separate worker. No Redis, transcoding, HLS conversion or desktop agent is required.

## What the administrator sees

- Both movie and episode upload forms add work to `/admin/uploads`. A global indicator remains available on other authenticated pages.
- The upload center shows bytes, transfer speed/ETA, pause/resume, cancellation, source reselection and processing retry. Transfer concurrency is initially **one file per browser manager**; existing batches remain limited to 20 files and the manager retains up to 100 jobs, prioritizing unfinished work over terminal history.
- `100%` means bytes have arrived, **not** that the video is ready. Only successful worker inspection publishes `READY`.
- Internal navigation keeps the browser's File reference. **Reloading or closing the tab stops browser transfer**. On return, select the source again; every retained chunk is SHA-256 checked before any new bytes are sent. Name, size and modification date alone are not proof of identity. If every chunk was already received, Resume can finalize without selecting a file.
- Network errors retain the session and confirmed chunks. The browser retries transient failures with bounded exponential delay; pause never deletes server data. Explicit cancellation records durable intent, including cross-tab cancellation.
- Web Locks prevent two tabs from writing the same upload concurrently. A modern browser with Web Locks and Web Crypto is required: HTTPS in deployment, or a secure localhost context in development.
- Logout, server/account switch, password requirements or expired access stop local work. Queue metadata is scoped by server URL, server identity and account; runtime requests also fence authentication revision changes. Tokens, signed URLs and movie bytes are never persisted in browser storage.

## Shared HTTP contract

Routes below are under `/api`. All require active ADMIN/ROOT access and each session belongs to the authenticated account. Normal responses use the existing `{data: ...}` envelope.

| Method and path | Purpose |
| --- | --- |
| `POST /uploads` | `{id,storageId,targetId,kind,folder,originalName,size,lastModified?,browserInspection?}`. Client UUID is idempotent; optional browser metadata is stored only while uploading. Returns `{id,mode:'local'|'multipart',partSize}`. |
| `GET /uploads?watch=id,...` | Up to 100 active sessions and snapshots of explicitly watched own sessions (at most 100 IDs). Database-only polling; individual status and retry reconcile with storage when necessary. |
| `GET /uploads/history` | Own upload history, including terminal sessions. Supports `q` (name or UUID), `status`, `kind`, `mode`, `page`, `pageSize` (max 50). Returns page totals and summary rows without chunk manifests. |
| `GET /uploads/:id` | Current snapshot, without waiting behind a transfer or inspection lock. |
| `POST /uploads/:id/parts/:number` | S3 signing request **`{checksum:<hex SHA256>}`**. Response `{url}` binds the AWS checksum where supported; B2 uses provider ETags and size confirmations. Renew the signature for every attempt. |
| `PUT /uploads/:id/parts/:number` | Local binary chunk, `Content-Type: application/octet-stream` and `X-Upload-Checksum: <hex SHA256>`. Exact expected size and digest are required. |
| `POST /uploads/:id/parts/:number/confirm` | S3 acknowledgement `{checksum}`. Checks provider size/ETag and, on AWS, SHA-256 before persisting confirmation. Full B2 SHA-256 verification is opt-in. |
| `POST /uploads/:id/complete` | Persist `QUEUED` and return a snapshot promptly. Repeated calls are safe; inspection is not part of this HTTP request. |
| `POST /uploads/:id/retry` | Retry a failed complete source. If an unpublished source lost provider parts, reopen `UPLOADING`, retaining valid confirmations and renewing inactivity retention, so missing chunks can be resent. Never reopen a published/terminal source. |
| `DELETE /uploads/:id` | Idempotent cancellation, HTTP 204, with eventual worker cleanup. Never deletes a READY file. |

`UploadSnapshot`:

```text
{id,status,mode,partSize,size:string,storageId,targetId,kind:'movie'|'episode',
 folder,originalName,lastModified:number|null,
 parts:[{number:number,size:number,checksum:string}],error:string|null,
 createdAt,updatedAt,expiresAt}
```

Statuses: `UPLOADING | QUEUED | PROCESSING | READY | ERROR | CANCELLED`. Snapshot/history expose neither credentials nor signed URLs. Source formats remain MP4/M4V/MOV/WebM/MKV, maximum 64 GiB per file, 64 MiB parts and at most 1024 parts. Legacy sessions and the old local `/data` endpoint remain recoverable/addressable.

For manual catalog titles, `POST /imports/target` accepts optional `operationId` UUID. New upload assignments persist it before resolution: one key per movie, shared by episodes of the same newly entered series. Concurrent/repeated manual creation resolves to one media ID; changed identity, translations, genres or a deleted record conflicts instead of creating a duplicate. Existing-media and TMDB resolution retain their established identities. Older callers without an operation ID retain existing behavior.

## Worker and recovery model

- Durable `UploadSession` states are an outbox: creation/queue/cancellation intent is committed before external effects. The worker periodically republishes unfinished intents, so a missed enqueue acknowledgement does not lose work.
- Only `worker.ts` starts pg-boss and its dedicated schema. API processes accept chunks and state transitions, but do not run the processing consumer.
- PostgreSQL advisory locks serialize provider changes across processes and canonical UUID aliases. A separate bounded pool avoids blocking ordinary DB updates. Lock heartbeats, abort signals and pre-publication ownership checks fence operations that lose their lock connection.
- Local chunks use verified temporary writes, fsync and atomic publication without overwriting a different existing file. The worker retains existing root/allowlist/symlink protections. Cancellation removes staging and UUID-suffixed assembly artifacts left by interrupted workers.
- S3 creation reconciles multipart IDs after lost acknowledgements. Finalization first checks for an already completed owned object, and cleanup repeatedly reconciles late remote completions. Worker retries cannot delete a committed READY source.
- Processing errors retain complete sources for explicit retry; **they are not automatically discarded by the inactivity timeout**. Operators must monitor failed work and cancel unwanted sources to reclaim space. Expired incomplete sessions and cancelled sessions are cleaned by a running worker, even if storage was subsequently disabled.
- Queue payloads contain only the upload UUID, not video bytes. Back up the application database, pg-boss schema, storage credentials/encryption key and media/staging volume together.

## Running it

Node 24 and the existing PostgreSQL 18 development stack satisfy pg-boss requirements (Node >=22.12/PostgreSQL >=13). No new infrastructure service is needed. The DB role needs permission for pg-boss to initialize/migrate its dedicated schema; the application Prisma migration remains an explicit operator action.

New application migration: `20261226000000_durable_uploads`. **It has not been applied to the application database by this implementation.** For an existing development installation:

```sh
# From the repository root. No down -v and no reset are needed.
docker compose -f compose.dev.yaml stop worker
docker compose -f compose.dev.yaml up --build -d database server
docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate deploy
docker compose -f compose.dev.yaml up --build -d worker web
```

After initial migration, `pnpm dev` starts all services; `pnpm dev:backend` includes the worker and `pnpm dev:web` starts it through Compose dependencies. The worker shares the API's environment, `LOCAL_STORAGE_ROOTS` and `${ZYNEMA_MEDIA_DIR:-./media}:/media` volume. It has no public port. Compose restarts it after crashes and allows one minute for graceful shutdown; unfinished operations are recovered if the process is ultimately killed.

Outside Docker, generate/build once and run API and worker as separate processes:

```sh
pnpm --filter server db:generate
pnpm --filter server build
pnpm --filter server start:prod
# In another process with the SAME DB, encryption key and media-volume configuration:
pnpm --filter server start:worker
```

### Railway production (Backblaze B2 / S3)

The `server` service runs the API only. Add a separate private service named `worker` in the **same Railway environment**:

1. Connect the same GitHub repository and branch as `server`. Use the repository root as the build context and `apps/server/Dockerfile` as the Dockerfile path. This image already includes ffprobe and builds both entry points.
2. Set the worker's **Start Command** to `node dist/worker.js`. Do not add a public domain or HTTP healthcheck, and keep Serverless sleeping disabled so it can poll PostgreSQL continuously. One replica is sufficient to start.
3. In the worker's Variables, reference the API's database URL and secrets rather than generating new ones:

   ```text
   DATABASE_URL=${{server.DATABASE_URL}}
   STORAGE_ENCRYPTION_KEY=${{server.STORAGE_ENCRYPTION_KEY}}
   JWT_SECRET=${{server.JWT_SECRET}}
   INSTALLATION_TOKEN=${{server.INSTALLATION_TOKEN}}
   CORS_ORIGINS=https://worker.invalid
   ```

   `CORS_ORIGINS` is required by the shared environment validator and must use HTTPS in production. The placeholder is safe for the worker because it does not serve HTTP; leave the API's actual CORS setting unchanged. If `UPLOAD_QUEUE_SCHEMA` is explicitly configured, keep the same value on worker redeploys. For B2/S3 there is no shared media volume to mount; the worker reads the bucket configuration and encrypted credentials from PostgreSQL. A separate service without a shared media filesystem is **not** a deployment recipe for local-disk uploads.
4. Before starting the worker, make sure `prisma migrate deploy` has already run against this environment's application database. Do not reset the database. The worker initializes its own pg-boss schema; its PostgreSQL role needs permission to create or migrate that schema.
5. In the worker's deploy logs, look for `Durable upload worker and recovery dispatcher started`. Existing `QUEUED` uploads are picked up automatically, so do not cancel or re-upload them just to trigger validation. If they remain queued with `Upload dispatch failed`, check that the worker points at the same migrated database and has the necessary database permissions.

`Awaiting validation` means `QUEUED` (no worker has started processing the job yet). Normally the browser reads video/audio metadata from the local file in a bounded Web Worker; unrecognized formats or incomplete playback codecs fall back to server-side FFprobe. Client metadata is an uploader-provided hint, not a content-integrity guarantee. The browser reader does not enumerate embedded subtitles; FFprobe still does on the fallback path.

Optional environment settings (also in `apps/server/.env.development.example`):

| Setting | Default | Notes |
| --- | --- | --- |
| `UPLOAD_INACTIVITY_HOURS` | `72` | 1..2160; incomplete transfer inactivity. |
| `UPLOAD_WORKER_CONCURRENCY` | `2` | 1..8; finalization workers, not browser transfer concurrency. |
| `UPLOAD_DISPATCH_SECONDS` | `5` | 1..300; reconciliation interval. |
| `UPLOAD_LOCK_TIMEOUT_SECONDS` | `7200` | 7200..14400; bounded long-operation lock. |
| `UPLOAD_B2_FULL_VERIFICATION` | `false` | Opt in to re-reading complete B2 objects for independent SHA-256 verification. |
| `UPLOAD_QUEUE_SCHEMA` | `upload_jobs` | Dedicated non-system schema; do not point at application tables. |

For S3-compatible storage, configure bucket CORS for the **actual web origin** and PUT requests (plus GET/HEAD for playback). Allow the request's `Content-Type`; exposing `ETag` is also recommended. A private bucket remains private: signed URLs do not require making it public. API CORS also permits `X-Upload-Checksum`. Browser uploads to signed URLs carry **no API Authorization header**.

- **AWS S3:** SHA-256 is bound into multipart signing and checked against ListParts; ETags alone are not trusted as SHA-256.
- **Backblaze B2:** its S3 multipart API exposes ETags but does not provide the same AWS additional-checksum contract. B2 uploads omit AWS-specific checksum headers. The default path confirms part sizes and ETags against the provider manifest before completion, then checks that the completed object belongs to the session and has the expected size using HEAD. It does not independently re-read and hash stored bytes; an ETag is not SHA-256. Legacy sessions retain their previous recovery behavior.

**Opt-in full B2 verification:** this integrity check reads the completed object in one streaming GET before publication. The worker hashes each manifest part as bytes arrive. For a 503 or a transient stream failure, it retries up to three times with backoff and jitter, requesting only the remaining bytes from the first unverified part and pinning the ETag with `If-Match`. Without an ETag it restarts from byte zero. Repeatedly failing jobs start verification from byte zero again; checkpoints are in memory for the current processing attempt. The 120-second deadline applies to idle reads, not total download time. This adds worker time, provider requests and B2-to-worker transfer, subject to the bucket's pricing. It is not a browser re-upload. Do not remove verification or equate an ETag with SHA-256 to avoid this read.

When opt-in full verification runs and browser metadata is unavailable, the worker also stages those same bytes in a private temporary file for local FFprobe, without another media download, whenever disk space permits. It uses a per-worker 8 GiB reservation budget and leaves at least 256 MiB of free filesystem space at reservation time. If there is not enough capacity or staging fails, verification still runs and inspection falls back to the signed URL. Temporary files are removed on success, failure, and cancellation; never use staging as persistent storage.

Real provider compatibility, CORS and cost must be checked against the deployed bucket; automated tests use a B2/S3 provider double, not paid cloud resources. If a B2 upload still fails immediately, capture the failed PUT's HTTP status/B2 error code or browser CORS message. Do not share signed URL query strings, tokens or application keys.

Monitor `docker compose -f compose.dev.yaml logs -f worker` and the upload center. If jobs stay QUEUED, check worker availability, migration status and dedicated-schema permissions. If the center reports a generic processing failure, search the worker logs for `Upload processing failed` and the upload session UUID. `stage` identifies where processing stopped (`prepare`, `finalize`, `verify`, `inspect`, or `publish`); `reason` gives a fixed diagnostic code where available. B2 verification failures also include the part number, read phase (`request`, `headers`, or `body`), bytes received and bytes expected for the part, and a sanitized B2 request ID when available. FFprobe failures report a fixed diagnostic code (such as `PROBE_BINARY_MISSING`, `PROBE_HTTP_503`, `PROBE_READ_FAILED`, or `PROBE_TIMEOUT`). These entries omit filenames, object keys, signed URLs, raw stderr and credentials. Reuse the existing upload with **Retry** instead of deleting it while investigating.

## Verification

All DB verification used a separate disposable PostgreSQL 18 container, never the application database. Apply Prisma migrations only to that explicitly chosen test database before opt-in tests:

```sh
# Set UPLOADS_TEST_DATABASE_URL to the disposable local database first.
DATABASE_URL="$UPLOADS_TEST_DATABASE_URL" pnpm --filter server exec prisma migrate deploy
pnpm --filter server exec prisma generate
UPLOADS_TEST_DATABASE_URL="$UPLOADS_TEST_DATABASE_URL" pnpm --filter server test:uploads
node --test apps/web/tests/*.test.mjs
pnpm --filter server build
pnpm --filter server lint
pnpm --filter web build
pnpm --filter web lint
```

The suite covers local streaming/atomic publication, S3 ACK/manifest reconciliation, cancellation and READY safety, actual pg-boss dispatch, B2 lightweight HEAD validation and opt-in full SHA-256 verification, and an HTTP test using real authentication/PostgreSQL/ffmpeg/ffprobe. The HTTP test also checks idempotency, ownership, role restrictions, and history filtering and pagination.

Web Node tests cover global lifetime, resumability, every retained chunk's digest, atomic batches, account/server isolation, cancellation races, durable pre-session cancellation, cross-tab storage and terminal-history bounds. Browser tests MUST use `playwright-cli` (see root `AGENTS.md`):

```sh
pnpm --filter web dev --host 127.0.0.1 --port 5194
# Separate terminal; fixture defaults to this local test URL:
playwright-cli -s=upload-queue open http://127.0.0.1:5194/ --mobile
playwright-cli -s=upload-queue run-code --filename=apps/web/tests/uploads-queue.playwright.txt
playwright-cli -s=upload-queue close
```

This fixture mounts the actual app with mocked HTTP. It covers navigation during upload, recovery after a failed request and reload without retransmitting confirmed chunks, file-free finalization, signed S3 uploads without API credentials, cross-tab coordination and cancellation, and logout. It also runs the real browser worker with a synthetic 16×16 black MP4 with silent AAC audio and checks the fallback when the file cannot be parsed. It verifies history search, filtering, pagination, and managing a failed upload, then checks that the queue and history do not overflow the page at 320/375/1280 px in es/en/pt. This does not replace testing a real S3-compatible bucket or browser/OS background-tab restrictions.
