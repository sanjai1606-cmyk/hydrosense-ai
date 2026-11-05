# Comprehensive Study Guide: Days 1 to 5
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 🧭 Milestone Summary: What We Have Built So Far

| Day | Module / Focus | Key Accomplishment | Files Involved |
| :--- | :--- | :--- | :--- |
| **Day 1** | Foundation & Environment | Isolated `.venv`, Git repo, `.env` security, FastAPI app with CORS | `backend/app/main.py`, `.env.example`, `.gitignore` |
| **Day 2** | Database & Schemas | SQLAlchemy 2.0 models, Pydantic bounds validation, compound indexing, 5 seeded stations | `backend/app/models/`, `backend/app/schemas/`, `backend/app/core/` |
| **Day 3** | Synthetic Hydrological Data | 3-year (5,480 rows) DWLR dataset with monsoon recharge, drawdown, and sensor faults | `ml_engine/src/dataset_generator.py`, `groundwater.db` |
| **Day 4** | EDA & Feature Engineering | Time-series lags ($t-1, t-7, t-14$), rolling windows (7d, 30d), drawdown velocity | `ml_engine/src/eda_and_features.py`, `dwlr_features.csv` |
| **Day 5** | AI/ML Risk Classification | **98.85% accurate** Random Forest Classifier for aquifer health evaluation | `ml_engine/src/train_classifier.py`, `saved_models/*.joblib` |

---

## 1. Domain Foundations: What is DWLR & Groundwater Physics?

### 1.1. What is a DWLR?
A **Digital Water Level Recorder (DWLR)** is an automated telemetric sensor unit installed in observation borewells. It consists of:
1. **Piezoresistive / Hydrostatic Pressure Transducer**: Submerged deep into the water column. It measures the water pressure above it and computes water depth.
2. **Telemetry Node (GSM / GPRS / 4G)**: Automatically transmits timestamped measurements to a central server.
3. **Ancillary Sensors**: Battery voltage monitor (solar-charged lithium system), water temperature sensor, and tipping-bucket rain gauge.

### 1.2. Key Unit: `mbgl` (Meters Below Ground Level)
$$\text{mbgl} = \text{Meters Below Ground Level}$$

> [!IMPORTANT]
> **The Golden Rule of Groundwater Depth:**
> - **Lower `mbgl` (e.g. $2.5\text{ mbgl}$)** $\rightarrow$ Water is near the ground surface $\rightarrow$ **Healthy / Recharged Aquifer**.
> - **Higher `mbgl` (e.g. $35.0\text{ mbgl}$)** $\rightarrow$ You must drill 35 meters down $\rightarrow$ **Depleted / Depleted Aquifer**.

### 1.3. Central Ground Water Board (CGWB) Health Categorization
- **Safe**: Seasonal extraction is within natural replenishable recharge limits.
- **Semi-Critical**: Noticeable progressive decline over 5–10 years.
- **Critical**: Water level is significantly depleted, approaching aquifer exhaustion.
- **Over-Exploited**: Extraction exceeds annual recharge; emergency conservation needed.

---

## 2. Day 1 Deep-Dive: Environment & FastAPI Foundation

### 2.1. Why Use a Virtual Environment (`.venv`)?
A Python virtual environment is an isolated sandbox for project dependencies:
- **Prevents library collisions**: Keeps our specific versions of `fastapi` and `scikit-learn` independent from global Python libraries.
- Command used:
  ```powershell
  python -m venv .venv
  ```

### 2.2. Secrets Protection (`.env`, `.env.example`, `.gitignore`)
- **`.env`**: Stores sensitive database connection strings, JWT secret keys, and station API keys. **Never committed to Git**.
- **`.env.example`**: Committed to Git with dummy placeholder values so team members know which variables are required.
- **`.gitignore`**: Blocks `.venv/`, `.env`, `*.db`, and `*.joblib` from being accidentally published to GitHub.

### 2.3. FastAPI Server Entrypoint (`backend/app/main.py`)
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(
    title="Real-Time Groundwater Resource Evaluation API",
    version="1.0.0"
)

# CORS: Allows frontend (React at http://localhost:5173) to call our backend API
allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
origins = [origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 3. Day 2 Deep-Dive: Relational Modeling & Validation Boundaries

### 3.1. SQLAlchemy (ORM) vs. Pydantic: The Core Difference

```
   [ Client / Browser / IoT Device ]
                  │
                  ▼ (Raw JSON Payload)
   [ Pydantic Schema (Validation Gate) ]
     - Rejects negative depth
     - Validates battery range (2.5V - 15V)
     - Blocks corrupt timestamps (>24h in future)
                  │ (If Valid)
                  ▼
   [ SQLAlchemy Model (ORM Database Layer) ]
     - Maps Python class to SQLite/PostgreSQL tables
     - Enforces Foreign Keys & Indexes
                  │
                  ▼
   [ SQLite: groundwater.db ]
```

### 3.2. Why We Used a Compound Index `(station_id, timestamp)`
```python
__table_args__ = (
    Index("idx_station_timestamp", "station_id", "timestamp"),
)
```
- In time-series applications, the most frequent query is: *"Give me the last 30 days of readings for Station X"*.
- Without an index, the database must scan every single row ($O(N)$ time).
- With a compound B-tree index, the database directly seeks to the station and time range in $O(\log N)$ time.

---

## 4. Day 3 Deep-Dive: Hydrological Synthetic Dataset Generation

In [`ml_engine/src/dataset_generator.py`](file:///s:/my%20Project/ml_engine/src/dataset_generator.py), we modeled real-world physical dynamics across 5 Indian stations over 3 years (2023–2025 = 5,480 rows):

### 4.1. The Hydrological Equation We Modeled
$$\text{Water Level}(t) = \text{Base Depth} + (\text{Trend} \times t) + \text{Seasonal Oscillation} - \text{Rainfall Recharge} + \epsilon$$

Where:
1. **Seasonal Oscillation**: Modeled using a sine wave $\sin\left(\frac{t - 50}{365} \times 2\pi\right)$, peaking in summer (May = highest depletion/depth) and bottoming post-monsoon (October = maximum recharge).
2. **Rainfall Recharge**: Multiplied by a negative coefficient ($-0.035 \times \text{precipitation\_mm}$).
3. **Anomalies Injected (~2%)**:
   - `SPIKE_DROP`: Sudden impossible water surge (>8m drop in 24hr due to sensor slack).
   - `SUDDEN_DRAWDOWN`: Abrupt jump of +15m (sensor fouling or silt blockage).
   - `LOW_BATTERY`: Drop below $3.5\text{V}$ (dead solar battery).
   - `SENSOR_STUCK`: Zero variance readings.

---

## 5. Day 4 Deep-Dive: Exploratory Data Analysis & Feature Engineering

Raw time-series data $(t, \text{depth})$ cannot easily teach an ML model about trends. In [`ml_engine/src/eda_and_features.py`](file:///s:/my%20Project/ml_engine/src/eda_and_features.py), we engineered 5 categories of features:

```
[ Raw Water Level (mbgl) ]
        ├── Lag Features:           water_level_lag_1, lag_7, lag_14
        ├── Moving Averages:        water_level_roll_mean_7, roll_mean_30
        ├── Volatility:             water_level_roll_std_7
        ├── Drawdown Velocity:      drawdown_rate_1d, drawdown_rate_7d
        ├── Cumulative Rainfall:    rain_roll_sum_7
        └── Calendar Features:      month, quarter, is_monsoon
```

### 5.1. Interpreting Your Correlation Results
When you ran Day 4, the terminal printed:
- **`water_level_roll_mean_7 = 0.9849`**: The 7-day rolling mean has a 98.5% correlation with water level, meaning short-term water table movement is smooth and highly predictable.
- **`rain_roll_sum_7 = -0.0689` (Negative)**: 
  > *Interview Question*: *"Why is rainfall negatively correlated with water level in your dataset?"*
  > *Answer*: Because water level is measured in `mbgl` (depth below ground). When it rains, the water table rises towards the surface, so the numerical depth `mbgl` decreases! A negative correlation proves physical validity.

---

## 6. Day 5 Deep-Dive: Aquifer Risk Classifier (Random Forest)

In [`ml_engine/src/train_classifier.py`](file:///s:/my%20Project/ml_engine/src/train_classifier.py), we trained an ensemble **Random Forest Classifier** to evaluate aquifer health.

### 6.1. Why Random Forest?
1. **Non-Linear Decision Boundaries**: Groundwater risk thresholds are non-linear step functions defined by CGWB. Decision trees partition these spaces naturally.
2. **Immunity to Feature Scaling**: Decision trees do not require MinMax or Standard scaling, preserving physical units (meters, mm, volts).
3. **Robustness to Overfitting**: By aggregating 100 decorrelated decision trees, Random Forest significantly reduces variance compared to a single decision tree.

### 6.2. Handling Class Imbalance
In our dataset, `Safe` aquifers are rare (~2.8%) while `Critical` and `Semi-Critical` represent ~96%.
- We used:
  ```python
  RandomForestClassifier(class_weight="balanced")
  ```
- **How it works**: It automatically assigns higher loss penalties to errors on the minority class (`Safe`), preventing the model from ignoring rare events.

### 6.3. Your Model Performance Metrics
From your execution run:
- **Overall Accuracy**: **98.85%**
- **Critical Class Recall**: **1.00 (100%)**
  - Out of 463 critical samples in the test set, 462 were classified correctly!
- **Confusion Matrix Analysis**:
  $$\begin{bmatrix}
  462 & 0 & 1 \\
  0 & 20 & 7 \\
  4 & 0 & 550
  \end{bmatrix}$$
  - Row 1 (Critical): 462 predicted correctly, only 1 confused with Semi-Critical.
  - Row 2 (Safe): 20 predicted correctly, 7 confused with Semi-Critical.
  - Row 3 (Semi-Critical): 550 predicted correctly, only 4 confused with Critical.

### 6.4. Feature Importance Breakdown
Your trained model revealed the exact weights driving its decisions:

```
  water_level_roll_mean_30  ████████████████████ 28.05%
  water_level_mbgl          ███████████████████  27.93%
  water_level_roll_mean_7   ████████████████     23.17%
  month                     ███████              9.78%
  drawdown_rate_1d          ███                  4.15%
  drawdown_rate_7d          ██                   3.46%
  rain_roll_sum_7           ██                   2.81%
  is_monsoon                ▏                    0.64%
```

The 30-day moving average and current depth account for **56%** of the decision, reflecting long-term aquifer stability.

---

## 7. Beginner Glossary & Technical Interview Prep

| Term | Simple Definition | Why It Matters In This Project |
| :--- | :--- | :--- |
| **DWLR** | Digital Water Level Recorder | IoT sensor submerged in borewells transmitting telemetry over cellular networks. |
| **mbgl** | Meters Below Ground Level | Hydrology metric. Higher mbgl = deeper/depleted water table. |
| **ORM** | Object-Relational Mapper | Code that translates Python classes into SQL database tables without writing raw SQL strings. |
| **Lag Feature** | Previous time steps ($t-1, t-7$) | Teaches ML models what happened in the past to predict future trends. |
| **Rolling Window** | Moving average over a window of $N$ days | Smooths sensor jitter and captures medium-to-long term trends. |
| **Stratified Split** | Train/test split preserving class percentages | Ensures the rare `Safe` class is equally represented in both train and test sets. |
| **Confusion Matrix** | Table comparing True vs. Predicted classes | Identifies which classes the model confuses with each other. |
| **Recall** | $\frac{TP}{TP + FN}$ | Measures ability to find all positive instances. Crucial for catching 100% of "Critical" aquifers. |

---

### 🎯 Top 3 Interview Questions Based on Days 1 to 5

**Q1: Why did you clean anomalies from the dataset before training your classification model?**
> *Answer*: Sensor telemetry often contains glitches such as sudden voltage drops or snagged transducer wires. If trained on anomalous data, the model would learn corrupted patterns as normal physical behavior. Filtering anomalies ensures the classification model learns true groundwater depletion dynamics.

**Q2: What is the difference between classification and forecasting in this project?**
> *Answer*:
> - **Classification (Day 5)**: Evaluates the **current health state** into categorical stages (`Safe`, `Semi-Critical`, `Critical`).
> - **Forecasting (Day 6)**: Predicts the **future continuous numerical depth** (e.g., will water level be $18.4\text{ mbgl}$ in 30 days?).

**Q3: Why save both the model and the `LabelEncoder` using `joblib`?**
> *Answer*: Scikit-Learn models work with integers ($0, 1, 2$), but the frontend dashboard needs readable strings (`"Critical"`, `"Safe"`). Saving the `LabelEncoder` ensures the FastAPI backend can map the predicted integers back to human-readable strings consistently in production.
