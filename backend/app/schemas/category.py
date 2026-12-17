from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal, Optional

class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    type: Literal["income", "expense"]
    parent_id: Optional[int] = None
    color: Optional[str] = None
    icon: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryOut(CategoryBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    is_active: bool
    created_at: datetime