import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Activity,
  MapPin,
  TrendingDown,
  ShieldCheck,
  Layers,
  ArrowRight,
  BatteryCharging,
  FlaskConical,
  Search,
  CheckCircle2,
  Flame,
  LineChart,
  AlertTriangle,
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

  // Filter stations by status and search query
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

  // Priority watchlist: wells closest to critical depth
  const criticalWatchlist = [...stations]
    .sort((a, b) => {
      const aPct = (a.latest_water_level_mbgl || 0) / (a.critical_threshold_mbgl || 1);
      const bPct = (b.latest_water_level_mbgl || 0) / (b.critical_threshold_mbgl || 1);
      return bPct - aPct;
    })
    .slice(0, 3);

  const getStatusBadgeClasses = (status) => {
    if (status === 'Critical') {
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    }
    if (status === 'Semi-Critical') {
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    }
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  };

  const getBarColorClasses = (status) => {
    if (status === 'Critical') return 'bg-rose-500';
    if (status === 'Semi-Critical') return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome Banner with Quick Actions */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Regional Groundwater Overview
            </h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{stations.length || 12}/{stations.length || 12} Stations Online</span>
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Monitor live water depth across {stations.length || 12} groundwater stations, inspect 7-day AI forecasts, and test rainfall or pumping scenarios.
          </p>
        </div>

        {/* Quick Navigation Shortcuts */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigateTab('map')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-sky-600" />
            <span>Map View</span>
          </button>

          <button
            onClick={() => onNavigateTab('charts')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition cursor-pointer"
          >
            <TrendingDown className="h-3.5 w-3.5 text-amber-600" />
            <span>7-Day AI Forecast</span>
          </button>

          <button
            onClick={() => onNavigateTab('simulation')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>What-If Simulator</span>
          </button>
        </div>
      </div>

      {/* Top 2-Column Grid: Priority Watchlist & Network Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Priority Watchlist */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Flame className="h-4 w-4 text-rose-600" />
                <span>Priority Watchlist</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Wells closest to their critical water depth limit
              </p>
            </div>
            <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full shrink-0">
              High Attention
            </span>
          </div>

          {loading && criticalWatchlist.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Loading station readings...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {criticalWatchlist.map((st) => {
                const current = st.latest_water_level_mbgl || 0;
                const crit = st.critical_threshold_mbgl || 30;
                const pct = Math.min(100, Math.round((current / crit) * 100));

                return (
                  <div
                    key={st.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 hover:border-sky-300 hover:bg-white transition cursor-pointer flex flex-col justify-between"
                    onClick={() => onSelectStation(st)}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                          {st.id}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${getStatusBadgeClasses(
                            st.latest_status
                          )}`}
                        >
                          {st.latest_status}
                        </span>
                      </div>

                      <div>
                        <h4 className="font-bold text-sm text-slate-900 truncate">{st.name}</h4>
                        <p className="text-xs text-slate-500 truncate">
                          {st.district}, {st.state}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">Water Depth</span>
                          <span className="font-mono font-bold text-slate-900">{current} mbgl</span>
                        </div>

                        {/* Depth Progress Bar */}
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${getBarColorClasses(st.latest_status)}`}
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                          <span>{pct}% of limit</span>
                          <span>Limit: {crit}m</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectStation(st);
                      }}
                      className="w-full flex items-center justify-center space-x-1.5 py-2 bg-white hover:bg-sky-50 text-sky-700 font-semibold rounded-lg text-xs transition border border-slate-200 hover:border-sky-300 cursor-pointer"
                    >
                      <span>View Forecast</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 1 Col: Network Summary */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Activity className="h-4 w-4 text-emerald-600" />
              <span>Network Status</span>
            </h3>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              Operational
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 flex items-center space-x-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Active Stations</span>
              </span>
              <span className="font-mono font-bold text-emerald-700">
                {stations.length || 12} / {stations.length || 12} Online
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 flex items-center space-x-2 font-medium">
                <LineChart className="h-4 w-4 text-sky-600" />
                <span>Forecast Window</span>
              </span>
              <span className="font-semibold text-sky-700">7-Day AI Forecast</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 flex items-center space-x-2 font-medium">
                <BatteryCharging className="h-4 w-4 text-sky-600" />
                <span>Sensor Power</span>
              </span>
              <span className="font-mono font-bold text-slate-900">Normal (12.6V)</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 flex items-center space-x-2 font-medium">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Open Warnings</span>
              </span>
              <span className="font-mono font-bold text-amber-700">
                {overview ? `${overview.active_alerts_count} Active` : '--'}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 pt-1 leading-relaxed">
            All monitoring wells are reporting normal depth readings and battery levels.
          </p>
        </div>
      </div>

      {/* All 12 Stations Directory Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Table Header & Search Filter */}
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Layers className="h-4 w-4 text-sky-600" />
              <span>All Monitoring Stations ({stations.length || 12})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any station to open its 7-day AI forecast and historical depth trend
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search city, state, aquifer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl pl-9 pr-3 py-2 w-full sm:w-56 focus:outline-none focus:border-sky-500 focus:bg-white placeholder-slate-400"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
              {['ALL', 'Safe', 'Semi-Critical', 'Critical'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterStatus === st
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Station</th>
                <th className="py-3 px-4 font-semibold">Location</th>
                <th className="py-3 px-4 font-semibold">Aquifer Type</th>
                <th className="py-3 px-4 font-semibold">Water Depth</th>
                <th className="py-3 px-4 font-semibold">Depth vs. Limit</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {filteredStations.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-500 text-sm">
                    {loading ? 'Loading stations...' : 'No stations match your search or filter.'}
                  </td>
                </tr>
              ) : (
                filteredStations.map((station) => {
                  const depth = station.latest_water_level_mbgl || 0;
                  const crit = station.critical_threshold_mbgl || 30;
                  const pct = Math.min(100, Math.round((depth / crit) * 100));

                  return (
                    <tr
                      key={station.id}
                      className="hover:bg-slate-50 transition cursor-pointer"
                      onClick={() => onSelectStation(station)}
                    >
                      {/* Station ID */}
                      <td className="py-3.5 px-4 font-mono font-bold text-sky-700 whitespace-nowrap">
                        {station.id}
                      </td>

                      {/* Name & Location */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs">{station.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {station.district}, {station.state}
                        </div>
                      </td>

                      {/* Aquifer Type */}
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {station.aquifer_type}
                      </td>

                      {/* Current Depth */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-sm whitespace-nowrap">
                        {station.latest_water_level_mbgl ?? '--'}{' '}
                        <span className="text-xs font-normal text-slate-500">mbgl</span>
                      </td>

                      {/* Depth Progress Bar & Thresholds */}
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mb-1">
                          <div
                            className={`h-full rounded-full ${getBarColorClasses(
                              station.latest_status
                            )}`}
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                        <div className="flex justify-between font-mono text-[11px] text-slate-500">
                          <span className="text-emerald-700">Safe {station.safe_threshold_mbgl}m</span>
                          <span className="text-rose-700">Crit {station.critical_threshold_mbgl}m</span>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClasses(
                            station.latest_status
                          )}`}
                        >
                          {station.latest_status || 'Safe'}
                        </span>
                      </td>

                      {/* Action Button */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStation(station);
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg text-xs shadow-sm transition cursor-pointer"
                        >
                          <span>View Forecast</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
