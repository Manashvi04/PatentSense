import React, { useCallback, useEffect, useState } from 'react';
import Card from '../components/Card';
import ScoreCard from '../components/ScoreCard';
import DataTable from '../components/DataTable';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Toast from '../components/Toast';
import { ShieldCheck, Users, Activity, FileText, CheckCircle, RotateCw } from 'lucide-react';

function formatLocalDateTime(value) {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  }).format(date);
}

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [busyUserId, setBusyUserId] = useState(null);
  const [refreshingLogs, setRefreshingLogs] = useState(false);

  const loadAdminData = useCallback(async () => {
    setError('');
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [statsData, usersData, logsData] = await Promise.all([
        fetch('/api/admin/stats', { headers }).then(readResponse),
        fetch('/api/admin/users', { headers }).then(readResponse),
        fetch('/api/admin/logs', { headers }).then(readResponse)
      ]);
      setStats(statsData);
      setUsers(usersData);
      setLogs(logsData);
    } catch (err) {
      setError(err.message || 'Could not load administrative data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch('/api/admin/logs', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        setLogs(await readResponse(response));
      } catch (err) {
        setError(err.message || 'Could not refresh activity.');
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  async function refreshActivityLog() {
    setRefreshingLogs(true);
    try {
      const response = await fetch('/api/admin/logs', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setLogs(await readResponse(response));
    } catch (err) {
      setError(err.message || 'Could not refresh activity log.');
    } finally {
      setRefreshingLogs(false);
    }
  }

  async function handleRoleToggle(userId, currentRole) {
    setBusyUserId(userId);
    try {
      const response = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ role: currentRole === 'admin' ? 'user' : 'admin' })
      });
      const result = await readResponse(response);
      setToastMsg(result.message || 'User role updated.');
      await loadAdminData();
    } catch (err) {
      setToastMsg(err.message || 'Could not update user role.');
    } finally {
      setBusyUserId(null);
    }
  }

  const userColumns = [
    { header: 'Name', accessor: row => <span className="font-semibold text-white">{row.full_name}</span> },
    { header: 'Email', accessor: row => <span className="text-xs font-mono text-[#A3A3A3]">{row.email}</span> },
    {
      header: 'Role',
      accessor: row => <Badge variant={row.role === 'admin' ? 'white' : 'neutral'}>{row.role}</Badge>
    },
    {
      header: 'Registration',
      accessor: row => <span className="text-xs text-[#666666]">{new Date(row.created_at).toLocaleDateString()}</span>
    },
    {
      header: 'Action',
      cellClassName: 'text-right',
      accessor: row => (
        <Button
          variant="outline"
          size="sm"
          disabled={busyUserId === row.id}
          onClick={() => handleRoleToggle(row.id, row.role)}
        >
          {busyUserId === row.id ? 'Saving…' : 'Toggle Role'}
        </Button>
      )
    }
  ];
  return (
    <div className="flex-1 p-8 bg-[#000000] text-[#D4D4D4] overflow-y-auto max-w-7xl mx-auto w-full space-y-8">
      <Toast message={toastMsg} type="info" onClose={() => setToastMsg('')} />

      <div className="border-b border-[#262626] pb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">System Administration</h1>
          <p className="text-xs text-[#A3A3A3] mt-1">Review registered accounts and recorded application activity.</p>
        </div>
      </div>

      {error && <div role="alert" className="border border-red-900 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ScoreCard title="REGISTERED USERS" value={stats?.totalUsers ?? (loading ? '…' : '—')} icon={Users} />
        <ScoreCard title="ANALYSES" value={stats?.totalSearches ?? (loading ? '…' : '—')} icon={Activity} />
        <ScoreCard title="AVERAGE HEURISTIC SCORE" value={stats ? `${stats.avgNovelty}%` : (loading ? '…' : '—')} icon={CheckCircle} />
        <ScoreCard title="REFERENCE RECORDS" value={stats?.totalPatents ?? (loading ? '…' : '—')} icon={FileText} />
      </div>

      <div className="grid lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-display font-bold text-xl text-white">Registered Users</h2>
          {users.length ? <DataTable columns={userColumns} data={users} /> : (
            <Card className="p-6 text-sm text-[#A3A3A3]">{loading ? 'Loading users…' : 'No user records found.'}</Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#262626] pb-3">
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Activity className="w-4 h-4" /> Activity Log
                <span className="rounded-full bg-[#262626] px-2 py-0.5 text-[10px] text-[#A3A3A3]">{logs.length}</span>
              </h2>
              <Button variant="ghost" size="sm" icon={RotateCw} loading={refreshingLogs} onClick={refreshActivityLog}>
                Refresh
              </Button>
            </div>
            <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1" aria-live="polite">
              {logs.map((log, index) => (
                <div className="space-y-1 text-xs" key={`${log.timestamp}-${index}`}>
                  <div className="flex justify-between gap-3 items-center text-[10px] font-bold text-[#A3A3A3]">
                    <span>[{log.level}] {log.actor_email || 'Unauthenticated'}</span>
                    <span title={log.timestamp_utc}>{formatLocalDateTime(log.timestamp_utc)}</span>
                  </div>
                  <p className="text-[11px] text-[#A3A3A3] font-mono leading-normal pl-2 border-l border-[#404040]">{log.message}</p>
                </div>
              ))}
              {!loading && logs.length === 0 && <p className="text-sm text-[#777]">No activity has been recorded yet.</p>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
