from decimal import Decimal
from sqlalchemy.orm import Session
from app.models.goal import Goal
from fastapi import HTTPException

class GoalService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        goals = self.db.query(Goal).filter(Goal.user_id == user_id).all()
        result = []
        for g in goals:
            percentage = float((g.current_amount / g.target_amount) * 100) if g.target_amount > 0 else 0
            result.append({
                "id": g.id,
                "name": g.name,
                "target_amount": g.target_amount,
                "current_amount": g.current_amount,
                "deadline": g.deadline,
                "percentage": round(percentage, 1)
            })
        return result

    def create(self, user_id: int, data: dict):
        goal = Goal(user_id=user_id, **data)
        self.db.add(goal)
        self.db.commit()
        self.db.refresh(goal)
        return goal

    def contribute(self, user_id: int, goal_id: int, amount: Decimal):
        goal = self.db.query(Goal).filter(Goal.id == goal_id, Goal.user_id == user_id).first()
        if not goal:
            raise HTTPException(status_code=404, detail="Meta não encontrada")
        
        goal.current_amount += amount
        self.db.commit()
        self.db.refresh(goal)
        return goal