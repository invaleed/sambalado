import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LayoutDashboard, Table2, Link2, ListTodo, Settings, ShieldCheck,
  Upload, Download, Activity, LogOut, KeyRound, Eye, CheckCircle2, AlertCircle
} from 'lucide-react';
import { apiRequest, downloadProtectedFile, getToken, setToken, setUnauthorizedHandler } from './api';
import LoginView from './components/LoginView';
import ChangePasswordModal from './components/ChangePasswordModal';
import ManagementDashboard from './components/ManagementDashboard';
import CoverageMatrix from './components/CoverageMatrix';
import MonitorLinksView from './components/MonitorLinksView';
import OnboardingTrackerView from './components/OnboardingTrackerView';
import PolicySettingsView from './components/PolicySettingsView';
import AdminConsoleView from './components/AdminConsoleView';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashData, setDashData] = useState(null);
  const [apps, setApps] = useState([]);
  const [onboarding, setOnboarding] = useState([]);
  const [linkSearch, setLinkSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    setDashData(null);
    setApps([]);
    setOnboarding([]);
    setActiveTab('dashboard');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      handleLogout();
      notify('Sesi berakhir, silakan login kembali.', 'error');
    });
  }, [handleLogout, notify]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, aRes, oRes] = await Promise.all([
        apiRequest('/api/dashboard'),
        apiRequest('/api/apps'),
        apiRequest('/api/onboarding')
      ]);
      setDashData(dRes);
      setApps(aRes);
      setOnboarding(oRes);
    } catch (err) {
      notify(err.message || 'Gagal memuat data observability', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then(res => {
        setUser(res.user);
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  useEffect(() => {
    if (user) {
      fetchAll();
    }
  }, [user, fetchAll]);

  const handleLoginSuccess = (data) => {
    setToken(data.token);
    setUser(data.user);
    setActiveTab('dashboard');
    notify(`Selamat datang, ${data.user.full_name} (${data.user.role === 'admin' ? 'Admin' : 'Non-Admin'})`, 'success');
  };

  const isAdmin = user?.role === 'admin';

  // CRUD Handlers (Admin Only on server)
  const handleToggleComponent = async (app, key) => {
    try {
      const updatedVal = app[key] === 1 ? 0 : 1;
      await apiRequest(`/api/apps/${encodeURIComponent(app.app_id)}`, {
        method: 'PUT',
        body: JSON.stringify({ [key]: updatedVal })
      });
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveApp = async (form, isEdit) => {
    if (isEdit) {
      await apiRequest(`/api/apps/${encodeURIComponent(form.app_id)}`, {
        method: 'PUT',
        body: JSON.stringify(form)
      });
      notify(`Aplikasi ${form.app_id} berhasil diperbarui.`, 'success');
    } else {
      await apiRequest('/api/apps', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      notify(`Aplikasi ${form.app_id} berhasil ditambahkan.`, 'success');
    }
    await fetchAll();
  };

  const handleDeleteApp = async (appId) => {
    try {
      await apiRequest(`/api/apps/${encodeURIComponent(appId)}`, { method: 'DELETE' });
      notify(`Aplikasi ${appId} berhasil dihapus.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleBulkDeleteApps = async (appIds) => {
    try {
      const res = await apiRequest('/api/apps/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ app_ids: appIds })
      });
      notify(`${res.deleted} aplikasi berhasil dihapus.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleBulkUpdateApps = async (appIds, patch) => {
    try {
      const res = await apiRequest('/api/apps/bulk-update', {
        method: 'POST',
        body: JSON.stringify({ app_ids: appIds, patch })
      });
      notify(`${res.updated} aplikasi berhasil diperbarui.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateOnboarding = async (itemId, status) => {
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(itemId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      notify(`Status ${itemId} diperbarui menjadi ${status}.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveOnboarding = async (form, isEdit) => {
    if (isEdit) {
      await apiRequest(`/api/onboarding/${encodeURIComponent(form.item_id)}`, {
        method: 'PUT',
        body: JSON.stringify(form)
      });
      notify(`Task ${form.item_id} berhasil diperbarui.`, 'success');
    } else {
      const res = await apiRequest('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      notify(`Task ${res.item_id} berhasil dibuat.`, 'success');
    }
    await fetchAll();
  };

  const handleDeleteOnboarding = async (itemId) => {
    try {
      await apiRequest(`/api/onboarding/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      notify(`Task ${itemId} berhasil dihapus.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveSettings = async (policies, tool_urls) => {
    try {
      await apiRequest('/api/policies', {
        method: 'PUT',
        body: JSON.stringify({ policies, tool_urls })
      });
      notify('Konfigurasi SLA & Base URL berhasil disimpan.', 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleExcelFile = async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest('/api/excel/import', { method: 'POST', body: formData });
      notify(`Berhasil import/update ${res.imported} aplikasi dari Excel.`, 'success');
      await fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleExcelFile(file);
    e.target.value = '';
  };

  const handleExcelDownload = async () => {
    try {
      await downloadProtectedFile('/api/excel/export', 'Observability_Coverage_Export.xlsx');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleJumpToLinks = (appId) => {
    setLinkSearch(appId);
    setActiveTab('links');
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Memeriksa sesi login...
      </div>
    );
  }

  if (!user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const navItems = [
    { id: 'dashboard', label: 'Management Dashboard', icon: LayoutDashboard },
    { id: 'matrix', label: `Data Input & Matrix (${apps.length})`, icon: Table2 },
    { id: 'links', label: 'Monitor Links', icon: Link2 },
    { id: 'onboarding', label: 'Onboarding Tracker', icon: ListTodo },
    { id: 'settings', label: 'SLA Policy & URLs', icon: Settings },
    ...(isAdmin ? [{ id: 'console', label: 'Management Console', icon: ShieldCheck, adminOnly: true }] : [])
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border shadow-xl text-xs font-semibold flex items-center gap-2 ${
          toast.type === 'error'
            ? 'bg-rose-950/95 border-rose-500/50 text-rose-200'
            : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200'
        }`}>
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-400" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
              <Activity className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Application Observability Coverage Portal
              </h1>
              <p className="text-xs text-slate-400">
                Infra Engineering · Real-Time O-0 (Server, DB, Network) → O-3 Governance &amp; Management Console
              </p>
            </div>
          </div>

          {/* USER SESSION + EXCEL SYNC CONTROLS */}
          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelUpload}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-400" /> Import Excel
                </button>
              </>
            )}

            <button
              onClick={handleExcelDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300"
            >
              <Download className="w-3.5 h-3.5" /> Export Excel
            </button>

            <div className="h-6 w-px bg-slate-800 mx-1 hidden sm:block" />

            {/* USER ROLE BADGE */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800">
              {isAdmin ? (
                <ShieldCheck className="w-4 h-4 text-amber-400" />
              ) : (
                <Eye className="w-4 h-4 text-sky-400" />
              )}
              <div className="leading-tight">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  {user.full_name}
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    isAdmin
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                  }`}>
                    {isAdmin ? 'Admin' : 'Non-Admin'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">@{user.username}</div>
              </div>
            </div>

            <button
              onClick={() => setShowChangePwd(true)}
              title="Ubah Password"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <nav className="max-w-[1600px] mx-auto mt-4 flex flex-wrap gap-2">
          {navItems.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? (tab.adminOnly ? 'bg-amber-500 text-slate-950 font-bold shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                    : (tab.adminOnly
                      ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20'
                      : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800')
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-6 py-6">
        {loading && !dashData ? (
          <div className="text-center py-20 text-slate-400 text-sm">Loading observability telemetry data...</div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <ManagementDashboard data={dashData} onJumpToLinks={handleJumpToLinks} />
            )}
            {activeTab === 'matrix' && (
              <CoverageMatrix
                apps={apps}
                toolUrls={dashData?.tool_urls || []}
                isAdmin={isAdmin}
                onToggleComponent={handleToggleComponent}
                onSaveApp={handleSaveApp}
                onDeleteApp={handleDeleteApp}
                onOpenLinks={handleJumpToLinks}
              />
            )}
            {activeTab === 'links' && (
              <MonitorLinksView apps={apps} initialSearch={linkSearch} />
            )}
            {activeTab === 'onboarding' && (
              <OnboardingTrackerView
                items={onboarding}
                apps={apps}
                isAdmin={isAdmin}
                onUpdateStatus={handleUpdateOnboarding}
                onSaveOnboarding={handleSaveOnboarding}
                onDeleteOnboarding={handleDeleteOnboarding}
              />
            )}
            {activeTab === 'settings' && dashData && (
              <PolicySettingsView
                policies={dashData.policies}
                toolUrls={dashData.tool_urls}
                isAdmin={isAdmin}
                onSaveSettings={handleSaveSettings}
              />
            )}
            {activeTab === 'console' && isAdmin && (
              <AdminConsoleView
                currentUser={user}
                apps={apps}
                onboarding={onboarding}
                toolUrls={dashData?.tool_urls || []}
                onSaveApp={handleSaveApp}
                onDeleteApp={handleDeleteApp}
                onBulkDeleteApps={handleBulkDeleteApps}
                onBulkUpdateApps={handleBulkUpdateApps}
                onSaveOnboarding={handleSaveOnboarding}
                onDeleteOnboarding={handleDeleteOnboarding}
                onExcelImport={handleExcelFile}
                onRefreshData={fetchAll}
                notify={notify}
              />
            )}
          </>
        )}
      </main>

      {showChangePwd && <ChangePasswordModal onClose={() => setShowChangePwd(false)} />}
    </div>
  );
}
