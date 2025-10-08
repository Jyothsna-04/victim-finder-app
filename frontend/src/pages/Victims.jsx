import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Users, MapPin, Package, Send } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Victims() {
  const { token, user } = useContext(AuthContext);
  const [victims, setVictims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState({});

  const fetchVictims = async () => {
    try {
      const response = await axios.get(`${API}/victims`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setVictims(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching victims:', error);
      toast.error('Failed to load victims');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVictims();
    const interval = setInterval(fetchVictims, 10000);
    return () => clearInterval(interval);
  }, [token]);

  const handleAssignDrone = async (victimId) => {
    if (!['admin', 'operator'].includes(user?.role)) {
      toast.error('You do not have permission to assign drones');
      return;
    }

    setAssigning(prev => ({ ...prev, [victimId]: true }));
    try {
      const response = await axios.post(
        `${API}/assign-drone`,
        { victimId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`${response.data.droneName} assigned! Distance: ${response.data.distance}km`);
      fetchVictims();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to assign drone');
    } finally {
      setAssigning(prev => ({ ...prev, [victimId]: false }));
    }
  };

  const getPriorityColor = (priority) => {
    const colors = {
      critical: 'bg-red-500',
      high: 'bg-orange-500',
      medium: 'bg-yellow-500',
      low: 'bg-green-500'
    };
    return colors[priority] || 'bg-gray-500';
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      'in-progress': 'bg-blue-100 text-blue-800 border-blue-300',
      rescued: 'bg-green-100 text-green-800 border-green-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading victims...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="victims-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3" style={{ fontFamily: 'Inter, sans-serif' }}>
            <Users className="w-8 h-8 text-blue-600" />
            Victims
          </h1>
          <p className="text-slate-500 mt-1">Manage and track victim rescue operations</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Total</p>
            <p className="text-2xl font-bold text-slate-900">{victims.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Pending</p>
            <p className="text-2xl font-bold text-yellow-600">
              {victims.filter(v => v.status === 'pending').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">In Progress</p>
            <p className="text-2xl font-bold text-blue-600">
              {victims.filter(v => v.status === 'in-progress').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Rescued</p>
            <p className="text-2xl font-bold text-green-600">
              {victims.filter(v => v.status === 'rescued').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Victims List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {victims.map((victim) => (
          <Card key={victim.id} className="hover:shadow-lg transition-shadow" data-testid={`victim-card-${victim.id}`}>
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-bold text-lg text-slate-900">{victim.name}</h3>
                    <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                      <MapPin className="w-4 h-4" />
                      <span>{victim.location.lat.toFixed(4)}, {victim.location.lng.toFixed(4)}</span>
                    </div>
                  </div>
                  <Badge className={`${getPriorityColor(victim.priority)} text-white`}>
                    {victim.priority.toUpperCase()}
                  </Badge>
                </div>

                {/* Status */}
                <div>
                  <Badge className={`${getStatusColor(victim.status)} border`}>
                    {victim.status.toUpperCase().replace('-', ' ')}
                  </Badge>
                </div>

                {/* Requirements */}
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                    <Package className="w-4 h-4" />
                    Requirements
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {victim.requirements.map((req, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {req}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Action */}
                {victim.status === 'pending' ? (
                  <Button
                    onClick={() => handleAssignDrone(victim.id)}
                    disabled={assigning[victim.id] || !['admin', 'operator'].includes(user?.role)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                    data-testid={`assign-drone-button-${victim.id}`}
                  >
                    {assigning[victim.id] ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                        Assigning...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Assign Drone
                      </>
                    )}
                  </Button>
                ) : victim.status === 'in-progress' ? (
                  <div className="text-center py-2 bg-blue-50 rounded text-blue-700 text-sm font-semibold">
                    Rescue in progress
                  </div>
                ) : (
                  <div className="text-center py-2 bg-green-50 rounded text-green-700 text-sm font-semibold">
                    Rescued successfully
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {victims.length === 0 && (
        <div className="text-center py-12">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 text-lg">No victims found</p>
        </div>
      )}
    </div>
  );
}