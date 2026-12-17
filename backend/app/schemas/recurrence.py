from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

class RecurrenceBase(BaseModel):
    description: str = Field(min_length=1, max_length=255)
    amount: Decimal
    type: Literal["income", "expense"]
    account_id: int
    category_id: Optional[int] = None
    due_day: int = Field(ge=1, le=31)
    start_date: date
    end_date: Optional[date] = None

class RecurrenceCreate(RecurrenceBase):
    pass

class RecurrenceOut(RecurrenceBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    is_active: bool
    created_at: datetime