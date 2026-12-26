import socket
import pytest
from app import config


@pytest.mark.parametrize(
    "url",
    [
        "http://s3.amazonaws.com",
        "http://floci.example.com:4566",
        "https://floci:4566",
        "http://floci:4567",
        "http://floci-az:4577",
        "http://floci:4566?",
        "http://user@floci:4566",
        "http://floci-az:4577/devstoreaccount1/..",
    ],
)
def test_no_client_or_network(monkeypatch, url):
    def fail(*args, **kwargs):
        pytest.fail("unexpected client or network call")

    monkeypatch.setattr(socket.socket, "connect", fail)
    monkeypatch.setattr(config.boto3, "Session", fail)
    monkeypatch.setattr(config, "BlobServiceClient", fail)
    for factory in (config.s3, config.blob):
        with pytest.raises(ValueError):
            factory(url)


def test_local_clients():
    aws = config.s3()
    with config.blob() as azure:
        assert aws.meta.endpoint_url == config.S3
        assert azure.url.rstrip("/") == config.BLOB
