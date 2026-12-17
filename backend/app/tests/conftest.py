from datetime import date
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app as fastapi_app   # <-- alias para não conflitar
import app.models  # noqa: F401 - registra todos os modelos no metadata


@pytest.fixture()
def client():
    """Banco SQLite em memória, isolado por teste."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    fastapi_app.dependency_overrides[get_db] = override_get_db
    with TestClient(fastapi_app) as c:
        yield c
    fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def admin_headers(client):
    """Cria o primeiro usuário (admin) e devolve headers autenticados."""
    r = client.post(
        "/api/v1/auth/setup",
        json={
            "name": "Admin Teste",
            "username": "admin",
            "email": "admin@teste.com",
            "password": "senha123",
        },
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def get_first_account_id(client, headers) -> int:
    r = client.get("/api/v1/accounts", headers=headers)
    assert r.status_code == 200, r.text
    accounts = r.json()
    assert len(accounts) >= 1, "Usuário deveria ter conta padrão do seed"
    return accounts[0]["id"]


def create_transaction(client, headers, **overrides):
    account_id = get_first_account_id(client, headers)
    today = date.today()
    payload = {
        "account_id": account_id,
        "type": "expense",
        "description": "Despesa Teste",
        "amount": "100.00",
        "transaction_date": today.isoformat(),
        "competence_date": today.isoformat(),
        "due_date": today.isoformat(),
    }
    payload.update(overrides)
    return client.post("/api/v1/transactions", json=payload, headers=headers)


def pay_transaction(client, headers, tx_id, amount=None, payment_date=None):
    today = date.today()
    body = {"payment_date": (payment_date or today).isoformat()}
    if amount is not None:
        body["amount"] = amount
    return client.post(f"/api/v1/transactions/{tx_id}/pay", json=body, headers=headers)