from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

class BudgetBase(BaseModel):
    category_id: int
    amount: Decimal

class BudgetCreate(BudgetBase):
    pass

class BudgetOut(BudgetBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category_name: str
    spent_amount: Decimal
    remaining_amount: Decimal
    percentage: float