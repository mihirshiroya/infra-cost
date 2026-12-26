.PHONY: up seed test reset down
up seed reset down:
	@echo "not implemented" >&2
	@exit 1

test:
	cd api && ../.venv/bin/python -m pytest
	cd web && npm run build
