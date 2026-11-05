"""
Day 13: DWLR IoT Telemetry Streaming Daemon.

Simulates 5 field DWLR sensor units transmitting live readings
over cellular/HTTPS to the FastAPI ingestion gateway.

Features:
- Configurable interval or single-burst mode
- Realistic sensor metrics with small random-walk variance
- Injected anomalies (low battery, sudden drawdowns) to test alerting
- Colored console logging for real-time monitoring
"""
import requests
import time
import argparse
import random
from datetime import datetime, timezone

API_URL = "http://localhost:8000/api/telemetry/ingest"
API_KEY = "dwlr-telemetry-secret-key-2026"

# Station baseline sensor states
FIELD_STATIONS = {
    "DWLR-KA-001": {"depth": 14.50, "battery": 12.55, "temp": 25.4, "name": "Bengaluru Rural"},
    "DWLR-MH-002": {"depth": 8.95, "battery": 12.48, "temp": 26.1, "name": "Pune"},
    "DWLR-RJ-003": {"depth": 29.80, "battery": 12.60, "temp": 27.5, "name": "Jaipur (Critical)"},
    "DWLR-PB-004": {"depth": 17.20, "battery": 12.50, "temp": 24.8, "name": "Ludhiana"},
    "DWLR-TN-005": {"depth": 8.60, "battery": 12.52, "temp": 26.8, "name": "Coimbatore"},
    "DWLR-GJ-006": {"depth": 27.50, "battery": 12.58, "temp": 28.2, "name": "Ahmedabad"},
    "DWLR-UP-007": {"depth": 7.80, "battery": 12.45, "temp": 25.1, "name": "Varanasi"},
    "DWLR-WB-008": {"depth": 3.80, "battery": 12.50, "temp": 27.0, "name": "Kolkata"},
    "DWLR-MP-009": {"depth": 12.40, "battery": 12.55, "temp": 26.3, "name": "Bhopal"},
    "DWLR-AP-010": {"depth": 6.50, "battery": 12.62, "temp": 28.0, "name": "Visakhapatnam"},
    "DWLR-KL-011": {"depth": 3.20, "battery": 12.40, "temp": 26.5, "name": "Palakkad"},
    "DWLR-TG-012": {"depth": 25.40, "battery": 12.50, "temp": 27.8, "name": "Hyderabad (Critical)"},
}


def generate_station_reading(station_id: str, state: dict, anomaly_chance: float = 0.08) -> dict:
    """
    Generates the next sensor packet with natural physical variance
    and occasional realistic IoT telemetry faults.
    """
    # Small random walk in water depth (+/- 0.05 meters)
    state["depth"] = round(max(1.0, state["depth"] + random.uniform(-0.04, 0.05)), 2)

    # Battery fluctuates with solar flux (12.2V to 12.8V)
    battery = round(random.uniform(12.3, 12.7), 2)
    temp = round(state["temp"] + random.uniform(-0.2, 0.2), 1)
    rain = round(random.expovariate(0.5) if random.random() < 0.1 else 0.0, 1)

    reading = {
        "station_id": station_id,
        "water_level_mbgl": state["depth"],
        "battery_voltage_v": battery,
        "water_temperature_c": temp,
        "precipitation_mm": rain,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    # Inject realistic anomaly occasionally
    if random.random() < anomaly_chance:
        anomaly_kind = random.choice(["LOW_BATTERY", "SUDDEN_DRAWDOWN"])
        if anomaly_kind == "LOW_BATTERY":
            reading["battery_voltage_v"] = 3.20  # Solar panel fault
        elif anomaly_kind == "SUDDEN_DRAWDOWN":
            reading["water_level_mbgl"] = round(state["depth"] + random.uniform(10.0, 15.0), 2)

    return reading


def transmit_reading(reading: dict) -> dict:
    """Sends reading to FastAPI gateway with API key header."""
    headers = {
        "X-Station-API-Key": API_KEY,
        "Content-Type": "application/json",
    }
    response = requests.post(API_URL, json=reading, headers=headers, timeout=5)
    return response


def run_daemon(interval_sec: float = 5.0, burst_rounds: int = None):
    print("=" * 65)
    print(" 📡 DWLR IOT TELEMETRY STREAMING DAEMON STARTED ")
    print("=" * 65)
    print(f"Target Gateway: {API_URL}")
    print(f"Active Monitoring Stations: {len(FIELD_STATIONS)}")
    if burst_rounds:
        print(f"Mode: Burst ({burst_rounds} round(s))")
    else:
        print(f"Mode: Continuous Streaming (every {interval_sec} seconds). Press Ctrl+C to stop.")
    print("-" * 65)

    rounds_completed = 0

    try:
        while True:
            rounds_completed += 1
            print(f"\n[Round {rounds_completed}] Transmitting Telemetry Packets ({datetime.now().strftime('%H:%M:%S')}):")

            for station_id, state in FIELD_STATIONS.items():
                packet = generate_station_reading(station_id, state)
                try:
                    res = transmit_reading(packet)
                    if res.status_code == 201:
                        data = res.json()
                        anomaly_tag = "⚠️ [ANOMALY]" if data["is_anomaly"] else ""
                        status_tag = f"[{data['status'].upper()}]"
                        print(
                            f"  -> {station_id:<12} | "
                            f"{packet['water_level_mbgl']:>5.2f} mbgl | "
                            f"{packet['battery_voltage_v']:>4.2f}V | "
                            f"{status_tag:<16} {anomaly_tag}"
                        )
                    else:
                        print(f"  -> {station_id}: Error HTTP {res.status_code} - {res.text}")
                except requests.exceptions.RequestException as e:
                    print(f"  -> {station_id}: Connection failed! Is the FastAPI server running? ({e})")

            if burst_rounds and rounds_completed >= burst_rounds:
                print("\n" + "=" * 65)
                print(f"✅ Burst of {burst_rounds} round(s) successfully transmitted!")
                print("=" * 65)
                break

            time.sleep(interval_sec)

    except KeyboardInterrupt:
        print("\n\nDaemon gracefully stopped by user.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="DWLR Telemetry Streaming Simulator")
    parser.add_argument("--interval", type=float, default=5.0, help="Seconds between streaming pulses")
    parser.add_argument("--burst", type=int, default=None, help="Number of rounds to transmit and exit")
    args = parser.parse_args()

    run_daemon(interval_sec=args.interval, burst_rounds=args.burst)