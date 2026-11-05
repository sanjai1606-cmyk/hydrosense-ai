"""
Day 8: Unified Machine Learning Inference Service.

Combines all three trained models:
1. Anomaly Detection (Isolation Forest)
2. Aquifer Risk Classification (Random Forest)
3. Water Level Forecasting (XGBoost Regressor)

Provides a clean, unified Python API for FastAPI to consume.
"""
import os
import joblib
import pandas as pd
import numpy as np
from typing import Dict, Any, Optional


class GroundwaterMLEngine:
    """
    Production-grade inference wrapper for all groundwater ML models.
    Loads trained weights on initialization for ultra-fast in-memory inference.
    """

    def __init__(self, models_dir: Optional[str] = None):
        if models_dir is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            models_dir = os.path.join(base_dir, "saved_models")

        self.models_dir = models_dir

        # Model file paths
        self.classifier_path = os.path.join(models_dir, "aquifer_risk_classifier.joblib")
        self.encoder_path = os.path.join(models_dir, "label_encoder.joblib")
        self.forecaster_path = os.path.join(models_dir, "water_level_forecaster.joblib")
        self.anomaly_path = os.path.join(models_dir, "sensor_anomaly_detector.joblib")

        # Load models
        print("Loading ML models into memory...")
        self.classifier = joblib.load(self.classifier_path)
        self.label_encoder = joblib.load(self.encoder_path)
        self.forecaster = joblib.load(self.forecaster_path)
        self.anomaly_detector = joblib.load(self.anomaly_path)
        print("✅ All 3 ML models loaded successfully!")

    def detect_anomaly(
        self,
        water_level_mbgl: float,
        battery_voltage_v: float,
        water_temperature_c: float,
        drawdown_rate_1d: float,
    ) -> Dict[str, Any]:
        """
        Runs Isolation Forest to check for sensor faults or physical anomalies.
        """
        # Features: water_level_mbgl, battery_voltage_v, water_temperature_c, drawdown_rate_1d
        feature_df = pd.DataFrame([{
            "water_level_mbgl": water_level_mbgl,
            "battery_voltage_v": battery_voltage_v,
            "water_temperature_c": water_temperature_c,
            "drawdown_rate_1d": drawdown_rate_1d,
        }])

        pred = self.anomaly_detector.predict(feature_df)[0]
        # Isolation Forest: -1 = Anomaly, 1 = Normal
        is_anomaly = bool(pred == -1)

        reason = None
        if is_anomaly:
            if battery_voltage_v < 4.0:
                reason = "Telemetry battery voltage critically low (<4.0V)"
            elif abs(drawdown_rate_1d) > 8.0:
                reason = f"Extreme 24-hr drawdown rate detected ({drawdown_rate_1d:+.2f}m)"
            else:
                reason = "Statistical anomaly detected in multivariate sensor readings"

        return {
            "is_anomaly": is_anomaly,
            "anomaly_reason": reason,
        }

    def classify_aquifer_health(
        self,
        water_level_mbgl: float,
        roll_mean_7: float,
        roll_mean_30: float,
        drawdown_rate_1d: float,
        drawdown_rate_7d: float,
        rain_sum_7: float,
        month: int,
        is_monsoon: int,
    ) -> Dict[str, Any]:
        """
        Runs Random Forest to classify aquifer status (Safe, Semi-Critical, Critical).
        """
        feature_df = pd.DataFrame([{
            "water_level_mbgl": water_level_mbgl,
            "water_level_roll_mean_7": roll_mean_7,
            "water_level_roll_mean_30": roll_mean_30,
            "drawdown_rate_1d": drawdown_rate_1d,
            "drawdown_rate_7d": drawdown_rate_7d,
            "rain_roll_sum_7": rain_sum_7,
            "month": month,
            "is_monsoon": is_monsoon,
        }])

        pred_class_idx = self.classifier.predict(feature_df)[0]
        predicted_label = self.label_encoder.inverse_transform([pred_class_idx])[0]

        # Probability distribution across all classes
        probs = self.classifier.predict_proba(feature_df)[0]
        prob_dict = {
            cls_name: round(float(prob) * 100, 2)
            for cls_name, prob in zip(self.label_encoder.classes_, probs)
        }

        return {
            "health_status": predicted_label,
            "confidence_pct": prob_dict.get(predicted_label, 0.0),
            "class_probabilities": prob_dict,
        }

    def forecast_future_level(
        self,
        water_level_mbgl: float,
        roll_mean_7: float,
        roll_mean_30: float,
        roll_std_7: float,
        lag_1: float,
        lag_7: float,
        lag_14: float,
        drawdown_rate_1d: float,
        drawdown_rate_7d: float,
        rain_sum_7: float,
        month: int,
        day_of_year: int,
        is_monsoon: int,
    ) -> Dict[str, Any]:
        """
        Runs XGBoost Regressor to predict water level 7 days into the future.
        """
        feature_df = pd.DataFrame([{
            "water_level_mbgl": water_level_mbgl,
            "water_level_roll_mean_7": roll_mean_7,
            "water_level_roll_mean_30": roll_mean_30,
            "water_level_roll_std_7": roll_std_7,
            "water_level_lag_1": lag_1,
            "water_level_lag_7": lag_7,
            "water_level_lag_14": lag_14,
            "drawdown_rate_1d": drawdown_rate_1d,
            "drawdown_rate_7d": drawdown_rate_7d,
            "rain_roll_sum_7": rain_sum_7,
            "month": month,
            "day_of_year": day_of_year,
            "is_monsoon": is_monsoon,
        }])

        predicted_depth = round(float(self.forecaster.predict(feature_df)[0]), 2)
        projected_change = round(predicted_depth - water_level_mbgl, 2)

        if projected_change > 0.15:
            trend = "Depleting (Water level dropping deeper)"
        elif projected_change < -0.15:
            trend = "Recharging (Water table rising)"
        else:
            trend = "Stable"

        return {
            "forecast_horizon_days": 7,
            "current_water_level_mbgl": water_level_mbgl,
            "predicted_water_level_mbgl": predicted_depth,
            "projected_change_meters": projected_change,
            "projected_trend": trend,
        }

    def evaluate_telemetry_reading(self, reading: Dict[str, Any]) -> Dict[str, Any]:
        """
        Master Pipeline: Executes Anomaly Detection -> Classification -> Forecasting.
        """
        # 1. Check for anomaly
        anomaly_res = self.detect_anomaly(
            water_level_mbgl=reading["water_level_mbgl"],
            battery_voltage_v=reading.get("battery_voltage_v", 12.5),
            water_temperature_c=reading.get("water_temperature_c", 25.0),
            drawdown_rate_1d=reading.get("drawdown_rate_1d", 0.0),
        )

        # 2. Aquifer health classification
        health_res = self.classify_aquifer_health(
            water_level_mbgl=reading["water_level_mbgl"],
            roll_mean_7=reading.get("water_level_roll_mean_7", reading["water_level_mbgl"]),
            roll_mean_30=reading.get("water_level_roll_mean_30", reading["water_level_mbgl"]),
            drawdown_rate_1d=reading.get("drawdown_rate_1d", 0.0),
            drawdown_rate_7d=reading.get("drawdown_rate_7d", 0.0),
            rain_sum_7=reading.get("rain_roll_sum_7", 0.0),
            month=reading.get("month", 5),
            is_monsoon=reading.get("is_monsoon", 0),
        )

        # 3. 7-Day forecasting
        forecast_res = self.forecast_future_level(
            water_level_mbgl=reading["water_level_mbgl"],
            roll_mean_7=reading.get("water_level_roll_mean_7", reading["water_level_mbgl"]),
            roll_mean_30=reading.get("water_level_roll_mean_30", reading["water_level_mbgl"]),
            roll_std_7=reading.get("water_level_roll_std_7", 0.1),
            lag_1=reading.get("water_level_lag_1", reading["water_level_mbgl"]),
            lag_7=reading.get("water_level_lag_7", reading["water_level_mbgl"]),
            lag_14=reading.get("water_level_lag_14", reading["water_level_mbgl"]),
            drawdown_rate_1d=reading.get("drawdown_rate_1d", 0.0),
            drawdown_rate_7d=reading.get("drawdown_rate_7d", 0.0),
            rain_sum_7=reading.get("rain_roll_sum_7", 0.0),
            month=reading.get("month", 5),
            day_of_year=reading.get("day_of_year", 140),
            is_monsoon=reading.get("is_monsoon", 0),
        )

        return {
            "station_id": reading.get("station_id", "DWLR-TEST"),
            "water_level_mbgl": reading["water_level_mbgl"],
            "anomaly_evaluation": anomaly_res,
            "health_evaluation": health_res,
            "forecast_evaluation": forecast_res,
        }


def main():
    print("=" * 65)
    print(" 🚀 TESTING UNIFIED GROUNDWATER ML INFERENCE ENGINE ")
    print("=" * 65)

    # Initialize Engine
    engine = GroundwaterMLEngine()

    # Simulate a realistic incoming sensor reading from Jaipur (Critical zone in pre-monsoon May)
    sample_incoming_reading = {
        "station_id": "DWLR-RJ-003",
        "water_level_mbgl": 29.85,
        "battery_voltage_v": 12.45,
        "water_temperature_c": 27.2,
        "water_level_roll_mean_7": 29.70,
        "water_level_roll_mean_30": 29.20,
        "water_level_roll_std_7": 0.15,
        "water_level_lag_1": 29.80,
        "water_level_lag_7": 29.50,
        "water_level_lag_14": 29.10,
        "drawdown_rate_1d": 0.05,
        "drawdown_rate_7d": 0.35,
        "rain_roll_sum_7": 0.0,
        "month": 5,          # May (peak summer heat)
        "day_of_year": 135,
        "is_monsoon": 0,
    }

    print("\nSimulating Real-Time Ingestion Evaluation for DWLR-RJ-003...")
    result = engine.evaluate_telemetry_reading(sample_incoming_reading)

    print("\n--- Evaluation Output ---")
    print(f"Station ID       : {result['station_id']}")
    print(f"Current Depth    : {result['water_level_mbgl']} mbgl")
    print(f"Anomaly Detected : {result['anomaly_evaluation']['is_anomaly']}")
    print(f"Aquifer Health   : {result['health_evaluation']['health_status']} ({result['health_evaluation']['confidence_pct']}% confidence)")
    print(f"7-Day Forecast   : {result['forecast_evaluation']['predicted_water_level_mbgl']} mbgl ({result['forecast_evaluation']['projected_change_meters']:+.2f}m trend: {result['forecast_evaluation']['projected_trend']})")
    print(f"Probabilities    : {result['health_evaluation']['class_probabilities']}")

    print("\n" + "=" * 65)
    print("✅ Unified Inference Engine is production ready for FastAPI integration!")
    print("=" * 65)


if __name__ == "__main__":
    main()