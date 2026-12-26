import os
from pathlib import Path
import sqlite3
from contextlib import contextmanager
from app.fixtures import scenario


@contextmanager
def connect():
    db = sqlite3.connect(os.getenv("INFRA_DB", "infra.db"))
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def migrate():
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        version = db.execute("pragma user_version").fetchone()[0]
        for path in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
            number = int(path.stem)
            if number <= version:
                continue
            for statement in path.read_text().split(";"):
                if statement.strip():
                    db.execute(statement)
            if number == 1:
                default_budget(db)
            db.execute(f"pragma user_version={number}")


def default_budget(db):
    db.execute(
        "INSERT INTO budgets(scope,amount) VALUES('global',?)", (scenario["budget"],)
    )
