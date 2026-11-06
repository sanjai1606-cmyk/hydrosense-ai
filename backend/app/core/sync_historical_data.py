"""
Synchronize all 12 stations to have clean 90-day daily historical readings
spanning August 2026 to November 2026.
"""
from datetime import datetime, timedelta, timezone
import random
from backend.app.core.database import SessionLocal
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading

# Physical profiles for realistic seasonal dynamics
STATION_PROFILES = {
    "DWLR-KA-001": {"base": 14.5, "safe": 12.0, "crit": 25.0, "seasonal_recharge": 2.2, "name": "Bengaluru Rural"},
    "DWLR-MH-002": {"base": 8.95, "safe": 8.0, "crit": 18.0, "seasonal_recharge": 3.5, "name": "Pune"},
    "DWLR-RJ-003": {"base": 29.8, "safe": 20.0, "crit": 40.0, "seasonal_recharge": 0.8, "name": "Jaipur"},
    "DWLR-PB-004": {"base": 17.2, "safe": 10.0, "crit": 22.0, "seasonal_recharge": 1.5, "name": "Ludhiana"},
    "DWLR-TN-005": {"base": 8.6, "safe": 7.0, "crit": 16.0, "seasonal_recharge": 2.8, "name": "Coimbatore"},
    "DWLR-GJ-006": {"base": 27.5, "safe": 15.0, "crit": 35.0, "seasonal_recharge": 1.2, "name": "Ahmedabad"},
    "DWLR-UP-007": {"base": 7.8, "safe": 6.0, "crit": 18.0, "seasonal_recharge": 3.8, "name": "Varanasi"},
    "DWLR-WB-008": {"base": 3.8, "safe": 4.0, "crit": 12.0, "seasonal_recharge": 2.4, "name": "Kolkata"},
    "DWLR-MP-009": {"base": 12.4, "safe": 8.0, "crit": 20.0, "seasonal_recharge": 3.0, "name": "Bhopal"},
    "DWLR-AP-010": {"base": 6.5, "safe": 5.0, "crit": 15.0, "seasonal_recharge": 2.1, "name": "Visakhapatnam"},
    "DWLR-KL-011": {"base": 3.2, "safe": 3.5, "crit": 10.0, "seasonal_recharge": 2.9, "name": "Palakkad"},
    "DWLR-TG-012": {"base": 25.4, "safe": 10.0, "crit": 24.0, "seasonal_recharge": 1.4, "name": "Hyderabad"},
}

def sync_all_stations_90d():
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        print("Synchronizing 90-day daily records for all 12 stations...")
        
        # Clear existing readings so we have a clean, perfectly structured 90-day daily sequence
        deleted_count = db.query(WaterReading).delete()
        db.commit()
        print(f"Cleared {deleted_count} old/outdated readings.")

        total_inserted = 0

        for station_id, prof in STATION_PROFILES.items():
            st = db.query(Station).filter(Station.id == station_id).first()
            if not st:
                continue

            base = prof["base"]
            safe_th = prof["safe"]
            crit_th = prof["crit"]
            recharge_cap = prof["seasonal_recharge"]

            # Generate exactly 90 daily points leading up to today
            current_depth = base + random.uniform(1.5, 2.5)  # starting in late summer (August)

            for day_offset in range(90, 0, -1):
                reading_date = (now - timedelta(days=day_offset)).replace(hour=8, minute=0, second=0, microsecond=0)
                
                # Seasonality: August & September have monsoon recharge (water rises, depth decreases)
                # October & November have post-monsoon drawdown (depth increases)
                if day_offset > 45:
                    # Monsoon phase: depth decreases (recharging)
                    current_depth -= random.uniform(0.02, 0.08)
                    rain = round(random.expovariate(0.35) if random.random() < 0.3 else 0.0, 1)
                else:
                    # Post-monsoon extraction phase: depth slowly increases
                    current_depth += random.uniform(0.01, 0.06)
                    rain = round(random.expovariate(0.6) if random.random() < 0.08 else 0.0, 1)

                current_depth = max(1.2, current_depth)

                # Determine status
                if current_depth >= crit_th:
                    status = "Critical"
                elif current_depth >= safe_th:
                    status = "Semi-Critical"
                else:
                    status = "Safe"

                r = WaterReading(
                    station_id=station_id,
                    water_level_mbgl=round(current_depth, 2),
                    battery_voltage_v=round(random.uniform(12.35, 12.75), 2),
                    water_temperature_c=round(random.uniform(22.5, 27.5), 1),
                    precipitation_mm=rain,
                    status=status,
                    is_anomaly=False,
                    timestamp=reading_date
                )
                db.add(r)
                total_inserted += 1

            # Add today's live reading (current hour)
            today_reading = WaterReading(
                station_id=station_id,
                water_level_mbgl=round(current_depth, 2),
                battery_voltage_v=12.58,
                water_temperature_c=25.2,
                precipitation_mm=0.0,
                status="Critical" if current_depth >= crit_th else ("Semi-Critical" if current_depth >= safe_th else "Safe"),
                is_anomaly=False,
                timestamp=now
            )
            db.add(today_reading)
            total_inserted += 1

        db.commit()
        print(f"Successfully inserted {total_inserted} synchronized daily readings across all 12 stations!")
        
        # Verify min and max dates
        from sqlalchemy import func
        min_d, max_d, cnt = db.query(func.min(WaterReading.timestamp), func.max(WaterReading.timestamp), func.count(WaterReading.id)).first()
        print(f"Verification: Total={cnt}, Min Date={min_d}, Max Date={max_d}")

    finally:
        db.close()

if __name__ == "__main__":
    sync_all_stations_90d()
