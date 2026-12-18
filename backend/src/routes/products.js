const router = require('express').Router();
const multer = require('multer');
const {
  getAll,
  getOne,
  create,
  update,
  remove,
  downloadTemplate,
  importProducts,
} = require('../controllers/productController');
const { verifyToken } = require('../middlewares/auth');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(verifyToken);
router.get('/import-template', downloadTemplate);
router.post('/import', upload.single('file'), importProducts);
router.get('/', getAll);
router.get('/:id', getOne);
router.post('/', create);
router.put('/:id', update);
router.delete('/:id', remove);

module.exports = router;
