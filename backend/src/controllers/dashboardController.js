const pool = require('../config/database');

// GET /api/dashboard/summary
const getSummary = async (req, res) => {
  try {
    const [[productStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_products,
        SUM(CASE WHEN stock > min_stock_alert THEN 1 ELSE 0 END) AS available_count,
        SUM(CASE WHEN stock > 0 AND stock <= min_stock_alert THEN 1 ELSE 0 END) AS low_stock_count,
        SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END) AS out_of_stock_count
      FROM products
      WHERE is_active = 1
    `);

    const [[supplierStats]] = await pool.query(
      'SELECT COUNT(*) AS total_suppliers FROM suppliers WHERE is_active = 1'
    );

    const [[purchaseMonthStats]] = await pool.query(`
      SELECT
        COUNT(*) AS monthly_purchases_count,
        COALESCE(SUM(grand_total), 0) AS monthly_purchases_total
      FROM purchases
      WHERE YEAR(purchase_date) = YEAR(CURDATE()) AND MONTH(purchase_date) = MONTH(CURDATE())
    `);

    const [[todaySalesStats]] = await pool.query(`
      SELECT
        COUNT(*) AS today_sales_count,
        COALESCE(SUM(grand_total), 0) AS today_sales_total
      FROM sales
      WHERE DATE(transaction_date) = CURDATE() AND status = 'completed'
    `);

    const [lowStockProducts] = await pool.query(`
      SELECT p.id, p.code, p.name, p.stock, p.min_stock_alert,
             c.name AS category_name, u.name AS base_unit_name,
             CASE
               WHEN p.stock <= 0 THEN 'habis'
               WHEN p.stock <= p.min_stock_alert THEN 'menipis'
               ELSE 'tersedia'
             END AS stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      WHERE p.is_active = 1 AND p.stock <= p.min_stock_alert
      ORDER BY p.stock ASC, p.name ASC
      LIMIT 10
    `);

    const [recentPurchases] = await pool.query(`
      SELECT p.id, p.invoice_number, p.purchase_date, p.grand_total,
             s.name AS supplier_name, s.phone AS supplier_phone,
             u.full_name AS created_by
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN users u ON p.user_id = u.id
      ORDER BY p.purchase_date DESC, p.id DESC
      LIMIT 5
    `);

    return res.json({
      success: true,
      data: {
        totalProducts: Number(productStats.total_products || 0),
        availableCount: Number(productStats.available_count || 0),
        lowStockCount: Number(productStats.low_stock_count || 0),
        outOfStockCount: Number(productStats.out_of_stock_count || 0),
        totalSuppliers: Number(supplierStats.total_suppliers || 0),
        monthlyPurchasesCount: Number(purchaseMonthStats.monthly_purchases_count || 0),
        monthlyPurchasesTotal: Number(purchaseMonthStats.monthly_purchases_total || 0),
        todaySalesCount: Number(todaySalesStats.today_sales_count || 0),
        todaySalesTotal: Number(todaySalesStats.today_sales_total || 0),
        lowStockProducts,
        recentPurchases,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getSummary };
