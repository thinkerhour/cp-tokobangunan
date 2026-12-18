const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');
const pool = require('../config/database');

// ============================================================
// PUBLIC AUTHENTICATED (Owner & Karyawan):
// Rekap Penjualan Harian / Bulanan / Tahunan & Jurnal Harian (NO Profit/Margin!)
// ============================================================
const getSalesRecap = async (req, res) => {
  const mode = req.query.mode || 'daily'; // daily | monthly | yearly
  const targetDate = req.query.date || new Date().toISOString().slice(0, 10);
  const year = parseInt(req.query.year || targetDate.slice(0, 4), 10);
  const month = parseInt(req.query.month || targetDate.slice(5, 7), 10);

  try {
    let whereSql = "s.status = 'completed'";
    const params = [];
    if (mode === 'daily') {
      whereSql += ' AND DATE(s.transaction_date) = ?';
      params.push(targetDate);
    } else if (mode === 'monthly') {
      whereSql += ' AND YEAR(s.transaction_date) = ? AND MONTH(s.transaction_date) = ?';
      params.push(year, month);
    } else if (mode === 'yearly') {
      whereSql += ' AND YEAR(s.transaction_date) = ?';
      params.push(year);
    }

    const [rows] = await pool.query(`
      SELECT
        s.id, s.invoice_number, s.transaction_date, s.subtotal, s.discount_total, s.grand_total,
        c.name AS customer_name,
        u.full_name AS cashier_name,
        pay.payment_method,
        pay.amount_paid,
        pay.change_amount
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN users u ON s.user_id = u.id
      LEFT JOIN payments pay ON pay.id = (
        SELECT p2.id FROM payments p2 WHERE p2.sale_id = s.id ORDER BY p2.id DESC LIMIT 1
      )
      WHERE ${whereSql}
      ORDER BY s.transaction_date DESC, s.id DESC
    `, params);

    let totalRevenue = 0;
    let totalDiscount = 0;
    let cashTotal = 0;
    let cashCount = 0;
    let transferTotal = 0;
    let transferCount = 0;
    const byCashierMap = new Map();

    for (const r of rows) {
      const gt = Number(r.grand_total || 0);
      totalRevenue += gt;
      totalDiscount += Number(r.discount_total || 0);

      if (r.payment_method === 'transfer') {
        transferTotal += gt;
        transferCount++;
      } else {
        cashTotal += gt;
        cashCount++;
      }

      const cashier = r.cashier_name || 'Sistem';
      if (!byCashierMap.has(cashier)) {
        byCashierMap.set(cashier, { cashier_name: cashier, tx_count: 0, cash_total: 0, transfer_total: 0, grand_total: 0 });
      }
      const cEntry = byCashierMap.get(cashier);
      cEntry.tx_count++;
      cEntry.grand_total += gt;
      if (r.payment_method === 'transfer') cEntry.transfer_total += gt;
      else cEntry.cash_total += gt;
    }

    // Breakdown series for monthly/yearly
    let breakdown = [];
    if (mode === 'monthly') {
      const [dailyRows] = await pool.query(`
        SELECT DATE(s.transaction_date) AS period, COUNT(s.id) AS tx_count, SUM(s.grand_total) AS total_revenue
        FROM sales s
        WHERE ${whereSql}
        GROUP BY DATE(s.transaction_date)
        ORDER BY period ASC
      `, params);
      breakdown = dailyRows;
    } else if (mode === 'yearly') {
      const [monthRows] = await pool.query(`
        SELECT MONTH(s.transaction_date) AS period, COUNT(s.id) AS tx_count, SUM(s.grand_total) AS total_revenue
        FROM sales s
        WHERE ${whereSql}
        GROUP BY MONTH(s.transaction_date)
        ORDER BY period ASC
      `, params);
      breakdown = monthRows;
    }

    return res.json({
      success: true,
      data: {
        mode,
        date: targetDate,
        year,
        month,
        summary: {
          total_transactions: rows.length,
          total_revenue: totalRevenue,
          total_discount: totalDiscount,
          cash_total: cashTotal,
          cash_count: cashCount,
          transfer_total: transferTotal,
          transfer_count: transferCount,
        },
        byCashier: Array.from(byCashierMap.values()),
        breakdown,
        journal: rows,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// OWNER ONLY REPORTS
// ============================================================

// GET /api/reports/daily?date=YYYY-MM-DD
const getDailySales = async (req, res) => {
  const { date } = req.query;
  const targetDate = date || new Date().toISOString().split('T')[0];
  try {
    const [summary] = await pool.query(`
      SELECT
        DATE(s.transaction_date) AS date,
        COUNT(DISTINCT s.id) AS total_transactions,
        COALESCE(SUM(si.subtotal), 0) AS total_revenue,
        COALESCE(SUM(si.subtotal - (si.cost_price * si.quantity)), 0) AS total_profit
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE DATE(s.transaction_date) = ? AND s.status = 'completed'
      GROUP BY DATE(s.transaction_date)
    `, [targetDate]);

    const [transactions] = await pool.query(`
      SELECT s.id, s.invoice_number, s.transaction_date, s.grand_total, s.status,
             c.name AS customer_name
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      WHERE DATE(s.transaction_date) = ? AND s.status = 'completed'
      ORDER BY s.transaction_date DESC
    `, [targetDate]);

    return res.json({
      success: true,
      data: {
        summary: summary[0] || { date: targetDate, total_transactions: 0, total_revenue: 0, total_profit: 0 },
        transactions,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/monthly?year=YYYY&month=MM
const getMonthlySales = async (req, res) => {
  const { year, month } = req.query;
  const y = year || new Date().getFullYear();
  const m = month || new Date().getMonth() + 1;
  try {
    const [daily] = await pool.query(`
      SELECT
        DATE(s.transaction_date) AS date,
        COUNT(DISTINCT s.id) AS total_transactions,
        COALESCE(SUM(si.subtotal), 0) AS total_revenue,
        COALESCE(SUM(si.subtotal - (si.cost_price * si.quantity)), 0) AS total_profit
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE YEAR(s.transaction_date) = ? AND MONTH(s.transaction_date) = ? AND s.status = 'completed'
      GROUP BY DATE(s.transaction_date)
      ORDER BY date ASC
    `, [y, m]);

    const [monthlySummary] = await pool.query(`
      SELECT
        YEAR(s.transaction_date) AS year,
        MONTH(s.transaction_date) AS month,
        COUNT(DISTINCT s.id) AS total_transactions,
        COALESCE(SUM(si.subtotal), 0) AS total_revenue,
        COALESCE(SUM(si.subtotal - (si.cost_price * si.quantity)), 0) AS total_profit
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE YEAR(s.transaction_date) = ? AND MONTH(s.transaction_date) = ? AND s.status = 'completed'
      GROUP BY YEAR(s.transaction_date), MONTH(s.transaction_date)
    `, [y, m]);

    return res.json({
      success: true,
      data: {
        summary: monthlySummary[0] || { year: y, month: m, total_transactions: 0, total_revenue: 0, total_profit: 0 },
        daily,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Helper to query Owner financial/margin report data
async function queryOwnerReportData({ start_date, end_date, category_id }) {
  const saleConds = ["s.status = 'completed'"];
  const saleParams = [];
  if (start_date) { saleConds.push('DATE(s.transaction_date) >= ?'); saleParams.push(start_date); }
  if (end_date) { saleConds.push('DATE(s.transaction_date) <= ?'); saleParams.push(end_date); }
  if (category_id) { saleConds.push('p.category_id = ?'); saleParams.push(category_id); }

  const [profitRows] = await pool.query(`
    SELECT
      p.id AS product_id,
      p.code AS product_code,
      p.name AS product_name,
      c.name AS category_name,
      u.name AS unit_name,
      SUM(si.quantity) AS total_qty_sold,
      SUM(si.subtotal) AS total_revenue,
      SUM(si.cost_price * si.quantity) AS total_cost,
      SUM(si.subtotal - (si.cost_price * si.quantity)) AS total_profit
    FROM sale_items si
    INNER JOIN sales s ON si.sale_id = s.id
    INNER JOIN products p ON si.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN product_units pu ON si.product_unit_id = pu.id
    LEFT JOIN units u ON pu.unit_id = u.id
    WHERE ${saleConds.join(' AND ')}
    GROUP BY p.id, p.code, p.name, c.name, u.name
    ORDER BY total_profit DESC
  `, saleParams);

  const purConds = ['1=1'];
  const purParams = [];
  if (start_date) { purConds.push('p.purchase_date >= ?'); purParams.push(start_date); }
  if (end_date) { purConds.push('p.purchase_date <= ?'); purParams.push(end_date); }

  const [[purchaseTotals]] = await pool.query(`
    SELECT COUNT(*) AS total_purchases, COALESCE(SUM(grand_total), 0) AS total_purchase_amount
    FROM purchases p
    WHERE ${purConds.join(' AND ')}
  `, purParams);

  const [purchasesList] = await pool.query(`
    SELECT p.id, p.invoice_number, p.purchase_date, p.grand_total, s.name AS supplier_name, u.full_name AS created_by
    FROM purchases p
    LEFT JOIN suppliers s ON p.supplier_id = s.id
    LEFT JOIN users u ON p.user_id = u.id
    WHERE ${purConds.join(' AND ')}
    ORDER BY p.purchase_date DESC, p.id DESC
  `, purParams);

  const saleHeaderConds = ["s.status = 'completed'"];
  const saleHeaderParams = [];
  if (start_date) { saleHeaderConds.push('DATE(s.transaction_date) >= ?'); saleHeaderParams.push(start_date); }
  if (end_date) { saleHeaderConds.push('DATE(s.transaction_date) <= ?'); saleHeaderParams.push(end_date); }

  const [[saleTotals]] = await pool.query(`
    SELECT COUNT(*) AS total_sales, COALESCE(SUM(grand_total), 0) AS total_sales_amount, COALESCE(SUM(discount_total), 0) AS total_discount
    FROM sales s
    WHERE ${saleHeaderConds.join(' AND ')}
  `, saleHeaderParams);

  const [stockRows] = await pool.query(`
    SELECT p.id, p.code, p.name, c.name AS category_name, u.name AS base_unit_name,
           p.stock, p.min_stock_alert,
           CASE
             WHEN p.stock <= 0 THEN 'habis'
             WHEN p.stock <= p.min_stock_alert THEN 'menipis'
             ELSE 'tersedia'
           END AS stock_status,
           COALESCE((
             SELECT pi.purchase_price / NULLIF(pi.conversion_factor, 0)
             FROM purchase_items pi
             INNER JOIN purchases pur ON pi.purchase_id = pur.id
             WHERE pi.product_id = p.id
             ORDER BY pur.purchase_date DESC, pi.id DESC
             LIMIT 1
           ), 0) AS last_unit_cost
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN units u ON p.base_unit_id = u.id
    WHERE p.is_active = 1
    ORDER BY p.stock ASC, p.name ASC
  `);

  const totalRevenue = profitRows.reduce((s, r) => s + Number(r.total_revenue || 0), 0);
  const totalCost = profitRows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
  const totalProfit = profitRows.reduce((s, r) => s + Number(r.total_profit || 0), 0);
  const marginPercent = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 1000) / 10 : 0;
  const totalInventoryValuation = stockRows.reduce((s, r) => s + Number(r.stock || 0) * Number(r.last_unit_cost || 0), 0);

  return {
    summary: {
      total_revenue: totalRevenue,
      total_cost: totalCost,
      total_profit: totalProfit,
      margin_percent: marginPercent,
      total_sales_count: Number(saleTotals.total_sales || 0),
      total_sales_amount: Number(saleTotals.total_sales_amount || 0),
      total_discount: Number(saleTotals.total_discount || 0),
      total_purchases_count: Number(purchaseTotals.total_purchases || 0),
      total_purchase_amount: Number(purchaseTotals.total_purchase_amount || 0),
      total_inventory_valuation: Math.round(totalInventoryValuation),
    },
    profitByProduct: profitRows,
    purchases: purchasesList,
    stocks: stockRows,
  };
}

// GET /api/reports/owner-summary (Owner only)
const getOwnerSummary = async (req, res) => {
  try {
    const data = await queryOwnerReportData(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/profit-margin (Owner only)
const getProfitMargin = async (req, res) => {
  try {
    const data = await queryOwnerReportData(req.query);
    return res.json({ success: true, data: data.profitByProduct, summary: data.summary });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/stock-history?product_id=&start_date=&end_date=
const getStockHistory = async (req, res) => {
  const { product_id, start_date, end_date } = req.query;
  try {
    let purchaseQuery = `
      SELECT 'purchase' AS type, pi.product_id, p.name AS product_name,
        pi.quantity, pi.conversion_factor,
        pi.quantity * pi.conversion_factor AS qty_base,
        pur.purchase_date AS date, pur.invoice_number AS reference,
        s.name AS party_name
      FROM purchase_items pi
      LEFT JOIN products p ON pi.product_id = p.id
      LEFT JOIN purchases pur ON pi.purchase_id = pur.id
      LEFT JOIN suppliers s ON pur.supplier_id = s.id
      WHERE 1=1
    `;
    const pParams = [];
    if (product_id) { purchaseQuery += ' AND pi.product_id = ?'; pParams.push(product_id); }
    if (start_date) { purchaseQuery += ' AND DATE(pur.purchase_date) >= ?'; pParams.push(start_date); }
    if (end_date) { purchaseQuery += ' AND DATE(pur.purchase_date) <= ?'; pParams.push(end_date); }

    let saleQuery = `
      SELECT 'sale' AS type, si.product_id, p.name AS product_name,
        si.quantity, pu.conversion_factor,
        si.quantity * pu.conversion_factor AS qty_base,
        s.transaction_date AS date, s.invoice_number AS reference,
        COALESCE(c.name, 'Umum') AS party_name
      FROM sale_items si
      LEFT JOIN products p ON si.product_id = p.id
      LEFT JOIN sales s ON si.sale_id = s.id
      LEFT JOIN product_units pu ON si.product_unit_id = pu.id
      LEFT JOIN customers c ON s.customer_id = c.id
      WHERE s.status = 'completed'
    `;
    const sParams = [];
    if (product_id) { saleQuery += ' AND si.product_id = ?'; sParams.push(product_id); }
    if (start_date) { saleQuery += ' AND DATE(s.transaction_date) >= ?'; sParams.push(start_date); }
    if (end_date) { saleQuery += ' AND DATE(s.transaction_date) <= ?'; sParams.push(end_date); }

    let adjQuery = `
      SELECT 'adjustment' AS type, sa.product_id, p.name AS product_name,
        sa.quantity, 1 AS conversion_factor,
        sa.quantity AS qty_base,
        sa.adjustment_date AS date, CONCAT('ADJ-', sa.id) AS reference,
        u.full_name AS party_name
      FROM stock_adjustments sa
      LEFT JOIN products p ON sa.product_id = p.id
      LEFT JOIN users u ON sa.user_id = u.id
      WHERE 1=1
    `;
    const aParams = [];
    if (product_id) { adjQuery += ' AND sa.product_id = ?'; aParams.push(product_id); }
    if (start_date) { adjQuery += ' AND DATE(sa.adjustment_date) >= ?'; aParams.push(start_date); }
    if (end_date) { adjQuery += ' AND DATE(sa.adjustment_date) <= ?'; aParams.push(end_date); }

    const [purchases] = await pool.query(purchaseQuery, pParams);
    const [sales] = await pool.query(saleQuery, sParams);
    const [adjustments] = await pool.query(adjQuery, aParams);

    const history = [...purchases, ...sales, ...adjustments]
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.json({ success: true, data: history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/export/excel (Owner only - FR-28)
const exportExcel = async (req, res) => {
  try {
    const data = await queryOwnerReportData(req.query);
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      { Indikator: 'Total Omset Penjualan (Rp)', Nilai: data.summary.total_revenue },
      { Indikator: 'Total Harga Modal / HPP (Rp)', Nilai: data.summary.total_cost },
      { Indikator: 'Laba Kotor / Margin (Rp)', Nilai: data.summary.total_profit },
      { Indikator: 'Persentase Margin (%)', Nilai: data.summary.margin_percent },
      { Indikator: 'Total Pembelian Pemasok (Rp)', Nilai: data.summary.total_purchase_amount },
      { Indikator: 'Nilai Aset Stok Gudang (Rp)', Nilai: data.summary.total_inventory_valuation },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

    const profitSheet = XLSX.utils.json_to_sheet(
      data.profitByProduct.map((r) => ({
        Kode: r.product_code,
        'Nama Barang': r.product_name,
        Kategori: r.category_name || '-',
        Satuan: r.unit_name || '-',
        'Qty Terjual': Number(r.total_qty_sold),
        'Omset (Rp)': Number(r.total_revenue),
        'HPP (Rp)': Number(r.total_cost),
        'Laba (Rp)': Number(r.total_profit),
      }))
    );
    XLSX.utils.book_append_sheet(wb, profitSheet, 'Laba per Barang');

    const stockSheet = XLSX.utils.json_to_sheet(
      data.stocks.map((s) => ({
        Kode: s.code,
        'Nama Barang': s.name,
        Kategori: s.category_name || '-',
        Satuan: s.base_unit_name || '-',
        Stok: Number(s.stock),
        'Min Stok': Number(s.min_stock_alert),
        Status: s.stock_status,
        'Nilai Aset (Rp)': Math.round(Number(s.stock) * Number(s.last_unit_cost || 0)),
      }))
    );
    XLSX.utils.book_append_sheet(wb, stockSheet, 'Laporan Stok');

    const purchaseSheet = XLSX.utils.json_to_sheet(
      data.purchases.map((p) => ({
        'No Faktur': p.invoice_number,
        Tanggal: new Date(p.purchase_date).toLocaleDateString('id-ID'),
        Pemasok: p.supplier_name,
        Petugas: p.created_by,
        'Grand Total (Rp)': Number(p.grand_total),
      }))
    );
    XLSX.utils.book_append_sheet(wb, purchaseSheet, 'Pembelian');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Laporan-Owner-Sumber-Rezeki.xlsx"');
    return res.send(buf);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/export/pdf (Owner only - FR-28)
const exportPdf = async (req, res) => {
  try {
    const data = await queryOwnerReportData(req.query);
    const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Laporan-Owner-Sumber-Rezeki.pdf"');

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.pipe(res);

    doc.fontSize(15).font('Helvetica-Bold').fillColor('#4A2B11')
      .text('LAPORAN FINANSIAL & STOK OWNER — TOKO BANGUNAN SUMBER REZEKI', { align: 'center' });
    doc.fontSize(9).font('Helvetica').fillColor('#6B5744')
      .text(`Dicetak pada: ${new Date().toLocaleString('id-ID')} | Periode: ${req.query.start_date || 'Semua'} s/d ${req.query.end_date || 'Hari Ini'}`, { align: 'center' });
    doc.moveDown(1);

    // Summary Box
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2C1A0B').text('1. Ringkasan Keuangan & Persediaan');
    doc.moveDown(0.3);
    doc.fontSize(9.5).font('Helvetica').fillColor('#333333');
    doc.text(`Total Omset Penjualan      : ${rp(data.summary.total_revenue)} (${data.summary.total_sales_count} transaksi)`);
    doc.text(`Total Harga Modal (HPP)    : ${rp(data.summary.total_cost)}`);
    doc.text(`Laba Kotor / Margin        : ${rp(data.summary.total_profit)} (${data.summary.margin_percent}%)`);
    doc.text(`Total Pembelian Pemasok    : ${rp(data.summary.total_purchase_amount)} (${data.summary.total_purchases_count} faktur)`);
    doc.text(`Estimasi Nilai Aset Stok   : ${rp(data.summary.total_inventory_valuation)}`);
    doc.moveDown(1);

    // Profit by product
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2C1A0B').text('2. Analisis Profitabilitas & Margin per Barang');
    doc.moveDown(0.4);
    if (data.profitByProduct.length === 0) {
      doc.fontSize(9).font('Helvetica-Oblique').text('Belum ada data penjualan pada periode ini.');
    } else {
      for (const r of data.profitByProduct) {
        if (doc.y > 740) doc.addPage();
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#4A2B11')
          .text(`${r.product_code} — ${r.product_name} (${Number(r.total_qty_sold)} ${r.unit_name || ''})`);
        doc.fontSize(8.5).font('Helvetica').fillColor('#444444')
          .text(`   Omset: ${rp(r.total_revenue)}  |  HPP: ${rp(r.total_cost)}  |  Laba: ${rp(r.total_profit)}`);
        doc.moveDown(0.2);
      }
    }

    doc.moveDown(0.8);
    if (doc.y > 700) doc.addPage();
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2C1A0B').text('3. Ringkasan Kondisi Stok Gudang');
    doc.moveDown(0.4);
    for (const s of data.stocks) {
      if (doc.y > 750) doc.addPage();
      doc.fontSize(8.5).font('Helvetica').fillColor('#333333')
        .text(`${s.code} | ${s.name} — Stok: ${Number(s.stock)} ${s.base_unit_name} (Min: ${Number(s.min_stock_alert)}) [${s.stock_status.toUpperCase()}]`);
    }

    doc.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getSalesRecap,
  getDailySales,
  getMonthlySales,
  getOwnerSummary,
  getProfitMargin,
  getStockHistory,
  exportExcel,
  exportPdf,
};
