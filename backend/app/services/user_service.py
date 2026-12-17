from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.core.security import hash_password
from app.core.seed import seed_user_defaults
from app.models.user import User


class UserService:
    def __init__(self, db: Session):
        self.db = db

    def list_all(self) -> list[User]:
        return self.db.query(User).order_by(User.name).all()

    def create(self, name: str, username: str, email: str | None, password: str, is_admin: bool = False) -> User:
        # Verifica duplicidade de username
        if self.db.query(User).filter(User.username == username).first():
            raise HTTPException(status_code=400, detail="Nome de usuário já está em uso.")
        
        # Verifica duplicidade de email (se fornecido)
        if email and self.db.query(User).filter(User.email == email).first():
            raise HTTPException(status_code=400, detail="E-mail já está em uso.")

        user = User(
            name=name,
            username=username,
            email=email,
            hashed_password=hash_password(password),
            is_admin=is_admin,
            is_active=True,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        # Popula conta e categorias padrão para o novo usuário
        seed_user_defaults(self.db, user.id)

        return user

    def update(self, user_id: int, data: dict) -> User:
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")

        # Se mudou o username, verifica se já não está em uso
        if "username" in data and data["username"] and data["username"] != user.username:
            if self.db.query(User).filter(User.username == data["username"]).first():
                raise HTTPException(status_code=400, detail="Nome de usuário já está em uso.")

        # Se mudou o email, verifica se já não está em uso
        if "email" in data and data["email"] and data["email"] != user.email:
            if self.db.query(User).filter(User.email == data["email"]).first():
                raise HTTPException(status_code=400, detail="E-mail já está em uso.")

        for key, value in data.items():
            if value is not None and hasattr(user, key):
                setattr(user, key, value)

        self.db.commit()
        self.db.refresh(user)
        return user

    def deactivate(self, user_id: int, current_admin_id: int) -> None:
        if user_id == current_admin_id:
            raise HTTPException(status_code=400, detail="Você não pode desativar sua própria conta.")
        
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")

        user.is_active = False
        self.db.commit()