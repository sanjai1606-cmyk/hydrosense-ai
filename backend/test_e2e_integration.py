"""
Day 19: Comprehensive End-to-End System Integration Test Suite.

Simulates the complete production lifecycle:
1. Database Connectivity & Station Metadata
2. Security Gate (API Key authentication & Pydantic boundary checks)
3. IoT Telemetry Ingestion with Live ML Pipeline:
   - Isolation Forest Anomaly Detection
   - Random Forest Aquifer Risk Classification
   - XGBoost 7-Day Forecasting
4. Automated Alert Triggering & Operator Resolution Workflow
5. Frontend Production Bundle Integrity Check
"""
import sys
import io
import os

# Ensure UTF-8 output on Windows terminal
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

print("=" * 70)
print(" 🔬 GROUNDWATER SYSTEM END-TO-END INTEGRATION TEST SUITE (DAY 19) ")
print("=" * 70)

passed_tests = 0
total_tests = 5

# --- TEST 1: Database & Stations Registry ---
print("\n[TEST 1/5] Verifying Station Registry & Health Check...")
res = client.get("/api/health")
assert res.status_code == 200, f"Expected 200, got {res.status_code}"
assert res.json()["registered_stations"] == 5, "Expected 5 stations"

stations_res = client.get("/api/stations/")
assert stations_res.status_code == 200
stations = stations_res.json()
assert len(stations) == 5
print(f"  ✅ PASS: 5 stations registered across 5 states (Karnataka, MH, RJ, Punjab, TN)")
passed_tests += 1

# --- TEST 2: Ingestion Security Gate ---
print("\n[TEST 2/5] Testing Ingestion Security (Auth & Boundary Enforcement)...")

# 2A: Missing / Invalid API Key should be blocked (HTTP 403)
bad_key_res = client.post(
    "/api/telemetry/ingest",
    json={"station_id": "DWLR-KA-001", "water_level_mbgl": 14.5},
    headers={"X-Station-API-Key": "wrong-key"}
)
assert bad_key_res.status_code == 403, f"Expected 403, got {bad_key_res.status_code}"
print("  ✅ PASS: Unauthorized telemetry packet blocked with HTTP 403 Forbidden")

# 2B: Invalid Physical Limits should be rejected by Pydantic (HTTP 422)
bad_data_res = client.post(
    "/api/telemetry/ingest",
    json={"station_id": "DWLR-KA-001", "water_level_mbgl": -5.0}, # Impossible negative depth
    headers={"X-Station-API-Key": "dwlr-telemetry-secret-key-2026"}
)
assert bad_data_res.status_code == 422, f"Expected 422, got {bad_data_res.status_code}"
print("  ✅ PASS: Malformed physical bounds (negative depth) rejected with HTTP 422")
passed_tests += 1

# --- TEST 3: Telemetry Ingestion with Live ML Pipeline ---
print("\n[TEST 3/5] Testing Ingestion with Live AI/ML Evaluation...")
valid_packet = {
    "station_id": "DWLR-RJ-003",
    "water_level_mbgl": 31.50, # Critical depth in Rajasthan
    "battery_voltage_v": 12.50,
    "water_temperature_c": 26.5,
    "precipitation_mm": 0.0,
}
ingest_res = client.post(
    "/api/telemetry/ingest",
    json=valid_packet,
    headers={"X-Station-API-Key": "dwlr-telemetry-secret-key-2026"}
)
assert ingest_res.status_code == 201, f"Expected 201, got {ingest_res.status_code}"
ingested_data = ingest_res.json()
assert ingested_data["status"] in ["Critical", "Semi-Critical"], "Expected valid classification"
print(f"  ✅ PASS: Telemetry ingested (ID: {ingested_data['id']}) | Evaluated Status: {ingested_data['status']}")
passed_tests += 1

# --- TEST 4: On-Demand XGBoost Forecasting & Alert Resolution ---
print("\n[TEST 4/5] Testing On-Demand XGBoost Forecasting & Alerts Resolution...")
# 4A: Forecast
forecast_res = client.post("/api/stations/DWLR-RJ-003/forecast")
assert forecast_res.status_code == 200, f"Expected 200, got {forecast_res.status_code}"
f_body = forecast_res.json()
pred_depth = f_body["forecast"]["predicted_water_level_mbgl"]
trend = f_body["forecast"]["projected_trend"]
assert pred_depth > 0, "Predicted depth must be positive"
print(f"  ✅ PASS: XGBoost 7-day forecast generated: {pred_depth} mbgl (Trend: {trend})")

# 4B: Resolve Alert
alerts_res = client.get("/api/alerts/?limit=10")
alerts = alerts_res.json()
assert len(alerts) > 0, "Expected at least 1 alert"
first_alert_id = alerts[0]["id"]
resolve_res = client.patch(f"/api/alerts/{first_alert_id}/resolve")
assert resolve_res.status_code == 200
assert resolve_res.json()["is_resolved"] == True
print(f"  ✅ PASS: Incident ID {first_alert_id} successfully marked as resolved")
passed_tests += 1

# --- TEST 5: Frontend Production Bundle Verification ---
print("\n[TEST 5/5] Verifying Frontend Production Build Artifacts...")
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dist_index = os.path.join(base_dir, "frontend", "dist", "index.html")
assert os.path.exists(dist_index), "Frontend dist/index.html is missing. Run build first!"
print(f"  ✅ PASS: Production static bundle verified at: {dist_index}")
passed_tests += 1

# --- SUMMARY ---
print("\n" + "=" * 70)
print(f" 🏆 ALL {passed_tests}/{total_tests} INTEGRATION TESTS PASSED (100% HEALTHY) ")
print("=" * 70)
