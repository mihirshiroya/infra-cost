import sqlite3
import pytest
from app.db.repo import migrate, connect


def test_schema(tmp_path, monkeypatch):
    monkeypatch.setenv("INFRA_DB", str(tmp_path / "test.db"))
    migrate()
    value = "0.123456789012345678901"
    with connect() as db:
        db.execute("update budgets set amount=?", (value,))
    migrate()
    with connect() as db:
        assert db.execute("select amount from budgets").fetchone()[0] == value
        db.execute("insert into scans values(1,1,1,'date','time')")
        sql = (
            "insert into resources values(1,?,'aws','demo','us','disk','id',null,'{}')"
        )
        db.execute(sql, ("a",))
        with pytest.raises(sqlite3.IntegrityError):
            db.execute(sql, ("b",))
        for table in ("daily_usage", "daily_costs"):
            query = f"insert into {table} values(1,?,'date','1')"
            with pytest.raises(sqlite3.IntegrityError):
                db.execute(query, ("b",))
            db.execute(query, ("a",))
            with pytest.raises(sqlite3.IntegrityError):
                db.execute(query, ("a",))


def test_group_and_trend(tmp_path, monkeypatch):
    from app.services.scan import publish
    from app.services.report import report
    from app.seed.writer import snapshots

    monkeypatch.setenv("INFRA_DB", str(tmp_path / "group.db"))
    migrate()
    with connect() as db:
        publish(db, snapshots())
        summary = report(db)[1]["summary"]
        assert summary["trend"][-1]["cumulative"] == "132.50"
        assert summary["groups"]["team"]["Labs"]["spent"] == "37.50"
        assert summary["groups"]["type"]["disk"]["count"] == 2
        assert (
            report(db, provider="aws")[1]["summary"]["groups"]["provider"]["aws"][
                "share"
            ]
            == "100.0"
        )
