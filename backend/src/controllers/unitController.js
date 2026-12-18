const pool = require('../config/database');

// GET /api/units
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT u.*, COUNT(DISTINCT pu.product_id) AS usage_count
      FROM units u
      LEFT JOIN product_units pu ON pu.unit_id = u.id
      GROUP BY u.id
      ORDER BY u.name ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/units/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM units WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Satuan tidak ditemukan' });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/units
const create = async (req, res) => {
  const { code, name } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama satuan wajib diisi' });
  try {
    const [result] = await pool.query('INSERT INTO units (code, name) VALUES (?, ?)', [code.trim().toUpperCase(), name.trim()]);
    return res.status(201).json({ success: true, message: 'Satuan berhasil dibuat', data: { id: result.insertId } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode satuan sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/units/:id
const update = async (req, res) => {
  const { code, name } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama satuan wajib diisi' });
  try {
    const [result] = await pool.query('UPDATE units SET code=?, name=? WHERE id=?', [code.trim().toUpperCase(), name.trim(), req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Satuan tidak ditemukan' });
    return res.json({ success: true, message: 'Satuan berhasil diupdate' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode satuan sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/units/:id
const remove = async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM units WHERE id=?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Satuan tidak ditemukan' });
    return res.json({ success: true, message: 'Satuan berhasil dihapus' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ success: false, message: 'Satuan tidak bisa dihapus karena masih digunakan oleh produk atau transaksi' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
