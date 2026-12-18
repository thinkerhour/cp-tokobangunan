const pool = require('../config/database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `payment_${Date.now()}_${Math.round(Math.random() * 1e5)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|pdf/;
    const extname = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimetype = /jpeg|jpg|png|webp|pdf/.test(file.mimetype);
    if (extname && mimetype) return cb(null, true);
    cb(new Error('Hanya file gambar (jpg, png, webp) atau PDF yang diizinkan'));
  },
});

// POST /api/payments (with optional file upload)
const addPayment = async (req, res) => {
  const { sale_id, payment_method, amount_paid, change_amount, payment_date } = req.body;
  if (!sale_id || !payment_method || amount_paid === undefined) {
    return res.status(400).json({ success: false, message: 'sale_id, payment_method, amount_paid wajib diisi' });
  }
  try {
    const transfer_proof_path = req.file ? `/uploads/${req.file.filename}` : null;
    const [result] = await pool.query(
      'INSERT INTO payments (sale_id, payment_method, amount_paid, change_amount, transfer_proof_path, payment_date) VALUES (?, ?, ?, ?, ?, ?)',
      [sale_id, payment_method, amount_paid, change_amount || 0, transfer_proof_path, payment_date || new Date()]
    );
    await pool.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'add_payment', JSON.stringify({ sale_id, payment_method, amount_paid, has_proof: Boolean(transfer_proof_path) }), req.ip]
    );
    return res.status(201).json({
      success: true,
      message: 'Pembayaran berhasil dicatat',
      data: { id: result.insertId, transfer_proof_path },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/payments/sale/:saleId
const getBySale = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM payments WHERE sale_id = ? ORDER BY payment_date DESC, id DESC', [req.params.saleId]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { addPayment, getBySale, upload };
