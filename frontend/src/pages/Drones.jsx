import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Plane, Battery, Gauge, Mountain } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Drones() {
  const { token } = useContext(AuthContext);
  const [drones, setDrones] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchDrones = async () => {
    try {
      const response = await axios.get(`${API}/drones`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDrones(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching drones:', error);
      toast.error('Failed to load drones');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDrones();
    const interval = setInterval(fetchDrones, 10000);
    return () => clearInterval(interval);
  }, [token]);

  const getBatteryColor = (battery) => {
    if (battery > 70) return 'text-green-600';
    if (battery > 30) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getStatusColor = (status) => {
    const colors = {
      idle: 'bg-green-100 text-green-800 border-green-300',
      busy: 'bg-blue-100 text-blue-800 border-blue-300',
      returning: 'bg-purple-100 text-purple-800 border-purple-300',
      'low-battery': 'bg-red-100 text-red-800 border-red-300',
      charging: 'bg-yellow-100 text-yellow-800 border-yellow-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading drones...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="drones-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3" style={{ fontFamily: 'Inter, sans-serif' }}>
            <Plane className="w-8 h-8 text-blue-600" />
            Drones
          </h1>
          <p className="text-slate-500 mt-1">Monitor and control rescue drones</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Total</p>
            <p className="text-2xl font-bold text-slate-900">{drones.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Idle</p>
            <p className="text-2xl font-bold text-green-600">
              {drones.filter(d => d.status === 'idle').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Busy</p>
            <p className="text-2xl font-bold text-blue-600">
              {drones.filter(d => d.status === 'busy').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Low Battery</p>
            <p className="text-2xl font-bold text-red-600">
              {drones.filter(d => d.status === 'low-battery').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Avg Battery</p>
            <p className="text-2xl font-bold text-slate-900">
              {drones.length > 0 ? Math.round(drones.reduce((sum, d) => sum + d.battery, 0) / drones.length) : 0}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Drones Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {drones.map((drone) => (
          <Card key={drone.id} className="hover:shadow-lg transition-shadow" data-testid={`drone-card-${drone.id}`}>
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Plane className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{drone.name}</h3>
                      <p className="text-sm text-slate-500">ID: {drone.id.slice(0, 8)}</p>
                    </div>
                  </div>
                </div>

                {/* Status Badge */}
                <Badge className={`${getStatusColor(drone.status)} border`}>
                  {drone.status.toUpperCase().replace('-', ' ')}
                </Badge>

                {/* Metrics */}
                <div className="space-y-3">
                  {/* Battery */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                        <Battery className={`w-4 h-4 ${getBatteryColor(drone.battery)}`} />
                        <span>Battery</span>
                      </div>
                      <span className={`text-sm font-bold ${getBatteryColor(drone.battery)}`}>
                        {drone.battery}%
                      </span>
                    </div>
                    <Progress value={drone.battery} className="h-2" />
                  </div>

                  {/* Altitude */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <Mountain className="w-4 h-4" />
                      <span>Altitude</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900">{drone.altitude}m</span>
                  </div>

                  {/* Speed */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <Gauge className="w-4 h-4" />
                      <span>Speed</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900">{drone.speed}m/s</span>
                  </div>
                </div>

                {/* Location */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-500 mb-1">Current Location</p>
                  <p className="text-sm font-mono text-slate-700">
                    {drone.location.lat.toFixed(4)}, {drone.location.lng.toFixed(4)}
                  </p>
                </div>

                {/* Assigned Task */}
                {drone.assignedVictim && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs text-blue-600 font-semibold">ASSIGNED TO RESCUE MISSION</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {drones.length === 0 && (
        <div className="text-center py-12">
          <Plane className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 text-lg">No drones available</p>
        </div>
      )}
    </div>
  );
}