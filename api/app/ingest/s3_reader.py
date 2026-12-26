from app.config import s3
from app.domain.models import Snapshot


def read():
    obj = s3().get_object(Bucket="infracost-demo", Key="snapshot.json")
    return Snapshot.model_validate_json(obj["Body"].read())
