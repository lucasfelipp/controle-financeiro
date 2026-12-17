from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Optional


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    username: str
    email: Optional[EmailStr] = None
    is_active: bool
    is_admin: bool
    created_at: datetime


class UserUpdate(BaseModel):
    """Usado pelo próprio usuário para editar o próprio perfil."""
    name: str
    username: str


class UserCreate(BaseModel):
    """Usado pelo ADMIN para criar um novo usuário."""
    name: str = Field(min_length=2, max_length=120)
    username: str = Field(min_length=3, max_length=50)
    email: Optional[EmailStr] = None
    password: str = Field(min_length=6, max_length=128)
    is_admin: bool = False


class UserAdminUpdate(BaseModel):
    """Usado pelo ADMIN para editar outro usuário."""
    name: Optional[str] = None
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    is_admin: Optional[bool] = None
    is_active: Optional[bool] = None