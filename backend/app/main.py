"""
FastAPI Entrypoint for Real-Time Groundwater Resource Evaluation System.
"""
from fastapi import FastAPI, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from contextlib import asynccontextmanager
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.init_db import init_database
from backend.app.core.limiter import limiter
from backend.app.models.station import Station

# Import Routers
from backend.app.api.stations import router as stations_router
from backend.app.api.telemetry import router as telemetry_router
from backend.app.api.analytics import router as analytics_router
from backend.app.api.alerts import router as alerts_router
from backend.app.api.simulation import router as simulation_router
from backend.app.api.auth import router as auth_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="""
    ### Real-Time Groundwater Resource Evaluation & AI Forecasting API
    
    This API provides:
    - **IoT Ingestion**: Telemetry ingestion from Digital Water Level Recorders (DWLR).
    - **AI Anomaly Detection**: Isolation Forest flagging sensor faults and sudden drawdowns.
    - **Aquifer Classification**: Random Forest categorizing aquifer health into CGWB stages.
    - **Time-Series Forecasting**: XGBoost projecting 7-day water table trends.
    """,
    version="1.0.0",
    lifespan=lifespan,
)

# Connect Rate Limiter to FastAPI state
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(auth_router)
app.include_router(stations_router)
app.include_router(telemetry_router)
app.include_router(analytics_router)
app.include_router(alerts_router)
app.include_router(simulation_router)


@app.get("/", tags=["Health"])
@limiter.limit("60/minute")
def root(request: Request):
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": "1.0.0",
        "docs_url": "/docs",
    }


@app.get("/api/health", tags=["Health"])
@limiter.limit("60/minute")
def health_check(request: Request, db: Session = Depends(get_db)):
    station_count = db.query(Station).count()
    return {
        "status": "healthy",
        "database": "connected",
        "registered_stations": station_count,
        "telemetry_service": "active",
        "ml_engine": "ready",
    }
