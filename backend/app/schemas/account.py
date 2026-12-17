from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class AccountBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    initial_balance: Decimal = Field(default=Decimal("0.00"))


class AccountCreate(AccountBase):
    pass


class AccountUpdate(BaseModel):
    name: Optional[str] = None
    initial_balance: Optional[Decimal] = None


class AccountOut(AccountBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    created_at: datetime


class AccountBalanceOut(BaseModel):
    account_id: int
    initial_balance: Decimal
    total_incomes: Decimal
    total_expenses: Decimal
    current_balance: Decimal