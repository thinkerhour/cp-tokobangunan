const pool = require('../config/database');

// GET /api/categories
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.*, COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/categories/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/categories
const create = async (req, res) => {
  const { code, name, description } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama kategori wajib diisi' });
  try {
    const [result] = await pool.query(
      'INSERT INTO categories (code, name, description) VALUES (?, ?, ?)',
      [code.trim().toUpperCase(), name.trim(), description || null]
    );
    return res.status(201).json({ success: true, message: 'Kategori berhasil dibuat', data: { id: result.insertId } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode kategori sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/categories/:id
const update = async (req, res) => {
  const { code, name, description } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama kategori wajib diisi' });
  try {
    const [result] = await pool.query(
      'UPDATE categories SET code=?, name=?, description=? WHERE id=?',
      [code.trim().toUpperCase(), name.trim(), description || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    return res.json({ success: true, message: 'Kategori berhasil diupdate' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode kategori sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/categories/:id
const remove = async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM categories WHERE id=?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
    return res.json({ success: true, message: 'Kategori berhasil dihapus' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ success: false, message: 'Kategori tidak bisa dihapus karena masih digunakan oleh produk' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
