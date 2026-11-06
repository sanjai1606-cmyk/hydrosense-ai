import React, { useState, useEffect, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import {
  MapPin,
  Droplets,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Layers,
  Compass,
  ArrowRight,
  Search,
  Satellite,
  Moon,
  Mountain,
  Radio,
  Maximize2,
  Activity,
  Zap,
} from 'lucide-react';

// Custom Map Controller to smoothly Fly-To coordinates
function MapCameraController({ targetCoords, zoomLevel }) {
  const map = useMap();
  useEffect(() => {
    if (targetCoords) {
      map.flyTo(targetCoords, zoomLevel || 8, { duration: 1.2 });
    }
  }, [targetCoords, zoomLevel, map]);
  return null;
}

// Custom High-Tech SVG Marker with Radar Beacon and Integrated Depth Badge
const createRealtimeMarker = (station, isSelected) => {
  const status = station.latest_status || 'Safe';
  const depth = station.latest_water_level_mbgl || '--';

  const colorConfig = {
    'Safe': { bg: '#10b981', ring: 'rgba(16, 185, 129, 0.45)', text: '#10b981' },
    'Semi-Critical': { bg: '#f59e0b', ring: 'rgba(245, 158, 11, 0.45)', text: '#f59e0b' },
    'Critical': { bg: '#ef4444', ring: 'rgba(239, 68, 68, 0.55)', text: '#ef4444' },
    'Over-Exploited': { bg: '#a855f7', ring: 'rgba(168, 85, 247, 0.5)', text: '#a855f7' },
  };

  const cfg = colorConfig[status] || colorConfig['Safe'];
  const isCritical = status === 'Critical';

  return L.divIcon({
    className: 'custom-realtime-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
        <!-- Pulsing Radar Sonar Beacon Ring -->
        <div style="
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: ${isSelected ? '48px' : '36px'};
          height: ${isSelected ? '48px' : '36px'};
          border-radius: 50%;
          background: ${cfg.ring};
          animation: ${isCritical ? 'ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite' : 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'};
          pointer-events: none;
        "></div>

        <!-- Floating Live Depth Badge -->
        <div style="
          background: #0b1325;
          border: 1.5px solid ${cfg.bg};
          color: ${cfg.bg};
          font-family: 'JetBrains Mono', monospace;
          font-weight: 800;
          font-size: 10px;
          padding: 1.5px 5px;
          border-radius: 6px;
          box-shadow: 0 4px 10px rgba(0,0,0,0.6);
          white-space: nowrap;
          margin-bottom: 2px;
          letter-spacing: -0.3px;
        ">
          ${depth}m
        </div>

        <!-- Core Telemetry Pin Head -->
        <div style="
          width: ${isSelected ? '22px' : '18px'};
          height: ${isSelected ? '22px' : '18px'};
          border-radius: 50%;
          background: ${cfg.bg};
          border: 3px solid ${isSelected ? '#ffffff' : '#070b16'};
          box-shadow: 0 0 16px ${cfg.bg};
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        ">
          <div style="width: 5px; height: 5px; border-radius: 50%; background: #ffffff;"></div>
        </div>
      </div>
    `,
    iconSize: [60, 52],
    iconAnchor: [30, 48],
    popupAnchor: [0, -44],
  });
};

export default function MapView({ onSelectStation }) {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStation, setSelectedStation] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [basemapMode, setBasemapMode] = useState('satellite'); // 'satellite', 'dark', 'topo'
  const [showStressZones, setShowStressZones] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cameraTarget, setCameraTarget] = useState(null);

  const indiaCenter = [21.5, 78.9];

  useEffect(() => {
    const fetchStations = async () => {
      try {
        setLoading(true);
        const res = await axios.get('/api/stations/');
        setStations(res.data);
        if (res.data.length > 0) {
          setSelectedStation(res.data[0]);
        }
      } catch (err) {
        console.error('Failed to load stations for map', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStations();
  }, []);

  // Filter stations by status AND search query
  const filteredStations = stations.filter((st) => {
    const matchesStatus = statusFilter === 'ALL' || st.latest_status === statusFilter;
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      st.name.toLowerCase().includes(query) ||
      st.state.toLowerCase().includes(query) ||
      st.district.toLowerCase().includes(query) ||
      st.aquifer_type.toLowerCase().includes(query);

    return matchesStatus && matchesSearch;
  });

  const handleSelectStation = (station) => {
    setSelectedStation(station);
    setCameraTarget([station.latitude, station.longitude]);
  };

  const handleResetView = () => {
    setCameraTarget([...indiaCenter]);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Search HUD */}
      <div className="bg-[#0c1427]/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Compass className="h-5 w-5 text-cyan-400" />
            <h2 className="text-xl font-bold text-white tracking-tight">
              Real-Time DWLR Geospatial Observation Grid
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center space-x-1">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping"></span>
              <span>LIVE GIS</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Satellite & hydrogeological monitoring across 12 regional borewells with automated telemetry ingestion
          </p>
        </div>

        {/* Search & Quick Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search well, district, state..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#111e38] border border-slate-700/80 text-slate-200 text-xs rounded-xl pl-9 pr-3 py-2 w-56 focus:outline-none focus:border-cyan-500 placeholder-slate-500 shadow-inner"
            />
          </div>

          {/* Status Filter Buttons */}
          <div className="flex items-center space-x-1 bg-[#111e38] p-1 rounded-xl border border-slate-700/80">
            {['ALL', 'Safe', 'Semi-Critical', 'Critical'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Map (Left 70%) & Selected Station Card (Right 30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leaflet Map Container */}
        <div className="lg:col-span-2 h-[580px] rounded-2xl overflow-hidden border border-slate-800/80 shadow-2xl relative">
          {loading && (
            <div className="absolute inset-0 bg-[#070b16]/80 z-30 flex items-center justify-center backdrop-blur-sm">
              <span className="text-cyan-400 text-sm font-semibold animate-pulse">
                Establishing GIS Telemetry Uplink...
              </span>
            </div>
          )}

          {/* Top-Right Floating Map Layer & Basemap Switcher */}
          <div className="absolute top-4 right-4 z-[400] bg-[#0c1427]/90 backdrop-blur-md border border-slate-700/80 rounded-xl p-1.5 flex items-center space-x-1 shadow-2xl">
            <button
              onClick={() => setBasemapMode('satellite')}
              title="Satellite Imagery"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'satellite'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Satellite className="h-3.5 w-3.5" />
              <span>Satellite</span>
            </button>

            <button
              onClick={() => setBasemapMode('dark')}
              title="Dark High-Contrast Canvas"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'dark'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark Canvas</span>
            </button>

            <button
              onClick={() => setBasemapMode('topo')}
              title="Topographic Terrain"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'topo'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Mountain className="h-3.5 w-3.5" />
              <span>Topo</span>
            </button>
          </div>

          {/* Top-Left Floating Controls: Reset India & Stress Zones Toggle */}
          <div className="absolute top-4 left-4 z-[400] flex flex-col space-y-2">
            <button
              onClick={handleResetView}
              className="bg-[#0c1427]/90 backdrop-blur-md border border-slate-700/80 hover:border-cyan-500 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-xl flex items-center space-x-1.5 transition cursor-pointer hover:bg-slate-800"
            >
              <Maximize2 className="h-3.5 w-3.5 text-cyan-400" />
              <span>All India View</span>
            </button>

            <button
              onClick={() => setShowStressZones(!showStressZones)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border shadow-xl flex items-center space-x-1.5 transition cursor-pointer backdrop-blur-md ${
                showStressZones
                  ? 'bg-cyan-950/80 border-cyan-500/80 text-cyan-300'
                  : 'bg-[#0c1427]/90 border-slate-700/80 text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Stress Zones: {showStressZones ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Map Component */}
          <MapContainer
            center={indiaCenter}
            zoom={5}
            scrollWheelZoom={true}
            className="h-full w-full"
            style={{ background: '#070b16' }}
          >
            {/* Camera Controller for Smooth Fly-To */}
            <MapCameraController targetCoords={cameraTarget} zoomLevel={cameraTarget ? 8 : 5} />

            {/* Dynamic Basemap Layer Switching */}
            {basemapMode === 'satellite' && (
              <>
                <TileLayer
                  attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={17}
                />
                {/* Overlay Boundaries and City Labels */}
                <TileLayer
                  attribution='Reference &copy; Esri'
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={17}
                />
              </>
            )}

            {basemapMode === 'dark' && (
              <TileLayer
                attribution='Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
                maxZoom={16}
              />
            )}

            {basemapMode === 'topo' && (
              <TileLayer
                attribution='Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
                maxZoom={16}
              />
            )}

            {/* Aquifer Drawdown Stress Influence Rings */}
            {showStressZones &&
              filteredStations.map((station) => {
                const isCrit = station.latest_status === 'Critical';
                const isSemi = station.latest_status === 'Semi-Critical';
                const strokeColor = isCrit ? '#ef4444' : isSemi ? '#f59e0b' : '#10b981';

                return (
                  <Circle
                    key={`stress-${station.id}`}
                    center={[station.latitude, station.longitude]}
                    radius={isCrit ? 65000 : 45000}
                    pathOptions={{
                      color: strokeColor,
                      fillColor: strokeColor,
                      fillOpacity: isCrit ? 0.2 : 0.1,
                      weight: 1.5,
                      dashArray: '4 4',
                    }}
                  />
                );
              })}

            {/* Real-time Telemetry Markers */}
            {filteredStations.map((station) => {
              const isSelected = selectedStation?.id === station.id;

              return (
                <Marker
                  key={station.id}
                  position={[station.latitude, station.longitude]}
                  icon={createRealtimeMarker(station, isSelected)}
                  eventHandlers={{
                    click: () => handleSelectStation(station),
                  }}
                >
                  <Popup className="custom-leaflet-popup">
                    <div className="p-1 text-slate-900 font-sans min-w-[190px]">
                      <div className="flex items-center justify-between border-b pb-1 mb-1.5">
                        <span className="font-mono text-[10px] font-bold text-cyan-800 bg-cyan-100 px-1.5 py-0.5 rounded">
                          {station.id}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            station.latest_status === 'Critical'
                              ? 'bg-red-100 text-red-700'
                              : station.latest_status === 'Semi-Critical'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {station.latest_status || 'Safe'}
                        </span>
                      </div>

                      <h4 className="font-bold text-xs text-slate-900">{station.name}</h4>
                      <p className="text-[11px] text-slate-600">{station.district}, {station.state}</p>

                      <div className="mt-2 p-1.5 bg-slate-100 rounded flex justify-between items-center text-xs">
                        <span className="text-slate-600">Current Depth:</span>
                        <span className="font-mono font-bold text-cyan-800">
                          {station.latest_water_level_mbgl || '--'} mbgl
                        </span>
                      </div>

                      <button
                        onClick={() => handleSelectStation(station)}
                        className="w-full mt-2 bg-slate-900 hover:bg-slate-800 text-white font-bold py-1 px-2 rounded text-[11px] transition"
                      >
                        Inspect Telemetry Details →
                      </button>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>

          {/* Floating Map Legend (Bottom-Left) */}
          <div className="absolute bottom-4 left-4 z-[400] bg-[#0c1427]/90 backdrop-blur-md border border-slate-700/80 rounded-xl p-3 text-xs shadow-2xl space-y-1.5">
            <div className="font-bold text-slate-300 mb-1 flex items-center space-x-1.5">
              <Layers className="h-3.5 w-3.5 text-cyan-400" />
              <span>Real-Time Aquifer Status</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-glow-emerald"></span>
              <span className="text-slate-300 text-[11px]">Safe (&lt; Threshold)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shadow-glow-amber"></span>
              <span className="text-slate-300 text-[11px]">Semi-Critical (Moderate Drawdown)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse"></span>
              <span className="text-slate-300 text-[11px]">Critical (Severe Depletion Risk)</span>
            </div>
          </div>
        </div>

        {/* Selected Station Detail Sidebar (Right 30%) */}
        <div className="bg-[#0c1427]/80 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
          {selectedStation ? (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-1 rounded-lg">
                    {selectedStation.id}
                  </span>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-bold ${
                      selectedStation.latest_status === 'Critical'
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        : selectedStation.latest_status === 'Semi-Critical'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}
                  >
                    {selectedStation.latest_status || 'Safe'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white tracking-tight">{selectedStation.name}</h3>
                <p className="text-xs text-slate-400">{selectedStation.district}, {selectedStation.state}</p>
              </div>

              {/* Water Depth Card with Visual Aquifer Gauge */}
              <div className="bg-[#111e38]/70 border border-slate-700/60 rounded-xl p-4 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400 font-semibold">Water Table Depth</span>
                  <div className="text-3xl font-extrabold text-white font-mono">
                    {selectedStation.latest_water_level_mbgl || '--'}{' '}
                    <span className="text-sm font-normal text-slate-400 font-sans">mbgl</span>
                  </div>
                </div>

                {/* Dynamic Visual Gauge Bar */}
                <div>
                  <div className="w-full bg-slate-700/60 h-2.5 rounded-full overflow-hidden flex">
                    <div
                      className={`h-full transition-all duration-500 ${
                        selectedStation.latest_status === 'Critical'
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                          : selectedStation.latest_status === 'Semi-Critical'
                          ? 'bg-gradient-to-r from-emerald-500 to-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            10,
                            ((selectedStation.latest_water_level_mbgl || 10) /
                              (selectedStation.critical_threshold_mbgl || 30)) *
                              100
                          )
                        )}%`,
                      }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1.5 font-mono">
                    <span className="text-emerald-400">Safe: {selectedStation.safe_threshold_mbgl}m</span>
                    <span className="text-rose-400">Critical: {selectedStation.critical_threshold_mbgl}m</span>
                  </div>
                </div>
              </div>

              {/* Hydrogeological Specs & Live Telemetry Telemetry Info */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                  <span className="text-slate-400">Aquifer Formation</span>
                  <span className="text-slate-200 font-medium">{selectedStation.aquifer_type}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                  <span className="text-slate-400">Total Well Depth</span>
                  <span className="text-slate-200 font-medium font-mono">{selectedStation.total_depth_m} meters</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                  <span className="text-slate-400">Telemetry Gateway</span>
                  <span className="text-emerald-400 font-semibold flex items-center space-x-1 font-mono">
                    <Zap className="h-3 w-3" />
                    <span>Active (12.58V)</span>
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                  <span className="text-slate-400">GPS Coordinates</span>
                  <span className="text-slate-200 font-mono font-medium">
                    {selectedStation.latitude}°N, {selectedStation.longitude}°E
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  onClick={() => handleSelectStation(selectedStation)}
                  className="w-full flex items-center justify-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2.5 rounded-xl text-xs transition border border-slate-700 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Center Map on Station</span>
                </button>

                {onSelectStation && (
                  <button
                    onClick={() => onSelectStation(selectedStation)}
                    className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold py-3 rounded-xl shadow-lg shadow-cyan-500/25 transition cursor-pointer text-xs"
                  >
                    <span>View 7-Day AI Forecast</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-24 text-slate-500 text-xs">
              Select any station on the map to inspect telemetry details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
