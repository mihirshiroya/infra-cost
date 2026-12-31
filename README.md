# InfraCost

A local simulation of AWS and Azure spend, idle resources and monthly budgets.
The demo clock is April 16, 2026 UTC. All rates and usage are fictional.
The app uses no cloud credentials, discovers no real resources and makes no changes to infrastructure.

## Run

Use Docker with Compose v2.40.3 or compatible, BuildKit and GNU Make.
From this directory run

```sh
make up
make seed
```

Open http://127.0.0.1:3000 and choose **Scan now**. The first build downloads
the pinned images, Python wheels and npm packages. Only web publishes a port.
The API, SQLite data volume and both storage emulators are private.
Use **Inventory** to inspect daily evidence, **Savings** to preview changes
and **Budgets** to edit a limit or acknowledge an alert.

- `make seed VARIANT=dev-cpu12` raises AWS dev CPU on April 15. Scan again to see the effect. Seeding preserves budgets.
- `make reset` restores the fixtures, clears this project's scans and alerts and restores the default limit. Scan again. The in-app confirmed reset also scans.
- `make down` stops the project and retains the database. Run `make seed` after recreating emulator containers.
- `make test` builds and runs a separate disposable Compose project. It stops only the test Azure emulator during failure testing. Test containers have no external network or published ports.

## Acceptance and offline use

The first test build also downloads a Chromium image. After one successful build,
`OFFLINE=1 make test` reuses the local images with pulls and builds disabled.
Both test networks are internal, including the browser network. This tests
runtime isolation without changing host networking. For offline interactive use,
run `docker compose up --no-build --pull never -d --wait api web` and `make seed`.
Rebuild after code changes. Run one build per Docker engine at a time because
the test and demo use the same local image tags.

| Requirement | Check |
|---|---|
| Inventory, repeated scans, combined filters and detail | Playwright `inventory and overview`, `http_check` |
| Cost reconciliation, leap year, missing and unknown rates | `test_reconcile`, `test_leap`, `test_missing`, `http_check` |
| Waste thresholds, missing evidence and reattachment | `test_daily`, `test_findings`, `http_check` |
| Budget precedence, deduplication and acknowledgement | `test_precedence`, `test_transition`, Playwright `review savings and budgets` |
| Recommendations, risk and selection preview | `test_findings`, Playwright `review savings and budgets` |
| First failure, stale retention, outage, recovery and mismatch | `http_check` and `scan_check` |
| Six-part demo, variant and repeatable reset | `e2e/release.sh` runs `tests.integration.demo` and Playwright |

## Troubleshooting

Inspect `docker compose ps` and `docker compose logs api web floci floci-az`.
If the first scan fails, check that both emulators are healthy, seed and retry.
After a later failure, the previous report remains available with a stale warning.
If port 3000 is busy, free that loopback port before startup. On Linux hosts with
a managed TLS root in the system CA bundle, export
`COMPOSE_FILE=compose.yaml:compose.ca.yaml` before building. BuildKit mounts
the host trust bundle only for package installation.

## Versions and boundaries

The [Floci quickstart](https://github.com/floci-io/floci#quick-start) uses
HTTP port 4566 and dummy credentials. The [Floci AZ quickstart](https://github.com/floci-io/floci-az#quick-start)
uses port 4577 and path /devstoreaccount1. Only the seeder writes snapshots.
The simulation excludes taxes, discounts, networking fees and live billing.
Run a single API process. The scan lock is process-local.

| Image | Digest |
|---|---|
| Floci 2.7.0 | `sha256:a1e100040c3930a17ac3cf475a26688bd9c11b87ddfed37a3064259312338687` |
| Floci AZ 0.20.0 | `sha256:8e1a114d6c322691e48880dfb8f52b42b62808d86366b962621f948b0aa637f3` |
| Python 3.12.12 slim | `sha256:f3fa41d74a768c2fce8016b98c191ae8c1bacd8f1152870a3f9f87d350920b7c` |
| Node 24.14.0 Alpine | `sha256:7fddd9ddeae8196abf4a3ef2de34e11f7b1a722119f91f28ddf1e99dcafdf114` |
| Test-only Alpine Chromium 124.0.6367.78 | `sha256:eb3378c1ed0079f94db054a5fe1aaa790a254ec0d6bbc67eda052420d86a179d` |

The test browser runs only against the isolated local web service. Playwright is pinned in `web/package-lock.json`.

## Exploring spend

Use **By provider**, **By team** or **By type** to compare shares of the filtered monthly spend. Select a legend row to inspect the matching inventory and export it as CSV. Switch the trend between daily and cumulative spend. The API computes all monetary totals before rounding. Budget limits and savings stay independent of inventory filters.

The grouping and drill-down workflow draws on [Microsoft Cost Management guidance](https://learn.microsoft.com/azure/cost-management-billing/costs/customize-cost-analysis-views). Inter Variable 5.2.6 and Lucide SVG artwork 0.468.0 are bundled locally. Their licenses are in web/src/assets.
