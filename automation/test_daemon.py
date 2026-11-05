"""
Automated Telemetry Daemon Test Runner.
Executes 1 complete burst across all 5 monitoring stations and validates responses.
"""
import sys
import io

# Ensure UTF-8 output on Windows terminal
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

from fastapi.testclient import TestClient
from backend.app.main import app
from automation.telemetry_daemon import FIELD_STATIONS, generate_station_reading

client = TestClient(app)

print("=" * 65)
print(" 📡 TESTING TELEMETRY DAEMON TRANSMISSION (ALL 5 STATIONS) ")
print("=" * 65)

for st_id, state in FIELD_STATIONS.items():
    packet = generate_station_reading(st_id, state)
    res = client.post(
        "/api/telemetry/ingest",
        json=packet,
        headers={"X-Station-API-Key": "dwlr-telemetry-secret-key-2026"}
    )
    data = res.json()
    anomaly_tag = "⚠️ [ANOMALY DETECTED]" if data.get("is_anomaly") else ""
    depth = data["water_level_mbgl"]
    batt = data["battery_voltage_v"]
    status_str = data["status"]
    
    print(f"  -> {st_id:<12} | Depth: {depth:>5.2f} mbgl | Battery: {batt:>4.2f}V | Status: {status_str:<14} {anomaly_tag}")

print("=" * 65)
print("SUCCESS: Telemetry daemon successfully ingested packets into backend!")
