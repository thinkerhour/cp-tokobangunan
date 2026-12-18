const router = require('express').Router();
const { getLowStock, getOutOfStock, adjust, getAdjustments } = require('../controllers/stockController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/low', getLowStock);
router.get('/out', getOutOfStock);
router.get('/adjustments', getAdjustments);
router.post('/adjust', adjust);

module.exports = router;
