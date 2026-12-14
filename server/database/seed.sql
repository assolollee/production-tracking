INSERT INTO shifts (name, starts_at, ends_at) VALUES
  ('Shift 1', '07:00', '15:00'),
  ('Shift 2', '15:00', '23:00'),
  ('Shift 3', '23:00', '07:00')
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (username, password_hash, full_name, role, shift_id) VALUES
  ('admin', '$2a$10$ULsujgAcyfewLlqZxG53u.smkj/NWWTU8knKQKysmQObLwcJ2ucJi', 'Administrator Produksi', 'admin', NULL),
  ('operator', '$2a$10$zMGb67dTjlNtB.sbkB4/bOtJMBV98qfZWntenhZxcLhmRYBnLTj7i', 'Operator Produksi', 'operator', (SELECT id FROM shifts WHERE name = 'Shift 1')),
  ('Oprator2', '$2a$10$U3dkkIizb7MG2fKEoXe/VudM/L3zVbCNlngkEdV1ckV3auVe2HqYO', 'Operator 2', 'operator', (SELECT id FROM shifts WHERE name = 'Shift 1'))
ON CONFLICT (username) DO NOTHING;

UPDATE users
SET shift_id = (SELECT id FROM shifts WHERE name = 'Shift 1')
WHERE username = 'operator' AND shift_id IS NULL;

UPDATE users
SET shift_id = (SELECT id FROM shifts WHERE name = 'Shift 1')
WHERE username = 'Oprator2' AND shift_id IS NULL;

UPDATE users
SET shift_id = NULL
WHERE username = 'admin' AND role = 'admin';

INSERT INTO machines (id, machine_group, name) VALUES
  ('CAL-001', 'CALENDER', 'CALENDER 01'),
  ('BG-001', 'BAGI GREIGE', 'BAGI GREIGE 01'),
  ('AF1', 'PNONE', 'Mesin AF1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO productions (production_no, job_no, do_no, motif, color, buyer, construction, order_qty, qr_payload)
VALUES (
  'P.012026.000002',
  'RTR.2025.DEC.122',
  'SO.RG.1225.00158',
  'NM 0691',
  'Bw',
  'LL',
  '30 RY x 30 RY 84 x 50 62"',
  2500.00,
  'P.012026.000002;RTR.2025.DEC.122;LL;NM 0691;Bw;5637232326;5637237732;5637263903;2,500.00;0.00;;'
)
ON CONFLICT (production_no) DO NOTHING;

INSERT INTO production_routes (production_id, operation_no, machine_group, machine_name, sequence)
SELECT p.id, route.operation_no, route.machine_group, route.machine_name, route.sequence
FROM productions p
CROSS JOIN (VALUES
  ('OP-01', 'CALENDER', 'CALENDER', 1),
  ('OP-02', 'BAGI GREIGE', 'BAGI GREIGE', 2)
) AS route(operation_no, machine_group, machine_name, sequence)
WHERE p.production_no = 'P.012026.000002'
ON CONFLICT (production_id, operation_no) DO NOTHING;

INSERT INTO transactions (
  production_id, machine_id, operation_no, shift_id, user_id,
  start_at, end_at, quantity, notes, qr_payload, idempotency_key
)
SELECT
  p.id, m.id, 'OP-01', s.id, u.id,
  NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours',
  250.00, 'Data uji awal (seed)', p.qr_payload, gen_random_uuid()
FROM productions p
JOIN machines m ON m.id = 'CAL-001'
JOIN shifts s ON s.name = 'Shift 1'
JOIN users u ON u.username = 'operator'
WHERE p.production_no = 'P.012026.000002'
  AND NOT EXISTS (
    SELECT 1 FROM transactions t
    WHERE t.production_id = p.id AND t.notes = 'Data uji awal (seed)' AND t.deleted_at IS NULL
  );

INSERT INTO transactions (
  production_id, machine_id, operation_no, shift_id, user_id,
  start_at, end_at, quantity, notes, qr_payload, idempotency_key
)
SELECT
  p.id, m.id, 'OP-01', s.id, u.id,
  NOW() - INTERVAL '5 hours', NOW() - INTERVAL '4 hours',
  125.00, 'Data uji awal (Oprator2)', p.qr_payload, gen_random_uuid()
FROM productions p
JOIN machines m ON m.id = 'CAL-001'
JOIN users u ON u.username = 'Oprator2'
JOIN shifts s ON s.id = u.shift_id
WHERE p.production_no = 'P.012026.000002'
  AND NOT EXISTS (
    SELECT 1 FROM transactions t
    WHERE t.production_id = p.id AND t.notes = 'Data uji awal (Oprator2)' AND t.deleted_at IS NULL
  );
