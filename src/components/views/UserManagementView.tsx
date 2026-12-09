import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User, UserRole } from '../../types';
import { confirmAction, showError, showSuccess } from '../../utils/alerts';
import { apiRequest, formatDateId } from '../../utils/api';
import { roleLabel } from '../StatusBadge';

export function UserManagementView({ currentUserId }: { currentUserId: number }) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<UserRole>('PETUGAS');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (roleFilter) qs.set('role', roleFilter);
      const res = await apiRequest<{ success: boolean; data: User[] }>(`/api/users?${qs.toString()}`);
      setUsers(res.data);
    } catch (err) {
      await showError('Gagal Memuat Pengguna', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditingId(null);
    setFullName('');
    setUsername('');
    setPhoneNumber('');
    setRole('PETUGAS');
    setPassword('');
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingId(u.user_id);
    setFullName(u.full_name);
    setUsername(u.username);
    setPhoneNumber(u.phone_number);
    setRole(u.role);
    setPassword('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/api/users/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            full_name: fullName,
            username,
            phone_number: phoneNumber,
            role,
            password: password || undefined,
          }),
        });
        await showSuccess('Pengguna Diperbarui', 'Data akun berhasil disimpan.');
      } else {
        await apiRequest('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            username,
            phone_number: phoneNumber,
            role,
            password,
          }),
        });
        await showSuccess('Pengguna Ditambahkan', 'Akun baru berhasil dibuat.');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      await showError('Gagal Menyimpan Pengguna', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: User) => {
    const ok = await confirmAction(
      'Hapus Akun Pengguna?',
      `Akun ${u.full_name} (${u.phone_number}) akan dihapus permanen.`,
      'Ya, Hapus',
      true
    );
    if (!ok) return;

    try {
      await apiRequest(`/api/users/${u.user_id}`, { method: 'DELETE' });
      await showSuccess('Pengguna Dihapus', `Akun ${u.full_name} berhasil dihapus.`);
      await loadUsers();
    } catch (err) {
      await showError('Gagal Menghapus', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Data Pengguna</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola akun Administrator, Petugas Lapangan, dan Masyarakat Pelapor.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari username, nama, atau nomor telepon..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Peran</option>
            <option value="ADMIN">Administrator</option>
            <option value="PETUGAS">Petugas Lapangan</option>
            <option value="PELAPOR">Masyarakat / Pelapor</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Nomor Telepon</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Terdaftar</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada pengguna ditemukan.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{u.user_id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{u.full_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-slate-700">{u.username}</td>
                    <td className="px-4 py-3 font-mono-tabular text-slate-700">{u.phone_number}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-[#134E4A] border border-slate-200">
                        {roleLabel(u.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {formatDateId(u.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="p-1.5 text-[#0D9488] hover:bg-teal-50 rounded-md cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {u.user_id !== currentUserId && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                {editingId ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9._-]{3,30}"
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={editingId !== null && ['admin', 'petugas', 'pelapor'].includes(username)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nomor Telepon *</label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Peran *</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  disabled={editingId !== null && ['admin', 'petugas', 'pelapor'].includes(username)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ADMIN">Administrator</option>
                  <option value="PETUGAS">Petugas Lapangan</option>
                  <option value="PELAPOR">Masyarakat / Pelapor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {editingId ? 'Kata Sandi Baru (kosongkan jika tetap)' : 'Kata Sandi *'}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
