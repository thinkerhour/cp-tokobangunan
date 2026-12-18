const pool = require('../config/database');

// GET /api/suppliers
const getAll = async (req, res) => {
  try {
    const { search, include_inactive } = req.query;
    const conditions = [];
    const params = [];

    if (!include_inactive) {
      conditions.push('s.is_active = 1');
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(s.code LIKE ? OR s.name LIKE ? OR s.contact_person LIKE ? OR s.phone LIKE ?)');
      params.push(q, q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(`
      SELECT s.*,
             COUNT(p.id) AS purchase_count,
             COALESCE(SUM(p.grand_total), 0) AS total_purchased
      FROM suppliers s
      LEFT JOIN purchases p ON p.supplier_id = s.id
      ${where}
      GROUP BY s.id
      ORDER BY s.name ASC
    `, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/suppliers/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Supplier tidak ditemukan' });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/suppliers
const create = async (req, res) => {
  const { code, name, contact_person, phone, address } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama pemasok wajib diisi' });
  try {
    const [result] = await pool.query(
      'INSERT INTO suppliers (code, name, contact_person, phone, address) VALUES (?, ?, ?, ?, ?)',
      [code.trim().toUpperCase(), name.trim(), contact_person || null, phone || null, address || null]
    );
    return res.status(201).json({ success: true, message: 'Pemasok berhasil dibuat', data: { id: result.insertId } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode pemasok sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/suppliers/:id
const update = async (req, res) => {
  const { code, name, contact_person, phone, address, is_active } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama pemasok wajib diisi' });
  try {
    const [result] = await pool.query(
      'UPDATE suppliers SET code=?, name=?, contact_person=?, phone=?, address=?, is_active=? WHERE id=?',
      [code.trim().toUpperCase(), name.trim(), contact_person || null, phone || null, address || null, is_active !== undefined ? (is_active ? 1 : 0) : 1, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Pemasok tidak ditemukan' });
    return res.json({ success: true, message: 'Pemasok berhasil diupdate' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode pemasok sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/suppliers/:id (soft delete)
const remove = async (req, res) => {
  try {
    const [result] = await pool.query('UPDATE suppliers SET is_active=0 WHERE id=?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Pemasok tidak ditemukan' });
    return res.json({ success: true, message: 'Pemasok berhasil dinonaktifkan' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
