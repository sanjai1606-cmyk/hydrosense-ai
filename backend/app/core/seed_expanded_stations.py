"""
Seed expanded stations (total 12 across India) and generate 90-day historical telemetry.
"""
from datetime import datetime, timedelta, timezone
import random
from backend.app.core.database import SessionLocal
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.core.init_db import SAMPLE_STATIONS

STATION_PROFILES = {
    "DWLR-GJ-006": {"baseline": 27.5, "safe": 15.0, "crit": 35.0, "status": "Semi-Critical"},
    "DWLR-UP-007": {"baseline": 7.8, "safe": 6.0, "crit": 18.0, "status": "Safe"},
    "DWLR-WB-008": {"baseline": 3.8, "safe": 4.0, "crit": 12.0, "status": "Safe"},
    "DWLR-MP-009": {"baseline": 12.4, "safe": 8.0, "crit": 20.0, "status": "Semi-Critical"},
    "DWLR-AP-010": {"baseline": 6.5, "safe": 5.0, "crit": 15.0, "status": "Safe"},
    "DWLR-KL-011": {"baseline": 3.2, "safe": 3.5, "crit": 10.0, "status": "Safe"},
    "DWLR-TG-012": {"baseline": 25.4, "safe": 10.0, "crit": 24.0, "status": "Critical"},
}

def seed_expanded():
    db = SessionLocal()
    try:
        print("Checking stations in database...")
        added_count = 0
        for st_data in SAMPLE_STATIONS:
            existing = db.query(Station).filter(Station.id == st_data["id"]).first()
            if not existing:
                st = Station(**st_data)
                db.add(st)
                added_count += 1
        db.commit()
        print(f"Added {added_count} new stations. Total stations now in DB: {db.query(Station).count()}.")

        # Now check if new stations have historical readings
        readings_added = 0
        now = datetime.now(timezone.utc)
        for st_id, profile in STATION_PROFILES.items():
            existing_readings = db.query(WaterReading).filter(WaterReading.station_id == st_id).count()
            if existing_readings == 0:
                print(f"Generating 90-day history for {st_id}...")
                current_depth = profile["baseline"]
                for day_offset in range(90, 0, -1):
                    reading_time = now - timedelta(days=day_offset, hours=random.randint(0, 4))
                    # Daily seasonal / random walk
                    current_depth += random.uniform(-0.06, 0.08)
                    current_depth = max(1.5, current_depth)

                    # Determine status based on thresholds
                    if current_depth >= profile["crit"]:
                        st_status = "Critical"
                    elif current_depth >= profile["safe"]:
                        st_status = "Semi-Critical"
                    else:
                        st_status = "Safe"

                    rain = round(random.expovariate(0.4) if random.random() < 0.15 else 0.0, 1)
                    r = WaterReading(
                        station_id=st_id,
                        water_level_mbgl=round(current_depth, 2),
                        battery_voltage_v=round(random.uniform(12.3, 12.8), 2),
                        water_temperature_c=round(random.uniform(22.0, 28.5), 1),
                        precipitation_mm=rain,
                        status=st_status,
                        is_anomaly=False,
                        timestamp=reading_time
                    )
                    db.add(r)
                    readings_added += 1

        db.commit()
        print(f"Seeded {readings_added} historical readings for expanded stations.")
    finally:
        db.close()

if __name__ == "__main__":
    seed_expanded()
