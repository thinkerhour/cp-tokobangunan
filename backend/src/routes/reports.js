const router = require('express').Router();
const {
  getSalesRecap,
  getDailySales,
  getMonthlySales,
  getOwnerSummary,
  getProfitMargin,
  getStockHistory,
  exportExcel,
  exportPdf,
} = require('../controllers/reportController');
const { verifyToken } = require('../middlewares/auth');
const { roleGuard } = require('../middlewares/checkRole');

router.use(verifyToken);

// Accessible by Owner & Karyawan (FR-24 / FR-25: Rekap & Jurnal Harian tanpa margin/laba)
router.get('/recap', getSalesRecap);

// Owner Only (FR-26, FR-27, FR-28: Laporan Stok, Pembelian, Penjualan, Profit/Margin & Ekspor)
router.get('/daily', roleGuard(['owner']), getDailySales);
router.get('/monthly', roleGuard(['owner']), getMonthlySales);
router.get('/owner-summary', roleGuard(['owner']), getOwnerSummary);
router.get('/profit-margin', roleGuard(['owner']), getProfitMargin);
router.get('/stock-history', roleGuard(['owner']), getStockHistory);
router.get('/export/excel', roleGuard(['owner']), exportExcel);
router.get('/export/pdf', roleGuard(['owner']), exportPdf);

module.exports = router;
