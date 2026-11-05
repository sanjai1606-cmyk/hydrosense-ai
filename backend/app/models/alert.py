"""
SQLAlchemy Model for Groundwater Depletion & Anomaly Alert Logs.
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.core.database import Base


class AlertLog(Base):
    __tablename__ = "alert_logs"

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    station_id = Column(String(50), ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True)
    
    timestamp = Column(DateTime, nullable=False, index=True, default=lambda: datetime.now(timezone.utc))
    
    # Severity levels: "INFO", "WARNING", "CRITICAL"
    severity = Column(String(20), nullable=False, default="WARNING")
    
    # Category: "DEPLETION", "ANOMALY", "LOW_BATTERY", "SENSOR_OFFLINE"
    category = Column(String(50), nullable=False)
    
    message = Column(Text, nullable=False)
    water_level_mbgl = Column(Float, nullable=True)
    
    # Resolution status
    is_resolved = Column(Boolean, default=False, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    # Relationship back to station
    station = relationship("Station", back_populates="alerts")

    def __repr__(self):
        return f"<AlertLog(id={self.id}, station='{self.station_id}', severity='{self.severity}')>"
