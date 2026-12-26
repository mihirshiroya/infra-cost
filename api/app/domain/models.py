import datetime as dt
import hashlib
import json
from decimal import Decimal
from typing import Literal, Annotated
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
    StrictBool,
    field_validator,
)
from app.domain.money import parse

Provider = Literal["aws", "azure"]
Kind = Literal["compute", "disk"]
Quantity = Annotated[Decimal, Field(ge=0)]
Text = Annotated[str, Field(min_length=1)]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Compute(Model):
    date: dt.date
    hours: Quantity | None = Field(le=24)
    cpu_pct: Quantity | None = Field(le=100)
    network_mb: Quantity | None


class Disk(Model):
    date: dt.date
    provisioned_gb: Quantity | None
    unattached_all_day: StrictBool | None


class Resource(Model):
    id: Text
    name: Text
    scope: Text
    region: Text
    type: Kind
    sku: Text
    team: Text
    state: Text
    attached: StrictBool | None = None
    days: list[Compute | Disk]

    @model_validator(mode="after")
    def validate_days(self):
        cls = Compute if self.type == "compute" else Disk
        if any(not isinstance(d, cls) for d in self.days) or len(
            {d.date for d in self.days}
        ) != len(self.days):
            raise ValueError("Duplicate date or wrong usage type")
        return self

    def key(self, provider: Provider):
        return hashlib.sha256(
            json.dumps([provider, self.scope, self.region, self.type, self.id]).encode()
        ).hexdigest()


class Snapshot(Model):
    scenario: Text
    revision: int = Field(ge=1)
    provider: Provider
    resources: list[Resource]


class Rate(Model):
    provider: Provider
    region: Text
    type: Kind
    sku: Text
    unit: Literal["hour", "GB-month"]
    price: Quantity
    _price = field_validator("price", mode="before")(parse)

    @model_validator(mode="after")
    def units(self):
        if (self.type == "compute") != (self.unit == "hour"):
            raise ValueError("Wrong unit")
        return self
