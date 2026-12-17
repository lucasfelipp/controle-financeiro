from datetime import date
from decimal import Decimal
from typing import Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.transaction import Transaction
from app.models.transaction_share import TransactionShare
from app.models.user import User


class ShareService:
    def __init__(self, db: Session):
        self.db = db

    # ---------- CRUD de shares ----------
    def set_shares(self, user_id: int, tx_id: int, share_type: str, shares: list[dict]):
        tx = (
            self.db.query(Transaction)
            .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
            .first()
        )
        if not tx:
            raise HTTPException(404, "Movimentação não encontrada.")
        if tx.type != "expense":
            raise HTTPException(400, "Apenas despesas podem ser compartilhadas.")

        if len(shares) < 2:
            raise HTTPException(
                400, "O compartilhamento precisa de pelo menos 2 participantes."
            )

        total = sum(Decimal(str(s["share_amount"])) for s in shares)
        if abs(total - tx.amount) > Decimal("0.01"):
            raise HTTPException(
                400,
                f"A soma das quotas ({total}) deve ser igual ao valor da despesa ({tx.amount}).",
            )

        user_ids = [s["user_id"] for s in shares]
        if len(set(user_ids)) != len(user_ids):
            raise HTTPException(400, "Não pode haver usuários duplicados.")

        valid = (
            self.db.query(User)
            .filter(User.id.in_(user_ids), User.is_active == True)
            .count()
        )
        if valid != len(user_ids):
            raise HTTPException(400, "Participantes inválidos ou inativos.")

        self.db.query(TransactionShare).filter(
            TransactionShare.transaction_id == tx_id
        ).delete()

        created = []
        for s in shares:
            sh = TransactionShare(
                transaction_id=tx_id,
                user_id=s["user_id"],
                share_type=share_type,
                share_amount=Decimal(str(s["share_amount"])),
            )
            self.db.add(sh)
            created.append(sh)

        self.db.commit()
        for sh in created:
            self.db.refresh(sh)
        return created

    def get_shares(self, user_id: int, tx_id: int):
        tx = self.db.query(Transaction).filter(Transaction.id == tx_id).first()
        if not tx:
            raise HTTPException(404, "Movimentação não encontrada.")

        is_owner = tx.user_id == user_id
        has_share = (
            self.db.query(TransactionShare)
            .filter(
                TransactionShare.transaction_id == tx_id,
                TransactionShare.user_id == user_id,
            )
            .first()
        )
        if not is_owner and not has_share:
            raise HTTPException(403, "Sem acesso a essa movimentação.")

        return (
            self.db.query(TransactionShare)
            .filter(TransactionShare.transaction_id == tx_id)
            .all()
        )

    def remove_shares(self, user_id: int, tx_id: int):
        tx = (
            self.db.query(Transaction)
            .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
            .first()
        )
        if not tx:
            raise HTTPException(404, "Movimentação não encontrada.")
        self.db.query(TransactionShare).filter(
            TransactionShare.transaction_id == tx_id
        ).delete()
        self.db.commit()

    # ---------- Auxiliares ----------
    def shareable_users(self) -> list[User]:
        return self.db.query(User).filter(User.is_active == True).order_by(User.name).all()

    def _shared_transaction_ids(self, user_id: int) -> set[int]:
        """IDs de transações compartilhadas em que o usuário está envolvido (dono ou share)."""
        owned = (
            self.db.query(TransactionShare.transaction_id)
            .join(Transaction, TransactionShare.transaction_id == Transaction.id)
            .filter(Transaction.user_id == user_id)
            .distinct()
            .all()
        )
        received = (
            self.db.query(TransactionShare.transaction_id)
            .filter(TransactionShare.user_id == user_id)
            .distinct()
            .all()
        )
        ids = {tid for (tid,) in owned} | {tid for (tid,) in received}
        return ids

    def _get_shared_user_ids(self, user_id: int) -> set[int]:
        owner_ids = (
            self.db.query(Transaction.user_id)
            .join(TransactionShare, TransactionShare.transaction_id == Transaction.id)
            .filter(TransactionShare.user_id == user_id)
            .distinct()
            .all()
        )
        shared_user_ids = (
            self.db.query(TransactionShare.user_id)
            .join(Transaction, TransactionShare.transaction_id == Transaction.id)
            .filter(Transaction.user_id == user_id)
            .distinct()
            .all()
        )
        ids = {user_id}
        for (oid,) in owner_ids:
            ids.add(oid)
        for (sid,) in shared_user_ids:
            ids.add(sid)
        return ids

    # ---------- Lista de despesas compartilhadas ----------
    def shared_expenses_list(self, user_id: int, month_year: Optional[str] = None) -> list[dict]:
        tx_ids = self._shared_transaction_ids(user_id)
        if not tx_ids:
            return []

        query = self.db.query(Transaction).filter(Transaction.id.in_(tx_ids))
        if month_year:
            year, month = map(int, month_year.split("-"))
            start = date(year, month, 1)
            end = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
            query = query.filter(
                Transaction.transaction_date >= start,
                Transaction.transaction_date < end,
            )

        txs = query.order_by(Transaction.transaction_date.desc()).all()
        users_map = {u.id: u for u in self.db.query(User).all()}

        result = []
        for tx in txs:
            shares = (
                self.db.query(TransactionShare)
                .filter(TransactionShare.transaction_id == tx.id)
                .all()
            )
            if not shares:
                continue

            my_share = Decimal("0.00")
            others_share = Decimal("0.00")
            share_list = []
            for sh in shares:
                u = users_map.get(sh.user_id)
                share_list.append(
                    {
                        "user_id": sh.user_id,
                        "name": u.name if u else "?",
                        "username": u.username if u else "?",
                        "share_amount": sh.share_amount,
                    }
                )
                if sh.user_id == user_id:
                    my_share = Decimal(str(sh.share_amount))
                else:
                    others_share += Decimal(str(sh.share_amount))

            owner = users_map.get(tx.user_id)
            result.append(
                {
                    "transaction_id": tx.id,
                    "description": tx.description,
                    "total_amount": tx.amount,
                    "transaction_date": tx.transaction_date,
                    "transaction_status": tx.status,
                    "paid_by_user_id": tx.user_id,
                    "paid_by_user_name": owner.name if owner else "?",
                    "paid_by_username": owner.username if owner else "?",
                    "my_share": my_share,
                    "others_share": others_share,
                    "shares": share_list,
                }
            )
        return result

    # ---------- Quem deve o quê ----------
    def pair_balances(self, user_id: int) -> list[dict]:
        rows = (
            self.db.query(TransactionShare, Transaction)
            .join(Transaction, TransactionShare.transaction_id == Transaction.id)
            .all()
        )
        users = {u.id: u for u in self.db.query(User).all()}

        debts: dict[tuple[int, int], Decimal] = {}
        for share, tx in rows:
            if share.user_id == tx.user_id:
                continue
            if user_id not in (share.user_id, tx.user_id):
                continue
            key = (share.user_id, tx.user_id)
            debts[key] = debts.get(key, Decimal("0.00")) + Decimal(str(share.share_amount))

        netted: dict[tuple[int, int], Decimal] = {}
        visited = set()
        for (debtor, creditor), amount in debts.items():
            if (debtor, creditor) in visited:
                continue
            reverse = debts.get((creditor, debtor), Decimal("0.00"))
            net = amount - reverse
            if net > 0:
                netted[(debtor, creditor)] = net
            elif net < 0:
                netted[(creditor, debtor)] = -net
            visited.add((debtor, creditor))
            visited.add((creditor, debtor))

        return [
            {
                "from_user_id": d,
                "from_user_name": users[d].name if d in users else f"User {d}",
                "to_user_id": c,
                "to_user_name": users[c].name if c in users else f"User {c}",
                "amount": amt,
            }
            for (d, c), amt in netted.items()
            if amt > 0
        ]

    # ---------- Dashboard Conjunto (redesenhado) ----------
    def shared_dashboard(self, user_id: int) -> dict:
        tx_ids = self._shared_transaction_ids(user_id)
        group_ids = self._get_shared_user_ids(user_id)

        if not tx_ids:
            return {
                "group_user_ids": list(group_ids),
                "shared_expenses_count": 0,
                "shared_expenses_total": Decimal("0.00"),
                "my_total_share": Decimal("0.00"),
                "others_total_share": Decimal("0.00"),
                "my_paid_amount": Decimal("0.00"),
                "my_net_balance": Decimal("0.00"),
                "per_user": [],
            }

        txs = self.db.query(Transaction).filter(Transaction.id.in_(tx_ids)).all()
        shares_all = (
            self.db.query(TransactionShare)
            .filter(TransactionShare.transaction_id.in_(tx_ids))
            .all()
        )
        users_map = {
            u.id: u for u in self.db.query(User).filter(User.id.in_(group_ids)).all()
        }

        shared_total = Decimal("0.00")
        my_total_share = Decimal("0.00")
        others_total_share = Decimal("0.00")
        my_paid_amount = Decimal("0.00")

        for tx in txs:
            shared_total += Decimal(str(tx.amount))
            if tx.user_id == user_id:
                my_paid_amount += Decimal(str(tx.amount))

        for sh in shares_all:
            if sh.user_id == user_id:
                my_total_share += Decimal(str(sh.share_amount))
            else:
                others_total_share += Decimal(str(sh.share_amount))

        my_net_balance = my_paid_amount - my_total_share

        per_user_map: dict[int, dict] = {}
        for uid in group_ids:
            u = users_map.get(uid)
            if not u:
                continue
            per_user_map[uid] = {
                "user_id": uid,
                "name": u.name,
                "username": u.username,
                "paid_amount": Decimal("0.00"),
                "share_amount": Decimal("0.00"),
                "net_balance": Decimal("0.00"),
            }

        for tx in txs:
            if tx.user_id in per_user_map:
                per_user_map[tx.user_id]["paid_amount"] += Decimal(str(tx.amount))
        for sh in shares_all:
            if sh.user_id in per_user_map:
                per_user_map[sh.user_id]["share_amount"] += Decimal(str(sh.share_amount))

        for uid, data in per_user_map.items():
            data["net_balance"] = data["paid_amount"] - data["share_amount"]

        return {
            "group_user_ids": list(group_ids),
            "shared_expenses_count": len(txs),
            "shared_expenses_total": shared_total,
            "my_total_share": my_total_share,
            "others_total_share": others_total_share,
            "my_paid_amount": my_paid_amount,
            "my_net_balance": my_net_balance,
            "per_user": list(per_user_map.values()),
        }

    # ---------- Received shares (para a aba "Compartilhadas comigo") ----------
    def received_shares(self, user_id: int) -> list[dict]:
        rows = (
            self.db.query(TransactionShare, Transaction, User)
            .join(Transaction, TransactionShare.transaction_id == Transaction.id)
            .join(User, Transaction.user_id == User.id)
            .filter(TransactionShare.user_id == user_id)
            .filter(Transaction.user_id != user_id)
            .order_by(Transaction.transaction_date.desc())
            .all()
        )
        return [
            {
                "transaction_id": tx.id,
                "description": tx.description,
                "total_amount": tx.amount,
                "my_share": share.share_amount,
                "owner_id": owner.id,
                "owner_name": owner.name,
                "owner_username": owner.username,
                "transaction_date": tx.transaction_date,
                "transaction_status": tx.status,
            }
            for share, tx, owner in rows
        ]