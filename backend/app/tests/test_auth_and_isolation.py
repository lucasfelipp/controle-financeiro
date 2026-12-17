from app.tests.conftest import get_first_account_id


def test_setup_only_once(client):
    r1 = client.post(
        "/api/v1/auth/setup",
        json={"name": "Admin", "username": "admin", "password": "senha123"},
    )
    assert r1.status_code == 200

    r2 = client.post(
        "/api/v1/auth/setup",
        json={"name": "Outro", "username": "outro", "password": "senha123"},
    )
    assert r2.status_code == 400


def test_login_and_me(client, admin_headers):
    r = client.get("/api/v1/auth/me", headers=admin_headers)
    assert r.status_code == 200
    assert r.json()["username"] == "admin"


def test_non_admin_cannot_list_users(client, admin_headers):
    # Admin cria Maria (não admin)
    r = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "name": "Maria",
            "username": "maria",
            "email": "maria@teste.com",
            "password": "senha123",
            "is_admin": False,
        },
    )
    assert r.status_code == 201

    # Maria faz login
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "maria", "password": "senha123"},
    )
    assert login.status_code == 200
    maria_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Maria não pode listar usuários
    r = client.get("/api/v1/users", headers=maria_headers)
    assert r.status_code == 403


def test_user_data_isolation(client, admin_headers):
    # Admin cria uma despesa
    account_id = get_first_account_id(client, admin_headers)
    tx = client.post(
        "/api/v1/transactions",
        headers=admin_headers,
        json={
            "account_id": account_id,
            "type": "expense",
            "description": "Gasto do Admin",
            "amount": "500.00",
            "transaction_date": "2026-12-01",
            "competence_date": "2026-12-01",
        },
    )
    assert tx.status_code == 201

    # Admin cria Maria (ganha conta e categorias próprias pelo seed)
    client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={"name": "Maria", "username": "maria", "password": "senha123"},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "maria", "password": "senha123"},
    )
    maria_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Maria não enxerga a transação do Admin
    r = client.get("/api/v1/transactions", headers=maria_headers)
    assert r.status_code == 200
    assert r.json() == []

    # Maria tem a própria conta padrão criada pelo seed
    acc = client.get("/api/v1/accounts", headers=maria_headers)
    assert acc.status_code == 200
    assert len(acc.json()) == 1
    assert acc.json()[0]["name"] == "Conta Principal"