# External offload runner

This is the operator guide for moving GitHub topic discovery and bulk plugin
scans off the production Cloudflare Worker. The Worker keeps its existing
crons, Queue consumers, `POST /api/submit`, and public routes. The Linux box
does the GitHub-heavy work and writes compact results through authenticated
internal ingest endpoints.

The ~21k discovery backlog should be cleared over weeks, not in one spike.
Daily metrics already consume a large share of the 1M D1 writes/month
guardrail, so the runner defaults are intentionally small.

## Production ingest API

All routes live under `/api/internal/ingest/*` and require the existing
`x-internal-secret` header.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/revision` | Current `SCANNER_VERSION`, `buildScanRevision()` value, and compatibility baseline |
| `GET` | `/pending?limit=` | Bounded list of repositories that still need a scan (max 50) |
| `POST` | `/discovery` | Upsert at most 50 discovered repositories. Scans are **not** enqueued unless `enqueue: true` |
| `POST` | `/scan` | Persist one completed off-box scan through the Worker write path |

`POST /scan` is idempotent for `(repository_id, commit_sha, scanner_version)`
and rejects scanner-revision mismatches and stale SHAs with `409`.

## Runner defaults

| Flag | Default | Notes |
| --- | --- | --- |
| `--mode` | `both` | `discovery`, `scan`, or `both` |
| `--batch-size` | `25` | Hard max 50, matching the Worker |
| `--daily-cap` | `200` | Counts discovery ingests and scan ingests per UTC day; hard max 500 |
| `--delay-ms` | `1500` | Search calls also wait at least 2200ms |
| `--concurrency` | `1` | Hard max 2 |
| `--state-file` | `.offload-state.json` | Local checkpoint; gitignored |
| `--dry-run` | off | Talks to GitHub, does not write to the Worker |

`--mode both` counts a discovered repository and its later scan as two units
against the daily cap. That keeps D1 writes gentle while the backlog drains.

## Required environment

```bash
export OFFLOAD_GITHUB_TOKEN=...   # preferred; falls back to GITHUB_TOKEN
export MARKET_BASE_URL=https://dsh-plugin.market
export INTERNAL_API_SECRET=...    # not required for --dry-run
```

Never commit these values.

## Low-priority cron example

Run on the Linux box without competing with the normal bot workload:

```bash
# /etc/cron.d/dsh-plugin-offload
15 4 * * * botuser cd /opt/dsh-plugin-market && nice -n 19 ionice -c 3 /usr/bin/npm run offload -- --mode both --batch-size 25 --daily-cap 200 --delay-ms 1500 --concurrency 1 --state-file /var/lib/dsh-plugin-market/offload-state.json >> /var/log/dsh-plugin-offload.log 2>&1
```

Start with `--dry-run` for one cycle, confirm GitHub usage, then enable writes.
Raise `--daily-cap` only after checking account-wide D1 usage.

## Suggested rollout

1. Deploy the Worker ingest endpoints. Existing production behavior stays intact.
2. Dry-run discovery on the Linux box and inspect the checkpoint file.
3. Enable `--mode discovery` with the default daily cap.
4. After repositories appear in `/pending`, enable `--mode scan` or `--mode both`.
5. Leave Worker discovery/rescan crons running; they remain the safety net.
