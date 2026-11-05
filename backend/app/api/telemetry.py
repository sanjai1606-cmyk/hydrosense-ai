"""
Telemetry Ingestion API Router.
Secured endpoint for receiving DWLR sensor data,
running ML evaluation, and persisting to database.
"""
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from backend.app.core.database import get_db
from backend.app.core.security import verify_station_api_key
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.models.alert import AlertLog
from backend.app.schemas.reading import ReadingCreate, ReadingResponse

router = APIRouter(prefix="/api/telemetry", tags=["Telemetry Ingestion"])

# Global ML Engine instance (initialized once in main.py lifespan)
ml_engine = None


def get_ml_engine():
    global ml_engine
    if ml_engine is None:
        from ml_engine.src.predict import GroundwaterMLEngine
        ml_engine = GroundwaterMLEngine()
    return ml_engine


def create_alert_if_critical(
    db: Session,
    station_id: str,
    water_level: float,
    health_status: str,
    is_anomaly: bool,
    anomaly_reason: str = None,
):
    """Creates an alert log entry when a station hits Critical/Over-Exploited or anomaly."""
    if health_status in ["Critical", "Over-Exploited"]:
        alert = AlertLog(
            station_id=station_id,
            severity="CRITICAL" if health_status == "Over-Exploited" else "WARNING",
            category="DEPLETION",
            message=f"Station {station_id} classified as {health_status} at {water_level:.2f} mbgl.",
            water_level_mbgl=water_level,
        )
        db.add(alert)

    if is_anomaly and anomaly_reason:
        alert = AlertLog(
            station_id=station_id,
            severity="WARNING",
            category="ANOMALY",
            message=f"Sensor anomaly at {station_id}: {anomaly_reason}",
            water_level_mbgl=water_level,
        )
        db.add(alert)


@router.post("/ingest", response_model=ReadingResponse, status_code=status.HTTP_201_CREATED)
def ingest_telemetry(
    reading_in: ReadingCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    api_key: str = Depends(verify_station_api_key),
):
    """
    Secure ingestion endpoint for DWLR telemetry data.

    Pipeline:
    1. Validate API key (X-Station-API-Key header)
    2. Validate reading boundaries (Pydantic physical constraints)
    3. Verify station exists in database
    4. Run ML Anomaly Detection + Risk Classification
    5. Persist evaluated reading to water_readings table
    6. If Critical or Anomaly → log alert to alert_logs table
    """
    # 1. Check station exists
    station = db.query(Station).filter(Station.id == reading_in.station_id).first()
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Station '{reading_in.station_id}' is not registered.",
        )

    # 2. Run ML Engine evaluation
    engine = get_ml_engine()

    # Anomaly detection
    anomaly_result = engine.detect_anomaly(
        water_level_mbgl=reading_in.water_level_mbgl,
        battery_voltage_v=reading_in.battery_voltage_v or 12.5,
        water_temperature_c=reading_in.water_temperature_c or 25.0,
        drawdown_rate_1d=0.0,  # First reading has no previous comparison
    )

    # Risk classification (using current reading as approximation for rolling values)
    health_result = engine.classify_aquifer_health(
        water_level_mbgl=reading_in.water_level_mbgl,
        roll_mean_7=reading_in.water_level_mbgl,
        roll_mean_30=reading_in.water_level_mbgl,
        drawdown_rate_1d=0.0,
        drawdown_rate_7d=0.0,
        rain_sum_7=reading_in.precipitation_mm or 0.0,
        month=reading_in.timestamp.month,
        is_monsoon=1 if reading_in.timestamp.month in [6, 7, 8, 9, 10] else 0,
    )

    # 3. Create the WaterReading database record
    new_reading = WaterReading(
        station_id=reading_in.station_id,
        timestamp=reading_in.timestamp,
        water_level_mbgl=reading_in.water_level_mbgl,
        water_temperature_c=reading_in.water_temperature_c,
        battery_voltage_v=reading_in.battery_voltage_v,
        precipitation_mm=reading_in.precipitation_mm,
        status=health_result["health_status"],
        is_anomaly=anomaly_result["is_anomaly"],
        anomaly_reason=anomaly_result["anomaly_reason"],
    )

    db.add(new_reading)

    # 4. Create alerts if needed (runs in background to not slow down response)
    create_alert_if_critical(
        db=db,
        station_id=reading_in.station_id,
        water_level=reading_in.water_level_mbgl,
        health_status=health_result["health_status"],
        is_anomaly=anomaly_result["is_anomaly"],
        anomaly_reason=anomaly_result["anomaly_reason"],
    )

    db.commit()
    db.refresh(new_reading)

    return new_reading