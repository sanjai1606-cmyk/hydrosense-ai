"""
Day 7: DWLR IoT Telemetry Anomaly Detection.

Trains an Isolation Forest model to detect sensor malfunctions, battery drops,
and physical transducer fouling.
Evaluates detection accuracy and exports the model to:
ml_engine/saved_models/sensor_anomaly_detector.joblib
"""
import pandas as pd
import numpy as np
import os
import joblib

from sklearn.ensemble import IsolationForest
from sklearn.metrics import classification_report, confusion_matrix


def train_anomaly_detector():
    # 1. Resolve paths
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    features_csv = os.path.join(base_dir, "data", "dwlr_features.csv")
    models_dir = os.path.join(base_dir, "saved_models")
    os.makedirs(models_dir, exist_ok=True)

    if not os.path.exists(features_csv):
        raise FileNotFoundError(f"Dataset not found at {features_csv}. Run Day 4 first!")

    print(f"Loading telemetry dataset: {features_csv} ...")
    df = pd.read_csv(features_csv)

    # 2. Select Telemetry Features for Anomaly Detection
    # These 4 sensors give a complete picture of hardware + hydrological health
    anomaly_feature_cols = [
        "water_level_mbgl",
        "battery_voltage_v",
        "water_temperature_c",
        "drawdown_rate_1d",  # Sudden jump in 24 hours
    ]

    X = df[anomaly_feature_cols].copy()
    y_ground_truth = df["is_anomaly"].astype(bool)  # True = Anomaly, False = Normal

    print(f"Total Telemetry Readings: {len(X):,}")
    print(f"Ground Truth Anomalies in Dataset: {y_ground_truth.sum():,} ({y_ground_truth.mean() * 100:.2f}%)")

    # 3. Train Isolation Forest
    # contamination=0.02 matches our realistic 2% hardware anomaly rate
    print("\nTraining Isolation Forest (150 trees, contamination=0.02)...")
    iso_forest = IsolationForest(
        n_estimators=150,
        contamination=0.02,
        max_samples="auto",
        random_state=42,
    )
    iso_forest.fit(X)

    # 4. Predict Anomalies
    # Isolation Forest outputs: +1 for Inlier (Normal), -1 for Outlier (Anomaly)
    raw_preds = iso_forest.predict(X)
    detected_anomalies = raw_preds == -1  # Convert -1 to True (Anomaly)

    # 5. Evaluate Against Ground Truth
    print("\n" + "=" * 60)
    print(" 🏆 ISOLATION FOREST ANOMALY DETECTION RESULTS")
    print("=" * 60)
    print(f"Total Anomalies Flagged by Model: {detected_anomalies.sum():,}")

    target_names = ["Normal Telemetry", "Fault / Anomaly"]
    print("\nClassification Report:")
    print(classification_report(y_ground_truth, detected_anomalies, target_names=target_names))

    print("Confusion Matrix:")
    print(confusion_matrix(y_ground_truth, detected_anomalies))

    # 6. Test Live Corner Cases
    print("\n--- Testing Live Sensor Telemetry Scenarios ---")
    test_cases = [
        {
            "scenario": "Healthy Normal Reading",
            "data": [14.5, 12.55, 25.4, 0.04],  # depth, battery, temp, drawdown_rate_1d
        },
        {
            "scenario": "Critical Solar Battery Drop",
            "data": [14.5, 3.10, 25.4, 0.04],   # Battery dropped to 3.1V!
        },
        {
            "scenario": "Silt Blockage / Snagged Transducer Wire",
            "data": [32.0, 12.50, 25.0, 15.2],  # Sudden 15.2m jump in 24 hours!
        },
    ]

    for case in test_cases:
        sample = np.array(case["data"]).reshape(1, -1)
        pred = iso_forest.predict(sample)[0]
        status = "⚠️ ANOMALY DETECTED" if pred == -1 else "✅ NORMAL TELEMETRY"
        print(f"  [{status}] Scenario: {case['scenario']}")

    # 7. Export Model
    model_path = os.path.join(models_dir, "sensor_anomaly_detector.joblib")
    joblib.dump(iso_forest, model_path)

    print("\n" + "-" * 60)
    print(f"✅ Anomaly detector model saved to: {model_path}")
    print("-" * 60)


if __name__ == "__main__":
    train_anomaly_detector()