import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { DamageType } from '../../types';
import { confirmAction, showError, showSuccess } from '../../utils/alerts';
import { apiRequest } from '../../utils/api';

export function DamageTypesView() {
  const [items, setItems] = useState<DamageType[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [damageName, setDamageName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: DamageType[] }>('/api/damage-types');
      setItems(res.data);
    } catch (err) {
      await showError('Gagal Memuat Kategori', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setDamageName('');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (item: DamageType) => {
    setEditingId(item.damage_type_id);
    setDamageName(item.damage_name);
    setDescription(item.description || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/api/damage-types/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ damage_name: damageName, description }),
        });
        await showSuccess('Kategori Diperbarui', 'Perubahan kategori kerusakan telah disimpan.');
      } else {
        await apiRequest('/api/damage-types', {
          method: 'POST',
          body: JSON.stringify({ damage_name: damageName, description }),
        });
        await showSuccess('Kategori Ditambahkan', 'Kategori kerusakan baru berhasil dibuat.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      await showError('Gagal Menyimpan Kategori', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DamageType) => {
    const ok = await confirmAction(
      'Hapus Kategori Kerusakan?',
      `Kategori "${item.damage_name}" akan dihapus permanen.`,
      'Ya, Hapus',
      true
    );
    if (!ok) return;

    try {
      await apiRequest(`/api/damage-types/${item.damage_type_id}`, { method: 'DELETE' });
      await showSuccess('Berhasil Dihapus', 'Kategori kerusakan telah dihapus.');
      await loadData();
    } catch (err) {
      await showError('Gagal Menghapus', err instanceof Error ? err.message : 'Kategori sedang digunakan.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Kategori Kerusakan</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola jenis kerusakan PJU yang dapat dipilih masyarakat saat membuat laporan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Kategori
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 w-16">ID</th>
                <th className="px-4 py-3">Nama Kategori Kerusakan</th>
                <th className="px-4 py-3">Keterangan Teknis</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Memuat kategori kerusakan...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Belum ada kategori kerusakan.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.damage_type_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{item.damage_type_id}</td>
                    <td className="px-4 py-3 font-semibold text-[#134E4A]">{item.damage_name}</td>
                    <td className="px-4 py-3 text-slate-600">{item.description || '-'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 text-[#0D9488] hover:bg-teal-50 rounded-md cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
                {editingId ? 'Edit Kategori Kerusakan' : 'Tambah Kategori Kerusakan'}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={damageName}
                  onChange={(e) => setDamageName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Deskripsi</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
