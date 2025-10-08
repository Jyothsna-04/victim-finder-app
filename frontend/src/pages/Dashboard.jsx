import { useState, useEffect, useContext } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Users, Plane, AlertTriangle } from 'lucide-react';
import L from 'leaflet';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Custom marker icons
const createMarkerIcon = (color, icon) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-size: 16px;
      ">
        ${icon}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

const victimIcon = (priority) => {
  const colors = {
    critical: '#ef4444',
    high: '#f97316',
    medium: '#eab308',
    low: '#22c55e'
  };
  return createMarkerIcon(colors[priority] || '#6b7280', '🆘');
};

const droneIcon = createMarkerIcon('#3b82f6', '🚁');

function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

export default function Dashboard() {
  const { token } = useContext(AuthContext);
  const [victims, setVictims] = useState([]);
  const [drones, setDrones] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState(new Date());
  const [mapCenter, setMapCenter] = useState([37.7749, -122.4194]);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [victimsRes, dronesRes, incidentsRes] = await Promise.all([
        axios.get(`${API}/victims`, { headers }),
        axios.get(`${API}/drones`, { headers }),
        axios.get(`${API}/incidents`, { headers })
      ]);
      setVictims(victimsRes.data);
      setDrones(dronesRes.data);
      setIncidents(incidentsRes.data);
      setLastSync(new Date());
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Auto-refresh every 10 seconds
    return () => clearInterval(interval);
  }, [token]);

  const handleRefresh = () => {
    toast.info('Refreshing data...');
    fetchData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const stats = [
    {
      title: 'Total Victims',
      value: victims.length,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Active Drones',
      value: drones.filter(d => d.status !== 'charging').length,
      icon: Plane,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Active Incidents',
      value: incidents.filter(i => i.status !== 'completed').length,
      icon: AlertTriangle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ];

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Inter, sans-serif' }}>Dashboard</h1>
          <p className="text-slate-500 mt-1">
            Last synced: {lastSync.toLocaleTimeString()}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          data-testid="refresh-button"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} data-testid={`stat-card-${index}`}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500 font-medium">{stat.title}</p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                    <Icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Map */}
      <Card data-testid="map-container">
        <CardHeader>
          <CardTitle>Live Map</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[600px] rounded-lg overflow-hidden border border-slate-200">
            <MapContainer
              center={mapCenter}
              zoom={12}
              style={{ height: '100%', width: '100%' }}
              data-testid="leaflet-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapUpdater center={mapCenter} />
              
              {/* Victim Markers */}
              {victims.map((victim) => (
                <Marker
                  key={victim.id}
                  position={[victim.location.lat, victim.location.lng]}
                  icon={victimIcon(victim.priority)}
                  data-testid={`victim-marker-${victim.id}`}
                >
                  <Popup>
                    <div className="p-2">
                      <h3 className="font-bold text-lg">{victim.name}</h3>
                      <Badge className={`mt-2 ${
                        victim.priority === 'critical' ? 'bg-red-500' :
                        victim.priority === 'high' ? 'bg-orange-500' :
                        victim.priority === 'medium' ? 'bg-yellow-500' :
                        'bg-green-500'
                      }`}>
                        {victim.priority.toUpperCase()}
                      </Badge>
                      <p className="text-sm mt-2">
                        <strong>Status:</strong> {victim.status}
                      </p>
                      <p className="text-sm">
                        <strong>Requirements:</strong> {victim.requirements.join(', ')}
                      </p>
                      {victim.assignedDrone && (
                        <p className="text-sm text-green-600 font-semibold mt-1">
                          Drone Assigned
                        </p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* Drone Markers */}
              {drones.map((drone) => (
                <Marker
                  key={drone.id}
                  position={[drone.location.lat, drone.location.lng]}
                  icon={droneIcon}
                  data-testid={`drone-marker-${drone.id}`}
                >
                  <Popup>
                    <div className="p-2">
                      <h3 className="font-bold text-lg">{drone.name}</h3>
                      <Badge className="mt-2 bg-blue-500">{drone.status}</Badge>
                      <div className="mt-3 space-y-1 text-sm">
                        <p><strong>Battery:</strong> {drone.battery}%</p>
                        <p><strong>Altitude:</strong> {drone.altitude}m</p>
                        <p><strong>Speed:</strong> {drone.speed}m/s</p>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500 rounded-full"></div>
              <span>Critical Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-orange-500 rounded-full"></div>
              <span>High Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-yellow-500 rounded-full"></div>
              <span>Medium Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-500 rounded-full"></div>
              <span>Low Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
              <span>Drones</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}