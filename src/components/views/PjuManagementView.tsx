import { Eye, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { PjuCondition, PjuItem } from '../../types';
import { confirmAction, showError, showSuccess } from '../../utils/alerts';
import { apiRequest } from '../../utils/api';
import { PjuMap, SUNGAILIAT_CENTER } from '../PjuMap';
import { ConditionBadge } from '../StatusBadge';

export function PjuManagementView() {
  const [items, setItems] = useState<PjuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roadFilter, setRoadFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PjuItem | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [pjuCode, setPjuCode] = useState('');
  const [roadName, setRoadName] = useState('');
  const [address, setAddress] = useState('');
  const [conditionStatus, setConditionStatus] = useState<PjuCondition>('BAIK');
  const [latitude, setLatitude] = useState(String(SUNGAILIAT_CENTER[0]));
  const [longitude, setLongitude] = useState(String(SUNGAILIAT_CENTER[1]));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: PjuItem[] }>('/api/pju');
      setItems(res.data);
    } catch (err) {
      await showError('Gagal Memuat Data PJU', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const roadOptions = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.road_name)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (roadFilter && item.road_name !== roadFilter) return false;
      if (conditionFilter && item.condition_status !== conditionFilter) return false;
      if (!q) return true;
      return (
        item.pju_code.toLowerCase().includes(q) ||
        item.road_name.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q)
      );
    });
  }, [items, search, roadFilter, conditionFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    const nextNum = items.length + 1;
    setPjuCode(`PJU-SGL-${String(nextNum).padStart(3, '0')}`);
    setRoadName('');
    setAddress('');
    setConditionStatus('BAIK');
    setLatitude(String(SUNGAILIAT_CENTER[0]));
    setLongitude(String(SUNGAILIAT_CENTER[1]));
    setModalOpen(true);
  };

  const openEditModal = (item: PjuItem) => {
    setEditingId(item.pju_id);
    setPjuCode(item.pju_code);
    setRoadName(item.road_name);
    setAddress(item.address);
    setConditionStatus(item.condition_status);
    setLatitude(String(item.latitude));
    setLongitude(String(item.longitude));
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      await showError('Koordinat Tidak Valid', 'Pastikan nilai Latitude dan Longitude berupa angka valid.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/api/pju/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            pju_code: pjuCode,
            road_name: roadName,
            address,
            condition_status: conditionStatus,
            latitude: latNum,
            longitude: lngNum,
          }),
        });
        await showSuccess('Berhasil Diperbarui', `Data ${pjuCode} berhasil disimpan.`);
      } else {
        await apiRequest('/api/pju', {
          method: 'POST',
          body: JSON.stringify({
            pju_code: pjuCode,
            road_name: roadName,
            address,
            condition_status: conditionStatus,
            latitude: latNum,
            longitude: lngNum,
          }),
        });
        await showSuccess('Berhasil Ditambahkan', `Titik PJU ${pjuCode} telah didaftarkan.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      await showError('Gagal Menyimpan Data PJU', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: PjuItem) => {
    const confirmed = await confirmAction(
      'Hapus Data PJU?',
      `Titik ${item.pju_code} (${item.road_name}) beserta laporan terkait akan dihapus permanen.`,
      'Ya, Hapus',
      true
    );
    if (!confirmed) return;

    try {
      await apiRequest(`/api/pju/${item.pju_id}`, { method: 'DELETE' });
      await showSuccess('Data Dihapus', `Titik ${item.pju_code} telah dihapus.`);
      await loadData();
    } catch (err) {
      await showError('Gagal Menghapus', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const handleMapPick = useCallback((lat: number, lng: number) => {
    setLatitude(String(lat));
    setLongitude(String(lng));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Manajemen Data PJU</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola inventaris tiang penerangan jalan umum beserta koordinat geospasial Kecamatan Sungailiat.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah PJU Baru
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode PJU, jalan, atau alamat..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={roadFilter}
            onChange={(e) => setRoadFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
          >
            <option value="">Semua Ruas Jalan</option>
            {roadOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
          >
            <option value="">Semua Kondisi</option>
            <option value="BAIK">Baik</option>
            <option value="RUSAK">Rusak</option>
            <option value="DALAM_PERBAIKAN">Dalam Perbaikan</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Nama Jalan</th>
                <th className="px-4 py-3">Alamat Lengkap</th>
                <th className="px-4 py-3">Koordinat (Lat, Lng)</th>
                <th className="px-4 py-3">Kondisi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Memuat data PJU...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada titik PJU yang sesuai filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.pju_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                      {item.pju_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{item.road_name}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{item.address}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                    </td>
                    <td className="px-4 py-3">
                      <ConditionBadge condition={item.condition_status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          title="Lihat Detail & Peta"
                          className="p-1.5 text-slate-600 hover:text-[#134E4A] hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit PJU"
                          className="p-1.5 text-[#0D9488] hover:bg-teal-50 rounded-md cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Hapus PJU"
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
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

      {/* Create / Edit Modal with Interactive Map Picker */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                {editingId ? `Edit Data ${pjuCode}` : 'Tambah Titik PJU Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5 overflow-y-auto min-h-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kode PJU *</label>
                  <input
                    type="text"
                    required
                    value={pjuCode}
                    onChange={(e) => setPjuCode(e.target.value)}
                    placeholder="Contoh: PJU-SGL-013"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kondisi PJU *</label>
                  <select
                    value={conditionStatus}
                    onChange={(e) => setConditionStatus(e.target.value as PjuCondition)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                  >
                    <option value="BAIK">Baik</option>
                    <option value="RUSAK">Rusak</option>
                    <option value="DALAM_PERBAIKAN">Dalam Perbaikan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Jalan *</label>
                <input
                  type="text"
                  required
                  value={roadName}
                  onChange={(e) => setRoadName(e.target.value)}
                  placeholder="Contoh: Jl. Jenderal Sudirman"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Alamat / Patokan Lokasi *</label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Detail titik lokasi di sekitar tiang PJU"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
                  Pemilih Koordinat Peta Interaktif
                </div>
                <PjuMap
                  heightClass="h-[220px] sm:h-[260px]"
                  showControls={false}
                  pickerMode
                  pickerCoords={{
                    latitude: Number(latitude) || SUNGAILIAT_CENTER[0],
                    longitude: Number(longitude) || SUNGAILIAT_CENTER[1],
                  }}
                  onPickCoords={handleMapPick}
                />
              </div>

              <div className="sticky bottom-0 flex items-center justify-end gap-3 pt-3 pb-1 border-t border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data PJU'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold text-[#134E4A] font-mono-tabular">
                  {detailItem.pju_code}
                </h3>
                <ConditionBadge condition={detailItem.condition_status} />
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Nama Jalan</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{detailItem.road_name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Koordinat Geografis</div>
                  <div className="font-mono-tabular text-slate-900 mt-0.5">
                    {detailItem.latitude}, {detailItem.longitude}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-xs text-slate-500">Alamat</div>
                  <div className="text-slate-800 mt-0.5">{detailItem.address}</div>
                </div>
              </div>

              <PjuMap heightClass="h-[280px]" showControls={false} focusPjuId={detailItem.pju_id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
