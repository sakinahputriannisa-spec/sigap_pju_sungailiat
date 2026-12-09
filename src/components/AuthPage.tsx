import { ArrowLeft, KeyRound, Lock, Phone, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { User } from '../types';
import { showError, showSuccess } from '../utils/alerts';
import { apiRequest, setAuthToken } from '../utils/api';
import { BrandLogo } from './BrandLogo';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onBackHome: () => void;
  onAuthSuccess: (user: User) => void;
}

export function AuthPage({ initialMode = 'login', onBackHome, onAuthSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [loading, setLoading] = useState(false);

  // Login form
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; user: User; token?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      setAuthToken(res.token);
      await showSuccess('Berhasil Masuk', `Selamat datang, ${res.user.full_name}`);
      onAuthSuccess(res.user);
    } catch (err) {
      await showError('Gagal Masuk', err instanceof Error ? err.message : 'Periksa kembali data Anda.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirm) {
      await showError('Validasi Gagal', 'Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; user: User; token?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: regName,
          username: regUsername,
          phone_number: regPhone,
          password: regPassword,
          password_confirmation: regConfirm,
        }),
      });
      setAuthToken(res.token);
      await showSuccess('Registrasi Berhasil', 'Akun Pelapor Anda telah aktif.');
      onAuthSuccess(res.user);
    } catch (err) {
      await showError('Registrasi Gagal', err instanceof Error ? err.message : 'Tidak dapat mendaftar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F7] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#134E4A] hover:text-[#0D9488] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </button>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Security & Access Information Column */}
          <div className="lg:col-span-5 bg-[#134E4A] text-white p-7 flex flex-col justify-between">
            <div>
              <BrandLogo inverse className="mb-4" />
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Sistem Informasi Pelaporan dan Monitoring Kerusakan Lampu Penerangan Jalan Umum Kecamatan Sungailiat.
              </p>

              <div className="mt-8 pt-6 border-t border-white/15 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4B942]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Akses Terotentikasi &amp; Terisolasi</span>
                </div>

                <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
                  <div className="p-3.5 rounded-lg bg-white/10 border border-white/15">
                    <div className="font-semibold text-white mb-1">Masyarakat / Pelapor</div>
                    <p className="text-slate-300">
                      Silakan buat akun baru melalui tab <strong>Daftar Pelapor Baru</strong> untuk mengirimkan laporan
                      kerusakan PJU dan memantau status penanganan.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-white/10 border border-white/15">
                    <div className="font-semibold text-white mb-1">Administrator &amp; Petugas</div>
                    <p className="text-slate-300">
                      Akses khusus pengelola sistem dan petugas lapangan yang telah terdaftar. Setiap akun hanya dapat
                      mengakses dasbor sesuai perannya masing-masing.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-white/15 text-[11px] text-slate-300">
              Annisa Sakinah Putri · NIM 3042411033 · Kelas 24BD2
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-7 sm:p-9">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-7 w-fit">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#134E4A] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#134E4A] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daftar Pelapor Baru
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-5" autoComplete="off">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#134E4A]">Masuk ke SIGAP-PJU Sungailiat</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Masukkan username dan kata sandi akun Anda untuk masuk sesuai hak akses.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="Masukkan username"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Memproses...' : 'Masuk Sekarang'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4" autoComplete="off">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#134E4A]">Registrasi Akun Masyarakat</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Pendaftar baru otomatis mendapat peran Pelapor untuk mengirim dan memantau laporan PJU.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Lengkap</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Masukkan nama lengkap"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username *</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={30}
                      pattern="[a-zA-Z0-9._-]{3,30}"
                      autoComplete="username"
                      autoCapitalize="none"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="Pilih username untuk masuk"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nomor Telepon</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="Masukkan nomor telepon aktif"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Nomor telepon hanya digunakan sebagai informasi kontak.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Konfirmasi Sandi</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0D9488] rounded-lg hover:bg-[#0F766E] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Mendaftarkan...' : 'Daftar Akun Pelapor'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
