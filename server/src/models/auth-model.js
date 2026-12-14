import { pool } from '../config/database.js'

export class AuthModel {
  async listShifts() {
    const result = await pool.query('SELECT id, name FROM shifts WHERE active = TRUE ORDER BY starts_at')
    return result.rows
  }

  async findUserByUsername(username) {
    const result = await pool.query(
      `SELECT u.id, u.username, u.password_hash, u.full_name, u.role,
        u.shift_id AS "shiftId", s.name AS "shiftName"
       FROM users u LEFT JOIN shifts s ON s.id = u.shift_id
       WHERE u.username = $1 AND u.active = TRUE`,
      [username],
    )
    return result.rows[0] ?? null
  }

  async findShift(id) {
    const result = await pool.query('SELECT id, name FROM shifts WHERE id = $1 AND active = TRUE', [id])
    return result.rows[0] ?? null
  }

  async setUserShift(userId, shiftId) {
    const result = await pool.query(
      `UPDATE users u SET shift_id = s.id
       FROM shifts s
       WHERE u.id = $1 AND s.id = $2 AND u.active = TRUE AND s.active = TRUE
       RETURNING s.id, s.name`,
      [userId, shiftId],
    )
    return result.rows[0] ?? null
  }
}
