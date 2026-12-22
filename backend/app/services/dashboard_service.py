from datetime import date, timedelta
from decimal import Decimal
from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.account import Account
from app.models.budget import Budget
from app.models.card import Card
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.transaction_share import TransactionShare
from app.models.user import User


def _month_bounds(ref: date) -> tuple[date, date]:
    start = ref.replace(day=1)
    if start.month == 12:
        end = start.replace(year=start.year + 1, month=1, day=1)
    else:
        end = start.replace(month=start.month + 1, day=1)
    return start, end


def _add_months(d: date, months: int) -> date:
    month = d.month - 1 + months
    year = d.year + month // 12
    month = month % 12 + 1
    return date(year, month, 1)


class DashboardService:
    def __init__(self, db: Session):
        self.db = db

    def _mark_overdue(self, user_id: int):
        today = date.today()
        self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.status == "pending",
            Transaction.due_date.isnot(None),
            Transaction.due_date < today,
            Transaction.card_id == None,  # compra no cartão não vira "atrasada"
        ).update({Transaction.status: "overdue"}, synchronize_session=False)
        self.db.commit()

    def _balance(self, user_id: int, account_id: Optional[int] = None) -> Decimal:
        query = self.db.query(Account).filter(
            Account.user_id == user_id, Account.is_active == True
        )
        if account_id:
            query = query.filter(Account.id == account_id)

        rows = query.all()
        initial = sum((Decimal(str(a.initial_balance)) for a in rows), Decimal("0.00"))

        income_query = self.db.query(func.sum(Transaction.paid_amount)).filter(
            Transaction.user_id == user_id,
            Transaction.status == "received",
            Transaction.card_id == None,
        )
        expense_query = self.db.query(func.sum(Transaction.paid_amount)).filter(
            Transaction.user_id == user_id,
            Transaction.status == "paid",
            Transaction.card_id == None,
        )
        if account_id:
            income_query = income_query.filter(Transaction.account_id == account_id)
            expense_query = expense_query.filter(Transaction.account_id == account_id)

        incomes = income_query.scalar() or 0
        expenses = expense_query.scalar() or 0
        return initial + Decimal(str(incomes)) - Decimal(str(expenses))

    def indicators(self, user_id: int, ref: date, account_id: Optional[int] = None) -> dict:
        self._mark_overdue(user_id)
        start, end = _month_bounds(ref)

        base_query = self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.competence_date >= start,
            Transaction.competence_date < end,
        )
        if account_id:
            base_query = base_query.filter(Transaction.account_id == account_id)

        income_received = (
            base_query.filter(Transaction.status == "received", Transaction.card_id == None)
            .with_entities(func.sum(Transaction.paid_amount)).scalar() or 0
        )
        expenses_paid = (
            base_query.filter(Transaction.status == "paid", Transaction.card_id == None)
            .with_entities(func.sum(Transaction.paid_amount)).scalar() or 0
        )
        expenses_pending = (
            base_query.filter(
                Transaction.type == "expense",
                Transaction.status == "pending",
                Transaction.card_id == None,
            )
            .with_entities(func.sum(Transaction.amount - Transaction.paid_amount)).scalar() or 0
        )
        expenses_overdue = (
            base_query.filter(
                Transaction.type == "expense",
                Transaction.status == "overdue",
                Transaction.card_id == None,
            )
            .with_entities(func.sum(Transaction.amount - Transaction.paid_amount)).scalar() or 0
        )

        current_balance = self._balance(user_id, account_id)
        inc_rec = Decimal(str(income_received))
        exp_paid = Decimal(str(expenses_paid))
        exp_pend = Decimal(str(expenses_pending))
        exp_over = Decimal(str(expenses_overdue))

        total_expenses = exp_paid + exp_pend + exp_over
        committed = float((total_expenses / inc_rec) * 100) if inc_rec > 0 else 0.0

        return {
            "current_balance": current_balance,
            "income_received": inc_rec,
            "expenses_paid": exp_paid,
            "expenses_pending": exp_pend,
            "expenses_overdue": exp_over,
            "projected_balance": current_balance - exp_pend - exp_over,
            "savings": inc_rec - exp_paid,
            "income_committed_percentage": round(committed, 1),
        }

    def expenses_by_category(self, user_id: int, ref: date, account_id: Optional[int] = None) -> list[dict]:
        start, end = _month_bounds(ref)
        query = (
            self.db.query(
                Transaction.category_id, Category.name, func.sum(Transaction.amount)
            )
            .outerjoin(Category, Category.id == Transaction.category_id)
            .filter(
                Transaction.user_id == user_id,
                Transaction.type == "expense",
                Transaction.competence_date >= start,
                Transaction.competence_date < end,
                Transaction.status != "cancelled",
                # ✅ Inclui compras do cartão (que têm categoria real) e exclui
                # os pagamentos de fatura (que não são "spending" novo).
                Transaction.is_invoice_payment == False,  # noqa: E712
            )
        )
        if account_id:
            query = query.filter(Transaction.account_id == account_id)
        rows = query.group_by(Transaction.category_id, Category.name).all()
        return [
            {
                "category_id": r[0],
                "category_name": r[1] or "Sem categoria",
                "total": Decimal(str(r[2] or 0)),
            }
            for r in rows
        ]

    def monthly_evolution(self, user_id: int, ref: date, account_id: Optional[int] = None, months: int = 6) -> list[dict]:
        base_start = _month_bounds(ref)[0]
        first_month = _add_months(base_start, -(months - 1))
        _, last_end = _month_bounds(ref)

        query = self.db.query(
            Transaction.type, Transaction.competence_date, Transaction.amount
        ).filter(
            Transaction.user_id == user_id,
            Transaction.competence_date >= first_month,
            Transaction.competence_date < last_end,
            Transaction.status != "cancelled",
            Transaction.card_id == None,
        )
        if account_id:
            query = query.filter(Transaction.account_id == account_id)

        buckets: dict[str, dict[str, Decimal]] = {}
        for i in range(months):
            m_date = _add_months(first_month, i)
            key = m_date.strftime("%Y-%m")
            buckets[key] = {"income": Decimal("0.00"), "expense": Decimal("0.00")}

        for tx_type, comp_date, amount in query.all():
            key = comp_date.strftime("%Y-%m")
            if key not in buckets:
                continue
            val = Decimal(str(amount or 0))
            if tx_type == "income":
                buckets[key]["income"] += val
            else:
                buckets[key]["expense"] += val

        result = []
        for key in sorted(buckets.keys()):
            y, m = key.split("-")
            result.append({
                "month": key,
                "label": f"{m}/{y}",
                "income": buckets[key]["income"],
                "expense": buckets[key]["expense"],
            })
        return result

    def fixed_vs_variable(self, user_id: int, ref: date, account_id: Optional[int] = None) -> dict:
        start, end = _month_bounds(ref)
        query = self.db.query(
            Transaction.recurrence_id, func.sum(Transaction.amount)
        ).filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.competence_date >= start,
            Transaction.competence_date < end,
            Transaction.status != "cancelled",
            Transaction.card_id == None,
        )
        if account_id:
            query = query.filter(Transaction.account_id == account_id)

        fixed = Decimal("0.00")
        variable = Decimal("0.00")
        for rec_id, total in query.group_by(Transaction.recurrence_id).all():
            val = Decimal(str(total or 0))
            if rec_id is not None:
                fixed += val
            else:
                variable += val
        return {"fixed": fixed, "variable": variable}

    def cards_summary(self, user_id: int, ref: date) -> list[dict]:
        cards = self.db.query(Card).filter(Card.user_id == user_id, Card.is_active == True).all()
        start, end = _month_bounds(ref)
        result = []
        for card in cards:
            used = (
                self.db.query(func.sum(Transaction.amount - Transaction.paid_amount))
                .filter(
                    Transaction.user_id == user_id,
                    Transaction.card_id == card.id,
                    Transaction.status.in_(["pending", "overdue"]),
                )
                .scalar() or 0
            )
            invoice = (
                self.db.query(func.sum(Transaction.amount))
                .filter(
                    Transaction.user_id == user_id,
                    Transaction.card_id == card.id,
                    Transaction.transaction_date >= start,
                    Transaction.transaction_date < end,
                )
                .scalar() or 0
            )
            result.append({
                "card_id": card.id,
                "name": card.name,
                "color": card.color,
                "total_limit": Decimal(str(card.total_limit)),
                "used_limit": Decimal(str(used)),
                "current_invoice": Decimal(str(invoice)),
            })
        return result

    def upcoming_bills(self, user_id: int, account_id: Optional[int] = None, limit: int = 5) -> list[dict]:
        horizon = date.today() + timedelta(days=7)
        query = self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.status.in_(["pending", "overdue"]),
            Transaction.card_id == None,
            Transaction.due_date.isnot(None),
            Transaction.due_date <= horizon,
        )
        if account_id:
            query = query.filter(Transaction.account_id == account_id)
        rows = query.order_by(Transaction.due_date.asc()).limit(limit).all()
        return [
            {
                "id": tx.id,
                "description": tx.description,
                "amount": tx.amount,
                "remaining": tx.amount - tx.paid_amount,
                "due_date": tx.due_date,
                "status": tx.status,
            }
            for tx in rows
        ]

    def recent_transactions(self, user_id: int, account_id: Optional[int] = None, limit: int = 5) -> list[dict]:
        query = self.db.query(Transaction).filter(Transaction.user_id == user_id)
        if account_id:
            query = query.filter(Transaction.account_id == account_id)
        rows = (
            query.order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
            .limit(limit).all()
        )
        return [
            {
                "id": tx.id,
                "description": tx.description,
                "amount": tx.amount,
                "type": tx.type,
                "date": tx.transaction_date,
                "status": tx.status,
            }
            for tx in rows
        ]

    def budget_alerts(self, user_id: int, ref: date) -> list[dict]:
        budgets = self.db.query(Budget).filter(Budget.user_id == user_id).all()
        start, end = _month_bounds(ref)
        alerts = []
        for b in budgets:
            category = self.db.query(Category).filter(Category.id == b.category_id).first()
            spent = (
                self.db.query(func.sum(Transaction.amount))
                .filter(
                    Transaction.user_id == user_id,
                    Transaction.category_id == b.category_id,
                    Transaction.type == "expense",
                    Transaction.competence_date >= start,
                    Transaction.competence_date < end,
                    Transaction.card_id == None,
                    Transaction.status != "cancelled",
                )
                .scalar() or 0
            )
            spent_dec = Decimal(str(spent))
            pct = float((spent_dec / b.amount) * 100) if b.amount > 0 else 0.0
            if pct >= 70:
                alerts.append({
                    "category_name": category.name if category else "Categoria",
                    "amount": b.amount,
                    "spent": spent_dec,
                    "percentage": round(pct, 1),
                })
        alerts.sort(key=lambda x: x["percentage"], reverse=True)
        return alerts

    def shared_received_summary(self, user_id: int) -> dict:
        rows = (
            self.db.query(TransactionShare, Transaction, User)
            .join(Transaction, TransactionShare.transaction_id == Transaction.id)
            .join(User, Transaction.user_id == User.id)
            .filter(TransactionShare.user_id == user_id)
            .filter(Transaction.user_id != user_id)
            .order_by(Transaction.transaction_date.desc())
            .all()
        )

        items = []
        total = Decimal("0.00")
        for share, tx, owner in rows:
            items.append({
                "transaction_id": tx.id,
                "description": tx.description,
                "total_amount": tx.amount,
                "my_share": share.share_amount,
                "owner_id": owner.id,
                "owner_name": owner.name,
                "owner_username": owner.username,
                "transaction_date": tx.transaction_date,
                "transaction_status": tx.status,
            })
            total += Decimal(str(share.share_amount))

        return {"count": len(items), "total": total, "items": items[:5]}

    def shared_sent_summary(self, user_id: int) -> dict:
        rows = (
            self.db.query(Transaction, TransactionShare)
            .join(TransactionShare, TransactionShare.transaction_id == Transaction.id)
            .filter(Transaction.user_id == user_id)
            .all()
        )

        by_tx: dict[int, dict] = {}
        for tx, share in rows:
            tid = tx.id
            if tid not in by_tx:
                by_tx[tid] = {
                    "transaction": tx,
                    "my_portion": Decimal("0.00"),
                    "others_share": Decimal("0.00"),
                    "shares_count": 0,
                }
            if share.user_id == user_id:
                by_tx[tid]["my_portion"] = Decimal(str(share.share_amount))
            else:
                by_tx[tid]["others_share"] += Decimal(str(share.share_amount))
            by_tx[tid]["shares_count"] += 1

        items = []
        total_full = Decimal("0.00")
        total_my = Decimal("0.00")
        total_others = Decimal("0.00")
        for tid, data in by_tx.items():
            tx = data["transaction"]
            items.append({
                "transaction_id": tid,
                "description": tx.description,
                "total_amount": tx.amount,
                "my_portion": data["my_portion"],
                "others_share": data["others_share"],
                "shares_count": data["shares_count"],
                "transaction_date": tx.transaction_date,
            })
            total_full += Decimal(str(tx.amount))
            total_my += data["my_portion"]
            total_others += data["others_share"]

        items.sort(key=lambda x: x["transaction_date"], reverse=True)

        return {
            "count": len(items),
            "total_full": total_full,
            "total_my_portion": total_my,
            "total_others_share": total_others,
            "items": items[:5],
        }