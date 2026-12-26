# InfraCost

Local, simulated AWS and Azure cost dashboard. Step 1 provides the application shell only.

Use Python 3.12 with uv and Node 24 with npm. From the repository root run

```sh
uv venv --python 3.12 .venv
uv pip sync api/requirements.txt
(cd web && npm ci)
make test
.venv/bin/ruff check api
```

Start each service in a separate terminal from the root.

```sh
.venv/bin/uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8000
(cd web && npm run dev -- --host 127.0.0.1 --port 3000 --strictPort)
```

Check the API metadata at /openapi.json on port 8000 and the simulation shell on port 3000.
The Compose lifecycle targets are placeholders. See [progress](PROGRESS.md) for remaining gates.

## Local emulators

The [Floci quickstart](https://github.com/floci-io/floci#quick-start) uses HTTP port 4566 with dummy credentials.
The [Floci AZ quickstart](https://github.com/floci-io/floci-az#quick-start) uses port 4577 and path /devstoreaccount1 for Blob storage. Neither requires extra environment variables for these operations.
Compose pins Floci 2.7.0 and Floci AZ 0.20.0 by digest. The API uses Python 3.12.12.
