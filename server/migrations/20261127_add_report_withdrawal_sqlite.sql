CREATE TABLE laporan_kerusakan_withdrawal_new (
  report_id INTEGER PRIMARY KEY AUTOINCREMENT,
  pju_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  assigned_officer_id INTEGER,
  damage_type_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  evidence_photo_url TEXT,
  report_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'MENUNGGU'
    CHECK (status IN ('MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK')),
  withdrawal_reason TEXT,
  withdrawn_at DATETIME,
  withdrawn_by INTEGER,
  withdrawn_by_name TEXT,
  FOREIGN KEY (pju_id) REFERENCES pju(pju_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_officer_id) REFERENCES users(user_id) ON DELETE SET NULL,
  FOREIGN KEY (damage_type_id) REFERENCES jenis_kerusakan(damage_type_id) ON DELETE RESTRICT,
  FOREIGN KEY (withdrawn_by) REFERENCES users(user_id) ON DELETE SET NULL
);

INSERT INTO laporan_kerusakan_withdrawal_new (
  report_id, pju_id, user_id, assigned_officer_id, damage_type_id, description,
  evidence_photo_url, report_date, status
)
SELECT
  report_id, pju_id, user_id, assigned_officer_id, damage_type_id, description,
  evidence_photo_url, report_date, status
FROM laporan_kerusakan;

DROP TABLE laporan_kerusakan;
ALTER TABLE laporan_kerusakan_withdrawal_new RENAME TO laporan_kerusakan;

CREATE INDEX idx_laporan_status ON laporan_kerusakan(status);
CREATE INDEX idx_laporan_user ON laporan_kerusakan(user_id);
CREATE INDEX idx_laporan_officer ON laporan_kerusakan(assigned_officer_id);
CREATE INDEX idx_laporan_pju ON laporan_kerusakan(pju_id);
