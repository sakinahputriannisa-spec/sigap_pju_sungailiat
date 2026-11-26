import { AlertTriangle, CheckCircle2, Compass, Crosshair, MapPin, Navigation, Search, Wrench } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { PjuCondition, PjuGeoFeature } from '../../types';
import { formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ConditionBadge } from '../StatusBadge';

interface PublicPjuMapViewProps {
  onReportFromMap: (pjuId: number) => void;
}

export function PublicPjuMapView({ onReportFromMap }: PublicPjuMapViewProps) {
  const [features, setFeatures] = useState<PjuGeoFeature[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<PjuGeoFeature | null>(null);
  const [focusPjuId, setFocusPjuId] = useState<number | null>(null);
  const [roadFilter, setRoadFilter] = useState<string>('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | PjuCondition>('ALL');
  const [dirSearch, setDirSearch] = useState('');
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);

  const spatialStats = useMemo(() => {
    const total = features.length;
    const baik = features.filter((f) => f.properties.condition_status === 'BAIK').length;
    const perbaikan = features.filter((f) => f.properties.condition_status === 'DALAM_PERBAIKAN').length;
    const rusak = features.filter((f) => f.properties.condition_status === 'RUSAK').length;
    const roads = new Set(features.map((f) => f.properties.road_name)).size;
    return { total, baik, perbaikan, rusak, roads };
  }, [features]);

  const attentionList = useMemo(() => {
    return features.filter(
      (f) => f.properties.condition_status === 'RUSAK' || f.properties.condition_status === 'DALAM_PERBAIKAN'
    );
  }, [features]);

  const roadSummary = useMemo(() => {
    const map = new Map<
      string,
      { road_name: string; total: number; baik: number; rusak: number; perbaikan: number }
    >();
    for (const f of features) {
      const road = f.properties.road_name;
      const cur = map.get(road) ?? { road_name: road, total: 0, baik: 0, rusak: 0, perbaikan: 0 };
      cur.total += 1;
      if (f.properties.condition_status === 'BAIK') cur.baik += 1;
      else if (f.properties.condition_status === 'RUSAK') cur.rusak += 1;
      else cur.perbaikan += 1;
      map.set(road, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.rusak - a.rusak || b.total - a.total);
  }, [features]);

  const filteredDirectory = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    return features.filter((f) => {
      const p = f.properties;
      if (roadFilter !== 'ALL' && p.road_name !== roadFilter) return false;
      if (conditionFilter !== 'ALL' && p.condition_status !== conditionFilter) return false;
      if (!q) return true;
      return (
        p.pju_code.toLowerCase().includes(q) ||
        p.road_name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q)
      );
    });
  }, [features, roadFilter, conditionFilter, dirSearch]);

  const handleFocusFeature = (feature: PjuGeoFeature) => {
    setSelectedFeature(feature);
    setFocusPjuId(feature.properties.pju_id);
    mapWrapperRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="bg-[#F4F7F7]">
      {/* Page Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#0D9488] mb-2">
                Pemetaan Geospasial · Kecamatan Sungailiat
              </p>
              <h1
                className="font-display text-2xl sm:text-3xl font-bold text-[#134E4A] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Peta Sebaran, Inspeksi Titik, dan Direktori PJU
              </h1>
              <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
                Telusuri koordinat tiang lampu jalan umum di wilayah Sungailiat, periksa status kondisi per ruas jalan,
                dan pilih titik yang bermasalah untuk langsung ditindaklanjuti.
              </p>
            </div>
            <div className="text-xs text-slate-500">
              Sumber Peta: OpenStreetMap · Proyeksi Koordinat WGS 84 (SRID 4326)
            </div>
          </div>

          {/* 4-Metric Spatial Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Titik PJU Terpeta</div>
              <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#134E4A]">
                {spatialStats.total}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Tersebar di {spatialStats.roads} ruas jalan
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Kondisi Baik</div>
              <div className="mt-1 text-2xl font-bold font-mono-tabular text-emerald-700">
                {spatialStats.baik}
              </div>
              <div className="mt-1 text-xs text-slate-500">Menyala normal pada malam hari</div>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Dalam Perbaikan</div>
              <div className="mt-1 text-2xl font-bold font-mono-tabular text-amber-700">
                {spatialStats.perbaikan}
              </div>
              <div className="mt-1 text-xs text-slate-500">Sedang ditangani petugas lapangan</div>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
              <div className="text-xs font-medium text-slate-500">Kondisi Rusak</div>
              <div className="mt-1 text-2xl font-bold font-mono-tabular text-rose-700">
                {spatialStats.rusak}
              </div>
              <div className="mt-1 text-xs text-slate-500">Menunggu verifikasi &amp; perbaikan</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Map + Inspector Side Panel */}
      <section ref={mapWrapperRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <PjuMap
              heightClass="h-[520px]"
              showControls
              selectedPjuId={selectedFeature?.properties.pju_id ?? null}
              focusPjuId={focusPjuId}
              onSelectPju={(feature) => setSelectedFeature(feature)}
              onFeaturesLoaded={(loaded) => setFeatures(loaded)}
              actionButtonLabel="Laporkan PJU Ini"
              onActionClick={(feature) => onReportFromMap(feature.properties.pju_id)}
            />
          </div>

          {/* Right Panel: Selected PJU Inspector + Attention List */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2 text-sm font-bold text-[#134E4A]">
                  <Compass className="w-4 h-4 text-[#0D9488]" />
                  <span>Inspeksi Titik Terpilih</span>
                </div>
                {selectedFeature && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFeature(null);
                      setFocusPjuId(null);
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              {selectedFeature ? (
                <div className="pt-4 space-y-4 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-tabular text-base font-bold text-[#134E4A]">
                        {selectedFeature.properties.pju_code}
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {selectedFeature.properties.road_name}
                      </div>
                    </div>
                    <ConditionBadge condition={selectedFeature.properties.condition_status} />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedFeature.properties.address}
                  </p>

                  <div className="p-3 rounded-lg bg-[#F4F7F7] border border-slate-200 text-xs space-y-1">
                    <div className="text-slate-500">Koordinat Geospasial</div>
                    <div className="font-mono-tabular font-semibold text-slate-800">
                      {selectedFeature.properties.latitude.toFixed(6)},{' '}
                      {selectedFeature.properties.longitude.toFixed(6)}
                    </div>
                  </div>

                  <div className="text-xs">
                    <div className="text-slate-500 mb-1 font-medium">Catatan Laporan Terakhir</div>
                    {selectedFeature.properties.latest_report ? (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed">
                        <div>{selectedFeature.properties.latest_report}</div>
                        {selectedFeature.properties.latest_report_date && (
                          <div className="mt-1.5 font-mono-tabular text-[11px] text-slate-500">
                            Diperbarui: {formatDateId(selectedFeature.properties.latest_report_date)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-slate-500">Belum ada riwayat laporan kerusakan pada tiang ini.</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onReportFromMap(selectedFeature.properties.pju_id)}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] transition-colors cursor-pointer"
                  >
                    Laporkan Kerusakan Titik Ini
                  </button>
                </div>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <MapPin className="w-7 h-7 text-[#0D9488] mx-auto" />
                  <div className="text-sm font-semibold text-slate-800">Belum Ada Titik Dipilih</div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Klik salah satu penanda warna di peta atau pilih titik PJU dari daftar prioritas di bawah untuk
                    melihat rincian koordinat dan riwayat laporannya.
                  </p>
                </div>
              )}
            </div>

            {/* Priority Attention List */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-[#134E4A]">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Titik Perlu Perhatian</span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                  {attentionList.length} titik
                </span>
              </div>

              {attentionList.length === 0 ? (
                <div className="py-4 text-xs text-slate-500 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Seluruh titik PJU saat ini tercatat dalam kondisi baik.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-[270px] overflow-y-auto pr-1">
                  {attentionList.map((item) => (
                    <button
                      key={item.properties.pju_id}
                      type="button"
                      onClick={() => handleFocusFeature(item)}
                      className="w-full py-2.5 text-left hover:bg-slate-50 transition-colors flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-xs font-bold text-[#134E4A]">
                            {item.properties.pju_code}
                          </span>
                          <span className="text-[11px] text-slate-500 truncate">{item.properties.road_name}</span>
                        </div>
                        <div className="text-xs text-slate-600 truncate mt-0.5">{item.properties.address}</div>
                      </div>
                      <ConditionBadge condition={item.properties.condition_status} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Road Condition Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#134E4A] tracking-tight">
                Rekapitulasi Kondisi PJU per Ruas Jalan
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Klik nama ruas jalan untuk menyaring daftar titik PJU di direktori bawah ini.
              </p>
            </div>
            {roadFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setRoadFilter('ALL')}
                className="text-xs font-semibold text-[#0D9488] hover:text-[#134E4A] cursor-pointer self-start sm:self-auto"
              >
                Tampilkan Semua Ruas Jalan
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roadSummary.map((road) => {
              const isSelected = roadFilter === road.road_name;
              const baikPct = road.total > 0 ? Math.round((road.baik / road.total) * 100) : 0;
              return (
                <button
                  key={road.road_name}
                  type="button"
                  onClick={() => setRoadFilter(isSelected ? 'ALL' : road.road_name)}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#134E4A] text-white border-[#134E4A]'
                      : 'bg-[#F4F7F7] text-slate-900 border-slate-200 hover:border-[#0D9488]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-sm truncate">{road.road_name}</div>
                    <span
                      className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                        isSelected ? 'text-[#F4B942]' : 'text-slate-600'
                      }`}
                    >
                      {road.total} titik
                    </span>
                  </div>

                  <div className="mt-2.5 w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                    <div className="h-full bg-emerald-600" style={{ width: `${baikPct}%` }} />
                  </div>

                  <div
                    className={`mt-2.5 flex items-center gap-2 text-[11px] font-mono-tabular ${
                      isSelected ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    <span>Baik: {road.baik}</span>
                    <span aria-hidden="true">·</span>
                    <span>Perbaikan: {road.perbaikan}</span>
                    <span aria-hidden="true">·</span>
                    <span>Rusak: {road.rusak}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full PJU Directory Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#134E4A] tracking-tight">
                Direktori Titik PJU Kecamatan Sungailiat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {roadFilter === 'ALL'
                  ? 'Menampilkan seluruh titik PJU terdaftar.'
                  : `Tersaring pada ruas: ${roadFilter}`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(
                  [
                    { id: 'ALL', label: 'Semua' },
                    { id: 'BAIK', label: 'Baik' },
                    { id: 'RUSAK', label: 'Rusak' },
                    { id: 'DALAM_PERBAIKAN', label: 'Perbaikan' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setConditionFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      conditionFilter === tab.id
                        ? 'bg-white text-[#134E4A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Cari kode PJU atau alamat..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Kode PJU</th>
                  <th className="px-4 py-3">Ruas Jalan &amp; Alamat</th>
                  <th className="px-4 py-3">Koordinat (Lat, Lng)</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Aksi Peta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredDirectory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada titik PJU yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredDirectory.map((f) => {
                    const p = f.properties;
                    return (
                      <tr key={p.pju_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                          {p.pju_code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.road_name}</div>
                          <div className="text-xs text-slate-500">{p.address}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                          {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
                        </td>
                        <td className="px-4 py-3">
                          <ConditionBadge condition={p.condition_status} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleFocusFeature(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#134E4A] bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            Fokus Peta
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Map Legend & Usage Guide */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#134E4A] mb-2">
              <Navigation className="w-4 h-4 text-[#0D9488]" />
              <span>01. Arti Penanda Warna Peta</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pin hijau menandakan lampu PJU menyala normal, pin kuning/oranye menandakan sedang dalam perbaikan
              lapangan, dan pin merah menandakan titik mengalami kerusakan.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#134E4A] mb-2">
              <Crosshair className="w-4 h-4 text-[#0D9488]" />
              <span>02. Periksa Sebelum Melapor</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Klik penanda pada peta untuk melihat apakah tiang PJU tersebut sudah memiliki laporan aktif dari warga
              lain sehingga terhindar dari laporan ganda.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#134E4A] mb-2">
              <Wrench className="w-4 h-4 text-[#0D9488]" />
              <span>03. Lapor Langsung dari Koordinat</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Setelah menemukan tiang yang mati atau rusak, klik tombol <strong>Laporkan PJU Ini</strong> pada popup
              peta atau panel inspeksi untuk langsung mengisi formulir pengaduan.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
