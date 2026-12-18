const pool = require('../config/database');

// GET /api/reports/daily?date=YYYY-MM-DD
const getDailySales = async (req, res) => {
  const { date } = req.query;
  const targetDate = date || new Date().toISOString().split('T')[0];
  try {
    const [summary] = await pool.query(`
      SELECT
        DATE(s.transaction_date) AS date,
        COUNT(s.id) AS total_transactions,
        SUM(s.grand_total) AS total_revenue,
        SUM(si.subtotal - (si.cost_price * si.quantity)) AS total_profit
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

    return res.json({ success: true, data: { summary: summary[0] || { date: targetDate, total_transactions: 0, total_revenue: 0, total_profit: 0 }, transactions } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/monthly?year=YYYY&month=MM
const getMonthlySales = async (req, res) => {
  const { year, month } = req.query;
  const y = year || new Date().getFullYear();
  const m = month || (new Date().getMonth() + 1);
  try {
    const [daily] = await pool.query(`
      SELECT
        DATE(s.transaction_date) AS date,
        COUNT(s.id) AS total_transactions,
        SUM(s.grand_total) AS total_revenue,
        SUM(si.subtotal - (si.cost_price * si.quantity)) AS total_profit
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
        COUNT(s.id) AS total_transactions,
        SUM(s.grand_total) AS total_revenue,
        SUM(si.subtotal - (si.cost_price * si.quantity)) AS total_profit
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE YEAR(s.transaction_date) = ? AND MONTH(s.transaction_date) = ? AND s.status = 'completed'
      GROUP BY YEAR(s.transaction_date), MONTH(s.transaction_date)
    `, [y, m]);

    return res.json({ success: true, data: { summary: monthlySummary[0] || { year: y, month: m, total_transactions: 0, total_revenue: 0, total_profit: 0 }, daily } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/profit-margin
const getProfitMargin = async (req, res) => {
  const { start_date, end_date } = req.query;
  try {
    let query = `
      SELECT
        p.id AS product_id, p.name AS product_name, p.code AS product_code,
        SUM(si.quantity) AS total_qty_sold,
        SUM(si.subtotal) AS total_revenue,
        SUM(si.cost_price * si.quantity) AS total_cost,
        SUM(si.subtotal - (si.cost_price * si.quantity)) AS total_profit
      FROM sale_items si
      LEFT JOIN products p ON si.product_id = p.id
      LEFT JOIN sales s ON si.sale_id = s.id
      WHERE s.status = 'completed'
    `;
    const params = [];
    if (start_date) { query += ' AND DATE(s.transaction_date) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND DATE(s.transaction_date) <= ?'; params.push(end_date); }
    query += ' GROUP BY p.id, p.name, p.code ORDER BY total_profit DESC';

    const [rows] = await pool.query(query, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/stock-history?product_id=&start_date=&end_date=
const getStockHistory = async (req, res) => {
  const { product_id, start_date, end_date } = req.query;
  try {
    // Purchases (stock in)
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

    // Sales (stock out)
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

    // Adjustments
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

module.exports = { getDailySales, getMonthlySales, getProfitMargin, getStockHistory };
