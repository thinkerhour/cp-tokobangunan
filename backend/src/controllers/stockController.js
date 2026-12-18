const pool = require('../config/database');

// GET /api/stocks (full stock overview with category & status filters)
const getOverview = async (req, res) => {
  try {
    const { category_id, status, search } = req.query;
    const conditions = ['p.is_active = 1'];
    const params = [];

    if (category_id) {
      conditions.push('p.category_id = ?');
      params.push(category_id);
    }
    if (status === 'habis') conditions.push('p.stock <= 0');
    else if (status === 'menipis') conditions.push('p.stock > 0 AND p.stock <= p.min_stock_alert');
    else if (status === 'tersedia') conditions.push('p.stock > p.min_stock_alert');

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.name LIKE ? OR p.code LIKE ?)');
      params.push(q, q);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name, c.code AS category_code,
             u.name AS base_unit_name, u.code AS base_unit_code,
        CASE
          WHEN p.stock <= 0 THEN 'habis'
          WHEN p.stock <= p.min_stock_alert THEN 'menipis'
          ELSE 'tersedia'
        END AS stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      ${where}
      ORDER BY p.stock ASC, p.name ASC
    `, params);

    const [byCategory] = await pool.query(`
      SELECT c.id, c.code, c.name,
             COUNT(p.id) AS total_items,
             SUM(CASE WHEN p.stock <= 0 THEN 1 ELSE 0 END) AS out_count,
             SUM(CASE WHEN p.stock > 0 AND p.stock <= p.min_stock_alert THEN 1 ELSE 0 END) AS low_count,
             COALESCE(SUM(p.stock), 0) AS total_stock
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
      GROUP BY c.id
      ORDER BY c.name ASC
    `);

    return res.json({ success: true, data: rows, byCategory });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/stocks/low
const getLowStock = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name, u.name AS base_unit_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      WHERE p.stock <= p.min_stock_alert AND p.stock > 0 AND p.is_active = 1
      ORDER BY p.stock ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/stocks/out
const getOutOfStock = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name, u.name AS base_unit_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      WHERE p.stock <= 0 AND p.is_active = 1
      ORDER BY p.name ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/stocks/adjust
const adjust = async (req, res) => {
  const { product_id, adjustment_type, quantity, reason } = req.body;
  if (!product_id || !adjustment_type || quantity === undefined) {
    return res.status(400).json({ success: false, message: 'product_id, adjustment_type, quantity wajib diisi' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [products] = await conn.query('SELECT name, stock FROM products WHERE id = ? FOR UPDATE', [product_id]);
    if (products.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }
    const qty = parseFloat(quantity);
    const qty_before = parseFloat(products[0].stock);
    let qty_after;

    if (adjustment_type === 'in') qty_after = qty_before + qty;
    else if (adjustment_type === 'out') qty_after = Math.max(0, qty_before - qty);
    else if (adjustment_type === 'set') qty_after = Math.max(0, qty);
    else {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'adjustment_type harus in, out, atau set' });
    }

    await conn.query(
      'INSERT INTO stock_adjustments (product_id, user_id, adjustment_type, quantity, quantity_before, quantity_after, reason, adjustment_date) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())',
      [product_id, req.user.id, adjustment_type, qty, qty_before, qty_after, reason || null]
    );
    await conn.query('UPDATE products SET stock = ? WHERE id = ?', [qty_after, product_id]);

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [
        req.user.id,
        'stock_adjustment',
        JSON.stringify({ product_id, product_name: products[0].name, adjustment_type, qty_before, qty_after, reason: reason || null }),
        req.ip,
      ]
    );

    await conn.commit();
    return res.json({
      success: true,
      message: 'Stok berhasil disesuaikan',
      data: { quantity_before: qty_before, quantity_after: qty_after },
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/stocks/adjustments
const getAdjustments = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT sa.*, p.name AS product_name, p.code AS product_code,
             u.full_name AS adjusted_by, un.name AS base_unit_name
      FROM stock_adjustments sa
      LEFT JOIN products p ON sa.product_id = p.id
      LEFT JOIN units un ON p.base_unit_id = un.id
      LEFT JOIN users u ON sa.user_id = u.id
      ORDER BY sa.adjustment_date DESC, sa.id DESC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getOverview, getLowStock, getOutOfStock, adjust, getAdjustments };
