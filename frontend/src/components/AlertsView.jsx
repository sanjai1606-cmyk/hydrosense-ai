import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Radio,
  MapPin,
  Check,
  Zap,
} from 'lucide-react';

export default function AlertsView({ onAlertResolved, currentUser, onOpenLogin }) {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState(null);
  const [filterState, setFilterState] = useState('ACTIVE'); // 'ALL', 'ACTIVE', 'RESOLVED', 'CRITICAL'

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      // Fetch summary counters
      const sumRes = await axios.get('/api/alerts/summary');
      setSummary(sumRes.data);

      // Fetch alerts list
      let url = '/api/alerts/?limit=100';
      if (filterState === 'ACTIVE') url += '&is_resolved=false';
      if (filterState === 'RESOLVED') url += '&is_resolved=true';
      if (filterState === 'CRITICAL') url += '&severity=CRITICAL';

      const alertsRes = await axios.get(url);
      setAlerts(alertsRes.data);
    } catch (err) {
      console.error('Failed to load alerts', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [filterState]);

  const handleResolveAlert = async (alertId) => {
    if (!currentUser) {
      if (onOpenLogin) onOpenLogin();
      return;
    }

    try {
      setResolvingId(alertId);
      const res = await axios.patch(`/api/alerts/${alertId}/resolve`);
      
      // Update local alerts list state
      setAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, is_resolved: true, resolved_at: res.data.resolved_at } : a))
      );

      // Refresh summary
      const sumRes = await axios.get('/api/alerts/summary');
      setSummary(sumRes.data);

      if (onAlertResolved) {
        onAlertResolved();
      }
    } catch (err) {
      console.error('Failed to resolve alert', err);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Refresh */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0c1427]/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-xl">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Radio className="h-5 w-5 text-amber-400 animate-pulse" />
            <span>Real-Time Incident Audit & Sensor Telemetry Feed</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Automated event log for aquifer depletion warnings, hardware faults, and operator resolutions
          </p>
        </div>

        <button
          onClick={fetchAlerts}
          className="flex items-center space-x-2 bg-[#111e38] hover:bg-slate-700 text-slate-200 px-4 py-2.5 rounded-xl text-xs font-semibold transition self-start md:self-auto cursor-pointer border border-slate-700 shadow"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* Summary KPI Badges */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between shadow-lg">
            <div>
              <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">
                Unresolved Incidents
              </span>
              <div className="text-3xl font-extrabold text-amber-400 mt-1 font-mono">
                {summary.unresolved_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </div>

          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between shadow-lg">
            <div>
              <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">
                Critical Depletions
              </span>
              <div className="text-3xl font-extrabold text-rose-400 mt-1 font-mono">
                {summary.critical_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <ShieldAlert className="h-6 w-6" />
            </div>
          </div>

          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between shadow-lg">
            <div>
              <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">
                Warning Thresholds
              </span>
              <div className="text-3xl font-extrabold text-yellow-400 mt-1 font-mono">
                {summary.warning_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
              <Zap className="h-6 w-6" />
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center space-x-1.5 bg-[#0b1325]/80 p-1.5 rounded-xl border border-slate-800/80 self-start">
        <Filter className="h-4 w-4 text-slate-500 ml-2 mr-1" />
        <span className="text-xs text-slate-400 font-semibold mr-2">Filter:</span>
        {[
          { id: 'ACTIVE', label: 'Active Incidents' },
          { id: 'ALL', label: 'All Events' },
          { id: 'CRITICAL', label: 'Critical Only' },
          { id: 'RESOLVED', label: 'Resolved Archive' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterState(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filterState === f.id
                ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Incidents Table / List */}
      <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">
        {loading ? (
          <div className="p-12 text-center text-cyan-400 text-sm animate-pulse">
            Loading real-time audit trail...
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-16 text-center text-slate-500 space-y-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-300">No Incidents Found</h4>
            <p className="text-xs text-slate-500">All regional observation wells are operating within acceptable safety parameters.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {alerts.map((alert) => {
              const isCrit = alert.severity === 'CRITICAL';
              const isAnomaly = alert.category === 'ANOMALY';
              const isResolved = alert.is_resolved;

              return (
                <div
                  key={alert.id}
                  className={`p-5 transition flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-800/40 ${
                    !isResolved ? (isCrit ? 'bg-red-500/5' : 'bg-amber-500/5') : ''
                  }`}
                >
                  {/* Left Column: Icon & Details */}
                  <div className="flex items-start space-x-4">
                    <div
                      className={`p-2.5 rounded-xl mt-0.5 shrink-0 ${
                        isCrit
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                          : isAnomaly
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      {isCrit ? (
                        <ShieldAlert className="h-5 w-5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-black tracking-wider ${
                            isCrit
                              ? 'bg-red-500 text-slate-950'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {alert.severity}
                        </span>

                        <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                          {alert.station_id}
                        </span>

                        <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                          {alert.category}
                        </span>

                        {isResolved ? (
                          <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded font-medium flex items-center space-x-1">
                            <Check className="h-3 w-3" />
                            <span>Resolved</span>
                          </span>
                        ) : (
                          <span className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded font-medium animate-pulse">
                            Active Incident
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-slate-200">{alert.message}</p>

                      <div className="flex items-center space-x-4 text-xs text-slate-500">
                        <span className="flex items-center space-x-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{new Date(alert.timestamp).toLocaleString()}</span>
                        </span>
                        {alert.water_level_mbgl && (
                          <span>Depth: <strong className="text-slate-300">{alert.water_level_mbgl} mbgl</strong></span>
                        )}
                        {isResolved && alert.resolved_at && (
                          <span className="text-emerald-500">
                            Closed: {new Date(alert.resolved_at).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  <div className="shrink-0 flex items-center space-x-3 self-end md:self-auto">
                    {!isResolved ? (
                      <button
                        onClick={() => handleResolveAlert(alert.id)}
                        disabled={resolvingId === alert.id}
                        className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-lg shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{resolvingId === alert.id ? 'Resolving...' : 'Mark Resolved'}</span>
                      </button>
                    ) : (
                      <div className="text-xs text-slate-500 font-mono">
                        Incident Closed
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
