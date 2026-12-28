from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, accounts, categories, transactions, dashboard,
    cards, recurrences, budgets, goals, settings, reports, imports,
    users, shares, attachments, assistant,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(accounts.router)
api_router.include_router(categories.router)
api_router.include_router(transactions.router)
api_router.include_router(dashboard.router)
api_router.include_router(cards.router)
api_router.include_router(recurrences.router)
api_router.include_router(budgets.router)
api_router.include_router(goals.router)
api_router.include_router(settings.router)
api_router.include_router(reports.router)
api_router.include_router(imports.router)
api_router.include_router(users.router)
api_router.include_router(shares.router)
api_router.include_router(attachments.router)
api_router.include_router(assistant.router)