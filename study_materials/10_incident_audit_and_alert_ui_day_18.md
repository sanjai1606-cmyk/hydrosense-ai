# Study Guide: Day 18 (Incident Audit & Real-Time Alert Resolution UI)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 17 at a Glance
- **Days 1–8**: Built the data foundation, 3-year hydrological simulation, and 3 ML models.
- **Days 9–14**: Completed production FastAPI backend, rate limiting, and the IoT telemetry streaming daemon.
- **Days 15–17**: Scaffolded React 18 + Vite dashboard, built the interactive Leaflet GIS observation grid, and integrated the Recharts 7-day XGBoost forecasting curve.

---

## 📚 Deep-Dive: Day 18 (Phase 5: Interactive Web Dashboard Finale)

---

## 1. The Incident Response Workflow in IoT Applications

In critical infrastructure monitoring (such as national groundwater security), an alarm without an incident management workflow is useless. 

When a borewell exceeds critical thresholds or a pressure transducer malfunctions:
1. **Detection (Backend)**: The automated ML pipeline flags `status == "Critical"` or `is_anomaly == True` and inserts a record into `alert_logs`.
2. **Notification (Dashboard)**: The frontend badge updates, showing an amber warning pulse.
3. **Investigation (Operator)**: The engineer reviews the audit feed, checks the station GPS location and recent depth trajectory.
4. **Resolution (Action)**: The engineer marks the incident as resolved (`PATCH /api/alerts/{id}/resolve`), recording the exact resolution timestamp in the database audit log.

---

## 2. Multi-State Filtering & Dynamic Styling (`AlertsView.jsx`)

[`AlertsView.jsx`](file:///s:/my%20Project/frontend/src/components/AlertsView.jsx) implements a responsive incident management table:

### 2.1. Dynamic Severity Badges
- **`CRITICAL` (Red)**: Severe groundwater drawdown approaching aquifer exhaustion.
- **`WARNING` (Amber)**: Semi-critical rate of decline or moderate sensor drift.
- **`ANOMALY` (Purple)**: Hardware malfunction (solar battery voltage $< 4.0\text{V}$ or abrupt transducer jump $> 10\text{m}$).

### 2.2. Optimistic State Updates
When an operator clicks **"Mark Resolved"**:
```javascript
const handleResolveAlert = async (alertId) => {
  setResolvingId(alertId);
  const res = await axios.patch(`/api/alerts/${alertId}/resolve`);
  
  // Instant UI state update without reloading the entire page
  setAlerts((prev) =>
    prev.map((a) => (a.id === alertId ? { ...a, is_resolved: true, resolved_at: res.data.resolved_at } : a))
  );

  // Trigger parent KPI counter refresh
  if (onAlertResolved) onAlertResolved();
};
```
- **Why this matters**: Avoids full-page refreshes. The button transforms smoothly from an active pulse into a calm green *"Resolved"* badge.

---

## 3. Bidirectional State Synchronization

When an alert is marked as resolved in `AlertsView`:
1. It calls the callback `onAlertResolved()`.
2. `App.jsx` re-runs `fetchOverview()`.
3. The top navbar and the **Active Incidents** KPI card at the top of the dashboard immediately decrement in real-time!

---

## 4. Technical Interview Questions (Day 18)

**Q1: How does your frontend manage incident resolution state?**
> *Answer*: When the operator clicks "Mark Resolved", the component issues a `PATCH` request to `/api/alerts/{id}/resolve`. Upon a `200 OK` response, it updates the local state immutably via React's `setAlerts` function, changing the incident status to resolved while triggering a callback to refresh system-wide KPI summary counters.

**Q2: How would you scale this audit feed for thousands of concurrent IoT sensors?**
> *Answer*: Currently, the feed supports server-side pagination and severity filtering (`limit=100`, `is_resolved=false`). For higher throughput across thousands of sensors, I would integrate WebSockets (`ws://`) or Server-Sent Events (SSE) to push incoming alerts to the browser in real time without periodic polling.
