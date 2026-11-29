from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from sqlalchemy.orm import Session
from app.models.health import SymptomLog
from app.models.medication import DoseLog, Medication, Reminder
from app.models.user import App_User

ALLOWED_DAYS = (7, 14, 30)
SEVERITIES = ["Mild", "Moderate", "Severe"]

def user_today(user: App_User) -> date:
    try:
        return datetime.now(ZoneInfo(user.timezone)).date()
    except (ZoneInfoNotFoundError, ValueError, TypeError):
        return date.today()


def build_health_stats(db: Session, user: App_User, days: int) -> dict:
    end_date = user_today(user)
    start_date = end_date - timedelta(days=days - 1)
    all_days = [start_date + timedelta(days=i) for i in range(days)]

    #doses
    medications = db.query(Medication).filter(Medication.user_id == user.id).all()
    med_ids = [med.id for med in medications]

    # active reminder times per medication
    reminder_times = {med.id: [] for med in medications}
    if med_ids:
        reminders = db.query(Reminder).filter(Reminder.med_id.in_(med_ids), Reminder.is_active.is_(True)).all()
        for reminder in reminders:
            reminder_times[reminder.med_id].append(reminder.dose_time.strftime("%H:%M"))

    #every dose checked off
    taken_doses = set()
    if med_ids:
        logs = db.query(DoseLog).filter(DoseLog.med_id.in_(med_ids), DoseLog.dose_date.between(start_date, end_date)).all()
        taken_doses = {(log.med_id, log.dose_date, log.dose_time) for log in logs}

    per_medication = {med.id: {"name": med.med_name, "scheduled": 0, "taken": 0} for med in medications}
    doses_per_day = []

    for day in all_days:
        scheduled = taken = 0

        for med in medications:
            #days the medication is active
            if day < med.start_date or (med.end_date and day > med.end_date):
                continue

            for time in reminder_times[med.id]:
                scheduled += 1
                per_medication[med.id]["scheduled"] += 1

                if (med.id, day, time) in taken_doses:
                    taken += 1
                    per_medication[med.id]["taken"] += 1

        doses_per_day.append({"date": day.isoformat(), "scheduled": scheduled, "taken": taken})

    scheduled_total = sum(day["scheduled"] for day in doses_per_day)
    taken_total = sum(day["taken"] for day in doses_per_day)

    #symptoms
    entries = db.query(SymptomLog).filter(SymptomLog.user_id == user.id,SymptomLog.date.between(start_date, end_date)).all()

    counts = {}
    severity = {}
    for entry in entries:
        counts[entry.symptom] = counts.get(entry.symptom, 0) + 1
        severity.setdefault(entry.symptom, {})
        severity[entry.symptom][entry.severity] = severity[entry.symptom].get(entry.severity, 0) + 1

    # most logged first, then A-Z
    names = sorted(counts, key=lambda name: (-counts[name], name))

    return {
        "days": days,
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),

        "scheduled_doses": scheduled_total,
        "taken_doses": taken_total,
        "unlogged_doses": scheduled_total - taken_total,
        "symptoms": {name: counts[name] for name in names},

        #extra detail for the AI
        "medications": [
            {**med, "unlogged": med["scheduled"] - med["taken"]}
            for med in per_medication.values() if med["scheduled"] > 0
        ],
        "doses_per_day": doses_per_day,
        "symptom_entries": len(entries),
        "symptom_severity": {
            name: {level: severity[name][level] for level in SEVERITIES if level in severity[name]}
            for name in names
        },
        "symptoms_per_day": [
            {"date": day.isoformat(), "count": sum(1 for entry in entries if entry.date == day)}
            for day in all_days
        ],
    }


def has_data(stats: dict) -> bool:
    #nothing scheduled/no symptoms logged then no reason to call Gemini api
    return stats["scheduled_doses"] > 0 or stats["symptom_entries"] > 0