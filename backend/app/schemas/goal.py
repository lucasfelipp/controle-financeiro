from datetime import date
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

class GoalBase(BaseModel):
    name: str
    target_amount: Decimal
    deadline: Optional[date] = None

class GoalCreate(GoalBase):
    pass

class GoalContribute(BaseModel):
    amount: Decimal

class GoalOut(GoalBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    current_amount: Decimal
    percentage: float