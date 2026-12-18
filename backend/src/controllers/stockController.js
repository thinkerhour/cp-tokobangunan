const pool = require('../config/database');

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
    const [products] = await conn.query('SELECT stock FROM products WHERE id = ? FOR UPDATE', [product_id]);
    if (products.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }
    const qty = parseFloat(quantity);
    const qty_before = parseFloat(products[0].stock);
    let qty_after;

    if (adjustment_type === 'in') qty_after = qty_before + qty;
    else if (adjustment_type === 'out') qty_after = qty_before - qty;
    else if (adjustment_type === 'set') qty_after = qty;
    else {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'adjustment_type harus in, out, atau set' });
    }

    await conn.query(
      'INSERT INTO stock_adjustments (product_id, user_id, adjustment_type, quantity, quantity_before, quantity_after, reason, adjustment_date) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())',
      [product_id, req.user.id, adjustment_type, qty, qty_before, qty_after, reason || null]
    );
    await conn.query('UPDATE products SET stock = ? WHERE id = ?', [qty_after, product_id]);

    await conn.commit();
    return res.json({ success: true, message: 'Stok berhasil disesuaikan', data: { quantity_before: qty_before, quantity_after: qty_after } });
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
      SELECT sa.*, p.name AS product_name, p.code AS product_code, u.full_name AS adjusted_by
      FROM stock_adjustments sa
      LEFT JOIN products p ON sa.product_id = p.id
      LEFT JOIN users u ON sa.user_id = u.id
      ORDER BY sa.adjustment_date DESC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getLowStock, getOutOfStock, adjust, getAdjustments };
