from tests.integration.client import call
from app.seed.smoke import upload
from app.config import s3, blob
from app.seed.writer import seed, snapshots


def fail():
    upload(s3(), blob(), "snapshot.json", b"invalid", b"invalid")
    call("scans", {}, 503)
    return call("summary")


call("demo/reset", {}, 422)
call("demo/reset", {"confirm": "RESET"})
first = fail()
assert (
    first["error"] and first["state"] == "no_data" and first["summary"]["spent"] is None
)
seed()
sid = call("scans", {})["scan_id"]
assert call("summary")["summary"]["spent"] == "132.50"
query = "?provider=aws&type=disk&team=Core&state=attached&q=aws-data"
items = call("resources" + query)["resources"]
assert len(items) == 1 and call("summary" + query)["summary"]["spent"] == "5.00"
path = "resources/" + items[0]["key"] + "?scan_id=" + str(sid)
assert call(path)["resource"]["cost"] == "5.00"
keys = [f["key"] for f in call("findings")["findings"] if f["outcome"] == "flagged"]
assert call("preview", dict(keys=keys, scan_id=sid))["estimate"] == "226.00"
assert call("budgets")["budgets"][0]["overrun"] == "15.00"
alert = call("alerts")["alerts"][0]
call(f"alerts/{alert['id']}/ack", {})
call("scans", {})
call(path, expected=409)
assert [a["acknowledged"] for a in call("alerts")["alerts"]] == [1]
call("budgets/global", dict(amount="0"), 422)
call("budgets/global", dict(amount="300"))
assert not call("alerts")["alerts"]
last = fail()
assert last["stale"] and last["summary"]["spent"] == "132.50"
call("demo/reset", {"confirm": "RESET"})

a, b = snapshots()
a.resources[1].days[-1].cpu_pct = None
b.resources[0].sku = "unlisted"
upload(
    s3(),
    blob(),
    "snapshot.json",
    a.model_dump_json().encode(),
    b.model_dump_json().encode(),
)
sid = call("scans", {})["scan_id"]
assert not call("summary")["complete"]
assert call("summary")["summary"]["split"]["azure"]["spent"] is None
assert any(r["status"] == "Unpriced" for r in call("resources")["resources"])
assert any(
    f["name"] == "AWS dev" and f["outcome"] == "insufficient_data"
    for f in call("findings")["findings"]
)
call("preview", dict(scan_id=sid, keys=[]), 422)
call("demo/reset", {"confirm": "RESET"})
print("HTTP checks passed")
