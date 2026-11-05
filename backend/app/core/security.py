"""
API Key validation for DWLR IoT device authentication.
"""
from fastapi import Header, HTTPException, status
from backend.app.core.config import settings


def verify_station_api_key(
    x_station_api_key: str = Header(..., description="Pre-shared DWLR telemetry API key"),
):
    """
    FastAPI dependency that validates the X-Station-API-Key header.
    Rejects unauthorized ingestion attempts with HTTP 403 Forbidden.
    """
    if x_station_api_key != settings.INGESTION_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing Station API Key.",
        )
    return x_station_api_key