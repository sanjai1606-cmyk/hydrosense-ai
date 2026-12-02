import React, { useState, useEffect } from 'react';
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
  Layers,
  Compass,
  ArrowRight,
  Search,
  Satellite,
  Map as MapIcon,
  Globe,
  Radio,
  Maximize2,
  Zap,
} from 'lucide-react';

// Smoothly fly camera to selected station or reset to India overview
function MapCameraController({ targetCoords, zoomLevel }) {
  const map = useMap();
  useEffect(() => {
    if (targetCoords) {
      map.flyTo(targetCoords, zoomLevel || 8, { duration: 1.2 });
    }
  }, [targetCoords, zoomLevel, map]);
  return null;
}

// Light-theme marker with floating depth badge and pulsing status ring
const createRealtimeMarker = (station, isSelected) => {
  const status = station.latest_status || 'Safe';
  const depth = station.latest_water_level_mbgl ?? '--';

  const colorConfig = {
    Safe: { bg: '#10b981', ring: 'rgba(16, 185, 129, 0.35)' },
    'Semi-Critical': { bg: '#f59e0b', ring: 'rgba(245, 158, 11, 0.35)' },
    Critical: { bg: '#e11d48', ring: 'rgba(225, 29, 72, 0.4)' },
    'Over-Exploited': { bg: '#9333ea', ring: 'rgba(147, 51, 234, 0.4)' },
  };

  const cfg = colorConfig[status] || colorConfig.Safe;
  const isCritical = status === 'Critical';

  return L.divIcon({
    className: 'custom-realtime-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
        <div style="
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: ${isSelected ? '46px' : '34px'};
          height: ${isSelected ? '46px' : '34px'};
          border-radius: 50%;
          background: ${cfg.ring};
          animation: ${isCritical ? 'ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite' : 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'};
          pointer-events: none;
        "></div>

        <!-- Floating Light Depth Badge -->
        <div style="
          background: #ffffff;
          border: 2px solid ${cfg.bg};
          color: #0f172a;
          font-family: 'JetBrains Mono', monospace;
          font-weight: 700;
          font-size: 10px;
          padding: 1.5px 6px;
          border-radius: 7px;
          box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
          white-space: nowrap;
          margin-bottom: 3px;
          letter-spacing: -0.2px;
        ">
          ${depth}m
        </div>

        <!-- Pin Head -->
        <div style="
          width: ${isSelected ? '20px' : '16px'};
          height: ${isSelected ? '20px' : '16px'};
          border-radius: 50%;
          background: ${cfg.bg};
          border: 2.5px solid #ffffff;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        ">
          <div style="width: 4px; height: 4px; border-radius: 50%; background: #ffffff;"></div>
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
  const [basemapMode, setBasemapMode] = useState('light'); // 'light', 'osm', 'satellite'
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

  const getStatusBadgeClasses = (status) => {
    if (status === 'Critical') {
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    }
    if (status === 'Semi-Critical') {
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    }
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Search Controls */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="h-5 w-5 text-sky-600" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Groundwater Station Map
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Live Network</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Explore station locations, water depth readings, and regional stress zones
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search station, district, state..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl pl-9 pr-3 py-2 w-full sm:w-56 focus:outline-none focus:border-sky-500 focus:bg-white placeholder-slate-400"
            />
          </div>

          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {['ALL', 'Safe', 'Semi-Critical', 'Critical'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === st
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

      {/* Main Grid: Map (Left 2/3) & Station Detail Card (Right 1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leaflet Map Container */}
        <div className="lg:col-span-2 h-[500px] sm:h-[580px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative bg-slate-100">
          {loading && (
            <div className="absolute inset-0 bg-white/80 z-30 flex items-center justify-center backdrop-blur-sm">
              <span className="text-sky-600 text-sm font-semibold animate-pulse">
                Loading station map...
              </span>
            </div>
          )}

          {/* Top-Right Basemap Switcher */}
          <div className="absolute top-3 right-3 z-[400] bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-1 flex items-center space-x-1 shadow-md">
            <button
              onClick={() => setBasemapMode('light')}
              title="Clean Light Map"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'light'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Light</span>
            </button>

            <button
              onClick={() => setBasemapMode('osm')}
              title="OpenStreetMap"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'osm'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Street</span>
            </button>

            <button
              onClick={() => setBasemapMode('satellite')}
              title="Satellite Imagery"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                basemapMode === 'satellite'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Satellite className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Satellite</span>
            </button>
          </div>

          {/* Top-Left Controls: Reset View & Stress Zones Toggle */}
          <div className="absolute top-3 left-12 z-[400] flex flex-col space-y-2">
            <button
              onClick={handleResetView}
              className="bg-white/95 backdrop-blur border border-slate-200 hover:border-sky-400 text-slate-800 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md flex items-center space-x-1.5 transition cursor-pointer hover:bg-slate-50"
            >
              <Maximize2 className="h-3.5 w-3.5 text-sky-600" />
              <span>All India View</span>
            </button>

            <button
              onClick={() => setShowStressZones(!showStressZones)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border shadow-md flex items-center space-x-1.5 transition cursor-pointer backdrop-blur ${
                showStressZones
                  ? 'bg-sky-50/95 border-sky-300 text-sky-700'
                  : 'bg-white/95 border-slate-200 text-slate-600 hover:text-slate-900'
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
            style={{ background: '#f1f5f9' }}
          >
            <MapCameraController targetCoords={cameraTarget} zoomLevel={cameraTarget ? 8 : 5} />

            {basemapMode === 'light' && (
              <>
                <TileLayer
                  attribution="Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={16}
                />
                <TileLayer
                  attribution="Reference &copy; Esri"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={16}
                />
              </>
            )}

            {basemapMode === 'osm' && (
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={18}
              />
            )}

            {basemapMode === 'satellite' && (
              <>
                <TileLayer
                  attribution="Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={17}
                />
                <TileLayer
                  attribution="Reference &copy; Esri"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={17}
                />
              </>
            )}

            {/* Stress Zone Circles */}
            {showStressZones &&
              filteredStations.map((station) => {
                const isCrit = station.latest_status === 'Critical';
                const isSemi = station.latest_status === 'Semi-Critical';
                const strokeColor = isCrit ? '#e11d48' : isSemi ? '#f59e0b' : '#10b981';

                return (
                  <Circle
                    key={`stress-${station.id}`}
                    center={[station.latitude, station.longitude]}
                    radius={isCrit ? 65000 : 45000}
                    pathOptions={{
                      color: strokeColor,
                      fillColor: strokeColor,
                      fillOpacity: isCrit ? 0.16 : 0.08,
                      weight: 1.5,
                      dashArray: '4 4',
                    }}
                  />
                );
              })}

            {/* Station Markers */}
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
                    <div className="p-1 text-slate-900 font-sans min-w-[195px]">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                        <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                          {station.id}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${getStatusBadgeClasses(
                            station.latest_status
                          )}`}
                        >
                          {station.latest_status || 'Safe'}
                        </span>
                      </div>

                      <h4 className="font-bold text-xs text-slate-900">{station.name}</h4>
                      <p className="text-[11px] text-slate-500">
                        {station.district}, {station.state}
                      </p>

                      <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-lg flex justify-between items-center text-xs">
                        <span className="text-slate-600">Water Depth</span>
                        <span className="font-mono font-bold text-sky-700">
                          {station.latest_water_level_mbgl ?? '--'} mbgl
                        </span>
                      </div>

                      {onSelectStation && (
                        <button
                          onClick={() => onSelectStation(station)}
                          className="w-full mt-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold py-1.5 px-2 rounded-lg text-[11px] transition cursor-pointer"
                        >
                          View 7-Day AI Forecast &rarr;
                        </button>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>

          {/* Floating Map Legend */}
          <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-3 text-xs shadow-md space-y-1.5">
            <div className="font-bold text-slate-800 mb-1 flex items-center space-x-1.5">
              <Layers className="h-3.5 w-3.5 text-sky-600" />
              <span>Aquifer Health</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <span className="text-slate-600 text-[11px]">Safe (Within normal depth)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
              <span className="text-slate-600 text-[11px]">Semi-Critical (Monitor closely)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600"></span>
              <span className="text-slate-600 text-[11px]">Critical (High depletion risk)</span>
            </div>
          </div>
        </div>

        {/* Right-Hand Station Detail Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          {selectedStation ? (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg">
                    {selectedStation.id}
                  </span>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-semibold ${getStatusBadgeClasses(
                      selectedStation.latest_status
                    )}`}
                  >
                    {selectedStation.latest_status || 'Safe'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  {selectedStation.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedStation.district}, {selectedStation.state}
                </p>
              </div>

              {/* Water Depth Card with Gauge */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-600 font-semibold">Water Depth</span>
                  <div className="text-3xl font-bold text-slate-900 font-mono">
                    {selectedStation.latest_water_level_mbgl ?? '--'}{' '}
                    <span className="text-sm font-normal text-slate-500 font-sans">mbgl</span>
                  </div>
                </div>

                <div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden flex">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        selectedStation.latest_status === 'Critical'
                          ? 'bg-rose-500'
                          : selectedStation.latest_status === 'Semi-Critical'
                          ? 'bg-amber-500'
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
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1.5 font-mono">
                    <span className="text-emerald-700 font-medium">
                      Safe: {selectedStation.safe_threshold_mbgl}m
                    </span>
                    <span className="text-rose-700 font-medium">
                      Critical: {selectedStation.critical_threshold_mbgl}m
                    </span>
                  </div>
                </div>
              </div>

              {/* Station Details */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Aquifer Type</span>
                  <span className="text-slate-900 font-semibold">{selectedStation.aquifer_type}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Total Well Depth</span>
                  <span className="text-slate-900 font-semibold font-mono">
                    {selectedStation.total_depth_m} m
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Station Status</span>
                  <span className="text-emerald-700 font-semibold flex items-center space-x-1">
                    <Zap className="h-3.5 w-3.5" />
                    <span>Online (Normal)</span>
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Coordinates</span>
                  <span className="text-slate-900 font-mono font-medium">
                    {selectedStation.latitude}&deg;N, {selectedStation.longitude}&deg;E
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={() => handleSelectStation(selectedStation)}
                  className="w-full flex items-center justify-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2.5 rounded-xl text-xs transition border border-slate-200 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 text-sky-600" />
                  <span>Center Map on Station</span>
                </button>

                {onSelectStation && (
                  <button
                    onClick={() => onSelectStation(selectedStation)}
                    className="w-full flex items-center justify-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold py-3 rounded-xl shadow-sm transition cursor-pointer text-xs"
                  >
                    <span>View 7-Day AI Forecast</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-24 text-slate-500 text-xs">
              Select any station on the map to view its water depth and details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
