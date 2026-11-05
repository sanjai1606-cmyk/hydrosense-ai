"""
Pydantic Schemas for Alert Logs.
"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime


class AlertBase(BaseModel):
    station_id: str
    severity: str = Field(default="WARNING", description="INFO, WARNING, or CRITICAL")
    category: str = Field(..., description="DEPLETION, ANOMALY, LOW_BATTERY, etc.")
    message: str
    water_level_mbgl: Optional[float] = None


class AlertCreate(AlertBase):
    pass


class AlertResponse(AlertBase):
    id: int
    timestamp: datetime
    is_resolved: bool
    resolved_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AlertResolve(BaseModel):
    is_resolved: bool = True
