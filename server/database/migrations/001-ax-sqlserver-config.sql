CREATE TABLE IF NOT EXISTS ax_sqlserver_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  server VARCHAR(255) NOT NULL,
  port INTEGER NOT NULL CHECK (port BETWEEN 1 AND 65535),
  database_name VARCHAR(128) NOT NULL,
  username VARCHAR(128) NOT NULL,
  password_ciphertext TEXT,
  password_iv VARCHAR(24),
  password_auth_tag VARCHAR(32),
  query_text TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  encrypt BOOLEAN NOT NULL DEFAULT TRUE,
  trust_server_certificate BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (password_ciphertext IS NULL AND password_iv IS NULL AND password_auth_tag IS NULL)
    OR (password_ciphertext IS NOT NULL AND password_iv IS NOT NULL AND password_auth_tag IS NOT NULL)
  )
);
