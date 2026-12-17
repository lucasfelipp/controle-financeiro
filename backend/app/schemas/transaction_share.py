from datetime import date
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class ShareEntry(BaseModel):
    user_id: int
    share_amount: Decimal = Field(gt=0)


class ShareCreate(BaseModel):
    share_type: Literal["equal", "percentage", "fixed"]
    shares: list[ShareEntry] = Field(min_length=2)


class ShareOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    transaction_id: int
    user_id: int
    share_type: str
    share_amount: Decimal


class ShareableUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    username: str


class PairBalance(BaseModel):
    from_user_id: int
    from_user_name: str
    to_user_id: int
    to_user_name: str
    amount: Decimal


# ---------- Redesign Visão Conjunta ----------
class SharedExpenseShare(BaseModel):
    user_id: int
    name: str
    username: str
    share_amount: Decimal


class SharedExpenseItem(BaseModel):
    transaction_id: int
    description: str
    total_amount: Decimal
    transaction_date: date
    transaction_status: str
    paid_by_user_id: int
    paid_by_user_name: str
    paid_by_username: str
    my_share: Decimal
    others_share: Decimal
    shares: list[SharedExpenseShare]


class PerUserSharedSummary(BaseModel):
    user_id: int
    name: str
    username: str
    paid_amount: Decimal      # quanto este usuário pagou das contas compartilhadas
    share_amount: Decimal     # quanto deveria pagar (soma das quotas dele)
    net_balance: Decimal      # paid - share (positivo = credor)


class SharedDashboardOut(BaseModel):
    group_user_ids: list[int]
    shared_expenses_count: int
    shared_expenses_total: Decimal
    my_total_share: Decimal       # minha parte somada
    others_total_share: Decimal   # parte dos outros somada
    my_paid_amount: Decimal       # quanto eu paguei das contas compartilhadas
    my_net_balance: Decimal       # paid - my_share (positivo = me devem)
    per_user: list[PerUserSharedSummary]