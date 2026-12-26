from urllib.parse import urlsplit

S3 = "http://floci:4566"
BLOB = "http://floci-az:4577/devstoreaccount1"


def check_endpoint(url: str, expected: str) -> None:
    if (
        expected not in (S3, BLOB)
        or urlsplit(url) != urlsplit(expected)
        or url != expected
    ):
        raise ValueError("Only the local emulator endpoint is permitted")
