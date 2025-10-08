import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MessageSquare, Send, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Coordination() {
  const { token, user } = useContext(AuthContext);
  const [victims, setVictims] = useState([]);
  const [message, setMessage] = useState('');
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
      toast.error('Failed to load SOS list');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVictims();
    const interval = setInterval(fetchVictims, 10000);
    return () => clearInterval(interval);
  }, [token]);

  const handleAssign = async (victimId) => {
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
      toast.success(`${response.data.droneName} assigned successfully!`);
      fetchVictims();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to assign drone');
    } finally {
      setAssigning(prev => ({ ...prev, [victimId]: false }));
    }
  };

  const handleSendMessage = () => {
    if (!message.trim()) {
      toast.error('Please enter a message');
      return;
    }
    toast.success('Message broadcasted to all rescue teams');
    setMessage('');
  };

  const getPriorityColor = (priority) => {
    const colors = {
      critical: 'bg-red-500 text-white',
      high: 'bg-orange-500 text-white',
      medium: 'bg-yellow-500 text-white',
      low: 'bg-green-500 text-white'
    };
    return colors[priority] || 'bg-gray-500 text-white';
  };

  const getPriorityLabel = (priority) => {
    const labels = {
      critical: 'URGENT: Medical Emergency',
      high: 'HIGH: Trapped in Building',
      medium: 'MEDIUM: Need Shelter',
      low: 'LOW: Request for Supplies'
    };
    return labels[priority] || priority.toUpperCase();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading coordination panel...</p>
        </div>
      </div>
    );
  }

  const pendingVictims = victims.filter(v => v.status === 'pending');

  return (
    <div className="space-y-6" data-testid="coordination-page">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3" style={{ fontFamily: 'Inter, sans-serif' }}>
          <MessageSquare className="w-8 h-8 text-blue-600" />
          Coordination Center
        </h1>
        <p className="text-slate-500 mt-1">Manage rescue operations and team communication</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live SOS List */}
        <Card data-testid="sos-list">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Live SOS List
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingVictims.length === 0 ? (
                <p className="text-center text-slate-500 py-8">No pending SOS requests</p>
              ) : (
                pendingVictims.map((victim) => (
                  <div
                    key={victim.id}
                    className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-md transition-all"
                    data-testid={`sos-item-${victim.id}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <Badge className={`${getPriorityColor(victim.priority)} mb-2`}>
                          {getPriorityLabel(victim.priority)}
                        </Badge>
                        <h4 className="font-bold text-slate-900">{victim.name}</h4>
                        <p className="text-sm text-slate-500 mt-1">
                          Location: {victim.location.lat.toFixed(4)}, {victim.location.lng.toFixed(4)}
                        </p>
                        <p className="text-sm text-slate-600 mt-1">
                          Needs: {victim.requirements.join(', ')}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleAssign(victim.id)}
                        disabled={assigning[victim.id] || !['admin', 'operator'].includes(user?.role)}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        data-testid={`assign-button-${victim.id}`}
                      >
                        {assigning[victim.id] ? 'Assigning...' : 'Assign'}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Communication Panel */}
        <Card data-testid="communication-panel">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-600" />
              Communication Panel
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Broadcast Message to Rescue Teams
                </label>
                <Textarea
                  placeholder="Type your message here..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={8}
                  className="resize-none"
                  data-testid="message-textarea"
                />
              </div>
              <Button
                onClick={handleSendMessage}
                disabled={!message.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                data-testid="send-message-button"
              >
                <Send className="w-4 h-4 mr-2" />
                Send Broadcast
              </Button>

              {/* Recent Messages (Mock) */}
              <div className="mt-6 border-t pt-4">
                <p className="text-sm font-semibold text-slate-700 mb-3">Recent Broadcasts</p>
                <div className="space-y-2">
                  <div className="bg-slate-50 rounded p-3 text-sm">
                    <p className="font-semibold text-slate-900">All teams: Deploy to sector 7</p>
                    <p className="text-slate-500 text-xs mt-1">5 minutes ago</p>
                  </div>
                  <div className="bg-slate-50 rounded p-3 text-sm">
                    <p className="font-semibold text-slate-900">Priority: Critical cases in downtown area</p>
                    <p className="text-slate-500 text-xs mt-1">15 minutes ago</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}