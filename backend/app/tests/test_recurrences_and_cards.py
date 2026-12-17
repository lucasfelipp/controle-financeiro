from datetime import date
from decimal import Decimal
from app.tests.conftest import get_first_account_id


def test_recurrence_generation_is_idempotent(client, admin_headers):
    account_id = get_first_account_id(client, admin_headers)
    today = date.today()
    month_year = today.strftime("%Y-%m")

    r = client.post(
        "/api/v1/recurrences",
        headers=admin_headers,
        json={
            "description": "Aluguel",
            "amount": "1500.00",
            "type": "expense",
            "account_id": account_id,
            "due_day": 5,
            "start_date": today.isoformat(),
        },
    )
    assert r.status_code == 201

    # 1ª geração cria 1 transação
    g1 = client.post(
        f"/api/v1/recurrences/generate/{month_year}", headers=admin_headers
    )
    assert g1.status_code == 200
    assert "1" in g1.json()["message"]

    # 2ª geração não duplica
    g2 = client.post(
        f"/api/v1/recurrences/generate/{month_year}", headers=admin_headers
    )
    assert g2.status_code == 200
    assert "0" in g2.json()["message"]

    txs = client.get("/api/v1/transactions", headers=admin_headers).json()
    assert len(txs) == 1
    assert txs[0]["description"] == "Aluguel"


def test_card_purchase_only_affects_balance_when_invoice_is_paid(
    client, admin_headers
):
    account_id = get_first_account_id(client, admin_headers)
    today = date.today()
    month_year = today.strftime("%Y-%m")

    card = client.post(
        "/api/v1/cards",
        headers=admin_headers,
        json={
            "name": "Nubank",
            "institution": "Nubank",
            "total_limit": "5000.00",
            "closing_day": 5,
            "due_day": 12,
            "color": "#820ad1",
        },
    ).json()

    tx = client.post(
        "/api/v1/transactions",
        headers=admin_headers,
        json={
            "account_id": account_id,
            "card_id": card["id"],
            "type": "expense",
            "description": "Jantar",
            "amount": "150.00",
            "transaction_date": today.isoformat(),
            "competence_date": today.isoformat(),
        },
    )
    assert tx.status_code == 201

    # Compra no cartão não mexe no saldo bancário
    bal = client.get(
        f"/api/v1/accounts/{account_id}/balance", headers=admin_headers
    ).json()
    assert Decimal(bal["current_balance"]) == Decimal("0.00")

    # Fatura tem R$ 150
    inv = client.get(
        f"/api/v1/cards/{card['id']}/invoice?month_year={month_year}",
        headers=admin_headers,
    ).json()
    assert Decimal(inv["total_amount"]) == Decimal("150.00")
    assert inv["status"] == "open"

    # Pagar fatura -> saldo cai
    pay = client.post(
        f"/api/v1/cards/{card['id']}/pay-invoice",
        headers=admin_headers,
        json={"account_id": account_id, "month_year": month_year},
    )
    assert pay.status_code == 200

    bal_after = client.get(
        f"/api/v1/accounts/{account_id}/balance", headers=admin_headers
    ).json()
    assert Decimal(bal_after["current_balance"]) == Decimal("-150.00")