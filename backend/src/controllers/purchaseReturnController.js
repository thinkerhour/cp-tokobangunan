const pool = require('../config/database');

// GET /api/purchase-returns
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT pr.*,
             s.name AS supplier_name,
             p.name AS product_name, p.code AS product_code,
             u.name AS unit_name,
             pur.invoice_number AS purchase_invoice,
             usr.full_name AS created_by
      FROM purchase_returns pr
      LEFT JOIN suppliers s ON pr.supplier_id = s.id
      LEFT JOIN products p ON pr.product_id = p.id
      LEFT JOIN units u ON pr.unit_id = u.id
      LEFT JOIN purchases pur ON pr.purchase_id = pur.id
      LEFT JOIN users usr ON pr.user_id = usr.id
      ORDER BY pr.return_date DESC, pr.id DESC
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/purchase-returns
const create = async (req, res) => {
  let { return_number, purchase_id, supplier_id, product_id, unit_id, quantity, conversion_factor, refund_amount, reason, return_date } = req.body;
  if (!supplier_id || !product_id || !unit_id || !quantity || Number(quantity) <= 0 || !reason) {
    return res.status(400).json({
      success: false,
      message: 'Pemasok, barang, satuan, jumlah (> 0), dan alasan retur wajib diisi',
    });
  }

  if (!return_number || !String(return_number).trim()) {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return_number = `RTR-${d}-${String(Date.now()).slice(-4)}`;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [pRows] = await conn.query('SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE', [product_id]);
    if (pRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }

    const qty = parseFloat(quantity);
    const factor = parseFloat(conversion_factor || 1) || 1;
    const baseDeduct = qty * factor;

    if (parseFloat(pRows[0].stock) < baseDeduct) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Stok "${pRows[0].name}" tidak mencukupi untuk retur (tersedia: ${Number(pRows[0].stock)}, dibutuhkan: ${baseDeduct})`,
      });
    }

    const [result] = await conn.query(
      `INSERT INTO purchase_returns
        (return_number, purchase_id, supplier_id, product_id, unit_id, user_id, quantity, conversion_factor, refund_amount, reason, return_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
      [
        return_number.trim(),
        purchase_id || null,
        supplier_id,
        product_id,
        unit_id,
        req.user.id,
        qty,
        factor,
        parseFloat(refund_amount || 0) || 0,
        reason.trim(),
        return_date || new Date().toISOString().slice(0, 10),
      ]
    );

    await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [baseDeduct, product_id]);

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [
        req.user.id,
        'create_purchase_return',
        JSON.stringify({ return_id: result.insertId, return_number, product_id, quantity: qty, base_deduct: baseDeduct, reason }),
        req.ip,
      ]
    );

    await conn.commit();
    return res.status(201).json({
      success: true,
      message: 'Retur pembelian berhasil dicatat & stok gudang dikurangi',
      data: { id: result.insertId, return_number },
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Nomor retur sudah digunakan' });
    }
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// POST /api/purchase-returns/:id/cancel
const cancel = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM purchase_returns WHERE id = ? FOR UPDATE', [req.params.id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Data retur tidak ditemukan' });
    }
    const ret = rows[0];
    if (ret.status === 'canceled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Retur sudah dibatalkan' });
    }

    const restoreQty = parseFloat(ret.quantity) * parseFloat(ret.conversion_factor || 1);
    await conn.query('UPDATE products SET stock = stock + ? WHERE id = ?', [restoreQty, ret.product_id]);
    await conn.query("UPDATE purchase_returns SET status = 'canceled' WHERE id = ?", [ret.id]);

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'cancel_purchase_return', JSON.stringify({ return_id: ret.id, return_number: ret.return_number }), req.ip]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Retur dibatalkan dan stok dikembalikan' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

module.exports = { getAll, create, cancel };
