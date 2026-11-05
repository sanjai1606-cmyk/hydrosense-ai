"""
Day 5: Aquifer Health Risk Classification Model.

Trains a Random Forest Classifier to evaluate aquifer risk stages:
- Safe, Semi-Critical, Critical, Over-Exploited
Evaluates performance with Precision, Recall, F1-score, and Confusion Matrix.
Saves the trained model and LabelEncoder to ml_engine/saved_models/
"""
import pandas as pd
import numpy as np
import os
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix


def train_risk_classifier():
    # 1. Resolve paths
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    features_csv = os.path.join(base_dir, "data", "dwlr_features.csv")
    models_dir = os.path.join(base_dir, "saved_models")
    os.makedirs(models_dir, exist_ok=True)

    if not os.path.exists(features_csv):
        raise FileNotFoundError(f"Feature dataset not found at {features_csv}. Run Day 4 first!")

    print(f"Loading engineered feature dataset: {features_csv} ...")
    df = pd.read_csv(features_csv)

    # Filter out anomalous readings during training to ensure model learns clean patterns
    clean_df = df[df["is_anomaly"] == False].copy()
    print(f"Clean training samples after anomaly filtering: {len(clean_df):,}")

    # 2. Select Features (X) and Target (y)
    feature_cols = [
        "water_level_mbgl",
        "water_level_roll_mean_7",
        "water_level_roll_mean_30",
        "drawdown_rate_1d",
        "drawdown_rate_7d",
        "rain_roll_sum_7",
        "month",
        "is_monsoon",
    ]

    X = clean_df[feature_cols]
    y_raw = clean_df["status"]

    # 3. Encode Target Labels into integers (Safe -> 0, Semi-Critical -> 1, etc.)
    label_encoder = LabelEncoder()
    y = label_encoder.fit_transform(y_raw)

    print("\nClass Label Mapping:")
    for idx, class_name in enumerate(label_encoder.classes_):
        print(f"  [{idx}] -> {class_name}")

    # 4. Train-Test Split (80% Training, 20% Testing with stratification)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    print(f"\nTraining set size: {len(X_train)} samples")
    print(f"Test set size: {len(X_test)} samples")

    # 5. Initialize and Train Random Forest Classifier
    print("\nTraining Random Forest Classifier (100 estimators)...")
    clf = RandomForestClassifier(
        n_estimators=100,
        max_depth=12,
        random_state=42,
        class_weight="balanced"  # Ensures rare classes like Over-Exploited get fair attention
    )
    clf.fit(X_train, y_train)

    # 6. Model Evaluation on Unseen Test Data
    y_pred = clf.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)

    print("\n" + "=" * 60)
    print(f" 🏆 MODEL EVALUATION RESULTS (Accuracy: {accuracy * 100:.2f}%)")
    print("=" * 60)
    
    print("\nDetailed Classification Report:")
    target_names = [str(cls) for cls in label_encoder.classes_]
    print(classification_report(y_test, y_pred, target_names=target_names, zero_division=0))

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred))

    # 7. Feature Importance Analysis
    print("\n--- Feature Importance Ranking ---")
    importances = pd.Series(clf.feature_importances_, index=feature_cols).sort_values(ascending=False)
    for col, imp in importances.items():
        print(f"  {col:<26}: {imp * 100:.2f}%")

    # 8. Export Model & Label Encoder
    model_path = os.path.join(models_dir, "aquifer_risk_classifier.joblib")
    encoder_path = os.path.join(models_dir, "label_encoder.joblib")

    joblib.dump(clf, model_path)
    joblib.dump(label_encoder, encoder_path)

    print("\n" + "-" * 60)
    print(f"✅ Trained model saved to: {model_path}")
    print(f"✅ Label encoder saved to: {encoder_path}")
    print("-" * 60)


if __name__ == "__main__":
    train_risk_classifier()