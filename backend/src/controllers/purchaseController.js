const pool = require('../config/database');

// POST /api/purchases
const create = async (req, res) => {
  const { invoice_number, supplier_id, purchase_date, notes, shipping_cost, tax_amount } = req.body;
  let items = req.body.items;

  if (typeof items === 'string') {
    try {
      items = JSON.parse(items);
    } catch {
      return res.status(400).json({ success: false, message: 'Format items tidak valid' });
    }
  }

  if (!invoice_number || !supplier_id || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Nomor faktur, pemasok, dan minimal 1 item wajib diisi' });
  }

  const shipping = parseFloat(shipping_cost || 0) || 0;
  const tax = parseFloat(tax_amount || 0) || 0;
  const attachmentPath = req.file ? `/uploads/${req.file.filename}` : null;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let itemsTotal = 0;
    for (const item of items) {
      itemsTotal += (parseFloat(item.purchase_price) || 0) * (parseFloat(item.quantity) || 0);
    }
    const grand_total = itemsTotal + shipping + tax;

    const [result] = await conn.query(
      'INSERT INTO purchases (invoice_number, supplier_id, user_id, purchase_date, shipping_cost, tax_amount, grand_total, attachment_path, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [invoice_number.trim(), supplier_id, req.user.id, purchase_date || new Date(), shipping, tax, grand_total, attachmentPath, notes || null]
    );
    const purchaseId = result.insertId;

    for (const item of items) {
      const qty = parseFloat(item.quantity);
      const factor = parseFloat(item.conversion_factor || 1);
      const price = parseFloat(item.purchase_price);
      const subtotal = qty * price;

      await conn.query(
        'INSERT INTO purchase_items (purchase_id, product_id, unit_id, quantity, conversion_factor, purchase_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [purchaseId, item.product_id, item.unit_id, qty, factor, price, subtotal]
      );

      // Update stock in base unit: qty * conversion_factor
      await conn.query(
        'UPDATE products SET stock = stock + ? WHERE id = ?',
        [qty * factor, item.product_id]
      );
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'create_purchase', JSON.stringify({ purchase_id: purchaseId, invoice_number, grand_total, item_count: items.length }), req.ip]
    );

    await conn.commit();
    return res.status(201).json({ success: true, message: 'Barang masuk berhasil disimpan & stok diperbarui', data: { id: purchaseId } });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Nomor invoice sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/purchases
const getAll = async (req, res) => {
  try {
    const { supplier_id, search, start_date, end_date } = req.query;
    const conditions = [];
    const params = [];

    if (supplier_id) {
      conditions.push('p.supplier_id = ?');
      params.push(supplier_id);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.invoice_number LIKE ? OR s.name LIKE ? OR p.notes LIKE ?)');
      params.push(q, q, q);
    }
    if (start_date) {
      conditions.push('p.purchase_date >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conditions.push('p.purchase_date <= ?');
      params.push(end_date);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(`
      SELECT p.*, s.name AS supplier_name, s.code AS supplier_code, u.full_name AS created_by,
             COUNT(pi.id) AS item_count,
             COALESCE(SUM(pi.quantity), 0) AS total_qty
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
      ${where}
      GROUP BY p.id
      ORDER BY p.purchase_date DESC, p.id DESC
    `, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/purchases/price-comparison (FR-09 / Sprint 1 FR-11)
const getPriceComparison = async (req, res) => {
  try {
    const { product_id, search } = req.query;
    const conditions = [];
    const params = [];

    if (product_id) {
      conditions.push('pi.product_id = ?');
      params.push(product_id);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(pr.name LIKE ? OR pr.code LIKE ? OR s.name LIKE ?)');
      params.push(q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(`
      SELECT
        pr.id AS product_id,
        pr.code AS product_code,
        pr.name AS product_name,
        s.id AS supplier_id,
        s.code AS supplier_code,
        s.name AS supplier_name,
        un.name AS unit_name,
        pi.unit_id,
        MIN(pi.purchase_price) AS min_price,
        MAX(pi.purchase_price) AS max_price,
        ROUND(AVG(pi.purchase_price), 2) AS avg_price,
        SUBSTRING_INDEX(GROUP_CONCAT(pi.purchase_price ORDER BY p.purchase_date DESC, pi.id DESC), ',', 1) + 0 AS last_price,
        MAX(p.purchase_date) AS last_purchase_date,
        COUNT(pi.id) AS purchase_count
      FROM purchase_items pi
      INNER JOIN purchases p ON pi.purchase_id = p.id
      INNER JOIN products pr ON pi.product_id = pr.id
      INNER JOIN suppliers s ON p.supplier_id = s.id
      INNER JOIN units un ON pi.unit_id = un.id
      ${where}
      GROUP BY pr.id, s.id, pi.unit_id
      ORDER BY pr.name ASC, last_price ASC
    `, params);

    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/purchases/:id
const getOne = async (req, res) => {
  try {
    const [purchases] = await pool.query(`
      SELECT p.*, s.name AS supplier_name, s.code AS supplier_code, s.phone AS supplier_phone, u.full_name AS created_by
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `, [req.params.id]);
    if (purchases.length === 0) return res.status(404).json({ success: false, message: 'Pembelian tidak ditemukan' });

    const [items] = await pool.query(`
      SELECT pi.*, pr.name AS product_name, pr.code AS product_code, un.name AS unit_name, un.code AS unit_code
      FROM purchase_items pi
      LEFT JOIN products pr ON pi.product_id = pr.id
      LEFT JOIN units un ON pi.unit_id = un.id
      WHERE pi.purchase_id = ?
    `, [req.params.id]);

    return res.json({ success: true, data: { ...purchases[0], items } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/purchases/product/:productId
const getByProduct = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT pi.*, p.invoice_number, p.purchase_date, s.name AS supplier_name, s.code AS supplier_code, un.name AS unit_name
      FROM purchase_items pi
      LEFT JOIN purchases p ON pi.purchase_id = p.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN units un ON pi.unit_id = un.id
      WHERE pi.product_id = ?
      ORDER BY p.purchase_date DESC, pi.id DESC
    `, [req.params.productId]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { create, getAll, getOne, getByProduct, getPriceComparison };
