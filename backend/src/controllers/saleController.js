const PDFDocument = require('pdfkit');
const pool = require('../config/database');

async function prepareSaleItems(conn, items) {
  const preparedItems = [];
  const productNeededBase = new Map();
  const productRowsMap = new Map();

  let grossSubtotal = 0;
  let itemDiscountsSum = 0;
  let netItemsSubtotal = 0;

  for (const item of items) {
    if (!item.product_id || !item.product_unit_id || Number(item.quantity) <= 0) {
      throw Object.assign(new Error('Setiap item harus memiliki barang, satuan, dan jumlah > 0'), { status: 400 });
    }

    if (!productRowsMap.has(Number(item.product_id))) {
      const [pRows] = await conn.query(
        'SELECT id, name, code, stock FROM products WHERE id = ? FOR UPDATE',
        [item.product_id]
      );
      if (pRows.length === 0) {
        throw Object.assign(new Error(`Produk ID ${item.product_id} tidak ditemukan`), { status: 404 });
      }
      productRowsMap.set(Number(item.product_id), pRows[0]);
    }

    const [puRows] = await conn.query(
      'SELECT pu.*, u.name AS unit_name FROM product_units pu LEFT JOIN units u ON pu.unit_id = u.id WHERE pu.id = ? AND pu.product_id = ?',
      [item.product_unit_id, item.product_id]
    );
    if (puRows.length === 0) {
      throw Object.assign(new Error(`Satuan produk ${item.product_unit_id} tidak valid`), { status: 400 });
    }
    const pu = puRows[0];

    const qty = parseFloat(item.quantity);
    const factor = parseFloat(pu.conversion_factor || 1);
    const baseQty = qty * factor;

    const prevNeeded = productNeededBase.get(Number(item.product_id)) || 0;
    productNeededBase.set(Number(item.product_id), prevNeeded + baseQty);

    // Get latest cost_price converted to the sold unit
    const [lastPurchase] = await conn.query(`
      SELECT pi.purchase_price, pi.conversion_factor
      FROM purchase_items pi
      LEFT JOIN purchases p ON pi.purchase_id = p.id
      WHERE pi.product_id = ?
      ORDER BY p.purchase_date DESC, pi.id DESC
      LIMIT 1
    `, [item.product_id]);

    let cost_price = 0;
    if (lastPurchase.length > 0) {
      const purFactor = parseFloat(lastPurchase[0].conversion_factor || 1);
      const costPerBaseUnit = parseFloat(lastPurchase[0].purchase_price || 0) / (purFactor > 0 ? purFactor : 1);
      cost_price = Math.round(costPerBaseUnit * factor * 100) / 100;
    }

    const unitPrice = item.unit_price !== undefined ? parseFloat(item.unit_price) : parseFloat(pu.sell_price || 0);
    const discountItem = Math.max(0, parseFloat(item.discount_item || 0));
    const lineGross = unitPrice * qty;
    const itemSubtotal = Math.max(0, lineGross - discountItem);

    grossSubtotal += lineGross;
    itemDiscountsSum += discountItem;
    netItemsSubtotal += itemSubtotal;

    preparedItems.push({
      product_id: Number(item.product_id),
      product_unit_id: Number(item.product_unit_id),
      quantity: qty,
      unit_price: unitPrice,
      cost_price,
      discount_item: discountItem,
      conversion_factor: factor,
      subtotal: itemSubtotal,
    });
  }

  // Validate total stock needed per product
  for (const [productId, needed] of productNeededBase.entries()) {
    const prod = productRowsMap.get(productId);
    if (parseFloat(prod.stock) < needed) {
      throw Object.assign(
        new Error(`Stok "${prod.name}" tidak mencukupi (tersedia: ${Number(prod.stock)}, dibutuhkan: ${Number(needed)})`),
        { status: 400 }
      );
    }
  }

  return { preparedItems, grossSubtotal, itemDiscountsSum, netItemsSubtotal };
}

function parseJsonField(val) {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return null;
    }
  }
  return val;
}

// POST /api/sales
const create = async (req, res) => {
  let { invoice_number, transaction_date, customer_id, notes, discount_global } = req.body;
  const items = parseJsonField(req.body.items);
  const payment = parseJsonField(req.body.payment);

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Minimal 1 barang transaksi wajib dipilih' });
  }

  if (!invoice_number || !String(invoice_number).trim()) {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    invoice_number = `TRX-${ymd}-${String(Date.now()).slice(-4)}`;
  } else {
    invoice_number = String(invoice_number).trim();
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { preparedItems, grossSubtotal, itemDiscountsSum, netItemsSubtotal } = await prepareSaleItems(conn, items);

    const globalDisc = Math.max(0, parseFloat(discount_global || 0));
    const discount_total = itemDiscountsSum + globalDisc;
    const grand_total = Math.max(0, netItemsSubtotal - globalDisc);

    const [saleResult] = await conn.query(
      'INSERT INTO sales (invoice_number, transaction_date, user_id, customer_id, subtotal, discount_total, grand_total, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        invoice_number,
        transaction_date || new Date(),
        req.user.id,
        customer_id || null,
        grossSubtotal,
        discount_total,
        grand_total,
        'completed',
        notes || null,
      ]
    );
    const saleId = saleResult.insertId;

    for (const item of preparedItems) {
      await conn.query(
        'INSERT INTO sale_items (sale_id, product_id, product_unit_id, quantity, unit_price, cost_price, discount_item, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [saleId, item.product_id, item.product_unit_id, item.quantity, item.unit_price, item.cost_price, item.discount_item, item.subtotal]
      );
      await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity * item.conversion_factor, item.product_id]
      );
    }

    const transferProofPath = req.file ? `/uploads/${req.file.filename}` : payment?.transfer_proof_path || null;
    if (payment) {
      const method = payment.payment_method === 'transfer' ? 'transfer' : 'tunai';
      const amountPaid = parseFloat(payment.amount_paid !== undefined ? payment.amount_paid : grand_total);
      if (amountPaid < grand_total) {
        throw Object.assign(new Error('Jumlah pembayaran kurang dari total tagihan'), { status: 400 });
      }
      const changeAmount = method === 'tunai' ? Math.max(0, amountPaid - grand_total) : 0;

      await conn.query(
        'INSERT INTO payments (sale_id, payment_method, amount_paid, change_amount, transfer_proof_path, payment_date) VALUES (?, ?, ?, ?, ?, ?)',
        [saleId, method, amountPaid, changeAmount, transferProofPath, payment.payment_date || new Date()]
      );
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'create_sale', JSON.stringify({ sale_id: saleId, invoice_number, grand_total, item_count: preparedItems.length }), req.ip]
    );

    await conn.commit();
    return res.status(201).json({
      success: true,
      message: 'Transaksi penjualan berhasil disimpan & stok diperbarui',
      data: { id: saleId, invoice_number, grand_total },
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Nomor transaksi sudah digunakan' });
    }
    return res.status(err.status || 500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// PUT /api/sales/:id (Koreksi / Edit Transaksi)
const update = async (req, res) => {
  const saleId = parseInt(req.params.id, 10);
  const { transaction_date, customer_id, notes, discount_global } = req.body;
  const items = parseJsonField(req.body.items);
  const payment = parseJsonField(req.body.payment);

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Minimal 1 barang transaksi wajib diisi' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [sales] = await conn.query('SELECT * FROM sales WHERE id = ? FOR UPDATE', [saleId]);
    if (sales.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }
    if (sales[0].status === 'canceled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Transaksi yang sudah dibatalkan tidak dapat diedit' });
    }

    // 1. Rollback old items stock
    const [oldItems] = await conn.query(`
      SELECT si.product_id, si.quantity, pu.conversion_factor
      FROM sale_items si
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      WHERE si.sale_id = ?
    `, [saleId]);

    for (const old of oldItems) {
      await conn.query(
        'UPDATE products SET stock = stock + ? WHERE id = ?',
        [parseFloat(old.quantity) * parseFloat(old.conversion_factor || 1), old.product_id]
      );
    }

    // 2. Validate & prepare new items against restored stock
    const { preparedItems, grossSubtotal, itemDiscountsSum, netItemsSubtotal } = await prepareSaleItems(conn, items);
    const globalDisc = Math.max(0, parseFloat(discount_global || 0));
    const discount_total = itemDiscountsSum + globalDisc;
    const grand_total = Math.max(0, netItemsSubtotal - globalDisc);

    // 3. Replace sale_items and deduct new stock
    await conn.query('DELETE FROM sale_items WHERE sale_id = ?', [saleId]);
    for (const item of preparedItems) {
      await conn.query(
        'INSERT INTO sale_items (sale_id, product_id, product_unit_id, quantity, unit_price, cost_price, discount_item, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [saleId, item.product_id, item.product_unit_id, item.quantity, item.unit_price, item.cost_price, item.discount_item, item.subtotal]
      );
      await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity * item.conversion_factor, item.product_id]
      );
    }

    // 4. Update sale header
    await conn.query(
      'UPDATE sales SET transaction_date=?, customer_id=?, subtotal=?, discount_total=?, grand_total=?, notes=? WHERE id=?',
      [
        transaction_date || sales[0].transaction_date,
        customer_id || null,
        grossSubtotal,
        discount_total,
        grand_total,
        notes !== undefined ? notes : sales[0].notes,
        saleId,
      ]
    );

    // 5. Update payment if provided
    if (payment) {
      const method = payment.payment_method === 'transfer' ? 'transfer' : 'tunai';
      const amountPaid = parseFloat(payment.amount_paid !== undefined ? payment.amount_paid : grand_total);
      if (amountPaid < grand_total) {
        throw Object.assign(new Error('Jumlah pembayaran kurang dari total tagihan baru'), { status: 400 });
      }
      const changeAmount = method === 'tunai' ? Math.max(0, amountPaid - grand_total) : 0;

      const [existingPays] = await conn.query('SELECT * FROM payments WHERE sale_id = ? ORDER BY id DESC LIMIT 1', [saleId]);
      const transferProofPath = req.file
        ? `/uploads/${req.file.filename}`
        : payment.transfer_proof_path || existingPays[0]?.transfer_proof_path || null;

      if (existingPays.length > 0) {
        await conn.query(
          'UPDATE payments SET payment_method=?, amount_paid=?, change_amount=?, transfer_proof_path=? WHERE id=?',
          [method, amountPaid, changeAmount, transferProofPath, existingPays[0].id]
        );
      } else {
        await conn.query(
          'INSERT INTO payments (sale_id, payment_method, amount_paid, change_amount, transfer_proof_path, payment_date) VALUES (?, ?, ?, ?, ?, NOW())',
          [saleId, method, amountPaid, changeAmount, transferProofPath]
        );
      }
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [
        req.user.id,
        'edit_sale',
        JSON.stringify({
          sale_id: saleId,
          invoice_number: sales[0].invoice_number,
          old_total: Number(sales[0].grand_total),
          new_total: grand_total,
        }),
        req.ip,
      ]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Transaksi berhasil dikoreksi & stok disesuaikan', data: { id: saleId, grand_total } });
  } catch (err) {
    await conn.rollback();
    return res.status(err.status || 500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// POST /api/sales/:id/cancel
const cancel = async (req, res) => {
  const { reason } = req.body || {};
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [sales] = await conn.query('SELECT * FROM sales WHERE id = ? FOR UPDATE', [req.params.id]);
    if (sales.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }
    if (sales[0].status === 'canceled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Transaksi sudah dibatalkan' });
    }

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

    const cancelNote = reason
      ? [sales[0].notes, `[Dibatalkan: ${reason}]`].filter(Boolean).join(' ')
      : sales[0].notes;

    await conn.query('UPDATE sales SET status=?, notes=? WHERE id=?', ['canceled', cancelNote, req.params.id]);

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'cancel_sale', JSON.stringify({ sale_id: req.params.id, invoice: sales[0].invoice_number, reason: reason || null }), req.ip]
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
    const { start_date, end_date, status, payment_method, search } = req.query;
    const conditions = ['1=1'];
    const params = [];

    if (start_date) { conditions.push('DATE(s.transaction_date) >= ?'); params.push(start_date); }
    if (end_date) { conditions.push('DATE(s.transaction_date) <= ?'); params.push(end_date); }
    if (status) { conditions.push('s.status = ?'); params.push(status); }
    if (payment_method) { conditions.push('pay.payment_method = ?'); params.push(payment_method); }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(s.invoice_number LIKE ? OR c.name LIKE ? OR u.full_name LIKE ?)');
      params.push(q, q, q);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const [rows] = await pool.query(`
      SELECT
        s.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        u.full_name AS cashier_name,
        pay.payment_method,
        pay.amount_paid,
        pay.change_amount,
        pay.transfer_proof_path,
        (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.id) AS item_count
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      LEFT JOIN payments pay ON pay.id = (
        SELECT p2.id FROM payments p2 WHERE p2.sale_id = s.id ORDER BY p2.id DESC LIMIT 1
      )
      ${where}
      ORDER BY s.transaction_date DESC, s.id DESC
    `, params);

    const summary = rows.reduce(
      (acc, r) => {
        if (r.status === 'completed') {
          acc.completedCount += 1;
          acc.totalRevenue += Number(r.grand_total || 0);
          if (r.payment_method === 'transfer') {
            acc.transferTotal += Number(r.grand_total || 0);
            acc.transferCount += 1;
          } else {
            acc.cashTotal += Number(r.grand_total || 0);
            acc.cashCount += 1;
          }
        } else {
          acc.canceledCount += 1;
        }
        return acc;
      },
      { completedCount: 0, canceledCount: 0, totalRevenue: 0, cashTotal: 0, cashCount: 0, transferTotal: 0, transferCount: 0 }
    );

    return res.json({ success: true, data: rows, summary });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sales/:id
const getOne = async (req, res) => {
  try {
    const [sales] = await pool.query(`
      SELECT s.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
             u.full_name AS cashier_name
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.id = ?
    `, [req.params.id]);
    if (sales.length === 0) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });

    const [items] = await pool.query(`
      SELECT si.*, p.name AS product_name, p.code AS product_code,
             pu.unit_id, pu.conversion_factor, u.name AS unit_name
      FROM sale_items si
      LEFT JOIN products p ON si.product_id = p.id
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      LEFT JOIN units u ON pu.unit_id = u.id
      WHERE si.sale_id = ?
    `, [req.params.id]);

    const [payments] = await pool.query('SELECT * FROM payments WHERE sale_id = ? ORDER BY id DESC', [req.params.id]);

    return res.json({ success: true, data: { ...sales[0], items, payments } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sales/:id/invoice (PB-09 / FR-17 Nota/Invoice PDF)
const generateInvoicePdf = async (req, res) => {
  try {
    const [sales] = await pool.query(`
      SELECT s.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
             u.full_name AS cashier_name
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.id = ?
    `, [req.params.id]);

    if (sales.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }
    const sale = sales[0];

    const [items] = await pool.query(`
      SELECT si.*, p.name AS product_name, p.code AS product_code, u.name AS unit_name
      FROM sale_items si
      LEFT JOIN products p ON si.product_id = p.id
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      LEFT JOIN units u ON pu.unit_id = u.id
      WHERE si.sale_id = ?
    `, [req.params.id]);

    const [payments] = await pool.query('SELECT * FROM payments WHERE sale_id = ? ORDER BY id DESC LIMIT 1', [req.params.id]);
    const pay = payments[0] || null;

    const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Nota-${sale.invoice_number}.pdf"`);

    const doc = new PDFDocument({ size: 'A5', margin: 30 });
    doc.pipe(res);

    // Header Toko
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#4A2B11').text('TOKO BANGUNAN SUMBER REZEKI', { align: 'center' });
    doc.fontSize(8.5).font('Helvetica').fillColor('#5D4935')
      .text('Jl. Raya Logistik No. 48, Area Gudang Utama | Telp: (021) 884-9120', { align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(30, doc.y).lineTo(doc.page.width - 30, doc.y).strokeColor('#4A2B11').lineWidth(1.2).stroke();
    doc.moveDown(0.6);

    // Invoice Meta
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#2C1A0B').text(`NOTA PENJUALAN: ${sale.invoice_number}`);
    doc.fontSize(8.5).font('Helvetica').fillColor('#444444');
    doc.text(`Tanggal  : ${new Date(sale.transaction_date).toLocaleString('id-ID')}`);
    doc.text(`Kasir    : ${sale.cashier_name || '-'}`);
    doc.text(`Pelanggan: ${sale.customer_name || 'Pembeli Langsung (Umum)'}${sale.customer_phone ? ` (${sale.customer_phone})` : ''}`);
    doc.text(`Status   : ${sale.status === 'canceled' ? 'DIBATALKAN' : 'SELESAI / LUNAS'}`);
    doc.moveDown(0.6);

    // Table Header
    const startX = 30;
    const colW = { item: 135, qty: 45, price: 65, disc: 48, sub: 67 };
    let y = doc.y;
    doc.rect(startX, y, doc.page.width - 60, 18).fill('#FAF3E4');
    doc.fillColor('#4A2B11').fontSize(8).font('Helvetica-Bold');
    doc.text('Barang / Material', startX + 4, y + 5, { width: colW.item });
    doc.text('Qty', startX + colW.item, y + 5, { width: colW.qty, align: 'right' });
    doc.text('Harga', startX + colW.item + colW.qty, y + 5, { width: colW.price, align: 'right' });
    doc.text('Diskon', startX + colW.item + colW.qty + colW.price, y + 5, { width: colW.disc, align: 'right' });
    doc.text('Subtotal', startX + colW.item + colW.qty + colW.price + colW.disc, y + 5, { width: colW.sub - 4, align: 'right' });
    y += 22;

    doc.font('Helvetica').fontSize(8).fillColor('#2C1A0B');
    for (const it of items) {
      if (y > doc.page.height - 110) {
        doc.addPage();
        y = 30;
      }
      doc.text(`${it.product_name} (${it.unit_name || '-'})`, startX + 4, y, { width: colW.item });
      doc.text(`${Number(it.quantity)}`, startX + colW.item, y, { width: colW.qty, align: 'right' });
      doc.text(rp(it.unit_price), startX + colW.item + colW.qty, y, { width: colW.price, align: 'right' });
      doc.text(Number(it.discount_item) > 0 ? rp(it.discount_item) : '-', startX + colW.item + colW.qty + colW.price, y, { width: colW.disc, align: 'right' });
      doc.text(rp(it.subtotal), startX + colW.item + colW.qty + colW.price + colW.disc, y, { width: colW.sub - 4, align: 'right' });
      y += 18;
      doc.moveTo(startX, y - 3).lineTo(doc.page.width - 30, y - 3).strokeColor('#EDE5D2').lineWidth(0.5).stroke();
    }

    y += 6;
    doc.y = y;

    // Totals
    const rightLabelX = doc.page.width - 200;
    const rightValW = 170;
    doc.fontSize(8.5).font('Helvetica').fillColor('#5D4935');
    doc.text(`Subtotal Kotor : ${rp(sale.subtotal)}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });
    doc.text(`Total Diskon   : -${rp(sale.discount_total)}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });
    doc.moveDown(0.2);
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#4A2B11')
      .text(`GRAND TOTAL : ${rp(sale.grand_total)}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });

    if (pay) {
      doc.moveDown(0.4);
      doc.fontSize(8.5).font('Helvetica').fillColor('#2C1A0B');
      doc.text(`Metode Bayar   : ${pay.payment_method.toUpperCase()}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });
      doc.text(`Dibayar        : ${rp(pay.amount_paid)}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });
      if (pay.payment_method === 'tunai') {
        doc.text(`Kembalian      : ${rp(pay.change_amount)}`, rightLabelX, doc.y, { width: rightValW, align: 'right' });
      }
    }

    doc.moveDown(1.2);
    doc.fontSize(8).font('Helvetica-Oblique').fillColor('#6B5744')
      .text('Terima kasih telah berbelanja di Toko Bangunan Sumber Rezeki.', 30, doc.y, { align: 'center', width: doc.page.width - 60 });
    doc.text('Barang yang sudah dibeli harap diperiksa kembali saat diterima.', { align: 'center', width: doc.page.width - 60 });

    doc.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { create, update, cancel, getAll, getOne, generateInvoicePdf };
