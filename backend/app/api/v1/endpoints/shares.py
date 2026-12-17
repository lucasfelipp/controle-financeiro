from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.transaction_share import (
    PairBalance,
    SharedDashboardOut,
    SharedExpenseItem,
    ShareableUser,
    ShareCreate,
    ShareOut,
)
from app.services.share_service import ShareService

router = APIRouter(tags=["Compartilhamento"])


@router.get("/users/shareable", response_model=list[ShareableUser])
def shareable_users(
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).shareable_users()


@router.post(
    "/transactions/{tx_id}/shares",
    response_model=list[ShareOut],
    status_code=201,
)
def set_transaction_shares(
    tx_id: int,
    payload: ShareCreate,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).set_shares(
        current.id, tx_id, payload.share_type,
        [s.model_dump() for s in payload.shares],
    )


@router.get("/transactions/{tx_id}/shares", response_model=list[ShareOut])
def get_transaction_shares(
    tx_id: int,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).get_shares(current.id, tx_id)


@router.delete("/transactions/{tx_id}/shares", status_code=204)
def remove_transaction_shares(
    tx_id: int,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ShareService(db).remove_shares(current.id, tx_id)


@router.get("/shared/balances", response_model=list[PairBalance])
def pair_balances(
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).pair_balances(current.id)


@router.get("/shared/dashboard", response_model=SharedDashboardOut)
def shared_dashboard(
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).shared_dashboard(current.id)


@router.get("/shared/expenses", response_model=list[SharedExpenseItem])
def shared_expenses_list(
    month: Optional[str] = Query(None, description="Mês em formato YYYY-MM (opcional)"),
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).shared_expenses_list(current.id, month)


@router.get("/shares/received")
def received_shares(
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ShareService(db).received_shares(current.id)