from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.card import CardCreate, CardOut, InvoiceSummary, PayInvoiceRequest
from app.services.card_service import CardService

router = APIRouter(prefix="/cards", tags=["Cartões"])

@router.get("", response_model=list[CardOut])
def list_cards(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CardService(db).list_by_user(current_user.id)

@router.post("", response_model=CardOut, status_code=201)
def create_card(payload: CardCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CardService(db).create(current_user.id, payload.model_dump())

@router.get("/{card_id}/invoice", response_model=InvoiceSummary)
def get_invoice(card_id: int, month_year: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CardService(db).get_invoice(current_user.id, card_id, month_year)

@router.post("/{card_id}/pay-invoice")
def pay_invoice(card_id: int, payload: PayInvoiceRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    success = CardService(db).pay_invoice(current_user.id, card_id, payload.account_id, payload.month_year)
    if not success:
        raise HTTPException(status_code=400, detail="Fatura já paga ou vazia.")
    return {"status": "success", "message": "Fatura paga com sucesso"}