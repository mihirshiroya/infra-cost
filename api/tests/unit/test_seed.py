from app.seed.writer import snapshots


def test_variant():
    pair = snapshots()
    assert sum(len(s.resources) for s in pair) == 6
    assert sum(len(r.days) for s in pair for r in s.resources) == 90
    changed = snapshots("dev-cpu12")
    assert changed[0].resources[1].days[-1].cpu_pct == 12
    assert all(s.revision == 2 for s in changed)
    assert snapshots() == pair
