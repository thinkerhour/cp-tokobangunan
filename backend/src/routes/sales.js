const router = require('express').Router();
const { create, update, cancel, getAll, getOne, generateInvoicePdf } = require('../controllers/saleController');
const { upload } = require('../controllers/paymentController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/', getAll);
router.get('/:id/invoice', generateInvoicePdf);
router.get('/:id', getOne);
router.post('/', upload.single('transfer_proof'), create);
router.put('/:id', upload.single('transfer_proof'), update);
router.post('/:id/cancel', cancel);

module.exports = router;
