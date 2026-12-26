.PHONY: up seed test reset down
up reset down:
	@echo "not implemented" >&2
	@exit 1

test:
	cd api && ../.venv/bin/python -m pytest
	cd web && npm run build

seed:
	docker compose run --rm -e VARIANT api python -m app.seed.writer
