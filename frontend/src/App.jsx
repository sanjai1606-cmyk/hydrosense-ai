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
  Lock,
  LogOut,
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
      console.error('Failed to load overview data', err);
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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-sky-600 selection:text-white">
      {/* Sticky Light Header */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
              <Droplets className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg text-slate-900 tracking-tight truncate">
                HydroSense AI
              </h1>
              <p className="text-xs text-slate-500 font-medium hidden sm:block truncate">
                Groundwater Monitoring &amp; Forecasting
              </p>
            </div>
          </div>

          {/* Right Action Cluster: Network Status + Auth + Refresh */}
          <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">
            <div className="hidden md:flex items-center space-x-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="font-semibold">Live Network</span>
            </div>

            {/* User Session Controller */}
            {currentUser ? (
              <div className="flex items-center space-x-2.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
                    <span>{currentUser.full_name?.split(' ')[0] || 'Officer'}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold uppercase ${
                        currentUser.role === 'ADMIN'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : currentUser.role === 'OPERATOR'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {currentUser.role}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{currentUser.email}</div>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-slate-200/70 transition cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              onClick={fetchOverview}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition cursor-pointer border border-slate-200 bg-white"
              title="Refresh Data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-sky-600' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full">
        {/* Segmented Navigation Tabs */}
        <nav
          aria-label="Primary navigation"
          className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-1.5 mb-6 sm:mb-8"
        >
          {[
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'map', label: 'Map View', icon: MapPin },
            { id: 'charts', label: 'AI Forecast', icon: LineChart },
            { id: 'simulation', label: 'What-If Simulator', icon: FlaskConical },
            { id: 'alerts', label: 'Alerts', icon: Radio },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* 4 Clean KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-6 sm:mb-8">
          {/* Card 1: Monitored Stations */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">Monitored Stations</span>
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
                <MapPin className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900 mb-1 font-mono tracking-tight">
              {overview ? overview.total_stations : '--'}
            </div>
            <p className="text-xs text-slate-500">Active groundwater monitoring wells</p>
          </div>

          {/* Card 2: Average Water Depth */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">Water Depth (mbgl)</span>
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
                <Droplets className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900 mb-1 font-mono tracking-tight">
              {overview ? `${overview.average_water_level_mbgl}` : '--'}{' '}
              <span className="text-sm font-medium text-slate-500 font-sans">mbgl</span>
            </div>
            <p className="text-xs text-slate-500">Average meters below ground level</p>
          </div>

          {/* Card 3: Aquifer Health */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">Aquifer Health</span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            {overview ? (
              <div className="flex flex-wrap gap-1.5 text-xs font-semibold pt-1">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Safe: {overview.health_distribution.Safe || 0}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                  Semi: {overview.health_distribution['Semi-Critical'] || 0}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                  Crit: {overview.health_distribution.Critical || 0}
                </span>
              </div>
            ) : (
              <div className="text-2xl font-bold text-slate-400">--</div>
            )}
            <p className="text-xs text-slate-500 mt-2.5">Station status breakdown</p>
          </div>

          {/* Card 4: Active Alerts */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">Active Alerts</span>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-amber-600 mb-1 font-mono tracking-tight">
              {overview ? overview.active_alerts_count : '--'}
            </div>
            <p className="text-xs text-slate-500">Unresolved water level warnings</p>
          </div>
        </div>

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <DashboardOverview
            onSelectStation={handleStationSelect}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Tab 2: Map View */}
        {activeTab === 'map' && <MapView onSelectStation={handleStationSelect} />}

        {/* Tab 3: AI Forecast */}
        {activeTab === 'charts' && (
          <ForecastView
            selectedStationId={selectedStationForForecast?.id}
            onBackToMap={() => setActiveTab('map')}
          />
        )}

        {/* Tab 4: What-If Simulator */}
        {activeTab === 'simulation' && <SimulationView />}

        {/* Tab 5: Alerts */}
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

      {/* Clean Light Footer */}
      <footer className="border-t border-slate-200 py-5 bg-white text-center text-xs text-slate-500">
        HydroSense AI &bull; Groundwater Monitoring &amp; Forecasting
      </footer>
    </div>
  );
}
