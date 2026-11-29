from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import App_User
from app.routers.auth import get_curr_user

from app.schemas.ai_insights import (
    AIHealthSummaryResponse,
    PharmacistQuestionsResponse
)

from app.services.gemini_service import (
    generate_health_insight,
    generate_pharmacist_questions,
    AIServiceError
)

from app.services.health_stats import (
    ALLOWED_DAYS,
    build_health_stats,
    has_data
)

router = APIRouter(
    prefix="/api/ai-insights",
    tags=["AI Health Insights"]
)

#avoids calling gemini instead this is displayed when the range has no doses scheduled and no symptoms have been logged
EMPTY_SUMMARY = (
    "There are no medication or symptom logs in this time range yet."
    "Once you log doses or symptoms, your summary will show up here."
)

#...starter questions when there's nothing logged in
EMPTY_QUESTIONS = [
    "What is the best way to keep track of my medications and doses?",
    "What should I write down when I notice a new symptomm?",
    "What information should I bring to my next pharmacy visit?"
]


# Temporary fictional data for development and testing
# MOCK_HEALTH_DATA = {
#     "days": 7,
#     "scheduled_doses": 14,
#     "taken_doses": 11,
#     "unlogged_doses": 3,
#     "symptoms": {
#         "Headache": 3,
#         "Fatigue": 2
#     }
# }

# The user's real stats for the last 7, 14 or 30 days
def get_stats(days: int, db: Session, current_user: App_User) -> dict:
    if days not in ALLOWED_DAYS:
        raise HTTPException(
            status_code=422,
            detail="days must be 7, 14 or 30."
        )

    return build_health_stats(db, current_user, days)


#users health statistics without using gemini AI api
@router.get("/stats")
def get_health_stats(
    days: int = Query(7),
    db: Session = Depends(get_db),
    current_user: App_User = Depends(get_curr_user)
):
    return get_stats(days, db, current_user)


# Generate AI health summary
@router.get("/summary", response_model=AIHealthSummaryResponse)
def get_ai_summary(
    days: int = Query(7),
    db: Session = Depends(get_db),
    current_user=Depends(get_curr_user)
):
    stats = get_stats(days, db, current_user)

    if not has_data(stats):
        return AIHealthSummaryResponse(summary=EMPTY_SUMMARY)

    try:
        summary = generate_health_insight(stats)

        return AIHealthSummaryResponse(summary=summary)

    except AIServiceError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error)
        ) from error


# Generate pharmacist questions
@router.get("/pharmacist-questions",response_model=PharmacistQuestionsResponse)
def get_pharmacist_questions(
    days: int = Query(7),
    db: Session = Depends(get_db),
    current_user=Depends(get_curr_user)
):
    stats = get_stats(days, db, current_user)

    if not has_data(stats):
        return PharmacistQuestionsResponse(questions=EMPTY_QUESTIONS)
    
    try:
        questions = generate_pharmacist_questions(stats)

        return PharmacistQuestionsResponse(
            questions=questions
        )

    except AIServiceError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error)
        ) from error