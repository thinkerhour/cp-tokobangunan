const pool = require('../config/database');

function computeTier(totalSpent) {
  if (totalSpent >= 100000000) return { tier: 'Gold Partner', badge: 'gold' };
  if (totalSpent >= 25000000) return { tier: 'Silver Partner', badge: 'silver' };
  return { tier: 'Mitra Reguler', badge: 'bronze' };
}

// GET /api/customers
const getAll = async (req, res) => {
  try {
    const { search } = req.query;
    const conditions = ['1=1'];
    const params = [];
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(c.code LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
      params.push(q, q, q);
    }

    const [rows] = await pool.query(`
      SELECT c.*,
             COUNT(CASE WHEN s.status = 'completed' THEN 1 END) AS total_transactions,
             COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.grand_total ELSE 0 END), 0) AS total_spent,
             COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.discount_total ELSE 0 END), 0) AS total_discount_given,
             MAX(CASE WHEN s.status = 'completed' THEN s.transaction_date END) AS last_transaction_date
      FROM customers c
      LEFT JOIN sales s ON s.customer_id = c.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY c.id
      ORDER BY total_spent DESC, c.name ASC
    `, params);

    const enriched = rows.map((r) => {
      const spent = Number(r.total_spent || 0);
      const { tier, badge } = computeTier(spent);
      const reward_points = Math.floor(spent / 100000); // 1 point per Rp 100.000
      return { ...r, total_spent: spent, reward_points, loyalty_tier: tier, loyalty_badge: badge };
    });

    return res.json({ success: true, data: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/customers/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM customers WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pelanggan tidak ditemukan' });

    const [sales] = await pool.query(`
      SELECT id, invoice_number, transaction_date, subtotal, discount_total, grand_total, status
      FROM sales
      WHERE customer_id = ?
      ORDER BY transaction_date DESC
      LIMIT 30
    `, [req.params.id]);

    const totalSpent = sales.filter((s) => s.status === 'completed').reduce((sum, s) => sum + Number(s.grand_total || 0), 0);
    const { tier, badge } = computeTier(totalSpent);

    return res.json({
      success: true,
      data: {
        ...rows[0],
        total_spent: totalSpent,
        reward_points: Math.floor(totalSpent / 100000),
        loyalty_tier: tier,
        loyalty_badge: badge,
        sales_history: sales,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/customers
const create = async (req, res) => {
  const { code, name, phone, address, default_discount_percent } = req.body;
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama pelanggan wajib diisi' });
  try {
    const [result] = await pool.query(
      'INSERT INTO customers (code, name, phone, address, default_discount_percent) VALUES (?, ?, ?, ?, ?)',
      [code.trim().toUpperCase(), name.trim(), phone || null, address || null, parseFloat(default_discount_percent || 0) || 0]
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
  if (!code || !name) return res.status(400).json({ success: false, message: 'Kode dan nama pelanggan wajib diisi' });
  try {
    const [result] = await pool.query(
      'UPDATE customers SET code=?, name=?, phone=?, address=?, default_discount_percent=? WHERE id=?',
      [code.trim().toUpperCase(), name.trim(), phone || null, address || null, parseFloat(default_discount_percent || 0) || 0, req.params.id]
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
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ success: false, message: 'Pelanggan tidak bisa dihapus karena memiliki riwayat transaksi' });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
