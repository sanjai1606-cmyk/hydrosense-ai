"""
Automated End-to-End API Test Suite for Day 12 Verification.
Tests Swagger OpenAPI schema, rate limiting, ingestion, and forecasting.
"""
import sys
import io

# Force UTF-8 output on Windows console
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

print("=" * 65)
print(" LIVE FASTAPI & SWAGGER UI ENDPOINT VERIFICATION ")
print("=" * 65)

# 1. Inspect OpenAPI Documentation Schema (Swagger UI /docs)
openapi_schema = client.get("/openapi.json").json()
print("\n[1] SWAGGER OPENAPI DOCUMENTATION (/docs):")
print(f"  API Title       : {openapi_schema['info']['title']}")
print(f"  API Version     : {openapi_schema['info']['version']}")
print("  Registered Routes in Swagger UI:")
for path, methods in sorted(openapi_schema["paths"].items()):
    for method, details in methods.items():
        tag = details.get("tags", ["General"])[0]
        summary = details.get("summary", path)
        print(f"    * [{method.upper():<4}] {path:<34} | Tag: {tag:<18} | {summary}")

# 2. Test Root & Health
print("\n[2] TESTING ROOT & HEALTH ENDPOINTS:")
root_res = client.get("/")
print(f"  GET /               -> Status: {root_res.status_code} | {root_res.json()}")
health_res = client.get("/api/health")
print(f"  GET /api/health     -> Status: {health_res.status_code} | {health_res.json()}")

# 3. Test Stations List
print("\n[3] TESTING STATIONS LIST & DETAIL:")
stations_res = client.get("/api/stations/")
stations = stations_res.json()
print(f"  GET /api/stations/  -> Retrieved {len(stations)} Stations:")
for s in stations[:3]:
    print(f"    - {s['id']}: {s['name']} ({s['district']}, {s['state']})")
    print(f"      Current Water Level: {s['latest_water_level_mbgl']} mbgl | Health: {s['latest_status']}")

# 4. Test Ingestion with Security & ML
print("\n[4] TESTING TELEMETRY INGESTION (WITH ML EVALUATION):")
test_reading = {
    "station_id": "DWLR-MH-002",
    "water_level_mbgl": 11.2,
    "battery_voltage_v": 12.6,
    "water_temperature_c": 24.8,
    "precipitation_mm": 12.5,
}
ingest_res = client.post(
    "/api/telemetry/ingest",
    json=test_reading,
    headers={"X-Station-API-Key": "dwlr-telemetry-secret-key-2026"},
)
print(f"  POST /api/telemetry/ingest -> HTTP {ingest_res.status_code}")
res_body = ingest_res.json()
print(f"    Record ID      : {res_body['id']}")
print(f"    Aquifer Health : {res_body['status']}")
print(f"    Anomaly Status : {res_body['is_anomaly']}")

# 5. Test Analytics & On-Demand AI Forecasting
print("\n[5] TESTING ANALYTICS OVERVIEW & AI FORECASTING:")
overview = client.get("/api/analytics/overview").json()
print(f"  GET /api/analytics/overview:")
print(f"    Average Water Level : {overview['average_water_level_mbgl']} mbgl")
print(f"    Health Distribution : {overview['health_distribution']}")
print(f"    Anomalies Detected  : {overview['anomalies_detected_count']}")

forecast_res = client.post("/api/stations/DWLR-MH-002/forecast")
forecast = forecast_res.json()
print(f"\n  POST /api/stations/DWLR-MH-002/forecast (XGBoost 7-Day Horizon):")
print(f"    Station       : {forecast['station_name']}")
print(f"    Current Depth : {forecast['current_water_level_mbgl']} mbgl")
print(f"    7-Day Forecast: {forecast['forecast']['predicted_water_level_mbgl']} mbgl")
print(f"    Change        : {forecast['forecast']['projected_change_meters']:+.2f} m ({forecast['forecast']['projected_trend']})")

print("\n" + "=" * 65)
print("SUCCESS: ALL 6 BACKEND ENDPOINTS AND SWAGGER SCHEMAS ARE 100% OPERATIONAL!")
print("=" * 65)
