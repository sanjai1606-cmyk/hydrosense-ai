import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  LineChart as ChartIcon,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export default function ForecastView({ selectedStationId, onBackToMap }) {
  const [stations, setStations] = useState([]);
  const [currentStationId, setCurrentStationId] = useState(selectedStationId || 'DWLR-KA-001');
  const [historyData, setHistoryData] = useState([]);
  const [forecastData, setForecastData] = useState(null);
  const [chartPoints, setChartPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [forecasting, setForecasting] = useState(false);
  const [error, setError] = useState(null);

  // 1. Fetch available stations list for dropdown selector
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const res = await axios.get('/api/stations/');
        setStations(res.data);
      } catch (err) {
        console.error('Failed to load stations', err);
      }
    };
    fetchStations();
  }, []);

  // Sync if prop changes
  useEffect(() => {
    if (selectedStationId) {
      setCurrentStationId(selectedStationId);
    }
  }, [selectedStationId]);

  // 2. Fetch history and run forecast when currentStationId changes
  useEffect(() => {
    const loadStationData = async () => {
      if (!currentStationId) return;
      try {
        setLoading(true);
        setError(null);

        // Fetch 90-day historical time-series
        const histRes = await axios.get(`/api/stations/${currentStationId}/history?days=90`);
        const readings = histRes.data.readings || [];
        setHistoryData(readings);

        // Trigger on-demand XGBoost forecast
        setForecasting(true);
        const forecastRes = await axios.post(`/api/stations/${currentStationId}/forecast`);
        const fcast = forecastRes.data;
        setForecastData(fcast);

        // Merge historical points with future forecast projection
        mergeChartData(readings, fcast);
      } catch (err) {
        console.error('Failed to load time-series or forecast', err);
        setError('Failed to generate forecast for this station. Ensure readings exist.');
      } finally {
        setLoading(false);
        setForecasting(false);
      }
    };

    loadStationData();
  }, [currentStationId]);

  const mergeChartData = (readings, fcast) => {
    // Format historical points
    const points = readings.map((r) => {
      const d = new Date(r.timestamp);
      return {
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        timestamp: r.timestamp,
        actualDepth: r.water_level_mbgl,
        forecastDepth: null,
        isForecast: false,
      };
    });

    if (points.length > 0 && fcast && fcast.forecast) {
      // Connect the last historical point to the forecast line
      const lastPoint = points[points.length - 1];
      lastPoint.forecastDepth = lastPoint.actualDepth;

      // Project 7 days forward
      const lastDate = new Date(lastPoint.timestamp);
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + 7);

      points.push({
        date: `${futureDate.getMonth() + 1}/${futureDate.getDate()} (Pred)`,
        timestamp: futureDate.toISOString(),
        actualDepth: null,
        forecastDepth: fcast.forecast.predicted_water_level_mbgl,
        isForecast: true,
      });
    }

    setChartPoints(points);
  };

  const selectedStationObj = stations.find((s) => s.id === currentStationId);

  return (
    <div className="space-y-6">
      {/* Top Header & Station Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-4 rounded-xl border border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <span>AI Time-Series Forecasting & Depletion Trends</span>
          </h2>
          <p className="text-xs text-slate-400">
            Historical DWLR depth trajectory combined with 7-day XGBoost regression models
          </p>
        </div>

        {/* Station Dropdown Selector */}
        <div className="flex items-center space-x-3">
          <label className="text-xs text-slate-400 font-semibold">Select Borewell:</label>
          <select
            value={currentStationId}
            onChange={(e) => setCurrentStationId(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Forecast Metric Cards */}
      {forecastData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Card 1: Current Depth */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              Current Depth
            </span>
            <div className="text-2xl font-black text-white">
              {forecastData.current_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-slate-400">mbgl</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Groundwater table level</p>
          </div>

          {/* Card 2: 7-Day Forecast Depth */}
          <div className="bg-slate-900/60 border border-cyan-500/30 rounded-xl p-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-cyan-500/10 rounded-bl-full pointer-events-none"></div>
            <span className="text-xs text-cyan-400 font-semibold uppercase tracking-wider block mb-1">
              7-Day Projected Depth
            </span>
            <div className="text-2xl font-black text-cyan-300">
              {forecastData.forecast.predicted_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-cyan-500">mbgl</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">XGBoost regression output</p>
          </div>

          {/* Card 3: Projected Change */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              Projected Change
            </span>
            <div
              className={`text-2xl font-black flex items-center space-x-1 ${
                forecastData.forecast.projected_change_meters > 0
                  ? 'text-red-400'
                  : forecastData.forecast.projected_change_meters < 0
                  ? 'text-emerald-400'
                  : 'text-slate-300'
              }`}
            >
              <span>{forecastData.forecast.projected_change_meters > 0 ? '+' : ''}{forecastData.forecast.projected_change_meters} m</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {forecastData.forecast.projected_change_meters > 0 ? 'Water table dropping deeper' : 'Aquifer recharging'}
            </p>
          </div>

          {/* Card 4: Trend Status */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              Trend Horizon
            </span>
            <div className="flex items-center space-x-2 mt-1">
              {forecastData.forecast.projected_change_meters > 0.15 ? (
                <div className="flex items-center space-x-1.5 text-red-400 text-sm font-bold bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/20">
                  <TrendingDown className="h-4 w-4" />
                  <span>Depleting</span>
                </div>
              ) : forecastData.forecast.projected_change_meters < -0.15 ? (
                <div className="flex items-center space-x-1.5 text-emerald-400 text-sm font-bold bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                  <TrendingUp className="h-4 w-4" />
                  <span>Recharging</span>
                </div>
              ) : (
                <div className="flex items-center space-x-1.5 text-slate-300 text-sm font-bold bg-slate-800 px-2.5 py-1 rounded-lg">
                  <Minus className="h-4 w-4" />
                  <span>Stable</span>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-2">7-Day outlook</p>
          </div>
        </div>
      )}

      {/* Main Chart Container */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 shadow-2xl relative">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <ChartIcon className="h-4 w-4 text-cyan-400" />
              <span>
                Water Depth Trajectory (Past 90 Days + 7-Day AI Projection)
              </span>
            </h3>
            <span className="text-xs text-slate-400">
              * Note: Higher mbgl indicates a deeper, more depleted water table.
            </span>
          </div>

          {/* ML Features Info Pill */}
          {forecastData && (
            <div className="hidden lg:flex items-center space-x-3 text-xs bg-slate-950/80 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400">Model Features:</span>
              <span className="text-slate-300">7d Avg: <strong className="text-cyan-400">{forecastData.features_used.roll_mean_7}m</strong></span>
              <span className="text-slate-300">30d Avg: <strong className="text-cyan-400">{forecastData.features_used.roll_mean_30}m</strong></span>
              <span className="text-slate-300">Rate: <strong className="text-cyan-400">{forecastData.features_used.drawdown_rate_1d}m/d</strong></span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-80 flex items-center justify-center text-cyan-400 text-sm animate-pulse">
            Loading time-series data and running XGBoost model...
          </div>
        ) : error ? (
          <div className="h-80 flex flex-col items-center justify-center text-red-400 text-sm space-y-2">
            <AlertCircle className="h-8 w-8" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  tick={{ fontSize: 11 }}
                  tickLine={{ stroke: '#334155' }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11 }}
                  tickLine={{ stroke: '#334155' }}
                  unit="m"
                  domain={['dataMin - 2', 'dataMax + 2']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                  }}
                  formatter={(val, name) => [
                    `${val} mbgl`,
                    name === 'actualDepth' ? 'Historical Water Depth' : 'AI Projected Depth',
                  ]}
                />
                <Legend
                  verticalAlign="top"
                  height={36}
                  wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
                />

                {/* Historical Observed Readings (Cyan Solid Line) */}
                <Line
                  type="monotone"
                  dataKey="actualDepth"
                  name="Historical Depth (mbgl)"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  dot={{ r: 2, fill: '#06b6d4' }}
                  activeDot={{ r: 5 }}
                />

                {/* AI 7-Day Forecast Projection (Dashed Amber Line) */}
                <Line
                  type="monotone"
                  dataKey="forecastDepth"
                  name="7-Day AI Forecast"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  strokeDasharray="5 5"
                  dot={{ r: 4, fill: '#f59e0b' }}
                />

                {/* Safe Threshold Line */}
                {selectedStationObj && (
                  <ReferenceLine
                    y={selectedStationObj.safe_threshold_mbgl}
                    label={{
                      value: `Safe Threshold (${selectedStationObj.safe_threshold_mbgl}m)`,
                      fill: '#10b981',
                      fontSize: 10,
                      position: 'insideBottomRight',
                    }}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                  />
                )}

                {/* Critical Threshold Line */}
                {selectedStationObj && (
                  <ReferenceLine
                    y={selectedStationObj.critical_threshold_mbgl}
                    label={{
                      value: `Critical Threshold (${selectedStationObj.critical_threshold_mbgl}m)`,
                      fill: '#ef4444',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
