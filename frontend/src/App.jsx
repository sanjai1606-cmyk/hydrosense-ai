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
  Radio,
  FlaskConical,
  Sparkles,
  Lock,
  LogOut,
  User,
  Shield,
  Zap
} from 'lucide-react';
import MapView from './components/MapView.jsx';
import ForecastView from './components/ForecastView.jsx';
import AlertsView from './components/AlertsView.jsx';
import SimulationView from './components/SimulationView.jsx';
import DashboardOverview from './components/DashboardOverview.jsx';
import LoginModal from './components/LoginModal.jsx';

// Configure Axios Base URL and Authorization Header Interceptor
if (import.meta.env.VITE_API_URL) {
  axios.defaults.baseURL = import.meta.env.VITE_API_URL;
}

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('hydrosense_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default function App() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedStationForForecast, setSelectedStationForForecast] = useState(null);

  // Authentication State
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Load user from localStorage on initial render
  useEffect(() => {
    const savedUser = localStorage.getItem('hydrosense_user');
    const savedToken = localStorage.getItem('hydrosense_token');
    if (savedUser && savedToken) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('hydrosense_user');
        localStorage.removeItem('hydrosense_token');
      }
    }
  }, []);

  const handleLoginSuccess = (user, token) => {
    setCurrentUser(user);
    localStorage.setItem('hydrosense_user', JSON.stringify(user));
    localStorage.setItem('hydrosense_token', token);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('hydrosense_user');
    localStorage.removeItem('hydrosense_token');
  };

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
    <div className="min-h-screen bg-[#070b16] text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Subtle Ambient Cosmic Background Glow */}
      <div className="fixed inset-0 bg-cosmic-glow pointer-events-none z-0"></div>

      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-[#0c1427]/85 backdrop-blur-xl sticky top-0 z-50 shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3.5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-blue-600/30 flex items-center justify-center text-cyan-400 border border-cyan-500/40 shadow-glow-cyan">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-extrabold text-lg text-white tracking-tight">HydroSense AI</h1>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  v2.0 Pro
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
                Real-Time DWLR Telemetry & Aquifer Intelligence Grid
              </p>
            </div>
          </div>

          {/* Right Action Cluster: Status + User Auth Controls */}
          <div className="flex items-center space-x-3 sm:space-x-4">
            <div className="hidden md:flex items-center space-x-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-full backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold">FastAPI & ML Active</span>
            </div>

            {/* User Session Controller */}
            {currentUser ? (
              <div className="flex items-center space-x-2.5 bg-[#111e38] border border-slate-700/80 px-3 py-1.5 rounded-xl shadow-inner">
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                    <span>{currentUser.full_name?.split(' ')[0] || 'Officer'}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-extrabold uppercase ${
                        currentUser.role === 'ADMIN'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : currentUser.role === 'OPERATOR'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      }`}
                    >
                      {currentUser.role}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">{currentUser.email}</div>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Portal Login</span>
              </button>
            )}

            <button 
              onClick={fetchOverview}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/80 transition cursor-pointer border border-transparent hover:border-slate-700"
              title="Refresh Telemetry"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full relative z-10">
        {/* Navigation Tabs (Segmented Control Pill Bar) */}
        <div className="bg-[#0b1325]/80 p-1.5 rounded-2xl border border-slate-800/80 backdrop-blur-lg flex flex-wrap gap-1.5 mb-8 shadow-xl">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: Activity },
            { id: 'map', label: 'Geospatial Grid', icon: MapPin },
            { id: 'charts', label: 'AI Trend Forecast', icon: LineChart },
            { id: 'simulation', label: 'Scenario Simulator', icon: FlaskConical },
            { id: 'alerts', label: 'Incident Audit & Alerts', icon: Radio },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  isActive 
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold shadow-lg shadow-cyan-500/25' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {/* Card 1: Monitored Stations */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Monitored Wells</span>
              <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                <MapPin className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-white mb-1 font-mono tracking-tight">
              {overview ? overview.total_stations : '--'}
            </div>
            <p className="text-xs text-slate-500">Active regional DWLR telemetry stations</p>
          </div>

          {/* Card 2: Average Water Depth */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Network Average Depth</span>
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Droplets className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-white mb-1 font-mono tracking-tight">
              {overview ? `${overview.average_water_level_mbgl}` : '--'} <span className="text-sm font-normal text-slate-400 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-500">Meters below ground level</p>
          </div>

          {/* Card 3: Aquifer Health Distribution */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Aquifer Health Status</span>
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            {overview ? (
              <div className="flex space-x-2.5 text-xs font-bold pt-1 font-mono">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Safe: {overview.health_distribution.Safe || 0}</span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30">Semi: {overview.health_distribution['Semi-Critical'] || 0}</span>
                <span className="px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30">Crit: {overview.health_distribution.Critical || 0}</span>
              </div>
            ) : '--'}
            <p className="text-xs text-slate-500 mt-2.5">CGWB evaluation classification</p>
          </div>

          {/* Card 4: Active Alerts */}
          <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Active Incidents</span>
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-amber-400 mb-1 font-mono tracking-tight">
              {overview ? overview.active_alerts_count : '--'}
            </div>
            <p className="text-xs text-slate-500">Unresolved depletion warnings</p>
          </div>
        </div>

        {/* Tab 1: Dashboard Overview (Executive Command Center) */}
        {activeTab === 'overview' && (
          <DashboardOverview 
            onSelectStation={handleStationSelect}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Tab 2: Geospatial Grid (Interactive Satellite GIS Map) */}
        {activeTab === 'map' && (
          <MapView onSelectStation={handleStationSelect} />
        )}

        {/* Tab 3: AI Trend Forecast */}
        {activeTab === 'charts' && (
          <ForecastView
            selectedStationId={selectedStationForForecast?.id}
            onBackToMap={() => setActiveTab('map')}
          />
        )}

        {/* Tab 4: Scenario Simulator */}
        {activeTab === 'simulation' && (
          <SimulationView />
        )}

        {/* Tab 5: Incident Audit & Alerts */}
        {activeTab === 'alerts' && (
          <AlertsView 
            onAlertResolved={fetchOverview} 
            currentUser={currentUser}
            onOpenLogin={() => setIsLoginModalOpen(true)}
          />
        )}
      </main>

      {/* Login & Registration Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-5 bg-[#070b16] text-center text-xs text-slate-500 relative z-10">
        HydroSense AI • Real-Time Groundwater Telemetry & Predictive Simulation Platform
      </footer>
    </div>
  );
}
