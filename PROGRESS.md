# Progress

Rules: tick [x] only after the check passed. Tick a step's GATE last, then add evidence. Status of a step is COMPLETE
only when every box in it is ticked.

## Step 1: Repository scaffold and tooling
- [x] 1.1 Create the layout in docs/IMPLEMENTATION_PLAN.md
- [x] 1.2 Python project with pinned requirements, ruff, pytest
- [x] 1.3 Vite React TypeScript app, pinned lockfile, strict mode
- [x] 1.4 Makefile targets up seed test reset down (stubs exit non-zero with "not implemented", except test)
- [x] 1.5 .gitignore, .dockerignore, git init
- [x] GATE 1 passed
Evidence: 2026-12-26 | make test | 1 pytest passed, TypeScript and Vite build passed | step 01: scaffold InfraCost and pin tooling (c95c66c)

## Step 2: Local boundary (network and endpoint guard)
- [x] 2.1 compose.yaml with floci, floci-az, api, web
- [x] 2.2 Internal network; only web on edge; publish loopback :3000
- [x] 2.3 Endpoint guard with exact allow-list
- [x] 2.4 Dummy credentials and settings
- [x] 2.5 Client timeouts, retries, no redirects
- [x] GATE 2 passed
Evidence: 2026-12-26 · docker compose config -q and python -m pytest (10 tests) passed · step 02: isolate emulator networks and validate SDK endpoints (ba6ec04)

## Step 3: Emulator connectivity and image pinning
- [x] 3.1 Confirm ports, env vars, Azure account path from current quickstarts
- [x] 3.2 Smoke script writes and reads both emulators
- [x] 3.3 SDK readiness retry with deadline
- [x] 3.4 Pin both images by digest (image@sha256:...)
- [x] GATE 3 passed
Evidence: 2026-12-26 · compose down -v, up and python -m app.seed.smoke passed · step 03: pin Floci images and verify storage round trips (1eb369c)

## Step 4: Domain models and money
- [x] 4.1 Pydantic snapshot and resource models
- [x] 4.2 Input validation, nulls preserved
- [x] 4.3 Decimal money helper
- [x] 4.4 Resource identity and resource_key
- [x] GATE 4 passed
Evidence: 2026-12-26 · python -m pytest (17 tests) passed · step 04: validate snapshot telemetry and decimal amounts (151f93e)

## Step 5: Fixtures and seeder
- [x] 5.1 scenario.json
- [x] 5.2 rates.json
- [x] 5.3 Six resources, April 1-15 fixtures
- [x] 5.4 make seed uploads both snapshots (no DB writes)
- [x] 5.5 Seed variant dev-cpu12
- [x] GATE 5 passed
Evidence: 2026-12-26 · pytest and Compose tests.integration.seed_check passed · step 05: seed deterministic AWS and Azure April snapshots (607f7ee)

## Step 6: Pricing engine (pure functions)
- [x] 6.1 Compute day = hours x hourly rate
- [x] 6.2 Disk day = GB x monthly rate / days in month
- [x] 6.3 Month-to-date over completed UTC days only; sum unrounded
- [x] 6.4 Projection = MTD x days in month / completed days
- [x] 6.5 Unknown rate = Unpriced; missing hours/GB = incomplete
- [x] 6.6 Per-resource cost breakdown
- [x] GATE 6 passed
Evidence: 2026-12-26 · python -m pytest (21 tests) passed · step 06: calculate unrounded daily charges and projections (6fd160c)

## Step 7: Waste detection and preview
- [x] 7.1 Idle rule, checked per day
- [x] 7.2 Unattached disk rule
- [x] 7.3 Outcomes: flagged, healthy, insufficient data
- [x] 7.4 Finding fields, savings, checklists
- [x] 7.5 Server-side preview
- [x] GATE 7 passed
Evidence: 2026-12-26 · 27 pytest checks and repeat seed_check passed · step 07: correct disk attachment fixtures and evaluate seven-day savings (4130280)

## Step 8: Budget rules (pure)
- [x] 8.1 Status precedence
- [x] 8.2 Scopes global, aws, azure; one positive limit each
- [x] 8.3 Alert transition function
- [x] 8.4 Alerts are per budget per UTC month; new month starts fresh (inject a test clock)
- [x] GATE 8 passed
Evidence: 2026-12-26 · python -m pytest (29 tests) passed · step 08: evaluate scoped budgets and monthly alert transitions (0f24be0)

## Step 9: Database and repository
- [x] 9.1 Numbered SQL migrations
- [x] 9.2 Resources unique on (scan_id, provider, scope, region, type, native_id); daily rows unique on
resource + date
- [x] 9.3 budgets and alerts (with acknowledgement) live outside scan data
- [x] 9.4 Money columns TEXT. Foreign keys on
- [x] 9.5 Default budget inserted only when the database is first initialised
- [x] GATE 9 passed
Evidence: 2026-12-26 · python -m pytest (30 tests) passed · step 09: persist scans and budgets with transactional SQLite migrations (578e5f7)

## Step 10: Ingestion and scan pipeline
- [x] 10.1 S3 and Blob readers returning the same Snapshot type, with bounded timeouts
- [x] 10.2 Reject different revisions/scenarios, malformed JSON, duplicate identities
- [x] 10.3 One scan lock (second request gets 409)
- [x] 10.4 Fetch both -> validate -> calculate -> evaluate budgets -> publish in ONE transaction
- [x] 10.5 Failure handling keeps last good scan
- [x] GATE 10 passed
Evidence: 2026-12-26 · sh api/tests/integration/scan.sh (initial, outage, recovery and revision) passed · step 10: publish validated dual-provider scans atomically (ddfe93b)

## Step 11: API
- [x] 11.1 Every report returns scan_id, complete, stale, simulated_date, last_success_at, provider status
- [x] 11.2 Detail and preview accept scan_id so reports are never mixed
- [x] 11.3 Filters q, provider, team, type, state apply to summary and resources alike
- [x] 11.4 No-data response on first-run failure
- [x] 11.5 Budget PUT validates positive decimal string, then re-evaluates alerts
- [x] 11.6 Reset calls the seeder module and clears only InfraCost data
- [x] GATE 11 passed
Evidence: 2026-12-26 · pytest and python -m tests.integration.http_check passed · step 11: serve consistent reports, budget edits and confirmed resets (0a450b4)

## Step 12: UI shell, Overview and Inventory
- [x] 12.1 Typed API client; money stays strings
- [x] 12.2 Simulation banner and simulated date
- [x] 12.3 Overview screen
- [x] 12.4 Inventory screen with search and filters
- [x] 12.5 Row detail with formula and evidence
- [x] GATE 12 passed
Evidence: 2026-12-26 · Playwright inventory and overview passed · step 12: build cost overview, trend and searchable inventory (c677078)

## Step 13: UI Savings, Budgets and states
- [x] 13.1 Savings screen
- [x] 13.2 Insufficient data shown separately from healthy
- [x] 13.3 Budgets screen and acknowledgement
- [x] 13.4 Loading, empty, stale, incomplete, Unpriced, Pending, first-run error, retry
- [x] 13.5 Reset button with in-page confirmation
- [x] GATE 13 passed
Evidence: 2026-12-26 · Playwright (2 browser workflows) passed · step 13: preview recommendations and manage acknowledged budget alerts (5b5bc27)

## Step 14: Packaging, end-to-end and release
- [x] 14.1 Finish make up seed test reset down
- [x] 14.2 README: versions and digests, first-time downloads, offline run, troubleshooting, limits
- [x] 14.3 Automated six-part demo script in CI
- [x] 14.4 Offline runtime check
- [x] 14.5 Two resets give identical reports (ignore scan ids and wall-clock timestamps)
- [x] GATE 14 passed
Evidence: 2026-12-26 · fresh clone make test and OFFLINE=1 make test passed (30 pytest, storage, outage, HTTP, demo, two resets, 2 Playwright) · step 14: package local demo and exercise isolated release checks

Release
- [x] All 14 gates ticked and re-run together on a fresh clone

Blockers and decisions log
Offline validation used internal Docker networks for all services and the browser, with builds and pulls disabled. The shared host remained online.
