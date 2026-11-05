# 🌊 HydroSense AI: Real-Time Groundwater Resource Evaluation Using DWLR Telemetry

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![XGBoost](https://img.shields.io/badge/XGBoost-2.0%2B-EB5424.svg?logo=xgboost&logoColor=white)](https://xgboost.readthedocs.io/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.4%2B-F7931E.svg?logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg?logo=docker&logoColor=white)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> An end-to-end IoT and Machine Learning platform for continuous monitoring, anomaly detection, aquifer depletion risk classification, and 7-day water table forecasting using Digital Water Level Recorder (DWLR) telemetry data.

---

## 📌 Executive Summary & Problem Context

Groundwater depletion is one of the most critical environmental challenges globally. Traditional groundwater resource assessment relies on periodic manual well measurements, resulting in delayed policy responses and undetected sensor failures. 

**HydroSense AI** addresses this challenge with a production-grade, full-stack architecture:
1. **Real-Time IoT Ingestion**: High-throughput telemetry pipeline handling DWLR pressure transducers, rainfall meters, and battery voltage sensors.
2. **Three-Tier AI/ML Engine**:
   - **Hardware Anomaly Detection**: Isolation Forest filtering out mechanical failures and sensor glitches in real time.
   - **Aquifer Depletion Risk Classification**: Random Forest Classifier triaging monitoring stations into **Safe**, **Semi-Critical**, and **Critical** health categories.
   - **Chronological 7-Day Forecasting**: XGBoost Regressor projecting forward-looking water table depths (`mbgl` — meters below ground level) to preempt drought conditions.
3. **Interactive Command Center**: Real-time React + Vite dashboard featuring Leaflet.js geospatial mapping, historical & predictive multi-line time-series visualizations, and an incident resolution center.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph IoT_Layer["📡 IoT Sensor Layer"]
        DWLR["DWLR Sensor Stations<br/>(Depth mbgl, Battery, Temp, Rain)"]
        Daemon["Python Telemetry Daemon<br/>(IoT Simulation / Streaming)"]
        DWLR --> Daemon
    end

    subgraph API_Gateway["⚡ FastAPI Ingestion & Control Plane"]
        Auth["X-Station-API-Key Auth"]
        Limiter["SlowAPI Rate Limiter"]
        Validator["Pydantic Physical Boundary Checks"]
        
        Daemon -->|POST /api/telemetry/ingest| Auth
        Auth --> Limiter --> Validator
    end

    subgraph ML_Inference["🧠 ML Engine (Cached in Memory)"]
        IForest["Isolation Forest<br/>(Anomaly Detection: 99.0% Acc)"]
        RFClass["Random Forest Classifier<br/>(Aquifer Health: 98.85% Acc)"]
        XGBoost["XGBoost Regressor<br/>(7-Day mbgl Forecast: 96.90% R²)"]
        
        Validator --> IForest
        IForest -->|Normal Data| RFClass
        IForest -->|Flag Anomaly| AlertGen["Automated Incident Worker"]
    end

    subgraph Data_Layer["💾 Persistence Layer"]
        SQLite[("SQLAlchemy Engine<br/>SQLite / PostgreSQL")]
        RFClass --> SQLite
        AlertGen --> SQLite
    end

    subgraph Frontend["🖥️ React 19 + Tailwind Dashboard"]
        KPIs["Real-Time KPI Cards"]
        Map["Leaflet.js Geospatial Status Map"]
        Charts["Recharts 7-Day Forecast Multi-Line"]
        Alerts["Incident Audit & Resolution Feed"]
        
        SQLite -->|REST API Endpoints| KPIs
        SQLite --> Map
        SQLite --> Charts
        SQLite --> Alerts
        Alerts -->|PATCH /resolve| SQLite
    end
```

---

## 📊 Machine Learning Models & Performance Benchmarks

All models were trained on a 3-year multi-station synthetic dataset modeling real hydrogeological behaviors: monsoon recharge surges, summer drawdown curves, diurnal fluctuations, and battery discharge degradation.

| Model | Algorithm | Target / Purpose | Performance Metrics | Key Features |
| :--- | :--- | :--- | :--- | :--- |
| **Aquifer Risk Classifier** | Random Forest (`n_estimators=100`) | Aquifer category (`Safe`, `Semi-Critical`, `Critical`) | **98.85% Accuracy**, 100% recall on Critical class | 7d/30d rolling drawdown, rainfall sum, lag-14 depth |
| **Water Level Forecaster** | XGBoost Regressor | 7-day forward water table depth (`mbgl`) | **96.90% $R^2$**, MAE: 0.545 m | Chronological time-series split (zero future leakage) |
| **Sensor Anomaly Detector** | Isolation Forest (`contamination=0.03`) | Sensor spike / hardware fault detection | **99.0% Accuracy** | Multi-dimensional depth vs. battery deviation |

> **Hydrogeology Note (`mbgl`):** Water depth is measured in *Meters Below Ground Level*. A higher `mbgl` reading means the water table is deeper and more depleted. A lower `mbgl` reading indicates high recharge.

---

## 🚀 Key Features

- **🛡️ Secure Telemetry Gateway**: Multi-tier defense with API-key authentication header (`X-Station-API-Key`), SlowAPI rate limiting (60 req/min), and Pydantic physical boundary verification (e.g., depth 0–300m, battery 2.5–15V).
- **⚡ Sub-Millisecond Inference**: The ML engine maintains pre-trained scikit-learn and XGBoost model artifacts in memory using a thread-safe singleton, serving synchronous classifications during ingestion without I/O blocking.
- **🗺️ Geospatial Aquifer Mapping**: Interactive Leaflet.js map with custom CSS glowing status markers (Emerald: Safe, Amber: Semi-Critical, Rose: Critical), displaying instant telemetry drawer inspection on click.
- **📈 Predictive Horizon Charts**: Recharts dual-tone SVG visualizer charting 90-day historical drawdown alongside 7-day XGBoost forecasts and critical regulatory depletion threshold lines.
- **🚨 Incident Audit Feed & Bidirectional Resolution**: Automated creation of critical-severity logs with one-click resolution via `PATCH /api/alerts/{id}/resolve`.
- **🐳 Cloud-Ready Containerization**: Production multi-stage `Dockerfile` (non-root security, built-in healthchecks), `docker-compose.yml` for unified single-command spin-up, and Vercel/Render deployment blueprints.

---

## 🛠️ Tech Stack

- **Backend API**: Python 3.11+, FastAPI, SQLAlchemy, Pydantic v2, SlowAPI, Uvicorn
- **Machine Learning**: Scikit-Learn, XGBoost, Pandas, NumPy, Joblib
- **Frontend SPA**: React 19, Vite, TailwindCSS, Lucide-React Icons, Leaflet / React-Leaflet, Recharts
- **DevOps & Cloud**: Docker, Docker Compose, Render PaaS, Vercel SPA Hosting

---

## 📡 REST API Reference

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/` | API status, healthcheck & route manifest | No |
| `GET` | `/api/stations/` | List all monitored DWLR stations with latest telemetry | No |
| `GET` | `/api/stations/{id}` | Retrieve individual station metadata and live status | No |
| `GET` | `/api/stations/{id}/history?days=90` | Retrieve historical time-series telemetry data | No |
| `POST` | `/api/telemetry/ingest` | Ingest sensor telemetry, run ML pipeline & trigger alerts | **Yes (`X-Station-API-Key`)** |
| `GET` | `/api/analytics/overview` | Aggregated network KPIs (active stations, alerts, risk counts) | No |
| `POST` | `/api/stations/{id}/forecast` | Dynamic 7-day XGBoost water table projection | No |
| `GET` | `/api/alerts/` | List incident logs (filterable by `resolved=false`) | No |
| `GET` | `/api/alerts/summary` | Tally unresolved incidents by severity level | No |
| `PATCH` | `/api/alerts/{id}/resolve` | Mark an active incident alert as resolved | No |

---

## 🏁 Quickstart Guide

### Option 1: Docker Compose (Recommended)

Run the entire backend with SQLite volume persistence in a single command:

```bash
# Clone the repository
git clone https://github.com/sanjai1606-cmyk/hydrosense-ai.git
cd hydrosense-ai

# Start containerized backend service
docker compose up -d

# Verify API healthcheck
curl http://localhost:8000/
```

Access API Documentation at: `http://localhost:8000/docs`

---

### Option 2: Local Development Setup

#### 1. Backend Setup

```bash
# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r backend/requirements.txt
pip install -r ml_engine/requirements.txt

# Initialize database and seed stations
python -m backend.app.core.init_db

# Run FastAPI development server
uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

#### 2. Frontend Setup

```bash
# Open a new terminal in frontend directory
cd frontend

# Install npm packages
npm install

# Start Vite development server (proxies to :8000)
npm run dev
```

Open `http://localhost:5173` in your browser.

#### 3. Run Simulated IoT Telemetry

```bash
# Stream 1 burst packet for all 5 stations
python automation/telemetry_daemon.py --burst 1

# Or run continuous streaming daemon (every 5 seconds)
python automation/telemetry_daemon.py
```

---

## 🧪 Automated Test Suite

HydroSense AI includes a complete automated test harness validating API endpoints, ML inference pipelines, rate limiters, and end-to-end telemetry workflows:

```bash
# Run unit & API integration tests
python backend/test_api_suite.py

# Run alert lifecycle test
python backend/test_alerts.py

# Run full end-to-end verification pipeline
python backend/test_e2e_integration.py
```

---

## 📂 Project Structure

```text
hydrosense-ai/
├── automation/                 # IoT Telemetry streaming simulator
│   ├── telemetry_daemon.py     # Multi-station burst/continuous daemon
│   └── test_daemon.py          # Automated pipeline test runner
├── backend/                    # FastAPI Backend Application
│   ├── app/
│   │   ├── api/                # API routers (stations, telemetry, analytics, alerts)
│   │   ├── core/               # Database, config, security, rate limiting
│   │   ├── models/             # SQLAlchemy ORM models (Station, Reading, AlertLog)
│   │   ├── schemas/            # Pydantic validation schemas
│   │   └── main.py             # FastAPI entrypoint, CORS & Lifespan
│   ├── test_api_suite.py       # API test harness
│   ├── test_alerts.py          # Alert lifecycle test
│   └── test_e2e_integration.py # 5-step end-to-end integration test
├── frontend/                   # React 19 + Vite + Tailwind Dashboard
│   ├── src/
│   │   ├── components/         # MapView (Leaflet), ForecastView (Recharts), AlertsView
│   │   ├── App.jsx             # Top navbar, KPI cards, tab switching
│   │   └── main.jsx            # Application entrypoint
│   ├── vite.config.js          # API proxy configuration
│   └── vercel.json             # SPA routing rewrite rule
├── ml_engine/                  # Machine Learning Research & Inference
│   ├── data/                   # Historical DWLR & engineered feature datasets
│   ├── saved_models/           # Exported Joblib artifacts (RF, XGBoost, Isolation Forest)
│   └── src/                    # Training scripts & in-memory inference engine
├── study_materials/            # 13 comprehensive engineering guides (Days 1–21)
├── Dockerfile                  # Multi-stage production container blueprint
├── docker-compose.yml          # Container orchestration with volume persistence
├── render.yaml                 # Infrastructure-as-Code PaaS deployment spec
└── README.md                   # Project documentation
```

---

## 📜 License & Acknowledgments

This project is licensed under the **MIT License** — feel free to use and adapt it for research, educational, or commercial purposes.

Built with dedication as a 21-Day Full-Stack AI & IoT Engineering Portfolio Project.
