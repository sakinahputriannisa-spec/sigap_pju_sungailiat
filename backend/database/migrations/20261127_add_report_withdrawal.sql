ALTER TABLE laporan_kerusakan
  MODIFY COLUMN status ENUM('MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK')
    NOT NULL DEFAULT 'MENUNGGU',
  ADD COLUMN withdrawal_reason TEXT NULL AFTER status,
  ADD COLUMN withdrawn_at DATETIME NULL AFTER withdrawal_reason,
  ADD COLUMN withdrawn_by BIGINT UNSIGNED NULL AFTER withdrawn_at,
  ADD COLUMN withdrawn_by_name VARCHAR(100) NULL AFTER withdrawn_by,
  ADD CONSTRAINT fk_laporan_withdrawn_by
    FOREIGN KEY (withdrawn_by) REFERENCES users (user_id) ON DELETE SET NULL;
