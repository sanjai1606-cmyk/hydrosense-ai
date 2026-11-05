import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  FlaskConical,
  CloudRain,
  Sun,
  Flame,
  ShieldCheck,
  AlertTriangle,
  Waves,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Cpu,
  Layers,
  Sparkles,
  Info,
  Droplets,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Legend,
} from 'recharts';

export default function SimulationView() {
  const [stations, setStations] = useState([]);
  const [selectedStationId, setSelectedStationId] = useState('');
  const [presets, setPresets] = useState([]);
  const [activePreset, setActivePreset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [simulationResult, setSimulationResult] = useState(null);

  // Climatic State
  const [precipitation, setPrecipitation] = useState(0.0);
  const [temperature, setTemperature] = useState(38.0);
  const [humidity, setHumidity] = useState(25.0);
  const [evapotranspiration, setEvapotranspiration] = useState(7.5);
  const [autoET, setAutoET] = useState(true);

  // Geological State
  const [aquiferType, setAquiferType] = useState('Hard Rock (Granite/Gneiss)');
  const [specificYield, setSpecificYield] = useState(0.022);
  const [wellDepth, setWellDepth] = useState(150.0);

  // Anthropogenic State
  const [pumpingDraft, setPumpingDraft] = useState(550.0);
  const [pumpingCategory, setPumpingCategory] = useState('Heavy Agricultural (Paddy/Tube-well)');
  const [artificialRecharge, setArtificialRecharge] = useState(0.0);
  const [horizonDays, setHorizonDays] = useState(14);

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
        setStations(stRes.data);
        if (stRes.data.length > 0) {
          setSelectedStationId(stRes.data[0].id);
          setAquiferType(stRes.data[0].aquifer_type);
        }
        setPresets(preRes.data);
      } catch (err) {
        console.error('Failed to initialize simulation parameters', err);
      }
    };
    initData();
  }, []);

  // Sync aquifer type when station changes
  const handleStationChange = (stId) => {
    setSelectedStationId(stId);
    const found = stations.find((s) => s.id === stId);
    if (found) {
      setAquiferType(found.aquifer_type);
      setWellDepth(found.total_depth_m);
      if (found.aquifer_type.includes('Alluvial')) {
        setSpecificYield(0.14);
      } else if (found.aquifer_type.includes('Basalt')) {
        setSpecificYield(0.035);
      } else {
        setSpecificYield(0.022);
      }
    }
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
  };

  // Run Simulation
  const handleRunSimulation = async () => {
    try {
      setLoading(true);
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
      setSimulationResult(res.data);
    } catch (err) {
      console.error('Simulation execution failed', err);
    } finally {
      setLoading(false);
    }
  };

  // Auto-run initial simulation once station is loaded
  useEffect(() => {
    if (selectedStationId && !simulationResult) {
      handleRunSimulation();
    }
  }, [selectedStationId]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <FlaskConical className="h-6 w-6 text-cyan-400" />
            <span>Hydrogeological & Climatic Scenario Simulator</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Simulate interactive interactions between <strong>Climatic variables</strong> (Precipitation, Temperature, Evapotranspiration), <strong>Geological formations</strong> (Specific Yield), and <strong>Anthropogenic extraction</strong> with Random Forest risk evaluation.
          </p>
        </div>

        <button
          onClick={handleRunSimulation}
          disabled={loading}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition disabled:opacity-50 text-sm whitespace-nowrap cursor-pointer"
        >
          <Cpu className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Evaluating Model...' : 'Run Hydrogeological Simulation'}</span>
        </button>
      </div>

      {/* Preset Scenario Quick-Picks */}
      <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Quick Scenario Presets:</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {presets.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className={`text-left p-3 rounded-lg border text-xs transition cursor-pointer ${
                activePreset === p.id
                  ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
                  : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="font-bold mb-1 text-white">{p.name}</div>
              <div className="text-[11px] text-slate-400 line-clamp-2">{p.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Interactive Parameters Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Climatic Predictors */}
        <div className="bg-slate-900/80 p-5 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="font-bold text-sm text-cyan-300 flex items-center space-x-2">
              <CloudRain className="h-4 w-4 text-cyan-400" />
              <span>1. Climatic Predictors</span>
            </h3>
            <span className="text-[10px] bg-cyan-950 text-cyan-400 border border-cyan-800 px-2 py-0.5 rounded-full font-mono">
              Atmosphere
            </span>
          </div>

          {/* Rainfall / Precipitation */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Precipitation (Rainfall)</span>
              <span className="font-mono font-bold text-cyan-400">{precipitation} mm/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              step="1"
              value={precipitation}
              onChange={(e) => {
                setPrecipitation(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0mm (Drought)</span>
              <span>50mm (Moderate)</span>
              <span>150mm (Deluge)</span>
            </div>
          </div>

          {/* Temperature */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Ambient Temperature</span>
              <span className="font-mono font-bold text-amber-400">{temperature} °C</span>
            </div>
            <input
              type="range"
              min="10"
              max="50"
              step="0.5"
              value={temperature}
              onChange={(e) => {
                setTemperature(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>10°C (Winter)</span>
              <span>30°C</span>
              <span>50°C (Heatwave)</span>
            </div>
          </div>

          {/* Humidity */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Relative Humidity</span>
              <span className="font-mono font-bold text-blue-400">{humidity} %</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="1"
              value={humidity}
              onChange={(e) => {
                setHumidity(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>10% (Arid)</span>
              <span>50%</span>
              <span>100% (Saturated)</span>
            </div>
          </div>

          {/* Evapotranspiration */}
          <div className="pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
              <span>Potential Evapotranspiration (PET)</span>
              <span className="font-mono font-bold text-rose-400">{evapotranspiration} mm/day</span>
            </div>
            <div className="flex items-center space-x-2 mb-2">
              <input
                type="checkbox"
                id="autoETCheckbox"
                checked={autoET}
                onChange={(e) => setAutoET(e.target.checked)}
                className="rounded accent-cyan-500"
              />
              <label htmlFor="autoETCheckbox" className="text-[11px] text-slate-400">
                Auto-calculate from Temp & Humidity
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
                  setEvapotranspiration(parseFloat(e.target.value));
                  setActivePreset(null);
                }}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-400"
              />
            )}
          </div>
        </div>

        {/* Column 2: Geological Predictors */}
        <div className="bg-slate-900/80 p-5 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="font-bold text-sm text-emerald-300 flex items-center space-x-2">
              <Layers className="h-4 w-4 text-emerald-400" />
              <span>2. Geological Predictors</span>
            </h3>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-mono">
              Hydrogeology
            </span>
          </div>

          {/* Target Station */}
          <div>
            <label className="block text-xs text-slate-300 mb-1">Select Target DWLR Station</label>
            <select
              value={selectedStationId}
              onChange={(e) => handleStationChange(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg p-2.5 focus:border-cyan-500 focus:outline-none"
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
            <label className="block text-xs text-slate-300 mb-1">Aquifer Formation Type</label>
            <select
              value={aquiferType}
              onChange={(e) => {
                setAquiferType(e.target.value);
                setActivePreset(null);
              }}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg p-2.5 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Alluvial (Sand & Clay)">Alluvial (Indo-Gangetic / Coastal Alluvium)</option>
              <option value="Basalt (Deccan Traps)">Basalt (Deccan Traps - Fractured)</option>
              <option value="Hard Rock (Granite/Gneiss)">Hard Rock (Granite / Crystalline Gneiss)</option>
              <option value="Coastal Sandstone & Granulite">Coastal Sandstone & Granulite</option>
            </select>
          </div>

          {/* Specific Yield (Sy) */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Aquifer Specific Yield (Sy)</span>
              <span className="font-mono font-bold text-emerald-400">{specificYield}</span>
            </div>
            <input
              type="range"
              min="0.01"
              max="0.25"
              step="0.002"
              value={specificYield}
              onChange={(e) => {
                setSpecificYield(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0.01 (Hard Rock)</span>
              <span>0.05 (Basalt)</span>
              <span>0.25 (Porous Sand)</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 italic">
              *Lower specific yield means higher sensitivity to drawdown during extraction.
            </p>
          </div>

          {/* Well Depth */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Total Borewell Depth</span>
              <span className="font-mono font-bold text-slate-300">{wellDepth} meters</span>
            </div>
            <input
              type="range"
              min="50"
              max="300"
              step="10"
              value={wellDepth}
              onChange={(e) => setWellDepth(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-400"
            />
          </div>
        </div>

        {/* Column 3: Anthropogenic & Extraction */}
        <div className="bg-slate-900/80 p-5 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="font-bold text-sm text-purple-300 flex items-center space-x-2">
              <Waves className="h-4 w-4 text-purple-400" />
              <span>3. Anthropogenic Predictors</span>
            </h3>
            <span className="text-[10px] bg-purple-950 text-purple-400 border border-purple-800 px-2 py-0.5 rounded-full font-mono">
              Human Draft
            </span>
          </div>

          {/* Pumping Rate */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Daily Groundwater Extraction</span>
              <span className="font-mono font-bold text-purple-400">{pumpingDraft} m³/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="1500"
              step="25"
              value={pumpingDraft}
              onChange={(e) => {
                setPumpingDraft(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0 m³ (Natural)</span>
              <span>500 m³</span>
              <span>1500 m³ (Overdraft)</span>
            </div>
          </div>

          {/* Pumping Sector */}
          <div>
            <label className="block text-xs text-slate-300 mb-1">Extraction Sector Category</label>
            <select
              value={pumpingCategory}
              onChange={(e) => setPumpingCategory(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg p-2.5 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Low / Domestic Drinking">Low / Domestic Drinking Water</option>
              <option value="Moderate Agriculture">Moderate Agriculture (Micro-irrigation)</option>
              <option value="Heavy Agricultural (Paddy/Tube-well)">Heavy Agricultural (Flood/Paddy Borewells)</option>
              <option value="Intensive Industrial Overdraft">Intensive Industrial / Commercial Overdraft</option>
            </select>
          </div>

          {/* Managed Aquifer Recharge (MAR) */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Managed Aquifer Recharge (MAR)</span>
              <span className="font-mono font-bold text-cyan-400">{artificialRecharge} mm/day</span>
            </div>
            <input
              type="range"
              min="0"
              max="25"
              step="1"
              value={artificialRecharge}
              onChange={(e) => {
                setArtificialRecharge(parseFloat(e.target.value));
                setActivePreset(null);
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0 (None)</span>
              <span>10 (Percolation Tank)</span>
              <span>25 (Direct Injection)</span>
            </div>
          </div>

          {/* Horizon Selection */}
          <div className="pt-2 border-t border-slate-800/80">
            <label className="block text-xs text-slate-300 mb-1.5">Simulation Horizon</label>
            <div className="grid grid-cols-3 gap-2">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => setHorizonDays(d)}
                  className={`py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                    horizonDays === d
                      ? 'bg-cyan-500 border-cyan-400 text-slate-950 font-bold'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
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
            <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-800">
              <div className="text-xs text-slate-400 font-semibold mb-1">Baseline ➔ Projected Depth</div>
              <div className="text-2xl font-bold text-white flex items-center space-x-2">
                <span>{simulationResult.baseline_depth_mbgl}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span className={simulationResult.net_drawdown_m > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                  {simulationResult.projected_depth_mbgl} mbgl
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                over {simulationResult.simulation_horizon_days} days simulation
              </div>
            </div>

            {/* 2. Cumulative Drawdown */}
            <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-800">
              <div className="text-xs text-slate-400 font-semibold mb-1">Net Water Table Displacement (Δh)</div>
              <div className="text-2xl font-bold flex items-center space-x-2">
                {simulationResult.net_drawdown_m > 0 ? (
                  <>
                    <TrendingDown className="h-6 w-6 text-rose-400" />
                    <span className="text-rose-400">+{simulationResult.net_drawdown_m} m</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-6 w-6 text-emerald-400" />
                    <span className="text-emerald-400">{simulationResult.net_drawdown_m} m</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {simulationResult.net_drawdown_m > 0 ? 'Aquifer Drawdown / Depletion' : 'Net Aquifer Recharge Rise'}
              </div>
            </div>

            {/* 3. AI Risk Category Transition */}
            <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-800">
              <div className="text-xs text-slate-400 font-semibold mb-1">Random Forest Risk Transition</div>
              <div className="flex items-center space-x-2 mt-1">
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-800 text-slate-300">
                  {simulationResult.baseline_status}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                    simulationResult.simulated_status === 'Critical'
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                      : simulationResult.simulated_status === 'Semi-Critical'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  }`}
                >
                  {simulationResult.simulated_status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {simulationResult.risk_transition_occurred
                  ? '⚠️ Health classification shifted'
                  : 'Stable within category bounds'}
              </div>
            </div>

            {/* 4. Net Water Flux */}
            <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-800">
              <div className="text-xs text-slate-400 font-semibold mb-1">Net Daily Water Balance</div>
              <div className="text-2xl font-bold font-mono text-cyan-400">
                {simulationResult.net_water_balance_mm_day > 0 ? '+' : ''}
                {simulationResult.net_water_balance_mm_day} mm/day
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                PET Loss: {simulationResult.calculated_et_mm_day} mm/day
              </div>
            </div>
          </div>

          {/* Trajectory Chart & Key Predictor Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Trajectory Visualizer (Left 2 Columns) */}
            <div className="lg:col-span-2 bg-slate-900/80 p-5 rounded-xl border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-white text-sm flex items-center space-x-2">
                    <TrendingDown className="h-4 w-4 text-cyan-400" />
                    <span>Projected Water Table Trajectory vs Baseline</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Daily simulated depth response (mbgl) under active climatic & pumping stresses
                  </p>
                </div>
                <div className="flex items-center space-x-3 text-xs">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-0.5 bg-slate-400 inline-block"></span>
                    <span className="text-slate-400">Baseline</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-0.5 bg-cyan-400 inline-block"></span>
                    <span className="text-cyan-400 font-semibold">Simulated Scenario</span>
                  </div>
                </div>
              </div>

              <div className="h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={simulationResult.daily_trajectory} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="simScenarioGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="baselineGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#64748b" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#64748b" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1a2947" vertical={false} />
                    <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={{ stroke: '#1e293b' }} />
                    <YAxis
                      reversed={true}
                      domain={['dataMin - 0.5', 'dataMax + 0.5']}
                      stroke="#64748b"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={{ stroke: '#1e293b' }}
                      unit="m"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1325',
                        borderColor: '#06b6d4',
                        borderRadius: '12px',
                        fontSize: '12px',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
                      }}
                    />
                    <ReferenceLine
                      y={simulationResult.daily_trajectory[0]?.critical_threshold_mbgl}
                      stroke="#ef4444"
                      strokeDasharray="4 4"
                      label={{ value: 'Critical Threshold', fill: '#ef4444', fontSize: 10, position: 'top' }}
                    />
                    <ReferenceLine
                      y={simulationResult.daily_trajectory[0]?.safe_threshold_mbgl}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{ value: 'Safe Threshold', fill: '#10b981', fontSize: 10, position: 'top' }}
                    />
                    <Area
                      type="natural"
                      dataKey="baseline_depth_mbgl"
                      name="Baseline Depth"
                      stroke="#64748b"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#baselineGradient)"
                      dot={false}
                    />
                    <Area
                      type="natural"
                      dataKey="simulated_depth_mbgl"
                      name="Simulated Scenario"
                      stroke="#06b6d4"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#simScenarioGradient)"
                      dot={{ r: 3.5, fill: '#06b6d4', stroke: '#070b16', strokeWidth: 1.5 }}
                      activeDot={{ r: 6, fill: '#06b6d4', stroke: '#ffffff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Key Predictors Sensitivity Breakdown (Right 1 Column) */}
            <div className="bg-slate-900/80 p-5 rounded-xl border border-slate-800 shadow-xl space-y-4">
              <div>
                <h3 className="font-bold text-white text-sm flex items-center space-x-2">
                  <Cpu className="h-4 w-4 text-purple-400" />
                  <span>Key Predictor Sensitivity</span>
                </h3>
                <p className="text-xs text-slate-400">Relative impact breakdown on aquifer response</p>
              </div>

              <div className="space-y-3 pt-2">
                {simulationResult.key_predictors.map((pred, idx) => (
                  <div key={idx} className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/60">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-200">{pred.name}</span>
                      <span className="font-mono font-bold text-cyan-300">{pred.impact_pct}%</span>
                    </div>
                    <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden mb-1.5">
                      <div
                        className={`h-full rounded-full ${
                          pred.category === 'Climatic'
                            ? 'bg-gradient-to-r from-blue-500 to-cyan-400'
                            : pred.category === 'Anthropogenic'
                            ? 'bg-gradient-to-r from-purple-500 to-rose-400'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, pred.impact_pct))}%` }}
                      ></div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{pred.value_display}</span>
                      <span className="text-[10px] font-semibold text-slate-300">{pred.effect}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Scientific Summary & Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800">
              <div className="flex items-center space-x-2 text-cyan-400 text-xs font-bold uppercase tracking-wider mb-2">
                <Info className="h-4 w-4" />
                <span>Scientific Hydrogeological Assessment</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {simulationResult.scientific_summary}
              </p>
            </div>

            <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800">
              <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-2">
                <ShieldCheck className="h-4 w-4" />
                <span>Actionable Policy Recommendations</span>
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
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
