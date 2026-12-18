const bcrypt = require('bcryptjs');
const pool = require('../config/database');

// GET /api/users (Owner only)
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, username, full_name, role, is_active, created_at, updated_at
      FROM users
      ORDER BY CASE WHEN role = 'owner' THEN 0 ELSE 1 END, full_name ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/users/logs (Owner only)
const getActivityLogs = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);
    const [rows] = await pool.query(`
      SELECT al.*, u.username, u.full_name, u.role
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT ?
    `, [limit]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/users (Owner only)
const create = async (req, res) => {
  const { username, full_name, password, role, is_active } = req.body;
  if (!username || !full_name || !password) {
    return res.status(400).json({ success: false, message: 'Username, nama lengkap, dan kata sandi wajib diisi' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter' });
  }
  const userRole = role === 'owner' ? 'owner' : 'karyawan';
  try {
    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, ?, ?)',
      [username.trim(), password_hash, full_name.trim(), userRole, is_active === false || is_active === 0 ? 0 : 1]
    );

    await pool.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'create_user', JSON.stringify({ target_id: result.insertId, username, role: userRole }), req.ip]
    );

    return res.status(201).json({
      success: true,
      message: 'Pengguna berhasil ditambahkan',
      data: { id: result.insertId, username: username.trim(), full_name: full_name.trim(), role: userRole },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/users/:id (Owner only)
const update = async (req, res) => {
  const { username, full_name, password, role, is_active } = req.body;
  const targetId = parseInt(req.params.id, 10);
  if (!full_name || !username) {
    return res.status(400).json({ success: false, message: 'Username dan nama lengkap wajib diisi' });
  }
  if (targetId === req.user.id && (is_active === false || is_active === 0)) {
    return res.status(400).json({ success: false, message: 'Tidak dapat menonaktifkan akun yang sedang digunakan' });
  }
  if (targetId === req.user.id && role && role !== req.user.role) {
    return res.status(400).json({ success: false, message: 'Tidak dapat mengubah peran akun Anda sendiri' });
  }

  try {
    const userRole = role === 'owner' ? 'owner' : 'karyawan';
    const activeVal = is_active === false || is_active === 0 ? 0 : 1;

    if (password && password.trim().length > 0) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter' });
      }
      const password_hash = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE users SET username=?, full_name=?, role=?, is_active=?, password_hash=? WHERE id=?',
        [username.trim(), full_name.trim(), userRole, activeVal, password_hash, targetId]
      );
    } else {
      await pool.query(
        'UPDATE users SET username=?, full_name=?, role=?, is_active=? WHERE id=?',
        [username.trim(), full_name.trim(), userRole, activeVal, targetId]
      );
    }

    await pool.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'update_user', JSON.stringify({ target_id: targetId, username, role: userRole, is_active: activeVal }), req.ip]
    );

    return res.json({ success: true, message: 'Data pengguna berhasil diperbarui' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/users/:id (Owner only - soft deactivate)
const remove = async (req, res) => {
  const targetId = parseInt(req.params.id, 10);
  if (targetId === req.user.id) {
    return res.status(400).json({ success: false, message: 'Tidak dapat menghapus/menonaktifkan akun sendiri' });
  }
  try {
    const [result] = await pool.query('UPDATE users SET is_active = 0 WHERE id = ?', [targetId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
    }
    await pool.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'deactivate_user', JSON.stringify({ target_id: targetId }), req.ip]
    );
    return res.json({ success: true, message: 'Akun pengguna berhasil dinonaktifkan' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getActivityLogs, create, update, remove };
