# Study Guide: Days 6 to 8 (AI / Machine Learning Deep-Dive)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 5 at a Glance
- **Days 1–3**: Built the project skeleton, database models with compound indexing (`idx_station_timestamp`), and simulated 3 years (5,480 rows) of hydrological data across 5 regional monitoring stations.
- **Days 4–5**: Engineered time-series features (lags, rolling averages, drawdown rate) and trained a **98.85% accurate** Random Forest Classifier for aquifer health classification.

---

## 📚 Deep-Dive: Days 6, 7, and 8

---

## 1. Day 6: Time-Series Forecasting with XGBoost Regressor

### 1.1. Classification vs. Regression in Hydrology
- **Classification (Day 5)**: Predicts a *category* ($\text{Safe}, \text{Semi-Critical}, \text{Critical}$).
- **Regression (Day 6)**: Predicts a *continuous number* (e.g., will water level be $29.86\text{ mbgl}$ in 7 days?).

### 1.2. The Golden Rule of Time-Series: Chronological Splitting

> [!CAUTION]
> **Look-Ahead Data Leakage (Top Interview Question):**
> If you use standard `train_test_split(shuffle=True)` on time-series data, the model will train on data from November to predict data from October. The model "cheats" by looking into the future!
> 
> In production, time only moves forward. Therefore, we split **chronologically by date**:
> - **Train Set (Past 80%)**: January 1, 2023 $\rightarrow$ May 26, 2025 (4,148 samples)
> - **Test Set (Future 20%)**: May 27, 2025 $\rightarrow$ December 31, 2025 (1,038 samples)

### 1.3. Evaluation Metrics Explained

```python
mae = mean_absolute_error(y_test, y_pred)
rmse = root_mean_squared_error(y_test, y_pred)
r2 = r2_score(y_test, y_pred)
```

1. **$R^2$ Score ($96.90\%$)**: 
   - Measures what percentage of variance in water levels the model explains. A score of $96.9\%$ on completely unseen future data indicates exceptional generalization.
2. **Mean Absolute Error (MAE = $0.545\text{ m}$)**:
   - On average, the model's 7-day prediction is off by only **$54.5\text{ centimeters}$**! For subterranean aquifers tens of meters deep, half a meter error over a week is production-grade.
3. **Root Mean Squared Error (RMSE = $1.419\text{ m}$)**:
   - Penalizes large outlier errors more heavily than MAE.

### 1.4. Key Code Explanation: `train_forecaster.py`

```python
# XGBoost Hyperparameters:
model = XGBRegressor(
    n_estimators=150,     # 150 sequential gradient-boosted trees
    learning_rate=0.05,   # Conservative shrinkage rate to prevent overfitting
    max_depth=5,          # Maximum tree depth
    subsample=0.8,        # Randomly samples 80% of rows per tree to reduce variance
    colsample_bytree=0.8, # Randomly samples 80% of features per tree
    random_state=42,
)
```

---

## 2. Day 7: Telemetry Sensor Anomaly Detection with Isolation Forest

### 2.1. Why Unsupervised Anomaly Detection?
In IoT sensor networks (DWLR borewells), 98% of incoming readings are healthy. True hardware failures (broken transducers, snagged wires, silt blockages, battery drain) are rare (~2%) and unpredictable. 
- You cannot easily build a supervised classifier because you don't have thousands of labeled examples of every possible hardware breakdown.
- **Solution**: **Isolation Forest** (Unsupervised Learning).

### 2.2. How Isolation Forest Works
Imagine a scatter plot of normal sensor data. Most points form a dense cluster:
1. Isolation Forest builds an ensemble of random isolation trees.
2. At each node, it picks a random feature and a random split value between min and max.
3. **Normal points** inside the dense cluster require **many random cuts** to be isolated.
4. **Anomalies** (far away from normal) get **isolated in very few cuts**!

$$\text{Shorter path length in tree} \implies \text{High probability of being an Anomaly!}$$

### 2.3. Contamination Rate
```python
iso_forest = IsolationForest(
    n_estimators=150,
    contamination=0.02,  # We tell the model to expect ~2% anomalies in the data
    random_state=42
)
```

### 2.4. Live Sensor Scenario Verification
From your test run:
- **Normal Telemetry** ($14.5\text{m}$, $12.55\text{V}$, $25.4^\circ\text{C}$): Flagged **`NORMAL`** ✅
- **Dead Solar Battery** ($3.10\text{V}$): Flagged **`ANOMALY DETECTED`** ⚠️
- **Silt Blockage / Snagged Wire** ($+15.2\text{m}$ sudden jump): Flagged **`ANOMALY DETECTED`** ⚠️

---

## 3. Day 8: Unified ML Inference Service (`GroundwaterMLEngine`)

### 3.1. Architectural Role in Production
Instead of cluttering web routes with `joblib.load()` or complex numpy arrays, we created a single **Inference Engine class** (`ml_engine/src/predict.py`).

```
                    [ Incoming Raw Telemetry JSON ]
                                  │
                                  ▼
                    ┌───────────────────────────┐
                    │   GroundwaterMLEngine     │
                    └─────────────┬─────────────┘
                                  │
         ┌────────────────────────┼────────────────────────┐
         ▼                        ▼                        ▼
[ Step 1: Anomaly ]      [ Step 2: Health ]       [ Step 3: Forecast ]
Isolation Forest         Random Forest            XGBoost Regressor
Output: is_anomaly       Output: Safe/Critical    Output: 7-day depth
         │                        │                        │
         └────────────────────────┼────────────────────────┘
                                  │
                                  ▼
                  [ Unified Comprehensive JSON ]
```

### 3.2. In-Memory Model Caching
When the server starts up, `__init__` loads all 3 `.joblib` files into memory once:
```python
class GroundwaterMLEngine:
    def __init__(self, models_dir=None):
        self.classifier = joblib.load(self.classifier_path)
        self.label_encoder = joblib.load(self.encoder_path)
        self.forecaster = joblib.load(self.forecaster_path)
        self.anomaly_detector = joblib.load(self.anomaly_path)
```
- **Why this matters**: Reading models from disk on every HTTP request takes 200–500ms. Keeping them in RAM makes each inference call take **less than 2 milliseconds**!

### 3.3. Complete Evaluation Payload Output
When you ran Day 8 for Jaipur station (`DWLR-RJ-003`), the engine returned:
```json
{
  "station_id": "DWLR-RJ-003",
  "water_level_mbgl": 29.85,
  "anomaly_evaluation": {
    "is_anomaly": false,
    "anomaly_reason": null
  },
  "health_evaluation": {
    "health_status": "Critical",
    "confidence_pct": 100.0,
    "class_probabilities": {
      "Critical": 100.0,
      "Safe": 0.0,
      "Semi-Critical": 0.0
    }
  },
  "forecast_evaluation": {
    "forecast_horizon_days": 7,
    "current_water_level_mbgl": 29.85,
    "predicted_water_level_mbgl": 29.86,
    "projected_change_meters": 0.01,
    "projected_trend": "Stable"
  }
}
```

---

## 4. Technical Interview Questions (Days 6 to 8)

**Q1: Why did you use XGBoost for time-series forecasting instead of an LSTM / Recurrent Neural Network?**
> *Answer*: For tabular time-series with rich engineered features (moving averages, lags, calendar dynamics, and rainfall), Gradient Boosted Decision Trees (XGBoost) frequently outperform or match Deep Learning LSTMs while requiring 10x less compute, training in seconds, and offering direct feature importance interpretability.

**Q2: What is the risk of data leakage in time-series forecasting, and how did you prevent it?**
> *Answer*: Data leakage occurs if future information contaminates the training set (e.g. shuffling dates randomly). I prevented this by enforcing a strictly chronological split at May 27, 2025. The model only trained on past data (2023 to early 2025) and was evaluated exclusively on future unseen data.

**Q3: How does your system handle incoming telemetry that contains a hardware fault?**
> *Answer*: The unified inference engine runs the reading through an unsupervised Isolation Forest first. If flagged as an anomaly (e.g., sudden impossible depth drop or dead solar battery), the system logs an audit alert and prevents the contaminated data point from poisoning future model retraining sets.
