CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(40) NOT NULL UNIQUE,
  starts_at TIME NOT NULL,
  ends_at TIME NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'operator',
  shift_id UUID REFERENCES shifts(id),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS shift_id UUID REFERENCES shifts(id);

CREATE TABLE IF NOT EXISTS machines (
  id VARCHAR(60) PRIMARY KEY,
  machine_group VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS productions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  production_no VARCHAR(80) NOT NULL UNIQUE,
  job_no VARCHAR(80) NOT NULL,
  do_no VARCHAR(80) NOT NULL,
  motif VARCHAR(80) NOT NULL,
  color VARCHAR(50) NOT NULL,
  buyer VARCHAR(100) NOT NULL,
  construction VARCHAR(160) NOT NULL,
  order_qty NUMERIC(14, 2) NOT NULL CHECK (order_qty >= 0),
  qr_payload TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS production_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id UUID NOT NULL REFERENCES productions(id),
  operation_id VARCHAR(60),
  operation_name VARCHAR(120),
  operation_no VARCHAR(30) NOT NULL,
  next_operation_no VARCHAR(30),
  machine_group VARCHAR(60) NOT NULL,
  machine_id VARCHAR(60),
  machine_name VARCHAR(120) NOT NULL,
  sequence INTEGER NOT NULL,
  UNIQUE (production_id, operation_no),
  UNIQUE (production_id, sequence)
);

ALTER TABLE production_routes ADD COLUMN IF NOT EXISTS machine_id VARCHAR(60);
ALTER TABLE production_routes ADD COLUMN IF NOT EXISTS operation_id VARCHAR(60);
ALTER TABLE production_routes ADD COLUMN IF NOT EXISTS operation_name VARCHAR(120);
ALTER TABLE production_routes ADD COLUMN IF NOT EXISTS next_operation_no VARCHAR(30);

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id UUID NOT NULL REFERENCES productions(id),
  machine_id VARCHAR(60) NOT NULL REFERENCES machines(id),
  operation_id VARCHAR(60),
  operation_no VARCHAR(30) NOT NULL,
  shift_id UUID REFERENCES shifts(id),
  user_id UUID NOT NULL REFERENCES users(id),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  quantity NUMERIC(14, 2) NOT NULL CHECK (quantity >= 0),
  notes TEXT NOT NULL DEFAULT '',
  qr_payload TEXT NOT NULL,
  idempotency_key UUID UNIQUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_at >= start_at)
);

ALTER TABLE transactions ALTER COLUMN shift_id DROP NOT NULL;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS idempotency_key UUID UNIQUE;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS operation_id VARCHAR(60);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  user_id UUID NOT NULL REFERENCES users(id),
  action VARCHAR(20) NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS transactions_created_at_idx ON transactions (created_at DESC) WHERE deleted_at IS NULL;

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
