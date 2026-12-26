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
