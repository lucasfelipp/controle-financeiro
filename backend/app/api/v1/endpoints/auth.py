from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SetupRequest,
    TokenResponse,
)
from app.schemas.user import UserOut, UserUpdate
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.get("/status")
def status(db: Session = Depends(get_db)):
    from app.repositories.user_repository import UserRepository
    return {"has_user": UserRepository(db).count() > 0}


@router.post("/setup", response_model=TokenResponse)
def setup(payload: SetupRequest, db: Session = Depends(get_db)):
    service = AuthService(db)
    user = service.setup_first_user(payload)
    token = create_access_token(subject=str(user.id))
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    service = AuthService(db)
    token = service.login(payload)
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return current


@router.put("/profile", response_model=UserOut)
def update_profile(
    payload: UserUpdate,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current.name = payload.name
    current.username = payload.username

    if payload.email:
        existing = (
            db.query(User)
            .filter(User.email == payload.email, User.id != current.id)
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=400,
                detail="E-mail já está em uso por outro usuário.",
            )
        current.email = payload.email

    db.commit()
    db.refresh(current)
    return current


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    AuthService(db).change_password(current.id, payload)
    return {"message": "Senha alterada com sucesso"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    message = AuthService(db).request_password_reset(payload.identifier)
    return {"message": message}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    AuthService(db).reset_password(payload.token, payload.new_password)
    return {"message": "Senha redefinida com sucesso! Você já pode fazer login."}