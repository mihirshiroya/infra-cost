from time import monotonic, sleep
from azure.core.exceptions import AzureError, ResourceExistsError
from botocore.exceptions import ClientError, BotoCoreError
from app.config import s3, blob

NAME = "infracost-demo"


def ready(aws, azure):
    deadline = monotonic() + 45
    while True:
        try:
            aws.list_buckets()
            next(iter(azure.list_containers()), None)
            return
        except (AzureError, ClientError, BotoCoreError):
            if monotonic() >= deadline:
                raise
            sleep(1)


def upload(aws, azure, key, left, right):
    ready(aws, azure)
    if NAME not in {b["Name"] for b in aws.list_buckets()["Buckets"]}:
        aws.create_bucket(Bucket=NAME)
    try:
        azure.create_container(NAME)
    except ResourceExistsError:
        pass
    aws.put_object(Bucket=NAME, Key=key, Body=left)
    azure.get_blob_client(NAME, key).upload_blob(right, overwrite=True)


if __name__ == "__main__":
    aws, azure = s3(), blob()
    upload(aws, azure, "probe", b"s3", b"blob")
    assert aws.get_object(Bucket=NAME, Key="probe")["Body"].read() == b"s3"
    assert azure.get_blob_client(NAME, "probe").download_blob().readall() == b"blob"
    print("S3 and Blob round trips passed")
