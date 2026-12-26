from app.seed.writer import seed, snapshots
from app.seed.smoke import NAME
from app.config import s3, blob

for _ in range(2):
    seed()
    left, right = snapshots()
    assert (
        s3().get_object(Bucket=NAME, Key="snapshot.json")["Body"].read()
        == left.model_dump_json().encode()
    )
    assert (
        blob().get_blob_client(NAME, "snapshot.json").download_blob().readall()
        == right.model_dump_json().encode()
    )
print("Both snapshots identical across two seeds")
