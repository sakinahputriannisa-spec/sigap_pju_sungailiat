import L from 'leaflet';
import { LocateFixed, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PjuCondition, PjuFeatureCollection, PjuGeoFeature } from '../types';
import { apiUrl } from '../utils/api';

export const SUNGAILIAT_CENTER: [number, number] = [-1.853, 106.12];
export const SUNGAILIAT_ZOOM = 13;

function createPinIcon(condition: PjuCondition | 'PICKER', isSelected = false): L.DivIcon {
  const colors: Record<string, { fill: string; stroke: string }> = {
    BAIK: { fill: '#16A34A', stroke: '#14532D' },
    RUSAK: { fill: '#DC2626', stroke: '#7F1D1D' },
    DALAM_PERBAIKAN: { fill: '#D97706', stroke: '#78350F' },
    PICKER: { fill: '#0D9488', stroke: '#134E4A' },
  };
  const palette = colors[condition] ?? colors.BAIK;
  const size = isSelected ? 34 : 28;
  const svg = `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C7.85786 2 4.5 5.35786 4.5 9.5C4.5 14.875 12 22 12 22C12 22 19.5 14.875 19.5 9.5C19.5 5.35786 16.1421 2 12 2Z" fill="${palette.fill}" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="12" cy="9.5" r="3" fill="#FFFFFF"/>
    </svg>
  `;
  return L.divIcon({
    html: svg,
    className: 'sip-pju-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function conditionText(c: PjuCondition): string {
  if (c === 'BAIK') return 'Baik';
  if (c === 'RUSAK') return 'Rusak';
  return 'Dalam Perbaikan';
}

function conditionColorHex(c: PjuCondition): string {
  if (c === 'BAIK') return '#16A34A';
  if (c === 'RUSAK') return '#DC2626';
  return '#D97706';
}

interface PjuMapProps {
  heightClass?: string;
  showControls?: boolean;
  pickerMode?: boolean;
  pickerCoords?: { latitude: number; longitude: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
  selectedPjuId?: number | null;
  onSelectPju?: (feature: PjuGeoFeature) => void;
  actionButtonLabel?: string;
  onActionClick?: (feature: PjuGeoFeature) => void;
  refreshTrigger?: number;
  focusPjuId?: number | null;
  onFeaturesLoaded?: (features: PjuGeoFeature[]) => void;
}

export function PjuMap({
  heightClass = 'h-[480px]',
  showControls = true,
  pickerMode = false,
  pickerCoords = null,
  onPickCoords,
  selectedPjuId = null,
  onSelectPju,
  actionButtonLabel,
  onActionClick,
  refreshTrigger = 0,
  focusPjuId = null,
  onFeaturesLoaded,
}: PjuMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const onFeaturesLoadedRef = useRef(onFeaturesLoaded);
  onFeaturesLoadedRef.current = onFeaturesLoaded;

  const [features, setFeatures] = useState<PjuGeoFeature[]>([]);
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | PjuCondition>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch GeoJSON data from backend
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(apiUrl('/api/pju/map'), { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Gagal memuat data spasial PJU.');
        return (await res.json()) as PjuFeatureCollection;
      })
      .then((geo) => {
        if (!active) return;
        const loaded = geo.features || [];
        setFeatures(loaded);
        onFeaturesLoadedRef.current?.(loaded);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat peta.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  const filteredFeatures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return features.filter((f) => {
      const p = f.properties;
      if (conditionFilter !== 'ALL' && p.condition_status !== conditionFilter) return false;
      if (!q) return true;
      return (
        p.pju_code.toLowerCase().includes(q) ||
        p.road_name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q)
      );
    });
  }, [features, search, conditionFilter]);

  // Initialize Leaflet map instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickerCoords
      ? [pickerCoords.latitude, pickerCoords.longitude]
      : SUNGAILIAT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: pickerMode ? 15 : SUNGAILIAT_ZOOM,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Resize safeguard when inside modals/tabs
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Picker click handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !onPickCoords) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onPickCoords(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickerMode, onPickCoords]);

  // Render picker marker when pickerCoords change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;

    if (pickerCoords) {
      const pos: [number, number] = [pickerCoords.latitude, pickerCoords.longitude];
      if (!pickerMarkerRef.current) {
        const marker = L.marker(pos, {
          icon: createPinIcon('PICKER', true),
          draggable: true,
        }).addTo(map);

        marker.on('dragend', () => {
          const ll = marker.getLatLng();
          onPickCoords?.(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
        });
        pickerMarkerRef.current = marker;
      } else {
        pickerMarkerRef.current.setLatLng(pos);
      }
      map.panTo(pos);
    }
  }, [pickerMode, pickerCoords, onPickCoords]);

  // Render PJU markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const feature of filteredFeatures) {
      const [lng, lat] = feature.geometry.coordinates;
      const p = feature.properties;
      const isSelected = selectedPjuId === p.pju_id || focusPjuId === p.pju_id;

      const marker = L.marker([lat, lng], {
        icon: createPinIcon(p.condition_status, isSelected),
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'min-w-[230px] max-w-[270px] text-slate-800';
      popupEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span style="font-family:'JetBrains Mono',monospace;font-weight:600;font-size:13px;color:#134E4A;">${escapeHtml(p.pju_code)}</span>
          <span style="font-size:11px;font-weight:600;color:${conditionColorHex(p.condition_status)};">${conditionText(p.condition_status)}</span>
        </div>
        <div style="font-weight:600;font-size:13px;color:#0F172A;margin-bottom:2px;">${escapeHtml(p.road_name)}</div>
        <div style="font-size:12px;color:#475569;margin-bottom:8px;line-height:1.4;">${escapeHtml(p.address)}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#64748B;padding-top:6px;border-top:1px solid #E2E8F0;">
          ${lat.toFixed(5)}, ${lng.toFixed(5)}
        </div>
        <div style="margin-top:6px;font-size:11.5px;color:#334155;">
          <strong>Laporan Terbaru:</strong><br/>
          ${p.latest_report ? escapeHtml(p.latest_report) : '<span style="color:#64748B;">Belum ada laporan kerusakan.</span>'}
        </div>
      `;

      if (actionButtonLabel && onActionClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = actionButtonLabel;
        btn.style.cssText =
          'margin-top:10px;width:100%;padding:7px 12px;background:#134E4A;color:#FFFFFF;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;';
        btn.addEventListener('click', () => {
          onActionClick(feature);
          map.closePopup();
        });
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        onSelectPju?.(feature);
      });

      marker.addTo(group);

      if (focusPjuId === p.pju_id) {
        map.setView([lat, lng], 16);
        setTimeout(() => marker.openPopup(), 180);
      }
    }
  }, [filteredFeatures, selectedPjuId, focusPjuId, actionButtonLabel, onActionClick, onSelectPju]);

  const handleResetView = () => {
    mapRef.current?.setView(SUNGAILIAT_CENTER, SUNGAILIAT_ZOOM, { animate: true });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {showControls && (
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode PJU atau nama jalan di Sungailiat..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    conditionFilter === tab.id
                      ? 'bg-white text-[#134E4A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#134E4A] bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              Posisi Awal Sungailiat
            </button>
          </div>
        </div>
      )}

      <div className={`relative w-full ${heightClass}`}>
        <div ref={containerRef} className="w-full h-full" />

        {loading && (
          <div className="absolute inset-0 bg-white/75 flex items-center justify-center z-[400] text-sm font-medium text-slate-600">
            Memuat titik lokasi PJU...
          </div>
        )}

        {error && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        {pickerMode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] bg-[#134E4A] text-white px-3.5 py-1.5 rounded-lg text-xs font-medium shadow-sm pointer-events-none">
            Klik pada peta atau geser pin biru untuk menentukan koordinat PJU
          </div>
        )}

        {/* Map Legend */}
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 shadow-xs">
          <div className="font-semibold text-[#134E4A] mb-1">Legenda Kondisi PJU</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] inline-block" />
              Baik
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] inline-block" />
              Rusak
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block" />
              Dalam Perbaikan
            </span>
          </div>
        </div>
      </div>

      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Menampilkan <strong className="font-mono-tabular text-slate-700">{filteredFeatures.length}</strong> dari{' '}
          <strong className="font-mono-tabular text-slate-700">{features.length}</strong> titik PJU terdaftar
        </span>
        <span>Data koordinat awal bersifat ilustrasi contoh untuk keperluan demonstrasi sistem.</span>
      </div>
    </div>
  );
}
