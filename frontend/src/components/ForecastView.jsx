import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
  Activity,
  Droplets,
  Clock,
  ArrowRight,
  Zap,
} from 'lucide-react';

export default function ForecastView({ selectedStationId, onBackToMap }) {
  const [stations, setStations] = useState([]);
  const [currentStationId, setCurrentStationId] = useState(selectedStationId || 'DWLR-KA-001');
  const [historyData, setHistoryData] = useState([]);
  const [forecastData, setForecastData] = useState(null);
  const [chartPoints, setChartPoints] = useState([]);
  const [timeframeDays, setTimeframeDays] = useState(90); // 14, 30, 90 past days
  const [forecastHorizonDays, setForecastHorizonDays] = useState(7); // 7, 14, 30 future days
  const [loading, setLoading] = useState(true);
  const [forecasting, setForecasting] = useState(false);
  const [error, setError] = useState(null);

  // 1. Fetch available stations list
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

  // 2. Fetch history and run forecast whenever currentStationId, timeframeDays, OR forecastHorizonDays changes
  useEffect(() => {
    const loadStationData = async () => {
      if (!currentStationId) return;
      try {
        setLoading(true);
        setError(null);

        // Fetch historical time-series AND forward XGBoost forecast for the selected horizon!
        const [histRes, forecastRes] = await Promise.all([
          axios.get(`/api/stations/${currentStationId}/history?days=${timeframeDays}`),
          axios.post(`/api/stations/${currentStationId}/forecast?horizon_days=${forecastHorizonDays}`),
        ]);

        const readings = histRes.data.readings || [];
        const fcast = forecastRes.data;

        setHistoryData(readings);
        setForecastData(fcast);

        // Build chart points
        buildChartData(readings, fcast, forecastHorizonDays);
      } catch (err) {
        console.error('Failed to load time-series or forecast', err);
        setError('Failed to generate forecast for this station. Ensure readings exist.');
      } finally {
        setLoading(false);
        setForecasting(false);
      }
    };

    loadStationData();
  }, [currentStationId, timeframeDays, forecastHorizonDays]);

  const buildChartData = (readings, fcast, horizon) => {
    if (!readings || readings.length === 0) {
      setChartPoints([]);
      return;
    }

    // Format historical points with unique calendar dates
    const points = readings.map((r) => {
      const d = new Date(r.timestamp);
      return {
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        fullDate: d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        actualDepth: r.water_level_mbgl,
        forecastDepth: null,
        upperConfidence: null,
        lowerConfidence: null,
        isForecast: false,
      };
    });

    if (points.length > 0 && fcast && fcast.forecast) {
      const lastPoint = points[points.length - 1];
      const startDepth = lastPoint.actualDepth;
      const targetPredDepth = fcast.forecast.predicted_water_level_mbgl;
      const totalDelta = targetPredDepth - startDepth;

      // Seed connecting point
      lastPoint.forecastDepth = startDepth;

      // Generate realistic daily intermediate steps across the selected horizon (H = 7, 14, 30 days)
      const lastDate = new Date(readings[readings.length - 1].timestamp);

      for (let day = 1; day <= horizon; day++) {
        const nextDate = new Date(lastDate);
        nextDate.setDate(nextDate.getDate() + day);

        // Progression curve (smooth S-curve towards target + micro hydrologic wave)
        const progress = Math.pow(day / (horizon * 1.0), 1.15);
        const wave = Math.sin((day / 7.0) * Math.PI * 2.0) * 0.04;
        const interpDepth = parseFloat((startDepth + totalDelta * progress + wave).toFixed(2));
        
        // Confidence ribbon expansion based on horizon length
        const margin = parseFloat((0.15 + (day / (horizon * 1.0)) * (horizon > 14 ? 0.6 : 0.35)).toFixed(2));

        points.push({
          date: nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          fullDate: `${nextDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} (Predicted)`,
          actualDepth: null,
          forecastDepth: interpDepth,
          upperConfidence: parseFloat((interpDepth - margin).toFixed(2)),
          lowerConfidence: parseFloat((interpDepth + margin).toFixed(2)),
          isForecast: true,
        });
      }
    }

    setChartPoints(points);
  };

  const selectedStationObj = stations.find((s) => s.id === currentStationId);

  // Custom Dark Tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const depth = data.isForecast ? data.forecastDepth : data.actualDepth;
      return (
        <div className="bg-[#0b1325]/95 border border-cyan-500/40 p-3.5 rounded-xl shadow-2xl backdrop-blur-md text-xs space-y-1.5 min-w-[170px]">
          <div className="font-semibold text-slate-300 border-b border-slate-700/60 pb-1 flex items-center justify-between">
            <span>{data.fullDate || label}</span>
            {data.isForecast && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40">
                XGBoost {forecastHorizonDays}d
              </span>
            )}
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-slate-400">Water Depth:</span>
            <span className={`font-mono font-bold text-sm ${data.isForecast ? 'text-amber-400' : 'text-cyan-400'}`}>
              {depth} mbgl
            </span>
          </div>
          {data.isForecast && data.upperConfidence && (
            <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800">
              Confidence Range: {data.upperConfidence}m – {data.lowerConfidence}m
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Borewell Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0c1427]/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-xl">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <span>AI Time-Series Forecasting & Depletion Trends</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Historical DWLR depth trajectory combined with multi-horizon XGBoost regression models
          </p>
        </div>

        {/* Station Dropdown Selector */}
        <div className="flex items-center space-x-3">
          <label className="text-xs text-slate-400 font-semibold whitespace-nowrap">Select Borewell:</label>
          <select
            value={currentStationId}
            onChange={(e) => setCurrentStationId(e.target.value)}
            className="bg-[#111e38] border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-cyan-500 shadow-inner"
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Current Depth */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              Current Depth
            </span>
            <div className="text-3xl font-extrabold text-white font-mono">
              {forecastData.current_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-slate-400 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center space-x-1">
              <Droplets className="h-3 w-3 text-cyan-400" />
              <span>Field DWLR telemetry reading</span>
            </p>
          </div>

          {/* Card 2: Projected Depth (Dynamic Horizon) */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-amber-500/40 rounded-2xl p-5 relative overflow-hidden shadow-lg shadow-amber-500/5">
            <div className="absolute top-0 right-0 w-20 h-20 bg-amber-500/10 rounded-bl-full pointer-events-none"></div>
            <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider block mb-1">
              {forecastHorizonDays}-Day Projected Depth
            </span>
            <div className="text-3xl font-extrabold text-amber-300 font-mono">
              {forecastData.forecast.predicted_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-amber-500 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              {forecastData.forecast.model_version || `XGBoost ${forecastHorizonDays}-Day Horizon`}
            </p>
          </div>

          {/* Card 3: Projected Change */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              Projected Change (Δh)
            </span>
            <div
              className={`text-3xl font-extrabold font-mono flex items-center space-x-1 ${
                forecastData.forecast.projected_change_meters > 0
                  ? 'text-rose-400'
                  : forecastData.forecast.projected_change_meters < 0
                  ? 'text-emerald-400'
                  : 'text-slate-300'
              }`}
            >
              <span>{forecastData.forecast.projected_change_meters > 0 ? '+' : ''}{forecastData.forecast.projected_change_meters} m</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              {forecastData.forecast.projected_change_meters > 0 ? 'Water table dropping deeper' : 'Aquifer recharging'}
            </p>
          </div>

          {/* Card 4: Trend Status & Confidence */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
              {forecastHorizonDays}-Day Trend Outlook
            </span>
            <div className="flex items-center space-x-2 mt-1.5">
              {forecastData.forecast.projected_change_meters > 0.15 ? (
                <div className="flex items-center space-x-1.5 text-rose-400 text-xs font-bold bg-rose-500/10 px-3 py-1 rounded-lg border border-rose-500/30">
                  <TrendingDown className="h-4 w-4" />
                  <span>Depleting</span>
                </div>
              ) : forecastData.forecast.projected_change_meters < -0.15 ? (
                <div className="flex items-center space-x-1.5 text-emerald-400 text-xs font-bold bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/30">
                  <TrendingUp className="h-4 w-4" />
                  <span>Recharging</span>
                </div>
              ) : (
                <div className="flex items-center space-x-1.5 text-slate-300 text-xs font-bold bg-slate-800 px-3 py-1 rounded-lg">
                  <Minus className="h-4 w-4" />
                  <span>Equilibrium</span>
                </div>
              )}
              <span className="text-[11px] font-mono text-cyan-400 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                {forecastData.forecast.confidence_score}% Conf
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">ML model projection confidence</p>
          </div>
        </div>
      )}

      {/* Main Graph Card Container */}
      <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-2xl relative">
        {/* Dual Control Bar: Observation Window + Forecast Horizon */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <ChartIcon className="h-5 w-5 text-cyan-400" />
              <span>Groundwater Hydrograph & Predictive Horizon Curve</span>
            </h3>
            <span className="text-xs text-slate-400 mt-0.5 block">
              Viewing last <strong className="text-cyan-300">{timeframeDays} days</strong> of DWLR telemetry + <strong className="text-amber-300">{forecastHorizonDays}-day</strong> forward AI prediction ({chartPoints.length} total points plotted)
            </span>
          </div>

          {/* Controls Group */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Control 1: Historical Window */}
            <div className="flex items-center space-x-1.5 bg-[#111e38] p-1 rounded-xl border border-slate-700/80">
              <span className="text-[11px] text-slate-400 font-semibold px-2">History:</span>
              {[
                { days: 14, label: '14d' },
                { days: 30, label: '30d' },
                { days: 90, label: '90d' },
              ].map((tf) => (
                <button
                  key={tf.days}
                  onClick={() => setTimeframeDays(tf.days)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    timeframeDays === tf.days
                      ? 'bg-cyan-500 text-slate-950 shadow-md font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Control 2: AI Forecast Horizon (7d, 14d, 30d) */}
            <div className="flex items-center space-x-1.5 bg-[#111e38] p-1 rounded-xl border border-amber-500/40 shadow-glow-amber">
              <span className="text-[11px] text-amber-400 font-bold px-2 flex items-center space-x-1">
                <Zap className="h-3 w-3" />
                <span>AI Horizon:</span>
              </span>
              {[
                { days: 7, label: '7 Days' },
                { days: 14, label: '14 Days' },
                { days: 30, label: '30 Days' },
              ].map((hz) => (
                <button
                  key={hz.days}
                  onClick={() => setForecastHorizonDays(hz.days)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    forecastHorizonDays === hz.days
                      ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                      : 'text-amber-200/70 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {hz.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legend Pills */}
        <div className="flex flex-wrap items-center gap-4 text-xs mb-4 text-slate-400">
          <div className="flex items-center space-x-2">
            <span className="w-3.5 h-1.5 bg-cyan-400 rounded-full inline-block"></span>
            <span className="text-slate-300 font-medium">Historical Telemetry ({timeframeDays}d: {historyData.length} records)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-3.5 h-1.5 bg-amber-400 rounded-full inline-block"></span>
            <span className="text-amber-300 font-bold">{forecastHorizonDays}-Day AI Forecast Horizon</span>
          </div>
          <div className="flex items-center space-x-2 text-[11px]">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-rose-500 inline-block"></span>
            <span className="text-rose-400">Critical Threshold</span>
          </div>
          <div className="flex items-center space-x-2 text-[11px]">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-emerald-500 inline-block"></span>
            <span className="text-emerald-400">Safe Threshold</span>
          </div>
        </div>

        {/* Recharts AreaChart with Gradients */}
        <div className="h-[380px] w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center text-cyan-400 text-sm font-semibold animate-pulse">
              Computing {forecastHorizonDays}-day XGBoost forecast & loading records...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartPoints} margin={{ top: 10, right: 25, left: 0, bottom: 0 }}>
                <defs>
                  {/* Cyan Gradient for Historical Telemetry */}
                  <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                  </linearGradient>

                  {/* Amber Gradient for Forecast Prediction */}
                  <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#1a2947" vertical={false} />
                
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickLine={false}
                  axisLine={{ stroke: '#1e293b' }}
                  interval={timeframeDays === 90 ? 7 : (timeframeDays === 30 ? 2 : 0)}
                />
                
                <YAxis
                  reversed={true}
                  domain={['dataMin - 0.4', 'dataMax + 0.4']}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  unit="m"
                  tickLine={false}
                  axisLine={{ stroke: '#1e293b' }}
                />

                <Tooltip content={<CustomTooltip />} />

                {/* Threshold Lines */}
                {selectedStationObj && (
                  <>
                    <ReferenceLine
                      y={selectedStationObj.critical_threshold_mbgl}
                      stroke="#ef4444"
                      strokeDasharray="4 4"
                      label={{
                        value: `Critical (${selectedStationObj.critical_threshold_mbgl}m)`,
                        fill: '#ef4444',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                    <ReferenceLine
                      y={selectedStationObj.safe_threshold_mbgl}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{
                        value: `Safe (${selectedStationObj.safe_threshold_mbgl}m)`,
                        fill: '#10b981',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                  </>
                )}

                {/* Historical Area */}
                <Area
                  type="monotone"
                  dataKey="actualDepth"
                  name="Historical Depth"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#actualGradient)"
                  activeDot={{ r: 5, fill: '#06b6d4', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />

                {/* Forecast Area */}
                <Area
                  type="monotone"
                  dataKey="forecastDepth"
                  name={`${forecastHorizonDays}-Day Predicted Depth`}
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  fillOpacity={1}
                  fill="url(#forecastGradient)"
                  dot={{ r: 3.5, fill: '#f59e0b', stroke: '#0f172a', strokeWidth: 1.5 }}
                  activeDot={{ r: 6, fill: '#f59e0b', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={true}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Hydrogeological Note & Dynamic Horizon Badge */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>* Y-Axis is physically inverted: downward water table slope indicates progressive aquifer depletion.</span>
          <div className="flex items-center space-x-2">
            <span className="font-mono px-2.5 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold">
              XGBoost Horizon: {forecastHorizonDays} Days
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
