"""
Analytics & Forecasting API Router.
Provides real-time KPI metrics and on-demand XGBoost time-series forecasting.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from datetime import datetime, timezone
import pandas as pd
import numpy as np

from backend.app.core.database import get_db
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.models.alert import AlertLog
from backend.app.api.telemetry import get_ml_engine

router = APIRouter(prefix="/api", tags=["Analytics & Forecasting"])


@router.get("/analytics/overview")
def get_system_overview(db: Session = Depends(get_db)):
    """
    Returns high-level system KPIs for the frontend dashboard cards:
    - Total stations
    - Average water depth
    - Aquifer health breakdown
    - Recent anomalies & critical alert count
    """
    stations = db.query(Station).filter(Station.is_active == True).all()
    total_stations = len(stations)

    if total_stations == 0:
        return {
            "total_stations": 0,
            "average_water_level_mbgl": 0.0,
            "health_distribution": {},
            "active_alerts_count": 0,
            "anomalies_detected_count": 0,
        }

    # Fetch the latest reading for each station
    latest_readings = []
    status_counts = {"Safe": 0, "Semi-Critical": 0, "Critical": 0, "Over-Exploited": 0}

    for s in stations:
        latest = (
            db.query(WaterReading)
            .filter(WaterReading.station_id == s.id)
            .order_by(desc(WaterReading.timestamp))
            .first()
        )
        if latest:
            latest_readings.append(latest.water_level_mbgl)
            status_counts[latest.status] = status_counts.get(latest.status, 0) + 1

    avg_depth = round(float(np.mean(latest_readings)), 2) if latest_readings else 0.0
    active_alerts = db.query(AlertLog).filter(AlertLog.is_resolved == False).count()
    total_anomalies = db.query(WaterReading).filter(WaterReading.is_anomaly == True).count()

    return {
        "total_stations": total_stations,
        "average_water_level_mbgl": avg_depth,
        "health_distribution": status_counts,
        "active_alerts_count": active_alerts,
        "anomalies_detected_count": total_anomalies,
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/stations/{station_id}/forecast")
def generate_station_forecast(
    station_id: str,
    horizon_days: int = 7,
    db: Session = Depends(get_db)
):
    """
    Computes time-series lag and rolling statistics from database history
    and invokes the XGBoost model to forecast the water level across a
    configurable predictive horizon (7, 14, or 30 days ahead).
    """
    station = db.query(Station).filter(Station.id == station_id).first()
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Station '{station_id}' not found.",
        )

    # Fetch the last 40 readings for this station to calculate rolling metrics
    readings = (
        db.query(WaterReading)
        .filter(WaterReading.station_id == station_id)
        .order_by(desc(WaterReading.timestamp))
        .limit(40)
        .all()
    )

    if not readings:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No telemetry readings found for station '{station_id}'. Cannot forecast.",
        )

    # Sort chronologically (oldest -> newest) for window calculations
    readings = list(reversed(readings))
    depths = [r.water_level_mbgl for r in readings]
    rains = [r.precipitation_mm or 0.0 for r in readings]

    latest_reading = readings[-1]
    current_depth = latest_reading.water_level_mbgl

    # Calculate rolling and lag features
    roll_mean_7 = float(np.mean(depths[-7:])) if len(depths) >= 7 else current_depth
    roll_mean_30 = float(np.mean(depths[-30:])) if len(depths) >= 30 else current_depth
    roll_std_7 = float(np.std(depths[-7:])) if len(depths) >= 7 else 0.1
    rain_sum_7 = float(np.sum(rains[-7:])) if len(rains) >= 7 else 0.0

    lag_1 = depths[-2] if len(depths) >= 2 else current_depth
    lag_7 = depths[-8] if len(depths) >= 8 else current_depth
    lag_14 = depths[-15] if len(depths) >= 15 else current_depth

    drawdown_rate_1d = round(current_depth - lag_1, 3)
    drawdown_rate_7d = round(current_depth - lag_7, 3)

    now = datetime.now(timezone.utc)

    # Run Iterative Multi-Step ML Forecaster
    engine = get_ml_engine()
    multi_forecast = engine.forecast_multi_step(
        depths_history=depths,
        rains_history=rains,
        horizon_days=horizon_days,
        start_date=now,
    )

    predicted_depth = multi_forecast["predicted_water_level_mbgl"]
    projected_change = multi_forecast["projected_change_meters"]
    projected_trend = multi_forecast["projected_trend"]
    conf_score = multi_forecast["confidence_score"]

    how_it_works = [
        {
            "step": 1,
            "title": "Telemetry Window & Baseline",
            "detail": (
                f"Analyzed {len(depths)} chronological readings for {station.name}, "
                f"anchoring at {current_depth:.2f} mbgl (7-day mean {roll_mean_7:.2f} mbgl, "
                f"30-day mean {roll_mean_30:.2f} mbgl)."
            ),
        },
        {
            "step": 2,
            "title": "Rainfall & Drawdown Momentum",
            "detail": (
                f"Captured 7-day cumulative rainfall of {rain_sum_7:.1f} mm alongside a "
                f"7-day drawdown rate of {drawdown_rate_7d:+.2f} m ({drawdown_rate_1d:+.2f} m/day)."
            ),
        },
        {
            "step": 3,
            "title": "Iterative XGBoost Multi-Step Projection",
            "detail": (
                f"Rolled 7-day XGBoost predictions forward across {horizon_days} days with "
                f"widening 95% confidence bounds, projecting {predicted_depth:.2f} mbgl "
                f"({projected_change:+.2f} m, {projected_trend})."
            ),
        },
    ]

    return {
        "station_id": station.id,
        "station_name": station.name,
        "district": station.district,
        "state": station.state,
        "current_water_level_mbgl": current_depth,
        "forecast_horizon_days": horizon_days,
        "forecast": {
            "predicted_water_level_mbgl": predicted_depth,
            "projected_change_meters": projected_change,
            "projected_trend": projected_trend,
            "confidence_score": conf_score,
            "model_version": f"XGBoost-MultiStep-{horizon_days}d",
        },
        "features_used": {
            "roll_mean_7": round(roll_mean_7, 2),
            "roll_mean_30": round(roll_mean_30, 2),
            "drawdown_rate_1d": drawdown_rate_1d,
            "rain_sum_7": round(rain_sum_7, 2),
        },
        "daily_forecast": multi_forecast["daily_forecast"],
        "factor_attributions": multi_forecast["factor_attributions"],
        "how_it_works": how_it_works,
    }
