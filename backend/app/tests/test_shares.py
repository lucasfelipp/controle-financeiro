from decimal import Decimal
from app.tests.conftest import create_transaction, get_first_account_id


def _create_second_user(client, admin_headers, username="paloma"):
    r = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "name": "Paloma Teste",
            "username": username,
            "email": f"{username}@teste.com",
            "password": "senha123",
            "is_admin": False,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _login(client, username, password="senha123"):
    r = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _admin_id(client, admin_headers):
    return client.get("/api/v1/auth/me", headers=admin_headers).json()["id"]


def test_share_sum_must_match_transaction_amount(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="200.00").json()
    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)

    r = client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "150.00"},
                {"user_id": other_id, "share_amount": "150.00"},
            ],
        },
    )
    assert r.status_code == 400


def test_share_requires_at_least_two_participants(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    admin_id = _admin_id(client, admin_headers)

    r = client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "100.00"},
            ],
        },
    )
    assert r.status_code in (400, 422)


def test_cannot_share_income_transaction(client, admin_headers):
    account_id = get_first_account_id(client, admin_headers)
    tx = client.post(
        "/api/v1/transactions",
        headers=admin_headers,
        json={
            "account_id": account_id,
            "type": "income",
            "description": "Salário",
            "amount": "1000.00",
            "transaction_date": "2026-12-01",
            "competence_date": "2026-12-01",
        },
    ).json()

    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)

    r = client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "500.00"},
                {"user_id": other_id, "share_amount": "500.00"},
            ],
        },
    )
    assert r.status_code == 400


def test_get_shares_returns_existing(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)

    client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "50.00"},
                {"user_id": other_id, "share_amount": "50.00"},
            ],
        },
    )

    r = client.get(
        f"/api/v1/transactions/{tx['id']}/shares", headers=admin_headers
    )
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 2
    assert sum(Decimal(s["share_amount"]) for s in data) == Decimal("100.00")


def test_stranger_cannot_see_shares(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    other_id = _create_second_user(client, admin_headers, "estranho")
    admin_id = _admin_id(client, admin_headers)

    client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "50.00"},
                {"user_id": other_id, "share_amount": "50.00"},
            ],
        },
    )

    _create_second_user(client, admin_headers, "curioso")
    curioso_headers = _login(client, "curioso")

    r = client.get(
        f"/api/v1/transactions/{tx['id']}/shares", headers=curioso_headers
    )
    assert r.status_code == 403


def test_pair_balances_shows_debt(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)

    client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "50.00"},
                {"user_id": other_id, "share_amount": "50.00"},
            ],
        },
    )

    r = client.get("/api/v1/shared/balances", headers=admin_headers)
    assert r.status_code == 200
    balances = r.json()
    assert len(balances) == 1
    assert balances[0]["from_user_id"] == other_id
    assert balances[0]["to_user_id"] == admin_id
    assert Decimal(balances[0]["amount"]) == Decimal("50.00")


def test_shared_dashboard_consolidates(client, admin_headers):
    # Admin cria despesa e compartilha 50/50
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)
    client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "50.00"},
                {"user_id": other_id, "share_amount": "50.00"},
            ],
        },
    )

    r = client.get("/api/v1/shared/dashboard", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()

    assert data["shared_expenses_count"] == 1
    assert Decimal(data["shared_expenses_total"]) == Decimal("100.00")
    # Admin pagou 100 (é dono da tx), sua parte é 50 → saldo +50 (deve receber)
    assert Decimal(data["my_paid_amount"]) == Decimal("100.00")
    assert Decimal(data["my_total_share"]) == Decimal("50.00")
    assert Decimal(data["others_total_share"]) == Decimal("50.00")
    assert Decimal(data["my_net_balance"]) == Decimal("50.00")

    user_ids = [u["user_id"] for u in data["per_user"]]
    assert admin_id in user_ids
    assert other_id in user_ids


def test_remove_shares_clears_them(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    other_id = _create_second_user(client, admin_headers)
    admin_id = _admin_id(client, admin_headers)

    client.post(
        f"/api/v1/transactions/{tx['id']}/shares",
        headers=admin_headers,
        json={
            "share_type": "equal",
            "shares": [
                {"user_id": admin_id, "share_amount": "50.00"},
                {"user_id": other_id, "share_amount": "50.00"},
            ],
        },
    )
    assert (
        len(
            client.get(
                f"/api/v1/transactions/{tx['id']}/shares",
                headers=admin_headers,
            ).json()
        )
        == 2
    )

    r = client.delete(
        f"/api/v1/transactions/{tx['id']}/shares", headers=admin_headers
    )
    assert r.status_code == 204

    r2 = client.get(
        f"/api/v1/transactions/{tx['id']}/shares", headers=admin_headers
    )
    assert r2.status_code == 200
    assert r2.json() == []

    r3 = client.get("/api/v1/shared/balances", headers=admin_headers)
    assert r3.json() == []