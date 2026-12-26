import sys
import pytest
from app.db.repo import migrate, connect
from app.services.scan import scan, Failed, Busy, lock
from app.seed.writer import seed, snapshots
from app.seed.smoke import upload
from app.config import s3, blob

migrate()


def state():
    with connect() as db:
        return tuple(
            tuple(row)
            for row in db.execute("select * from resources order by scan_id,key")
        )


phase = sys.argv[1]
if phase == "start":
    seed()
    with lock, pytest.raises(Busy):
        scan()
    scan()
    assert len(state()) == 6
elif phase == "failure":
    before = state()
    with pytest.raises(Failed):
        scan()
    assert len(before) == 6 and state() == before
    with connect() as db:
        assert db.execute(
            "select error from scan_attempts order by id desc"
        ).fetchone()[0]
elif phase == "recover":
    seed()
    scan()
    before = state()
    assert len(before) == 12
    a, b = snapshots()
    b.revision += 1
    upload(
        s3(),
        blob(),
        "snapshot.json",
        a.model_dump_json().encode(),
        b.model_dump_json().encode(),
    )
    with pytest.raises(Failed, match="revision"):
        scan()
    assert state() == before
    seed()
print(phase, "passed")
