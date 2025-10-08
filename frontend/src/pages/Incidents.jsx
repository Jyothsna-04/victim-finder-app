import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Flame, Droplets, Wind, MapPin } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const getIncidentIcon = (type) => {
  const icons = {
    Fire: Flame,
    Flood: Droplets,
    Earthquake: AlertTriangle,
    Cyclone: Wind,
  };
  return icons[type] || AlertTriangle;
};

export default function Incidents() {
  const { token } = useContext(AuthContext);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchIncidents = async () => {
    try {
      const response = await axios.get(`${API}/incidents`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIncidents(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching incidents:', error);
      toast.error('Failed to load incidents');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
    const interval = setInterval(fetchIncidents, 10000);
    return () => clearInterval(interval);
  }, [token]);

  const getSeverityColor = (severity) => {
    const colors = {
      critical: 'bg-red-500',
      high: 'bg-orange-500',
      medium: 'bg-yellow-500',
      low: 'bg-green-500'
    };
    return colors[severity] || 'bg-gray-500';
  };

  const getStatusColor = (status) => {
    const colors = {
      detected: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      verified: 'bg-orange-100 text-orange-800 border-orange-300',
      'rescue-deployed': 'bg-blue-100 text-blue-800 border-blue-300',
      completed: 'bg-green-100 text-green-800 border-green-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading incidents...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="incidents-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3" style={{ fontFamily: 'Inter, sans-serif' }}>
            <AlertTriangle className="w-8 h-8 text-orange-600" />
            Incidents
          </h1>
          <p className="text-slate-500 mt-1">Track and manage disaster incidents</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Total Incidents</p>
            <p className="text-2xl font-bold text-slate-900">{incidents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Active</p>
            <p className="text-2xl font-bold text-orange-600">
              {incidents.filter(i => i.status !== 'completed').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Rescue Deployed</p>
            <p className="text-2xl font-bold text-blue-600">
              {incidents.filter(i => i.status === 'rescue-deployed').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Completed</p>
            <p className="text-2xl font-bold text-green-600">
              {incidents.filter(i => i.status === 'completed').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Incidents List */}
      <div className="space-y-4">
        {incidents.map((incident) => {
          const Icon = getIncidentIcon(incident.type);
          return (
            <Card key={incident.id} className="hover:shadow-lg transition-shadow" data-testid={`incident-card-${incident.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start gap-6">
                  {/* Icon */}
                  <div className={`w-16 h-16 ${getSeverityColor(incident.severity)} bg-opacity-10 rounded-xl flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`w-8 h-8 text-white`} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-xl font-bold text-slate-900">{incident.type}</h3>
                        <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                          <MapPin className="w-4 h-4" />
                          <span>{incident.location.lat.toFixed(4)}, {incident.location.lng.toFixed(4)}</span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Badge className={`${getSeverityColor(incident.severity)} text-white`}>
                          {incident.severity.toUpperCase()}
                        </Badge>
                        <Badge className={`${getStatusColor(incident.status)} border`}>
                          {incident.status.toUpperCase().replace('-', ' ')}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-slate-700 mb-4">{incident.description}</p>

                    <div className="flex items-center gap-4 text-sm text-slate-500">
                      <span>
                        Reported: {new Date(incident.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {incidents.length === 0 && (
        <div className="text-center py-12">
          <AlertTriangle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 text-lg">No incidents reported</p>
        </div>
      )}
    </div>
  );
}