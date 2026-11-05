# Study Guide: Days 9 to 12 (FastAPI Backend & Security Deep-Dive)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 8 at a Glance
- **Days 1–3**: Foundation, database schema (`Station`, `WaterReading`, `AlertLog`), and 3-year synthetic hydrological dataset.
- **Days 4–8**: Time-series feature engineering, Random Forest Aquifer Classifier (98.85% accuracy), XGBoost 7-day Forecaster (96.90% $R^2$), Isolation Forest Anomaly Detector, and the unified in-memory ML inference engine (`GroundwaterMLEngine`).

---

## 📚 Deep-Dive: Days 9, 10, 11, and 12 (Phase 3: Backend API)

---

## 1. Day 9: Modular API Router Architecture

### 1.1. Why Use `APIRouter` Instead of One Giant `main.py`?
In amateur projects, developers put all 20+ endpoints in `main.py`. In production:
- Each business domain gets its own file:
  - `backend/app/api/stations.py` $\rightarrow$ Station registry and metadata.
  - `backend/app/api/telemetry.py` $\rightarrow$ IoT ingestion gateway.
  - `backend/app/api/analytics.py` $\rightarrow$ AI/ML forecasting & KPI stats.
- `main.py` acts strictly as an **orchestrator**, registering routers using:
  ```python
  app.include_router(stations_router)
  app.include_router(telemetry_router)
  app.include_router(analytics_router)
  ```

### 1.2. The Enriched Station Query
In `stations.py`, when a user calls `GET /api/stations`, we don't just return static metadata. We execute an optimized query fetching each station's **single most recent reading**:
```python
latest = (
    db.query(WaterReading)
    .filter(WaterReading.station_id == station.id)
    .order_by(desc(WaterReading.timestamp))
    .first()
)
```
This enables the frontend map to display real-time status (Green/Yellow/Red) without making hundreds of separate HTTP requests.

---

## 2. Day 10: Secure Telemetry Ingestion (`POST /api/telemetry/ingest`)

### 2.1. The Ingestion Security Perimeter
IoT devices must be authenticated before their data is allowed into the database:
1. **API Key Dependency (`security.py`)**:
   ```python
   def verify_station_api_key(x_station_api_key: str = Header(...)):
       if x_station_api_key != settings.INGESTION_API_KEY:
           raise HTTPException(status_code=403, detail="Invalid API Key")
   ```
2. **Pydantic Boundary Validation**:
   - Depth must be $0 \le \text{depth} \le 300\text{ m}$.
   - Battery voltage must be $2.5\text{V} \le V \le 15.0\text{V}$.
   - Water temperature must be $-10^\circ\text{C} \le T \le 60^\circ\text{C}$.
   - Timestamps cannot be in the future.

### 2.2. The Live AI Pipeline Execution
When a sensor reading arrives at `/api/telemetry/ingest`, the endpoint immediately passes it to the in-memory `GroundwaterMLEngine`:
1. **Anomaly Check**: Isolation Forest checks if sensor wire is snagged or battery is dead.
2. **Health Classification**: Random Forest evaluates aquifer stress (`Safe`, `Semi-Critical`, `Critical`).
3. **Database Save**: Saves the evaluated record into `water_readings` table.
4. **Alert Audit**: If `status == "Critical"` or `is_anomaly == True`, automatically inserts an alert into `alert_logs`.

---

## 3. Day 11: Analytics & On-Demand AI Forecasting

### 3.1. `POST /api/stations/{id}/forecast`
When a user clicks "Forecast" on the dashboard, the backend:
1. Queries the last 40 historical readings for that station from SQLite.
2. Dynamically calculates rolling averages:
   $$\text{roll\_mean\_7} = \frac{1}{7}\sum_{i=1}^{7} \text{depth}_i$$
   $$\text{roll\_mean\_30} = \frac{1}{30}\sum_{i=1}^{30} \text{depth}_i$$
3. Calculates daily drawdown velocity:
   $$\text{drawdown\_rate\_1d} = \text{depth}_t - \text{depth}_{t-1}$$
4. Feeds these features into the **XGBoost model**, returning:
   - 7-day projected depth (e.g., $14.83\text{ mbgl}$)
   - Projected change ($+0.33\text{ m}$)
   - Human-readable trend (`Depleting`)

### 3.2. `GET /api/analytics/overview`
Aggregates system-wide health across all stations for dashboard KPI cards:
- Total monitored wells
- Average system water depth
- Health distribution counts
- Active unacknowledged alerts

---

## 4. Day 12: Rate Limiting & Swagger UI Documentation

### 4.1. Rate Limiting with SlowAPI
Heavy AI inference routes consume CPU cycles. If a malicious script spams `/forecast` 10,000 times, the server could crash.
- We added `slowapi`:
  ```python
  limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])
  ```
- **How it works**: Tracks requests per client IP address. If an IP exceeds limits, the server rejects it with **`HTTP 429 Too Many Requests`**, preserving server resources.

### 4.2. Interactive Swagger UI (`/docs`)
FastAPI automatically generates an interactive OpenAPI 3.0 documentation page:
- All 8 routes are organized under clean tags (`Health`, `Stations`, `Telemetry Ingestion`, `Analytics & Forecasting`).
- Allows developers to test any endpoint directly from the browser without needing Postman.

---

## 5. Technical Interview Questions (Days 9 to 12)

**Q1: How did you secure your IoT telemetry ingestion endpoint against unauthorized submissions?**
> *Answer*: I implemented a pre-shared cryptographic API key check via a custom FastAPI header dependency (`X-Station-API-Key`). Unauthorized requests are rejected immediately with HTTP 403 Forbidden before any database or ML resources are used. In addition, Pydantic schemas enforce physical range validation ($0-300\text{m}$ depth, $2.5-15\text{V}$ battery) to reject corrupted frames.

**Q2: Why did you use FastAPI `APIRouter` instead of defining all routes in one file?**
> *Answer*: Separation of concerns. By breaking endpoints into dedicated routers (`stations`, `telemetry`, `analytics`), the codebase remains modular, easily testable, and maintainable as the application scales.

**Q3: How does your system protect computationally heavy Machine Learning endpoints from denial-of-service (DoS) attacks?**
> *Answer*: I integrated the `slowapi` rate-limiting middleware, which tracks client IP addresses and enforces rate limits (e.g., 15 requests/minute for ML forecasting and 60 requests/minute for standard reads), automatically returning HTTP 429 Too Many Requests if limits are breached.
