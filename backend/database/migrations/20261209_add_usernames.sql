ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL AFTER user_id;

UPDATE users
SET username = CASE
  WHEN role = 'ADMIN' AND phone_number = '081234567890' THEN 'admin'
  WHEN role = 'PETUGAS' AND phone_number = '081234567891' THEN 'petugas'
  WHEN role = 'PELAPOR' AND phone_number = '081234567893' THEN 'pelapor'
  ELSE CONCAT('user_', user_id)
END
WHERE username IS NULL OR username = '';

ALTER TABLE users MODIFY COLUMN username VARCHAR(50) NOT NULL;

CREATE UNIQUE INDEX uq_users_username ON users (username);
