from app.core.database import SessionLocal
from app.models.user import User

db = SessionLocal()
user = db.query(User).first()
if user:
    user.username = "lucasSousa" # Coloque o username que você quer
    db.commit()
    print(f"Sucesso! O username agora é: {user.username}")
else:
    print("Nenhum usuário encontrado.")
db.close()