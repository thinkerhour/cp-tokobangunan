const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { create, getAll, getOne, getByProduct, getPriceComparison } = require('../controllers/purchaseController');
const { verifyToken } = require('../middlewares/auth');

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `faktur-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(verifyToken);
router.get('/', getAll);
router.get('/price-comparison', getPriceComparison);
router.get('/product/:productId', getByProduct);
router.get('/:id', getOne);
router.post('/', upload.single('attachment'), create);

module.exports = router;
