from decimal import Decimal
import os
from app.config import s3, blob
from app.domain.models import Snapshot
from app.fixtures import load
from app.seed.smoke import upload


def snapshots(variant=""):
    if variant not in ("", "dev-cpu12"):
        raise ValueError("Unknown variant")
    pair = [Snapshot.model_validate(load(p)) for p in ("aws", "azure")]
    if variant:
        for snapshot in pair:
            snapshot.revision += 1
        dev = next(r for r in pair[0].resources if r.id == "aws-dev")
        dev.days[-1].cpu_pct = Decimal(12)
    return pair


def seed(variant=""):
    upload(
        s3(),
        blob(),
        "snapshot.json",
        *(s.model_dump_json().encode() for s in snapshots(variant)),
    )


if __name__ == "__main__":
    seed(os.getenv("VARIANT", ""))
