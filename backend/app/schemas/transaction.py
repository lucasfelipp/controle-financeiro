from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class TransactionBase(BaseModel):
    account_id: int
    category_id: Optional[int] = None
    card_id: Optional[int] = None
    type: Literal["income", "expense"]
    description: str = Field(min_length=1, max_length=255)
    amount: Decimal
    transaction_date: date
    competence_date: date
    due_date: Optional[date] = None
    notes: Optional[str] = None


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(BaseModel):
    category_id: Optional[int] = None
    card_id: Optional[int] = None
    description: Optional[str] = None
    amount: Optional[Decimal] = None
    transaction_date: Optional[date] = None
    competence_date: Optional[date] = None
    due_date: Optional[date] = None
    notes: Optional[str] = None


class PaymentRequest(BaseModel):
    payment_date: date
    amount: Optional[Decimal] = None


class TransactionOut(TransactionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    paid_amount: Decimal
    payment_date: Optional[date]
    status: str
    shares_count: int = 0
    attachments_count: int = 0
    is_invoice_payment: bool = False
    created_at: datetime


class TransactionSuggestion(BaseModel):
    description: str
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    account_id: int
    type: str
    amount: Decimal