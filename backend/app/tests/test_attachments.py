from app.tests.conftest import get_first_account_id


def _create_tx(client, admin_headers):
    account_id = get_first_account_id(client, admin_headers)
    return client.post(
        "/api/v1/transactions",
        headers=admin_headers,
        json={
            "account_id": account_id,
            "type": "expense",
            "description": "Compra com anexo",
            "amount": "100.00",
            "transaction_date": "2026-12-01",
            "competence_date": "2026-12-01",
        },
    ).json()


def test_upload_and_list_attachment(client, admin_headers):
    tx = _create_tx(client, admin_headers)
    files = {"file": ("nota.pdf", b"%PDF-1.4 fake content", "application/pdf")}
    r = client.post(
        f"/api/v1/transactions/{tx['id']}/attachments",
        headers=admin_headers,
        files=files,
    )
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["original_filename"] == "nota.pdf"
    assert data["content_type"] == "application/pdf"
    assert data["size_bytes"] > 0

    r = client.get(
        f"/api/v1/transactions/{tx['id']}/attachments", headers=admin_headers
    )
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 1
    assert items[0]["original_filename"] == "nota.pdf"


def test_download_attachment(client, admin_headers):
    tx = _create_tx(client, admin_headers)
    content = b"%PDF-1.4 fake content"
    files = {"file": ("nota.pdf", content, "application/pdf")}
    r = client.post(
        f"/api/v1/transactions/{tx['id']}/attachments",
        headers=admin_headers,
        files=files,
    )
    att_id = r.json()["id"]

    r = client.get(f"/api/v1/attachments/{att_id}/download", headers=admin_headers)
    assert r.status_code == 200
    assert r.content == content


def test_upload_rejects_disallowed_type(client, admin_headers):
    tx = _create_tx(client, admin_headers)
    files = {"file": ("malware.exe", b"MZ...", "application/x-msdownload")}
    r = client.post(
        f"/api/v1/transactions/{tx['id']}/attachments",
        headers=admin_headers,
        files=files,
    )
    assert r.status_code == 400


def test_delete_attachment(client, admin_headers):
    tx = _create_tx(client, admin_headers)
    files = {"file": ("temp.pdf", b"%PDF-1.4", "application/pdf")}
    r = client.post(
        f"/api/v1/transactions/{tx['id']}/attachments",
        headers=admin_headers,
        files=files,
    )
    att_id = r.json()["id"]

    r = client.delete(f"/api/v1/attachments/{att_id}", headers=admin_headers)
    assert r.status_code == 204

    r = client.get(
        f"/api/v1/transactions/{tx['id']}/attachments", headers=admin_headers
    )
    assert r.json() == []