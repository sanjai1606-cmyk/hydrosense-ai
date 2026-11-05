"""
Realistic DWLR (Digital Water Level Recorder) Synthetic Dataset Generator.

Simulates hydro-geological dynamics across 5 monitoring stations over 3 years (2023 - 2025):
- Seasonal monsoon recharge (water level rises / mbgl decreases)
- Summer agricultural extraction (water table drops / mbgl increases)
- Long-term depletion trends per aquifer type
- Precipitation events & water temperature fluctuation
- Telemetry battery voltage cycles
- Realistic sensor anomalies & faults (for ML anomaly detection)
- CGWB (Central Ground Water Board) health classification tags
"""
import numpy as np
import pandas as pd
from datetime import datetime, timezone
import os

# Hydrogeological baseline parameters for each station
STATION_PROFILES = {
    "DWLR-KA-001": {
        "name": "Bengaluru Rural - Devanahalli",
        "district": "Bengaluru Rural",
        "state": "Karnataka",
        "aquifer_type": "Hard Rock (Granite/Gneiss)",
        "baseline_depth_mbgl": 14.5,     # Typical baseline depth
        "annual_depletion_trend": 0.45,   # Meters lost per year due to over-extraction
        "seasonal_amplitude": 3.8,       # Peak-to-trough swing between monsoon and summer
        "safe_threshold": 12.0,
        "critical_threshold": 25.0,
        "monsoon_months": [6, 7, 8, 9, 10], # SW & NE monsoon in South India
    },
    "DWLR-MH-002": {
        "name": "Pune - Haveli",
        "district": "Pune",
        "state": "Maharashtra",
        "aquifer_type": "Basalt (Deccan Traps)",
        "baseline_depth_mbgl": 9.8,
        "annual_depletion_trend": 0.25,
        "seasonal_amplitude": 4.5,       # High seasonal fluctuation in basalt
        "safe_threshold": 8.0,
        "critical_threshold": 18.0,
        "monsoon_months": [6, 7, 8, 9],
    },
    "DWLR-RJ-003": {
        "name": "Jaipur - Sanganer",
        "district": "Jaipur",
        "state": "Rajasthan",
        "aquifer_type": "Alluvial / Aeolian Sand",
        "baseline_depth_mbgl": 28.5,     # Heavily depleted desert basin
        "annual_depletion_trend": 0.90,   # Rapid critical depletion
        "seasonal_amplitude": 2.2,       # Low recharge due to sparse rainfall
        "safe_threshold": 20.0,
        "critical_threshold": 40.0,
        "monsoon_months": [7, 8],
    },
    "DWLR-PB-004": {
        "name": "Ludhiana - Central Plain",
        "district": "Ludhiana",
        "state": "Punjab",
        "aquifer_type": "Indo-Gangetic Alluvium",
        "baseline_depth_mbgl": 17.0,
        "annual_depletion_trend": 0.65,   # Heavy paddy irrigation drawdown
        "seasonal_amplitude": 4.0,
        "safe_threshold": 10.0,
        "critical_threshold": 22.0,
        "monsoon_months": [7, 8, 9],
    },
    "DWLR-TN-005": {
        "name": "Coimbatore - Thondamuthur",
        "district": "Coimbatore",
        "state": "Tamil Nadu",
        "aquifer_type": "Charnockite / Hard Rock",
        "baseline_depth_mbgl": 8.5,
        "annual_depletion_trend": 0.15,   # Relatively sustainable
        "seasonal_amplitude": 3.2,
        "safe_threshold": 7.0,
        "critical_threshold": 16.0,
        "monsoon_months": [10, 11, 12],  # Northeast monsoon dominant
    },
}


def classify_status(depth: float, safe_thresh: float, crit_thresh: float) -> str:
    """
    Classifies aquifer state according to CGWB evaluation guidelines.
    Lower mbgl = shallower water = healthier aquifer.
    """
    semi_crit_thresh = safe_thresh + (crit_thresh - safe_thresh) * 0.4
    if depth <= safe_thresh:
        return "Safe"
    elif depth <= semi_crit_thresh:
        return "Semi-Critical"
    elif depth <= crit_thresh:
        return "Critical"
    else:
        return "Over-Exploited"


def generate_dwlr_dataset(
    start_date: str = "2023-01-01",
    end_date: str = "2025-12-31",
    anomaly_rate: float = 0.02,
    seed: int = 42,
) -> pd.DataFrame:
    """
    Generates time-series daily readings for all stations.
    """
    np.random.seed(seed)
    date_range = pd.date_range(start=start_date, end=end_date, freq="D")
    records = []

    for station_id, profile in STATION_PROFILES.items():
        base_depth = profile["baseline_depth_mbgl"]
        annual_depletion = profile["annual_depletion_trend"]
        amplitude = profile["seasonal_amplitude"]
        monsoon_months = profile["monsoon_months"]
        safe_th = profile["safe_threshold"]
        crit_th = profile["critical_threshold"]

        battery_base = 12.6  # 12V telemetry system with solar recharging

        for day_idx, date in enumerate(date_range):
            month = date.month
            day_of_year = date.day_of_year
            years_elapsed = day_idx / 365.25

            # 1. Rainfall simulation (high probability during monsoon)
            is_monsoon = month in monsoon_months
            if is_monsoon:
                rain_prob = 0.42
                precipitation_mm = round(float(np.random.exponential(scale=16.0) * (np.random.rand() < rain_prob)), 2)
                precipitation_mm = min(precipitation_mm, 150.0)
            else:
                rain_prob = 0.04
                precipitation_mm = round(float(np.random.exponential(scale=3.0) * (np.random.rand() < rain_prob)), 2)

            # 2. Hydrological Cycle:
            # - Multi-year extraction trend: + annual_depletion * years_elapsed
            # - Seasonal oscillation: Summer peak (May, day ~140) = max mbgl (deepest water)
            #                       Monsoon trough (Oct, day ~290) = min mbgl (shallowest water)
            # Peak at day 140 -> sin((day - 50) * 2pi/365)
            seasonal_oscillation = (amplitude / 2.0) * np.sin((day_of_year - 50) * (2 * np.pi / 365.25))
            
            # Short-term rain recharge attenuation
            rain_recharge = -(precipitation_mm * 0.035)

            # Daily random variance
            daily_noise = np.random.normal(0, 0.12)

            calculated_water_level = base_depth + (annual_depletion * years_elapsed) + seasonal_oscillation + rain_recharge + daily_noise
            water_level = round(float(max(1.0, calculated_water_level)), 2)

            # 3. Water Temperature: subterranean aquifers have mild seasonal swing (23°C to 28°C)
            temp_swing = 2.2 * np.sin((day_of_year - 120) * (2 * np.pi / 365.25))
            water_temp = round(float(25.5 + temp_swing + np.random.normal(0, 0.25)), 1)

            # 4. Battery Voltage: healthy solar cycle (12.2V - 12.7V)
            battery = round(float(battery_base + np.random.normal(0, 0.12)), 2)
            battery = max(11.8, min(13.2, battery))

            # 5. Anomaly Simulation (for ML Anomaly Detection)
            is_anomaly = False
            anomaly_reason = None

            if np.random.rand() < anomaly_rate:
                is_anomaly = True
                anomaly_type = np.random.choice(["SPIKE_DROP", "SUDDEN_DRAWDOWN", "LOW_BATTERY", "SENSOR_STUCK"])
                if anomaly_type == "SPIKE_DROP":
                    water_level = max(0.5, round(water_level - np.random.uniform(8.0, 14.0), 2))
                    anomaly_reason = "Sudden anomalous water level surge (>8m in 24hr)"
                elif anomaly_type == "SUDDEN_DRAWDOWN":
                    water_level = round(water_level + np.random.uniform(10.0, 20.0), 2)
                    anomaly_reason = "Abrupt drawdown spike exceeding physical aquifer yield"
                elif anomaly_type == "LOW_BATTERY":
                    battery = round(float(np.random.uniform(2.8, 3.8)), 2)
                    anomaly_reason = "Critical telemetry battery drop"
                elif anomaly_type == "SENSOR_STUCK":
                    anomaly_reason = "Repeated transducer reading without variance"

            # 6. Evaluation status
            status = classify_status(water_level, safe_th, crit_th)

            records.append({
                "station_id": station_id,
                "timestamp": date.strftime("%Y-%m-%d %H:%M:%S"),
                "water_level_mbgl": water_level,
                "water_temperature_c": water_temp,
                "battery_voltage_v": battery,
                "precipitation_mm": precipitation_mm,
                "status": status,
                "is_anomaly": is_anomaly,
                "anomaly_reason": anomaly_reason,
            })

    df = pd.DataFrame(records)
    return df


def seed_database_with_recent_readings(df: pd.DataFrame, days_to_seed: int = 90):
    """
    Seeds the SQLite database with recent historical readings
    so that backend endpoints have real time-series data ready for visualization.
    """
    from backend.app.core.database import SessionLocal
    from backend.app.models.reading import WaterReading

    print(f"\nSeeding database with the last {days_to_seed} days of readings...")
    
    # Filter for the most recent days across each station
    df["dt"] = pd.to_datetime(df["timestamp"])
    cutoff_date = df["dt"].max() - pd.Timedelta(days=days_to_seed)
    recent_df = df[df["dt"] >= cutoff_date].copy()

    db = SessionLocal()
    try:
        # Check if already seeded
        existing_readings = db.query(WaterReading).count()
        if existing_readings > 0:
            print(f"Database already contains {existing_readings} readings. Skipping DB seed.")
            return

        readings_to_insert = []
        for _, row in recent_df.iterrows():
            reading = WaterReading(
                station_id=row["station_id"],
                timestamp=datetime.strptime(row["timestamp"], "%Y-%m-%d %H:%M:%S"),
                water_level_mbgl=row["water_level_mbgl"],
                water_temperature_c=row["water_temperature_c"],
                battery_voltage_v=row["battery_voltage_v"],
                precipitation_mm=row["precipitation_mm"],
                status=row["status"],
                is_anomaly=bool(row["is_anomaly"]),
                anomaly_reason=row["anomaly_reason"],
            )
            readings_to_insert.append(reading)

        db.bulk_save_objects(readings_to_insert)
        db.commit()
        print(f"Successfully inserted {len(readings_to_insert)} readings into groundwater.db!")
    finally:
        db.close()


def main():
    print("Generating 3-year DWLR synthetic time-series dataset...")
    df = generate_dwlr_dataset(start_date="2023-01-01", end_date="2025-12-31")
    
    output_dir = os.path.join(os.path.dirname(__file__), "..", "data")
    os.makedirs(output_dir, exist_ok=True)
    
    csv_path = os.path.join(output_dir, "dwlr_historical_data.csv")
    df.to_csv(csv_path, index=False)
    
    print(f"Dataset successfully created at: {csv_path}")
    print(f"Total rows generated: {len(df):,}")
    
    print("\nDataset Summary by Station:")
    summary = df.groupby("station_id").agg(
        total_records=("water_level_mbgl", "count"),
        min_depth=("water_level_mbgl", "min"),
        avg_depth=("water_level_mbgl", "mean"),
        max_depth=("water_level_mbgl", "max"),
        anomaly_count=("is_anomaly", "sum")
    ).round(2)
    print(summary)
    
    print("\nAquifer Status Distribution across entire dataset:")
    print(df["status"].value_counts(normalize=True).round(4) * 100)

    # Seed the recent 90 days into the SQLite database
    seed_database_with_recent_readings(df, days_to_seed=90)


if __name__ == "__main__":
    main()
