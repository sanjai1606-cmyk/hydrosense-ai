"""
SQLAlchemy Model for DWLR Time-Series Telemetry Readings.
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.core.database import Base


class WaterReading(Base):
    __tablename__ = "water_readings"

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    station_id = Column(String(50), ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Telemetry Timestamp (recorded by DWLR Real-Time Clock)
    timestamp = Column(DateTime, nullable=False, index=True, default=lambda: datetime.now(timezone.utc))
    
    # Core Sensor Measurements
    # Depth to Water Level in meters below ground level (mbgl).
    # Higher value = water table is deeper/more depleted.
    water_level_mbgl = Column(Float, nullable=False)
    
    # Ancillary telemetry metrics
    water_temperature_c = Column(Float, nullable=True)
    battery_voltage_v = Column(Float, nullable=True)
    precipitation_mm = Column(Float, nullable=True, default=0.0)
    
    # Dynamic Evaluation Attributes
    # "Safe", "Semi-Critical", "Critical", "Over-Exploited"
    status = Column(String(30), nullable=False, default="Safe")
    
    # Anomaly Detection results
    is_anomaly = Column(Boolean, default=False, nullable=False)
    anomaly_reason = Column(String(255), nullable=True)

    # Relationship back to station
    station = relationship("Station", back_populates="readings")

    # Compound index for high-speed time-series filtering per station
    __table_args__ = (
        Index("idx_station_timestamp", "station_id", "timestamp"),
    )

    def __repr__(self):
        return f"<WaterReading(station='{self.station_id}', time='{self.timestamp}', depth={self.water_level_mbgl}mbgl)>"
