"""
FastAPI Entrypoint for Real-Time Groundwater Resource Evaluation System.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(
    title="Real-Time Groundwater Resource Evaluation API",
    description="Backend API for DWLR IoT telemetry ingestion, groundwater evaluation, and AI/ML forecasting.",
    version="1.0.0",
)

# CORS Middleware configuration
allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
origins = [origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Groundwater Resource Evaluation API",
        "version": "1.0.0",
        "docs_url": "/docs",
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "telemetry_service": "active",
        "ml_engine": "ready",
    }
