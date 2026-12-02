import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import {
  FlaskConical,
  CloudRain,
  ShieldCheck,
  Waves,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Cpu,
  Layers,
  Sparkles,
  Info,
  RotateCcw,
  Play,
  Activity,
  Zap,
  AlertCircle,
} from 'lucide-react';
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

const DEFAULT_CLIMATE_HUMAN = {
  precipitation: 0.0,
  temperature: 38.0,
  humidity: 25.0,
  evapotranspiration: 7.5,
  autoET: true,
  pumpingDraft: 550.0,
  pumpingCategory: 'Heavy Agricultural (Paddy/Tube-well)',
  artificialRecharge: 0.0,
  horizonDays: 14,
};

function deriveSpecificYield(aquiferType) {
  if (!aquiferType) return 0.022;
  if (aquiferType.includes('Alluvial')) return 0.14;
  if (aquiferType.includes('Basalt')) return 0.035;
  return 0.022;
}

export default function SimulationView() {
  const [stations, setStations] = useState([]);
  const [selectedStationId, setSelectedStationId] = useState('');
  const [presets, setPresets] = useState([]);
  const [activePreset, setActivePreset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [simulationResult, setSimulationResult] = useState(null);

  // Climatic State
  const [precipitation, setPrecipitation] = useState(DEFAULT_CLIMATE_HUMAN.precipitation);
  const [temperature, setTemperature] = useState(DEFAULT_CLIMATE_HUMAN.temperature);
  const [humidity, setHumidity] = useState(DEFAULT_CLIMATE_HUMAN.humidity);
  const [evapotranspiration, setEvapotranspiration] = useState(DEFAULT_CLIMATE_HUMAN.evapotranspiration);
  const [autoET, setAutoET] = useState(DEFAULT_CLIMATE_HUMAN.autoET);

  // Geological State
  const [aquiferType, setAquiferType] = useState('Hard Rock (Granite/Gneiss)');
  const [specificYield, setSpecificYield] = useState(0.022);
  const [wellDepth, setWellDepth] = useState(150.0);

  // Anthropogenic State
  const [pumpingDraft, setPumpingDraft] = useState(DEFAULT_CLIMATE_HUMAN.pumpingDraft);
  const [pumpingCategory, setPumpingCategory] = useState(DEFAULT_CLIMATE_HUMAN.pumpingCategory);
  const [artificialRecharge, setArtificialRecharge] = useState(DEFAULT_CLIMATE_HUMAN.artificialRecharge);
  const [horizonDays, setHorizonDays] = useState(DEFAULT_CLIMATE_HUMAN.horizonDays);

  // Track recent metric change for "Live Impact: What Changed & How It Works"
  const [recentChange, setRecentChange] = useState(null);
  const debounceTimerRef = useRef(null);
  const requestSeqRef = useRef(0);

  const recordChange = (metric, fromVal, toVal, unit, affects) => {
    if (String(fromVal) === String(toVal)) return;
    setRecentChange({
      metric,
      from: `${fromVal}${unit ? ` ${unit}` : ''}`,
      to: `${toVal}${unit ? ` ${unit}` : ''}`,
      affects,
    });
  };

  // Auto-calculate ET from Temperature and Humidity
  useEffect(() => {
    if (autoET) {
      const clampedT = Math.max(5, Math.min(50, temperature));
      const clampedH = Math.max(10, Math.min(100, humidity));
      const pet = 0.0018 * Math.pow(25.0 + clampedT, 2) * ((100.0 - clampedH) / 100.0);
      setEvapotranspiration(parseFloat(Math.max(0.8, Math.min(14.0, pet)).toFixed(2)));
    }
  }, [temperature, humidity, autoET]);

  // Load Stations & Presets
  useEffect(() => {
    const initData = async () => {
      try {
        const [stRes, preRes] = await Promise.all([
          axios.get('/api/stations/'),
          axios.get('/api/simulation/presets'),
        ]);
        const stationList = stRes.data || [];
        setStations(stationList);
        if (stationList.length > 0) {
          const first = stationList[0];
          setSelectedStationId(first.id);
          setAquiferType(first.aquifer_type || 'Hard Rock (Granite/Gneiss)');
          setSpecificYield(deriveSpecificYield(first.aquifer_type));
          if (first.total_depth_m) {
            setWellDepth(first.total_depth_m);
          }
        }
        setPresets(preRes.data || []);
      } catch (err) {
        console.error('Failed to initialize simulation parameters', err);
        setError('Could not load stations or scenario presets.');
      }
    };
    initData();
  }, []);

  // Sync aquifer type when station changes
  const handleStationChange = (stId) => {
    const prevStation = stations.find((s) => s.id === selectedStationId);
    const found = stations.find((s) => s.id === stId);
    setSelectedStationId(stId);
    setActivePreset(null);

    if (found) {
      setAquiferType(found.aquifer_type);
      setWellDepth(found.total_depth_m || 150);
      setSpecificYield(deriveSpecificYield(found.aquifer_type));
      recordChange(
        'Target Station',
        prevStation ? prevStation.name : selectedStationId,
        found.name,
        '',
        'Updates baseline depth, safe/critical thresholds, and local aquifer formation'
      );
    }
  };

  // Reset to current station defaults
  const handleResetToDefaults = () => {
    const found = stations.find((s) => s.id === selectedStationId);
    setActivePreset(null);
    setPrecipitation(DEFAULT_CLIMATE_HUMAN.precipitation);
    setTemperature(DEFAULT_CLIMATE_HUMAN.temperature);
    setHumidity(DEFAULT_CLIMATE_HUMAN.humidity);
    setAutoET(true);
    setPumpingDraft(DEFAULT_CLIMATE_HUMAN.pumpingDraft);
    setPumpingCategory(DEFAULT_CLIMATE_HUMAN.pumpingCategory);
    setArtificialRecharge(DEFAULT_CLIMATE_HUMAN.artificialRecharge);
    setHorizonDays(DEFAULT_CLIMATE_HUMAN.horizonDays);

    if (found) {
      setAquiferType(found.aquifer_type);
      setWellDepth(found.total_depth_m || 150);
      setSpecificYield(deriveSpecificYield(found.aquifer_type));
    }

    setRecentChange({
      metric: 'Station Defaults Restored',
      from: 'Custom Parameters',
      to: found ? found.name : 'Default Baseline',
      affects: 'Resets climatic, geological, and pumping inputs to station baseline values',
    });
  };

  // Apply Preset Scenario
  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    const p = preset.params;
    setPrecipitation(p.precipitation_mm);
    setTemperature(p.temperature_c);
    setHumidity(p.relative_humidity_pct);
    setEvapotranspiration(p.evapotranspiration_mm_day);
    setAutoET(false);
    setAquiferType(p.aquifer_type);
    setSpecificYield(p.specific_yield);
    setPumpingDraft(p.pumping_draft_m3_day);
    setPumpingCategory(p.pumping_category);
    setArtificialRecharge(p.artificial_recharge_mm_day);
    setHorizonDays(p.simulation_horizon_days);

    setRecentChange({
      metric: 'Scenario Preset Applied',
      from: 'Previous Settings',
      to: preset.name,
      affects: 'Updates all climatic, geological, and extraction sliders simultaneously',
    });
  };

  // Run Simulation
  const executeSimulation = useCallback(async () => {
    if (!selectedStationId) return;
    const seq = ++requestSeqRef.current;
    try {
      setLoading(true);
      setError(null);
      const payload = {
        station_id: selectedStationId,
        precipitation_mm: parseFloat(precipitation),
        temperature_c: parseFloat(temperature),
        relative_humidity_pct: parseFloat(humidity),
        evapotranspiration_mm_day: parseFloat(evapotranspiration),
        aquifer_type: aquiferType,
        specific_yield: parseFloat(specificYield),
        well_depth_m: parseFloat(wellDepth),
        pumping_draft_m3_day: parseFloat(pumpingDraft),
        pumping_category: pumpingCategory,
        artificial_recharge_mm_day: parseFloat(artificialRecharge),
        simulation_horizon_days: parseInt(horizonDays, 10),
      };

      const res = await axios.post('/api/simulation/run', payload);
      if (seq === requestSeqRef.current) {
        setSimulationResult(res.data);
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        console.error('Simulation execution failed', err);
        setError('Simulation request failed. Please check backend connectivity.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    selectedStationId,
    precipitation,
    temperature,
    humidity,
    evapotranspiration,
    aquiferType,
    specificYield,
    wellDepth,
    pumpingDraft,
    pumpingCategory,
    artificialRecharge,
    horizonDays,
  ]);

  // Live debounced (~350ms) reactive updates whenever any parameter changes
  useEffect(() => {
    if (!selectedStationId) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      executeSimulation();
    }, 350);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [selectedStationId, executeSimulation]);

  const getStatusBadgeClasses = (status) => {
    if (status === 'Critical') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 'Semi-Critical') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const getProbabilityBarClasses = (label) => {
    if (label === 'Critical') return 'bg-rose-500';
    if (label === 'Semi-Critical') return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  // Light-Theme Tooltip for Simulation Chart
  const SimulationTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-slate-200 p-3.5 rounded-xl shadow-lg text-slate-800 text-xs space-y-1.5 min-w-[190px]">
          <div className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
            {label}
          </div>
          {payload.map((entry, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="text-slate-600">{entry.name}:</span>
              <span
                className="font-mono font-bold"
                style={{ color: entry.color || '#0284c7' }}
              >
                {entry.value} mbgl
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-sky-600" />
            <span>What-If Groundwater Scenario Simulator</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Adjust <strong>Rainfall &amp; Heat</strong>, <strong>Aquifer Geology</strong>, or{' '}
            <strong>Pumping &amp; Recharge</strong> below. Results update live as you slide.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetToDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-xl transition text-xs cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Station Defaults</span>
          </button>

          <button
            type="button"
            onClick={executeSimulation}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl shadow-sm transition disabled:opacity-50 text-xs whitespace-nowrap cursor-pointer"
          >
            {loading ? (
              <Cpu className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{loading ? 'Updating...' : 'Run Now'}</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 flex items-center gap-3 text-xs font-medium">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Preset Scenario Quick-Picks */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5">
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span>Quick Scenario Presets</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`text-left p-3.5 rounded-xl border text-xs transition cursor-pointer ${
                activePreset === p.id
                  ? 'bg-sky-50 border-sky-400 text-slate-900 ring-1 ring-sky-400'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
              }`}
            >
              <div className="font-bold mb-1 text-slate-900">{p.name}</div>
              <div className="text-[11px] text-slate-600 line-clamp-2">{p.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Interactive Parameters Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Climatic Inputs */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-sky-600" />
              <span>1. Climate &amp; Weather</span>
            </h3>
            <span className="text-[10px] bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-0.5 rounded-full font-semibold">
              Atmosphere
            </span>
          </div>

          {/* Rainfall / Precipitation */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Precipitation (Rainfall)</span>
              <span className="font-mono font-bold text-sky-600">{precipitation} mm/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              step="1"
              value={precipitation}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Precipitation', precipitation, next, 'mm/day', 'Natural Recharge & Net Water Balance');
                setPrecipitation(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0mm (Dry)</span>
              <span>50mm (Moderate)</span>
              <span>150mm (Heavy)</span>
            </div>
          </div>

          {/* Temperature */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Ambient Temperature</span>
              <span className="font-mono font-bold text-amber-600">{temperature} °C</span>
            </div>
            <input
              type="range"
              min="10"
              max="50"
              step="0.5"
              value={temperature}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Temperature', temperature, next, '°C', 'Evapotranspiration (ET) & Soil Moisture Loss');
                setTemperature(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>10°C (Cool)</span>
              <span>30°C</span>
              <span>50°C (Heatwave)</span>
            </div>
          </div>

          {/* Humidity */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Relative Humidity</span>
              <span className="font-mono font-bold text-sky-700">{humidity} %</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="1"
              value={humidity}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Relative Humidity', humidity, next, '%', 'Evapotranspiration (ET) Rate');
                setHumidity(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>10% (Arid)</span>
              <span>50%</span>
              <span>100% (Humid)</span>
            </div>
          </div>

          {/* Evapotranspiration */}
          <div className="pt-2.5 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-700 mb-1.5">
              <span className="font-medium">Evapotranspiration (ET)</span>
              <span className="font-mono font-bold text-rose-600">{evapotranspiration} mm/day</span>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="checkbox"
                id="autoETCheckbox"
                checked={autoET}
                onChange={(e) => {
                  const next = e.target.checked;
                  recordChange('ET Mode', autoET ? 'Auto' : 'Manual', next ? 'Auto' : 'Manual', '', 'Evapotranspiration Calculation');
                  setAutoET(next);
                }}
                className="rounded accent-sky-600 cursor-pointer"
              />
              <label htmlFor="autoETCheckbox" className="text-[11px] text-slate-600 cursor-pointer">
                Auto-calculate from Temperature &amp; Humidity
              </label>
            </div>
            {!autoET && (
              <input
                type="range"
                min="0.5"
                max="14.0"
                step="0.1"
                value={evapotranspiration}
                onChange={(e) => {
                  const next = parseFloat(e.target.value);
                  recordChange('Evapotranspiration', evapotranspiration, next, 'mm/day', 'Soil Moisture Loss & Net Balance');
                  setEvapotranspiration(next);
                  setActivePreset(null);
                }}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-500"
              />
            )}
          </div>
        </div>

        {/* Column 2: Geological Inputs */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Layers className="h-4 w-4 text-emerald-600" />
              <span>2. Station &amp; Geology</span>
            </h3>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-semibold">
              Aquifer
            </span>
          </div>

          {/* Target Station */}
          <div>
            <label htmlFor="sim-station-select" className="block text-xs font-medium text-slate-700 mb-1">
              Target Monitoring Station
            </label>
            <select
              id="sim-station-select"
              value={selectedStationId}
              onChange={(e) => handleStationChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id} - {st.name} ({st.state})
                </option>
              ))}
            </select>
          </div>

          {/* Aquifer Formation */}
          <div>
            <label htmlFor="sim-aquifer-select" className="block text-xs font-medium text-slate-700 mb-1">
              Aquifer Formation Type
            </label>
            <select
              id="sim-aquifer-select"
              value={aquiferType}
              onChange={(e) => {
                const next = e.target.value;
                recordChange('Aquifer Type', aquiferType, next, '', 'Infiltration Rate & Water Storage Capacity');
                setAquiferType(next);
                setActivePreset(null);
              }}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option value="Alluvial (Sand & Clay)">Alluvial (Indo-Gangetic / Coastal Alluvium)</option>
              <option value="Basalt (Deccan Traps)">Basalt (Deccan Traps - Fractured)</option>
              <option value="Hard Rock (Granite/Gneiss)">Hard Rock (Granite / Crystalline Gneiss)</option>
              <option value="Coastal Sandstone & Granulite">Coastal Sandstone &amp; Granulite</option>
            </select>
          </div>

          {/* Specific Yield (Sy) */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Specific Yield (Sy)</span>
              <span className="font-mono font-bold text-emerald-600">{specificYield}</span>
            </div>
            <input
              type="range"
              min="0.01"
              max="0.25"
              step="0.002"
              value={specificYield}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Specific Yield (Sy)', specificYield, next, '', 'Water Table Sensitivity to Pumping & Recharge');
                setSpecificYield(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0.01 (Hard Rock)</span>
              <span>0.05 (Basalt)</span>
              <span>0.25 (Porous Sand)</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Lower Specific Yield means the water level drops faster for the same amount of pumping.
            </p>
          </div>

          {/* Well Depth */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Total Borewell Depth</span>
              <span className="font-mono font-bold text-slate-800">{wellDepth} meters</span>
            </div>
            <input
              type="range"
              min="50"
              max="300"
              step="10"
              value={wellDepth}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Well Depth', wellDepth, next, 'm', 'Available Borewell Column & Risk Margin');
                setWellDepth(next);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-600"
            />
          </div>
        </div>

        {/* Column 3: Anthropogenic & Horizon */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Waves className="h-4 w-4 text-violet-600" />
              <span>3. Pumping &amp; Recharge</span>
            </h3>
            <span className="text-[10px] bg-violet-50 text-violet-700 border border-violet-200 px-2.5 py-0.5 rounded-full font-semibold">
              Human Impact
            </span>
          </div>

          {/* Pumping Rate */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Pumping Rate</span>
              <span className="font-mono font-bold text-violet-600">{pumpingDraft} m³/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="1500"
              step="25"
              value={pumpingDraft}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Pumping Rate', pumpingDraft, next, 'm³/day', 'Daily Groundwater Draft & Net Water Balance');
                setPumpingDraft(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0 m³ (None)</span>
              <span>500 m³</span>
              <span>1500 m³ (Heavy)</span>
            </div>
          </div>

          {/* Pumping Sector */}
          <div>
            <label htmlFor="sim-sector-select" className="block text-xs font-medium text-slate-700 mb-1">
              Pumping Category
            </label>
            <select
              id="sim-sector-select"
              value={pumpingCategory}
              onChange={(e) => {
                const next = e.target.value;
                recordChange('Pumping Category', pumpingCategory, next, '', 'Extraction Pattern & Policy Recommendations');
                setPumpingCategory(next);
              }}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option value="Low / Domestic Drinking">Low / Domestic Drinking Water</option>
              <option value="Moderate Agriculture">Moderate Agriculture (Micro-irrigation)</option>
              <option value="Heavy Agricultural (Paddy/Tube-well)">Heavy Agricultural (Flood/Paddy Borewells)</option>
              <option value="Intensive Industrial Overdraft">Intensive Industrial / Commercial Overdraft</option>
            </select>
          </div>

          {/* Artificial Recharge (0-50 mm/day) */}
          <div>
            <div className="flex justify-between text-xs text-slate-700 mb-1">
              <span className="font-medium">Artificial Recharge (MAR)</span>
              <span className="font-mono font-bold text-sky-600">{artificialRecharge} mm/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              step="1"
              value={artificialRecharge}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                recordChange('Artificial Recharge', artificialRecharge, next, 'mm/day', 'Total Aquifer Recharge & Net Water Balance');
                setArtificialRecharge(next);
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0 (None)</span>
              <span>20 (Check Dam)</span>
              <span>50 (Active Injection)</span>
            </div>
          </div>

          {/* Horizon Selection */}
          <div className="pt-2.5 border-t border-slate-200">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Forecast Horizon</label>
            <div className="grid grid-cols-3 gap-2">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    recordChange('Forecast Horizon', horizonDays, d, 'days', 'Cumulative Drawdown & Projected Depth');
                    setHorizonDays(d);
                  }}
                  className={`py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                    horizonDays === d
                      ? 'bg-sky-600 border-sky-600 text-white shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Simulation Results Output */}
      {simulationResult && (
        <div className="space-y-6">
          {/* Comparative Outcome KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Starting vs Projected Depth */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">Baseline &rarr; Projected Depth</div>
              <div className="text-2xl font-bold text-slate-900 flex items-center gap-2 flex-wrap font-mono">
                <span>{simulationResult.baseline_depth_mbgl}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span className={simulationResult.net_drawdown_m > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                  {simulationResult.projected_depth_mbgl} mbgl
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Over {simulationResult.simulation_horizon_days} days
              </div>
            </div>

            {/* 2. Cumulative Drawdown */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">Net Water Level Shift</div>
              <div className="text-2xl font-bold flex items-center gap-2 font-mono">
                {simulationResult.net_drawdown_m > 0 ? (
                  <>
                    <TrendingDown className="h-5 w-5 text-rose-600" />
                    <span className="text-rose-600">+{simulationResult.net_drawdown_m} m</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-5 w-5 text-emerald-600" />
                    <span className="text-emerald-600">{simulationResult.net_drawdown_m} m</span>
                  </>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {simulationResult.net_drawdown_m > 0 ? 'Water table dropping deeper' : 'Net aquifer recharge rise'}
              </div>
            </div>

            {/* 3. AI Risk Category Transition */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">Aquifer Risk Status</div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  {simulationResult.baseline_status}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadgeClasses(
                    simulationResult.simulated_status
                  )}`}
                >
                  {simulationResult.simulated_status}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1.5">
                {simulationResult.risk_transition_occurred
                  ? 'Risk category changed under this scenario'
                  : 'Remains in same risk category'}
              </div>
            </div>

            {/* 4. Net Water Flux */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">Net Daily Water Balance</div>
              <div
                className={`text-2xl font-bold font-mono ${
                  simulationResult.net_water_balance_mm_day >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {simulationResult.net_water_balance_mm_day > 0 ? '+' : ''}
                {simulationResult.net_water_balance_mm_day} mm/day
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Evaporation loss: {simulationResult.calculated_et_mm_day} mm/day
              </div>
            </div>
          </div>

          {/* Live Impact: What Changed & How It Works Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="h-5 w-5 text-sky-600" />
                  <span>Live Impact: What Changed &amp; How It Works</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Transparent breakdown of how your current slider values drive the simulated water depth and risk score.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 self-start sm:self-auto">
                <Zap className="h-3.5 w-3.5" />
                <span>{loading ? 'Recalculating...' : 'Live Sync Active'}</span>
              </span>
            </div>

            {/* Recent Metric Change Callout Banner */}
            {recentChange && (
              <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                    Recent Metric Change
                  </div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                    <span>{recentChange.metric} changed:</span>
                    <span className="font-mono text-slate-600 line-through">{recentChange.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-sky-600" />
                    <span className="font-mono text-sky-700 bg-white px-2 py-0.5 rounded-md border border-sky-200">
                      {recentChange.to}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-700 sm:text-right max-w-md">
                  <span className="font-semibold text-slate-900">Immediately affects: </span>
                  {recentChange.affects}
                </div>
              </div>
            )}

            {/* Metric Effects Table (Desktop) / Cards (Mobile) */}
            {Array.isArray(simulationResult.metric_effects) && simulationResult.metric_effects.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Active Parameter Impact Breakdown
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Metric</th>
                        <th className="py-2.5 px-4 font-semibold">Current Value</th>
                        <th className="py-2.5 px-4 font-semibold">What It Affects</th>
                        <th className="py-2.5 px-4 font-semibold">Live Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {simulationResult.metric_effects.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">{row.metric}</td>
                          <td className="py-3 px-4 font-mono font-semibold text-sky-700 whitespace-nowrap">
                            {row.current_value}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">{row.affects}</td>
                          <td className="py-3 px-4 text-slate-600">{row.impact_summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {simulationResult.metric_effects.map((row, idx) => (
                    <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{row.metric}</span>
                        <span className="text-xs font-mono font-semibold text-sky-700">{row.current_value}</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-700">
                        Affects: {row.affects}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{row.impact_summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step-by-Step How It Works Trace */}
            {Array.isArray(simulationResult.how_it_works_steps) &&
              simulationResult.how_it_works_steps.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    How This Simulation Works (Step 1 &rarr; 4)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {simulationResult.how_it_works_steps.map((st) => (
                      <div key={st.step} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {st.step}
                          </span>
                          <h4 className="text-xs font-bold text-slate-900">{st.title}</h4>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{st.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>

          {/* Trajectory Chart & Risk / Predictor Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Trajectory Visualizer (Left 2 Columns) */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-sky-600" />
                    <span>Baseline vs. Simulated Water Level</span>
                  </h3>
                  <p className="text-xs text-slate-600">
                    Daily simulated water depth (mbgl) over the next {simulationResult.simulation_horizon_days} days
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-slate-400 inline-block" />
                    <span className="text-slate-600">Baseline</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-sky-600 inline-block" />
                    <span className="text-sky-700 font-semibold">Simulated Scenario</span>
                  </div>
                </div>
              </div>

              <div className="h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={simulationResult.daily_trajectory} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="simScenarioLight" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="baselineLight" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#94a3b8"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      reversed={true}
                      domain={['dataMin - 0.5', 'dataMax + 0.5']}
                      stroke="#94a3b8"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      unit="m"
                    />
                    <Tooltip content={<SimulationTooltip />} />
                    {simulationResult.daily_trajectory?.[0]?.critical_threshold_mbgl != null && (
                      <ReferenceLine
                        y={simulationResult.daily_trajectory[0].critical_threshold_mbgl}
                        stroke="#e11d48"
                        strokeDasharray="4 4"
                        label={{ value: 'Critical Threshold', fill: '#e11d48', fontSize: 10, position: 'top' }}
                      />
                    )}
                    {simulationResult.daily_trajectory?.[0]?.safe_threshold_mbgl != null && (
                      <ReferenceLine
                        y={simulationResult.daily_trajectory[0].safe_threshold_mbgl}
                        stroke="#059669"
                        strokeDasharray="4 4"
                        label={{ value: 'Safe Threshold', fill: '#059669', fontSize: 10, position: 'top' }}
                      />
                    )}
                    <Area
                      type="natural"
                      dataKey="baseline_depth_mbgl"
                      name="Baseline Depth"
                      stroke="#64748b"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill="url(#baselineLight)"
                      dot={false}
                    />
                    <Area
                      type="natural"
                      dataKey="simulated_depth_mbgl"
                      name="Simulated Scenario"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#simScenarioLight)"
                      dot={{ r: 3, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                      activeDot={{ r: 6, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                <span>Higher on the chart = water closer to the surface (healthier); lower = deeper drawdown.</span>
              </div>
            </div>

            {/* Right Column: Risk Probability Bars & Key Predictor Sensitivity */}
            <div className="space-y-6">
              {/* Risk Probability Bars */}
              {simulationResult.status_probabilities && (
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-3.5">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-sky-600" />
                      <span>Risk Probability Breakdown</span>
                    </h3>
                    <p className="text-xs text-slate-600">Likelihood of each aquifer health state</p>
                  </div>

                  <div className="space-y-3">
                    {Object.entries(simulationResult.status_probabilities).map(([label, pct]) => (
                      <div key={label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{label}</span>
                          <span className="font-mono font-bold text-slate-900">{pct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${getProbabilityBarClasses(label)}`}
                            style={{ width: `${Math.min(100, Math.max(2, Number(pct)))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Key Predictor Sensitivity */}
              {Array.isArray(simulationResult.key_predictors) && (
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-3.5">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-violet-600" />
                      <span>Key Driver Sensitivity</span>
                    </h3>
                    <p className="text-xs text-slate-600">Relative influence on this outcome</p>
                  </div>

                  <div className="space-y-2.5">
                    {simulationResult.key_predictors.map((pred, idx) => (
                      <div key={idx} className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-900">{pred.name}</span>
                          <span className="font-mono font-bold text-sky-700">{pred.impact_pct}%</span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mb-1.5">
                          <div
                            className={`h-full rounded-full ${
                              pred.category === 'Climatic'
                                ? 'bg-sky-500'
                                : pred.category === 'Anthropogenic'
                                ? 'bg-violet-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(5, pred.impact_pct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <span>{pred.value_display}</span>
                          <span className="font-semibold text-slate-700">{pred.effect}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Summary & Policy Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
              <div className="flex items-center gap-2 text-sky-700 text-xs font-bold uppercase tracking-wider mb-2">
                <Info className="h-4 w-4" />
                <span>Plain-Language Assessment</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {simulationResult.scientific_summary}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-2">
                <ShieldCheck className="h-4 w-4" />
                <span>Recommended Actions</span>
              </div>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                {simulationResult.policy_recommendations.map((rec, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
