from tests.integration.client import call
import sys


def report():
    sid = call("scans", {})["scan_id"]
    sections = ("summary", "resources", "findings", "budgets", "alerts")
    values = {s: call(s)[s] for s in sections}
    for alert in values["alerts"]:
        alert.pop("id")
    keys = [f["key"] for f in values["findings"] if f["outcome"] == "flagged"]
    result = call("preview", dict(keys=keys, scan_id=sid))
    return values, result["savings"], result["estimate"]


def baseline():
    data, savings, estimate = report()
    assert len(data["resources"]) == 6 and data["summary"]["spent"] == "132.50"
    assert data["budgets"][0]["overrun"] == "15.00"
    assert len(call("resources?team=Labs")["resources"]) == 3
    worker = next(f for f in data["findings"] if f["name"] == "Azure worker")
    assert (
        worker["outcome"] == "healthy" and worker["evidence"][0]["network_mb"] == "400"
    )
    assert (savings, estimate) == ("39.00", "226.00")
    return data


if sys.argv[1] == "baseline":
    baseline()
    call("budgets/global", {"amount": "300"})
    assert (
        call("alerts")["alerts"] == []
        and call("summary")["summary"]["spent"] == "132.50"
    )
else:
    data, savings, _ = report()
    assert savings == "3.00" and data["budgets"][0]["amount"] == "300"
    call("demo/reset", {"confirm": "RESET"})
    first = baseline()
    call("demo/reset", {"confirm": "RESET"})
    assert baseline() == first
print(sys.argv[1], "passed")
