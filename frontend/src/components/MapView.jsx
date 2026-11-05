import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import { MapPin, Droplets, ShieldAlert, ShieldCheck, AlertTriangle, Layers, Compass, ArrowRight } from 'lucide-react';

// Custom SVG map marker generator
const createStatusIcon = (status) => {
  const colorMap = {
    'Safe': '#10b981',           // Emerald
    'Semi-Critical': '#f59e0b',  // Amber
    'Critical': '#ef4444',       // Red
    'Over-Exploited': '#8b5cf6',  // Purple
  };
  const color = colorMap[status] || '#06b6d4';

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 3px solid #0f172a;
        box-shadow: 0 0 12px ${color}99;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      ">
        <div style="width: 6px; height: 6px; background-color: white; border-radius: 50%;"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

export default function MapView({ onSelectStation }) {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStation, setSelectedStation] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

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
    if (statusFilter === 'ALL') return true;
    return st.latest_status === statusFilter;
  });

  // Center coordinate of India
  const indiaCenter = [21.5, 78.9];

  return (
    <div className="space-y-6">
      {/* Top Header & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0c1427]/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-xl">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Compass className="h-5 w-5 text-cyan-400" />
            <span>DWLR Geospatial Observation Grid</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time telemetry and aquifer risk assessment across regional monitoring borewells
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 bg-[#111e38] p-1 rounded-xl border border-slate-700/80">
          <span className="text-[11px] text-slate-400 font-semibold px-2">Filter:</span>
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

      {/* Main Grid: Map (Left 70%) & Selected Station Card (Right 30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leaflet Map Container */}
        <div className="lg:col-span-2 h-[540px] rounded-2xl overflow-hidden border border-slate-800/80 shadow-2xl relative">
          {loading && (
            <div className="absolute inset-0 bg-[#070b16]/80 z-20 flex items-center justify-center backdrop-blur-sm">
              <span className="text-cyan-400 text-sm font-semibold animate-pulse">Loading GIS coordinates...</span>
            </div>
          )}

          <MapContainer
            center={indiaCenter}
            zoom={5}
            scrollWheelZoom={true}
            className="h-full w-full"
            style={{ background: '#070b16' }}
          >
            {/* Esri Dark Gray Canvas Basemap (Free, No API Key Required) */}
            <TileLayer
              attribution='Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
              maxZoom={16}
            />

            {filteredStations.map((station) => (
              <Marker
                key={station.id}
                position={[station.latitude, station.longitude]}
                icon={createStatusIcon(station.latest_status)}
                eventHandlers={{
                  click: () => setSelectedStation(station),
                }}
              >
                <Popup className="custom-leaflet-popup">
                  <div className="p-1 text-slate-900">
                    <h4 className="font-bold text-sm">{station.name}</h4>
                    <p className="text-xs text-slate-600">{station.district}, {station.state}</p>
                    <div className="mt-2 text-xs font-semibold">
                      Depth: <span className="text-cyan-700 font-bold">{station.latest_water_level_mbgl || '--'} mbgl</span>
                    </div>
                    <div className="mt-1 text-xs">
                      Status: <span className="font-bold">{station.latest_status || 'Unknown'}</span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {/* Map Legend (Floating Overlay) */}
          <div className="absolute bottom-4 left-4 z-[400] bg-slate-900/90 backdrop-blur border border-slate-800 rounded-lg p-3 text-xs shadow-lg space-y-1.5">
            <div className="font-semibold text-slate-300 mb-1 flex items-center space-x-1">
              <Layers className="h-3.5 w-3.5 text-cyan-400" />
              <span>Aquifer Status Legend</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <span className="text-slate-300">Safe (Healthy recharge)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
              <span className="text-slate-300">Semi-Critical (Moderate drawdown)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500"></span>
              <span className="text-slate-300">Critical (Severe depletion)</span>
            </div>
          </div>
        </div>

        {/* Selected Station Detail Sidebar */}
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
                <h3 className="text-lg font-bold text-white">{selectedStation.name}</h3>
                <p className="text-xs text-slate-400">{selectedStation.district}, {selectedStation.state}</p>
              </div>

              {/* Water Depth Card */}
              <div className="bg-[#111e38]/70 border border-slate-700/60 rounded-xl p-4">
                <span className="text-xs text-slate-400 block mb-1">Current Water Table Depth</span>
                <div className="text-3xl font-extrabold text-white flex items-baseline space-x-2 font-mono">
                  <span>{selectedStation.latest_water_level_mbgl || '--'}</span>
                  <span className="text-sm font-normal text-slate-400 font-sans">mbgl</span>
                </div>
                <div className="mt-3 flex justify-between text-xs text-slate-400 border-t border-slate-700/60 pt-2 font-mono">
                  <span>Safe: {selectedStation.safe_threshold_mbgl}m</span>
                  <span className="text-rose-400">Crit: {selectedStation.critical_threshold_mbgl}m</span>
                </div>
              </div>

              {/* Hydrogeological Specs */}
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
                  <span className="text-slate-400">GPS Coordinates</span>
                  <span className="text-slate-200 font-mono font-medium">{selectedStation.latitude}°N, {selectedStation.longitude}°E</span>
                </div>
              </div>

              {/* Action Button */}
              {onSelectStation && (
                <button
                  onClick={() => onSelectStation(selectedStation)}
                  className="w-full mt-4 flex items-center justify-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold py-3 rounded-xl shadow-lg shadow-cyan-500/25 transition cursor-pointer"
                >
                  <span>View 7-Day AI Forecast</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="text-center py-20 text-slate-500 text-sm">
              Select a station on the map to inspect telemetry details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
