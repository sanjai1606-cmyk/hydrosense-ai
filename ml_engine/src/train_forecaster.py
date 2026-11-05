"""
Day 6: Time-Series Groundwater Level Forecasting Model.

Trains an XGBoost Regressor to predict the future water level (7 days ahead)
based on historical trends, rolling windows, and rainfall patterns.
Uses chronological time-series splitting to prevent look-ahead data leakage.
Exports model to ml_engine/saved_models/water_level_forecaster.joblib
"""
import pandas as pd
import numpy as np
import os
import joblib
from xgboost import XGBRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score


def train_forecaster():
    # 1. Resolve paths
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    features_csv = os.path.join(base_dir, "data", "dwlr_features.csv")
    models_dir = os.path.join(base_dir, "saved_models")
    os.makedirs(models_dir, exist_ok=True)

    if not os.path.exists(features_csv):
        raise FileNotFoundError(f"Feature dataset not found at {features_csv}. Run Day 4 first!")

    print(f"Loading engineered feature dataset: {features_csv} ...")
    df = pd.read_csv(features_csv)
    df["timestamp"] = pd.to_datetime(df["timestamp"])

    # 2. Clean anomalies & drop rows where the future 7-day target is NaN (at the very end of time-series)
    clean_df = df[df["is_anomaly"] == False].dropna(subset=["target_water_level_7d_future"]).copy()
    clean_df = clean_df.sort_values(by="timestamp").reset_index(drop=True)
    print(f"Clean samples ready for forecasting: {len(clean_df):,}")

    # 3. Define Input Features (X) and Continuous Target (y)
    feature_cols = [
        "water_level_mbgl",
        "water_level_roll_mean_7",
        "water_level_roll_mean_30",
        "water_level_roll_std_7",
        "water_level_lag_1",
        "water_level_lag_7",
        "water_level_lag_14",
        "drawdown_rate_1d",
        "drawdown_rate_7d",
        "rain_roll_sum_7",
        "month",
        "day_of_year",
        "is_monsoon",
    ]

    # 4. Chronological Time-Series Split (80% past -> Train, 20% future -> Test)
    split_idx = int(len(clean_df) * 0.80)
    train_df = clean_df.iloc[:split_idx]
    test_df = clean_df.iloc[split_idx:]

    X_train = train_df[feature_cols]
    y_train = train_df["target_water_level_7d_future"]

    X_test = test_df[feature_cols]
    y_test = test_df["target_water_level_7d_future"]

    split_date = test_df["timestamp"].min().strftime("%Y-%m-%d")
    print(f"\nChronological Split Boundary Date: {split_date}")
    print(f"  Training samples (Past)  : {len(X_train):,}")
    print(f"  Testing samples (Future) : {len(X_test):,}")

    # 5. Initialize and Train XGBoost Regressor
    print("\nTraining XGBoost Regressor (150 trees, learning_rate=0.05)...")
    model = XGBRegressor(
        n_estimators=150,
        learning_rate=0.05,
        max_depth=5,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
    )
    model.fit(X_train, y_train)

    # 6. Evaluate Model on Future Unseen Data
    y_pred = model.predict(X_test)

    mae = mean_absolute_error(y_test, y_pred)
    rmse = root_mean_squared_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)

    print("\n" + "=" * 60)
    print(" 🏆 7-DAY FORECASTING MODEL EVALUATION RESULTS")
    print("=" * 60)
    print(f"  R² Score (Variance Explained) : {r2 * 100:.2f}%")
    print(f"  Mean Absolute Error (MAE)    : {mae:.3f} meters ({mae * 100:.1f} cm)")
    print(f"  Root Mean Squared Error (RMSE): {rmse:.3f} meters")

    # 7. Compare a few actual vs predicted values
    comparison = pd.DataFrame({
        "Actual_mbgl": y_test.values[:5],
        "Predicted_mbgl": y_pred[:5],
        "Absolute_Error_m": np.abs(y_test.values[:5] - y_pred[:5])
    }).round(3)

    print("\nSample Forecast Comparison (First 5 Future Predictions):")
    print(comparison)

    # 8. Feature Importance for Forecasting
    print("\n--- Key Forecasting Drivers ---")
    importances = pd.Series(model.feature_importances_, index=feature_cols).sort_values(ascending=False)
    for col, imp in importances.head(6).items():
        print(f"  {col:<26}: {imp * 100:.2f}%")

    # 9. Save Trained Forecaster
    model_path = os.path.join(models_dir, "water_level_forecaster.joblib")
    joblib.dump(model, model_path)

    print("\n" + "-" * 60)
    print(f"✅ Forecasting model successfully saved to: {model_path}")
    print("-" * 60)


if __name__ == "__main__":
    train_forecaster()