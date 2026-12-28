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


class RecurrenceUpdate(BaseModel):
    description: Optional[str] = Field(default=None, min_length=1, max_length=255)
    amount: Optional[Decimal] = None
    type: Optional[Literal["income", "expense"]] = None
    account_id: Optional[int] = None
    category_id: Optional[int] = None
    due_day: Optional[int] = Field(default=None, ge=1, le=31)
    end_date: Optional[date] = None
    is_active: Optional[bool] = None
    propagate_to_pending: bool = False


class RecurrenceOut(RecurrenceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    shares_count: int = 0
    created_at: datetime


class RecurrenceShareOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    recurrence_id: int
    user_id: int
    share_type: str
    share_amount: Decimal