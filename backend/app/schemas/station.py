"""
Pydantic Schemas for DWLR Monitoring Stations.
"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime


class StationBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Station human-readable name")
    district: str = Field(..., min_length=2, max_length=100, description="District name")
    state: str = Field(..., min_length=2, max_length=100, description="State name")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude in decimal degrees")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude in decimal degrees")
    aquifer_type: str = Field(default="Alluvial", description="Hydro-geological formation type")
    total_depth_m: float = Field(default=100.0, gt=0.0, description="Total well depth in meters")
    safe_threshold_mbgl: float = Field(default=5.0, gt=0.0, description="Depth threshold for Safe status")
    critical_threshold_mbgl: float = Field(default=15.0, gt=0.0, description="Depth threshold for Critical status")


class StationCreate(StationBase):
    id: str = Field(..., min_length=3, max_length=50, description="Unique station ID (e.g. DWLR-KA-001)")


class StationUpdate(BaseModel):
    name: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    aquifer_type: Optional[str] = None
    safe_threshold_mbgl: Optional[float] = Field(None, gt=0.0)
    critical_threshold_mbgl: Optional[float] = Field(None, gt=0.0)
    is_active: Optional[bool] = None


class StationResponse(StationBase):
    id: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StationWithLatestReading(StationResponse):
    latest_water_level_mbgl: Optional[float] = None
    latest_status: Optional[str] = None
    latest_reading_time: Optional[datetime] = None
    is_alert_active: bool = False
