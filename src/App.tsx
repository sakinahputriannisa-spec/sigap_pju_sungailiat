import { useEffect, useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { DashboardLayout, type NavKey } from './components/DashboardLayout';
import { LandingPage } from './components/LandingPage';
import { PjuMap } from './components/PjuMap';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { DamageTypesView } from './components/views/DamageTypesView';
import { OfficerDashboardView } from './components/views/OfficerDashboardView';
import { PjuManagementView } from './components/views/PjuManagementView';
import { RecordRepairView } from './components/views/RecordRepairView';
import { RepairHistoryView } from './components/views/RepairHistoryView';
import { ReportManagementView } from './components/views/ReportManagementView';
import {
  CreateReportView,
  MyReportsView,
  ProfileView,
  ReporterDashboardView,
} from './components/views/ReporterViews';
import { SettingsExportView } from './components/views/SettingsExportView';
import { UserManagementView } from './components/views/UserManagementView';
import type { PjuGeoFeature, User } from './types';
import { confirmAction, showSuccess } from './utils/alerts';
import { apiRequest, apiUrl, clearAuthToken, getAuthToken } from './utils/api';

type ViewMode = 'landing' | 'auth' | 'dashboard';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [pendingReportPjuId, setPendingReportPjuId] = useState<number | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    fetch(apiUrl('/api/auth/profile'), { credentials: 'include', headers })
      .then(async (res) => {
        if (!res.ok) {
          clearAuthToken();
          return null;
        }
        const json = await res.json();
        return json?.user as User | null;
      })
      .then((loadedUser) => {
        if (loadedUser) {
          setUser(loadedUser);
        }
      })
      .catch(() => {})
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  const handleAuthSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    if (pendingReportPjuId && loggedInUser.role === 'PELAPOR') {
      setActiveNav('create_report');
    } else {
      setActiveNav('dashboard');
    }
    setViewMode('dashboard');
  };

  const handleReportFromMap = (pjuId: number) => {
    setPendingReportPjuId(pjuId);
    if (user) {
      setActiveNav(user.role === 'PELAPOR' ? 'create_report' : user.role === 'ADMIN' ? 'reports' : 'assigned_reports');
      setViewMode('dashboard');
    } else {
      setAuthInitialMode('login');
      setViewMode('auth');
    }
  };

  const handleLogout = async () => {
    const ok = await confirmAction(
      'Keluar dari Sistem?',
      'Sesi akun Anda akan diakhiri dan Anda kembali ke halaman utama.',
      'Ya, Logout'
    );
    if (!ok) return;

    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore error
    }
    clearAuthToken();
    setUser(null);
    setPendingReportPjuId(null);
    setActiveNav('dashboard');
    setViewMode('landing');
    await showSuccess('Berhasil Logout', 'Anda telah keluar dari SIGAP-PJU Sungailiat.');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F4F7F7] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Memuat SIGAP-PJU Sungailiat...</div>
      </div>
    );
  }

  if (viewMode === 'auth') {
    return (
      <AuthPage
        initialMode={authInitialMode}
        onBackHome={() => setViewMode('landing')}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (viewMode === 'dashboard' && user) {
    const renderContent = () => {
      if (activeNav === 'map') {
        return (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
                Peta Persebaran PJU Kecamatan Sungailiat
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Klik penanda tiang lampu pada peta untuk memeriksa status kondisi dan laporan terakhir.
              </p>
            </div>
            <PjuMap
              heightClass="h-[580px]"
              showControls
              actionButtonLabel={user.role === 'PELAPOR' ? 'Laporkan PJU Ini' : undefined}
              onActionClick={
                user.role === 'PELAPOR'
                  ? (feature: PjuGeoFeature) => {
                      setPendingReportPjuId(feature.properties.pju_id);
                      setActiveNav('create_report');
                    }
                  : undefined
              }
            />
          </div>
        );
      }

      if (activeNav === 'profile') {
        return <ProfileView user={user} onProfileUpdated={(u) => setUser(u)} />;
      }

      // ADMIN views
      if (user.role === 'ADMIN') {
        switch (activeNav) {
          case 'dashboard':
            return <AdminDashboardView onNavigateReports={() => setActiveNav('reports')} />;
          case 'pju':
            return <PjuManagementView />;
          case 'reports':
            return <ReportManagementView />;
          case 'damage_types':
            return <DamageTypesView />;
          case 'record_repair':
            return (
              <RecordRepairView
                onSaved={() => setActiveNav('repairs')}
                onBackHistory={() => setActiveNav('repairs')}
              />
            );
          case 'repairs':
            return (
              <RepairHistoryView
                userRole="ADMIN"
                onRecordRepair={() => setActiveNav('record_repair')}
              />
            );
          case 'users':
            return <UserManagementView currentUserId={user.user_id} />;
          case 'settings':
            return <SettingsExportView />;
          default:
            return <AdminDashboardView onNavigateReports={() => setActiveNav('reports')} />;
        }
      }

      // PETUGAS views
      if (user.role === 'PETUGAS') {
        switch (activeNav) {
          case 'dashboard':
            return <OfficerDashboardView mode="dashboard" />;
          case 'assigned_reports':
            return <OfficerDashboardView mode="assigned" />;
          case 'repairs':
            return <RepairHistoryView userRole="PETUGAS" />;
          default:
            return <OfficerDashboardView mode="dashboard" />;
        }
      }

      // PELAPOR views
      switch (activeNav) {
        case 'dashboard':
          return (
            <ReporterDashboardView
              onCreateReport={() => setActiveNav('create_report')}
              onViewAllReports={() => setActiveNav('my_reports')}
            />
          );
        case 'create_report':
          return (
            <CreateReportView
              preselectedPjuId={pendingReportPjuId}
              onSubmitted={() => {
                setPendingReportPjuId(null);
                setActiveNav('my_reports');
              }}
            />
          );
        case 'my_reports':
          return <MyReportsView />;
        default:
          return (
            <ReporterDashboardView
              onCreateReport={() => setActiveNav('create_report')}
              onViewAllReports={() => setActiveNav('my_reports')}
            />
          );
      }
    };

    return (
      <DashboardLayout
        user={user}
        activeNav={activeNav}
        onSelectNav={(key) => setActiveNav(key)}
        onGoHome={() => setViewMode('landing')}
        onLogout={handleLogout}
      >
        {renderContent()}
      </DashboardLayout>
    );
  }

  return (
    <LandingPage
      currentUser={user}
      onNavigateAuth={(mode = 'login') => {
        setAuthInitialMode(mode);
        setViewMode('auth');
      }}
      onNavigateDashboard={() => {
        setActiveNav('dashboard');
        setViewMode('dashboard');
      }}
      onReportFromMap={handleReportFromMap}
    />
  );
}
