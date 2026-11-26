import { Eye, Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { RepairRecord, User, UserRole } from '../../types';
import { showError } from '../../utils/alerts';
import { apiRequest, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';

export function RepairHistoryView({
  userRole,
  onRecordRepair,
}: {
  userRole: UserRole;
  onRecordRepair?: () => void;
}) {
  const [repairs, setRepairs] = useState<RepairRecord[]>([]);
  const [officers, setOfficers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [officerFilter, setOfficerFilter] = useState('');
  const [detail, setDetail] = useState<RepairRecord | null>(null);

  useEffect(() => {
    if (userRole === 'ADMIN') {
      apiRequest<{ success: boolean; data: User[] }>('/api/users?role=PETUGAS')
        .then((res) => setOfficers(res.data))
        .catch(() => {});
    }
  }, [userRole]);

  const loadRepairs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (dateFilter) qs.set('date', dateFilter);
      if (officerFilter) qs.set('officer_id', officerFilter);
      const res = await apiRequest<{ success: boolean; data: RepairRecord[] }>(`/api/repairs?${qs.toString()}`);
      setRepairs(res.data);
    } catch (err) {
      await showError('Gagal Memuat Riwayat', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFilter, officerFilter]);

  useEffect(() => {
    loadRepairs();
  }, [loadRepairs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Riwayat Perbaikan PJU</h1>
          <p className="text-sm text-slate-600 mt-1">
            Arsip historis tindakan pemeliharaan dan perbaikan lampu penerangan jalan yang telah diselesaikan.
          </p>
        </div>

        {userRole === 'ADMIN' && onRecordRepair && (
          <button
            type="button"
            onClick={onRecordRepair}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Perbaikan Baru
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode PJU, jalan, petugas, atau tindakan..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="md:col-span-3">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          />
        </div>

        {userRole === 'ADMIN' && (
          <div className="md:col-span-4">
            <select
              value={officerFilter}
              onChange={(e) => setOfficerFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">Semua Petugas Lapangan</option>
              {officers.map((off) => (
                <option key={off.user_id} value={off.user_id}>
                  {off.full_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID Perbaikan</th>
                <th className="px-4 py-3">ID Laporan</th>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3">Tanggal Selesai</th>
                <th className="px-4 py-3">Deskripsi Perbaikan</th>
                <th className="px-4 py-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Memuat riwayat perbaikan...
                  </td>
                </tr>
              ) : repairs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Belum ada catatan riwayat perbaikan yang sesuai.
                  </td>
                </tr>
              ) : (
                repairs.map((rec) => (
                  <tr key={rec.repair_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{rec.repair_id}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{rec.report_id}</td>
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                      {rec.pju_code}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{rec.road_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rec.damage_name}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{rec.officer_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {formatDateId(rec.repair_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{rec.repair_description}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDetail(rec)}
                        className="p-1.5 text-slate-600 hover:text-[#134E4A] hover:bg-slate-100 rounded-md cursor-pointer"
                        title="Lihat Detail & Lokasi PJU"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                Riwayat Perbaikan #{detail.repair_id} — {detail.pju_code}
              </h3>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Ruas Jalan &amp; Alamat</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{detail.road_name}</div>
                  <div className="text-xs text-slate-500">{detail.pju_address}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Petugas Penanggung Jawab</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{detail.officer_name}</div>
                  <div className="text-xs font-mono-tabular text-slate-500">{formatDateId(detail.repair_date)}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 mb-1">Keluhan Awal ({detail.damage_name})</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                  {detail.damage_description}
                </div>
              </div>

              <div>
                <div className="text-xs text-emerald-700 font-semibold mb-1">Tindakan Perbaikan Dilakukan</div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                  {detail.repair_description}
                </div>
              </div>

              <PjuMap heightClass="h-[240px]" showControls={false} focusPjuId={detail.pju_id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
