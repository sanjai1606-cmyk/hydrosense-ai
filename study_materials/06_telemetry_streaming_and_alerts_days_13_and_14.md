# Study Guide: Days 13 & 14 (IoT Telemetry Streaming & Incident Alerting)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 12 at a Glance
- **Days 1–8**: Built the data foundation, 3-year hydrological simulation, and 3 ML models (Aquifer Classifier 98.85%, 7-day Forecaster 96.90% $R^2$, and Sensor Anomaly Detector).
- **Days 9–12**: Completed production FastAPI backend with modular routers (`stations`, `telemetry`, `analytics`), pre-shared API key security, and `slowapi` rate limiting.

---

## 📚 Deep-Dive: Days 13 and 14 (Phase 4: Streaming & Alerts)

---

## 1. Day 13: IoT Telemetry Streaming Daemon (`telemetry_daemon.py`)

### 1.1. Why Simulate IoT Hardware?
In physical installations, DWLR hardware in remote borewells wakes up periodically, takes pressure measurements, and pushes HTTP/MQTT packets over 4G/GSM.
- [`automation/telemetry_daemon.py`](file:///s:/my%20Project/automation/telemetry_daemon.py) acts as the **virtual digital twin** of 5 field stations across India (Karnataka, Maharashtra, Rajasthan, Punjab, and Tamil Nadu).

### 1.2. Hydrological Random Walk & Battery Simulation
Rather than sending static dummy data, the daemon models physical reality:
```python
# 1. Subtle natural groundwater fluctuation (+/- 0.04m to 0.05m per pulse)
state["depth"] = round(max(1.0, state["depth"] + random.uniform(-0.04, 0.05)), 2)

# 2. Solar battery cycle (12.3V to 12.7V in normal conditions)
battery = round(random.uniform(12.3, 12.7), 2)
```

### 1.3. Realistic Anomaly Injection (~8% chance)
To test automated alerting in real time:
- **`LOW_BATTERY`**: Drops battery voltage to $3.20\text{V}$ (simulating a dirty or broken solar panel).
- **`SUDDEN_DRAWDOWN`**: Adds $+10\text{m}$ to $+15\text{m}$ to depth (simulating silt fouling or sensor wire slippage).

### 1.4. Dual Operational Modes
1. **Burst Mode (`--burst 1`)**: Sends 1 batch of readings across all 5 stations and terminates (ideal for automated CI/CD and testing).
2. **Continuous Streaming Mode (`--interval 5`)**: Loops indefinitely every 5 seconds, streaming live telemetry directly into your database and ML engine!

---

## 2. Day 14: Automated Alerting & Incident Management API (`alerts.py`)

### 2.1. Threshold Breach Detection
When `/api/telemetry/ingest` receives a reading:
- If `status in ["Critical", "Over-Exploited"]`: An alert is automatically created with category `DEPLETION`.
- If `is_anomaly == True`: An alert is automatically created with category `ANOMALY`.

### 2.2. The Alerts API Endpoints
1. **`GET /api/alerts/?is_resolved=false`**: Lists all active incidents that require operator attention.
2. **`GET /api/alerts/summary`**: Returns quick counters (`unresolved_alerts`, `critical_alerts`, `warning_alerts`) to drive notification badge counters in the UI.
3. **`PATCH /api/alerts/{id}/resolve`**: Allows an engineer to acknowledge and resolve an alert:
   ```python
   alert.is_resolved = True
   alert.resolved_at = datetime.now(timezone.utc)
   ```

---

## 3. Technical Interview Questions (Days 13 & 14)

**Q1: How did you test your system without physical access to real DWLR sensor hardware?**
> *Answer*: I built an IoT telemetry streaming daemon in Python that models physical sensor behavior—including natural random-walk depth fluctuations, solar battery cycles, and intermittent hardware faults. It packages telemetry into authenticated JSON payloads and pushes them over HTTPS to the backend ingestion endpoint.

**Q2: How does your system manage notification storms when a borewell remains in Critical status?**
> *Answer*: In production, repeated readings from an already-flagged station can flood operators. We structure alerts with an `is_resolved` state and severity tags. Future extensions can enforce a deduplication window (e.g. only 1 active alert per station every 24 hours unless severity escalates).

**Q3: Why is an alert resolution endpoint (`PATCH /api/alerts/{id}/resolve`) necessary in an IoT monitoring platform?**
> *Answer*: It turns a passive logging system into an actionable incident management workflow. When hydrologists or field technicians inspect a flagged borewell, they can acknowledge and resolve the incident, updating the dashboard audit trail in real time.
