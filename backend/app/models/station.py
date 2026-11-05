"""
SQLAlchemy Model for DWLR Monitoring Stations.
"""
from sqlalchemy import Column, String, Float, Boolean, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.core.database import Base


class Station(Base):
    __tablename__ = "stations"

    # Unique identifier representing the telemetric unit (e.g., "DWLR-KA-001")
    id = Column(String(50), primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False, index=True)
    
    # Geospatial coordinates for Leaflet map mapping
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    
    # Hydro-geological characteristics
    aquifer_type = Column(String(50), nullable=False, default="Alluvial")
    total_depth_m = Column(Float, nullable=False, default=100.0)
    
    # CGWB Water assessment thresholds (in meters below ground level - mbgl)
    safe_threshold_mbgl = Column(Float, nullable=False, default=5.0)
    critical_threshold_mbgl = Column(Float, nullable=False, default=15.0)
    
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    readings = relationship("WaterReading", back_populates="station", cascade="all, delete-orphan")
    alerts = relationship("AlertLog", back_populates="station", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Station(id='{self.id}', name='{self.name}', district='{self.district}')>"
