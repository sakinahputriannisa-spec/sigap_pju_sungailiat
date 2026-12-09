export type UserRole = 'ADMIN' | 'PETUGAS' | 'PELAPOR';
export type PjuCondition = 'BAIK' | 'RUSAK' | 'DALAM_PERBAIKAN';
export type ReportStatus = 'MENUNGGU' | 'DIPROSES' | 'SELESAI' | 'DITOLAK' | 'DITARIK';

export interface User {
  user_id: number;
  username: string;
  full_name: string;
  phone_number: string;
  role: UserRole;
  created_at: string;
}

export interface PjuItem {
  pju_id: number;
  pju_code: string;
  address: string;
  road_name: string;
  condition_status: PjuCondition;
  latitude: number;
  longitude: number;
  is_demo_sample?: number | boolean;
  created_at: string;
}

export interface PjuGeoFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  properties: PjuItem & {
    latest_report: string | null;
    latest_report_date: string | null;
  };
}

export interface PjuFeatureCollection {
  type: 'FeatureCollection';
  features: PjuGeoFeature[];
}

export interface DamageType {
  damage_type_id: number;
  damage_name: string;
  description: string | null;
}

export interface DamageReport {
  report_id: number;
  pju_id: number;
  user_id: number;
  assigned_officer_id: number | null;
  damage_type_id: number;
  description: string;
  evidence_photo_url: string | null;
  report_date: string;
  status: ReportStatus;
  withdrawal_reason: string | null;
  withdrawn_at: string | null;
  withdrawn_by: number | null;
  withdrawn_by_name: string | null;
  pju_code: string;
  road_name: string;
  pju_address: string;
  pju_condition: PjuCondition;
  latitude: number;
  longitude: number;
  reporter_name: string;
  reporter_phone: string;
  officer_name: string | null;
  officer_phone: string | null;
  damage_name: string;
  repair_id: number | null;
  repair_date: string | null;
  repair_description: string | null;
}

export interface RepairRecord {
  repair_id: number;
  report_id: number;
  handled_by: number;
  repair_date: string;
  repair_description: string;
  pju_id: number;
  report_date: string;
  damage_description: string;
  pju_code: string;
  road_name: string;
  pju_address: string;
  pju_condition: PjuCondition;
  latitude: number;
  longitude: number;
  damage_name: string;
  officer_name: string;
  officer_phone: string;
  reporter_name: string;
}

export interface PublicSummary {
  total_pju: number;
  pju_baik: number;
  pju_rusak: number;
  pju_dalam_perbaikan: number;
  laporan_menunggu: number;
  laporan_diproses: number;
  laporan_selesai: number;
  total_laporan: number;
}

export interface PublicReportProgress {
  report_id: number;
  pju_id: number;
  description: string;
  report_date: string;
  status: ReportStatus;
  pju_code: string;
  road_name: string;
  pju_address: string;
  pju_condition: PjuCondition;
  damage_name: string;
  officer_name: string | null;
  repair_date: string | null;
  repair_description: string | null;
}

export interface AdminDashboardData {
  metrics: {
    total_pju: number;
    pju_baik: number;
    pju_rusak: number;
    pju_dalam_perbaikan: number;
    laporan_menunggu: number;
    laporan_diproses: number;
    laporan_selesai: number;
  };
  charts: {
    damage_by_category: Array<{ damage_name: string; total: number }>;
    pju_by_condition: Array<{ label: PjuCondition; total: number }>;
    monthly_reports: Array<{ month: string; total: number }>;
  };
  latest_reports: DamageReport[];
}

export interface OfficerDashboardData {
  metrics: {
    total_assigned: number;
    menunggu: number;
    diproses: number;
    selesai: number;
  };
  assigned_reports: DamageReport[];
  recent_repairs: RepairRecord[];
}

export interface ReporterDashboardData {
  metrics: {
    total: number;
    menunggu: number;
    diproses: number;
    selesai: number;
  };
  recent_reports: DamageReport[];
}

export interface StatisticsReportData {
  by_road: Array<{
    road_name: string;
    total_pju: number;
    pju_baik: number;
    pju_rusak: number;
    pju_perbaikan: number;
    total_reports: number;
  }>;
  by_officer: Array<{
    user_id: number;
    full_name: string;
    phone_number: string;
    assigned_count: number;
    completed_repairs: number;
  }>;
}
