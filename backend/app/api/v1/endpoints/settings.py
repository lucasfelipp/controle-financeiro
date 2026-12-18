import json
from datetime import datetime
from io import BytesIO
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.api.deps import get_current_admin
from app.core.database import get_db
from app.models.user import User
from app.models.account import Account
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.card import Card
from app.models.recurrence import Recurrence
from app.models.budget import Budget
from app.models.goal import Goal
from app.models.transaction_share import TransactionShare
from app.models.attachment import Attachment

router = APIRouter(prefix="/settings", tags=["Configurações"])


@router.get("/backup")
def download_backup(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Gera um backup completo dos dados do usuário em JSON. Restrito a administradores."""
    accounts = db.query(Account).filter(Account.user_id == current_user.id).all()
    categories = db.query(Category).filter(Category.user_id == current_user.id).all()
    transactions = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.id)
        .all()
    )
    cards = db.query(Card).filter(Card.user_id == current_user.id).all()
    recurrences = db.query(Recurrence).filter(Recurrence.user_id == current_user.id).all()
    budgets = db.query(Budget).filter(Budget.user_id == current_user.id).all()
    goals = db.query(Goal).filter(Goal.user_id == current_user.id).all()

    tx_ids = [t.id for t in transactions]
    shares = []
    attachments = []
    if tx_ids:
        shares = (
            db.query(TransactionShare)
            .filter(TransactionShare.transaction_id.in_(tx_ids))
            .all()
        )
        attachments = (
            db.query(Attachment)
            .filter(Attachment.transaction_id.in_(tx_ids))
            .all()
        )

    backup = {
        "version": "1.0",
        "exported_at": datetime.utcnow().isoformat() + "Z",
        "user": {
            "name": current_user.name,
            "username": current_user.username,
            "email": current_user.email,
        },
        "accounts": [
            {
                "id": a.id,
                "name": a.name,
                "initial_balance": str(a.initial_balance),
                "is_active": a.is_active,
            }
            for a in accounts
        ],
        "categories": [
            {
                "id": c.id,
                "name": c.name,
                "type": c.type,
                "parent_id": c.parent_id,
                "color": c.color,
                "icon": c.icon,
                "is_active": c.is_active,
            }
            for c in categories
        ],
        "transactions": [
            {
                "id": t.id,
                "account_id": t.account_id,
                "category_id": t.category_id,
                "card_id": t.card_id,
                "recurrence_id": t.recurrence_id,
                "type": t.type,
                "description": t.description,
                "amount": str(t.amount),
                "paid_amount": str(t.paid_amount),
                "transaction_date": t.transaction_date.isoformat() if t.transaction_date else None,
                "competence_date": t.competence_date.isoformat() if t.competence_date else None,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "payment_date": t.payment_date.isoformat() if t.payment_date else None,
                "status": t.status,
                "notes": t.notes,
            }
            for t in transactions
        ],
        "cards": [
            {
                "id": c.id,
                "name": c.name,
                "institution": c.institution,
                "total_limit": str(c.total_limit),
                "closing_day": c.closing_day,
                "due_day": c.due_day,
                "color": c.color,
                "is_active": c.is_active,
            }
            for c in cards
        ],
        "recurrences": [
            {
                "id": r.id,
                "description": r.description,
                "amount": str(r.amount),
                "type": r.type,
                "account_id": r.account_id,
                "category_id": r.category_id,
                "due_day": r.due_day,
                "start_date": r.start_date.isoformat() if r.start_date else None,
                "end_date": r.end_date.isoformat() if r.end_date else None,
                "is_active": r.is_active,
            }
            for r in recurrences
        ],
        "budgets": [
            {
                "id": b.id,
                "category_id": b.category_id,
                "amount": str(b.amount),
            }
            for b in budgets
        ],
        "goals": [
            {
                "id": g.id,
                "name": g.name,
                "target_amount": str(g.target_amount),
                "current_amount": str(g.current_amount),
                "deadline": g.deadline.isoformat() if g.deadline else None,
            }
            for g in goals
        ],
        "transaction_shares": [
            {
                "transaction_id": s.transaction_id,
                "user_id": s.user_id,
                "share_type": s.share_type,
                "share_amount": str(s.share_amount),
            }
            for s in shares
        ],
        "attachments": [
            {
                "transaction_id": a.transaction_id,
                "original_filename": a.original_filename,
                "content_type": a.content_type,
                "size_bytes": a.size_bytes,
            }
            for a in attachments
        ],
    }

    json_bytes = json.dumps(backup, indent=2, ensure_ascii=False).encode("utf-8")
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"backup_financas_{timestamp}.json"

    return StreamingResponse(
        BytesIO(json_bytes),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )