"""
Pydantic Schemas for DWLR Telemetry Readings with physical bounds validation.
"""
from pydantic import BaseModel, Field, field_validator, ConfigDict
from typing import Optional, List
from datetime import datetime, timezone, timedelta


class ReadingBase(BaseModel):
    station_id: str = Field(..., min_length=3, max_length=50)
    water_level_mbgl: float = Field(
        ...,
        ge=0.0,
        le=300.0,
        description="Depth to water level in meters below ground level (0.0 to 300.0m)"
    )
    water_temperature_c: Optional[float] = Field(
        None,
        ge=-10.0,
        le=60.0,
        description="Water temperature in Celsius (-10°C to 60°C)"
    )
    battery_voltage_v: Optional[float] = Field(
        None,
        ge=2.5,
        le=15.0,
        description="Telemetry battery voltage in Volts (2.5V to 15.0V)"
    )
    precipitation_mm: Optional[float] = Field(
        0.0,
        ge=0.0,
        le=500.0,
        description="Precipitation in mm (0.0 to 500.0mm)"
    )


class ReadingCreate(ReadingBase):
    timestamp: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Telemetry reading UTC timestamp"
    )

    @field_validator("timestamp")
    @classmethod
    def validate_timestamp_within_bounds(cls, v: Optional[datetime]) -> datetime:
        if v is None:
            return datetime.now(timezone.utc)
        # Prevent timestamps too far in future (> 24 hours) or too far in past (> 1 year)
        now = datetime.now(timezone.utc)
        # Ensure v has timezone info for comparison
        if v.tzinfo is None:
            v = v.replace(tzinfo=timezone.utc)
        if v > now + timedelta(hours=24):
            raise ValueError("Timestamp cannot be more than 24 hours in the future.")
        if v < now - timedelta(days=365):
            raise ValueError("Timestamp cannot be older than 365 days.")
        return v


class ReadingBulkCreate(BaseModel):
    readings: List[ReadingCreate] = Field(..., min_length=1, max_length=1000)


class ReadingResponse(ReadingBase):
    id: int
    timestamp: datetime
    status: str
    is_anomaly: bool
    anomaly_reason: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
