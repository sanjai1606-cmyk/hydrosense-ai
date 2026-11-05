# Beginner's Study Guide: Day 1 & Day 2
## Real-Time Groundwater Resource Evaluation Using DWLR Data

Welcome to your comprehensive study material! This guide is written specifically for you to understand **what** was built, **why** it was designed that way, and **how** every line of code works. You can review this anytime to prepare for technical interviews.

---

## 📚 Table of Contents
1. [Core Domain Knowledge: What is DWLR?](#1-core-domain-knowledge-what-is-dwlr)
2. [Day 1 Deep-Dive: Environment & FastAPI Foundation](#2-day-1-deep-dive-environment--fastapi-foundation)
   - [Virtual Environments (`.venv`)](#21-why-do-we-use-a-virtual-environment-venv)
   - [Project Directory Architecture](#22-project-directory-architecture)
   - [Security: `.env`, `.env.example`, and `.gitignore`](#23-security-env-envexample-and-gitignore)
   - [Code Breakdown: `main.py`](#24-code-breakdown-backendappmainpy)
3. [Day 2 Deep-Dive: Database Architecture & Data Validation](#3-day-2-deep-dive-database-architecture--data-validation)
   - [SQLAlchemy vs Pydantic: The Golden Difference](#31-sqlalchemy-vs-pydantic-the-golden-difference)
   - [Code Breakdown: `config.py`](#32-code-breakdown-backendappcoreconfigpy)
   - [Code Breakdown: `database.py`](#33-code-breakdown-backendappcoredatabasepy)
   - [Code Breakdown: Database Models (`models/`)](#34-code-breakdown-database-models)
   - [Code Breakdown: Pydantic Validation Schemas (`schemas/`)](#35-code-breakdown-pydantic-schemas)
   - [Code Breakdown: Database Seeding (`init_db.py`)](#36-code-breakdown-init_dbpy)
4. [Beginner's Glossary & Interview Questions](#4-beginners-glossary--interview-questions)

---

## 1. Core Domain Knowledge: What is DWLR?

Before touching any code, interviewers will ask: *"What problem does your project solve?"*

### What is a DWLR?
A **Digital Water Level Recorder (DWLR)** is an automated IoT sensor installed inside a groundwater observation borewell. It contains:
1. A **pressure transducer** submerged deep in the water to record water pressure and calculate the water table level.
2. A **telemetry unit (GSM/GPRS/Satellite modem)** that transmits readings automatically to a central server.
3. A **temperature sensor** and **battery monitor**.

### Key Metric: `mbgl` (Meters Below Ground Level)
In groundwater engineering, water depth is measured in **mbgl**:
$$\text{mbgl} = \text{Meters Below Ground Level}$$

> [!IMPORTANT]
> **Counter-Intuitive Rule in Groundwater:**
> - A **lower number** (e.g., $3.0\text{ mbgl}$) means the water table is close to the surface $\rightarrow$ **Healthy / Safe Aquifer**.
> - A **higher number** (e.g., $35.0\text{ mbgl}$) means you have to dig 35 meters down to find water $\rightarrow$ **Depleted / Critical Aquifer**.

### CGWB Classification Categories
According to the Central Ground Water Board (CGWB) norms:
- **Safe**: Seasonal recharge is high, water table is shallow.
- **Semi-Critical**: Noticeable progressive decline over 5+ years.
- **Critical**: Water level is significantly depleted.
- **Over-Exploited**: Groundwater extraction exceeds annual replenishment.

---

## 2. Day 1 Deep-Dive: Environment & FastAPI Foundation

### 2.1. Why do we use a Virtual Environment (`.venv`)?
In Python, if you run `pip install fastapi` without a virtual environment, the library installs into your computer's global operating system. 
- **The Problem**: If Project A needs `pydantic v1.0` and Project B needs `pydantic v2.0`, installing one will break the other.
- **The Solution**: A **virtual environment** is an isolated folder inside your project containing its own Python executable and installed libraries.

```bash
# How we created it in Day 1:
python -m venv .venv

# How to activate it on Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
```

---

### 2.2. Project Directory Architecture
We organized the codebase into specialized modules to follow production-grade **Separation of Concerns**:

```
s:\my Project\
├── backend/          # All API code, database logic, and routing
│   └── app/
│       ├── api/      # HTTP route handlers (endpoints)
│       ├── core/     # Database engine, config settings, security
│       ├── models/   # SQLAlchemy Database tables
│       ├── schemas/  # Pydantic data validation contracts
│       ├── services/ # Business logic & ML inference callers
│       └── main.py   # FastAPI server entry point
├── ml_engine/        # Machine Learning experiments, training, and models
│   ├── data/         # CSV datasets
│   ├── src/          # ML model architectures (Prophet, XGBoost)
│   └── saved_models/ # Serialized model files (.joblib)
├── automation/       # Telemetry daemons & IoT sensor simulators
├── .env              # Real secret credentials (NEVER commit to GitHub)
├── .env.example      # Template showing required config keys
└── .gitignore        # Tells Git which files to ignore (.venv, .env, DB files)
```

---

### 2.3. Security: `.env`, `.env.example`, and `.gitignore`

> [!CAUTION]
> Never hardcode passwords, database URLs, or API keys directly in Python code. If you push hardcoded keys to GitHub, bots will scrape them in seconds.

1. **`.env`**: Holds real secrets (e.g., `DATABASE_URL="sqlite:///./groundwater.db"`, `INGESTION_API_KEY="secret-123"`).
2. **`.gitignore`**: Explicitly lists `.env`, `*.db`, and `.venv/` so Git refuses to upload them.
3. **`.env.example`**: A safe template committed to GitHub containing placeholder strings so teammates know what environment variables are needed.

---

### 2.4. Code Breakdown: `backend/app/main.py`

Here is the exact code we wrote for the initial FastAPI entrypoint:

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

# 1. Initialize the FastAPI app instance
app = FastAPI(
    title="Real-Time Groundwater Resource Evaluation API",
    description="Backend API for DWLR IoT telemetry ingestion and AI/ML forecasting.",
    version="1.0.0",
)

# 2. CORS (Cross-Origin Resource Sharing) Configuration
allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
origins = [origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,     # Which frontend domains are allowed to call us
    allow_credentials=True,    # Allow cookies / Authorization headers
    allow_methods=["*"],       # Allow all HTTP methods (GET, POST, PUT, DELETE)
    allow_headers=["*"],       # Allow all headers (Content-Type, X-Station-API-Key)
)

# 3. Route decorator: @app.get("/")
@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Groundwater Resource Evaluation API",
        "version": "1.0.0",
        "docs_url": "/docs",
    }
```

---

## 3. Day 2 Deep-Dive: Database Architecture & Data Validation

### 3.1. SQLAlchemy vs Pydantic: The Golden Difference

```
                 +---------------------------------------------+
                 |            Incoming HTTP Request            |
                 +---------------------------------------------+
                                        │
                                        ▼
                 +---------------------------------------------+
                 |       Pydantic Schema (Validation Gate)     |
                 | - Is water_level_mbgl a valid positive float?|
                 | - Is battery_voltage between 2.5V and 15V?  |
                 | - If invalid -> Return 422 Unprocessable    |
                 +---------------------------------------------+
                                        │ (Valid Data)
                                        ▼
                 +---------------------------------------------+
                 |       SQLAlchemy Model (Database Layer)     |
                 | - Maps Python object to SQLite/PostgreSQL   |
                 | - Defines tables, Foreign Keys, and Indexes |
                 +---------------------------------------------+
                                        │
                                        ▼
                 +---------------------------------------------+
                 |          groundwater.db (Storage)           |
                 +---------------------------------------------+
```

| Feature | **SQLAlchemy** | **Pydantic** |
| :--- | :--- | :--- |
| **Role** | Object-Relational Mapper (ORM) | Data Validation & Serialization |
| **Where it lives** | In the database layer (`backend/app/models/`) | In the API boundary layer (`backend/app/schemas/`) |
| **What it creates** | SQL Tables, columns, foreign keys, indexes | Python types, JSON parsers, input boundary checks |
| **Example** | `id = Column(String, primary_key=True)` | `water_level: float = Field(ge=0.0, le=300.0)` |

---

### 3.2. Code Breakdown: `backend/app/core/config.py`

```python
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "Real-Time Groundwater Resource Evaluation"
    DATABASE_URL: str = "sqlite:///./groundwater.db"
    INGESTION_API_KEY: str = "dwlr-telemetry-secret-key-2026"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
```

---

### 3.3. Code Breakdown: `backend/app/core/database.py`

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from backend.app.core.config import settings
from typing import Generator

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

# 1. create_engine: Establishes the connection pool to the database
engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)

# 2. SessionLocal: Factory creating database sessions
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# 3. Base: Parent class for models
Base = declarative_base()

# 4. Dependency Injection function: get_db()
def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()  # Open connection
    try:
        yield db         # Yield to endpoint
    finally:
        db.close()       # Safely close connection
```

---

### 3.4. Code Breakdown: Database Models

#### `Station` Model (`backend/app/models/station.py`)
```python
from sqlalchemy import Column, String, Float, Boolean, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.core.database import Base

class Station(Base):
    __tablename__ = "stations"

    id = Column(String(50), primary_key=True, index=True) # e.g. "DWLR-KA-001"
    name = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    aquifer_type = Column(String(50), nullable=False, default="Alluvial")
    total_depth_m = Column(Float, nullable=False, default=100.0)
    safe_threshold_mbgl = Column(Float, nullable=False, default=5.0)
    critical_threshold_mbgl = Column(Float, nullable=False, default=15.0)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    readings = relationship("WaterReading", back_populates="station", cascade="all, delete-orphan")
    alerts = relationship("AlertLog", back_populates="station", cascade="all, delete-orphan")
```

#### `WaterReading` Model (`backend/app/models/reading.py`)
```python
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class WaterReading(Base):
    __tablename__ = "water_readings"

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    station_id = Column(String(50), ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    water_level_mbgl = Column(Float, nullable=False)
    water_temperature_c = Column(Float, nullable=True)
    battery_voltage_v = Column(Float, nullable=True)
    precipitation_mm = Column(Float, nullable=True, default=0.0)
    status = Column(String(30), nullable=False, default="Safe")
    is_anomaly = Column(Boolean, default=False, nullable=False)
    anomaly_reason = Column(String(255), nullable=True)

    station = relationship("Station", back_populates="readings")

    # Compound index for fast time-series queries
    __table_args__ = (
        Index("idx_station_timestamp", "station_id", "timestamp"),
    )
```

---

## 4. Beginner's Glossary & Interview Questions

**Q1: Why did you use `mbgl` instead of just meters above sea level?**
> *Answer*: `mbgl` (Meters Below Ground Level) is the official standard used by organizations like the Central Ground Water Board (CGWB) and USGS. It directly represents how deep one must drill from ground level to reach the water table.

**Q2: What is the benefit of using Pydantic along with SQLAlchemy?**
> *Answer*: Pydantic validates incoming untrusted user/sensor HTTP inputs at the API gateway level before they can reach business logic. SQLAlchemy manages database state, connections, and relational queries. Separating them prevents malformed data or SQL injection attacks from reaching the storage layer.

**Q3: Why did you create a compound index `(station_id, timestamp)`?**
> *Answer*: Groundwater evaluation relies heavily on time-series analysis (e.g., fetching the last 30 days of readings for a specific station). Without a compound index, the database would perform a full table scan. With the compound index, queries run in $O(\log N)$ time.
