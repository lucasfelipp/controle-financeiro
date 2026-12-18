from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class CardBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    institution: Optional[str] = None
    total_limit: Decimal
    closing_day: int = Field(ge=1, le=31)
    due_day: int = Field(ge=1, le=31)
    color: Optional[str] = None


class CardCreate(CardBase):
    pass


class CardOut(CardBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    used_limit: Decimal = Decimal("0.00")
    available_limit: Decimal = Decimal("0.00")
    created_at: datetime


# ⚠️ Classes que estavam faltando e são importadas por endpoints/cards.py
class InvoiceSummary(BaseModel):
    card_id: int
    month_year: str
    total_amount: Decimal
    status: str  # "open" ou "paid"
    transactions: list[dict]


class PayInvoiceRequest(BaseModel):
    account_id: int
    month_year: str  # formato YYYY-MM