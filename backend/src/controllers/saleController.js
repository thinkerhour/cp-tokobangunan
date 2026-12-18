const pool = require('../config/database');

// POST /api/sales
const create = async (req, res) => {
  const { invoice_number, transaction_date, customer_id, notes, items, payment } = req.body;
  if (!invoice_number || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'invoice_number dan items wajib diisi' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let subtotal = 0;
    let discount_total = 0;

    // Validate stock and prepare items
    const preparedItems = [];
    for (const item of items) {
      // Get product unit info
      const [puRows] = await conn.query(
        'SELECT pu.*, u.name as unit_name FROM product_units pu LEFT JOIN units u ON pu.unit_id = u.id WHERE pu.id = ?',
        [item.product_unit_id]
      );
      if (puRows.length === 0) throw new Error(`Product unit ${item.product_unit_id} tidak ditemukan`);
      const pu = puRows[0];

      // Get last purchase price (cost_price)
      const [lastPurchase] = await conn.query(`
        SELECT pi.purchase_price FROM purchase_items pi
        LEFT JOIN purchases p ON pi.purchase_id = p.id
        WHERE pi.product_id = ?
        ORDER BY p.purchase_date DESC, pi.id DESC
        LIMIT 1
      `, [item.product_id]);
      const cost_price = lastPurchase.length > 0 ? parseFloat(lastPurchase[0].purchase_price) : 0;

      const itemSubtotal = parseFloat(item.unit_price) * parseFloat(item.quantity) - parseFloat(item.discount_item || 0);
      subtotal += itemSubtotal;
      discount_total += parseFloat(item.discount_item || 0);

      preparedItems.push({ ...item, cost_price, conversion_factor: pu.conversion_factor, subtotal: itemSubtotal });
    }
    const grand_total = subtotal;

    // Insert sale header
    const [saleResult] = await conn.query(
      'INSERT INTO sales (invoice_number, transaction_date, user_id, customer_id, subtotal, discount_total, grand_total, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [invoice_number, transaction_date || new Date(), req.user.id, customer_id || null, subtotal, discount_total, grand_total, notes || null]
    );
    const saleId = saleResult.insertId;

    for (const item of preparedItems) {
      // Insert sale item
      await conn.query(
        'INSERT INTO sale_items (sale_id, product_id, product_unit_id, quantity, unit_price, cost_price, discount_item, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [saleId, item.product_id, item.product_unit_id, item.quantity, item.unit_price, item.cost_price, item.discount_item || 0, item.subtotal]
      );
      // Deduct stock
      await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [parseFloat(item.quantity) * parseFloat(item.conversion_factor), item.product_id]
      );
    }

    // Insert payment if provided
    if (payment) {
      await conn.query(
        'INSERT INTO payments (sale_id, payment_method, amount_paid, change_amount, transfer_proof_path, payment_date) VALUES (?, ?, ?, ?, ?, ?)',
        [saleId, payment.payment_method || 'tunai', payment.amount_paid, payment.change_amount || 0, payment.transfer_proof_path || null, payment.payment_date || new Date()]
      );
    }

    await conn.commit();
    return res.status(201).json({ success: true, message: 'Penjualan berhasil disimpan', data: { id: saleId } });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Nomor invoice sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// POST /api/sales/:id/cancel
const cancel = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [sales] = await conn.query('SELECT * FROM sales WHERE id = ?', [req.params.id]);
    if (sales.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }
    if (sales[0].status === 'canceled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Transaksi sudah dibatalkan' });
    }

    // Get sale items to rollback stock
    const [saleItems] = await conn.query(`
      SELECT si.*, pu.conversion_factor
      FROM sale_items si
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      WHERE si.sale_id = ?
    `, [req.params.id]);

    for (const item of saleItems) {
      await conn.query(
        'UPDATE products SET stock = stock + ? WHERE id = ?',
        [parseFloat(item.quantity) * parseFloat(item.conversion_factor || 1), item.product_id]
      );
    }

    await conn.query('UPDATE sales SET status=? WHERE id=?', ['canceled', req.params.id]);

    // Log to activity_logs
    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'cancel_sale', JSON.stringify({ sale_id: req.params.id, invoice: sales[0].invoice_number }), req.ip]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Transaksi berhasil dibatalkan dan stok dikembalikan' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/sales
const getAll = async (req, res) => {
  try {
    const { start_date, end_date, status } = req.query;
    let query = `
      SELECT s.*, c.name AS customer_name, u.full_name AS cashier_name
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (start_date) { query += ' AND DATE(s.transaction_date) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND DATE(s.transaction_date) <= ?'; params.push(end_date); }
    if (status) { query += ' AND s.status = ?'; params.push(status); }
    query += ' ORDER BY s.transaction_date DESC';

    const [rows] = await pool.query(query, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sales/:id
const getOne = async (req, res) => {
  try {
    const [sales] = await pool.query(`
      SELECT s.*, c.name AS customer_name, u.full_name AS cashier_name
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.id = ?
    `, [req.params.id]);
    if (sales.length === 0) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });

    const [items] = await pool.query(`
      SELECT si.*, p.name AS product_name, p.code AS product_code, pu.unit_id,
        u.name AS unit_name
      FROM sale_items si
      LEFT JOIN products p ON si.product_id = p.id
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      LEFT JOIN units u ON pu.unit_id = u.id
      WHERE si.sale_id = ?
    `, [req.params.id]);

    const [payments] = await pool.query('SELECT * FROM payments WHERE sale_id = ?', [req.params.id]);

    return res.json({ success: true, data: { ...sales[0], items, payments } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { create, cancel, getAll, getOne };
