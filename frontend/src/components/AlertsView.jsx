import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Radio,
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
      const sumRes = await axios.get('/api/alerts/summary');
      setSummary(sumRes.data);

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

      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId ? { ...a, is_resolved: true, resolved_at: res.data.resolved_at } : a
        )
      );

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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <Radio className="h-5 w-5 text-amber-600" />
            <span>Alerts &amp; Incident Feed</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Water level warnings, station anomalies, and resolved field actions
          </p>
        </div>

        <button
          onClick={fetchAlerts}
          className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded-xl text-xs font-semibold transition self-start md:self-auto cursor-pointer border border-slate-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-sky-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Summary KPI Badges */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-500 font-semibold block">
                Active Alerts
              </span>
              <div className="text-3xl font-bold text-amber-600 mt-1 font-mono">
                {summary.unresolved_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-500 font-semibold block">
                Critical Alerts
              </span>
              <div className="text-3xl font-bold text-rose-600 mt-1 font-mono">
                {summary.critical_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
              <ShieldAlert className="h-6 w-6" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-500 font-semibold block">
                Warning Alerts
              </span>
              <div className="text-3xl font-bold text-slate-900 mt-1 font-mono">
                {summary.warning_alerts}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
              <Zap className="h-6 w-6" />
            </div>
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm w-fit">
        <div className="flex items-center space-x-1.5 px-2 text-slate-500">
          <Filter className="h-3.5 w-3.5" />
          <span className="text-xs font-semibold">Filter:</span>
        </div>
        {[
          { id: 'ACTIVE', label: 'Active' },
          { id: 'ALL', label: 'All' },
          { id: 'CRITICAL', label: 'Critical' },
          { id: 'RESOLVED', label: 'Resolved' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterState(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filterState === f.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Incidents List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sky-600 text-sm font-medium animate-pulse">
            Loading alerts...
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-14 text-center text-slate-500 space-y-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900">No Alerts Found</h4>
            <p className="text-xs text-slate-500">
              All stations in this view are operating within safe water depth limits.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {alerts.map((alert) => {
              const isCrit = alert.severity === 'CRITICAL';
              const isResolved = alert.is_resolved;

              return (
                <div
                  key={alert.id}
                  className={`p-5 transition flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 ${
                    !isResolved ? (isCrit ? 'bg-rose-50/40' : 'bg-amber-50/40') : ''
                  }`}
                >
                  {/* Left Column: Icon & Details */}
                  <div className="flex items-start space-x-4">
                    <div
                      className={`p-2.5 rounded-xl mt-0.5 shrink-0 ${
                        isCrit
                          ? 'bg-rose-50 text-rose-600 border border-rose-200'
                          : 'bg-amber-50 text-amber-600 border border-amber-200'
                      }`}
                    >
                      {isCrit ? (
                        <ShieldAlert className="h-5 w-5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wide ${
                            isCrit
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {alert.severity}
                        </span>

                        <span className="text-xs font-mono font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                          {alert.station_id}
                        </span>

                        <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          {alert.category}
                        </span>

                        {isResolved ? (
                          <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-medium flex items-center space-x-1">
                            <Check className="h-3 w-3" />
                            <span>Resolved</span>
                          </span>
                        ) : (
                          <span className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full font-medium">
                            Active
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-slate-900">{alert.message}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="flex items-center space-x-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{new Date(alert.timestamp).toLocaleString()}</span>
                        </span>
                        {alert.water_level_mbgl && (
                          <span>
                            Water Depth:{' '}
                            <strong className="text-slate-800 font-mono">
                              {alert.water_level_mbgl} mbgl
                            </strong>
                          </span>
                        )}
                        {isResolved && alert.resolved_at && (
                          <span className="text-emerald-700">
                            Resolved: {new Date(alert.resolved_at).toLocaleTimeString()}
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
                        className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          {resolvingId === alert.id
                            ? 'Resolving...'
                            : currentUser
                            ? 'Resolve'
                            : 'Sign In to Resolve'}
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">Closed</span>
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
