from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


Name = Annotated[str, Field(min_length=1, max_length=180)]
Username = Annotated[str, Field(min_length=2, max_length=60, pattern=r"^[\w.@-]+$")]
Password = Annotated[str, StringConstraints(strip_whitespace=False, min_length=8, max_length=128)]
Stock = Annotated[Decimal, Field(ge=0, max_digits=15, decimal_places=3)]
Quantity = Annotated[Decimal, Field(gt=0, max_digits=15, decimal_places=3)]
Price = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
