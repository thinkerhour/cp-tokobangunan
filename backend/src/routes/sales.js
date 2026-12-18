const router = require('express').Router();
const { create, cancel, getAll, getOne } = require('../controllers/saleController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/', getAll);
router.get('/:id', getOne);
router.post('/', create);
router.post('/:id/cancel', cancel);

module.exports = router;
