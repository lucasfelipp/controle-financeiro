from app.core.database import SessionLocal
from app.models.user import User
from app.models.category import Category

DEFAULT_EXPENSE = {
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

DEFAULT_INCOME = {
    "Salário": ["Mensal", "13º", "Férias"],
    "Freelance": ["Projetos"],
    "Investimentos": ["Dividendos", "Rendimentos"],
    "Outros": ["Outras receitas"],
}

def seed():
    db = SessionLocal()
    user = db.query(User).first()
    if not user:
        print("Nenhum usuário encontrado. Crie o usuário primeiro.")
        return

    print(f"Populando categorias para o usuário: {user.name}")
    
    def create_cats(data_dict, type_):
        for parent_name, subs in data_dict.items():
            # Checa se a categoria pai já existe
            parent = db.query(Category).filter(Category.user_id == user.id, Category.name == parent_name, Category.type == type_).first()
            if not parent:
                parent = Category(user_id=user.id, name=parent_name, type=type_)
                db.add(parent)
                db.flush() # Pega o ID gerado
            
            # Cria as subcategorias
            for sub in subs:
                exists = db.query(Category).filter(Category.user_id == user.id, Category.name == sub, Category.parent_id == parent.id).first()
                if not exists:
                    db.add(Category(user_id=user.id, name=sub, type=type_, parent_id=parent.id))

    create_cats(DEFAULT_EXPENSE, "expense")
    create_cats(DEFAULT_INCOME, "income")
    
    db.commit()
    print("Categorias criadas com sucesso!")

if __name__ == "__main__":
    seed()