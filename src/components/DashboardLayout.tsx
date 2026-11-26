import {
  ClipboardList,
  FilePlus2,
  History,
  Home,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  Settings,
  Tags,
  UserCircle,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { User, UserRole } from '../types';
import { roleLabel } from './StatusBadge';

export type NavKey =
  | 'dashboard'
  | 'pju'
  | 'map'
  | 'reports'
  | 'damage_types'
  | 'repairs'
  | 'record_repair'
  | 'users'
  | 'settings'
  | 'assigned_reports'
  | 'create_report'
  | 'my_reports'
  | 'profile';

interface NavItem {
  key: NavKey;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  title?: string;
  items: NavItem[];
}

const NAV_BY_ROLE: Record<UserRole, NavGroup[]> = {
  ADMIN: [
    {
      title: 'Menu Utama',
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'map', label: 'Peta Persebaran PJU', icon: MapPin },
      ],
    },
    {
      title: 'Data Infrastruktur',
      items: [
        { key: 'pju', label: 'Data PJU', icon: Lightbulb },
        { key: 'damage_types', label: 'Kategori Kerusakan', icon: Tags },
      ],
    },
    {
      title: 'Pelaporan & Pemeliharaan',
      items: [
        { key: 'reports', label: 'Laporan Kerusakan', icon: ClipboardList },
        { key: 'record_repair', label: 'Catat Perbaikan', icon: Wrench },
        { key: 'repairs', label: 'Riwayat Perbaikan', icon: History },
      ],
    },
    {
      title: 'Pengguna & Sistem',
      items: [
        { key: 'users', label: 'Data Pengguna', icon: Users },
        { key: 'settings', label: 'Pengaturan', icon: Settings },
      ],
    },
  ],
  PETUGAS: [
    {
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'assigned_reports', label: 'Laporan Ditugaskan', icon: ClipboardList },
        { key: 'map', label: 'Peta Lokasi PJU', icon: MapPin },
        { key: 'repairs', label: 'Riwayat Perbaikan', icon: History },
        { key: 'profile', label: 'Profil', icon: UserCircle },
      ],
    },
  ],
  PELAPOR: [
    {
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'map', label: 'Peta PJU', icon: MapPin },
        { key: 'create_report', label: 'Buat Laporan', icon: FilePlus2 },
        { key: 'my_reports', label: 'Riwayat Laporan Saya', icon: ClipboardList },
        { key: 'profile', label: 'Profil', icon: UserCircle },
      ],
    },
  ],
};

interface DashboardLayoutProps {
  user: User;
  activeNav: NavKey;
  onSelectNav: (key: NavKey) => void;
  onGoHome: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function DashboardLayout({
  user,
  activeNav,
  onSelectNav,
  onGoHome,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navGroups = NAV_BY_ROLE[user.role];
  const allNavItems = navGroups.flatMap((group) => group.items);
  const currentItem = allNavItems.find((item) => item.key === activeNav);

  const renderNavList = (onClickAfter?: () => void) => (
    <div className="flex flex-col h-full justify-between overflow-y-auto">
      <div>
        <div className="px-5 h-16 flex items-center border-b border-white/10">
          <div>
            <div className="font-display text-base font-bold tracking-tight text-white">SIGAP-PJU Sungailiat</div>
            <div className="text-[11px] text-slate-300">Kecamatan Sungailiat</div>
          </div>
        </div>

        <nav className="p-3 space-y-4">
          {navGroups.map((group, groupIdx) => (
            <div key={group.title ?? `group-${groupIdx}`} className="space-y-1">
              {group.title && (
                <div className="px-3.5 pt-1 pb-1 text-[11px] font-semibold text-slate-300/80 tracking-wide">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onSelectNav(item.key);
                      onClickAfter?.();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                      isActive
                        ? 'bg-[#0D9488] text-white'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-white/10 space-y-1">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onClickAfter?.();
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Halaman Publik</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7F7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 bg-[#134E4A] text-white sticky top-0 h-screen">
        {renderNavList()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#134E4A] text-white h-full z-10 flex flex-col">
            <button
              type="button"
              aria-label="Tutup Menu"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavList(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Buka Navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-400">SIGAP-PJU</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-[#134E4A]">{currentItem?.label || 'Dasbor'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-sm font-semibold text-slate-800 leading-tight">{user.full_name}</div>
              <div className="text-xs text-slate-500">
                {roleLabel(user.role)} · <span className="font-mono-tabular">{user.phone_number}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
