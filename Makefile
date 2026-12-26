.PHONY: up seed test reset down
up:
	docker compose up -d --build --wait api web

seed:
	docker compose exec -T -e VARIANT api python -m app.seed.writer

test:
	sh e2e/release.sh

reset:
	docker compose exec -T api python -c 'from tests.integration.client import call; print(call("demo/reset", {"confirm":"RESET"}))'

down:
	docker compose down
