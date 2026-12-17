from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field


class DashboardIndicators(BaseModel):
    current_balance: Decimal
    income_received: Decimal
    expenses_paid: Decimal
    expenses_pending: Decimal
    expenses_overdue: Decimal
    projected_balance: Decimal
    savings: Decimal
    income_committed_percentage: float = 0.0


class CategoryTotal(BaseModel):
    category_id: int | None
    category_name: str
    total: Decimal


class MonthlyEvolution(BaseModel):
    month: str
    label: str
    income: Decimal
    expense: Decimal


class FixedVsVariable(BaseModel):
    fixed: Decimal
    variable: Decimal


class CardSummary(BaseModel):
    card_id: int
    name: str
    color: str | None
    total_limit: Decimal
    used_limit: Decimal
    current_invoice: Decimal


class UpcomingBill(BaseModel):
    id: int
    description: str
    amount: Decimal
    remaining: Decimal
    due_date: date
    status: str


class RecentTransaction(BaseModel):
    id: int
    description: str
    amount: Decimal
    type: str
    date: date
    status: str


class BudgetAlert(BaseModel):
    category_name: str
    amount: Decimal
    spent: Decimal
    percentage: float


# ---------- Compartilhamento ----------
class SharedReceivedItem(BaseModel):
    transaction_id: int
    description: str
    total_amount: Decimal
    my_share: Decimal
    owner_id: int
    owner_name: str
    owner_username: str
    transaction_date: date
    transaction_status: str


class SharedSentItem(BaseModel):
    transaction_id: int
    description: str
    total_amount: Decimal
    my_portion: Decimal
    others_share: Decimal
    shares_count: int
    transaction_date: date


class SharedReceivedSummary(BaseModel):
    count: int = 0
    total: Decimal = Decimal("0.00")
    items: list[SharedReceivedItem] = Field(default_factory=list)


class SharedSentSummary(BaseModel):
    count: int = 0
    total_full: Decimal = Decimal("0.00")
    total_my_portion: Decimal = Decimal("0.00")
    total_others_share: Decimal = Decimal("0.00")
    items: list[SharedSentItem] = Field(default_factory=list)


class DashboardOut(BaseModel):
    reference_month: str
    indicators: DashboardIndicators
    expenses_by_category: list[CategoryTotal] = Field(default_factory=list)
    monthly_evolution: list[MonthlyEvolution] = Field(default_factory=list)
    fixed_vs_variable: FixedVsVariable = Field(
        default_factory=lambda: FixedVsVariable(fixed=Decimal("0.00"), variable=Decimal("0.00"))
    )
    cards_summary: list[CardSummary] = Field(default_factory=list)
    upcoming_bills: list[UpcomingBill] = Field(default_factory=list)
    recent_transactions: list[RecentTransaction] = Field(default_factory=list)
    budget_alerts: list[BudgetAlert] = Field(default_factory=list)
    shared_received: SharedReceivedSummary = Field(default_factory=SharedReceivedSummary)
    shared_sent: SharedSentSummary = Field(default_factory=SharedSentSummary)