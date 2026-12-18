const router = require('express').Router();
const { getSummary } = require('../controllers/dashboardController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);
router.get('/summary', getSummary);

module.exports = router;
