import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Droplets, 
  Activity, 
  AlertTriangle, 
  ShieldCheck, 
  RefreshCw, 
  MapPin, 
  LineChart, 
  Radio
} from 'lucide-react';
import MapView from './components/MapView.jsx';

export default function App() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedStationForForecast, setSelectedStationForForecast] = useState(null);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/analytics/overview');
      setOverview(res.data);
    } catch (err) {
      console.error("Failed to load overview data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleStationSelect = (station) => {
    setSelectedStationForForecast(station);
    setActiveTab('charts');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-cyan-500/20 flex items-center justify-center text-cyan-400 border border-cyan-500/40">
              <Droplets className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white">AquaDWLR AI</h1>
              <p className="text-xs text-slate-400">Real-Time Groundwater Evaluation & Forecast</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>FastAPI & ML Engine Online</span>
            </div>
            <button 
              onClick={fetchOverview}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title="Refresh Data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* Navigation Tabs */}
        <div className="flex space-x-2 mb-8 border-b border-slate-800 pb-2">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: Activity },
            { id: 'map', label: 'Geospatial Map', icon: MapPin },
            { id: 'charts', label: 'AI Trend Forecast (Day 17)', icon: LineChart },
            { id: 'alerts', label: 'Incident Audit (Day 18)', icon: Radio },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                  isActive 
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-lg shadow-cyan-500/20' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live KPI Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Card 1: Monitored Stations */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Monitored Wells</span>
              <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
                <MapPin className="h-5 w-5" />
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {overview ? overview.total_stations : '--'}
            </div>
            <p className="text-xs text-slate-500">Active regional DWLR sensors</p>
          </div>

          {/* Card 2: Average Water Depth */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Average Depth</span>
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                <Droplets className="h-5 w-5" />
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {overview ? `${overview.average_water_level_mbgl} mbgl` : '--'}
            </div>
            <p className="text-xs text-slate-500">Meters below ground level</p>
          </div>

          {/* Card 3: Aquifer Health Distribution */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Health Status</span>
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
            </div>
            {overview ? (
              <div className="flex space-x-3 text-xs font-semibold pt-1">
                <span className="text-emerald-400">Safe: {overview.health_distribution.Safe || 0}</span>
                <span className="text-amber-400">Semi: {overview.health_distribution['Semi-Critical'] || 0}</span>
                <span className="text-red-400">Crit: {overview.health_distribution.Critical || 0}</span>
              </div>
            ) : '--'}
            <p className="text-xs text-slate-500 mt-2">CGWB evaluation classification</p>
          </div>

          {/* Card 4: Active Alerts */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Incidents</span>
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
            <div className="text-3xl font-bold text-amber-400 mb-1">
              {overview ? overview.active_alerts_count : '--'}
            </div>
            <p className="text-xs text-slate-500">Unresolved depletion warnings</p>
          </div>
        </div>

        {/* Tab 1: Overview Tab (Shows Map directly) */}
        {(activeTab === 'overview' || activeTab === 'map') && (
          <MapView onSelectStation={handleStationSelect} />
        )}

        {/* Tab 2: AI Trend Forecast (Coming in Day 17) */}
        {activeTab === 'charts' && (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-8 text-center">
            <div className="max-w-md mx-auto">
              <div className="h-12 w-12 rounded-full bg-cyan-500/10 text-cyan-400 mx-auto flex items-center justify-center mb-4">
                <LineChart className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">AI Trend & Forecasting Engine</h3>
              {selectedStationForForecast ? (
                <p className="text-sm text-cyan-400 mb-4">
                  Selected Station: {selectedStationForForecast.name} ({selectedStationForForecast.id})
                </p>
              ) : (
                <p className="text-sm text-slate-400 mb-4">
                  Select a station from the map to inspect its 90-day time-series history and 7-day XGBoost forecast.
                </p>
              )}
              <div className="text-xs text-slate-500 bg-slate-900/80 p-3 rounded-lg border border-slate-800 font-mono">
                Day 17 Deliverable: Recharts SVG Visualizer with Confidence Intervals!
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Incident Audit (Coming in Day 18) */}
        {activeTab === 'alerts' && (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-8 text-center">
            <div className="max-w-md mx-auto">
              <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center mb-4">
                <Radio className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Live Incident Audit & Telemetry Feed</h3>
              <p className="text-sm text-slate-400 mb-4">
                Real-time event log for sensor anomalies and critical aquifer depletion alerts.
              </p>
              <div className="text-xs text-slate-500 bg-slate-900/80 p-3 rounded-lg border border-slate-800 font-mono">
                Day 18 Deliverable: Interactive Alert Resolution & Audit Feed!
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-4 bg-slate-950 text-center text-xs text-slate-500">
        DWLR Real-Time Groundwater Resource Evaluation Platform • Leaflet GIS & FastAPI Powered
      </footer>
    </div>
  );
}
