"""
Stations API Router.
Endpoints for listing, retrieving, and querying DWLR monitoring stations.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List

from backend.app.core.database import get_db
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.schemas.station import StationResponse, StationCreate, StationWithLatestReading

router = APIRouter(prefix="/api/stations", tags=["Stations"])


@router.get("/", response_model=List[StationWithLatestReading])
def list_all_stations(db: Session = Depends(get_db)):
    """
    Returns all active DWLR monitoring stations
    enriched with their most recent telemetry reading.
    """
    stations = db.query(Station).filter(Station.is_active == True).all()
    results = []

    for station in stations:
        # Fetch the latest reading for this station
        latest = (
            db.query(WaterReading)
            .filter(WaterReading.station_id == station.id)
            .order_by(desc(WaterReading.timestamp))
            .first()
        )

        station_data = StationWithLatestReading(
            id=station.id,
            name=station.name,
            district=station.district,
            state=station.state,
            latitude=station.latitude,
            longitude=station.longitude,
            aquifer_type=station.aquifer_type,
            total_depth_m=station.total_depth_m,
            safe_threshold_mbgl=station.safe_threshold_mbgl,
            critical_threshold_mbgl=station.critical_threshold_mbgl,
            is_active=station.is_active,
            created_at=station.created_at,
            latest_water_level_mbgl=latest.water_level_mbgl if latest else None,
            latest_status=latest.status if latest else None,
            latest_reading_time=latest.timestamp if latest else None,
            is_alert_active=(latest.status in ["Critical", "Over-Exploited"]) if latest else False,
        )
        results.append(station_data)

    return results


@router.get("/{station_id}", response_model=StationWithLatestReading)
def get_station_detail(station_id: str, db: Session = Depends(get_db)):
    """Returns a single station with its latest reading."""
    station = db.query(Station).filter(Station.id == station_id).first()
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Station '{station_id}' not found.",
        )

    latest = (
        db.query(WaterReading)
        .filter(WaterReading.station_id == station.id)
        .order_by(desc(WaterReading.timestamp))
        .first()
    )

    return StationWithLatestReading(
        id=station.id,
        name=station.name,
        district=station.district,
        state=station.state,
        latitude=station.latitude,
        longitude=station.longitude,
        aquifer_type=station.aquifer_type,
        total_depth_m=station.total_depth_m,
        safe_threshold_mbgl=station.safe_threshold_mbgl,
        critical_threshold_mbgl=station.critical_threshold_mbgl,
        is_active=station.is_active,
        created_at=station.created_at,
        latest_water_level_mbgl=latest.water_level_mbgl if latest else None,
        latest_status=latest.status if latest else None,
        latest_reading_time=latest.timestamp if latest else None,
        is_alert_active=(latest.status in ["Critical", "Over-Exploited"]) if latest else False,
    )


@router.get("/{station_id}/history")
def get_station_history(
    station_id: str,
    days: int = 90,
    db: Session = Depends(get_db),
):
    """
    Returns time-series water level readings for a station.
    Used by the frontend to render trend charts.
    """
    from datetime import datetime, timedelta, timezone

    station = db.query(Station).filter(Station.id == station_id).first()
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Station '{station_id}' not found.",
        )

    cutoff = datetime.now(timezone.utc) - timedelta(days=days)

    readings = (
        db.query(WaterReading)
        .filter(WaterReading.station_id == station_id)
        .filter(WaterReading.timestamp >= cutoff)
        .order_by(WaterReading.timestamp)
        .all()
    )

    return {
        "station_id": station_id,
        "station_name": station.name,
        "days_requested": days,
        "total_readings": len(readings),
        "readings": [
            {
                "timestamp": r.timestamp.isoformat(),
                "water_level_mbgl": r.water_level_mbgl,
                "water_temperature_c": r.water_temperature_c,
                "battery_voltage_v": r.battery_voltage_v,
                "precipitation_mm": r.precipitation_mm,
                "status": r.status,
                "is_anomaly": r.is_anomaly,
            }
            for r in readings
        ],
    }