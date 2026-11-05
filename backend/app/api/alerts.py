"""
Alerts & Incident Management API Router.
Handles querying, filtering, and resolving automated groundwater depletion alerts.
"""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime, timezone

from backend.app.core.database import get_db
from backend.app.models.alert import AlertLog
from backend.app.models.station import Station
from backend.app.schemas.alert import AlertResponse, AlertResolve

router = APIRouter(prefix="/api/alerts", tags=["Alerts & Notifications"])


@router.get("/", response_model=List[AlertResponse])
def list_alerts(
    is_resolved: Optional[bool] = Query(None, description="Filter by resolution state"),
    severity: Optional[str] = Query(None, description="Filter by CRITICAL, WARNING, or INFO"),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """
    Returns a list of alerts, ordered from newest to oldest.
    """
    query = db.query(AlertLog)

    if is_resolved is not None:
        query = query.filter(AlertLog.is_resolved == is_resolved)

    if severity:
        query = query.filter(AlertLog.severity == severity.upper())

    alerts = query.order_by(desc(AlertLog.timestamp)).limit(limit).all()
    return alerts


@router.get("/summary")
def get_alerts_summary(db: Session = Depends(get_db)):
    """
    Returns quick counts of unresolved alerts for notification badges.
    """
    unresolved_total = db.query(AlertLog).filter(AlertLog.is_resolved == False).count()
    critical_count = (
        db.query(AlertLog)
        .filter(AlertLog.is_resolved == False)
        .filter(AlertLog.severity == "CRITICAL")
        .count()
    )
    warning_count = (
        db.query(AlertLog)
        .filter(AlertLog.is_resolved == False)
        .filter(AlertLog.severity == "WARNING")
        .count()
    )

    return {
        "unresolved_alerts": unresolved_total,
        "critical_alerts": critical_count,
        "warning_alerts": warning_count,
    }


@router.patch("/{alert_id}/resolve", response_model=AlertResponse)
def resolve_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    """
    Marks an active alert as resolved by an operator.
    """
    alert = db.query(AlertLog).filter(AlertLog.id == alert_id).first()
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert with ID {alert_id} not found.",
        )

    alert.is_resolved = True
    alert.resolved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)

    return alert