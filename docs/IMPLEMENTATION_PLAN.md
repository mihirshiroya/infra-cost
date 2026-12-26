# Implementation plan

The checklist is in Part 3 and task IDs match. Items marked [Decision] fill a gap in the PRD; change them before building if
you disagree.

Architecture
browser -> 127.0.0.1:3000 web (static UI + /api proxy)
| internal network
api (FastAPI) -> SQLite volume
|
\
floci:4566 (S3)
floci-az:4577/devstoreaccount1 (Blob)

Stack: Python 3.12, FastAPI, Pydantic, boto3, azure-storage-blob, sqlite3, React + TypeScript + Vite + Recharts, pytest,
Playwright, Docker Compose. Pin every version.
infracost/
AGENTS.md PROGRESS.md Makefile compose.yaml README.md
docs/
PRD and this plan
fixtures/april/
aws.json azure.json rates.json scenario.json
api/app/
config.py guard.py main.py
domain/
models, money, pricing, waste, budgets (PURE: no I/O)
ingest/
s3_reader.py blob_reader.py
seed/
writer (the only code that writes to emulators)
db/
migrations/ repo.py
services/
scan.py report.py
routes/
api/tests/{unit,integration}/
web/src/{api,components,screens}/
e2e/

Dependency direction: routes -> services -> domain / db / ingest. domain imports none of them.

## Step 1: Repository scaffold and tooling
Goal: an empty but runnable project with one command per action.

• 1.1 Create the layout above. Keep AGENTS.md, PROGRESS.md, docs/ as supplied.
• 1.2 Python project with pinned requirements, ruff, pytest.
• 1.3 Vite React TypeScript app, pinned lockfile, strict mode.
• 1.4 Makefile targets up seed test reset down (stubs exit non-zero with "not implemented", except test).
• 1.5 .gitignore, .dockerignore, git init.
Gate: make test runs a trivial pytest and npm run build succeeds.
Do not: write business logic yet.

## Step 2: Local boundary (network and endpoint guard)
Goal: the app cannot reach any cloud.

• 2.1 compose.yaml: floci (image floci/floci), floci-az (image floci/floci-az), api, web.
• 2.2 Networks: internal (internal: true) for all four, plus edge for web ONLY. A container attached only to an
internal network cannot publish a port. Publish only 127.0.0.1:3000:3000.

• 2.3 guard.py: exact allow-list http://floci:4566 and http://floci-az:4577/devstoreaccount1. Compare
parsed scheme, host, port and path. Raise BEFORE a client is constructed.

• 2.4 Dummy settings: AWS key/secret test, us-east-1, path-style S3, AWS_EC2_METADATA_DISABLED=true; Azure
account devstoreaccount1, a valid base64 dummy key. Never use default credential discovery.

• 2.5 Clients: short connect/read timeouts, limited retries, redirects disabled.
Gate: unit tests reject a public hostname, a look-alike (floci.example.com), https, a wrong port and a missing account
path, with no network call made.
Do not: use localhost between containers; mount the Docker socket.

## Step 3: Emulator connectivity and image pinning
Goal: prove both emulators work with the real SDKs.

• 3.1 Read the current Floci and Floci AZ quickstarts. Confirm ports, env vars and Azure account path.
• 3.2 Smoke script: create infracost-demo bucket/container, write, read, compare bytes.
• 3.3 Readiness: retry through the SDK with a deadline. Do not assume the images contain curl.
• 3.4 Pin both images by digest (image@sha256:...). Record versions in README.
Gate: smoke script passes from inside the Compose network after down -v then up.
Note: the Azure endpoint must include /devstoreaccount1, or requests are misrouted. If an emulator behaves differently
from this plan, record it and ask.

## Step 4: Domain models and money
• 4.1 Pydantic models: Snapshot {scenario, revision, provider, resources[]}; Resource {id, name,
scope, region, type: compute|disk, sku, team, state, attached?, days[]}. Compute day: date,
hours, cpu_pct|null, network_mb|null. Disk day: date, provisioned_gb,
unattached_all_day|null.

• 4.2 Validation: unique dates, 0 <= hours <= 24, 0 <= CPU <= 100, no negatives, known units. hours or
provisioned_gb may be null (makes cost incomplete, not invalid).

• 4.3 Money helper: parse from string, reject float input, format to 2 places.
• 4.4 Identity: (provider, scope, region, type, id). [Decision] resource_key = SHA-256 of that tuple.
Gate: tests for every validation rule, null preservation and float rejection.

## Step 5: Fixtures and seeder
• 5.1 scenario.json: date, scenario id, version, default budget (global 250.00).
• 5.2 rates.json: decimal strings keyed by provider, region, type, SKU, unit. Distinct SKUs where prices differ. Azure
region eastus, AWS us-east-1.

• 5.3 Six resources x April 1-15 from the PRD table. All telemetry explicit per day.
Name

Provider

Type

Team

CPU / MB / state

Rate

AWS web

aws

compute

Core

42 / 800 / running

0.10 hour

AWS dev

aws

compute

Labs

2 / 20 / running

0.05 hour

AWS data

aws

disk 100 GB

Core

attached

0.10 GB-month

Azure API

azure

compute

Core

30 / 500 / running

0.15 hour

Azure worker

azure

compute

Labs

3 / 400 / running

0.05 hour

Azure archive

azure

disk 50 GB

Labs

detached all days

0.06 GB-month

• 5.4 make seed: uploads one snapshot.json per provider, same scenario id and revision. Rates stay local. Never
touches the database.

• 5.5 [Decision] make seed VARIANT=dev-cpu12 applies an in-memory override (AWS dev CPU 12 on April 15) and
bumps both revisions. Fixture files are never edited, so reset stays reliable.
Gate: seeding twice gives byte-identical snapshots; 6 resources, 90 daily records.

## Step 6: Pricing engine (pure functions)
• 6.1 Compute day = hours x hourly rate. Stopped/deallocated = 0 hours = 0 cost.
• 6.2 Disk day = GB x monthly rate / days in month. Detached disks still cost.
• 6.3 Month-to-date over completed UTC days only; sum unrounded.
• 6.4 Projection = MTD x days in month / completed days. Zero completed days = Pending (not 0).
• 6.5 Unknown rate = Unpriced; missing hours/GB = incomplete. Both mark resource, provider and global totals
incomplete. Missing CPU/network does NOT affect cost.

• 6.6 Return breakdown per resource: quantity, unit, rate, formula text.
Gate: 59.00 / 73.50 / 132.50 / 265.00, plus tests for zero hours, no elapsed days, leap February, unknown SKU, detached
disk, and an unrounded-sum case.

## Step 7: Waste detection and preview

Evaluate EACH of the last seven consecutive UTC dates (April 9-15). These are per-day tests, not seven-day averages.
An average would keep AWS dev flagged in the CPU=12 demo (mean 3.4%).

• 7.1 Idle: running now, and every day has hours = 24 AND cpu < 5 AND network < 100.
• 7.2 Unattached disk: unattached all day on all seven AND still detached now.
• 7.3 Three outcomes: flagged, healthy, insufficient_data (any required sample/date missing).
[Decision] a present sample that already fails the rule gives healthy, even if others are missing.

• 7.4 Finding fields: rule id, resource key, evidence, missing fields, action, risk, savings. Idle savings = 720 x hourly rate.
Disk savings = one month of disk cost. Action text says to verify ownership, jobs, standby (compute) or backups,
ownership, retention (disk).

• 7.5 Preview: server de-duplicates selected ids, rejects unknown ones, never counts two savings for one resource,
requires a complete priced baseline. Result = projected - savings. Changes nothing.
Gate: only AWS dev and Azure archive flagged; 39.00 savings, 226.00 preview. Tests: six-day history, CPU exactly 5,
network exactly 100, one-day spike, missing CPU sample, reattached disk, duplicate selection.

## Step 8: Budget rules (pure)
• 8.1 Status, first match wins: spent >= limit Exceeded; projected > limit Forecast over; spent >= 80% of limit
Warning; else On track.

• 8.2 Scopes global, aws, azure; one positive limit each.
• 8.3 Alert transition function: same status = update in place (keep acknowledgement); changed = resolve and open new;
On track = resolve, open none; incomplete totals = no change.

• 8.4 Alerts are per budget per UTC month; new month starts fresh (inject a test clock).
Gate: limits 250 / 130 / 300 give Forecast over / Exceeded / On track; spent 80, projected 95, limit 100 gives Warning;
re-evaluating creates no duplicate; month rollover test passes.

## Step 9: Database and repository
• 9.1 Numbered SQL migrations: scans, resources, daily_usage, daily_costs, findings, budgets,
alerts, plus scan_attempts for failures.

• 9.2 Resources unique on (scan_id, provider, scope, region, type, native_id); daily rows unique on
resource + date. Scans store revision, rate version, simulated date.

• 9.3 budgets and alerts (with acknowledgement) live outside scan data.
• 9.4 Money columns TEXT. Foreign keys on. Aggregate in Python.
• 9.5 Default budget inserted only when the database is first initialised.
Gate: migrate an empty DB twice safely; uniqueness tests; decimal round trip is exact.

## Step 10: Ingestion and scan pipeline
• 10.1 S3 and Blob readers returning the same Snapshot type, with bounded timeouts.
• 10.2 Reject different revisions/scenarios, malformed JSON, duplicate identities.
• 10.3 One scan lock (second request gets 409).
• 10.4 Fetch both -> validate -> calculate -> evaluate budgets -> publish in ONE transaction.
• 10.5 On any failure: record attempt with per-provider status; keep the last good scan untouched.
Gate: integration tests: good scan; stop floci-az and rescan (nothing partial published, previous report intact); restart and
succeed; mismatched revision rejected.

## Step 11: API
Endpoint (under /api)

Purpose

POST /scans

run scan

GET /summary

totals, daily trend, provider split, status

GET /resources, /resources/{key}

inventory, cost breakdown

GET /findings, POST /preview

evidence, what-if

GET /budgets, PUT /budgets/{scope}

limits

Endpoint (under /api)

Purpose

GET /alerts, POST /alerts/{id}/ack

alerts

POST /demo/reset

[Decision] needs {"confirm":"RESET"}

• 11.1 Every report returns scan_id, complete, stale, simulated_date, last_success_at, provider status.
• 11.2 Detail and preview accept scan_id so reports are never mixed.
• 11.3 Filters q, provider, team, type, state apply to summary and resources alike. Server does all sums. They
never touch budgets or alerts.

• 11.4 No successful scan yet: state: "no_data" plus the error, with null totals (never "0.00").
• 11.5 Budget PUT validates positive decimal string, then re-evaluates alerts.
• 11.6 Reset calls the seeder module and clears only InfraCost data. It is separate from the scan path.
Gate: API tests for each endpoint, filter combinations (AWS + disk = 1 row), stale and first-run cases.

## Step 12: UI shell, Overview and Inventory
• 12.1 Typed API client; money stays strings. No CDN fonts, scripts or images.
• 12.2 Persistent banner: Simulation · USD · No live billing + simulated date.
• 12.3 Overview: scan button, status, MTD and projected totals, daily chart, provider split. (Converting strings to numbers
for chart drawing only is allowed.)

• 12.4 Inventory: all nine PRD fields (name, ID, provider, region, team, size, state, cost, source), search, combined filters,
clear filters.

• 12.5 Row detail: quantity, unit, rate, formula, 7-day evidence.
Gate: Playwright: scan shows 6 rows and 132.50; AWS + disk shows 1; clear shows 6.

## Step 13: UI Savings, Budgets and states
• 13.1 Savings: ranked by monthly saving, evidence, risk, checklist, selection, server preview.
• 13.2 Insufficient data shown separately from healthy.
• 13.3 Budgets: create/edit per scope, status text label (not colour alone), acknowledge.
• 13.4 Loading, empty, stale, incomplete, Unpriced, Pending, first-run error, retry.
• 13.5 Reset button with in-page confirmation.
Gate: Playwright walks the PRD workflow; acknowledgement survives reload and rescan; filtering inventory does not
change global alerts.

## Step 14: Packaging, end-to-end and release
• 14.1 Finish make up seed test reset down. Tests run inside Compose (the emulators are not on the host).
• 14.2 README: versions and digests, first-time downloads, offline run, troubleshooting, limits.
• 14.3 Automated demo script, also run in CI:
1. seed, scan: 6 resources, 132.50 spent
2. 15.00 forecast overrun; filter Labs; Azure worker excluded (network 400 MB)
3. select AWS dev + archive: 39.00, 226.00
4. budget 300: alert resolves, cost unchanged
5. make seed VARIANT=dev-cpu12, rescan: only 3.00 savings, budget still 300
6. reset, rescan: matches baseline
• 14.4 Offline check: disconnect the host from the internet after images are built; repeat.
• 14.5 Two resets give identical reports (ignore scan ids and wall-clock timestamps).
Gate: all of the above, plus every PRD acceptance test mapped to a named test in README.

PRD coverage
PRD area

Steps

Inventory

5, 11, 12

PRD area

Steps

Cost

6, 11, 12

Waste

7, 13

Budgets

8, 9, 13

Recommendations

7, 13

Reliability

10, 11, 13, 14
