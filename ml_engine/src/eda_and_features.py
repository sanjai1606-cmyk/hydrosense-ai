"""
Day 4: Exploratory Data Analysis (EDA) & Time-Series Feature Engineering.

Transforms raw DWLR sensor telemetry into an enriched feature matrix:
- Rolling averages (7-day, 30-day)
- Time lags (t-1, t-7, t-14)
- Rate of change / drawdown velocity (delta_1d, delta_7d)
- Cumulative rainfall impact (rain_7d_sum)
- Seasonal calendar features
"""
import pandas as pd
import numpy as np
import os


def load_raw_dataset(csv_path: str) -> pd.DataFrame:
    """Loads raw DWLR CSV and parses datetime."""
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Dataset not found at: {csv_path}. Run Day 3 generator first!")
    
    df = pd.read_csv(csv_path)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df = df.sort_values(by=["station_id", "timestamp"]).reset_index(drop=True)
    return df


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes time-series hydrological features grouped per station.
    """
    feature_dfs = []

    for station_id, group in df.groupby("station_id"):
        group = group.copy().sort_values("timestamp")

        # 1. Calendar & Seasonal Features
        group["year"] = group["timestamp"].dt.year
        group["month"] = group["timestamp"].dt.month
        group["day_of_year"] = group["timestamp"].dt.day_of_year
        group["quarter"] = group["timestamp"].dt.quarter
        # Monsoon boolean (June to October for most Indian zones)
        group["is_monsoon"] = group["month"].isin([6, 7, 8, 9, 10]).astype(int)

        # 2. Lag Features (Water level in the past)
        # Shift values down by N days
        group["water_level_lag_1"] = group["water_level_mbgl"].shift(1)
        group["water_level_lag_7"] = group["water_level_mbgl"].shift(7)
        group["water_level_lag_14"] = group["water_level_mbgl"].shift(14)

        # 3. Rolling Statistics (Smoothing short-term noise)
        # 7-day moving average and standard deviation
        group["water_level_roll_mean_7"] = group["water_level_mbgl"].rolling(window=7).mean()
        group["water_level_roll_std_7"] = group["water_level_mbgl"].rolling(window=7).std()

        # 30-day monthly trend
        group["water_level_roll_mean_30"] = group["water_level_mbgl"].rolling(window=30).mean()

        # 4. Rate of Drawdown / Change Velocity (Delta)
        # Positive delta = water level increasing (water getting deeper/worse)
        # Negative delta = water level decreasing (aquifer recharging/better)
        group["drawdown_rate_1d"] = group["water_level_mbgl"] - group["water_level_lag_1"]
        group["drawdown_rate_7d"] = group["water_level_mbgl"] - group["water_level_lag_7"]

        # 5. Cumulative Precipitation (Recharge driver)
        # Sum of rainfall over past 7 days
        group["rain_roll_sum_7"] = group["precipitation_mm"].rolling(window=7).sum()

        # 6. Target Variable for Forecasting (Future water level in 7 days)
        # Models on Day 6 will learn to predict this 7-day forward value!
        group["target_water_level_7d_future"] = group["water_level_mbgl"].shift(-7)

        feature_dfs.append(group)

    # Combine all stations back together
    enriched_df = pd.concat(feature_dfs, ignore_index=True)

    # Drop early rows that have NaN values due to the 30-day rolling window
    clean_df = enriched_df.dropna(subset=["water_level_roll_mean_30", "water_level_lag_14"]).reset_index(drop=True)
    return clean_df


def run_eda_summary(df: pd.DataFrame):
    """Prints key statistics about our newly engineered features."""
    print("=" * 60)
    print(" 📊 EXPLORATORY DATA ANALYSIS (EDA) & FEATURE SUMMARY ")
    print("=" * 60)
    print(f"Total Enriched Samples: {len(df):,}")
    print(f"Total Features: {len(df.columns)}")
    print(f"Stations Tracked: {df['station_id'].nunique()}")

    print("\n--- Key Statistical Insights ---")
    cols_to_inspect = [
        "water_level_mbgl",
        "drawdown_rate_1d",
        "water_level_roll_mean_7",
        "rain_roll_sum_7",
        "battery_voltage_v"
    ]
    print(df[cols_to_inspect].describe().round(2))

    print("\n--- Aquifer Health Status Breakdown ---")
    print(df["status"].value_counts())

    print("\n--- Correlation with Water Level (Top Factors) ---")
    numeric_cols = df.select_dtypes(include=[np.number])
    corr = numeric_cols.corr()["water_level_mbgl"].sort_values(ascending=False)
    print(corr[["water_level_roll_mean_7", "water_level_lag_1", "drawdown_rate_1d", "rain_roll_sum_7"]].round(4))


def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    input_csv = os.path.join(base_dir, "data", "dwlr_historical_data.csv")
    output_csv = os.path.join(base_dir, "data", "dwlr_features.csv")

    print(f"Reading raw data from: {input_csv} ...")
    raw_df = load_raw_dataset(input_csv)

    print("Computing rolling metrics, lags, and seasonal features...")
    features_df = engineer_features(raw_df)

    run_eda_summary(features_df)

    features_df.to_csv(output_csv, index=False)
    print(f"\n✅ Successfully saved engineered dataset to: {output_csv}")


if __name__ == "__main__":
    main()