import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { useEffect, useRef } from 'react';
import type { AdminDashboardData } from '../types';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

export function ChartsPanel({ charts }: { charts: AdminDashboardData['charts'] }) {
  const barRef = useRef<HTMLCanvasElement | null>(null);
  const doughnutRef = useRef<HTMLCanvasElement | null>(null);
  const lineRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const instances: Chart[] = [];

    if (barRef.current) {
      instances.push(
        new Chart(barRef.current, {
          type: 'bar',
          data: {
            labels: charts.damage_by_category.map((d) => d.damage_name),
            datasets: [
              {
                label: 'Jumlah Laporan',
                data: charts.damage_by_category.map((d) => d.total),
                backgroundColor: '#0D9488',
                borderRadius: 6,
                maxBarThickness: 36,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
            },
            scales: {
              y: {
                beginAtZero: true,
                ticks: { stepSize: 1, precision: 0 },
                grid: { color: '#F1F5F9' },
              },
              x: {
                grid: { display: false },
                ticks: { font: { size: 11 } },
              },
            },
          },
        })
      );
    }

    if (doughnutRef.current) {
      const labelMap: Record<string, string> = {
        BAIK: 'Kondisi Baik',
        RUSAK: 'Kondisi Rusak',
        DALAM_PERBAIKAN: 'Dalam Perbaikan',
      };
      instances.push(
        new Chart(doughnutRef.current, {
          type: 'doughnut',
          data: {
            labels: charts.pju_by_condition.map((c) => labelMap[c.label] ?? c.label),
            datasets: [
              {
                data: charts.pju_by_condition.map((c) => c.total),
                backgroundColor: ['#16A34A', '#DC2626', '#D97706'],
                borderWidth: 2,
                borderColor: '#FFFFFF',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: { boxWidth: 12, padding: 14, font: { size: 12 } },
              },
            },
          },
        })
      );
    }

    if (lineRef.current) {
      instances.push(
        new Chart(lineRef.current, {
          type: 'line',
          data: {
            labels: charts.monthly_reports.map((m) => m.month),
            datasets: [
              {
                label: 'Laporan Masuk',
                data: charts.monthly_reports.map((m) => m.total),
                borderColor: '#134E4A',
                backgroundColor: 'rgba(13, 148, 136, 0.12)',
                fill: true,
                tension: 0.3,
                pointBackgroundColor: '#F4B942',
                pointBorderColor: '#134E4A',
                pointRadius: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
            },
            scales: {
              y: {
                beginAtZero: true,
                ticks: { stepSize: 1, precision: 0 },
                grid: { color: '#F1F5F9' },
              },
              x: {
                grid: { display: false },
              },
            },
          },
        })
      );
    }

    return () => {
      instances.forEach((c) => c.destroy());
    };
  }, [charts]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#134E4A]">Statistik Kategori Kerusakan</h3>
          <p className="text-xs text-slate-500 mt-0.5">Distribusi jumlah laporan berdasarkan jenis kerusakan</p>
        </div>
        <div className="h-64">
          <canvas ref={barRef} />
        </div>
      </div>

      <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#134E4A]">Distribusi Kondisi PJU</h3>
          <p className="text-xs text-slate-500 mt-0.5">Proporsi status seluruh tiang PJU</p>
        </div>
        <div className="h-64">
          <canvas ref={doughnutRef} />
        </div>
      </div>

      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#134E4A]">Tren Laporan Bulanan</h3>
          <p className="text-xs text-slate-500 mt-0.5">Perkembangan pengaduan masuk per bulan</p>
        </div>
        <div className="h-64">
          <canvas ref={lineRef} />
        </div>
      </div>
    </div>
  );
}
