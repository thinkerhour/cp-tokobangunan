const router = require('express').Router();
const { getAll, getActivityLogs, create, update, remove } = require('../controllers/userController');
const { verifyToken } = require('../middlewares/auth');
const { roleGuard } = require('../middlewares/checkRole');

router.use(verifyToken, roleGuard(['owner']));

router.get('/', getAll);
router.get('/logs', getActivityLogs);
router.post('/', create);
router.put('/:id', update);
router.delete('/:id', remove);

module.exports = router;
