# HydroSense AI — Groundwater Monitoring, AI Forecasting & What-If Simulator

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![XGBoost](https://img.shields.io/badge/XGBoost-2.0%2B-EB5424.svg?logo=xgboost&logoColor=white)](https://xgboost.readthedocs.io/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.4%2B-F7931E.svg?logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg?logo=docker&logoColor=white)](https://www.docker.com/)

> A clean, user-friendly groundwater intelligence platform combining **Digital Water Level Recorder (DWLR)** telemetry, **iterative multi-step AI forecasting**, **geospatial mapping**, and a **live What-If Hydrogeological Simulator** across 12 monitoring stations in India.

---

## How It Works (End-to-End Architecture)

HydroSense AI connects real-time borewell sensor readings with hydrogeological physics and three machine learning models so water managers can **monitor**, **forecast**, and **test interventions** in one place.

```mermaid
flowchart TD
    subgraph Sensors["1. Field Telemetry"]
        DWLR["12 DWLR Borewell Stations<br/>(Depth mbgl, Rainfall, Temp, Battery)"]
    end

    subgraph API["2. FastAPI Backend & Auth"]
        Ingest["Telemetry & Validation Layer"]
        Auth["JWT + Role-Based Access Control"]
    end

    subgraph AI["3. Reworked AI & Physics Engine"]
        IForest["Isolation Forest<br/>Detects sensor faults & spikes"]
        XGB["Iterative XGBoost Forecaster<br/>7 / 14 / 30-day predictions + 95% bounds"]
        Sim["Hydrogeological Water Balance<br/>ET + Infiltration + Specific Yield (Sy)"]
        RF["Random Forest Classifier<br/>Safe / Semi-Critical / Critical"]
    end

    subgraph UI["4. Clean Light-Theme Dashboard"]
        Overview["Overview & Priority Watchlist"]
        Map["Interactive Light & Satellite Map"]
        Forecast["AI Forecast & Key Drivers"]
        WhatIf["Live What-If Simulator"]
        Alerts["Alerts & Resolution Feed"]
    end

    DWLR --> Ingest
    Ingest --> IForest --> RF
    Ingest --> XGB
    Sim --> RF
    XGB --> Forecast
    RF --> Overview & Map & WhatIf
    IForest --> Alerts
```

### Inside the App (5 User-Friendly Views)
1. **Overview:** Network-wide KPIs, a **Priority Watchlist** of wells closest to critical depth, and a searchable/filterable directory of all 12 stations.
2. **Map View:** Clean light street map (with a 1-click **Satellite** toggle), live depth badges on each well, optional stress-zone rings, and instant station inspection.
3. **AI Forecast:** Interactive hydrograph with an inverted depth axis (higher on chart = shallower/healthier water; lower = deeper drawdown), 14/30/90-day history windows, 7/14/30-day AI forecast horizons, 95% confidence bands, and a **"How This Forecast Works & Key Drivers"** panel.
4. **What-If Simulator:** Real-time sliders for rainfall, temperature, humidity, aquifer formation, pumping rate, and artificial recharge. Every slider change automatically updates the chart, risk status, and a **"Live Impact: What Changed & How It Works"** breakdown.
5. **Alerts:** Active and resolved depletion/sensor warnings with 1-click resolution (protected by JWT login).

---

## How Changing Metrics Affects the System (Live Cause & Effect)

Both the **What-If Simulator** and the **AI Forecast** show live explanations as you adjust parameters. Below is the exact physics and AI logic behind every control:

| Metric You Change | What It Directly Affects | How It Works Under the Hood | Resulting Effect on Water Table & AI Risk |
| :--- | :--- | :--- | :--- |
| **Precipitation (Rainfall)** (`0–150 mm/day`) | Natural Recharge (`mm/day`) | Multiplied by the aquifer's infiltration coefficient ($\alpha$, e.g. `0.24` for Alluvial vs `0.065` for Hard Rock): `Natural Recharge = max(0, Rain × α − 0.25 × PET)`. | **Higher rainfall** increases net water balance, raises the water table (lower `mbgl`), and shifts AI risk toward **Safe**. |
| **Ambient Temperature** (`10–50 °C`) | Potential Evapotranspiration (`PET`) | Uses the Romanenko–Turc relationship: `PET = 0.0018 × (25 + T)² × (100 - RH) / 100`. | **Higher temperature** increases atmospheric water loss, shrinks effective recharge, and accelerates drawdown. |
| **Relative Humidity** (`10–100 %`) | Potential Evapotranspiration (`PET`) | Controls the `(100 - RH) / 100` vapor pressure deficit term in the `PET` formula. | **Higher humidity** lowers `PET`, conserving soil moisture and slowing water-table decline. |
| **Evapotranspiration** (`Auto` or manual `mm/day`) | Moisture Loss Before Infiltration | Subtracts `0.25 × PET` from infiltrating rainfall before water reaches the saturated zone. | **Higher ET** reduces net recharge and pushes the net water balance negative. |
| **Aquifer Type & Specific Yield ($S_y$)** | Water-Level Sensitivity ($\Delta h$) | Converts net water balance into vertical water-level movement: `Δh (m/day) = -(Net Balance / 1000) / Sy`. | **Low $S_y$ (Hard Rock, `0.022`)** causes ~6× steeper drops/rises per mm of imbalance than **Alluvial (`0.14`)**. |
| **Pumping Rate** (`0–1500 m³/day`) | Daily Extraction Draft (`mm/day`) | Normalizes extraction over a 10-hectare (`100,000 m²`) wellfield zone: `Draft = (Pumping / 100,000) × 1000`. | **Higher pumping** drives net water balance negative, deepens drawdown, and raises **Critical** probability. |
| **Artificial Recharge (MAR)** (`0–50 mm/day`) | Total Aquifer Recharge (`mm/day`) | Added directly to natural recharge: `Total Recharge = Natural Recharge + MAR`. | **Higher MAR** (percolation ponds/injection shafts) offsets pumping draft and stabilizes or recovers the well. |
| **AI Forecast Horizon** (`7 / 14 / 30 Days`) | Multi-Step Projection & Uncertainty | Chains iterative 7-day XGBoost predictions, feeding each predicted week back into lag/rolling features, with confidence bounds widening by `±0.28m × √(day / 7)`. | **Longer horizons** project further ahead while widening the shaded 95% confidence band. |
| **History Window** (`14 / 30 / 90 Days`) | Charted Historical Context | Filters database readings (`GET /api/stations/{id}/history?days=...`) while the AI still uses up to 40 recent days for rolling/lag features. | Lets you inspect short-term recent swings (`14d`) vs. full seasonal trends (`90d`). |

> **Hydrogeology Note (`mbgl`):** Water depth is measured in **Meters Below Ground Level (`mbgl`)**. A **lower** number (e.g. `8.5 mbgl`) means water is closer to the surface (healthier). A **higher** number (e.g. `28.0 mbgl`) means deeper drawdown (more depleted). The charts invert the Y-axis so upward movement always means recovery and downward movement means depletion.

---

## Reworked AI Engine

1. **Iterative Multi-Step XGBoost Forecaster (`ml_engine/src/predict.py` → `forecast_multi_step`):**
   - Instead of extrapolating a single linear slope, the engine runs **iterative 7-day XGBoost blocks**, updating `water_level_lag_1`, `lag_7`, `lag_14`, `roll_mean_7`, `roll_mean_30`, `roll_std_7`, `drawdown_rate_1d`, `drawdown_rate_7d`, and calendar seasonality at every step.
   - Outputs daily points with **95% confidence bounds** (`lower_bound_mbgl`, `upper_bound_mbgl`) and **AI Factor Attributions** (`factor`, `impact_pct`, `direction`, `explanation`) derived from `feature_importances_` and the station's live feature magnitudes.
2. **Random Forest Aquifer Health Classifier:**
   - Evaluates current or simulated water depth, rolling means, drawdown rates, and 7-day rainfall to output `Safe`, `Semi-Critical`, or `Critical` probabilities.
3. **Isolation Forest Anomaly Detector:**
   - Screens incoming DWLR readings for hardware faults (low battery voltage, sudden impossible jumps) and triggers incident alerts automatically.

---

## Tech Stack

- **Backend:** Python 3.11+, FastAPI, SQLAlchemy, Pydantic v2, JWT (`python-jose` + `bcrypt`), SlowAPI, Uvicorn
- **Machine Learning:** XGBoost, Scikit-Learn (Random Forest, Isolation Forest), Pandas, NumPy, Joblib
- **Frontend:** React 18, Vite, TailwindCSS, Recharts, Leaflet / React-Leaflet, Lucide Icons
- **DevOps:** Docker, Docker Compose, Render (`render.yaml`), Vercel (`frontend/vercel.json`)

---

## REST API Reference

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/login` | Authenticate user and issue JWT token | No |
| `POST` | `/api/auth/register` | Register a new portal account | No |
| `GET` | `/api/stations/` | List all 12 DWLR stations with latest telemetry | No |
| `GET` | `/api/stations/{id}/history?days=90` | Retrieve historical time-series readings | No |
| `GET` | `/api/analytics/overview` | Network KPIs (stations, average depth, health counts, alerts) | No |
| `POST` | `/api/stations/{id}/forecast?horizon_days=7` | Multi-step XGBoost forecast + confidence bounds + key drivers | No |
| `GET` | `/api/simulation/presets` | Pre-configured drought, monsoon, heatwave, and MAR presets | No |
| `POST` | `/api/simulation/run` | Run hydrogeological simulation + Random Forest risk + live impact steps | No |
| `POST` | `/api/telemetry/ingest` | Ingest live DWLR sensor packet and run ML pipeline | `X-Station-API-Key` |
| `GET` | `/api/alerts/` | List active/resolved depletion & sensor alerts | No |
| `PATCH` | `/api/alerts/{id}/resolve` | Mark an alert as resolved | **JWT Bearer** |

---

## Quickstart Guide

### 1. Backend Setup
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/Mac: source .venv/bin/activate

pip install -r backend/requirements.txt
pip install -r ml_engine/requirements.txt

# Initialize database, 12 stations, and demo users
python -m backend.app.core.init_db

# Start FastAPI server
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser. Interactive API docs are at **`http://127.0.0.1:8000/docs`**.

### 3. Docker Compose (Alternative)
```bash
docker compose up -d
```

---

## Project Structure

```text
hydrosense-ai/
├── automation/                 # IoT telemetry streaming simulator
├── backend/
│   ├── app/
│   │   ├── api/                # auth, stations, telemetry, analytics, simulation, alerts
│   │   ├── core/               # config, database, security, init_db, limiter
│   │   ├── models/             # Station, WaterReading, AlertLog, User
│   │   ├── schemas/            # Pydantic v2 request/response schemas
│   │   ├── services/           # Hydrogeological simulator & live impact engine
│   │   └── main.py             # FastAPI entrypoint
│   └── test_*.py               # API & integration test scripts
├── frontend/
│   ├── src/
│   │   ├── components/         # DashboardOverview, MapView, ForecastView, SimulationView, AlertsView, LoginModal
│   │   ├── App.jsx             # Light-theme shell, KPIs, navigation & auth state
│   │   └── index.css           # Light-theme global styles & Leaflet overrides
│   └── vercel.json             # Vercel SPA routing
├── ml_engine/
│   ├── saved_models/           # Pre-trained XGBoost, Random Forest, Isolation Forest artifacts
│   └── src/predict.py          # Unified inference + iterative multi-step forecaster + attributions
├── Dockerfile                  # Production container image
├── docker-compose.yml          # Local/cloud orchestration
├── render.yaml                 # Render backend deployment spec
└── README.md                   # Project & "How It Works" documentation
```

---

## License
Licensed under the **MIT License**.
