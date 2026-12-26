from app.config import blob
from app.domain.models import Snapshot


def read():
    with blob() as client:
        data = (
            client.get_blob_client("infracost-demo", "snapshot.json")
            .download_blob()
            .readall()
        )
        return Snapshot.model_validate_json(data)
