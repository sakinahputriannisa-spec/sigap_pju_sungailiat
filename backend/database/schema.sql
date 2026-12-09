CREATE DATABASE IF NOT EXISTS pju_sungailiat
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pju_sungailiat;

CREATE TABLE IF NOT EXISTS users (
  user_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  phone_number VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'PETUGAS', 'PELAPOR') NOT NULL DEFAULT 'PELAPOR',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_phone (phone_number),
  KEY idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pju (
  pju_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pju_code VARCHAR(30) NOT NULL,
  address TEXT NOT NULL,
  road_name VARCHAR(150) NOT NULL,
  condition_status ENUM('BAIK', 'RUSAK', 'DALAM_PERBAIKAN') NOT NULL DEFAULT 'BAIK',
  location POINT NOT NULL SRID 4326,
  is_demo_sample TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pju_id),
  UNIQUE KEY uq_pju_code (pju_code),
  KEY idx_pju_condition (condition_status),
  KEY idx_pju_road (road_name),
  SPATIAL KEY idx_pju_location (location)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jenis_kerusakan (
  damage_type_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  damage_name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  PRIMARY KEY (damage_type_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS laporan_kerusakan (
  report_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pju_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  assigned_officer_id BIGINT UNSIGNED NULL,
  damage_type_id BIGINT UNSIGNED NOT NULL,
  description TEXT NOT NULL,
  evidence_photo_url VARCHAR(255) NULL,
  report_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK') NOT NULL DEFAULT 'MENUNGGU',
  withdrawal_reason TEXT NULL,
  withdrawn_at DATETIME NULL,
  withdrawn_by BIGINT UNSIGNED NULL,
  withdrawn_by_name VARCHAR(100) NULL,
  PRIMARY KEY (report_id),
  KEY idx_laporan_status (status),
  KEY idx_laporan_date (report_date),
  KEY idx_laporan_user (user_id),
  KEY idx_laporan_officer (assigned_officer_id),
  KEY idx_laporan_pju (pju_id),
  KEY idx_laporan_damage_type (damage_type_id),
  CONSTRAINT fk_laporan_pju FOREIGN KEY (pju_id) REFERENCES pju (pju_id) ON DELETE CASCADE,
  CONSTRAINT fk_laporan_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_laporan_officer FOREIGN KEY (assigned_officer_id) REFERENCES users (user_id) ON DELETE SET NULL,
  CONSTRAINT fk_laporan_damage_type FOREIGN KEY (damage_type_id) REFERENCES jenis_kerusakan (damage_type_id) ON DELETE RESTRICT,
  CONSTRAINT fk_laporan_withdrawn_by FOREIGN KEY (withdrawn_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS riwayat_perbaikan (
  repair_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id BIGINT UNSIGNED NOT NULL,
  handled_by BIGINT UNSIGNED NOT NULL,
  repair_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  repair_description TEXT NOT NULL,
  PRIMARY KEY (repair_id),
  UNIQUE KEY uq_repair_report (report_id),
  KEY idx_riwayat_date (repair_date),
  KEY idx_riwayat_officer (handled_by),
  CONSTRAINT fk_riwayat_report FOREIGN KEY (report_id) REFERENCES laporan_kerusakan (report_id) ON DELETE CASCADE,
  CONSTRAINT fk_riwayat_officer FOREIGN KEY (handled_by) REFERENCES users (user_id) ON DELETE RESTRICT
) ENGINE=InnoDB;
