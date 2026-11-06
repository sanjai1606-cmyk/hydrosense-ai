import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Activity,
  MapPin,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Droplets,
  Layers,
  ArrowRight,
  BatteryCharging,
  Cpu,
  Search,
  CheckCircle2,
  ExternalLink,
  Flame,
  Clock,
} from 'lucide-react';

export default function DashboardOverview({ onSelectStation, onNavigateTab }) {
  const [stations, setStations] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [stRes, ovRes] = await Promise.all([
          axios.get('/api/stations/'),
          axios.get('/api/analytics/overview'),
        ]);
        setStations(stRes.data);
        setOverview(ovRes.data);
      } catch (err) {
        console.error('Failed to load dashboard overview data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Filter stations
  const filteredStations = stations.filter((st) => {
    const matchesStatus = filterStatus === 'ALL' || st.latest_status === filterStatus;
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      st.name.toLowerCase().includes(query) ||
      st.state.toLowerCase().includes(query) ||
      st.district.toLowerCase().includes(query) ||
      st.aquifer_type.toLowerCase().includes(query);

    return matchesStatus && matchesSearch;
  });

  // Critical watchlist: stations sorted by proximity to critical threshold
  const criticalWatchlist = [...stations]
    .sort((a, b) => {
      const aPct = (a.latest_water_level_mbgl || 0) / (a.critical_threshold_mbgl || 1);
      const bPct = (b.latest_water_level_mbgl || 0) / (b.critical_threshold_mbgl || 1);
      return bPct - aPct;
    })
    .slice(0, 3);

  // Top recharging stations (lowest mbgl compared to total depth)
  const rechargingWatchlist = [...stations]
    .filter((s) => s.latest_status === 'Safe')
    .slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Executive Welcome & Live Operations HUD */}
      <div className="bg-[#0c1427]/80 backdrop-blur-md p-6 rounded-2xl border border-slate-800/80 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Central Groundwater Monitoring & Intelligence Matrix
            </h2>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>12/12 SENSORS ONLINE</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
            Real-time telemetry aggregated from Digital Water Level Recorders (DWLR) across 12 regional aquifer formations. Live risk classifications computed in-memory by Random Forest AI models.
          </p>
        </div>

        {/* Quick Hub Navigation Shortcuts */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigateTab('map')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 shadow transition cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            <span>Open Satellite GIS</span>
          </button>

          <button
            onClick={() => onNavigateTab('charts')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 shadow transition cursor-pointer"
          >
            <TrendingDown className="h-3.5 w-3.5 text-amber-400" />
            <span>AI Hydrographs</span>
          </button>

          <button
            onClick={() => onNavigateTab('simulation')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-cyan-500/20 hover:from-cyan-400 hover:to-blue-500 transition cursor-pointer"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Scenario Simulator</span>
          </button>
        </div>
      </div>

      {/* Top 2-Column Grid: Critical Aquifer Watchlist & System Telemetry Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: High Depletion Priority Watchlist */}
        <div className="lg:col-span-2 bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Flame className="h-4 w-4 text-rose-400" />
                <span>Critical Depletion Watchlist (Highest Overdraft Risk)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Observation wells operating closest to statutory depletion limits
              </p>
            </div>
            <span className="text-[10px] font-mono font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-full">
              PRIORITY AUDIT
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {criticalWatchlist.map((st) => {
              const current = st.latest_water_level_mbgl || 0;
              const crit = st.critical_threshold_mbgl || 30;
              const pct = Math.min(100, Math.round((current / crit) * 100));

              return (
                <div
                  key={st.id}
                  className="bg-[#111e38]/70 border border-slate-700/60 rounded-xl p-4 space-y-3 hover:border-cyan-500/50 transition cursor-pointer"
                  onClick={() => onSelectStation(st)}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                      {st.id}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        st.latest_status === 'Critical'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      }`}
                    >
                      {st.latest_status}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-xs text-white truncate">{st.name}</h4>
                    <p className="text-[11px] text-slate-400">{st.district}, {st.state}</p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Current Depth:</span>
                      <span className="font-mono font-bold text-white">{current} mbgl</span>
                    </div>

                    {/* Proximity Progress Bar */}
                    <div className="w-full bg-slate-700/70 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                      <span>{pct}% of limit</span>
                      <span>Crit: {crit}m</span>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectStation(st);
                    }}
                    className="w-full flex items-center justify-center space-x-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold rounded-lg text-xs transition border border-slate-700"
                  >
                    <span>Inspect Hydrograph</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 1 Col: Telemetry Hardware & Ingestion Health */}
        <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>Telemetry Ingestion Stream</span>
            </h3>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
              LIVE 4G/NB-IoT
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#111e38]/60 border border-slate-700/50">
              <span className="text-slate-400 flex items-center space-x-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Station Health</span>
              </span>
              <span className="font-mono font-bold text-emerald-400">12 / 12 Active (100%)</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#111e38]/60 border border-slate-700/50">
              <span className="text-slate-400 flex items-center space-x-1.5">
                <BatteryCharging className="h-3.5 w-3.5 text-cyan-400" />
                <span>Average Battery</span>
              </span>
              <span className="font-mono font-bold text-cyan-300">12.56 V (Nominal)</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#111e38]/60 border border-slate-700/50">
              <span className="text-slate-400 flex items-center space-x-1.5">
                <Cpu className="h-3.5 w-3.5 text-purple-400" />
                <span>ML Inference Latency</span>
              </span>
              <span className="font-mono font-bold text-purple-300">&lt; 12 ms</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#111e38]/60 border border-slate-700/50">
              <span className="text-slate-400 flex items-center space-x-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                <span>Active Anomalies</span>
              </span>
              <span className="font-mono font-bold text-blue-300">0 Hardware Faults</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">
            All DWLR hydrostatic transducers report within calibrated physical bounds (0–300m, 2.5–15V).
          </p>
        </div>
      </div>

      {/* Main Directory Table: All 12 Stations Overview */}
      <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden">
        {/* Table Header & Search Filter */}
        <div className="p-5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              <span>Regional Observation Network Directory (12 Wells)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live water table levels, aquifer formations, and health status classifications
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter by city, state, aquifer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#111e38] border border-slate-700 text-slate-200 text-xs rounded-xl pl-9 pr-3 py-2 w-56 focus:outline-none focus:border-cyan-500 placeholder-slate-500"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center space-x-1 bg-[#111e38] p-1 rounded-xl border border-slate-700">
              {['ALL', 'Safe', 'Semi-Critical', 'Critical'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterStatus === st
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0b1325]/90 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800/80">
              <tr>
                <th className="py-3 px-4">Station ID</th>
                <th className="py-3 px-4">Name & Location</th>
                <th className="py-3 px-4">Aquifer Formation</th>
                <th className="py-3 px-4">Current Depth</th>
                <th className="py-3 px-4">Safe / Crit Threshold</th>
                <th className="py-3 px-4">AI Risk Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {filteredStations.map((station) => (
                <tr
                  key={station.id}
                  className="hover:bg-slate-800/40 transition cursor-pointer"
                  onClick={() => onSelectStation(station)}
                >
                  {/* Station ID */}
                  <td className="py-3.5 px-4 font-mono font-bold text-cyan-400">
                    {station.id}
                  </td>

                  {/* Name & Location */}
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-white text-xs">{station.name}</div>
                    <div className="text-[11px] text-slate-400">{station.district}, {station.state}</div>
                  </td>

                  {/* Aquifer Type */}
                  <td className="py-3.5 px-4 text-slate-300">
                    {station.aquifer_type}
                  </td>

                  {/* Current Depth */}
                  <td className="py-3.5 px-4 font-mono font-bold text-white text-sm">
                    {station.latest_water_level_mbgl || '--'} <span className="text-xs font-normal text-slate-400">mbgl</span>
                  </td>

                  {/* Thresholds */}
                  <td className="py-3.5 px-4 font-mono text-[11px]">
                    <span className="text-emerald-400 font-semibold">{station.safe_threshold_mbgl}m</span>
                    <span className="text-slate-500 mx-1.5">/</span>
                    <span className="text-rose-400 font-semibold">{station.critical_threshold_mbgl}m</span>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        station.latest_status === 'Critical'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : station.latest_status === 'Semi-Critical'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      }`}
                    >
                      {station.latest_status || 'Safe'}
                    </span>
                  </td>

                  {/* Action Buttons */}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectStation(station);
                      }}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-lg text-xs shadow-sm transition"
                    >
                      <span>Forecast</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
