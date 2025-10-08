import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, TrendingUp, Users, Plane, Clock, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Analytics() {
  const { token } = useContext(AuthContext);
  const [victims, setVictims] = useState([]);
  const [drones, setDrones] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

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
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load analytics');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  const stats = {
    totalVictims: victims.length,
    rescued: victims.filter(v => v.status === 'rescued').length,
    inProgress: victims.filter(v => v.status === 'in-progress').length,
    pending: victims.filter(v => v.status === 'pending').length,
    totalDrones: drones.length,
    activeDrones: drones.filter(d => d.status !== 'charging' && d.status !== 'low-battery').length,
    avgBattery: drones.length > 0 ? Math.round(drones.reduce((sum, d) => sum + d.battery, 0) / drones.length) : 0,
    totalIncidents: incidents.length,
    activeIncidents: incidents.filter(i => i.status !== 'completed').length,
    completedIncidents: incidents.filter(i => i.status === 'completed').length,
    rescueRate: victims.length > 0 ? Math.round((victims.filter(v => v.status === 'rescued').length / victims.length) * 100) : 0
  };

  const metrics = [
    {
      title: 'Total Victims',
      value: stats.totalVictims,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      change: '+12%'
    },
    {
      title: 'Rescued',
      value: stats.rescued,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      change: '+8%'
    },
    {
      title: 'Active Drones',
      value: stats.activeDrones,
      icon: Plane,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      change: '+5%'
    },
    {
      title: 'Rescue Rate',
      value: `${stats.rescueRate}%`,
      icon: TrendingUp,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      change: '+15%'
    }
  ];

  return (
    <div className="space-y-6" data-testid="analytics-page">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3" style={{ fontFamily: 'Inter, sans-serif' }}>
          <BarChart3 className="w-8 h-8 text-blue-600" />
          Analytics
        </h1>
        <p className="text-slate-500 mt-1">Performance metrics and operational insights</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <Card key={index} data-testid={`metric-card-${index}`}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 ${metric.bgColor} rounded-lg flex items-center justify-center`}>
                    <Icon className={`w-6 h-6 ${metric.color}`} />
                  </div>
                  <span className="text-green-600 text-sm font-semibold">{metric.change}</span>
                </div>
                <p className="text-sm text-slate-500 font-medium">{metric.title}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{metric.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Detailed Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Victim Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Victim Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Rescued</p>
                  <p className="text-sm text-slate-500">Successfully rescued victims</p>
                </div>
                <span className="text-2xl font-bold text-green-600">{stats.rescued}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">In Progress</p>
                  <p className="text-sm text-slate-500">Rescue operations underway</p>
                </div>
                <span className="text-2xl font-bold text-blue-600">{stats.inProgress}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-yellow-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Pending</p>
                  <p className="text-sm text-slate-500">Awaiting drone assignment</p>
                </div>
                <span className="text-2xl font-bold text-yellow-600">{stats.pending}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Drone Fleet Status */}
        <Card>
          <CardHeader>
            <CardTitle>Drone Fleet Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Total Drones</p>
                  <p className="text-sm text-slate-500">Available fleet size</p>
                </div>
                <span className="text-2xl font-bold text-blue-600">{stats.totalDrones}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Active Drones</p>
                  <p className="text-sm text-slate-500">Currently operational</p>
                </div>
                <span className="text-2xl font-bold text-green-600">{stats.activeDrones}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Average Battery</p>
                  <p className="text-sm text-slate-500">Fleet battery level</p>
                </div>
                <span className="text-2xl font-bold text-purple-600">{stats.avgBattery}%</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Incident Management */}
        <Card>
          <CardHeader>
            <CardTitle>Incident Management</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-orange-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Total Incidents</p>
                  <p className="text-sm text-slate-500">All reported incidents</p>
                </div>
                <span className="text-2xl font-bold text-orange-600">{stats.totalIncidents}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Active</p>
                  <p className="text-sm text-slate-500">Ongoing incidents</p>
                </div>
                <span className="text-2xl font-bold text-red-600">{stats.activeIncidents}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-900">Resolved</p>
                  <p className="text-sm text-slate-500">Completed incidents</p>
                </div>
                <span className="text-2xl font-bold text-green-600">{stats.completedIncidents}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Performance Metrics */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-slate-900">Rescue Success Rate</p>
                  <span className="text-2xl font-bold text-blue-600">{stats.rescueRate}%</span>
                </div>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full"
                    style={{ width: `${stats.rescueRate}%` }}
                  ></div>
                </div>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="font-semibold text-slate-900 mb-2">Average Response Time</p>
                <p className="text-3xl font-bold text-green-600">8 min</p>
                <p className="text-sm text-slate-500 mt-1">15% faster than yesterday</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}