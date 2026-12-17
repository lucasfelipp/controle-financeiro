import secrets
from datetime import datetime, timedelta
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.core.email import EmailService
from app.core.security import create_access_token, hash_password, verify_password
from app.core.seed import seed_user_defaults
from app.models.password_reset import PasswordReset
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, SetupRequest, ChangePasswordRequest


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)

    def setup_first_user(self, payload: SetupRequest) -> User:
        if self.users.count() > 0:
            raise HTTPException(status_code=400, detail="Sistema já possui usuário.")

        user = User(
            name=payload.name,
            username=payload.username,
            email=payload.email,
            hashed_password=hash_password(payload.password),
            is_admin=True,
            is_active=True,
        )
        user = self.users.create(user)
        seed_user_defaults(self.db, user.id)
        return user

    def login(self, payload: LoginRequest) -> str:
        user = self.db.query(User).filter(User.username == payload.username).first()
        if not user or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Usuário ou senha incorretos")
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Usuário inativo")
        return create_access_token(subject=str(user.id))

    def change_password(self, user_id: int, payload: ChangePasswordRequest):
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")
        if not verify_password(payload.old_password, user.hashed_password):
            raise HTTPException(status_code=400, detail="Senha atual incorreta.")
        user.hashed_password = hash_password(payload.new_password)
        self.db.commit()

    def request_password_reset(self, identifier: str) -> str:
        identifier = identifier.strip()
        user = (
            self.db.query(User)
            .filter((User.username == identifier) | (User.email == identifier))
            .first()
        )
        if not user:
            raise HTTPException(status_code=404, detail="Usuário ou e-mail não encontrado.")
        if not user.is_active:
            raise HTTPException(status_code=400, detail="Usuário inativo. Fale com o administrador.")
        if not user.email:
            raise HTTPException(status_code=400, detail="Este usuário não possui e-mail cadastrado.")

        token = secrets.token_urlsafe(32)
        reset = PasswordReset(
            user_id=user.id,
            token=token,
            expires_at=datetime.utcnow() + timedelta(minutes=30),
            used=False,
        )
        self.db.add(reset)
        self.db.commit()

        EmailService.send_password_reset(to_email=user.email, username=user.username, token=token)
        return f"Enviamos as instruções de recuperação para o e-mail cadastrado ({user.email})."

    def reset_password(self, token: str, new_password: str):
        reset = self.db.query(PasswordReset).filter(PasswordReset.token == token).first()
        if not reset:
            raise HTTPException(status_code=400, detail="Token inválido.")
        if reset.used:
            raise HTTPException(status_code=400, detail="Este link já foi utilizado.")
        if reset.expires_at < datetime.utcnow():
            raise HTTPException(status_code=400, detail="Token expirado. Solicite um novo link.")

        user = self.db.query(User).filter(User.id == reset.user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")

        user.hashed_password = hash_password(new_password)
        reset.used = True
        self.db.commit()