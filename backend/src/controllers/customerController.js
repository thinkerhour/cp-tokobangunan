const pool = require('../config/database');

// GET /api/customers
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM customers ORDER BY name ASC');
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/customers/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM customers WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/customers
const create = async (req, res) => {
  const { code, name, phone, address, default_discount_percent } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Code dan name wajib diisi' });
  try {
    const [result] = await pool.query(
      'INSERT INTO customers (code, name, phone, address, default_discount_percent) VALUES (?, ?, ?, ?, ?)',
      [code, name, phone || null, address || null, default_discount_percent || 0]
    );
    return res.status(201).json({ success: true, message: 'Pelanggan berhasil dibuat', data: { id: result.insertId } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode pelanggan sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/customers/:id
const update = async (req, res) => {
  const { code, name, phone, address, default_discount_percent } = req.body;
  try {
    const [result] = await pool.query(
      'UPDATE customers SET code=?, name=?, phone=?, address=?, default_discount_percent=? WHERE id=?',
      [code, name, phone || null, address || null, default_discount_percent || 0, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    return res.json({ success: true, message: 'Pelanggan berhasil diupdate' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode pelanggan sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/customers/:id
const remove = async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM customers WHERE id=?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });
    return res.json({ success: true, message: 'Pelanggan berhasil dihapus' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
