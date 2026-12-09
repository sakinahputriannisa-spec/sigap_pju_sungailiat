ALTER TABLE users ADD COLUMN username TEXT;

UPDATE users
SET username = CASE
  WHEN role = 'ADMIN' AND phone_number = '081234567890' THEN 'admin'
  WHEN role = 'PETUGAS' AND phone_number = '081234567891' THEN 'petugas'
  WHEN role = 'PELAPOR' AND phone_number = '081234567893' THEN 'pelapor'
  ELSE 'user_' || user_id
END
WHERE username IS NULL OR username = '';

CREATE UNIQUE INDEX idx_users_username ON users (username);
