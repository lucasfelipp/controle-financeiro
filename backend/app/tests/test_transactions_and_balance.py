from datetime import date, timedelta
from decimal import Decimal
from app.tests.conftest import (
    create_transaction,
    get_first_account_id,
    pay_transaction,
)


def _balance(client, headers) -> Decimal:
    acc_id = get_first_account_id(client, headers)
    r = client.get(f"/api/v1/accounts/{acc_id}/balance", headers=headers)
    assert r.status_code == 200
    return Decimal(r.json()["current_balance"])


def test_pending_expense_does_not_reduce_balance(client, admin_headers):
    create_transaction(client, admin_headers, amount="300.00")
    assert _balance(client, admin_headers) == Decimal("0.00")


def test_paid_expense_reduces_balance(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="250.00").json()
    pay_transaction(client, admin_headers, tx["id"])
    assert _balance(client, admin_headers) == Decimal("-250.00")


def test_partial_payments_accumulate(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="500.00").json()
    pay_transaction(client, admin_headers, tx["id"], amount="200.00")
    pay_transaction(client, admin_headers, tx["id"], amount="300.00")

    updated = client.get("/api/v1/transactions", headers=admin_headers).json()[0]
    assert updated["status"] == "paid"
    assert Decimal(updated["paid_amount"]) == Decimal("500.00")
    assert _balance(client, admin_headers) == Decimal("-500.00")


def test_cannot_delete_paid_transaction(client, admin_headers):
    tx = create_transaction(client, admin_headers, amount="100.00").json()
    pay_transaction(client, admin_headers, tx["id"])
    r = client.delete(f"/api/v1/transactions/{tx['id']}", headers=admin_headers)
    assert r.status_code == 400


def test_overdue_status_is_automatic_and_shows_on_dashboard(client, admin_headers):
    old_date = (date.today() - timedelta(days=10)).isoformat()
    tx = create_transaction(
        client,
        admin_headers,
        amount="350.00",
        description="Atrasada",
        transaction_date=old_date,
        due_date=old_date,
        competence_date=date.today().isoformat(),
    ).json()
    assert tx["status"] == "pending"

    # Ao listar, vira overdue
    listed = client.get("/api/v1/transactions", headers=admin_headers).json()
    assert listed[0]["status"] == "overdue"

    # Dashboard soma em expenses_overdue
    dash = client.get("/api/v1/dashboard", headers=admin_headers).json()
    assert Decimal(dash["indicators"]["expenses_overdue"]) == Decimal("350.00")

def test_suggestions_match_description(client, admin_headers):
    create_transaction(client, admin_headers, description="Supermercado Extra", amount="200.00")
    create_transaction(client, admin_headers, description="Supermercado Dia", amount="150.00")
    create_transaction(client, admin_headers, description="Farmácia", amount="50.00")

    r = client.get("/api/v1/transactions/suggestions?q=super", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 2
    descriptions = {d["description"] for d in data}
    assert "Supermercado Extra" in descriptions
    assert "Supermercado Dia" in descriptions
    assert "Farmácia" not in descriptions


def test_suggestions_short_query_rejected(client, admin_headers):
    r = client.get("/api/v1/transactions/suggestions?q=a", headers=admin_headers)
    assert r.status_code == 422    