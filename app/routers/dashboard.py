from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud
from app.dependencies import get_current_user
from app.schemas.dashboard import DashboardSummary

router = APIRouter()


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Any logged-in role can view the dashboard - it's read-only and
    aggregate, so there's nothing role-sensitive being exposed here."""
    return crud.get_dashboard_summary(db)
