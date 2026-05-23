// frontend/src/pages/AdminPage.tsx
// ─────────────────────────────────────────────────────────────────────────────
// WHAT CHANGED FROM YOUR ORIGINAL:
//   1. User interface has subscriptionPlan, subscriptionStatus, subscriptionExpiry, daysRemaining
//   2. Fetches stats from /api/auth/users/stats for summary cards
//   3. Search + filter by plan/status
//   4. Table shows Subscription Plan column with colored badge + days remaining
//   5. Admin can change plan inline via PATCH /api/auth/users/:id/plan
//   6. Block/Unblock unchanged — same API call you already have
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

// ── Types ────────────────────────────────────────────────────────────────────
interface User {
  _id: string;
  name: string;
  email: string;
  blocked: boolean;
  createdAt: string;
  tenentId: string;
  subscriptionPlan: 'free' | 'pro';
  subscriptionStatus: 'active' | 'expired' | 'blocked';
  subscriptionExpiry: string | null;
  daysRemaining: number;
  lastPaymentDate: string | null;
}

interface Stats {
  total: number;
  proActive: number;
  freeActive: number;
  blocked: number;
  expired: number;
}

const BASE_URL = 'https://inocencia-shiftiest-nonodorously.ngrok-free.dev';

// ── Helpers ──────────────────────────────────────────────────────────────────
const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const statusBadge = (user: User) => {
  if (user.blocked) return { label: 'Blocked', cls: 'bg-red-100 text-red-800' };
  if (user.subscriptionStatus === 'expired') return { label: 'Expired', cls: 'bg-orange-100 text-orange-800' };
  return { label: 'Active', cls: 'bg-green-100 text-green-800' };
};

const planBadge = (plan: string) =>
  plan === 'pro'
    ? 'bg-indigo-100 text-indigo-800 font-semibold'
    : 'bg-gray-100 text-gray-700';

// ── Component ─────────────────────────────────────────────────────────────────
export default function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [planChanging, setPlanChanging] = useState<string | null>(null); // userId being changed
  const navigate = useNavigate();

  // ── Data fetching ──────────────────────────────────────────────────────────
  useEffect(() => {
    fetchUsers();
    fetchStats();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (searchTerm) params.search = searchTerm;
      if (planFilter) params.plan = planFilter;
      if (statusFilter) params.status = statusFilter;

      const response = await axios.get(`${BASE_URL}/api/auth/users`, {
        headers: authHeaders(),
        params,
      });
      setUsers(response.data);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const { data } = await axios.get(`${BASE_URL}/api/auth/users/stats`, {
        headers: authHeaders(),
      });
      setStats(data);
    } catch {
      // stats are non-critical, fail silently
    }
  };

  // Re-fetch when filters change
  useEffect(() => {
    const timer = setTimeout(fetchUsers, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, planFilter, statusFilter]);

  // ── Block / Unblock (your existing logic — unchanged) ─────────────────────
  const handleBlockUser = async (userId: string, currentStatus: boolean) => {
    try {
      const tenentId = localStorage.getItem('tenentid');
      setLoading(true);
      const response = await axios.put(
        `${BASE_URL}/api/auth/users/${userId}/block`,
        { currentStatus, tenentId },
        { headers: authHeaders() }
      );
      if (response.data.success) {
        setUsers(prev =>
          prev.map(u => u._id === userId ? { ...u, blocked: !u.blocked } : u)
        );
        fetchStats();
        setError(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update user status');
    } finally {
      setLoading(false);
    }
  };

  // ── Plan change (NEW) ──────────────────────────────────────────────────────
  const handlePlanChange = async (userId: string, newPlan: 'free' | 'pro') => {
    try {
      setPlanChanging(userId);
      await axios.patch(
        `${BASE_URL}/api/auth/users/${userId}/plan`,
        { plan: newPlan },
        { headers: authHeaders() }
      );
      setUsers(prev =>
        prev.map(u =>
          u._id === userId
            ? { ...u, subscriptionPlan: newPlan, subscriptionStatus: 'active' }
            : u
        )
      );
      fetchStats();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to change plan');
    } finally {
      setPlanChanging(null);
    }
  };

  // ── Logout ─────────────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('tenentid');
    localStorage.removeItem('wstoken');
    navigate('/login');
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading && users.length === 0) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900" />
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-500 text-sm mt-1">Manage users, plans, and system agents</p>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={() => navigate('/dashboardnotification')} className="bg-orange-500 hover:bg-orange-600 text-white">
              🔔 Notifications
            </Button>
            <Button onClick={handleLogout} variant="outline">
              Logout
            </Button>
          </div>
        </div>

        {/* Stats cards (NEW) */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            {[
              { label: 'Total Users', value: stats.total, color: 'bg-white' },
              { label: 'Pro Active', value: stats.proActive, color: 'bg-indigo-50' },
              { label: 'Free Active', value: stats.freeActive, color: 'bg-green-50' },
              { label: 'Expired', value: stats.expired, color: 'bg-orange-50' },
              { label: 'Blocked', value: stats.blocked, color: 'bg-red-50' },
            ].map(({ label, value, color }) => (
              <div key={label} className={`${color} rounded-xl p-4 shadow-sm border border-gray-100`}>
                <div className="text-2xl font-bold text-gray-900">{value}</div>
                <div className="text-xs text-gray-500 mt-1">{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <Input
            type="text"
            placeholder="Search users by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
          >
            <option value="">All Plans</option>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {['User Details', 'Account Status', 'Subscription Plan', 'Days Left', 'Joined On', 'Tenant ID', 'Change Plan', 'Actions'].map(col => (
                    <th key={col} className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {users.map((user) => {
                  const { label: statusLabel, cls: statusCls } = statusBadge(user);
                  return (
                    <tr key={user._id} className="hover:bg-gray-50 transition-colors">

                      {/* User Details */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">{user.name}</div>
                        <div className="text-xs text-gray-400">{user.email}</div>
                      </td>

                      {/* Account Status */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 inline-flex text-xs leading-5 font-semibold rounded-full ${statusCls}`}>
                          {statusLabel}
                        </span>
                      </td>

                      {/* Subscription Plan */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 inline-flex text-xs leading-5 rounded-full capitalize ${planBadge(user.subscriptionPlan)}`}>
                          {user.subscriptionPlan}
                        </span>
                      </td>

                      {/* Days Remaining */}
                      <td className="px-5 py-4 whitespace-nowrap text-sm">
                        {user.subscriptionStatus === 'expired' || user.blocked ? (
                          <span className="text-red-500 text-xs">—</span>
                        ) : (
                          <span className={user.daysRemaining <= 5 ? 'text-orange-600 font-semibold' : 'text-gray-600'}>
                            {user.daysRemaining}d
                          </span>
                        )}
                      </td>

                      {/* Joined On */}
                      <td className="px-5 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>

                      {/* Tenant ID */}
                      <td className="px-5 py-4 whitespace-nowrap text-xs text-gray-400 font-mono max-w-[120px] truncate" title={user.tenentId}>
                        {user.tenentId}
                      </td>

                      {/* Change Plan (NEW) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <select
                          value={user.subscriptionPlan}
                          disabled={planChanging === user._id}
                          onChange={(e) => handlePlanChange(user._id, e.target.value as 'free' | 'pro')}
                          className="border border-gray-300 rounded px-2 py-1 text-xs bg-white disabled:opacity-50"
                        >
                          <option value="free">Free</option>
                          <option value="pro">Pro</option>
                        </select>
                      </td>

                      {/* Block / Unblock */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <Button
                          onClick={() => handleBlockUser(user._id, user.blocked)}
                          className={`text-xs px-3 py-1 h-auto ${user.blocked
                            ? 'bg-green-600 hover:bg-green-700 text-white'
                            : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-300'
                            }`}
                          variant={user.blocked ? 'default' : 'outline'}
                        >
                          {user.blocked ? 'Unblock' : 'Block User'}
                        </Button>
                      </td>

                    </tr>
                  );
                })}

                {users.length === 0 && !loading && (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-400 text-sm">
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
