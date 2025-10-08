import { useState, useContext } from 'react';
import { AuthContext } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    await login(email, password);
    setLoading(false);
  };

  const quickLogin = async (role) => {
    let credentials = { email: '', password: '' };
    if (role === 'admin') {
      credentials = { email: 'admin@dars.com', password: 'admin123' };
    } else if (role === 'operator') {
      credentials = { email: 'operator@dars.com', password: 'operator123' };
    } else {
      credentials = { email: 'viewer@dars.com', password: 'viewer123' };
    }
    setEmail(credentials.email);
    setPassword(credentials.password);
    setLoading(true);
    await login(credentials.email, credentials.password);
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-black text-slate-900 mb-2" style={{ fontFamily: 'Inter, sans-serif' }}>DARS</h1>
          <p className="text-slate-600 text-lg">Disaster Management System</p>
        </div>

        <Card className="shadow-2xl border-0">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl font-bold">Login</CardTitle>
            <CardDescription>Enter your credentials to access the system</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" data-testid="email-label">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  data-testid="email-input"
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" data-testid="password-label">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  data-testid="password-input"
                  className="h-11"
                />
              </div>
              <Button
                type="submit"
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                disabled={loading}
                data-testid="login-submit-button"
              >
                {loading ? 'Logging in...' : 'Login'}
              </Button>
            </form>

            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-slate-500">Quick Login (Demo)</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4">
                <Button
                  variant="outline"
                  onClick={() => quickLogin('admin')}
                  disabled={loading}
                  data-testid="quick-login-admin"
                  className="text-xs h-9"
                >
                  Admin
                </Button>
                <Button
                  variant="outline"
                  onClick={() => quickLogin('operator')}
                  disabled={loading}
                  data-testid="quick-login-operator"
                  className="text-xs h-9"
                >
                  Operator
                </Button>
                <Button
                  variant="outline"
                  onClick={() => quickLogin('viewer')}
                  disabled={loading}
                  data-testid="quick-login-viewer"
                  className="text-xs h-9"
                >
                  Viewer
                </Button>
              </div>
            </div>

            <div className="mt-6 p-3 bg-blue-50 rounded-lg border border-blue-100">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-xs text-blue-800">
                  <p className="font-semibold mb-1">Test Credentials:</p>
                  <p>Admin: admin@dars.com / admin123</p>
                  <p>Operator: operator@dars.com / operator123</p>
                  <p>Viewer: viewer@dars.com / viewer123</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}