const router = require('express').Router();
const { login, logout, getProfile } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/auth');

router.post('/login', login);
router.post('/logout', verifyToken, logout);
router.get('/profile', verifyToken, getProfile);

module.exports = router;
