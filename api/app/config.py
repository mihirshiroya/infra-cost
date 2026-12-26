import base64
import os

import boto3
from botocore.session import Session
from azure.storage.blob import BlobServiceClient
from botocore.config import Config

from app.guard import BLOB, S3, check_endpoint

os.environ["AWS_EC2_METADATA_DISABLED"] = "true"


def s3(url=S3):
    check_endpoint(url, S3)
    session = Session(session_vars={"profile": (None, None, None, None)})
    session.set_config_variable("profile", None)
    session.set_config_variable("config_file", os.devnull)
    session.set_config_variable("credentials_file", os.devnull)
    client = boto3.Session(botocore_session=session).client(
        "s3",
        endpoint_url=url,
        region_name="us-east-1",
        aws_access_key_id="test",
        aws_secret_access_key="test",
        config=Config(
            proxies={},
            connect_timeout=2,
            read_timeout=5,
            retries={"total_max_attempts": 1},
            s3={"addressing_style": "path"},
        ),
    )

    # Block region redirects before botocore can schedule a second request.
    def reject_redirect(response=None, **kwargs):
        if response and 300 <= response[0].status_code < 400:
            raise ValueError("S3 redirect denied")

    client.meta.events.register_first("needs-retry.s3", reject_redirect)
    return client


def blob(url=BLOB):
    check_endpoint(url, BLOB)
    return BlobServiceClient(
        url,
        credential={
            "account_name": "devstoreaccount1",
            "account_key": base64.b64encode(b"test" * 16).decode(),
        },
        connection_timeout=2,
        read_timeout=5,
        retry_total=0,
        redirect_max=0,
        use_env_settings=False,
    )
