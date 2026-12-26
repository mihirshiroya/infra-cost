#!/bin/sh
set -eu
# A unique project keeps the user's demo data and published port untouched.
export COMPOSE_PROJECT_NAME="infra-check-$$"
export COMPOSE_FILE="${COMPOSE_FILE:-compose.yaml}:compose.test.yaml"
dc() { docker compose "$@"; }
if [ "${OFFLINE:-0}" != 1 ]; then
    dc build
    dc pull floci floci-az
fi
trap 'dc down -t 2 -v' EXIT
dc up --pull never --no-build --wait -d api web
for service in web api floci floci-az; do
    container=$(dc ps -q "$service")
    for network in $(docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}} {{end}}' "$container"); do
        test "$(docker network inspect --format '{{.Internal}}' "$network")" = true
    done
done
api_check() { dc exec -T api python -m "$@"; }
api_check pytest -q
dc exec -T api ruff check app tests
api_check app.seed.smoke
api_check tests.integration.seed_check
sh api/tests/integration/scan.sh
api_check tests.integration.http_check
make seed
api_check tests.integration.demo baseline
make seed VARIANT=dev-cpu12
api_check tests.integration.demo variant
dc up --no-deps --no-build --pull never --exit-code-from browser browser
make reset
