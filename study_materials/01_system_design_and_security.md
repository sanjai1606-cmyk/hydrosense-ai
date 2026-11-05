# System Design & Security Architecture
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 1. Executive Summary & Objective

The **Real-Time Groundwater Resource Evaluation System** is an end-to-end telemetry and analytics platform designed to monitor, forecast, and classify aquifer health across digital hydrological monitoring stations. 

The system collects telemetry data from **Digital Water Level Recorders (DWLR)**, processes time-series measurements (water depth in meters below ground level - `mbgl`, water temperature, telemetry battery voltage, and local precipitation), triggers automated alerting workflows via background workers, performs AI/ML-driven predictive forecasting and anomaly detection, and presents actionable geospatial insights to administrators and hydrologists via a modern web dashboard.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph EdgeLayer["Edge / Telemetry Layer"]
        D1["DWLR Station Alpha (GSM/GPRS)"]
        D2["DWLR Station Beta (GSM/GPRS)"]
        Sim["Telemetry Daemon / Ingestion Script"]
    end

    subgraph SecurityGate["Ingestion & Gateway Security"]
        WAF["Reverse Proxy / TLS Termination (Nginx / Cloudflare)"]
        RateLimit["Rate Limiting & IP Throttling"]
        AuthMid["API Key Validator (IoT Device Auth)"]
    end

    subgraph BackendAPI["Backend Core (FastAPI)"]
        IngestRouter["Telemetry Ingestion Router"]
        StationRouter["Station Management Router"]
        AnalyticsRouter["Analytics & Reporting Router"]
        Pydantic["Schema Validation & Range Checks"]
    end

    subgraph MLEngine["AI / ML Analytics Engine"]
        AnomalyDet["Isolation Forest Anomaly Detector"]
        RiskClass["Aquifer Health Classifier (Random Forest 98.8%)"]
        Forecaster["XGBoost Time-Series Regressor"]
    end

    subgraph DataTier["Persistence Tier"]
        DB[(PostgreSQL / SQLite Database)]
        StationTable["stations (metadata & geospatial)"]
        ReadingsTable["water_readings (time-series)"]
        AlertsTable["alert_logs (audit & notifications)"]
    end

    subgraph FrontendTier["Presentation Tier"]
        ReactApp["React + Vite Single-Page App"]
        LeafletMap["Interactive Geospatial Map (Leaflet)"]
        TrendCharts["Time-Series Visualizer (Recharts)"]
    end

    subgraph AlertChannels["Notification & Alert Channels"]
        EmailNode["Email / SMTP"]
        TelegramNode["Telegram Alert Bot"]
        WebHook["Incident Webhook"]
    end

    %% Flow connections
    D1 & D2 & Sim -->|HTTPS Post + API Key| WAF
    WAF --> RateLimit --> AuthMid --> IngestRouter
    
    IngestRouter --> Pydantic
    Pydantic --> DB
    Pydantic --> AnomalyDet
    
    AnomalyDet -->|Valid Reading| RiskClass
    AnomalyDet -->|Telemetry Glitch Detected| AlertsTable
    
    RiskClass -->|Health Status Update| DB
    RiskClass -->|Status: Critical / Over-Exploited| AlertChannels
    
    BackendAPI <--> MLEngine
    BackendAPI <--> DB
    
    FrontendTier <-->|HTTPS + JWT / CORS Protected| BackendAPI
```

---

## 3. Data Flow Architecture

The data pipeline operates in three concurrent cycles:

```
[ Telemetry Ingestion ] ---> [ Real-Time Evaluation ] ---> [ Alerting & Presentation ]
```

1. **Ingestion Cycle**:
   - DWLR hardware or simulation workers push batched sensor packets over HTTPS with an authorized `X-Station-API-Key`.
   - The payload passes schema validation (Pydantic), discarding malformed frames or physically impossible values (e.g., negative water depth or battery voltage exceeding sensor specs).

2. **Analytical & AI Processing Cycle**:
   - **Step 1 (Anomaly Detection)**: Evaluates sudden erratic spikes (e.g., reading dropping by 15 meters in 10 minutes without rainfall) to distinguish actual drawdown from sensor fouling/power drops.
   - **Step 2 (Aquifer Health Classification)**: Computes dynamic depletion categories per Central Ground Water Board (CGWB) guidelines:
     - `Safe`: Water table within sustainable historical recharge thresholds.
     - `Semi-Critical`: Noticeable seasonal lag and progressive depletion.
     - `Critical`: Substantial drawdown requiring immediate abstraction control.
     - `Over-Exploited`: Extraction exceeds annual replenishable recharge.
   - **Step 3 (Predictive Trend Forecasting)**: Runs regression/XGBoost models to project the water level trajectory over the next 7 to 30 days.

3. **Automation & Dispatch Cycle**:
   - When a station transitions into `Critical` or `Over-Exploited`, or triggers continuous anomalies, an event payload dispatches an alert.
   - Checks deduplication windows (avoiding notification storms) and sends rich alerts to designated engineers via Telegram/Email.

---

## 4. Component Breakdown & Specifications

### 4.1. Edge Layer (DWLR Telemetry Source)
- **Attributes per frame**:
  - `station_id`: Unique identifier (e.g., `DWLR-KA-001`).
  - `timestamp`: UTC ISO-8601 string.
  - `water_level_mbgl`: Float (meters below ground level).
  - `water_temperature_c`: Float (ambient aquifer temperature).
  - `battery_voltage_v`: Float (health metric of the telemetry node).
  - `precipitation_mm`: Float (local tipping-bucket rain gauge reading).

### 4.2. Ingestion & Application Backend (FastAPI)
- **Framework**: Python 3.13 with FastAPI, Uvicorn, and SQLAlchemy.
- **Design Principles**:
  - Stateless REST architecture.
  - Async endpoint handling for high telemetry throughput.
  - Automatic OpenAPI / Swagger interactive documentation (`/docs`).
  - Strict separation of concerns: Routers, Services, Repositories, Schemas, and ML Pipeline.

### 4.3. Machine Learning Subsystem
- **Module 1 - Isolation Forest / Z-Score**: Real-time sensor fault identification.
- **Module 2 - Random Forest Classifier**: Categorization into aquifer safety stages (98.85% accuracy).
- **Module 3 - XGBoost Regressor**: 7-to-30 day forward projections.

### 4.4. Persistence Tier (PostgreSQL / SQLite)
- **Relational Schema**:
  - `stations`: Metadata (ID, name, state, district, latitude, longitude, aquifer type, baseline safe depth).
  - `water_readings`: Partitioned / indexed time-series logs (`station_id`, `timestamp`, `water_level`, `temperature`, `battery`, `status`, `is_anomaly`).
  - `alert_logs`: Audit trail for dispatched threshold notifications.

### 4.5. Presentation Tier (React + Vite)
- **UI Framework**: React with Tailwind CSS and Lucide icons.
- **Map Engine**: Leaflet / React-Leaflet with OpenStreetMap tiles.
- **Charts**: Recharts (smooth SVG time-series graphs with forecast overlays).

---

## 5. Security Architecture & Threat Mitigation

```
+-------------------------------------------------------------------------+
|                          Security Perimeter                              |
+------------------------------------+------------------------------------+
| Ingestion Security                 | Application & API Security         |
| - API Key per station              | - JWT authentication for users     |
| - Rate Limiting & Throttling       | - Strict Role-Based Access (RBAC)  |
| - TLS 1.3 encryption in transit    | - CORS whitelist & Security Headers|
+------------------------------------+------------------------------------+
| Data & Database Security           | ML & Pipeline Integrity            |
| - Parameterized ORM queries        | - Strict sensor boundary checking  |
| - Least privilege DB credentials   | - Adversarial data rejection       |
| - Secrets isolated in .env         | - Anomaly flag before model retrain|
+------------------------------------+------------------------------------+
```

### 5.1. Authentication & Authorization (AuthN / AuthZ)

| Client Type | Auth Mechanism | Authorization Scope |
| :--- | :--- | :--- |
| **DWLR Telemetry / Simulator** | `X-Station-API-Key` (pre-shared cryptographic token) | Write-only access to `/api/telemetry/ingest` for its assigned `station_id`. |
| **System Operator / Hydrologist** | JWT Bearer Token (OAuth2 with Password Flow) | Read-write access to stations, configurations, ML trigger endpoints. |
| **Public / Viewer Dashboard** | Read-Only Token / Public Map Endpoint | Read-only access to sanitized aggregate metrics and maps. |

### 5.2. Data Validation & Boundary Defense (Pydantic Layer)
- **Range Sanitization**:
  - $0.0 \le \text{water\_level\_mbgl} \le 300.0$ meters (flagged if outside realistic physical limits).
  - $2.5 \le \text{battery\_voltage\_v} \le 15.0$ volts (identifies battery depletion or sensor short-circuits).
  - $-10.0 \le \text{water\_temperature\_c} \le 60.0$ °C.
- **Timestamp Guard**: Reject incoming readings dated $>24$ hours in the future or $>365$ days in the past to block replay attacks or corrupted RTC (Real-Time Clock) modules.

### 5.3. Rate Limiting & Denial of Service (DoS) Defense
- Implemented via middleware (`slowapi` with token-bucket algorithm).
  - Telemetry endpoint: Max $120$ requests/minute per station API key.
  - Analytics / Forecast endpoint: Max $20$ requests/minute per client IP.
  - Login / Auth endpoints: Max $5$ attempts/minute to prevent brute-force attacks.

### 5.4. Data Storage & Injection Protection
- **SQL Injection**: Complete prevention by enforcing **SQLAlchemy ORM** parameterized statements. No raw unescaped SQL strings are executed.
- **Environment Isolation**: All credentials, database connection strings, JWT secret keys, and webhook URLs reside strictly in `.env` files, protected by `.gitignore`.

### 5.5. AI / ML Model Integrity Defense
- **Adversarial & Corrupted Input Filtering**: The Anomaly Detection pipeline processes raw data **before** it is used for forecasting or stored as ground truth.
- **Data Drift Protection**: Ingestion data flagged as an anomaly is excluded from future model retraining sets to prevent poisoned models.

### 5.6. Network & Web Security Headers
- `Content-Security-Policy (CSP)`: Restricts script execution sources.
- `X-Frame-Options: DENY`: Prevents clickjacking attacks.
- `X-Content-Type-Options: nosniff`: Prevents MIME-type sniffing.
- `Strict-Transport-Security (HSTS)`: Enforces HTTPS communication.
- `CORS Policy`: Whitelists only the explicit frontend origin (e.g., `http://localhost:5173`), blocking unauthorized cross-origin browser requests.
