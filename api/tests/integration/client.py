import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError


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
