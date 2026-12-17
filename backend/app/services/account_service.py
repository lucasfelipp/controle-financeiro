from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import case, func
from sqlalchemy.orm import Session
from app.models.account import Account
from app.models.transaction import Transaction


class AccountService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        return self.db.query(Account).filter(Account.user_id == user_id).all()

    def create(self, user_id: int, name: str, initial_balance: Decimal):
        account = Account(user_id=user_id, name=name, initial_balance=initial_balance)
        self.db.add(account)
        self.db.commit()
        self.db.refresh(account)
        return account

    def update(self, user_id: int, account_id: int, data: dict):
        account = (
            self.db.query(Account)
            .filter(Account.id == account_id, Account.user_id == user_id)
            .first()
        )
        if not account:
            raise HTTPException(status_code=404, detail="Conta não encontrada")

        for key, value in data.items():
            if value is not None and hasattr(account, key):
                setattr(account, key, value)

        self.db.commit()
        self.db.refresh(account)
        return account

    def delete(self, user_id: int, account_id: int):
        account = (
            self.db.query(Account)
            .filter(Account.id == account_id, Account.user_id == user_id)
            .first()
        )
        if not account:
            raise HTTPException(status_code=404, detail="Conta não encontrada")

        has_transactions = (
            self.db.query(Transaction)
            .filter(Transaction.account_id == account_id)
            .first()
        )
        if has_transactions:
            raise HTTPException(
                status_code=400,
                detail="Não é possível excluir uma conta que possui movimentações vinculadas.",
            )

        self.db.delete(account)
        self.db.commit()

    def get_balance(self, user_id: int, account_id: int) -> dict:
        account = (
            self.db.query(Account)
            .filter(Account.id == account_id, Account.user_id == user_id)
            .first()
        )
        if not account:
            raise HTTPException(status_code=404, detail="Conta não encontrada")

        sums = (
            self.db.query(
                func.coalesce(
                    func.sum(
                        case(
                            (Transaction.status == "received", Transaction.paid_amount),
                            else_=Decimal("0.00"),
                        )
                    ),
                    Decimal("0.00"),
                ).label("incomes"),
                func.coalesce(
                    func.sum(
                        case(
                            (Transaction.status == "paid", Transaction.paid_amount),
                            else_=Decimal("0.00"),
                        )
                    ),
                    Decimal("0.00"),
                ).label("expenses"),
            )
            .filter(
                Transaction.account_id == account_id,
                Transaction.user_id == user_id,
                Transaction.card_id == None,
            )
            .one()
        )

        incomes = Decimal(str(sums.incomes or 0))
        expenses = Decimal(str(sums.expenses or 0))
        initial = Decimal(str(account.initial_balance))

        return {
            "account_id": account.id,
            "initial_balance": initial,
            "total_incomes": incomes,
            "total_expenses": expenses,
            "current_balance": initial + incomes - expenses,
        }