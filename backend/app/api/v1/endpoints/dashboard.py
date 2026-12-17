from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.dashboard import DashboardIndicators, DashboardOut
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardOut)
def get_dashboard(
    reference: Optional[date] = Query(None),
    account_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ref_date = reference or date.today()
    service = DashboardService(db)

    indicators = service.indicators(current_user.id, ref_date, account_id)
    categories = service.expenses_by_category(current_user.id, ref_date, account_id)
    evolution = service.monthly_evolution(current_user.id, ref_date, account_id)
    fixed_var = service.fixed_vs_variable(current_user.id, ref_date, account_id)
    cards = service.cards_summary(current_user.id, ref_date)
    bills = service.upcoming_bills(current_user.id, account_id)
    recent = service.recent_transactions(current_user.id, account_id)
    alerts = service.budget_alerts(current_user.id, ref_date)
    shared_received = service.shared_received_summary(current_user.id)
    shared_sent = service.shared_sent_summary(current_user.id)

    return DashboardOut(
        reference_month=ref_date.strftime("%Y-%m"),
        indicators=DashboardIndicators(**indicators),
        expenses_by_category=categories,
        monthly_evolution=evolution,
        fixed_vs_variable=fixed_var,
        cards_summary=cards,
        upcoming_bills=bills,
        recent_transactions=recent,
        budget_alerts=alerts,
        shared_received=shared_received,
        shared_sent=shared_sent,
    )