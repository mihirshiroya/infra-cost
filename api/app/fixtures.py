from pathlib import Path
import json
from datetime import datetime
from app.domain.models import Rate

root = (
    Path("/fixtures")
    if Path("/fixtures").exists()
    else Path(__file__).resolve().parents[2] / "fixtures/april"
)


def load(name):
    return json.loads((root / f"{name}.json").read_bytes())


scenario = load("scenario")
today = datetime.fromisoformat(scenario["date"]).date()
table = load("rates")
rates = [Rate.model_validate(row) for row in table["rates"]]
