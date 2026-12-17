from decimal import Decimal
from sqlalchemy.orm import Session
from app.models.account import Account
from app.models.category import Category

DEFAULT_EXPENSE_CATEGORIES = {
    "Alimentação": ["Supermercado", "Restaurante", "Delivery", "Padaria"],
    "Moradia": ["Aluguel", "Condomínio", "Energia", "Água", "Internet"],
    "Transporte": ["Combustível", "Manutenção", "Estacionamento", "Aplicativos"],
    "Saúde": ["Plano", "Farmácia", "Consultas"],
    "Educação": ["Cursos", "Livros"],
    "Lazer": ["Streaming", "Cinema", "Viagens"],
    "Compras pessoais": ["Vestuário", "Eletrônicos"],
    "Assinaturas": ["Serviços digitais"],
    "Financeiro": ["Tarifas", "Juros"],
    "Impostos": ["IR", "IPTU"],
    "Outros": ["Não categorizado"],
}

DEFAULT_INCOME_CATEGORIES = {
    "Salário": ["Mensal", "13º", "Férias"],
    "Freelance": ["Projetos"],
    "Investimentos": ["Dividendos", "Rendimentos"],
    "Outros": ["Outras receitas"],
}


def seed_user_defaults(db: Session, user_id: int) -> None:
    """Cria a conta principal e as categorias padrão para um novo usuário."""
    # Conta Principal
    if not db.query(Account).filter(Account.user_id == user_id).first():
        db.add(Account(
            user_id=user_id,
            name="Conta Principal",
            initial_balance=Decimal("0.00"),
            is_active=True,
        ))

    # Categorias de Despesa (com subcategorias)
    for parent_name, subs in DEFAULT_EXPENSE_CATEGORIES.items():
        existing = db.query(Category).filter(
            Category.user_id == user_id,
            Category.name == parent_name,
            Category.type == "expense",
        ).first()
        if existing:
            continue
        parent = Category(user_id=user_id, name=parent_name, type="expense")
        db.add(parent)
        db.flush()
        for sub in subs:
            db.add(Category(
                user_id=user_id, name=sub, type="expense", parent_id=parent.id
            ))

    # Categorias de Receita
    for parent_name, subs in DEFAULT_INCOME_CATEGORIES.items():
        existing = db.query(Category).filter(
            Category.user_id == user_id,
            Category.name == parent_name,
            Category.type == "income",
        ).first()
        if existing:
            continue
        parent = Category(user_id=user_id, name=parent_name, type="income")
        db.add(parent)
        db.flush()
        for sub in subs:
            db.add(Category(
                user_id=user_id, name=sub, type="income", parent_id=parent.id
            ))

    db.commit()