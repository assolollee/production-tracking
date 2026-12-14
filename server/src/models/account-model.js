import { pool } from '../config/database.js'

const accountSelect = `
  SELECT u.id, u.username, u.full_name AS "fullName", u.role, u.active,
    u.shift_id AS "shiftId", s.name AS "shiftName", u.created_at AS "createdAt"
  FROM users u
  LEFT JOIN shifts s ON s.id = u.shift_id`

export class AccountModel {
  async list() {
    const result = await pool.query(`${accountSelect} ORDER BY u.role, u.username`)
    return result.rows
  }

  async findById(id) {
    const result = await pool.query(`${accountSelect} WHERE u.id = $1`, [id])
    return result.rows[0] ?? null
  }

  async create({ username, fullName, role, shiftId, passwordHash }) {
    const result = await pool.query(
      `INSERT INTO users (username, full_name, role, shift_id, password_hash)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [username, fullName, role, shiftId, passwordHash],
    )
    return this.findById(result.rows[0].id)
  }

  async update(id, { fullName, role, shiftId, active }) {
    const result = await pool.query(
      `UPDATE users SET full_name = $1, role = $2, shift_id = $3, active = $4
       WHERE id = $5 RETURNING id`,
      [fullName, role, shiftId, active, id],
    )
    return result.rowCount ? this.findById(id) : null
  }

  async setPassword(id, passwordHash) {
    const result = await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id',
      [passwordHash, id],
    )
    return result.rowCount > 0
  }

  async countActiveAdmins() {
    const result = await pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND active = TRUE")
    return result.rows[0].count
  }
}
