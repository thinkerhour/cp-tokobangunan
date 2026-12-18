const router = require('express').Router();
const { getAll, create, cancel } = require('../controllers/purchaseReturnController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/', getAll);
router.post('/', create);
router.post('/:id/cancel', cancel);

module.exports = router;
