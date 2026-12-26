#!/bin/sh
set -eu
check_phase() {
 docker compose run --no-deps --rm -e INFRA_DB=/data/check.db api python -m tests.integration.scan_check "$1"
}
check_phase start
trap 'docker compose start floci-az' EXIT
docker compose stop -t 2 floci-az
check_phase failure
docker compose start floci-az
trap - EXIT
check_phase recover
