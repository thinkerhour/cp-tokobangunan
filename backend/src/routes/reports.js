const router = require('express').Router();
const { getDailySales, getMonthlySales, getProfitMargin, getStockHistory } = require('../controllers/reportController');
const { verifyToken } = require('../middlewares/auth');
const { roleGuard } = require('../middlewares/checkRole');

router.use(verifyToken, roleGuard(['owner']));
router.get('/daily', getDailySales);
router.get('/monthly', getMonthlySales);
router.get('/profit-margin', getProfitMargin);
router.get('/stock-history', getStockHistory);

module.exports = router;
