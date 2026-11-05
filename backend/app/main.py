"""
FastAPI Entrypoint for Real-Time Groundwater Resource Evaluation System.
"""
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from contextlib import asynccontextmanager

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.init_db import init_database
from backend.app.models.station import Station

# Import Routers
from backend.app.api.stations import router as stations_router
from backend.app.api.telemetry import router as telemetry_router
from backend.app.api.analytics import router as analytics_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API for DWLR IoT telemetry ingestion, groundwater evaluation, and AI/ML forecasting.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(stations_router)
app.include_router(telemetry_router)

app.include_router(analytics_router)
@app.get("/", tags=["Health"])
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": "1.0.0",
        "docs_url": "/docs",
    }


@app.get("/api/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)):
    station_count = db.query(Station).count()
    return {
        "status": "healthy",
        "database": "connected",
        "registered_stations": station_count,
        "telemetry_service": "active",
        "ml_engine": "ready",
    }