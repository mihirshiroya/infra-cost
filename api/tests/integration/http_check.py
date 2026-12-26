import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from app.seed.smoke import upload
from app.config import s3, blob
from app.seed.writer import seed


def call(path, data=None, expected=200):
    method = (
        "PUT" if path.startswith("budgets/") else "POST" if data is not None else "GET"
    )
    req = Request(
        "http://127.0.0.1:8000/api/" + path,
        None if data is None else json.dumps(data).encode(),
        {"Content-Type": "application/json"},
        method=method,
    )
    try:
        response = urlopen(req, timeout=60)
    except HTTPError as e:
        response = e
    assert response.status == expected, (path, response.status, response.read())
    return json.load(response)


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
print("HTTP checks passed")
