const router = require('express').Router();
const { addPayment, getBySale, upload } = require('../controllers/paymentController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/sale/:saleId', getBySale);
router.post('/', upload.single('transfer_proof'), addPayment);

module.exports = router;
