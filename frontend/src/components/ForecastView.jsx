import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  LineChart as ChartIcon,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  AlertCircle,
  Droplets,
  Zap,
  ArrowLeft,
  Compass,
  Info,
  SlidersHorizontal,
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
  const [error, setError] = useState(null);

  // 1. Fetch available stations list
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const res = await axios.get('/api/stations/');
        setStations(res.data || []);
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
    let cancelled = false;

    const loadStationData = async () => {
      if (!currentStationId) return;
      try {
        setLoading(true);
        setError(null);

        const [histRes, forecastRes] = await Promise.all([
          axios.get(`/api/stations/${currentStationId}/history?days=${timeframeDays}`),
          axios.post(`/api/stations/${currentStationId}/forecast?horizon_days=${forecastHorizonDays}`),
        ]);

        if (cancelled) return;

        const readings = histRes.data.readings || [];
        const fcast = forecastRes.data;

        setHistoryData(readings);
        setForecastData(fcast);
        buildChartData(readings, fcast, forecastHorizonDays);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load time-series or forecast', err);
        setError('Unable to load forecast for this station. Please verify sensor readings exist.');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadStationData();
    return () => {
      cancelled = true;
    };
  }, [currentStationId, timeframeDays, forecastHorizonDays]);

  const buildChartData = (readings, fcast, horizon) => {
    if (!readings || readings.length === 0) {
      setChartPoints([]);
      return;
    }

    const points = readings.map((r) => {
      const d = new Date(r.timestamp);
      return {
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        fullDate: d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        actualDepth: Number(r.water_level_mbgl),
        forecastDepth: null,
        upperConfidence: null,
        lowerConfidence: null,
        confidenceRange: null,
        isForecast: false,
      };
    });

    if (points.length > 0 && fcast) {
      const lastPoint = points[points.length - 1];
      const startDepth = lastPoint.actualDepth;

      // Seed connecting point so actual & forecast lines join seamlessly
      lastPoint.forecastDepth = startDepth;
      lastPoint.upperConfidence = startDepth;
      lastPoint.lowerConfidence = startDepth;
      lastPoint.confidenceRange = [startDepth, startDepth];

      if (Array.isArray(fcast.daily_forecast) && fcast.daily_forecast.length > 0) {
        // Use exact daily_forecast points returned by the backend
        fcast.daily_forecast.forEach((item) => {
          const parsedDate = new Date(`${item.date}T00:00:00`);
          const validDate = !Number.isNaN(parsedDate.getTime());
          const pred = Number(item.predicted_mbgl);
          const upper = Number(item.lower_bound_mbgl ?? (pred - 0.25));
          const lower = Number(item.upper_bound_mbgl ?? (pred + 0.25));

          points.push({
            date: validDate
              ? parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : `Day ${item.day}`,
            fullDate: validDate
              ? `${parsedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} (Predicted)`
              : `Day ${item.day} (Predicted)`,
            actualDepth: null,
            forecastDepth: pred,
            upperConfidence: upper,
            lowerConfidence: lower,
            confidenceRange: [upper, lower],
            isForecast: true,
          });
        });
      } else if (fcast.forecast) {
        // Fallback smooth interpolation if daily_forecast is absent
        const targetPredDepth = Number(fcast.forecast.predicted_water_level_mbgl);
        const totalDelta = targetPredDepth - startDepth;
        const lastDate = new Date(readings[readings.length - 1].timestamp);

        for (let day = 1; day <= horizon; day++) {
          const nextDate = new Date(lastDate);
          nextDate.setDate(nextDate.getDate() + day);

          const progress = Math.pow(day / horizon, 1.15);
          const wave = Math.sin((day / 7.0) * Math.PI * 2.0) * 0.04;
          const interpDepth = parseFloat((startDepth + totalDelta * progress + wave).toFixed(2));
          const margin = parseFloat((0.15 + (day / horizon) * (horizon > 14 ? 0.6 : 0.35)).toFixed(2));
          const upper = parseFloat((interpDepth - margin).toFixed(2));
          const lower = parseFloat((interpDepth + margin).toFixed(2));

          points.push({
            date: nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            fullDate: `${nextDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} (Predicted)`,
            actualDepth: null,
            forecastDepth: interpDepth,
            upperConfidence: upper,
            lowerConfidence: lower,
            confidenceRange: [upper, lower],
            isForecast: true,
          });
        }
      }
    }

    setChartPoints(points);
  };

  const selectedStationObj = useMemo(
    () => stations.find((s) => s.id === currentStationId),
    [stations, currentStationId]
  );

  // Compute clean Y-axis bounds including confidence intervals
  const yDomain = useMemo(() => {
    const vals = [];
    chartPoints.forEach((pt) => {
      if (pt.actualDepth != null) vals.push(pt.actualDepth);
      if (pt.forecastDepth != null) vals.push(pt.forecastDepth);
      if (pt.upperConfidence != null) vals.push(pt.upperConfidence);
      if (pt.lowerConfidence != null) vals.push(pt.lowerConfidence);
    });
    if (vals.length === 0) return ['auto', 'auto'];
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    return [parseFloat((minVal - 0.5).toFixed(2)), parseFloat((maxVal + 0.5).toFixed(2))];
  }, [chartPoints]);

  const getDirectionBadge = (direction) => {
    if (direction === 'Depleting') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <TrendingDown className="h-3 w-3" />
          Depleting
        </span>
      );
    }
    if (direction === 'Recharging') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <TrendingUp className="h-3 w-3" />
          Recharging
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
        <Minus className="h-3 w-3" />
        Stabilizing
      </span>
    );
  };

  const getProgressBarColor = (direction) => {
    if (direction === 'Depleting') return 'bg-rose-500';
    if (direction === 'Recharging') return 'bg-emerald-500';
    return 'bg-sky-500';
  };

  // Crisp Light-Theme Tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const depth = data.isForecast ? data.forecastDepth : data.actualDepth;
      return (
        <div className="bg-white border border-slate-200 p-3.5 rounded-xl shadow-lg text-slate-800 text-xs space-y-1.5 min-w-[190px]">
          <div className="font-semibold text-slate-900 border-b border-slate-100 pb-1.5 flex items-center justify-between gap-2">
            <span>{data.fullDate || label}</span>
            {data.isForecast && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                {forecastHorizonDays}-Day AI Forecast
              </span>
            )}
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-slate-500">
              {data.isForecast ? 'Predicted Water Level:' : 'Recorded Water Depth:'}
            </span>
            <span
              className={`font-mono font-bold text-sm ${
                data.isForecast ? 'text-amber-600' : 'text-sky-600'
              }`}
            >
              {depth} mbgl
            </span>
          </div>
          {data.isForecast && data.upperConfidence != null && data.lowerConfidence != null && (
            <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 flex items-center justify-between">
              <span>95% Confidence Band:</span>
              <span className="font-mono font-semibold text-slate-700">
                {data.upperConfidence}m – {data.lowerConfidence}m
              </span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Station Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            {onBackToMap && (
              <button
                type="button"
                onClick={onBackToMap}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Map</span>
              </button>
            )}
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-600" />
              <span>Water Level Forecast &amp; Trends</span>
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Compare recent sensor readings with our {forecastHorizonDays}-Day AI Forecast and see which local factors are driving the water table.
          </p>
        </div>

        {/* Station Dropdown Selector */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <label htmlFor="forecast-station-select" className="text-xs text-slate-600 font-semibold whitespace-nowrap">
            Monitoring Station:
          </label>
          <select
            id="forecast-station-select"
            value={currentStationId}
            onChange={(e) => setCurrentStationId(e.target.value)}
            className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-900 text-xs font-semibold rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 flex items-center gap-3 text-xs font-medium">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Forecast Metric Cards */}
      {forecastData && forecastData.forecast && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Current Water Depth */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block mb-1">
              Current Water Depth
            </span>
            <div className="text-3xl font-extrabold text-slate-900 font-mono">
              {forecastData.current_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-slate-500 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5">
              <Droplets className="h-3.5 w-3.5 text-sky-600" />
              <span>Live Network sensor reading</span>
            </p>
          </div>

          {/* Card 2: Predicted Water Level */}
          <div className="bg-white border border-amber-200 rounded-2xl shadow-sm p-5 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-amber-50 rounded-bl-full pointer-events-none" />
            <span className="text-xs text-amber-700 font-semibold uppercase tracking-wider block mb-1">
              {forecastHorizonDays}-Day Predicted Water Level
            </span>
            <div className="text-3xl font-extrabold text-amber-600 font-mono">
              {forecastData.forecast.predicted_water_level_mbgl}{' '}
              <span className="text-xs font-normal text-amber-700 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              {forecastHorizonDays}-Day AI Forecast target
            </p>
          </div>

          {/* Card 3: Projected Change */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block mb-1">
              Expected Depth Shift
            </span>
            <div
              className={`text-3xl font-extrabold font-mono flex items-center gap-1 ${
                forecastData.forecast.projected_change_meters > 0
                  ? 'text-rose-600'
                  : forecastData.forecast.projected_change_meters < 0
                  ? 'text-emerald-600'
                  : 'text-slate-700'
              }`}
            >
              <span>
                {forecastData.forecast.projected_change_meters > 0 ? '+' : ''}
                {forecastData.forecast.projected_change_meters} m
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              {forecastData.forecast.projected_change_meters > 0
                ? 'Water table dropping deeper'
                : forecastData.forecast.projected_change_meters < 0
                ? 'Water table rising closer to surface'
                : 'Minimal net movement expected'}
            </p>
          </div>

          {/* Card 4: Trend Status & Confidence */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block mb-1">
              {forecastHorizonDays}-Day Trend Outlook
            </span>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {forecastData.forecast.projected_change_meters > 0.15 ? (
                <div className="inline-flex items-center gap-1.5 text-rose-700 text-xs font-bold bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                  <TrendingDown className="h-3.5 w-3.5" />
                  <span>Depleting</span>
                </div>
              ) : forecastData.forecast.projected_change_meters < -0.15 ? (
                <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-bold bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Recharging</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-slate-700 text-xs font-bold bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                  <Minus className="h-3.5 w-3.5" />
                  <span>Stable</span>
                </div>
              )}
              <span className="text-[11px] font-mono font-semibold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                {forecastData.forecast.confidence_score}% Confidence
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">Forecast reliability score</p>
          </div>
        </div>
      )}

      {/* Main Chart Card */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6">
        {/* Dual Control Bar: Observation Window + Forecast Horizon */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ChartIcon className="h-5 w-5 text-sky-600" />
              <span>Groundwater Depth &amp; AI Forecast Curve</span>
            </h3>
            <span className="text-xs text-slate-600 mt-0.5 block">
              Showing past <strong className="text-sky-700">{timeframeDays} days</strong> of sensor history +{' '}
              <strong className="text-amber-700">{forecastHorizonDays}-day</strong> AI Forecast ({chartPoints.length} points)
            </span>
          </div>

          {/* Controls Group */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Control 1: Historical Window */}
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold px-2">History:</span>
              {[
                { days: 14, label: '14d' },
                { days: 30, label: '30d' },
                { days: 90, label: '90d' },
              ].map((tf) => (
                <button
                  key={tf.days}
                  type="button"
                  onClick={() => setTimeframeDays(tf.days)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    timeframeDays === tf.days
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Control 2: AI Forecast Horizon (7d, 14d, 30d) */}
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-amber-200">
              <span className="text-[11px] text-amber-700 font-bold px-2 flex items-center gap-1">
                <Zap className="h-3 w-3" />
                <span>AI Forecast:</span>
              </span>
              {[
                { days: 7, label: '7 Days' },
                { days: 14, label: '14 Days' },
                { days: 30, label: '30 Days' },
              ].map((hz) => (
                <button
                  key={hz.days}
                  type="button"
                  onClick={() => setForecastHorizonDays(hz.days)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    forecastHorizonDays === hz.days
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                  }`}
                >
                  {hz.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legend Pills */}
        <div className="flex flex-wrap items-center gap-4 text-xs mb-4 text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-1.5 bg-sky-600 rounded-full inline-block" />
            <span className="font-medium text-slate-700">
              Recorded Depth ({timeframeDays}d: {historyData.length} readings)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-1.5 bg-amber-500 rounded-full inline-block" />
            <span className="font-semibold text-amber-700">{forecastHorizonDays}-Day AI Forecast</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-2.5 bg-amber-200/70 border border-amber-300 rounded-sm inline-block" />
            <span className="text-slate-600">95% Confidence Band</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-rose-500 inline-block" />
            <span className="text-rose-600 font-medium">Critical Threshold</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-emerald-500 inline-block" />
            <span className="text-emerald-600 font-medium">Safe Threshold</span>
          </div>
        </div>

        {/* Recharts AreaChart */}
        <div className="h-[360px] w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center text-sky-600 text-sm font-semibold animate-pulse">
              Calculating {forecastHorizonDays}-Day AI Forecast &amp; loading station history...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartPoints} margin={{ top: 12, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualGradientLight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="forecastGradientLight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d97706" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#d97706" stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />

                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                  interval={timeframeDays === 90 ? 7 : timeframeDays === 30 ? 2 : 0}
                />

                <YAxis
                  reversed={true}
                  domain={yDomain}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  unit="m"
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                />

                <Tooltip content={<CustomTooltip />} />

                {/* Threshold Lines */}
                {selectedStationObj && (
                  <>
                    <ReferenceLine
                      y={selectedStationObj.critical_threshold_mbgl}
                      stroke="#e11d48"
                      strokeDasharray="4 4"
                      label={{
                        value: `Critical (${selectedStationObj.critical_threshold_mbgl}m)`,
                        fill: '#e11d48',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                    <ReferenceLine
                      y={selectedStationObj.safe_threshold_mbgl}
                      stroke="#059669"
                      strokeDasharray="4 4"
                      label={{
                        value: `Safe (${selectedStationObj.safe_threshold_mbgl}m)`,
                        fill: '#059669',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                  </>
                )}

                {/* 95% Confidence Band */}
                <Area
                  type="monotone"
                  dataKey="confidenceRange"
                  name="95% Confidence Band"
                  stroke="none"
                  fill="#fbbf24"
                  fillOpacity={0.22}
                  connectNulls={true}
                  isAnimationActive={false}
                />

                {/* Historical Area */}
                <Area
                  type="monotone"
                  dataKey="actualDepth"
                  name="Recorded Depth"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#actualGradientLight)"
                  activeDot={{ r: 5, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />

                {/* Forecast Area */}
                <Area
                  type="monotone"
                  dataKey="forecastDepth"
                  name="Predicted Water Level"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  fillOpacity={1}
                  fill="url(#forecastGradientLight)"
                  dot={{ r: 3.5, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                  activeDot={{ r: 6, fill: '#d97706', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={true}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Helper Note */}
        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            <span>Higher on the chart = water closer to the surface (healthier); lower = deeper drawdown.</span>
          </span>
          <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold self-start sm:self-auto">
            {forecastHorizonDays}-Day AI Forecast Active
          </span>
        </div>
      </div>

      {/* How This Forecast Works & Key Drivers */}
      {forecastData && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Compass className="h-5 w-5 text-sky-600" />
                <span>How This Forecast Works &amp; Key Drivers</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Live plain-language breakdown for{' '}
                <strong className="text-slate-800">{forecastData.station_name || currentStationId}</strong> using{' '}
                <strong className="text-sky-700">{timeframeDays}-day</strong> history and a{' '}
                <strong className="text-amber-700">{forecastHorizonDays}-day</strong> forecast horizon.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 self-start sm:self-auto">
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
              <span>
                Window: {timeframeDays}d &rarr; {forecastHorizonDays}d
              </span>
            </div>
          </div>

          {/* 3 Step-by-Step How It Works Cards */}
          {Array.isArray(forecastData.how_it_works) && forecastData.how_it_works.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                How This Works (Step by Step)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {forecastData.how_it_works.map((item) => (
                  <div
                    key={item.step}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Factor Attributions */}
          {Array.isArray(forecastData.factor_attributions) && forecastData.factor_attributions.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Key Drivers Influencing This Prediction
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {forecastData.factor_attributions.map((attr, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">{attr.factor}</span>
                      <div className="flex items-center gap-2">
                        {getDirectionBadge(attr.direction)}
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {attr.impact_pct}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${getProgressBarColor(
                          attr.direction
                        )}`}
                        style={{ width: `${Math.min(100, Math.max(4, attr.impact_pct))}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{attr.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
