# Study Guide: Day 17 (Time-Series Visualization & AI Forecasting Curves)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 16 at a Glance
- **Days 1–8**: Built the data foundation, 3-year hydrological simulation, and 3 ML models.
- **Days 9–14**: Completed production FastAPI backend, rate limiting, and the IoT telemetry streaming daemon.
- **Days 15–16**: Scaffolded React 18 + Vite dashboard and built the interactive Leaflet GIS observation grid.

---

## 📚 Deep-Dive: Day 17 (Phase 5: Interactive Web Dashboard)

---

## 1. Why Recharts for Time-Series Visualization?

| Requirement | Why Recharts Fits |
| :--- | :--- |
| **Native React Declarative Syntax** | Components like `<LineChart>`, `<XAxis>`, and `<Tooltip>` follow clean JSX structure. |
| **SVG Vector Precision** | SVG graphs render crisply at all retina resolutions without pixelation. |
| **Responsive Containers** | Automatically recalculates width and height when mobile or desktop viewports resize. |
| **Custom Reference Lines** | Seamlessly draws horizontal hydrological thresholds (Safe vs. Critical bounds). |

---

## 2. The Data Stitching Algorithm (Historical + AI Projection)

> [!IMPORTANT]
> **How to stitch past data to future predictions without gaps:**
> If you plot historical data and forecast data as separate independent lines, there will be an awkward visual gap between the last observed point (today) and the first prediction point (tomorrow).

In [`ForecastView.jsx`](file:///s:/my%20Project/frontend/src/components/ForecastView.jsx):
```javascript
const mergeChartData = (readings, fcast) => {
  // 1. Format past 90 days of actual readings
  const points = readings.map((r) => ({
    date: `${new Date(r.timestamp).getMonth() + 1}/${new Date(r.timestamp).getDate()}`,
    actualDepth: r.water_level_mbgl,
    forecastDepth: null, // No forecast in the past
  }));

  // 2. Stitch the last historical point to start the forecast curve
  const lastPoint = points[points.length - 1];
  lastPoint.forecastDepth = lastPoint.actualDepth;

  // 3. Add the 7-day future point produced by XGBoost
  points.push({
    date: `${futureDate.getMonth() + 1}/${futureDate.getDate()} (Pred)`,
    actualDepth: null, // No observed reading in the future
    forecastDepth: fcast.forecast.predicted_water_level_mbgl,
  });

  return points;
};
```
- **Visual Result**:
  - The historical line is solid Cyan (`#06b6d4`).
  - At the exact point of today's reading, a dashed Amber line (`strokeDasharray="5 5"`) seamlessly extends forward into the future, visualizing the XGBoost model's trajectory!

---

## 3. Hydrological Reference Thresholds

Groundwater charts need regulatory context. A depth reading of $14.5\text{ mbgl}$ means nothing unless the user knows if that aquifer is safe or depleted:
```javascript
<ReferenceLine
  y={selectedStation.safe_threshold_mbgl}
  stroke="#10b981"
  strokeDasharray="4 4"
  label={{ value: "Safe Threshold", fill: "#10b981" }}
/>
<ReferenceLine
  y={selectedStation.critical_threshold_mbgl}
  stroke="#ef4444"
  strokeDasharray="4 4"
  label={{ value: "Critical Threshold", fill: "#ef4444" }}
/>
```
This allows hydrologists to instantly see if the predicted curve crosses the red line into `Critical` status.

---

## 4. Cross-Component State Synchronization

When an operator clicks a monitoring station pin on the **Geospatial Map** (Day 16) and clicks *"View 7-Day AI Forecast"*:
1. The Map component emits the selected station object via `onSelectStation(station)`.
2. `App.jsx` stores `selectedStationForForecast` in root state and switches `activeTab` to `'charts'`.
3. `ForecastView.jsx` automatically loads that station's time-series history and immediately executes `POST /api/stations/{id}/forecast` on the backend without requiring manual dropdown searching!

---

## 5. Technical Interview Questions (Day 17)

**Q1: How did you visualize Machine Learning forecasts alongside historical time-series data in the UI?**
> *Answer*: I used Recharts to render an SVG multi-line chart. I stitched historical sensor readings from `GET /api/stations/{id}/history` with future predictions from `POST /api/stations/{id}/forecast`. Historical data is styled as a solid cyan line, while the 7-day XGBoost forecast connects seamlessly from the latest reading as a dashed amber trajectory.

**Q2: How does the chart provide regulatory context for groundwater depletion?**
> *Answer*: I utilized SVG `<ReferenceLine>` elements plotted at each aquifer's specific CGWB safety and critical depletion thresholds. This allows operators to visually evaluate whether an aquifer is projected to breach critical extraction limits over the coming week.
